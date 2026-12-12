import { useEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import type { View } from './types'
import { abasDe, temaDe } from './data'
import { CARD, Coracoes, Cursor } from './ui'
import { AppContext, useApp, useAppStore } from './store'
import { cloudSignedIn, initialSync, startCloud, useCloudStatus } from './cloud'
import { exitApp, onBackButton, setStatusBarColor } from './native'
import { Dashboard } from './screens/Dashboard'
import { CronScreen } from './screens/Cron'
import { ProfileScreen } from './screens/Profile'
import { HabitsScreen } from './screens/Habits'
import { DiaryScreen } from './screens/Diary'
import { StatsScreen } from './screens/Stats'
import { NoteEditor, NotesArchive } from './screens/Notes'
import { FinanceScreen } from './screens/Finance'
import { DespensaScreen } from './screens/Despensa'
import { PetsScreen } from './screens/Pets'
import { ErvaScreen } from './screens/Erva'
import { ListasScreen } from './screens/Listas'

/** o fundo do verde da ~/erva ([data-tema="erva"] no index.css) */
const ERVA_FUNDO = '#CFE6C4'

/* =====================================================================
   meaow â€” gestÃ£o pessoal 8-bit (React + Tailwind, mobile-first)
   Arquitetura:
   - store.ts: estado global Ãºnico (useAppStore) compartilhado por contexto
   - roteamento por `view` (sem react-router), telas em tela cheia
   - persistÃªncia local (localStorage) â€” pronto para PWA/Capacitor
   - nuvem opcional (cloud.ts / Supabase): cÃ³pia sincronizada entre aparelhos
   ===================================================================== */

const BOOT_LINES = ['montando cofre', 'carregando to-do', 'lendo hÃ¡bitos', 'sincronizando diÃ¡rio']

/** inicializaÃ§Ã£o rÃ¡pida, 1x por dia (toque para pular) */
function BootScreen({ onDone }: { onDone: () => void }) {
  const [n, setN] = useState(0)
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    if (n > BOOT_LINES.length) {
      const t = setTimeout(() => done.current(), 260)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => setN((v) => v + 1), 170)
    return () => clearTimeout(t)
  }, [n])
  const pct = Math.min(100, Math.round((n / BOOT_LINES.length) * 100))
  const bar = '='.repeat(Math.round(pct / 10)).padEnd(10, ' ')
  return (
    <button
      type="button"
      onClick={() => done.current()}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-fundo p-6 font-mono text-tinta"
      aria-label="pular inicializaÃ§Ã£o"
    >
      <div className={`${CARD} w-full max-w-xs text-left`}>
        {/* janelinha de OS antigo ligando */}
        <p className="flex items-center gap-2 border-b-2 border-linha bg-faixa px-3 py-2 font-pixel text-lg leading-none">
          <Coracoes />
          meaow os <span className="font-mono text-[11px] text-tinta-suave">v2.0</span>
        </p>
        <div className="px-4 pb-4">
        <div className="mt-3 min-h-[88px] space-y-1 text-[11px]">
          {BOOT_LINES.slice(0, n).map((l) => (
            <p key={l}>
              <span className="bg-destaque px-1 font-bold">[ ok ]</span> {l}...
            </p>
          ))}
        </div>
        <p className="mt-2 whitespace-pre text-[11px] font-bold">
          [{bar}] {pct}%
        </p>
        <p className="mt-2 text-[11px] text-tinta-suave">
          toque para pular <Cursor />
        </p>
        </div>
      </div>
    </button>
  )
}

/**
 * topo: como estÃ¡ o dia (itens de hoje + hÃ¡bitos do perÃ­odo) e a barrinha de progresso.
 * forte = tudo de hoje feito, salmÃ£o = depois das 20h com mais da metade pendente.
 * tocar abre o ~/ (o to-do de hoje). o XP e os nÃ­veis ficam escondidos por enquanto
 */
