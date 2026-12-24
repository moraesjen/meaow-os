import { useEffect, useState } from 'react'
import type { DayItem, DoneTask, Habit, HabitPeriod, HabitWeek, RoutineItem, Task } from './types'

/* ============================================================
   Helpers puros (datas, dinheiro, regras de negócio)
   ============================================================ */

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
export const pad = (n: number) => String(n).padStart(2, '0')
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
export const norm = (s: string) => s.trim().toLowerCase()

/* ---------------- datas ---------------- */

export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const todayKey = () => dateKey(new Date())
export const nowHMS = () => new Date().toTimeString().slice(0, 8)
export function parseKey(k: string) {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export function addDays(d: Date, n: number) {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}
export const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6
/** segunda-feira da semana de `d` */
export function weekStart(d: Date) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return x
}
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
export const weekLabel = (ws: Date) => `semana ${Math.ceil(ws.getDate() / 7)} de ${MESES[ws.getMonth()]}`
export const shortDate = (k: string) => k.slice(5).split('-').reverse().join('/')

/* ---------------- dinheiro ---------------- */

export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
/** aceita "49,90", "1.500,50", "1.200" (milhar) ou "49.90" */
export function parseMoney(s: string) {
  const t = s.trim().replace(/[R$\s]/g, '')
  let v: number
  if (t.includes(',')) v = Number(t.replace(/\./g, '').replace(',', '.'))
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) v = Number(t.replace(/\./g, ''))
  else v = Number(t)
  return Number.isFinite(v) ? Math.round(v * 100) / 100 : 0
}

/** máscara enquanto digita: 1200 -> 1.200 · 1200,5 -> 1.200,5 · ponto no fim vira vírgula decimal */
export function formatMoneyInput(raw: string) {
  let s = raw
  if (s.endsWith('.') && !s.includes(',')) s = `${s.slice(0, -1)},`
  s = s.replace(/[^\d,]/g, '')
  const i = s.indexOf(',')
  const intRaw = (i >= 0 ? s.slice(0, i) : s).replace(/^0+(?=\d)/, '')
  const dec = i >= 0 ? s.slice(i + 1).replace(/,/g, '').slice(0, 2) : null
  const int = intRaw.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return dec !== null ? `${int || '0'},${dec}` : int
}

/** número -> texto do campo (2500 -> "2.500", 49.9 -> "49,90") */
export const moneyToInput = (v: number) => (v ? formatMoneyInput(v.toFixed(2).replace('.', ',')).replace(/,00$/, '') : '')

/* ---------------- cronograma + to-do ---------------- */

export const hm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
export const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
/** "em 35min" / "em 2h05" */
export function fmtIn(min: number) {
  if (min <= 0) return 'agora'
  if (min < 60) return `em ${min}min`
  return `em ${Math.floor(min / 60)}h${pad(min % 60)}`
}

/** segunda a domingo da semana de `anchor` */
export function weekDates(anchor: Date) {
  const ws = weekStart(anchor)
  return Array.from({ length: 7 }, (_, i) => dateKey(addDays(ws, i)))
}

const byTime = (a: DayItem, b: DayItem) => {
  if (a.time && b.time) return a.time.localeCompare(b.time)
  if (a.time) return -1
  if (b.time) return 1
  return 0
}

/**
 * Tudo que existe num dia: itens da rotina fixa daquele dia da semana + tarefas do dia.
 * No dia de hoje também entram as tarefas sem data e as atrasadas (que continuam até serem feitas).
 */
