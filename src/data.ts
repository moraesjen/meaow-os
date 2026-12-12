import type { DiaryEntry, FinanceState, Habit, MoodId, Note, NoteTheme, Profile, RoutineItem, Task, TemaId, View } from './types'
import { PAPEIS_NOVOS } from './novos'

/* ============================================================
   Constantes, regras de gamificação e dados iniciais (mock)
   ============================================================ */

/** XP por check (regra do header "status // nv") */
export const XP = { tarefa: 10, habito: 20 } as const
export const XP_PER_LEVEL = 1000
export const INITIAL_XP = 0 // começa no nv 01
/** a partir dessa hora, mais de 50% pendente vira status "pendente" (o nome da carta no topo fica salmão) */
export const PENDENTE_HORA = 20

/* ---------------- tarô: cada nível (a cada XP_PER_LEVEL xp) é uma carta dos arcanos maiores, na ordem da
   "jornada do louco", do 0 (o louco) ao XXI (o mundo), e o topo mostra o nome dela. os níveis não acabam:
   do nv 22 em diante o nome fica o mundo, pra sempre.
   nome: o que aparece no topo (até 12 letras, pra caber num celular de 360px); cheio: o nome inteiro, quando é maior ---------------- */
export const ARCANOS: { nome: string; numeral: string; cheio?: string; sobre: string }[] = [
  { nome: 'o louco', numeral: '0', sobre: 'o começo da jornada: um passo no escuro, cheio de vontade' },
  { nome: 'o mago', numeral: 'I', sobre: 'você já tem as ferramentas. agora é usar' },
  { nome: 'a papisa', numeral: 'II', sobre: 'intuição e o que se aprende em silêncio' },
  { nome: 'a imperatriz', numeral: 'III', sobre: 'o que você plantou começa a crescer' },
  { nome: 'o imperador', numeral: 'IV', sobre: 'estrutura, rotina e pé no chão' },
  { nome: 'o hierofante', numeral: 'V', sobre: 'aprender com quem veio antes' },
  { nome: 'os amantes', numeral: 'VI', sobre: 'escolhas feitas com o coração' },
  { nome: 'o carro', numeral: 'VII', sobre: 'foco e vontade pra seguir em frente' },
  { nome: 'a força', numeral: 'VIII', sobre: 'coragem com calma e paciência' },
  { nome: 'o eremita', numeral: 'IX', sobre: 'um tempo pra olhar pra dentro' },
  { nome: 'a roda', numeral: 'X', cheio: 'a roda da fortuna', sobre: 'os ciclos giram e a sorte muda' },
  { nome: 'a justiça', numeral: 'XI', sobre: 'equilíbrio: cada coisa no seu lugar' },
  { nome: 'o enforcado', numeral: 'XII', sobre: 'ver tudo de outro ângulo' },
  { nome: 'a morte', numeral: 'XIII', sobre: 'um fim que abre espaço pro novo' },
  { nome: 'a temperança', numeral: 'XIV', sobre: 'o meio-termo, sem pressa' },
  { nome: 'o diabo', numeral: 'XV', sobre: 'encarar as próprias amarras' },
  { nome: 'a torre', numeral: 'XVI', sobre: 'o que não servia mais desmorona' },
  { nome: 'a estrela', numeral: 'XVII', sobre: 'esperança e calma depois da tempestade' },
  { nome: 'a lua', numeral: 'XVIII', sobre: 'atravessar a dúvida e o que não se vê' },
  { nome: 'o sol', numeral: 'XIX', sobre: 'alegria, clareza e energia' },
  { nome: 'o julgamento', numeral: 'XX', sobre: 'despertar e fazer um balanço' },
  { nome: 'o mundo', numeral: 'XXI', sobre: 'a jornada completa. essa carta agora é sua pra sempre' },
]
/** a carta do nível: nv 1 = o louco ... nv 22 = o mundo, e o mundo fica do 22 em diante */
export const cartaDoNivel = (nivel: number) => ARCANOS[Math.min(Math.max(1, nivel), ARCANOS.length) - 1]
/** quantas vezes uma tag do diário precisa aparecer no mês p/ virar sugestão de hábito */
export const TAG_THRESHOLD = 3

/** cor das barras de progresso e de atenção (seguem o tema) */
export const BARRA = 'var(--color-barra)'
export const SALMAO = 'var(--color-salmao)'

/* ---------------- temas de cor. as cores de verdade ficam no src/index.css (o seletor mostra uma janelinha
   de cada tema usando o próprio css); aqui o nome, a cor principal e o fundo, que também pinta a barra do celular.
   escuro: fundo preto e letra clara (a barra do celular fica com ícones claros) ---------------- */

/* cada tema tem o nome da cor principal e o código dela, como num computador (ex.: rosa #ca217c).
   a cor principal é a forte do tema (a que marca o que está escolhido), menos onde a cara do tema é outra:
   bege (a cor das janelas), preto (o fundo) e azul-noite (as janelas). o id é o nome antigo e não muda,
   porque é ele que fica salvo (e no data-tema do src/index.css). a ordem segue a roda de cores */
