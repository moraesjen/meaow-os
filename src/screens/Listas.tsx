import { useState } from 'react'
import { useApp } from '../store'
import { BlockBtn, Field, HpBar, PixelCard, ScreenHeader, SubTitle, TxtBtn } from '../ui'
import {
  type EstadoItem,
  type ItemLista,
  type Lista,
  MODELOS,
  mudaItem,
  NOMES_TIPO,
  novaLista,
  PRAZOS,
  progresso,
  proximoEstado,
  textoPrazo,
  diasPara,
} from '../listas'
import { dateKey, uid } from '../lib'

/* ============================================================
   ~/listas — listas livres estilo listography (ver src/listas.ts)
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

/** todas as listas, como os quadrinhos do listography */
function Mural({ onAbrir }: { onAbrir: (id: string) => void }) {
  const app = useApp()
  const [criando, setCriando] = useState(false)
  const ordem = [...app.listas].sort((a, b) => Number(!!b.fixa) - Number(!!a.fixa) || b.mexida.localeCompare(a.mexida))
  return (
    <>
      <PixelCard
        title="listas"
        help="listas livres pra se organizar: o que está assistindo, jogando e lendo, coleções (filmes pra ver), metas do mês com prazo, desafios com contador e os seus favoritos. toque na caixinha do item: [ ] aberto → ✓ concluído → riscado (largado) → aberto de novo."
      >
        {!criando ? (
          <BlockBtn onClick={() => setCriando(true)}>[ + nova lista ]</BlockBtn>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {MODELOS.map((m) => (
              <button
                key={m.titulo}
                type="button"
                onClick={() => {
                  const nova = novaLista(m, app.now)
                  app.setListas((ls) => [nova, ...ls])
                  setCriando(false)
                  onAbrir(nova.id)
                }}
                className="moldura bg-campo p-2 text-left active:bg-claro"
              >
                <span className="block text-xs font-bold">{m.titulo}</span>
                <span className="block text-[10px] leading-tight text-tinta-suave">{m.dica}</span>
              </button>
            ))}
            <TxtBtn className="col-span-2" onClick={() => setCriando(false)}>
              cancelar
            </TxtBtn>
          </div>
        )}
      </PixelCard>

      {ordem.length === 0 && <p className="px-1 text-xs text-tinta-suave">nenhuma lista ainda. comece por um modelo aí em cima.</p>}

      {ordem.map((l) => {
        const p = progresso(l.itens)
        return (
          <button key={l.id} type="button" onClick={() => onAbrir(l.id)} className="block w-full text-left">
            <PixelCard
              title={
                <span>
                  {l.fixa ? '📌 ' : ''}
                  {l.titulo}
                </span>
              }
              bodyClass="px-4 py-3"
            >
              {l.sub && <p className="text-xs text-tinta-suave">({l.sub})</p>}
              <Resumo l={l} />
              {p.total > 0 && (
                <div className="mt-2 flex items-center gap-2 text-[11px]">
                  <HpBar value={p.feitos} max={p.total} />
                  <span className="shrink-0 font-bold">
                    {p.feitos}/{p.total}
                  </span>
                </div>
              )}
              <p className="mt-1 flex justify-between text-[10px] text-tinta-suave">
                <span>{NOMES_TIPO[l.tipo]}</span>
                {l.prazo && <PrazoTxt prazo={l.prazo} />}
              </p>
            </PixelCard>
          </button>
        )
      })}
    </>
  )
}

/** as primeiras linhas da lista, pra reconhecer no mural */
function Resumo({ l }: { l: Lista }) {
  const linhas = l.itens.flatMap((x) => (x.filhos ? [x, ...x.filhos.slice(0, 2)] : [x])).slice(0, 4)
  if (!linhas.length) return null
  return (
    <ul className="mt-1.5 space-y-0.5 text-xs">
      {linhas.map((x) => (
        <li key={x.id} className={`truncate ${x.filhos ? 'font-bold' : 'pl-3'} ${x.estado === 'largado' ? 'line-through opacity-60' : ''}`}>
          {!x.filhos && (x.estado === 'feito' ? '✓ ' : '· ')}
          {x.texto}
        </li>
      ))}
    </ul>
  )
}

function PrazoTxt({ prazo }: { prazo: string }) {
  const app = useApp()
  const n = diasPara(prazo, app.now)
  return <span className={n <= 2 ? 'font-bold text-forte' : ''}>{textoPrazo(prazo, app.now)}</span>
}

