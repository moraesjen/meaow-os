import type { Bill, Entry, EntryOrigin, FinanceState, Leftover, Limit, Purchase, Receivable } from './types'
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
/**
 * fim do mês financeiro (exclusivo) = o próximo dia de pagamento.
 * se o mês começou uns dias ANTES do dia (o salário caiu adiantado), ele é o mês daquele pagamento:
 * termina no pagamento seguinte (ex.: pagamento dia 2, salário caiu 29/11 → mês de 29/11 a 01/01)
 */
export function cycleEnd(startKey: string, payDay: number) {
  const nominal = dueOnOrAfter(startKey, payDay)
  const diasAntes = Math.round((parseKey(nominal).getTime() - parseKey(startKey).getTime()) / 86_400_000)
  const adiantado = diasAntes > 0 && diasAntes <= SALARIO_ANTES_DIAS
  return dateKey(nextCycleStart(parseKey(adiantado ? nominal : startKey), payDay))
}
/** fim do mês atual: o escolhido ao mudar o dia do pagamento ou o calculado */
export const currentEnd = (f: FinanceState) =>
  f.fimMes && f.cycleStart && f.fimMes > f.cycleStart ? f.fimMes : cycleEnd(f.cycleStart, f.diaPagamento)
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

const signedValue = (e: Entry) => (e.kind === 'entrada' ? e.valor : -e.valor)

export const balanceOf = (f: FinanceState) => round2(sum(f.entries.map(signedValue)))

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

/**
 * apaga um lançamento e desfaz o que ele tinha feito:
 * - pagamento de conta: a conta volta pro vencimento de antes
 * - "recebi" de um "a receber": ele volta pra lista de a receber
 * - salário que abriu o mês antes do dia: o mês volta a ser o anterior (e a sobra que ele guardou sai)
 */
export function removeEntry(f: FinanceState, id: string): FinanceState {
  const e = f.entries.find((x) => x.id === id)
  if (!e) return f
  let { bills, receivables, leftovers, cycleStart } = f
  if (e.origem?.tipo === 'conta' && canUndoPayment(f, e)) {
    const snap = e.origem.bill
    bills = bills.some((b) => b.id === snap.id)
      ? bills.map((b) => (b.id === snap.id ? { ...b, vence: snap.vence, parcelaAtual: snap.parcelaAtual } : b))
      : [...bills, snap]
  }
  // veio do "a receber" (inclusive salário atrasado): volta pra lista com o valor de antes
  const item = e.origem?.tipo === 'receber' || e.origem?.tipo === 'salario' ? e.origem.item : undefined
  if (item) receivables = receivables.some((r) => r.id === item.id) ? receivables.map((r) => (r.id === item.id ? item : r)) : [...receivables, item]
  // apagou o "emprestei": quem devia some de a receber (se ainda estiver lá)
  if (e.origem?.tipo === 'emprestimo') {
    const id = e.origem.item.id
    receivables = receivables.filter((r) => r.id !== id)
  }
  if (e.origem?.tipo === 'salario' && e.origem.reabre && f.cycleStart === e.date) {
    const { reabre } = e.origem
    cycleStart = reabre.cycleStart
    if (reabre.leftover) leftovers = leftovers.filter((l) => l.id !== reabre.leftover)
  }
  return { ...f, bills, receivables, leftovers, cycleStart, entries: f.entries.filter((x) => x.id !== id) }
}

/** parte de um ajuste que você lembrou com o que foi (vira gasto comum na categoria) */
export interface AdjustPart {
  categoria: string
  valor: number
  /** só no ajuste pra mais: foi alguém pagando um "a receber" (empréstimo, freela...) */
  receivableId?: string
  /** só no ajuste pra menos: emprestei (`categoria` = pra quem). vira "a receber" e não conta como gasto */
  emprestimo?: boolean
}

/**
 * "ajustar saldo": lança a diferença p/ o saldo em conta ficar igual ao do banco.
 * faltou dinheiro e você lembra com o que foi (`parts`)? essas partes viram gastos comuns
 * (contam na categoria e no limite); só o resto fica como ajuste "sem categoria".
 * sem explicação nenhuma e já tem ajuste de hoje pro outro lado: desfaz esse ajuste primeiro (erro no ajuste).
 */
export function adjustBalance(f: FinanceState, real: number, date: string, desc = 'ajuste de saldo', parts: AdjustPart[] = []): FinanceState {
  const diff = round2(real - balanceOf(f))
  if (Math.abs(diff) < 0.01) return f
  // reajuste no mesmo dia pro outro lado (digitou errado no ajuste, ou o dinheiro voltou): desfaz o ajuste de hoje
  // em vez de lançar outro. ex.: tinha 1200, pôs 600 (−600), depois 2000 → fica um ajuste só de +800
  let out = f
  let falta = Math.abs(diff)
  const opostos = parts.length > 0 ? [] : f.entries.filter((e) => e.date === date && (diff > 0 ? isOpenAdjust(e) : isOpenIncomeAdjust(e)))
  for (const a of opostos) {
    if (falta < 0.01) break
    const t = round2(Math.min(falta, a.valor))
    out = { ...out, entries: out.entries.flatMap((e) => (e.id !== a.id ? [e] : e.valor - t < 0.01 ? [] : [{ ...e, valor: round2(e.valor - t) }])) }
    falta = round2(falta - t)
  }
  if (falta < 0.01) return out
  let resto = falta
  for (const p of parts) {
    const v = round2(Math.min(p.valor, resto))
    if (v < 0.01) continue
    if (diff < 0 && p.emprestimo) {
      // saiu porque emprestei: vira "a receber" (a devolução não é renda) e não conta como gasto
      const item: Receivable = { id: uid(), desc: p.categoria, valor: v, emprestimo: true }
      out = addEntry({ ...out, receivables: [...out.receivables, item] }, { kind: 'gasto', date, desc: `emprestei: ${p.categoria}`, categoria: 'empréstimo', valor: v, origem: { tipo: 'emprestimo', item } })
    } else if (diff < 0) out = addEntry(out, { kind: 'gasto', date, desc: `${p.categoria} (não lançado)`, categoria: p.categoria, valor: v })
    else if (p.receivableId) out = receiveMoney(out, p.receivableId, v, date, true)
    else out = addEntry(out, { kind: 'entrada', date, desc: `${p.categoria} (não lançado)`, categoria: p.categoria, valor: v })
    resto = round2(resto - v)
  }
  if (resto < 0.01) return out
  return addEntry(out, { kind: diff > 0 ? 'entrada' : 'gasto', date, desc, categoria: 'ajuste', valor: resto, origem: { tipo: 'ajuste' } })
}

/* ---------------- erro de digitação: o saldo do app estava errado, não entrou nem saiu dinheiro ---------------- */

