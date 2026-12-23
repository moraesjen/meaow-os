import { useState } from 'react'
import { useApp } from '../store'
import { BlockBtn, CARD, Field, PixelCard, ScreenHeader, SubTitle, TxtBtn } from '../ui'
import { CATEGORIAS, type CategoriaLista, contagem, diasPara, type ItemLista, type Lista, listaAberta, moveItem, nomeCategoria, novaLista, novoItem, PRAZOS, textoPrazo } from '../listas'
import { dateKey } from '../lib'

/* ============================================================
   ~/listas — estilo listography (ver src/listas.ts):
   o mural com os quadradinhos de cada lista, separados por assunto, e a lista aberta, numerada
   ============================================================ */

export function ListasScreen() {
  const app = useApp()
  const [aberta, setAberta] = useState<string | null>(null)
  const lista = app.listas.find((l) => l.id === aberta) ?? null
  return (
    <div className="space-y-4">
      <ScreenHeader path={lista ? `~/listas/${lista.titulo}` : '~/listas'} onBack={lista ? () => setAberta(null) : app.voltar} />
      {lista ? <ListaAberta lista={lista} onFechar={() => setAberta(null)} /> : <Mural onAbrir={setAberta} />}
    </div>
  )
}

/* ---------------- mural ---------------- */

function Mural({ onAbrir }: { onAbrir: (id: string) => void }) {
  const app = useApp()
  const [criando, setCriando] = useState(false)
  const [filtro, setFiltro] = useState<CategoriaLista | 'todas'>('todas')
  const ordem = [...app.listas].sort((a, b) => Number(!!b.fixa) - Number(!!a.fixa) || b.mexida.localeCompare(a.mexida))
  const usadas = CATEGORIAS.filter((c) => app.listas.some((l) => l.cat === c.id))
  const mostra = filtro === 'todas' ? ordem : ordem.filter((l) => l.cat === filtro)
  return (
    <>
      <PixelCard
        title="listas"
        help="listas do jeito do listography: um título e as coisas escritas embaixo, numeradas. livros que leu, lugares que quer conhecer, músicas que lembram alguém... cada lista fica num assunto. dentro dela dá pra separar em seções e, se quiser, ligar uma caixinha pra marcar cada item."
      >
        {criando ? <NovaLista onCriar={(id) => (setCriando(false), onAbrir(id))} onCancelar={() => setCriando(false)} /> : <BlockBtn onClick={() => setCriando(true)}>[ + nova lista ]</BlockBtn>}
      </PixelCard>

      {usadas.length > 1 && (
        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
          {[{ id: 'todas' as const, nome: 'todas' }, ...usadas].map((c) => {
            const on = filtro === c.id
            const n = c.id === 'todas' ? app.listas.length : app.listas.filter((l) => l.cat === c.id).length
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => setFiltro(c.id)}
                className={`shrink-0 px-2 py-1 text-[11px] font-bold ${on ? 'cantos bg-forte text-white' : 'moldura bg-campo active:bg-claro'}`}
              >
                {c.nome} · {n}
              </button>
            )
          })}
        </div>
      )}

      {app.listas.length === 0 && <p className="px-1 text-xs text-tinta-suave">// nenhuma lista ainda. toque em [ + nova lista ] e escolha um assunto.</p>}

      <div className="grid grid-cols-2 gap-3">
        {mostra.map((l) => (
          <Quadrinho key={l.id} l={l} onAbrir={() => onAbrir(l.id)} />
        ))}
      </div>
    </>
  )
}

