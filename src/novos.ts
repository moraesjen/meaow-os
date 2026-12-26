/* ============================================================
   desenhos novos (dez/2026): pixel art escolhida no pinterest, recortada por ferramentas/opcoes/processar
   e guardada em public/novos/. os desenhos antigos (feitos em código) continuam: em ~/perfil → visual
   dá pra voltar pro "clássico". no html fica data-visual="novo" | "classico" (index.css esconde o outro).
   ============================================================ */
import type { IconeId } from './ui'
import type { PecaId } from './molduras'
import type { MoodId } from './types'

const base = import.meta.env.BASE_URL
export const novo = (arq: string) => `${base}novos/${arq}`

/** ícones das telas que ganharam desenho novo (os outros continuam o de código) */
export const ICONES_NOVOS: Partial<Record<IconeId, string>> = {
  ...Object.fromEntries(
    (['computador', 'calendario', 'prancheta', 'envelope', 'notas', 'grafico', 'porquinho', 'geladeira', 'patinha'] as IconeId[]).map((id) => [id, novo(`icones/${id}.png`)]),
  ),
  // ~/listas usa o livrinho rosa (o mesmo do emblema do diário)
  listas: novo('emblemas/livro.png'),
}
/** desenho largo e baixinho (o envelope com asinhas) fica miúdo no quadrado do ícone: aumenta pra ter o mesmo peso dos outros */
export const ICONES_ESCALA: Partial<Record<IconeId, number>> = { envelope: 1.25 }
/** desenhos grandes (não são pixel art de verdade): diminuem suave em vez de serrilhar */
export const ICONES_SUAVES = new Set<IconeId>(['porquinho'])

/** símbolos dos emblemas das missões */
export const EMBLEMAS_NOVOS: Partial<Record<PecaId, string>> = Object.fromEntries(
  ([
    'pataBranca', 'paleta', 'relogio', 'mapa', 'check', 'estrelinha', 'flor', 'fogo', 'livro', 'lapis', 'coracao', 'nota',
    'brilhinho', 'moeda', 'boleto', 'laco', 'maca', 'carrinho', 'pata', 'osso', 'sacola', 'balanca', 'coroa',
  ] as PecaId[]).map((id) => [id, novo(`emblemas/${id}.png`)]),
)
export const EMBLEMAS_SUAVES = new Set<PecaId>(['sacola'])

/** carinhas de humor com desenho novo */
// (o chapadão voltou pro desenho antigo, a pedido dela)
export const HUMORES_NOVOS: Partial<Record<MoodId, string>> = {}

/** bonequinho de quando não tem foto */
// (saiu: o sem foto voltou a ser o bonequinho desenhado em código, PixelPerson em src/ui.tsx)

/**
 * molduras novas da foto (desenhos em volta, estilo as decorações de avatar do discord).
 * buraco: onde a foto entra, em % da imagem (x, y, largura, altura). redonda: a foto fica redondinha dentro.
 */