/** correção de digitação: mexe no "em conta", mas não é entrada nem saída (fica fora do entrou/saiu do mês) */
export const isCorrecao = (e: Entry) => e.origem?.tipo === 'ajuste' && !!e.origem.correcao

/** errei um valor: o saldo passa a ser `real` com uma correção (sem contar como entrada nem saída) */
export function corrigirSaldo(f: FinanceState, real: number, date: string): FinanceState {
  const diff = round2(real - balanceOf(f))
  if (Math.abs(diff) < 0.01) return f
  return addEntry(f, { kind: diff > 0 ? 'entrada' : 'gasto', date, desc: 'correção de digitação', categoria: 'ajuste', valor: Math.abs(diff), origem: { tipo: 'ajuste', correcao: true } })
}

/** um ajuste antigo era, na verdade, erro de digitação: ele vira correção (sai do entrou/saiu, o saldo não muda) */
export function ajusteViraCorrecao(f: FinanceState, ajusteId: string): FinanceState {
  return {
    ...f,
    entries: f.entries.map((e) => (e.id === ajusteId && e.origem?.tipo === 'ajuste' ? { ...e, desc: 'correção de digitação', origem: { tipo: 'ajuste', correcao: true } } : e)),
  }
}

/* ---------------- erro de digitação num lançamento: o app percebe sozinho ---------------- */

/** o valor que o lançamento passa a ter pra o saldo mudar `diff` (entrada sobe, gasto desce). null = não dá */
export function valorCorrigido(e: Entry, diff: number): number | null {
  const v = round2(e.kind === 'entrada' ? e.valor + diff : e.valor - diff)
  return v >= 0.01 ? v : null
}

/** o lançamento fica com o valor certo (o saldo muda `diff`, sem criar ajuste) */
export function corrigirLancamento(f: FinanceState, entryId: string, diff: number): FinanceState {
  return { ...f, entries: f.entries.map((e) => (e.id !== entryId ? e : { ...e, valor: valorCorrigido(e, diff) ?? e.valor })) }
}

/**
 * `b` parece `a` digitado errado? (100 → 1000, 1500 → 150, 45 → 54): um dígito a mais ou a menos, ou dois trocados de lugar.
 * trocar um número por outro (50 → 55) não conta: aí é mais provável ter gasto mesmo.
 */
export function ehDigitacao(a: number, b: number): boolean {
  const x = String(Math.round(a * 100))
  const y = String(Math.round(b * 100))
  if (x === y) return false
  if (Math.abs(x.length - y.length) === 1) {
    const [c, l] = x.length < y.length ? [x, y] : [y, x]
    for (let i = 0; i < l.length; i++) if (l.slice(0, i) + l.slice(i + 1) === c) return true
    return false
  }
  if (x.length !== y.length) return false
  const dif = [...x].flatMap((ch, i) => (ch !== y[i] ? [i] : []))
  return dif.length === 2 && dif[1] === dif[0] + 1 && x[dif[0]] === y[dif[1]] && x[dif[1]] === y[dif[0]]
}

/** o saldo ficou `diff` diferente do banco: foi um lançamento dos últimos dias digitado errado? (o mais recente que encaixa) */
export function pareceDigitacao(f: FinanceState, diff: number, today: string): Entry | null {
  const desde = dateKey(addDays(parseKey(today), -3))
  return (
    [...f.entries]
      .filter((e) => e.origem?.tipo !== 'ajuste' && e.date >= desde && e.date <= today)
      .sort((a, b) => b.date.localeCompare(a.date))
      .find((e) => {
        const v = valorCorrigido(e, diff)
        return v != null && ehDigitacao(e.valor, v)
      }) ?? null
  )
}

/** lançando de novo uma coisa que já foi lançada com o valor errado? (mesmo tipo, mesma categoria ou descrição, dias perto) */
export function lancadoErrado(f: FinanceState, n: { kind: Entry['kind']; desc: string; categoria: string; valor: number; date: string }): Entry | null {
  const perto = (d: string) => Math.abs(parseKey(d).getTime() - parseKey(n.date).getTime()) <= 2 * 86_400_000
  return (
    f.entries.find(
      (e) =>
        e.kind === n.kind &&
        !e.origem &&
        perto(e.date) &&
        (norm(e.desc) === norm(n.desc) || norm(e.categoria) === norm(n.categoria)) &&
        ehDigitacao(e.valor, n.valor),
    ) ?? null
  )
}

/* ---------------- a diferença pro banco: o que pode explicar (o app procura sozinho) ---------------- */

export interface Suspeito {
  /** o que fazer: apagar estes lançamentos deixa o saldo igual ao do banco */
  ids: string[]
  motivo: 'ajuste' | 'duplicado' | 'conta' | 'igual' | 'ajustes'
  texto: string
}

const mesmoLanc = (a: Entry, b: Entry) =>
  a.id !== b.id && a.kind === b.kind && Math.abs(a.valor - b.valor) < 0.005 && norm(a.desc) === norm(b.desc) && Math.abs(parseKey(a.date).getTime() - parseKey(b.date).getTime()) <= 3 * 86_400_000

/**
 * o app tem `diff` a menos (ou a mais) que o banco: procura o que, apagado, deixa igual.
 * - um ajuste "sem categoria" do mesmo valor (os gastos foram anotados depois e contaram 2x)
 * - um lançamento repetido (anotado 2x)
 * - uma conta paga do mesmo valor (já tinha saído antes de anotar)
 * - a soma dos ajustes sem categoria do mês
 */
