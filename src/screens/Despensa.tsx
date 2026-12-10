import { useMemo, useState } from 'react'
import type { EstadoItem, Lugar, PantryItem, ShopItem } from '../types'
import { addEntry, removeEntry } from '../finance'
import { brl, shortDate, uid } from '../lib'
import { BlockBtn, Check, ConfirmDelete, Field, Labeled, PixelCard, ScreenHeader, Segmented, Tag, TxtBtn } from '../ui'
import { useApp } from '../store'
import {
  adivinhaLugar,
  CASA_LUGARES,
  casaAba,
  casaData,
  casaDias,
  casaQuando,
  casaSoma,
  comprasMercado,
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
import { CasaChips, CasaLista, CasaNum, CasaSugestoes } from './Casa'

/* ============================================================
   ~/despensa — o que tem em casa (geladeira, despensa, limpeza...) e a lista do mercado.
   o app aprende quanto cada coisa dura e sugere o que levar na próxima ida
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

/** de quantos em quantos dias vai ao mercado e quando é a próxima ida */
function DespIda() {
  const app = useApp()
  const d = app.despensa
  const [editando, setEditando] = useState(() => !d.proxima)
  const n = d.proxima ? casaDias(app.today, d.proxima) : 0
  const ultima = [...d.idas].sort().pop()
  const setIntervalo = (v: number) => app.setDespensa((p) => ({ ...p, intervalo: Math.max(1, Math.min(120, Math.round(v) || 1)) }))
  return (
    <PixelCard
      title="mercado"
      action={
        <TxtBtn active={editando} onClick={() => setEditando((e) => !e)}>
          {editando ? 'pronto' : 'mudar'}
        </TxtBtn>
      }
      help="diga de quanto em quanto tempo vai ao mercado e quando é a próxima ida. as sugestões levam em conta o que deve acabar antes da ida seguinte. [ fiz as compras ] já marca a próxima pra daqui a esse tanto de dias."
    >
      {d.proxima ? (
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
          próxima ida: <b>{casaData(d.proxima)}</b>
          {n < 0 ? <Tag tone="salmao">era {casaQuando(n)}</Tag> : n <= 1 ? <Tag tone="neon">{casaQuando(n)}</Tag> : <span className="text-tinta-suave">· {casaQuando(n)}</span>}
        </p>
      ) : (
        <p className="text-sm text-tinta-suave">// marque quando vai ao mercado</p>
      )}
      <p className="mt-1 text-xs text-tinta-suave">
        vai a cada {d.intervalo} dias{ultima ? ` · última ida ${casaData(ultima)}` : ''}
      </p>
      {editando && (
        <div className="mt-3 space-y-3 border-t-2 border-dashed border-linha pt-3">
          <Labeled label="vou ao mercado a cada">
            <div className="flex flex-wrap items-center gap-1">
              {[7, 15, 30].map((v) => (
                <TxtBtn key={v} active={d.intervalo === v} onClick={() => setIntervalo(v)} title={`a cada ${v} dias`}>
                  {v}
                </TxtBtn>
              ))}
              {/* o número e o "dias" andam juntos (antes o "dias" caía sozinho na linha de baixo) */}
              <span className="flex items-center gap-1.5">
                <CasaNum value={d.intervalo} onChange={setIntervalo} className="w-14" label="outro intervalo, em dias" />
                <span className="text-xs">dias</span>
              </span>
            </div>
          </Labeled>
          <Labeled label="próxima ida">
            <div className="flex flex-wrap items-center gap-2">
              <Field type="date" className="w-44" value={d.proxima} onChange={(e) => app.setDespensa((p) => ({ ...p, proxima: e.target.value }))} aria-label="próxima ida" />
              <TxtBtn onClick={() => app.setDespensa((p) => ({ ...p, proxima: casaSoma(app.today, p.intervalo) }))}>daqui a {d.intervalo} dias</TxtBtn>
            </div>
          </Labeled>
        </div>
      )}
    </PixelCard>
  )
}

/** aba "lista": a ida ao mercado, as sugestões e a lista por seção do mercado */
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
    app.log(`[ ok ] "${s.nome}" fica pra outra ida`, () => set((p) => ({ ...p, dispensadas: p.dispensadas.filter((x) => x !== s.id) })))
  }
  const secaoDe = (i: ShopItem) => (d.itens.find((x) => x.id === i.ref) ?? d.itens.find((x) => mesmoNome(x.nome, i.nome)))?.lugar ?? adivinhaLugar(i.nome)
  const comprar = (valor: number) => {
    const prev = app.despensa
    const feitos = prev.lista.filter((x) => x.feito).length
    const next = comprasMercado(prev, app.today)
    set(next)
    const entry = valor > 0 && app.fin.cycleStart ? uid() : ''
    if (entry) app.setFin((f) => addEntry(f, { id: entry, kind: 'gasto', date: app.today, desc: 'compras do mercado', categoria: 'mercado', valor }))
    app.log(
      `[ ok ] compras feitas${feitos ? `: ${feitos} ${feitos === 1 ? 'item voltou' : 'itens voltaram'} pra casa` : ''}${entry ? ` · -${brl(valor)} em mercado` : ''} · próxima ida ${casaData(next.proxima)}`,
      () => {
        set((cur) => (cur === next ? prev : cur))
        if (entry) app.setFin((f) => removeEntry(f, entry))
      },
    )
  }
  return (
    <>
      <DespIda />
      <CasaSugestoes
        itens={sugestoes}
        onAdd={addSug}
        onAll={addTodas}
        onSkip={pular}
        help="o que acabou ou está acabando, o que é 'sempre compro' e o que, pelo tanto que costuma durar, deve acabar antes da ida seguinte. [ x ] deixa pra outra ida."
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
        onComprar={comprar}
        help="marque [X] o que for pegando. no fim, [ fiz as compras ]: o que estava no carrinho volta pra casa como 'tem' (e o app aprende de quanto em quanto tempo você compra), o resto fica pra próxima, e a próxima ida é marcada sozinha."
      />
    </>
  )
}

export function DespensaScreen() {
  const app = useApp()
  const d = app.despensa
  const [aba, setAbaRaw] = useState<DespAba>(() => (casaAba.despensa === 'casa' ? 'casa' : 'lista'))
  const setAba = (a: DespAba) => {
    casaAba.despensa = a
    setAbaRaw(a)
  }
  const faltando = d.itens.filter((i) => i.estado !== 'tem').length
  return (
    <div className="space-y-4">
      <ScreenHeader path="~/despensa" onBack={() => app.setView('dashboard')} />
      <Segmented
        options={[
          { id: 'lista', label: d.lista.length ? `lista (${d.lista.length})` : 'lista' },
          { id: 'casa', label: faltando ? `em casa (${faltando} faltando)` : 'em casa' },
        ]}
        value={aba}
        onChange={setAba}
      />
      {aba === 'lista' ? <DespListaTab /> : <DespCasaTab />}
    </div>
  )
}
