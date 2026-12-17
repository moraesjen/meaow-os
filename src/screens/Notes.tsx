import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import type { Note, NoteTheme, Sticker } from '../types'
import { uid } from '../lib'
import { NOTE_THEMES, STICKER_SHEETS } from '../data'
import { PAPEIS_NOVOS } from '../novos'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Highlight from '@tiptap/extension-highlight'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { Placeholder } from '@tiptap/extensions'
import { processSticker } from '../device'
import { BlockBtn, CARD, ConfirmDelete, ScreenHeader, Segmented, TxtBtn, WithHelp } from '../ui'
import { useApp } from '../store'

/* ============================================================
   ~/notas — notas com rich text, papéis de parede, adesivos e arquivo
   ============================================================ */

interface ThemeLook {
  patterned: boolean // estampa no fundo inteiro + texto num contêiner translúcido por cima
  /** moldura em volta do papel (estampa, janela de programa, cortiça...) */
  frame?: { className: string; style?: CSSProperties }
  /** em cima do papel, dentro da moldura (barra de título, bichinho espiando) */
  header?: ReactNode
  /** enfeites soltos por cima da moldura (não atrapalham o toque) */
  deco?: ReactNode
  paper: { className: string; style?: CSSProperties }
  editor?: CSSProperties
  /** ajuste do texto na miniatura da lista (pra não ficar embaixo dos enfeites) */
  cartao?: CSSProperties
  swatch: CSSProperties
  /** faixa no topo da miniatura da lista (se não tiver, usa o swatch) */
  banner?: CSSProperties
}

/* ---- papéis em forma de janela e de cartão (das referências): tudo em css, então crescem junto com o texto ---- */

/** linhas de caderno a cada `passo` px */
const pautado = (cor: string, passo: number) => `repeating-linear-gradient(to bottom, transparent 0 ${passo - 1}px, ${cor} ${passo - 1}px ${passo}px)`
/** quadriculado: linhas nas duas direções */
const quadros = (cor: string, passo: number) =>
  `repeating-linear-gradient(to right, transparent 0 ${passo - 1}px, ${cor} ${passo - 1}px ${passo}px), ${pautado(cor, passo)}`
/** borda de ondinhas: bolinhas nas 4 beiradas + o miolo cheio */
const ondinhas = (cor: string, r: number) => {
  const bola = `radial-gradient(circle, ${cor} ${r - 0.5}px, transparent ${r}px)`
  const t = `${r * 2}px ${r * 2}px`
  return {
    backgroundImage: [bola, bola, bola, bola, `linear-gradient(${cor}, ${cor})`].join(', '),
    backgroundSize: [t, t, t, t, `calc(100% - ${r * 2}px) calc(100% - ${r * 2}px)`].join(', '),
    backgroundPosition: 'left top, left bottom, left top, right top, center',
    backgroundRepeat: 'repeat-x, repeat-x, repeat-y, repeat-y, no-repeat',
  } satisfies CSSProperties
}
/** papel rasgado: zigue-zague em cima e embaixo (máscara) */
const RASGADO: CSSProperties = {
  WebkitMaskImage:
    'linear-gradient(#000 0 0), conic-gradient(from 135deg at top, #0000, #000 1deg 89deg, #0000 90deg), conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg)',
  WebkitMaskSize: '100% calc(100% - 14px), 10px 7px, 10px 7px',
  WebkitMaskPosition: '0 7px, 0 0, 0 100%',
  WebkitMaskRepeat: 'no-repeat, repeat-x, repeat-x',
}

/** os três quadradinhos do canto da janela */
function BotoesJanela({ cores, borda }: { cores: [string, string, string]; borda: string }) {
  return (
    <span className="flex shrink-0 gap-1" aria-hidden>
      {(['–', '□', '✕'] as const).map((g, i) => (
        <span key={g} className="flex h-4 w-[18px] items-center justify-center rounded-[3px] border text-[10px] leading-none font-bold" style={{ background: cores[i], borderColor: borda, color: i === 2 ? '#fff' : borda }}>
          {g}
        </span>
      ))}
    </span>
  )
}

/** bichinho espiando por cima de um cartão (a imagem tem o bicho e as patinhas; o cartão é css).
    as medidas vêm da imagem original: largura da imagem / largura do cartão, onde o cartão começa e onde a borda de cima fica */
