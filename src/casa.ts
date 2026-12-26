import type { EstadoItem, Lugar, PantryData, PantryItem, Pet, PetCoisaEstado, PetCuidado, PetCuidadoTipo, PetEspecie, PetsData, PetSupply, ShopItem } from './types'
import { addDays, dateKey, norm, parseKey, shortDate, uid } from './lib'
import { DIAS } from './data'

/* ============================================================
   casa: despensa (o que tem em casa + lista do mercado) e pets.
   só regra, sem tela: o que sugerir pra lista, quanto falta pra
   ração acabar, quando vence cada cuidado e os lembretes do ~/
   ============================================================ */

/* ---------------- datas ---------------- */

/** quantos dias de a até b (b - a) */
export const casaDias = (a: string, b: string) => Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 86_400_000)
/** dia k mais n dias */
export const casaSoma = (k: string, n: number) => dateKey(addDays(parseKey(k), n))
/** "hoje", "amanhã", "em 3 dias", "ontem", "há 5 dias" */
export function casaQuando(n: number) {
  if (n === 0) return 'hoje'
  if (n === 1) return 'amanhã'
  if (n === -1) return 'ontem'
  return n > 0 ? `em ${n} dias` : `há ${-n} dias`
}
/** "sáb 06/12" */
export const casaData = (k: string) => `${DIAS[parseKey(k).getDay()]} ${shortDate(k)}`

const unicos = (xs: string[]) => [...new Set(xs)].sort()
const media = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
/** põe o dia no histórico uma vez só (os mais antigos saem) */
const comDia = (xs: string[], dia: string, max = 24) => unicos([...xs, dia]).slice(-max)

const semAcento = (s: string) => norm(s).normalize('NFD').replace(/[̀-ͯ]/g, '')
/** mesmo nome, sem ligar pra maiúscula e acento ("Feijão" = "feijao") */
export const mesmoNome = (a: string, b: string) => semAcento(a) === semAcento(b)

/* ---------------- despensa ---------------- */

export const CASA_LUGARES: { id: Lugar; label: string }[] = [
  { id: 'geladeira', label: 'geladeira' },
  { id: 'freezer', label: 'freezer' },
  { id: 'hortifruti', label: 'hortifrúti' },
  { id: 'despensa', label: 'despensa' },
  { id: 'limpeza', label: 'limpeza' },
  { id: 'higiene', label: 'higiene' },
  { id: 'outros', label: 'outros' },
]
export const lugarLabel = (l: Lugar) => CASA_LUGARES.find((x) => x.id === l)?.label ?? l

export const ESTADOS_ITEM: { id: EstadoItem; label: string }[] = [
  { id: 'tem', label: 'tem' },
  { id: 'acabando', label: 'pouco' },
  { id: 'acabou', label: 'acabou' },
]

