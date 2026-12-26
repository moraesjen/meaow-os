import type { PecaId } from './molduras'
import { MOLDURAS_NOVAS } from './novos'
import type { ErvaData } from './erva'
import type { IconeId } from './ui'
import type { DiaryEntry, DoneTask, FinanceState, Habit, Note, PantryData, PetsData, Profile, RoutineItem, Settings, View } from './types'

/* ============================================================
   missões: por categoria (uma por tela do app), cada uma com trilhas que vão ficando mais difíceis
   (bronze → prata → ouro → diamante). você ganha usando o app de verdade.
   contam o que já está registrado (então vale pro passado também).
   cada missão dá um emblema (o símbolo da trilha numa plaquinha com a cor do nível) e um título; as marcantes dão moldura ou efeito.
   ============================================================ */

export type PremioTipo = 'titulo' | 'moldura' | 'efeito'

export interface Premio {
  tipo: PremioTipo
  id: string
}

export type CategoriaId = 'geral' | 'cron' | 'habitos' | 'diario' | 'notas' | 'financas' | 'despensa' | 'pets' | 'erva'

export interface Categoria {
  id: CategoriaId
  nome: string
  icone: IconeId
  /** só vale (e só aparece) com essa tela ligada */
  tela?: View
}

export const CATEGORIAS: Categoria[] = [
  { id: 'geral', nome: 'meaow', icone: 'computador' },
  { id: 'cron', nome: 'cronograma', icone: 'calendario' },
  { id: 'habitos', nome: 'hábitos', icone: 'prancheta' },
  { id: 'diario', nome: 'diário', icone: 'envelope' },
  { id: 'notas', nome: 'notas', icone: 'notas' },
  { id: 'financas', nome: 'finanças', icone: 'porquinho' },
  { id: 'despensa', nome: 'despensa', icone: 'geladeira' },
  { id: 'pets', nome: 'pets', icone: 'patinha', tela: 'pets' },
  { id: 'erva', nome: 'erva', icone: 'folha', tela: 'erva' },
]
export const categoriaDe = (id: CategoriaId) => CATEGORIAS.find((c) => c.id === id) ?? CATEGORIAS[0]

/** 1 bronze, 2 prata, 3 ouro, 4 diamante (0 = a lenda) */
export type Nivel = 0 | 1 | 2 | 3 | 4
export const NIVEIS: Record<Nivel, { nome: string; cor: string }> = {
  0: { nome: 'lenda', cor: '#E879B9' },
  1: { nome: 'bronze', cor: '#C98B5A' },
  2: { nome: 'prata', cor: '#AEB8C4' },
  3: { nome: 'ouro', cor: '#F2C14E' },
  4: { nome: 'diamante', cor: '#7FD3F2' },
}

export interface Missao {
  id: string
  nome: string
  /** o que fazer, curtinho */
  desc: string
  meta: number
  conta: (c: Contagem) => number
  premios: Premio[]
  categoria: CategoriaId
  nivel: Nivel
  /** o símbolo do emblema (um por trilha; a cor da plaquinha diz o nível) */
  marca: PecaId
  /** id da trilha (as missões da mesma conta, com metas maiores) */
  trilha: string
}

/** títulos: o id é o próprio texto (fica salvo no perfil) */
export const TITULO_INICIAL = 'gatinho novo'

