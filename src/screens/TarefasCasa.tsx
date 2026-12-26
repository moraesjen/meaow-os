import { useState } from 'react'
import { useApp } from '../store'
import { BlockBtn, Field, Labeled, PixelCard, SubTitle, TxtBtn } from '../ui'
import { addDays, dateKey, parseKey, uid } from '../lib'
import { casaData } from '../casa'
import {
  atrasada,
  type CasaTarefas,
  CORES_PESSOA,
  corQuem,
  desmarcar,
  limite,
  marcarFeita,
  nomeQuem,
  nomesDa,
  novaTarefa,
  quemDa,
  pendente,
  placarSemana,
  REPETE,
  type Repete,
  type TarefaCasa,
  textoPrazoTarefa,
} from '../tarefasCasa'

/* ============================================================
   ~/casa > tarefas: o que tem pra fazer em casa hoje, pra quem e até quando
   ============================================================ */

const somaDias = (k: string, n: number) => dateKey(addDays(parseKey(k), n))

/** bolinha com a inicial da pessoa, na cor dela */
function Bolinha({ quem, c, eu, tam = 'h-6 w-6' }: { quem: string; c: CasaTarefas; eu: string; tam?: string }) {
  const nome = nomeQuem(c, quem, eu)
  return (
    <span
      className={`flex shrink-0 items-center justify-center border-2 border-linha text-[11px] font-bold text-white ${tam}`}
      style={{ background: corQuem(c, quem) }}
      title={nome}
      aria-hidden
    >
      {quem ? nome.slice(0, 1).toUpperCase() : '?'}
    </span>
  )
}

export function TarefasCasaTab() {
  const app = useApp()
  const c = app.tarefasCasa
  const eu = app.profile.name || 'eu'
  const hoje = app.today
  const [filtro, setFiltro] = useState<string>('todos')
  const [criando, setCriando] = useState(false)
  const [editando, setEditando] = useState<string | null>(null)
  const daPessoa = (t: TarefaCasa) => filtro === 'todos' || quemDa(t).includes(filtro) || quemDa(t).length === 0
  const pra = c.tarefas.filter((t) => pendente(t, hoje) && daPessoa(t)).sort((a, b) => limite(a).localeCompare(limite(b)))
  const feitasHoje = c.tarefas.filter((t) => t.feita === hoje && daPessoa(t))
  const proximas = c.tarefas.filter((t) => !t.feita && t.dia > hoje && t.dia <= somaDias(hoje, 14) && daPessoa(t)).sort((a, b) => a.dia.localeCompare(b.dia))
  const dias = [...new Set(proximas.map((t) => t.dia))]
  const placar = placarSemana(c, hoje)
  const marcar = (t: TarefaCasa) => {
    const por = quemDa(t)[0] || 'eu'
    app.setTarefasCasa((x) => marcarFeita(x, t.id, hoje, por))
    app.log(`[ ok ] ${t.titulo}: feita${t.repete ? ' (a próxima já está marcada)' : ''}`)
  }
  const quemOpcoes = [{ id: 'todos', nome: 'todos' }, { id: 'eu', nome: eu }, ...c.pessoas]

  return (
    <>
      <Moradores />

      {(c.pessoas.length > 0 || c.tarefas.length > 0) && (
        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
          {quemOpcoes.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={filtro === p.id}
              onClick={() => setFiltro(p.id)}
              className={`shrink-0 px-2 py-1 text-[11px] font-bold ${filtro === p.id ? 'cantos bg-forte text-white' : 'moldura bg-campo active:bg-claro'}`}
            >
              {p.nome}
            </button>
          ))}
        </div>
      )}

      <PixelCard
        title={`hoje · ${pra.length}`}
        help="as tarefas do dia e as atrasadas, de quem estiver no filtro. toque na caixinha quando fizer: se ela repete, a próxima vez já entra sozinha (e, se reveza, já vai pra próxima pessoa). toque no nome pra editar."
        bodyClass="px-4 py-2"
      >
        {pra.length === 0 && <p className="py-2 text-sm text-tinta-suave">// nada pra hoje {feitasHoje.length ? '♥ tudo feito' : ''}</p>}
        {pra.map((t) =>
          editando === t.id ? (
            <FormTarefa key={t.id} t={t} onDone={() => setEditando(null)} />
          ) : (
            <LinhaTarefa key={t.id} t={t} onMarcar={() => marcar(t)} onEditar={() => setEditando(t.id)} />
          ),
        )}
        {feitasHoje.map((t) => (
          <div key={t.id} className="flex min-h-[40px] items-center gap-2 border-b border-dashed border-linha/40 py-1 text-sm opacity-60">
            <button type="button" onClick={() => app.setTarefasCasa((x) => desmarcar(x, t.id))} className="flex h-6 w-6 shrink-0 items-center justify-center cantos bg-forte text-xs font-bold text-white" aria-label="desmarcar">
              ✓
            </button>
            <span className="min-w-0 flex-1 truncate line-through">{t.titulo}</span>
            <span className="text-[11px]">por {nomeQuem(c, t.feitaPor ?? '', eu)}</span>
          </div>
        ))}
        <div className="pt-2">
          {criando ? <FormTarefa onDone={() => setCriando(false)} /> : <BlockBtn size="sm" onClick={() => setCriando(true)}>[ + tarefa ]</BlockBtn>}
        </div>
      </PixelCard>

      {dias.length > 0 && (
        <PixelCard title="próximos dias" bodyClass="px-4 py-2">
          {dias.map((d) => (
            <div key={d} className="pt-2">
              <SubTitle>{d === somaDias(hoje, 1) ? 'amanhã' : casaData(d)}</SubTitle>
              {proximas
                .filter((t) => t.dia === d)
                .map((t) => (editando === t.id ? <FormTarefa key={t.id} t={t} onDone={() => setEditando(null)} /> : <LinhaTarefa key={t.id} t={t} futura onEditar={() => setEditando(t.id)} />))}
            </div>
          ))}
        </PixelCard>
      )}

      {placar.length > 0 && (
        <PixelCard title="quem fez essa semana" help="quantas tarefas cada um marcou como feita nos últimos 7 dias." bodyClass="px-4 py-3">
          <div className="space-y-1.5">
            {placar.map(([quem, n]) => (
              <div key={quem} className="flex items-center gap-2 text-sm">
                <Bolinha quem={quem} c={c} eu={eu} />
                <span className="min-w-0 flex-1 truncate font-bold">{nomeQuem(c, quem, eu)}</span>
                <b className="tabular-nums">{n}</b>
              </div>
            ))}
          </div>
        </PixelCard>
      )}
    </>
  )
}

