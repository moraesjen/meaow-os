import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Bill } from '../types'
import { addDays, brl, calcFinance, cycleStartFor, dateKey, daysInMonth, moneyToInput, nextCycleStart, norm, pad, parseKey, parseMoney, shortDate, sum, uid } from '../lib'
import type { FinanceCalc } from '../lib'
import { CATEGORIAS_GASTO } from '../data'
import { BlockBtn, CARD, CARD_FRAME, ConfirmDelete, Field, Help, HpBar, Labeled, MoneyField, PixelCard, ScreenHeader, Segmented, SubTitle, TxtBtn } from '../ui'
import { useApp } from '../store'

/* ============================================================
   ~/financas — saldo · cofre · extrato
   ============================================================ */

/** cadeado pixel-art */
const Lock = () => (
  <svg viewBox="0 0 8 9" className="inline-block h-4 w-4 shrink-0" shapeRendering="crispEdges" aria-hidden>
    <path d="M2 0h4v1H2zM1 1h1v3H1zM6 1h1v3H6zM0 4h8v5H0z" fill="#000" />
    <path d="M3 6h2v2H3z" fill="#FFB0B0" />
  </svg>
)

const Row = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`flex min-h-[46px] items-center gap-2 border-b border-dashed border-black/40 text-sm last:border-b-0 ${className}`}>{children}</div>
)