/** palpite de onde fica, pelo nome (dá pra trocar). a ordem importa: o mais específico vem antes */
const LUGAR_PISTAS: [Lugar, string[]][] = [
  ['despensa', ['leite em po', 'leite condensado', 'creme de leite', 'leite de coco']],
  ['higiene', ['papel higienico', 'sabonete', 'shampoo', 'xampu', 'condicionador', 'pasta de dente', 'creme dental', 'escova de dente', 'fio dental', 'desodorante', 'absorvente', 'cotonete', 'algodao', 'hidratante', 'protetor', 'lenco', 'fralda']],
  ['limpeza', ['detergente', 'sabao', 'amaciante', 'desinfetante', 'agua sanitaria', 'cloro', 'esponja', 'saco de lixo', 'multiuso', 'alcool', 'papel toalha', 'lustra', 'limpa', 'pano de chao']],
  ['freezer', ['congelad', 'sorvete', 'picole', 'hamburguer', 'nugget', 'polpa', 'pao de queijo', 'lasanha', 'carne', 'frango', 'peixe', 'file', 'linguica', 'gelo']],
  ['geladeira', ['leite', 'iogurte', 'queijo', 'mussarela', 'presunto', 'peito de peru', 'requeijao', 'manteiga', 'margarina', 'ovo', 'suco', 'refrigerante', 'cerveja', 'nata']],
  ['hortifruti', ['fruta', 'verdura', 'legume', 'banana', 'maca', 'mamao', 'laranja', 'limao', 'uva', 'morango', 'abacate', 'abacaxi', 'melancia', 'melao', 'manga', 'pera', 'kiwi', 'tomate', 'alface', 'rucula', 'couve', 'brocolis', 'cenoura', 'batata', 'cebola', 'alho', 'abobrinha', 'pepino', 'pimentao', 'beterraba', 'chuchu', 'mandioca', 'cebolinha', 'salsinha', 'cheiro verde']],
  ['despensa', ['arroz', 'feijao', 'macarrao', 'cafe', 'acucar', 'sal', 'oleo', 'azeite', 'farinha', 'aveia', 'biscoito', 'bolacha', 'molho', 'atum', 'sardinha', 'milho', 'ervilha', 'achocolatado', 'cereal', 'granola', 'pao', 'tempero', 'pipoca', 'cha', 'fuba', 'tapioca', 'vinagre', 'mel', 'geleia', 'chocolate']],
]
export function adivinhaLugar(nome: string): Lugar {
  const n = semAcento(nome)
  const palavras = n.split(/[^a-z0-9]+/)
  // palavra curta (sal, ovo, cha) só vale inteira ("ovos" sim, "salada" não); o resto vale como começo de palavra ou trecho
  const tem = (p: string) => (p.includes(' ') ? n.includes(p) : p.length <= 3 ? palavras.some((w) => w === p || w === `${p}s`) : palavras.some((w) => w.startsWith(p)))
  for (const [lugar, pistas] of LUGAR_PISTAS) if (pistas.some(tem)) return lugar
  return 'outros'
}

export const defaultDespensa = (): PantryData => ({ v: 1, intervalo: 15, proxima: '', idas: [], itens: [], lista: [], dispensadas: [] })

const lista = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
const itemOk = (i: PantryItem) => Array.isArray(i.compras) && Array.isArray(i.acabou)

/** dado de outra versão (ou que veio quebrado): completa o que faltar. se já estiver certo, devolve o mesmo objeto */
export function fixDespensa(raw: unknown): PantryData {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Partial<PantryData>
  const ok =
    d.v === 1 &&
    typeof d.proxima === 'string' &&
    typeof d.intervalo === 'number' &&
    d.intervalo >= 1 &&
    Array.isArray(d.idas) &&
    Array.isArray(d.lista) &&
    Array.isArray(d.dispensadas) &&
    Array.isArray(d.itens) &&
    d.itens.every(itemOk)
  if (ok) return d as PantryData
  return {
    ...defaultDespensa(),
    ...d,
    v: 1,
    intervalo: Math.max(1, Math.round(Number(d.intervalo) || 15)),
    proxima: typeof d.proxima === 'string' ? d.proxima : '',
    idas: lista<string>(d.idas),
    lista: lista<ShopItem>(d.lista),
    dispensadas: lista<string>(d.dispensadas),
    itens: lista<PantryItem>(d.itens).map((i) => (itemOk(i) ? i : { ...i, compras: lista<string>(i.compras), acabou: lista<string>(i.acabou) })),
  }
}

/**
 * quanto um item costuma durar, aprendido do histórico:
 * de cada compra até o "acabou" seguinte; sem nenhum "acabou", o tempo entre uma compra e outra
 */
export function duracaoItem(it: PantryItem): { dias: number; base: 'acabou' | 'compras'; vezes: number } | null {
  const compras = unicos(it.compras)
  const acabou = unicos(it.acabou)
  const pares: number[] = []
  compras.forEach((c, i) => {
    const prox = compras[i + 1] ?? '9999-12-31'
    const a = acabou.find((x) => x > c && x <= prox)
    if (a) pares.push(casaDias(c, a))
  })
  if (pares.length) return { dias: Math.max(1, Math.round(media(pares.slice(-3)))), base: 'acabou', vezes: pares.length }
  const gaps = compras.slice(1).map((c, i) => casaDias(compras[i], c))
  if (gaps.length) return { dias: Math.max(1, Math.round(media(gaps.slice(-3)))), base: 'compras', vezes: gaps.length }
  return null
}