export function suspeitosDiferenca(f: FinanceState, diff: number, today: string): Suspeito[] {
  const alvo = round2(Math.abs(diff))
  if (alvo < 0.01) return []
  // app com menos que o banco: sobrou saída. com mais: sobrou entrada
  const kind: Entry['kind'] = diff > 0 ? 'gasto' : 'entrada'
  const desde = dateKey(addDays(parseKey(today), -45))
  const recentes = f.entries.filter((e) => e.kind === kind && e.date >= desde && !isInitial(e) && !isCorrecao(e) && e.id !== PRE_ID)
  const igual = (v: number) => Math.abs(v - alvo) < 0.005
  const out: Suspeito[] = []
  const data = (e: Entry) => shortKey(e.date)
  for (const e of recentes) {
    if (!igual(e.valor)) continue
    const abertoGasto = kind === 'gasto' ? isOpenAdjust(e) : isOpenIncomeAdjust(e)
    const gemeo = recentes.find((x) => mesmoLanc(e, x))
    if (abertoGasto)
      out.push({
        ids: [e.id],
        motivo: 'ajuste',
        texto: `o ajuste ${kind === 'gasto' ? 'pra menos' : 'pra mais'} de ${data(e)} (${moeda(e.valor)} sem ${kind === 'gasto' ? 'categoria' : 'origem'}) tem o valor exato da diferença. se depois você anotou ${kind === 'gasto' ? 'os gastos' : 'as entradas'} desse dinheiro, contou 2x: dá pra tirar o ajuste.`,
      })
    else if (gemeo && !out.some((o) => o.ids.includes(gemeo.id)))
      out.push({ ids: [e.id], motivo: 'duplicado', texto: `"${e.desc}" de ${moeda(e.valor)} aparece 2x (${data(gemeo)} e ${data(e)}): parece anotado repetido.` })
    else if (e.origem?.tipo === 'conta')
      out.push({ ids: [e.id], motivo: 'conta', texto: `a conta "${e.desc}" (${moeda(e.valor)}, ${data(e)}) tem o valor exato da diferença: ela já tinha saído antes de você anotar? dá pra tirar o lançamento e ela continua paga.` })
    else if (!gemeo) out.push({ ids: [e.id], motivo: 'igual', texto: `"${e.desc}" (${moeda(e.valor)}, ${data(e)}) tem o valor exato da diferença: foi anotado a mais?` })
  }
  // vários ajustes sem categoria que juntos dão a diferença
  const abertos = recentes.filter((e) => (kind === 'gasto' ? isOpenAdjust(e) : isOpenIncomeAdjust(e)))
  if (abertos.length > 1 && igual(round2(sum(abertos.map((e) => e.valor)))))
    out.push({ ids: abertos.map((e) => e.id), motivo: 'ajustes', texto: `os ${abertos.length} ajustes sem ${kind === 'gasto' ? 'categoria' : 'origem'} dos últimos dias somam exatamente a diferença: se você anotou tudo depois, eles contaram 2x.` })
  // os mais prováveis primeiro
  const ordem = { ajuste: 0, ajustes: 1, duplicado: 2, conta: 3, igual: 4 }
  return out.sort((a, b) => ordem[a.motivo] - ordem[b.motivo]).slice(0, 4)
}

/** apaga só os lançamentos (sem desfazer o que eles fizeram: a conta continua paga, por exemplo) */
export const apagarLancamentos = (f: FinanceState, ids: string[]): FinanceState => ({ ...f, entries: f.entries.filter((e) => !ids.includes(e.id)) })

const shortKey = (k: string) => k.slice(5).split('-').reverse().join('/')
const moeda = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** ajuste que tirou dinheiro sem dizer com o quê (o "saldo inicial" não conta: são gastos de antes do app) */
export const isOpenAdjust = (e: Entry) => e.kind === 'gasto' && e.origem?.tipo === 'ajuste' && !e.origem.correcao && e.desc !== 'saldo inicial' && !e.id.startsWith('ini-') && !e.id.startsWith(PRE_ID)

/** ajuste que pôs dinheiro sem dizer de onde (o "saldo inicial" não conta) */
export const isOpenIncomeAdjust = (e: Entry) => e.kind === 'entrada' && e.origem?.tipo === 'ajuste' && !e.origem.correcao && e.desc !== 'saldo inicial' && !e.id.startsWith('ini-') && !e.id.startsWith(PRE_ID)

/* ---------------- começando no meio do mês: o que é de antes de voltar pro app já está no saldo ---------------- */

const INI_ID = 'ini-inicio'
const PRE_ID = 'pre-inicio'
/** o lançamento é de antes do dia em que você informou o saldo (então já estava nele) */
export const antesDoInicio = (f: FinanceState, e: Entry) => !!f.inicio && f.saldoInicio != null && e.date < f.inicio

/**
 * mantém a conta certa de quem começou (ou recomeçou) no meio do mês:
 * tudo o que tem data de antes do `inicio` (o salário que já caiu, gastos da semana passada...) já estava no saldo informado,
 * então lançar, editar ou apagar um deles não muda o "em conta": quem se ajusta é o saldo inicial.
 * se você disse quanto tinha antes do mês começar (`antesDoApp`), o saldo inicial fica nesse valor e o que faltar explicar
 * vira "antes de voltar pro app" (sem categoria / sem origem), que diminui conforme você lança.
 * devolve o mesmo objeto se não precisar mudar nada.
 */
export function encaixarInicio(f: FinanceState): FinanceState {
  if (!f.inicio || f.saldoInicio == null) return f
  const fixo = (e: Entry) => e.id === INI_ID || e.id === PRE_ID
  const antes = f.entries.filter((e) => !fixo(e) && !isInitial(e) && e.date < f.inicio)
  const somaAntes = round2(sum(antes.map(signedValue)))
  const comeco = [f.cycleStart || f.inicio, f.inicio, ...antes.map((e) => e.date)].sort()[0]
  const ini = f.antesDoApp != null ? round2(f.antesDoApp) : round2(f.saldoInicio - somaAntes)
  const resto = f.antesDoApp != null ? round2(f.saldoInicio - f.antesDoApp - somaAntes) : 0
  const diaResto = dateKey(addDays(parseKey(f.inicio), -1))
  const novos: Entry[] = []
  if (Math.abs(ini) >= 0.01) novos.push({ id: INI_ID, kind: ini > 0 ? 'entrada' : 'gasto', date: comeco, desc: 'saldo inicial', categoria: 'ajuste', valor: Math.abs(ini), origem: { tipo: 'ajuste' } })
  if (Math.abs(resto) >= 0.01)
    novos.push({
      id: PRE_ID,
      kind: resto > 0 ? 'entrada' : 'gasto',
      date: diaResto < comeco ? comeco : diaResto,
      desc: resto > 0 ? 'entrou antes de voltar pro app' : 'saiu antes de voltar pro app',
      categoria: 'ajuste',
      valor: Math.abs(resto),
      origem: { tipo: 'ajuste' },
    })
  const velhos = f.entries.filter((e) => fixo(e) || (isInitial(e) && e.date <= f.inicio))
  const igual = velhos.length === novos.length && novos.every((n) => velhos.some((v) => v.id === n.id && v.kind === n.kind && v.valor === n.valor && v.date === n.date))
  if (igual) return f
  return { ...f, entries: [...f.entries.filter((e) => !velhos.includes(e)), ...novos].sort((a, b) => b.date.localeCompare(a.date)) }
}

/**
 * "quanto tinha antes do mês começar": funciona também pra quem recomeçou numa versão antiga do app
 * (sem `saldoInicio`): aí o que tem data de antes de hoje conta como "já estava no saldo" e hoje vira o dia da volta.
 */
