import type { Bill, Entry, FinanceState, Leftover, Limit, Purchase, Receivable } from './types'
import { MESES, addDays, dateKey, norm, parseKey, sum, uid } from './lib'

/* ============================================================
   Finanças: regras puras (sem React)
   - saldo em conta = soma de TODOS os lançamentos (igual ao app do banco)
   - cofre = o que já tem destino até o próximo pagamento:
       contas que vencem antes dele + o que falta gastar dos limites + compras do mês ainda não feitas
   - guardado = sobras dos meses anteriores que não foram resgatadas
   - saldo livre = em conta − cofre − guardado
   ============================================================ */

export const round2 = (v: number) => Math.round(v * 100) / 100
export const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate()

/* ---------------- mês financeiro (começa no dia do pagamento) ---------------- */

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
/** fim do mês financeiro (exclusivo) = o próximo dia de pagamento */
export const cycleEnd = (startKey: string, payDay: number) => dateKey(nextCycleStart(parseKey(startKey), payDay))
export const prevCycleStart = (startKey: string, payDay: number) => dateKey(cycleStartFor(addDays(parseKey(startKey), -1), payDay))
export const cycleLabel = (startKey: string) => {
  const s = parseKey(startKey)
  return `${MESES[s.getMonth()].slice(0, 3)}/${s.getFullYear()}`
}

/* ---------------- contas ---------------- */

/** 1º vencimento no dia `dia` a partir de `fromKey` (inclusive) */
export function dueOnOrAfter(fromKey: string, dia: number) {
  const from = parseKey(fromKey)
  let y = from.getFullYear()
  let m = from.getMonth()
  let due = new Date(y, m, Math.min(dia, daysInMonth(y, m)))
  if (due < from) {
    m = (m + 1) % 12
    if (m === 0) y++
    due = new Date(y, m, Math.min(dia, daysInMonth(y, m)))
  }
  return dateKey(due)
}

/** mesma conta no mês seguinte, no dia preferido (31 -> 28 -> 31) */
export function nextMonthDue(vence: string, dia: number) {
  const d = parseKey(vence)
  const m = (d.getMonth() + 1) % 12
  const y = m === 0 ? d.getFullYear() + 1 : d.getFullYear()
  return dateKey(new Date(y, m, Math.min(dia, daysInMonth(y, m))))
}

export const billLabel = (b: Bill) => (b.repete === 'parcelada' ? `${b.nome} ${b.parcelaAtual}/${b.parcelas}` : b.nome)

/** a conta depois de paga: vai pro mês seguinte (todo mês / ainda tem parcela) ou acaba (null) */
export function advanceBill(b: Bill): Bill | null {
  if (b.repete === 'unica') return null
  if (b.repete === 'parcelada' && b.parcelaAtual >= b.parcelas) return null
  return { ...b, vence: nextMonthDue(b.vence, b.dia), parcelaAtual: b.repete === 'parcelada' ? b.parcelaAtual + 1 : b.parcelaAtual }
}

/* ---------------- lançamentos ---------------- */

export const balanceOf = (f: FinanceState) => round2(sum(f.entries.map((e) => (e.kind === 'entrada' ? e.valor : -e.valor))))

/** lançamento novo (fica no topo da lista). `id` opcional p/ achar o lançamento depois (ex.: editar/desfazer logo após lançar) */
export const addEntry = (f: FinanceState, e: Omit<Entry, 'id'> & { id?: string }): FinanceState => ({ ...f, entries: [{ ...e, id: e.id ?? uid() }, ...f.entries] })

/**
 * paga a conta: vira um gasto em "contas" e a conta pula pro próximo vencimento (ou sai da lista).
 * lancar = false: já tinha sido paga antes de anotar no app (o saldo já está sem esse dinheiro), só marca.
 */
export function payBill(f: FinanceState, id: string, valor: number, date: string, lancar = true): FinanceState {
  const b = f.bills.find((x) => x.id === id)
  if (!b) return f
  const next = advanceBill(b)
  const bills = next ? f.bills.map((x) => (x.id === id ? next : x)) : f.bills.filter((x) => x.id !== id)
  if (!lancar) return { ...f, bills }
  return addEntry({ ...f, bills }, { kind: 'gasto', date, desc: billLabel(b), categoria: 'contas', valor, origem: { tipo: 'conta', bill: b } })
}

/** dá pra desfazer o pagamento sem estragar nada? (a conta não foi paga de novo depois) */
export function canUndoPayment(f: FinanceState, e: Entry) {
  if (e.origem?.tipo !== 'conta') return false
  const snap = e.origem.bill
  const next = advanceBill(snap)
  const cur = f.bills.find((b) => b.id === snap.id)
  if (!next) return !cur
  return !!cur && cur.vence === next.vence && cur.parcelaAtual === next.parcelaAtual
}

