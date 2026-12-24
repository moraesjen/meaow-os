import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { DayItem, DiaryEntry, DoneTask, FinanceState, Habit, HabitWeek, Meta, MoodId, Note, PantryData, PetsData, Profile, RoutineItem, Settings, Task, View } from './types'
import { calcFinance, currentEnd, encaixarInicio, migrateFinance, turnDue } from './finance'
import { defaultDespensa, defaultPets, fixDespensa, fixPets } from './casa'
import { defaultErva, fixErva } from './erva'
import { fixListas, type Lista } from './listas'
import { type CasaTarefas, defaultTarefasCasa, fixTarefasCasa, limparFeitas } from './tarefasCasa'
import { avisarAgora } from './native'
import { PIXEL_VERSAO, pixelarFoto } from './device'
import type { ErvaData } from './erva'
import { EFEITOS, estadoMissoes, MISSOES, MOLDURAS, MOLDURAS_TROCADAS, nomePremio, TITULO_INICIAL } from './missoes'
import {
  addDays,
  dateKey,
  hm,
  itemsForDate,
  norm,
  nowHMS,
  periodToday,
  habitoNoDia,
  rollWeek,
  shortDate,
  todayKey,
  uid,
  useNow,
  usePersisted,
  weekStart,
} from './lib'
import {
  INITIAL_XP,
  OLD_EXAMPLES,
  PENDENTE_HORA,
  TAG_THRESHOLD,
  XP,
  XP_PER_LEVEL,
  defaultDiary,
  defaultFinance,
  defaultHabits,
  defaultNotes,
  defaultProfile,
  defaultRoutine,
  defaultTasks,
} from './data'

/* ============================================================
   Estado global do app (um único dono, compartilhado via contexto)
   - tudo persistido no localStorage
   - viradas de dia / semana / ciclo financeiro por "lazy evaluation":
     ao abrir o app (e a cada 30s) compara a data salva com a atual
   ============================================================ */

/** converte o cronograma/to-do da versão anterior para rotina fixa + tarefas (roda 1x) */
function migrateLegacy() {
  try {
    const ls = localStorage
    if (ls.getItem('jos2:routine') != null || ls.getItem('jos2:schedule') == null) return
    type OldSched = { time: string; text: string; repeat: string; date?: string }
    type OldTodo = { text: string; done: boolean }
    const today = todayKey()
    const sched = JSON.parse(ls.getItem('jos2:schedule') ?? '[]') as OldSched[]
    const todos = JSON.parse(ls.getItem('jos2:todos') ?? '[]') as OldTodo[]
    const daysFor = (r: string) => (r === 'seg-sex' ? [1, 2, 3, 4, 5] : r === 'fds' ? [0, 6] : [0, 1, 2, 3, 4, 5, 6])
    const routine: RoutineItem[] = sched
      .filter((s) => s.text?.trim() && s.repeat !== 'hoje')
      .map((s) => ({ id: uid(), title: s.text.trim(), time: s.time, days: daysFor(s.repeat), done: [], skip: [] }))
    const tasks: Task[] = [
      ...sched
        .filter((s) => s.text?.trim() && s.repeat === 'hoje')
        .map((s) => ({ id: uid(), title: s.text.trim(), date: s.date ?? today, time: s.time, doneAt: null })),
      ...todos.filter((t) => t.text?.trim()).map((t) => ({ id: uid(), title: t.text.trim(), date: today, time: null, doneAt: t.done ? today : null })),
    ]
    ls.setItem('jos2:routine', JSON.stringify(routine))
    ls.setItem('jos2:tasks', JSON.stringify(tasks))
    for (const k of ['jos2:schedule', 'jos2:todos', 'jos2:avatar']) ls.removeItem(k)
  } catch {
    /* storage indisponível: segue com os dados padrão */
  }
}
migrateLegacy()

/** tira 1x os dados de exemplo das versões anteriores (mantém tudo que foi criado por você) */
function removeOldExamples() {
  try {
    const ls = localStorage
    if (ls.getItem('jos2:cleanExamples') === '1') return
    const edit = <T,>(key: string, fn: (v: T) => T) => {
      const raw = ls.getItem(`jos2:${key}`)
      if (raw != null) ls.setItem(`jos2:${key}`, JSON.stringify(fn(JSON.parse(raw) as T)))
    }
    const ex = OLD_EXAMPLES
    edit<RoutineItem[]>('routine', (v) => v.filter((r) => !ex.routine.includes(r.title)))
    edit<Task[]>('tasks', (v) => v.filter((t) => !ex.tasks.includes(t.title)))
    edit<DoneTask[]>('taskArchive', (v) => v.filter((t) => !ex.tasks.includes(t.title)))
    edit<Habit[]>('habits', (v) => v.filter((h) => !ex.habits.includes(h.name)))
    edit<HabitWeek[]>('habitWeeks', (v) => v.map((w) => ({ ...w, items: w.items.filter((i) => !ex.habits.includes(i.name)) })).filter((w) => w.items.length))
    edit<Note[]>('notes', (v) => v.filter((n) => !ex.notes.includes(n.title)))
    // só existe na versão antiga das finanças (a nova não tem "inventory")
    edit<{ inventory?: { nome: string }[] }>('finance', (f) => (f.inventory ? { ...f, inventory: f.inventory.filter((i) => !ex.inventory.includes(i.nome)) } : f))
    // o nível 08 era de mentirinha: recomeça do zero
    if (ls.getItem('jos2:xp') != null) ls.setItem('jos2:xp', '0')
    ls.removeItem('jos2:xpLog')
    ls.setItem('jos2:cleanExamples', '1')
  } catch {
    /* storage indisponível */
  }
}
removeOldExamples()

/**
 * o nome padrão era "jennyfer" (o app começou sendo só dela), então quem instalava via "olá, jennyfer".
 * agora começa sem nome ("olá, você"). só sai o nome que nunca foi editado (carimbo 0 ou sem carimbo):
 * quem digitou o nome, ou tem ele salvo na nuvem, continua com ele
 */
