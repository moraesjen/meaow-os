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
} satisfies Record<string, Peca>
type PecaId = keyof typeof PECAS

type Lugar = [peca: PecaId, x: number, y: number, w: number, atras?: boolean]

/** onde vai cada enfeite (o lado da foto = 100) */
const LUGARES: Record<string, Lugar[]> = {
  nenhuma: [],
  orelhas: [
    ['orelha', 4, -19, 32, true],
    ['orelha', 64, -19, 32, true],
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
    ['pata', 86, -8, 14],
    ['pata', 96, 12, 13],
    ['pata', 88, 33, 13],
    ['pata', -10, 70, 14],
    ['pata', -4, 88, 14],
  ],
  moedas: [
    ['moeda', -10, 78, 22],
    ['moeda', 8, 90, 18],
    ['moeda', 84, -9, 20],
    ['brilhinho', 78, 8, 9],
  ],
  laco: [['laco', 26, -24, 48]],
  coroa: [
    ['coroa', 26, -30, 48],
    ['brilhinho', 12, -14, 9],
    ['brilhinho', 80, -14, 9],
  ],
}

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
      if (cheio(x, y)) add(p.cores[p.grade[y - 1][x - 1]], x, y)
      else if (cheio(x - 1, y) || cheio(x + 1, y) || cheio(x, y - 1) || cheio(x, y + 1)) add(p.contorno, x, y)
    }
  const out = { w, h, caminhos: [...porCor.entries()] }
  cache.set(id, out)
  return out
}

function Enfeite({ lugar: [peca, x, y, w, atras] }: { lugar: Lugar }) {
  const d = desenho(peca)
  return (
    <svg
      viewBox={`0 0 ${d.w} ${d.h}`}
      shapeRendering="crispEdges"
      aria-hidden
      className={`pointer-events-none absolute ${atras ? 'z-0' : 'z-20'}`}
      style={{ left: `${x}%`, top: `${y}%`, width: `${w}%` }}
    >
      {d.caminhos.map(([cor, path]) => (
        <path key={cor} d={path} fill={cor} />
      ))}
    </svg>
  )
}

/** envolve a foto (ou qualquer quadrado) com a moldura escolhida. o tamanho é o do filho */
export function ComMoldura({ moldura, children, className = '' }: { moldura?: string; children: ReactNode; className?: string }) {
  const lugares = LUGARES[moldura ?? 'nenhuma'] ?? []
  return (
    <div className={`relative isolate shrink-0 ${className}`}>
      {lugares.filter((l) => l[4]).map((l, i) => (
        <Enfeite key={`a${i}`} lugar={l} />
      ))}
      <div className="relative z-10">{children}</div>
      {lugares.filter((l) => !l[4]).map((l, i) => (
        <Enfeite key={`f${i}`} lugar={l} />
      ))}
    </div>
  )
}