/** apaga um lançamento. se era pagamento de conta, a conta volta pro vencimento de antes */
export function removeEntry(f: FinanceState, id: string): FinanceState {
  const e = f.entries.find((x) => x.id === id)
  if (!e) return f
  let bills = f.bills
  if (e.origem?.tipo === 'conta' && canUndoPayment(f, e)) {
    const snap = e.origem.bill
    bills = bills.some((b) => b.id === snap.id)
      ? bills.map((b) => (b.id === snap.id ? { ...b, vence: snap.vence, parcelaAtual: snap.parcelaAtual } : b))
      : [...bills, snap]
  }
  return { ...f, bills, entries: f.entries.filter((x) => x.id !== id) }
}

/** "ajustar saldo": lança a diferença p/ o saldo em conta ficar igual ao do banco */
export function adjustBalance(f: FinanceState, real: number, date: string, desc = 'ajuste de saldo'): FinanceState {
  const diff = round2(real - balanceOf(f))
  if (Math.abs(diff) < 0.01) return f
  return addEntry(f, { kind: diff > 0 ? 'entrada' : 'gasto', date, desc, categoria: 'ajuste', valor: Math.abs(diff), origem: { tipo: 'ajuste' } })
}

/** marcou "recebi": sai de "a receber" e vira entrada */
export function receiveMoney(f: FinanceState, id: string, valor: number, date: string): FinanceState {
  const r = f.receivables.find((x) => x.id === id)
  if (!r) return f
  return addEntry(
    { ...f, receivables: f.receivables.filter((x) => x.id !== id) },
    { kind: 'entrada', date, desc: `recebido: ${r.desc}`, categoria: 'a receber', valor, origem: { tipo: 'receber' } },
  )
}

/* ---------------- configuração ---------------- */

/** primeira vez: saldo de hoje + dia do pagamento + salário (opcional) */
export function setupFinance(f: FinanceState, o: { saldo: number; dia: number; renda: number; today: string }): FinanceState {
  const base: FinanceState = { ...f, renda: o.renda, diaPagamento: o.dia, cycleStart: dateKey(cycleStartFor(parseKey(o.today), o.dia)), inicio: o.today }
  return adjustBalance(base, o.saldo, o.today, 'saldo inicial')
}

/**
 * muda o dia do pagamento / o salário (o saldo não muda).
 * o mês atual passa a começar em outro dia: o que estava marcado pro mês atual
 * ("já gastou antes de anotar", sobra liberada, comprado antes de anotar) continua valendo nele.
 */
export function changeConfig(f: FinanceState, dia: number, renda: number, today: string): FinanceState {
  const cycleStart = dateKey(cycleStartFor(parseKey(today), dia))
  const old = f.cycleStart
  if (!old || old === cycleStart) return { ...f, diaPagamento: dia, renda, cycleStart }
  return {
    ...f,
    diaPagamento: dia,
    renda,
    cycleStart,
    limits: f.limits.map((l) => ({
      ...l,
      ...(l.liberado === old ? { liberado: cycleStart } : {}),
      ...(l.antes?.ciclo === old ? { antes: { ...l.antes, ciclo: cycleStart } } : {}),
    })),
    purchases: f.purchases.map((p) => (p.compradoAntes === old ? { ...p, compradoAntes: cycleStart } : p)),
  }
}

/* ---------------- o cálculo do mês ---------------- */

export interface LimitCalc {
  limit: Limit
  /** gasto neste mês (inclui o que foi gasto antes de anotar no app) */
  spent: number
  /** parte do gasto que foi antes de anotar no app */
  antes: number
  /** pode ficar negativo (passou do limite) */
  left: number
  /** sobra já liberada pro saldo livre neste mês */
  released: boolean
  /** quanto desse limite está no cofre */
  reserved: number
}

export interface PurchaseCalc {
  p: Purchase
  /** lançamento da compra neste mês (null = ainda não comprou pelo app) */
  bought: Entry | null
  /** comprou neste mês antes de anotar no app (sem lançamento) */
  antes: boolean
}

export interface FinanceCalc {
  start: string // início do mês financeiro (inclusivo)
  end: string // próximo pagamento (exclusivo)
  emConta: number
  guardado: number
  cofre: number
  livre: number
  /** quanto falta pro dinheiro em conta cobrir o cofre */
  falta: number
  billsDue: Bill[] // vencem antes do próximo pagamento (inclui atrasadas), por data
  billsLater: Bill[] // depois disso: só lembrete
  billsDueTotal: number
  /** contas que o dinheiro em conta não cobre (as que vencem primeiro têm prioridade) */
  uncovered: Set<string>
  limits: LimitCalc[]
  limitsReserved: number
  purchases: PurchaseCalc[]
  purchasesReserved: number
  /** pagamentos de contas feitos neste mês */
  paid: Entry[]
  /** neste mês, sem contar ajustes de saldo */
  entradas: number
  gastos: number
  aReceber: number
}