function clearOldDefaultName() {
  try {
    const raw = localStorage.getItem('jos2:profile')
    const stamp = localStorage.getItem('jos2@profile')
    if (raw == null || (stamp != null && stamp !== '0')) return
    const p = JSON.parse(raw) as Profile
    if (p.name === 'jennyfer') localStorage.setItem('jos2:profile', JSON.stringify({ ...p, name: '' }))
  } catch {
    /* storage indisponível */
  }
}
clearOldDefaultName()

/** nota que nunca recebeu nada: sem título, sem texto, sem checklist e sem adesivo */
const isEmptyNote = (n: Note) =>
  !n.title.trim() &&
  !n.stickers?.length &&
  !/<(input|img)\b/i.test(n.html) &&
  !n.html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim()

/** entrada do diário que ficou totalmente vazia */
const isEmptyEntry = (e: DiaryEntry) => !e.text.trim() && !e.mood && e.tags.length === 0

/** devolve um item apagado pra lista, na mesma posição (se ainda não voltou) */
function reinsert<T extends { id: string }>(list: T[], item: T, index: number): T[] {
  if (list.some((x) => x.id === item.id)) return list
  const out = [...list]
  out.splice(Math.min(Math.max(0, index), out.length), 0, item)
  return out
}

/** guarda o resumo de uma semana; se ela já estava lá (zerada à mão antes), soma o que foi feito depois */
function mergeWeek(weeks: HabitWeek[], archive: HabitWeek): HabitWeek[] {
  const old = weeks.find((x) => x.weekStart === archive.weekStart)
  if (!old) return [archive, ...weeks].slice(0, 53)
  const items = [...old.items]
  for (const it of archive.items) {
    const i = items.findIndex((o) => (o.id && it.id ? o.id === it.id : o.name === it.name))
    if (i >= 0) items[i] = { ...items[i], checks: items[i].checks + it.checks, stars: items[i].stars + it.stars }
    else items.push(it)
  }
  return weeks.map((x) => (x === old ? { ...old, items } : x))
}

/** a marca mais recente que sobrou (p/ a trava de 1 por dia) */
const lastOf = (hist: string[]) => (hist.length ? hist.reduce((m, d) => (d > m ? d : m)) : undefined)

/** aviso que aparece em cima da barra de abas. undo: mostra [ desfazer ]; sticky: só some ao tocar */
export type Toast = { id: number; msg: string; undo?: () => void; sticky?: boolean }

/** tela aberta e nota/log ativos: se o Android fechar o app (ex.: ao escolher uma foto), ele volta onde estava */
const UI_KEY = 'jos-ui'
type UiState = { view?: View; note?: string | null; at?: number }
function readUi(): UiState {
  try {
    const ui = JSON.parse(localStorage.getItem(UI_KEY) || '{}') as UiState
    return ui.at && Date.now() - ui.at < 30 * 60_000 ? ui : {}
  } catch {
    return {}
  }
}

export type Status = 'operacional' | 'otimizado' | 'pendente'

/** partes do app que dá pra apagar em ~/perfil */
export type AreaDados = 'cron' | 'habitos' | 'diario' | 'notas' | 'financas' | 'despensa' | 'pets' | 'erva' | 'tudo'

