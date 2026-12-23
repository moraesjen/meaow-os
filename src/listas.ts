/* ============================================================
   ~/listas — listas no estilo do listography: um título, um subtítulo entre parênteses
   e as coisas escritas embaixo, numeradas. cada lista mora num assunto (livros, lugares, música...).
   sem prazo, sem contador: só lista. a caixinha de marcar é opcional (liga por lista).
   salvo em localStorage jos2:listas (o formato antigo, com tipos, prazos, contadores e subitens, é convertido ao ler)
   ============================================================ */
import { dateKey, uid } from './lib'

export interface ItemLista {
  id: string
  texto: string
  /** marcado (só aparece se a lista tiver caixinha) */
  feito?: boolean
  /** título de seção dentro da lista (ex.: "assistindo"): sem número, em negrito */
  secao?: boolean
}

export type CategoriaLista = 'eu' | 'livros' | 'filmes' | 'musica' | 'lugares' | 'comida' | 'pessoas' | 'metas' | 'favoritos' | 'outras'

export interface Lista {
  id: string
  titulo: string
  /** o subtítulo entre parênteses do listography: (para ver antes de morrer) */
  sub?: string
  cat: CategoriaLista
  itens: ItemLista[]
  /** com caixinha pra marcar cada item */
  check?: boolean
  /** prazo (yyyy-mm-dd): o app lembra antes (lembretes e notificação) */
  prazo?: string
  /** criada e mexida por último (yyyy-mm-dd) */
  criada: string
  mexida: string
  /** fixada lá em cima */
  fixa?: boolean
}

const ano = () => new Date().getFullYear()

/** os assuntos, cada um com ideias de título (tipo as perguntas do livro do listography) */
export const CATEGORIAS: { id: CategoriaLista; nome: string; ideias: () => string[] }[] = [
  { id: 'eu', nome: 'sobre mim', ideias: () => ['coisas que me fazem feliz', 'manias que eu tenho', 'apelidos que já tive', `coisas que aprendi em ${ano()}`, 'o que tem na minha bolsa'] },
  { id: 'livros', nome: 'livros', ideias: () => [`livros que li em ${ano()}`, 'livros que quero ler', 'livros que mudaram minha vida', 'personagens favoritos'] },
  { id: 'filmes', nome: 'filmes e séries', ideias: () => ['filmes pra ver antes de morrer', 'séries que estou vendo', 'filmes que me fazem chorar', 'filmes de conforto'] },
  { id: 'musica', nome: 'música', ideias: () => ['músicas que me lembram alguém', 'álbuns favoritos', 'shows que já fui', 'shows que quero ir'] },
  { id: 'lugares', nome: 'lugares', ideias: () => ['lugares que quero conhecer', 'lugares que já fui', 'cafés favoritos da cidade'] },
  { id: 'comida', nome: 'comida', ideias: () => ['comidas que eu amo', 'receitas pra testar', 'restaurantes pra ir'] },
  { id: 'pessoas', nome: 'pessoas', ideias: () => ['pessoas que me inspiram', 'amizades de longa data', 'pessoas que quero reencontrar'] },
  { id: 'metas', nome: 'metas e sonhos', ideias: () => [`metas de ${ano()}`, 'metas do mês', 'sonhos grandes', 'hábitos que quero ter'] },
  { id: 'favoritos', nome: 'favoritos', ideias: () => ['favoritos do mês', 'coisas que eu amo'] },
  { id: 'outras', nome: 'outras', ideias: () => [] },
]
export const nomeCategoria = (id: CategoriaLista) => CATEGORIAS.find((c) => c.id === id)?.nome ?? 'outras'

export function novaLista(titulo: string, cat: CategoriaLista, hoje: Date): Lista {
  const dia = dateKey(hoje)
  // metas já vêm com caixinha (dá pra desligar)
  const t = titulo.trim() || 'lista nova'
  // "metas do mês" e "metas de 2027" já vêm com o prazo (dá pra mudar)
  const prazo = /do m[eê]s/.test(t) ? fimDoMes(hoje) : cat === 'metas' && /\d{4}/.test(t) ? fimDoAno(hoje) : undefined
  return { id: uid(), titulo: t, cat, itens: [], check: cat === 'metas' || undefined, prazo, criada: dia, mexida: dia }
}

export const novoItem = (texto: string, secao = false): ItemLista => ({ id: uid(), texto, ...(secao ? { secao: true } : {}) })

/** os itens de verdade (sem as seções) e quantos estão marcados */
export function contagem(itens: ItemLista[]) {
  const reais = itens.filter((x) => !x.secao)
  return { total: reais.length, feitos: reais.filter((x) => x.feito).length }
}

