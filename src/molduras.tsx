import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ImgNova } from './ui'
import { EFEITOS_NOVOS, EMBLEMAS_NOVOS, EMBLEMAS_SUAVES, MOLDURAS_CARD, MOLDURAS_NOVAS, MOLDURAS_REDESENHADAS, PADROES_CARD, type MolduraNova } from './novos'

/* ============================================================
   molduras da foto do perfil (estilo as decorações de avatar do discord), em pixel art.
   cada enfeite é uma gradezinha de letras (cada letra uma cor); o contorno escuro é gerado sozinho em volta.
   posições em % do lado da foto: x/y do canto de cima à esquerda, w = largura. "atras" fica por trás da foto.
   a foto fica sempre inteira e quadrada: a moldura é uma faixa na borda dela, e os enfeites só saem pra cima.
   as cores puxam um pouco pro tema (harmonia).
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
  /* símbolos dos emblemas das missões */
  maconha: {
    grade: ['..........G..........', '..........G..........', '.........GGG.........', '...GG....GGG....GG...', '...GGG...GGG...GGG...', '...GGGGKGGGGGKGGGG...', '...GGGGGGGGGGGGGGG...', '....GGGGGGGGGGGGG....', '.G.GGGGGKGGGKGGGGG.G.', '.GGGGGGGKGGGKGGGGGGG.', '.GGGGGGGGGGGGGGGGGGG.', '..GGGGGGGGGGGGGGGGG..', '...GGGGGGGGGGGGGGG...', '....KGGGGGGGGGGGK....', '....GGGGGGGGGGGGG....', '...GGGGGGGGGGGGGGG...', '..........G..........', '..........G..........', '..........G..........'],
    cores: { G: '#52B85A', K: '#1F4D23' },
    contorno: '#1F4D23',
  },
  fogo: {
    grade: ['...R...', '..RR...', '..RRR.R', '.RRYRRR', 'RRYYYRR', 'RYYWYYR', '.RYYYR.', '..RRR..'],
    cores: { R: '#F26B3A', Y: '#FFC94A', W: '#FFF6C8' },
    contorno: '#7A2A12',
  },
  relogio: {
    grade: ['..WWW..', '.WWKWW.', 'WWWKWWW', 'WWWKKWW', 'WWWWWWW', '.WWWWW.', '..WWW..'],
    cores: { W: '#FFF3D6', K: '#3A2E2E' },
    contorno: '#7A5A3A',
  },
  mapa: {
    grade: ['BBYYGG', 'BYYRGG', 'BBYYRG', 'BRYYGG', 'BBRYGG', 'BYYYGG'],
    cores: { B: '#8CC2F2', Y: '#FFE7A1', G: '#A8DC9A', R: '#E8505B' },
    contorno: '#4A5A6A',
  },
  paleta: {
    grade: ['.WWWWW.', 'WRWWBWW', 'WWWWWYW', 'WGW..WW', 'WWW..W.', '.WWWW..'],
    cores: { W: '#F4D9B0', R: '#F4628A', B: '#6FA8F5', Y: '#F8D94A', G: '#7BD389' },
    contorno: '#7A5A3A',
  },
  nota: {
    grade: ['WWWWP.', 'WKKKWW', 'WWWWWW', 'WKKKKW', 'WWWWWW', 'WKKWWW', 'WWWWWW'],
    cores: { W: '#FFFFFF', K: '#B9B4C8', P: '#F7A9C8' },
    contorno: '#6B6577',
  },
  boleto: {
    grade: ['WWWWWWW', 'WKKKKKW', 'WWWWWWW', 'WKKKWWW', 'WWWWWWG', 'WGWWWGW', 'WWGWGWW', 'WWWGWWW'],
    cores: { W: '#FFFFFF', K: '#2E2A33', G: '#7BD389' },
    contorno: '#6B6577',
  },
  carrinho: {
    grade: ['KK......', '.KKKKKKK', '.KRYRGRK', '.KRRRRRK', '..KRRRK.', '..KKKKK.', '..O...O.'],
    cores: { K: '#6B6577', R: '#F7A9C8', Y: '#F8D94A', G: '#7BD389', O: '#2E2A33' },
    contorno: '#3A3442',
  },
  osso: {
    grade: ['WW.....WW', 'WWWWWWWWW', '.WWWWWWW.', 'WWWWWWWWW', 'WW.....WW'],
    cores: { W: '#FFF8EC' },
    contorno: '#8A7A66',
  },
  sacola: {
    grade: ['..KKKK..', '..K..K..', '.BBBBBB.', '.BBBBBB.', '.BBGGBB.', '.BBGGBB.', '.BBBBBB.', '.BBBBBB.'],
    cores: { K: '#8A5A2E', B: '#E3C08A', G: '#52B85A' },
    contorno: '#6B4A2A',
  },
  balanca: {
    grade: ['...KK...', '..K..K..', '.GGGGGG.', '.GGLGGG.', 'GGGGGGGG', 'GGGGGGGG'],
    cores: { K: '#6B6577', G: '#AEB8C4', L: '#E6ECF2' },
    contorno: '#3A3442',
  },
} satisfies Record<string, Peca>
export type PecaId = keyof typeof PECAS