function StatusBar() {
  const app = useApp()
  const { totalItems: total, doneItems: feitos } = app
  const chip = app.status === 'otimizado' ? 'bg-forte px-1.5 text-white' : app.status === 'pendente' ? 'bg-salmao px-1.5' : ''
  const texto = total === 0 ? 'nada pra hoje' : app.status === 'otimizado' ? 'tudo feito' : app.status === 'pendente' ? 'atrasado' : 'em andamento'
  return (
    <div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] text-xs font-bold">
      <button
        type="button"
        onClick={() => app.setView('dashboard')}
        aria-label={`hoje: ${texto}, ${feitos} de ${total} feitos. abre o to-do de hoje`}
        className="flex min-h-[24px] min-w-0 items-center gap-1.5 text-left leading-none"
      >
        <span className="shrink-0">hoje:</span>
        {/* a etiqueta tem altura fixa e o texto centrado nela: fica na mesma linha da barrinha da direita */}
        <span className={`inline-flex h-5 min-w-0 items-center truncate ${chip}`}>{texto}</span>
      </button>
      {total > 0 && (
        <span className="flex h-5 shrink-0 items-center gap-2 leading-none" aria-hidden>
          <span className="relative block h-3 w-16 moldura bg-campo">
            <span className="absolute inset-y-0 left-0 bg-barra" style={{ width: `${(feitos / total) * 100}%` }} />
          </span>
          <span className="tabular-nums">
            {feitos}/{total}
          </span>
        </span>
      )}
    </div>
  )
}

/**
 * aviso logo acima da barra de abas (nada de pop-up): o que acabou de acontecer + [ desfazer ] quando dÃ¡.
 * tocar no texto fecha
 */
function ToastBar({ low }: { low: boolean }) {
  const app = useApp()
  const t = app.toast
  if (!t) return null
  const m = /^\[ (ok|!!) \]\s*/.exec(t.msg)
  const text = m ? t.msg.slice(m[0].length) : t.msg
  return (
    <div
      className="pointer-events-none fixed left-1/2 z-[60] w-full max-w-md -translate-x-1/2 px-3"
      style={{ bottom: low ? 'calc(0.75rem + env(safe-area-inset-bottom))' : 'calc(4.75rem + env(safe-area-inset-bottom))' }}
    >
      <div key={t.id} role="status" aria-live="polite" className={`${CARD} toast-in pointer-events-auto flex items-stretch text-xs font-bold`}>
        <button type="button" onClick={app.dismissToast} className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left" aria-label={`${text} (tocar fecha)`}>
          {m && <span className={`shrink-0 px-1 ${m[1] === 'ok' ? 'bg-destaque' : 'bg-salmao'}`}>[ {m[1]} ]</span>}
          <span className="min-w-0">{text}</span>
        </button>
        {t.undo && (
          <button type="button" onClick={app.undoToast} className="shrink-0 border-l-2 border-linha bg-destaque px-3 active:bg-barra">
            [ desfazer ]
          </button>
        )}
      </div>
    </div>
  )
}

/** campos que abrem o teclado (checkbox, data e botÃ£o nÃ£o contam) */
const TEXT_INPUTS = new Set(['text', 'search', 'email', 'url', 'tel', 'password', 'number'])
const opensKeyboard = (el: Element | null) =>
  el instanceof HTMLElement && (el.isContentEditable || el.tagName === 'TEXTAREA' || (el instanceof HTMLInputElement && TEXT_INPUTS.has(el.type)))

/**
 * teclado do celular aberto: um campo de texto em foco E a Ã¡rea visÃ­vel encolheu.
 * (no computador a altura nÃ£o muda, entÃ£o a barra nunca some; fechar o teclado pelo "voltar" tambÃ©m devolve a barra)
 */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const vv = window.visualViewport
    const height = () => vv?.height ?? window.innerHeight
    let full = height()
    const update = () => {
      const h = height()
      if (h > full) full = h
      setOpen(opensKeyboard(document.activeElement) && h < full - 120)
    }
    const later = () => setTimeout(update, 50)
    const onRotate = () =>
      setTimeout(() => {
        full = height()
        update()
      }, 400)
    vv?.addEventListener('resize', update)
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', onRotate)
    document.addEventListener('focusin', later)
    document.addEventListener('focusout', later)
    return () => {
      vv?.removeEventListener('resize', update)
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', onRotate)
      document.removeEventListener('focusin', later)
      document.removeEventListener('focusout', later)
    }
  }, [])
  return open
}

