import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import type { Note, NoteTheme, Sticker } from '../types'
import { uid } from '../lib'
import { NOTE_THEMES, STICKER_PACK } from '../data'
import { processSticker } from '../device'
import { BlockBtn, CARD, ConfirmDelete, ScreenHeader, Segmented, TxtBtn, WithHelp } from '../ui'
import { useApp } from '../store'

/* ============================================================
   ~/notas — notas com rich text, papéis de parede, adesivos e arquivo
   ============================================================ */

interface ThemeLook {
  patterned: boolean // estampa no fundo inteiro + texto num contêiner translúcido por cima
  frame?: { className: string; style: CSSProperties }
  paper: { className: string; style?: CSSProperties }
  editor?: CSSProperties
  swatch: CSSProperties
}

export function themeLook(t: NoteTheme): ThemeLook {
  const pattern = (file: string, bg: string): ThemeLook => ({
    patterned: true,
    frame: { className: 'pixelated', style: { backgroundColor: bg, backgroundImage: `url('/${file}')`, backgroundSize: '64px 64px' } },
    // vidro fosco: dá pra ver a estampa, mas ela fica suave atrás das letras
    paper: { className: 'bg-campo/55 backdrop-blur-[1.5px]' },
    swatch: { backgroundColor: bg, backgroundImage: `url('/${file}')`, backgroundSize: '32px 32px' },
  })
  switch (t) {
    case 'encadernado':
      return {
        patterned: false,
        paper: {
          className: '',
          style: {
            backgroundColor: '#FFF8C5',
            backgroundImage:
              'linear-gradient(to right, transparent 30px, #ff9aa8 30px, #ff9aa8 32px, transparent 32px), repeating-linear-gradient(to bottom, transparent 0px, transparent 27px, #8fb8ff 27px, #8fb8ff 28px)',
          },
        },
        editor: { lineHeight: '28px', paddingLeft: 40, paddingTop: 0 },
        swatch: { backgroundColor: '#FFF8C5', backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0 6px, #8fb8ff 6px 7px)' },
      }
    case 'menta':
      return pattern('pattern-menta.png', '#E8FAF0')
    case 'ursinhos':
      return pattern('pattern-ursos.png', '#FDF2F8')
    case 'floral':
      return pattern('pattern-floral.png', '#FFFBF2')
    case 'lavanda':
      return pattern('pattern-lavanda.png', '#F1EAFF')
    case 'pessego':
      return pattern('pattern-pessego.png', '#FFEDE4')
    default:
      return { patterned: false, paper: { className: 'bg-campo' }, swatch: { backgroundColor: '#ffffff' } }
  }
}

/* ---- helpers de cursor: o Chrome joga o cursor pro início da linha ao criar listas ---- */
function blockOf(node: Node | null, root: HTMLElement): HTMLElement {
  let el: HTMLElement | null = node instanceof HTMLElement ? node : (node?.parentElement ?? null)
  while (el && el !== root && !/^(DIV|LI|P)$/.test(el.tagName)) el = el.parentElement
  return el ?? root
}
function caretOffsetIn(block: HTMLElement, range: Range) {
  const pre = document.createRange()
  pre.selectNodeContents(block)
  pre.setEnd(range.endContainer, range.endOffset)
  return pre.toString().length
}
function placeCaret(block: HTMLElement, offset: number) {
  const sel = window.getSelection()
  if (!sel) return
  const r = document.createRange()
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
  let left = offset
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const len = n.textContent?.length ?? 0
    if (left <= len) {
      r.setStart(n, left)
      r.collapse(true)
      sel.removeAllRanges()
      sel.addRange(r)
      return
    }
    left -= len
  }
  r.selectNodeContents(block)
  r.collapse(false)
  sel.removeAllRanges()
  sel.addRange(r)
}

const plainPreview = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90)

/* ---------------- lista ---------------- */

/** card da lista: só título + começo do texto no papel da nota (os adesivos ficam só dentro da nota) */
function NoteCard({ n }: { n: Note }) {
  const app = useApp()
  const look = themeLook(n.theme)
  const preview = plainPreview(n.html)
  return (
    // arquivar / apagar ficam dentro da nota: a lista mostra só o papel
    <button
      type="button"
      onClick={() => app.openNote(n.id)}
      className={`${CARD} block h-40 w-full overflow-hidden text-left text-xs leading-snug active:translate-x-[2px] active:translate-y-[2px] ${
        look.patterned ? `p-2 ${look.frame?.className ?? ''}` : ''
      }`}
      style={look.patterned ? look.frame?.style : undefined}
    >
      <span
        className={`papel block h-full overflow-hidden p-2.5 ${look.patterned ? 'glass-text moldura bg-campo/55' : look.paper.className}`}
        style={look.patterned ? undefined : look.paper.style}
      >
        <b className="mb-1 block truncate text-sm">{n.title || 'sem título'}</b>
        {preview || <span className="text-tinta-clara">(vazia)</span>}
      </span>
    </button>
  )
}

