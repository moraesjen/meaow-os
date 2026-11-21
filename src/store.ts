import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { DayItem, DiaryEntry, DoneTask, FinanceState, Habit, HabitWeek, Meta, MoodId, Note, Profile, RoutineItem, Settings, Task, View } from './types'
import { calcFinance, closeCycle, cycleStartFor, isFinanceV2, migrateFinance } from './finance'
import {
  addDays,
  dateKey,
  hm,
  itemsForDate,
  norm,
  nowHMS,
  pad,
  periodToday,
  rollWeek,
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

/** nota que nunca recebeu nada: sem título, sem texto, sem checklist e sem adesivo */
const isEmptyNote = (n: Note) =>
  !n.title.trim() &&
  !n.stickers?.length &&
  !/<(input|img)\b/i.test(n.html) &&
  !n.html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim()

export type Status = 'operacional' | 'otimizado' | 'pendente'

export function useAppStore() {
  const now = useNow(30_000)
  const today = dateKey(now)
  const [view, setView] = useState<View>('dashboard')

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
  const setFin = (fn: (f: FinanceState) => FinanceState) => setFinRaw((r) => fn(migrateFinance(r, todayKey())))
  useEffect(() => {
    if (!isFinanceV2(finRaw)) setFinRaw(migrateFinance(finRaw, todayKey()))
  }, [finRaw, setFinRaw])
  const [meta, setMeta] = usePersisted<Meta>('meta', () => ({ lastDay: dateKey(new Date()), weekStart: dateKey(weekStart(new Date())), lastBoot: '', since: dateKey(new Date()) }))
  /** tarefas concluídas arquivadas (não somem: alimentam as métricas) */
  const [taskArchive, setTaskArchive] = usePersisted<DoneTask[]>('taskArchive', [])
  /** XP ganho em cada dia */
  const [xpLog, setXpLog] = usePersisted<Record<string, number>>('xpLog', {})
  const [settings, setSettings] = usePersisted<Settings>('settings', { testMode: true, lastfmUser: '', lastfmKey: '' })

  const [activeLogId, setActiveLogId] = useState<string | null>(null)
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null)
  /** linha de log do sistema exibida na barra de status (sem pop-ups) */
  const [sysLog, setSysLog] = useState<string | null>(null)
  const log = (msg: string) => setSysLog(msg)
  useEffect(() => {
    if (!sysLog) return
    const t = setTimeout(() => setSysLog(null), 2600)
    return () => clearTimeout(t)
  }, [sysLog])
  // o navegador recusou salvar (memória cheia): avisa em vez de perder dados em silêncio
  useEffect(() => {
    const onFull = () => setSysLog('[ !! ] memória cheia: remova adesivos ou fotos grandes')
    window.addEventListener('jos-storage-full', onFull)
    return () => window.removeEventListener('jos-storage-full', onFull)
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
    if (archive) setHabitWeeks((w) => (w.some((x) => x.weekStart === prev) ? w : [archive, ...w].slice(0, 26)))
    setHabits((p) => rollWeek(p, prev).habits)
    setMeta((m) => ({ ...m, weekStart: wk }))
    log('[ ok ] nova semana: hábitos arquivados')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wk, meta.weekStart])

  // mês financeiro novo (dia do pagamento): sobra vai pras sobras guardadas, limites recomeçam,
  // contas do novo período entram no cofre e o salário entra sozinho
  useEffect(() => {
    if (!fin.cycleStart) return
    const cs = dateKey(cycleStartFor(now, fin.diaPagamento))
    if (cs <= fin.cycleStart) return
    setFin((f) => (!f.cycleStart || f.cycleStart >= cs ? f : closeCycle(f, cs)))
    log(fin.renda > 0 ? '[ ok ] mês novo: salário lançado e sobra guardada' : '[ ok ] mês novo nas finanças: a sobra foi guardada')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, fin.diaPagamento, fin.cycleStart])

  /* ---------------- gamificação ---------------- */

  const level = Math.floor(xp / XP_PER_LEVEL) + 1
  const xpInLevel = xp % XP_PER_LEVEL
  const prevLevel = useRef(level)
  useEffect(() => {
    if (level > prevLevel.current) log(`[ ok ] nv ${pad(level)} alcançado`)
    prevLevel.current = level
  }, [level])
  const gainXp = (delta: number) => {
    setXp((v) => Math.max(0, v + delta))
    setXpLog((l) => ({ ...l, [today]: (l[today] ?? 0) + delta }))
  }

  /* ---------------- derivados do dia ---------------- */

  const period = periodToday(now)
  const todayItems = useMemo(() => itemsForDate(routine, tasks, today, today), [routine, tasks, today])
  const todayHabits = habits.filter((h) => h.name.trim() && h.period === period)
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
    if (date > today) return log('[ !! ] ainda não chegou esse dia')
    gainXp(item.done ? -XP.tarefa : XP.tarefa)
    if (item.kind === 'rotina') {
      setRoutine((p) => p.map((r) => (r.id === item.id ? { ...r, done: item.done ? r.done.filter((d) => d !== date) : [...r.done, date] } : r)))
    } else {
      setTasks((p) => p.map((t) => (t.id === item.id ? { ...t, doneAt: item.done ? null : date } : t)))
    }
  }
  const addTask = (t: Omit<Task, 'id' | 'doneAt'>) => setTasks((p) => [...p, { ...t, id: uid(), doneAt: null }])
  const addRoutine = (r: Pick<RoutineItem, 'title' | 'time' | 'days'>) => setRoutine((p) => [...p, { ...r, id: uid(), done: [], skip: [], createdAt: today }])
  const updateTask = (id: string, patch: Partial<Task>) => setTasks((p) => p.map((t) => (t.id === id ? { ...t, ...patch } : t)))
  const updateRoutine = (id: string, patch: Partial<RoutineItem>) => setRoutine((p) => p.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  const removeTask = (id: string) => setTasks((p) => p.filter((t) => t.id !== id))
  const removeRoutine = (id: string) => setRoutine((p) => p.filter((r) => r.id !== id))
  /** "excluir só neste dia": o item da rotina some só daquela data */
  const skipRoutine = (id: string, date: string, skip: boolean) =>
    setRoutine((p) => p.map((r) => (r.id === id ? { ...r, skip: skip ? [...r.skip, date] : r.skip.filter((d) => d !== date) } : r)))

  /* ---------------- ações: hábitos ---------------- */

  const lockedToday = (h: Habit) => !settings.testMode && h.lastMark === today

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
      gainXp(-XP.habito)
      const dropToday = (hist: string[] | undefined) => {
        const out = [...(hist ?? [])]
        const at = out.lastIndexOf(today)
        if (at >= 0) out.splice(at, 1)
        return out
      }
      setHabits((p) =>
        p.map((x) =>
          x.id === id ? { ...x, checks: Math.max(0, x.checks - 1), lastMark: x.lastMark === today ? undefined : x.lastMark, history: dropToday(x.history) } : x,
        ),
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
    log(`[ ok ] ${h.name}: ★ x${h.stars + 1}${bonus > 1 ? ' // bônus x2' : ''}`)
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
      if (e && !e.text.trim() && !e.mood && e.tags.length === 0) setDiary((p) => p.filter((d) => d.id !== activeLogId))
    }
    setActiveLogId(null)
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
    setNotes((p) => p.map((n) => (n.id === id ? { ...n, archived } : n)))
    log(archived ? '[ ok ] nota arquivada' : '[ ok ] nota de volta pra lista')
  }
  const deleteNote = (id: string) => setNotes((p) => p.filter((n) => n.id !== id))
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


  const showBoot = meta.lastBoot !== today
  const finishBoot = () => setMeta((m) => ({ ...m, lastBoot: today }))

  return {
    now,
    today,
    view,
    setView,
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
    since: meta.since ?? today,
    diary,
    setDiary,
    notes,
    setNotes,
    quickNote,
    setQuickNote,
    fin,
    setFin,
    finCalc,
    settings,
    setSettings,
    // derivados
    status,
    pending,
    period,
    todayItems,
    itemsDone,
    nextItem,
    todayHabits,
    allHabitsDone,
    todayMoods,
    tagSuggestions,
    sysLog,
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
    habitBox,
    habitExtra,
    lockedToday,
    startLog,
    closeLog,
    newNote,
    openNote,
    updateNote,
    archiveNote,
    deleteNote,
    archiveQuickNote,
  }
}

export type AppStore = ReturnType<typeof useAppStore>
export const AppContext = createContext<AppStore | null>(null)

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp() precisa estar dentro do <AppContext.Provider>')
  return ctx
}