/**
 * altura do app = a Ã¡rea visÃ­vel de verdade (encolhe quando o teclado abre).
 * com 100dvh o app ficava mais alto que o espaÃ§o acima do teclado: o celular empurrava a pÃ¡gina inteira pra cima
 * pra mostrar o cursor e o topo ficava preso escondido (a pÃ¡gina nÃ£o rola, sÃ³ o <main>). agora quem rola Ã© o <main>.
 */
function useAppHeight() {
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const root = document.documentElement
    let raf = 0
    const update = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        root.style.setProperty('--app-h', `${Math.round(vv.height)}px`)
        // quando o Android nÃ£o encolhe a janela (tela de ponta a ponta), o navegador desliza a "janela visÃ­vel" pra baixo
        // pra mostrar o cursor; o app acompanha esse deslize, entÃ£o ele fica sempre inteiro em cima do teclado
        root.style.setProperty('--app-top', `${Math.max(0, Math.round(vv.offsetTop))}px`)
        // se o navegador jÃ¡ tinha empurrado a pÃ¡gina, desfaz (o cursor continua visÃ­vel: o <main> rola atÃ© ele)
        if (window.scrollY !== 0 || document.documentElement.scrollTop !== 0) window.scrollTo(0, 0)
        const el = document.activeElement
        if (el instanceof HTMLElement && opensKeyboard(el)) {
          if (el.isContentEditable) {
            // texto longo (notas): leva sÃ³ a linha do cursor pra cima do teclado, sem pular pro fim da nota
            const sel = window.getSelection()
            const r = sel && sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : null
            if (r && r.height && r.bottom - vv.offsetTop > vv.height - 16) document.querySelector('main')?.scrollBy({ top: r.bottom - vv.offsetTop - vv.height + 48 })
          } else if (el.getBoundingClientRect().bottom - vv.offsetTop > vv.height - 16) {
            el.scrollIntoView({ block: 'nearest' })
          }
        }
      })
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      cancelAnimationFrame(raf)
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
      root.style.removeProperty('--app-h')
      root.style.removeProperty('--app-top')
    }
  }, [])
}

/**
 * barra de abas embaixo, como a barra de tarefas de um OS antigo: o ~/ na ponta, feito o botÃ£o iniciar (a tela inicial,
 * onde o meu computador tem todas as telas), e atÃ© 4 atalhos escolhidos em ~/perfil, sÃ³ com o caminho.
 * o ~/ tem largura fixa e os atalhos dividem o resto em partes iguais. o ~/ fica aceso nas telas que nÃ£o tÃªm atalho.
 * some enquanto o teclado estÃ¡ aberto
 */