function espiando(img: string, imgW: number, largura: string, imgH: number, caixaY: number): ReactNode {
  // o bichinho fica centralizado num tamanho perto do original (sem esticar = sem borrar), com as patinhas por cima da borda
  return (
    <div className="pointer-events-none relative z-10 mx-auto select-none" style={{ width: largura }}>
      <img
        src={img}
        alt=""
        aria-hidden
        draggable={false}
        className="block w-full"
        style={{ marginBottom: `${(-(imgH - caixaY) / imgW) * 100}%` }}
      />
    </div>
  )
}

export function themeLook(t: NoteTheme): ThemeLook {
  const pattern = (file: string, bg: string): ThemeLook => ({
    patterned: true,
    frame: { className: 'pixelated', style: { backgroundColor: bg, backgroundImage: `url('/${file}')`, backgroundSize: '64px 64px' } },
    // vidro fosco: dá pra ver a estampa, mas ela fica suave atrás das letras
    paper: { className: 'bg-campo/55 backdrop-blur-[1.5px]' },
    swatch: { backgroundColor: bg, backgroundImage: `url('/${file}')`, backgroundSize: '32px 32px' },
  })
  // papéis novos (dez/2026, public/novos/papeis): estampa repetindo no fundo, igual os de padrãozinho
  const novoPapel = PAPEIS_NOVOS.find((p) => p.id === t)
  if (novoPapel) {
    // o "moranguinho" (p2) é pixel art pequena: dobra de tamanho nítido; os outros são fotos grandes de estampa: diminuem
    const tam = novoPapel.id === 'novo-2' ? '118px auto' : '220px auto'
    return {
      patterned: true,
      frame: { className: novoPapel.id === 'novo-2' ? 'pixelated' : '', style: { backgroundColor: novoPapel.cor, backgroundImage: `url('${novoPapel.src}')`, backgroundSize: tam } },
      paper: { className: 'bg-campo/55 backdrop-blur-[1.5px]' },
      swatch: { backgroundColor: novoPapel.cor, backgroundImage: `url('${novoPapel.src}')`, backgroundSize: '110px auto' },
    }
  }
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

    // janela rosa de programa de desenho: barra de título, menu e o papel quadriculado
    case 'pintura':
      return {
        patterned: false,
        frame: { className: 'm-2 border-[3px] border-[#9C6A9E] bg-[#F2B2CD] p-[3px] pt-0 shadow-[3px_3px_0_0_#D7A9CF]' },
        header: (
          <>
            <div className="-mx-[3px] flex items-center gap-1.5 px-2 py-1 font-pixel text-[13px] font-bold text-[#5E3A63]" style={{ background: 'linear-gradient(90deg, #C595CF, #E7A6D2 55%, #F2B6D1)' }}>
              <span className="inline-block h-3 w-4 shrink-0 border-2 border-[#5E3A63] bg-[#9C7FC0]" aria-hidden />
              <span className="min-w-0 flex-1 truncate">sem título</span>
              <BotoesJanela cores={['#F6C6DA', '#F6C6DA', '#F6C6DA']} borda="#7B4B80" />
            </div>
            <div className="-mx-[3px] mb-[3px] flex gap-3 overflow-hidden whitespace-nowrap border-y-2 border-[#9C6A9E] bg-[#F5BDD5] px-2 py-0.5 font-pixel text-[12px] text-[#6E4774]" aria-hidden>
              <span>arquivo</span>
              <span>editar</span>
              <span>exibir</span>
              <span>imagem</span>
            </div>
          </>
        ),
        paper: { className: 'border-2 border-[#9C6A9E]', style: { backgroundColor: '#FFFFFF', backgroundImage: quadros('#F6CFE0', 22) } },
        editor: { lineHeight: '22px', paddingTop: 11, color: '#4A2E4F' },
        swatch: { backgroundColor: '#fff', backgroundImage: `linear-gradient(#E7A6D2 0 9px, #9C6A9E 9px 11px, transparent 11px), ${quadros('#F6CFE0', 7)}` },
      }
    // bloco de notas do windows 7, em rosa
    case 'notepad':
      return {
        patterned: false,
        frame: {
          className: 'm-2 rounded-t-[8px] border border-[#7D6A80] p-[6px] pt-0 shadow-[2px_3px_0_0_rgba(90,60,90,.25)]',
          style: { background: 'linear-gradient(180deg, #FCE6F8, #F4C6EC 30px, #F6D3F0)' },
        },
        header: (
          <div className="flex h-8 items-center gap-1.5 text-[12px] text-[#2B2430]" style={{ fontFamily: 'system-ui, sans-serif' }}>
            <span className="inline-block h-4 w-3.5 shrink-0 border border-[#5B8FB0] bg-[repeating-linear-gradient(#DDF2FF_0_2px,#8CC4E8_2px_3px)]" aria-hidden />
            <span className="min-w-0 flex-1 truncate">sem título - bloco de notas</span>
            <span className="flex shrink-0 self-start overflow-hidden rounded-b-[5px] border border-t-0 border-[#7D6A80] text-[11px] leading-none" aria-hidden>
              <span className="flex h-5 w-7 items-center justify-center border-r border-[#9C8AA0] bg-gradient-to-b from-[#F8EEF7] to-[#E2CFE0]">–</span>
              <span className="flex h-5 w-7 items-center justify-center border-r border-[#9C8AA0] bg-gradient-to-b from-[#F8EEF7] to-[#E2CFE0]">□</span>
              <span className="flex h-5 w-11 items-center justify-center bg-gradient-to-b from-[#EB9A8E] to-[#C2392C] font-bold text-white">✕</span>
            </span>
          </div>
        ),
        paper: { className: 'border border-[#A895A8]', style: { backgroundColor: '#F8F8F8' } },
        editor: { color: '#222', fontFamily: 'system-ui, sans-serif' },
        swatch: { backgroundColor: '#F8F8F8', backgroundImage: 'linear-gradient(#F4C6EC 0 9px, #7D6A80 9px 10px, transparent 10px)', borderRadius: 0 },
      }
    // janela de post-it: barra lilás, ferramentas e o papel amarelo com a pontinha dobrada
    case 'postit':
      return {
        patterned: false,
        frame: { className: 'm-2 rounded-[6px] border-2 border-[#8D90CC] bg-[#EEEEF3] p-[3px] pt-0 shadow-[3px_3px_0_0_#C9CBEA]' },
        header: (
          <>
            <div className="-mx-[3px] flex items-center gap-1.5 rounded-t-[3px] px-2 py-1 font-pixel text-[13px] text-white" style={{ background: 'linear-gradient(90deg, #8BA6F6, #B7A9F4 60%, #CDA8F2)' }}>
              <span className="inline-block h-3 w-4 shrink-0 rounded-[2px] border border-[#B7872E] bg-[#F7D57E]" aria-hidden />
              <span className="min-w-0 flex-1 truncate [text-shadow:1px_1px_0_#7C82C9]">sticky note</span>
              <BotoesJanela cores={['#AFC4FF', '#C8B8F7', '#F59CC0']} borda="#6A6FB8" />
            </div>
            <div className="flex items-center gap-2.5 px-1.5 py-1 text-[11px] font-bold text-[#7C7FB8]" aria-hidden>
              <span className="inline-block h-3 w-3.5 rounded-[2px] border border-[#B7872E] bg-[#F7D57E]" />
              <span className="h-3 w-px bg-[#C9CAD8]" />
              <span className="border border-dashed border-[#8D90CC] px-0.5 leading-3">T</span>
              <span className="inline-block h-3 w-3 border border-[#8D6FC4] bg-[#CDB2F2]" />
              <span className="h-3 w-px bg-[#C9CAD8]" />
              <span className="text-[#E0679B]">▥</span>
              <span className="ml-auto tracking-[-1px] text-[#B9BAD0]">⠿</span>
            </div>
          </>
        ),
        paper: { className: 'border border-[#D8CE9C]', style: { backgroundColor: '#FDF3C2' } },
        deco: (
          <span
            aria-hidden
            className="pointer-events-none absolute bottom-[4px] right-[4px] z-[18] h-9 w-9"
            style={{ background: 'linear-gradient(315deg, #EEEEF3 0 50%, #F2D27C 50% 100%)', boxShadow: '-1px -1px 2px rgba(150,120,40,.25)' }}
          />
        ),
        editor: { color: '#4B3F1E', paddingBottom: 44 },
        swatch: { backgroundColor: '#FDF3C2', backgroundImage: 'linear-gradient(#B7A9F4 0 9px, #EEEEF3 9px 13px, transparent 13px)' },
      }
    // folha quadriculada azulada com estrelinhas e o coelhinho lendo
    case 'quadriculado':
      return {
        patterned: false,
        paper: { className: '', style: { backgroundColor: '#E1E8F7', backgroundImage: quadros('rgba(108,114,140,.42)', 18) } },
        deco: (
          <>
            <img src="/papel/quadri-estrelas.png" alt="" aria-hidden draggable={false} className="pointer-events-none absolute left-1.5 top-1.5 z-[15] w-14 select-none" />
            <img src="/papel/quadri-coelho.png" alt="" aria-hidden draggable={false} className="pointer-events-none absolute bottom-1.5 right-2 z-[15] w-9 select-none" />
          </>
        ),
        editor: { lineHeight: '18px', paddingTop: 54, paddingBottom: 84, color: '#28305A' },
        cartao: { paddingTop: 30 },
        swatch: { backgroundColor: '#E1E8F7', backgroundImage: quadros('rgba(108,114,140,.5)', 6) },
      }
    // recorte de caderno rasgado, com a fita azul pautada atrás e as estrelas bordadas
    case 'recorte':
      return {
        patterned: false,
        frame: {
          className: 'relative m-2 pb-7 pr-4',
          // a fita azul pautada aparece só embaixo, à direita
          style: {
            backgroundImage: `${pautado('#2E3352', 14)}, linear-gradient(#97A2CF, #97A2CF)`,
            backgroundSize: '58% 40%, 58% 40%',
            backgroundPosition: 'right bottom, right bottom',
            backgroundRepeat: 'no-repeat',
          },
        },
        paper: {
          className: '',
          style: { backgroundColor: '#EFE5CC', backgroundImage: pautado('#DDAE9F', 28), ...RASGADO, boxShadow: 'none' },
        },
        deco: (
          <>
            <img src="/papel/recorte-estrelas.png" alt="" aria-hidden draggable={false} className="pointer-events-none absolute -left-1 top-0 z-[18] w-[72px] select-none" />
            <img src="/papel/recorte-estrelas.png" alt="" aria-hidden draggable={false} className="pointer-events-none absolute -bottom-1 right-0 z-[18] w-12 rotate-[25deg] select-none" />
          </>
        ),
        editor: { lineHeight: '28px', paddingTop: 58, paddingLeft: 26, color: '#3E3324' },
        cartao: { paddingTop: 34 },
        swatch: { backgroundColor: '#EFE5CC', backgroundImage: `linear-gradient(135deg, transparent 70%, #97A2CF 70%), ${pautado('#DDAE9F', 7)}` },
      }
    // cartão creme pautado com borda de ondinhas rosa
    case 'ondinha':
      return {
        patterned: false,
        frame: { className: 'm-2 p-[15px]', style: ondinhas('#E9B4C4', 8) },
        paper: { className: '', style: { backgroundColor: '#F5E5D5', backgroundImage: pautado('#A8B0AE', 28) } },
        editor: { lineHeight: '28px', paddingTop: 0, color: '#5A3B3B' },
        swatch: { ...ondinhas('#E9B4C4', 4), backgroundColor: '#F5E5D5' },
      }
    // mural de cortiça com um bilhete rosa preso por fita
    case 'mural':
      return {
        patterned: false,
        frame: {
          className: 'relative border-[7px] border-[#D59A5E] p-4 pt-6 shadow-[inset_0_0_0_2px_#B77B42]',
          style: { backgroundImage: "url('/papel/cortica.jpg')", backgroundSize: '280px auto', backgroundColor: '#C08A55' },
        },
        paper: { className: 'shadow-[2px_3px_0_0_rgba(90,50,20,.35)]', style: { backgroundColor: '#F8C9DC' } },
        deco: (
          <>
            <img src="/stickers/papelaria/washi.png" alt="" aria-hidden draggable={false} className="pointer-events-none absolute left-1/2 top-2.5 z-[18] w-28 -translate-x-1/2 -rotate-3 select-none" />
            <img src="/stickers/papelaria/alfinete-verde.png" alt="" aria-hidden draggable={false} className="pointer-events-none absolute bottom-1 right-2 z-[18] w-7 select-none" />
          </>
        ),
        editor: { paddingTop: 22, color: '#6A2F4A' },
        swatch: { backgroundImage: "linear-gradient(#F8C9DC, #F8C9DC), url('/papel/cortica.jpg')", backgroundSize: '60% 60%, cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat', borderColor: '#D59A5E' },
      }
    // o cachorrinho de boina espiando por cima do cartão creme pontilhado
    case 'pudim':
      return {
        patterned: false,
        frame: { className: 'm-2 mt-1 [container-type:inline-size]' },
        header: espiando('/papel/pudim-topo.png', 736, 'min(62%, 300px)', 380, 325),
        paper: {
          className: 'border-[#45260F] [border-width:1.6cqw] [border-radius:5.5cqw] before:pointer-events-none before:absolute before:[inset:1.6cqw] before:rounded-[3.5cqw] before:border-dashed before:border-[#7B5C47] before:[border-width:max(2px,0.6cqw)]',
          style: { backgroundColor: '#FDF6DA' },
        },
        editor: { paddingTop: 22, paddingLeft: 22, paddingRight: 22, color: '#4A2C17' },
        swatch: { backgroundColor: '#FDF6DA', backgroundImage: "url('/papel/pudim-topo.png')", backgroundSize: '100% auto', backgroundRepeat: 'no-repeat', backgroundPosition: 'center -2px' },
        banner: { backgroundColor: '#FDF6DA', backgroundImage: "url('/papel/pudim-topo.png')", backgroundSize: 'auto 125%', backgroundRepeat: 'no-repeat', backgroundPosition: 'center 0' },
      }
    // o hamster branquinho espiando por cima do cartão branco com tracejado rosa
    case 'hamster':
      return {
        patterned: false,
        frame: { className: 'm-2 mt-1 [container-type:inline-size]' },
        header: espiando('/papel/hamster-topo.png', 370, 'min(56%, 250px)', 162, 145),
        paper: {
          className: 'border-[#E4C3D1] [border-width:max(2px,0.6cqw)] [border-radius:3.5cqw] before:pointer-events-none before:absolute before:[inset:1.6cqw] before:rounded-[2.5cqw] before:border-dashed before:border-[#E9C9D6] before:[border-width:2px]',
          style: { backgroundColor: '#FFFFFF' },
        },
        editor: { paddingTop: 20, paddingLeft: 20, paddingRight: 20, color: '#5A4049' },
        swatch: { backgroundColor: '#FFFFFF', backgroundImage: "url('/papel/hamster-topo.png')", backgroundSize: '100% auto', backgroundRepeat: 'no-repeat', backgroundPosition: 'center 2px' },
        banner: { backgroundColor: '#FFFFFF', backgroundImage: "url('/papel/hamster-topo.png')", backgroundSize: 'auto 115%', backgroundRepeat: 'no-repeat', backgroundPosition: 'center 2px' },
      }
    default:
      return { patterned: false, paper: { className: 'bg-campo' }, swatch: { backgroundColor: '#ffffff' } }
  }
}

