import { useMemo, useState } from 'react'
import { addEntry, removeEntry } from '../finance'
import { brl, parseMoney, shortDate, uid } from '../lib'
import { useApp } from '../store'
import { BlockBtn, ConfirmDelete, Emoticon, Field, HelpBox, HpBar, Icone, Labeled, MoneyField, PixelCard, ScreenHeader, Stepper, Tag, TxtBtn } from '../ui'
import { comprar, estoque, fumar, gramas, nomeMes, pesar, porMes, precoGrama, previsao, ritmo, ultimaPesagem } from '../erva'
import type { ErvaData } from '../erva'
import { CasaNum } from './Casa'

/* ============================================================
   ~/erva — quanto tem (em gramas e em becks), quando acaba, quanto gasta por mês.
   + 1 beck tira o tamanho do beck do estoque; "pesei o que sobrou" acerta a conta e ensina o tamanho real do beck.
   ============================================================ */

const quando = (dias: number) => (dias <= 0 ? 'hoje' : dias === 1 ? 'amanhã' : `em ~${dias} dias`)
const becksTxt = (n: number) => `${n} ${n === 1 ? 'beck' : 'becks'}`
/** 0,8 → "0,8"; usa vírgula */
const num = (v: number, casas = 1) => v.toLocaleString('pt-BR', { maximumFractionDigits: casas })

/* ---------------- estoque + fumei ---------------- */

const TAMANHOS: { id: 'fino' | 'normal' | 'gordo'; label: string; fator: number }[] = [
  { id: 'fino', label: 'fino', fator: 0.67 },
  { id: 'normal', label: 'normal', fator: 1 },
  { id: 'gordo', label: 'gordo', fator: 1.5 },
]

function Estoque() {
  const app = useApp()
  const d = app.erva
  const tem = estoque(d)
  const r = ritmo(d, app.today)
  const prev = previsao(d, app.today)
  const [tam, setTam] = useState<(typeof TAMANHOS)[number]['id']>('normal')
  const fator = TAMANHOS.find((t) => t.id === tam)!.fator
  const g = Math.round(d.porBeck * fator * 100) / 100
  const hoje = d.becks.filter((b) => b.date === app.today)
  // a barra mede contra a última "carga" (a maior entre a última compra e o que tinha antes dela)
  const ultimaCompra = [...d.compras].sort((a, b) => b.em - a.em)[0]
  const cheio = Math.max(tem, ultimaCompra ? ultimaCompra.gramas : 0, d.porBeck * 5)
  const acabando = tem <= 0 ? d.compras.length > 0 : prev != null && prev.dias <= d.avisoDias

  const fumou = () => {
    if (tem <= 0 && d.compras.length === 0) return app.log('[ !! ] registre uma compra primeiro (ou pese o que tem)')
    const antes = app.erva
    const depois = fumar(antes, app.today, g)
    app.setErva(depois)
    const sobra = estoque(depois)
    app.log(`[ ok ] +1 beck (${gramas(g)}) · sobra ${gramas(sobra)}`, () => app.setErva((cur) => (cur === depois ? antes : cur)))
  }

  return (
    <PixelCard
      title="estoque"
      help={`toque [ + 1 beck ] cada vez que fumar: sai ${gramas(d.porBeck)} do estoque (fino tira menos, gordo tira mais). a previsão usa o seu ritmo dos últimos 14 dias. de vez em quando pese o que sobrou: o app acerta o estoque e descobre quanto vai num beck seu de verdade.`}
    >
      <div className="flex items-end justify-between gap-3">
        <Icone id="folha" className="h-[45px] w-[45px] shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-pixel text-4xl leading-none">{gramas(tem)}</p>
          <p className="mt-1 text-xs text-tinta-suave">≈ {becksTxt(Math.floor(tem / d.porBeck + 0.001))} de {gramas(d.porBeck)}</p>
        </div>
        <HpBar value={tem} max={cheio} />
      </div>

      <div className="mt-3 space-y-1 text-xs">
        {tem <= 0 && d.compras.length > 0 ? (
          <p>
            <Tag tone="salmao">acabou</Tag> <span className="font-bold">hora de comprar</span>
          </p>
        ) : prev ? (
          <p>
            {acabando ? <Tag tone="salmao">acabando</Tag> : <Tag>previsão</Tag>}{' '}
            <span className="font-bold">
              acaba {quando(prev.dias)}
              {prev.dias > 1 && ` (${shortDate(prev.data)})`}
            </span>
          </p>
        ) : (
          <p className="text-tinta-suave">// depois de uns becks eu calculo quando acaba</p>
        )}
        {r.becksDia > 0 && (
          <p className="text-tinta-suave">
            ritmo: {num(r.becksDia)} beck/dia · {num(r.gDia, 2)} g/dia (últimos {r.janela} {r.janela === 1 ? 'dia' : 'dias'})
          </p>
        )}
        <p className="text-tinta-suave">
          hoje: {hoje.length ? `${becksTxt(hoje.length)} · ${gramas(hoje.reduce((t, b) => t + b.gramas, 0))}` : 'nenhum'}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1">
        {TAMANHOS.map((t) => (
          <TxtBtn key={t.id} active={tam === t.id} onClick={() => setTam(t.id)}>
            {t.label}
          </TxtBtn>
        ))}
      </div>
      <BlockBtn tone="neon" className="mt-2 w-full" onClick={fumou}>
        + 1 beck ({gramas(g)})
      </BlockBtn>
      {/* o humor secreto: abre um log no diário já com ele (no dia que tem beck, ele também aparece na home e no diário) */}
      <button
        type="button"
        onClick={() => app.startLog('chapado')}
        className="-mx-4 -mb-4 mt-4 flex w-[calc(100%+2rem)] items-center gap-2 border-t-2 border-dashed border-linha bg-claro px-4 py-2 text-left text-xs active:bg-destaque"
      >
        <Emoticon id="chapado" />
        <span className="min-w-0 flex-1">
          <b>humor secreto: chapadão</b>
          <span className="block text-tinta-suave">anotar no diário</span>
        </span>
        <span className="shrink-0 font-bold">[ abrir ]</span>
      </button>
    </PixelCard>
  )
}

