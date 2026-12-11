import { useEffect, useMemo, useRef, useState } from 'react'
import type { DiaryEntry } from '../types'
import { norm, pad, todayKey } from '../lib'
import { MOODS, TODOS_HUMORES } from '../data'
import { LF_NO_IMAGE, lastfm, montarCollage, salvarImagem } from '../lastfm'
import type { LadoCollage } from '../lastfm'
import { Badge, BlockBtn, CARD, CARD_FRAME, ConfirmDelete, Coracoes, Emoticon, Field, HelpBox, Labeled, PixelCard, QBtn, ScreenHeader, TxtBtn } from '../ui'
import { useApp } from '../store'

/* ============================================================
   ~/diario — logs com horário, humor opcional, tags e last.fm
   (a chamada da API e a collage da semana ficam em src/lastfm.ts)
   ============================================================ */

// last.fm: dá pra configurar dentro do app ou no .env (VITE_LASTFM_USER / VITE_LASTFM_API_KEY)
const ENV_USER = (import.meta.env.VITE_LASTFM_USER as string | undefined) ?? ''
const ENV_KEY = (import.meta.env.VITE_LASTFM_API_KEY as string | undefined) ?? ''

interface LfTrack {
  name: string
  artist: string
  image: string | null
  playing: boolean
  uts: number | null
}

function parseTracks(json: any): LfTrack[] {
  const raw = json?.recenttracks?.track
  const arr: any[] = Array.isArray(raw) ? raw : raw ? [raw] : []
  return arr.map((t) => {
    const imgs: any[] = Array.isArray(t.image) ? t.image : []
    const img: string = (imgs.find((i) => i.size === 'large') ?? imgs.find((i) => i.size === 'medium'))?.['#text'] ?? ''
    return {
      name: t.name ?? '',
      artist: t.artist?.['#text'] ?? t.artist?.name ?? '',
      image: img && !img.includes(LF_NO_IMAGE) ? img : null,
      playing: t['@attr']?.nowplaying === 'true',
      uts: t.date?.uts ? Number(t.date.uts) : null,
    }
  })
}

