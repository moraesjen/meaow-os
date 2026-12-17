import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, InputHTMLAttributes, ReactNode } from 'react'
import type { MoodId, Profile } from './types'
import { BARRA, DAY_PRESETS, DIAS, DIAS_LETRA, moodLabel, SEMANA } from './data'
import { formatMoneyInput } from './lib'
import { HUMORES_NOVOS, ICONES_ESCALA, ICONES_NOVOS, ICONES_SUAVES } from './novos'

/* ============================================================
   Design system 8-bit: pixel cards, botões de texto, campos
   cada card é uma janelinha de OS antigo: barra de título com três coraçõezinhos
   ============================================================ */

/** moldura do pixel card (sem fundo): borda com cantos de pixel + sombra suave. use sozinha quando o card tiver cor de destaque */
export const CARD_FRAME = 'moldura shadow-[3px_3px_0_0_var(--color-sombra)]'
export const CARD = `bg-janela ${CARD_FRAME}`

/** coração pixel 7x6 (sem contorno, como os da barra de título das janelinhas) */
const CORACAO_D = 'M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z'
export const Coracao = ({ className = 'h-[9px] w-[10.5px]', cor = 'fill-forte' }: { className?: string; cor?: string }) => (
  <svg viewBox="0 0 7 6" className={`shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden>
    <path d={CORACAO_D} className={cor} />
  </svg>
)

/**
 * os três coraçõezinhos da barra de título (forte, contraste e branco).
 * meio: troca o do meio quando a barra já é da cor de contraste · ultimo: troca o branco quando o fundo é quase branco
 */
export const Coracoes = ({ meio = 'fill-destaque', ultimo = 'fill-white', className = '', tamanho }: { meio?: string; ultimo?: string; className?: string; tamanho?: string }) => (
  <span className={`flex shrink-0 items-center gap-[3px] ${className}`} aria-hidden>
    <Coracao className={tamanho} cor="fill-forte" />
    <Coracao className={tamanho} cor={meio} />
    <Coracao className={tamanho} cor={ultimo} />
  </span>
)

/** os três botõezinhos de janela (minimizar, maximizar, fechar) da barra de título: só enfeite */
const DESENHO_BOTAO = { min: 'M2 6h5v1H2z', max: 'M2 2h5v5H2zM3 3v3h3V3z', x: 'M2 2h1v1H2zM6 2h1v1H6zM3 3h1v1H3zM5 3h1v1H5zM4 4h1v1H4zM3 5h1v1H3zM5 5h1v1H5zM2 6h1v1H2zM6 6h1v1H6z' }
export function BotoesJanela() {
  return (
    <span className="flex shrink-0 gap-1" aria-hidden>
      {(['min', 'max', 'x'] as const).map((k) => (
        <svg key={k} viewBox="0 0 9 9" className="h-[18px] w-[18px] moldura relevo bg-campo" shapeRendering="crispEdges">
          <path d={DESENHO_BOTAO[k]} className="fill-tinta" fillRule="evenodd" />
        </svg>
      ))}
    </span>
  )
}

export function PixelCard({ title, action, help, children, className = '', bodyClass = 'p-4', headerClass = '', style, recolhe }: {
  title?: ReactNode
  action?: ReactNode
  /** "como funciona" do card: fica escondido atrás de um [ ? ] ao lado do título */
  help?: ReactNode
  children: ReactNode
  className?: string
  bodyClass?: string
  headerClass?: string
  style?: CSSProperties
  /** card comprido (muitas opções): começa fechado, com uma setinha no título pra abrir */
  recolhe?: boolean
}) {
  const [helpOpen, setHelpOpen] = useState(false)
  const [aberto, setAberto] = useState(!recolhe)
  if (recolhe)
    action = (
      <span className="flex items-center gap-2">
        {action}
        <TxtBtn onClick={() => setAberto((a) => !a)} title={aberto ? 'recolher' : 'abrir'}>
          {aberto ? '▲' : '▼'}
        </TxtBtn>
      </span>
    )
  // barra de título na cor de faixa do tema; um headerClass com cor própria (ex: bg-destaque) fica no lugar dela
  const corPropria = /(^|\s)bg-/.test(headerClass)
  return (
    <section className={`${CARD} ${className}`} style={style}>
      {title != null && (
        <header className={`flex min-h-[48px] items-center justify-between gap-2 border-b-2 border-linha px-3 py-1 ${corPropria ? '' : 'bg-faixa'} ${headerClass}`}>
          <div className="flex min-w-0 items-center gap-2">
            <Coracoes meio={corPropria ? 'fill-white' : 'fill-destaque'} />
            <div className="flex min-w-0 items-center gap-2.5">
              {/* título comprido corta com reticências em vez de passar por cima do [ ? ] e dos botões */}
              <h2 className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap font-pixel text-xl leading-none lowercase [&>*]:inline-flex [&>*]:align-middle">{title}</h2>
              {help != null && <QBtn open={helpOpen} onClick={() => setHelpOpen((o) => !o)} />}
            </div>
          </div>
          {/* os botõezinhos de janela são enfeite: só com título curto (senão o título é cortado por causa deles) */}
          {action ? <div className="shrink-0">{action}</div> : typeof title === 'string' && title.length + (help != null ? 5 : 0) <= 17 ? <BotoesJanela /> : null}
        </header>
      )}
      {/* a explicação fica num bloco próprio, com o mesmo respiro em todo card (o corpo pode ser grid, lista colada etc.) */}
      {help != null && helpOpen && (
        <div className={bodyClass.trim() ? 'px-4 pb-1 pt-4' : 'p-3'}>
          <HelpBox>{help}</HelpBox>
        </div>
      )}
      {aberto && <div className={bodyClass}>{children}</div>}
    </section>
  )
}

/** Botão de texto estilo terminal: [ label ] */
export function TxtBtn({ children, onClick, active, danger, className = '', title, disabled }: {
  children: ReactNode
  onClick?: () => void
  active?: boolean
  danger?: boolean
  className?: string
  title?: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`min-h-9 whitespace-nowrap px-1.5 text-xs font-bold transition-colors active:translate-y-px disabled:opacity-30 ${
        active ? 'bg-forte text-white' : danger ? 'text-perigo hover:bg-perigo hover:text-white' : 'hover:bg-forte hover:text-white'
      } ${className}`}
    >
      [ {children} ]
    </button>
  )
}

/** Botão de bloco com moldura rosa e sombra suave. tone "neon" = ação principal (rosa chiclete) */
export function BlockBtn({ children, onClick, tone = 'white', size = 'md', className = '', disabled }: {
  children: ReactNode
  onClick?: () => void
  tone?: 'white' | 'neon' | 'salmao'
  size?: 'md' | 'sm'
  className?: string
  disabled?: boolean
}) {
  const bg = tone === 'neon' ? 'bg-destaque' : tone === 'salmao' ? 'bg-salmao' : 'bg-campo'
  const sz = size === 'sm' ? 'min-h-[38px] px-2.5 py-1' : 'min-h-[46px] px-3 py-2'
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap moldura relevo text-xs font-bold active:translate-x-[1px] active:translate-y-[1px] disabled:opacity-40 ${sz} ${bg} ${className}`}
    >
      {children}
    </button>
  )
}