export function informarAntes(f: FinanceState, antes: number, today: string): FinanceState {
  if (f.inicio && f.saldoInicio != null) return encaixarInicio({ ...f, antesDoApp: round2(antes) })
  const saldoInicio = round2(sum(f.entries.filter((e) => e.date < today).map(signedValue)))
  return encaixarInicio({ ...f, inicio: today, saldoInicio, antesDoApp: round2(antes) })
}

/** dá pra perguntar "quanto tinha antes": voltou pro app no meio deste mês (com saldo inicial lançado nele) */
export function voltouNoMeio(f: FinanceState, start: string, end: string, today: string) {
  if (f.saldoInicio != null && f.inicio) return f.inicio > start && f.inicio < end
  return today >= start && today < end && f.entries.some((e) => isInitial(e) && e.date >= start && e.date < end)
}

/**
 * lembrou de onde veio um ajuste pra mais (todo ou parte): o salário, um pix, alguém te pagando...
 * o valor sai do ajuste e vira a entrada certa, no mesmo dia. o saldo não muda.
 */
export function classifyIncomeAdjust(
  f: FinanceState,
  adjustId: string,
  p: { categoria: string; valor: number; receivableId?: string; desc?: string; devolucao?: boolean },
): FinanceState {
  const a = f.entries.find((e) => e.id === adjustId)
  if (!a || !isOpenIncomeAdjust(a)) return f
  const v = round2(Math.min(p.valor, a.valor))
  if (v < 0.01) return f
  const left = round2(a.valor - v)
  const base = { ...f, entries: left < 0.01 ? f.entries.filter((e) => e.id !== a.id) : f.entries.map((e) => (e.id === a.id ? { ...e, valor: left } : e)) }
  if (p.receivableId) return receiveMoney(base, p.receivableId, v, a.date, true)
  if (p.devolucao) {
    // devolveram um empréstimo que não estava anotado: não é renda
    return addEntry(base, { kind: 'entrada', date: a.date, desc: `devolveu: ${p.desc?.trim() || 'empréstimo'}`, categoria: 'devolução', valor: v, origem: { tipo: 'receber', devolucao: true } })
  }
  if (norm(p.categoria) === 'salário') {
    return addEntry(base, { kind: 'entrada', date: a.date, desc: p.desc?.trim() || `salário de ${cycleLabel(a.date)}`, categoria: 'salário', valor: v, origem: { tipo: 'salario' } })
  }
  return addEntry(base, { kind: 'entrada', date: a.date, desc: p.desc?.trim() || p.categoria, categoria: norm(p.categoria) || 'extra', valor: v })
}

/** ajustes sem categoria entre `start` e `end` (exclusivo), do mais antigo pro mais novo */
export const openAdjusts = (f: FinanceState, start: string, end: string) =>
  f.entries.filter((e) => isOpenAdjust(e) && e.date >= start && e.date < end).sort((a, b) => a.date.localeCompare(b.date))

/**
 * lembrou do gasto que tinha entrado no ajuste: ele vira gasto comum (categoria certa, conta no limite)
 * e o mesmo valor sai do ajuste. o saldo em conta não muda.
 * o que passar do ajuste em aberto entra como gasto novo normal.
 * `fromIds`: só esses ajustes (ex.: classificar um ajuste específico no extrato)
 */
/** tira até `valor` dos ajustes sem categoria do período (mais antigo primeiro). devolve os lançamentos já descontados */
function takeFromAdjusts(f: FinanceState, valor: number, start: string, end: string, fromIds?: string[]) {
  let left = valor
  let date = ''
  const take = new Map<string, number>()
  for (const a of openAdjusts(f, start, end)) {
    if (fromIds && !fromIds.includes(a.id)) continue
    if (left < 0.01) break
    const t = round2(Math.min(left, a.valor))
    take.set(a.id, t)
    left = round2(left - t)
    date = a.date // o gasto aconteceu até o dia do ajuste
  }
  const entries = f.entries
    .map((e) => (take.has(e.id) ? { ...e, valor: round2(e.valor - (take.get(e.id) ?? 0)) } : e))
    .filter((e) => !(take.has(e.id) && e.valor < 0.01))
  return { entries, absorbed: round2(valor - left), date }
}

export function classifyAdjust(
  f: FinanceState,
  g: { desc: string; categoria: string; valor: number; date: string; id?: string },
  start: string,
  end: string,
  fromIds?: string[],
): { fin: FinanceState; absorbed: number } {
  const t = takeFromAdjusts(f, g.valor, start, end, fromIds)
  const fin = addEntry({ ...f, entries: t.entries }, { id: g.id, kind: 'gasto', date: t.absorbed > 0 ? t.date : g.date, desc: g.desc, categoria: g.categoria, valor: g.valor })
  return { fin, absorbed: t.absorbed }
}

/**
 * emprestei dinheiro: vira "a receber" (a devolução não conta como renda) e a saída não conta como gasto.
 * - jaNoSaldo = false: lança a saída agora (o saldo em conta diminui)
 * - jaNoSaldo = true: o dinheiro já tinha saído (ex.: você ajustou o saldo). o que estiver em ajuste sem categoria
 *   neste mês passa a ser "emprestei" (sai do total de gastos); o saldo não muda
 */
export function lendMoney(
  f: FinanceState,
  o: { desc: string; valor: number; date: string; jaNoSaldo: boolean; start: string; end: string; fromIds?: string[] },
): { fin: FinanceState; absorbed: number } {
  const item: Receivable = { id: uid(), desc: o.desc, valor: o.valor, emprestimo: true }
  const base = { ...f, receivables: [...f.receivables, item] }
  const desc = `emprestei: ${o.desc}`
  if (!o.jaNoSaldo) {
    return { fin: addEntry(base, { kind: 'gasto', date: o.date, desc, categoria: 'empréstimo', valor: o.valor, origem: { tipo: 'emprestimo', item } }), absorbed: 0 }
  }
  const t = takeFromAdjusts(base, o.valor, o.start, o.end, o.fromIds)
  if (t.absorbed < 0.01) return { fin: base, absorbed: 0 }
  const fin = addEntry({ ...base, entries: t.entries }, { kind: 'gasto', date: t.date, desc, categoria: 'empréstimo', valor: t.absorbed, origem: { tipo: 'emprestimo', item } })
  return { fin, absorbed: t.absorbed }
}

/* ---------------- resumo do mês: o que entrou e saiu de verdade ---------------- */

/** o "saldo inicial" não é movimento do mês: é o que você já tinha */
const isInitial = (e: Entry) => e.origem?.tipo === 'ajuste' && (e.desc === 'saldo inicial' || e.id.startsWith('ini-'))

