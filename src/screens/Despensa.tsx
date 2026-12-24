import { useMemo, useState } from 'react'
import type { EstadoItem, Lugar, PantryItem, ShopItem } from '../types'
import { addEntry, removeEntry } from '../finance'
import { brl, shortDate, uid } from '../lib'
import { BlockBtn, Check, ConfirmDelete, Field, Labeled, PixelCard, ScreenHeader, Segmented, Tag, TxtBtn } from '../ui'
import { useApp } from '../store'
import { TarefasCasaTab } from './TarefasCasa'
import {
  adivinhaLugar,
  CASA_LUGARES,
  casaAba,
  casaData,
  casaDias,
  casaQuando,
  compraItem,
  duracaoItem,
  ESTADOS_ITEM,
  fimPrevisto,
  lugarLabel,
  marcaEstado,
  mesmoNome,
  naLista,
  poeNaLista,
  sugestoesMercado,
} from '../casa'
import type { Sugestao } from '../casa'
import { CasaChips, CasaLista, CasaSugestoes } from './Casa'

/* ============================================================
   ~/despensa — o que tem em casa (geladeira, despensa, limpeza...) e a lista do mercado.
   o app aprende quanto cada coisa dura e sugere o que comprar
   ============================================================ */

type DespAba = 'lista' | 'casa'

/** tem / pouco / acabou: um toque muda */
function DespEstado({ value, onChange, nome }: { value: EstadoItem; onChange: (v: EstadoItem) => void; nome: string }) {
  return (
    <div className="flex shrink-0 moldura bg-campo" role="radiogroup" aria-label={`${nome}: como está`}>
      {ESTADOS_ITEM.map((e, i) => {
        const on = value === e.id
        const cor = !on ? 'text-tinta-suave' : e.id === 'tem' ? 'bg-destaque' : e.id === 'acabando' ? 'bg-salmao/50' : 'bg-salmao'
        return (
          <button
            key={e.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(e.id)}
            className={`min-h-[44px] px-2 text-[11px] font-bold ${i > 0 ? 'border-l-2 border-linha' : ''} ${cor}`}
          >
            {e.label}
          </button>
        )
      })}
    </div>
  )
}

/** um item de casa: nome + como está. tocar no nome abre a edição ali mesmo */
function DespItemRow({ it, onOpen }: { it: PantryItem; onOpen: () => void }) {
  const app = useApp()
  const marcar = (estado: EstadoItem) => {
    if (estado === it.estado) return
    const prev = app.despensa
    const praLista = estado === 'acabou' && !naLista(prev.lista, it.id, it.nome)
    const next = {
      ...prev,
      itens: prev.itens.map((x) => (x.id === it.id ? marcaEstado(x, estado, app.today) : x)),
      lista: praLista ? poeNaLista(prev.lista, it.nome, it.id, it.qtd) : prev.lista,
    }
    app.setDespensa(next)
    if (estado === 'acabou') app.log(`[ ok ] ${it.nome} acabou${praLista ? ' e entrou na lista' : ''}`, () => app.setDespensa((cur) => (cur === next ? prev : cur)))
  }
  const fim = fimPrevisto(it)
  const ultAcabou = [...it.acabou].sort().pop()
  const ultCompra = [...it.compras].sort().pop()
  const info =
    it.estado === 'acabou' && ultAcabou
      ? `acabou ${casaQuando(casaDias(app.today, ultAcabou))}`
      : fim
        ? fim < app.today
          ? `já deve estar no fim (~${shortDate(fim)})`
          : `deve acabar ~${shortDate(fim)}`
        : ultCompra
          ? `comprado em ${shortDate(ultCompra)}`
          : (it.qtd ?? '')
  const naL = naLista(app.despensa.lista, it.id, it.nome)
  return (
    <div className="flex items-center gap-2 border-b-2 border-dashed border-linha py-1 last:border-b-0">
      <button type="button" onClick={onOpen} className="min-h-[44px] min-w-0 flex-1 text-left">
        <span className="block truncate text-sm font-bold">{it.nome}</span>
        <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-1 text-[11px] text-tinta-suave">
          {it.sempre && <Tag>sempre</Tag>}
          {naL && <Tag tone="neon">na lista</Tag>}
          {info && <span className="truncate">{info}</span>}
        </span>
      </button>
      <DespEstado value={it.estado} onChange={marcar} nome={it.nome} />
    </div>
  )
}

