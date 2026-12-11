import { useId } from 'react'
import type { ReactNode } from 'react'

/* ============================================================
   molduras da foto do perfil (estilo as decorações de avatar do discord), em pixel art.
   cada enfeite é uma gradezinha de letras (cada letra uma cor); o contorno escuro é gerado sozinho em volta.
   posições em % do lado da foto: x/y do canto de cima à esquerda, w = largura. "atras" fica por trás da foto.
   as cores são fixas (não mudam com o tema), como adesivos.
   ============================================================ */

interface Peca {
  grade: string[]
  cores: Record<string, string>
  contorno: string
}

const PECAS = {
  coracao: {
    grade: ['.XX.XX.', 'XLXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'],
    cores: { X: '#F4628A', L: '#FFFFFF' },
    contorno: '#5A1A2E',
  },
  brilho: {
    grade: ['...Y...', '...Y...', '..YYY..', 'YYYLYYY', '..YYY..', '...Y...', '...Y...'],
    cores: { Y: '#FFD84D', L: '#FFFFFF' },
    contorno: '#7A5212',
  },
  brilhinho: {
    grade: ['.Y.', 'YLY', '.Y.'],
    cores: { Y: '#FFE27A', L: '#FFFFFF' },
    contorno: '#7A5212',
  },
  flor: {
    grade: ['.PP.PP.', 'PLPPPPP', 'PPPYPPP', '.PYYYP.', 'PPPYPPP', 'PPPPPPP', '.PP.PP.'],
    cores: { P: '#F9A8C9', Y: '#FFD84D', L: '#FFFFFF' },
    contorno: '#7A2E52',
  },
  florAzul: {
    grade: ['.B.B.', 'BBBBB', '.BYB.', 'BBBBB', '.B.B.'],
    cores: { B: '#9CC9F2', Y: '#FFE27A' },
    contorno: '#2E4A7A',
  },
  folha: {
    grade: ['..GG', '.GGG', 'GGG.', 'GG..'],
    cores: { G: '#8FD16F' },
    contorno: '#2E5A1F',
  },
  orelha: {
    grade: ['....X....', '...XXX...', '..XXPXX..', '.XXPPPXX.', 'XXPPPPPXX', 'XXXXXXXXX'],
    cores: { X: '#F4EFF2', P: '#F7A9C0' },
    contorno: '#3A2A35',
  },
  nuvem: {
    grade: ['...WWW.....', '..WWWWW.WW.', '.WLWWWWWWWW', 'WWWWWWWWWWW', '.WWWWWWWWW.'],
    cores: { W: '#FFFFFF', L: '#FFFFFF' },
    contorno: '#7FA3C9',
  },
  pata: {
    grade: ['.X.X.', 'X...X', '..X..', '.XXX.', '.XXX.'],
    cores: { X: '#C98A5E' },
    contorno: '#4A2A16',
  },
  moeda: {
    grade: ['.YYYY.', 'YLYYYY', 'YYOOYY', 'YYOOYY', 'YYYYYY', '.YYYY.'],
    cores: { Y: '#FFD24A', O: '#E3A21A', L: '#FFFFFF' },
    contorno: '#6E4A0E',
  },
  laco: {
    grade: ['PP.......PP', 'PPPP...PPPP', 'PLPPPRPPPPP', 'PPPPPRPPPPP', 'PPPP.R.PPPP', 'PP..R.R..PP', '...R...R...'],
    cores: { P: '#F7A9C0', R: '#E0607E', L: '#FFFFFF' },
    contorno: '#6A1F38',
  },
  coroa: {
    grade: ['Y...Y...Y', 'YY.YYY.YY', 'YYYYYYYYY', 'YRYYBYYRY', 'YYYYYYYYY'],
    cores: { Y: '#FFD24A', R: '#F04A6A', B: '#5EB6F2' },
    contorno: '#6E4A0E',
  },
  pataBranca: {
    grade: ['.X.X.', 'X...X', '..X..', '.XXX.', '.XXX.'],
    cores: { X: '#FFFFFF' },
    contorno: '#2E2A33',
  },
  asa: {
    grade: ['..WWW.....', '.WWWWWW...', 'WWWWWWWWW.', '.WWWWWWWWW', '..WWWWWWWW', '....WWWWW.'],
    cores: { W: '#FFFFFF' },
    contorno: '#7FA3C9',
  },
  chapeu: {
    grade: ['........DD....', '.......DDD....', '......DDDD....', '.....DDDDD....', '....DDDDDD....', '...OOOOOOOO...', '..DDDDDDDDDD..', 'DDDDDDDDDDDDDD', '.DDDDDDDDDDDD.'],
    cores: { D: '#5E3E2C', O: '#F29A2E' },
    contorno: '#2A1A12',
  },
  estrelinha: {
    grade: ['..P..', '.PPP.', 'PPLPP', '.PPP.', '.P.P.'],
    cores: { P: '#F7A0C4', L: '#FFFFFF' },
    contorno: '#8A2E5A',
  },
  check: {
    grade: ['.......G', '......GG', 'G....GG.', 'GG..GG..', '.GGGG...', '..GG....'],
    cores: { G: '#6CC46A' },
    contorno: '#2E5A1F',
  },
  livro: {
    grade: ['RRRRRRR', 'RWWWWWR', 'RWKKKWR', 'RWWWWWR', 'RWKKWWR', 'RWWWWWR', 'RRRRRRR'],
    cores: { R: '#E9798F', W: '#FFFFFF', K: '#C9B8C2' },
    contorno: '#6A1F38',
  },
  lapis: {
    grade: ['......PP', '.....PYP', '....YYP.', '...YYY..', '..YYY...', '.WYY....', '.WW.....', 'K.......'],
    cores: { P: '#F4A3B8', Y: '#FFD55A', W: '#F3D2A8', K: '#4A3A3A' },
    contorno: '#5A3A12',
  },
  maca: {
    grade: ['...GG..', '..G....', '.RRRRR.', 'RRLRRRR', 'RRRRRRR', 'RRRRRRR', '.RRRRR.', '..R.R..'],
    cores: { R: '#EE5A63', G: '#6CC46A', L: '#FFFFFF' },
    contorno: '#6A1A22',
  },
} satisfies Record<string, Peca>
export type PecaId = keyof typeof PECAS