/* ---- helpers de cursor: o Chrome joga o cursor pro início da linha ao criar listas ---- */
/** botão da barra de formatação: quadradinho (largo = com palavra), aceso quando aquilo está ligado no texto; off = apagadinho (ex.: nada pra desfazer) */
function BotaoFmt({ titulo, on, off, onClick, children, largo }: { titulo: string; on?: boolean; off?: boolean; onClick: () => void; children: ReactNode; largo?: boolean }) {
  return (
    <button
      type="button"
      title={titulo}
      aria-label={titulo}
      aria-pressed={on}
      disabled={off}
      onClick={onClick}
      className={`flex h-9 shrink-0 items-center justify-center text-sm font-bold disabled:opacity-35 ${largo ? 'px-2 text-[11px]' : 'w-9'} ${on ? 'cantos bg-forte text-white' : 'moldura bg-campo active:bg-claro'}`}
    >
      {children}
    </button>
  )
}
const Separa = () => <span aria-hidden className="mx-0.5 h-6 w-[2px] shrink-0 bg-linha" />

/**
 * nota salva antes do editor novo: os checks eram <div class="check" data-feito> (ou um <input type="checkbox"> solto na linha).
 * aqui viram a checklist do tiptap (ul data-type="taskList"), mantendo o que estava marcado. o resto do HTML passa igual
 */