/** Abas internas / escolha exclusiva (ex: dia · cronograma fixo). flat = sem sombra, p/ dentro de cards */
export function Segmented<T extends string>({ options, value, onChange, flat }: {
  options: { id: T; label: string }[]
  value: T
  onChange: (v: T) => void
  flat?: boolean
}) {
  return (
    <div className={`flex bg-campo ${flat ? 'moldura' : CARD}`} role="tablist">
      {options.map((o, i) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={`flex-1 px-2 text-xs font-bold ${flat ? 'min-h-[38px]' : 'min-h-[44px]'} ${i > 0 ? (flat ? 'border-l-2 border-linha' : 'border-l-2 border-linha') : ''} ${
            value === o.id ? 'bg-forte text-white' : 'active:bg-destaque'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Checkbox ASCII: [X] / [ ] */
export function Check({ checked, onToggle, label, meta }: { checked: boolean; onToggle: () => void; label: ReactNode; meta?: ReactNode }) {
  return (
    <button type="button" onClick={onToggle} className="flex min-h-[44px] w-full items-center gap-2 text-left text-sm">
      <span className={`shrink-0 font-bold ${checked ? 'bg-destaque' : ''}`}>{checked ? '[X]' : '[ ]'}</span>
      <span className={`min-w-0 flex-1 ${checked ? 'text-tinta-clara line-through' : ''}`}>{label}</span>
      {meta}
    </button>
  )
}

/** Seletor de dias da semana (S T Q Q S S D) com atalhos */
export function DayChips({ value, onChange }: { value: number[]; onChange: (d: number[]) => void }) {
  const same = (a: number[], b: number[]) => [...a].sort().join() === [...b].sort().join()
  const toggle = (d: number) => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d].sort())
  return (
    <div className="space-y-1.5">
      <div className="flex gap-1">
        {SEMANA.map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={value.includes(d)}
            aria-label={DIAS[d]}
            title={DIAS[d]}
            onClick={() => toggle(d)}
            className={`h-10 w-10 moldura text-xs font-bold ${value.includes(d) ? 'bg-forte text-white' : 'bg-campo'}`}
          >
            {DIAS_LETRA[d]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1">
        {DAY_PRESETS.map((p) => (
          <TxtBtn key={p.label} active={same(value, p.days)} onClick={() => onChange(p.days)}>
            {p.label}
          </TxtBtn>
        ))}
      </div>
    </div>
  )
}

/** dias da semana só para leitura (quadradinhos preenchidos) */
export function DaysView({ days }: { days: number[] }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={SEMANA.filter((d) => days.includes(d)).map((d) => DIAS[d]).join(', ')}>
      {SEMANA.map((d) => (
        <span
          key={d}
          className={`flex h-5 w-5 items-center justify-center border border-linha text-[10px] font-bold leading-none ${days.includes(d) ? 'bg-forte text-white' : 'bg-campo text-tinta-clara'}`}
        >
          {DIAS_LETRA[d]}
        </span>
      ))}
    </span>
  )
}

/* ---------------- humores ----------------
   carinhas em pixel art, no estilo dos emojis amarelos de 8-bit: contorno marrom, brilho em cima à esquerda,
   sombra laranja embaixo à direita e bochechas vermelhas. as cores são fixas (não mudam com o tema).
   grade de 18x18: o rosto é o mesmo pra todos e cada humor desenha os traços por cima.
   letras: O contorno · Y amarelo · L luz · W brilho · H sombra · K traço · R bochecha · M boca · A lágrima · V raiva · N risco escuro */
const COR_HUMOR: Record<string, string> = {
  O: '#8A4A0B', Y: '#FFE21A', L: '#FFF39A', W: '#FFFFFF', H: '#F7B500', K: '#7A3D05', R: '#F2553A', M: '#F06A7A', A: '#7FD6FF', V: '#E8352B', N: '#2E2A2B',
}
/** cada humor tem a sua cor, em tom pastel (alegria amarelinho, tristeza azul, raiva vermelho-rosado, tédio lilás-acinzentado, calma menta).
    O contorno · Y rosto · L brilho · H sombra · K olhos e boca · R bochecha · M língua · A lágrima · V marca de bravo · N risquinhos */
const PALETA_HUMOR: Record<MoodId, Record<string, string>> = {
  feliz: { O: '#B98C4E', Y: '#FFE7A1', L: '#FFF6D8', H: '#F4CD7C', K: '#6B4A2B', R: '#F7AFA6', M: '#F293A2' },
  triste: { O: '#5F82AA', Y: '#C3DCF3', L: '#E8F2FC', H: '#A2C1E2', K: '#3B5476', R: '#F2BACB', A: '#F4FBFF' },
  raiva: { O: '#B05E62', Y: '#F8BDB8', L: '#FDE0DC', H: '#EE9F99', K: '#6E2F35', R: '#EC8C8F', V: '#D9464F' },
  entediada: { O: '#877B9F', Y: '#DED6EC', L: '#F2EEF8', H: '#C5BBDA', K: '#4F4664', R: '#EEC3D4', N: '#8C82A6' },
  calma: { O: '#6F9B6B', Y: '#CDEBC9', L: '#E9F6E7', H: '#ADD6A8', K: '#3F5E3D', R: '#F2BDC6' },
  // o secreto: verdinho, olho vermelho e caído, sorrisão e a fumacinha
  chapado: { O: '#4F8A45', Y: '#BFE6A3', L: '#E4F6D6', H: '#93CC78', K: '#2B4524', R: '#F2B8B8', V: '#EE7F7F', N: '#A3AE9F' },
}
const ROSTO_BASE = [
  '......OOOOOO......',
  '....OOLLLYYYOO....',
  '...OLLWWYYYYYYO...',
  '..OLLWYYYYYYYYYO..',
  '.OLLYYYYYYYYYYYYO.',
  '.OLYYYYYYYYYYYYYO.',
  'OLYYYYYYYYYYYYYYYO',
  'OLYYYYYYYYYYYYYYYO',
  'OYYYYYYYYYYYYYYYHO',
  'OYYYYYYYYYYYYYYYHO',
  'OYYYYYYYYYYYYYYYHO',
  'OYYYYYYYYYYYYYYHHO',
  '.OYYYYYYYYYYYYYHO.',
  '.OYYYYYYYYYYYYHHO.',
  '..OYYYYYYYYYYHHO..',
  '...OYYYYYYYHHHO...',
  '....OOHHHHHHOO....',
  '......OOOOOO......',
]
/** traços de cada humor: [linha onde começa, linhas] ('.' = deixa o rosto aparecer) */
const TRACOS_HUMOR: Record<MoodId, [number, string[]][]> = {
  // alegria: olhinhos de quem está rindo, boca aberta com a língua e bochechas
  feliz: [
    [6, ['....KK......KK....', '...K..K....K..K...']],
    [9, ['..RR..........RR..', '......KKKKKK......', '......KMMMMK......', '.......KMMK.......', '........KK........']],
  ],
  // tristeza: olhos fechados caídos, duas cachoeiras de lágrima e a boquinha pra baixo
  triste: [
    [6, ['.....KK....KK.....', '...KK........KK...']],
    [8, [
      '...AA........AA...',
      '.R.AA........AA.R.',
      '...AA........AA...',
      '...AA...KK...AA...',
      '...AA..K..K..AA...',
      '...AA........AA...',
      '...AA........AA...',
      '....AA......AA....',
    ]],
  ],
  // raiva: sobrancelhas em V, olhos fixos, boca pra baixo e a marquinha de bravo
  raiva: [
    [1, ['.............VV.VV', '.............V...V', '..................', '.............V...V', '.............VV.VV']],
    [5, ['...KK........KK...', '.....KK....KK.....', '..................', '.....K......K.....', '.....K......K.....']],
    [10, ['..RR..........RR..', '.......KKKK.......', '......K....K......']],
  ],
  // tédio: pálpebras pesadas olhando pro lado, boquinha reta e os risquinhos de "afe"
  entediada: [
    [0, ['............N.N.N.', '............N.N.N.', '............N.N.N.', '............N.N.N.', '..............N.N.']],
    [7, ['...KKKK....KKKK...', '.....KK......KK...']],
    [10, ['..RR..........RR..', '..................', '.......KKKK.......']],
  ],
  // calma (dos logs antigos): olhos fechados contentes e um sorrisinho
  calma: [
    [7, ['...K..K....K..K...', '....KK......KK....']],
    [10, ['..RR..........RR..', '.......K..K.......', '........KK........']],
  ],
  // chapadão: pálpebra pesada em cima do olho vermelho, sorrisão bobo e fumacinha subindo
  chapado: [
    [0, ['.............NN...', '............N..N..', '..............N.N.', '...............NN.']],
    [6, ['...KKKK....KKKK...', '...VVKV....VVKV...', '....VV......VV....']],
    [10, ['..RR..........RR..', '.....K......K.....', '......KKKKKK......']],
  ],
}
/** rosto + traços -> um caminho por cor (pixels vizinhos da mesma cor viram um retângulo só) */
const caminhosHumor = new Map<MoodId, [string, string][]>()
function desenhoHumor(id: MoodId) {
  const pronto = caminhosHumor.get(id)
  if (pronto) return pronto
  const grade = ROSTO_BASE.map((r) => r.split(''))
  for (const [y0, linhas] of TRACOS_HUMOR[id])
    linhas.forEach((linha, dy) => [...linha].forEach((ch, x) => ch !== '.' && grade[y0 + dy] && (grade[y0 + dy][x] = ch)))
  const porCor = new Map<string, string>()
  grade.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const ch = row[x]
      let fim = x
      while (fim < row.length && row[fim] === ch) fim++
      if (ch !== '.') porCor.set(ch, (porCor.get(ch) ?? '') + `M${x} ${y}h${fim - x}v1h${x - fim}z`)
      x = fim
    }
  })
  const out = [...porCor.entries()]
  caminhosHumor.set(id, out)
  return out
}

/** carinha de humor em pixel art. sm 18px (1px por pixel), md 36px, lg 54px: sempre nítida */
export function Emoticon({ id, onClick, size = 'md', label }: { id: MoodId; onClick?: () => void; size?: 'sm' | 'md' | 'lg'; label?: string }) {
  const cls = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-10 h-10' : 'w-[26px] h-[26px]'
  const novo = HUMORES_NOVOS[id]
  const img = (
    <>
      {novo && <ImgNova src={novo} veu={0} className={`so-novo ${cls}`} />}
      <svg viewBox="0 0 18 18" className={`shrink-0 ${novo ? 'so-classico ' : ''}${cls}`} shapeRendering="crispEdges" role="img" aria-label={`humor: ${moodLabel(id)}`}>
        {desenhoHumor(id).map(([ch, d]) => (
          <path key={ch} d={d} fill={PALETA_HUMOR[id][ch] ?? COR_HUMOR[ch]} />
        ))}
      </svg>
    </>
  )
  if (!onClick) return img
  return (
    <button type="button" onClick={onClick} title={moodLabel(id)} className="flex min-h-[48px] min-w-[48px] flex-col items-center justify-center gap-1 transition-transform active:scale-90">
      {img}
      {label && <span className="text-[11px] font-bold">{label}</span>}
    </button>
  )
}

/** Cursor de bloco piscando (referência sutil de terminal) */
export const Cursor = () => <span className="cursor-blink" aria-hidden>█</span>

/** "digita" o texto só ao entrar na tela; se ele mudar depois (ex.: título da nota), aparece na hora, sem piscar */
function useTypewriter(text: string, speed = 16) {
  const [n, setN] = useState(() => (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? -1 : 0))
  const len = useRef(text.length)
  len.current = text.length
  useEffect(() => {
    if (n < 0) return
    let i = 0
    const t = setInterval(() => {
      i += 1
      if (i >= len.current) {
        clearInterval(t)
        setN(-1)
      } else setN(i)
    }, speed)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return n < 0 ? text : text.slice(0, n)
}

/**
 * Cabeçalho das telas: o caminho "digita" ao entrar na tela.
 * Fica preso no topo ao rolar (faixa rosa atrás), então o [ < ] de voltar está sempre à mão
 * — inclusive no ./cron, que abre rolado até a hora atual.
 * -mx-4/-mt-2 cobrem o padding do <main> (px-4 pt-2): a faixa vai de ponta a ponta e o card fica no mesmo lugar.
 * -top-2 (e não top-0): o sticky para no padding-top do <main>, então sobe 8px pra faixa rosa tapar essa fresta.
 * A sombra rosa de 8px embaixo faz o conteúdo sumir um pouco antes do card (sem mudar o espaçamento).
 * z-40: acima dos adesivos das notas (z 20/30) e abaixo da barra de abas (z-50).
 */
export function ScreenHeader({ path, onBack, right, onTitleTap }: { path: string; onBack?: () => void; right?: ReactNode; onTitleTap?: () => void }) {
  const typed = useTypewriter(path)
  return (
    <div className="sticky -top-2 z-40 -mx-4 -mt-2 bg-fundo px-4 pt-2 shadow-[0_8px_0_0_var(--color-fundo)]">
      <div className={`${CARD} flex min-h-[52px] items-center justify-between gap-2 px-2 py-1`}>
        <div className="flex min-w-0 items-center gap-1">
          {onBack && (
            <TxtBtn onClick={onBack} title="voltar">
              {'<'}
            </TxtBtn>
          )}
          <h1 className="truncate font-pixel text-2xl leading-none" onClick={onTitleTap}>
            {typed}
            <Cursor />
          </h1>
        </div>
        {/* sem botão à direita, ficam os coraçõezinhos de janela (o branco vira a cor da faixa, senão some no fundo claro) */}
        {right ? <div className="shrink-0">{right}</div> : <Coracoes ultimo="fill-faixa" className="mr-1" />}
      </div>
    </div>
  )
}

/**
 * imagem dos desenhos novos (public/novos/, recortados das escolhas do pinterest).
 * a cor dela fica, mas ganha um véu da cor forte do tema recortado no formato do desenho (12%, igual os ícones de código),
 * então combina com qualquer tema. pixel art pequena fica nítida; desenho grande (moldura, papel) fica suave ao diminuir.
 */
export function ImgNova({ src, className = '', nitida = true, veu = 0.12, style, encher = false }: { src: string; className?: string; nitida?: boolean; veu?: number; style?: CSSProperties; encher?: boolean }) {
  // encher: estica pra caixa inteira (molduras: o buraco é medido na imagem toda)
  const mascara = `url("${src}") center / ${encher ? '100% 100%' : 'contain'} no-repeat`
  // pixel nítido só quando o desenho aparece MAIOR que ele é; diminuindo, o nítido apaga pixels e entorta o desenho
  // (ex.: emblema de 30px na plaquinha de 16px da home): aí fica suave
  const [diminui, setDiminui] = useState(false)
  const mede = (img: HTMLImageElement) => setDiminui(img.clientWidth > 0 && img.clientWidth < img.naturalWidth * 0.95 && img.clientHeight < img.naturalHeight * 0.95)
  return (
    <span className={`relative inline-block shrink-0 ${className}`} style={style} aria-hidden>
      <img
        src={src}
        alt=""
        draggable={false}
        onLoad={(e) => mede(e.currentTarget)}
        className={`absolute inset-0 h-full w-full ${encher ? 'object-fill' : 'object-contain'} ${nitida && !diminui ? 'pixelated' : ''}`}
      />
      {veu > 0 && <span className="absolute inset-0 bg-forte" style={{ opacity: veu, WebkitMask: mascara, mask: mascara }} />}
    </span>
  )
}

/** um bonequinho de "vidro" (cabeça redonda + corpo arredondado, degradê, reflexo e contorno) numa cor base */
function Boneco({ id, base }: { id: string; base: string }) {
  const escuro = `color-mix(in oklab, ${base} 50%, var(--color-tinta))`
  const claro = `color-mix(in oklab, ${base} 60%, white)`
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-cabeca`} cx="40%" cy="30%" r="75%">
          <stop offset="0%" style={{ stopColor: 'white' }} />
          <stop offset="45%" style={{ stopColor: claro }} />
          <stop offset="100%" style={{ stopColor: base }} />
        </radialGradient>
        <linearGradient id={`${id}-corpo`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: base }} />
          <stop offset="55%" style={{ stopColor: claro }} />
          <stop offset="100%" style={{ stopColor: 'white' }} />
        </linearGradient>
      </defs>
      {/* corpo: ombros arredondados, bracinhos encostados, base reta */}
      <path
        d="M50 50c-17 0-29 8-32 22-1.6 7-2 13-2 18 0 3 2 5 5 5h58c3 0 5-2 5-5 0-5-.4-11-2-18-3-14-15-22-32-22z"
        style={{ fill: `url(#${id}-corpo)`, stroke: escuro, strokeWidth: 2.4 }}
      />
      <path d="M27 66c-2 6-2.5 14-2 22M73 66c2 6 2.5 14 2 22" style={{ fill: 'none', stroke: escuro, strokeWidth: 1.4, opacity: 0.45, strokeLinecap: 'round' }} />
      <ellipse cx="50" cy="53" rx="13" ry="5" style={{ fill: escuro, opacity: 0.25 }} />
      <circle cx="50" cy="29" r="20" style={{ fill: `url(#${id}-cabeca)`, stroke: escuro, strokeWidth: 2.4 }} />
      {/* reflexos de vidro */}
      <ellipse cx="47" cy="18.5" rx="10" ry="5.5" style={{ fill: 'white', opacity: 0.85 }} />
      <ellipse cx="42" cy="68" rx="12" ry="4" style={{ fill: 'white', opacity: 0.5 }} />
    </g>
  )
}

/**
 * sem foto: dois bonequinhos de "vidro" juntos (no estilo dos avatares dos messengers antigos), desenho próprio.
 * o de trás é menor e fica à esquerda num tom mais escuro do tema; o da frente é a cor de destaque, mais viva
 */
const PixelPerson = () => (
  <svg viewBox="0 0 100 100" className="h-full w-full" role="img" aria-label="sem foto de perfil">
    <rect width="100" height="100" className="fill-claro" />
    {/* o de trás */}
    {/* posições contadas pra dupla ficar centralizada no quadrado (de x 11 a 89, de y 14 a 86) */}
    <g transform="translate(0 12) scale(0.72)">
      <Boneco id="pessoa-tras" base="color-mix(in oklab, var(--color-forte) 75%, var(--color-destaque))" />
    </g>
    {/* o da frente */}
    <g transform="translate(18 6) scale(0.84)">
      <Boneco id="pessoa-frente" base="color-mix(in oklab, var(--color-destaque) 70%, var(--color-forte))" />
    </g>
  </svg>
)
/** Foto de perfil (normal ou versão 8-bit) */
export function ProfilePhoto({ profile, className = 'h-24 w-24' }: { profile: Profile; className?: string }) {
  const src = profile.pixel ? (profile.photoPixel ?? profile.photo) : profile.photo
  return (
    <div className={`relative shrink-0 overflow-hidden bg-claro ${className}`}>
      {src ? (
        <img src={src} alt="foto de perfil" draggable={false} className={`h-full w-full object-cover ${profile.pixel ? 'pixelated' : ''}`} />
      ) : (
        // (o desenho do pinterest pra sem foto saiu: voltou o bonequinho, redesenhado mais suave)
        <PixelPerson />
      )}
    </div>
  )
}

/** setinha pixel-art pra baixo (campos de data e hora), na cor do texto */
const Seta = () => (
  <svg viewBox="0 0 7 4" className="pointer-events-none absolute right-3 top-1/2 h-[6px] w-[10px] -translate-y-1/2" shapeRendering="crispEdges" aria-hidden>
    <path d="M0 0h7v1H6v1H5v1H4v1H3V3H2V2H1V1H0z" fill="currentColor" />
  </svg>
)

export function Field({ className = '', type, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  // se quem usa já define a largura (ex: w-[96px]), não aplica o w-full padrão (as duas classes brigariam)
  const hasWidth = /(^|\s)w-/.test(className)
  const base = 'min-h-[44px] min-w-0 moldura afundado bg-campo px-2.5 text-sm outline-none placeholder:text-tinta-clara focus:bg-claro'
  // data e hora: a seta do Android ficava colada na borda. a nativa some (campo-data no css) e entra a nossa, com respiro
  if (type === 'date' || type === 'time') {
    return (
      <div className={`relative text-tinta ${hasWidth ? '' : 'w-full'} ${className}`}>
        <input {...rest} type={type} className={`campo-data w-full pr-9 ${base}`} />
        <Seta />
      </div>
    )
  }
  return <input {...rest} type={type} className={`${base} ${hasWidth ? '' : 'w-full'} ${className}`} />
}

/** Campo de dinheiro: formata enquanto digita (1200 -> 1.200) */
export function MoneyField({ value, onChange, placeholder = '0,00', autoFocus, onEnter, label = 'valor' }: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  autoFocus?: boolean
  onEnter?: () => void
  label?: string
}) {
  return (
    <div className="flex min-h-[44px] min-w-0 items-stretch moldura bg-campo focus-within:bg-claro">
      <span className="flex items-center border-r-2 border-linha bg-claro px-2 text-xs font-bold">R$</span>
      <input
        inputMode="decimal"
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(formatMoneyInput(e.target.value))}
        onKeyDown={(e) => e.key === 'Enter' && onEnter?.()}
        placeholder={placeholder}
        aria-label={label}
        className="w-full min-w-0 bg-transparent px-2 text-sm outline-none placeholder:text-tinta-clara"
      />
    </div>
  )
}