type Lugar = [peca: PecaId, x: number, y: number, w: number, atras?: boolean, espelho?: boolean]

/** onde vai cada enfeite (o lado da foto = 100) */
const LUGARES: Record<string, Lugar[]> = {
  nenhuma: [],
  orelhas: [
    ['orelha', 2, 0, 28],
    ['orelha', 70, 0, 28, false, true],
  ],
  estrelas: [
    ['brilho', -11, -9, 22],
    ['brilhinho', 88, 4, 11],
    ['brilho', 86, 70, 18],
    ['brilhinho', -6, 74, 10],
    ['brilhinho', 40, -11, 9],
  ],
  coracoes: [
    ['coracao', -10, -9, 24],
    ['coracao', 87, -6, 17],
    ['coracao', -8, 84, 16],
    ['coracao', 84, 80, 24],
  ],
  flores: [
    ['flor', -11, -11, 26],
    ['folha', 12, -6, 10],
    ['florAzul', 86, -8, 18],
    ['flor', 82, 78, 24],
    ['folha', 74, 90, 10],
    ['florAzul', -9, 82, 16],
  ],
  nuvem: [
    ['nuvem', -14, 76, 50],
    ['nuvem', 64, 82, 46],
    ['brilhinho', 88, -4, 11],
    ['brilhinho', -6, 6, 9],
  ],
  patinhas: [
    ['pata', 4, 80, 15],
    ['pata', 20, 70, 12],
    ['pata', 80, 4, 15],
    ['pata', 66, 14, 12],
  ],
  moedas: [
    ['moeda', -10, 78, 22],
    ['moeda', 8, 90, 18],
    ['moeda', 84, -9, 20],
    ['brilhinho', 78, 8, 9],
  ],
  laco: [['laco', 26, -24, 48]],
  coroa: [
    ['coroa', 30, 0, 40],
    ['brilhinho', 12, -14, 9],
    ['brilhinho', 80, -14, 9],
  ],
  gatinho: [['pataBranca', 74, 74, 22]],
  renda: [['laco', 30, -20, 40]],
  coracao: [['laco', 32, -10, 36]],
  estrela: [
    ['estrelinha', -8, 66, 18],
    ['estrelinha', 82, -2, 16],
    ['brilhinho', 4, 88, 10],
  ],
  retro: [
    ['brilho', 72, -4, 22],
    ['brilhinho', 4, 78, 10],
    ['brilhinho', 16, 92, 8],
  ],
  anjinho: [
    ['asa', -22, 62, 40],
    ['asa', 82, 62, 40, false, true],
  ],
  bruxinha: [
    ['chapeu', 0, 0, 40],
    ['estrelinha', 82, 4, 14],
  ],
}