/** um quadradinho do mural: título, (subtítulo) e as primeiras linhas */
function Quadrinho({ l, onAbrir }: { l: Lista; onAbrir: () => void }) {
  const linhas = l.itens.slice(0, 5)
  const resto = l.itens.length - linhas.length
  let n = 0
  return (
    <button type="button" onClick={onAbrir} className={`${CARD} flex min-h-[120px] flex-col p-2.5 text-left active:bg-claro`}>
      <span className="block text-sm font-bold leading-tight">
        {l.fixa ? '📌 ' : ''}
        {l.titulo}
      </span>
      {l.sub && <span className="mt-0.5 block text-[10px] leading-tight text-tinta-suave">({l.sub})</span>}
      <span className="mt-1.5 block flex-1 space-y-0.5 text-[11px] leading-snug">
        {linhas.map((x) => {
          if (x.secao) n = 0
          else n++
          return (
            <span key={x.id} className={`block truncate ${x.secao ? 'font-bold' : ''} ${l.check && x.feito ? 'line-through opacity-60' : ''}`}>
              {x.secao ? x.texto : `${n}. ${x.texto}`}
            </span>
          )
        })}
        {l.itens.length === 0 && <span className="block text-tinta-clara">// vazia</span>}
        {resto > 0 && <span className="block text-tinta-suave">+ {resto}</span>}
      </span>
      <span className="mt-1.5 flex justify-between gap-1 border-t border-dashed border-linha/60 pt-1 text-[10px] text-tinta-suave">
        <span className="min-w-0 truncate">{nomeCategoria(l.cat)}</span>
        {l.prazo && listaAberta(l) && <PrazoTxt prazo={l.prazo} curto />}
      </span>
    </button>
  )
}

/** quanto falta pro prazo (em destaque quando está perto ou passou) */
function PrazoTxt({ prazo, curto }: { prazo: string; curto?: boolean }) {
  const app = useApp()
  const n = diasPara(prazo, app.today)
  const txt = curto ? (n < 0 ? 'prazo passou' : n === 0 ? 'prazo hoje' : n === 1 ? 'prazo amanhã' : `${n} dias`) : textoPrazo(prazo, app.today)
  return <span className={`shrink-0 ${n <= 2 ? 'font-bold text-forte' : ''}`}>{txt}</span>
}

/** lista nova: escolhe o assunto, depois uma ideia de título ou escreve o seu */
function NovaLista({ onCriar, onCancelar }: { onCriar: (id: string) => void; onCancelar: () => void }) {
  const app = useApp()
  const [cat, setCat] = useState<CategoriaLista | null>(null)
  const [titulo, setTitulo] = useState('')
  const cria = (t: string) => {
    if (!cat) return
    if (!t.trim()) return app.log('[ !! ] escreva o título da lista')
    const nova = novaLista(t, cat, app.now)
    app.setListas((ls) => [nova, ...ls])
    onCriar(nova.id)
  }
  const c = CATEGORIAS.find((x) => x.id === cat)
  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1.5 text-xs font-bold">sobre o quê?</p>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIAS.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={cat === x.id}
              onClick={() => setCat(x.id)}
              className={`px-2 py-1 text-xs font-bold ${cat === x.id ? 'cantos bg-forte text-white' : 'moldura bg-campo active:bg-claro'}`}
            >
              {x.nome}
            </button>
          ))}
        </div>
      </div>
      {c && (
        <>
          {c.ideias().length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-bold">ideias (toque pra criar)</p>
              <div className="space-y-1">
                {c.ideias().map((t) => (
                  <button key={t} type="button" onClick={() => cria(t)} className="block w-full moldura bg-claro px-2 py-1.5 text-left text-xs active:bg-campo">
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <Field value={titulo} onChange={(e) => setTitulo(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && cria(titulo)} placeholder="ou escreva o título" className="min-w-0 flex-1" />
            <TxtBtn onClick={() => cria(titulo)}>criar</TxtBtn>
          </div>
        </>
      )}
      <TxtBtn onClick={onCancelar}>cancelar</TxtBtn>
    </div>
  )
}

/* ---------------- lista aberta ---------------- */

function ListaAberta({ lista, onFechar }: { lista: Lista; onFechar: () => void }) {
  const app = useApp()
  const [editando, setEditando] = useState(false)
  const [apagar, setApagar] = useState(false)
  const muda = (f: (l: Lista) => Lista) => app.setListas((ls) => ls.map((l) => (l.id === lista.id ? { ...f(l), mexida: dateKey(app.now) } : l)))
  const mudaItens = (f: (xs: ItemLista[]) => ItemLista[]) => muda((l) => ({ ...l, itens: f(l.itens) }))
  const mudaItem = (id: string, f: (x: ItemLista) => ItemLista | null) => mudaItens((xs) => xs.flatMap((x) => (x.id === id ? (f(x) ?? []) : [x])))
  const ct = contagem(lista.itens)
  let n = 0
  return (
    <>
      <PixelCard title={lista.titulo} action={<TxtBtn onClick={() => setEditando((e) => !e)}>{editando ? 'pronto' : 'editar'}</TxtBtn>} bodyClass="px-4 py-3">
        {editando ? (
          <div className="mb-3 space-y-2">
            <Field value={lista.titulo} onChange={(e) => muda((l) => ({ ...l, titulo: e.target.value }))} placeholder="título" />
            <Field value={lista.sub ?? ''} onChange={(e) => muda((l) => ({ ...l, sub: e.target.value || undefined }))} placeholder="(subtítulo, opcional)" />
          </div>
        ) : (
          lista.sub && <p className="mb-2 text-xs text-tinta-suave">({lista.sub})</p>
        )}
        {lista.prazo && (
          <p className="mb-2 text-xs">
            até <b>{lista.prazo.split('-').reverse().join('/')}</b> · <PrazoTxt prazo={lista.prazo} />
          </p>
        )}

        {lista.itens.length === 0 && <p className="py-1 text-xs text-tinta-clara">// escreva o primeiro item aqui embaixo</p>}
        <ul className="space-y-1">
          {lista.itens.map((x, i) => {
            if (x.secao) n = 0
            else n++
            return (
              <Linha
                key={x.id}
                x={x}
                num={n}
                check={!!lista.check}
                editando={editando}
                primeiro={i === 0}
                ultimo={i === lista.itens.length - 1}
                muda={(f) => mudaItem(x.id, f)}
                move={(d) => mudaItens((xs) => moveItem(xs, x.id, d))}
              />
            )
          })}
        </ul>
        <NovoItem onAdd={(t, secao) => mudaItens((xs) => [...xs, novoItem(t, secao)])} />
        {lista.check && ct.total > 0 && (
          <p className="mt-2 text-[11px] text-tinta-suave">
            {ct.feitos} de {ct.total} marcados
          </p>
        )}
      </PixelCard>

      <PixelCard title="opções" bodyClass="px-4 py-3 space-y-3">
        <div>
          <SubTitle>assunto</SubTitle>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIAS.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={lista.cat === c.id}
                onClick={() => muda((l) => ({ ...l, cat: c.id }))}
                className={`px-2 py-1 text-[11px] font-bold ${lista.cat === c.id ? 'cantos bg-forte text-white' : 'moldura bg-campo active:bg-claro'}`}
              >
                {c.nome}
              </button>
            ))}
          </div>
        </div>
        <div>
          <SubTitle>prazo</SubTitle>
          <p className="mb-1.5 text-[11px] text-tinta-suave">com prazo, o app lembra (nos lembretes e por notificação) 1 semana, 3 dias, 1 dia antes e no dia.</p>
          <div className="flex flex-wrap gap-1.5">
            {PRAZOS.map((pz) => {
              const on = (pz.data(app.now) ?? '') === (lista.prazo ?? '')
              return (
                <button
                  key={pz.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => muda((l) => ({ ...l, prazo: pz.data(app.now) }))}
                  className={`px-2 py-1 text-[11px] font-bold ${on ? 'cantos bg-forte text-white' : 'moldura bg-campo active:bg-claro'}`}
                >
                  {pz.label}
                </button>
              )
            })}
          </div>
          <label className="mt-2 flex items-center gap-2 text-xs">
            <span>ou uma data:</span>
            <Field type="date" className="w-[160px]" value={lista.prazo ?? ''} onChange={(e) => muda((l) => ({ ...l, prazo: e.target.value || undefined }))} />
          </label>
        </div>
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 text-xs">
            <b>caixinha pra marcar</b>
            <span className="block text-tinta-suave">bom pra metas, coisas pra ver ou pra visitar</span>
          </p>
          <TxtBtn active={!!lista.check} onClick={() => muda((l) => ({ ...l, check: !l.check || undefined }))}>
            {lista.check ? 'ligada' : 'ligar'}
          </TxtBtn>
        </div>
        <div className="flex flex-wrap gap-3">
          <TxtBtn onClick={() => muda((l) => ({ ...l, fixa: !l.fixa || undefined }))}>{lista.fixa ? 'desafixar' : 'fixar no topo'}</TxtBtn>
          {!apagar ? (
            <TxtBtn danger onClick={() => setApagar(true)}>
              apagar lista
            </TxtBtn>
          ) : (
            <>
              <TxtBtn
                danger
                onClick={() => {
                  const antes = app.listas
                  app.setListas((ls) => ls.filter((l) => l.id !== lista.id))
                  app.log(`[ ok ] "${lista.titulo}" apagada`, () => app.setListas(() => antes))
                  onFechar()
                }}
              >
                apagar mesmo
              </TxtBtn>
              <TxtBtn onClick={() => setApagar(false)}>não</TxtBtn>
            </>
          )}
        </div>
      </PixelCard>
    </>
  )
}

/** uma linha: número (ou caixinha) + texto. toque no texto pra mudar. editando: subir, descer e tirar */
function Linha({ x, num, check, editando, primeiro, ultimo, muda, move }: {
  x: ItemLista
  num: number
  check: boolean
  editando: boolean
  primeiro: boolean
  ultimo: boolean
  muda: (f: (y: ItemLista) => ItemLista | null) => void
  move: (d: -1 | 1) => void
}) {
  const [texto, setTexto] = useState<string | null>(null)
  return (
    <li className={`flex min-h-[32px] items-center gap-2 ${x.secao ? 'mt-2 border-b-2 border-dashed border-linha/60' : ''}`}>
      {!x.secao &&
        (check ? (
          <button
            type="button"
            onClick={() => muda((y) => ({ ...y, feito: !y.feito || undefined }))}
            aria-label={x.feito ? 'desmarcar' : 'marcar'}
            className={`flex h-6 w-6 shrink-0 items-center justify-center text-xs font-bold ${x.feito ? 'cantos bg-forte text-white' : 'moldura bg-campo'}`}
          >
            {x.feito ? '✓' : ''}
          </button>
        ) : (
          <span className="w-6 shrink-0 text-right text-xs font-bold tabular-nums text-tinta-suave">{num}.</span>
        ))}
      <div className="min-w-0 flex-1">
        {texto !== null ? (
          <Field
            autoFocus
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onBlur={() => {
              if (texto.trim()) muda((y) => ({ ...y, texto: texto.trim() }))
              setTexto(null)
            }}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          />
        ) : (
          <button
            type="button"
            onClick={() => setTexto(x.texto)}
            className={`block w-full text-left ${x.secao ? 'text-sm font-bold' : 'text-sm'} ${check && x.feito ? 'line-through opacity-60' : ''}`}
          >
            {x.texto}
          </button>
        )}
      </div>
      {editando && (
        <span className="flex shrink-0 items-center gap-0.5">
          <TxtBtn disabled={primeiro} onClick={() => move(-1)} title="subir">
            ↑
          </TxtBtn>
          <TxtBtn disabled={ultimo} onClick={() => move(1)} title="descer">
            ↓
          </TxtBtn>
          <TxtBtn danger onClick={() => muda(() => null)} title="tirar">
            x
          </TxtBtn>
        </span>
      )}
    </li>
  )
}

/** campo de escrever: enter põe na lista. com texto, dá pra pôr como título de seção */
function NovoItem({ onAdd }: { onAdd: (texto: string, secao?: boolean) => void }) {
  const [t, setT] = useState('')
  const add = (secao?: boolean) => {
    if (!t.trim()) return
    onAdd(t.trim(), secao)
    setT('')
  }
  return (
    <div className="mt-2 flex items-center gap-1.5">
      <Field value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} placeholder="+ escrever item" className="min-w-0 flex-1" />
      <TxtBtn onClick={() => add()}>+</TxtBtn>
      {t.trim() && <TxtBtn onClick={() => add(true)}>+ seção</TxtBtn>}
    </div>
  )
}