export const MOLDURAS: { id: string; nome: string }[] = [
  { id: 'nenhuma', nome: 'sem moldura' },
  { id: 'gatinho', nome: 'coelhinho' },
  { id: 'estrelas', nome: 'brilhinhos' },
  { id: 'coracoes', nome: 'adesivo de gatinho' },
  { id: 'flores', nome: 'jardim' },
  { id: 'nuvem', nome: 'nas nuvens' },
  { id: 'moedas', nome: 'moedinhas' },
  { id: 'laco', nome: 'lacinho' },
  { id: 'coroa', nome: 'coroinha' },
  { id: 'coracao', nome: 'coração' },
  { id: 'retro', nome: 'retícula' },
  // as desenhadas (dez/2026)
  ...MOLDURAS_NOVAS.map((m) => ({ id: m.id, nome: m.nome })),
]
/** molduras que saíram (dez/2026) e a que fica no lugar: quem usava ou já tinha ganho não fica sem */
export const MOLDURAS_TROCADAS: Record<string, string> = {
  orelhas: 'gatinho',
  renda: 'laco',
  estrela: 'nenhuma',
  bruxinha: 'nenhuma',
  anjinho: 'nenhuma',
  patinhas: 'nenhuma',
  'n-nuvem': 'nenhuma',
  'n-guirlanda': 'nenhuma',
  'n-xadrez': 'nenhuma',
}
/** efeitos do card do perfil na home */
export const EFEITOS: { id: string; nome: string }[] = [
  { id: 'nenhum', nome: 'sem efeito' },
  { id: 'brilhos', nome: 'brilhinhos' },
  { id: 'coracoes', nome: 'coraçõezinhos' },
  { id: 'arcoiris', nome: 'arco-íris' },
]
export const EFEITOS_INICIAIS = ['nenhum']

/** já vêm liberadas */
export const MOLDURAS_INICIAIS = ['nenhuma', 'gatinho']

export interface Contagem {
  perfil: number
  jeito: number
  dias: number
  telas: number
  tarefas: number
  diasTarefa: number
  marcas: number
  seguidos: number
  logs: number
  humores: number
  diarioSeguidos: number
  notas: number
  adesivos: number
  lancamentos: number
  sobras: number
  contasPagas: number
  compras: number
  itensDespensa: number
  pets: number
  cuidados: number
  erva: number
  ervaCompras: number
  pesagens: number
  /** missões completas (sem contar a lenda, que depende das outras) */
  completas: number
}

const titulo = (id: string): Premio => ({ tipo: 'titulo', id })
const moldura = (id: string): Premio => ({ tipo: 'moldura', id })
const efeito = (id: string): Premio => ({ tipo: 'efeito', id })

/** uma trilha: a mesma conta com metas cada vez maiores (nível 1, 2, 3...) */
function trilha(
  categoria: CategoriaId,
  base: string,
  marca: PecaId,
  conta: (c: Contagem) => number,
  degraus: { meta: number; nome: string; desc: string; premios: Premio[] }[],
): Missao[] {
  return degraus.map((d, i) => ({ id: `${base}-${d.meta}`, trilha: base, categoria, marca, conta, nivel: (i + 1) as Nivel, ...d }))
}

