/* ============================================================
   Tipos do domínio do meaow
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

/** 5 humores (carinhas rosa em pixel art) */
export type MoodId = 'feliz' | 'raiva' | 'triste' | 'calma' | 'entediada'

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
  /** id: do hábito (versões antigas não guardavam; aí vale o nome) */
  items: (Pick<Habit, 'name' | 'category' | 'period' | 'goal' | 'checks' | 'stars'> & { id?: string })[]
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

/** como uma conta se repete */
export type BillRepeat = 'unica' | 'mensal' | 'parcelada'

/**
 * Conta a pagar. Entra no cofre quando vence ANTES do próximo pagamento;
 * se vence depois, fica só como lembrete e entra no cofre quando o mês dela começar.
 */
export interface Bill {
  id: string
  nome: string
  valor: number
  /** próximo vencimento em aberto (YYYY-MM-DD) */
  vence: string
  /** dia do mês preferido (31 continua 31 depois de um fevereiro) */
  dia: number
  repete: BillRepeat
  /** só p/ parcelada: total de parcelas e a parcela que vence em `vence` */
  parcelas: number
  parcelaAtual: number
}

/** Limite por categoria (mercado R$ 600): o que ainda não foi gasto fica no cofre */
export interface Limit {
  id: string
  nome: string // = categoria dos gastos
  valor: number // teto por mês
  /** mês (cycleStart) em que a sobra foi liberada pro saldo livre */
  liberado?: string
  /** gasto neste mês ANTES de anotar no app (já está descontado do saldo, só conta no limite) */
  antes?: { ciclo: string; valor: number }
}

/** Compra do mês (ração, remédio...): o preço previsto fica no cofre até você comprar */
export interface Purchase {
  id: string
  nome: string
  valor: number // preço previsto
  /** mês (cycleStart) em que foi comprada antes de anotar no app (sem lançar gasto) */
  compradoAntes?: string
}

/** de onde veio um lançamento automático (p/ editar e desfazer com segurança) */
export type EntryOrigin =
  | { tipo: 'conta'; bill: Bill } // pagamento de conta: guarda a conta como estava, p/ desfazer
  | { tipo: 'compra'; id: string } // compra do mês
  | { tipo: 'ajuste' } // ajuste de saldo / saldo inicial
  | { tipo: 'receber'; item?: Receivable } // veio de "a receber" (item: pra voltar pra lista se apagar)
  /** salário: o automático do dia do pagamento ou um lançado à mão.
      reabre: ele abriu o mês antes do dia; apagar volta pro mês anterior (e tira a sobra que ele guardou)
      item: veio do "a receber" (salário que atrasou); apagar devolve ele pra lista */
  | { tipo: 'salario'; reabre?: { cycleStart: string; leftover?: string }; item?: Receivable }

/** Lançamento do extrato: tudo que entrou ou saiu da conta */
export interface Entry {
  id: string
  kind: 'gasto' | 'entrada'
  date: string // YYYY-MM-DD
  desc: string
  categoria: string
  valor: number // sempre positivo
  origem?: EntryOrigin
}

export interface Receivable {
  id: string
  desc: string
  valor: number
  /** salário que ainda não caiu: ao receber, entra como o salário do mês */
  salario?: boolean
}

/** Sobra de um mês fechado: fica guardada (fora do saldo livre) até ser resgatada */
export interface Leftover {
  id: string
  ciclo: string
  valor: number
  resgatado: boolean
  /** de que dia a que dia foi o mês que sobrou (as sobras antigas só têm `ciclo`, ex: "out/2026") */
  de?: string
  ate?: string
}

export interface FinanceState {
  v: 2
  /** salário por mês: entra sozinho no dia do pagamento (0 = renda variável) */
  renda: number
  diaPagamento: number
  /** início do mês financeiro atual (YYYY-MM-DD); '' = ainda não começou */
  cycleStart: string
  /** dia em que o saldo foi informado pela 1ª vez (gastos de antes já estão nele) */
  inicio: string
  bills: Bill[]
  limits: Limit[]
  purchases: Purchase[]
  /** lançamentos, o mais novo primeiro. saldo em conta = soma de todos */
  entries: Entry[]
  receivables: Receivable[]
  leftovers: Leftover[]
  /** categorias cuja sugestão de limite foi recusada neste mês */
  dismissed: string[]
  /** fim do mês atual escolhido à mão ao mudar o dia do pagamento (vale só até a próxima virada) */
  fimMes?: string
  /** o que a última virada automática fez (p/ o aviso "mês novo" com [ caiu ] / [ ainda não caiu ]) */
  virada?: {
    em: string
    /** id do salário que entrou sozinho */
    salario?: string
    /** quanto foi pras sobras guardadas */
    sobra: number
    /** o mês abriu num salário que já tinha caído antes do dia */
    antes?: boolean
  }
}

export interface Meta {
  lastDay: string
  weekStart: string
  lastBoot: string
  /** primeiro dia com dados (antes disso as métricas ficam vazias) */
  since?: string
}

/** temas de cor do app (todos pastel); o padrão é o rosa */
export type TemaId = 'rosa' | 'lavanda' | 'menta' | 'pessego' | 'ceu' | 'baunilha'

export interface Settings {
  /** modo teste: desliga a trava de 1 marcação por dia nos hábitos */
  testMode: boolean
  lastfmUser: string
  lastfmKey: string
  /** tema de cor escolhido em ~/perfil (sem nada = rosa) */
  tema?: TemaId
}
