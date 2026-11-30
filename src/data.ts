import type { DiaryEntry, FinanceState, Habit, MoodId, Note, NoteTheme, Profile, RoutineItem, Task, TemaId } from './types'

/* ============================================================
   Constantes, regras de gamificação e dados iniciais (mock)
   ============================================================ */

/** XP por check (regra do header "status // nv") */
export const XP = { tarefa: 10, habito: 20 } as const
export const XP_PER_LEVEL = 1000
export const INITIAL_XP = 0 // começa no nv 01
/** a partir dessa hora, mais de 50% pendente vira status "pendente" */
export const PENDENTE_HORA = 20
/** quantas vezes uma tag do diário precisa aparecer no mês p/ virar sugestão de hábito */
export const TAG_THRESHOLD = 3

/** cor das barras de progresso e de atenção (seguem o tema) */
export const BARRA = 'var(--color-barra)'
export const SALMAO = 'var(--color-salmao)'

/* ---------------- temas de cor. as cores de verdade ficam no src/index.css (o seletor mostra uma janelinha
   de cada tema usando o próprio css); aqui só o nome e o fundo, que também pinta a barra do celular.
   escuro: fundo preto e letra clara (a barra do celular fica com ícones claros) ---------------- */

// uma paleta de referência da usuária pra cada tema, na ordem das cores: rosas, roxos, azuis, vermelhos e marrons
export const TEMAS: { id: TemaId; label: string; fundo: string; escuro?: boolean }[] = [
  { id: 'rosa', label: 'rosa', fundo: '#FFE4F5' },
  { id: 'algodao', label: 'algodão', fundo: '#FBE3E9' },
  { id: 'amora', label: 'amora', fundo: '#F8DCE6' },
  { id: 'framboesa', label: 'framboesa', fundo: '#F2DCEF' },
  { id: 'cereja', label: 'cereja', fundo: '#F6E4DA' },
  { id: 'figo', label: 'figo', fundo: '#F2E3E7' },
  { id: 'uva', label: 'uva', fundo: '#EBE4FD' },
  { id: 'hortensia', label: 'hortênsia', fundo: '#E3E9F8' },
  { id: 'mirtilo', label: 'mirtilo', fundo: '#E2E5FB' },
  { id: 'morango', label: 'morango', fundo: '#FFF8D6' },
  { id: 'outono', label: 'outono', fundo: '#F3EBDD' },
  { id: 'chocolate', label: 'chocolate', fundo: '#FCE9C4' },
  { id: 'preto', label: 'preto', fundo: '#0E0E12', escuro: true },
  { id: 'noite', label: 'noite', fundo: '#07050C', escuro: true },
  { id: 'brasa', label: 'brasa', fundo: '#0A0303', escuro: true },
]
/** temas que existiam antes e o parecido de agora (quem tinha escolhido um deles não volta pro rosa) */
const TEMAS_ANTIGOS: Record<string, TemaId> = { lavanda: 'uva', menta: 'morango', pessego: 'chocolate', ceu: 'mirtilo', baunilha: 'chocolate' }
export const temaDe = (id?: string) => {
  const atual = id && id in TEMAS_ANTIGOS ? TEMAS_ANTIGOS[id] : id
  return TEMAS.find((t) => t.id === atual) ?? TEMAS[0]
}

/* ---------------- humores (carinhas rosa em pixel art, geradas por scripts/gen-assets.ps1) ---------------- */

export const MOODS: { id: MoodId; label: string; src: string }[] = [
  { id: 'feliz', label: 'alegria', src: '/humor-feliz.png' },
  { id: 'raiva', label: 'raiva', src: '/humor-raiva.png' },
  { id: 'triste', label: 'tristeza', src: '/humor-triste.png' },
  { id: 'calma', label: 'calma', src: '/humor-calma.png' },
  { id: 'entediada', label: 'tédio', src: '/humor-entediada.png' },
]
// os ids ficam como estavam (o diário guarda eles); o que aparece na tela é o label
export const moodSrc = (id: MoodId) => MOODS.find((m) => m.id === id)?.src ?? MOODS[0].src
export const moodLabel = (id: MoodId) => MOODS.find((m) => m.id === id)?.label ?? id