const BASE: Missao[] = [
  /* ---------- meaow (o app em geral) ---------- */
  ...trilha('geral', 'perfil', 'pataBranca', (c) => c.perfil, [
    { meta: 2, nome: 'esse sou eu', desc: 'coloque seu nome e uma foto no perfil', premios: [titulo('carinha nova')] },
  ]),
  ...trilha('geral', 'jeito', 'paleta', (c) => c.jeito, [
    { meta: 1, nome: 'do meu jeito', desc: 'mude o tema, a fonte ou ligue a tela de tubo no perfil', premios: [titulo('do meu jeito'), moldura('retro')] },
  ]),
  ...trilha('geral', 'dias', 'relogio', (c) => c.dias, [
    { meta: 3, nome: 'visita', desc: 'use o meaow em 3 dias diferentes', premios: [titulo('visita')] },
    { meta: 15, nome: 'gatinho da casa', desc: 'use o meaow em 15 dias diferentes', premios: [titulo('gatinho da casa')] },
    { meta: 45, nome: 'de casa', desc: 'use o meaow em 45 dias diferentes', premios: [titulo('de casa'), moldura('laco')] },
    { meta: 120, nome: 'amizade antiga', desc: 'use o meaow em 120 dias diferentes', premios: [titulo('amizade antiga'), moldura('n-lacinho')] },
  ]),
  ...trilha('geral', 'telas', 'mapa', (c) => c.telas, [
    { meta: 3, nome: 'turistando', desc: 'registre algo em 3 telas diferentes', premios: [titulo('turista do meaow')] },
    { meta: 6, nome: 'conhecendo tudo', desc: 'registre algo em 6 telas diferentes', premios: [titulo('conhece tudo')] },
    // a meta desta vira "todas as telas ligadas" em missoesAtivas
    { meta: 8, nome: 'mapa completo', desc: 'registre algo em todas as telas', premios: [titulo('mapa completo')] },
  ]),

  /* ---------- cronograma ---------- */
  ...trilha('cron', 'tarefas', 'check', (c) => c.tarefas, [
    { meta: 1, nome: 'primeiro passinho', desc: 'conclua 1 tarefa ou item da rotina', premios: [titulo('primeiro passinho')] },
    { meta: 25, nome: 'listinha riscada', desc: 'conclua 25 tarefas ou itens da rotina', premios: [titulo('listinha riscada'), moldura('estrelas')] },
    { meta: 100, nome: 'agenda em dia', desc: 'conclua 100 tarefas ou itens da rotina', premios: [titulo('agenda em dia')] },
    { meta: 300, nome: 'mestre das listinhas', desc: 'conclua 300 tarefas ou itens da rotina', premios: [titulo('mestre das listinhas'), moldura('n-coelho')] },
  ]),
  ...trilha('cron', 'dias-tarefa', 'estrelinha', (c) => c.diasTarefa, [
    { meta: 7, nome: 'semana feita', desc: 'conclua alguma coisa em 7 dias diferentes', premios: [titulo('semana feita')] },
    { meta: 30, nome: 'mês produtivo', desc: 'conclua alguma coisa em 30 dias diferentes', premios: [titulo('mês produtivo')] },
    { meta: 90, nome: 'rotina de ferro', desc: 'conclua alguma coisa em 90 dias diferentes', premios: [titulo('rotina de ferro')] },
  ]),

  /* ---------- hábitos ---------- */
  ...trilha('habitos', 'marcas', 'flor', (c) => c.marcas, [
    { meta: 10, nome: 'sementinha', desc: 'marque seus hábitos 10 vezes', premios: [titulo('sementinha')] },
    { meta: 50, nome: 'plantinha regada', desc: 'marque seus hábitos 50 vezes', premios: [titulo('plantinha regada'), moldura('flores')] },
    { meta: 200, nome: 'jardim florido', desc: 'marque seus hábitos 200 vezes', premios: [titulo('jardim florido')] },
    { meta: 500, nome: 'floresta inteira', desc: 'marque seus hábitos 500 vezes', premios: [titulo('floresta inteira')] },
  ]),
  ...trilha('habitos', 'seguidos', 'fogo', (c) => c.seguidos, [
    { meta: 3, nome: 'pegando o ritmo', desc: 'marque algum hábito 3 dias seguidos', premios: [titulo('pegando o ritmo')] },
    { meta: 7, nome: 'sete vidas', desc: 'marque algum hábito 7 dias seguidos', premios: [titulo('sete vidas')] },
    { meta: 21, nome: 'hábito formado', desc: 'marque algum hábito 21 dias seguidos', premios: [titulo('hábito formado'), efeito('brilhos')] },
    { meta: 60, nome: 'sem parar', desc: 'marque algum hábito 60 dias seguidos', premios: [titulo('sem parar')] },
  ]),

  /* ---------- diário ---------- */
  ...trilha('diario', 'logs', 'livro', (c) => c.logs, [
    { meta: 1, nome: 'querido diário', desc: 'escreva no diário', premios: [titulo('querido diário')] },
    { meta: 20, nome: 'caderninho', desc: 'escreva 20 vezes no diário', premios: [titulo('caderninho')] },
    { meta: 75, nome: 'cabeça nas nuvens', desc: 'escreva 75 vezes no diário', premios: [titulo('cabeça nas nuvens'), moldura('nuvem')] },
    { meta: 200, nome: 'livro aberto', desc: 'escreva 200 vezes no diário', premios: [titulo('livro aberto'), moldura('n-gatinhos')] },
  ]),
  ...trilha('diario', 'diario-seguidos', 'lapis', (c) => c.diarioSeguidos, [
    { meta: 3, nome: 'desabafo em dia', desc: 'escreva no diário 3 dias seguidos', premios: [titulo('desabafo em dia')] },
    { meta: 7, nome: 'diário de bordo', desc: 'escreva no diário 7 dias seguidos', premios: [titulo('diário de bordo')] },
    { meta: 30, nome: 'escrita diária', desc: 'escreva no diário 30 dias seguidos', premios: [titulo('escrita diária')] },
  ]),
  ...trilha('diario', 'humores', 'coracao', (c) => c.humores, [
    { meta: 4, nome: 'todas as emoções', desc: 'registre os 4 humores (alegria, tristeza, raiva e tédio)', premios: [titulo('coração inteirinho'), moldura('coracao'), efeito('coracoes')] },
  ]),

  /* ---------- notas ---------- */
  ...trilha('notas', 'notas', 'nota', (c) => c.notas, [
    { meta: 1, nome: 'bloquinho', desc: 'crie uma nota', premios: [titulo('bloquinho')] },
    { meta: 10, nome: 'papelaria', desc: 'tenha 10 notas', premios: [titulo('papelaria')] },
    { meta: 30, nome: 'arquivo vivo', desc: 'tenha 30 notas', premios: [titulo('arquivo vivo')] },
  ]),
  ...trilha('notas', 'adesivos', 'brilhinho', (c) => c.adesivos, [
    { meta: 5, nome: 'colando tudo', desc: 'cole 5 adesivos nas notas', premios: [titulo('colando tudo')] },
    { meta: 25, nome: 'coleção de adesivos', desc: 'cole 25 adesivos nas notas', premios: [titulo('coleção de adesivos'), moldura('coracoes')] },
    { meta: 80, nome: 'álbum completo', desc: 'cole 80 adesivos nas notas', premios: [titulo('álbum completo')] },
  ]),

  /* ---------- finanças ---------- */
  ...trilha('financas', 'lancamentos', 'moeda', (c) => c.lancamentos, [
    { meta: 1, nome: 'porquinho', desc: 'faça um lançamento nas finanças', premios: [titulo('porquinho')] },
    { meta: 30, nome: 'contas em dia', desc: 'faça 30 lançamentos nas finanças', premios: [titulo('contas em dia')] },
    { meta: 150, nome: 'planilha ambulante', desc: 'faça 150 lançamentos nas finanças', premios: [titulo('planilha ambulante')] },
    { meta: 400, nome: 'banco central', desc: 'faça 400 lançamentos nas finanças', premios: [titulo('banco central')] },
  ]),
  ...trilha('financas', 'contas', 'boleto', (c) => c.contasPagas, [
    { meta: 1, nome: 'boleto pago', desc: 'pague uma conta pelo cofre', premios: [titulo('boleto pago')] },
    { meta: 12, nome: 'nada atrasado', desc: 'pague 12 contas pelo cofre', premios: [titulo('nada atrasado')] },
    { meta: 36, nome: 'contas em ordem', desc: 'pague 36 contas pelo cofre', premios: [titulo('contas em ordem')] },
  ]),
  ...trilha('financas', 'sobras', 'laco', (c) => c.sobras, [
    { meta: 1, nome: 'sobrou!', desc: 'feche um mês com sobra', premios: [titulo('cofrinho cheio'), moldura('moedas')] },
    { meta: 3, nome: 'poupança fofa', desc: 'feche 3 meses com sobra', premios: [titulo('poupança fofa')] },
    { meta: 6, nome: 'pé-de-meia', desc: 'feche 6 meses com sobra', premios: [titulo('pé-de-meia')] },
  ]),

  /* ---------- despensa ---------- */
  ...trilha('despensa', 'itens', 'maca', (c) => c.itensDespensa, [
    { meta: 5, nome: 'estoque em dia', desc: 'cadastre 5 itens na despensa', premios: [titulo('estoque em dia')] },
    { meta: 15, nome: 'mercadinho', desc: 'cadastre 15 itens na despensa', premios: [titulo('mercadinho')] },
    { meta: 30, nome: 'supermercado', desc: 'cadastre 30 itens na despensa', premios: [titulo('supermercado')] },
  ]),
  ...trilha('despensa', 'compras', 'carrinho', (c) => c.compras, [
    { meta: 5, nome: 'listinha de mercado', desc: 'marque 5 compras na despensa', premios: [titulo('listinha de mercado')] },
    { meta: 25, nome: 'despensa cheia', desc: 'marque 25 compras na despensa', premios: [titulo('despensa cheia')] },
    { meta: 100, nome: 'chef da casa', desc: 'marque 100 compras na despensa', premios: [titulo('chef da casa')] },
  ]),

  /* ---------- pets ---------- */
  ...trilha('pets', 'pets', 'pata', (c) => c.pets, [
    { meta: 1, nome: 'patinha amiga', desc: 'cadastre seu pet', premios: [titulo('patinha amiga')] },
    { meta: 3, nome: 'casa cheia de bichos', desc: 'cadastre 3 pets', premios: [titulo('casa cheia de bichos')] },
  ]),
  ...trilha('pets', 'cuidados', 'osso', (c) => c.cuidados, [
    { meta: 1, nome: 'cuidando', desc: 'registre um cuidado (vacina, banho, vermífugo...)', premios: [titulo('cuidando')] },
    { meta: 10, nome: 'cuidado de ouro', desc: 'registre 10 cuidados dos pets', premios: [titulo('cuidado de ouro')] },
    { meta: 40, nome: 'vet de casa', desc: 'registre 40 cuidados dos pets', premios: [titulo('vet de casa')] },
  ]),

  /* ---------- erva ---------- */
  ...trilha('erva', 'erva', 'maconha', (c) => c.erva, [
    { meta: 1, nome: 'na brisa', desc: 'registre um beck ou uma compra na erva', premios: [titulo('na brisa')] },
    { meta: 30, nome: 'chapadão', desc: 'registre 30 becks ou compras na erva', premios: [titulo('chapadão')] },
    { meta: 120, nome: 'nuvem verde', desc: 'registre 120 becks ou compras na erva', premios: [titulo('nuvem verde')] },
    { meta: 420, nome: '4:20', desc: 'registre 420 becks ou compras na erva', premios: [titulo('4:20')] },
  ]),
  ...trilha('erva', 'erva-compras', 'sacola', (c) => c.ervaCompras, [
    { meta: 1, nome: 'abastecido', desc: 'registre uma compra na erva', premios: [titulo('abastecido')] },
    { meta: 5, nome: 'estoque verde', desc: 'registre 5 compras na erva', premios: [titulo('estoque verde')] },
    { meta: 15, nome: 'colheita farta', desc: 'registre 15 compras na erva', premios: [titulo('colheita farta')] },
  ]),
  ...trilha('erva', 'pesagens', 'balanca', (c) => c.pesagens, [
    { meta: 1, nome: 'na balança', desc: 'pese o que sobrou na erva', premios: [titulo('na balança')] },
    { meta: 5, nome: 'balança afinada', desc: 'pese o que sobrou 5 vezes', premios: [titulo('balança afinada')] },
  ]),
]