/** quando deve acabar: última compra + quanto costuma durar (só pra quem está como "tem") */
export function fimPrevisto(it: PantryItem): string | null {
  if (it.estado !== 'tem') return null
  const ultima = unicos(it.compras).pop()
  const d = duracaoItem(it)
  return ultima && d ? casaSoma(ultima, d.dias) : null
}

/** sugestão pra lista (do mercado ou dos pets) e o motivo dela */
export interface Sugestao {
  /** item da despensa, ração/areia ou coisa dos pets */
  id: string
  nome: string
  motivo: string
  qtd?: string
  /** quanto menor, mais urgente */
  peso: number
}

/** a lista já tem isso? (pelo vínculo ou pelo nome) */
export const naLista = (l: ShopItem[], ref: string, nome: string) => l.some((x) => x.ref === ref || mesmoNome(x.nome, nome))

/** põe na lista, se ainda não estiver */
export function poeNaLista(l: ShopItem[], nome: string, ref?: string, qtd?: string): ShopItem[] {
  const n = nome.trim()
  if (!n || (ref ? naLista(l, ref, n) : l.some((x) => mesmoNome(x.nome, n)))) return l
  return [...l, { id: uid(), nome: n, ref, qtd: qtd?.trim() || undefined, feito: false }]
}

/** até quantos dias pra frente as sugestões olham (o que deve acabar nesse tempo já entra) */
export const SUGESTAO_DIAS = 7

/**
 * o que comprar: o que acabou ou está acabando, o que pelo tanto que costuma durar deve acabar nos próximos dias,
 * o que é "sempre compro" e o que você compra muito (3 vezes ou mais). não depende de dia de mercado: é pela despensa
 */
export function sugestoesMercado(d: PantryData, hoje: string): Sugestao[] {
  const limite = casaSoma(hoje, SUGESTAO_DIAS)
  const out: Sugestao[] = []
  for (const it of d.itens) {
    if (d.dispensadas.includes(it.id) || naLista(d.lista, it.id, it.nome)) continue
    const dur = duracaoItem(it)
    const fim = fimPrevisto(it)
    const dura = dur ? (dur.base === 'acabou' ? `dura ~${dur.dias} dias` : `compra a cada ~${dur.dias} dias`) : ''
    const vezes = unicos(it.compras).length
    let s: [number, string] | null = null
    if (it.estado === 'acabou') s = [0, 'acabou']
    else if (it.estado === 'acabando') s = [1, 'tá acabando']
    else if (fim && fim <= hoje) s = [2, `já deve estar no fim · ${dura}`]
    else if (fim && fim <= limite) s = [2, `deve acabar ~${shortDate(fim)} · ${dura}`]
    else if (it.sempre) s = [3, 'sempre compro']
    else if (vezes >= 3 && fim && casaDias(hoje, fim) <= SUGESTAO_DIAS * 2) s = [4, `você compra muito (${vezes}x) · ${dura}`]
    if (s) out.push({ id: it.id, nome: it.nome, qtd: it.qtd, peso: s[0], motivo: s[1] })
  }
  return out.sort((a, b) => a.peso - b.peso || a.nome.localeCompare(b.nome))
}

/**
 * muda como o item está. acabou: guarda o dia (pra aprender quanto dura).
 * voltou a ter depois de acabar: conta como compra, a não ser que o "acabou" tenha sido hoje (aí foi engano)
 */
export function marcaEstado(it: PantryItem, estado: EstadoItem, hoje: string): PantryItem {
  if (it.estado === estado) return it
  if (estado === 'acabou') return { ...it, estado, acabou: comDia(it.acabou, hoje) }
  if (it.estado === 'acabou' && it.acabou.includes(hoje)) return { ...it, estado, acabou: it.acabou.filter((x) => x !== hoje) }
  if (estado === 'tem' && it.estado === 'acabou') return { ...it, estado, compras: comDia(it.compras, hoje) }
  return { ...it, estado }
}