/**
 * Rótulo visível acima de um campo.
 * `hint` fica sempre à vista (avisos curtos que não podem passar batido); `help` fica atrás de um [ ? ].
 */
export function Labeled({ label, hint, help, children, className = '' }: {
  label: string
  hint?: ReactNode
  help?: ReactNode
  children: ReactNode
  className?: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className={`min-w-0 ${className}`}>
      {help != null ? (
        <div className="mb-1 flex items-center gap-2">
          <span className="min-w-0 text-xs font-bold">{label}</span>
          <QBtn open={open} onClick={() => setOpen((o) => !o)} className="-my-1" />
        </div>
      ) : (
        <span className="mb-1 block text-xs font-bold">{label}</span>
      )}
      {help != null && open && <HelpBox className="mb-2">{help}</HelpBox>}
      {children}
      {hint && <span className="mt-1 block text-[11px] leading-snug text-tinta-suave">{hint}</span>}
    </div>
  )
}

/** [ ? como funciona ] que abre uma explicação na própria tela */
export function Help({ children, label = 'como funciona' }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <TxtBtn active={open} onClick={() => setOpen((o) => !o)}>
        ? {label}
      </TxtBtn>
      {open && <HelpBox className="mt-2">{children}</HelpBox>}
    </div>
  )
}

