/* ferramenta (só no npm run dev): http://localhost:5199/processar.html
   pega as escolhas (escolhas.json), tira o fundo, recorta, descobre o tamanho do pixel e grava a pixel art nítida em public/novos/.
   as imagens do pinterest vêm em jpg, com fundo e redimensionadas pra 474px: cada "pixel" vira um bloco de ~7,3px meio borrado. */
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'

type Tipo = 'icone' | 'moldura' | 'card' | 'papel' | 'adesivos'
type Tarefa = { id: string; tipo: Tipo; src: string; destino: string; ajuste?: Ajuste }
type Ajuste = { tol?: number; escala?: number; semFundo?: boolean; centro?: boolean; ilha?: number }
type Meta = { w?: number; h?: number; buraco?: { x: number; y: number; w: number; h: number } | null; n?: number }
type Resultado = { t: Tarefa; ok: boolean; info: string; previas: string[]; meta?: Meta }

/** ajustes finos por item (preenchidos depois de olhar o resultado) */
const AJUSTES: Record<string, Ajuste> = {
  // o corpo da moldura é rosinha/lilás bem claro: com a tolerância normal ele ia junto com o fundo branco
  'moldura-6': { tol: 40 },
  'moldura-bruxinha': { tol: 40 },
  // corpo creme do gatinho e rosa clarinho da sacola encostam na borda: só o branco puro é fundo
  patinha: { tol: 6 },
  'emb-carrinho': { tol: 6 },
  // risquinho (resto de marca d'água) no canto de baixo da balança
  'emb-balanca': { ilha: 0.2 },
  // as letrinhas da marca d'água (adobe stock) do lado dos gatinhos: cada gato é um pedaço grande, cada letra um pedaço pequeno
  'moldura-4': { ilha: 0.25 },
}

const cache = (h: string) => `/opcoes-icones/${h}.jpg`

function tarefas(esc: Record<string, { ops: string[]; ups: string[] }>): Tarefa[] {
  const out: Tarefa[] = []
  const add = (id: string, tipo: Tipo, src: string, destino: string) => out.push({ id, tipo, src, destino, ajuste: AJUSTES[id] })
  for (const [cat, e] of Object.entries(esc)) {
    const fontes = [...e.ops.map(cache), ...e.ups]
    if (!fontes.length || cat === 'estilo' || cat === 'humor-feliz') continue
    if (cat.startsWith('emb-')) add(cat, 'icone', fontes[0], `public/novos/emblemas/${cat.slice(4)}.png`)
    else if (cat.startsWith('humor-')) add(cat, 'icone', fontes[0], `public/novos/humores/${cat.slice(6)}.png`)
    else if (cat.startsWith('efeito-')) add(cat, 'icone', fontes[0], `public/novos/efeitos/${cat.slice(7)}.png`)
    else if (cat === 'semfoto') add(cat, 'icone', fontes[0], 'public/novos/semfoto.png')
    else if (cat === 'moldura-nova') fontes.forEach((s, i) => add(`moldura-${i + 1}`, 'moldura', s, `public/novos/molduras/m${i + 1}.png`))
    else if (cat.startsWith('moldura-')) add(cat, 'moldura', fontes[0], `public/novos/molduras/${cat.slice(8)}.png`)
    else if (cat === 'card-novas') fontes.forEach((s, i) => add(`card-${i + 1}`, 'card', s, `public/novos/cards/c${i + 1}.png`))
    else if (cat === 'papel-novos') fontes.forEach((s, i) => add(`papel-${i + 1}`, 'papel', s, `public/novos/papeis/p${i + 1}.png`))
    else if (cat === 'adesivos-novos') fontes.forEach((s, i) => add(`adesivos-${i + 1}`, 'adesivos', s, `public/novos/adesivos/a${i + 1}`))
    else add(cat, 'icone', fontes[0], `public/novos/icones/${cat}.png`)
  }
  return out
}