/* ---------------- dias da semana ---------------- */

export const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
export const DIAS_LETRA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
/** ordem de exibição: segunda primeiro */
export const SEMANA = [1, 2, 3, 4, 5, 6, 0]
export const DAY_PRESETS: { label: string; days: number[] }[] = [
  { label: 'todo dia', days: [0, 1, 2, 3, 4, 5, 6] },
  { label: 'seg-sex', days: [1, 2, 3, 4, 5] },
  { label: 'fds', days: [0, 6] },
]
export function daysLabel(days: number[]) {
  const s = [...days].sort().join(',')
  const preset = DAY_PRESETS.find((p) => [...p.days].sort().join(',') === s)
  if (preset) return preset.label
  if (!days.length) return 'nenhum dia'
  return SEMANA.filter((d) => days.includes(d))
    .map((d) => DIAS[d])
    .join(', ')
}

/* ---------------- notas ---------------- */

export const NOTE_THEMES: { id: NoteTheme; label: string }[] = [
  { id: 'padrao', label: 'padrão' },
  { id: 'encadernado', label: 'caderno' },
  { id: 'menta', label: 'menta' },
  { id: 'ursinhos', label: 'ursinhos' },
  { id: 'floral', label: 'floral' },
  { id: 'lavanda', label: 'lavanda' },
  { id: 'pessego', label: 'pêssego' },
]

/** adesivos pixel-art prontos (public/stickers, gerados por scripts/gen-assets.ps1); os do fim são no estilo OS antigo */
export const STICKER_PACK = [
  'coracao', 'estrela', 'laco', 'gatinho', 'flor', 'brilho', 'nuvem', 'morango',
  'cartinha', 'balao', 'janela', 'cursor', 'disquete', 'pasta', 'cd', 'gameboy', 'bolo', 'ursinho',
].map((id) => ({ id, src: `/stickers/${id}.png` }))

/* ---------------- finanças ---------------- */

export const CATEGORIAS_GASTO = ['mercado', 'padaria', 'lanches', 'shopee', 'transporte', 'farmácia', 'pets', 'lazer']

/* ---------------- dados iniciais ---------------- */

// começa sem nome: o ~/ diz "olá, você" até a pessoa escrever o dela em ~/perfil
export const defaultProfile = (): Profile => ({ name: '', photo: null, photoPixel: null, pixel: false })

// o app começa vazio: tudo é criado por você
export const defaultRoutine = (): RoutineItem[] => []
export const defaultTasks = (): Task[] => []
export const defaultHabits = (): Habit[] => []
export const defaultNotes = (): Note[] => []
export const defaultDiary = (): DiaryEntry[] => []

export const defaultFinance = (): FinanceState => ({
  v: 2,
  renda: 0,
  diaPagamento: 5,
  cycleStart: '',
  inicio: '',
  bills: [],
  limits: [],
  purchases: [],
  entries: [],
  receivables: [],
  leftovers: [],
  dismissed: [],
})

/** nomes exatos dos exemplos das versões anteriores (removidos 1x de quem já usava o app) */
export const OLD_EXAMPLES = {
  routine: ['café + água', 'estágio', 'aula', 'skincare + dormir', 'alongar'],
  tasks: ['faxininha de sexta', 'faxina geral', 'limpar caixa de areia', 'comprar ração dos gatos', 'dentista'],
  habits: ['desenhar', 'beber 2L de água', 'exercício', 'jogar stardew valley', 'customizar o linux'],
  notes: ['bem_vinda'],
  inventory: ['queijo', 'ração dos gatos', 'pasta de amendoim + leite em pó', 'batatas p/ airfryer'],
}
