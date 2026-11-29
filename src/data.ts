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

/* ---------------- temas de cor (todos pastel). as cores de verdade ficam no src/index.css;
   aqui só o nome e 3 cores pra prévia no seletor (fundo também pinta a barra do celular) ---------------- */

export const TEMAS: { id: TemaId; label: string; fundo: string; destaque: string; forte: string }[] = [
  { id: 'rosa', label: 'rosa', fundo: '#FFD1DC', destaque: '#FFB8CE', forte: '#C94477' },
  { id: 'lavanda', label: 'lavanda', fundo: '#E4DBFA', destaque: '#CDBDF5', forte: '#6F4FBE' },
  { id: 'menta', label: 'menta', fundo: '#CDEFE0', destaque: '#A6E2C8', forte: '#277A5C' },
  { id: 'pessego', label: 'pêssego', fundo: '#FFDCC8', destaque: '#FFC2A3', forte: '#B0532C' },
  { id: 'ceu', label: 'céu', fundo: '#D2E6FA', destaque: '#B2D3F4', forte: '#2C69AA' },
  { id: 'baunilha', label: 'baunilha', fundo: '#FAEFC2', destaque: '#F4E197', forte: '#846812' },
]
export const temaDe = (id?: TemaId) => TEMAS.find((t) => t.id === id) ?? TEMAS[0]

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
