import type { PecaId } from './molduras'
import type { ErvaData } from './erva'
import type { DiaryEntry, DoneTask, FinanceState, Habit, Note, PantryData, PetsData, Profile, RoutineItem, Settings, View } from './types'

/* ============================================================
   missões: você ganha usando o app (cada tela tem as suas: o primeiro uso e um pouquinho mais).
   contam o que já está registrado (então vale pro passado também).
   cada uma dá um emblema e um título, uma moldura ou um efeito pro card da home.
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
  /** só vale com essa tela ligada (pets e erva são opcionais) */
  tela?: View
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
  { id: 'brilhos', nome: 'brilhinhos' },
  { id: 'coracoes', nome: 'coraçõezinhos' },
  { id: 'arcoiris', nome: 'arco-íris' },
]
export const EFEITOS_INICIAIS = ['nenhum']

/** já vêm liberadas */
export const MOLDURAS_INICIAIS = ['nenhuma', 'orelhas', 'gatinho']

export interface Contagem {
  perfil: number
  jeito: number
  tarefas: number
  habitos: number
  marcas: number
  seguidos: number
  logs: number
  humores: number
  notas: number
  adesivos: number
  lancamentos: number
  sobras: number
  compras: number
  pets: number
  cuidados: number
  erva: number
  /** dias em que você usou o meaow (registrou alguma coisa), não dias corridos */
  dias: number
  /** missões completas (sem contar a lenda, que depende das outras) */
  completas: number
}

const titulo = (id: string): Premio => ({ tipo: 'titulo', id })
const moldura = (id: string): Premio => ({ tipo: 'moldura', id })
const efeito = (id: string): Premio => ({ tipo: 'efeito', id })

/**
 * conquistas de uso: você ganha mexendo no app, cada tela tem as suas (primeiro uso e um pouquinho mais).
 * `tela`: só vale (e só aparece) se essa tela estiver ligada (pets e erva são opcionais)
 */
const BASE: Missao[] = [
  { id: 'perfil', nome: 'esse sou eu', desc: 'coloque seu nome ou uma foto no perfil', meta: 1, conta: (c) => c.perfil, premios: [titulo('carinha nova'), moldura('renda')], emblema: 'pataBranca' },
  { id: 'jeito', nome: 'do meu jeito', desc: 'escolha um tema, uma fonte ou a tela de tubo no perfil', meta: 1, conta: (c) => c.jeito, premios: [moldura('retro')], emblema: 'chapeu' },
  { id: 'tarefa-1', nome: 'primeiro passinho', desc: 'conclua 1 tarefa ou item do cronograma', meta: 1, conta: (c) => c.tarefas, premios: [titulo('primeiro passinho')], emblema: 'check' },
  { id: 'tarefas-30', nome: 'listinha riscada', desc: 'conclua 30 tarefas ou itens do cronograma', meta: 30, conta: (c) => c.tarefas, premios: [titulo('listinha riscada'), moldura('estrelas'), efeito('brilhos')], emblema: 'estrelinha' },
  { id: 'habito-1', nome: 'sementinha', desc: 'crie um hábito', meta: 1, conta: (c) => c.habitos, premios: [titulo('sementinha')], emblema: 'flor' },
  { id: 'habitos-30', nome: 'plantinha regada', desc: 'marque seus hábitos 30 vezes', meta: 30, conta: (c) => c.marcas, premios: [moldura('flores')], emblema: 'florAzul' },
  { id: 'seguidos-7', nome: 'sete vidas', desc: 'marque algum hábito 7 dias seguidos', meta: 7, conta: (c) => c.seguidos, premios: [titulo('sete vidas'), moldura('estrela')], emblema: 'orelha' },
  { id: 'log-1', nome: 'querido diário', desc: 'escreva no diário', meta: 1, conta: (c) => c.logs, premios: [titulo('querido diário')], emblema: 'livro' },
  { id: 'logs-30', nome: 'cabeça nas nuvens', desc: 'escreva 30 vezes no diário', meta: 30, conta: (c) => c.logs, premios: [moldura('nuvem')], emblema: 'nuvem' },
  { id: 'humores-4', nome: 'todas as emoções', desc: 'registre os 4 humores (alegria, tristeza, raiva e tédio)', meta: 4, conta: (c) => c.humores, premios: [moldura('coracao'), efeito('coracoes')], emblema: 'coracao' },
  { id: 'nota-1', nome: 'bloquinho', desc: 'crie uma nota', meta: 1, conta: (c) => c.notas, premios: [titulo('bloquinho')], emblema: 'lapis' },
  { id: 'adesivos-10', nome: 'colecionador', desc: 'cole 10 adesivos nas notas', meta: 10, conta: (c) => c.adesivos, premios: [moldura('coracoes')], emblema: 'brilhinho' },
  { id: 'fin-1', nome: 'porquinho', desc: 'faça um lançamento nas finanças', meta: 1, conta: (c) => c.lancamentos, premios: [titulo('porquinho')], emblema: 'moeda' },
  { id: 'sobra-1', nome: 'sobrou!', desc: 'feche um mês com sobra nas finanças', meta: 1, conta: (c) => c.sobras, premios: [titulo('cofrinho cheio'), moldura('moedas')], emblema: 'laco' },
  { id: 'despensa-10', nome: 'despensa cheia', desc: 'marque 10 compras na despensa', meta: 10, conta: (c) => c.compras, premios: [titulo('despensa cheia'), moldura('bruxinha')], emblema: 'maca' },
  { id: 'pet-1', nome: 'amigo dos bichos', desc: 'cadastre seu pet', meta: 1, conta: (c) => c.pets, premios: [titulo('amigo dos bichos'), moldura('patinhas')], emblema: 'pata', tela: 'pets' },
  { id: 'cuidados-5', nome: 'tutor de ouro', desc: 'registre 5 cuidados dos pets (vacina, banho...)', meta: 5, conta: (c) => c.cuidados, premios: [moldura('anjinho')], emblema: 'asa', tela: 'pets' },
  { id: 'erva-1', nome: 'na brisa', desc: 'registre uma compra ou um beck na erva', meta: 1, conta: (c) => c.erva, premios: [titulo('na brisa')], emblema: 'folha', tela: 'erva' },
  { id: 'dias-15', nome: 'gatinho da casa', desc: 'use o meaow em 15 dias diferentes', meta: 15, conta: (c) => c.dias, premios: [titulo('gatinho da casa'), moldura('laco')], emblema: 'brilho' },
]