type Lugar = [peca: PecaId, x: number, y: number, w: number, atras?: boolean, espelho?: boolean]

/**
 * onde vai cada enfeite (o lado da foto = 100). y negativo = sai pra cima da foto (orelhas, coroa, laço...):
 * esse espaço é reservado em cima, então nada cobre texto. dos lados e embaixo nunca sai do quadrado.
 */
const LUGARES: Record<string, Lugar[]> = {
  nenhuma: [],
  orelhas: [
    ['orelha', 4, -19, 28],
    ['orelha', 68, -19, 28, false, true],
  ],
  estrelas: [
    ['brilho', 0, -10, 18],
    ['brilhinho', 84, 2, 10],
    ['brilhinho', 86, 84, 10],
  ],
  coracoes: [
    ['coracao', 0, -9, 18],
    ['coracao', 84, -6, 14],
    ['coracao', 86, 86, 12],
  ],
  flores: [
    ['flor', 0, -12, 22],
    ['folha', 20, -6, 9],
    ['florAzul', 82, -8, 16],
  ],
  nuvem: [
    ['nuvem', 28, -17, 44],
    ['brilhinho', 86, 2, 9],
  ],
  patinhas: [
    ['pata', 0, -10, 15],
    ['pata', 16, -4, 12],
    ['pata', 84, 84, 13],
  ],
  moedas: [
    ['moeda', 82, -10, 18],
    ['moeda', 68, -6, 14],
    ['brilhinho', 2, 86, 9],
  ],
  laco: [['laco', 28, -22, 44]],
  coroa: [
    ['coroa', 30, -26, 40],
    ['brilhinho', 14, -10, 9],
    ['brilhinho', 78, -10, 9],
  ],
  gatinho: [
    ['orelha', 4, -19, 28],
    ['orelha', 68, -19, 28, false, true],
  ],
  renda: [['laco', 34, -16, 32]],
  coracao: [['coracao', 38, -14, 24]],
  estrela: [
    ['estrelinha', 0, -10, 18],
    ['estrelinha', 84, -6, 14],
  ],
  retro: [['brilho', 80, -10, 18]],
  anjinho: [
    ['asa', 0, -16, 26],
    ['asa', 74, -16, 26, false, true],
  ],
  bruxinha: [
    ['chapeu', 2, -32, 40],
    ['estrelinha', 84, -6, 14],
  ],
}

/* ---------------- moldura quadrada: uma faixa de pixels na borda da foto (a foto continua inteira, quadrada) ---------------- */

/** a foto vira uma grade N x N; a faixa ocupa as bordas */
const N = 36
interface Faixa {
  /** grossura da faixa em pixels da grade (sem contar o contorno de fora) */
  anel: number
  /** cor de cada pixel da faixa (d = 1 é o colado na foto); null = vazio (a foto aparece) */
  cor: (x: number, y: number, d: number) => string | null
  /** contorno de fora (null = sem) */
  contorno: string | null
}

