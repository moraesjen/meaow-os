import { shortDate, dateKey } from './lib'
import { isNativeApp, shareImageFile } from './native'

/* ============================================================
   last.fm: a chamada da API (o card do diário usa) e a collage
   das capas mais ouvidas nos últimos 7 dias
   ============================================================ */

const LF_ERRORS: Record<number, string> = {
  6: 'usuário não encontrado: confira o nome do perfil',
  10: 'api key inválida: copie a "API key" (não o "shared secret")',
  26: 'essa api key foi suspensa pelo last.fm',
  29: 'muitas consultas seguidas: tente de novo em 1 minuto',
}

/** estrela cinza que o last.fm usa quando não tem capa */
export const LF_NO_IMAGE = '2a96cbd8b46e442fc41c2b86b821562f'

/** chama a API pública do last.fm (ela aceita requisições direto do app) */
export async function lastfm(params: Record<string, string>, key: string) {
  const qs = new URLSearchParams({ ...params, api_key: key, format: 'json' })
  let res: Response
  try {
    res = await fetch(`https://ws.audioscrobbler.com/2.0/?${qs.toString()}`)
  } catch {
    throw new Error('sem conexão com o last.fm')
  }
  const json = await res.json().catch(() => null)
  if (!json) throw new Error('resposta estranha do last.fm')
  if (json.error) throw new Error(LF_ERRORS[json.error as number] ?? json.message ?? 'erro no last.fm')
  return json
}

/* ---------------- collage ---------------- */

export type LadoCollage = 3 | 4 | 5
interface AlbumTop {
  nome: string
  artista: string
  plays: number
  capa: string | null
  /** último scrobble do álbum (unix): desempata quem tem os mesmos plays */
  ultima: number
}

/** a semana da collage: as últimas 168 horas até agora, em segundos */
const SEMANA_COLLAGE = 7 * 24 * 60 * 60
/** teto de páginas de 200 scrobbles (10 mil numa semana): segura uma resposta estranha de pedir páginas sem fim */
const MAX_PAGINAS_COLLAGE = 50

/**
 * os álbuns mais ouvidos entre `desde` e `ate` (unix, segundos), contando os scrobbles um por um.
 * o ranking pronto do last.fm (user.gettopalbums) fica em cache e atualiza com atraso, então não bate com o perfil.
 * não contam: a faixa tocando agora (ainda não virou scrobble) e faixa sem álbum. o mesmo álbum escrito com
 * maiúsculas ou espaços diferentes vira um só (chave: artista + álbum)
 */
async function topAlbuns(user: string, key: string, n: number, desde: number, ate: number): Promise<AlbumTop[]> {
  const pagina = (page: number) =>
    lastfm({ method: 'user.getrecenttracks', user, from: String(desde), to: String(ate), limit: '200', extended: '0', page: String(page) }, key)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const paginas: any[] = [await pagina(1)]
  const total = Math.min(MAX_PAGINAS_COLLAGE, Math.max(1, Math.floor(Number(paginas[0]?.recenttracks?.['@attr']?.totalPages) || 1)))
  // as outras páginas, no máximo 3 ao mesmo tempo (o last.fm barra quem faz muitas consultas seguidas).
  // se uma falhar, as outras param de pedir e o erro aparece na tela
  let proxima = 2
  let falhou = false
  const busca = async () => {
    while (!falhou && proxima <= total) {
      const p = proxima++
      try {
        paginas[p - 1] = await pagina(p)
      } catch (e) {
        falhou = true
        throw e
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, total - 1) }, busca))

  // da mais nova pra mais velha: o nome que fica é o do scrobble mais recente
  const porAlbum = new Map<string, AlbumTop>()
  const vistos = new Set<string>()
  for (const json of paginas) {
    const raw = json?.recenttracks?.track
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const faixas: any[] = Array.isArray(raw) ? raw : raw ? [raw] : []
    for (const t of faixas) {
      const quando = Number(t?.date?.uts)
      // tocando agora: vem sem data e ainda não é scrobble. fora da janela também não conta
      if (t?.['@attr']?.nowplaying === 'true' || !quando || quando < desde || quando > ate) continue
      const nome = String(t.album?.['#text'] ?? '').trim()
      if (!nome) continue // faixa sem álbum
      const artista = String(t.artist?.['#text'] ?? t.artist?.name ?? '').trim()
      // a mesma faixa no mesmo segundo é o mesmo scrobble (se a página "andar" entre um pedido e outro, não conta 2x)
      const id = `${quando}|${artista}|${t.name ?? ''}`
      if (vistos.has(id)) continue
      vistos.add(id)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const imgs: any[] = Array.isArray(t.image) ? t.image : []
      const url: string = (imgs.find((i) => i.size === 'extralarge') ?? imgs[imgs.length - 1])?.['#text'] ?? ''
      const capa = url && !url.includes(LF_NO_IMAGE) ? url : null
      const chave = `${artista.toLowerCase()}\n${nome.toLowerCase()}`
      const ja = porAlbum.get(chave)
      if (!ja) porAlbum.set(chave, { nome, artista, plays: 1, capa, ultima: quando })
      else {
        ja.plays += 1
        if (!ja.capa && capa) ja.capa = capa // a faixa mais recente veio sem capa e outra tem: fica a que tem
        if (quando > ja.ultima) ja.ultima = quando
      }
    }
  }
  return [...porAlbum.values()].sort((a, b) => b.plays - a.plays || b.ultima - a.ultima).slice(0, n)
}