/** só conta no limite o gasto "solto" (pagamento de conta e compra do mês já têm lugar próprio) */
const countsForLimit = (e: Entry) => e.kind === 'gasto' && !e.origem

export function calcFinance(f: FinanceState, today: string): FinanceCalc {
  const start = f.cycleStart || today
  const end = cycleEnd(start, f.diaPagamento)
  const inCycle = (d: string) => d >= start && d < end
  const emConta = balanceOf(f)
  const guardado = round2(sum(f.leftovers.filter((l) => !l.resgatado).map((l) => l.valor)))
  const cycleEntries = f.entries.filter((e) => inCycle(e.date))

  const sorted = [...f.bills].sort((a, b) => a.vence.localeCompare(b.vence))
  const billsDue = sorted.filter((b) => b.vence < end)
  const billsLater = sorted.filter((b) => b.vence >= end)
  const billsDueTotal = round2(sum(billsDue.map((b) => b.valor)))

  const spentBy = new Map<string, number>()
  for (const e of cycleEntries) if (countsForLimit(e)) spentBy.set(norm(e.categoria), (spentBy.get(norm(e.categoria)) ?? 0) + e.valor)
  const limits: LimitCalc[] = f.limits.map((limit) => {
    const antes = limit.antes?.ciclo === start ? limit.antes.valor : 0
    const spent = round2((spentBy.get(norm(limit.nome)) ?? 0) + antes)
    const left = round2(limit.valor - spent)
    const released = limit.liberado === start
    return { limit, spent, antes, left, released, reserved: released ? 0 : Math.max(0, left) }
  })
  const limitsReserved = round2(sum(limits.map((l) => l.reserved)))

  const purchases: PurchaseCalc[] = f.purchases.map((p) => ({
    p,
    bought: cycleEntries.find((e) => e.origem?.tipo === 'compra' && e.origem.id === p.id) ?? null,
    antes: p.compradoAntes === start,
  }))
  const purchasesReserved = round2(sum(purchases.filter((x) => !x.bought && !x.antes).map((x) => x.p.valor)))

  const cofre = round2(billsDueTotal + limitsReserved + purchasesReserved)
  const uncovered = new Set<string>()
  let acc = 0
  for (const b of billsDue) {
    acc += b.valor
    if (acc > emConta + 0.005) uncovered.add(b.id)
  }
  const real = cycleEntries.filter((e) => e.origem?.tipo !== 'ajuste')
  return {
    start,
    end,
    emConta,
    guardado,
    cofre,
    livre: round2(emConta - cofre - guardado),
    falta: round2(Math.max(0, cofre - emConta)),
    billsDue,
    billsLater,
    billsDueTotal,
    uncovered,
    limits,
    limitsReserved,
    purchases,
    purchasesReserved,
    paid: cycleEntries.filter((e) => e.origem?.tipo === 'conta'),
    entradas: round2(sum(real.filter((e) => e.kind === 'entrada').map((e) => e.valor))),
    gastos: round2(sum(real.filter((e) => e.kind === 'gasto').map((e) => e.valor))),
    aReceber: round2(sum(f.receivables.map((r) => r.valor))),
  }
}

/**
 * Virada do mês financeiro (no dia do pagamento):
 * - o saldo livre que sobrou vai pras sobras guardadas (contas atrasadas continuam reservadas)
 * - limites e compras do mês recomeçam sozinhos (são contados por mês)
 * - o salário entra sozinho e banca o cofre do mês novo (se vier diferente, é só editar no extrato)
 */
export function closeCycle(f: FinanceState, newStart: string): FinanceState {
  const guardado = sum(f.leftovers.filter((l) => !l.resgatado).map((l) => l.valor))
  const overdue = sum(f.bills.filter((b) => b.vence < newStart).map((b) => b.valor))
  const sobra = round2(balanceOf(f) - overdue - guardado)
  const leftovers: Leftover[] =
    sobra > 0.005 && f.cycleStart ? [{ id: uid(), ciclo: cycleLabel(f.cycleStart), valor: sobra, resgatado: false }, ...f.leftovers] : f.leftovers
  const base: FinanceState = { ...f, cycleStart: newStart, leftovers, dismissed: [] }
  const jaEntrou = f.entries.some((e) => e.origem?.tipo === 'salario' && e.date === newStart)
  if (f.renda <= 0 || jaEntrou) return base
  return addEntry(base, { kind: 'entrada', date: newStart, desc: `salário de ${cycleLabel(newStart)}`, categoria: 'salário', valor: f.renda, origem: { tipo: 'salario' } })
}

/* ---------------- versão anterior -> atual ---------------- */