const FAIXAS: Record<string, Faixa> = {
  // gatinho: preto e branco
  gatinho: { anel: 2, cor: (_x, _y, d) => (d === 1 ? '#2E2A33' : '#FFFFFF'), contorno: '#2E2A33' },
  // nuvem rendada: rosa com bolinhas
  renda: { anel: 2, cor: (x, y, d) => (d === 1 ? '#FFFFFF' : (x * 5 + y * 3) % 7 === 0 ? (x % 2 ? '#B8D8F5' : '#FFF3A6') : '#F7B6D2'), contorno: '#D27FA6' },
  // coração: listrado rosa e amarelo
  coracao: { anel: 2, cor: (x, y, d) => (d === 1 ? '#E47AA6' : (x + y) % 4 < 2 ? '#F7A9C8' : '#FFE7A1'), contorno: '#B4507E' },
  // estrela: xadrez azul
  estrela: { anel: 2, cor: (x, y, d) => (d === 1 ? '#4F86C6' : (Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? '#8CC2F2' : '#D4E8FC'), contorno: '#3A6AA6' },
  // retícula: pontinhos de computador antigo, sumindo pra dentro
  retro: { anel: 3, cor: (x, y, d) => (d === 3 ? '#2E2A33' : d === 2 ? ((x + y) % 2 === 0 ? '#2E2A33' : null) : x % 2 === 0 && y % 2 === 0 ? '#2E2A33' : null), contorno: null },
  // anjinho: azul tracejado
  anjinho: { anel: 2, cor: (x, y, d) => (d === 2 ? ((x + y) % 4 < 2 ? '#9CC2E5' : '#FFFFFF') : '#9CC2E5'), contorno: '#5F86B4' },
  // bruxinha: marrom
  bruxinha: { anel: 2, cor: (_x, _y, d) => (d === 1 ? '#3A2418' : '#6E4A34'), contorno: '#2A1A12' },
}

const cacheFaixa = new Map<string, [string, string][]>()
function desenhoFaixa(id: string) {
  const pronto = cacheFaixa.get(id)
  if (pronto) return pronto
  const f = FAIXAS[id]
  const porCor = new Map<string, string>()
  const add = (cor: string, x: number, y: number) => porCor.set(cor, (porCor.get(cor) ?? '') + `M${x} ${y}h1v1h-1z`)
  const borda = f.contorno ? 1 : 0
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const k = Math.min(x, y, N - 1 - x, N - 1 - y)
      if (k < borda) add(harmoniaContorno(f.contorno ?? '#000'), x, y)
      else if (k < borda + f.anel) {
        const c = f.cor(x, y, borda + f.anel - k)
        if (c) add(harmonia(c), x, y)
      }
    }
  const out = [...porCor.entries()]
  cacheFaixa.set(id, out)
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
  // dos lados e embaixo nunca sai do quadrado da foto (antes vazava e cobria o texto do lado); pra cima pode (o espaço é reservado)
  const h = (w * d.h) / d.w
  const x = Math.min(Math.max(x0, 0), 100 - w)
  const y = Math.min(y0, 100 - h)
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
  const novo = EMBLEMAS_NOVOS[id]
  return (
    <>
      {novo && <ImgNova src={novo} nitida={!EMBLEMAS_SUAVES.has(id)} className={`so-novo ${className}`} />}
      <PecaCodigo id={id} className={`${novo ? 'so-classico ' : ''}${className}`} />
    </>
  )
}

function PecaCodigo({ id, className }: { id: PecaId; className: string }) {
  const d = desenho(id)
  return (
    <svg viewBox={`0 0 ${d.w} ${d.h}`} shapeRendering="crispEdges" aria-hidden className={className} preserveAspectRatio="xMidYMid meet">
      {d.caminhos.map(([cor, path]) => (
        <path key={cor} d={path} style={{ fill: cor }} />
      ))}
    </svg>
  )
}

/** quanto (em % do lado da foto) os enfeites saem pra cima */
function topoDe(lugares: Lugar[]) {
  return Math.max(0, ...lugares.map(([, , y]) => -y))
}

/** envolve a foto (ou qualquer quadrado) com a moldura escolhida. o tamanho é o do filho + o espaço dos enfeites que saem pra cima */
export function ComMoldura({ moldura, children, className = '' }: { moldura?: string; children: ReactNode; className?: string }) {
  const id = moldura ?? 'nenhuma'
  const nova = MOLDURAS_NOVAS.find((m) => m.id === id)
  if (nova) return <MolduraDesenho m={nova} className={className}>{children}</MolduraDesenho>
  const redesenhada = MOLDURAS_REDESENHADAS[id]
  if (redesenhada)
    return (
      <>
        <MolduraDesenho m={redesenhada} className={`so-novo ${className}`}>{children}</MolduraDesenho>
        <MolduraCodigo moldura={id} className={`so-classico ${className}`}>{children}</MolduraCodigo>
      </>
    )
  return <MolduraCodigo moldura={id} className={className}>{children}</MolduraCodigo>
}