/* ---------------- imagem ---------------- */
type Img = { w: number; h: number; d: Uint8ClampedArray }
function carrega(src: string): Promise<Img> {
  return new Promise((ok, erro) => {
    const im = new Image()
    im.onload = () => {
      const c = document.createElement('canvas')
      c.width = im.naturalWidth
      c.height = im.naturalHeight
      const g = c.getContext('2d')!
      g.drawImage(im, 0, 0)
      ok({ w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data })
    }
    im.onerror = erro
    im.src = src
  })
}
const dist = (d: Uint8ClampedArray, i: number, r: number, g: number, b: number) => Math.abs(d[i] - r) + Math.abs(d[i + 1] - g) + Math.abs(d[i + 2] - b)

/** fundo = tudo que encosta na borda e tem a cor da borda (enchimento a partir das bordas). centro: também a partir do meio (molduras) */
function mascaraFundo(im: Img, tol: number, centro: boolean): Uint8Array {
  const { w, h, d } = im
  const fundo = new Uint8Array(w * h)
  // cor do fundo: a mais comum nas bordas
  const conta = new Map<string, number>()
  const borda: number[] = []
  for (let x = 0; x < w; x++) borda.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) borda.push(y * w, y * w + w - 1)
  for (const p of borda) {
    const k = `${d[p * 4] >> 4},${d[p * 4 + 1] >> 4},${d[p * 4 + 2] >> 4}`
    conta.set(k, (conta.get(k) ?? 0) + 1)
  }
  const [kk] = [...conta.entries()].sort((a, b) => b[1] - a[1])[0]
  // a cor do fundo é a média de verdade dos pixels da borda nessa faixa (o meio da faixa errava: branco 255 virava 248)
  let sr = 0, sg = 0, sb = 0, sn = 0
  for (const p of borda) {
    if (`${d[p * 4] >> 4},${d[p * 4 + 1] >> 4},${d[p * 4 + 2] >> 4}` !== kk) continue
    sr += d[p * 4]; sg += d[p * 4 + 1]; sb += d[p * 4 + 2]; sn++
  }
  const [r, g, b] = [sr / sn, sg / sn, sb / sn]
  const pilha: number[] = []
  const semente = (p: number) => {
    if (!fundo[p] && dist(d, p * 4, r, g, b) <= tol && d[p * 4 + 3] > 0) {
      fundo[p] = 1
      pilha.push(p)
    }
  }
  for (const p of borda) semente(p)
  // transparência que já veio na imagem também é fundo
  for (let p = 0; p < w * h; p++) if (d[p * 4 + 3] < 128) fundo[p] = 1
  if (centro) {
    const cx = Math.floor(w / 2), cy = Math.floor(h / 2)
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) semente((cy + dy) * w + cx + dx)
  }
  while (pilha.length) {
    const p = pilha.pop()!
    const x = p % w, y = (p - x) / w
    if (x > 0) semente(p - 1)
    if (x < w - 1) semente(p + 1)
    if (y > 0) semente(p - w)
    if (y < h - 1) semente(p + w)
  }
  return fundo
}

/** caixa em volta do que não é fundo */
function caixa(w: number, h: number, fundo: Uint8Array, x0 = 0, y0 = 0, x1 = w, y1 = h) {
  let a = x1, b = y1, c = x0 - 1, e = y0 - 1
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (!fundo[y * w + x]) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); e = Math.max(e, y) }
  return c < a ? null : { x: a, y: b, w: c - a + 1, h: e - b + 1 }
}