/* ---------------- comprei ---------------- */

const CHIPS_G = [5, 10, 25, 50]

function Comprei() {
  const app = useApp()
  const d = app.erva
  const [g, setG] = useState(0)
  const [valor, setValor] = useState('')
  const [data, setData] = useState(app.today)
  const podeFin = !!app.fin.cycleStart
  const [noFin, setNoFin] = useState(true)
  const v = parseMoney(valor)

  const salvar = () => {
    if (!(g > 0)) return app.log('[ !! ] quantos gramas?')
    const antes = app.erva
    const entry = noFin && podeFin && v > 0 ? uid() : ''
    const depois = comprar(antes, { date: data || app.today, gramas: g, valor: v, entryId: entry || undefined })
    app.setErva(depois)
    if (entry) app.setFin((f) => addEntry(f, { id: entry, kind: 'gasto', date: data || app.today, desc: `erva ${gramas(g)}`, categoria: 'erva', valor: v }))
    app.log(`[ ok ] +${gramas(g)} no estoque${entry ? ` · -${brl(v)} em erva` : ''}`, () => {
      app.setErva((cur) => (cur === depois ? antes : cur))
      if (entry) app.setFin((f) => removeEntry(f, entry))
    })
    setG(0)
    setValor('')
    setData(app.today)
  }

  return (
    <PixelCard
      title="comprei"
      help="quantos gramas e quanto pagou. com [X] nas finanças, a compra vira um gasto na categoria erva (apagar a compra aqui apaga o gasto junto)."
      bodyClass="p-4 space-y-3"
    >
      <Labeled label="gramas">
        <div className="flex items-center gap-2">
          <CasaNum value={g} onChange={setG} placeholder="ex: 25" className="w-[80px] shrink-0" label="gramas" />
          <div className="flex flex-wrap items-center gap-1">
            {CHIPS_G.map((c) => (
              <TxtBtn key={c} active={g === c} onClick={() => setG(c)}>
                {c}g
              </TxtBtn>
            ))}
          </div>
        </div>
      </Labeled>
      <div className="grid grid-cols-2 gap-2">
        <Labeled label="paguei">
          <MoneyField value={valor} onChange={setValor} label="quanto pagou" />
        </Labeled>
        <Labeled label="quando">
          <Field type="date" value={data} max={app.today} onChange={(e) => setData(e.target.value)} />
        </Labeled>
      </div>
      {g > 0 && (
        <p className="text-xs text-tinta-suave">
          ≈ {becksTxt(Math.floor(g / d.porBeck + 0.001))}
          {v > 0 && ` · ${brl(v / g)}/g · ${brl((v / g) * d.porBeck)} por beck`}
        </p>
      )}
      {podeFin ? (
        <button type="button" onClick={() => setNoFin((x) => !x)} className="flex min-h-[44px] w-full items-center gap-2 text-left text-sm">
          <span className={`shrink-0 font-bold ${noFin ? 'bg-destaque' : ''}`}>{noFin ? '[X]' : '[ ]'}</span>
          <span>lançar nas finanças (gasto · erva)</span>
        </button>
      ) : (
        <p className="text-xs text-tinta-suave">// comece um ciclo em ./financas pra lançar o gasto junto</p>
      )}
      <BlockBtn className="w-full" onClick={salvar}>
        registrar compra
      </BlockBtn>
    </PixelCard>
  )
}