const hhmm = (uts: number) => {
  const d = new Date(uts * 1000)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
function ago(uts: number | null) {
  if (!uts) return ''
  const min = Math.round((Date.now() / 1000 - uts) / 60)
  if (min < 1) return 'agora há pouco'
  if (min < 60) return `há ${min} min`
  return `às ${hhmm(uts)}`
}

/** barrinhas de equalizador 8-bit */
const Eq = () => (
  <span className="eq inline-flex h-3 items-end gap-[2px]" aria-hidden>
    {[0, 1, 2].map((i) => (
      <span key={i} className="block w-[3px] bg-forte" />
    ))}
  </span>
)

/** disquinho pixel quando a faixa não tem capa */
const Vinyl = () => (
  <svg viewBox="0 0 12 12" className="h-16 w-16 shrink-0 moldura bg-claro" shapeRendering="crispEdges" aria-hidden>
    <path d="M4 1h4v1h2v2h1v4h-1v2H8v1H4v-1H2V8H1V4h1V2h2z" className="fill-tinta" />
    <path d="M5 5h2v2H5z" className="fill-salmao" />
    <path d="M3 3h1v1H3z" className="fill-tinta-suave" />
  </svg>
)

function LastFmConnect({ onDone, canCancel }: { onDone: () => void; canCancel: boolean }) {
  const app = useApp()
  const [u, setU] = useState(app.settings.lastfmUser)
  const [k, setK] = useState(app.settings.lastfmKey)
  const [testing, setTesting] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const connect = async () => {
    if (!u.trim() || !k.trim()) return setErr('preencha o usuário e a api key')
    setTesting(true)
    setErr(null)
    try {
      const json = await lastfm({ method: 'user.getinfo', user: u.trim() }, k.trim())
      app.setSettings((s) => ({ ...s, lastfmUser: u.trim(), lastfmKey: k.trim() }))
      app.log(`[ ok ] last.fm conectado: ${json.user?.name ?? u.trim()}`)
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'não conectou')
    } finally {
      setTesting(false)
    }
  }

  return (
    <PixelCard
      title="conectar last.fm"
      action={canCancel ? <TxtBtn onClick={onDone}>fechar</TxtBtn> : undefined}
      help={
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>
            entre no last.fm e abra{' '}
            <a href="https://www.last.fm/api/account/create" target="_blank" rel="noreferrer" className="font-bold underline">
              last.fm/api/account/create
            </a>{' '}
            (o nome da aplicação pode ser qualquer um)
          </li>
          <li>
            copie a <b>API key</b>. o &quot;shared secret&quot; não precisa.
          </li>
          <li>cole aqui com o seu usuário e toque em conectar. a chave fica salva no app (e vai junto pra nuvem, se ela estiver ligada).</li>
        </ol>
      }
    >
      <div className="space-y-3">
        <Labeled label="seu usuário do last.fm">
          <Field value={u} onChange={(e) => setU(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="seu usuário do last.fm" />
        </Labeled>
        <Labeled label="api key">
          <Field value={k} onChange={(e) => setK(e.target.value)} type="password" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        </Labeled>
        {err && <p className="moldura bg-salmao p-2 text-xs font-bold">{err}</p>}
        <BlockBtn tone="neon" className="w-full" disabled={testing} onClick={connect}>
          {testing ? '[ testando conexão... ]' : '[ conectar ]'}
        </BlockBtn>
        {app.settings.lastfmKey && (
          <TxtBtn
            danger
            onClick={() => {
              app.setSettings((s) => ({ ...s, lastfmUser: '', lastfmKey: '' }))
              app.log('[ ok ] last.fm desconectado')
              onDone()
            }}
          >
            desconectar
          </TxtBtn>
        )}
      </div>
    </PixelCard>
  )
}

const LADOS_COLLAGE: LadoCollage[] = [3, 4, 5]

/**
 * collage das capas mais ouvidas nos últimos 7 dias. abre dentro do próprio card do last.fm (sem pop-up):
 * escolhe a grade e os nomes, monta a imagem ali mesmo e salva (baixa no navegador, compartilha no APK)
 */
function CollageSemana({ user, apiKey }: { user: string; apiKey: string }) {
  const app = useApp()
  const [aberta, setAberta] = useState(false)
  const [ajuda, setAjuda] = useState(false)
  const [lado, setLado] = useState<LadoCollage>(3)
  const [nomes, setNomes] = useState(true)
  const [montando, setMontando] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [img, setImg] = useState<{ url: string; albuns: number; lado: LadoCollage; nomes: boolean } | null>(null)
  // a imagem montada só aparece enquanto as opções marcadas forem as dela (voltou pra elas, ela volta sem buscar de novo)
  const atual = img && img.lado === lado && img.nomes === nomes ? img : null

  if (!aberta) {
    return (
      <div className="mt-3 border-t-2 border-dashed border-linha pt-2">
        <TxtBtn onClick={() => setAberta(true)}>collage da semana</TxtBtn>
      </div>
    )
  }

  const montar = async () => {
    setMontando(true)
    setErro(null)
    try {
      const feita = await montarCollage(user, apiKey, lado, nomes)
      setImg({ ...feita, lado, nomes })
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'não deu pra montar a collage')
    } finally {
      setMontando(false)
    }
  }

  const salvar = async () => {
    if (!atual) return
    setSalvando(true)
    try {
      const como = await salvarImagem(`meaow-lastfm-${todayKey()}.png`, atual.url)
      if (como === 'baixada') app.log('[ ok ] collage baixada')
    } catch (e) {
      const msg = e instanceof Error ? e.message : ''
      // fechou a janela de compartilhar sem escolher nada: não é erro
      if (!/cancel/i.test(msg)) app.log(`[ !! ] ${msg || 'não deu pra salvar a imagem'}`)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="mt-3 space-y-2.5 border-t-2 border-dashed border-linha pt-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1">
          <p className="truncate text-xs font-bold">collage da semana</p>
          <QBtn open={ajuda} onClick={() => setAjuda((o) => !o)} />
        </div>
        <TxtBtn onClick={() => setAberta(false)}>fechar</TxtBtn>
      </div>
      {ajuda && (
        <HelpBox>
          junta as capas dos álbuns que você mais ouviu: o app conta os seus scrobbles das últimas 168 horas (7 dias) até agora, um por um, então
          entra até o que acabou de tocar. fica do mais ouvido pro menos (no empate, o que tocou por último vem antes), da esquerda pra direita. a
          grade 3x3 usa os 9 primeiros, a 4x4 os 16 e a 5x5 os 25. com os nomes ligados, cada capa mostra o álbum, o artista e quantas vezes tocou.
          faixa sem álbum e a que está tocando agora não contam. álbum sem capa no last.fm vira um disquinho. as bordas e o rodapé saem nas cores do
          tema. no app, [ salvar imagem ] abre o compartilhar do android (galeria, whatsapp, drive...); no navegador, baixa o png.
        </HelpBox>
      )}
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="tamanho da grade">
        <span className="mr-1 text-xs font-bold">grade</span>
        {LADOS_COLLAGE.map((n) => (
          <TxtBtn key={n} active={lado === n} onClick={() => setLado(n)}>
            {`${n}x${n}`}
          </TxtBtn>
        ))}
      </div>
      <button type="button" onClick={() => setNomes((v) => !v)} aria-pressed={nomes} className="flex min-h-9 items-center gap-2 text-xs">
        <span className={`shrink-0 font-bold ${nomes ? 'bg-destaque' : ''}`}>{nomes ? '[X]' : '[ ]'}</span>
        nomes nas capas
      </button>
      <BlockBtn tone="neon" className="w-full" disabled={montando} onClick={montar}>
        {montando ? '[ montando... ]' : atual ? '[ montar de novo ]' : '[ montar collage ]'}
      </BlockBtn>
      {erro && <p className="moldura bg-salmao p-2 text-xs font-bold">{erro}</p>}
      {atual && (
        <>
          <img src={atual.url} alt={`collage ${atual.lado}x${atual.lado} dos álbuns mais ouvidos nos últimos 7 dias`} className="block w-full moldura" />
          {atual.albuns < atual.lado * atual.lado && (
            <p className="text-[11px] leading-snug text-tinta-suave">
              a semana teve só {atual.albuns} {atual.albuns === 1 ? 'álbum' : 'álbuns'}: os quadrados que sobraram ficaram vazios
            </p>
          )}
          <BlockBtn className="w-full" disabled={salvando} onClick={salvar}>
            {salvando ? '[ salvando... ]' : '[ salvar imagem ]'}
          </BlockBtn>
        </>
      )}
    </div>
  )
}

function LastFmCard() {
  const app = useApp()
  const user = app.settings.lastfmUser || ENV_USER
  const key = app.settings.lastfmKey || ENV_KEY
  const configured = Boolean(user && key)
  const [editing, setEditing] = useState(false)
  const [data, setData] = useState<{ tracks: LfTrack[]; total: number } | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!configured || editing) return
    let alive = true
    const load = async () => {
      if (document.hidden) return // não gasta bateria com o app em segundo plano
      try {
        const midnight = new Date()
        midnight.setHours(0, 0, 0, 0)
        const json = await lastfm({ method: 'user.getrecenttracks', user, limit: '6', from: String(Math.floor(midnight.getTime() / 1000)) }, key)
        if (!alive) return
        setData({ tracks: parseTracks(json), total: Number(json.recenttracks?.['@attr']?.total ?? 0) })
        setErr(null)
      } catch (e) {
        if (alive) setErr(e instanceof Error ? e.message : 'erro no last.fm')
      }
    }
    load()
    const t = setInterval(load, 30_000)
    const onVisible = () => {
      if (!document.hidden) load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      clearInterval(t)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [configured, editing, user, key])

  // sem last.fm: só uma linha com [ conectar ] (o formulário abre ao tocar). é só a barra de título da janelinha
  if (!configured && !editing) {
    return (
      <div className={`${CARD_FRAME} flex min-h-[48px] items-center justify-between gap-2 bg-faixa px-3`}>
        <div className="flex items-center gap-2">
          <Coracoes />
          <h2 className="font-pixel text-xl leading-none">last.fm</h2>
        </div>
        <TxtBtn onClick={() => setEditing(true)}>conectar</TxtBtn>
      </div>
    )
  }
  if (!configured || editing) return <LastFmConnect onDone={() => setEditing(false)} canCancel />

  const playing = data?.tracks.find((t) => t.playing) ?? null
  const shown = playing ?? data?.tracks[0] ?? null
  const recent = (data?.tracks ?? []).filter((t) => !t.playing && t !== shown).slice(0, 4)

  return (
    <PixelCard
      title="last.fm"
      action={
        <TxtBtn onClick={() => setEditing(true)} title="trocar conta ou desconectar">
          config
        </TxtBtn>
      }
    >
      {err ? (
        <div className="space-y-2">
          <p className="moldura bg-salmao p-2 text-xs font-bold">{err}</p>
          <TxtBtn onClick={() => setEditing(true)}>revisar conexão</TxtBtn>
        </div>
      ) : !data ? (
        <p className="text-sm text-tinta-suave">carregando músicas...</p>
      ) : (
        <>
          <div className="flex items-center gap-3">
            {shown?.image ? <img src={shown.image} alt="capa" className="h-16 w-16 shrink-0 moldura object-cover" /> : <Vinyl />}
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-[11px] font-bold">
                {playing ? (
                  <>
                    <Eq /> tocando agora
                  </>
                ) : shown ? (
                  `última: ${ago(shown.uts)}`
                ) : (
                  'nada tocado hoje ainda'
                )}
              </p>
              <p className="truncate text-sm font-bold">{shown?.name ?? '--'}</p>
              <p className="truncate text-xs text-tinta-suave">{shown?.artist}</p>
            </div>
            <div className="shrink-0 moldura px-2 py-1 text-center">
              <p className="font-pixel text-2xl leading-none">{data.total}</p>
              <p className="text-[11px] font-bold">hoje</p>
            </div>
          </div>
          {recent.length > 0 && (
            <ul className="mt-3 space-y-1 border-t-2 border-dashed border-linha pt-2 text-xs">
              {recent.map((t, i) => (
                <li key={`${t.uts}-${i}`} className="flex gap-2">
                  <span className="shrink-0 text-tinta-suave">{t.uts ? hhmm(t.uts) : '--:--'}</span>
                  <span className="min-w-0 truncate">
                    <b>{t.name}</b> · {t.artist}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <CollageSemana user={user} apiKey={key} />
    </PixelCard>
  )
}

function AutoTextarea({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.max(150, el.scrollHeight)}px`
  }, [value])
  return (
    <textarea
      ref={ref}
      autoFocus
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full resize-none overflow-hidden moldura p-3 text-[15px] leading-relaxed outline-none placeholder:text-tinta-clara focus:bg-claro"
    />
  )
}

function TagInput({ tags, onChange }: { tags: string[]; onChange: (t: string[]) => void }) {
  const [v, setV] = useState('')
  const add = () => {
    const t = norm(v.replace(/^-*tag\s+/i, '').replace(/^-+/, '')).replace(/\s+/g, '_')
    if (t && !tags.includes(t)) onChange([...tags, t])
    setV('')
  }
  return (
    <div>
      <div className="flex gap-2">
        <Field
          value={v}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
          placeholder="ex: cozinhar (enter)"
          autoCapitalize="none"
          aria-label="adicionar tag"
        />
        <BlockBtn size="sm" onClick={add}>
          [ + ]
        </BlockBtn>
      </div>
      {tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {tags.map((t) => (
            <Badge key={t} onRemove={() => onChange(tags.filter((x) => x !== t))}>
              --{t}
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}

/** argolas do fichário */
const Rings = () => (
  <div className="absolute bottom-3 left-1.5 top-3 flex flex-col justify-around" aria-hidden>
    {[0, 1, 2].map((i) => (
      <span key={i} className="block h-3 w-3 moldura bg-fundo" />
    ))}
  </div>
)

export function DiaryScreen() {
  const app = useApp()
  const active = app.diary.find((e) => e.id === app.activeLogId) ?? null
  const patch = (id: string, p: Partial<DiaryEntry>) => app.setDiary((prev) => prev.map((x) => (x.id === id ? { ...x, ...p } : x)))

  const grouped = useMemo(() => {
    const map = new Map<string, DiaryEntry[]>()
    for (const e of app.diary) if (e.id !== app.activeLogId) map.set(e.date, [...(map.get(e.date) ?? []), e])
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([d, list]) => [d, list.sort((a, b) => b.time.localeCompare(a.time))] as const)
  }, [app.diary, app.activeLogId])

  const todayCounts = TODOS_HUMORES.map((m) => ({ id: m.id, n: app.todayMoods.filter((x) => x === m.id).length })).filter((x) => x.n > 0)

  const editEntry = (id: string) => {
    app.closeLog()
    app.setActiveLogId(id)
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="space-y-4">
      <ScreenHeader path="~/diario" onBack={() => app.setView('dashboard')} right={<TxtBtn onClick={() => app.setView('stats')}>progresso</TxtBtn>} />

      {active ? (
        <PixelCard
          title={`${active.date.split('-').reverse().slice(0, 2).join('/')} · ${active.time.slice(0, 5)}`}
          action={
            <TxtBtn active onClick={app.closeLog}>
              pronto
            </TxtBtn>
          }
          bodyClass="p-4 space-y-4"
          help="salva sozinho enquanto você escreve. o humor é opcional: toque de novo no mesmo pra tirar. tags que se repetem 3x ou mais no mês viram sugestão de hábito. esqueceu de escrever na hora? mude o dia e a hora lá embaixo."
        >
          <div>
            <p className="mb-1 text-xs font-bold">humor (opcional)</p>
            <div className="flex justify-around">
              {MOODS.map((m) => (
                <span key={m.id} className={`border-2 ${active.mood === m.id ? 'border-linha bg-destaque' : 'border-transparent'}`}>
                  <Emoticon id={m.id} label={m.label} onClick={() => patch(active.id, { mood: active.mood === m.id ? null : m.id })} />
                </span>
              ))}
            </div>
          </div>
          <AutoTextarea value={active.text} onChange={(v) => patch(active.id, { text: v })} placeholder=">_ o que aconteceu hoje?" />
          <Labeled label="o que você fez hoje? (tags)">
            <TagInput tags={active.tags} onChange={(tags) => patch(active.id, { tags })} />
          </Labeled>
          <div className="flex items-end gap-3 border-t-2 border-dashed border-linha pt-3">
            <Labeled label="dia" className="min-w-0 flex-1">
              <Field type="date" value={active.date} max={app.today} onChange={(e) => e.target.value && patch(active.id, { date: e.target.value })} />
            </Labeled>
            <Labeled label="hora" className="w-[112px] shrink-0">
              <Field
                type="time"
                value={active.time.slice(0, 5)}
                onChange={(e) => e.target.value && patch(active.id, { time: `${e.target.value}:${active.time.slice(6, 8) || '00'}` })}
              />
            </Labeled>
          </div>
          <div className="flex justify-end">
            <ConfirmDelete label="apagar entrada" onConfirm={() => app.removeDiary(active.id)} />
          </div>
        </PixelCard>
      ) : (
        <PixelCard title="nova entrada">
          <div className="mb-2 flex min-h-5 flex-wrap items-center gap-1.5 text-xs">
            <span className="font-bold">humor de hoje:</span>
            {todayCounts.length === 0 && <span className="text-tinta-clara">nenhum ainda</span>}
            {todayCounts.map((c) => (
              <span key={c.id} className="flex items-center gap-0.5">
                <Emoticon id={c.id} size="sm" />x{c.n}
              </span>
            ))}
          </div>
          <div className="flex justify-around">
            {MOODS.map((m) => (
              <Emoticon key={m.id} id={m.id} label={m.label} onClick={() => app.startLog(m.id)} />
            ))}
          </div>
          <BlockBtn tone="neon" className="mt-3 w-full" onClick={() => app.startLog(null)}>
            [ + escrever sem humor ]
          </BlockBtn>
        </PixelCard>
      )}

      <LastFmCard />

      {grouped.length === 0 && !active && <p className="text-center text-sm">// nenhum log ainda</p>}
      {grouped.map(([date, list]) => (
        <section key={date} className="space-y-3">
          <p className="inline-block bg-forte px-2 py-0.5 text-xs font-bold text-white">
            {date === app.today ? 'hoje' : date.split('-').reverse().join('/')}
          </p>
          {list.map((e) => (
            <article key={e.id} className={`${CARD} relative pl-6`}>
              <Rings />
              <div className="flex items-start gap-2 p-4">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => editEntry(e.id)}>
                  <p className="text-[11px] font-bold text-tinta-suave">{e.time.slice(0, 5)}</p>
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{e.text || <span className="text-tinta-clara">(sem texto)</span>}</p>
                  {e.tags.length > 0 && (
                    <span className="mt-2 flex flex-wrap gap-1">
                      {e.tags.map((t) => (
                        <Badge key={t}>--{t}</Badge>
                      ))}
                    </span>
                  )}
                </button>
                {e.mood && <Emoticon id={e.mood} />}
                <ConfirmDelete label="x" onConfirm={() => app.removeDiary(e.id)} />
              </div>
            </article>
          ))}
        </section>
      ))}
    </div>
  )
}
