import type { PecaId } from './molduras'
import type { DiaryEntry, DoneTask, FinanceState, Habit, Note, PantryData, PetsData, RoutineItem } from './types'

/* ============================================================
   missões: cada uma é contada a partir do que já está registrado no app (então vale pro passado também).
   completar uma missão dá um título (aparece embaixo do nome) ou uma moldura pra foto do perfil.
   ============================================================ */

export type PremioTipo = 'titulo' | 'moldura' | 'efeito'

export interface Premio {
  tipo: PremioTipo
  id: string
}

export interface Missao {
  id: string
  nome: string
  /** o que fazer, curtinho */
  desc: string
  meta: number
  conta: (c: Contagem) => number
  premios: Premio[]
  /** o emblema que aparece no perfil quando completa */
  emblema: PecaId
}

/** títulos: o id é o próprio texto (fica salvo no perfil) */
export const TITULO_INICIAL = 'gatinho novo'

export const MOLDURAS: { id: string; nome: string }[] = [
  { id: 'nenhuma', nome: 'sem moldura' },
  { id: 'orelhas', nome: 'orelhinhas' },
  { id: 'estrelas', nome: 'brilhinhos' },
  { id: 'coracoes', nome: 'coraçõezinhos' },
  { id: 'flores', nome: 'jardim' },
  { id: 'nuvem', nome: 'nas nuvens' },
  { id: 'patinhas', nome: 'patinhas' },
  { id: 'moedas', nome: 'moedinhas' },
  { id: 'laco', nome: 'lacinho' },
  { id: 'coroa', nome: 'coroinha' },
  { id: 'gatinho', nome: 'cabeça de gato' },
  { id: 'renda', nome: 'nuvem rendada' },
  { id: 'coracao', nome: 'coração' },
  { id: 'estrela', nome: 'estrela xadrez' },
  { id: 'retro', nome: 'retícula' },
  { id: 'anjinho', nome: 'anjinho' },
  { id: 'bruxinha', nome: 'bruxinha' },
]
/** efeitos do card do perfil na home */
export const EFEITOS: { id: string; nome: string }[] = [
  { id: 'nenhum', nome: 'sem efeito' },
  { id: 'crt', nome: 'tela de tubo' },
  { id: 'brilhos', nome: 'brilhinhos' },
  { id: 'coracoes', nome: 'coraçõezinhos' },
  { id: 'arcoiris', nome: 'arco-íris' },
]
export const EFEITOS_INICIAIS = ['nenhum', 'crt']

/** já vêm liberadas */
export const MOLDURAS_INICIAIS = ['nenhuma', 'orelhas', 'gatinho']

export interface Contagem {
  tarefas: number
  marcas: number
  seguidos: number
  logs: number
  humores: number
  notas: number
  adesivos: number
  lancamentos: number
  sobras: number
  compras: number
  cuidados: number
  dias: number
  /** missões completas (sem contar a última, que depende das outras) */
  completas: number
}

const titulo = (id: string): Premio => ({ tipo: 'titulo', id })
const moldura = (id: string): Premio => ({ tipo: 'moldura', id })
const efeito = (id: string): Premio => ({ tipo: 'efeito', id })

const BASE: Missao[] = [
  { id: 'tarefa-1', nome: 'primeiro passinho', desc: 'conclua 1 tarefa ou item do cronograma', meta: 1, conta: (c) => c.tarefas, premios: [titulo('primeiro miau')], emblema: 'check' },
  { id: 'tarefas-50', nome: 'riscando tudo', desc: 'conclua 50 tarefas ou itens do cronograma', meta: 50, conta: (c) => c.tarefas, premios: [moldura('estrelas'), efeito('brilhos')], emblema: 'check' },
  { id: 'tarefas-200', nome: 'lista infinita', desc: 'conclua 200 tarefas ou itens do cronograma', meta: 200, conta: (c) => c.tarefas, premios: [titulo('mestre das listinhas')], emblema: 'check' },
  { id: 'habitos-30', nome: 'plantinha regada', desc: 'marque hábitos 30 vezes', meta: 30, conta: (c) => c.marcas, premios: [titulo('regador de hábitos'), moldura('anjinho')], emblema: 'folha' },
  { id: 'habitos-150', nome: 'jardim florido', desc: 'marque hábitos 150 vezes', meta: 150, conta: (c) => c.marcas, premios: [moldura('flores')], emblema: 'flor' },
  { id: 'seguidos-7', nome: 'sete vidas', desc: 'marque algum hábito 7 dias seguidos', meta: 7, conta: (c) => c.seguidos, premios: [titulo('constância felina'), moldura('estrela')], emblema: 'brilho' },
  { id: 'logs-10', nome: 'querido diário', desc: 'escreva 10 logs no diário', meta: 10, conta: (c) => c.logs, premios: [titulo('caderninho secreto'), moldura('renda')], emblema: 'livro' },
  { id: 'logs-60', nome: 'cabeça nas nuvens', desc: 'escreva 60 logs no diário', meta: 60, conta: (c) => c.logs, premios: [moldura('nuvem')], emblema: 'nuvem' },
  { id: 'humores-4', nome: 'todas as emoções', desc: 'registre os 4 humores (alegria, tristeza, raiva e tédio)', meta: 4, conta: (c) => c.humores, premios: [titulo('coração inteirinho'), efeito('coracoes')], emblema: 'coracao' },
  { id: 'notas-5', nome: 'bloquinho cheio', desc: 'tenha 5 notas', meta: 5, conta: (c) => c.notas, premios: [titulo('papelaria ambulante'), moldura('coracao')], emblema: 'lapis' },
  { id: 'adesivos-15', nome: 'colecionador de adesivos', desc: 'cole 15 adesivos nas notas', meta: 15, conta: (c) => c.adesivos, premios: [moldura('coracoes')], emblema: 'estrelinha' },
  { id: 'lancamentos-30', nome: 'contas em dia', desc: 'faça 30 lançamentos nas finanças', meta: 30, conta: (c) => c.lancamentos, premios: [titulo('porquinho organizado'), moldura('retro')], emblema: 'moeda' },
  { id: 'sobra-1', nome: 'sobrou!', desc: 'feche um mês com sobra guardada', meta: 1, conta: (c) => c.sobras, premios: [moldura('moedas')], emblema: 'moeda' },
  { id: 'compras-20', nome: 'despensa cheia', desc: 'marque 20 compras na despensa', meta: 20, conta: (c) => c.compras, premios: [titulo('chef da despensa'), moldura('bruxinha')], emblema: 'maca' },
  { id: 'cuidados-5', nome: 'tutor de ouro', desc: 'registre 5 cuidados dos pets (vacina, banho...)', meta: 5, conta: (c) => c.cuidados, premios: [moldura('patinhas')], emblema: 'pata' },
  { id: 'dias-30', nome: 'de casa', desc: 'use o meaow por 30 dias', meta: 30, conta: (c) => c.dias, premios: [titulo('gatinho da casa')], emblema: 'florAzul' },
  { id: 'dias-100', nome: 'amizade antiga', desc: 'use o meaow por 100 dias', meta: 100, conta: (c) => c.dias, premios: [moldura('laco')], emblema: 'laco' },
]