/* ---------------- pesei o que sobrou ---------------- */

function Pesei() {
  const app = useApp()
  const d = app.erva
  const [g, setG] = useState(0)
  const [zero, setZero] = useState(false)
  const [sugestao, setSugestao] = useState<number | null>(null)
  const ult = ultimaPesagem(d)

  const salvar = () => {
    const peso = zero ? 0 : g
    if (!zero && !(g > 0)) return app.log('[ !! ] quanto deu na balança?')
    const antes = app.erva
    const r = pesar(antes, app.today, peso)
    app.setErva(r.d)
    app.log(`[ ok ] estoque agora: ${gramas(peso)}`, () => app.setErva((cur) => (cur === r.d ? antes : cur)))
    setSugestao(r.sugestao != null && Math.abs(r.sugestao - antes.porBeck) >= 0.1 ? r.sugestao : null)
    setG(0)
    setZero(false)
  }
  const usar = (v: number) => {
    app.setErva((x) => ({ ...x, porBeck: v }))
    app.log(`[ ok ] agora cada beck tira ${gramas(v)}`)
    setSugestao(null)
  }

  return (
    <PixelCard
      title="pesei o que sobrou"
      help="coloca na balança e anota. o estoque passa a ser esse peso, e se teve 3 becks ou mais desde a última pesagem (ou desde a primeira compra), eu calculo quanto foi em cada um: (o que tinha + o que comprou − o que sobrou) ÷ becks."
      bodyClass="p-4 space-y-3"
    >
      <div className="flex items-center gap-2">
        <CasaNum value={zero ? 0 : g} onChange={(x) => (setZero(false), setG(x))} placeholder="ex: 7,5" className="w-[96px]" label="gramas na balança" />
        <span className="text-sm">g</span>
        <TxtBtn active={zero} onClick={() => setZero((z) => !z)}>
          acabou (0g)
        </TxtBtn>
      </div>
      <BlockBtn className="w-full" onClick={salvar}>
        salvar pesagem
      </BlockBtn>
      {ult && (
        <p className="text-xs text-tinta-suave">
          última: {gramas(ult.gramas)} em {shortDate(ult.date)}
        </p>
      )}
      {sugestao != null && (
        <HelpBox>
          <p>
            pelas contas, cada beck seu teve <b>~{gramas(sugestao)}</b> (o app estava usando {gramas(d.porBeck)}).
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            <TxtBtn active onClick={() => usar(sugestao)}>
              usar {gramas(sugestao)}
            </TxtBtn>
            <TxtBtn onClick={() => setSugestao(null)}>deixa como está</TxtBtn>
          </div>
        </HelpBox>
      )}
    </PixelCard>
  )
}