/** edição de um item: nome, onde fica, quanto compra, "sempre compro" e o que o app já aprendeu dele */
function DespItemEditor({ it, onClose }: { it: PantryItem; onClose: () => void }) {
  const app = useApp()
  const [nomeAntes] = useState(it.nome)
  const patch = (p: Partial<PantryItem>) => app.setDespensa((d) => ({ ...d, itens: d.itens.map((x) => (x.id === it.id ? { ...x, ...p } : x)) }))
  const pronto = () => {
    if (!it.nome.trim()) patch({ nome: nomeAntes })
    onClose()
  }
  const remover = () => {
    const prev = app.despensa
    const next = { ...prev, itens: prev.itens.filter((x) => x.id !== it.id), dispensadas: prev.dispensadas.filter((x) => x !== it.id) }
    app.setDespensa(next)
    app.log(`[ ok ] "${it.nome}" apagado`, () => app.setDespensa((cur) => (cur === next ? prev : cur)))
  }
  const dur = duracaoItem(it)
  const fim = fimPrevisto(it)
  const ultima = [...it.compras].sort().pop()
  const naL = naLista(app.despensa.lista, it.id, it.nome)
  return (
    <section className="-mx-4 space-y-3 border-b-2 border-dashed border-linha bg-claro px-4 py-3">
      <Labeled label="nome">
        <Field value={it.nome} onChange={(e) => patch({ nome: e.target.value })} />
      </Labeled>
      <Labeled label="onde fica">
        <CasaChips options={CASA_LUGARES} value={it.lugar} onChange={(lugar) => patch({ lugar })} />
      </Labeled>
      <Labeled label="quanto costuma comprar (opcional)">
        <Field value={it.qtd ?? ''} placeholder="ex: 2 pacotes, 1 kg" onChange={(e) => patch({ qtd: e.target.value })} />
      </Labeled>
      <Check checked={!!it.sempre} onToggle={() => patch({ sempre: !it.sempre })} label="sempre compro (entra em toda ida)" />
      <div className="space-y-0.5 text-xs leading-relaxed text-tinta-suave">
        {ultima && <p>última compra: {casaData(ultima)}</p>}
        {dur ? (
          <p>
            {dur.base === 'acabou' ? `costuma durar ~${dur.dias} dias` : `você compra a cada ~${dur.dias} dias`} (aprendido de {dur.vezes} {dur.vezes === 1 ? 'vez' : 'vezes'})
          </p>
        ) : (
          <p>// ainda aprendendo quanto dura: marque [acabou] quando acabar e feche as compras pela lista</p>
        )}
        {fim && <p>deve acabar ~{casaData(fim)}</p>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-linha pt-2">
        <ConfirmDelete label="apagar" onConfirm={remover} />
        <div className="flex flex-wrap gap-1">
          {!naL && (
            <TxtBtn
              onClick={() => {
                app.setDespensa((d) => ({ ...d, lista: poeNaLista(d.lista, it.nome, it.id, it.qtd) }))
                app.log(`[ ok ] "${it.nome}" na lista do mercado`)
              }}
            >
              + lista
            </TxtBtn>
          )}
          <TxtBtn active onClick={pronto}>
            pronto
          </TxtBtn>
        </div>
      </div>
    </section>
  )
}

/** guardar um item novo: o lugar vem por palpite pelo nome (leite = geladeira), dá pra trocar antes de pôr */
function DespAdd() {
  const app = useApp()
  const [nome, setNome] = useState('')
  const [lugar, setLugar] = useState<Lugar | null>(null)
  const palpite: Lugar = lugar ?? (nome.trim() ? adivinhaLugar(nome) : 'despensa')
  const add = () => {
    const n = nome.trim()
    if (!n) return
    if (app.despensa.itens.some((i) => mesmoNome(i.nome, n))) return app.log(`[ !! ] "${n}" já está na lista de casa`)
    const it: PantryItem = { id: uid(), nome: n, lugar: palpite, estado: 'tem', compras: [], acabou: [] }
    app.setDespensa((d) => ({ ...d, itens: [...d.itens, it] }))
    setNome('')
    setLugar(null)
    app.log(`[ ok ] "${n}" guardado em ${lugarLabel(palpite)}`)
  }
  return (
    <PixelCard
      title="guardar item"
      help="escreva o que tem em casa. o lugar vem sozinho pelo nome (leite vai pra geladeira, detergente pra limpeza); toque noutro se não for. depois é só ir marcando tem, pouco ou acabou."
    >
      <div className="flex gap-2">
        <Field value={nome} placeholder="ex: arroz, leite, detergente" aria-label="item novo" onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <BlockBtn tone="neon" onClick={add}>
          [ + ]
        </BlockBtn>
      </div>
      <div className="mt-2">
        <CasaChips options={CASA_LUGARES} value={palpite} onChange={setLugar} />
      </div>
    </PixelCard>
  )
}

/** aba "em casa": tudo separado por lugar, com o filtro do que está faltando */
function DespCasaTab() {
  const app = useApp()
  const d = app.despensa
  const [aberto, setAberto] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<'tudo' | 'faltando'>('tudo')
  const faltando = d.itens.filter((i) => i.estado !== 'tem').length
  const visiveis = filtro === 'faltando' ? d.itens.filter((i) => i.estado !== 'tem') : d.itens
  const grupos = CASA_LUGARES.map((l) => ({ ...l, itens: visiveis.filter((i) => i.lugar === l.id).sort((a, b) => a.nome.localeCompare(b.nome)) })).filter((g) => g.itens.length)
  return (
    <>
      <DespAdd />
      {d.itens.length > 0 && (
        <Segmented
          flat
          options={[
            { id: 'tudo', label: `tudo (${d.itens.length})` },
            { id: 'faltando', label: `faltando (${faltando})` },
          ]}
          value={filtro}
          onChange={setFiltro}
        />
      )}
      {d.itens.length === 0 && (
        <PixelCard title="em casa">
          <p className="text-xs leading-relaxed text-tinta-suave">// nada guardado ainda. ponha o que costuma ter em casa: quanto mais você marca o que acaba, melhor ficam as sugestões da lista.</p>
        </PixelCard>
      )}
      {d.itens.length > 0 && grupos.length === 0 && <p className="text-xs text-tinta-suave">// nada faltando em casa</p>}
      {grupos.map((g) => (
        <PixelCard
          key={g.id}
          title={g.label}
          bodyClass="px-4 py-1"
          action={<span className="text-[11px] font-bold">{g.itens.length}</span>}
          help={
            g.id === grupos[0].id
              ? 'toque em tem, pouco ou acabou. o que acaba entra sozinho na lista do mercado, e o app aprende quanto cada coisa dura. toque no nome pra editar.'
              : undefined
          }
        >
          {g.itens.map((it) => (aberto === it.id ? <DespItemEditor key={it.id} it={it} onClose={() => setAberto(null)} /> : <DespItemRow key={it.id} it={it} onOpen={() => setAberto(it.id)} />))}
        </PixelCard>
      ))}
    </>
  )
}

/** aba "lista": as sugestões (pela despensa) e a lista por seção do mercado */
function DespListaTab() {
  const app = useApp()
  const d = app.despensa
  const sugestoes = useMemo(() => sugestoesMercado(d, app.today), [d, app.today])
  const set = app.setDespensa
  const addSug = (s: Sugestao) => set((p) => ({ ...p, lista: poeNaLista(p.lista, s.nome, s.id, s.qtd) }))
  const addTodas = () => {
    set((p) => ({ ...p, lista: sugestoes.reduce((l, s) => poeNaLista(l, s.nome, s.id, s.qtd), p.lista) }))
    app.log(`[ ok ] ${sugestoes.length} sugestões na lista`)
  }
  const pular = (s: Sugestao) => {
    set((p) => ({ ...p, dispensadas: [...p.dispensadas, s.id] }))
    app.log(`[ ok ] "${s.nome}" fica pra próxima compra`, () => set((p) => ({ ...p, dispensadas: p.dispensadas.filter((x) => x !== s.id) })))
  }
  const secaoDe = (i: ShopItem) => (d.itens.find((x) => x.id === i.ref) ?? d.itens.find((x) => mesmoNome(x.nome, i.nome)))?.lugar ?? adivinhaLugar(i.nome)
  // marcou na lista = comprou: o item já vai pra despensa (dá pra desfazer pelo aviso)
  const comprouItem = (it: ShopItem) => {
    const prev = app.despensa
    const next = compraItem(prev, it.id, app.today)
    set(next)
    app.log(`[ ok ] "${it.nome}" comprado: já está em casa`, () => set((cur) => (cur === next ? prev : cur)))
  }
  // o botão de baixo só lança o gasto do mercado nas finanças
  const lancarGasto = (valor: number) => {
    if (!(valor > 0) || !app.fin.cycleStart) return
    const entry = uid()
    app.setFin((f) => addEntry(f, { id: entry, kind: 'gasto', date: app.today, desc: 'compras do mercado', categoria: 'mercado', valor }))
    app.log(`[ ok ] -${brl(valor)} em mercado`, () => app.setFin((f) => removeEntry(f, entry)))
  }
  return (
    <>
      <CasaSugestoes
        itens={sugestoes}
        onAdd={addSug}
        onAll={addTodas}
        onSkip={pular}
        help="pela despensa: o que acabou ou está acabando, o que deve acabar nos próximos 7 dias (pelo tanto que costuma durar), o que é 'sempre compro' e o que você compra muito. [ x ] tira a sugestão até a próxima compra."
      />
      <CasaLista
        titulo="lista do mercado"
        lista={d.lista}
        setLista={(fn) => set((p) => ({ ...p, lista: fn(p.lista) }))}
        secaoDe={secaoDe}
        secoes={CASA_LUGARES}
        categoria="mercado"
        placeholder="ex: café, pão, banana"
        depois='volta pra casa como "tem", com a data de hoje'
        onComprar={lancarGasto}
        onCheck={comprouItem}
        help="marque [X] o que comprou: sai da lista e já entra em 'em casa' como 'tem', com a data de hoje (o app aprende de quanto em quanto tempo você compra). [ lançar quanto gastei ] põe o valor em ./financas, se quiser."
      />
    </>
  )
}

/** ~/casa: a despensa (lista do mercado + o que tem em casa) e as tarefas da casa */
export function DespensaScreen() {
  const app = useApp()
  const [topo, setTopoRaw] = useState<'despensa' | 'tarefas'>(() => casaAba.topo)
  const setTopo = (t: 'despensa' | 'tarefas') => {
    casaAba.topo = t
    setTopoRaw(t)
  }
  const praHoje = app.tarefasCasa.tarefas.filter((t) => !t.feita && t.dia <= app.today).length
  return (
    <div className="space-y-4">
      <ScreenHeader path={topo === 'tarefas' ? '~/casa/tarefas' : '~/casa/despensa'} onBack={app.voltar} />
      <Segmented
        options={[
          { id: 'despensa', label: 'despensa' },
          { id: 'tarefas', label: praHoje ? `tarefas (${praHoje})` : 'tarefas' },
        ]}
        value={topo}
        onChange={setTopo}
      />
      {topo === 'tarefas' ? <TarefasCasaTab /> : <DespensaParte />}
    </div>
  )
}

function DespensaParte() {
  const app = useApp()
  const d = app.despensa
  const [aba, setAbaRaw] = useState<DespAba>(() => (casaAba.despensa === 'casa' ? 'casa' : 'lista'))
  const setAba = (a: DespAba) => {
    casaAba.despensa = a
    setAbaRaw(a)
  }
  const faltando = d.itens.filter((i) => i.estado !== 'tem').length
  return (
    <>
      <Segmented
        flat
        options={[
          { id: 'lista', label: d.lista.length ? `lista (${d.lista.length})` : 'lista' },
          { id: 'casa', label: faltando ? `em casa (${faltando} faltando)` : 'em casa' },
        ]}
        value={aba}
        onChange={setAba}
      />
      {aba === 'lista' ? <DespListaTab /> : <DespCasaTab />}
    </>
  )
}