/**
 * comprou um item da lista: ele sai da lista e já entra na despensa como "tem", com a data de hoje
 * (o app aprende de quanto em quanto tempo você compra). o que não existia na despensa vira item novo
 */
export function compraItem(d: PantryData, shopId: string, hoje: string): PantryData {
  const s = d.lista.find((x) => x.id === shopId)
  if (!s) return d
  const it = d.itens.find((i) => i.id === s.ref) ?? d.itens.find((i) => mesmoNome(i.nome, s.nome))
  const itens = it
    ? d.itens.map((i) => (i.id === it.id ? { ...i, estado: 'tem' as const, compras: comDia(i.compras, hoje), qtd: i.qtd || s.qtd } : i))
    : [...d.itens, { id: uid(), nome: s.nome, lugar: adivinhaLugar(s.nome), estado: 'tem' as const, compras: [hoje], acabou: [], qtd: s.qtd }]
  return { ...d, itens, lista: d.lista.filter((x) => x.id !== shopId), idas: comDia(d.idas, hoje), dispensadas: [] }
}

/* ---------------- pets ---------------- */

export const PET_ESPECIES: { id: PetEspecie; label: string }[] = [
  { id: 'gato', label: 'gato' },
  { id: 'cachorro', label: 'cachorro' },
  { id: 'outro', label: 'outro' },
]

export const COISA_ESTADOS: { id: PetCoisaEstado; label: string }[] = [
  { id: 'novo', label: 'novo' },
  { id: 'bom', label: 'bom' },
  { id: 'gasto', label: 'gasto' },
  { id: 'precisa', label: 'precisa' },
]

/** tipos de cuidado e de quanto em quanto tempo costumam repetir (dá pra mudar em cada um) */
export const CUIDADO_TIPOS: { id: PetCuidadoTipo; label: string; intervalo: number }[] = [
  { id: 'vacina', label: 'vacina', intervalo: 365 },
  { id: 'vermifugo', label: 'vermífugo', intervalo: 90 },
  { id: 'antipulgas', label: 'antipulgas', intervalo: 30 },
  { id: 'consulta', label: 'consulta', intervalo: 365 },
  { id: 'banho', label: 'banho/tosa', intervalo: 30 },
  { id: 'remedio', label: 'remédio', intervalo: 1 },
  { id: 'outro', label: 'outro', intervalo: 0 },
]
export const tipoCuidado = (t: PetCuidadoTipo) => CUIDADO_TIPOS.find((x) => x.id === t) ?? CUIDADO_TIPOS[CUIDADO_TIPOS.length - 1]

/** os cuidados de sempre de cada espécie (entram sem data: você põe a última vez de cada um) */
export const CUIDADOS_BASICOS: Record<PetEspecie, [PetCuidadoTipo, string][]> = {
  gato: [
    ['vacina', 'v4 / v5'],
    ['vacina', 'antirrábica'],
    ['vermifugo', 'vermífugo'],
    ['antipulgas', 'antipulgas'],
    ['consulta', 'check-up'],
  ],
  cachorro: [
    ['vacina', 'v8 / v10'],
    ['vacina', 'antirrábica'],
    ['vermifugo', 'vermífugo'],
    ['antipulgas', 'antipulgas e carrapatos'],
    ['banho', 'banho'],
    ['consulta', 'check-up'],
  ],
  outro: [['consulta', 'check-up']],
}

export const defaultPets = (): PetsData => ({ v: 1, pets: [], suprimentos: [], coisas: [], cuidados: [], lista: [], dispensadas: [] })

/** completa o que faltar (mesmo objeto se já estiver certo) */
export function fixPets(raw: unknown): PetsData {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Partial<PetsData>
  const supOk = (s: PetSupply) => !!s.consumo && typeof s.consumo === 'object'
  const cuiOk = (c: PetCuidado) => Array.isArray(c.feito)
  const ok =
    p.v === 1 &&
    Array.isArray(p.pets) &&
    Array.isArray(p.coisas) &&
    Array.isArray(p.lista) &&
    Array.isArray(p.dispensadas) &&
    Array.isArray(p.suprimentos) &&
    p.suprimentos.every(supOk) &&
    Array.isArray(p.cuidados) &&
    p.cuidados.every(cuiOk)
  if (ok) return p as PetsData
  return {
    ...defaultPets(),
    ...p,
    v: 1,
    pets: lista<Pet>(p.pets),
    coisas: lista(p.coisas),
    lista: lista<ShopItem>(p.lista),
    dispensadas: lista<string>(p.dispensadas),
    suprimentos: lista<PetSupply>(p.suprimentos).map((s) => (supOk(s) ? s : { ...s, consumo: {} })),
    cuidados: lista<PetCuidado>(p.cuidados).map((c) => (cuiOk(c) ? c : { ...c, feito: [] })),
  }
}

