import type { FinanceState, PantryData, PetsData, View } from './types'
import type { ErvaData } from './erva'
import { type Lista, contagem, diasPara, listaAberta } from './listas'
import { type CasaTarefas, limite, nomeQuem } from './tarefasCasa'
import { addDays, dateKey, parseKey, shortDate } from './lib'
import { casaQuando, lembretesCasa, sugestoesMercado } from './casa'
import { estoque, gramas, previsao } from './erva'
import { billLabel, calcFinance, currentEnd, tendencia } from './finance'

/* ============================================================
   lembretes: tudo o que o app acha que vale avisar num dia.
   aparece no card "lembretes" do ~/ e entra nas notificações (src/avisos.ts).
   - contas vencendo ou atrasadas, o salário chegando, o dinheiro acabando antes do salário
   - pets: vacina/remédio vencendo, ração ou areia acabando
   - erva acabando, despensa com coisa acabando
   as tarefas e a rotina do dia ficam no to-do do ~/ (não repetem aqui), mas entram nas notificações.
   ============================================================ */

export interface Lembrete {
  id: string
  texto: string
  /** dias até a data (negativo = passou): ordena do mais urgente pro menos */
  dias: number
  /** salmão = passou da hora / quase no fim; neon = chegando */
  tom: 'salmao' | 'neon'
  etiqueta: string
  tela: View
  /** aba que a tela abre (despensa e pets) */
  aba?: string
}

export interface DadosLembretes {
  fin: FinanceState | null
  despensa: PantryData
  /** null = ~/pets desligado */
  pets: PetsData | null
  /** null = ~/erva desligada */
  erva: ErvaData | null
  /** ~/listas (as com prazo) */
  listas?: Lista[]
  /** ~/casa > tarefas e o nome de quem usa o app (pra "eu") */
  tarefasCasa?: CasaTarefas
  eu?: string
}