export const TEMAS: { id: TemaId; label: string; cor: string; fundo: string; escuro?: boolean }[] = [
  { id: 'rosa', label: 'rosa', cor: '#ca217c', fundo: '#FFE4F5' },
  { id: 'cacau', label: 'cacau', cor: '#c9659a', fundo: '#F4D9E6' },
  { id: 'framboesa', label: 'vinho', cor: '#7e2a53', fundo: '#F2DCEF' },
  { id: 'amora', label: 'púrpura', cor: '#872d72', fundo: '#F8DCE6' },
  { id: 'orquidea', label: 'orquídea', cor: '#a577b5', fundo: '#E4E8DC' },
  { id: 'hortela', label: 'hortelã', cor: '#7c5687', fundo: '#D1EACD' },
  { id: 'uva', label: 'violeta', cor: '#7546e8', fundo: '#EBE4FD' },
  { id: 'hortensia', label: 'marinho', cor: '#2f3a6e', fundo: '#E3E9F8' },
  { id: 'mirtilo', label: 'azul', cor: '#1747bb', fundo: '#E2E5FB' },
  { id: 'algodao', label: 'azul-aço', cor: '#477698', fundo: '#FBE3E9' },
  { id: 'morango', label: 'vermelho', cor: '#a30002', fundo: '#FFF3E6' },
  { id: 'cereja', label: 'bordô', cor: '#781727', fundo: '#F6E4DA' },
  { id: 'marinheiro', label: 'carmesim', cor: '#9b1f39', fundo: '#F4E9E1' },
  { id: 'camelia', label: 'camélia', cor: '#a41e3a', fundo: '#D5E6E2' },
  { id: 'roma', label: 'romã', cor: '#c33a57', fundo: '#F6E8CF' },
  { id: 'figo', label: 'castanho', cor: '#724e4d', fundo: '#F2E3E7' },
  { id: 'chocolate', label: 'marrom', cor: '#7a3b2e', fundo: '#F7E4CF' },
  { id: 'outono', label: 'bege', cor: '#dcc8a4', fundo: '#F3EBDD' },
  { id: 'matcha', label: 'oliva', cor: '#626749', fundo: '#FBE3E6' },
  { id: 'preto', label: 'preto', cor: '#0e0e12', fundo: '#0E0E12', escuro: true },
  { id: 'noite', label: 'azul-noite', cor: '#0f1328', fundo: '#07050C', escuro: true },
  { id: 'brasa', label: 'escarlate', cor: '#bb040b', fundo: '#0A0303', escuro: true },
  { id: 'chiclete', label: 'pink', cor: '#cf3c72', fundo: '#010103', escuro: true },
  { id: 'crepusculo', label: 'laranja', cor: '#fd6d3b', fundo: '#0D0C12', escuro: true },
  { id: 'ameixa', label: 'ameixa', cor: '#a13c66', fundo: '#1A0918', escuro: true },
  { id: 'naval', label: 'naval', cor: '#a8363f', fundo: '#11151C', escuro: true },
  { id: 'ametista', label: 'ametista', cor: '#a67ebe', fundo: '#161323', escuro: true },
]
/** temas que existiam antes e o parecido de agora (quem tinha escolhido um deles não volta pro rosa) */
const TEMAS_ANTIGOS: Record<string, TemaId> = { lavanda: 'uva', menta: 'morango', pessego: 'chocolate', ceu: 'mirtilo', baunilha: 'chocolate' }
export const temaDe = (id?: string) => {
  const atual = id && id in TEMAS_ANTIGOS ? TEMAS_ANTIGOS[id] : id
  return TEMAS.find((t) => t.id === atual) ?? TEMAS[0]
}

/* ---------------- barra de baixo: o ~/ fica sempre, na ponta; os atalhos são escolhidos em ~/perfil ---------------- */

/** telas que podem virar atalho, na mesma ordem do "meu computador". match: telas em que a aba fica acesa */
export const ABAS: { v: View; label: string; match: View[] }[] = [
  { v: 'perfil', label: './perfil', match: ['perfil'] },
  { v: 'cron', label: './cron', match: ['cron'] },
  { v: 'habitos', label: './habitos', match: ['habitos'] },
  { v: 'diario', label: './diario', match: ['diario'] },
  { v: 'notas', label: './notas', match: ['notas', 'nota_editor'] },
  { v: 'listas', label: './listas', match: ['listas'] },
  { v: 'stats', label: './stats', match: ['stats'] },
  { v: 'financas', label: './financas', match: ['financas'] },
  { v: 'despensa', label: './despensa', match: ['despensa'] },
  { v: 'pets', label: './pets', match: ['pets'] },
  { v: 'erva', label: './erva', match: ['erva'] },
]
/** com o "./" na frente, cabem o ~/ e mais 4 num celular de 360px sem apertar (as outras telas ficam no meu computador) */
export const MAX_ABAS = 4
export const ABAS_PADRAO: View[] = ['cron', 'diario', 'notas', 'financas']
/** os atalhos escolhidos, sempre na ordem do meu computador (ignora tela que não existe e corta no máximo) */
export const abasDe = (escolha?: View[], ligada: (v: View) => boolean = () => true) => {
  const tem = new Set(escolha ?? ABAS_PADRAO)
  return ABAS.filter((a) => tem.has(a.v) && ligada(a.v)).slice(0, MAX_ABAS)
}

