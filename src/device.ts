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

    const pixel = pixelarCanvas(big)
    return { photo, pixel }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/* ---------------- efeito "8-bit" da foto (na verdade 16-bit, como ela escolheu) ----------------
   pixel art estilo super nintendo: grade de 88x88 (o tamanho da foto na home, 1 pixel = 1 pixel),
   48 cores tiradas da própria foto (corte pela mediana), sem pontilhado e sem contorno.
   dá pra testar outros jeitos com pixelarFoto(foto, estilo). a versão é guardada no perfil (pixelVersao) */
export const PIXEL_VERSAO = 3
/** o jeito do efeito: tamanho da grade, quantas cores, força do pontilhado (0 = sem), contorno e saturação */
export type EstiloPixel = { grade: number; cores: number; pontilhado: number; contorno: boolean; satura: number }
// estilo 16-bit (escolhido por ela): 88px = o tamanho da foto na home, então cada pixel aparece 1:1, sem distorcer
export const ESTILO_PIXEL: EstiloPixel = { grade: 88, cores: 48, pontilhado: 0, contorno: false, satura: 1.05 }

/** refaz o 8-bit a partir da foto já guardada (pra quem tinha a versão antiga, borrada) */
export async function pixelarFoto(src: string, e: EstiloPixel = ESTILO_PIXEL): Promise<string> {
  const img = await loadImage(src)
  const c = document.createElement('canvas')
  c.width = c.height = 320
  const g = c.getContext('2d')
  if (!g) throw new Error('canvas indisponível')
  g.imageSmoothingQuality = 'high'
  g.drawImage(img, 0, 0, 320, 320)
  return pixelarCanvas(c, e)
}

function pixelarCanvas(big: HTMLCanvasElement, e: EstiloPixel = ESTILO_PIXEL): string {
  const GRADE = e.grade
  const CORES = e.cores
  const small = document.createElement('canvas')
  small.width = small.height = GRADE
  const g = small.getContext('2d')
  if (!g) throw new Error('canvas indisponível')
  g.imageSmoothingQuality = 'high'
  // um tiquinho mais de cor e contraste (mais que isso a pele puxa pro laranja)
  g.filter = `saturate(${e.satura}) contrast(1.06)`
  g.drawImage(big, 0, 0, GRADE, GRADE)
  g.filter = 'none'
  const im = g.getImageData(0, 0, GRADE, GRADE)
  const d = im.data
  const n = GRADE * GRADE

  // paleta: corta a caixa de cores pela mediana até ter 16
  type Caixa = number[]
  const canal = (p: number, c: number) => d[p * 4 + c]
  let caixas: Caixa[] = [Array.from({ length: n }, (_, i) => i)]
  while (caixas.length < CORES) {
    let melhor = -1, faixa = -1, qual = 0
    caixas.forEach((cx, i) => {
      if (cx.length < 2) return
      for (let c = 0; c < 3; c++) {
        let lo = 255, hi = 0
        for (const p of cx) { const v = canal(p, c); if (v < lo) lo = v; if (v > hi) hi = v }
        if (hi - lo > faixa) { faixa = hi - lo; melhor = i; qual = c }
      }
    })
    if (melhor < 0) break
    const cx = caixas[melhor].sort((a, b) => canal(a, qual) - canal(b, qual))
    const meio = cx.length >> 1
    caixas = [...caixas.slice(0, melhor), cx.slice(0, meio), cx.slice(meio), ...caixas.slice(melhor + 1)]
  }
  const paleta = caixas.map((cx) => [0, 1, 2].map((c) => Math.round(cx.reduce((s, p) => s + canal(p, c), 0) / cx.length)))
  const maisPerto = (r: number, gg: number, b: number) => {
    let m = 0, md = Infinity
    paleta.forEach((p, i) => {
      const dd = (p[0] - r) ** 2 * 0.3 + (p[1] - gg) ** 2 * 0.59 + (p[2] - b) ** 2 * 0.11
      if (dd < md) { md = dd; m = i }
    })
    return paleta[m]
  }
  // pontilhado de xadrez (bayer 4x4) leve: as passagens de cor viram pontinhos, igual jogo antigo
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
  const out = new Uint8ClampedArray(d.length)
  for (let y = 0; y < GRADE; y++)
    for (let x = 0; x < GRADE; x++) {
      const i = (y * GRADE + x) * 4
      const t = (BAYER[(y % 4) * 4 + (x % 4)] / 16 - 0.5) * e.pontilhado
      const [r, gg, b] = maisPerto(d[i] + t, d[i + 1] + t, d[i + 2] + t)
      out[i] = r; out[i + 1] = gg; out[i + 2] = b; out[i + 3] = 255
    }
  // contorno: onde a claridade muda muito, o pixel mais escuro escurece um pouco mais
  const luz = (i: number) => out[i] * 0.3 + out[i + 1] * 0.59 + out[i + 2] * 0.11
  const final = new Uint8ClampedArray(out)
  for (let y = 0; y < GRADE; y++)
    for (let x = 0; x < GRADE; x++) {
      const i = (y * GRADE + x) * 4
      const vizinhos = [x + 1 < GRADE ? i + 4 : -1, y + 1 < GRADE ? i + GRADE * 4 : -1, x > 0 ? i - 4 : -1, y > 0 ? i - GRADE * 4 : -1]
      if (e.contorno && vizinhos.some((j) => j >= 0 && luz(j) - luz(i) > 95)) for (let c = 0; c < 3; c++) final[i + c] = out[i + c] * 0.8
    }
  g.putImageData(new ImageData(final, GRADE, GRADE), 0, 0)
  return small.toDataURL('image/png')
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