/* ---------------- utensílios: de um, de vários ou de todos ---------------- */

/** de quem é o utensílio (vazio = de todos) */
export const donosDe = (c: { petId: string; petIds?: string[] }): string[] => (c.petIds?.length ? c.petIds : c.petId ? [c.petId] : [])

/* ---------------- hora da ração ---------------- */

export const REFEICOES_PADRAO = ['08:00', '19:00']

/** os horários da ração e o que já foi marcado (cria sozinho 2x por dia) */
export const refeicoesDe = (p: PetsData) => ({ horarios: p.refeicoes?.horarios?.length ? [...p.refeicoes.horarios].sort() : REFEICOES_PADRAO, feitas: p.refeicoes?.feitas ?? {} })

/** marca/desmarca a ração de um horário (guarda só os últimos 14 dias) */
export function marcaRefeicao(p: PetsData, dia: string, hora: string): PetsData {
  const r = refeicoesDe(p)
  const hoje = r.feitas[dia] ?? []
  const feitasDia = hoje.includes(hora) ? hoje.filter((h) => h !== hora) : [...hoje, hora]
  const corte = casaSoma(dia, -14)
  const feitas = Object.fromEntries(Object.entries({ ...r.feitas, [dia]: feitasDia }).filter(([d]) => d >= corte))
  return { ...p, refeicoes: { horarios: r.horarios, feitas } }
}

/**
 * "ainda tem": diz quanto sobra no pacote aberto (em g ou unidades) e o app acerta o dia em que ele foi aberto
 * pra conta de quando acaba bater com isso
 */
export function ajustaResto(s: PetSupply, pets: Pet[], hoje: string, resta: number): PetSupply {
  const dia = consumoDia(s, pets)
  const total = s.pacote * (s.unidade === 'kg' ? 1000 : 1)
  if (dia <= 0 || total <= 0) return s
  const usados = Math.max(0, Math.round((total - Math.min(resta, total)) / dia))
  return { ...s, aberto: casaSoma(hoje, -usados) }
}

/** "2 anos e 3 meses", "5 meses", "3 semanas" ('' sem data) */
export function idadePet(nasc: string, hoje: string): string {
  if (!nasc || nasc > hoje) return ''
  const a = parseKey(nasc)
  const b = parseKey(hoje)
  let meses = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth()
  if (b.getDate() < a.getDate()) meses -= 1
  if (meses < 1) {
    const sem = Math.floor(casaDias(nasc, hoje) / 7)
    return sem < 1 ? 'recém-nascido' : `${sem} semana${sem > 1 ? 's' : ''}`
  }
  const anos = Math.floor(meses / 12)
  const m = meses % 12
  return [anos ? `${anos} ano${anos > 1 ? 's' : ''}` : '', m ? `${m} ${m > 1 ? 'meses' : 'mês'}` : ''].filter(Boolean).join(' e ')
}

/** quanto os pets consomem por dia, juntos (g ou unidades) */
export const consumoDia = (s: PetSupply, pets: Pet[]) => pets.reduce((t, p) => t + (s.consumo[p.id] || 0), 0)

/**
 * quanto falta: dias até acabar (contando os pacotes fechados), dias só do pacote aberto,
 * quanto do pacote aberto ainda resta (0 a 1) e o dia previsto do fim. null = falta informação
 */