/* ---------------- ajustes ---------------- */

function Ajustes() {
  const app = useApp()
  const d = app.erva
  const set = (p: Partial<ErvaData>) => app.setErva((x) => ({ ...x, ...p }))
  return (
    <PixelCard title="ajustes" bodyClass="p-4 space-y-3">
      <Labeled label="quanto vai num beck" help="um chute pra começar (ex: 25g ÷ 3g ≈ 8 becks). o [ pesei o que sobrou ] te diz o número certo.">
        <div className="flex items-center gap-2">
          <CasaNum value={d.porBeck} onChange={(v) => v > 0 && set({ porBeck: Math.min(10, v) })} className="w-[96px]" label="gramas por beck" />
          <span className="text-sm">g</span>
          {[0.5, 1, 2, 3].map((c) => (
            <TxtBtn key={c} active={d.porBeck === c} onClick={() => set({ porBeck: c })}>
              {num(c)}
            </TxtBtn>
          ))}
        </div>
      </Labeled>
      <Labeled label="avisar na home quando faltar">
        <Stepper value={d.avisoDias} min={1} max={14} onChange={(v) => set({ avisoDias: v })} suffix={d.avisoDias === 1 ? ' dia' : ' dias'} />
      </Labeled>
    </PixelCard>
  )
}

/* ---------------- mês a mês ---------------- */

function MesAMes() {
  const app = useApp()
  const d = app.erva
  const meses = useMemo(() => porMes(d, app.today), [d, app.today])
  const pg = precoGrama(d)
  const maxGasto = Math.max(1, ...meses.map((m) => m.gasto))
  const maxG = Math.max(1, ...meses.map((m) => m.fumou))
  const atual = meses[meses.length - 1]
  const diaDoMes = Number(app.today.slice(8, 10))
  const comDados = meses.filter((m) => m.gasto > 0 || m.becks > 0)
  return (
    <PixelCard
      title="mês a mês"
      help="gasto = o que você pagou nas compras do mês. fumou = a soma dos becks marcados (no tamanho de cada um)."
      bodyClass="px-4 pb-4 pt-3"
    >
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="moldura afundado bg-campo p-2">
          <p className="text-tinta-suave">este mês</p>
          <p className="font-bold">{brl(atual.gasto)}</p>
        </div>
        <div className="moldura afundado bg-campo p-2">
          <p className="text-tinta-suave">preço/g</p>
          <p className="font-bold">{pg != null ? brl(pg) : '—'}</p>
        </div>
        <div className="moldura afundado bg-campo p-2">
          <p className="text-tinta-suave">por beck</p>
          <p className="font-bold">{pg != null ? brl(pg * d.porBeck) : '—'}</p>
        </div>
      </div>
      {atual.becks > 0 && (
        <p className="mt-2 text-xs text-tinta-suave">
          {becksTxt(atual.becks)} em {diaDoMes} {diaDoMes === 1 ? 'dia' : 'dias'} · {gramas(atual.fumou)}
          {pg != null && ` · ≈ ${brl(atual.fumou * pg)} fumados`}
        </p>
      )}
      {comDados.length === 0 ? (
        <p className="mt-3 text-xs text-tinta-suave">// ainda sem compras nem becks</p>
      ) : (
        <div className="mt-3 space-y-1.5">
          {meses.map((m) => (
            <div key={m.mes} className="grid grid-cols-[34px_1fr] items-center gap-x-2 text-xs">
              <span className="font-bold">{nomeMes(m.mes)}</span>
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 bg-forte" style={{ width: `${(m.gasto / maxGasto) * 70}%`, minWidth: m.gasto ? 3 : 0 }} />
                  <span className="whitespace-nowrap">{m.gasto ? brl(m.gasto) : '—'}</span>
                </div>
                <div className="flex items-center gap-2 text-tinta-suave">
                  <span className="h-1.5 bg-[var(--color-ic-verde)]" style={{ width: `${(m.fumou / maxG) * 70}%`, minWidth: m.fumou ? 3 : 0 }} />
                  <span className="whitespace-nowrap">{m.becks ? `${becksTxt(m.becks)} · ${gramas(m.fumou)}` : '—'}</span>
                </div>
              </div>
            </div>
          ))}
          <p className="pt-1 text-[11px] text-tinta-suave">
            <span className="inline-block h-2 w-2 bg-forte" /> gasto · <span className="inline-block h-2 w-2 bg-[var(--color-ic-verde)]" /> fumou
          </p>
        </div>
      )}
    </PixelCard>
  )
}