/** [ ? ]: mostra/esconde a explicação de como aquilo funciona. abre ali mesmo, embaixo (sem pop-up) */
export function QBtn({ open, onClick, className = '' }: { open: boolean; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-label={open ? 'esconder explicação' : 'como funciona'}
      title="como funciona"
      className={`group flex min-h-9 shrink-0 items-center whitespace-nowrap font-mono text-xs font-bold normal-case active:translate-y-px ${className}`}
    >
      {/* o destaque fica só em volta do [ ? ] (não encosta nas linhas de cima/baixo); a área de toque continua alta */}
      <span className={`px-1 leading-5 transition-colors ${open ? 'bg-destaque' : 'group-hover:bg-forte group-hover:text-white'}`}>[ ? ]</span>
    </button>
  )
}

/** a explicação aberta por um [ ? ] */
export const HelpBox = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`border-2 border-dashed border-linha bg-claro p-3 text-xs font-normal leading-relaxed text-tinta ${className}`}>{children}</div>
)

/** bloco com um [ ? ] à direita; a explicação abre logo abaixo dele */
export function WithHelp({ children, help, align = 'center', className = '' }: {
  children: ReactNode
  help: ReactNode
  /** 'start': o [ ? ] fica no alto (blocos com mais de uma linha) */
  align?: 'center' | 'start'
  className?: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className={className}>
      <div className={`flex justify-between gap-2 ${align === 'start' ? 'items-start' : 'items-center'}`}>
        <div className="min-w-0 flex-1">{children}</div>
        <QBtn open={open} onClick={() => setOpen((o) => !o)} className={align === 'start' ? '-mt-2' : '-my-2'} />
      </div>
      {open && <HelpBox className="mt-2">{help}</HelpBox>}
    </div>
  )
}