export function restoSuprimento(s: PetSupply, pets: Pet[], hoje: string): { dias: number; diasPacote: number; fracao: number; fim: string } | null {
  const dia = consumoDia(s, pets)
  const total = s.pacote * (s.unidade === 'kg' ? 1000 : 1)
  if (!s.aberto || dia <= 0 || total <= 0) return null
  const resta = Math.max(0, total - Math.max(0, casaDias(s.aberto, hoje)) * dia)
  const diasPacote = Math.floor(resta / dia)
  const dias = diasPacote + Math.floor((Math.max(0, s.estoque) * total) / dia)
  return { dias, diasPacote, fracao: resta / total, fim: casaSoma(hoje, dias) }
}

/** com quantos dias de sobra a ração/areia vira sugestão de compra */
const RACAO_AVISO = 7

/** o que comprar pros pets: ração/areia perto de acabar, o que eles precisam e o que está gasto */
export function sugestoesPets(p: PetsData, hoje: string): Sugestao[] {
  const out: Sugestao[] = []
  for (const s of p.suprimentos) {
    if (!s.nome.trim() || p.dispensadas.includes(s.id) || naLista(p.lista, s.id, s.nome)) continue
    const r = restoSuprimento(s, p.pets, hoje)
    if (r && r.dias <= RACAO_AVISO) out.push({ id: s.id, nome: s.nome, peso: r.dias <= 2 ? 0 : 1, motivo: r.dias === 0 ? 'acabou' : `acaba em ~${r.dias} dia${r.dias > 1 ? 's' : ''}` })
    else if (!s.aberto && s.estoque <= 0) out.push({ id: s.id, nome: s.nome, peso: 1, motivo: 'nenhum pacote em casa' })
  }
  for (const c of p.coisas) {
    if ((c.estado !== 'precisa' && c.estado !== 'gasto') || p.dispensadas.includes(c.id) || naLista(p.lista, c.id, c.nome)) continue
    const dono = p.pets.find((x) => x.id === c.petId)?.nome
    out.push({ id: c.id, nome: c.nome, peso: c.estado === 'precisa' ? 2 : 3, motivo: `${c.estado === 'precisa' ? 'precisa' : 'tá gasto, hora de trocar'}${dono ? ` (${dono})` : ''}` })
  }
  return out.sort((a, b) => a.peso - b.peso || a.nome.localeCompare(b.nome))
}

/**
 * "fiz as compras" dos pets: ração/areia vira pacote guardado (ou já é o aberto, se não tinha
 * nenhum ou o de agora acabou); coisa comprada vira "novo"
 */
export function comprasPets(p: PetsData, hoje: string): PetsData {
  let { suprimentos, coisas } = p
  for (const s of p.lista.filter((x) => x.feito)) {
    const sup = suprimentos.find((x) => x.id === s.ref) ?? suprimentos.find((x) => mesmoNome(x.nome, s.nome))
    if (sup) {
      const n = Math.max(1, parseInt(s.qtd ?? '', 10) || 1) // "2 pacotes" = 2
      const r = restoSuprimento(sup, p.pets, hoje)
      const abre = !sup.aberto || (r !== null && r.diasPacote <= 0)
      suprimentos = suprimentos.map((x) => (x.id !== sup.id ? x : abre ? { ...x, aberto: hoje, estoque: x.estoque + n - 1 } : { ...x, estoque: x.estoque + n }))
      continue
    }
    const coisa = coisas.find((x) => x.id === s.ref) ?? coisas.find((x) => mesmoNome(x.nome, s.nome))
    if (coisa) coisas = coisas.map((x) => (x.id === coisa.id ? { ...x, estado: 'novo' as const, desde: hoje } : x))
  }
  return { ...p, suprimentos, coisas, lista: p.lista.filter((x) => !x.feito), dispensadas: [] }
}

/** próxima vez de um cuidado: a marcada à mão, ou a última + o intervalo ('' = sem data) */
export function proximaCuidado(c: PetCuidado): string {
  if (c.proxima) return c.proxima
  const ultima = unicos(c.feito).pop()
  return ultima && c.intervalo > 0 ? casaSoma(ultima, c.intervalo) : ''
}

export type NivelCuidado = 'atrasado' | 'perto' | 'ok' | 'sem'