/** a lenda: todas as outras (das telas que você usa) */
const LENDA: Missao = {
  id: 'todas',
  nome: 'lenda',
  desc: 'complete todas as outras missões',
  meta: 0,
  conta: (c) => c.completas,
  premios: [titulo('lenda do meaow'), moldura('coroa'), efeito('arcoiris')],
  categoria: 'geral',
  nivel: 0,
  marca: 'coroa',
  trilha: 'lenda',
}

/** todas as missões que existem (pra achar de onde vem um prêmio) */
export const MISSOES: Missao[] = [...BASE, LENDA]

/** de onde vem cada título (o inicial não vem de missão) */
export function origemTitulo(t: string): Missao | null {
  return MISSOES.find((m) => m.premios.some((p) => p.tipo === 'titulo' && p.id === t)) ?? null
}

/** as missões que valem pra você: as das telas ligadas, e a lenda pedindo todas elas */
export function missoesAtivas(ligada: (tela: View) => boolean = () => true): Missao[] {
  const cats = new Set(CATEGORIAS.filter((c) => !c.tela || ligada(c.tela)).map((c) => c.id))
  const telas = 6 + (cats.has('pets') ? 1 : 0) + (cats.has('erva') ? 1 : 0)
  const base = BASE.filter((m) => cats.has(m.categoria)).map((m) => (m.id === 'telas-8' ? { ...m, meta: telas } : m))
  return [...base, { ...LENDA, meta: base.length }]
}