/** excluir em 2 toques (o 2º confirma); volta sozinho depois de 3s */
export function ConfirmDelete({ onConfirm, label = 'excluir' }: { onConfirm: () => void; label?: string }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(t)
  }, [armed])
  return armed ? (
    <button type="button" onClick={onConfirm} className="min-h-9 whitespace-nowrap bg-perigo px-2 text-xs font-bold text-white">
      [ confirmar ]
    </button>
  ) : (
    <TxtBtn danger onClick={() => setArmed(true)}>
      {label}
    </TxtBtn>
  )
}

/** [-] 3x [+] */
export function Stepper({ value, min, max, onChange, suffix = '' }: { value: number; min: number; max: number; onChange: (v: number) => void; suffix?: string }) {
  return (
    <div className="flex min-h-[44px] items-stretch moldura bg-campo">
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} className="w-10 border-r-2 border-linha font-bold active:bg-destaque" aria-label="menos">
        -
      </button>
      <span className="flex flex-1 items-center justify-center font-pixel text-xl">
        {value}
        {suffix}
      </span>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} className="w-10 border-l-2 border-linha font-bold active:bg-destaque" aria-label="mais">
        +
      </button>
    </div>
  )
}

export function Badge({ children, onRemove }: { children: ReactNode; onRemove?: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 border border-linha bg-claro px-1.5 py-0.5 text-xs font-bold">
      {children}
      {onRemove && (
        <button type="button" onClick={onRemove} className="px-0.5 hover:bg-forte hover:text-white" aria-label="remover tag">
          x
        </button>
      )}
    </span>
  )
}