function htmlDaNota(html: string): string {
  if (!html || (!html.includes('class="check"') && !html.includes('type="checkbox"')) || html.includes('data-type="taskList"')) return html
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  const raiz = doc.body.firstElementChild!
  // check solto no meio do texto (sem linha própria): ele e o texto que vem depois viram uma linha
  for (const caixa of [...raiz.querySelectorAll(':scope > input[type="checkbox"]')]) {
    const linha = doc.createElement('div')
    raiz.insertBefore(linha, caixa)
    let n: ChildNode | null = caixa
    while (n && !(n instanceof HTMLElement && /^(DIV|P|UL|OL|H2|H3|BR)$/.test(n.tagName))) {
      const prox: ChildNode | null = n.nextSibling
      linha.appendChild(n)
      n = prox
    }
  }
  let lista: HTMLUListElement | null = null
  for (const no of [...raiz.childNodes]) {
    const el = no instanceof HTMLElement ? no : null
    const caixa = el?.querySelector(':scope > input[type="checkbox"]') as HTMLInputElement | null
    const ehCheck = !!el && (el.classList.contains('check') || !!caixa)
    if (!ehCheck) {
      lista = null
      continue
    }
    const marcado = el!.hasAttribute('data-feito') || !!caixa?.hasAttribute('checked')
    caixa?.remove()
    if (!lista) {
      lista = doc.createElement('ul')
      lista.setAttribute('data-type', 'taskList')
      raiz.insertBefore(lista, el)
    }
    const li = doc.createElement('li')
    li.setAttribute('data-type', 'taskItem')
    li.setAttribute('data-checked', String(marcado))
    const p = doc.createElement('p')
    p.innerHTML = el!.innerHTML.replace(/^(&nbsp;|\s)+/, '')
    li.appendChild(p)
    lista.appendChild(li)
    el!.remove()
  }
  return raiz.innerHTML
}