/** descobre o tamanho do "pixel" (pode ser quebrado, tipo 7,37) e o deslocamento, olhando onde a cor muda */
function escalaGrade(im: Img, cx: { x: number; y: number; w: number; h: number }): { s: number; ox: number; oy: number } {
  const { w, d } = im
  const perfil = (horiz: boolean) => {
    const n = horiz ? cx.w : cx.h
    const m = horiz ? cx.h : cx.w
    const p = new Float64Array(n)
    for (let i = 1; i < n; i++) {
      let soma = 0
      for (let j = 0; j < m; j++) {
        const a = horiz ? ((cx.y + j) * w + cx.x + i) * 4 : ((cx.y + i) * w + cx.x + j) * 4
        const b = horiz ? a - 4 : a - w * 4
        if (dist(d, a, d[b], d[b + 1], d[b + 2]) > 60) soma++
      }
      p[i] = soma
    }
    return p
  }
  const px = perfil(true), py = perfil(false)
  const nota = (p: Float64Array, s: number, o: number) => {
    let a = 0, t = 0
    for (let i = 1; i < p.length; i++) {
      if (!p[i]) continue
      const k = (i - o) / s
      const fr = Math.abs(k - Math.round(k)) * s // distância (em px) até a linha da grade
      a += p[i] * Math.exp(-(fr * fr) / 0.8)
      t += p[i]
    }
    return t ? a / t : 0
  }
  const melhor = (p: Float64Array) => {
    const notas: { s: number; o: number; n: number }[] = []
    for (let s = 2; s <= 40; s += 0.02) {
      let mo = 0, mn = -1
      for (let o = 0; o < s; o += 0.25) {
        const n = nota(p, s, o)
        if (n > mn) { mn = n; mo = o }
      }
      notas.push({ s, o: mo, n: mn })
    }
    // grade pequena acerta "por acaso" (as linhas ficam perto de tudo): desconta o acaso (~1,58/s) antes de comparar
    for (const x of notas) {
      const acaso = Math.min(0.95, 1.58 / x.s)
      x.n = (x.n - acaso) / (1 - acaso)
    }
    const max = Math.max(...notas.map((x) => x.n))
    // o maior pixel que ainda explica quase todas as mudanças de cor (os divisores também explicam, mas são "pixels" menores que o real)
    const m = notas.filter((x) => x.n >= max * 0.85).sort((a, b) => b.s - a.s)[0]
    return { ...m, max }
  }
  const hx = melhor(px), hy = melhor(py)
  // não achou grade: não é pixel art (ou já está no tamanho certo). fica como veio
  if (Math.min(hx.max, hy.max) < 0.45) return { s: 1, ox: 0, oy: 0 }
  const s = Math.abs(hx.s - hy.s) < 0.4 ? (hx.s + hy.s) / 2 : Math.min(hx.s, hy.s)
  return { s, ox: hx.o, oy: hy.o }
}

/** apaga pedacinhos soltos (marca d'água, sujeira do jpg): fica só o que tiver pelo menos 3% do maior pedaço */
function tiraIlhas(w: number, h: number, fundo: Uint8Array, limite = 0.03) {
  const rot = new Int32Array(w * h).fill(-1)
  const tam: number[] = []
  for (let p0 = 0; p0 < w * h; p0++) {
    if (fundo[p0] || rot[p0] >= 0) continue
    const id = tam.length
    let n = 0
    const pilha = [p0]
    rot[p0] = id
    while (pilha.length) {
      const p = pilha.pop()!
      n++
      const x = p % w
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w])
        if (q >= 0 && q < w * h && !fundo[q] && rot[q] < 0) { rot[q] = id; pilha.push(q) }
    }
    tam.push(n)
  }
  const maior = Math.max(0, ...tam)
  for (let p = 0; p < w * h; p++) if (rot[p] >= 0 && tam[rot[p]] < maior * limite) fundo[p] = 1
}