export interface MonthSummary {
  /** salário + extras + "a receber" que não era empréstimo */
  renda: number
  /** ajustes do mês, já compensados, quando sobra pra mais: entrou, mas você não disse de onde */
  semOrigem: number
  /** renda + sem origem */
  entrou: number
  /** gastos, contas e compras (sem empréstimos) */
  gastos: number
  /** ajustes do mês, já compensados, quando sobra pra menos: saiu, mas você não disse com o quê */
  semCategoria: number
  /** saldo inicial negativo: o salário (ou o que foi lançado de antes) é maior do que o que tinha na conta quando voltou pro app,
   * então essa diferença saiu antes de você voltar pro app (sem ter sido lançada) */
  antesApp: number
  /** gastos + sem categoria + o que saiu antes de voltar pro app */
  saiu: number
  emprestou: number
  devolveram: number
  /** entrou − saiu (quanto o mês rendeu de verdade) */
  resultado: number
  /** ajustes pra mais e pra menos do mês, antes de um compensar o outro */
  ajMais: number
  ajMenos: number
  /** gastos por categoria (com "sem categoria" se tiver) */
  porCategoria: [string, number][]
  /** entradas por categoria (com "sem origem" se tiver) */
  entradasPorCategoria: [string, number][]
}

export function monthSummary(entries: Entry[]): MonthSummary {
  let renda = 0, ajMais = 0, ajMenos = 0, gastos = 0, emprestou = 0, devolveram = 0, antesApp = 0
  const byCat = new Map<string, number>()
  const inCat = new Map<string, number>()
  for (const e of entries) {
    if (isInitial(e)) {
      // saldo inicial pra mais é o que você já tinha (não é renda). pra menos não existe: ninguém começa o mês devendo pra conta.
      // é o salário que entrou e foi gasto antes de você lançar, então conta no "saiu"
      if (e.kind === 'gasto') antesApp += e.valor
      continue
    }
    // erro de digitação consertado: não entrou nem saiu dinheiro
    if (isCorrecao(e)) continue
    const o = e.origem
    if (o?.tipo === 'emprestimo') emprestou += e.valor
    else if (o?.tipo === 'receber' && (o.item?.emprestimo || o.devolucao)) devolveram += e.valor
    else if (o?.tipo === 'ajuste') {
      if (e.kind === 'entrada') ajMais += e.valor
      else ajMenos += e.valor
    } else if (e.kind === 'entrada') {
      renda += e.valor
      const k = norm(e.categoria) || 'extra'
      inCat.set(k, (inCat.get(k) ?? 0) + e.valor)
    } else {
      gastos += e.valor
      byCat.set(norm(e.categoria), (byCat.get(norm(e.categoria)) ?? 0) + e.valor)
    }
  }
  // ajustes do mesmo mês se compensam: ajustar pra 600 e depois pra 2000 (ou tirar o que emprestou e pôr de volta quando devolveram)
  // não é "saiu 600 e entrou 1400", é só +800 sem explicação. assim os vai-e-voltas não inflam o entrou e o saiu,
  // e a conta fecha: entrou − saiu = quanto o saldo mudou (fora os empréstimos).
  const semOrigem = Math.max(0, ajMais - ajMenos)
  const semCategoria = Math.max(0, ajMenos - ajMais)
  if (semCategoria > 0.005) byCat.set('sem categoria (ajuste)', semCategoria)
  if (antesApp > 0.005) byCat.set('antes de voltar pro app', round2(antesApp))
  if (semOrigem > 0.005) inCat.set('sem origem (ajuste)', semOrigem)
  const entrou = round2(renda + semOrigem)
  const saiu = round2(gastos + semCategoria + antesApp)
  return {
    renda: round2(renda),
    semOrigem: round2(semOrigem),
    entrou,
    gastos: round2(gastos),
    semCategoria: round2(semCategoria),
    antesApp: round2(antesApp),
    saiu,
    emprestou: round2(emprestou),
    devolveram: round2(devolveram),
    resultado: round2(entrou - saiu),
    ajMais: round2(ajMais),
    ajMenos: round2(ajMenos),
    porCategoria: [...byCat.entries()].map(([k, v]) => [k, round2(v)] as [string, number]).sort((a, b) => b[1] - a[1]),
    entradasPorCategoria: [...inCat.entries()].map(([k, v]) => [k, round2(v)] as [string, number]).sort((a, b) => b[1] - a[1]),
  }
}

/**
 * marcou "recebi": sai de "a receber" e vira entrada.
 * recebeu menos e o resto ainda vem (`restoVem`): o resto continua na lista.
 * salário que atrasou: entra como o salário do mês
 */
export function receiveMoney(f: FinanceState, id: string, valor: number, date: string, restoVem = false): FinanceState {
  const r = f.receivables.find((x) => x.id === id)
  if (!r) return f
  const resto = round2(r.valor - valor)
  const receivables = restoVem && resto > 0.005 ? f.receivables.map((x) => (x.id === id ? { ...x, valor: resto } : x)) : f.receivables.filter((x) => x.id !== id)
  if (r.salario) return addEntry({ ...f, receivables }, { kind: 'entrada', date, desc: r.desc, categoria: 'salário', valor, origem: { tipo: 'salario', item: r } })
  const emp = r.emprestimo
  return addEntry(
    { ...f, receivables },
    { kind: 'entrada', date, desc: emp ? `devolveu: ${r.desc}` : `recebido: ${r.desc}`, categoria: emp ? 'devolução' : 'a receber', valor, origem: { tipo: 'receber', item: r } },
  )
}

/* ---------------- configuração ---------------- */

/**
 * primeira vez: saldo de hoje + dia do pagamento + salário (opcional).
 * jaCaiu: o salário do próximo pagamento já caiu (dias antes) e está nesse saldo: o mês começa hoje e no dia não entra outro
 */
export function setupFinance(
  f: FinanceState,
  o: { saldo: number; dia: number; renda: number; today: string; jaCaiu?: boolean; salario?: number; antesDoApp?: number },
): FinanceState {
  const cycleStart = o.jaCaiu ? o.today : dateKey(cycleStartFor(parseKey(o.today), o.dia))
  let base: FinanceState = { ...f, renda: o.renda, diaPagamento: o.dia, cycleStart, inicio: o.today, saldoInicio: round2(o.saldo), antesDoApp: o.antesDoApp }
  // começando no meio do mês: o salário que já caiu entra no dia dele (já está no saldo, então o "em conta" não muda)
  if (o.salario && o.salario > 0 && cycleStart < o.today) {
    base = addEntry(base, { kind: 'entrada', date: cycleStart, desc: `salário de ${cycleLabel(cycleStart)}`, categoria: 'salário', valor: round2(o.salario), origem: { tipo: 'salario' } })
  }
  return encaixarInicio(base)
}

