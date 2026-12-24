import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import type { View } from './types'
import { ABAS, abasDe, temaDe } from './data'
import { CARD, Coracoes, Cursor } from './ui'
import { AppContext, useApp, useAppStore } from './store'
import { cloudSignedIn, initialSync, startCloud, useCloudStatus } from './cloud'
import { agendarAvisos, cancelarAvisos, exitApp, onAppResume, onAvisoTocado, onBackButton, pedirPermissaoAvisos, setStatusBarColor } from './native'
import { AVISOS_PADRAO, planejarAvisos } from './avisos'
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
import { GanhouPopup } from './ganhou'

/** o fundo do verde da ~/erva ([data-tema="erva"] no index.css) */
const ERVA_FUNDO = '#CFE6C4'

/* =====================================================================
   meaow — gestão pessoal 8-bit (React + Tailwind, mobile-first)
   Arquitetura:
   - store.ts: estado global único (useAppStore) compartilhado por contexto
   - roteamento por `view` (sem react-router), telas em tela cheia
   - persistência local (localStorage) — pronto para PWA/Capacitor
   - nuvem opcional (cloud.ts / Supabase): cópia sincronizada entre aparelhos
   ===================================================================== */

const BOOT_LINES = ['montando cofre', 'carregando to-do', 'lendo hábitos', 'sincronizando diário']

/** inicialização rápida, 1x por dia (toque para pular) */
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
      aria-label="pular inicialização"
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
 * topo: como está o dia (itens de hoje + hábitos do período) e a barrinha de progresso.
 * forte = tudo de hoje feito, salmão = depois das 20h com mais da metade pendente.
 * tocar abre o ~/ (o to-do de hoje). o XP e os níveis ficam escondidos por enquanto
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
 * aviso logo acima da barra de abas (nada de pop-up): o que acabou de acontecer + [ desfazer ] quando dá.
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

/** campos que abrem o teclado (checkbox, data e botão não contam) */
const TEXT_INPUTS = new Set(['text', 'search', 'email', 'url', 'tel', 'password', 'number'])
const opensKeyboard = (el: Element | null) =>
  el instanceof HTMLElement && (el.isContentEditable || el.tagName === 'TEXTAREA' || (el instanceof HTMLInputElement && TEXT_INPUTS.has(el.type)))

/**
 * teclado do celular aberto: um campo de texto em foco E a área visível encolheu.
 * (no computador a altura não muda, então a barra nunca some; fechar o teclado pelo "voltar" também devolve a barra)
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
 * altura do app = a área visível de verdade (encolhe quando o teclado abre).
 * com 100dvh o app ficava mais alto que o espaço acima do teclado: o celular empurrava a página inteira pra cima
 * pra mostrar o cursor e o topo ficava preso escondido (a página não rola, só o <main>). agora quem rola é o <main>.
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
        // quando o Android não encolhe a janela (tela de ponta a ponta), o navegador desliza a "janela visível" pra baixo
        // pra mostrar o cursor; o app acompanha esse deslize, então ele fica sempre inteiro em cima do teclado
        root.style.setProperty('--app-top', `${Math.max(0, Math.round(vv.offsetTop))}px`)
        // se o navegador já tinha empurrado a página, desfaz (o cursor continua visível: o <main> rola até ele)
        if (window.scrollY !== 0 || document.documentElement.scrollTop !== 0) window.scrollTo(0, 0)
        const el = document.activeElement
        if (el instanceof HTMLElement && opensKeyboard(el)) {
          if (el.isContentEditable) {
            // texto longo (notas): leva só a linha do cursor pra cima do teclado, sem pular pro fim da nota
            const sel = window.getSelection()
            const r = sel && sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : null
            // o fim da área visível do texto: o fim da tela ou o do <main> (a barra das notas fica entre ele e o teclado)
            const main = document.querySelector('main')
            const fim = Math.min(vv.offsetTop + vv.height, main?.getBoundingClientRect().bottom ?? Infinity)
            if (r && r.height && r.bottom > fim - 16) main?.scrollBy({ top: r.bottom - fim + 48 })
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
 * barra de abas embaixo, como a barra de tarefas de um OS antigo: o ~/ na ponta, feito o botão iniciar (a tela inicial,
 * onde o meu computador tem todas as telas), e até 4 atalhos escolhidos em ~/perfil, só com o caminho.
 * o ~/ tem largura fixa e os atalhos dividem o resto em partes iguais. o ~/ fica aceso nas telas que não têm atalho.
 * some enquanto o teclado está aberto
 */