export function itemsForDate(routine: RoutineItem[], tasks: Task[], dateK: string, todayK: string, includeSkipped = false): DayItem[] {
  const dow = parseKey(dateK).getDay()
  const fromRoutine: DayItem[] = routine
    .filter((r) => r.title.trim() && r.days.includes(dow) && (!r.createdAt || dateK >= r.createdAt) && (includeSkipped || !r.skip.includes(dateK)))
    .map((r) => ({
      key: `r:${r.id}`,
      kind: 'rotina',
      id: r.id,
      title: r.title,
      time: r.time,
      done: r.done.includes(dateK),
      overdue: false,
      skipped: r.skip.includes(dateK),
    }))
  const isToday = dateK === todayK
  const fromTasks: DayItem[] = tasks
    .filter((t) => {
      if (!t.title.trim()) return false
      if (t.date === dateK) return true
      if (!isToday) return false
      const openOrDoneToday = !t.doneAt || t.doneAt === todayK
      if (t.date === null) return openOrDoneToday
      return t.date < todayK && openOrDoneToday
    })
    .map((t) => ({
      key: `t:${t.id}`,
      kind: 'tarefa',
      id: t.id,
      title: t.title,
      time: t.time,
      done: Boolean(t.doneAt),
      overdue: Boolean(t.date && t.date < todayK && !t.doneAt),
      skipped: false,
    }))
  return [...fromRoutine, ...fromTasks].sort(byTime)
}

/* ---------------- métricas (calculadas a partir do que fica arquivado) ---------------- */

export interface DayStat {
  date: string
  planned: number // itens do dia: cronograma fixo + tarefas com aquela data + as de outro dia feitas nele (hoje: + atrasadas e sem data abertas)
  done: number // quantos desses foram feitos
  routineTotal: number
  routineDone: number
  tasksDone: number // tarefas concluídas naquele dia (qualquer data planejada)
}

/** null = dia sem dados (antes de começar a usar o app ou no futuro) */
export function dayStat(dateK: string, routine: RoutineItem[], tasks: Task[], archive: DoneTask[], since: string, todayK: string): DayStat | null {
  if (dateK < since || dateK > todayK) return null
  const dow = parseKey(dateK).getDay()
  const rs = routine.filter((r) => r.title.trim() && r.days.includes(dow) && !r.skip.includes(dateK) && (!r.createdAt || r.createdAt <= dateK))
  const routineDone = rs.filter((r) => r.done.includes(dateK)).length
  const all: { date: string | null; doneAt: string | null }[] = [...tasks, ...archive]
  // a tarefa conta no dia em que foi FEITA: feita depois do dia marcado, o dia marcado fica como "não feita" e o dia em que fez sobe.
  // feita adiantada, conta só no dia em que fez (não vira falta no dia marcado)
  const doDia = all.filter((t) => t.date === dateK && !(t.doneAt && t.doneAt < dateK))
  const feitasNoDia = doDia.filter((t) => t.doneAt === dateK).length
  const deOutroDia = all.filter((t) => t.doneAt === dateK && t.date !== dateK).length
  // hoje: as atrasadas e as sem data que ainda estão abertas também estão na lista do dia (igual ao "hoje" do ~/)
  const abertasHoje = dateK === todayK ? tasks.filter((t) => !t.doneAt && (t.date === null || t.date < todayK)).length : 0
  return {
    date: dateK,
    routineTotal: rs.length,
    routineDone,
    planned: rs.length + doDia.length + deOutroDia + abertasHoje,
    done: routineDone + feitasNoDia + deOutroDia,
    tasksDone: all.filter((t) => t.doneAt === dateK).length,
  }
}

/** marcações de um hábito entre duas datas (inclusive) */
export const marksBetween = (h: Habit, from: string, to: string) => (h.history ?? []).filter((d) => d >= from && d <= to).length

/* ---------------- hábitos ---------------- */

export const periodToday = (now: Date): HabitPeriod => (isWeekend(now) ? 'fds' : 'seg-sex')

/** os dias em que o hábito aparece (0 = dom … 6 = sáb): os escolhidos ou, nos hábitos antigos, os do período */
export const diasDoHabito = (h: Pick<Habit, 'days' | 'period'>): number[] => (h.days && h.days.length ? h.days : h.period === 'fds' ? [0, 6] : [1, 2, 3, 4, 5])

/** o hábito aparece nesse dia? */
export const habitoNoDia = (h: Pick<Habit, 'days' | 'period'>, d: Date) => diasDoHabito(h).includes(d.getDay())

/** dias que ainda sobram nesta semana (contando hoje) pra cumprir a meta. a semana vai de seg a dom */
export function remainingDays(h: Pick<Habit, 'days' | 'period'>, now: Date) {
  const dias = diasDoHabito(h)
  const hoje = (now.getDay() + 6) % 7 // seg = 0 … dom = 6
  let n = 0
  for (let i = hoje; i < 7; i++) if (dias.includes((i + 1) % 7)) n++
  return n
}