/** mudou o dia do pagamento: as duas datas possíveis pro próximo salário (o 1º dia novo depois de hoje e o do mês seguinte) */
export function nextPaydayOptions(dia: number, today: string): [string, string] {
  const a = dueOnOrAfter(dateKey(addDays(parseKey(today), 1)), dia)
  return [a, nextMonthDue(a, dia)]
}

/** pra qual das duas datas o app iria sozinho (o calculado pelo dia novo, se ainda não passou) */
export function defaultNextPayday(f: FinanceState, dia: number, today: string) {
  const opts = nextPaydayOptions(dia, today)
  if (!f.cycleStart) return opts[0]
  const calc = dia === f.diaPagamento ? currentEnd(f) : cycleEnd(f.cycleStart, dia)
  return opts.includes(calc) ? calc : opts[0]
}

/**
 * muda o dia do pagamento / o salário (o saldo não muda).
 * o mês atual continua começando onde começou (nada do que já foi lançado muda de mês);
 * `proximo`: quando cai o próximo salário (vira o fim do mês atual)
 */
export function changeConfig(f: FinanceState, dia: number, renda: number, proximo?: string): FinanceState {
  if (!f.cycleStart) return { ...f, diaPagamento: dia, renda }
  const calc = cycleEnd(f.cycleStart, dia)
  const fimMes = proximo && proximo > f.cycleStart && proximo !== calc ? proximo : undefined
  return { ...f, diaPagamento: dia, renda, fimMes }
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
  /** neste mês: renda + ajustes pra mais (sem empréstimos nem saldo inicial) */
  entradas: number
  /** neste mês: gastos + ajustes pra menos (sem empréstimos) */
  gastos: number
  resumo: MonthSummary
  aReceber: number
  /** ajustes deste mês que tiraram dinheiro sem dizer com o quê */
  semCategoria: number
}

/** só conta no limite o gasto "solto" (pagamento de conta e compra do mês já têm lugar próprio) */
const countsForLimit = (e: Entry) => e.kind === 'gasto' && !e.origem

export function calcFinance(f: FinanceState, today: string): FinanceCalc {
  const start = f.cycleStart || today
  const end = f.cycleStart ? currentEnd(f) : cycleEnd(start, f.diaPagamento)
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
  const resumo = monthSummary(cycleEntries)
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
    entradas: resumo.entrou,
    gastos: resumo.saiu,
    resumo,
    aReceber: round2(sum(f.receivables.map((r) => r.valor))),
    semCategoria: round2(sum(openAdjusts(f, start, end).map((e) => e.valor))),
  }
}

/* ---------------- previsão do próximo mês ---------------- */

export interface Previsao {
  /** quando cai o próximo salário (início do próximo mês) e quando ele acaba */
  de: string
  ate: string
  salario: number
  /** contas que vão vencer no próximo mês (as que repetem já contam com a parcela seguinte) */
  contas: ContaPrevista[]
  contasTotal: number
  limites: number
  compras: number
  /**
   * o que falta neste mês: o dinheiro em conta hoje (fora o guardado) não cobre as contas que vencem antes
   * do salário + o que falta dos limites e compras deste mês. esse buraco sai do próximo salário.
   */
  faltaAgora: number
  /** o que entra no buraco deste mês (pra mostrar de onde veio) */
  agora: { contas: ContaPrevista[]; contasTotal: number; limites: number; compras: number; emConta: number }
  /** contas deste mês (pagas ou não) que não voltam no mês que vem: as de uma vez só e as que estão na última parcela */
  naoVoltam: string[]
  /** salário − falta deste mês − contas */
  sobraContas: number
  /** salário − falta deste mês − contas − limites − compras (negativo = falta) */
  sobra: number
}

export interface ContaPrevista {
  nome: string
  vence: string
  valor: number
  /** como ela repete, em palavras: "todo mês", "parcela 2 de 3", "última parcela", "só uma vez" */
  tipo: string
}

/** a conta repete? (pra explicar na previsão) */
export function tipoDaConta(b: Bill): string {
  if (b.repete === 'mensal') return 'todo mês'
  if (b.repete === 'unica') return 'só uma vez'
  return b.parcelaAtual >= b.parcelas ? 'última parcela' : `parcela ${b.parcelaAtual} de ${b.parcelas}`
}
const naoVolta = (b: Bill) => b.repete === 'unica' || (b.repete === 'parcelada' && b.parcelaAtual >= b.parcelas)
const prevista = (b: Bill): ContaPrevista => ({ nome: billLabel(b), vence: b.vence, valor: b.valor, tipo: tipoDaConta(b) })

/** quanto deve sobrar do próximo salário depois das contas, limites e compras do mês que vem */
export function previsaoProximo(f: FinanceState, c: FinanceCalc): Previsao {
  const de = c.end
  const ate = cycleEnd(de, f.diaPagamento)
  const contas: Previsao['contas'] = []
  for (const b of f.bills) {
    let occ: Bill | null = b
    for (let i = 0; occ && occ.vence < ate && i < 24; i++) {
      if (occ.vence >= de) contas.push(prevista(occ))
      occ = advanceBill(occ)
    }
  }
  contas.sort((a, b) => a.vence.localeCompare(b.vence))
  const contasTotal = round2(sum(contas.map((x) => x.valor)))
  const limites = round2(sum(f.limits.map((l) => l.valor)))
  const compras = round2(sum(f.purchases.map((p) => p.valor)))
  const salario = round2(f.renda)
  // o mês de agora não fecha zerado: se o dinheiro de hoje não cobre o que ainda vence antes do salário, a diferença sai dele
  const faltaAgora = round2(Math.max(0, -c.livre))
  const agora = {
    contas: c.billsDue.map(prevista),
    contasTotal: c.billsDueTotal,
    limites: c.limitsReserved,
    compras: c.purchasesReserved,
    emConta: round2(c.emConta - c.guardado),
  }
  const sobraContas = round2(salario - faltaAgora - contasTotal)
  // o que é deste mês e não volta: pagas (a conta ficou guardada no pagamento) e as que ainda faltam pagar
  const pagas = c.paid.flatMap((e) => (e.origem?.tipo === 'conta' && e.origem.bill ? [e.origem.bill] : []))
  const naoVoltam = [...new Set([...pagas, ...c.billsDue].filter(naoVolta).map((b) => b.nome))]
  return { de, ate, salario, contas, contasTotal, limites, compras, faltaAgora, agora, naoVoltam, sobraContas, sobra: round2(sobraContas - limites - compras) }
}

/* ---------------- como está indo: ritmo de gasto do dia a dia ---------------- */