/** uma tarefa: caixinha, o que é, de quem e até quando */
function LinhaTarefa({ t, futura, onMarcar, onEditar }: { t: TarefaCasa; futura?: boolean; onMarcar?: () => void; onEditar: () => void }) {
  const app = useApp()
  const c = app.tarefasCasa
  const eu = app.profile.name || 'eu'
  const atras = atrasada(t, app.today)
  return (
    <div className="flex min-h-[44px] items-center gap-2 border-b border-dashed border-linha/40 py-1">
      {futura ? (
        <span className="w-6 shrink-0 text-center text-xs text-tinta-suave">·</span>
      ) : (
        <button type="button" onClick={onMarcar} className="flex h-6 w-6 shrink-0 items-center justify-center moldura bg-campo text-xs font-bold" aria-label="marcar como feita" />
      )}
      <button type="button" onClick={onEditar} className="min-w-0 flex-1 text-left">
        <span className="block truncate text-sm font-bold">
          {t.titulo}
          {t.repete && <span className="ml-1 text-[11px] font-normal text-tinta-suave">↻ {REPETE.find((r) => r.id === t.repete)?.label}</span>}
        </span>
        <span className={`block text-[11px] ${atras ? 'font-bold text-forte' : 'text-tinta-suave'}`}>
          {nomesDa(c, t, eu)} · {futura ? (t.prazo && t.prazo > t.dia ? `até ${t.prazo.slice(8)}/${t.prazo.slice(5, 7)}` : 'no dia') : textoPrazoTarefa(t, app.today)}
          {t.reveza ? ' · reveza' : ''}
        </span>
      </button>
      <span className="flex shrink-0 -space-x-1.5">
        {(quemDa(t).length ? quemDa(t) : ['']).map((q) => (
          <Bolinha key={q || 'qualquer'} quem={q} c={c} eu={eu} />
        ))}
      </span>
    </div>
  )
}