/* ---------------- molduras com formato: a foto é recortada (gatinho, nuvem, coração...) e ganha um anel de pixels ---------------- */

/** a foto vira uma grade N x N; (u, v) vai de -1 a 1, v pra baixo */
const N = 36
interface Forma {
  dentro: (u: number, v: number) => boolean
  /** grossura do anel em pixels da grade */
  anel: number
  /** cor de cada pixel do anel (d = 1 é o colado na foto); null = vazio */
  cor: (x: number, y: number, d: number) => string | null
  /** contorno de fora (null = sem) */
  contorno: string | null
}
const ang = (u: number, v: number) => Math.atan2(v, u)
const raio = (u: number, v: number) => Math.hypot(u, v)
const recortado = (u: number, v: number, base = 0.84, onda = 0.07, n = 12) => raio(u, v) <= base + onda * Math.cos(n * ang(u, v))
function noTriangulo(px: number, py: number, a: [number, number], b: [number, number], c: [number, number]) {
  const s = (p: [number, number], q: [number, number], r: [number, number]) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1])
  const pt: [number, number] = [px, py]
  const d1 = s(pt, a, b), d2 = s(pt, b, c), d3 = s(pt, c, a)
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))
}

const FORMAS: Record<string, Forma> = {
  // gatinho: cabeça recortada com orelhas, anel preto e branco
  gatinho: {
    dentro: (u, v) =>
      recortado(u, v - 0.08, 0.8, 0.035, 8) ||
      noTriangulo(u, v, [-0.84, -0.3], [-0.28, -0.66], [-0.76, -0.98]) ||
      noTriangulo(u, v, [0.84, -0.3], [0.28, -0.66], [0.76, -0.98]),
    anel: 3,
    cor: (_x, _y, d) => (d === 1 ? '#2E2A33' : '#FFFFFF'),
    contorno: '#2E2A33',
  },
  // nuvem rendada: rosa com bolinhas
  renda: {
    dentro: (u, v) => recortado(u, v, 0.8, 0.07, 14),
    anel: 3,
    cor: (x, y, d) => (d === 1 ? '#FFFFFF' : (x * 5 + y * 3) % 7 === 0 ? (x % 2 ? '#B8D8F5' : '#FFF3A6') : '#F7B6D2'),
    contorno: '#D27FA6',
  },
  // coração listrado rosa e amarelo
  coracao: {
    dentro: (u, v) => {
      const x = u * 1.22
      const y = -v * 1.22 + 0.32
      return (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0
    },
    anel: 3,
    cor: (x, y, d) => (d === 1 ? '#E47AA6' : (x + y) % 4 < 2 ? '#F7A9C8' : '#FFE7A1'),
    contorno: '#B4507E',
  },
  // estrela fofinha com xadrez azul
  estrela: {
    dentro: (u, v) => raio(u, v) <= 0.95 * (0.6 + 0.4 * ((Math.cos(5 * (ang(u, v) + Math.PI / 2)) + 1) / 2) ** 1.4),
    anel: 3,
    cor: (x, y, d) => (d === 1 ? '#4F86C6' : (Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? '#8CC2F2' : '#D4E8FC'),
    contorno: '#3A6AA6',
  },
  // retícula de jornal/computador antigo em volta (vai sumindo pra fora)
  retro: {
    dentro: (u, v) => raio(u, v) <= 0.86,
    anel: 6,
    cor: (x, y, d) => (d <= 2 ? ((x + y) % 2 === 0 || d === 1 ? '#2E2A33' : null) : d <= 4 ? (x % 2 === 0 && y % 2 === 0 ? '#2E2A33' : null) : x % 3 === 0 && y % 3 === 0 ? '#2E2A33' : null),
    contorno: null,
  },
  // anjinho: anel azul tracejado
  anjinho: {
    dentro: (u, v) => raio(u, v) <= 0.86,
    anel: 3,
    cor: (x, y, d) => (d === 2 ? ((x + y) % 4 < 2 ? '#9CC2E5' : '#FFFFFF') : '#9CC2E5'),
    contorno: '#5F86B4',
  },
  // bruxinha: anel marrom
  bruxinha: {
    dentro: (u, v) => raio(u, v) <= 0.86,
    anel: 3,
    cor: (_x, _y, d) => (d === 1 ? '#3A2418' : '#6E4A34'),
    contorno: '#2A1A12',
  },
}

/** forma -> recorte da foto (em fração do quadrado) e o anel (svg com margem) */
const cacheForma = new Map<string, { recorte: string; anel: [string, string][]; m: number }>()
function desenhoForma(id: string) {
  const pronto = cacheForma.get(id)
  if (pronto) return pronto
  const f = FORMAS[id]
  // tudo cabe no quadrado da foto: a forma usa o miolo (N - 2m) e o anel fica na borda
  const m = f.anel + 1
  const T = N
  const miolo = N - 2 * m
  const dist = Array.from({ length: T }, () => new Array<number>(T).fill(Infinity))
  const fila: [number, number][] = []
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const u = ((x - m + 0.5) / miolo) * 2 - 1
      const v = ((y - m + 0.5) / miolo) * 2 - 1
      if (x >= m && x < m + miolo && y >= m && y < m + miolo && f.dentro(u, v)) {
        dist[y][x] = 0
        fila.push([x, y])
      }
    }
  // recorte da foto: linhas de pixels de dentro, em fração do quadrado
  let recorte = ''
  for (let y = 0; y < N; y++) {
    let x = 0
    while (x < N) {
      if (dist[y][x] !== 0) {
        x++
        continue
      }
      let fim = x
      while (fim < N && dist[y][fim] === 0) fim++
      recorte += `M${x / N} ${y / N}h${(fim - x) / N}v${1 / N}h${-(fim - x) / N}z`
      x = fim
    }
  }
  // distância (em passos de 8 vizinhos) até a foto
  for (let i = 0; i < fila.length; i++) {
    const [x, y] = fila[i]
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy
        if (nx < 0 || ny < 0 || nx >= T || ny >= T) continue
        if (dist[ny][nx] > dist[y][x] + 1) {
          dist[ny][nx] = dist[y][x] + 1
          if (dist[ny][nx] <= f.anel + 1) fila.push([nx, ny])
        }
      }
  }
  const porCor = new Map<string, string>()
  const add = (cor: string, x: number, y: number) => porCor.set(cor, (porCor.get(cor) ?? '') + `M${x} ${y}h1v1h-1z`)
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const d = dist[y][x]
      if (d >= 1 && d <= f.anel) {
        const c = f.cor(x, y, d)
        if (c) add(harmonia(c), x, y)
      } else if (d === f.anel + 1 && f.contorno) add(harmoniaContorno(f.contorno), x, y)
    }
  const out = { recorte, anel: [...porCor.entries()], m }
  cacheForma.set(id, out)
  return out
}

