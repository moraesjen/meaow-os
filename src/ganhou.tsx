import { useApp } from './store'
import { MISSOES, categoriaDe, nomeNivel, nomePremio, type Premio } from './missoes'
import { Emblema } from './emblemas'
import { ComMoldura, EfeitoCard } from './molduras'
import { BlockBtn, CARD, HpBar, PixelCard, ProfilePhoto, TxtBtn } from './ui'
import { statsAba } from './screens/StatsCasa'

/** YYYY-MM-DD → dd/mm/aaaa */
export const dataGanho = (k: string) => k.split('-').reverse().join('/')

/** quando a missão foi completada, em texto ("hoje", "em 12/12/2026" ou nada pras de antes de guardar a data) */
export function quandoGanhou(quando: string | undefined, today: string) {
  if (!quando) return null
  return quando === today ? 'hoje' : `em ${dataGanho(quando)}`
}

/**
 * janelinha de "desbloqueado!": abre sozinha quando uma missão é completada.
 * mostra o emblema, por que ganhou (o que foi feito), o que ganhou (com prévia e [ usar ]) e quando.
 */
export function GanhouPopup() {
  const app = useApp()
  const ids = app.ganhosNovos
  if (ids.length === 0) return null
  const lista = ids.map((id) => app.missoes.lista.find((m) => m.id === id) ?? MISSOES.find((m) => m.id === id)).filter((m) => !!m)
  if (lista.length === 0) return null
  const usar = (p: Premio) => {
    app.setProfile((x) => (p.tipo === 'titulo' ? { ...x, titulo: p.id } : p.tipo === 'moldura' ? { ...x, moldura: p.id } : { ...x, efeito: p.id }))
    app.log(`[ ok ] ${nomePremio(p)} no seu perfil`)
  }
  const emUso = (p: Premio) => (p.tipo === 'titulo' ? app.tituloAtual === p.id : p.tipo === 'moldura' ? app.molduraAtual === p.id : app.efeitoAtual === p.id)
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/35 p-4" role="dialog" aria-modal="true" aria-label="desbloqueado">
      <div className={`${CARD} flex max-h-[85%] w-full max-w-sm flex-col`}>
        <header className="flex min-h-[48px] items-center gap-2 border-b-2 border-linha bg-salmao px-4">
          <h2 className="font-pixel text-xl leading-none">★ desbloqueado!</h2>
          {lista.length > 1 && <span className="ml-auto text-xs font-bold">{lista.length} missões</span>}
        </header>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          {lista.map((m) => {
            const quando = quandoGanhou(app.profile.missoesQuando?.[m.id], app.today)
            return (
              <div key={m.id} className="space-y-2 border-b-2 border-dashed border-linha/60 pb-4 last:border-b-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <Emblema m={m} tam="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">missão completa: {m.nome}</p>
                    <p className="text-[11px] font-bold text-tinta-suave">
                      {categoriaDe(m.categoria).nome} · {nomeNivel(m)}
                      {quando ? ` · ${quando}` : ''}
                    </p>
                  </div>
                </div>
                <p className="text-xs">
                  <b>por quê:</b> {m.desc}.
                </p>
                <p className="text-xs font-bold">você ganhou:</p>
                <div className="space-y-1.5">
                  {m.premios.map((p) => (
                    <div key={p.tipo + p.id} className="flex min-h-[40px] items-center gap-2 moldura bg-claro px-2 py-1.5 text-xs">
                      {p.tipo === 'moldura' && (
                        <ComMoldura moldura={p.id}>
                          <ProfilePhoto profile={app.profile} className="h-9 w-9 border-2 border-linha" />
                        </ComMoldura>
                      )}
                      {p.tipo === 'efeito' && (
                        <span className="relative block h-9 w-14 shrink-0 overflow-hidden moldura bg-janela">
                          <EfeitoCard efeito={p.id} />
                        </span>
                      )}
                      <span className="min-w-0 flex-1 font-bold">{nomePremio(p)}</span>
                      {emUso(p) ? <span className="text-[11px] text-tinta-suave">em uso</span> : <TxtBtn onClick={() => usar(p)}>usar</TxtBtn>}
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-tinta-suave">fica guardado em progresso → ganhos, com o porquê e o dia. o emblema dá pra pôr na home pelo ./perfil.</p>
              </div>
            )
          })}
        </div>
        <div className="flex items-center justify-end gap-2 border-t-2 border-linha p-3">
          <TxtBtn
            onClick={() => {
              app.fecharGanhos()
              statsAba.inicial = 'conquistas'
              app.setView('stats')
            }}
          >
            ver conquistas
          </TxtBtn>
          <BlockBtn tone="neon" size="sm" onClick={app.fecharGanhos}>
            [ oba! ]
          </BlockBtn>
        </div>
      </div>
    </div>
  )
}

/**
 * ~/stats > conquistas: tudo o que já ganhou (do mais novo pro mais antigo), com o porquê e quando,
 * e as missões em que está quase lá
 */
export function ConquistasView() {
  const app = useApp()
  const { lista, completas, contagem } = app.missoes
  const quando = app.profile.missoesQuando ?? {}
  const ganhas = lista
    .filter((m) => completas.has(m.id))
    .sort((a, b) => (quando[b.id] ?? '').localeCompare(quando[a.id] ?? ''))
  const quase = lista
    .filter((m) => !completas.has(m.id))
    .map((m) => ({ m, v: Math.min(m.conta(contagem), m.meta) }))
    .filter((x) => x.v > 0)
    .sort((a, b) => b.v / b.m.meta - a.v / a.m.meta)
    .slice(0, 4)
  return (
    <>
      <PixelCard
        title="conquistas"
        action={
          <b className="text-sm tabular-nums">
            {ganhas.length}/{lista.length}
          </b>
        }
        help="cada missão completa dá um emblema e um prêmio (título, moldura ou efeito). aqui fica tudo o que você já ganhou, com o motivo e o dia. as que foram ganhas antes do app guardar a data aparecem sem dia."
        bodyClass="px-4 py-2"
      >
        {ganhas.length === 0 && <p className="py-2 text-sm text-tinta-suave">// nenhuma ainda: complete uma missão (veja as de baixo)</p>}
        {ganhas.map((m) => {
          const q = quandoGanhou(quando[m.id], app.today)
          return (
            <div key={m.id} className="flex items-start gap-2.5 border-b-2 border-dashed border-linha/60 py-2.5 last:border-b-0">
              <Emblema m={m} />
              <div className="min-w-0 flex-1 text-xs">
                <div className="flex items-baseline justify-between gap-2">
                  <b className="min-w-0 truncate text-sm">{m.nome}</b>
                  <span className="shrink-0 text-[11px] text-tinta-suave">{q ?? 'sem data'}</span>
                </div>
                <p className="text-[11px] font-bold text-tinta-suave">
                  {categoriaDe(m.categoria).nome} · {nomeNivel(m)}
                </p>
                <p className="mt-0.5">
                  <b>por quê:</b> {m.desc}.
                </p>
                <p className="mt-1 flex flex-wrap gap-1">
                  {m.premios.map((p) => (
                    <span key={p.tipo + p.id} className="bg-destaque px-1 text-[11px] font-bold">
                      {nomePremio(p)}
                    </span>
                  ))}
                </p>
              </div>
            </div>
          )
        })}
      </PixelCard>

      {quase.length > 0 && (
        <PixelCard title="quase lá" help="as missões mais perto de completar. todas estão em ./perfil > missões." bodyClass="px-4 py-2">
          {quase.map(({ m, v }) => (
            <div key={m.id} className="flex items-start gap-2.5 border-b-2 border-dashed border-linha/60 py-2.5 last:border-b-0">
              <Emblema m={m} tem={false} />
              <div className="min-w-0 flex-1 text-xs">
                <div className="flex items-baseline justify-between gap-2">
                  <b className="min-w-0 truncate text-sm">{m.nome}</b>
                  <b className="shrink-0 tabular-nums">
                    {v}/{m.meta}
                  </b>
                </div>
                <p className="text-tinta-suave">{m.desc}</p>
                <div className="mt-1">
                  <HpBar value={v} max={m.meta} />
                </div>
                <p className="mt-1 text-[11px]">
                  dá:{' '}
                  {m.premios.map((p, i) => (
                    <span key={p.tipo + p.id}>
                      {i > 0 && ' + '}
                      <span className="bg-destaque px-1 font-bold">{nomePremio(p)}</span>
                    </span>
                  ))}
                </p>
              </div>
            </div>
          ))}
        </PixelCard>
      )}
    </>
  )
}