/** cada bloco da grade vira um pixel: cor do miolo do bloco (mediana), transparente se o bloco for mais fundo que desenho */
function reduz(im: Img, fundo: Uint8Array, cx: { x: number; y: number; w: number; h: number }, g: { s: number; ox: number; oy: number }) {
  const { w, d } = im
  const cols = Math.round((cx.w - g.ox) / g.s) + 1
  const rows = Math.round((cx.h - g.oy) / g.s) + 1
  const out = new ImageData(cols, rows)
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const x0 = cx.x + g.ox + (c - 1) * g.s, y0 = cx.y + g.oy + (r - 1) * g.s
      const R: number[] = [], G: number[] = [], B: number[] = []
      let des = 0, tot = 0
      for (let yy = y0 + g.s * 0.3; yy < y0 + g.s * 0.7; yy += 1)
        for (let xx = x0 + g.s * 0.3; xx < x0 + g.s * 0.7; xx += 1) {
          const X = Math.round(xx), Y = Math.round(yy)
          if (X < 0 || Y < 0 || X >= im.w || Y >= im.h) continue
          const p = Y * w + X
          tot++
          if (fundo[p]) continue
          des++
          R.push(d[p * 4]); G.push(d[p * 4 + 1]); B.push(d[p * 4 + 2])
        }
      const i = (r * cols + c) * 4
      if (!tot || des / tot < 0.5) continue
      const med = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1]
      out.data[i] = med(R); out.data[i + 1] = med(G); out.data[i + 2] = med(B); out.data[i + 3] = 255
    }
  return corta(out)
}

/** tira linhas/colunas vazias em volta */
function corta(im: ImageData): ImageData {
  const { width: w, height: h, data } = im
  let a = w, b = h, c = -1, e = -1
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3]) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); e = Math.max(e, y) }
  if (c < 0) return im
  const out = new ImageData(c - a + 1, e - b + 1)
  for (let y = b; y <= e; y++) out.data.set(data.subarray((y * w + a) * 4, (y * w + c + 1) * 4), (y - b) * out.width * 4)
  return out
}

/** junta cores quase iguais (o jpg deixa um monte de tons parecidos) */
function limpaCores(im: ImageData, tol = 18) {
  const pal: number[][] = []
  for (let i = 0; i < im.data.length; i += 4) {
    if (!im.data[i + 3]) continue
    const c = [im.data[i], im.data[i + 1], im.data[i + 2]]
    let m = pal.find((p) => Math.abs(p[0] - c[0]) + Math.abs(p[1] - c[1]) + Math.abs(p[2] - c[2]) <= tol)
    if (!m) pal.push((m = c))
    im.data[i] = m[0]; im.data[i + 1] = m[1]; im.data[i + 2] = m[2]
  }
  return pal.length
}

/** o vão transparente no meio da moldura (onde entra a foto ou o conteúdo do card). null = não tem (faixa) */
function buracoDe(im: ImageData) {
  const { width: w, height: h, data } = im
  const vazio = (p: number) => data[p * 4 + 3] === 0
  const c = Math.floor(h / 2) * w + Math.floor(w / 2)
  if (!vazio(c)) return null
  const vis = new Uint8Array(w * h)
  const pilha = [c]
  vis[c] = 1
  let x0 = w, y0 = h, x1 = 0, y1 = 0, borda = false
  while (pilha.length) {
    const p = pilha.pop()!
    const x = p % w, y = (p - x) / w
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) borda = true
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y)
    for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1])
      if (q >= 0 && !vis[q] && vazio(q)) { vis[q] = 1; pilha.push(q) }
  }
  // vazou pra fora: a moldura não fecha; usa a caixa do meio mesmo assim se for grande
  if (borda && (x1 - x0) * (y1 - y0) > w * h * 0.9) return null
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }
}

function pngDe(im: ImageData): Promise<Blob> {
  const c = document.createElement('canvas')
  c.width = im.width
  c.height = im.height
  c.getContext('2d')!.putImageData(im, 0, 0)
  return new Promise((ok) => c.toBlob((b) => ok(b!), 'image/png'))
}
const grava = (arq: string, b: Blob) => fetch(`/__png?arq=${encodeURIComponent(arq)}`, { method: 'POST', body: b })