const quandoTxt = (n: number) => (n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`)
const entre = (a: string, b: string) => Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 86_400_000)

/**
 * os lembretes de um dia. `hoje`: o dia de verdade (algumas coisas só dá pra saber pra hoje,
 * como a despensa e o ritmo de gasto); pros dias seguintes o app faz a conta com as datas.
 */
export function lembretesDoDia(d: DadosLembretes, dia: string, hoje: string): Lembrete[] {
  const out: Lembrete[] = []
  const ehHoje = dia === hoje

  // finanças: contas e salário
  const f = d.fin
  if (f && f.cycleStart) {
    for (const b of f.bills) {
      const n = entre(dia, b.vence)
      if (n < 0) out.push({ id: `conta-${b.id}`, texto: `${billLabel(b)} venceu ${shortDate(b.vence)} e não foi paga`, dias: n, tom: 'salmao', etiqueta: 'conta', tela: 'financas' })
      else if (n <= 3) out.push({ id: `conta-${b.id}`, texto: `${billLabel(b)} vence ${quandoTxt(n)}`, dias: n, tom: n <= 1 ? 'salmao' : 'neon', etiqueta: 'conta', tela: 'financas' })
    }
    if (f.renda > 0) {
      const n = entre(dia, currentEnd(f))
      if (n >= 0 && n <= 3) out.push({ id: 'salario', texto: n === 0 ? 'hoje cai o salário ♥' : `o salário cai ${quandoTxt(n)}`, dias: n, tom: 'neon', etiqueta: 'salário', tela: 'financas' })
    }
    if (ehHoje) {
      const c = calcFinance(f, hoje)
      const t = tendencia(f, c, hoje)
      if (t?.acabaEm) {
        const antes = entre(t.acabaEm, c.end)
        out.push({
          id: 'ritmo',
          texto:
            t.disponivel <= 0
              ? `o dinheiro livre acabou e faltam ${t.diasFaltam} dias pro salário: segura os gastos`
              : `nesse ritmo o dinheiro acaba dia ${shortDate(t.acabaEm)}${antes > 0 ? `, ${antes} dias antes do salário` : ''}. dá pra gastar até R$ ${Math.floor(t.porDiaPraChegar)} por dia`,
          dias: entre(hoje, t.acabaEm),
          tom: 'salmao',
          etiqueta: 'dinheiro',
          tela: 'financas',
        })
      }
    }
  }

  // pets: cuidados e ração/areia
  if (d.pets) for (const l of lembretesCasa(d.despensa, d.pets, dia)) out.push({ ...l, id: `pets-${l.id}` })

  // erva: acabou ou acaba dentro do aviso (a conta é de hoje: nos dias seguintes vai diminuindo)
  const e = d.erva
  if (e) {
    const tem = estoque(e)
    const prev = previsao(e, hoje)
    const n = prev ? prev.dias - entre(hoje, dia) : null
    if (ehHoje && e.compras.length && tem <= 0) out.push({ id: 'erva', texto: 'a erva acabou', dias: -1, tom: 'salmao', etiqueta: 'erva', tela: 'erva' })
    else if (n != null && n >= 0 && n <= e.avisoDias)
      out.push({ id: 'erva', texto: `erva acaba ${n === 0 ? 'hoje' : casaQuando(n)}${ehHoje ? ` (${gramas(tem)})` : ''}`, dias: n, tom: n <= 1 ? 'salmao' : 'neon', etiqueta: 'erva', tela: 'erva' })
  }

  // despensa: o que acabou ou está acabando e ainda não está na lista do mercado
  if (ehHoje) {
    const acab = sugestoesMercado(d.despensa, dia).filter((s) => s.peso <= 1)
    if (acab.length) {
      const nomes = acab.slice(0, 3).map((s) => s.nome).join(', ')
      out.push({
        id: 'despensa',
        texto: `${acab.length === 1 ? 'acabando' : `${acab.length} coisas acabando`}: ${nomes}${acab.length > 3 ? '...' : ''} (põe na lista?)`,
        dias: 0,
        tom: acab.some((s) => s.peso === 0) ? 'salmao' : 'neon',
        etiqueta: 'despensa',
        tela: 'despensa',
        aba: 'lista',
      })
    }
  }

  // listas com prazo: 1 semana, 3 dias, 1 dia antes e no dia; passou e ainda tem coisa: avisa no ~/ (hoje)
  for (const l of d.listas ?? []) {
    if (!l.prazo || !listaAberta(l)) continue
    const n = diasPara(l.prazo, dia)
    const ct = contagem(l.itens)
    const falta = l.check && ct.total ? ` (faltam ${ct.total - ct.feitos} de ${ct.total})` : ''
    if (n < 0 && ehHoje) out.push({ id: `lista-${l.id}`, texto: `lista "${l.titulo}": o prazo passou${falta}`, dias: n, tom: 'salmao', etiqueta: 'lista', tela: 'listas' })
    else if (n === 0 || n === 1 || n === 3 || n === 7 || (ehHoje && n >= 0 && n <= 7))
      out.push({ id: `lista-${l.id}`, texto: `lista "${l.titulo}": ${n === 0 ? 'o prazo é hoje' : n === 1 ? 'o prazo é amanhã' : `faltam ${n} dias pro prazo`}${falta}`, dias: n, tom: n <= 1 ? 'salmao' : 'neon', etiqueta: 'lista', tela: 'listas' })
  }

  // tarefas da casa: as do dia (com o nome de quem faz) e, hoje, as atrasadas
  const tc = d.tarefasCasa
  if (tc) {
    const quem = (q: string) => nomeQuem(tc, q, d.eu ?? 'eu')
    const lista = (xs: typeof tc.tarefas) => xs.map((t) => `${t.titulo} (${quem(t.quem)})`).join(', ')
    const abertas = tc.tarefas.filter((t) => !t.feita)
    const atrasadas = ehHoje ? abertas.filter((t) => limite(t) < dia) : []
    const doDia = abertas.filter((t) => (ehHoje ? t.dia <= dia && limite(t) >= dia : t.dia === dia))
    const prazoNoDia = ehHoje ? [] : abertas.filter((t) => t.dia < dia && limite(t) === dia)
    if (atrasadas.length) out.push({ id: 'casa-atrasadas', texto: `casa: ${atrasadas.length === 1 ? 'atrasada' : `${atrasadas.length} atrasadas`}: ${lista(atrasadas)}`, dias: -1, tom: 'salmao', etiqueta: 'casa', tela: 'despensa' })
    if (doDia.length) out.push({ id: 'casa-hoje', texto: `casa: ${lista(doDia)}`, dias: 0, tom: 'neon', etiqueta: 'casa', tela: 'despensa' })
    if (prazoNoDia.length) out.push({ id: 'casa-prazo', texto: `casa, prazo hoje: ${lista(prazoNoDia)}`, dias: 0, tom: 'salmao', etiqueta: 'casa', tela: 'despensa' })
  }

  // primeiro o que já passou da hora (salmão), depois o que vence antes
  return out.sort((a, b) => (a.tom === b.tom ? a.dias - b.dias : a.tom === 'salmao' ? -1 : 1))
}

/** o dia seguinte (YYYY-MM-DD) */
export const diaDepois = (k: string, n = 1) => dateKey(addDays(parseKey(k), n))
