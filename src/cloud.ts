import { useEffect, useState } from 'react'
import { STAMP_PREFIX, STORAGE_PREFIX } from './lib'

/* ============================================================
   Nuvem (Supabase): cópia sincronizada dos dados do app
   - o app continua 100% local (localStorage) e funciona sem internet
   - cada chave do storage vira uma linha em public.app_data (supabase/schema.sql)
   - conflito: vence a alteração mais recente de cada chave
     (carimbo jos2@<chave> em ms, gravado pelo usePersisted)
   - fetch puro, sem supabase-js: login em /auth/v1, dados em /rest/v1
   ============================================================ */

/** chaves que ficam só neste aparelho (viradas de dia/semana, tela de boot, marca de migração) */
const CLOUD_LOCAL_ONLY = ['meta', 'cleanExamples']
const CLOUD_CFG_KEY = 'jos-cloud'
const CLOUD_SESSION_KEY = 'jos-cloud-session'
/** conta com que este aparelho já fez a 1ª sincronização (antes disso, pergunta antes de misturar dados) */
const CLOUD_JOINED_KEY = 'jos-cloud-joined'
const CLOUD_LAST_KEY = 'jos-cloud-last'
const CLOUD_DEBOUNCE_MS = 1500
const CLOUD_INTERVAL_MS = 60_000
/** lotes de envio de até ~1 MB (foto e adesivos pesam) */
const CLOUD_BATCH_CHARS = 1_000_000

export type CloudConfig = { url: string; key: string }
type CloudSession = { access_token: string; refresh_token: string; expires_at: number; user: { id: string; email: string } }
/**
 * off = projeto não conectado · out = sem conta · syncing · ok · error · offline
 * choose = 1ª vez desta conta num aparelho que já tem dados, e a nuvem também tem: a pessoa escolhe qual fica
 */
export type CloudState = 'off' | 'out' | 'syncing' | 'ok' | 'error' | 'offline' | 'choose'
export type CloudStatus = { state: CloudState; message: string; lastSync: number | null; email: string | null; project: string | null }
type CloudRow = { key: string; value?: unknown; updated_at: number }
type CloudUpsert = { user_id: string; key: string; value: unknown; updated_at: number }
type CloudInit = { method?: string; body?: unknown; token?: string; prefer?: string }

export class CloudError extends Error {
  status: number
  code: string
  constructor(message: string, status = 0, code = '') {
    super(message)
    this.status = status
    this.code = code
  }
}

/* ---------------- configuração e sessão (fora do prefixo jos2:, p/ não ir no backup) ---------------- */