/** estilo (objeto do react) → texto de style, pro editor (o papel caderno tem altura de linha e margem próprias) */
function estiloCss(s?: CSSProperties): string {
  if (!s) return ''
  return Object.entries(s)
    .map(([k, v]) => `${k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}:${typeof v === 'number' ? `${v}px` : v}`)
    .join(';')
}

/**
 * teclado do celular: se está aberto e quanto do fundo da tela ele tapa.
 * aberto = a área visível encolheu mais de 120px (vale pros dois jeitos do android: a janela encolhe ou o teclado fica por cima).
 * `baixo`: quanto subir a barra a partir do fundo da tela (0 quando a janela já encolheu sozinha).
 * antes só olhava `baixo`, que fica 0 quando a janela encolhe: no meio da animação do teclado a barra descia e voltava pro topo.
 */
function useTeclado() {
  const [t, setT] = useState({ aberto: false, baixo: 0 })
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    let cheia = Math.max(vv.height, window.innerHeight)
    const mede = () => {
      if (vv.height > cheia) cheia = vv.height
      const aberto = vv.height < cheia - 120
      const baixo = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))
      setT((o) => (o.aberto === aberto && o.baixo === baixo ? o : { aberto, baixo }))
    }
    const gira = () =>
      setTimeout(() => {
        cheia = Math.max(vv.height, window.innerHeight)
        mede()
      }, 400)
    mede()
    vv.addEventListener('resize', mede)
    vv.addEventListener('scroll', mede)
    window.addEventListener('orientationchange', gira)
    return () => {
      vv.removeEventListener('resize', mede)
      vv.removeEventListener('scroll', mede)
      window.removeEventListener('orientationchange', gira)
    }
  }, [])
  return t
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
    // todas as miniaturas iguais: faixa com o papel de parede em cima + título e prévia embaixo
    <button
      type="button"
      onClick={() => app.openNote(n.id)}
      className={`${CARD} flex h-40 w-full flex-col overflow-hidden text-left active:translate-x-[2px] active:translate-y-[2px]`}
    >
      <span aria-hidden className="pixelated block h-12 w-full shrink-0 border-b-2 border-linha" style={{ ...(look.banner ?? look.swatch), borderRadius: 0 }} />
      <span className="flex min-h-0 w-full flex-1 flex-col bg-campo px-2.5 py-2">
        <b className="mb-1 block shrink-0 truncate text-sm leading-tight">{n.title || 'sem título'}</b>
        <span className="line-clamp-4 min-h-0 text-xs leading-snug text-tinta-suave">{preview || <span className="opacity-60">(vazia)</span>}</span>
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
        onBack={app.voltar}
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
  const paperRef = useRef<HTMLDivElement | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [panel, setPanel] = useState(false)
  const [cartela, setCartela] = useState(STICKER_SHEETS[0].id)
  const folha = STICKER_SHEETS.find((c) => c.id === cartela) ?? STICKER_SHEETS[0]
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

  /* ---- o texto: editor tiptap (o mesmo tipo de editor de apps de nota grandes) ---- */
  // o texto é salvo como HTML (note.html), igual antes: notas antigas abrem direto (os checks velhos viram checklist)
  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({ heading: { levels: [2, 3] }, link: false }),
        Highlight.configure({ HTMLAttributes: { class: 'marca' } }),
        TaskList,
        TaskItem.configure({ nested: true, a11y: { checkboxLabel: (_n, marcado) => (marcado ? 'feito' : 'marcar como feito') } }),
        Placeholder.configure({ placeholder: '>_ comece a escrever...' }),
      ],
      content: htmlDaNota(note.html),
      onUpdate: ({ editor: ed }) => app.updateNote(note.id, { html: ed.getHTML() }),
      onFocus: () => setFocado(true),
      onBlur: () => setFocado(false),
    },
    [note.id],
  )
  // o estilo do papel (linhas do caderno etc.) vai no próprio texto
  useEffect(() => {
    if (!editor) return
    editor.setOptions({
      // folga entre a linha do cursor e a borda da área do texto (a barra em cima do teclado)
      editorProps: { scrollMargin: 40, scrollThreshold: 40, attributes: { class: `rich relative z-[16] min-h-[45vh] p-4 text-[15px] outline-none ${look.patterned ? 'glass-text' : ''}`, style: estiloCss(look.editor) } },
    })
  }, [editor, note.theme]) // eslint-disable-line react-hooks/exhaustive-deps

  /** o que está ligado onde está o cursor (acende o botão, igual no word) */
  const ativos = useEditorState({
    editor,
    selector: ({ editor: ed }) =>
      ed
        ? {
            b: ed.isActive('bold'),
            i: ed.isActive('italic'),
            u: ed.isActive('underline'),
            s: ed.isActive('strike'),
            marca: ed.isActive('highlight'),
            h2: ed.isActive('heading', { level: 2 }),
            h3: ed.isActive('heading', { level: 3 }),
            ul: ed.isActive('bulletList'),
            ol: ed.isActive('orderedList'),
            check: ed.isActive('taskList'),
            desfaz: ed.can().undo(),
            refaz: ed.can().redo(),
          }
        : null,
  })
  const faz = (f: (c: ReturnType<NonNullable<typeof editor>['chain']>) => ReturnType<NonNullable<typeof editor>['chain']>) => editor && f(editor.chain().focus()).run()

  /* ---- barra acima do teclado: digitando no celular, a barra fica colada em cima do teclado (igual google docs) ---- */
  const [focado, setFocado] = useState(false)
  const teclado = useTeclado()
  const barraNoTeclado = focado && teclado.aberto
  // a barra foi pra cima do teclado (a área do texto ficou menor): traz a linha do cursor pra vista
  useEffect(() => {
    if (!barraNoTeclado || !editor) return
    const r = requestAnimationFrame(() => editor.commands.scrollIntoView())
    return () => cancelAnimationFrame(r)
  }, [barraNoTeclado, editor])
  // quando a barra desce pro teclado, o lugar dela no topo fica guardado (do mesmo tamanho): o texto não dá pulo
  const barraRef = useRef<HTMLDivElement>(null)
  const [altBarra, setAltBarra] = useState(0)
  useLayoutEffect(() => {
    if (!barraNoTeclado && barraRef.current) setAltBarra(barraRef.current.offsetHeight)
  })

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

  /* a barra de formatação: em cima do texto, ou (digitando no celular) dentro do app, logo acima do teclado, numa linha só que desliza */
  const destinoBarra = typeof document !== 'undefined' ? document.getElementById('barra-do-teclado') : null
  const barra = (
    <div
      ref={barraRef}
      className={`z-40 flex items-center gap-1 border-linha bg-janela px-2 py-1.5 ${barraNoTeclado ? 'no-scrollbar flex-nowrap overflow-x-auto border-t-2 shadow-[0_-3px_0_0_var(--color-sombra)]' : 'sticky top-0 flex-wrap border-b-2'}`}
      onMouseDown={(e) => e.preventDefault()}
      role="toolbar"
      aria-label="formatação"
    >
      <BotaoFmt titulo="desfazer" off={!ativos?.desfaz} onClick={() => faz((c) => c.undo())}>↶</BotaoFmt>
      <BotaoFmt titulo="refazer" off={!ativos?.refaz} onClick={() => faz((c) => c.redo())}>↷</BotaoFmt>
      <Separa />
      <BotaoFmt titulo="título" on={ativos?.h2} onClick={() => faz((c) => c.toggleHeading({ level: 2 }))} largo>
        <span className="text-[13px] font-bold">T</span>ítulo
      </BotaoFmt>
      <BotaoFmt titulo="subtítulo" on={ativos?.h3} onClick={() => faz((c) => c.toggleHeading({ level: 3 }))} largo>
        subtít.
      </BotaoFmt>
      <Separa />
      <BotaoFmt titulo="negrito" on={ativos?.b} onClick={() => faz((c) => c.toggleBold())}>
        <b>B</b>
      </BotaoFmt>
      <BotaoFmt titulo="itálico" on={ativos?.i} onClick={() => faz((c) => c.toggleItalic())}>
        <i className="font-serif">I</i>
      </BotaoFmt>
      <BotaoFmt titulo="sublinhado" on={ativos?.u} onClick={() => faz((c) => c.toggleUnderline())}>
        <u>U</u>
      </BotaoFmt>
      <BotaoFmt titulo="riscado" on={ativos?.s} onClick={() => faz((c) => c.toggleStrike())}>
        <s>S</s>
      </BotaoFmt>
      <BotaoFmt titulo="marca-texto" on={ativos?.marca} onClick={() => faz((c) => c.toggleHighlight())}>
        <span className="px-0.5" style={{ background: '#FFE680', color: '#3a2a35' }}>
          ab
        </span>
      </BotaoFmt>
      <Separa />
      <BotaoFmt titulo="lista com tópicos" on={ativos?.ul} onClick={() => faz((c) => c.toggleBulletList())}>
        •≡
      </BotaoFmt>
      <BotaoFmt titulo="lista numerada" on={ativos?.ol} onClick={() => faz((c) => c.toggleOrderedList())}>
        1≡
      </BotaoFmt>
      <BotaoFmt titulo="checklist" on={ativos?.check} onClick={() => faz((c) => c.toggleTaskList())}>
        ☑
      </BotaoFmt>
      <Separa />
      <BotaoFmt titulo="limpar formatação" onClick={() => faz((c) => c.unsetAllMarks().clearNodes())}>
        <span className="text-[11px]">T̸</span>
      </BotaoFmt>
      {!barraNoTeclado && (
        <BotaoFmt titulo="adesivos" on={panel} onClick={() => setPanel((p) => !p)} largo>
          ✿ adesivo
        </BotaoFmt>
      )}
      {/* adesivo selecionado: tirar daqui também (o x do cantinho pode ficar escondido na borda do papel) */}
      {sel && stickers.some((s) => s.id === sel) && (
        <BotaoFmt titulo="tirar adesivo" onClick={() => removeSticker(sel)} largo>
          x tirar
        </BotaoFmt>
      )}
    </div>
  )

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader
        path={`~/notas/${note.title || 'sem_titulo'}.txt`}
        onBack={app.voltar}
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

        {/* barra de formatação tipo word: um botão quadradinho por coisa, aceso quando o texto onde está o cursor já tem aquilo.
            sem teclado: gruda no topo da nota ao rolar. digitando no celular: fica colada em cima do teclado (igual google docs).
            preventDefault no mousedown: os botões não roubam o foco do texto */}
        {barraNoTeclado && <div aria-hidden style={{ height: altBarra }} className="border-b-2 border-linha" />}
        {barraNoTeclado && destinoBarra ? createPortal(barra, destinoBarra) : barra}
        {panel && (
          <div className="border-b-2 border-linha bg-claro p-3">
            <WithHelp
              className="mb-2"
              help="png com fundo transparente vira adesivo. no papel: toque nele pra selecionar · arraste pra mover · quadradinho rosa muda o tamanho · ↻ gira · x (ou [ x tirar adesivo ] lá em cima) tira."
            >
              <p className="text-xs font-bold">cartelas de adesivo</p>
            </WithHelp>
            {/* uma aba por cartela (desliza pro lado se não couber) */}
            <div className="no-scrollbar -mx-3 mb-2 flex gap-1.5 overflow-x-auto px-3">
              {STICKER_SHEETS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCartela(c.id)}
                  aria-pressed={c.id === folha.id}
                  className={`min-h-[32px] shrink-0 moldura px-2 text-[11px] font-bold ${c.id === folha.id ? 'bg-forte text-white' : 'bg-campo'}`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            {/* a cartela: papel branco com os adesivos soltos, 5 por linha (grandes o bastante pro dedo) */}
            <div className="grid max-h-[248px] grid-cols-5 gap-1.5 overflow-y-auto moldura bg-campo p-1.5">
              {folha.items.map((p) => (
                <button key={p.id} type="button" onClick={() => addSticker(p.src, folha.pixel)} className="flex aspect-square items-center justify-center p-1 active:bg-destaque" title={p.id}>
                  <img src={p.src} alt={p.id} className="max-h-full max-w-full object-contain" loading="lazy" draggable={false} />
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

        {/* moldura (estampa, janela, cortiça...) > cabeçalho > papel > texto + adesivos — a mesma estrutura em todos os temas */}
        <div
          className={`relative flex flex-1 flex-col ${look.frame ? look.frame.className : ''} ${look.patterned ? 'p-3' : ''}`}
          style={look.frame?.style}
        >
          {look.header}
          <div
            ref={paperRef}
            onPointerDown={(e) => {
              if (!(e.target as HTMLElement).closest('[data-sticker]')) setSel(null)
            }}
            className={`papel relative flex-1 ${look.patterned ? 'moldura shadow-[3px_3px_0px_0px_var(--color-sombra)]' : ''} ${look.paper.className}`}
            style={look.paper.style}
          >
            {/* o texto (tiptap). o estilo do papel e as classes entram pelo editorProps lá em cima */}
            <EditorContent editor={editor} />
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
          {look.deco}
        </div>
      </div>
    </div>
  )
}