/** atrasado (já passou), perto (falta pouco), ok, ou sem data */
export function statusCuidado(c: PetCuidado, hoje: string): { prox: string; dias: number; nivel: NivelCuidado } {
  const prox = proximaCuidado(c)
  if (!prox) return { prox, dias: 0, nivel: 'sem' }
  const dias = casaDias(hoje, prox)
  // aviso com antecedência: 7 dias pro que é de mês em mês (ou mais), 2 pro semanal, só no dia pro diário
  const antes = c.intervalo === 0 || c.intervalo >= 28 ? 7 : c.intervalo >= 7 ? 2 : 0
  return { prox, dias, nivel: dias < 0 ? 'atrasado' : dias <= antes ? 'perto' : 'ok' }
}

/** [ feito hoje ]: entra no histórico e a próxima volta a ser a última + o intervalo */
export const cuidadoFeito = (c: PetCuidado, hoje: string): PetCuidado => ({ ...c, feito: comDia(c.feito, hoje, 40), proxima: '' })

/** "todo dia", "1 mês", "3 meses", "1 ano", "10 dias" */
export function intervaloTxt(n: number) {
  if (n <= 0) return 'não repete'
  if (n === 1) return 'todo dia'
  if (n % 365 === 0) return `${n / 365} ano${n > 365 ? 's' : ''}`
  if (n % 30 === 0) return `${n / 30} ${n > 30 ? 'meses' : 'mês'}`
  if (n % 7 === 0) return `${n / 7} semana${n > 7 ? 's' : ''}`
  return `${n} dias`
}

/* ---------------- lembretes do ~/ ---------------- */

export interface Lembrete {
  id: string
  texto: string
  /** dias até a data (negativo = passou): ordena do mais urgente pro menos */
  dias: number
  /** salmão = passou da hora / quase no fim; destaque = chegando */
  tom: 'salmao' | 'neon'
  etiqueta: string
  tela: 'despensa' | 'pets' | 'erva'
  /** aba que a tela abre */
  aba: string
}

/** o que avisar no ~/: cuidado vencendo ou atrasado, ração/areia acabando */
export function lembretesCasa(d: PantryData, p: PetsData, hoje: string): Lembrete[] {
  const out: Lembrete[] = []
  for (const c of p.cuidados) {
    const pet = p.pets.find((x) => x.id === c.petId)
    if (!pet) continue
    const st = statusCuidado(c, hoje)
    const nome = c.nome || tipoCuidado(c.tipo).label
    if (st.nivel === 'atrasado') out.push({ id: c.id, dias: st.dias, tom: 'salmao', etiqueta: 'saúde', tela: 'pets', aba: 'saude', texto: `${pet.nome}: ${nome} venceu ${casaQuando(st.dias)}` })
    else if (st.nivel === 'perto') out.push({ id: c.id, dias: st.dias, tom: 'neon', etiqueta: 'saúde', tela: 'pets', aba: 'saude', texto: `${pet.nome}: ${nome} vence ${casaQuando(st.dias)}` })
  }
  for (const s of p.suprimentos) {
    const r = restoSuprimento(s, p.pets, hoje)
    if (!r || r.dias > 5 || !s.nome.trim()) continue
    const naL = naLista(p.lista, s.id, s.nome) ? ' · já na lista' : ''
    out.push({
      id: s.id,
      dias: r.dias,
      tom: r.dias <= 2 ? 'salmao' : 'neon',
      etiqueta: 'ração',
      tela: 'pets',
      aba: 'racao',
      texto: `${s.nome} acaba ${r.dias === 0 ? 'hoje' : `em ~${r.dias} dia${r.dias > 1 ? 's' : ''}`}${naL}`,
    })
  }
  // primeiro o que já passou da hora (salmão), depois o que vence antes
  return out.sort((a, b) => (a.tom === b.tom ? a.dias - b.dias : a.tom === 'salmao' ? -1 : 1))
}

/** aba em que cada tela abre: o ~/ manda abrir direto na certa e cada tela lembra a última aberta */
export const casaAba: { despensa: string; pets: string; topo: 'despensa' | 'tarefas' } = { despensa: 'lista', pets: 'pets', topo: 'despensa' }
