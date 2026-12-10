import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, InputHTMLAttributes, ReactNode } from 'react'
import type { MoodId, Profile } from './types'
import { BARRA, DAY_PRESETS, DIAS, DIAS_LETRA, moodLabel, SEMANA } from './data'
import { formatMoneyInput } from './lib'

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

export function PixelCard({ title, action, help, children, className = '', bodyClass = 'p-4', headerClass = '', style }: {
  title?: ReactNode
  action?: ReactNode
  /** "como funciona" do card: fica escondido atrás de um [ ? ] ao lado do título */
  help?: ReactNode
  children: ReactNode
  className?: string
  bodyClass?: string
  headerClass?: string
  style?: CSSProperties
}) {
  const [helpOpen, setHelpOpen] = useState(false)
  // barra de título na cor de faixa do tema; um headerClass com cor própria (ex: bg-destaque) fica no lugar dela
  const corPropria = /(^|\s)bg-/.test(headerClass)
  return (
    <section className={`${CARD} ${className}`} style={style}>
      {title != null && (
        <header className={`flex min-h-[48px] items-center justify-between gap-2 border-b-2 border-linha px-3 py-1 ${corPropria ? '' : 'bg-faixa'} ${headerClass}`}>
          <div className="flex min-w-0 items-center gap-2">
            <Coracoes meio={corPropria ? 'fill-white' : 'fill-destaque'} />
            <div className="flex min-w-0 items-center gap-1">
              <h2 className="flex min-w-0 items-center gap-2 whitespace-nowrap font-pixel text-xl leading-none lowercase">{title}</h2>
              {help != null && <QBtn open={helpOpen} onClick={() => setHelpOpen((o) => !o)} />}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={bodyClass}>
        {/* corpo sem padding (bodyClass=""): a explicação ganha margem própria pra não encostar na borda */}
        {help != null && helpOpen && <HelpBox className={bodyClass.trim() ? 'mb-3' : 'm-3'}>{help}</HelpBox>}
        {children}
      </div>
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
      className={`shrink-0 whitespace-nowrap moldura text-xs font-bold shadow-[2px_2px_0_0_var(--color-sombra)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-40 ${sz} ${bg} ${className}`}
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
   carinhas em vetor: traço arredondado, brilho e bochechas esfumadas (nada de pixel duro).
   a cor de cada uma vem do tema (classes .humor-* no src/index.css), então elas trocam junto com ele.
   desenho numa caixa de 32x32: rosto no centro, olhos na altura 16, boca perto do 22 */
const ROSTO_HUMOR: Record<MoodId, (bochecha: string) => ReactNode> = {
  // olhos rindo, boca aberta com a linguinha e bochechas
  feliz: (b) => (
    <>
      <path className="h-traco" d="M8.7 16.4Q11 13.4 13.3 16.4M18.7 16.4Q21 13.4 23.3 16.4" />
      <path className="h-cheio" d="M12.2 19.6Q16 19.9 19.8 19.6Q19.4 25.4 16 25.4Q12.6 25.4 12.2 19.6Z" />
      <path className="h-lingua" d="M13.9 23.6Q16 21.9 18.1 23.6Q17.3 25.1 16 25.1Q14.7 25.1 13.9 23.6Z" />
      <ellipse cx="7.4" cy="20.2" rx="3" ry="2" fill={b} />
      <ellipse cx="24.6" cy="20.2" rx="3" ry="2" fill={b} />
    </>
  ),
  // sobrancelhas franzidas, olhos meia-lua, boca pra baixo e a veinha de bravo
  raiva: () => (
    <>
      <path className="h-traco h-grosso" d="M7.6 11.2L12.9 13.6M24.4 11.2L19.1 13.6" />
      <path className="h-cheio" d="M9 15.5L13 16.7Q12.9 19.3 11 19.3Q9 19.3 9 15.5ZM23 15.5L19 16.7Q19.1 19.3 21 19.3Q23 19.3 23 15.5Z" />
      <path className="h-traco" d="M12.4 24.4Q16 20.9 19.6 24.4" />
      <path className="h-veia" d="M22.6 6.4Q24 6.6 24 5.1M26 5.1Q26 6.6 27.4 6.4M27.4 8.6Q26 8.4 26 9.9M24 9.9Q24 8.4 22.6 8.6" />
    </>
  ),
  // sobrancelhas preocupadas, olhos com brilho, boquinha triste e uma lágrima
  triste: () => (
    <>
      <path className="h-traco h-fino" d="M8.2 12.7Q10.8 12.5 12.9 10.8M23.8 12.7Q21.2 12.5 19.1 10.8" />
      <ellipse className="h-cheio" cx="11" cy="16.7" rx="1.8" ry="2.2" />
      <ellipse className="h-cheio" cx="21" cy="16.7" rx="1.8" ry="2.2" />
      <circle cx="11.7" cy="15.8" r=".7" fill="#fff" />
      <circle cx="21.7" cy="15.8" r=".7" fill="#fff" />
      <path className="h-traco" d="M13 23.7Q16 21.3 19 23.7" />
      <path className="h-lagrima" d="M9.2 19.6Q7.8 21.8 7.8 22.6A1.4 1.4 0 0 0 10.6 22.6Q10.6 21.8 9.2 19.6Z" />
    </>
  ),
  // olhos fechados de quem está em paz, sorrisinho e bochechas
  calma: (b) => (
    <>
      <path className="h-traco" d="M8.8 15.8Q11 18.4 13.2 15.8M18.8 15.8Q21 18.4 23.2 15.8" />
      <path className="h-traco" d="M13.6 21.5Q16 23.8 18.4 21.5" />
      <ellipse cx="7.6" cy="20.4" rx="2.8" ry="1.8" fill={b} />
      <ellipse cx="24.4" cy="20.4" rx="2.8" ry="1.8" fill={b} />
    </>
  ),
  // pálpebras caídas por cima dos olhos e boca reta, meio torta
  entediada: () => (
    <>
      <path className="h-traco" d="M8.6 16H13.4M18.6 16H23.4" />
      <path className="h-cheio" d="M9.6 16H12.4Q12.4 18.3 11 18.3Q9.6 18.3 9.6 16ZM19.6 16H22.4Q22.4 18.3 21 18.3Q19.6 18.3 19.6 16Z" />
      <path className="h-traco" d="M13.2 22.7L18.8 22.1" />
    </>
  ),
}

export function Emoticon({ id, onClick, size = 'md', label }: { id: MoodId; onClick?: () => void; size?: 'sm' | 'md' | 'lg'; label?: string }) {
  // ids únicos pros degradês (o brilho e as bochechas), já que várias carinhas aparecem juntas
  const uid = `h${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const cls = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-12 h-12' : 'w-8 h-8'
  const img = (
    <svg viewBox="0 0 32 32" className={`humor humor-${id} shrink-0 ${cls}`} role="img" aria-label={`humor: ${moodLabel(id)}`}>
      <defs>
        <radialGradient id={`${uid}l`} cx=".34" cy=".28" r=".72">
          <stop offset="0" stopColor="#fff" stopOpacity=".9" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".22" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}b`}>
          <stop offset="0" className="h-blush" stopOpacity=".9" />
          <stop offset="1" className="h-blush" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16.5" r="13.5" className="h-pele" />
      <circle cx="16" cy="16.5" r="13.5" fill={`url(#${uid}l)`} />
      <circle cx="16" cy="16.5" r="13.5" className="h-borda" />
      {ROSTO_HUMOR[id](`url(#${uid}b)`)}
    </svg>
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
export function ScreenHeader({ path, onBack, right }: { path: string; onBack?: () => void; right?: ReactNode }) {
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
          <h1 className="truncate font-pixel text-2xl leading-none">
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

/** enquanto não há foto: o avatar padrão "pessoa sem foto" (cabeça + ombros, sem rosto), em pixel-art 16x16 */
const PixelPerson = () => (
  <svg viewBox="0 0 16 16" className="h-full w-full" shapeRendering="crispEdges" role="img" aria-label="sem foto de perfil">
    <rect width="16" height="16" className="fill-claro" />
    <path d="M6 2h4v1h1v5h-1v1H6V8H5V3h1zM4 10h8v1h2v1h1v4H1v-4h1v-1h2z" className="fill-destaque" />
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
  const base = 'min-h-[44px] min-w-0 moldura bg-campo px-2.5 text-sm outline-none placeholder:text-tinta-clara focus:bg-claro'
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
        <div className="mb-1 flex items-center gap-1">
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
      <div className="flex items-center gap-1 border-b-2 border-dashed border-linha">
        <p className="min-w-0 py-1 text-xs font-bold">{children}</p>
        <QBtn open={open} onClick={() => setOpen((o) => !o)} className="-my-1" />
      </div>
      {open && <HelpBox className="mt-1.5">{help}</HelpBox>}
    </div>
  )
}

/* ---------------- ícones pixel-art da janela "meu computador" ----------------
   minimalistas, a partir dos desenhos de referência: contorno, corpo claro e um detalhe de cor.
   todos na mesma grade de 15x15 (mesmo tamanho de pixel e mesma caixa), centralizados.
   cada letra é um papel de cor do tema (src/index.css, --color-ic-*), então o ícone muda junto com o tema:
   T traço · C corpo · M meio · S sombra · R cor forte · A pastel (faixa) · D destaque · B barra · P bochecha · . vazio */
const COR_ICONE: Record<string, string> = {
  T: 'fill-ic-traco', C: 'fill-ic-corpo', M: 'fill-ic-meio', S: 'fill-ic-sombra', R: 'fill-ic-cor',
  A: 'fill-ic-pastel', D: 'fill-ic-destaque', B: 'fill-ic-clara', P: 'fill-ic-bochecha',
}
const GRADE_ICONE = 15

export const ICONES = {
  computador: [
    '.TTTTTTTTTTTTT.',
    '.TCCCCCCCCCCCT.',
    '.TCTTTTTTTTTCT.',
    '.TCTTRRTRRTTCT.',
    '.TCTTRRRRRTTCT.',
    '.TCTTTRRRTTTCT.',
    '.TCTTTTRTTTTCT.',
    '.TCTTTTTTTTTCT.',
    '.TCCCCCCCCCCCT.',
    '.TTTTTTTTTTTTT.',
    '.....TCCCT.....',
    '...TTTCCCTTT...',
    '...TTTTTTTTT...',
  ],
  calendario: [
    '....T.....T....',
    '.TTTTTTTTTTTTT.',
    '.TAAAAAAAAAAAT.',
    '.TAAAAAAAAAAAT.',
    '.TTTTTTTTTTTTT.',
    '.TCCCCCCCCCCCT.',
    '.TCCCRRCRRCCCT.',
    '.TCCCRRRRRCCCT.',
    '.TCCCCRRRCCCCT.',
    '.TCCCCCRCCCCCT.',
    '.TCCCCCCCCCCCT.',
    '.TCCCCCCCCCCCT.',
    '.TTTTTTTTTTTTT.',
  ],
  prancheta: [
    '.....TTTTT.....',
    '.TTTTTTTTTTTTT.',
    '.TCCCCCCCCCCCT.',
    '.TCRRCTTTTTTCT.',
    '.TCRRCCCCCCCCT.',
    '.TCCCCCCCCCCCT.',
    '.TCRRCTTTTTCCT.',
    '.TCRRCCCCCCCCT.',
    '.TCCCCCCCCCCCT.',
    '.TCSSCTTTTTTCT.',
    '.TCSSCCCCCCCCT.',
    '.TCCCCCCCCCCCT.',
    '.TTTTTTTTTTTTT.',
  ],
  envelope: [
    'TTTTTTTTTTTTTTT',
    'TTCCCCCCCCCCCTT',
    'TCTCCCCCCCCCTCT',
    'TCCTCCCCCCCTCCT',
    'TCCCTCCCCCTCCCT',
    'TCCCCRRCRRCCCCT',
    'TCCCCRRRRRCCCCT',
    'TCCCCCRRRCCCCCT',
    'TCCCCCCRCCCCCCT',
    'TCCCCCCCCCCCCCT',
    'TTTTTTTTTTTTTTT',
  ],
  notas: [
    '.TTTTTTTTTT....',
    '.TCCCCCCCCTT...',
    '.TCCCCCCCCTCT..',
    '.TCCCCCCCCTTTT.',
    '.TCTTTTTTTCCCT.',
    '.TCCCCCCCCCCCT.',
    '.TCTTTTTTCCCCT.',
    '.TCCCCCCCCCCCT.',
    '.TCCCCRRCRRCCT.',
    '.TCCCCRRRRRCCT.',
    '.TCCCCCRRRCCCT.',
    '.TCCCCCCRCCCCT.',
    '.TTTTTTTTTTTTT.',
  ],
  grafico: [
    '..........TTTT.',
    '..........TBBT.',
    '..........TBBT.',
    '.....TTTT.TBBT.',
    '.....TAAT.TBBT.',
    '.....TAAT.TBBT.',
    '.....TAAT.TBBT.',
    'TTTT.TAAT.TBBT.',
    'TDDT.TAAT.TBBT.',
    'TDDT.TAAT.TBBT.',
    'TDDT.TAAT.TBBT.',
    'TDDT.TAAT.TBBT.',
    'TTTTTTTTTTTTTT.',
  ],
  // carinha de porco: orelhas em ponta, olhos perto do focinho e o focinho oval com as duas narinas
  porquinho: [
    '.TT.........TT.',
    '.TAT.......TAT.',
    '.TAATTTTTTTAAT.',
    'TAAAAAAAAAAAAAT',
    'TAAAATAAATAAAAT',
    'TAAAAAAAAAAAAAT',
    'TAAAASSSSSAAAAT',
    'TAPASMMMMMSAPAT',
    'TAAASMTMTMSAAAT',
    'TAAASMMMMMSAAAT',
    '.TAAASSSSSAAAT.',
    '..TAAAAAAAAAT..',
    '...TTTTTTTTT...',
  ],
  geladeira: [
    '..TTTTTTTTTTT..',
    '..TCCCCCCCCCT..',
    '..TCTCCCCCCCT..',
    '..TCTCCCCCCCT..',
    '..TCCCCCCCCCT..',
    '..TTTTTTTTTTT..',
    '..TCCCCCCCCCT..',
    '..TCTCCCCCCCT..',
    '..TCTCCCRCRCT..',
    '..TCTCCCRRRCT..',
    '..TCCCCCCRCCT..',
    '..TTTTTTTTTTT..',
    '...T.......T...',
  ],
  patinha: [
    '....TT...TT....',
    '...TAAT.TAAT...',
    '...TAAT.TAAT...',
    '.TT.TT...TT.TT.',
    'TAAT.......TAAT',
    'TAAT..TTT..TAAT',
    '.TT..TAAAT..TT.',
    '....TAAAAAT....',
    '...TAAAAAAAT...',
    '...TAAAAAAAT...',
    '....TTTTTTT....',
  ],
} satisfies Record<string, readonly string[]>
export type IconeId = keyof typeof ICONES

/** desenho -> um caminho por cor (pixels vizinhos da mesma cor viram um retângulo só), centralizado na grade 15x15 */
const caminhosIcone = new Map<IconeId, [string, string][]>()
function desenhoIcone(id: IconeId) {
  const pronto = caminhosIcone.get(id)
  if (pronto) return pronto
  const rows: readonly string[] = ICONES[id]
  const ox = Math.floor((GRADE_ICONE - Math.max(...rows.map((r) => r.length))) / 2)
  const oy = Math.floor((GRADE_ICONE - rows.length) / 2)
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
  return (
    <svg viewBox={`0 0 ${GRADE_ICONE} ${GRADE_ICONE}`} className={`shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden>
      {desenhoIcone(id).map(([ch, d]) => (
        <path key={ch} d={d} className={COR_ICONE[ch]} />
      ))}
    </svg>
  )
}
