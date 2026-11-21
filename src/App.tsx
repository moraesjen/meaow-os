import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { View } from './types'
import { pad } from './lib'
import { XP_PER_LEVEL } from './data'
import { CARD, Cursor } from './ui'
import { AppContext, useApp, useAppStore } from './store'
import { cloudSignedIn, initialSync, startCloud, useCloudStatus } from './cloud'
import { exitApp, onBackButton } from './native'
import { Dashboard } from './screens/Dashboard'
import { CronScreen } from './screens/Cron'
import { ProfileScreen } from './screens/Profile'
import { HabitsScreen } from './screens/Habits'
import { DiaryScreen } from './screens/Diary'
import { StatsScreen } from './screens/Stats'
import { NoteEditor, NotesArchive } from './screens/Notes'
import { FinanceScreen } from './screens/Finance'

/* =====================================================================
   jennyfer.os — gestão pessoal 8-bit (React + Tailwind, mobile-first)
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
      className="fixed inset-0 z-[100] flex items-center justify-center bg-rosa p-6 font-mono text-black"
      aria-label="pular inicialização"
    >
      <div className={`${CARD} w-full max-w-xs p-4 text-left`}>
        <p className="text-sm font-bold">
          jennyfer.os <span className="text-[11px] text-gray-500">v2.0</span>
        </p>
        <div className="mt-3 min-h-[88px] space-y-1 text-[11px]">
          {BOOT_LINES.slice(0, n).map((l) => (
            <p key={l}>
              <span className="bg-verde px-1 font-bold">[ ok ]</span> {l}...
            </p>
          ))}
        </div>
        <p className="mt-2 whitespace-pre text-[11px] font-bold">
          [{bar}] {pct}%
        </p>
        <p className="mt-2 text-[11px] text-gray-500">
          toque para pular <Cursor />
        </p>
      </div>
    </button>
  )
}

/** topo esquerdo: status // nível. à direita: barra de XP ou a última linha de log */
function StatusBar() {
  const app = useApp()
  const chip = app.status === 'otimizado' ? 'bg-black px-1 text-verde-neon' : app.status === 'pendente' ? 'bg-salmao px-1' : ''
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] text-xs font-bold">
      <span className="shrink-0 whitespace-nowrap">
        status: <span className={chip}>{app.status}</span> // nv: {pad(app.level)}
      </span>
      {app.sysLog ? (
        <span className="min-w-0 truncate bg-black px-1 text-verde-neon" role="status">
          {app.sysLog}
        </span>
      ) : (
        <span className="flex shrink-0 items-center gap-1" title={`${app.xp} xp total`}>
          <span className="relative block h-3 w-16 border-2 border-black bg-white">
            <span className="absolute inset-y-0 left-0 bg-verde-barra" style={{ width: `${(app.xpInLevel / XP_PER_LEVEL) * 100}%` }} />
          </span>
          {app.xpInLevel}xp
        </span>
      )}
    </div>
  )
}

const TABS: { v: View; label: string; match: View[] }[] = [
  { v: 'dashboard', label: '~/', match: ['dashboard', 'perfil', 'habitos'] },
  { v: 'cron', label: './cron', match: ['cron'] },
  { v: 'diario', label: './diario', match: ['diario'] },
  { v: 'notas', label: './notas', match: ['notas', 'nota_editor'] },
  { v: 'stats', label: './stats', match: ['stats'] },
  { v: 'financas', label: './financas', match: ['financas'] },
]

/** bottom tab bar: só texto estilo caminho de diretório, sem emojis */
function TabBar() {
  const app = useApp()
  return (
    <nav
      className="fixed bottom-0 left-1/2 z-50 w-full max-w-md -translate-x-1/2 border-t-[3px] border-black bg-white pb-[env(safe-area-inset-bottom)]"
      style={{ boxShadow: '0 -4px 0 0 #000' }}
    >
      <div className="flex items-stretch justify-between gap-0.5 px-1 py-1">
        {TABS.map((t) => {
          const on = t.match.includes(app.view)
          return (
            <button
              key={t.v}
              type="button"
              onClick={() => app.setView(t.v)}
              aria-current={on ? 'page' : undefined}
              className={`min-h-[48px] flex-auto whitespace-nowrap px-1 text-[11px] font-bold ${on ? 'bg-black text-verde-neon' : 'active:bg-verde'}`}
            >
              {on ? `[${t.label}]` : t.label}
            </button>
          )
        })}
      </div>
    </nav>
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
    <div className="flex h-[100dvh] w-full items-center justify-center bg-rosa p-6 font-mono text-black">
      {slow && (
        <div className={`${CARD} w-full max-w-xs p-4`} role="status">
          <p className="text-sm font-bold">jennyfer.os</p>
          <p className="mt-3 text-[11px]">
            <span className="bg-verde px-1 font-bold">[ .. ]</span> buscando seus dados na nuvem <Cursor />
          </p>
        </div>
      )}
    </div>
  )
}

function Shell() {
  const app = useApp()
  useCloudLog(app.log)
  // APK: o "voltar" do Android volta uma tela (nota -> lista de notas, resto -> ~/); no ~/ fecha o app
  const viewRef = useRef(app.view)
  viewRef.current = app.view
  const { setView } = app
  useEffect(
    () =>
      onBackButton(() => {
        const v = viewRef.current
        if (v === 'nota_editor') setView('notas')
        else if (v !== 'dashboard') setView('dashboard')
        else exitApp()
      }),
    [setView],
  )
  const mainRef = useRef<HTMLElement>(null)
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
  }, [app.view])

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
    default:
      screen = <Dashboard />
  }

  return (
    <div className="flex h-[100dvh] w-full justify-center overflow-hidden bg-rosa font-mono text-black">
      <div className="relative flex h-full w-full max-w-md flex-col">
        <StatusBar />
        <main ref={mainRef} className="no-scrollbar flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-2">
          {/* key = view: cada troca de tela reinicia a animação de entrada.
              min-h-full (e não h-full): com altura fixa o conteúdo "vaza" e o espaço reservado p/ a barra de abas some */}
          <div key={app.view} className="screen-in min-h-full">
            {screen}
          </div>
        </main>
        <TabBar />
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