function TabBar({ hidden }: { hidden: boolean }) {
  const app = useApp()
  // menu rápido com todas as telas: segurar o ~/ (em qualquer tela) ou tocar no ~/ já estando no início
  const [menu, setMenu] = useState(false)
  const segurou = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  if (hidden) return null
  const abas = abasDe(app.settings.abas, app.telaLigada)
  const acesa = abas.find((a) => a.match.includes(app.view))
  const itens = [{ v: 'dashboard' as View, label: '~/', on: !acesa }, ...abas.map((a) => ({ v: a.v, label: a.label, on: a === acesa }))]
  const todas = [{ v: 'dashboard' as View, label: '~/ início', match: ['dashboard' as View] }, ...ABAS.filter((a) => app.telaLigada(a.v))]
  const vai = (v: View) => {
    setMenu(false)
    app.setView(v)
  }
  return (
    <>
      {menu && (
        <>
          {/* fundo: tocar fora fecha */}
          <button type="button" aria-label="fechar menu" className="fixed inset-0 z-50 bg-black/20" onClick={() => setMenu(false)} />
          <div
            role="menu"
            aria-label="todas as telas"
            className={`${CARD} fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] left-1/2 z-50 w-[calc(100%-1rem)] max-w-[27rem] -translate-x-1/2 p-2`}
          >
            <p className="px-1 pb-1.5 text-[11px] font-bold text-tinta-suave">ir pra...</p>
            <div className="grid grid-cols-3 gap-1">
              {todas.map((a) => {
                const on = a.match.includes(app.view)
                return (
                  <button
                    key={a.v}
                    type="button"
                    role="menuitem"
                    onClick={() => vai(a.v)}
                    className={`min-h-[44px] px-1 text-[11px] font-bold ${on ? 'cantos bg-forte text-white' : 'moldura bg-campo active:bg-destaque'}`}
                  >
                    {a.label}
                  </button>
                )
              })}
            </div>
          </div>
        </>
      )}
      <nav
        className="fixed bottom-0 left-1/2 z-50 w-full max-w-md -translate-x-1/2 border-t-2 border-linha bg-janela pb-[env(safe-area-inset-bottom)]"
        style={{ boxShadow: '0 -3px 0 0 var(--color-sombra)' }}
      >
        <div className="grid gap-1 px-1 py-1" style={{ gridTemplateColumns: abas.length ? `3rem repeat(${abas.length}, minmax(0, 1fr))` : '3rem' }}>
          {itens.map((t) => {
            const inicio = t.v === 'dashboard'
            return (
              <button
                key={t.v}
                type="button"
                onPointerDown={() => {
                  if (!inicio) return
                  segurou.current = false
                  timer.current = setTimeout(() => {
                    segurou.current = true
                    setMenu(true)
                  }, 450)
                }}
                onPointerUp={() => timer.current && clearTimeout(timer.current)}
                onPointerLeave={() => timer.current && clearTimeout(timer.current)}
                onContextMenu={(e) => inicio && e.preventDefault()}
                onClick={() => {
                  if (inicio && segurou.current) return // foi um "segurar": o menu já abriu
                  if (inicio && app.view === 'dashboard') return setMenu((m) => !m)
                  vai(t.v)
                }}
                aria-current={t.on ? 'page' : undefined}
                aria-haspopup={inicio ? 'menu' : undefined}
                title={inicio ? 'início (segure pra ver todas as telas)' : undefined}
                className={`flex min-h-[48px] min-w-0 items-center justify-center whitespace-nowrap text-[11px] font-bold tracking-[-0.02em] ${t.on ? 'cantos bg-forte text-white' : 'active:bg-destaque'}`}
              >
                {t.label}
              </button>
            )
          })}
        </div>
      </nav>
    </>
  )
}

/** avisos da nuvem na linha de log da barra de status (sem pop-ups) */
function useCloudLog(log: (msg: string) => void) {
  const st = useCloudStatus()
  const logRef = useRef(log)
  logRef.current = log
  // começa em 'ok': um erro que já aconteceu ao abrir (antes da tela montar) também aparece
  const prev = useRef<string>('ok')
  useEffect(() => {
    if (st.state === prev.current) return
    if ((st.state === 'error' || st.state === 'out') && st.message) logRef.current(`[ !! ] nuvem: ${st.message}`)
    else if (st.state === 'choose') logRef.current('[ !! ] nuvem: escolha os dados em ~/perfil')
    prev.current = st.state
  }, [st.state, st.message])
  // chegou alteração feita noutro aparelho
  useEffect(() => {
    const onRemote = () => logRef.current('[ ok ] nuvem: dados atualizados')
    window.addEventListener('jos-remote-apply', onRemote)
    return () => window.removeEventListener('jos-remote-apply', onRemote)
  }, [])
}

/** abrindo com a nuvem ligada: tela rosa enquanto baixa (máx. 3s); o texto só aparece se demorar */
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
 * puxar pra baixo com a tela no topo = atualizar (recarrega o app; os dados ficam, estão salvos no aparelho). sem aviso na tela.
 * (voltar com o gesto da borda é o do próprio android, que chama o voltar do app: um gesto nosso igual voltava duas telas)
 */
