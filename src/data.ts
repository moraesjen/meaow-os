import type { DiaryEntry, FinanceState, Habit, MoodId, Note, NoteTheme, Profile, RoutineItem, Task } from './types'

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

/** verde das barras de progresso (o neon puro fica só em texto sobre preto) */
export const NEON = '#7FDB6A'
export const SALMAO = '#FFB0B0'

/* ---------------- humores (emoticons MSN) ---------------- */

export const MOODS: { id: MoodId; label: string; src: string }[] = [
  { id: 'feliz', label: 'feliz', src: '/msn-feliz.png' },
  { id: 'triste', label: 'triste', src: '/msn-triste.png' },
  { id: 'calma', label: 'calma', src: '/msn-calma.png' },
  { id: 'raiva', label: 'raiva', src: '/msn-raiva.png' },
]
export const moodSrc = (id: MoodId) => MOODS.find((m) => m.id === id)?.src ?? MOODS[0].src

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

/** adesivos pixel-art prontos (public/stickers) */
export const STICKER_PACK = ['coracao', 'estrela', 'laco', 'gatinho', 'flor', 'brilho', 'nuvem', 'morango'].map((id) => ({ id, src: `/stickers/${id}.png` }))

/* ---------------- finanças ---------------- */

export const CATEGORIAS_GASTO = ['mercado', 'padaria', 'lanches', 'shopee', 'transporte', 'farmácia', 'pets', 'lazer']

/* ---------------- dados iniciais ---------------- */

export const defaultProfile = (): Profile => ({ name: 'jennyfer', photo: null, photoPixel: null, pixel: false })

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
