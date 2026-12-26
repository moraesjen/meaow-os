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
  | 'despensa' // ~/casa: a despensa (o que tem em casa e a lista do mercado) e as tarefas da casa
  | 'pets' // ~/pets: cada pet, ração, coisas, compras e saúde
  | 'erva' // ~/erva: estoque em gramas, becks, compras e quanto gasta por mês
  | 'listas' // ~/listas: listas livres estilo listography (assistindo, coleções, metas, favoritos)

/** 5 humores (carinhas desenhadas nas cores do tema) */
export type MoodId = 'feliz' | 'raiva' | 'triste' | 'calma' | 'entediada' | 'chapado'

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

/** (antigo) seg a sex ou fim de semana. hoje cada hábito escolhe os dias (`days`); sem `days`, vale o período */
export type HabitPeriod = 'seg-sex' | 'fds'

export interface Habit {
  id: string
  name: string
  category: string
  goal: number // meta semanal (1–7)
  period: HabitPeriod
  /** dias em que o hábito aparece (0 = dom … 6 = sáb). sem nada: os do período antigo */
  days?: number[]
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
  items: (Pick<Habit, 'name' | 'category' | 'period' | 'days' | 'goal' | 'checks' | 'stars'> & { id?: string })[]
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

export type NoteTheme =
  | 'padrao' | 'encadernado' | 'ursinhos' | 'floral' | 'menta' | 'lavanda' | 'pessego'
  | 'pintura' | 'notepad' | 'postit' | 'quadriculado' | 'recorte' | 'ondinha' | 'mural' | 'pudim' | 'hamster'
  // papéis novos (dez/2026): estampas de public/novos/papeis (PAPEIS_NOVOS em src/novos.ts)
  | 'novo-1' | 'novo-2' | 'novo-3' | 'novo-4' | 'novo-5' | 'novo-6'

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
  photoPixel: string | null // versão 8-bit (44px, 16 cores, pontilhado: pixelarCanvas em src/device.ts)
  /** qual versão do efeito 8-bit gerou o photoPixel (sem nada = a antiga, borrada: é refeita sozinha) */
  pixelVersao?: number
  pixel: boolean // exibir a versão 8-bit
  /** título escolhido (ganho nas missões), aparece embaixo do nome */
  titulo?: string
  /** moldura da foto (ganha nas missões) */
  moldura?: string
  /** efeito do card do perfil na home (ganho nas missões) */
  efeito?: string
  /** moldura do card do perfil na home (MOLDURAS_CARD em src/novos.ts; sem nada = nenhuma) */
  molduraCard?: string // (saiu: as molduras do card ficavam bugadas; o valor salvo é ignorado)
  /** missões que já foram avisadas (pra avisar só as novas) */
  missoesVistas?: string[]
  /** quando cada missão foi completada (id → YYYY-MM-DD). as completadas antes dessa versão não têm data */
  missoesQuando?: Record<string, string>
  /** emblemas escolhidos pra aparecer na home (ids das missões, até 6). sem nada: os últimos ganhos */
  emblemas?: string[]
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
  /** ajuste de saldo / saldo inicial. correcao: erro de digitação no saldo (não é entrada nem saída: fica fora do entrou/saiu) */
  | { tipo: 'ajuste'; correcao?: boolean }
  /** dinheiro que você emprestou: sai da conta mas não é gasto (item: o "a receber" criado junto; apagar tira ele da lista) */
  | { tipo: 'emprestimo'; item: Receivable }
  | { tipo: 'receber'; item?: Receivable; devolucao?: boolean } // veio de "a receber" (item: pra voltar pra lista se apagar). devolucao: alguém devolvendo um empréstimo que não estava anotado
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
  /** dinheiro que você emprestou: a devolução não conta como renda do mês */
  emprestimo?: boolean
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
  /** o "em conta" informado nesse dia. com ele, lançar algo com data de antes do `inicio` não muda o saldo (já estava nele) */
  saldoInicio?: number
  /** (opcional) quanto tinha logo antes do começo do mês financeiro: o que não for lançado vira "antes de voltar pro app" */
  antesDoApp?: number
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

/** temas de cor do app; o padrão é o rosa (os nomes antigos viram um destes em temaDe, no data.ts) */
export type TemaId =
  | 'rosa' | 'algodao' | 'amora' | 'framboesa' | 'cereja' | 'figo' | 'uva' | 'hortensia' | 'mirtilo' | 'morango' | 'outono' | 'chocolate'
  | 'matcha' | 'orquidea' | 'hortela' | 'marinheiro' | 'cacau' | 'camelia' | 'roma'
  | 'preto' | 'noite' | 'brasa' | 'chiclete' | 'crepusculo' | 'ameixa' | 'naval' | 'ametista' // escuros

export interface Settings {
  /** (modo dev) desliga a trava de 1 marcação por dia nos hábitos */
  testMode: boolean
  /** modo dev: escondido, liga tocando 10x no ~/perfil lá em cima */
  dev?: boolean
  /** (modo dev) todos os títulos, molduras e efeitos liberados */
  devEnfeites?: boolean
  /** tema de cor escolhido em ~/perfil (sem nada = rosa) */
  tema?: TemaId
  /** atalhos da barra de baixo, escolhidos em ~/perfil (sem nada = os padrão; o ~/ fica sempre) */
  abas?: View[]
  /** fonte do app: terminal (VT323 + Jersey 10, o padrão) ou clássica (JetBrains Mono + Pixelify Sans) */
  fonte?: 'terminal' | 'classica'
  /** tela de tubo (linhas de monitor antigo) por cima do app todo */
  crt?: boolean  /** ~/erva é opcional: só aparece (ícone, atalho, aviso e o humor secreto) se ligar em ~/perfil */
  erva?: boolean
  /** ~/pets também é opcional (tem gente que não tem pet). sem nada: ligado só se já tiver pet cadastrado */
  pets?: boolean
  /** notificações do celular (src/avisos.ts). sem nada = desligadas */
  avisos?: import('./avisos').ConfigAvisos
}

/* ---------------- casa: despensa ---------------- */

/** onde a coisa fica em casa (agrupa o que tem e a lista do mercado) */
export type Lugar = 'geladeira' | 'freezer' | 'hortifruti' | 'despensa' | 'limpeza' | 'higiene' | 'outros'

/** como está em casa: tem / acabando / acabou */
export type EstadoItem = 'tem' | 'acabando' | 'acabou'

export interface PantryItem {
  id: string
  nome: string
  lugar: Lugar
  estado: EstadoItem
  /** sempre sugerido (arroz, leite...) */
  sempre?: boolean
  /** quanto costuma comprar (texto livre: "2 pacotes", "1 kg") */
  qtd?: string
  /** dias (YYYY-MM-DD) em que foi comprado: o app aprende de quanto em quanto tempo compra */
  compras: string[]
  /** dias em que acabou: de uma compra até acabar = quanto dura */
  acabou: string[]
}

/** item de uma lista de compras (a do mercado ou a dos pets) */
export interface ShopItem {
  id: string
  nome: string
  /** o que ele repõe: item da despensa, ração/areia ou coisa dos pets (ao comprar, volta pra casa) */
  ref?: string
  qtd?: string
  /** já está no carrinho */
  feito: boolean
}

export interface PantryData {
  v: 1
  /** vai ao mercado a cada quantos dias */
  intervalo: number
  /** (não é mais usado: as sugestões vêm da despensa) próxima ida */
  proxima: string
  /** dias em que fez as compras */
  idas: string[]
  itens: PantryItem[]
  lista: ShopItem[]
  /** sugestões dispensadas até a próxima compra (ids dos itens) */
  dispensadas: string[]
}

/* ---------------- casa: pets ---------------- */

export type PetEspecie = 'gato' | 'cachorro' | 'outro'

export interface Pet {
  id: string
  nome: string
  especie: PetEspecie
  /** YYYY-MM-DD ('' = não sabe) */
  nascimento: string
  /** texto livre: "4,2 kg" */
  peso: string
  /** necessidades: alergias, remédio contínuo, jeitinho... */
  notas: string
}

/** ração, areia, sachê: o pacote aberto vai acabando conforme o que cada pet consome por dia */
export interface PetSupply {
  id: string
  nome: string
  /** kg (consumo em g por dia) ou un (consumo em unidades por dia) */
  unidade: 'kg' | 'un'
  /** tamanho do pacote (kg ou unidades) */
  pacote: number
  /** quanto cada pet consome por dia (id do pet -> g ou un) */
  consumo: Record<string, number>
  /** dia em que abriu o pacote atual ('' = nenhum aberto) */
  aberto: string
  /** pacotes fechados guardados */
  estoque: number
}

/** novo / bom / gasto (hora de trocar) / precisa (ainda não tem) */
export type PetCoisaEstado = 'novo' | 'bom' | 'gasto' | 'precisa'

/** o que os pets têm (brinquedo, cama, arranhador...) ou precisam ter */
export interface PetCoisa {
  id: string
  /** '' = de todos (o primeiro de `petIds`, pras versões antigas) */
  petId: string
  /** de mais de um pet (ex.: gohan e bulma). vazio = de todos */
  petIds?: string[]
  nome: string
  estado: PetCoisaEstado
  /** desde quando tem (YYYY-MM-DD) */
  desde?: string
}

export type PetCuidadoTipo = 'vacina' | 'vermifugo' | 'antipulgas' | 'consulta' | 'banho' | 'remedio' | 'outro'

/** vacina, vermífugo, antipulgas, consulta, banho/tosa, remédio: repete a cada N dias */
export interface PetCuidado {
  id: string
  petId: string
  tipo: PetCuidadoTipo
  nome: string
  /** a cada quantos dias (0 = não repete) */
  intervalo: number
  /** dias em que foi feito */
  feito: string[]
  /** próxima data marcada à mão ('' = a última + o intervalo) */
  proxima: string
}

export interface PetsData {
  v: 1
  pets: Pet[]
  suprimentos: PetSupply[]
  coisas: PetCoisa[]
  cuidados: PetCuidado[]
  lista: ShopItem[]
  /** sugestões dispensadas até as próximas compras (ids) */
  dispensadas: string[]
  /** hora de colocar a ração: os horários do dia e o que já foi marcado (dia -> horários). sem nada: 08:00 e 19:00 */
  refeicoes?: { horarios: string[]; feitas: Record<string, string[]> }
}