const PUXAR = 90 // px puxando pra baixo pra atualizar
function usePuxarAtualiza(main: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = main.current
    if (!el) return
    let x0 = 0, y0 = 0, noTopo = false
    const inicio = (e: TouchEvent) => {
      x0 = e.touches[0].clientX
      y0 = e.touches[0].clientY
      noTopo = el.scrollTop <= 0
    }
    const fim = (e: TouchEvent) => {
      const t = e.changedTouches[0]
      const dy = t.clientY - y0
      // só conta puxão pra baixo, mais vertical que horizontal, começando e terminando no topo
      if (noTopo && el.scrollTop <= 0 && dy >= PUXAR && Math.abs(t.clientX - x0) < dy / 2) location.reload()
    }
    el.addEventListener('touchstart', inicio, { passive: true })
    el.addEventListener('touchend', fim)
    return () => {
      el.removeEventListener('touchstart', inicio)
      el.removeEventListener('touchend', fim)
    }
  }, [main])
}
/**
 * avisos do celular: sempre que muda uma tarefa, conta, ração... (ou o app volta pra frente) refaz os avisos agendados.
 * tocar num aviso abre a tela dele.
 */
function useAvisos() {
  const app = useApp()
  const cfg = { ...AVISOS_PADRAO, ...app.settings.avisos }
  const [volta, setVolta] = useState(0)
  useEffect(() => onAppResume(() => setVolta((v) => v + 1)), [])
  const irPara = useRef(app.setView)
  irPara.current = app.setView
  useEffect(() => onAvisoTocado((tela) => irPara.current(tela as View)), [])
  // avisos ligados (o padrão): pede a permissão do celular ao abrir (o android só pergunta uma vez)
  useEffect(() => {
    if (cfg.ligado) void pedirPermissaoAvisos().then((ok) => ok && setVolta((v) => v + 1))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg.ligado])
  const pets = app.petsLigado ? app.pets : null
  const erva = app.ervaLigada ? app.erva : null
  useEffect(() => {
    if (!cfg.ligado) {
      void cancelarAvisos()
      return
    }
    const t = setTimeout(() => {
      const lista = planejarAvisos({ tasks: app.tasks, routine: app.routine, lembretes: { fin: app.fin, despensa: app.despensa, pets, erva, listas: app.listas, tarefasCasa: app.tarefasCasa, eu: app.profile.name } }, cfg, new Date())
      void agendarAvisos(lista)
    }, 1500)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app.tasks, app.routine, app.fin, pets, erva, app.despensa, app.listas, app.tarefasCasa, app.profile.name, cfg.ligado, cfg.manha, cfg.antes, cfg.rotina, cfg.pendentes, volta, app.today])
}

function Shell() {
  const app = useApp()
  useCloudLog(app.log)
  const keyboard = useKeyboardOpen()
  useAppHeight()
  useAvisos()
  // APK: o "voltar" do Android volta pra tela de onde veio; no ~/ (sem nada pra trás) fecha o app
  const { voltar } = app
  useEffect(() => onBackButton(() => voltar() || exitApp()), [voltar])
  // tema de cor: troca as variáveis do css (index.css) e a cor da barra do navegador / do Android
  const tema = app.settings.tema
  // ~/erva tem o verde dela de propósito, seja qual for o tema (o tema volta ao sair)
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
  // onde cada tela estava rolada: voltando pra ela, abre no mesmo ponto; indo pra uma tela, abre no topo
  const alturas = useRef<Partial<Record<View, number>>>({})
  useLayoutEffect(() => {
    const el = mainRef.current
    if (!el) return
    const salva = alturas.current[app.view]
    el.scrollTo({ top: app.veioVoltando.current && salva ? salva : 0 })
  }, [app.view, app.veioVoltando])
  usePuxarAtualiza(mainRef)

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
        <main ref={mainRef} onScroll={(e) => (alturas.current[app.view] = e.currentTarget.scrollTop)} className="no-scrollbar flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-2">
          {/* key = view: cada troca de tela reinicia a animação de entrada.
              min-h-full (e não h-full): com altura fixa o conteúdo "vaza" e o espaço reservado p/ a barra de abas some */}
          <div key={app.view} className="screen-in min-h-full">
            {screen}
          </div>
        </main>
        {/* digitando uma nota no celular, a barra de formatação vem pra cá: fica sempre inteira em cima do teclado */}
        <div id="barra-do-teclado" className="shrink-0 empty:hidden" />
        <ToastBar low={keyboard} />
        <TabBar hidden={keyboard} />
      </div>
      {!app.showBoot && <GanhouPopup />}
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
  // (espera no máx. 3s; sem internet abre direto com os dados do aparelho)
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