const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)

/** maior sequência de dias seguidos numa lista de dias */
function maiorSequencia(lista: string[]): number {
  const dias = [...new Set(lista)].sort()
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
  const diasTarefa: string[] = []
  d.taskArchive.forEach((a) => {
    dia(a.doneAt)
    if (a.doneAt) diasTarefa.push(a.doneAt.slice(0, 10))
  })
  d.routine.forEach((r) =>
    r.done.forEach((x) => {
      dia(x)
      diasTarefa.push(x.slice(0, 10))
    }),
  )
  d.habits.forEach((h) => h.history?.forEach(dia))
  d.diary.forEach((e) => dia(e.date))
  d.fin.entries.forEach((e) => e.origem?.tipo !== 'ajuste' && dia(e.date))
  d.despensa.itens.forEach((i) => i.compras.forEach(dia))
  d.pets.cuidados.forEach((x) => x.feito.forEach(dia))
  d.erva.becks.forEach((b) => dia(b.date))
  d.erva.compras.forEach((b) => dia(b.date))
  d.notes.forEach((n) => n.updatedAt && dia(new Date(n.updatedAt).toISOString()))
  const s = d.settings
  const marcas = d.habits.reduce((t, h) => t + (h.history?.length ?? 0), 0)
  const tarefas = d.taskArchive.length + d.routine.reduce((t, r) => t + r.done.length, 0)
  const lancamentos = d.fin.entries.filter((e) => e.origem?.tipo !== 'ajuste').length
  const erva = d.erva.becks.length + d.erva.compras.length
  const ativasCat = new Set(ativas.map((m) => m.categoria))
  const telas = [
    tarefas > 0,
    marcas > 0,
    d.diary.length > 0,
    d.notes.length > 0,
    lancamentos > 0,
    d.despensa.itens.length > 0,
    ativasCat.has('pets') && (d.pets.pets.length > 0 || d.pets.cuidados.length > 0),
    ativasCat.has('erva') && erva > 0,
  ].filter(Boolean).length
  const c: Contagem = {
    perfil: (d.profile.name.trim() ? 1 : 0) + (d.profile.photo ? 1 : 0),
    jeito: (s.tema && s.tema !== 'rosa') || s.fonte === 'classica' || s.crt ? 1 : 0,
    dias: dias.size,
    telas,
    tarefas,
    diasTarefa: new Set(diasTarefa).size,
    marcas,
    seguidos: maiorSequencia(d.habits.flatMap((h) => h.history ?? [])),
    logs: d.diary.length,
    humores: new Set(d.diary.map((e) => e.mood).filter((m) => m && m !== 'calma' && m !== 'chapado')).size,
    diarioSeguidos: maiorSequencia(d.diary.map((e) => e.date)),
    notas: d.notes.length,
    adesivos: d.notes.reduce((t, n) => t + (n.stickers?.length ?? 0), 0),
    lancamentos,
    sobras: d.fin.leftovers.length,
    contasPagas: d.fin.entries.filter((e) => e.origem?.tipo === 'conta').length,
    compras: d.despensa.itens.reduce((t, i) => t + i.compras.length, 0),
    itensDespensa: d.despensa.itens.length,
    pets: d.pets.pets.length,
    cuidados: d.pets.cuidados.reduce((t, x) => t + x.feito.length, 0),
    erva,
    ervaCompras: d.erva.compras.length,
    pesagens: d.erva.pesagens.length,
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
export const nomeNivel = (m: Missao) => NIVEIS[m.nivel].nome