/** Etiqueta pequena (fixo, atrasada, pulado...) */
export const Tag = ({ children, tone = 'gray' }: { children: ReactNode; tone?: 'gray' | 'salmao' | 'neon' }) => (
  <span
    className={`shrink-0 border border-linha px-1 text-[11px] font-bold leading-4 ${
      tone === 'salmao' ? 'bg-salmao' : tone === 'neon' ? 'bg-destaque' : 'bg-claro text-tinta-suave'
    }`}
  >
    {children}
  </span>
)

/** Barra segmentada estilo HP de jogo antigo */
export function HpBar({ value, max, segments = 10, color = BARRA, over = 'var(--color-salmao)' }: { value: number; max: number; segments?: number; color?: string; over?: string }) {
  const ratio = max > 0 ? value / max : 0
  const filled = Math.min(segments, Math.round(ratio * segments))
  return (
    <span className="inline-flex shrink-0 gap-[2px] moldura bg-campo p-[2px]" aria-label={`${Math.round(ratio * 100)}%`}>
      {Array.from({ length: segments }, (_, i) => (
        <span key={i} className="block h-2.5 w-2" style={{ background: i < filled ? (ratio > 1 ? over : color) : 'color-mix(in oklab, var(--color-linha) 28%, var(--color-campo))' }} />
      ))}
    </span>
  )
}