type NotesTab = 'ativas' | 'arquivadas'

export function NotesArchive() {
  const app = useApp()
  const [tab, setTab] = useState<NotesTab>('ativas')
  const active = app.notes.filter((n) => !n.archived)
  const archived = app.notes.filter((n) => n.archived)
  const list = [...(tab === 'ativas' ? active : archived)].sort((a, b) => b.updatedAt - a.updatedAt)
  return (
    <div className="space-y-4">
      <ScreenHeader
        path="~/notas"
        onBack={() => app.setView('dashboard')}
        right={
          <TxtBtn active onClick={() => app.newNote()}>
            + nova
          </TxtBtn>
        }
      />
      <Segmented
        options={[
          { id: 'ativas', label: `notas (${active.length})` },
          { id: 'arquivadas', label: `arquivadas (${archived.length})` },
        ]}
        value={tab}
        onChange={setTab}
      />
      {list.length === 0 && (
        <p className="py-6 text-center text-sm">{tab === 'ativas' ? '// nenhuma nota' : '// nada arquivado'}</p>
      )}
      <div className="grid grid-cols-2 gap-4">
        {list.map((n) => (
          <NoteCard key={n.id} n={n} />
        ))}
      </div>
    </div>
  )
}

/* ---------------- editor ---------------- */

type Gesture = 'move' | 'resize' | 'rotate'

/** área interna do papel, onde os adesivos ficam (px) */
type Area = { w: number; h: number }

const clamp = (v: number, min: number, max: number) => (max < min ? (min + max) / 2 : Math.min(max, Math.max(min, v)))

/**
 * Encaixa o adesivo dentro do papel, contando a rotação: nenhum canto sai da borda da nota.
 * x/y = canto de cima à esquerda do adesivo sem girar, w = largura, ratio = altura/largura da imagem.
 * Se não couber, o adesivo encolhe; o centro fica o mais perto possível de onde ele estava.
 */
function fitSticker(s: Pick<Sticker, 'x' | 'y' | 'w' | 'rot'>, ratio: number, area: Area | null): Pick<Sticker, 'x' | 'y' | 'w'> {
  if (!area || area.w <= 0 || area.h <= 0) return { x: s.x, y: s.y, w: s.w }
  const rad = (s.rot * Math.PI) / 180
  const cos = Math.abs(Math.cos(rad))
  const sin = Math.abs(Math.sin(rad))
  // girado, o adesivo ocupa (w·cos + h·sin) de largura e (w·sin + h·cos) de altura
  const maxW = Math.min(area.w / (cos + ratio * sin), area.h / (sin + ratio * cos))
  const w = Math.max(24, Math.min(s.w, Math.floor(maxW)))
  const h = w * ratio
  const bw = w * cos + h * sin
  const bh = w * sin + h * cos
  const cx = clamp(s.x + s.w / 2, bw / 2, area.w - bw / 2)
  const cy = clamp(s.y + (s.w * ratio) / 2, bh / 2, area.h - bh / 2)
  return { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w }
}

