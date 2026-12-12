import { uid } from './lib'

/* ============================================================
   ~/erva: estoque em gramas. compras somam, cada beck tira "porBeck" gramas.
   "pesei o que sobrou" zera a conta no valor da balança e ensina ao app quanto vai num beck de verdade.
   o ritmo (gramas por dia nos últimos 14 dias) diz quando deve acabar.
   ============================================================ */

export interface ErvaCompra {
  id: string
  /** YYYY-MM-DD */
  date: string
  /** ordem real dos registros (ms) */
  em: number
  gramas: number
  valor: number
  /** gasto lançado nas finanças junto (apagar a compra apaga ele) */
  entryId?: string
}
export interface ErvaBeck {
  id: string
  date: string
  em: number
  gramas: number
}
/** pesei o que sobrou: o estoque passa a ser esse valor */
export interface ErvaPesagem {
  id: string
  date: string
  em: number
  gramas: number
}
export interface ErvaData {
  v: 1
  /** quanto vai num beck (g) */
  porBeck: number
  compras: ErvaCompra[]
  becks: ErvaBeck[]
  pesagens: ErvaPesagem[]
  /** avisar na home quando faltar esse tanto de dias */
  avisoDias: number
}

export const defaultErva: ErvaData = { v: 1, porBeck: 3, compras: [], becks: [], pesagens: [], avisoDias: 3 }
export const fixErva = (d: Partial<ErvaData> | null | undefined): ErvaData => ({ ...defaultErva, ...(d ?? {}) })

/** dias da semana não importam: tudo em dias corridos */
const DIA = 86400000
const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DIA)
export const somaDias = (d: string, n: number) => new Date(Date.parse(d) + n * DIA).toISOString().slice(0, 10)
const r1 = (v: number) => Math.round(v * 100) / 100

export const ultimaPesagem = (d: ErvaData) => [...d.pesagens].sort((a, b) => b.em - a.em)[0] ?? null

/** quanto tem agora (g): a última pesagem + compras depois dela − becks depois dela */
export function estoque(d: ErvaData): number {
  const p = ultimaPesagem(d)
  const desde = p?.em ?? -Infinity
  const entrou = d.compras.filter((c) => c.em > desde).reduce((t, c) => t + c.gramas, 0)
  const saiu = d.becks.filter((b) => b.em > desde).reduce((t, b) => t + b.gramas, 0)
  return Math.max(0, r1((p?.gramas ?? 0) + entrou - saiu))
}

export interface Ritmo {
  /** gramas por dia */
  gDia: number
  becksDia: number
  /** quantos dias a conta olhou */
  janela: number
}
/** o consumo dos últimos 14 dias (ou desde o primeiro beck, se faz menos tempo) */
export function ritmo(d: ErvaData, hoje: string): Ritmo {
  const primeiro = d.becks.reduce((m, b) => (b.date < m ? b.date : m), hoje)
  const janela = Math.max(1, Math.min(14, diasEntre(primeiro, hoje) + 1))
  const desde = somaDias(hoje, -(janela - 1))
  const recentes = d.becks.filter((b) => b.date >= desde && b.date <= hoje)
  return { gDia: recentes.reduce((t, b) => t + b.gramas, 0) / janela, becksDia: recentes.length / janela, janela }
}

/** quando deve acabar, no ritmo de agora (null = sem ritmo ainda) */
export function previsao(d: ErvaData, hoje: string): { dias: number; data: string } | null {
  const r = ritmo(d, hoje)
  const tem = estoque(d)
  if (r.gDia <= 0 || d.becks.length < 2) return null
  const dias = Math.floor(tem / r.gDia)
  return { dias, data: somaDias(hoje, dias) }
}

/* ---------------- mudanças ---------------- */

export const fumar = (d: ErvaData, hoje: string, gramas = d.porBeck): ErvaData => ({
  ...d,
  becks: [...d.becks, { id: uid(), date: hoje, em: Date.now(), gramas: r1(gramas) }],
})

export const comprar = (d: ErvaData, c: Omit<ErvaCompra, 'id' | 'em'>): ErvaData => ({
  ...d,
  compras: [...d.compras, { ...c, id: uid(), em: Date.now() }],
})

/**
 * pesei o que sobrou. se teve becks desde a referência (a pesagem anterior ou a primeira compra),
 * dá pra descobrir quanto vai num beck de verdade: (o que tinha + o que comprou − o que sobrou) ÷ becks
 */
export function pesar(d: ErvaData, hoje: string, gramas: number): { d: ErvaData; sugestao: number | null } {
  const ref = ultimaPesagem(d)
  const desde = ref?.em ?? -Infinity
  const tinha = ref?.gramas ?? 0
  const comprou = d.compras.filter((c) => c.em > desde).reduce((t, c) => t + c.gramas, 0)
  const becks = d.becks.filter((b) => b.em > desde)
  const fumou = tinha + comprou - gramas
  const sugestao = becks.length >= 3 && fumou > 0 ? Math.min(10, Math.max(0.05, r1(fumou / becks.length))) : null
  return { d: { ...d, pesagens: [...d.pesagens, { id: uid(), date: hoje, em: Date.now(), gramas: r1(gramas) }] }, sugestao }
}

/* ---------------- mês a mês ---------------- */

export interface MesErva {
  /** YYYY-MM */
  mes: string
  gasto: number
  comprou: number
  becks: number
  fumou: number
}
export function porMes(d: ErvaData, hoje: string, n = 6): MesErva[] {
  const [a, m] = hoje.split('-').map(Number)
  const out: MesErva[] = []
  for (let i = n - 1; i >= 0; i--) {
    const dt = new Date(a, m - 1 - i, 1)
    const mes = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`
    const cs = d.compras.filter((c) => c.date.startsWith(mes))
    const bs = d.becks.filter((b) => b.date.startsWith(mes))
    out.push({
      mes,
      gasto: r1(cs.reduce((t, c) => t + c.valor, 0)),
      comprou: r1(cs.reduce((t, c) => t + c.gramas, 0)),
      becks: bs.length,
      fumou: r1(bs.reduce((t, b) => t + b.gramas, 0)),
    })
  }
  return out
}

/** preço médio do grama (todas as compras com valor) */
export function precoGrama(d: ErvaData): number | null {
  const cs = d.compras.filter((c) => c.valor > 0 && c.gramas > 0)
  const g = cs.reduce((t, c) => t + c.gramas, 0)
  return g > 0 ? cs.reduce((t, c) => t + c.valor, 0) / g : null
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export const nomeMes = (mes: string) => MESES[Number(mes.slice(5, 7)) - 1]

/** gramas com vírgula: 2,5 g */
export const gramas = (v: number) => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} g`