export interface Tendencia {
  diasPassados: number
  /** dias até o próximo salário (contando hoje) */
  diasFaltam: number
  /** gasto do dia a dia até agora (sem contas e compras do mês, que já estão no cofre) */
  gastoTotal: number
  /** média por dia */
  porDia: number
  /** o que tem pro dia a dia até o salário (saldo livre + o que falta dos limites) */
  disponivel: number
  /** dia em que o dinheiro acaba nesse ritmo (null = dá até o salário) */
  acabaEm: string | null
  /** quanto dá pra gastar por dia pra chegar até o salário */
  porDiaPraChegar: number
  /** se der até o salário: quanto deve sobrar */
  sobraPrevista: number
  /** onde mais foi: as maiores categorias e quanto foi nelas no mesmo ponto do mês passado (null = sem mês passado) */
  top: { cat: string; valor: number; antes: number | null }[]
}

/** gasto do dia a dia: gasto solto ou ajuste pra menos sem dizer com o quê (conta paga e compra do mês não entram) */
const diaADia = (e: Entry) => e.kind === 'gasto' && (!e.origem || isOpenAdjust(e))
const catDiaADia = (e: Entry) => (e.origem?.tipo === 'ajuste' ? 'sem categoria' : norm(e.categoria) || 'outros')
const diasEntre = (a: string, b: string) => Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 86_400_000)

export function tendencia(f: FinanceState, c: FinanceCalc, today: string): Tendencia | null {
  // começou no meio do mês: conta só a partir do dia em que voltou pro app
  const de = f.inicio && f.inicio > c.start ? f.inicio : c.start
  if (today < de || today >= c.end) return null
  const diasPassados = diasEntre(de, today) + 1
  const diasFaltam = Math.max(1, diasEntre(today, c.end))
  const doMes = f.entries.filter((e) => e.date >= de && e.date <= today && diaADia(e))
  const gastoTotal = round2(sum(doMes.map((e) => e.valor)))
  if (diasPassados < 2 || gastoTotal <= 0) return null
  const porDia = round2(gastoTotal / diasPassados)
  const disponivel = round2(c.livre + c.limitsReserved)
  const dura = disponivel <= 0 ? 0 : Math.floor(disponivel / porDia)
  const acabaEm = dura < diasFaltam ? dateKey(addDays(parseKey(today), dura)) : null
  // mesmo ponto do mês passado: os mesmos tantos dias desde o começo dele
  const prevStart = prevCycleStart(c.start, f.diaPagamento)
  const prevAte = dateKey(addDays(parseKey(prevStart), diasEntre(c.start, today)))
  const doPassado = f.entries.filter((e) => e.date >= prevStart && e.date <= prevAte && e.date < c.start && diaADia(e))
  const temPassado = f.entries.some((e) => e.date >= prevStart && e.date < c.start && !isInitial(e))
  const por = new Map<string, number>()
  for (const e of doMes) por.set(catDiaADia(e), (por.get(catDiaADia(e)) ?? 0) + e.valor)
  const top = [...por.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([cat, valor]) => ({ cat, valor: round2(valor), antes: temPassado ? round2(sum(doPassado.filter((e) => catDiaADia(e) === cat).map((e) => e.valor))) : null }))
  return {
    diasPassados,
    diasFaltam,
    gastoTotal,
    porDia,
    disponivel,
    acabaEm,
    porDiaPraChegar: round2(Math.max(0, disponivel) / diasFaltam),
    sobraPrevista: round2(disponivel - porDia * diasFaltam),
    top,
  }
}

/**
 * Virada do mês financeiro (no dia do pagamento):
 * - o saldo livre que sobrou vai pras sobras guardadas (contas atrasadas continuam reservadas)
 * - limites e compras do mês recomeçam sozinhos (são contados por mês)
 * - o salário entra sozinho e banca o cofre do mês novo (se vier diferente, é só editar no extrato)
 */
export function closeCycle(f: FinanceState, start: string): FinanceState {
  const guardado = sum(f.leftovers.filter((l) => !l.resgatado).map((l) => l.valor))
  const overdue = sum(f.bills.filter((b) => b.vence < start).map((b) => b.valor))
  // só o que entrou/saiu ATÉ a véspera é do mês que acabou (o salário e os gastos do dia da virada já são do mês novo)
  const ateVespera = round2(sum(f.entries.filter((e) => e.date < start).map(signedValue)))
  const sobra = round2(ateVespera - overdue - guardado)
  const ate = dateKey(addDays(parseKey(start), -1))
  const leftovers: Leftover[] =
    sobra > 0.005 && f.cycleStart
      ? [{ id: uid(), ciclo: cycleLabel(f.cycleStart), valor: sobra, resgatado: false, de: f.cycleStart, ate }, ...f.leftovers]
      : f.leftovers
  // o fim escolhido à mão (ao mudar o dia do pagamento) era só pro mês que acabou
  return { ...f, cycleStart: start, leftovers, dismissed: [], fimMes: undefined, virada: undefined }
}

/** a sobra que a virada acabou de guardar (0 se o mês não deixou sobra) */
const newLeftover = (before: FinanceState, after: FinanceState) => (after.leftovers.length > before.leftovers.length ? after.leftovers[0] : undefined)

/* ---------------- salário: no dia, antes ou depois ---------------- */

/** o salário pode cair até 10 dias antes do dia do pagamento: aí o mês novo já começa no dia em que ele caiu */
export const SALARIO_ANTES_DIAS = 10

/** é um lançamento de salário? (o automático, ou um "recebi" do tipo salário) */
export const isSalary = (e: Entry) => e.kind === 'entrada' && (e.origem?.tipo === 'salario' || (!e.origem && norm(e.categoria) === 'salário'))

/** primeiro dia da janela em que um salário que cai é o do mês que vem (até 10 dias antes do pagamento) */
export const salaryWindowStart = (payday: string) => dateKey(addDays(parseKey(payday), -SALARIO_ANTES_DIAS))

/**
 * Virada automática no dia do pagamento (`nominal`).
 * Se o salário já tinha caído nos dias antes (lançado como "recebi" do tipo salário), o mês novo começa no dia dele
 * e não entra outro. Senão, o salário do cadastro entra sozinho no dia do pagamento.
 */