/** quanto a moldura desenhada passa do quadrado da foto (de cada lado, em % do lado) */
const SOBRA = 7.5

/**
 * moldura desenhada (public/novos): o layout fica igual ao de sem moldura (a foto ocupa o mesmo quadrado).
 * a moldura cabe nesse quadrado (passando só um pouquinho, SOBRA%) e a foto encolhe pra dentro do buraco dela
 */
function MolduraDesenho({ m, children, className }: { m: MolduraNova; children: ReactNode; className: string }) {
  const [bx, by, bw, bh] = m.buraco
  const k = 1 + (2 * SOBRA) / 100 // a moldura tem o lado da foto + a sobra
  // o buraco, em % do quadrado da foto
  const lado = Math.min(bw, bh) * k
  const x = -SOBRA + (bx + (bw - Math.min(bw, bh)) / 2) * k
  const y = -SOBRA + (by + (bh - Math.min(bw, bh)) / 2) * k
  // a sobra da moldura ganha um respiro do mesmo tamanho em volta (mede a foto: 88px na home, 48px na lista...)
  const ref = useRef<HTMLDivElement>(null)
  const [respiro, setRespiro] = useState(0)
  useLayoutEffect(() => {
    if (ref.current) setRespiro(Math.round((ref.current.offsetWidth * SOBRA) / 100))
  }, [])
  return (
    <div ref={ref} className={`relative isolate w-fit shrink-0 ${className}`} style={{ margin: respiro }}>
      <div
        className={`relative z-10 ${m.redonda ? 'overflow-hidden rounded-full' : ''}`}
        style={{ transform: `translate(${x}%, ${y}%) scale(${lado / 100})`, transformOrigin: '0 0' }}
      >
        {children}
      </div>
      <ImgNova
        src={m.src}
        nitida={!!m.nitida}
        encher
        className="pointer-events-none z-20"
        style={{ position: 'absolute', inset: `${-SOBRA}%` }}
      />
    </div>
  )
}

function MolduraCodigo({ moldura, children, className = '' }: { moldura: string; children: ReactNode; className?: string }) {
  const id = moldura
  const lugares = LUGARES[id] ?? []
  const faixa = FAIXAS[id] ? desenhoFaixa(id) : null
  const topo = topoDe(lugares)
  return (
    <div className={`relative isolate w-fit shrink-0 ${className}`}>
      {/* espaço reservado pros enfeites de cima (padding em % = % da largura, que é a da foto) */}
      {topo > 0 && <div aria-hidden style={{ paddingTop: `${topo}%` }} />}
      <div className="relative">
        {lugares.filter((l) => l[4]).map((l, i) => (
          <Enfeite key={`a${i}`} lugar={l} />
        ))}
        <div className="relative z-10">{children}</div>
        {faixa && (
          <svg viewBox={`0 0 ${N} ${N}`} shapeRendering="crispEdges" aria-hidden className="pointer-events-none absolute inset-0 z-10 h-full w-full">
            {faixa.map(([cor, path]) => (
              <path key={cor} d={path} style={{ fill: cor }} />
            ))}
          </svg>
        )}
        {lugares.filter((l) => !l[4]).map((l, i) => (
          <Enfeite key={`f${i}`} lugar={l} />
        ))}
      </div>
    </div>
  )
}

/* ---------------- moldura do card do perfil (novidade, desenhos de public/novos/cards) ---------------- */