const Box = ({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) => (
  <button type="button" onClick={onClick} aria-label={label} className={`min-h-[40px] shrink-0 font-bold ${on ? 'bg-verde' : ''}`}>
    {on ? '[X]' : '[ ]'}
  </button>
)

/** formulário inline que abre/fecha (sem pop-up) */
function AddToggle({ label, children }: { label: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  return open ? (
    <div className="mt-3 space-y-3 border-2 border-dashed border-black bg-rosa-claro p-3">
      {children(() => setOpen(false))}
      <TxtBtn onClick={() => setOpen(false)}>cancelar</TxtBtn>
    </div>
  ) : (
    <TxtBtn className="mt-2" onClick={() => setOpen(true)}>
      + {label}
    </TxtBtn>
  )
}

/** dias até o próximo vencimento */
function daysUntil(day: number, now: Date) {
  const y = now.getFullYear()
  const m = now.getMonth()
  const thisMonth = new Date(y, m, Math.min(day, daysInMonth(y, m)))
  const today = new Date(y, m, now.getDate())
  const due = thisMonth >= today ? thisMonth : new Date(y, m + 1, Math.min(day, daysInMonth(y, m + 1)))
  return Math.round((due.getTime() - today.getTime()) / 86_400_000)
}

/* ---------------- marco zero ---------------- */

function MarcoZero() {
  const app = useApp()
  const f = app.fin
  const [open, setOpen] = useState(!f.renda)
  const [renda, setRenda] = useState(moneyToInput(f.renda))
  const [dia, setDia] = useState(String(f.diaPagamento || 5))
  const start = f.cycleStart ? parseKey(f.cycleStart) : null
  const end = start ? addDays(nextCycleStart(start, f.diaPagamento), -1) : null

  const save = () => {
    const r = parseMoney(renda)
    const d = Math.max(1, Math.min(31, Number(dia) || 1))
    if (r <= 0) return app.log('[ !! ] informe quanto você recebe')
    app.saveMarcoZero(r, d)
    setOpen(false)
    app.log('[ ok ] marco zero definido')
  }

  return (
    <PixelCard title="marco zero" action={f.renda > 0 ? <TxtBtn onClick={() => setOpen((o) => !o)}>{open ? 'fechar' : 'editar'}</TxtBtn> : undefined}>
      {f.renda > 0 && !open && (
        <div className="space-y-1 text-sm">
          <p>
            você recebe <b>{brl(f.renda)}</b> todo dia <b>{pad(f.diaPagamento)}</b>
          </p>
          {start && end && (
            <p className="text-xs text-gray-500">
              mês financeiro atual: {shortDate(dateKey(start))} até {shortDate(dateKey(end))}
            </p>
          )}
        </div>
      )}
      {open && (
        <div className="space-y-3">
          <p className="text-xs leading-relaxed text-gray-600">o seu &quot;mês&quot; começa no dia em que o dinheiro cai. é a partir dele que o app conta tudo.</p>
          <Labeled label="quanto você recebe por mês">
            <MoneyField value={renda} onChange={setRenda} placeholder="2.500,00" onEnter={save} />
          </Labeled>
          <Labeled label="em que dia cai">
            <Field type="number" min={1} max={31} value={dia} onChange={(e) => setDia(e.target.value)} className="w-24" />
          </Labeled>
          <BlockBtn tone="neon" className="w-full" onClick={save}>
            [ salvar ]
          </BlockBtn>
        </div>
      )}
    </PixelCard>
  )
}

/* ---------------- saldo livre ---------------- */

function SaldoCard({ c }: { c: FinanceCalc }) {
  const app = useApp()
  if (!app.fin.renda) {
    return (
      <section className={`${CARD} p-4`}>
        <p className="text-xs font-bold">saldo livre</p>
        <p className="font-pixel text-4xl leading-none text-gray-400">R$ --</p>
        <p className="mt-2 text-xs leading-relaxed text-gray-600">preencha o marco zero acima (quanto e quando você recebe) pra ver o seu saldo.</p>
      </section>
    )
  }
  const neg = c.livre < 0
  return (
    <section className={`${CARD_FRAME} p-4 ${neg ? 'bg-salmao' : 'bg-verde'}`}>
      <p className="text-xs font-bold">saldo livre · pode gastar sem culpa</p>
      <p className="font-pixel text-5xl leading-none">{brl(c.livre)}</p>
      {neg && <p className="mt-1 text-xs font-bold">o cofre está pedindo mais do que você tem</p>}
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <span className="border-2 border-black bg-white px-2 py-1.5">
          em conta
          <b className="block text-sm">{brl(c.emConta)}</b>
        </span>
        <span className="border-2 border-black bg-white px-2 py-1.5">
          no cofre
          <b className="block text-sm">{brl(c.preso)}</b>
        </span>
      </div>
      <AddToggle label="entrada extra (freela, pix...)">{(close) => <IncomeForm onDone={close} />}</AddToggle>
    </section>
  )
}

function IncomeForm({ onDone }: { onDone: () => void }) {
  const app = useApp()
  const [desc, setDesc] = useState('')
  const [valor, setValor] = useState('')
  const add = () => {
    const v = parseMoney(valor)
    if (!desc.trim() || v <= 0) return app.log('[ !! ] preencha descrição e valor')
    app.setFin((f) => ({ ...f, incomes: [{ id: uid(), date: app.today, desc: desc.trim(), valor: v }, ...f.incomes] }))
    app.log(`[ ok ] +${brl(v)}`)
    onDone()
  }
  return (
    <>
      <Labeled label="de onde veio">
        <Field value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="ex: freela" />
      </Labeled>
      <Labeled label="valor">
        <MoneyField value={valor} onChange={setValor} onEnter={add} />
      </Labeled>
      <BlockBtn tone="neon" size="sm" onClick={add}>
        [ + adicionar ]
      </BlockBtn>
    </>
  )
}

/* ---------------- o cofre ---------------- */

function BillForm({ onDone }: { onDone: () => void }) {
  const app = useApp()
  const [nome, setNome] = useState('')
  const [valor, setValor] = useState('')
  const [dia, setDia] = useState('')
  const [parc, setParc] = useState('')
  const add = () => {
    const v = parseMoney(valor)
    if (!nome.trim() || v <= 0) return app.log('[ !! ] preencha nome e valor')
    const p = Number(parc)
    const bill: Bill = { id: uid(), nome: nome.trim(), valor: v, dia: Math.max(1, Math.min(31, Number(dia) || 10)), parcelas: p > 1 ? p : null, parcelaAtual: 1, pago: false }
    app.setFin((f) => ({ ...f, bills: [...f.bills, bill] }))
    onDone()
  }
  return (
    <>
      <Labeled label="conta">
        <Field value={nome} onChange={(e) => setNome(e.target.value)} placeholder="ex: internet" />
      </Labeled>
      <div className="grid grid-cols-[1fr_88px] gap-2">
        <Labeled label="valor">
          <MoneyField value={valor} onChange={setValor} />
        </Labeled>
        <Labeled label="vence dia">
          <Field value={dia} onChange={(e) => setDia(e.target.value)} placeholder="10" type="number" min={1} max={31} />
        </Labeled>
      </div>
      <Labeled label="parcelas (opcional)" hint="deixe vazio se é uma conta de todo mês">
        <Field value={parc} onChange={(e) => setParc(e.target.value)} placeholder="ex: 10" type="number" min={2} className="w-28" />
      </Labeled>
      <BlockBtn tone="neon" size="sm" onClick={add}>
        [ + adicionar conta ]
      </BlockBtn>
    </>
  )
}

function NameValueForm({ nameLabel, placeholder, button, onAdd, onDone }: {
  nameLabel: string
  placeholder: string
  button: string
  onAdd: (nome: string, valor: number) => void
  onDone: () => void
}) {
  const app = useApp()
  const [nome, setNome] = useState('')
  const [valor, setValor] = useState('')
  const add = () => {
    const v = parseMoney(valor)
    if (!nome.trim() || v <= 0) return app.log('[ !! ] preencha nome e valor')
    onAdd(nome.trim(), v)
    onDone()
  }
  return (
    <>
      <Labeled label={nameLabel}>
        <Field value={nome} onChange={(e) => setNome(e.target.value)} placeholder={placeholder} />
      </Labeled>
      <Labeled label="valor por mês">
        <MoneyField value={valor} onChange={setValor} onEnter={add} />
      </Labeled>
      <BlockBtn tone="neon" size="sm" onClick={add}>
        {button}
      </BlockBtn>
    </>
  )
}

function Cofre({ c }: { c: FinanceCalc }) {
  const app = useApp()
  const f = app.fin
  const set = app.setFin

  return (
    <section className={CARD}>
      <header className="flex min-h-[48px] items-center justify-between gap-2 border-b-[3px] border-black bg-salmao px-4">
        <h2 className="flex items-center gap-2 font-pixel text-xl leading-none">
          <Lock />o cofre
        </h2>
        <span className="text-sm font-bold">{brl(c.preso)}</span>
      </header>
      <div className="p-4">
        <Help>
          o cofre separa o dinheiro que <b>já tem destino</b>. ele sai do saldo livre pra você não gastar sem querer.
          <br />
          quando você paga uma conta ou compra um item, marque <b>[X]</b>: o valor sai do cofre e vira gasto. no próximo mês tudo volta a ficar em aberto sozinho.
        </Help>

        <SubTitle>contas a pagar · {brl(c.billsOpen)} em aberto</SubTitle>
        <p className="mb-1 text-[11px] text-gray-500">luz, internet, parcelas: tudo que tem dia de vencimento.</p>
        {f.bills.length === 0 && <p className="py-1 text-xs text-gray-400">// nenhuma conta</p>}
        {[...f.bills]
          .sort((a, b) => a.dia - b.dia)
          .map((b) => {
            const left = daysUntil(b.dia, app.now)
            return (
              <Row key={b.id}>
                <Box on={b.pago} label={`marcar ${b.nome} como paga`} onClick={() => set((x) => ({ ...x, bills: x.bills.map((y) => (y.id === b.id ? { ...y, pago: !y.pago } : y)) }))} />
                <span className={`min-w-0 flex-1 ${b.pago ? 'text-gray-400 line-through' : ''}`}>
                  {b.nome}
                  <span className="block text-[11px] text-gray-500">
                    dia {pad(b.dia)}
                    {b.parcelas ? ` · parcela ${b.parcelaAtual}/${b.parcelas}` : ' · todo mês'}
                    {!b.pago && left <= 3 && <span className="ml-1 bg-salmao px-1 font-bold text-black">{left === 0 ? 'vence hoje' : `vence em ${left}d`}</span>}
                  </span>
                </span>
                <b>{brl(b.valor)}</b>
                <ConfirmDelete label="x" onConfirm={() => set((x) => ({ ...x, bills: x.bills.filter((y) => y.id !== b.id) }))} />
              </Row>
            )
          })}
        <AddToggle label="conta a pagar">{(close) => <BillForm onDone={close} />}</AddToggle>

        <SubTitle>limites por categoria · {brl(c.provOpen)} guardados</SubTitle>
        <p className="mb-1 text-[11px] text-gray-500">um teto pra gastos que variam. ex: mercado R$ 600 — cada gasto registrado em &quot;mercado&quot; desconta daqui.</p>
        {f.provisions.length === 0 && <p className="py-1 text-xs text-gray-400">// nenhum limite</p>}
        {f.provisions.map((p) => {
          const spent = c.provSpent[norm(p.nome)] ?? 0
          const over = spent - p.valor
          return (
            <div key={p.id} className="border-b border-dashed border-black/40 py-2 text-sm last:border-b-0">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 font-bold">{p.nome}</span>
                <span className="text-xs">
                  {brl(spent)} de {brl(p.valor)}
                </span>
                <ConfirmDelete label="x" onConfirm={() => set((x) => ({ ...x, provisions: x.provisions.filter((y) => y.id !== p.id) }))} />
              </div>
              <div className="mt-1 flex items-center gap-2">
                <HpBar value={Math.max(0, p.valor - spent)} max={p.valor} />
                {over > 0 ? <span className="bg-salmao px-1 text-[11px] font-bold">passou {brl(over)}</span> : <span className="text-[11px] text-gray-500">sobram {brl(p.valor - spent)}</span>}
              </div>
            </div>
          )
        })}
        <AddToggle label="limite por categoria">
          {(close) => (
            <NameValueForm
              nameLabel="categoria"
              placeholder="ex: mercado"
              button="[ + guardar limite ]"
              onDone={close}
              onAdd={(nome, valor) => set((x) => ({ ...x, provisions: [...x.provisions, { id: uid(), nome: norm(nome), valor }] }))}
            />
          )}
        </AddToggle>

        <SubTitle>compras fixas do mês · {brl(c.invTotal)}</SubTitle>
        <p className="mb-1 text-[11px] text-gray-500">coisas que você compra todo mês com preço parecido (ração, queijo...). o valor fica guardado até você marcar que comprou.</p>
        {f.inventory.length === 0 && <p className="py-1 text-xs text-gray-400">// nenhuma compra fixa</p>}
        {f.inventory.map((i) => (
          <Row key={i.id}>
            <Box on={i.comprado} label={`marcar ${i.nome} como comprado`} onClick={() => set((x) => ({ ...x, inventory: x.inventory.map((y) => (y.id === i.id ? { ...y, comprado: !y.comprado } : y)) }))} />
            <span className={`min-w-0 flex-1 ${i.comprado ? 'text-gray-400 line-through' : ''}`}>{i.nome}</span>
            <b>{brl(i.valor)}</b>
            <ConfirmDelete label="x" onConfirm={() => set((x) => ({ ...x, inventory: x.inventory.filter((y) => y.id !== i.id) }))} />
          </Row>
        ))}
        <AddToggle label="compra fixa">
          {(close) => (
            <NameValueForm
              nameLabel="o que você compra"
              placeholder="ex: ração dos gatos"
              button="[ + adicionar ]"
              onDone={close}
              onAdd={(nome, valor) => set((x) => ({ ...x, inventory: [...x.inventory, { id: uid(), nome, valor, comprado: false }] }))}
            />
          )}
        </AddToggle>
      </div>
    </section>
  )
}

/* ---------------- sugestão de reserva ---------------- */

function Sugestoes() {
  const app = useApp()
  const f = app.fin
  const list = useMemo(() => {
    if (!f.cycleStart) return []
    const prevStart = dateKey(cycleStartFor(addDays(parseKey(f.cycleStart), -1), f.diaPagamento))
    const prev = calcFinance(f, prevStart, f.cycleStart).expenses
    const byCat = new Map<string, number>()
    for (const e of prev) byCat.set(norm(e.categoria), (byCat.get(norm(e.categoria)) ?? 0) + e.valor)
    const reserved = new Set(f.provisions.map((p) => norm(p.nome)))
    return [...byCat.entries()]
      .filter(([cat, total]) => cat && total > 0 && !reserved.has(cat) && !f.dismissed.includes(cat))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
  }, [f])

  if (!list.length) return null
  return (
    <PixelCard title="sugestão de limite" headerClass="bg-verde">
      {list.map(([cat, total]) => (
        <div key={cat} className="border-b-2 border-dashed border-black py-3 text-sm first:pt-0 last:border-b-0 last:pb-0">
          <p>
            no mês passado você gastou <b>{brl(total)}</b> com <b>{cat}</b>. quer guardar esse valor no cofre agora?
          </p>
          <div className="mt-2 flex gap-2">
            <BlockBtn
              tone="neon"
              size="sm"
              onClick={() => {
                app.setFin((x) => ({ ...x, provisions: [...x.provisions, { id: uid(), nome: cat, valor: Math.ceil(total) }] }))
                app.log(`[ ok ] limite de ${brl(Math.ceil(total))} p/ ${cat}`)
              }}
            >
              [ sim, guardar ]
            </BlockBtn>
            <BlockBtn size="sm" onClick={() => app.setFin((x) => ({ ...x, dismissed: [...x.dismissed, cat] }))}>
              [ agora não ]
            </BlockBtn>
          </div>
        </div>
      ))}
    </PixelCard>
  )
}

/* ---------------- gastos ---------------- */

function GastoForm() {
  const app = useApp()
  const [desc, setDesc] = useState('')
  const [valor, setValor] = useState('')
  const [cat, setCat] = useState('')
  const known = useMemo(() => {
    const s = new Set<string>(CATEGORIAS_GASTO)
    for (const p of app.fin.provisions) s.add(norm(p.nome))
    for (const e of app.fin.expenses) s.add(norm(e.categoria))
    return [...s].filter(Boolean)
  }, [app.fin.provisions, app.fin.expenses])

  const add = () => {
    const v = parseMoney(valor)
    if (v <= 0) return app.log('[ !! ] informe o valor')
    const categoria = norm(cat) || 'outros'
    app.setFin((f) => ({ ...f, expenses: [{ id: uid(), date: app.today, desc: desc.trim() || categoria, categoria, valor: v }, ...f.expenses] }))
    setDesc('')
    setValor('')
    app.log(`[ ok ] -${brl(v)} em ${categoria}`)
  }

  return (
    <PixelCard title="registrar gasto">
      <div className="space-y-3">
        <div className="grid grid-cols-[1fr_130px] gap-2">
          <Labeled label="o que foi">
            <Field value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="ex: pão" />
          </Labeled>
          <Labeled label="valor">
            <MoneyField value={valor} onChange={setValor} onEnter={add} />
          </Labeled>
        </div>
        <Labeled label="categoria">
          <div className="flex flex-wrap gap-1.5">
            {known.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setCat(norm(cat) === k ? '' : k)}
                aria-pressed={norm(cat) === k}
                className={`min-h-[36px] border-2 border-black px-2 text-xs font-bold ${norm(cat) === k ? 'bg-black text-verde-neon' : 'bg-white'}`}
              >
                {k}
              </button>
            ))}
          </div>
          <Field className="mt-2" value={cat} onChange={(e) => setCat(e.target.value)} placeholder="ou digite uma categoria nova" />
        </Labeled>
        <BlockBtn tone="neon" className="w-full" onClick={add}>
          [ registrar gasto ]
        </BlockBtn>
      </div>
    </PixelCard>
  )
}

function Extrato({ c }: { c: FinanceCalc }) {
  const app = useApp()
  const byCat = new Map<string, number>()
  for (const e of c.expenses) byCat.set(norm(e.categoria), (byCat.get(norm(e.categoria)) ?? 0) + e.valor)
  const cats = [...byCat.entries()].sort((a, b) => b[1] - a[1])
  const max = Math.max(1, ...cats.map(([, v]) => v))
  const total = sum(c.expenses.map((e) => e.valor))
  const days = [...new Set(c.expenses.map((e) => e.date))].sort((a, b) => b.localeCompare(a))

  return (
    <>
      <PixelCard title="gastos por categoria" action={<b className="text-sm">{brl(total)}</b>}>
        {cats.length === 0 && <p className="text-sm text-gray-500">// nenhum gasto neste mês</p>}
        {cats.map(([cat, v]) => (
          <div key={cat} className="flex min-h-[36px] items-center gap-2 text-sm">
            <span className="w-24 shrink-0 truncate font-bold">{cat}</span>
            <HpBar value={v} max={max} />
            <b className="ml-auto">{brl(v)}</b>
          </div>
        ))}
      </PixelCard>

      <PixelCard title="todos os gastos">
        {days.length === 0 && <p className="text-sm text-gray-500">// registre gastos na aba saldo</p>}
        {days.map((d) => (
          <div key={d}>
            <SubTitle>{d === app.today ? 'hoje' : shortDate(d)}</SubTitle>
            {c.expenses
              .filter((e) => e.date === d)
              .map((e) => (
                <Row key={e.id}>
                  <span className="min-w-0 flex-1 truncate">
                    {e.desc} <span className="text-[11px] text-gray-500">[{e.categoria}]</span>
                  </span>
                  <b>-{brl(e.valor)}</b>
                  <ConfirmDelete label="x" onConfirm={() => app.setFin((f) => ({ ...f, expenses: f.expenses.filter((x) => x.id !== e.id) }))} />
                </Row>
              ))}
          </div>
        ))}
      </PixelCard>

      {c.incomes.length > 0 && (
        <PixelCard title="entradas extras">
          {c.incomes.map((i) => (
            <Row key={i.id}>
              <span className="w-12 shrink-0 text-[11px] text-gray-500">{shortDate(i.date)}</span>
              <span className="min-w-0 flex-1 truncate">{i.desc}</span>
              <b className="bg-verde px-1">+{brl(i.valor)}</b>
              <ConfirmDelete label="x" onConfirm={() => app.setFin((f) => ({ ...f, incomes: f.incomes.filter((x) => x.id !== i.id) }))} />
            </Row>
          ))}
        </PixelCard>
      )}
    </>
  )
}

/* ---------------- a receber ---------------- */

function AReceber({ c }: { c: FinanceCalc }) {
  const app = useApp()
  const f = app.fin
  return (
    <section className={`${CARD_FRAME} bg-gray-50`}>
      <header className="flex min-h-[48px] items-center justify-between gap-2 border-b-[3px] border-black px-4">
        <h2 className="font-pixel text-xl leading-none">a receber</h2>
        <span className="text-sm font-bold text-gray-600">{brl(c.aReceber)}</span>
      </header>
      <div className="p-4">
        <p className="mb-1 text-[11px] text-gray-500">dinheiro que ainda vai entrar (freela, alguém te devendo). só conta no saldo quando você marcar &quot;recebi&quot;.</p>
        {f.receivables.length === 0 && <p className="py-1 text-xs text-gray-400">// nada a receber</p>}
        {f.receivables.map((r) => (
          <Row key={r.id}>
            <span className="min-w-0 flex-1 truncate text-gray-700">{r.desc}</span>
            <b className="text-gray-700">{brl(r.valor)}</b>
            <TxtBtn
              onClick={() => {
                app.setFin((x) => ({
                  ...x,
                  receivables: x.receivables.filter((y) => y.id !== r.id),
                  incomes: [{ id: uid(), date: app.today, desc: `recebido: ${r.desc}`, valor: r.valor }, ...x.incomes],
                }))
                app.log(`[ ok ] +${brl(r.valor)} no saldo livre`)
              }}
            >
              recebi
            </TxtBtn>
            <ConfirmDelete label="x" onConfirm={() => app.setFin((x) => ({ ...x, receivables: x.receivables.filter((y) => y.id !== r.id) }))} />
          </Row>
        ))}
        <AddToggle label="a receber">
          {(close) => (
            <NameValueForm
              nameLabel="de quem / do quê"
              placeholder="ex: freela de manutenção"
              button="[ + adicionar ]"
              onDone={close}
              onAdd={(desc, valor) => app.setFin((x) => ({ ...x, receivables: [...x.receivables, { id: uid(), desc, valor }] }))}
            />
          )}
        </AddToggle>
      </div>
    </section>
  )
}

/* ---------------- sobras ---------------- */

function Sobras() {
  const app = useApp()
  const list = app.fin.leftovers
  const disponivel = list.filter((l) => !l.resgatado).reduce((a, l) => a + l.valor, 0)
  return (
    <PixelCard title="sobras dos meses" action={<b className="text-sm">{brl(disponivel)}</b>}>
      <p className="mb-1 text-[11px] text-gray-500">o saldo livre que sobra quando o mês vira fica guardado aqui. ele não entra sozinho no mês novo: resgate quando precisar.</p>
      {list.length === 0 && <p className="py-1 text-xs text-gray-400">// nenhuma sobra ainda</p>}
      {list.map((l) => (
        <Row key={l.id}>
          <span className="min-w-0 flex-1">sobra de {l.ciclo}</span>
          <b className={l.resgatado ? 'text-gray-400 line-through' : ''}>{brl(l.valor)}</b>
          {l.resgatado ? (
            <span className="text-[11px] text-gray-500">resgatado</span>
          ) : (
            <TxtBtn
              active
              onClick={() => {
                app.setFin((x) => ({
                  ...x,
                  leftovers: x.leftovers.map((y) => (y.id === l.id ? { ...y, resgatado: true } : y)),
                  incomes: [{ id: uid(), date: app.today, desc: `resgate: sobra ${l.ciclo}`, valor: l.valor }, ...x.incomes],
                }))
                app.log(`[ ok ] ${brl(l.valor)} resgatado`)
              }}
            >
              resgatar
            </TxtBtn>
          )}
        </Row>
      ))}
    </PixelCard>
  )
}

/* ---------------- tela ---------------- */

type FinTab = 'saldo' | 'cofre' | 'extrato'

export function FinanceScreen() {
  const app = useApp()
  const [tab, setTab] = useState<FinTab>('saldo')
  const c = useMemo(() => calcFinance(app.fin, app.fin.cycleStart || '0000-00-00', ''), [app.fin])
  const configured = app.fin.renda > 0
  return (
    <div className="space-y-4">
      <ScreenHeader path="~/financas" />
      <Segmented
        options={[
          { id: 'saldo', label: 'saldo' },
          { id: 'cofre', label: 'cofre' },
          { id: 'extrato', label: 'extrato' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'saldo' && (
        <>
          {!configured && <MarcoZero />}
          <SaldoCard c={c} />
          <GastoForm />
          <Sugestoes />
          <AReceber c={c} />
          <Sobras />
          {configured && <MarcoZero />}
        </>
      )}
      {tab === 'cofre' && <Cofre c={c} />}
      {tab === 'extrato' && <Extrato c={c} />}
    </div>
  )
}
