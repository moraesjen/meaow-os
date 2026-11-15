import { useEffect, useState } from 'react'
import type { CSSProperties, InputHTMLAttributes, ReactNode } from 'react'
import type { MoodId, Profile } from './types'
import { DAY_PRESETS, DIAS, DIAS_LETRA, moodSrc, NEON, SEMANA } from './data'
import { formatMoneyInput } from './lib'

/* ============================================================
   Design system 8-bit: pixel cards, botões de texto, campos
   ============================================================ */

/** moldura do pixel card (sem fundo) — use quando o card tiver cor de destaque */
export const CARD_FRAME = 'border-[3px] border-black rounded-none shadow-[4px_4px_0px_0px_#000000]'
export const CARD = `bg-white ${CARD_FRAME}`

export function PixelCard({ title, action, children, className = '', bodyClass = 'p-4', headerClass = '', style }: {
  title?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  bodyClass?: string
  headerClass?: string
  style?: CSSProperties
}) {
  return (
    <section className={`${CARD} ${className}`} style={style}>
      {title != null && (
        <header className={`flex min-h-[48px] items-center justify-between gap-2 border-b-[3px] border-black px-4 py-1 ${headerClass}`}>
          <h2 className="flex min-w-0 items-center gap-2 font-pixel text-xl leading-none lowercase">{title}</h2>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={bodyClass}>{children}</div>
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
        active ? 'bg-black text-verde-neon' : danger ? 'text-red-600 hover:bg-red-600 hover:text-white' : 'hover:bg-black hover:text-white'
      } ${className}`}
    >
      [ {children} ]
    </button>
  )
}

/** Botão de bloco com borda e sombra dura. tone "neon" = ação principal (verde suave) */
export function BlockBtn({ children, onClick, tone = 'white', size = 'md', className = '', disabled }: {
  children: ReactNode
  onClick?: () => void
  tone?: 'white' | 'neon' | 'salmao'
  size?: 'md' | 'sm'
  className?: string
  disabled?: boolean
}) {
  const bg = tone === 'neon' ? 'bg-verde' : tone === 'salmao' ? 'bg-salmao' : 'bg-white'
  const sz = size === 'sm' ? 'min-h-[38px] px-2.5 py-1' : 'min-h-[46px] px-3 py-2'
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap border-2 border-black text-xs font-bold shadow-[3px_3px_0px_0px_#000000] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none disabled:opacity-40 ${sz} ${bg} ${className}`}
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
    <div className={`flex bg-white ${flat ? 'border-2 border-black' : CARD}`} role="tablist">
      {options.map((o, i) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={`flex-1 px-2 text-xs font-bold ${flat ? 'min-h-[38px]' : 'min-h-[44px]'} ${i > 0 ? (flat ? 'border-l-2 border-black' : 'border-l-[3px] border-black') : ''} ${
            value === o.id ? 'bg-black text-verde-neon' : 'active:bg-verde'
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
      <span className={`shrink-0 font-bold ${checked ? 'bg-verde' : ''}`}>{checked ? '[X]' : '[ ]'}</span>
      <span className={`min-w-0 flex-1 ${checked ? 'text-gray-400 line-through' : ''}`}>{label}</span>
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
            className={`h-10 w-10 border-2 border-black text-xs font-bold ${value.includes(d) ? 'bg-black text-verde-neon' : 'bg-white'}`}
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
          className={`flex h-5 w-5 items-center justify-center border border-black text-[10px] font-bold leading-none ${days.includes(d) ? 'bg-black text-verde-neon' : 'bg-white text-gray-300'}`}
        >
          {DIAS_LETRA[d]}
        </span>
      ))}
    </span>
  )
}

export function Emoticon({ id, onClick, size = 'md', label }: { id: MoodId; onClick?: () => void; size?: 'sm' | 'md' | 'lg'; label?: string }) {
  const cls = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-12 h-12' : 'w-8 h-8'
  const img = <img src={moodSrc(id)} alt={`humor: ${id}`} className={`${cls} rounded-full border border-black pixelated`} draggable={false} />
  if (!onClick) return img
  return (
    <button type="button" onClick={onClick} title={id} className="flex min-h-[48px] min-w-[48px] flex-col items-center justify-center gap-1 transition-transform active:scale-90">
      {img}
      {label && <span className="text-[11px] font-bold">{label}</span>}
    </button>
  )
}

/** Cursor de bloco piscando (referência sutil de terminal) */
export const Cursor = () => <span className="cursor-blink" aria-hidden>█</span>

function useTypewriter(text: string, speed = 16) {
  const [n, setN] = useState(text.length)
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setN(text.length)
      return
    }
    let i = 0
    setN(0)
    const t = setInterval(() => {
      i += 1
      setN(i)
      if (i >= text.length) clearInterval(t)
    }, speed)
    return () => clearInterval(t)
  }, [text, speed])
  return text.slice(0, n)
}

/** Cabeçalho das telas: o caminho "digita" ao entrar na tela */
export function ScreenHeader({ path, onBack, right }: { path: string; onBack?: () => void; right?: ReactNode }) {
  const typed = useTypewriter(path)
  return (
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
      {right && <div className="shrink-0">{right}</div>}
    </div>
  )
}

/** silhueta pixel-art usada enquanto não há foto */
const PixelPerson = () => (
  <svg viewBox="0 0 12 12" className="h-full w-full" shapeRendering="crispEdges" aria-hidden>
    <rect width="12" height="12" fill="#FFF0F5" />
    <path d="M4 2h4v1h1v3H8v1H4V6H3V3h1z" fill="#000" />
    <path d="M5 7h2v1H5z" fill="#000" />
    <path d="M2 8h8v1h1v3H1V9h1z" fill="#000" />
    <path d="M5 4h1v1H5zM7 4h1v1H7z" fill="#39FF14" />
  </svg>
)

/** Foto de perfil (normal ou versão 8-bit) */
export function ProfilePhoto({ profile, className = 'h-24 w-24' }: { profile: Profile; className?: string }) {
  const src = profile.pixel ? (profile.photoPixel ?? profile.photo) : profile.photo
  return (
    <div className={`relative shrink-0 overflow-hidden bg-rosa-claro ${className}`}>
      {src ? (
        <img src={src} alt="foto de perfil" draggable={false} className={`h-full w-full object-cover ${profile.pixel ? 'pixelated' : ''}`} />
      ) : (
        <PixelPerson />
      )}
    </div>
  )
}

export function Field({ className = '', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  // se quem usa já define a largura (ex: w-[96px]), não aplica o w-full padrão (as duas classes brigariam)
  const hasWidth = /(^|\s)w-/.test(className)
  return (
    <input
      {...rest}
      className={`min-h-[44px] min-w-0 border-2 border-black bg-white px-2.5 text-sm outline-none placeholder:text-gray-400 focus:bg-[#f3fff0] ${hasWidth ? '' : 'w-full'} ${className}`}
    />
  )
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
    <div className="flex min-h-[44px] min-w-0 items-stretch border-2 border-black bg-white focus-within:bg-[#f3fff0]">
      <span className="flex items-center border-r-2 border-black bg-rosa-claro px-2 text-xs font-bold">R$</span>
      <input
        inputMode="decimal"
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(formatMoneyInput(e.target.value))}
        onKeyDown={(e) => e.key === 'Enter' && onEnter?.()}
        placeholder={placeholder}
        aria-label={label}
        className="w-full min-w-0 bg-transparent px-2 text-sm outline-none placeholder:text-gray-400"
      />
    </div>
  )
}

/** Rótulo visível acima de um campo (+ dica opcional) */
export function Labeled({ label, hint, children, className = '' }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <span className="mb-1 block text-xs font-bold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] leading-snug text-gray-500">{hint}</span>}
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
      {open && <div className="mt-2 border-2 border-dashed border-black bg-rosa-claro p-3 text-xs leading-relaxed">{children}</div>}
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
    <button type="button" onClick={onConfirm} className="min-h-9 whitespace-nowrap bg-red-600 px-2 text-xs font-bold text-white">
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
    <div className="flex min-h-[44px] items-stretch border-2 border-black bg-white">
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} className="w-10 border-r-2 border-black font-bold active:bg-verde" aria-label="menos">
        -
      </button>
      <span className="flex flex-1 items-center justify-center font-pixel text-xl">
        {value}
        {suffix}
      </span>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} className="w-10 border-l-2 border-black font-bold active:bg-verde" aria-label="mais">
        +
      </button>
    </div>
  )
}

