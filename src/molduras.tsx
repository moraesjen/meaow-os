import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ImgNova } from './ui'
import { EFEITOS_NOVOS, EMBLEMAS_NOVOS, EMBLEMAS_SUAVES, MOLDURAS_NOVAS, MOLDURAS_REDESENHADAS, type MolduraNova } from './novos'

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
    grade: ['.L...L...L.', '.Y...Y...Y.', 'YY..YYY..YY', 'YYYYYYYYYYY', 'YRYYBYBYYRY', 'YYYYYYYYYYY', 'OOOOOOOOOOO'],
    cores: { Y: '#FFD24A', O: '#E3A21A', R: '#F04A6A', B: '#5EB6F2', L: '#FFFFFF' },
    contorno: '#6E4A0E',
  },
  coracaoGrande: {
    grade: ['.XX...XX.', 'XLXX.XXXX', 'XLXXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....'],
    cores: { X: '#F4628A', L: '#FFFFFF' },
    contorno: '#5A1A2E',
  },
  coracaozinho: {
    grade: ['XX.XX', 'XXXXX', '.XXX.', '..X..'],
    cores: { X: '#F7A0C4' },
    contorno: '#8A2E5A',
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

/**
 * um enfeite: [peça, centro x, base, escala?, atrás?, espelhado?] — em % do lado da foto.
 * base = onde o enfeite termina embaixo: 0 é a beirada de cima da foto. a borda (faixa) tem 3 pixels (8,3%),
 * então com base até ~7 o enfeite só apoia na borda e nunca cobre a foto.
 * o pixel do enfeite é do mesmo tamanho do pixel da borda (escala 1), pra tudo parecer o mesmo desenho.
 */
type Lugar = [peca: PecaId, cx: number, base: number, escala?: number, atras?: boolean, espelho?: boolean]

/** os enfeites ficam todos em cima: apoiados na borda, sem pegar na foto */
const LUGARES: Record<string, Lugar[]> = {
  nenhuma: [],
  gatinho: [
    ['orelha', 21, 7],
    ['orelha', 79, 7, 1, false, true],
  ],
  estrelas: [
    ['brilho', 14, 7],
    ['brilhinho', 32, 3],
    ['brilhinho', 86, 6],
  ],
  coracoes: [
    ['coracaozinho', 22, 6],
    ['coracao', 50, 7],
    ['coracaozinho', 78, 6, 1, false, true],
  ],
  flores: [
    ['flor', 14, 8],
    ['folha', 28, 6],
    ['folha', 74, 6, 1, false, true],
    ['florAzul', 87, 7],
  ],
  nuvem: [
    ['nuvem', 50, 7],
    ['brilhinho', 84, 4],
    ['brilhinho', 16, 4],
  ],
  moedas: [
    ['moeda', 72, 6],
    ['moeda', 86, 7],
    ['brilhinho', 14, 5],
  ],
  laco: [['laco', 50, 8]],
  coroa: [
    ['brilhinho', 22, 4],
    ['coroa', 50, 6],
    ['brilhinho', 78, 4],
  ],
  coracao: [['coracaoGrande', 50, 7]],
  retro: [['brilho', 86, 7]],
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
  // brilhinhos: lilás com pontinhos amarelos
  estrelas: { anel: 2, cor: (x, y, d) => (d === 1 ? '#B8A6F0' : (x + y) % 4 === 0 ? '#FFF3A6' : '#E4DBFF'), contorno: '#6A5AA6' },
  // coraçõezinhos: rosa com rosinha clarinho
  coracoes: { anel: 2, cor: (x, y, d) => (d === 1 ? '#F4628A' : (x + y) % 3 === 0 ? '#FFFFFF' : '#FFC2D6'), contorno: '#8A2E5A' },
  // jardim: verdinho com florzinhas
  flores: { anel: 2, cor: (x, y, d) => (d === 1 ? '#6CB85A' : (x * 3 + y) % 7 === 0 ? '#F9A8C9' : '#C8EBAA'), contorno: '#2E5A1F' },
  // nas nuvens: azul claro e branco
  nuvem: { anel: 2, cor: (_x, _y, d) => (d === 1 ? '#B8D8F5' : '#FFFFFF'), contorno: '#7FA3C9' },
  // moedinhas: dourado com brilho
  moedas: { anel: 2, cor: (x, y, d) => (d === 1 ? '#E3A21A' : (x + y) % 4 < 2 ? '#FFD24A' : '#FFE98A'), contorno: '#6E4A0E' },
  // lacinho: rosa com bolinhas brancas
  laco: { anel: 2, cor: (x, y, d) => (d === 1 ? '#E0607E' : (x + y) % 3 === 0 ? '#FFFFFF' : '#F7A9C0'), contorno: '#6A1F38' },
  // coroinha: ouro com pedrinhas
  coroa: { anel: 2, cor: (x, y, d) => (d === 1 ? '#E3A21A' : (x + y) % 6 === 0 ? ((x + y) % 12 === 0 ? '#F04A6A' : '#5EB6F2') : '#FFD24A'), contorno: '#6E4A0E' },
  // coração: listrado rosa e amarelo
  coracao: { anel: 2, cor: (x, y, d) => (d === 1 ? '#E47AA6' : (x + y) % 4 < 2 ? '#F7A9C8' : '#FFE7A1'), contorno: '#B4507E' },
  // retícula: pontinhos de computador antigo, sumindo pra dentro
  retro: { anel: 3, cor: (x, y, d) => (d === 3 ? '#2E2A33' : d === 2 ? ((x + y) % 2 === 0 ? '#2E2A33' : null) : x % 2 === 0 && y % 2 === 0 ? '#2E2A33' : null), contorno: null },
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

/** um pixel do enfeite = um pixel da borda */
const PX = 100 / N

/** tamanho e lugar de um enfeite, em % do lado da foto */
function caixaEnfeite([peca, cx, base, escala = 1]: Lugar) {
  const d = desenho(peca)
  const w = d.w * PX * escala
  const h = d.h * PX * escala
  // dos lados nunca sai do quadrado da foto (não cobre o texto do lado); pra cima pode (o espaço é reservado)
  return { d, w, h, x: Math.min(Math.max(cx - w / 2, 0), 100 - w), y: base - h }
}

function Enfeite({ lugar }: { lugar: Lugar }) {
  const { d, w, x, y } = caixaEnfeite(lugar)
  const [, , , , atras, espelho] = lugar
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
  return Math.max(0, ...lugares.map((l) => -caixaEnfeite(l).y))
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
  const sobra = m.sobra ?? SOBRA
  const k = 1 + (2 * sobra) / 100 // a moldura tem o lado da foto + a sobra
  // o buraco, em % do quadrado da foto
  const lado = Math.min(bw, bh) * k
  const x = -sobra + (bx + (bw - Math.min(bw, bh)) / 2) * k
  const y = -sobra + (by + (bh - Math.min(bw, bh)) / 2) * k
  // a sobra da moldura ganha um respiro do mesmo tamanho em volta (mede a foto: 88px na home, 48px na lista...)
  const ref = useRef<HTMLDivElement>(null)
  const [respiro, setRespiro] = useState(0)
  useLayoutEffect(() => {
    if (ref.current) setRespiro(Math.round((ref.current.offsetWidth * sobra) / 100))
  }, [sobra])
  return (
    <div ref={ref} className={`relative isolate w-fit shrink-0 ${className}`} style={{ margin: respiro }}>
      <div
        className={`relative z-10 ${m.redonda ? 'overflow-hidden rounded-full' : ''}`}
        style={{
          transform: `translate(${x}%, ${y}%) scale(${lado / 100})`,
          transformOrigin: '0 0',
          // recorte no formato do buraco (ex.: coração)
          ...(m.mascara ? { WebkitMaskImage: `url("${m.mascara}")`, maskImage: `url("${m.mascara}")`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' } : {}),
        }}
      >
        {children}
      </div>
      <ImgNova
        src={m.src}
        nitida={!!m.nitida}
        veu={m.veu ?? 0.12}
        encher
        className="pointer-events-none z-20"
        style={{ position: 'absolute', inset: `${-sobra}%` }}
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
