/* ============================================================
   ~/listas — listas livres no estilo do listography:
   "quase um diário" (assistindo / jogando / lendo), coleções (filmes pra ver antes de morrer),
   metas do mês e desafios (com prazo e contador) e favoritos (filmes, séries, músicas, bandas...).
   cada item: aberto, feito (✓) ou largado (riscado). itens podem ter subitens (os grupos).
   salvo em localStorage jos2:listas
   ============================================================ */
import { dateKey, uid } from './lib'

export type EstadoItem = 'aberto' | 'feito' | 'largado'

export interface ItemLista {
  id: string
  texto: string
  estado: EstadoItem
  /** subitens (ex.: "assistindo" tem as séries dentro) */
  filhos?: ItemLista[]
  /** contador opcional: "ver 10 filmes" → feito / meta, com +1 */
  conta?: { feito: number; meta: number }
}

export type TipoLista = 'diario' | 'colecao' | 'metas' | 'favoritos' | 'livre'

export interface Lista {
  id: string
  titulo: string
  /** o subtítulo entre parênteses do listography: (para ver antes de morrer) */
  sub?: string
  tipo: TipoLista
  itens: ItemLista[]
  /** prazo (yyyy-mm-dd), opcional */
  prazo?: string
  /** criada e mexida por último (yyyy-mm-dd) */
  criada: string
  mexida: string
  /** fixada lá em cima */
  fixa?: boolean
}

export const NOMES_TIPO: Record<TipoLista, string> = {
  diario: 'acompanhando',
  colecao: 'coleção',
  metas: 'metas',
  favoritos: 'favoritos',
  livre: 'lista',
}

const item = (texto: string, filhos?: string[]): ItemLista => ({
  id: uid(),
  texto,
  estado: 'aberto',
  ...(filhos ? { filhos: filhos.map((t) => item(t)) } : {}),
})

/** modelos pra começar uma lista nova */
export const MODELOS: { tipo: TipoLista; titulo: string; sub?: string; dica: string; itens: () => ItemLista[]; prazo?: 'mes' | 'ano' }[] = [
  {
    tipo: 'diario',
    titulo: 'quase um diário',
    sub: 'o que estou vendo, jogando e lendo',
    dica: 'pra não se perder e terminar o que começou',
    itens: () => [item('assistindo', []), item('jogando', []), item('lendo', [])],
  },
  {
    tipo: 'colecao',
    titulo: 'filmes',
    sub: 'pra ver antes de morrer',
    dica: 'uma coleção pra ir riscando',
    itens: () => [],
  },
  {
    tipo: 'metas',
    titulo: 'metas do mês',
    dica: 'com prazo até o fim do mês',
    itens: () => [],
    prazo: 'mes',
  },
  {
    tipo: 'metas',
    titulo: 'desafios do ano',
    sub: 'resoluções',
    dica: 'ver 70 filmes, ler 12 livros... com contador',
    itens: () => [],
    prazo: 'ano',
  },
  {
    tipo: 'favoritos',
    titulo: 'favoritos',
    sub: 'coisas que eu amo',
    dica: 'filmes, séries, desenhos, músicas, bandas',
    itens: () => [item('filmes', []), item('séries', []), item('desenhos', []), item('músicas', []), item('bandas', [])],
  },
  { tipo: 'livre', titulo: 'lista nova', dica: 'em branco', itens: () => [] },
]

const fimDoMes = (d: Date) => dateKey(new Date(d.getFullYear(), d.getMonth() + 1, 0))
const fimDoAno = (d: Date) => dateKey(new Date(d.getFullYear(), 11, 31))
const emDias = (d: Date, n: number) => dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n))

/** atalhos de prazo */
export const PRAZOS: { id: string; label: string; data: (hoje: Date) => string | undefined }[] = [
  { id: 'hoje', label: 'hoje', data: (h) => dateKey(h) },
  { id: '3', label: 'em 3 dias', data: (h) => emDias(h, 3) },
  { id: '7', label: 'em 7 dias', data: (h) => emDias(h, 7) },
  { id: '14', label: 'em 14 dias', data: (h) => emDias(h, 14) },
  { id: 'mes', label: 'fim do mês', data: fimDoMes },
  { id: 'ano', label: 'fim do ano', data: fimDoAno },
  { id: 'nenhum', label: 'sem prazo', data: () => undefined },
]