/** move um item uma posição pra cima (-1) ou pra baixo (+1) */
export function moveItem(itens: ItemLista[], id: string, dir: -1 | 1): ItemLista[] {
  const i = itens.findIndex((x) => x.id === id)
  const j = i + dir
  if (i < 0 || j < 0 || j >= itens.length) return itens
  const out = [...itens]
  ;[out[i], out[j]] = [out[j], out[i]]
  return out
}

/* ---------------- prazo ---------------- */

const fimDoMes = (d: Date) => dateKey(new Date(d.getFullYear(), d.getMonth() + 1, 0))
const fimDoAno = (d: Date) => dateKey(new Date(d.getFullYear(), 11, 31))
const emDias = (d: Date, n: number) => dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n))

/** atalhos de prazo */
export const PRAZOS: { id: string; label: string; data: (hoje: Date) => string | undefined }[] = [
  { id: 'nenhum', label: 'sem prazo', data: () => undefined },
  { id: '7', label: 'em 1 semana', data: (h) => emDias(h, 7) },
  { id: 'mes', label: 'fim do mês', data: fimDoMes },
  { id: 'ano', label: 'fim do ano', data: fimDoAno },
]

/** quantos dias faltam pro prazo (negativo = passou) */
export function diasPara(prazo: string, hoje: string) {
  const [a, m, d] = prazo.split('-').map(Number)
  const [ha, hm, hd] = hoje.split('-').map(Number)
  return Math.round((new Date(a, m - 1, d).getTime() - new Date(ha, hm - 1, hd).getTime()) / 86_400_000)
}

export function textoPrazo(prazo: string, hoje: string) {
  const n = diasPara(prazo, hoje)
  if (n < -1) return `o prazo passou há ${-n} dias`
  if (n === -1) return 'o prazo foi ontem'
  if (n === 0) return 'o prazo é hoje!'
  if (n === 1) return 'o prazo é amanhã'
  return `faltam ${n} dias`
}

/** a lista ainda tem o que fazer? (sem caixinha: sempre; com caixinha: algum item sem marcar) */
export const listaAberta = (l: Lista) => !l.check || l.itens.some((x) => !x.secao && !x.feito)

/* ---------------- formato antigo → novo ---------------- */

type ItemAntigo = { id?: string; texto?: unknown; estado?: string; filhos?: ItemAntigo[]; conta?: { feito?: number; meta?: number }; feito?: boolean; secao?: boolean }
type ListaGuardada = Partial<Lista> & { tipo?: string; itens?: ItemAntigo[] }

const CAT_DO_TIPO: Record<string, CategoriaLista> = { diario: 'eu', colecao: 'filmes', metas: 'metas', favoritos: 'favoritos', livre: 'outras' }
const CATS = new Set(CATEGORIAS.map((c) => c.id))

/** item antigo (com subitens, contador e aberto/feito/largado) vira itens simples: o grupo vira seção e os de dentro vêm logo depois */
function achata(x: ItemAntigo): ItemLista[] {
  let texto = String(x.texto ?? '')
  // contador antigo: só guarda no texto se já tinha contado alguma coisa (ex.: "ver 10 filmes (3/10)")
  if (x.conta && typeof x.conta.meta === 'number' && x.conta.meta > 1 && Number(x.conta.feito) > 0) texto += ` (${Number(x.conta.feito)}/${x.conta.meta})`
  if (Array.isArray(x.filhos)) return [{ id: x.id || uid(), texto, secao: true }, ...x.filhos.flatMap(achata)]
  const feito = x.feito === true || x.estado === 'feito' || x.estado === 'largado'
  return [{ id: x.id || uid(), texto, ...(feito ? { feito: true } : {}), ...(x.secao ? { secao: true } : {}) }]
}

/** lista guardada (formato antigo, com defeito ou de outro aparelho) → formato atual, sem perder o que foi escrito */
export function fixListas(raw: unknown): Lista[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((l): l is ListaGuardada => !!l && typeof l === 'object')
    .map((l) => {
      const antiga = !l.cat && !!l.tipo
      const itens = Array.isArray(l.itens) ? l.itens.flatMap(achata) : []
      const cat: CategoriaLista = l.cat && CATS.has(l.cat) ? l.cat : CAT_DO_TIPO[l.tipo ?? ''] ?? 'outras'
      // as antigas de metas/coleção/acompanhando (ou com algo marcado) continuam com caixinha
      const check = antiga ? ['metas', 'colecao', 'diario'].includes(l.tipo ?? '') || itens.some((x) => x.feito) : l.check
      return {
        id: l.id || uid(),
        titulo: String(l.titulo ?? 'lista'),
        sub: l.sub || undefined,
        cat,
        itens,
        check: check || undefined,
        prazo: typeof l.prazo === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(l.prazo) ? l.prazo : undefined,
        criada: l.criada ?? dateKey(new Date()),
        mexida: l.mexida ?? dateKey(new Date()),
        fixa: l.fixa || undefined,
      }
    })
}
