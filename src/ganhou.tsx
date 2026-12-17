import { useApp } from './store'
import { MISSOES, categoriaDe, nomeNivel, nomePremio, type Premio } from './missoes'
import { Emblema } from './emblemas'
import { ComMoldura, EfeitoCard } from './molduras'
import { BlockBtn, CARD, ProfilePhoto, TxtBtn } from './ui'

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
                <p className="text-[11px] text-tinta-suave">o emblema dessa missão já está em ./perfil (dá pra pôr ele na home).</p>
              </div>
            )
          })}
        </div>
        <div className="flex items-center justify-end gap-2 border-t-2 border-linha p-3">
          <TxtBtn
            onClick={() => {
              app.fecharGanhos()
              app.setView('perfil')
            }}
          >
            ver no perfil
          </TxtBtn>
          <BlockBtn tone="neon" size="sm" onClick={app.fecharGanhos}>
            [ oba! ]
          </BlockBtn>
        </div>
      </div>
    </div>
  )
}
