/* ============================================================
   ~/casa > tarefas: tarefas domésticas divididas com quem mora junto.
   cada tarefa tem: o que fazer, pra quem (você, alguém da casa ou qualquer um), o dia de fazer,
   até quando dá (prazo) e, se quiser, de quanto em quanto tempo repete (e se reveza entre as pessoas).
   salvo em localStorage jos2:tarefasCasa
   ============================================================ */
import { addDays, dateKey, parseKey, uid } from './lib'

export interface Pessoa {
  id: string
  nome: string
  /** índice em CORES_PESSOA */
  cor: number
}

export type Repete = 'diaria' | 'semanal' | 'quinzenal' | 'mensal'

export interface TarefaCasa {
  id: string
  titulo: string
  /** 'eu', o id de uma pessoa, ou '' = qualquer um (a primeira de `quemVarios`, pras versões antigas) */
  quem: string
  /** várias pessoas juntas (ex.: eu e mo). vazio = qualquer um */
  quemVarios?: string[]
  /** dia de fazer (YYYY-MM-DD) */
  dia: string
  /** até quando dá pra fazer (YYYY-MM-DD). sem prazo = o próprio dia */
  prazo?: string
  repete?: Repete
  /** repetindo: na próxima vez vai pra próxima pessoa da casa */
  reveza?: boolean
  /** dia em que foi feita (só as que não repetem ficam com isso: as que repetem pulam pra próxima vez) */
  feita?: string
  feitaPor?: string
}

export interface FeitaCasa {
  id: string
  titulo: string
  por: string
  em: string
}

export interface CasaTarefas {
  v: 1
  pessoas: Pessoa[]
  tarefas: TarefaCasa[]
  /** o que foi feito (as últimas 200): mostra quem fez o quê */
  feitas: FeitaCasa[]
}

export const defaultTarefasCasa = (): CasaTarefas => ({ v: 1, pessoas: [], tarefas: [], feitas: [] })

/** cores das pessoas (chip com a inicial) */
export const CORES_PESSOA = ['#F4628A', '#5EB6F2', '#6CC46A', '#F2A93B', '#A98BEB', '#3FC1B0']

export const REPETE: { id: Repete; label: string; dias: number }[] = [
  { id: 'diaria', label: 'todo dia', dias: 1 },
  { id: 'semanal', label: 'toda semana', dias: 7 },
  { id: 'quinzenal', label: 'a cada 15 dias', dias: 15 },
  { id: 'mensal', label: 'todo mês', dias: 30 },
]

/** dado guardado com defeito (outra versão, outro aparelho) → conserta sem perder nada */
export function fixTarefasCasa(raw: unknown): CasaTarefas {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<CasaTarefas>
  const data = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined)
  return {
    v: 1,
    pessoas: Array.isArray(o.pessoas) ? o.pessoas.filter((p) => p && p.id && p.nome).map((p, i) => ({ id: p.id, nome: String(p.nome), cor: Number.isInteger(p.cor) ? p.cor : i % CORES_PESSOA.length })) : [],
    tarefas: Array.isArray(o.tarefas)
      ? o.tarefas
          .filter((t) => t && t.id && t.titulo)
          .map((t) => ({
            id: t.id,
            titulo: String(t.titulo),
            quem: typeof t.quem === 'string' ? t.quem : '',
            quemVarios: Array.isArray(t.quemVarios) && t.quemVarios.length ? t.quemVarios.filter((q) => typeof q === 'string') : undefined,
            dia: data(t.dia) ?? dateKey(new Date()),
            prazo: data(t.prazo),
            repete: REPETE.some((r) => r.id === t.repete) ? t.repete : undefined,
            reveza: t.reveza || undefined,
            feita: data(t.feita),
            feitaPor: t.feitaPor,
          }))
      : [],
    feitas: Array.isArray(o.feitas) ? o.feitas.filter((f) => f && f.id && f.em).slice(0, 200) : [],
  }
}

/** quem faz a tarefa (uma ou várias pessoas; vazio = qualquer um) */
export const quemDa = (t: Pick<TarefaCasa, 'quem' | 'quemVarios'>): string[] => (t.quemVarios?.length ? t.quemVarios : t.quem ? [t.quem] : [])

/** os nomes de quem faz: "jenny", "jenny e mo", "qualquer um" */
export function nomesDa(c: CasaTarefas, t: Pick<TarefaCasa, 'quem' | 'quemVarios'>, eu: string) {
  const q = quemDa(t)
  if (!q.length) return 'qualquer um'
  const n = q.map((x) => nomeQuem(c, x, eu))
  return n.length === 1 ? n[0] : `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}`
}

/** o nome de quem faz ('eu' = o nome do perfil) */
export function nomeQuem(c: CasaTarefas, quem: string, eu: string) {
  if (quem === 'eu') return eu || 'eu'
  if (!quem) return 'qualquer um'
  return c.pessoas.find((p) => p.id === quem)?.nome ?? 'alguém'
}