/** Virada de semana: arquiva o snapshot e zera o progresso */
export function rollWeek(habits: Habit[], prevWeekStart: string): { habits: Habit[]; archive: HabitWeek | null } {
  const live = habits.filter((h) => h.name.trim())
  const archive: HabitWeek | null = live.length
    ? {
        id: uid(),
        weekStart: prevWeekStart,
        label: weekLabel(parseKey(prevWeekStart)),
        items: live.map(({ id, name, category, period, days, goal, checks, stars }) => ({ id, name, category, period, days, goal, checks, stars })),
      }
    : null
  return {
    habits: habits.filter((h) => h.repeat).map((h) => ({ ...h, checks: 0, stars: 0, lastMark: undefined })),
    archive,
  }
}

/* ---------------- hooks ---------------- */

/** prefixo dos dados no localStorage */
export const STORAGE_PREFIX = 'jos2:'
/**
 * hora (ms) da última alteração LOCAL de cada chave, p/ a sincronização saber qual versão é a mais nova.
 * '0' = valor padrão que nunca foi editado (qualquer versão da nuvem ganha dele).
 */
export const STAMP_PREFIX = 'jos2@'

/**
 * useState persistido no localStorage (falha em silêncio se o storage estiver bloqueado).
 * - cada alteração de verdade grava a hora em `jos2@<chave>` e avisa com o evento `jos-local-change` (detail: chave)
 * - o evento `jos-remote-apply` (detail: lista de chaves) relê o valor que a nuvem gravou, sem contar como alteração local
 */
export function usePersisted<T>(key: string, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + key)
      if (raw != null) return JSON.parse(raw) as T
    } catch {
      /* storage indisponível */
    }
    return typeof initial === 'function' ? (initial as () => T)() : initial
  })

  // chegou uma versão mais nova da nuvem (já gravada no storage): só atualiza a tela
  useEffect(() => {
    const onRemote = (e: Event) => {
      const keys = (e as CustomEvent<string[]>).detail
      if (!Array.isArray(keys) || !keys.includes(key)) return
      try {
        const raw = localStorage.getItem(STORAGE_PREFIX + key)
        if (raw != null) setValue(JSON.parse(raw) as T)
      } catch {
        /* valor corrompido: mantém o atual */
      }
    }
    window.addEventListener('jos-remote-apply', onRemote)
    return () => window.removeEventListener('jos-remote-apply', onRemote)
  }, [key])

  useEffect(() => {
    try {
      const json = JSON.stringify(value)
      const prev = localStorage.getItem(STORAGE_PREFIX + key)
      if (prev === json) return // nada mudou (abriu o app, ou o valor acabou de vir da nuvem)
      localStorage.setItem(STORAGE_PREFIX + key, json)
      if (prev == null) {
        // 1ª gravação do valor padrão: carimbo 0, p/ nunca passar por cima do que já estiver na nuvem
        if (localStorage.getItem(STAMP_PREFIX + key) == null) localStorage.setItem(STAMP_PREFIX + key, '0')
      } else {
        localStorage.setItem(STAMP_PREFIX + key, String(Date.now()))
        window.dispatchEvent(new CustomEvent('jos-local-change', { detail: key }))
      }
    } catch {
      // storage cheio (fotos/adesivos grandes) ou bloqueado: avisa o app
      window.dispatchEvent(new Event('jos-storage-full'))
    }
  }, [key, value])
  return [value, setValue] as const
}

/** relógio que atualiza sozinho (viradas de dia/semana/ciclo com o app aberto) */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = () => setNow(new Date())
    const t = setInterval(tick, intervalMs)
    // voltou pro app (celular desbloqueado, aba de novo na frente): atualiza na hora, sem esperar o próximo tique
    const onShow = () => {
      if (!document.hidden) tick()
    }
    document.addEventListener('visibilitychange', onShow)
    window.addEventListener('focus', tick)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', onShow)
      window.removeEventListener('focus', tick)
    }
  }, [intervalMs])
  return now
}