/** já foi recortado antes: só lê o png pronto (tamanho, buraco, quantos adesivos) */
async function jaPronto(t: Tarefa): Promise<Resultado | null> {
  const url = '/' + t.destino.replace(/^public\//, '')
  const existe = async (u: string) => (await fetch(u, { method: 'HEAD' })).headers.get('content-type')?.startsWith('image/')
  if (t.tipo === 'adesivos') {
    let k = 0
    while (await existe(`${url}/${k + 1}.png`)) k++
    if (!k) return null
    return { t, ok: true, info: `${k} adesivos (já estava pronto)`, previas: Array.from({ length: k }, (_, i) => `${url}/${i + 1}.png`), meta: { n: k } }
  }
  if (!(await existe(url))) return null
  const im = await carrega(url)
  const r = new ImageData(new Uint8ClampedArray(im.d), im.w, im.h)
  const buraco = t.tipo === 'moldura' || t.tipo === 'card' ? buracoDe(r) : undefined
  return { t, ok: true, info: `${im.w}x${im.h} (já estava pronto)`, previas: [url], meta: { w: im.w, h: im.h, buraco } }
}

async function processa(t: Tarefa): Promise<Resultado> {
  if (new URLSearchParams(location.search).has('pular')) {
    const pronto = await jaPronto(t)
    if (pronto) return pronto
  }
  const im = await carrega(t.src)
  const a = t.ajuste ?? {}
  const tol = a.tol ?? 60
  if (t.tipo === 'papel') {
    // papel: sem tirar fundo; só a grade
    const cx = { x: 0, y: 0, w: im.w, h: im.h }
    const g = a.escala ? { s: a.escala, ox: 0, oy: 0 } : escalaGrade(im, cx)
    const r = reduz(im, new Uint8Array(im.w * im.h), cx, g)
    limpaCores(r, 10)
    const b = await pngDe(r)
    await grava(t.destino, b)
    return { t, ok: true, info: `pixel ${g.s.toFixed(2)} → ${r.width}x${r.height}`, previas: [URL.createObjectURL(b)], meta: { w: r.width, h: r.height } }
  }
  const fundo = a.semFundo ? new Uint8Array(im.w * im.h) : mascaraFundo(im, tol, a.centro ?? (t.tipo === 'moldura' || t.tipo === 'card'))
  if (t.tipo === 'adesivos') {
    // cada pedaço solto vira um adesivo
    const vis = new Uint8Array(im.w * im.h)
    const pecas: { x: number; y: number; w: number; h: number; n: number }[] = []
    for (let p0 = 0; p0 < im.w * im.h; p0++) {
      if (fundo[p0] || vis[p0]) continue
      let x0 = im.w, y0 = im.h, x1 = 0, y1 = 0, n = 0
      const pilha = [p0]
      vis[p0] = 1
      while (pilha.length) {
        const p = pilha.pop()!
        const x = p % im.w, y = (p - x) / im.w
        n++
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y)
        for (const q of [x > 0 ? p - 1 : -1, x < im.w - 1 ? p + 1 : -1, y > 0 ? p - im.w : -1, y < im.h - 1 ? p + im.w : -1])
          if (q >= 0 && !fundo[q] && !vis[q]) { vis[q] = 1; pilha.push(q) }
      }
      if (n > 300 && x1 - x0 > 12 && y1 - y0 > 12) pecas.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, n })
    }
    const previas: string[] = []
    let k = 0
    for (const pc of pecas) {
      const g = a.escala ? { s: a.escala, ox: 0, oy: 0 } : escalaGrade(im, pc)
      const r = reduz(im, fundo, pc, g)
      if (r.width < 4 || r.height < 4) continue
      // não é adesivo: tira comprida (pedaço de moldura, letreiro) ou muito vazada (arco, texto)
      let cheios = 0
      for (let i = 3; i < r.data.length; i += 4) if (r.data[i]) cheios++
      if (r.width / r.height > 3 || r.height / r.width > 3 || cheios / (r.width * r.height) < 0.4) continue
      limpaCores(r)
      const b = await pngDe(r)
      await grava(`${t.destino}/${++k}.png`, b)
      previas.push(URL.createObjectURL(b))
    }
    return { t, ok: k > 0, info: `${k} adesivos`, previas, meta: { n: k } }
  }
  tiraIlhas(im.w, im.h, fundo, a.ilha)
  const cx = caixa(im.w, im.h, fundo)
  if (!cx) return { t, ok: false, info: 'não achei desenho (fundo engoliu tudo)', previas: [] }
  const g = a.escala ? { s: a.escala, ox: 0, oy: 0 } : escalaGrade(im, cx)
  const r = reduz(im, fundo, cx, g)
  const cores = limpaCores(r)
  const b = await pngDe(r)
  await grava(t.destino, b)
  const buraco = t.tipo === 'moldura' || t.tipo === 'card' ? buracoDe(r) : undefined
  return { t, ok: true, info: `pixel ${g.s.toFixed(2)} → ${r.width}x${r.height}, ${cores} cores${buraco ? `, buraco ${buraco.w}x${buraco.h}` : ''}`, previas: [URL.createObjectURL(b)], meta: { w: r.width, h: r.height, buraco } }
}