/** baixa a capa já liberada pra virar imagem (o servidor de capas do last.fm permite). se falhar ou demorar, fica sem */
const carregaCapa = (src: string) =>
  new Promise<HTMLImageElement | null>((ok) => {
    const img = new Image()
    const desiste = setTimeout(() => ok(null), 15_000)
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      clearTimeout(desiste)
      ok(img)
    }
    img.onerror = () => {
      clearTimeout(desiste)
      ok(null)
    }
    img.src = src
  })

/** corta o texto com "..." pra caber na largura */
function caber(ctx: CanvasRenderingContext2D, texto: string, max: number) {
  if (ctx.measureText(texto).width <= max) return texto
  let t = texto
  while (t.length > 1 && ctx.measureText(`${t}...`).width > max) t = t.slice(0, -1)
  return `${t.trimEnd()}...`
}

/** #RRGGBB -> [r, g, b]. as cores dos temas são todas hex (o canvas não entende color-mix) */
function hexRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** desenho em pixels: cada letra da grade vira um quadradinho da cor dela (ponto = vazio) */
function desenhaPixels(ctx: CanvasRenderingContext2D, linhas: string[], x: number, y: number, px: number, cores: Record<string, string>) {
  linhas.forEach((l, j) =>
    [...l].forEach((c, i) => {
      if (!cores[c]) return
      ctx.fillStyle = cores[c]
      ctx.fillRect(x + i * px, y + j * px, px, px)
    }),
  )
}
/** coração 7x6 das barras de título */
const PX_CORACAO = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...']
/** disquinho 12x10 (o mesmo do card quando a música não tem capa): d disco, b brilho, m miolo */
const PX_DISCO = ['....dddd....', '..dddddddd..', '..dbdddddd..', '.dddddddddd.', '.ddddmmdddd.', '.ddddmmdddd.', '.dddddddddd.', '..dddddddd..', '..dddddddd..', '....dddd....']

/**
 * monta a collage num canvas: grade lado x lado com as capas (do mais ouvido pro menos),
 * nomes opcionais em cima de cada capa e um rodapé nas cores do tema. devolve a imagem (data URL png)
 */