export function NoteEditor({ note }: { note: Note }) {
  const app = useApp()
  const editorRef = useRef<HTMLDivElement | null>(null)
  const initedFor = useRef<HTMLDivElement | null>(null)
  const paperRef = useRef<HTMLDivElement | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const savedRange = useRef<Range | null>(null)
  const [panel, setPanel] = useState(false)
  const [busy, setBusy] = useState(false)
  const [sel, setSel] = useState<string | null>(null)
  const [dragging, setDragging] = useState<Sticker[] | null>(null)
  /** tamanho do papel agora (muda com o texto, a tela e o aparelho) */
  const [area, setArea] = useState<Area | null>(null)
  /** altura/largura de cada adesivo, medida quando a imagem carrega */
  const [ratios, setRatios] = useState<Record<string, number>>({})
  const look = themeLook(note.theme)
  const stickers = dragging ?? note.stickers ?? []
  const ratioOf = (s: Sticker) => ratios[s.id] ?? 1

  // acompanha o tamanho do papel: os adesivos são sempre desenhados dentro dele (até os salvos num aparelho com tela maior)
  useEffect(() => {
    const el = paperRef.current
    if (!el) return
    const measure = () => setArea((a) => (a && a.w === el.clientWidth && a.h === el.clientHeight ? a : { w: el.clientWidth, h: el.clientHeight }))
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // o HTML entra quando o nó do editor nasce (a estrutura é a mesma em todos os temas, então ele não é recriado)
  const setEditor = (el: HTMLDivElement | null) => {
    editorRef.current = el
    if (el && initedFor.current !== el) {
      initedFor.current = el
      el.innerHTML = note.html
    }
  }

  // guarda a posição do cursor para os botões da barra agirem no lugar certo
  const saveSelection = () => {
    const s = window.getSelection()
    if (s && s.rangeCount && editorRef.current?.contains(s.anchorNode)) savedRange.current = s.getRangeAt(0).cloneRange()
  }
  const sync = () => {
    saveSelection()
    if (editorRef.current) app.updateNote(note.id, { html: editorRef.current.innerHTML })
  }
  const cmd = (c: string, v?: string) => {
    const el = editorRef.current
    if (!el) return
    el.focus()
    const s = window.getSelection()
    if (s && savedRange.current) {
      s.removeAllRanges()
      s.addRange(savedRange.current)
    }
    const isList = c === 'insertOrderedList' || c === 'insertUnorderedList'
    const before = isList && s?.rangeCount ? caretOffsetIn(blockOf(s.getRangeAt(0).endContainer, el), s.getRangeAt(0)) : -1
    document.execCommand(c, false, v)
    if (isList && before >= 0 && s?.anchorNode) placeCaret(blockOf(s.anchorNode, el), before)
    sync()
  }

  /* ---- adesivos ---- */
  // sempre a partir da lista mais nova (a imagem demora pra processar; nada que mudou nesse meio-tempo se perde)
  const editStickers = (fn: (list: Sticker[]) => Sticker[]) =>
    app.setNotes((p) => p.map((n) => (n.id === note.id ? { ...n, stickers: fn(n.stickers ?? []), updatedAt: Date.now() } : n)))
  const saveStickers = (list: Sticker[]) => editStickers(() => list)

  const addSticker = (src: string, pixel: boolean) => {
    const paper = paperRef.current
    const w = 96
    const width = paper?.clientWidth ?? 300
    const top = paper?.getBoundingClientRect().top ?? 0
    // aparece perto do meio da tela, um pouco torto, e sempre dentro do papel
    const raw = { x: Math.round((width - w) / 2 + (Math.random() * 40 - 20)), y: Math.round(window.innerHeight * 0.3 - top), w, rot: Math.round(Math.random() * 16 - 8) }
    const box = paper ? { w: paper.clientWidth, h: paper.clientHeight } : null
    const s: Sticker = { id: uid(), src, pixel, ...raw, ...fitSticker(raw, 1, box) }
    editStickers((list) => [...list, s])
    setSel(s.id)
    setPanel(false)
  }

  const onUpload = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      addSticker(await processSticker(file), false)
      app.log('[ ok ] adesivo colado')
    } catch (e) {
      app.log(`[ !! ] ${e instanceof Error ? e.message : 'não deu pra usar essa imagem'}`)
    } finally {
      setBusy(false)
    }
  }

  const removeSticker = (id: string) => {
    const list = note.stickers ?? []
    const i = list.findIndex((s) => s.id === id)
    const gone = list[i]
    editStickers((l) => l.filter((s) => s.id !== id))
    setSel(null)
    if (gone)
      app.log('[ ok ] adesivo removido', () => editStickers((l) => (l.some((s) => s.id === gone.id) ? l : [...l.slice(0, i), gone, ...l.slice(i)])))
  }

  /** arrastar / redimensionar / girar com o dedo ou mouse; o adesivo não sai do papel; só salva ao soltar */
  const startGesture = (e: ReactPointerEvent<HTMLElement>, s: Sticker, mode: Gesture) => {
    e.preventDefault()
    e.stopPropagation()
    setSel(s.id)
    const paper = paperRef.current
    if (!paper) return
    const box: Area = { w: paper.clientWidth, h: paper.clientHeight }
    const el = e.currentTarget.closest('[data-sticker]') as HTMLElement | null
    const ratio = ratios[s.id] ?? (el && el.offsetWidth > 0 ? el.offsetHeight / el.offsetWidth : 1)
    const r = el?.getBoundingClientRect()
    const cx = r ? r.left + r.width / 2 : e.clientX
    const cy = r ? r.top + r.height / 2 : e.clientY
    // parte de onde o adesivo aparece na tela (já encaixado no papel)
    const base: Sticker = { ...s, ...fitSticker(s, ratio, box) }
    const start = { px: e.clientX, py: e.clientY }
    let current = (note.stickers ?? []).map((x) => (x.id === s.id ? base : x))
    /** cada movimento recalcula a partir do começo do gesto e encaixa no papel */
    const apply = (patch: Partial<Sticker>) => {
      const next = { ...base, ...patch }
      const fitted: Sticker = { ...next, ...fitSticker(next, ratio, box) }
      current = current.map((x) => (x.id === s.id ? fitted : x))
      setDragging(current)
    }
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - start.px
      const dy = ev.clientY - start.py
      if (mode === 'move') apply({ x: Math.round(base.x + dx), y: Math.round(base.y + dy) })
      else if (mode === 'resize') apply({ w: Math.round(Math.max(40, base.w + (dx + dy) / 2)) })
      else apply({ rot: Math.round((Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI + 90) })
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      saveStickers(current)
      setDragging(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader
        path={`~/notas/${note.title || 'sem_titulo'}.txt`}
        onBack={() => app.setView('notas')}
        right={
          <span className="flex items-center">
            <TxtBtn
              onClick={() => {
                app.archiveNote(note.id, !note.archived)
                app.setView('notas')
              }}
            >
              {note.archived ? 'desarquivar' : 'arquivar'}
            </TxtBtn>
            <ConfirmDelete
              label="apagar"
              onConfirm={() => {
                app.deleteNote(note.id)
                app.setView('notas')
              }}
            />
          </span>
        }
      />
      <div className={`${CARD} flex min-h-[65vh] flex-col`}>
        {/* papel de parede */}
        {/* os 7 papéis numa linha só, que desliza pro lado (antes o último caía sozinho na linha de baixo) */}
        <div className="no-scrollbar flex gap-2.5 overflow-x-auto border-b-2 border-linha p-3">
          {NOTE_THEMES.map((t) => {
            const on = note.theme === t.id
            return (
              <button key={t.id} type="button" onClick={() => app.updateNote(note.id, { theme: t.id })} aria-pressed={on} className="flex shrink-0 flex-col items-center gap-1">
                <span className={`pixelated block h-10 w-10 moldura ${on ? 'shadow-[0_0_0_3px_var(--color-barra)]' : ''}`} style={themeLook(t.id).swatch} />
                <span className={`px-0.5 text-[11px] font-bold ${on ? 'bg-forte text-white' : ''}`}>{t.label}</span>
              </button>
            )
          })}
        </div>

        {/* formatação (preventDefault no mousedown: os botões não roubam o foco do texto) */}
        <div className="flex flex-wrap items-center gap-1 border-b-2 border-linha px-2 py-1.5" onMouseDown={(e) => e.preventDefault()}>
          <TxtBtn onClick={() => cmd('bold')} title="negrito">
            <b>B</b>
          </TxtBtn>
          <TxtBtn onClick={() => cmd('italic')} title="itálico">
            <i>I</i>
          </TxtBtn>
          <TxtBtn onClick={() => cmd('insertOrderedList')}>1. 2.</TxtBtn>
          <TxtBtn onClick={() => cmd('insertUnorderedList')}>• tópicos</TxtBtn>
          <TxtBtn onClick={() => cmd('insertHTML', '<div><input type="checkbox">&nbsp;item</div>')}>☐ check</TxtBtn>
          <TxtBtn active={panel} onClick={() => setPanel((p) => !p)}>
            + adesivo
          </TxtBtn>
        </div>

        {panel && (
          <div className="border-b-2 border-linha bg-claro p-3">
            <WithHelp
              className="mb-2"
              help="png com fundo transparente vira adesivo. no papel: arraste pra mover · quadradinho rosa muda o tamanho · ↻ gira · x tira."
            >
              <p className="text-xs font-bold">adesivos prontos</p>
            </WithHelp>
            {/* 6 por linha: 18 adesivos fecham 3 linhas e cada um fica grande o bastante pro dedo */}
            <div className="grid grid-cols-6 gap-1.5">
              {STICKER_PACK.map((p) => (
                <button key={p.id} type="button" onClick={() => addSticker(p.src, true)} className="aspect-square moldura bg-campo p-0.5 active:bg-destaque" title={p.id}>
                  <img src={p.src} alt={p.id} className="pixelated h-full w-full" draggable={false} />
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <BlockBtn size="sm" tone="neon" disabled={busy} onClick={() => fileRef.current?.click()}>
                {busy ? '[ processando... ]' : '[ subir imagem do celular ]'}
              </BlockBtn>
            </div>
          </div>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/webp,image/gif,image/*"
          className="hidden"
          onChange={(e) => {
            onUpload(e.target.files?.[0])
            e.target.value = ''
          }}
        />

        <input
          value={note.title}
          onChange={(e) => app.updateNote(note.id, { title: e.target.value })}
          placeholder="título da nota"
          className="min-h-[48px] border-b-2 border-linha px-4 text-base font-bold outline-none placeholder:text-tinta-clara"
        />

        {/* moldura (estampa) > papel > texto + adesivos — a mesma estrutura em todos os temas */}
        <div className={`flex flex-1 flex-col ${look.patterned ? `p-3 ${look.frame?.className ?? ''}` : ''}`} style={look.patterned ? look.frame?.style : undefined}>
          <div
            ref={paperRef}
            onPointerDown={(e) => {
              if (!(e.target as HTMLElement).closest('[data-sticker]')) setSel(null)
            }}
            className={`papel relative flex-1 ${look.patterned ? 'moldura shadow-[3px_3px_0px_0px_var(--color-sombra)]' : ''} ${look.paper.className}`}
            style={look.paper.style}
          >
            <div
              ref={setEditor}
              contentEditable
              suppressContentEditableWarning
              data-placeholder=">_ comece a escrever..."
              onInput={sync}
              onKeyUp={saveSelection}
              onMouseUp={saveSelection}
              onClick={(e) => {
                const t = e.target as HTMLInputElement
                if (t.tagName === 'INPUT' && t.type === 'checkbox') {
                  // reflete o estado no atributo para persistir no innerHTML
                  if (t.checked) t.setAttribute('checked', '')
                  else t.removeAttribute('checked')
                  sync()
                }
              }}
              className={`rich min-h-[45vh] p-4 text-[15px] ${look.patterned ? 'glass-text' : ''}`}
              style={look.editor}
            />
            {stickers.map((s) => {
              const on = sel === s.id
              // sempre desenhado dentro do papel (vale também pra adesivo salvo num aparelho de tela maior)
              const f = fitSticker(s, ratioOf(s), area)
              return (
                <div
                  key={s.id}
                  data-sticker
                  className="sticker absolute"
                  style={{ left: f.x, top: f.y, width: f.w, transform: `rotate(${s.rot}deg)`, zIndex: on ? 30 : 20 }}
                  onPointerDown={(e) => startGesture(e, s, 'move')}
                >
                  <img
                    src={s.src}
                    alt="adesivo"
                    draggable={false}
                    className={`block w-full ${s.pixel ? 'pixelated' : ''}`}
                    onLoad={(e) => {
                      const im = e.currentTarget
                      if (im.naturalWidth > 0) setRatios((rs) => (rs[s.id] ? rs : { ...rs, [s.id]: im.naturalHeight / im.naturalWidth }))
                    }}
                  />
                  {on && (
                    <>
                      <span className="pointer-events-none absolute -inset-1.5 border-2 border-dashed border-linha" />
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => removeSticker(s.id)}
                        className="absolute -left-3.5 -top-3.5 h-7 w-7 moldura bg-salmao text-xs font-bold"
                        aria-label="tirar adesivo"
                      >
                        x
                      </button>
                      <span
                        onPointerDown={(e) => startGesture(e, s, 'rotate')}
                        className="absolute -top-10 left-1/2 flex h-7 w-7 -translate-x-1/2 items-center justify-center moldura bg-campo text-sm font-bold"
                        role="button"
                        aria-label="girar adesivo"
                      >
                        ↻
                      </span>
                      <span
                        onPointerDown={(e) => startGesture(e, s, 'resize')}
                        className="absolute -bottom-3.5 -right-3.5 h-7 w-7 moldura bg-destaque"
                        role="button"
                        aria-label="mudar tamanho do adesivo"
                      />
                    </>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