/** criar ou editar uma tarefa */
function FormTarefa({ t, onDone }: { t?: TarefaCasa; onDone: () => void }) {
  const app = useApp()
  const c = app.tarefasCasa
  const eu = app.profile.name || 'eu'
  const hoje = app.today
  const [titulo, setTitulo] = useState(t?.titulo ?? '')
  /** quem faz: uma ou várias pessoas (vazio = qualquer um) */
  const [quem, setQuem] = useState<string[]>(t ? quemDa(t) : ['eu'])
  const alterna = (id: string) => (id === '' ? setQuem([]) : setQuem((q) => (q.includes(id) ? q.filter((x) => x !== id) : [...q, id])))
  const [dia, setDia] = useState(t?.dia ?? hoje)
  /** quantos dias depois do dia dá pra fazer (0 = no dia) */
  const [folga, setFolga] = useState(t?.prazo && t.prazo > t.dia ? Math.round((parseKey(t.prazo).getTime() - parseKey(t.dia).getTime()) / 86_400_000) : 0)
  const [repete, setRepete] = useState<Repete | ''>(t?.repete ?? '')
  const [reveza, setReveza] = useState(!!t?.reveza)
  const salvar = () => {
    if (!titulo.trim()) return app.log('[ !! ] o que tem pra fazer?')
    const dados = {
      titulo: titulo.trim(),
      quem: quem[0] ?? '',
      quemVarios: quem.length > 1 ? quem : undefined,
      dia,
      prazo: folga > 0 ? somaDias(dia, folga) : undefined,
      repete: repete || undefined,
      reveza: (repete && reveza && quem.length === 1) || undefined,
    }
    if (t) app.setTarefasCasa((x) => ({ ...x, tarefas: x.tarefas.map((y) => (y.id === t.id ? { ...y, ...dados } : y)) }))
    else app.setTarefasCasa((x) => ({ ...x, tarefas: [...x.tarefas, novaTarefa(dados)] }))
    app.log(t ? '[ ok ] tarefa atualizada' : `[ ok ] ${dados.titulo} pra ${nomesDa(c, dados, eu)}`)
    onDone()
  }
  const chip = (on: boolean) => `shrink-0 px-2 py-1 text-[11px] font-bold ${on ? 'cantos bg-forte text-white' : 'moldura bg-campo active:bg-claro'}`
  const pessoas = [{ id: 'eu', nome: eu }, ...c.pessoas, { id: '', nome: 'qualquer um' }]
  const amanha = somaDias(hoje, 1)
  return (
    <div className="my-2 space-y-3 border-2 border-dashed border-linha bg-claro p-3">
      <Labeled label="o que tem pra fazer">
        <Field value={titulo} onChange={(e) => setTitulo(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && salvar()} placeholder="ex: lavar a louça" autoFocus={!t} />
      </Labeled>
      <div>
        <p className="mb-1 text-xs font-bold">pra quem (dá pra escolher mais de uma pessoa)</p>
        <div className="flex flex-wrap gap-1.5">
          {pessoas.map((p) => {
            const on = p.id === '' ? quem.length === 0 : quem.includes(p.id)
            return (
            <button key={p.id || 'qualquer'} type="button" aria-pressed={on} onClick={() => alterna(p.id)} className={chip(on)}>
              {p.nome}
            </button>
            )
          })}
        </div>
      </div>
      <div>
        <p className="mb-1 text-xs font-bold">quando</p>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => setDia(hoje)} className={chip(dia === hoje)}>
            hoje
          </button>
          <button type="button" onClick={() => setDia(amanha)} className={chip(dia === amanha)}>
            amanhã
          </button>
          <Field type="date" className="w-[150px]" value={dia} onChange={(e) => e.target.value && setDia(e.target.value)} />
        </div>
      </div>
      <div>
        <p className="mb-1 text-xs font-bold">prazo pra acabar</p>
        <div className="flex flex-wrap gap-1.5">
          {[
            [0, 'no mesmo dia'],
            [1, '+1 dia'],
            [3, '+3 dias'],
            [7, '+1 semana'],
          ].map(([n, l]) => (
            <button key={n} type="button" onClick={() => setFolga(n as number)} className={chip(folga === n)}>
              {l}
            </button>
          ))}
        </div>
        {folga > 0 && <p className="mt-1 text-[11px] text-tinta-suave">dá pra fazer até {casaData(somaDias(dia, folga))}</p>}
      </div>
      <div>
        <p className="mb-1 text-xs font-bold">repete</p>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setRepete('')} className={chip(!repete)}>
            não
          </button>
          {REPETE.map((r) => (
            <button key={r.id} type="button" onClick={() => setRepete(r.id)} className={chip(repete === r.id)}>
              {r.label}
            </button>
          ))}
        </div>
        {repete && quem.length === 1 && c.pessoas.length > 0 && (
          <label className="mt-2 flex items-center gap-2 text-xs">
            <input type="checkbox" checked={reveza} onChange={(e) => setReveza(e.target.checked)} />
            revezar: cada vez fica pra uma pessoa da casa
          </label>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <BlockBtn tone="neon" size="sm" onClick={salvar}>
          {t ? '[ salvar ]' : '[ + adicionar ]'}
        </BlockBtn>
        <TxtBtn onClick={onDone}>cancelar</TxtBtn>
        {t && (
          <TxtBtn
            danger
            className="ml-auto"
            onClick={() => {
              const antes = app.tarefasCasa
              app.setTarefasCasa((x) => ({ ...x, tarefas: x.tarefas.filter((y) => y.id !== t.id) }))
              app.log(`[ ok ] "${t.titulo}" apagada`, () => app.setTarefasCasa(() => antes))
              onDone()
            }}
          >
            apagar
          </TxtBtn>
        )}
      </div>
    </div>
  )
}

/** quem mora na casa: você + as pessoas que dividem as tarefas */
function Moradores() {
  const app = useApp()
  const c = app.tarefasCasa
  const eu = app.profile.name || 'eu'
  const [nome, setNome] = useState('')
  const [editar, setEditar] = useState(false)
  const add = () => {
    if (!nome.trim()) return
    app.setTarefasCasa((x) => ({ ...x, pessoas: [...x.pessoas, { id: uid(), nome: nome.trim(), cor: x.pessoas.length % CORES_PESSOA.length }] }))
    app.log(`[ ok ] ${nome.trim()} entrou na casa`)
    setNome('')
  }
  return (
    <PixelCard
      title="quem mora aqui"
      action={c.pessoas.length > 0 ? <TxtBtn onClick={() => setEditar((e) => !e)}>{editar ? 'pronto' : 'editar'}</TxtBtn> : undefined}
      help="coloque quem divide as tarefas com você (parceiro, roommate, família). cada tarefa pode ser sua, de alguém daqui ou de qualquer um."
      bodyClass="px-4 py-3"
    >
      <div className="flex flex-wrap gap-2">
        <span className="flex items-center gap-1.5 text-sm font-bold">
          <Bolinha quem="eu" c={c} eu={eu} /> {eu}
        </span>
        {c.pessoas.map((p) => (
          <span key={p.id} className="flex items-center gap-1.5 text-sm font-bold">
            <Bolinha quem={p.id} c={c} eu={eu} /> {p.nome}
            {editar && (
              <TxtBtn
                danger
                onClick={() => {
                  const antes = app.tarefasCasa
                  app.setTarefasCasa((x) => ({ ...x, pessoas: x.pessoas.filter((y) => y.id !== p.id), tarefas: x.tarefas.map((t) => (t.quem === p.id ? { ...t, quem: '' } : t)) }))
                  app.log(`[ ok ] ${p.nome} saiu da casa (as tarefas que eram de ${p.nome} ficaram pra qualquer um)`, () => app.setTarefasCasa(() => antes))
                }}
              >
                x
              </TxtBtn>
            )}
          </span>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-1.5">
        <Field value={nome} onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} placeholder="+ quem mais mora aqui" className="min-w-0 flex-1" />
        <TxtBtn onClick={add}>+</TxtBtn>
      </div>
    </PixelCard>
  )
}

