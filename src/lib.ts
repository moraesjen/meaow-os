import { useEffect, useState } from 'react'
import type { DayItem, DoneTask, Expense, FinanceState, Habit, HabitPeriod, HabitWeek, Income, RoutineItem, Task } from './types'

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
    .filter((r) => r.title.trim() && r.days.includes(dow) && (includeSkipped || !r.skip.includes(dateK)))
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
  planned: number // itens previstos no dia (cronograma fixo + tarefas com aquela data)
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
  const planned = all.filter((t) => t.date === dateK)
  return {
    date: dateK,
    routineTotal: rs.length,
    routineDone,
    planned: rs.length + planned.length,
    done: routineDone + planned.filter((t) => t.doneAt).length,
    tasksDone: all.filter((t) => t.doneAt === dateK).length,
  }
}

/** marcações de um hábito entre duas datas (inclusive) */
export const marksBetween = (h: Habit, from: string, to: string) => (h.history ?? []).filter((d) => d >= from && d <= to).length

/* ---------------- hábitos ---------------- */

export const periodToday = (now: Date): HabitPeriod => (isWeekend(now) ? 'fds' : 'seg-sex')

/** dias restantes (contando hoje) para cumprir a meta do período */
export function remainingDays(period: HabitPeriod, now: Date) {
  const d = now.getDay()
  if (period === 'seg-sex') return d >= 1 && d <= 5 ? 6 - d : 0
  return d === 6 ? 2 : d === 0 ? 1 : 0
}

/** Virada de semana: arquiva o snapshot e zera o progresso */
export function rollWeek(habits: Habit[], prevWeekStart: string): { habits: Habit[]; archive: HabitWeek | null } {
  const live = habits.filter((h) => h.name.trim())
  const archive: HabitWeek | null = live.length
    ? {
        id: uid(),
        weekStart: prevWeekStart,
        label: weekLabel(parseKey(prevWeekStart)),
        items: live.map(({ name, category, period, goal, checks, stars }) => ({ name, category, period, goal, checks, stars })),
      }
    : null
  return {
    habits: habits.filter((h) => h.repeat).map((h) => ({ ...h, checks: 0, stars: 0, lastMark: undefined })),
    archive,
  }
}

/* ---------------- finanças ---------------- */

export const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate()

/** O "dia 1" do mês financeiro é o dia do pagamento */
export function cycleStartFor(d: Date, payDay: number) {
  const y = d.getFullYear()
  const m = d.getMonth()
  const thisMonth = Math.min(payDay, daysInMonth(y, m))
  if (d.getDate() >= thisMonth) return new Date(y, m, thisMonth)
  const pm = m === 0 ? 11 : m - 1
  const py = m === 0 ? y - 1 : y
  return new Date(py, pm, Math.min(payDay, daysInMonth(py, pm)))
}
export function nextCycleStart(start: Date, payDay: number) {
  const nm = (start.getMonth() + 1) % 12
  const ny = start.getMonth() === 11 ? start.getFullYear() + 1 : start.getFullYear()
  return new Date(ny, nm, Math.min(payDay, daysInMonth(ny, nm)))
}
export const cycleLabel = (startKey: string) => {
  const s = parseKey(startKey)
  return `${MESES[s.getMonth()].slice(0, 3)}/${s.getFullYear()}`
}

export interface FinanceCalc {
  entradas: number
  gastos: number
  emConta: number
  preso: number
  livre: number
  billsOpen: number
  provOpen: number
  invOpen: number
  invTotal: number
  provSpent: Record<string, number>
  expenses: Expense[]
  incomes: Income[]
  aReceber: number
}

/**
 * Saldo livre = (renda + entradas extras) − gastos − dinheiro preso.
 * Preso = contas não pagas + provisões ainda não consumidas + reposições não compradas.
 * "Em conta" = livre + preso (o que existe de fato). A receber nunca entra no saldo.
 */
export function calcFinance(f: FinanceState, startKey: string, endKey: string): FinanceCalc {
  const inCycle = (d: string) => d >= startKey && (!endKey || d < endKey)
  const expenses = f.expenses.filter((e) => inCycle(e.date))
  const incomes = f.incomes.filter((i) => inCycle(i.date))
  const provSpent: Record<string, number> = {}
  for (const e of expenses) provSpent[norm(e.categoria)] = (provSpent[norm(e.categoria)] ?? 0) + e.valor
  const billsPaid = sum(f.bills.filter((b) => b.pago).map((b) => b.valor))
  const billsOpen = sum(f.bills.filter((b) => !b.pago).map((b) => b.valor))
  const invBought = sum(f.inventory.filter((i) => i.comprado).map((i) => i.valor))
  const invOpen = sum(f.inventory.filter((i) => !i.comprado).map((i) => i.valor))
  const provOpen = sum(f.provisions.map((p) => Math.max(0, p.valor - (provSpent[norm(p.nome)] ?? 0))))
  const entradas = f.renda + sum(incomes.map((i) => i.valor))
  const gastos = sum(expenses.map((e) => e.valor)) + billsPaid + invBought
  const emConta = entradas - gastos
  const preso = billsOpen + invOpen + provOpen
  return {
    entradas,
    gastos,
    emConta,
    preso,
    livre: emConta - preso,
    billsOpen,
    provOpen,
    invOpen,
    invTotal: sum(f.inventory.map((i) => i.valor)),
    provSpent,
    expenses,
    incomes,
    aReceber: sum(f.receivables.map((r) => r.valor)),
  }
}

/** Fecha o ciclo: sobra vai pro arquivo, contas/reposições reabrem, parcelas avançam */
export function closeCycle(f: FinanceState, newStart: string): FinanceState {
  const c = calcFinance(f, f.cycleStart, newStart)
  const leftovers =
    c.livre > 0.005
      ? [{ id: uid(), ciclo: cycleLabel(f.cycleStart), valor: Math.round(c.livre * 100) / 100, resgatado: false }, ...f.leftovers]
      : f.leftovers
  const bills = f.bills.flatMap((b) => {
    if (b.parcelas == null) return [{ ...b, pago: false }]
    const next = b.pago ? b.parcelaAtual + 1 : b.parcelaAtual
    return next > b.parcelas ? [] : [{ ...b, parcelaAtual: next, pago: false }]
  })
  return {
    ...f,
    cycleStart: newStart,
    leftovers,
    bills,
    inventory: f.inventory.map((i) => ({ ...i, comprado: false })),
    dismissed: [],
  }
}

/* ---------------- hooks ---------------- */

const STORAGE_PREFIX = 'jos2:'

/** useState persistido no localStorage (falha em silêncio se o storage estiver bloqueado) */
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
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value))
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
    const t = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(t)
  }, [intervalMs])
  return now
}