function TabBar({ hidden }: { hidden: boolean }) {
  const app = useApp()
  if (hidden) return null
  const abas = abasDe(app.settings.abas, app.telaLigada)
  const acesa = abas.find((a) => a.match.includes(app.view))
  const itens = [{ v: 'dashboard' as View, label: '~/', on: !acesa }, ...abas.map((a) => ({ v: a.v, label: a.label, on: a === acesa }))]
  return (
    <nav
      className="fixed bottom-0 left-1/2 z-50 w-full max-w-md -translate-x-1/2 border-t-2 border-linha bg-janela pb-[env(safe-area-inset-bottom)]"
      style={{ boxShadow: '0 -3px 0 0 var(--color-sombra)' }}
    >
      <div className="grid gap-1 px-1 py-1" style={{ gridTemplateColumns: abas.length ? `3rem repeat(${abas.length}, minmax(0, 1fr))` : '3rem' }}>
        {itens.map((t) => (
          <button
            key={t.v}
            type="button"
            onClick={() => app.setView(t.v)}
            aria-current={t.on ? 'page' : undefined}
            className={`flex min-h-[48px] min-w-0 items-center justify-center whitespace-nowrap text-[11px] font-bold tracking-[-0.02em] ${t.on ? 'cantos bg-forte text-white' : 'active:bg-destaque'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
    </nav>
  )
}

/** avisos da nuvem na linha de log da barra de status (sem pop-ups) */
function useCloudLog(log: (msg: string) => void) {
  const st = useCloudStatus()
  const logRef = useRef(log)
  logRef.current = log
  // comeÃ§a em 'ok': um erro que jÃ¡ aconteceu ao abrir (antes da tela montar) tambÃ©m aparece
  const prev = useRef<string>('ok')
  useEffect(() => {
    if (st.state === prev.current) return
    if ((st.state === 'error' || st.state === 'out') && st.message) logRef.current(`[ !! ] nuvem: ${st.message}`)
    else if (st.state === 'choose') logRef.current('[ !! ] nuvem: escolha os dados em ~/perfil')
    prev.current = st.state
  }, [st.state, st.message])
  // chegou alteraÃ§Ã£o feita noutro aparelho
  useEffect(() => {
    const onRemote = () => logRef.current('[ ok ] nuvem: dados atualizados')
    window.addEventListener('jos-remote-apply', onRemote)
    return () => window.removeEventListener('jos-remote-apply', onRemote)
  }, [])
}

/** abrindo com a nuvem ligada: tela rosa enquanto baixa (mÃ¡x. 3s); o texto sÃ³ aparece se demorar */
function CloudLoading() {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 350)
    return () => clearTimeout(t)
  }, [])
  return (
    <div className="flex h-[100dvh] w-full items-center justify-center bg-fundo p-6 font-mono text-tinta">
      {slow && (
        <div className={`${CARD} w-full max-w-xs p-4`} role="status">
          <p className="text-sm font-bold">meaow</p>
          <p className="mt-3 text-[11px]">
            <span className="bg-destaque px-1 font-bold">[ .. ]</span> buscando seus dados na nuvem <Cursor />
          </p>
        </div>
      )}
    </div>
  )
}

/**
 * gestos do celular:
 * - arrastar da borda esquerda pra direita = voltar uma tela (igual o voltar do iphone/android)
 * - puxar pra baixo com a tela no topo = atualizar (recarrega o app; os dados ficam, estÃ£o salvos no aparelho)
 * devolve quanto estÃ¡ puxando (0 a 1+) pro aviso de "solte pra atualizar"
 */
const PUXAR = 90 // px puxando pra baixo pra atualizar
const BORDA = 28 // px da borda esquerda onde o arrastar de voltar comeÃ§a
function useGestos(main: RefObject<HTMLElement | null>, voltar: () => boolean) {
  const [puxado, setPuxado] = useState(0)
  useEffect(() => {
    const el = main.current
    if (!el) return
    let x0 = 0, y0 = 0, modo: 'voltar' | 'puxar' | null = null, dy = 0
    const inicio = (e: TouchEvent) => {
      const t = e.touches[0]
      x0 = t.clientX
      y0 = t.clientY
      dy = 0
      const caixa = el.getBoundingClientRect()
      modo = x0 - caixa.left < BORDA ? 'voltar' : el.scrollTop <= 0 ? 'puxar' : null
    }
    const move = (e: TouchEvent) => {
      if (modo !== 'puxar') return
      dy = e.touches[0].clientY - y0
      // sÃ³ conta se for pra baixo e mais vertical que horizontal
      if (dy > 0 && Math.abs(e.touches[0].clientX - x0) < dy && el.scrollTop <= 0) setPuxado(Math.min(dy / PUXAR, 1.4))
      else setPuxado(0)
    }
    const fim = (e: TouchEvent) => {
      const t = e.changedTouches[0]
      if (modo === 'voltar' && t.clientX - x0 > 80 && Math.abs(t.clientY - y0) < 60) voltar()
      if (modo === 'puxar' && dy >= PUXAR && el.scrollTop <= 0) location.reload()
      modo = null
      setPuxado(0)
    }
    el.addEventListener('touchstart', inicio, { passive: true })
    el.addEventListener('touchmove', move, { passive: true })
    el.addEventListener('touchend', fim)
    el.addEventListener('touchcancel', fim)
    return () => {
      el.removeEventListener('touchstart', inicio)
      el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', fim)
      el.removeEventListener('touchcancel', fim)
    }
  }, [main, voltar])
  return puxado
}

function Shell() {
  const app = useApp()
  useCloudLog(app.log)
  const keyboard = useKeyboardOpen()
  useAppHeight()
  // APK: o "voltar" do Android volta pra tela de onde veio; no ~/ (sem nada pra trÃ¡s) fecha o app
  const { voltar } = app
  useEffect(() => onBackButton(() => voltar() || exitApp()), [voltar])
  // tema de cor: troca as variÃ¡veis do css (index.css) e a cor da barra do navegador / do Android
  const tema = app.settings.tema
  // ~/erva tem o verde dela de propÃ³sito, seja qual for o tema (o tema volta ao sair)
  const naErva = app.view === 'erva'
  useEffect(() => {
    const t = temaDe(tema)
    const id = naErva ? 'erva' : t.id
    const fundo = naErva ? ERVA_FUNDO : t.fundo
    document.documentElement.dataset.tema = id
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', fundo)
    setStatusBarColor(fundo, naErva ? false : t.escuro)
  }, [tema, naErva])
  const fonte = app.settings.fonte ?? 'terminal'
  useEffect(() => {
    document.documentElement.dataset.fonte = fonte
  }, [fonte])
  const mainRef = useRef<HTMLElement>(null)
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
  }, [app.view])
  const puxado = useGestos(mainRef, voltar)

  const activeNote = app.notes.find((n) => n.id === app.activeNoteId) ?? null

  let screen: ReactNode
  switch (app.view) {
    case 'cron':
      screen = <CronScreen />
      break
    case 'perfil':
      screen = <ProfileScreen />
      break
    case 'habitos':
      screen = <HabitsScreen />
      break
    case 'diario':
      screen = <DiaryScreen />
      break
    case 'stats':
      screen = <StatsScreen />
      break
    case 'notas':
      screen = <NotesArchive />
      break
    case 'nota_editor':
      screen = activeNote ? <NoteEditor note={activeNote} /> : <NotesArchive />
      break
    case 'financas':
      screen = <FinanceScreen />
      break
    case 'despensa':
      screen = <DespensaScreen />
      break
    case 'pets':
      screen = <PetsScreen />
      break
    case 'erva':
      screen = <ErvaScreen />
      break
    case 'listas':
      screen = <ListasScreen />
      break
    default:
      screen = <Dashboard />
  }

  return (
    <div className="fixed inset-x-0 top-[var(--app-top,0px)] flex h-[var(--app-h,100dvh)] w-full justify-center overflow-hidden mesa font-mono text-tinta">
      <div className="relative flex h-full w-full max-w-md flex-col">
        <StatusBar />
        {app.settings.crt && <div aria-hidden className="tela-tubo pointer-events-none absolute inset-0 z-[100]" />}
        {/* puxando pra atualizar: o aviso desce junto com o dedo */}
        {puxado > 0.15 && (
          <div aria-live="polite" className="pointer-events-none absolute inset-x-0 z-50 flex justify-center" style={{ top: `${Math.min(puxado, 1) * 56}px` }}>
            <span className={`moldura px-2 py-1 text-[11px] font-bold ${puxado >= 1 ? 'bg-forte text-white' : 'bg-janela'}`}>
              {puxado >= 1 ? '[ â†» ] solte pra atualizar' : '[ â†“ ] puxe pra atualizar'}
            </span>
          </div>
        )}
        <main ref={mainRef} className="no-scrollbar flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-2">
          {/* key = view: cada troca de tela reinicia a animaÃ§Ã£o de entrada.
              min-h-full (e nÃ£o h-full): com altura fixa o conteÃºdo "vaza" e o espaÃ§o reservado p/ a barra de abas some */}
          <div key={app.view} className="screen-in min-h-full">
            {screen}
          </div>
        </main>
        <ToastBar low={keyboard} />
        <TabBar hidden={keyboard} />
      </div>
      {app.showBoot && <BootScreen onDone={app.finishBoot} />}
    </div>
  )
}

function StoreRoot() {
  const store = useAppStore()
  return (
    <AppContext.Provider value={store}>
      <Shell />
    </AppContext.Provider>
  )
}

export default function App() {
  // com a nuvem ligada, baixa o que mudou noutro aparelho ANTES de montar a store
  // (espera no mÃ¡x. 3s; sem internet abre direto com os dados do aparelho)
  const [ready, setReady] = useState(() => !cloudSignedIn())
  useEffect(() => {
    startCloud()
    let alive = true
    initialSync().finally(() => {
      if (alive) setReady(true)
    })
    return () => {
      alive = false
    }
  }, [])
  return ready ? <StoreRoot /> : <CloudLoading />
}