/** as cores das molduras puxam pro tema (como os ícones): a cor de verdade + um pouco da cor forte; o contorno escurece com o traço do tema */
const harmonia = (c: string) => `color-mix(in oklab, ${c} 78%, var(--color-forte))`
const harmoniaContorno = (c: string) => `color-mix(in oklab, ${c} 45%, var(--color-ic-traco))`

/** gradinha -> caminhos por cor (com 1 pixel de contorno em volta), em cache */
const cache = new Map<PecaId, { w: number; h: number; caminhos: [string, string][] }>()
function desenho(id: PecaId) {
  const pronto = cache.get(id)
  if (pronto) return pronto
  const p: Peca = PECAS[id]
  const h = p.grade.length + 2
  const w = Math.max(...p.grade.map((r) => r.length)) + 2
  const cheio = (x: number, y: number) => {
    const r = p.grade[y - 1]
    return !!r && x >= 1 && x - 1 < r.length && r[x - 1] !== '.'
  }
  const porCor = new Map<string, string>()
  const add = (cor: string, x: number, y: number) => porCor.set(cor, (porCor.get(cor) ?? '') + `M${x} ${y}h1v1h-1z`)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (cheio(x, y)) add(harmonia(p.cores[p.grade[y - 1][x - 1]]), x, y)
      else if (cheio(x - 1, y) || cheio(x + 1, y) || cheio(x, y - 1) || cheio(x, y + 1)) add(harmoniaContorno(p.contorno), x, y)
    }
  const out = { w, h, caminhos: [...porCor.entries()] }
  cache.set(id, out)
  return out
}