/** Linha de sub-título dentro de um card. `help`: [ ? ] ao lado do título, a explicação abre embaixo */
export function SubTitle({ children, help }: { children: ReactNode; help?: ReactNode }) {
  const [open, setOpen] = useState(false)
  if (help == null) return <p className="mb-1.5 mt-4 border-b-2 border-dashed border-linha pb-1 text-xs font-bold first:mt-0">{children}</p>
  return (
    <div className="mb-1.5 mt-4 first:mt-0">
      <div className="flex items-center gap-2 border-b-2 border-dashed border-linha">
        <p className="min-w-0 py-1 text-xs font-bold">{children}</p>
        <QBtn open={open} onClick={() => setOpen((o) => !o)} className="-my-1" />
      </div>
      {open && <HelpBox className="mb-3 mt-2">{help}</HelpBox>}
    </div>
  )
}

/* ---------------- ícones pixel-art da janela "meu computador" ----------------
   cada ícone tem a cor dele de verdade (porquinho rosa, post-it amarelo, envelope com selo vermelho, tela azul);
   o tema só puxa esses tons de leve e aparece inteiro num detalhe (a luzinha do computador, o dia marcado, a barra mais alta, o ímã...).
   todos na mesma grade de 15x15, centralizados. cores em src/index.css (--color-ic-*):
   T traço · L luz · R cor do tema · C claro · G cinza · K grafite · P rosa · Q rosa escuro · Y amarelo · O amarelo escuro
   V vermelho · X vermelho escuro · U azul · E verde · F verde escuro · W papel · M madeira · D madeira escura · . vazio */
const COR_ICONE: Record<string, string> = {
  T: 'fill-ic-traco', L: 'fill-ic-luz', R: 'fill-ic-cor', C: 'fill-ic-claro', G: 'fill-ic-cinza', K: 'fill-ic-grafite',
  P: 'fill-ic-rosa', Q: 'fill-ic-rosa-escuro', Y: 'fill-ic-amarelo', O: 'fill-ic-amarelo-escuro', V: 'fill-ic-vermelho',
  X: 'fill-ic-vermelho-escuro', U: 'fill-ic-azul', E: 'fill-ic-verde', W: 'fill-ic-papel', M: 'fill-ic-madeira', D: 'fill-ic-madeira-escura',
  F: 'fill-ic-verde-escuro',
}
const GRADE_ICONE = 15

export const ICONES = {
  computador: [
    '.TTTTTTTTTTTTT.',
    '.TCCCCCCCCCCCT.',
    '.TCTTTTTTTTTGT.',
    '.TCTLUUUUUUTGT.',
    '.TCTUVVUVVUTGT.',
    '.TCTUVVVVVUTGT.',
    '.TCTUUVVVUUTGT.',
    '.TCTUUUVUUUTGT.',
    '.TCTTTTTTTTTGT.',
    '.TCCCCCCCEGRGT.',
    '.TTTTTTTTTTTTT.',
    '.....TGCGT.....',
    '...TTTTTTTTT...',
    '...TCCCCCCGT...',
    '...TTTTTTTTT...',
  ],
  calendario: [
    '...T.......T...',
    '..TKT.....TKT..',
    'TTTKTTTTTTTKTTT',
    'TVLVVVVVVVVVVVT',
    'TVVVVVVVVVVVVVT',
    'TXXXXXXXXXXXXXT',
    'TTTTTTTTTTTTTTT',
    'TWWWWWWWWWWWWWT',
    'TWGGWGGWGGWGGWT',
    'TWGGWGGWGGWGGWT',
    'TWWWWWWWWWWWWWT',
    'TWGGWRRWGGWGGWT',
    'TWGGWRRWGGWGGWT',
    'TWWWWWWWWWWWWWT',
    'TTTTTTTTTTTTTTT',
  ],
  prancheta: [
    '.....TTTTT.....',
    '....TGLLLGT....',
    '.TTTTGGGGGTTTT.',
    '.TMMTTTTTTTMMT.',
    '.TMWWWWWWWWWMT.',
    '.TMWEWKKKKWWMT.',
    '.TMWWWWWWWWWMT.',
    '.TMWEWKKKKKWMT.',
    '.TMWWWWWWWWWMT.',
    '.TMWRWKKKWWWMT.',
    '.TMWWWWWWWWWMT.',
    '.TMMMMMMMMMMMT.',
    '.TDDDDDDDDDDDT.',
    '.TTTTTTTTTTTTT.',
  ],
  envelope: [
    'TTTTTTTTTTTTTTT',
    'TTWWWWWWWWWWWTT',
    'TWTWWWWWWWWWTGT',
    'TWWTWWWWWWWTWGT',
    'TWWWTVVWVVTWWGT',
    'TWWWWVLVVVWWWGT',
    'TWWWWTVVVTWWWGT',
    'TWWWTWWVWWTWWGT',
    'TWWTWWWWWWWTWGT',
    'TWTWWWWWWWWWTGT',
    'TTGGGGGGGGGGGTT',
    'TTTTTTTTTTTTTTT',
  ],
  notas: [
    '.TTTTTTTTTTTTT.',
    '.TOOOOOOOOOOOT.',
    '.TYYYYYYYYYYYT.',
    '.TYLOOOOOOOYYT.',
    '.TYYYYYYYYYYYT.',
    '.TYOOOOOOOYYYT.',
    '.TYYYYYYYYYYYT.',
    '.TYOOOOOOOOYYT.',
    '.TYYYYYYYYYYYT.',
    '.TYOOOOOYYTTTT.',
    '.TYYYYYYYYTOT..',
    '.TYYYYYYYYTT...',
    '.TTTTTTTTTT....',
  ],
  // ~/listas: folhinha com a lista riscada (um ✓, um aberto, um riscado)
  listas: [
    '..TTTTTTTTTTT..',
    '..TWWWWWWWWWT..',
    '..TWWRRRRRRWT..',
    '..TWWWWWWWWWT..',
    '..TETWKKKKWWT..',
    '..TWWWWWWWWWT..',
    '..TGGWKKKKKWT..',
    '..TGGWWWWWWWT..',
    '..TWWWWWWWWWT..',
    '..TWWWGGGGGWT..',
    '..TGGWWWWWWWT..',
    '..TWWWWWWWWWT..',
    '..TTTTTTTTTTT..',
  ],
  grafico: [
    '..........TTTT.',
    '..........TLRT.',
    '..........TRRT.',
    '.....TTTT.TRRT.',
    '.....TLUT.TRRT.',
    '.....TUUT.TRRT.',
    '.....TUUT.TRRT.',
    'TTTT.TUUT.TRRT.',
    'TLET.TUUT.TRRT.',
    'TEET.TUUT.TRRT.',
    'TEET.TUUT.TRRT.',
    'TEET.TUUT.TRRT.',
    'TTTTTTTTTTTTTT.',
  ],
  porquinho: [
    '.TT.........TT.',
    '.TQT.......TQT.',
    '.TQPTTTTTTTPQT.',
    'TPLLPPPPPPPPPPT',
    'TPLPPTPPPTPPPPT',
    'TPPPPPPPPPPPPPT',
    'TPPPPTTTTTPPPPT',
    'TPQPTQQQQQTPQPT',
    'TPPPTQTQTQTPPPT',
    'TPPPTQQQQQTPPPT',
    '.TPPPTTTTTPPPT.',
    '..TPPPPPPPPPT..',
    '...TTTTTTTTT...',
  ],
  geladeira: [
    '..TTTTTTTTTTT..',
    '..TLLCCCCCCGT..',
    '..TLKCCCCCCGT..',
    '..TCKCCCCCCGT..',
    '..TCCCCCCCCGT..',
    '..TTTTTTTTTTT..',
    '..TLCCCCCCCGT..',
    '..TCKCCCCCCGT..',
    '..TCKCCRCRCGT..',
    '..TCKCCRRRCGT..',
    '..TCCCCCRCCGT..',
    '..TGGGGGGGGGT..',
    '..TTTTTTTTTTT..',
    '...T.......T...',
  ],
  patinha: [
    '....TT...TT....',
    '...TLQT.TLQT...',
    '...TQQT.TQQT...',
    '.TT.TT...TT.TT.',
    'TLQT.......TLQT',
    'TQQT..TTT..TQQT',
    '.TT..TLPPT..TT.',
    '....TLPPPPT....',
    '...TPPPPPPQT...',
    '...TPPPPPQQT...',
    '....TTTTTTT....',
  ],
  // a folhinha da ~/erva tem grade própria (21x21), copiada do desenho de referência
  folha: [
    '..........T..........',
    '.........TFT.........',
    '.........TFT.........',
    '..TTT...TFFFT...TTT..',
    '..TFFT..TFFFT..TFFT..',
    '..TFFFTTTFFFTTTFFFT..',
    '..TFFFFTFFFFFTFFFFT..',
    '..TFFFFFFFFFFFFFFFT..',
    'TT.TFFFFFFFFFFFFFT.TT',
    'TFTFFFFFTFFFTFFFFFTFT',
    'TFFFFFFFTFFFTFFFFFFFT',
    'TFFFFFFFFFFFFFFFFFFFT',
    '.TFFFFFFFFFFFFFFFFFT.',
    '..TFFFFFFFFFFFFFFFT..',
    '...TTFFFFFFFFFFFTT...',
    '..TTFFFFFFFFFFFFFTT..',
    '..TFFFFFFFFFFFFFFFT..',
    '..TTTTTTTTFTTTTTTTT..',
    '.........TFT.........',
    '.........TFT.........',
    '.........TTT.........',
  ],
} satisfies Record<string, readonly string[]>
export type IconeId = keyof typeof ICONES

