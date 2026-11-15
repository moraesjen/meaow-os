/* ============================================================
   Tipos do domínio do jennyfer.os
   ============================================================ */

export type View =
  | 'dashboard'
  | 'cron'
  | 'perfil'
  | 'habitos'
  | 'diario'
  | 'stats'
  | 'notas'
  | 'nota_editor'
  | 'financas'

/** 4 humores (estilo emoticon do MSN) */
export type MoodId = 'feliz' | 'triste' | 'calma' | 'raiva'

/* ---------------- cronograma + to-do ---------------- */

/** Item do cronograma fixo: se repete nos dias da semana escolhidos e entra sozinho no to-do */
export interface RoutineItem {
  id: string
  title: string
  time: string // HH:MM
  days: number[] // 0 = dom … 6 = sáb
  /** dias (YYYY-MM-DD) em que foi concluído */
  done: string[]
  /** dias em que foi pulado ("excluir só neste dia") */
  skip: string[]
  /** dia em que entrou no cronograma (dias anteriores não contam nas métricas) */
  createdAt?: string
}

/** Tarefa avulsa. Com horário, aparece também no cronograma do dia */
export interface Task {
  id: string
  title: string
  date: string | null // dia planejado (null = sem data, fica no to-do até concluir)
  time: string | null // HH:MM opcional
  doneAt: string | null // dia em que foi concluída
}

/** tarefa concluída que saiu do to-do e foi pro arquivo (base das métricas) */
export interface DoneTask {
  id: string
  title: string
  date: string | null
  time: string | null
  doneAt: string
}

/** Linha unificada (rotina ou tarefa) exibida no to-do e no cronograma de um dia */
export interface DayItem {
  key: string
  kind: 'rotina' | 'tarefa'
  id: string
  title: string
  time: string | null
  done: boolean
  overdue: boolean // tarefa de um dia anterior ainda aberta
  skipped: boolean // item da rotina pulado neste dia
}

/* ---------------- hábitos ---------------- */

/** Hábitos de dia útil ficam invisíveis no fim de semana e vice-versa */
export type HabitPeriod = 'seg-sex' | 'fds'

export interface Habit {
  id: string
  name: string
  category: string
  goal: number // meta semanal (1–7)
  period: HabitPeriod
  /** false = vale só nesta semana/fds e some na virada */
  repeat: boolean
  checks: number
  stars: number // execuções extras além da meta
  /** último dia marcado (trava diária: 1 marcação por dia) */
  lastMark?: string
  /** todas as marcações (uma data por quadradinho/extra) — histórico p/ métricas */
  history?: string[]
}

export interface HabitWeek {
  id: string
  weekStart: string
  label: string // ex: "semana 2 de novembro"
  items: Pick<Habit, 'name' | 'category' | 'period' | 'goal' | 'checks' | 'stars'>[]
}

/* ---------------- diário / notas / perfil ---------------- */

export interface DiaryEntry {
  id: string
  date: string // YYYY-MM-DD
  time: string // HH:MM:SS
  mood: MoodId | null // humor é opcional
  text: string
  tags: string[] // tags orgânicas (--tag cozinhar)
}

export type NoteTheme = 'padrao' | 'encadernado' | 'ursinhos' | 'floral' | 'menta' | 'lavanda' | 'pessego'

/** adesivo solto na nota (PNG com fundo transparente ou adesivo pronto do app) */
export interface Sticker {
  id: string
  src: string // data URL (png do aparelho) ou /stickers/*.png
  x: number // px a partir da esquerda do papel
  y: number // px a partir do topo do papel
  w: number // largura em px
  rot: number // graus
  pixel?: boolean // adesivo pixel-art (renderiza sem suavizar)
}

export interface Note {
  id: string
  title: string
  html: string
  theme: NoteTheme
  updatedAt: number
  archived?: boolean
  stickers?: Sticker[]
}

export interface Profile {
  name: string
  photo: string | null // data URL (quadrada, 320px)
  photoPixel: string | null // versão 48px posterizada (efeito 8-bit)
  pixel: boolean // exibir a versão 8-bit
}

/* ---------------- finanças ---------------- */

/** Conta a pagar (fica presa no cofre até ser paga) */
export interface Bill {
  id: string
  nome: string
  valor: number
  dia: number // dia do vencimento
  parcelas: number | null // total de parcelas (null = recorrente sem fim)
  parcelaAtual: number
  pago: boolean
}

/** Provisão / despesa fixa reservada: gastos com a mesma categoria consomem o teto */
export interface Provision {
  id: string
  nome: string // = categoria
  valor: number
}

/** Radar de reposição (inventário básico): custo mensal previsto */
export interface InventoryItem {
  id: string
  nome: string
  valor: number
  comprado: boolean
}

export interface Expense {
  id: string
  date: string
  desc: string
  categoria: string
  valor: number
}

export interface Income {
  id: string
  date: string
  desc: string
  valor: number
}

export interface Receivable {
  id: string
  desc: string
  valor: number
}

/** Arquivo de sobras: o saldo livre que sobrou num ciclo fechado */
export interface Leftover {
  id: string
  ciclo: string
  valor: number
  resgatado: boolean
}

export interface FinanceState {
  renda: number
  diaPagamento: number
  /** início do ciclo atual (YYYY-MM-DD); '' = marco zero ainda não definido */
  cycleStart: string
  bills: Bill[]
  provisions: Provision[]
  inventory: InventoryItem[]
  expenses: Expense[]
  incomes: Income[]
  receivables: Receivable[]
  leftovers: Leftover[]
  /** categorias cuja sugestão foi recusada neste ciclo */
  dismissed: string[]
}

export interface Meta {
  lastDay: string
  weekStart: string
  lastBoot: string
  /** primeiro dia com dados (antes disso as métricas ficam vazias) */
  since?: string
}

export interface Settings {
  /** modo teste: desliga a trava de 1 marcação por dia nos hábitos */
  testMode: boolean
  lastfmUser: string
  lastfmKey: string
}