/** janela: o desenho vira a borda do card (border-image: os cantos ficam, o meio estica). a borda ocupa espaço, então não cobre o conteúdo */
export function estiloMolduraCard(id?: string): CSSProperties | undefined {
  const m = MOLDURAS_CARD.find((x) => x.id === id)
  if (!m) return undefined
  if (m.tipo === 'padrao') {
    // a borda é um fundo só dela: a cor de destaque do tema + o padrãozinho repetindo por cima; o miolo continua a janela
    return {
      borderStyle: 'solid',
      borderWidth: '8px',
      borderColor: 'transparent',
      background: `linear-gradient(var(--color-janela), var(--color-janela)) padding-box, ${PADROES_CARD[m.id]} border-box, linear-gradient(var(--color-destaque), var(--color-destaque)) border-box`,
      boxShadow: 'inset 0 0 0 2px var(--color-linha), 0 0 0 2px var(--color-linha)',
    }
  }
  if (m.tipo !== 'janela' || !m.corte) return undefined
  const [c, d, b, e] = m.corte
  // o desenho tem ~460px; a borda aparece com ~1/4 do tamanho dele (1,2px pra cada 1%): fina o bastante pra não comer o card
  const px = (v: number) => `${Math.max(3, Math.round(v * 1.2))}px`
  return {
    borderStyle: 'solid',
    borderWidth: `${px(c)} ${px(d)} ${px(b)} ${px(e)}`,
    // round: as bordas repetem o desenho (esticar deixava feio)
    borderImage: `url("${m.src}") ${c}% ${d}% ${b}% ${e}% round`,
    imageRendering: m.nitida ? 'pixelated' : undefined,
    boxShadow: 'none',
  }
}

/** faixa: o enfeite sai pra fora do topo do card, por cima (sem pegar o toque) */
export function FaixaCard({ id }: { id?: string }) {
  const m = MOLDURAS_CARD.find((x) => x.id === id)
  if (!m || m.tipo !== 'faixa') return null
  // cada faixa tem a altura dela (o desenho fica na proporção certa, centralizado); metade sai pra cima do card
  const alt = m.alt ?? 40
  // desenho curto (um buquê): repete lado a lado pra cobrir o topo todo, na mesma altura das faixas compridas
  if (m.repete)
    return (
      <span
        aria-hidden
        className="pointer-events-none absolute z-40"
        style={{ left: '-2%', width: '104%', top: `${-Math.round(alt * 0.55)}px`, height: `${alt}px`, background: `url("${m.src}") center / auto 100% repeat-x` }}
      />
    )
  return (
    <ImgNova
      src={m.src}
      nitida={!!m.nitida}
      veu={0.08}
      className="pointer-events-none z-40"
      style={{ position: 'absolute', left: '-2%', width: '104%', top: `${-Math.round(alt * 0.55)}px`, height: `${alt}px` }}
    />
  )
}

/* ---------------- efeitos do card do perfil (por cima, sem atrapalhar o toque) ---------------- */
const PONTOS_BRILHO: [number, number, number][] = [
  [6, 12, 0], [88, 8, 0.6], [70, 70, 1.2], [94, 52, 0.3], [40, 6, 1.6], [16, 80, 0.9],
]
export function EfeitoCard({ efeito }: { efeito?: string }) {
  if (!efeito || efeito === 'nenhum') return null
  const novo = EFEITOS_NOVOS[efeito]
  if (efeito === 'arcoiris')
    return (
      <>
        <div aria-hidden className={`efeito-arcoiris pointer-events-none absolute inset-x-0 top-0 z-30 h-[6px] ${novo ? 'so-classico' : ''}`} />
        {/* a faixa de brilhinhos tem 458x55: na largura do card fica com ~1/8 da largura de altura, e sai um pouco pra cima */}
        {novo && (
          <ImgNova
            src={novo}
            nitida={false}
            veu={0.08}
            className="so-novo pointer-events-none z-30"
            style={{ position: 'absolute', left: 0, right: 0, top: '-14px', width: '100%', aspectRatio: '458 / 55' }}
          />
        )}
      </>
    )
  const peca: PecaId = efeito === 'coracoes' ? 'coracao' : 'brilhinho'
  const tam = efeito === 'coracoes' ? 'h-3 w-3' : 'h-3.5 w-3.5'
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {PONTOS_BRILHO.map(([x, y, atraso], i) => (
        <span
          key={i}
          className={efeito === 'coracoes' ? 'efeito-sobe absolute' : 'efeito-pisca absolute'}
          style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${atraso / 2}s` }}
        >
          {novo && <ImgNova src={novo} className={`so-novo ${tam}`} />}
          <PecaCodigo id={peca} className={`${novo ? 'so-classico ' : ''}${tam}`} />
        </span>
      ))}
    </div>
  )
}
