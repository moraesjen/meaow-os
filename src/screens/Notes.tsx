import { useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import type { Note, NoteTheme, Sticker } from '../types'
import { uid } from '../lib'
import { NOTE_THEMES, STICKER_PACK } from '../data'
import { processSticker } from '../device'
import { BlockBtn, CARD, ConfirmDelete, ScreenHeader, Segmented, TxtBtn } from '../ui'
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
    paper: { className: 'bg-white/55 backdrop-blur-[1.5px]' },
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
      return { patterned: false, paper: { className: 'bg-white' }, swatch: { backgroundColor: '#ffffff' } }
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

function NoteCard({ n }: { n: Note }) {
  const app = useApp()
  const look = themeLook(n.theme)
  const preview = plainPreview(n.html)
  const stickers = n.stickers ?? []
  return (
    <div className={`${CARD} flex flex-col`}>
      <button
        type="button"
        onClick={() => app.openNote(n.id)}
        className={`relative h-36 overflow-hidden text-left text-xs leading-snug ${look.patterned ? `p-2 ${look.frame?.className ?? ''}` : ''}`}
        style={look.patterned ? look.frame?.style : undefined}
      >
        <span className={`block h-full overflow-hidden p-2 ${look.patterned ? 'glass-text border-2 border-black bg-white/55' : look.paper.className}`} style={look.patterned ? undefined : look.paper.style}>
          <b className="mb-1 block truncate text-sm">{n.title || 'sem título'}</b>
          {preview || <span className="text-gray-400">(vazia)</span>}
        </span>
        {stickers.slice(0, 3).map((s, i) => (
          <img
            key={s.id}
            src={s.src}
            alt=""
            className={`absolute bottom-1.5 h-9 w-9 object-contain ${s.pixel ? 'pixelated' : ''}`}
            style={{ right: 6 + i * 24, transform: `rotate(${s.rot}deg)` }}
          />
        ))}
      </button>
      <div className="flex flex-wrap items-center justify-between gap-1 border-t-[3px] border-black px-1 py-0.5">
        <TxtBtn onClick={() => app.archiveNote(n.id, !n.archived)}>{n.archived ? 'desarquivar' : 'arquivar'}</TxtBtn>
        <ConfirmDelete onConfirm={() => app.deleteNote(n.id)} label="x" />
      </div>
    </div>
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
        <p className="py-6 text-center text-sm">{tab === 'ativas' ? '// nenhuma nota. toque em [ + nova ]' : '// nada arquivado. use [ arquivar ] pra tirar uma nota da lista sem apagar.'}</p>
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
  const look = themeLook(note.theme)
  const stickers = dragging ?? note.stickers ?? []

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
  const saveStickers = (list: Sticker[]) => app.updateNote(note.id, { stickers: list })

  const addSticker = (src: string, pixel: boolean) => {
    const paper = paperRef.current
    const w = 96
    const width = paper?.clientWidth ?? 300
    const top = paper?.getBoundingClientRect().top ?? 0
    const y = Math.max(12, Math.round(window.innerHeight * 0.3 - top))
    const s: Sticker = { id: uid(), src, x: Math.round((width - w) / 2 + (Math.random() * 40 - 20)), y, w, rot: Math.round(Math.random() * 16 - 8), pixel }
    saveStickers([...(note.stickers ?? []), s])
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
    saveStickers((note.stickers ?? []).filter((s) => s.id !== id))
    setSel(null)
  }

  /** arrastar / redimensionar / girar com o dedo ou mouse; só salva ao soltar */
  const startGesture = (e: ReactPointerEvent<HTMLElement>, s: Sticker, mode: Gesture) => {
    e.preventDefault()
    e.stopPropagation()
    setSel(s.id)
    const paper = paperRef.current
    if (!paper) return
    const pr = paper.getBoundingClientRect()
    const box = (e.currentTarget.closest('[data-sticker]') as HTMLElement | null)?.getBoundingClientRect()
    const cx = box ? box.left + box.width / 2 : e.clientX
    const cy = box ? box.top + box.height / 2 : e.clientY
    const start = { px: e.clientX, py: e.clientY, x: s.x, y: s.y, w: s.w }
    let current = note.stickers ?? []
    const apply = (patch: Partial<Sticker>) => {
      current = current.map((x) => (x.id === s.id ? { ...x, ...patch } : x))
      setDragging(current)
    }
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - start.px
      const dy = ev.clientY - start.py
      if (mode === 'move') apply({ x: Math.round(Math.min(pr.width - 24, Math.max(24 - start.w, start.x + dx))), y: Math.round(Math.max(-12, start.y + dy)) })
      else if (mode === 'resize') apply({ w: Math.round(Math.max(40, Math.min(pr.width, start.w + (dx + dy) / 2))) })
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

  const paperMinH = stickers.length ? Math.max(...stickers.map((s) => s.y + s.w * 1.3 + 24)) : undefined

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader
        path={`~/notas/${note.title || 'sem_titulo'}.txt`}
        onBack={() => app.setView('notas')}
        right={
          <TxtBtn
            onClick={() => {
              app.archiveNote(note.id, !note.archived)
              app.setView('notas')
            }}
          >
            {note.archived ? 'desarquivar' : 'arquivar'}
          </TxtBtn>
        }
      />
      <div className={`${CARD} flex min-h-[65vh] flex-col`}>
        {/* papel de parede */}
        <div className="flex flex-wrap gap-x-2.5 gap-y-2 border-b-[3px] border-black p-3">
          {NOTE_THEMES.map((t) => {
            const on = note.theme === t.id
            return (
              <button key={t.id} type="button" onClick={() => app.updateNote(note.id, { theme: t.id })} aria-pressed={on} className="flex shrink-0 flex-col items-center gap-1">
                <span className={`pixelated block h-10 w-10 border-2 border-black ${on ? 'shadow-[0_0_0_3px_#7FDB6A]' : ''}`} style={themeLook(t.id).swatch} />
                <span className={`px-0.5 text-[11px] font-bold ${on ? 'bg-black text-verde-neon' : ''}`}>{t.label}</span>
              </button>
            )
          })}
        </div>

        {/* formatação (preventDefault no mousedown: os botões não roubam o foco do texto) */}
        <div className="flex flex-wrap items-center gap-1 border-b-[3px] border-black px-2 py-1.5" onMouseDown={(e) => e.preventDefault()}>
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
          <div className="border-b-[3px] border-black bg-rosa-claro p-3">
            <p className="mb-2 text-xs font-bold">adesivos prontos</p>
            <div className="grid grid-cols-8 gap-1">
              {STICKER_PACK.map((p) => (
                <button key={p.id} type="button" onClick={() => addSticker(p.src, true)} className="aspect-square border-2 border-black bg-white p-0.5 active:bg-verde" title={p.id}>
                  <img src={p.src} alt={p.id} className="pixelated h-full w-full" draggable={false} />
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <BlockBtn size="sm" tone="neon" disabled={busy} onClick={() => fileRef.current?.click()}>
                {busy ? '[ processando... ]' : '[ subir imagem do celular ]'}
              </BlockBtn>
              <span className="text-[11px] text-gray-600">png com fundo transparente vira adesivo</span>
            </div>
            <p className="mt-2 text-[11px] leading-snug text-gray-600">no papel: arraste pra mover · quadradinho verde muda o tamanho · ↻ gira · x tira</p>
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
          className="min-h-[48px] border-b-[3px] border-black px-4 text-base font-bold outline-none placeholder:text-gray-400"
        />

        {/* moldura (estampa) > papel > texto + adesivos — a mesma estrutura em todos os temas */}
        <div className={`flex flex-1 flex-col ${look.patterned ? `p-3 ${look.frame?.className ?? ''}` : ''}`} style={look.patterned ? look.frame?.style : undefined}>
          <div
            ref={paperRef}
            onPointerDown={(e) => {
              if (!(e.target as HTMLElement).closest('[data-sticker]')) setSel(null)
            }}
            className={`relative flex-1 ${look.patterned ? 'border-2 border-black shadow-[3px_3px_0px_0px_#000000]' : ''} ${look.paper.className}`}
            style={{ ...look.paper.style, minHeight: paperMinH }}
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
              return (
                <div
                  key={s.id}
                  data-sticker
                  className="sticker absolute"
                  style={{ left: s.x, top: s.y, width: s.w, transform: `rotate(${s.rot}deg)`, zIndex: on ? 30 : 20 }}
                  onPointerDown={(e) => startGesture(e, s, 'move')}
                >
                  <img src={s.src} alt="adesivo" draggable={false} className={`block w-full ${s.pixel ? 'pixelated' : ''}`} />
                  {on && (
                    <>
                      <span className="pointer-events-none absolute -inset-1.5 border-2 border-dashed border-black" />
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => removeSticker(s.id)}
                        className="absolute -left-3.5 -top-3.5 h-7 w-7 border-2 border-black bg-salmao text-xs font-bold"
                        aria-label="tirar adesivo"
                      >
                        x
                      </button>
                      <span
                        onPointerDown={(e) => startGesture(e, s, 'rotate')}
                        className="absolute -top-10 left-1/2 flex h-7 w-7 -translate-x-1/2 items-center justify-center border-2 border-black bg-white text-sm font-bold"
                        role="button"
                        aria-label="girar adesivo"
                      >
                        ↻
                      </span>
                      <span
                        onPointerDown={(e) => startGesture(e, s, 'resize')}
                        className="absolute -bottom-3.5 -right-3.5 h-7 w-7 border-2 border-black bg-verde"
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