function ListaAberta({ lista, onFechar }: { lista: Lista; onFechar: () => void }) {
  const app = useApp()
  const [editando, setEditando] = useState(false)
  const [apagar, setApagar] = useState(false)
  const muda = (f: (l: Lista) => Lista) => app.setListas((ls) => ls.map((l) => (l.id === lista.id ? { ...f(l), mexida: dateKey(app.now) } : l)))
  const mudaItens = (f: (xs: ItemLista[]) => ItemLista[]) => muda((l) => ({ ...l, itens: f(l.itens) }))
  const p = progresso(lista.itens)
  const favoritos = lista.tipo === 'favoritos'
  return (
    <>
      <PixelCard
        title={lista.titulo}
        action={<TxtBtn onClick={() => setEditando((e) => !e)}>{editando ? 'pronto' : 'editar'}</TxtBtn>}
        bodyClass="px-4 py-3"
      >
        {editando && (
          <div className="mb-3 space-y-2">
            <Field value={lista.titulo} onChange={(e) => muda((l) => ({ ...l, titulo: e.target.value }))} placeholder="título" />
            <Field value={lista.sub ?? ''} onChange={(e) => muda((l) => ({ ...l, sub: e.target.value || undefined }))} placeholder="subtítulo (opcional)" />
          </div>
        )}
        {!editando && lista.sub && <p className="mb-2 text-xs text-tinta-suave">({lista.sub})</p>}

        {p.total > 0 && !favoritos && (
          <div className="mb-3 flex items-center gap-2 text-[11px]">
            <HpBar value={p.feitos} max={p.total} />
            <span className="shrink-0 font-bold">
              {p.feitos}/{p.total} feitos
            </span>
          </div>
        )}

        <Itens itens={lista.itens} nivel={0} editando={editando} favoritos={favoritos} mudaItens={mudaItens} />
        <NovoItem placeholder={favoritos ? '+ nova categoria (ex: animes)' : '+ novo item'} onAdd={(t, grupo) => mudaItens((xs) => [...xs, novoItem(t, grupo || favoritos)])} podeGrupo={!favoritos} />

        {!favoritos && <p className="mt-3 text-[10px] text-tinta-suave">✓ concluído // riscado: largado. toque na caixinha pra trocar.</p>}
      </PixelCard>

      {lista.tipo !== 'favoritos' && (
        <PixelCard title="prazo" bodyClass="px-4 py-3">
          {lista.prazo && (
            <p className="mb-2 text-xs">
              até <b>{lista.prazo.split('-').reverse().join('/')}</b> · <PrazoTxt prazo={lista.prazo} />
            </p>
          )}
          <div className="flex flex-wrap gap-1.5">
            {PRAZOS.map((pz) => (
              <button
                key={pz.id}
                type="button"
                onClick={() => muda((l) => ({ ...l, prazo: pz.data(app.now) }))}
                className={`px-2 py-1 text-[11px] font-bold ${(pz.data(app.now) ?? '') === (lista.prazo ?? '') ? 'cantos bg-forte text-white' : 'moldura bg-campo active:bg-claro'}`}
              >
                {pz.label}
              </button>
            ))}
          </div>
          <label className="mt-2 flex items-center gap-2 text-xs">
            <span>ou uma data:</span>
            <Field type="date" className="w-[150px]" value={lista.prazo ?? ''} onChange={(e) => muda((l) => ({ ...l, prazo: e.target.value || undefined }))} />
          </label>
        </PixelCard>
      )}

      <div className="flex flex-wrap gap-3 px-1">
        <TxtBtn onClick={() => muda((l) => ({ ...l, fixa: !l.fixa }))}>{lista.fixa ? 'desafixar' : 'fixar no topo'}</TxtBtn>
        {!apagar ? (
          <TxtBtn danger onClick={() => setApagar(true)}>
            apagar lista
          </TxtBtn>
        ) : (
          <>
            <TxtBtn
              danger
              onClick={() => {
                app.setListas((ls) => ls.filter((l) => l.id !== lista.id))
                onFechar()
              }}
            >
              apagar mesmo
            </TxtBtn>
            <TxtBtn onClick={() => setApagar(false)}>não</TxtBtn>
          </>
        )}
      </div>
    </>
  )
}

const novoItem = (texto: string, grupo = false): ItemLista => ({ id: uid(), texto, estado: 'aberto', ...(grupo ? { filhos: [] } : {}) })

/** caixinha: [ ] aberto, [✓] feito, [—] largado */
function Caixa({ estado, onClick }: { estado: EstadoItem; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={estado === 'feito' ? 'concluído' : estado === 'largado' ? 'largado' : 'aberto'}
      className={`flex h-6 w-6 shrink-0 items-center justify-center text-xs font-bold ${estado === 'feito' ? 'cantos bg-forte text-white' : 'moldura bg-campo'}`}
    >
      {estado === 'feito' ? '✓' : estado === 'largado' ? '—' : ''}
    </button>
  )
}

function Itens({ itens, nivel, editando, favoritos, mudaItens }: { itens: ItemLista[]; nivel: number; editando: boolean; favoritos: boolean; mudaItens: (f: (xs: ItemLista[]) => ItemLista[]) => void }) {
  return (
    <ul className={nivel ? 'mt-1 space-y-1 border-l-2 border-dashed border-linha pl-3' : 'space-y-1.5'}>
      {itens.map((x) => (
        <Linha key={x.id} x={x} nivel={nivel} editando={editando} favoritos={favoritos} mudaItens={mudaItens} />
      ))}
    </ul>
  )
}

function Linha({ x, nivel, editando, favoritos, mudaItens }: { x: ItemLista; nivel: number; editando: boolean; favoritos: boolean; mudaItens: (f: (xs: ItemLista[]) => ItemLista[]) => void }) {
  const muda = (f: (y: ItemLista) => ItemLista | null) => mudaItens((xs) => mudaItem(xs, x.id, f))
  const [texto, setTexto] = useState<string | null>(null)
  const [meta, setMeta] = useState('')
  const grupo = !!x.filhos
  // favoritos: as categorias viram títulos e o que tem dentro vira etiquetinha
  if (favoritos && grupo)
    return (
      <li>
        <SubTitle>{x.texto}</SubTitle>
        <div className="flex flex-wrap gap-1.5">
          {x.filhos!.map((f) => (
            <span key={f.id} className="moldura flex items-center gap-1 bg-campo px-2 py-1 text-xs font-bold">
              ♥ {f.texto}
              {editando && (
                <button type="button" aria-label="tirar" className="ml-1 text-tinta-suave" onClick={() => muda((g) => ({ ...g, filhos: g.filhos!.filter((y) => y.id !== f.id) }))}>
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
        <NovoItem placeholder={`+ ${x.texto}`} onAdd={(t) => muda((g) => ({ ...g, filhos: [...g.filhos!, novoItem(t)] }))} />
        {editando && (
          <TxtBtn danger className="mt-1" onClick={() => muda(() => null)}>
            apagar "{x.texto}"
          </TxtBtn>
        )}
      </li>
    )
  return (
    <li>
      <div className="flex items-start gap-2">
        {!grupo && <Caixa estado={x.estado} onClick={() => muda((y) => ({ ...y, estado: proximoEstado(y.estado) }))} />}
        <div className="min-w-0 flex-1 pt-0.5">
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
              className={`block w-full text-left text-sm ${grupo ? 'font-bold' : ''} ${x.estado === 'largado' ? 'line-through opacity-60' : ''}`}
            >
              {x.texto}
              {grupo && ':'}
            </button>
          )}
          {x.conta && (
            <div className="mt-1 flex items-center gap-2 text-[11px]">
              <HpBar value={x.conta.feito} max={x.conta.meta} />
              <span className="shrink-0 font-bold">
                {x.conta.feito}/{x.conta.meta}
              </span>
              <TxtBtn onClick={() => muda((y) => ({ ...y, conta: { ...y.conta!, feito: y.conta!.feito + 1 }, estado: y.conta!.feito + 1 >= y.conta!.meta ? 'feito' : y.estado }))}>+1</TxtBtn>
              {x.conta.feito > 0 && <TxtBtn onClick={() => muda((y) => ({ ...y, conta: { ...y.conta!, feito: y.conta!.feito - 1 } }))}>-1</TxtBtn>}
            </div>
          )}
        </div>
      </div>
      {editando && (
        <div className="ml-8 mt-1 flex flex-wrap items-center gap-2 text-[11px]">
          {!grupo && !x.conta && (
            <span className="flex items-center gap-1">
              contador:
              <Field type="number" inputMode="numeric" className="w-[60px]" placeholder="10" value={meta} onChange={(e) => setMeta(e.target.value)} />
              <TxtBtn onClick={() => Number(meta) > 0 && muda((y) => ({ ...y, conta: { feito: 0, meta: Number(meta) } }))}>ok</TxtBtn>
            </span>
          )}
          {x.conta && <TxtBtn onClick={() => muda((y) => ({ ...y, conta: undefined }))}>tirar contador</TxtBtn>}
          <TxtBtn danger onClick={() => muda(() => null)}>
            apagar
          </TxtBtn>
        </div>
      )}
      {grupo && (
        <>
          <Itens itens={x.filhos!} nivel={nivel + 1} editando={editando} favoritos={favoritos} mudaItens={mudaItens} />
          <div className="pl-3">
            <NovoItem placeholder={`+ em ${x.texto}`} onAdd={(t) => muda((g) => ({ ...g, filhos: [...g.filhos!, novoItem(t)] }))} />
          </div>
        </>
      )}
    </li>
  )
}

/** campo de adicionar: enter adiciona. podeGrupo: dá pra criar um grupo (tipo "assistindo:") */
function NovoItem({ placeholder, onAdd, podeGrupo }: { placeholder: string; onAdd: (texto: string, grupo?: boolean) => void; podeGrupo?: boolean }) {
  const [t, setT] = useState('')
  const add = (grupo?: boolean) => {
    if (!t.trim()) return
    onAdd(t.trim(), grupo)
    setT('')
  }
  return (
    <div className="mt-2 flex items-center gap-1.5">
      <Field value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} placeholder={placeholder} className="min-w-0 flex-1" />
      <TxtBtn onClick={() => add()}>+</TxtBtn>
      {podeGrupo && t.trim() && <TxtBtn onClick={() => add(true)}>+ grupo</TxtBtn>}
    </div>
  )
}