export function useAppStore() {
  const now = useNow(30_000)
  const today = dateKey(now)
  const [ui0] = useState(readUi)
  const [view, setViewCru] = useState<View>(() => ui0.view ?? 'dashboard')
  // histórico das telas: o "voltar" (botão [ < ], gesto da borda e o voltar do android) leva pra tela de onde veio, não sempre pro ~/
  const telaAtual = useRef(view)
  telaAtual.current = view
  const historico = useRef<View[]>([])
  /** a última troca de tela foi um "voltar"? (aí a tela abre na mesma altura em que estava, não no topo) */
  const veioVoltando = useRef(false)
  const setView = useCallback((v: View) => {
    if (v === telaAtual.current) return
    veioVoltando.current = false
    // ir pro ~/ começa um caminho novo (não precisa voltar pelas telas de antes)
    historico.current = v === 'dashboard' ? [] : [...historico.current, telaAtual.current].slice(-30)
    setViewCru(v)
  }, [])
  /** volta uma tela. false = já estava no começo (no ~/, sem nada pra trás) */
  const voltar = useCallback(() => {
    veioVoltando.current = true
    const anterior = historico.current.pop()
    if (anterior && anterior !== telaAtual.current) {
      setViewCru(anterior)
      return true
    }
    if (telaAtual.current !== 'dashboard') {
      setViewCru('dashboard')
      return true
    }
    return false
  }, [])

  const [xp, setXp] = usePersisted<number>('xp', INITIAL_XP)
  const [profile, setProfile] = usePersisted<Profile>('profile', defaultProfile)
  const [routine, setRoutine] = usePersisted<RoutineItem[]>('routine', defaultRoutine)
  const [tasks, setTasks] = usePersisted<Task[]>('tasks', defaultTasks)
  const [habits, setHabits] = usePersisted<Habit[]>('habits', defaultHabits)
  const [habitWeeks, setHabitWeeks] = usePersisted<HabitWeek[]>('habitWeeks', [])
  const [diary, setDiary] = usePersisted<DiaryEntry[]>('diary', defaultDiary)
  const [notes, setNotes] = usePersisted<Note[]>('notes', defaultNotes)
  const [quickNote, setQuickNote] = usePersisted<string>('quicknote', '')
  const [finRaw, setFinRaw] = usePersisted<FinanceState>('finance', defaultFinance)
  // dados da versão anterior (deste aparelho ou vindos de outro) são convertidos antes de qualquer uso
  const fin = useMemo(() => migrateFinance(finRaw, today), [finRaw, today])
  const setFin = (fn: (f: FinanceState) => FinanceState) => setFinRaw((r) => encaixarInicio(fn(migrateFinance(r, todayKey()))))
  // salva a conversão / os consertos assim que acontecem (migrateFinance devolve o mesmo objeto se não mudou nada)
  useEffect(() => {
    if (fin !== finRaw) setFinRaw(fin)
  }, [fin, finRaw, setFinRaw])
  const [meta, setMeta] = usePersisted<Meta>('meta', () => ({ lastDay: dateKey(new Date()), weekStart: dateKey(weekStart(new Date())), lastBoot: '', since: dateKey(new Date()) }))
  /** tarefas concluídas arquivadas (não somem: alimentam as métricas) */
  const [taskArchive, setTaskArchive] = usePersisted<DoneTask[]>('taskArchive', [])
  /** XP ganho em cada dia */
  const [xpLog, setXpLog] = usePersisted<Record<string, number>>('xpLog', {})
  const [settings, setSettings] = usePersisted<Settings>('settings', { testMode: false, tema: 'rosa' })
  /** casa: o que tem em casa + lista do mercado (~/despensa) e os pets (~/pets). fixDespensa/fixPets completam dado de outra versão */
  const [despensaRaw, setDespensaRaw] = usePersisted<PantryData>('despensa', defaultDespensa)
  const despensa = useMemo(() => fixDespensa(despensaRaw), [despensaRaw])
  const setDespensa = (v: PantryData | ((d: PantryData) => PantryData)) => setDespensaRaw((r) => (typeof v === 'function' ? v(fixDespensa(r)) : v))
  const [petsRaw, setPetsRaw] = usePersisted<PetsData>('pets', defaultPets)
  const pets = useMemo(() => fixPets(petsRaw), [petsRaw])
  const setPets = (v: PetsData | ((p: PetsData) => PetsData)) => setPetsRaw((r) => (typeof v === 'function' ? v(fixPets(r)) : v))
  /** ~/erva: estoque em gramas, becks e compras */
  const [ervaRaw, setErvaRaw] = usePersisted<ErvaData>('erva', defaultErva)
  // foto 8-bit feita com a versão antiga (borrada): refaz a partir da foto guardada, uma vez
  useEffect(() => {
    if (!profile.photo || (profile.pixelVersao ?? 1) >= PIXEL_VERSAO) return
    let vivo = true
    pixelarFoto(profile.photo)
      .then((px) => vivo && setProfile((x) => ({ ...x, photoPixel: px, pixelVersao: PIXEL_VERSAO })))
      .catch(() => {})
    return () => {
      vivo = false
    }
  }, [profile.photo, profile.pixelVersao, setProfile])
  // ~/listas (estilo listography): consertadas na leitura (dado antigo ou de outro aparelho não quebra a tela)
  const [listasRaw, setListasRaw] = usePersisted<Lista[]>('listas', [])
  const listas = useMemo(() => fixListas(listasRaw), [listasRaw])
  const setListas = useCallback((f: (ls: Lista[]) => Lista[]) => setListasRaw((r) => f(fixListas(r))), [setListasRaw])
  // ~/casa > tarefas: tarefas domésticas com quem mora junto
  const [tarefasCasaRaw, setTarefasCasaRaw] = usePersisted<CasaTarefas>('tarefasCasa', defaultTarefasCasa)
  const tarefasCasa = useMemo(() => fixTarefasCasa(tarefasCasaRaw), [tarefasCasaRaw])
  const setTarefasCasa = useCallback((f: (c: CasaTarefas) => CasaTarefas) => setTarefasCasaRaw((r) => f(fixTarefasCasa(r))), [setTarefasCasaRaw])
  const erva = useMemo(() => fixErva(ervaRaw), [ervaRaw])
  const setErva = (v: ErvaData | ((p: ErvaData) => ErvaData)) => setErvaRaw((r) => (typeof v === 'function' ? v(fixErva(r)) : v))

  const [activeLogId, setActiveLogId] = useState<string | null>(null)
  const [activeNoteId, setActiveNoteId] = useState<string | null>(() => ui0.note ?? null)

  // lembra a tela aberta (e quando o app foi pro fundo): se o Android matar o app, ele reabre no mesmo lugar
  useEffect(() => {
    const save = () => {
      try {
        localStorage.setItem(UI_KEY, JSON.stringify({ view, note: activeNoteId, at: Date.now() }))
      } catch {
        /* sem espaço: só não lembra a tela */
      }
    }
    save()
    const onHide = () => {
      if (document.hidden) save()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [view, activeNoteId])

  /** aviso em cima da barra de abas (sem pop-up). com desfazer, fica 10s; sem, 4s */
  const [toast, setToast] = useState<Toast | null>(null)
  const log = (msg: string, undo?: () => void) => setToast({ id: Date.now() + Math.random(), msg, undo })
  const dismissToast = () => setToast(null)
  /** [ desfazer ] do aviso: desfaz e confirma no mesmo lugar */
  const undoToast = () => {
    const t = toast
    if (!t?.undo) return
    t.undo()
    setToast({ id: Date.now() + Math.random(), msg: '[ ok ] desfeito' })
  }
  useEffect(() => {
    if (!toast || toast.sticky) return
    const t = setTimeout(() => setToast((cur) => (cur?.id === toast.id ? null : cur)), toast.undo ? 10_000 : 4000)
    return () => clearTimeout(t)
  }, [toast])
  // o aparelho recusou salvar (memória cheia): avisa e o aviso fica até tocar, em vez de perder dados em silêncio
  useEffect(() => {
    const onFull = () =>
      setToast({
        id: Date.now(),
        sticky: true,
        msg: '[ !! ] memória do aparelho cheia: a última mudança pode não ter sido salva. apague adesivos ou fotos grandes e exporte um backup.',
      })
    window.addEventListener('jos-storage-full', onFull)
    return () => window.removeEventListener('jos-storage-full', onFull)
  }, [])

  // ao abrir: some com o que ficou vazio de vezes anteriores (hábito sem nome, log vazio, nota vazia)
  useEffect(() => {
    setHabits((p) => (p.some((h) => !h.name.trim()) ? p.filter((h) => h.name.trim()) : p))
    setDiary((p) => (p.some(isEmptyEntry) ? p.filter((e) => !isEmptyEntry(e)) : p))
    setNotes((p) => (p.some((n) => n.id !== activeNoteId && isEmptyNote(n)) ? p.filter((n) => n.id === activeNoteId || !isEmptyNote(n)) : p))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---------------- viradas ---------------- */

  // quem já usava antes do histórico: as métricas começam hoje
  useEffect(() => {
    if (!meta.since) setMeta((m) => (m.since ? m : { ...m, since: today }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // dia: tarefas concluídas saem do to-do e vão pro ARQUIVO; históricos guardam ~1 ano
  useEffect(() => {
    if (meta.lastDay === today) return
    const keepFrom = dateKey(addDays(new Date(), -400))
    const finished = tasks.filter((t) => t.doneAt && t.doneAt < today)
    if (finished.length) {
      setTaskArchive((a) => {
        const have = new Set(a.map((x) => x.id))
        const moved = finished.filter((t) => !have.has(t.id)).map((t) => ({ id: t.id, title: t.title, date: t.date, time: t.time, doneAt: t.doneAt as string }))
        return [...moved, ...a].filter((x) => x.doneAt >= keepFrom)
      })
    }
    setTasks((p) => p.filter((t) => !(t.doneAt && t.doneAt < today)))
    setRoutine((p) => p.map((r) => ({ ...r, done: r.done.filter((d) => d >= keepFrom), skip: r.skip.filter((d) => d >= keepFrom) })))
    setHabits((p) => p.map((h) => (h.history ? { ...h, history: h.history.filter((d) => d >= keepFrom) } : h)))
    setXpLog((l) => Object.fromEntries(Object.entries(l).filter(([k]) => k >= keepFrom)))
    setMeta((m) => ({ ...m, lastDay: today }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, meta.lastDay])

  // semana: snapshot dos hábitos vai pro histórico e o progresso zera
  const wk = dateKey(weekStart(now))
  useEffect(() => {
    if (meta.weekStart === wk) return
    const prev = meta.weekStart
    const { archive } = rollWeek(habits, prev)
    if (archive) setHabitWeeks((w) => mergeWeek(w, archive))
    setHabits((p) => rollWeek(p, prev).habits)
    setMeta((m) => ({ ...m, weekStart: wk }))
    log('[ ok ] nova semana: hábitos arquivados')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wk, meta.weekStart])

  // mês financeiro novo (dia do pagamento): sobra vai pras sobras guardadas, limites recomeçam,
  // contas do novo período entram no cofre e o salário entra sozinho (um por mês, se o app ficou fechado).
  // se o salário já caiu antes do dia (e foi lançado), o mês já começou nele: não vira de novo nem lança outro salário
  useEffect(() => {
    if (!fin.cycleStart || currentEnd(fin) > today) return
    setFin((f) => (f.cycleStart ? turnDue(f, todayKey()) : f))
    log('[ ok ] mês novo nas finanças: veja o aviso em ./financas')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, fin.diaPagamento, fin.cycleStart, fin.fimMes])

  /* ---------------- gamificação ---------------- */

  const level = Math.floor(xp / XP_PER_LEVEL) + 1
  const xpInLevel = xp % XP_PER_LEVEL
  // níveis escondidos por enquanto (o XP continua contando em segundo plano)
  const gainXp = (delta: number) => {
    setXp((v) => Math.max(0, v + delta))
    setXpLog((l) => ({ ...l, [today]: (l[today] ?? 0) + delta }))
  }

  /* ---------------- derivados do dia ---------------- */

  const period = periodToday(now)
  const todayItems = useMemo(() => itemsForDate(routine, tasks, today, today), [routine, tasks, today])
  const todayHabits = habits.filter((h) => h.name.trim() && habitoNoDia(h, now))
  const habitDoneToday = (h: Habit) => h.lastMark === today || h.checks >= h.goal
  const itemsDone = todayItems.filter((i) => i.done).length
  const totalItems = todayItems.length + todayHabits.length
  const doneItems = itemsDone + todayHabits.filter(habitDoneToday).length
  const pending = totalItems - doneItems
  const status: Status =
    totalItems > 0 && pending === 0 ? 'otimizado' : now.getHours() >= PENDENTE_HORA && pending > totalItems / 2 ? 'pendente' : 'operacional'
  /** todas as metas do período batidas => extras valem XP em dobro */
  const allHabitsDone = todayHabits.length > 0 && todayHabits.every((h) => h.checks >= h.goal)
  const nowHM = hm(now)
  const nextItem = todayItems.find((i) => i.time && !i.done && i.time >= nowHM) ?? null

  // o diário guarda o mais novo primeiro; inverte p/ manter a ordem cronológica em empates de horário
  const todayMoods = diary
    .filter((d) => d.date === today && d.mood)
    .reverse()
    .sort((a, b) => a.time.localeCompare(b.time))
    .map((d) => d.mood as MoodId)

  /** tags orgânicas usadas >= TAG_THRESHOLD vezes no mês e que ainda não são hábito */
  const tagSuggestions = useMemo(() => {
    const month = today.slice(0, 7)
    const counts = new Map<string, number>()
    for (const e of diary) if (e.date.startsWith(month)) for (const t of e.tags) counts.set(norm(t), (counts.get(norm(t)) ?? 0) + 1)
    const names = new Set(habits.map((h) => norm(h.name)))
    return [...counts.entries()]
      .filter(([t, n]) => n >= TAG_THRESHOLD && !names.has(t))
      .sort((a, b) => b[1] - a[1])
      .map(([tag, count]) => ({ tag, count }))
  }, [diary, habits, today])

  const finCalc = useMemo(() => (fin.cycleStart ? calcFinance(fin, today) : null), [fin, today])

  /* ---------------- ações: cronograma + to-do ---------------- */

  const toggleItem = (item: DayItem, date: string) => {
    // item fixo: só no dia dele. tarefa de outro dia dá pra concluir antes (conta como feita hoje)
    if (date > today && item.kind === 'rotina') return log('[ !! ] ainda não chegou esse dia')
    gainXp(item.done ? -XP.tarefa : XP.tarefa)
    if (item.kind === 'rotina') {
      setRoutine((p) => p.map((r) => (r.id === item.id ? { ...r, done: item.done ? r.done.filter((d) => d !== date) : [...r.done, date] } : r)))
    } else {
      setTasks((p) => p.map((t) => (t.id === item.id ? { ...t, doneAt: item.done ? null : date > today ? today : date } : t)))
    }
  }
  const addTask = (t: Omit<Task, 'id' | 'doneAt'>) => setTasks((p) => [...p, { ...t, id: uid(), doneAt: null }])
  const addRoutine = (r: Pick<RoutineItem, 'title' | 'time' | 'days'>) => setRoutine((p) => [...p, { ...r, id: uid(), done: [], skip: [], createdAt: today }])
  const updateTask = (id: string, patch: Partial<Task>) => setTasks((p) => p.map((t) => (t.id === id ? { ...t, ...patch } : t)))
  const updateRoutine = (id: string, patch: Partial<RoutineItem>) => setRoutine((p) => p.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  const removeTask = (id: string) => {
    const i = tasks.findIndex((t) => t.id === id)
    const t = tasks[i]
    if (!t) return
    setTasks((p) => p.filter((x) => x.id !== id))
    log(`[ ok ] "${t.title}" apagada`, () => setTasks((p) => reinsert(p, t, i)))
  }
  const removeRoutine = (id: string) => {
    const i = routine.findIndex((r) => r.id === id)
    const r = routine[i]
    if (!r) return
    setRoutine((p) => p.filter((x) => x.id !== id))
    log(`[ ok ] "${r.title}" saiu do cronograma fixo`, () => setRoutine((p) => reinsert(p, r, i)))
  }
  /** "excluir só neste dia": o item da rotina some só daquela data */
  const skipRoutine = (id: string, date: string, skip: boolean) => {
    const set = (on: boolean) =>
      setRoutine((p) => p.map((r) => (r.id === id ? { ...r, skip: on ? [...r.skip.filter((d) => d !== date), date] : r.skip.filter((d) => d !== date) } : r)))
    set(skip)
    const r = routine.find((x) => x.id === id)
    if (skip && r) log(`[ ok ] "${r.title}" tirado só de ${date === today ? 'hoje' : shortDate(date)}`, () => set(false))
  }
  /** muda um item fixo só num dia (ex.: academia hoje às 20h): ele sai daquele dia e entra uma tarefa avulsa no lugar */
  const changeRoutineOnce = (id: string, date: string, title: string, time: string | null) => {
    const r = routine.find((x) => x.id === id)
    if (!r) return
    const taskId = uid()
    setRoutine((p) => p.map((x) => (x.id === id ? { ...x, skip: [...x.skip.filter((d) => d !== date), date] } : x)))
    setTasks((p) => [...p, { id: taskId, title, time, date, doneAt: r.done.includes(date) ? date : null }])
    log(`[ ok ] mudou só ${date === today ? 'hoje' : `em ${shortDate(date)}`}: os outros dias continuam iguais`, () => {
      setRoutine((p) => p.map((x) => (x.id === id ? { ...x, skip: x.skip.filter((d) => d !== date) } : x)))
      setTasks((p) => p.filter((t) => t.id !== taskId))
    })
  }
  /** tarefa concluída volta pro to-do (marcou sem querer, ou precisa refazer) — de hoje ou já arquivada */
  const restoreTask = (id: string) => {
    const t = tasks.find((x) => x.id === id && x.doneAt)
    const a = taskArchive.find((x) => x.id === id)
    const title = t?.title ?? a?.title
    if (title == null) return
    if (a) setTaskArchive((p) => p.filter((x) => x.id !== id))
    setTasks((p) =>
      p.some((x) => x.id === id)
        ? p.map((x) => (x.id === id ? { ...x, doneAt: null } : x))
        : a
          ? [...p, { id: a.id, title: a.title, date: a.date, time: a.time, doneAt: null }]
          : p,
    )
    gainXp(-XP.tarefa)
    log(`[ ok ] "${title}" voltou pro to-do`)
  }

  /* ---------------- ações: hábitos ---------------- */

  const lockedToday = (h: Habit) => !(settings.dev && settings.testMode) && h.lastMark === today

  const habitBox = (id: string, i: number) => {
    const h = habits.find((x) => x.id === id)
    if (!h) return
    if (i >= h.checks) {
      if (lockedToday(h)) return log('[ !! ] já marcou hoje (regra: 1 marcação por dia)')
      gainXp(XP.habito)
      setHabits((p) =>
        p.map((x) => (x.id === id ? { ...x, checks: Math.min(x.goal, x.checks + 1), lastMark: today, history: [...(x.history ?? []), today] } : x)),
      )
    } else {
      // desmarcar: tira a marca de hoje (se tiver) ou a mais recente da semana, p/ o histórico bater com os quadradinhos
      gainXp(-XP.habito)
      setHabits((p) =>
        p.map((x) => {
          if (x.id !== id) return x
          const history = [...(x.history ?? [])]
          let at = history.lastIndexOf(today)
          if (at < 0) {
            const week = history.map((d, j) => [d, j] as const).filter(([d]) => d >= wk)
            at = week.length ? week.reduce((m, c) => (c[0] > m[0] ? c : m))[1] : -1
          }
          if (at >= 0) history.splice(at, 1)
          return { ...x, checks: Math.max(0, x.checks - 1), history, lastMark: lastOf(history.filter((d) => d >= wk)) }
        }),
      )
    }
  }

  const habitExtra = (id: string) => {
    const h = habits.find((x) => x.id === id)
    if (!h || h.checks < h.goal) return
    if (lockedToday(h)) return log('[ !! ] já marcou hoje (regra: 1 marcação por dia)')
    const bonus = allHabitsDone ? 2 : 1
    gainXp(XP.habito * bonus)
    setHabits((p) => p.map((x) => (x.id === id ? { ...x, stars: x.stars + 1, lastMark: today, history: [...(x.history ?? []), today] } : x)))
    log(`[ ok ] ${h.name}: ★ x${h.stars + 1}${bonus > 1 ? ' // bônus x2' : ''}`, () => removeStar(id))
  }

  /**
   * marca/desmarca o hábito num dia DESTA semana (esqueceu de marcar ontem, marcou o dia errado...).
   * desmarcar tira as marcas daquele dia (primeiro das extras ★, depois dos quadradinhos)
   */
  const toggleHabitDay = (id: string, date: string) => {
    const h = habits.find((x) => x.id === id)
    if (!h || date > today || date < wk) return
    const n = (h.history ?? []).filter((d) => d === date).length
    if (n > 0) {
      const fromStars = Math.min(h.stars, n)
      const fromChecks = Math.min(h.checks, n - fromStars)
      gainXp(-XP.habito * n)
      setHabits((p) =>
        p.map((x) => {
          if (x.id !== id) return x
          const history = (x.history ?? []).filter((d) => d !== date)
          return { ...x, history, stars: Math.max(0, x.stars - fromStars), checks: Math.max(0, x.checks - fromChecks), lastMark: lastOf(history.filter((d) => d >= wk)) }
        }),
      )
      log(`[ ok ] ${h.name}: desmarcado em ${date === today ? 'hoje' : shortDate(date)}`)
    } else {
      gainXp(XP.habito)
      setHabits((p) =>
        p.map((x) => {
          if (x.id !== id) return x
          const history = [...(x.history ?? []), date]
          const lastMark = lastOf(history.filter((d) => d >= wk))
          return x.checks < x.goal ? { ...x, history, checks: x.checks + 1, lastMark } : { ...x, history, stars: x.stars + 1, lastMark }
        }),
      )
      log(`[ ok ] ${h.name}: marcado em ${date === today ? 'hoje' : shortDate(date)}`)
    }
  }

  /** tira uma execução extra (★) que foi marcada sem querer */
  const removeStar = (id: string) => {
    gainXp(-XP.habito)
    setHabits((p) =>
      p.map((x) => {
        if (x.id !== id || x.stars <= 0) return x
        const history = [...(x.history ?? [])]
        const week = history.map((d, i) => [d, i] as const).filter(([d]) => d >= wk)
        const latest = week.sort((a, b) => b[0].localeCompare(a[0]))[0]
        if (latest) history.splice(latest[1], 1)
        return { ...x, stars: x.stars - 1, history, lastMark: lastOf(history.filter((d) => d >= wk)) }
      }),
    )
  }

  /** apaga um hábito (dá pra desfazer pelo aviso) */
  const removeHabit = (id: string) => {
    const i = habits.findIndex((h) => h.id === id)
    const h = habits[i]
    if (!h) return
    setHabits((p) => p.filter((x) => x.id !== id))
    log(`[ ok ] hábito "${h.name || 'sem nome'}" apagado`, () => setHabits((p) => reinsert(p, h, i)))
  }

  /** "arquivar e zerar a semana agora": o resumo vai pro histórico e os quadradinhos zeram (dá pra desfazer) */
  const resetWeekNow = () => {
    const prevHabits = habits
    const prevWeeks = habitWeeks
    const { habits: next, archive } = rollWeek(habits, wk)
    if (archive) setHabitWeeks((w) => mergeWeek(w, archive))
    setHabits(next)
    log('[ ok ] semana arquivada e zerada', () => {
      setHabits(prevHabits)
      setHabitWeeks(prevWeeks)
    })
  }

  /* ---------------- ações: diário / notas / finanças ---------------- */

  /** emoticon ou [ + diário ] => abre o diário com um log novo já iniciado */
  const startLog = (mood: MoodId | null) => {
    const entry: DiaryEntry = { id: uid(), date: today, time: nowHMS(), mood, text: '', tags: [] }
    setDiary((p) => [entry, ...p])
    setActiveLogId(entry.id)
    setView('diario')
  }

  /** fecha o log ativo; se ficou totalmente vazio, descarta */
  const closeLog = () => {
    if (activeLogId) {
      const e = diary.find((d) => d.id === activeLogId)
      if (e && isEmptyEntry(e)) setDiary((p) => p.filter((d) => d.id !== activeLogId))
    }
    setActiveLogId(null)
  }

  /** apaga uma entrada do diário (dá pra desfazer pelo aviso) */
  const removeDiary = (id: string) => {
    const i = diary.findIndex((d) => d.id === id)
    const e = diary[i]
    if (!e) return
    setDiary((p) => p.filter((d) => d.id !== id))
    if (activeLogId === id) setActiveLogId(null)
    log('[ ok ] entrada do diário apagada', () => setDiary((p) => reinsert(p, e, i)))
  }

  // sair do diário fecha o log ativo
  useEffect(() => {
    if (view !== 'diario' && activeLogId) closeLog()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view])

  // saiu do editor sem escrever nada (sem título, texto, checklist ou adesivo): a nota vazia não fica na lista
  const prevView = useRef(view)
  useEffect(() => {
    const id = activeNoteId
    if (prevView.current === 'nota_editor' && view !== 'nota_editor' && id) {
      setNotes((p) => (p.some((n) => n.id === id && isEmptyNote(n)) ? p.filter((n) => n.id !== id) : p))
    }
    prevView.current = view
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view])

  const newNote = (html = '') => {
    const n: Note = { id: uid(), title: '', html, theme: 'padrao', updatedAt: Date.now() }
    setNotes((p) => [n, ...p])
    setActiveNoteId(n.id)
    setView('nota_editor')
  }
  const openNote = (id: string) => {
    setActiveNoteId(id)
    setView('nota_editor')
  }
  const updateNote = (id: string, patch: Partial<Note>) =>
    setNotes((p) => p.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n)))
  const archiveNote = (id: string, archived: boolean) => {
    const set = (a: boolean) => setNotes((p) => p.map((n) => (n.id === id ? { ...n, archived: a } : n)))
    set(archived)
    log(archived ? '[ ok ] nota arquivada' : '[ ok ] nota de volta pra lista', () => set(!archived))
  }
  const deleteNote = (id: string) => {
    const i = notes.findIndex((n) => n.id === id)
    const n = notes[i]
    if (!n) return
    setNotes((p) => p.filter((x) => x.id !== id))
    log(`[ ok ] nota "${n.title || 'sem título'}" apagada`, () => setNotes((p) => reinsert(p, n, i)))
  }

  /**
   * mudança nas finanças que dá pra desfazer pelo aviso (apagar conta, limite, lançamento...).
   * desfazer só volta se nada mais mudou nas finanças desde então (não apaga o que veio depois)
   */
  const commitFin = (nextRaw: FinanceState, msg: string) => {
    const prev = fin
    const next = encaixarInicio(nextRaw)
    setFinRaw(next)
    log(msg, () => setFinRaw((cur) => (cur === next ? prev : cur)))
  }
  const archiveQuickNote = () => {
    if (!quickNote.trim()) return
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const html = quickNote
      .split('\n')
      .map((l) => `<div>${esc(l) || '<br>'}</div>`)
      .join('')
    setQuickNote('')
    newNote(html)
  }


  // tela de abertura: só quando o app ABRE num dia novo (não aparece à meia-noite com o app aberto)
  const [booting, setBooting] = useState(() => meta.lastBoot !== today)
  const showBoot = booting
  const finishBoot = () => {
    setBooting(false)
    setMeta((m) => ({ ...m, lastBoot: todayKey() }))
  }

  // as tarefas da casa feitas (que não repetem) saem da lista depois de uns dias
  useEffect(() => {
    setTarefasCasaRaw((r) => limparFeitas(fixTarefasCasa(r), today))
  }, [today, setTarefasCasaRaw])

  /** primeiro dia com dados: o mais antigo entre o registrado e os próprios dados (num aparelho novo, o histórico aparece) */
  const since = useMemo(() => {
    let s = meta.since ?? today
    for (const a of taskArchive) if (a.doneAt < s) s = a.doneAt
    for (const d of diary) if (d.date < s) s = d.date
    for (const h of habits) for (const x of h.history ?? []) if (x < s) s = x
    for (const r of routine) {
      if (r.createdAt && r.createdAt < s) s = r.createdAt
      for (const x of r.done) if (x < s) s = x
    }
    return s
  }, [meta.since, today, taskArchive, diary, habits, routine])

  /* ---------------- missões: títulos e molduras ganhos com o que já foi feito ---------------- */
  const petsLigado = settings.pets ?? (pets.pets.length > 0 || pets.suprimentos.length > 0 || pets.cuidados.length > 0)
  const telaLigada = (v: View) => (v === 'erva' ? !!settings.erva : v === 'pets' ? petsLigado : true)
  const devEnfeites = !!(settings.dev && settings.devEnfeites)
  const missoes = useMemo(() => {
    const m = estadoMissoes({ taskArchive, routine, habits, diary, notes, fin, despensa, pets, erva, profile, settings }, telaLigada)
    if (!devEnfeites) return m
    // modo dev: tudo liberado pra escolher (as missões continuam contando de verdade)
    const titulos = [TITULO_INICIAL, ...MISSOES.flatMap((x) => x.premios.filter((p) => p.tipo === 'titulo').map((p) => p.id))]
    return { ...m, titulos, molduras: MOLDURAS.map((x) => x.id), efeitos: EFEITOS.map((x) => x.id) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskArchive, routine, habits, diary, notes, fin, despensa, pets, erva, profile.name, profile.photo, settings, devEnfeites])
  /** emblemas que dá pra usar (as missões completas; no modo dev com enfeites, todos) */
  const emblemasLiberados = devEnfeites ? missoes.lista.map((m) => m.id) : missoes.lista.filter((m) => missoes.completas.has(m.id)).map((m) => m.id)
  /** os da home: os escolhidos (se ainda liberados) ou os últimos 6 ganhos */
  const emblemasHome = profile.emblemas ? profile.emblemas.filter((id) => emblemasLiberados.includes(id)) : emblemasLiberados.slice(-6)
  /** o que está em uso, só se já foi ganho */
  const tituloAtual = profile.titulo && missoes.titulos.includes(profile.titulo) ? profile.titulo : TITULO_INICIAL
  // moldura que saiu da lista (dez/2026) vira a que ficou no lugar
  const molduraSalva = profile.moldura ? (MOLDURAS_TROCADAS[profile.moldura] ?? profile.moldura) : undefined
  const molduraAtual = molduraSalva && missoes.molduras.includes(molduraSalva) ? molduraSalva : 'nenhuma'
  const efeitoAtual = profile.efeito && missoes.efeitos.includes(profile.efeito) ? profile.efeito : 'nenhum'
  // avisa missão completa (só as novas; na primeira vez avisa quantas já estavam completas)
  // as novas abrem a janelinha de "desbloqueado!" (o que ganhou, por quê e quando) e ficam com a data guardada
  const [ganhosNovos, setGanhosNovos] = useState<string[]>([])
  useEffect(() => {
    if (booting) return
    const vistas = profile.missoesVistas
    const novas = missoes.lista.filter((m) => missoes.completas.has(m.id) && !vistas?.includes(m.id))
    if (novas.length === 0) {
      // começou sem nenhuma missão completa: daqui pra frente toda missão é nova (abre a janelinha)
      if (!vistas) setProfile((p) => (p.missoesVistas ? p : { ...p, missoesVistas: [] }))
      return
    }
    const primeira = !vistas
    setProfile((p) => ({
      ...p,
      missoesVistas: [...new Set([...(p.missoesVistas ?? []), ...novas.map((m) => m.id)])],
      missoesQuando: primeira ? p.missoesQuando : { ...(p.missoesQuando ?? {}), ...Object.fromEntries(novas.map((m) => [m.id, today])) },
    }))
    if (primeira) {
      if (novas.length === 1) log(`[ ★ ] missão completa: ${novas[0].nome}! ganhou ${novas[0].premios.map(nomePremio).join(' + ')} (veja no ./perfil)`)
      else log(`[ ★ ] ${novas.length} missões completas! títulos e molduras novos no ./perfil`)
      return
    }
    setGanhosNovos((g) => [...new Set([...g, ...novas.map((m) => m.id)])])
    // e chega uma notificação no celular também
    for (const m of novas) void avisarAgora(`★ desbloqueado: ${m.nome}`, `${m.desc}. ganhou ${m.premios.map(nomePremio).join(' + ')}`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missoes, booting])

  /* ---------------- apagar dados (recomeçar do zero uma parte do app, ou tudo) ---------------- */
  const apagarDados = (areas: AreaDados[]) => {
    const tem = (a: AreaDados) => areas.includes(a) || areas.includes('tudo')
    // guarda como estava, pro [ desfazer ]
    const antes = { routine, tasks, taskArchive, habits, habitWeeks, diary, notes, quickNote, finRaw, despensaRaw, tarefasCasaRaw, petsRaw, ervaRaw, xp, xpLog, profile, meta }
    if (tem('cron')) {
      setRoutine([])
      setTasks([])
      setTaskArchive([])
    }
    if (tem('habitos')) {
      setHabits([])
      setHabitWeeks([])
    }
    if (tem('diario')) setDiary([])
    if (tem('notas')) {
      setNotes([])
      setQuickNote('')
    }
    if (tem('financas')) setFinRaw(migrateFinance(null, today))
    if (tem('despensa')) {
      setDespensaRaw(defaultDespensa())
      setTarefasCasaRaw(defaultTarefasCasa())
    }
    if (tem('pets')) setPetsRaw(defaultPets())
    if (tem('erva')) setErvaRaw(defaultErva)
    if (areas.includes('tudo')) {
      setXp(0)
      setXpLog({})
      setProfile(defaultProfile())
      setMeta((m) => ({ ...m, since: today }))
    }
    log(areas.includes('tudo') ? '[ ok ] tudo apagado: o meaow começou do zero' : '[ ok ] dados apagados', () => {
      setRoutine(antes.routine)
      setTasks(antes.tasks)
      setTaskArchive(antes.taskArchive)
      setHabits(antes.habits)
      setHabitWeeks(antes.habitWeeks)
      setDiary(antes.diary)
      setNotes(antes.notes)
      setQuickNote(antes.quickNote)
      setFinRaw(antes.finRaw)
      setDespensaRaw(antes.despensaRaw)
      setTarefasCasaRaw(antes.tarefasCasaRaw)
      setPetsRaw(antes.petsRaw)
      setErvaRaw(antes.ervaRaw)
      setXp(antes.xp)
      setXpLog(antes.xpLog)
      setProfile(antes.profile)
      setMeta(antes.meta)
    })
  }

  return {
    now,
    today,
    view,
    setView,
    voltar,
    veioVoltando,
    listas,
    setListas,
    tarefasCasa,
    setTarefasCasa,
    // dados
    xp,
    level,
    xpInLevel,
    profile,
    setProfile,
    routine,
    tasks,
    habits,
    setHabits,
    habitWeeks,
    setHabitWeeks,
    taskArchive,
    xpLog,
    since,
    missoes,
    ganhosNovos,
    fecharGanhos: () => setGanhosNovos([]),
    tituloAtual,
    emblemasLiberados,
    emblemasHome,
    molduraAtual,
    efeitoAtual,
    diary,
    setDiary,
    notes,
    setNotes,
    quickNote,
    setQuickNote,
    fin,
    setFin,
    finCalc,
    despensa,
    setDespensa,
    pets,
    setPets,
    erva,
    setErva,
    /** ~/erva ligada em ~/perfil (desligada, some de tudo, mas os dados ficam guardados) */
    ervaLigada: !!settings.erva,
    /** ~/pets ligado em ~/perfil (sem escolha: ligado se já tem pet, ração ou cuidado cadastrado) */
    petsLigado,
    /** telas opcionais (erva, pets): desligada some do meu computador e da barra */
    telaLigada,
    settings,
    setSettings,
    apagarDados,
    // derivados
    status,
    pending,
    totalItems,
    doneItems,
    period,
    todayItems,
    itemsDone,
    nextItem,
    todayHabits,
    allHabitsDone,
    todayMoods,
    tagSuggestions,
    toast,
    dismissToast,
    undoToast,
    // navegação efêmera
    activeLogId,
    setActiveLogId,
    activeNoteId,
    showBoot,
    finishBoot,
    // ações
    log,
    gainXp,
    toggleItem,
    addTask,
    addRoutine,
    updateTask,
    updateRoutine,
    removeTask,
    removeRoutine,
    skipRoutine,
    changeRoutineOnce,
    restoreTask,
    habitBox,
    habitExtra,
    toggleHabitDay,
    removeStar,
    removeHabit,
    resetWeekNow,
    lockedToday,
    startLog,
    closeLog,
    removeDiary,
    newNote,
    openNote,
    updateNote,
    archiveNote,
    deleteNote,
    archiveQuickNote,
    commitFin,
  }
}

export type AppStore = ReturnType<typeof useAppStore>
export const AppContext = createContext<AppStore | null>(null)

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp() precisa estar dentro do <AppContext.Provider>')
  return ctx
}