export type MolduraNova = {
  id: string
  nome: string
  src: string
  buraco: [number, number, number, number]
  redonda?: boolean
  nitida?: boolean
  /** véu da cor do tema por cima (padrão 0,12). pixel art: 0, pra cor não encardir */
  veu?: number
  /** quanto a moldura passa da foto de cada lado, em % (padrão 7,5). as de pixel art são maiores, pra foto não encolher */
  sobra?: number
  /** recorte da foto (png do tamanho do buraco: onde é opaco a foto aparece). ex.: o coração */
  mascara?: string
}
export const MOLDURAS_NOVAS: MolduraNova[] = [
  { id: 'n-lacinho', nome: 'lacinho pastel', src: novo('molduras/px-lacinho.png'), buraco: [16.67, 16.67, 66.67, 66.67], redonda: true, nitida: true, veu: 0, sobra: 12 },
  // (guirlanda e xadrez com laço saíram: ficavam tortas)
  { id: 'n-gatinhos', nome: 'gatinhos', src: novo('molduras/m4.png'), buraco: [17, 17, 66, 66], redonda: true },
  { id: 'n-coelho', nome: 'jardim do coelho', src: novo('molduras/m5.png'), buraco: [10.8, 14.9, 79.5, 77.4], sobra: 2 },
]
/** molduras antigas que ganharam desenho novo (no visual clássico volta o de código) */
/** molduras antigas que ganharam desenho novo em pixel art (ferramentas/molduras/gerar.py; no visual clássico volta o de código) */
export const MOLDURAS_REDESENHADAS: Record<string, MolduraNova> = {
  gatinho: { id: 'gatinho', nome: 'coelhinho', src: novo('molduras/px-coelhinho.png'), buraco: [21.25, 31.25, 57.5, 57.5], redonda: false, nitida: true, veu: 0, sobra: 21.9, mascara: novo('molduras/px-coelhinho-mascara.png') },
  estrelas: { id: 'estrelas', nome: 'estrelas', src: novo('molduras/px-estrelas.png'), buraco: [16.67, 16.67, 66.67, 66.67], redonda: false, nitida: true, veu: 0, sobra: 12 },
  coracoes: { id: 'coracoes', nome: 'coracoes', src: novo('molduras/px-coracoes.png'), buraco: [20.0, 23.75, 60.0, 60.0], redonda: true, nitida: true, veu: 0, sobra: 18.9 },
  flores: { id: 'flores', nome: 'flores', src: novo('molduras/px-flores.png'), buraco: [16.25, 16.25, 67.5, 67.5], redonda: false, nitida: true, veu: 0, sobra: 11.3 },
  nuvem: { id: 'nuvem', nome: 'nuvem', src: novo('molduras/px-nuvem.png'), buraco: [20.0, 25.0, 60.0, 60.0], redonda: true, nitida: true, veu: 0, sobra: 18.9 },
  moedas: { id: 'moedas', nome: 'moedas', src: novo('molduras/px-moedas.png'), buraco: [16.25, 16.25, 67.5, 67.5], redonda: false, nitida: true, veu: 0, sobra: 11.3 },
  laco: { id: 'laco', nome: 'laco', src: novo('molduras/px-laco.png'), buraco: [16.25, 16.25, 67.5, 67.5], redonda: false, nitida: true, veu: 0, sobra: 11.3 },
  coroa: { id: 'coroa', nome: 'coroa', src: novo('molduras/px-coroa.png'), buraco: [16.25, 16.25, 67.5, 67.5], redonda: false, nitida: true, veu: 0, sobra: 11.3 },
  coracao: { id: 'coracao', nome: 'coracao', src: novo('molduras/px-coracao.png'), buraco: [16.25, 16.25, 67.5, 67.5], redonda: false, nitida: true, veu: 0, sobra: 11.3 },
  retro: { id: 'retro', nome: 'retro', src: novo('molduras/px-retro.png'), buraco: [16.67, 16.67, 66.67, 66.67], redonda: false, nitida: true, veu: 0, sobra: 12 },
}

/** papéis novos das notas (repetem no fundo) */
export const PAPEIS_NOVOS: { id: string; label: string; src: string; cor: string }[] = [
  { id: 'novo-1', label: 'iconezinhos', src: novo('papeis/p1.png'), cor: '#FCE4EE' },
  { id: 'novo-2', label: 'patchwork', src: novo('papeis/p2.png'), cor: '#F6F3E8' },
  { id: 'novo-3', label: 'disquetes', src: novo('papeis/p3.png'), cor: '#F5F0F7' },
  { id: 'novo-4', label: 'xadrez rosa', src: novo('papeis/p4.png'), cor: '#FCE4EE' },
  { id: 'novo-5', label: 'losango', src: novo('papeis/p5.png'), cor: '#F7EDF1' },
  { id: 'novo-6', label: 'tricô azul', src: novo('papeis/p6.png'), cor: '#E8F1FA' },
]

/** efeitos do card do perfil: a peça que pisca/sobe (arco-íris é a faixa de cima) */
// (ela preferiu os efeitos antigos: os desenhos novos ficam em public/novos/efeitos, sem uso)
export const EFEITOS_NOVOS: Record<string, string> = {}