/* ---------------- humores (as carinhas são pixel art em src/ui.tsx, Emoticon, sempre amarelinhas: não mudam com o tema) ---------------- */

/** os 4 humores que dá pra escolher */
export const MOODS: { id: MoodId; label: string }[] = [
  { id: 'feliz', label: 'alegria' },
  { id: 'triste', label: 'tristeza' },
  { id: 'raiva', label: 'raiva' },
  { id: 'entediada', label: 'tédio' },
]
/** todos, com a calma (que saiu da escolha, mas continua nos logs antigos e nas contas) */
/** humor secreto: só aparece pra escolher no dia em que teve beck marcado em ~/erva (e sempre dentro da ~/erva) */
export const HUMOR_SECRETO: { id: MoodId; label: string } = { id: 'chapado', label: 'chapadão' }
export const TODOS_HUMORES: { id: MoodId; label: string }[] = [...MOODS, { id: 'calma', label: 'calma' }, HUMOR_SECRETO]
// os ids ficam como estavam (o diário guarda eles); o que aparece na tela é o label
export const moodLabel = (id: MoodId) => TODOS_HUMORES.find((m) => m.id === id)?.label ?? id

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
  { id: 'pintura', label: 'pintura' },
  { id: 'notepad', label: 'notepad' },
  { id: 'postit', label: 'post-it' },
  { id: 'quadriculado', label: 'quadriculado' },
  { id: 'recorte', label: 'recorte' },
  { id: 'ondinha', label: 'ondinha' },
  { id: 'mural', label: 'mural' },
  { id: 'pudim', label: 'pudim' },
  // (o hamster saiu da lista: a imagem era de baixa qualidade. nota antiga com ele continua abrindo)
  // papéis novos (dez/2026)
  ...PAPEIS_NOVOS.map((p) => ({ id: p.id as NoteTheme, label: p.label })),
]

/* adesivos prontos, em cartelas (public/stickers/<pasta>/<nome>.png, recortados das cartelas de referência).
   os adesivos antigos (public/stickers/*.png) saíram da lista, mas os arquivos ficam: nota antiga que usa continua com eles.
   pixel: desenhado em pixel art (aparece sem suavizar) */
const cartela = (pasta: string, nomes: string[]) => nomes.map((id) => ({ id, src: `/stickers/${pasta}/${id}.png` }))
export const STICKER_SHEETS: { id: string; label: string; pixel: boolean; items: { id: string; src: string }[] }[] = [
  {
    id: 'carinhas',
    label: 'carinhas',
    pixel: true,
    items: cartela('carinhas', ['rindo', 'de-boa', 'legal', 'beijinho', 'afe', 'chorando', 'berrando', 'chocada', 'cartinha', 'calendario', 'bateria-100', 'bateria-80', 'bateria-50', 'bateria-20', 'bateria-1']),
  },
  {
    id: 'retro',
    label: 'retrô',
    pixel: true,
    items: cartela('retro', [
      'computador', 'pc-travado', 'janela-erro', 'cursor', 'cursor-2', 'maozinha', 'disquete', 'cd', 'cd-holo', 'fone', 'ipod', 'player',
      'camera', 'checklist', 'lupa', 'ampulheta', 'ampulheta-rosa', 'estrelinha', 'invasor', 'dino', 'balao', 'start',
    ]),
  },
  {
    id: 'arcade',
    label: 'arcade',
    pixel: true,
    items: cartela('jogos', ['super-estrela', 'bloco', 'come-come', 'gato-arco-iris', 'ourico', 'espada', 'energetico', 'gato-gritando', 'foguete', 'maca', 'festa', 'disco']),
  },
  {
    id: 'kawaii',
    label: 'kawaii',
    pixel: true,
    items: cartela('jogos', [
      'laco', 'asinha', 'brilho', 'my-tears', 'retrato', 'aviaozinho', 'musica', 'trevo', 'golfinho', 'golfinho-rosa', 'coqueiro', 'fita',
      'derretido', 'estatua', 'minhoca', 'minhoca-azul', 'rosquinha',
    ]),
  },
  {
    id: 'papelaria',
    label: 'papelaria',
    pixel: false,
    items: cartela('papelaria', [
      'washi', 'alfinete', 'alfinete-rosa', 'alfinete-verde', 'prendedor-lilas', 'prendedor-amarelo', 'prendedor-florzinha', 'prendedor-azul', 'prendedor-verde', 'prendedor-poa',
      'selo-love', 'look-for-the-good', 'just-a-girl', 'polaroid', 'bilhete', 'post-it', 'camerazinha', 'lacre', 'livro', 'botao', 'botao-flor', 'botao-lilas', 'botao-rosa',
    ]),
  },
]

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