export function novaLista(modelo: (typeof MODELOS)[number], hoje: Date): Lista {
  const dia = dateKey(hoje)
  return {
    id: uid(),
    titulo: modelo.titulo,
    sub: modelo.sub,
    tipo: modelo.tipo,
    itens: modelo.itens(),
    prazo: modelo.prazo === 'mes' ? fimDoMes(hoje) : modelo.prazo === 'ano' ? fimDoAno(hoje) : undefined,
    criada: dia,
    mexida: dia,
  }
}

/** quantos dias faltam pro prazo (negativo = passou) */
export function diasPara(prazo: string, hoje: Date) {
  const [a, m, d] = prazo.split('-').map(Number)
  const alvo = new Date(a, m - 1, d)
  const h = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())
  return Math.round((alvo.getTime() - h.getTime()) / 86_400_000)
}

export function textoPrazo(prazo: string, hoje: Date) {
  const n = diasPara(prazo, hoje)
  if (n < 0) return n === -1 ? 'o prazo era ontem' : `o prazo passou há ${-n} dias`
  if (n === 0) return 'o prazo é hoje!'
  if (n === 1) return 'falta 1 dia'
  return `faltam ${n} dias`
}

/** contagem pra barrinha: folhas (itens sem filhos) feitas / todas menos as largadas */
export function progresso(itens: ItemLista[]): { feitos: number; total: number } {
  let feitos = 0, total = 0
  const anda = (xs: ItemLista[]) => {
    for (const x of xs) {
      if (x.filhos?.length) anda(x.filhos)
      else if (!x.filhos) {
        if (x.estado === 'largado') continue
        total++
        if (x.estado === 'feito') feitos++
      }
    }
  }
  anda(itens)
  return { feitos, total }
}

/** próximo estado ao tocar na caixinha: aberto → feito → largado → aberto */
export const proximoEstado = (e: EstadoItem): EstadoItem => (e === 'aberto' ? 'feito' : e === 'feito' ? 'largado' : 'aberto')

/** muda um item (em qualquer nível) */
export function mudaItem(itens: ItemLista[], id: string, f: (x: ItemLista) => ItemLista | null): ItemLista[] {
  const out: ItemLista[] = []
  for (const x of itens) {
    if (x.id === id) {
      const novo = f(x)
      if (novo) out.push(novo)
    } else out.push(x.filhos ? { ...x, filhos: mudaItem(x.filhos, id, f) } : x)
  }
  return out
}

/** lista guardada com defeito (versão antiga, dado de outro aparelho) → conserta sem perder nada */
export function fixListas(raw: unknown): Lista[] {
  if (!Array.isArray(raw)) return []
  const fixItem = (x: Partial<ItemLista>): ItemLista => ({
    id: x.id || uid(),
    texto: String(x.texto ?? ''),
    estado: x.estado === 'feito' || x.estado === 'largado' ? x.estado : 'aberto',
    ...(Array.isArray(x.filhos) ? { filhos: x.filhos.map(fixItem) } : {}),
    ...(x.conta && typeof x.conta.meta === 'number' ? { conta: { feito: Number(x.conta.feito) || 0, meta: x.conta.meta } } : {}),
  })
  return raw
    .filter((l) => l && typeof l === 'object')
    .map((l: Partial<Lista>) => ({
      id: l.id || uid(),
      titulo: String(l.titulo ?? 'lista'),
      sub: l.sub,
      tipo: (['diario', 'colecao', 'metas', 'favoritos', 'livre'] as TipoLista[]).includes(l.tipo as TipoLista) ? (l.tipo as TipoLista) : 'livre',
      itens: Array.isArray(l.itens) ? l.itens.map(fixItem) : [],
      prazo: l.prazo,
      criada: l.criada ?? dateKey(new Date()),
      mexida: l.mexida ?? dateKey(new Date()),
      fixa: l.fixa,
    }))
}