export function Badge({ children, onRemove }: { children: ReactNode; onRemove?: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 border border-black bg-gray-100 px-1.5 py-0.5 text-xs font-bold">
      {children}
      {onRemove && (
        <button type="button" onClick={onRemove} className="px-0.5 hover:bg-black hover:text-white" aria-label="remover tag">
          x
        </button>
      )}
    </span>
  )
}

/** Etiqueta pequena (fixo, atrasada, pulado...) */
export const Tag = ({ children, tone = 'gray' }: { children: ReactNode; tone?: 'gray' | 'salmao' | 'neon' }) => (
  <span
    className={`shrink-0 border border-black px-1 text-[11px] font-bold leading-4 ${
      tone === 'salmao' ? 'bg-salmao' : tone === 'neon' ? 'bg-verde' : 'bg-gray-100 text-gray-600'
    }`}
  >
    {children}
  </span>
)

/** Barra segmentada estilo HP de jogo antigo */
export function HpBar({ value, max, segments = 10, color = NEON, over = '#FFB0B0' }: { value: number; max: number; segments?: number; color?: string; over?: string }) {
  const ratio = max > 0 ? value / max : 0
  const filled = Math.min(segments, Math.round(ratio * segments))
  return (
    <span className="inline-flex shrink-0 gap-[2px] border-2 border-black bg-white p-[2px]" aria-label={`${Math.round(ratio * 100)}%`}>
      {Array.from({ length: segments }, (_, i) => (
        <span key={i} className="block h-2.5 w-2" style={{ background: i < filled ? (ratio > 1 ? over : color) : '#e5e7eb' }} />
      ))}
    </span>
  )
}

/** Linha de sub-título dentro de um card */
export const SubTitle = ({ children }: { children: ReactNode }) => (
  <p className="mb-1.5 mt-4 border-b-2 border-dashed border-black pb-1 text-xs font-bold first:mt-0">{children}</p>
)