type LegacyFinance = Partial<{
  renda: number
  diaPagamento: number
  cycleStart: string
  bills: { id: string; nome: string; valor: number; dia: number; parcelas: number | null; parcelaAtual: number; pago: boolean }[]
  provisions: { id: string; nome: string; valor: number }[]
  inventory: { id: string; nome: string; valor: number; comprado: boolean }[]
  expenses: { id: string; date: string; desc: string; categoria: string; valor: number }[]
  incomes: { id: string; date: string; desc: string; valor: number }[]
  receivables: Receivable[]
  leftovers: Leftover[]
  dismissed: string[]
}>

export const isFinanceV2 = (f: unknown): f is FinanceState => !!f && typeof f === 'object' && (f as { v?: unknown }).v === 2

/**
 * Converte as finanças da versão anterior (salário somado no dia 1, contas só com "dia")
 * sem mudar o "em conta" que aparecia antes. IDs fixos: rodar 2x dá o mesmo resultado.
 */
export function migrateFinance(raw: unknown, today: string): FinanceState {
  if (isFinanceV2(raw)) return raw
  const o = (raw && typeof raw === 'object' ? raw : {}) as LegacyFinance
  const renda = o.renda ?? 0
  const dia = o.diaPagamento ?? 5
  const cs = o.cycleStart ?? ''
  const end = cs ? cycleEnd(cs, dia) : ''
  const inCycle = (d: string) => !!cs && d >= cs && d < end
  const entries: Entry[] = [
    ...(o.expenses ?? []).map((e) => ({ id: e.id, kind: 'gasto' as const, date: e.date, desc: e.desc, categoria: e.categoria, valor: e.valor })),
    ...(o.incomes ?? []).map((i) => ({ id: i.id, kind: 'entrada' as const, date: i.date, desc: i.desc, categoria: 'extra', valor: i.valor })),
  ]
  const bills: Bill[] = []
  for (const b of o.bills ?? []) {
    const bill: Bill = {
      id: b.id,
      nome: b.nome,
      valor: b.valor,
      dia: b.dia,
      vence: dueOnOrAfter(cs || today, b.dia),
      repete: b.parcelas ? 'parcelada' : 'mensal',
      parcelas: b.parcelas ?? 0,
      parcelaAtual: b.parcelaAtual ?? 1,
    }
    if (b.pago && cs) {
      entries.push({ id: `pg-${b.id}`, kind: 'gasto', date: today, desc: billLabel(bill), categoria: 'contas', valor: b.valor, origem: { tipo: 'conta', bill } })
      const next = advanceBill(bill)
      if (next) bills.push(next)
    } else bills.push(bill)
  }
  if (cs) {
    for (const i of o.inventory ?? [])
      if (i.comprado) entries.push({ id: `cp-${i.id}`, kind: 'gasto', date: today, desc: i.nome, categoria: 'compras do mês', valor: i.valor, origem: { tipo: 'compra', id: i.id } })
  }
  const leftovers = o.leftovers ?? []
  if (cs) {
    // a versão anterior somava o salário no dia 1 e só olhava o mês atual; as sobras ficavam fora da conta.
    // este ajuste mantém o mesmo "em conta" (+ as sobras guardadas, que agora fazem parte dele)
    const antes =
      renda +
      sum((o.incomes ?? []).filter((i) => inCycle(i.date)).map((i) => i.valor)) -
      sum((o.expenses ?? []).filter((e) => inCycle(e.date)).map((e) => e.valor)) -
      sum((o.bills ?? []).filter((b) => b.pago).map((b) => b.valor)) -
      sum((o.inventory ?? []).filter((i) => i.comprado).map((i) => i.valor))
    const alvo = antes + sum(leftovers.filter((l) => !l.resgatado).map((l) => l.valor))
    const diff = round2(alvo - sum(entries.map((e) => (e.kind === 'entrada' ? e.valor : -e.valor))))
    if (Math.abs(diff) >= 0.01) {
      entries.push({ id: `ini-${cs}`, kind: diff > 0 ? 'entrada' : 'gasto', date: cs, desc: 'saldo inicial', categoria: 'ajuste', valor: Math.abs(diff), origem: { tipo: 'ajuste' } })
    }
  }
  entries.sort((a, b) => b.date.localeCompare(a.date))
  return {
    v: 2,
    renda,
    diaPagamento: dia,
    cycleStart: cs,
    inicio: cs,
    bills,
    limits: (o.provisions ?? []).map((p) => ({ id: p.id, nome: p.nome, valor: p.valor })),
    purchases: (o.inventory ?? []).map((i) => ({ id: i.id, nome: i.nome, valor: i.valor })),
    entries,
    receivables: o.receivables ?? [],
    leftovers,
    dismissed: o.dismissed ?? [],
  }
}