const cloudEnv = {
  url: (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '',
  key: (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '',
}

function cloudRead<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function cloudWrite(key: string, value: unknown) {
  try {
    if (value == null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage bloqueado */
  }
}

/** aceita o project url com ou sem https://, com /rest/v1 no fim, ou até o link do painel */
export function normalizeCloudUrl(input: string) {
  let u = input.trim().replace(/\s+/g, '')
  if (!u) return ''
  const panel = u.match(/supabase\.com\/dashboard\/project\/([a-z0-9]+)/i)
  if (panel) return `https://${panel[1].toLowerCase()}.supabase.co`
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`
  return u
    .replace(/\/+$/, '')
    .replace(/\/(rest|auth)\/v1(\/.*)?$/i, '')
    .replace(/\/+$/, '')
}

function cloudHost(url: string) {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

export function readCloudConfig(): CloudConfig | null {
  const c = cloudRead<CloudConfig>(CLOUD_CFG_KEY)
  if (c?.url && c.key) return c
  return cloudEnv.url && cloudEnv.key ? { url: normalizeCloudUrl(cloudEnv.url), key: cloudEnv.key.trim() } : null
}

function readCloudSession() {
  const s = cloudRead<CloudSession>(CLOUD_SESSION_KEY)
  return s?.access_token && s.refresh_token && s.user?.id ? s : null
}

function cloudJwtRole(token: string): string | null {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const json = JSON.parse(atob(part + '='.repeat((4 - (part.length % 4)) % 4))) as { role?: unknown }
    return typeof json.role === 'string' ? json.role : null
  } catch {
    return null
  }
}

/** a chave do app tem que ser a PÚBLICA (anon / publishable): a secreta passa por cima das regras de acesso */
export function cloudKeyProblem(key: string): string | null {
  const k = key.trim()
  if (!k) return 'cole a chave publishable (ou anon public)'
  if (/^sb_secret_/i.test(k)) return 'essa é a chave secreta: use a publishable (ou a anon public)'
  if (/^sb_publishable_/i.test(k)) return null
  if (k.startsWith('eyJ')) {
    const role = cloudJwtRole(k)
    if (role === 'service_role') return 'essa é a service_role (secreta): use a anon public'
    if (role === 'anon') return null
  }
  return 'chave não reconhecida: copie a publishable (sb_publishable_...) ou a anon public (eyJ...)'
}

/* ---------------- http ---------------- */

/** traduz os erros do supabase (auth e banco) p/ português */
function cloudErrorFrom(status: number, data: unknown): CloudError {
  const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>
  const str = (v: unknown) => (typeof v === 'string' ? v : '')
  const code = str(d.error_code) || str(d.code) || str(d.error)
  const raw = str(d.msg) || str(d.message) || str(d.error_description) || str(d.error) || str(data)
  const low = `${code} ${raw}`.toLowerCase()
  const has = (...xs: string[]) => xs.some((x) => low.includes(x))
  let kind = code
  let msg: string
  if (has('invalid api key', 'no api key', 'invalid apikey')) {
    msg = 'chave errada: copie de novo a publishable (ou anon public) no painel do supabase'
    kind = 'bad_apikey'
  } else if (has('email_not_confirmed', 'email not confirmed')) msg = 'falta confirmar o e-mail: abra o link que chegou na sua caixa de entrada'
  else if (has('invalid_credentials', 'invalid login credentials') || (has('invalid_grant') && !has('refresh'))) msg = 'e-mail ou senha errados'
  else if (has('user_already_exists', 'already registered')) msg = 'esse e-mail já tem conta: use [ entrar ]'
  else if (has('weak_password', 'password should')) {
    const n = raw.match(/(\d+)\s*char/i)
    msg = n ? `senha fraca: use pelo menos ${n[1]} caracteres` : 'senha fraca: use uma senha maior, com letras e números'
  } else if (has('email_address_invalid', 'invalid format', 'unable to validate email')) msg = 'e-mail inválido'
  else if (has('signup_disabled', 'signups not allowed')) msg = 'o projeto não aceita contas novas: ligue "allow new users to sign up" no supabase'
  else if (status === 429 || has('rate_limit', 'rate limit')) msg = 'muitas tentativas: espere uns minutos e tente de novo'
  else if (has('pgrst205', '42p01', 'could not find the table', 'does not exist')) msg = 'tabela não encontrada: rode o supabase/schema.sql no sql editor do projeto'
  else if (has('42501', 'permission denied', 'row-level security')) msg = 'sem permissão no banco: rode o supabase/schema.sql de novo'
  else if (has('refresh_token', 'session_not_found', 'bad_jwt', 'jwt expired', 'invalid jwt') || status === 401) {
    msg = 'sessão expirada: entre de novo'
    kind = kind || 'bad_jwt'
  } else if (status >= 500) msg = 'o supabase não respondeu (fora do ar ou projeto pausado): tente mais tarde'
  else msg = `erro ${status}${raw ? `: ${raw.slice(0, 140)}` : ''}`
  return new CloudError(msg, status, kind)
}

async function cloudHttp(cfg: CloudConfig, path: string, init: CloudInit = {}): Promise<unknown> {
  const headers: Record<string, string> = { apikey: cfg.key }
  // chave antiga (JWT) também vai no Authorization; a publishable nova vai só no apikey
  const bearer = init.token ?? (cfg.key.startsWith('eyJ') ? cfg.key : '')
  if (bearer) headers.Authorization = `Bearer ${bearer}`
  if (init.body !== undefined) headers['Content-Type'] = 'application/json'
  if (init.prefer) headers.Prefer = init.prefer
  let res: Response
  try {
    res = await fetch(cfg.url + path, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    })
  } catch {
    throw new CloudError(navigator.onLine === false ? 'sem internet' : 'não consegui falar com o supabase: confira a internet e o project url', 0, 'network')
  }
  const text = await res.text().catch(() => '')
  let data: unknown = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }
  if (!res.ok) throw cloudErrorFrom(res.status, data)
  return data
}

function cloudSessionFrom(data: unknown): CloudSession | null {
  const d = (data && typeof data === 'object' ? data : {}) as {
    access_token?: string
    refresh_token?: string
    expires_in?: number
    expires_at?: number
    user?: { id?: string; email?: string }
  }
  if (!d.access_token || !d.refresh_token || !d.user?.id) return null
  return {
    access_token: d.access_token,
    refresh_token: d.refresh_token,
    expires_at: d.expires_at ?? Math.floor(Date.now() / 1000) + (d.expires_in ?? 3600),
    user: { id: d.user.id, email: d.user.email ?? '' },
  }
}

let cloudRefreshing: Promise<CloudSession> | null = null

/** sessão válida: renova o token 1 min antes de vencer (um pedido de renovação por vez) */
function cloudValidSession(cfg: CloudConfig, force = false): Promise<CloudSession> {
  const s = readCloudSession()
  if (!s) return Promise.reject(new CloudError('entre na sua conta', 401, 'no_session'))
  if (!force && s.expires_at - 60 > Date.now() / 1000) return Promise.resolve(s)
  if (!cloudRefreshing) {
    cloudRefreshing = cloudHttp(cfg, '/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token } })
      .then((data) => {
        const next = cloudSessionFrom(data)
        if (!next) throw new CloudError('sessão expirada: entre de novo', 401, 'bad_jwt')
        cloudWrite(CLOUD_SESSION_KEY, next)
        return next
      })
      .catch((e: unknown) => {
        // renovação recusada: sai da conta (os dados do aparelho ficam). sem internet: mantém e tenta depois
        if (e instanceof CloudError && [400, 401, 403].includes(e.status) && e.code !== 'bad_apikey') {
          cloudWrite(CLOUD_SESSION_KEY, null)
          emitCloud({ state: 'out', email: null, message: 'sessão expirada: entre de novo' })
        }
        throw e
      })
      .finally(() => {
        cloudRefreshing = null
      })
  }
  return cloudRefreshing
}

/** pedido autenticado ao banco; se o token vencer antes da hora (relógio do aparelho), renova e tenta 1x */
async function cloudApi(path: string, init: Omit<CloudInit, 'token'> = {}): Promise<unknown> {
  const cfg = readCloudConfig()
  if (!cfg) throw new CloudError('conecte o projeto primeiro', 0, 'no_config')
  const s = await cloudValidSession(cfg)
  try {
    return await cloudHttp(cfg, path, { ...init, token: s.access_token })
  } catch (e) {
    if (!(e instanceof CloudError) || e.status !== 401 || e.code === 'bad_apikey' || e.code === '42501') throw e
    const fresh = await cloudValidSession(cfg, true)
    return cloudHttp(cfg, path, { ...init, token: fresh.access_token })
  }
}

/* ---------------- estado p/ a tela ---------------- */

function cloudInitialStatus(): CloudStatus {
  const cfg = readCloudConfig()
  const s = readCloudSession()
  return {
    state: !cfg ? 'off' : !s ? 'out' : 'syncing',
    message: '',
    lastSync: Number(cloudRead<number>(CLOUD_LAST_KEY)) || null,
    email: s?.user.email ?? null,
    project: cfg ? cloudHost(cfg.url) : null,
  }
}

let cloudStatus: CloudStatus = cloudInitialStatus()
const cloudSubs = new Set<(s: CloudStatus) => void>()

function emitCloud(patch: Partial<CloudStatus>) {
  cloudStatus = { ...cloudStatus, ...patch }
  cloudSubs.forEach((fn) => fn(cloudStatus))
}

export const getCloudStatus = () => cloudStatus
export const cloudSignedIn = () => !!readCloudConfig() && !!readCloudSession()

/** estado da nuvem p/ a tela (atualiza sozinho) */
export function useCloudStatus() {
  const [s, setS] = useState(cloudStatus)
  useEffect(() => {
    cloudSubs.add(setS)
    setS(cloudStatus)
    return () => {
      cloudSubs.delete(setS)
    }
  }, [])
  return s
}

/* ---------------- dados locais ---------------- */

const isCloudKey = (key: string) => /^[A-Za-z0-9_-]+$/.test(key) && !CLOUD_LOCAL_ONLY.includes(key)

/** chaves do app guardadas neste aparelho que vão pra nuvem (chave nova no usePersisted entra sozinha) */
function cloudLocalKeys(): string[] {
  const out: string[] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k?.startsWith(STORAGE_PREFIX) && isCloudKey(k.slice(STORAGE_PREFIX.length))) out.push(k.slice(STORAGE_PREFIX.length))
    }
  } catch {
    /* storage bloqueado */
  }
  return out
}

/** hora da última alteração local. sem carimbo mas com valor = dado de antes da nuvem existir: conta como antigo (1), mas real */
function cloudStamp(key: string): number {
  try {
    const st = localStorage.getItem(STAMP_PREFIX + key)
    if (st != null) return Number(st) || 0
    return localStorage.getItem(STORAGE_PREFIX + key) != null ? 1 : 0
  } catch {
    return 0
  }
}

/* ---------------- sincronização ---------------- */

async function cloudFetchMeta(userId: string): Promise<CloudRow[]> {
  const data = await cloudApi(`/rest/v1/app_data?select=key,updated_at&user_id=eq.${userId}`)
  if (!Array.isArray(data)) throw new CloudError('resposta inesperada do supabase', 0, 'bad_response')
  return (data as CloudRow[]).filter((r) => isCloudKey(r.key)).map((r) => ({ key: r.key, updated_at: Number(r.updated_at) || 0 }))
}

async function cloudFetchValues(userId: string, keys: string[]): Promise<CloudRow[]> {
  if (!keys.length) return []
  const data = await cloudApi(`/rest/v1/app_data?select=key,value,updated_at&user_id=eq.${userId}&key=in.(${keys.join(',')})`)
  if (!Array.isArray(data)) throw new CloudError('resposta inesperada do supabase', 0, 'bad_response')
  return data as CloudRow[]
}

/** grava no aparelho o que veio da nuvem e avisa a tela. force = ignora o carimbo local ("usar os da nuvem") */
function cloudApply(rows: CloudRow[], force = false): string[] {
  const applied: string[] = []
  try {
    for (const r of rows) {
      const at = Number(r.updated_at) || 0
      if (!isCloudKey(r.key) || r.value === undefined) continue
      if (!force && at <= cloudStamp(r.key)) continue // mudou aqui enquanto baixava: a daqui é mais nova
      localStorage.setItem(STORAGE_PREFIX + r.key, JSON.stringify(r.value))
      localStorage.setItem(STAMP_PREFIX + r.key, String(at))
      applied.push(r.key)
    }
  } catch {
    window.dispatchEvent(new Event('jos-storage-full'))
    throw new CloudError('memória do aparelho cheia: não deu pra baixar tudo da nuvem', 0, 'quota')
  } finally {
    // o usePersisted de cada chave relê o valor (sem contar como alteração local)
    if (applied.length) window.dispatchEvent(new CustomEvent('jos-remote-apply', { detail: applied }))
  }
  return applied
}

async function cloudPush(userId: string, keys: string[]) {
  let batch: CloudUpsert[] = []
  let size = 0
  const send = async () => {
    if (!batch.length) return
    await cloudApi('/rest/v1/app_data?on_conflict=user_id,key', {
      method: 'POST',
      body: batch,
      prefer: 'resolution=merge-duplicates,return=minimal',
    })
    batch = []
    size = 0
  }
  for (const key of keys) {
    let raw: string | null = null
    try {
      raw = localStorage.getItem(STORAGE_PREFIX + key)
    } catch {
      /* storage bloqueado */
    }
    if (raw == null) continue
    let value: unknown
    try {
      value = JSON.parse(raw)
    } catch {
      continue // valor corrompido: não sobe
    }
    const at = cloudStamp(key) || 1
    if (batch.length && size + raw.length > CLOUD_BATCH_CHARS) await send()
    batch.push({ user_id: userId, key, value, updated_at: at })
    size += raw.length
    // dado de antes da nuvem (sem carimbo) passa a ter o carimbo com que subiu
    try {
      if (localStorage.getItem(STAMP_PREFIX + key) == null) localStorage.setItem(STAMP_PREFIX + key, String(at))
    } catch {
      /* storage bloqueado */
    }
  }
  await send()
}

function cloudFail(e: unknown) {
  const err = e instanceof CloudError ? e : new CloudError(e instanceof Error ? e.message : 'erro inesperado')
  if (!readCloudSession()) emitCloud({ state: 'out', email: null, message: err.message })
  else if (err.code === 'network' && navigator.onLine === false) emitCloud({ state: 'offline', message: '' })
  else emitCloud({ state: 'error', message: err.message })
}

/** uma rodada: baixa o que está mais novo na nuvem e sobe o que está mais novo aqui. devolve se deu certo */
async function cloudSyncOnce(): Promise<boolean> {
  const cfg = readCloudConfig()
  const s = readCloudSession()
  if (!cfg) {
    emitCloud({ state: 'off', message: '' })
    return false
  }
  if (!s) {
    emitCloud({ state: 'out', email: null })
    return false
  }
  if (cloudStatus.state === 'choose') return false // esperando a escolha em ~/perfil
  if (navigator.onLine === false) {
    emitCloud({ state: 'offline', message: '' })
    return false
  }
  emitCloud({ state: 'syncing', message: '', email: s.user.email, project: cloudHost(cfg.url) })
  try {
    const remote = await cloudFetchMeta(s.user.id)
    if (cloudRead<string>(CLOUD_JOINED_KEY) !== s.user.id) {
      // 1ª vez desta conta neste aparelho: se os dois lados têm dados, a pessoa escolhe qual fica
      const mine = cloudLocalKeys().filter((k) => cloudStamp(k) > 0)
      if (remote.length && mine.length) {
        emitCloud({ state: 'choose', message: '' })
        return false
      }
      cloudWrite(CLOUD_JOINED_KEY, s.user.id)
    }
    const remoteAt = new Map<string, number>(remote.map((r) => [r.key, r.updated_at]))
    const pull = remote.filter((r) => r.updated_at > cloudStamp(r.key)).map((r) => r.key)
    const push = cloudLocalKeys().filter((k) => {
      const at = cloudStamp(k)
      const r = remoteAt.get(k)
      return at > 0 && (r === undefined || at > r) // carimbo 0 = valor padrão: nunca sobe
    })
    if (pull.length) cloudApply(await cloudFetchValues(s.user.id, pull))
    if (push.length) await cloudPush(s.user.id, push)
    if (readCloudSession()?.user.id !== s.user.id) return false // saiu da conta no meio
    const now = Date.now()
    cloudWrite(CLOUD_LAST_KEY, now)
    emitCloud({ state: 'ok', message: '', lastSync: now })
    return true
  } catch (e) {
    cloudFail(e)
    return false
  }
}

let cloudRunning: Promise<void> | null = null
let cloudAgain = false

/** sincroniza agora (se já estiver rodando, roda mais uma vez no fim) */
export function syncNow(): Promise<void> {
  if (cloudRunning) {
    cloudAgain = true
    return cloudRunning
  }
  cloudRunning = (async () => {
    try {
      do {
        cloudAgain = false
        if (!(await cloudSyncOnce())) break
      } while (cloudAgain)
    } finally {
      cloudRunning = null
    }
  })()
  return cloudRunning
}

/** resposta à pergunta da 1ª sincronização: 'cloud' = os dados da nuvem substituem os daqui; 'device' = os daqui sobem */
export async function resolveCloudChoice(choice: 'cloud' | 'device') {
  const s = readCloudSession()
  if (!s) return
  emitCloud({ state: 'syncing', message: '' })
  try {
    if (choice === 'cloud') {
      const remote = await cloudFetchMeta(s.user.id)
      cloudApply(await cloudFetchValues(s.user.id, remote.map((r) => r.key)), true)
    } else {
      const now = String(Date.now())
      for (const k of cloudLocalKeys()) if (cloudStamp(k) > 0) localStorage.setItem(STAMP_PREFIX + k, now)
    }
    cloudWrite(CLOUD_JOINED_KEY, s.user.id)
  } catch (e) {
    cloudFail(e)
    return
  }
  await syncNow()
}

/* ---------------- gatilhos ---------------- */

let cloudTimer: ReturnType<typeof setTimeout> | null = null

/** cada alteração local agenda um envio (espera 1,5s p/ juntar várias) */
function cloudOnLocalChange(e: Event) {
  const key = (e as CustomEvent<string>).detail
  if (typeof key !== 'string' || !isCloudKey(key) || !readCloudSession()) return
  if (cloudTimer) clearTimeout(cloudTimer)
  cloudTimer = setTimeout(() => {
    cloudTimer = null
    void syncNow()
  }, CLOUD_DEBOUNCE_MS)
}

/** app indo pro fundo: envia na hora o que estava esperando */
function cloudFlush() {
  if (!cloudTimer) return
  clearTimeout(cloudTimer)
  cloudTimer = null
  void syncNow()
}

let cloudStarted = false

/** liga os gatilhos (1x, ao abrir o app): alterações locais, voltar online, voltar pro app e a cada 1 min */
export function startCloud() {
  if (cloudStarted) return
  cloudStarted = true
  window.addEventListener('jos-local-change', cloudOnLocalChange)
  window.addEventListener('online', () => {
    if (readCloudSession()) void syncNow()
  })
  window.addEventListener('offline', () => {
    if (readCloudSession() && cloudStatus.state !== 'choose') emitCloud({ state: 'offline', message: '' })
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') cloudFlush()
    else if (readCloudSession()) void syncNow()
  })
  window.addEventListener('pagehide', cloudFlush)
  setInterval(() => {
    if (document.visibilityState === 'visible' && readCloudSession()) void syncNow()
  }, CLOUD_INTERVAL_MS)
}

let cloudFirstRun: Promise<void> | null = null

/** ao abrir o app: baixa o que mudou noutro aparelho antes de montar a tela (espera no máx. `timeoutMs`) */
export function initialSync(timeoutMs = 3000): Promise<void> {
  if (!cloudSignedIn()) return Promise.resolve()
  if (!cloudFirstRun) cloudFirstRun = syncNow()
  return Promise.race([cloudFirstRun, new Promise<void>((done) => setTimeout(done, timeoutMs))])
}

/* ---------------- projeto e conta ---------------- */

/** confere o project url + a chave e se a tabela existe; guarda a configuração. diz se o projeto pede confirmação de e-mail */
export async function connectCloudProject(urlInput: string, keyInput: string): Promise<{ confirmEmail: boolean }> {
  const url = normalizeCloudUrl(urlInput)
  let host = ''
  try {
    host = new URL(url).host
  } catch {
    /* inválido */
  }
  if (!host) throw new CloudError('project url inválido: copie do painel (https://xxxx.supabase.co)')
  const problem = cloudKeyProblem(keyInput)
  if (problem) throw new CloudError(problem)
  const cfg: CloudConfig = { url, key: keyInput.trim() }
  const settings = (await cloudHttp(cfg, '/auth/v1/settings')) as { mailer_autoconfirm?: boolean } | null
  try {
    await cloudHttp(cfg, '/rest/v1/app_data?select=key&limit=1')
  } catch (e) {
    // sem login a tabela pode negar acesso (42501): isso já prova que ela existe
    if (!(e instanceof CloudError) || e.code !== '42501') throw e
  }
  cloudWrite(CLOUD_CFG_KEY, cfg)
  emitCloud({ state: readCloudSession() ? 'syncing' : 'out', project: host, message: '' })
  return { confirmEmail: !settings?.mailer_autoconfirm }
}

export async function cloudSignIn(email: string, password: string) {
  const cfg = readCloudConfig()
  if (!cfg) throw new CloudError('conecte o projeto primeiro')
  const s = cloudSessionFrom(await cloudHttp(cfg, '/auth/v1/token?grant_type=password', { method: 'POST', body: { email: email.trim(), password } }))
  if (!s) throw new CloudError('o supabase não devolveu a sessão: tente de novo')
  cloudWrite(CLOUD_SESSION_KEY, s)
  emitCloud({ state: 'syncing', email: s.user.email, message: '' })
  await syncNow()
}

/** 'logged' = já entrou; 'confirm' = o projeto pede confirmação por e-mail antes do 1º login */
export async function cloudSignUp(email: string, password: string): Promise<'logged' | 'confirm'> {
  const cfg = readCloudConfig()
  if (!cfg) throw new CloudError('conecte o projeto primeiro')
  const s = cloudSessionFrom(await cloudHttp(cfg, '/auth/v1/signup', { method: 'POST', body: { email: email.trim(), password } }))
  if (!s) return 'confirm'
  cloudWrite(CLOUD_SESSION_KEY, s)
  emitCloud({ state: 'syncing', email: s.user.email, message: '' })
  await syncNow()
  return 'logged'
}

/** sai da conta: a sincronização para e os dados continuam neste aparelho */
export async function cloudSignOut() {
  const cfg = readCloudConfig()
  const s = readCloudSession()
  cloudWrite(CLOUD_SESSION_KEY, null)
  emitCloud({ state: cfg ? 'out' : 'off', email: null, message: '' })
  if (cfg && s) {
    try {
      // scope=local: sai só deste aparelho (os outros continuam conectados)
      await cloudHttp(cfg, '/auth/v1/logout?scope=local', { method: 'POST', token: s.access_token })
    } catch {
      /* sem internet: o token vence sozinho */
    }
  }
}

/** trocar de projeto: sai da conta e esquece o endereço e a chave */
export async function forgetCloudProject() {
  await cloudSignOut()
  cloudWrite(CLOUD_CFG_KEY, null)
  const cfg = readCloudConfig()
  emitCloud({ state: cfg ? 'out' : 'off', project: cfg ? cloudHost(cfg.url) : null, message: '' })
}