export function turnMonth(f: FinanceState, nominal: string): FinanceState {
  const from = salaryWindowStart(nominal)
  const early = f.entries
    .filter((e) => e.date >= from && e.date < nominal && e.date >= f.cycleStart)
    .filter((e) => isSalary(e) || (e.kind === 'entrada' && !e.origem && /sal[aá]rio/i.test(e.desc)))
    .sort((a, b) => a.date.localeCompare(b.date))[0]
  if (early) {
    const next = closeCycle(f, early.date)
    const left = newLeftover(f, next)
    const origem: EntryOrigin = { tipo: 'salario', reabre: { cycleStart: f.cycleStart, leftover: left?.id } }
    return {
      ...next,
      virada: { em: early.date, sobra: left?.valor ?? 0, antes: true },
      entries: next.entries.map((e) => (e.id === early.id ? { ...e, categoria: 'salário', origem } : e)),
    }
  }
  const next = closeCycle(f, nominal)
  const sobra = newLeftover(f, next)?.valor ?? 0
  const jaEntrou = f.entries.some((e) => e.origem?.tipo === 'salario' && e.date === nominal)
  if (f.renda <= 0 || jaEntrou) return { ...next, virada: { em: nominal, sobra } }
  const id = uid()
  return addEntry(
    { ...next, virada: { em: nominal, salario: id, sobra } },
    { id, kind: 'entrada', date: nominal, desc: `salário de ${cycleLabel(nominal)}`, categoria: 'salário', valor: f.renda, origem: { tipo: 'salario' } },
  )
}

/** vira todos os meses que já começaram (o app pode ter ficado dias ou meses sem abrir: cada salário entra no seu dia) */
export function turnDue(f: FinanceState, today: string): FinanceState {
  let g = f
  for (let i = 0; i < 36 && g.cycleStart; i++) {
    const payday = currentEnd(g)
    if (payday > today) break
    g = turnMonth(g, payday)
  }
  return g
}

/** o salário que entrou sozinho ainda não caiu: sai do extrato e fica em "a receber" até cair */
export function salaryNotYet(f: FinanceState, id: string): FinanceState {
  const e = f.entries.find((x) => x.id === id)
  if (!e) return f
  const r: Receivable = { id: uid(), desc: e.desc, valor: e.valor, salario: true }
  return { ...f, virada: undefined, entries: f.entries.filter((x) => x.id !== id), receivables: [r, ...f.receivables] }
}

/** o que acontece ao lançar um salário que caiu em `date` (o app mostra antes de salvar) */
export type SalaryPlan =
  | { modo: 'abre'; payday: string } // caiu antes do dia: começa o mês novo agora
  | { modo: 'corrige'; entry: Entry } // o mês atual já tem salário: corrige valor/data dele
  | { modo: 'soma' } // mês sem salário ainda (atrasou, ou renda variável): só entra

export function salaryPlan(f: FinanceState, date: string): SalaryPlan {
  const end = currentEnd(f)
  // o pagamento a que esse salário pertence: o fim do mês atual (caiu nos 10 dias antes dele) ou o dia de pagamento seguinte
  const payday = date < end && date >= salaryWindowStart(end) ? end : dueOnOrAfter(date, f.diaPagamento)
  if (date > f.cycleStart && payday > f.cycleStart && date <= payday && date >= salaryWindowStart(payday)) return { modo: 'abre', payday }
  const atual = f.entries.find((e) => e.origem?.tipo === 'salario' && e.date >= f.cycleStart && e.date < end)
  return atual ? { modo: 'corrige', entry: atual } : { modo: 'soma' }
}

/** lança (ou corrige) o salário que caiu em `date`. devolve o estado novo e o id do lançamento */
export function receiveSalary(f: FinanceState, valor: number, date: string, desc = '', id = uid()): { fin: FinanceState; id: string } {
  const plan = salaryPlan(f, date)
  if (plan.modo === 'corrige') {
    return { fin: { ...f, entries: f.entries.map((e) => (e.id === plan.entry.id ? { ...e, valor, date } : e)) }, id: plan.entry.id }
  }
  if (plan.modo === 'abre') {
    const next = closeCycle(f, date)
    const leftover = next.leftovers.length > f.leftovers.length ? next.leftovers[0].id : undefined
    const fin = addEntry(next, {
      id,
      kind: 'entrada',
      date,
      desc: desc.trim() || `salário de ${cycleLabel(plan.payday)}`,
      categoria: 'salário',
      valor,
      origem: { tipo: 'salario', reabre: { cycleStart: f.cycleStart, leftover } },
    })
    return { fin, id }
  }
  const fin = addEntry(f, { id, kind: 'entrada', date, desc: desc.trim() || `salário de ${cycleLabel(f.cycleStart)}`, categoria: 'salário', valor, origem: { tipo: 'salario' } })
  return { fin, id }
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
 * Conserto (roda ao abrir, só age uma vez): a versão anterior lançava o salário automático no dia do pagamento
 * mesmo quando ele já tinha caído uns dias antes e sido lançado à mão ("salário"). Aí o dinheiro contava 2x.
 * Junta os dois: fica o que caiu antes, o mês começa no dia dele e a sobra do mês anterior é recalculada.
 */
function repairEarlySalary(f: FinanceState): FinanceState {
  const start = f.cycleStart
  if (!start || f.renda <= 0) return f
  const auto = f.entries.find((e) => e.origem?.tipo === 'salario' && !e.origem.reabre && e.date === start && Math.abs(e.valor - f.renda) < 0.01)
  if (!auto) return f
  const from = salaryWindowStart(start)
  const early = f.entries.find(
    (e) => e.kind === 'entrada' && !e.origem && e.date >= from && e.date < start && (norm(e.categoria) === 'salário' || /sal[aá]rio/i.test(e.desc)),
  )
  if (!early) return f
  const prev = prevCycleStart(start, f.diaPagamento)
  const left = f.leftovers.find((l) => !l.resgatado && l.ciclo === cycleLabel(prev))
  const outras = sum(f.leftovers.filter((l) => !l.resgatado && l !== left).map((l) => l.valor))
  const entries = f.entries.filter((e) => e.id !== auto.id)
  const ateVespera = round2(sum(entries.filter((e) => e.date < early.date).map(signedValue)))
  const overdue = sum(f.bills.filter((b) => b.vence < early.date).map((b) => b.valor))
  const sobra = round2(ateVespera - overdue - outras)
  const fica = !!left && sobra > 0.005
  const leftovers = left ? (fica ? f.leftovers.map((l) => (l === left ? { ...l, valor: sobra } : l)) : f.leftovers.filter((l) => l !== left)) : f.leftovers
  const origem: EntryOrigin = { tipo: 'salario', reabre: { cycleStart: prev, leftover: fica ? left?.id : undefined } }
  return { ...f, cycleStart: early.date, leftovers, entries: entries.map((e) => (e.id === early.id ? { ...e, categoria: 'salário', origem } : e)) }
}

/**
 * Converte as finanças da versão anterior (salário somado no dia 1, contas só com "dia")
 * sem mudar o "em conta" que aparecia antes. IDs fixos: rodar 2x dá o mesmo resultado.
 * Dados já na versão atual só passam pelos consertos (que não fazem nada se não precisar).
 */
export function migrateFinance(raw: unknown, today: string): FinanceState {
  if (isFinanceV2(raw)) return encaixarInicio(repairEarlySalary(raw))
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
