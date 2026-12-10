import { STAMP_PREFIX, todayKey } from './lib'
import { isNativeApp, onAppPause, shareTextFile, writeDocument } from './native'

/* ============================================================
   Recursos do aparelho: foto de perfil e backup dos dados
   ============================================================ */

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('não consegui abrir essa imagem'))
    img.src = src
  })
}

/**
 * Recorta a foto no centro (quadrada), reduz para 320px (JPEG leve p/ caber no storage)
 * e gera também uma versão 48px posterizada para o "efeito 8-bit".
 */
export async function processPhoto(file: File): Promise<{ photo: string; pixel: string }> {
  if (!file.type.startsWith('image/')) throw new Error('escolha um arquivo de imagem')
  const url = URL.createObjectURL(file)
  try {
    const img = await loadImage(url)
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    const sx = (img.naturalWidth - side) / 2
    const sy = (img.naturalHeight - side) / 2

    const big = document.createElement('canvas')
    big.width = big.height = 320
    const bctx = big.getContext('2d')
    if (!bctx) throw new Error('canvas indisponível')
    bctx.imageSmoothingQuality = 'high'
    bctx.drawImage(img, sx, sy, side, side, 0, 0, 320, 320)
    const photo = big.toDataURL('image/jpeg', 0.85)

    const small = document.createElement('canvas')
    small.width = small.height = 48
    const sctx = small.getContext('2d')
    if (!sctx) throw new Error('canvas indisponível')
    sctx.imageSmoothingQuality = 'high'
    sctx.drawImage(big, 0, 0, 48, 48)
    const px = sctx.getImageData(0, 0, 48, 48)
    const step = 255 / 7 // 8 níveis por canal
    for (let i = 0; i < px.data.length; i += 4) {
      for (let c = 0; c < 3; c++) px.data[i + c] = Math.round(Math.round(px.data[i + c] / step) * step)
    }
    sctx.putImageData(px, 0, 0)
    const pixel = small.toDataURL('image/png')
    return { photo, pixel }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** adesivo: mantém a transparência (PNG) e reduz para no máximo 240px */
export async function processSticker(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('escolha uma imagem (png com fundo transparente fica melhor)')
  const url = URL.createObjectURL(file)
  try {
    const img = await loadImage(url)
    const scale = Math.min(1, 240 / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.max(1, Math.round(img.naturalWidth * scale))
    const h = Math.max(1, Math.round(img.naturalHeight * scale))
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')
    if (!ctx) throw new Error('canvas indisponível')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, w, h)
    const data = c.toDataURL('image/png')
    if (data.length > 450_000) throw new Error('imagem muito pesada, tente uma menor')
    return data
  } finally {
    URL.revokeObjectURL(url)
  }
}

const PREFIX = 'jos2:'

/** todos os dados do app num texto .json (o mesmo formato do exportar / importar) */
function backupText() {
  const data: Record<string, unknown> = {}
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (!k || !k.startsWith(PREFIX)) continue
    try {
      data[k] = JSON.parse(localStorage.getItem(k) ?? 'null')
    } catch {
      /* chave corrompida: ignora */
    }
  }
  return JSON.stringify({ app: 'meaow', version: 2, exportedAt: new Date().toISOString(), data }, null, 2)
}

/** baixa um .json com todos os dados do app (no APK: abre o "compartilhar" do Android pra salvar onde quiser) */
export async function exportBackup() {
  const text = backupText()
  const name = `meaow-backup-${todayKey()}.json`
  if (isNativeApp()) return shareTextFile(name, text)
  const blob = new Blob([text], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

/** restaura um backup exportado e recarrega o app */
export async function importBackup(file: File) {
  const json = JSON.parse(await file.text()) as { app?: string; data?: Record<string, unknown> }
  // backups de antes da troca de nome saíram como "jennyfer.os" e continuam valendo
  if ((json.app !== 'meaow' && json.app !== 'jennyfer.os') || !json.data) throw new Error('esse arquivo não é um backup do meaow')
  // carimbo = agora: o que veio do backup conta como a versão mais nova (com a nuvem ligada, sobe e substitui a de lá)
  const now = String(Date.now())
  for (const [k, v] of Object.entries(json.data)) {
    if (!k.startsWith(PREFIX)) continue
    localStorage.setItem(k, JSON.stringify(v))
    localStorage.setItem(STAMP_PREFIX + k.slice(PREFIX.length), now)
  }
  location.reload()
}

/* ---------------- backup automático (só no APK) ----------------
   copia tudo pra Documentos/meaow/ sempre que o app vai pro fundo (no máx. 1x a cada 10 min)
   e uma vez ao abrir. a pasta Documentos é pública: o arquivo fica lá mesmo se o app for
   desinstalado, e o [ importar ] do ~/perfil consegue abrir ele.
   depois de reinstalar, o Android não deixa o app novo regravar o arquivo do antigo:
   aí ele passa a gravar num nome novo (meaow-backup-<data>.json) */

const AUTO_KEY = 'jos-autobackup' // fora do prefixo jos2: (não vai no backup nem na nuvem)
const AUTO_DIR = 'meaow'
const AUTO_MIN_MS = 10 * 60_000

export type AutoBackupInfo = { at: number; file: string } | { at: number; file: string; error: string }

export function readAutoBackup(): AutoBackupInfo | null {
  try {
    const raw = localStorage.getItem(AUTO_KEY)
    return raw ? (JSON.parse(raw) as AutoBackupInfo) : null
  } catch {
    return null
  }
}

function saveAutoInfo(info: AutoBackupInfo) {
  try {
    localStorage.setItem(AUTO_KEY, JSON.stringify(info))
  } catch {
    /* storage cheio */
  }
  window.dispatchEvent(new Event('jos-autobackup'))
}

/** grava agora (force: ignora o intervalo mínimo) */
export async function runAutoBackup(force = false) {
  if (!isNativeApp()) return
  const last = readAutoBackup()
  if (!force && last && !('error' in last) && Date.now() - last.at < AUTO_MIN_MS) return
  // app recém-instalado e vazio: não sobrescreve um backup bom com dados vazios
  // (carimbo '0' = valor padrão que nunca foi editado; chave sem carimbo = dado de versão antiga do app)
  const keys = Object.keys(localStorage)
  const temDados = keys.some((k) => {
    if (!k.startsWith(PREFIX)) return false
    const stamp = localStorage.getItem(STAMP_PREFIX + k.slice(PREFIX.length))
    return stamp == null || stamp !== '0'
  })
  if (!temDados) return
  const text = backupText()
  const tries = [last?.file || `${AUTO_DIR}/meaow-backup.json`, `${AUTO_DIR}/meaow-backup-${todayKey()}-${Date.now().toString(36)}.json`]
  let lastError = ''
  for (const file of tries) {
    try {
      await writeDocument(file, text)
      saveAutoInfo({ at: Date.now(), file })
      return
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e)
    }
  }
  saveAutoInfo({ at: Date.now(), file: tries[0], error: lastError || 'não deu pra gravar' })
}

let autoStarted = false
/** liga o backup automático (chamado 1x ao abrir o app) */
export function startAutoBackup() {
  if (autoStarted || !isNativeApp()) return
  autoStarted = true
  setTimeout(() => void runAutoBackup(true), 5000)
  onAppPause(() => void runAutoBackup())
}