export const MISSOES: Missao[] = [
  ...BASE,
  { id: 'todas', nome: 'lenda', desc: 'complete todas as outras missões', meta: BASE.length, conta: (c) => c.completas, premios: [titulo('lenda do meaow'), moldura('coroa'), efeito('arcoiris')], emblema: 'coroa' },
]

const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)

/** maior sequência de dias seguidos em que algum hábito foi marcado */
function maiorSequencia(habits: Habit[]): number {
  const dias = [...new Set(habits.flatMap((h) => h.history ?? []))].sort()
  let melhor = 0
  let atual = 0
  for (let i = 0; i < dias.length; i++) {
    atual = i > 0 && diasEntre(dias[i - 1], dias[i]) === 1 ? atual + 1 : 1
    melhor = Math.max(melhor, atual)
  }
  return melhor
}

export interface DadosMissoes {
  taskArchive: DoneTask[]
  routine: RoutineItem[]
  habits: Habit[]
  diary: DiaryEntry[]
  notes: Note[]
  fin: FinanceState
  despensa: PantryData
  pets: PetsData
  since: string
  today: string
}

export function contar(d: DadosMissoes): Contagem {
  const c: Contagem = {
    tarefas: d.taskArchive.length + d.routine.reduce((t, r) => t + r.done.length, 0),
    marcas: d.habits.reduce((t, h) => t + (h.history?.length ?? 0), 0),
    seguidos: maiorSequencia(d.habits),
    logs: d.diary.length,
    humores: new Set(d.diary.map((e) => e.mood).filter((m) => m && m !== 'calma')).size,
    notas: d.notes.length,
    adesivos: d.notes.reduce((t, n) => t + (n.stickers?.length ?? 0), 0),
    lancamentos: d.fin.entries.filter((e) => e.origem?.tipo !== 'ajuste').length,
    sobras: d.fin.leftovers.length,
    compras: d.despensa.itens.reduce((t, i) => t + i.compras.length, 0),
    cuidados: d.pets.cuidados.reduce((t, x) => t + x.feito.length, 0),
    dias: Math.max(0, diasEntre(d.since, d.today) + 1),
    completas: 0,
  }
  c.completas = BASE.filter((m) => m.conta(c) >= m.meta).length
  return c
}

export interface EstadoMissoes {
  contagem: Contagem
  completas: Set<string>
  titulos: string[]
  molduras: string[]
  efeitos: string[]
}

export function estadoMissoes(d: DadosMissoes): EstadoMissoes {
  const contagem = contar(d)
  const completas = new Set(MISSOES.filter((m) => m.conta(contagem) >= m.meta).map((m) => m.id))
  const ganhos = MISSOES.filter((m) => completas.has(m.id)).flatMap((m) => m.premios)
  return {
    contagem,
    completas,
    titulos: [TITULO_INICIAL, ...ganhos.filter((p) => p.tipo === 'titulo').map((p) => p.id)],
    molduras: [...MOLDURAS_INICIAIS, ...ganhos.filter((p) => p.tipo === 'moldura').map((p) => p.id)],
    efeitos: [...EFEITOS_INICIAIS, ...ganhos.filter((p) => p.tipo === 'efeito').map((p) => p.id)],
  }
}

export const nomeMoldura = (id: string) => MOLDURAS.find((m) => m.id === id)?.nome ?? id
export const nomeEfeito = (id: string) => EFEITOS.find((m) => m.id === id)?.nome ?? id
export const nomePremio = (p: Premio) => (p.tipo === 'titulo' ? `★ ${p.id}` : p.tipo === 'moldura' ? `moldura ${nomeMoldura(p.id)}` : `efeito ${nomeEfeito(p.id)}`)