function App() {
  const [res, setRes] = useState<Resultado[]>([])
  const [total, setTotal] = useState(0)
  useEffect(() => {
    ;(async () => {
      const esc = await fetch('/__escolhas').then((r) => r.json())
      const so = new URLSearchParams(location.search).get('so')
      const ts = tarefas(esc).filter((t) => !so || so.split(',').some((s) => t.id.startsWith(s)))
      setTotal(ts.length)
      // o manifesto guarda tamanho, buraco (molduras) e quantos adesivos saíram de cada cartela; o app lê ele
      const manifesto: Record<string, Meta> = so ? await fetch('/novos/manifesto.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})) : {}
      for (const t of ts) {
        try {
          const r = await processa(t)
          if (r.meta) manifesto[t.id] = r.meta
          setRes((x) => [...x, r])
        } catch (e) {
          setRes((x) => [...x, { t, ok: false, info: String(e), previas: [] }])
        }
      }
      await fetch('/__png?arq=public/novos/manifesto.json', { method: 'POST', body: JSON.stringify(manifesto, null, 1) })
      ;(window as unknown as { pronto: boolean }).pronto = true
    })()
  }, [])
  return (
    <div style={{ fontFamily: 'system-ui', padding: 16, background: '#fdf6f9', color: '#4a3340' }}>
      <h1>recorte das escolhas: {res.length}/{total}</h1>
      {res.map((r) => (
        <div key={r.t.id} id={`r-${r.t.id}`} style={{ display: 'flex', gap: 12, alignItems: 'center', margin: '8px 0', padding: 8, background: '#fff', border: `2px solid ${r.ok ? '#e9b8cc' : 'red'}` }}>
          <b style={{ width: 140 }}>{r.t.id}</b>
          <img src={r.t.src} style={{ width: 120, height: 120, objectFit: 'contain' }} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxWidth: 700 }}>
            {r.previas.map((p, i) => (
              <span key={i} style={{ display: 'inline-flex', gap: 4, alignItems: 'end', background: 'repeating-conic-gradient(#eee 0 25%, #fff 0 50%) 0 0/12px 12px' }}>
                <img src={p} style={{ height: r.t.tipo === 'adesivos' ? 56 : 120, imageRendering: 'pixelated' }} />
                {r.t.tipo === 'icone' && <img src={p} style={{ height: 30, imageRendering: 'pixelated' }} />}
              </span>
            ))}
          </div>
          <small>{r.info}</small>
        </div>
      ))}
    </div>
  )
}

for (const el of [document.documentElement, document.body]) {
  el.style.overflow = 'auto'
  el.style.height = 'auto'
}
createRoot(document.getElementById('raiz')!).render(<App />)