/** cor de quem faz */
export function corQuem(c: CasaTarefas, quem: string) {
  if (quem === 'eu') return '#8E6CC0'
  const p = c.pessoas.find((x) => x.id === quem)
  return p ? CORES_PESSOA[p.cor % CORES_PESSOA.length] : '#9A8FA8'
}

const somaDias = (k: string, n: number) => dateKey(addDays(parseKey(k), n))
const entre = (a: string, b: string) => Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 86_400_000)

/** o fim de quando dá pra fazer */
export const limite = (t: TarefaCasa) => (t.prazo && t.prazo > t.dia ? t.prazo : t.dia)

/** pra fazer no dia `hoje` (inclui as atrasadas) */
export const pendente = (t: TarefaCasa, hoje: string) => !t.feita && t.dia <= hoje
export const atrasada = (t: TarefaCasa, hoje: string) => !t.feita && limite(t) < hoje

/** "até sex 26/12", "prazo hoje", "atrasada 2 dias" */
export function textoPrazoTarefa(t: TarefaCasa, hoje: string) {
  const fim = limite(t)
  const n = entre(hoje, fim)
  if (n < 0) return n === -1 ? 'atrasada desde ontem' : `atrasada ${-n} dias`
  if (n === 0) return t.prazo && t.prazo > t.dia ? 'prazo hoje' : 'hoje'
  if (n === 1) return 'até amanhã'
  return `até ${fim.slice(8)}/${fim.slice(5, 7)}`
}

/** a próxima pessoa da casa (pra revezar): eu → pessoas em ordem → eu */
function proximaPessoa(c: CasaTarefas, quem: string) {
  const roda = ['eu', ...c.pessoas.map((p) => p.id)]
  const i = roda.indexOf(quem)
  return roda[(i + 1) % roda.length]
}

/**
 * marcou como feita: guarda quem fez. se repete, a tarefa pula pra próxima vez (prazo junto)
 * e, se reveza, já fica pra próxima pessoa
 */
export function marcarFeita(c: CasaTarefas, id: string, hoje: string, por: string): CasaTarefas {
  const t = c.tarefas.find((x) => x.id === id)
  if (!t) return c
  const feitas = [{ id: uid(), titulo: t.titulo, por: por || quemDa(t)[0] || 'eu', em: hoje }, ...c.feitas].slice(0, 200)
  if (!t.repete) return { ...c, feitas, tarefas: c.tarefas.map((x) => (x.id === id ? { ...x, feita: hoje, feitaPor: por || x.quem || 'eu' } : x)) }
  const passo = REPETE.find((r) => r.id === t.repete)?.dias ?? 7
  // a próxima vez conta a partir do dia marcado (se atrasou muito, não acumula várias de uma vez)
  let dia = t.dia
  while (dia <= hoje) dia = t.repete === 'mensal' ? dateKey(new Date(parseKey(dia).getFullYear(), parseKey(dia).getMonth() + 1, parseKey(dia).getDate())) : somaDias(dia, passo)
  const folga = t.prazo ? entre(t.dia, t.prazo) : 0
  // revezar só faz sentido com uma pessoa por vez
  const revezar = t.reveza && quemDa(t).length === 1
  const proxQuem = revezar ? proximaPessoa(c, quemDa(t)[0]) : t.quem
  const prox: TarefaCasa = { ...t, dia, prazo: folga > 0 ? somaDias(dia, folga) : undefined, quem: proxQuem, quemVarios: revezar ? undefined : t.quemVarios, feita: undefined, feitaPor: undefined }
  return { ...c, feitas, tarefas: c.tarefas.map((x) => (x.id === id ? prox : x)) }
}

/** desfaz o "feita" de uma tarefa que não repete (e tira do histórico o registro daquele dia) */
export function desmarcar(c: CasaTarefas, id: string): CasaTarefas {
  const t = c.tarefas.find((y) => y.id === id)
  if (!t?.feita) return c
  const i = c.feitas.findIndex((f) => f.titulo === t.titulo && f.em === t.feita)
  return {
    ...c,
    tarefas: c.tarefas.map((y) => (y.id === id ? { ...y, feita: undefined, feitaPor: undefined } : y)),
    feitas: i < 0 ? c.feitas : c.feitas.filter((_, k) => k !== i),
  }
}

/** as feitas que não repetem somem da lista depois de 3 dias (ficam no histórico) */
export const limparFeitas = (c: CasaTarefas, hoje: string): CasaTarefas => {
  const corte = somaDias(hoje, -3)
  const tarefas = c.tarefas.filter((t) => !t.feita || t.feita > corte)
  return tarefas.length === c.tarefas.length ? c : { ...c, tarefas }
}

/** quantas cada um fez nos últimos 7 dias */
export function placarSemana(c: CasaTarefas, hoje: string): [string, number][] {
  const desde = somaDias(hoje, -6)
  const conta = new Map<string, number>()
  for (const f of c.feitas) if (f.em >= desde && f.em <= hoje) conta.set(f.por, (conta.get(f.por) ?? 0) + 1)
  return [...conta.entries()].sort((a, b) => b[1] - a[1])
}

export const novaTarefa = (o: Omit<TarefaCasa, 'id'>): TarefaCasa => ({ ...o, id: uid() })