/** desenho -> um caminho por cor (pixels vizinhos da mesma cor viram um retângulo só), centralizado na grade 15x15 */
/** 15x15 pra todos; um desenho maior (a folhinha) usa a grade do tamanho dele */
const gradeIcone = (id: IconeId) => Math.max(GRADE_ICONE, ICONES[id].length, ...ICONES[id].map((r) => r.length))
const caminhosIcone = new Map<IconeId, [string, string][]>()
function desenhoIcone(id: IconeId) {
  const pronto = caminhosIcone.get(id)
  if (pronto) return pronto
  const rows: readonly string[] = ICONES[id]
  const g = gradeIcone(id)
  const ox = Math.floor((g - Math.max(...rows.map((r) => r.length))) / 2)
  const oy = Math.floor((g - rows.length) / 2)
  const porCor = new Map<string, string>()
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const ch = row[x]
      let fim = x
      while (fim < row.length && row[fim] === ch) fim++
      if (ch !== '.') porCor.set(ch, (porCor.get(ch) ?? '') + `M${x + ox} ${y + oy}h${fim - x}v1h${x - fim}z`)
      x = fim
    }
  })
  const out = [...porCor.entries()]
  caminhosIcone.set(id, out)
  return out
}

/** ícone pixel-art nas cores do tema. 30px = 2px por pixel do desenho (nítido) */
export function Icone({ id, className = 'h-[30px] w-[30px]' }: { id: IconeId; className?: string }) {
  const novo = ICONES_NOVOS[id]
  // tem desenho novo: os dois ficam na página e o css mostra o do visual escolhido (data-visual no html)
  return (
    <>
      {novo && <ImgNova src={novo} nitida={!ICONES_SUAVES.has(id)} className={`so-novo ${className}`} style={ICONES_ESCALA[id] ? { transform: `scale(${ICONES_ESCALA[id]})` } : undefined} />}
      <IconeCodigo id={id} className={`${novo ? 'so-classico ' : ''}${className}`} />
    </>
  )
}

function IconeCodigo({ id, className }: { id: IconeId; className: string }) {
  return (
    <svg viewBox={`0 0 ${gradeIcone(id)} ${gradeIcone(id)}`} className={`shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden>
      {desenhoIcone(id).map(([ch, d]) => (
        <path key={ch} d={d} className={COR_ICONE[ch]} />
      ))}
    </svg>
  )
}