export async function montarCollage(user: string, key: string, lado: LadoCollage, nomes: boolean) {
  const n = lado * lado
  // janela fixa desde já: scrobble que chegar enquanto as páginas carregam fica de fora (a contagem não "anda")
  const ate = Math.floor(Date.now() / 1000)
  const desde = ate - SEMANA_COLLAGE
  const albuns = await topAlbuns(user, key, n, desde, ate)
  if (!albuns.length) throw new Error('nenhum álbum ouvido nos últimos 7 dias')
  const capas = await Promise.all(albuns.map((a) => (a.capa ? carregaCapa(a.capa) : Promise.resolve(null))))

  const css = getComputedStyle(document.documentElement)
  const cor = (v: string, padrao: string) => css.getPropertyValue(v).trim() || padrao
  const janela = cor('--color-janela', '#FFF7FC')
  const faixa = cor('--color-faixa', '#F8BBD6')
  const linha = cor('--color-linha', '#EB9BBE')
  const claro = cor('--color-claro', '#F3EAF8')
  const tinta = cor('--color-tinta', '#441900')
  const tintaSuave = cor('--color-tinta-suave', '#87566A')
  const forte = cor('--color-forte', '#CA217C')
  const destaque = cor('--color-destaque', '#C9B2DB')
  const salmao = cor('--color-salmao', '#FFB0B0')
  // faixa dos nomes: o tom mais escuro do tema (a tinta nos temas claros, a janela nos escuros), com letra branca
  const luz = (hex: string) => {
    const c = hexRgb(hex)
    return c ? 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] : 0
  }
  const [r, g, b] = hexRgb(luz(tinta) <= luz(janela) ? tinta : janela) ?? [40, 20, 30]
  const sombraNome = `rgba(${r}, ${g}, ${b}, 0.72)`

  const MONO = '"JetBrains Mono", ui-monospace, monospace'
  const PIXEL = '"Pixelify Sans", "JetBrains Mono", monospace'
  // o canvas não espera a fonte: pede pra carregar antes (a 600 da pixel pode ainda não ter sido usada na tela)
  try {
    await Promise.all([`bold 20px ${MONO}`, `17px ${MONO}`, `600 30px ${PIXEL}`].map((f) => document.fonts.load(f)))
  } catch {
    /* sem as fontes do app: desenha com a do sistema */
  }

  const T = 300 // cada capa (o tamanho grande do last.fm)
  const RODAPE = 72
  const canvas = document.createElement('canvas')
  canvas.width = lado * T
  canvas.height = lado * T + RODAPE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('não deu pra desenhar a collage neste aparelho')
  ctx.fillStyle = claro
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  for (let i = 0; i < n; i++) {
    const x = (i % lado) * T
    const y = Math.floor(i / lado) * T
    const a = albuns[i]
    const capa = capas[i]
    if (capa) ctx.drawImage(capa, x, y, T, T)
    else {
      // sem capa (ou sem álbum pra completar a grade): quadrado claro com a moldura do tema
      ctx.strokeStyle = linha
      ctx.lineWidth = 4
      ctx.strokeRect(x + 2, y + 2, T - 4, T - 4)
      if (a) {
        // o disquinho do card, e o nome embaixo dele quando os nomes não vão na faixa de cima
        const pd = 10 // pixel do disco: 120x100
        const topo = nomes ? y + 76 + (T - 76 - 10 * pd) / 2 : y + 56
        desenhaPixels(ctx, PX_DISCO, x + (T - 12 * pd) / 2, topo, pd, { d: tinta, b: tintaSuave, m: salmao })
        if (!nomes) {
          ctx.fillStyle = tinta
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.font = `bold 22px ${MONO}`
          ctx.fillText(caber(ctx, a.nome, T - 30), x + T / 2, y + 196)
          ctx.fillStyle = tintaSuave
          ctx.font = `18px ${MONO}`
          ctx.fillText(caber(ctx, a.artista, T - 30), x + T / 2, y + 228)
          ctx.textAlign = 'left'
        }
      }
    }
    if (a && nomes) {
      // faixa translúcida no tom escuro do tema, com o nome em branco por cima
      ctx.fillStyle = sombraNome
      ctx.fillRect(x, y, T, 76)
      ctx.fillStyle = '#FFFFFF'
      ctx.textBaseline = 'top'
      ctx.font = `bold 20px ${MONO}`
      ctx.fillText(caber(ctx, a.nome, T - 24), x + 12, y + 10)
      ctx.font = `17px ${MONO}`
      ctx.fillText(caber(ctx, a.artista, T - 24), x + 12, y + 33)
      ctx.fillText(`${a.plays} ${a.plays === 1 ? 'play' : 'plays'}`, x + 12, y + 53)
    }
  }

  // rodapé: três coraçõezinhos, de onde veio e de quando é
  const y0 = lado * T
  ctx.fillStyle = faixa
  ctx.fillRect(0, y0, canvas.width, RODAPE)
  ctx.fillStyle = linha
  ctx.fillRect(0, y0, canvas.width, 4)
  const px = 4
  desenhaPixels(ctx, PX_CORACAO, 20, y0 + 24, px, { '#': forte })
  desenhaPixels(ctx, PX_CORACAO, 20 + 8 * px, y0 + 24, px, { '#': destaque })
  desenhaPixels(ctx, PX_CORACAO, 20 + 16 * px, y0 + 24, px, { '#': '#FFFFFF' })
  ctx.fillStyle = tinta
  ctx.textBaseline = 'middle'
  ctx.font = `600 30px ${PIXEL}`
  ctx.fillText('last.fm', 20 + 24 * px + 14, y0 + RODAPE / 2 + 2)
  // a janela contada: de agora menos 7 dias até hoje
  const quando = `${shortDate(dateKey(new Date(desde * 1000)))} a ${shortDate(dateKey(new Date(ate * 1000)))}`
  ctx.font = `bold 20px ${MONO}`
  ctx.textAlign = 'right'
  ctx.fillText(caber(ctx, `${user} · ${quando}`, canvas.width - 280), canvas.width - 20, y0 + RODAPE / 2 + 2)
  ctx.textAlign = 'left'

  return { url: canvas.toDataURL('image/png'), albuns: albuns.length }
}

/** salva a imagem: no APK abre o "compartilhar" do Android (galeria, whatsapp, drive...); no navegador baixa o png */
export async function salvarImagem(nome: string, dataUrl: string): Promise<'compartilhada' | 'baixada'> {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
  if (isNativeApp()) {
    await shareImageFile(nome, base64)
    return 'compartilhada'
  }
  // vira arquivo antes de baixar: link com data URL grande (a 5x5 passa de 2 MB) falha em alguns navegadores
  const bin = atob(base64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
  a.download = nome
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  return 'baixada'
}