/* ---------------- histórico ---------------- */

type Item = { tipo: 'compra' | 'beck' | 'pesagem'; id: string; date: string; em: number; gramas: number; valor?: number; entryId?: string }

function Historico() {
  const app = useApp()
  const d = app.erva
  const [n, setN] = useState(15)
  const itens = useMemo<Item[]>(
    () =>
      [
        ...d.compras.map((c) => ({ tipo: 'compra' as const, ...c })),
        ...d.becks.map((b) => ({ tipo: 'beck' as const, ...b })),
        ...d.pesagens.map((p) => ({ tipo: 'pesagem' as const, ...p })),
      ].sort((a, b) => b.date.localeCompare(a.date) || b.em - a.em),
    [d],
  )
  if (!itens.length) return null
  const apagar = (i: Item) => {
    const antes = app.erva
    const chave = i.tipo === 'compra' ? 'compras' : i.tipo === 'beck' ? 'becks' : 'pesagens'
    const depois = { ...antes, [chave]: (antes[chave] as { id: string }[]).filter((x) => x.id !== i.id) } as ErvaData
    app.setErva(depois)
    const fin = app.fin
    if (i.entryId) app.setFin((f) => removeEntry(f, i.entryId!))
    app.log(`[ ok ] ${i.tipo} apagad${i.tipo === 'beck' ? 'o' : 'a'}`, () => {
      app.setErva((cur) => (cur === depois ? antes : cur))
      if (i.entryId) app.setFin(() => fin)
    })
  }
  return (
    <PixelCard title="histórico" bodyClass="px-4 py-1">
      {itens.slice(0, n).map((i) => (
        <div key={i.tipo + i.id} className="flex min-h-[44px] items-center gap-2 border-b-2 border-dashed border-linha py-1 text-xs last:border-b-0">
          <span className="w-10 shrink-0 text-tinta-suave">{shortDate(i.date)}</span>
          <Tag tone={i.tipo === 'compra' ? 'neon' : 'gray'}>{i.tipo === 'compra' ? 'comprei' : i.tipo === 'beck' ? 'beck' : 'pesei'}</Tag>
          <span className="min-w-0 flex-1 truncate font-bold">
            {i.tipo === 'compra' ? `+${gramas(i.gramas)}` : i.tipo === 'beck' ? `−${gramas(i.gramas)}` : `= ${gramas(i.gramas)}`}
            {i.tipo === 'compra' && i.valor ? <span className="font-normal text-tinta-suave"> · {brl(i.valor)}</span> : null}
          </span>
          <ConfirmDelete onConfirm={() => apagar(i)} label="x" />
        </div>
      ))}
      {itens.length > n && (
        <div className="py-2">
          <TxtBtn onClick={() => setN((x) => x + 30)}>ver mais</TxtBtn>
        </div>
      )}
    </PixelCard>
  )
}

export function ErvaScreen() {
  const app = useApp()
  return (
    <div className="space-y-4">
      <ScreenHeader path="~/erva" onBack={() => app.setView('dashboard')} />
      <Estoque />
      <Comprei />
      <MesAMes />
      <Pesei />
      <Ajustes />
      <Historico />
    </div>
  )
}