function Enfeite({ lugar: [peca, x0, y0, w, atras, espelho] }: { lugar: Lugar }) {
  const d = desenho(peca)
  // nunca sai do quadrado da foto (antes vazava e cobria o texto do lado)
  const h = (w * d.h) / d.w
  const x = Math.min(Math.max(x0, 0), 100 - w)
  const y = Math.min(Math.max(y0, 0), 100 - h)
  return (
    <svg
      viewBox={`0 0 ${d.w} ${d.h}`}
      shapeRendering="crispEdges"
      aria-hidden
      className={`pointer-events-none absolute ${atras ? 'z-0' : 'z-20'}`}
      style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, transform: espelho ? 'scaleX(-1)' : undefined }}
    >
      {d.caminhos.map(([cor, path]) => (
        <path key={cor} d={path} style={{ fill: cor }} />
      ))}
    </svg>
  )
}

/** uma peça sozinha (emblemas das missões) */
export function PecaPixel({ id, className = 'h-5 w-5' }: { id: PecaId; className?: string }) {
  const d = desenho(id)
  return (
    <svg viewBox={`0 0 ${d.w} ${d.h}`} shapeRendering="crispEdges" aria-hidden className={className} preserveAspectRatio="xMidYMid meet">
      {d.caminhos.map(([cor, path]) => (
        <path key={cor} d={path} style={{ fill: cor }} />
      ))}
    </svg>
  )
}

/** envolve a foto (ou qualquer quadrado) com a moldura escolhida. o tamanho é o do filho */
export function ComMoldura({ moldura, children, className = '' }: { moldura?: string; children: ReactNode; className?: string }) {
  const id = moldura ?? 'nenhuma'
  const lugares = LUGARES[id] ?? []
  const clip = useId().replace(/:/g, '')
  const forma = FORMAS[id] ? desenhoForma(id) : null
  const T = N
  return (
    <div className={`relative isolate shrink-0 ${className}`}>
      {lugares.filter((l) => l[4]).map((l, i) => (
        <Enfeite key={`a${i}`} lugar={l} />
      ))}
      {forma ? (
        <>
          <svg width="0" height="0" className="absolute" aria-hidden>
            <clipPath id={clip} clipPathUnits="objectBoundingBox">
              <path d={forma.recorte} />
            </clipPath>
          </svg>
          <div className="relative z-10 [&_*]:!border-0 [&_*]:!shadow-none" style={{ clipPath: `url(#${clip})` }}>
            {children}
          </div>
          <svg
            viewBox={`0 0 ${T} ${T}`}
            shapeRendering="crispEdges"
            aria-hidden
            className="pointer-events-none absolute inset-0 z-10 h-full w-full"
          >
            {forma.anel.map(([cor, path]) => (
              <path key={cor} d={path} style={{ fill: cor }} />
            ))}
          </svg>
        </>
      ) : (
        <div className="relative z-10">{children}</div>
      )}
      {lugares.filter((l) => !l[4]).map((l, i) => (
        <Enfeite key={`f${i}`} lugar={l} />
      ))}
    </div>
  )
}

/* ---------------- efeitos do card do perfil (por cima, sem atrapalhar o toque) ---------------- */
const PONTOS_BRILHO: [number, number, number][] = [
  [6, 12, 0], [88, 8, 0.6], [70, 70, 1.2], [94, 52, 0.3], [40, 6, 1.6], [16, 80, 0.9],
]
export function EfeitoCard({ efeito }: { efeito?: string }) {
  if (!efeito || efeito === 'nenhum') return null
  if (efeito === 'crt') return <div aria-hidden className="efeito-crt pointer-events-none absolute inset-0 z-30" />
  if (efeito === 'arcoiris') return <div aria-hidden className="efeito-arcoiris pointer-events-none absolute inset-x-0 top-0 z-30 h-[6px]" />
  const peca: PecaId = efeito === 'coracoes' ? 'coracao' : 'brilhinho'
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {PONTOS_BRILHO.map(([x, y, atraso], i) => (
        <span
          key={i}
          className={efeito === 'coracoes' ? 'efeito-sobe absolute' : 'efeito-pisca absolute'}
          style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${atraso}s` }}
        >
          <PecaPixel id={peca} className={efeito === 'coracoes' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
        </span>
      ))}
    </div>
  )
}