/** a lenda: todas as outras (das telas que você usa) */
const LENDA: Missao = {
  id: 'todas',
  nome: 'lenda',
  desc: 'complete todas as outras missões',
  meta: 0,
  conta: (c) => c.completas,
  premios: [titulo('lenda do meaow'), moldura('coroa'), efeito('arcoiris')],
  emblema: 'coroa',
}

/** todas as missões que existem (pra achar de onde vem um prêmio) */
export const MISSOES: Missao[] = [...BASE, LENDA]

/** as missões que valem pra você: as das telas ligadas, e a lenda pedindo todas elas */
export function missoesAtivas(ligada: (tela: View) => boolean = () => true): Missao[] {
  const base = BASE.filter((m) => !m.tela || ligada(m.tela))
  return [...base, { ...LENDA, meta: base.length }]
}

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
  erva: ErvaData
  profile: Profile
  settings: Settings
}

export function contar(d: DadosMissoes, ativas: Missao[] = missoesAtivas()): Contagem {
  // dias de uso: qualquer dia com algum registro
  const dias = new Set<string>()
  const dia = (x: string | null | undefined) => x && dias.add(x.slice(0, 10))
  d.taskArchive.forEach((a) => dia(a.doneAt))
  d.routine.forEach((r) => r.done.forEach(dia))
  d.habits.forEach((h) => h.history?.forEach(dia))
  d.diary.forEach((e) => dia(e.date))
  d.fin.entries.forEach((e) => e.origem?.tipo !== 'ajuste' && dia(e.date))
  d.despensa.itens.forEach((i) => i.compras.forEach(dia))
  d.pets.cuidados.forEach((x) => x.feito.forEach(dia))
  d.erva.becks.forEach((b) => dia(b.date))
  d.erva.compras.forEach((b) => dia(b.date))
  d.notes.forEach((n) => n.updatedAt && dia(new Date(n.updatedAt).toISOString()))
  const s = d.settings
  const c: Contagem = {
    perfil: d.profile.name.trim() || d.profile.photo ? 1 : 0,
    jeito: (s.tema && s.tema !== 'rosa') || s.fonte === 'classica' || s.crt ? 1 : 0,
    tarefas: d.taskArchive.length + d.routine.reduce((t, r) => t + r.done.length, 0),
    habitos: d.habits.length,
    marcas: d.habits.reduce((t, h) => t + (h.history?.length ?? 0), 0),
    seguidos: maiorSequencia(d.habits),
    logs: d.diary.length,
    humores: new Set(d.diary.map((e) => e.mood).filter((m) => m && m !== 'calma' && m !== 'chapado')).size,
    notas: d.notes.length,
    adesivos: d.notes.reduce((t, n) => t + (n.stickers?.length ?? 0), 0),
    lancamentos: d.fin.entries.filter((e) => e.origem?.tipo !== 'ajuste').length,
    sobras: d.fin.leftovers.length,
    compras: d.despensa.itens.reduce((t, i) => t + i.compras.length, 0),
    pets: d.pets.pets.length,
    cuidados: d.pets.cuidados.reduce((t, x) => t + x.feito.length, 0),
    erva: d.erva.becks.length + d.erva.compras.length,
    dias: dias.size,
    completas: 0,
  }
  c.completas = ativas.filter((m) => m.id !== LENDA.id && m.conta(c) >= m.meta).length
  return c
}

export interface EstadoMissoes {
  /** as missões que valem (telas ligadas + lenda) */
  lista: Missao[]
  contagem: Contagem
  completas: Set<string>
  titulos: string[]
  molduras: string[]
  efeitos: string[]
}

export function estadoMissoes(d: DadosMissoes, ligada: (tela: View) => boolean = () => true): EstadoMissoes {
  const lista = missoesAtivas(ligada)
  const contagem = contar(d, lista)
  const completas = new Set(lista.filter((m) => m.conta(contagem) >= m.meta).map((m) => m.id))
  const ganhos = lista.filter((m) => completas.has(m.id)).flatMap((m) => m.premios)
  return {
    lista,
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
