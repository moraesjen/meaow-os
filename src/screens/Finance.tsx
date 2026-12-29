import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Bill, BillRepeat, Entry, Leftover, Limit, Purchase, Receivable } from '../types'
import { addDays, brl, dateKey, moneyToInput, norm, pad, parseKey, parseMoney, sum, uid } from '../lib'
import {
  informarAntes,
  voltouNoMeio,
  addEntry,
  adjustBalance,
  advanceBill,
  billLabel,
  canUndoPayment,
  classifyAdjust,
  isOpenAdjust,
  isOpenIncomeAdjust,
  ajusteViraCorrecao,
  corrigirSaldo,
  suspeitosDiferenca,
  apagarLancamentos,
  corrigirLancamento,
  pareceDigitacao,
  valorCorrigido,
  lancadoErrado,
  tendencia,
  previsaoProximo,
  classifyIncomeAdjust,
  lendMoney,
  monthSummary,
  changeConfig,
  cycleEnd,
  cycleLabel,
  cycleStartFor,
  defaultNextPayday,
  dueOnOrAfter,
  nextPaydayOptions,
  payBill,
  prevCycleStart,
  receiveMoney,
  receiveSalary,
  removeEntry,
  round2,
  salaryNotYet,
  salaryPlan,
  salaryWindowStart,
  setupFinance,
  antesDoInicio,
} from '../finance'
import type { AdjustPart, FinanceCalc, LimitCalc, PurchaseCalc, SalaryPlan } from '../finance'
import { CATEGORIAS_GASTO, defaultFinance } from '../data'
import { BlockBtn, CARD, CARD_FRAME, ConfirmDelete, Coracoes, Field, HelpBox, Labeled, MoneyField, PixelCard, QBtn, ScreenHeader, Segmented, SubTitle, TxtBtn, WithHelp } from '../ui'
import { useApp } from '../store'
import { GraficoCategorias, statsAba } from './StatsCasa'

/* ============================================================
   ~/financas — saldo · cofre · extrato  (regras em ../finance.ts)
   em conta − cofre − sobras guardadas = saldo livre
   ============================================================ */

/** cadeado pixel-art */
const Lock = ({ light }: { light?: boolean }) => (
  <svg viewBox="0 0 8 9" className="inline-block h-4 w-4 shrink-0" shapeRendering="crispEdges" aria-hidden>
    <path d="M2 0h4v1H2zM1 1h1v3H1zM6 1h1v3H6zM0 4h8v5H0z" className={light ? 'fill-white' : 'fill-tinta'} />
    <path d="M3 6h2v2H3z" className="fill-salmao" />
  </svg>
)

const Row = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`flex min-h-[46px] items-center gap-2 border-b border-dashed border-linha/40 text-sm last:border-b-0 ${className}`}>{children}</div>
)

/** caixa tracejada dos formulários que abrem na própria tela (sem pop-up) */
const FormBox = ({ children }: { children: ReactNode }) => <div className="my-2 space-y-3 border-2 border-dashed border-linha bg-claro p-3">{children}</div>

/** [ + algo ] que abre um formulário na própria tela */
function AddToggle({ label, children }: { label: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  return open ? (
    <FormBox>
      {children(() => setOpen(false))}
      <TxtBtn onClick={() => setOpen(false)}>cancelar</TxtBtn>
    </FormBox>
  ) : (
    <TxtBtn className="mt-2" onClick={() => setOpen(true)}>
      + {label}
    </TxtBtn>
  )
}

/** 20/12 (ou 20/12/27 se for de outro ano) */
function finDate(k: string, today: string) {
  const [y, m, d] = k.split('-')
  return y === today.slice(0, 4) ? `${d}/${m}` : `${d}/${m}/${y.slice(2)}`
}
/** dias de `from` até `to` (negativo = já passou) */
const daysFromTo = (from: string, to: string) => Math.round((parseKey(to).getTime() - parseKey(from).getTime()) / 86_400_000)
/** último dia do mês financeiro (o fim calculado é o dia do próximo pagamento) */
const lastDay = (endKey: string) => dateKey(addDays(parseKey(endKey), -1))
const signed = (v: number) => `${v >= 0 ? '+' : '-'}${brl(Math.abs(v))}`

/** barra cheia (sem tracinhos): rosa até o limite, salmão quando passa */
function MoneyMeter({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : value > 0 ? 100 : 0
  return (
    <div className="relative h-3 w-full moldura bg-campo" aria-hidden>
      <div className={`absolute inset-y-0 left-0 ${value > max + 0.005 ? 'bg-salmao' : 'bg-barra'}`} style={{ width: `${pct}%` }} />
    </div>
  )
}

/** [X] opção de uma linha (sem riscar o texto, diferente do Check) */
function OptToggle({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" onClick={() => onChange(!on)} aria-pressed={on} className="flex min-h-[36px] items-start gap-2 py-1 text-left text-xs">
      <span className={`shrink-0 font-bold ${on ? 'bg-destaque' : ''}`}>{on ? '[X]' : '[ ]'}</span>
      <span className="min-w-0 leading-snug">{children}</span>
    </button>
  )
}

/** [X] está no negativo (cheque especial) */
function NegToggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className="flex min-h-[36px] items-center gap-2 text-xs">
      <span className={`font-bold ${on ? 'bg-salmao' : ''}`}>{on ? '[X]' : '[ ]'}</span> está no negativo
    </button>
  )
}

/** categorias: as que têm limite (cadeado) primeiro, depois as comuns e as que você já usou */
function CatPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const app = useApp()
  const { limits, entries } = app.fin
  const limitNames = useMemo(() => limits.map((l) => norm(l.nome)), [limits])
  const known = useMemo(() => {
    const s = new Set<string>(limitNames)
    for (const k of CATEGORIAS_GASTO) s.add(k)
    for (const e of entries) if (e.kind === 'gasto' && !e.origem) s.add(norm(e.categoria))
    return [...s].filter(Boolean)
  }, [limitNames, entries])
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {known.map((k) => {
          const on = norm(value) === k
          return (
            <button
              key={k}
              type="button"
              onClick={() => onChange(on ? '' : k)}
              aria-pressed={on}
              className={`flex min-h-[36px] items-center gap-1 moldura px-2 text-xs font-bold ${on ? 'bg-forte text-white' : 'bg-campo'}`}
            >
              {limitNames.includes(k) && <Lock light={on} />}
              {k}
            </button>
          )
        })}
      </div>
      <Field className="mt-2" value={value} onChange={(e) => onChange(e.target.value)} placeholder="ou digite uma categoria nova" />
    </div>
  )
}

/** de onde sai o dinheiro desse gasto: do limite (cofre) ou do saldo livre */
function SourceHint({ cat, valor, c }: { cat: string; valor: number; c: FinanceCalc }) {
  const l = c.limits.find((x) => norm(x.limit.nome) === norm(cat))
  const livre = Math.max(0, c.livre)
  /** a parte `v` do gasto que não tem limite sai do saldo livre (e, se ele não der, do dinheiro do cofre) */
  const fromFree = (v: number) => {
    if (livre <= 0.005) return 'o saldo livre acabou: esse gasto sai do dinheiro separado no cofre.'
    if (!v) return `sai do saldo livre (tem ${brl(livre)}).`
    if (v <= livre + 0.005) return `sai do saldo livre: ${brl(livre)} → ${brl(livre - v)}.`
    return `o saldo livre só tem ${brl(livre)}: os outros ${brl(v - livre)} sairiam do dinheiro separado no cofre.`
  }
  let msg: ReactNode
  if (l && l.released) {
    msg = (
      <>
        a sobra de <b>{l.limit.nome}</b> já foi liberada. {fromFree(valor)}
      </>
    )
  } else if (l) {
    const left = Math.max(0, l.left)
    if (left <= 0.005) {
      msg = (
        <>
          o limite <b>{l.limit.nome}</b> já acabou. {fromFree(valor)}
        </>
      )
    } else if (valor <= left + 0.005) {
      msg = (
        <>
          sai do limite <b>{l.limit.nome}</b>, que já estava separado no cofre: restam {valor ? `${brl(left)} → ${brl(left - valor)}` : brl(left)}. o saldo livre não muda.
        </>
      )
    } else {
      msg = (
        <>
          {brl(left)} saem do limite <b>{l.limit.nome}</b>. o resto: {fromFree(valor - left)}
        </>
      )
    }
  } else {
    msg = <>{fromFree(valor)}</>
  }
  return <p className="border-l-4 border-linha bg-claro px-2 py-1.5 text-[11px] leading-relaxed">{msg}</p>
}

/** tipos de entrada (opcionais; sem escolher fica "extra"). "salário" tem regra própria (ver receiveSalary) */
const CATEGORIAS_ENTRADA = ['salário', 'presente', 'reembolso', 'venda', 'pix', 'extra']

/** explicações que ficam atrás do [ ? ] nos campos de categoria / tipo */
const HELP_CATEGORIA = 'categoria com cadeado tem limite no cofre: o gasto sai do limite, não do saldo livre. sem categoria, fica em "outros".'
const HELP_TIPO =
  'salário: se cair antes do dia do pagamento, o mês novo começa no dia em que caiu (e no dia não entra outro); se o salário do mês já estiver lançado, ele é corrigido em vez de duplicar. os outros tipos são só pra organizar o extrato; sem escolher, fica como "extra".'

/** o que vai acontecer ao lançar o salário (mostrado antes de salvar) */
function salaryPlanText(plan: SalaryPlan, diaPagamento: number, today: string) {
  if (plan.modo === 'abre')
    return `caiu antes do dia ${pad(diaPagamento)}: o mês novo começa nesse dia. o que sobrou vai pras sobras guardadas, o cofre do mês novo passa a valer e no dia ${pad(diaPagamento)} não entra outro salário.`
  if (plan.modo === 'corrige')
    return `o salário deste mês já está lançado (${brl(plan.entry.valor)} em ${finDate(plan.entry.date, today)}): ele vai ser corrigido pra esse valor e data, sem duplicar.`
  return 'entra em conta como o salário deste mês e vai pro saldo livre.'
}

const PlanHint = ({ children }: { children: ReactNode }) => (
  <p className="border-l-4 border-linha bg-claro px-2 py-1.5 text-[11px] leading-relaxed">{children}</p>
)

/** "o salário caiu": valor + dia. abre o mês novo (antes do dia), corrige o do mês ou só lança */
function SalaryForm({ onDone }: { onDone: () => void }) {
  const app = useApp()
  const [valor, setValor] = useState(app.fin.renda > 0 ? moneyToInput(app.fin.renda) : '')
  const [date, setDate] = useState(app.today)
  const plan = salaryPlan(app.fin, date)
  const save = () => {
    const v = parseMoney(valor)
    if (v <= 0) return app.log('[ !! ] informe quanto caiu')
    app.commitFin(
      receiveSalary(app.fin, v, date).fin,
      plan.modo === 'abre' ? '[ ok ] salário lançado: o mês novo começou' : plan.modo === 'corrige' ? '[ ok ] salário do mês corrigido' : `[ ok ] +${brl(v)} de salário`,
    )
    onDone()
  }
  return (
    <FormBox>
      <div className="grid grid-cols-2 items-end gap-2">
        <Labeled label="quanto caiu">
          <MoneyField value={valor} onChange={setValor} onEnter={save} autoFocus />
        </Labeled>
        <Labeled label="em que dia">
          <Field type="date" value={date} min={app.fin.cycleStart || undefined} max={app.today} onChange={(e) => setDate(e.target.value || app.today)} />
        </Labeled>
      </div>
      <PlanHint>{salaryPlanText(plan, app.fin.diaPagamento, app.today)}</PlanHint>
      {antesDoInicio(app.fin, { date } as Entry) && (
        <p className="text-[11px] text-tinta-suave">é de antes de você voltar pro app: já está no saldo, então o &quot;em conta&quot; não muda.</p>
      )}
      <div className="flex gap-2">
        <BlockBtn tone="neon" size="sm" onClick={save}>
          [ salvar ]
        </BlockBtn>
        <TxtBtn onClick={onDone}>cancelar</TxtBtn>
      </div>
    </FormBox>
  )
}

function IncomeCatPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {CATEGORIAS_ENTRADA.map((k) => {
          const on = norm(value) === k
          return (
            <button
              key={k}
              type="button"
              onClick={() => onChange(on ? '' : k)}
              aria-pressed={on}
              className={`min-h-[36px] moldura px-2 text-xs font-bold ${on ? 'bg-forte text-white' : 'bg-campo'}`}
            >
              {k}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** pra onde vai o dinheiro que entrou: em conta e saldo livre (primeiro repõe o que tinha passado do livre) */
function IncomeHint({ valor, c }: { valor: number; c: FinanceCalc }) {
  const falta = round2(Math.max(0, -c.livre))
  const novo = round2(c.livre + valor)
  let msg: string
  if (!valor) msg = 'entra em conta e vai direto pro saldo livre. aparece no extrato com + em destaque.'
  else if (falta <= 0.005) msg = `entra em conta e vai direto pro saldo livre: ${brl(c.livre)} → ${brl(novo)}.`
  else if (novo <= 0.005) msg = `entra em conta e repõe parte dos ${brl(falta)} que tinham passado do livre (faltam ${brl(-novo)}).`
  else msg = `entra em conta: primeiro repõe os ${brl(falta)} que tinham passado do livre, e o resto fica livre: R$ 0,00 → ${brl(novo)}.`
  return <p className="border-l-4 border-linha bg-claro px-2 py-1.5 text-[11px] leading-relaxed">{msg}</p>
}

/* ---------------- virada do mês ---------------- */

const NOT_YET_MSG = '[ ok ] o salário foi pra "a receber": toque em [ recebi ] quando cair'

/** aviso do dia da virada: o que o app fez sozinho. o salário caiu mesmo? [ caiu ] / [ outro valor ] / [ ainda não caiu ] */
function ViradaCard() {
  const app = useApp()
  const f = app.fin
  const v = f.virada
  const [editing, setEditing] = useState(false)
  const [valor, setValor] = useState('')
  if (!v || v.em !== f.cycleStart) return null
  const sal = v.salario ? f.entries.find((e) => e.id === v.salario) : undefined
  const close = () => app.setFin((x) => ({ ...x, virada: undefined }))
  const saveValor = () => {
    const n = parseMoney(valor)
    if (n <= 0) return app.log('[ !! ] informe quanto caiu')
    if (!sal) return close()
    app.commitFin({ ...f, virada: undefined, entries: f.entries.map((e) => (e.id === sal.id ? { ...e, valor: n } : e)) }, `[ ok ] salário corrigido: ${brl(n)}`)
  }
  return (
    <section className={CARD}>
      <header className="flex min-h-[44px] items-center justify-between gap-2 border-b-2 border-linha bg-destaque px-4">
        <h2 className="font-pixel text-xl leading-none">mês novo</h2>
        <span className="text-xs font-bold">desde {finDate(v.em, app.today)}</span>
      </header>
      <div className="space-y-2 p-4 text-sm leading-snug">
        {v.antes && <p>o salário tinha caído antes do dia, então o mês começou nele.</p>}
        {sal && (
          <p>
            o salário de <b>{brl(sal.valor)}</b> entrou sozinho no extrato.
          </p>
        )}
        <p>
          {v.sobra > 0.005 ? (
            <>
              sobraram <b>{brl(v.sobra)}</b> do mês passado: foram pras sobras guardadas.
            </>
          ) : (
            'o mês passado não deixou sobra.'
          )}
        </p>
        {!sal ? (
          <BlockBtn tone="neon" size="sm" onClick={close}>
            [ ok ]
          </BlockBtn>
        ) : editing ? (
          <FormBox>
            <Labeled label="quanto caiu?">
              <MoneyField value={valor} onChange={setValor} onEnter={saveValor} autoFocus />
            </Labeled>
            <div className="flex gap-2">
              <BlockBtn tone="neon" size="sm" onClick={saveValor}>
                [ salvar ]
              </BlockBtn>
              <TxtBtn onClick={() => setEditing(false)}>cancelar</TxtBtn>
            </div>
          </FormBox>
        ) : (
          <>
            <p className="pt-1 text-xs font-bold">o salário caiu mesmo?</p>
            <div className="flex flex-wrap gap-2">
              <BlockBtn
                tone="neon"
                size="sm"
                onClick={() => {
                  close()
                  app.log('[ ok ] salário confirmado')
                }}
              >
                [ caiu ]
              </BlockBtn>
              <BlockBtn
                size="sm"
                onClick={() => {
                  setValor(moneyToInput(sal.valor))
                  setEditing(true)
                }}
              >
                [ outro valor ]
              </BlockBtn>
              <BlockBtn size="sm" tone="salmao" onClick={() => app.commitFin(salaryNotYet(f, sal.id), NOT_YET_MSG)}>
                [ ainda não caiu ]
              </BlockBtn>
            </div>
            {/* caiu antes e já foi lançado de outro jeito (ajuste de saldo, pix...): o automático contaria 2x */}
            <TxtBtn
              className="-ml-1.5"
              onClick={() =>
                app.commitFin({ ...removeEntry(f, sal.id), virada: undefined }, '[ ok ] tirei o salário automático: ele já estava no saldo')
              }
            >
              já tinha lançado / já estava no saldo
            </TxtBtn>
          </>
        )}
      </div>
    </section>
  )
}

/* ---------------- saldo ---------------- */

function EqLine({ label, value, strong, children }: { label: string; value: number; strong?: boolean; children?: ReactNode }) {
  return (
    <div className={`flex min-h-[36px] items-center gap-2 ${strong ? 'mt-1 border-t-2 border-linha pt-1 font-bold' : ''}`}>
      <span className="min-w-0 flex-1">{label}</span>
      {children}
      <span className="shrink-0 text-right">{brl(value)}</span>
    </div>
  )
}

function SaldoCard({ c, onCofre }: { c: FinanceCalc; onCofre: () => void }) {
  const app = useApp()
  const [adjusting, setAdjusting] = useState(false)
  const [salOpen, setSalOpen] = useState(false)
  /** o livre nunca fica "devendo": o que passar dele sai das sobras guardadas e, depois, do dinheiro do cofre */
  const over = round2(Math.max(0, -c.livre))
  const usouSobras = round2(over - c.falta)
  // nos 10 dias antes do pagamento: dá pra avisar que o salário já caiu (fim de semana, feriado, adiantamento...)
  const diasPag = daysFromTo(app.today, c.end)
  const janelaSalario = app.fin.renda > 0 && app.today >= salaryWindowStart(c.end) && app.today < c.end
  return (
    <section className={`${CARD_FRAME} ${over > 0.005 ? 'bg-salmao' : 'bg-destaque'}`}>
      <WithHelp
        className="p-4"
        align="start"
        help={
          <>
            <b>saldo livre</b>: o que dá pra gastar sem mexer no dinheiro das contas, dos limites e das compras do mês.
            <br />
            <b>em conta</b>: tudo que tem no banco. esqueceu de lançar algo? toque em [ ajustar ] e deixe igual ao banco.
            <br />
            <b>no cofre</b>: a parte do que está em conta que já tem destino até o próximo pagamento. não é um dinheiro a mais: é uma etiqueta em cima do
            que já está na conta.
            <br />
            <b>sobras guardadas</b>: o que sobrou dos meses anteriores. resgate quando quiser.
            <br />
            <b>exemplo</b>: caiu o salário de R$ 2.500 e o cofre separa R$ 1.600 (contas + mercado): o livre é R$ 900. gastar no mercado ou pagar uma conta
            sai do que já estava separado, então o livre continua R$ 900. ele só diminui com gasto fora do cofre (lanche, shopee...) ou com o que passar de
            um limite.
          </>
        }
      >
        <p className="text-xs font-bold">saldo livre</p>
        {/* número em fonte mono (a pixel deixava vírgula e ponto difíceis de ler) */}
        <p className="mt-2 flex items-baseline gap-1.5 font-bold leading-none">
          <span className="text-lg">R$</span>
          <span className="text-4xl tracking-tight">{brl(Math.max(0, c.livre)).replace(/^R\$\s*/, '')}</span>
        </p>
        {over > 0.005 && <p className="mt-1 text-xs font-bold">o livre acabou</p>}
      </WithHelp>
      <div className="border-t-2 border-linha bg-campo px-4 py-2 text-sm">
        <EqLine label="em conta" value={c.emConta}>
          <TxtBtn active={adjusting} onClick={() => setAdjusting((a) => !a)}>
            ajustar
          </TxtBtn>
        </EqLine>
        {adjusting && <AdjustForm c={c} onDone={() => setAdjusting(false)} />}
        <EqLine label="− no cofre" value={c.cofre}>
          <TxtBtn onClick={onCofre}>ver</TxtBtn>
        </EqLine>
        {c.guardado > 0.005 && <EqLine label="− sobras guardadas" value={c.guardado} />}
        <EqLine label="= saldo livre" value={Math.max(0, c.livre)} strong />
      </div>
      {janelaSalario && (
        <div className="border-t-2 border-linha bg-campo px-4 py-2 text-xs">
          {salOpen ? (
            <SalaryForm onDone={() => setSalOpen(false)} />
          ) : (
            <div className="flex min-h-[36px] items-center justify-between gap-2">
              <span>
                pagamento <b>{diasPag === 1 ? 'amanhã' : `em ${diasPag} dias`}</b> ({finDate(c.end, app.today)})
              </span>
              <TxtBtn active onClick={() => setSalOpen(true)}>
                o salário já caiu
              </TxtBtn>
            </div>
          )}
        </div>
      )}
      {c.falta > 0.005 ? (
        <WithHelp
          className="border-t-2 border-linha bg-campo p-4 text-xs leading-relaxed"
          help={
            <>
              os gastos fora do cofre passaram do livre{usouSobras > 0.005 ? ' e das sobras' : ''} e já usaram dinheiro que estava separado.{' '}
              {c.uncovered.size > 0 ? 'as contas sem dinheiro aparecem como "sem saldo" no cofre.' : 'as contas continuam cobertas: falta nos limites e compras do mês.'}
              <br />
              já tinha gasto parte de um limite antes de anotar aqui? no cofre, toque no nome do limite e preencha &quot;já gastou&quot;.
              <br />o saldo do app está diferente do banco? use [ ajustar ].
            </>
          }
        >
          <p className="font-bold">
            <span className="bg-perigo px-1 text-white">[ !! ]</span> faltam {brl(c.falta)} pro cofre
          </p>
        </WithHelp>
      ) : over > 0.005 ? (
        <WithHelp
          className="border-t-2 border-linha bg-campo p-4 text-xs leading-relaxed"
          help="os gastos fora do cofre passaram do livre e estão usando o que sobrou dos meses anteriores. o cofre continua coberto."
        >
          <p className="font-bold">
            <span className="bg-perigo px-1 text-white">[ !! ]</span> você está usando {brl(over)} das sobras guardadas
          </p>
        </WithHelp>
      ) : null}
    </section>
  )
}

/** como está indo: ritmo de gasto do dia a dia, se o dinheiro chega até o salário e onde mais foi */
function ComoEstaIndo({ c }: { c: FinanceCalc }) {
  const app = useApp()
  const t = tendencia(app.fin, c, app.today)
  if (!t) return null
  const salario = finDate(c.end, app.today)
  const antes = t.acabaEm ? Math.max(0, Math.round((parseKey(c.end).getTime() - parseKey(t.acabaEm).getTime()) / 86_400_000)) : 0
  return (
    <PixelCard
      title="como está indo"
      help={
        <>
          olha só o <b>dia a dia</b>: gastos que você registra e ajustes pra menos. contas e compras do mês não entram (já estão separadas no cofre).
          <br />o app vê quanto saiu por dia desde o começo do mês e faz a conta: nesse ritmo, o que tem livre (mais o que falta dos limites) dá até o
          salário? e compara cada categoria com o mesmo ponto do mês passado.
        </>
      }
      bodyClass="p-4 space-y-2 text-xs"
    >
      {t.acabaEm ? (
        <p className="moldura bg-salmao/40 p-2">
          <b>[ !! ] nesse ritmo o dinheiro acaba {t.acabaEm <= app.today ? 'hoje' : `dia ${finDate(t.acabaEm, app.today)}`}</b>
          {antes > 0 ? `, ${antes} dia${antes > 1 ? 's' : ''} antes do salário (${salario}).` : '.'}
        </p>
      ) : (
        <p className="moldura bg-destaque/40 p-2">
          <b>nesse ritmo dá até o salário ({salario})</b>
          {t.sobraPrevista > 0.5 ? ` e sobram uns ${brl(Math.round(t.sobraPrevista))}.` : ', mas bem no limite.'}
        </p>
      )}
      <p>
        você gasta uns <b>{brl(t.porDia)} por dia</b> no dia a dia ({t.diasPassados} dias).{' '}
        {t.disponivel > 0 ? (
          <>
            pra chegar até o salário: até <b>{brl(t.porDiaPraChegar)} por dia</b>.
          </>
        ) : (
          'o livre já acabou: o que sair agora vem do que estava guardado pras contas.'
        )}
      </p>
      {t.top.length > 0 && (
        <div>
          <p className="mb-1 font-bold">onde mais foi:</p>
          {t.top.map((x) => {
            const dif = x.antes == null ? null : round2(x.valor - x.antes)
            return (
              <div key={x.cat} className="py-0.5">
                <div className="flex items-baseline justify-between gap-2">
                  <b className="min-w-0 truncate">{x.cat}</b>
                  <b className="shrink-0 tabular-nums">{brl(x.valor)}</b>
                </div>
                {dif != null && x.antes != null && x.antes > 0 && Math.abs(dif) >= 1 && (
                  <p className="text-[11px] text-tinta-suave">
                    {dif > 0 ? `${brl(dif)} a mais` : `${brl(-dif)} a menos`} que no mesmo ponto do mês passado ({brl(x.antes)})
                  </p>
                )}
                {x.antes === 0 && <p className="text-[11px] text-tinta-suave">mês passado não teve nada aqui até esse ponto</p>}
              </div>
            )
          })}
        </div>
      )}
    </PixelCard>
  )
}

/** "ajustar": digita o saldo do banco e o app lança a diferença */
function AdjustForm({ c, onDone }: { c: FinanceCalc; onDone: () => void }) {
  const app = useApp()
  const [v, setV] = useState(moneyToInput(Math.abs(c.emConta)))
  const [neg, setNeg] = useState(c.emConta < 0)
  /** faltou dinheiro: o que você lembra (vira gasto comum na categoria) */
  const [parts, setParts] = useState<AdjustPart[]>([])
  const [pCat, setPCat] = useState('')
  /** ajuste pra mais: foi alguém pagando um "a receber" */
  const [pRid, setPRid] = useState<string | null>(null)
  const [pVal, setPVal] = useState('')
  /** abriu o "lembro com o que foi" (categorias) */
  const [detalhe, setDetalhe] = useState(false)
  /** erro de digitação no próprio saldo: correção (não é entrada nem saída) */
  const [neutro, setNeutro] = useState(false)
  /** disse que o lançamento que o app achou não foi erro */
  const [naoEra, setNaoEra] = useState<string | null>(null)
  const real = parseMoney(v) * (neg ? -1 : 1)
  const diff = round2(real - c.emConta)
  const falta = diff <= -0.01
  const sobra = diff >= 0.01
  // a diferença encaixa num lançamento dos últimos dias digitado errado (100 em vez de 1000)? o app já corrige ele
  const achado = (falta || sobra) && !neutro && parts.length === 0 ? pareceDigitacao(app.fin, diff, app.today) : null
  const typo = achado && achado.id !== naoEra ? achado : null
  // faltou exatamente o valor de um "emprestei" anotado que ainda não tinha saído da conta: é o mesmo dinheiro
  const [naoEmp, setNaoEmp] = useState(false)
  const emprestimo =
    falta && !typo && !naoEmp && parts.length === 0
      ? (app.fin.receivables.find(
          (r) => r.emprestimo && Math.abs(r.valor + diff) < 0.005 && !app.fin.entries.some((e) => e.origem?.tipo === 'emprestimo' && e.origem.item.id === r.id),
        ) ?? null)
      : null
  // não é digitação: procura o que explica a diferença (ajuste que contou 2x, lançamento repetido, conta que já tinha saído)
  const suspeitos = (falta || sobra) && !typo && !emprestimo && parts.length === 0 ? suspeitosDiferenca(app.fin, diff, app.today) : []
  const lembrado = round2(sum(parts.map((p) => p.valor)))
  const resto = round2(Math.max(0, Math.abs(diff) - lembrado))
  const recs = app.fin.receivables.filter((r) => !parts.some((p) => p.receivableId === r.id))
  /** faltou porque emprestei (aí `pCat` é pra quem) */
  const [emp, setEmp] = useState(false)
  /** ajuste de hoje pro outro lado: sem explicação, este reajuste desfaz ele (erro no ajuste anterior) */
  const opostoHoje = round2(
    sum(app.fin.entries.filter((e) => e.date === app.today && (sobra ? isOpenAdjust(e) : falta ? isOpenIncomeAdjust(e) : false)).map((e) => e.valor)),
  )

  const addPart = () => {
    const rec = pRid ? app.fin.receivables.find((r) => r.id === pRid) : null
    const emprestimo = falta && emp
    const cat = rec ? rec.desc : emprestimo ? pCat.trim() : norm(pCat)
    let val = parseMoney(pVal) || (rec ? Math.min(rec.valor, resto) : resto)
    if (!cat) return app.log(emprestimo ? '[ !! ] pra quem você emprestou?' : sobra ? '[ !! ] escolha de onde veio' : '[ !! ] escolha a categoria')
    if (val <= 0) return app.log('[ !! ] informe o valor')
    if (val > resto + 0.005) return app.log(`[ !! ] só faltam ${brl(resto)} pra explicar`)
    if (rec && val > rec.valor) val = rec.valor
    setParts((ps) => [...ps, { categoria: cat, valor: round2(val), receivableId: rec?.id, emprestimo: emprestimo || undefined }])
    setEmp(false)
    setPCat('')
    setPRid(null)
    setPVal('')
  }

  const save = () => {
    if (!v.trim()) return app.log('[ !! ] digite quanto tem na conta')
    if (Math.abs(diff) >= 0.01 && typo) {
      app.setFin((f) => corrigirLancamento(f, typo.id, diff))
      app.log(`[ ok ] "${typo.desc}" corrigido pra ${brl(valorCorrigido(typo, diff) ?? typo.valor)}: o saldo bateu`)
      return onDone()
    }
    if (Math.abs(diff) >= 0.01 && emprestimo) {
      const item = emprestimo
      app.commitFin(
        addEntry(app.fin, { kind: 'gasto', date: app.today, desc: `emprestei: ${item.desc}`, categoria: 'empréstimo', valor: round2(-diff), origem: { tipo: 'emprestimo', item } }),
        `[ ok ] ${brl(-diff)} saiu como empréstimo pra ${item.desc} (não conta como gasto)`,
      )
      return onDone()
    }
    if (Math.abs(diff) >= 0.01 && neutro) {
      app.setFin((f) => corrigirSaldo(f, real, app.today))
      app.log(`[ ok ] corrigido: ${signed(diff)} (não conta no entrou nem no saiu)`)
      return onDone()
    }
    if (Math.abs(diff) >= 0.01) {
      app.setFin((f) => adjustBalance(f, real, app.today, 'ajuste de saldo', parts))
      app.log(
        lembrado > 0
          ? `[ ok ] ${brl(lembrado)} ${falta ? 'nas categorias' : 'com origem'}${resto > 0.005 ? ` + ${brl(resto)} sem ${falta ? 'categoria' : 'origem'}` : ''}`
          : `[ ok ] saldo ajustado: ${signed(diff)}`,
      )
    } else app.log('[ ok ] o saldo já estava certo')
    onDone()
  }
  return (
    <FormBox>
      <Labeled
        label="quanto tem na conta agora?"
        help={'olhe no app do banco e digite o que tem lá. a diferença entra sozinha: se faltar, como gasto do mês; se sobrar, como entrada. se ela for um lançamento dos últimos dias digitado errado (100 em vez de 1000), o app percebe e corrige ele. lembrou com o que foi? dá pra dizer, e vira gasto na categoria.'}
      >
        <MoneyField value={v} onChange={setV} onEnter={save} autoFocus />
      </Labeled>
      <NegToggle on={neg} onChange={setNeg} />
      {v.trim() && typo && (
        <div className="moldura bg-claro p-2 text-[11px]">
          <p>
            parece erro de digitação: <b>&quot;{typo.desc}&quot;</b> de {brl(typo.valor)} ({finDate(typo.date, app.today)}) vira{' '}
            <b>{brl(valorCorrigido(typo, diff) ?? typo.valor)}</b>. nada novo entra no entrou e no saiu.
          </p>
          <TxtBtn className="mt-1" onClick={() => setNaoEra(typo.id)}>
            não foi erro
          </TxtBtn>
        </div>
      )}
      {v.trim() && emprestimo && (
        <div className="moldura bg-claro p-2 text-[11px]">
          <p>
            é o empréstimo pra <b>{emprestimo.desc}</b> ({brl(emprestimo.valor)})? então sai como <b>empréstimo</b>: não conta como gasto do mês, e quando devolverem não conta
            como renda.
          </p>
          <TxtBtn className="mt-1" onClick={() => setNaoEmp(true)}>
            não, foi outra coisa
          </TxtBtn>
        </div>
      )}
      {v.trim() && suspeitos.length > 0 && (
        <div className="moldura bg-salmao/30 p-2 text-[11px]">
          <p className="font-bold">
            achei o que pode explicar {falta ? 'os' : 'os'} {brl(Math.abs(diff))} de diferença:
          </p>
          {suspeitos.map((x) => (
            <div key={x.ids.join()} className="mt-2 border-t border-dashed border-linha/60 pt-2">
              <p>{x.texto}</p>
              <TxtBtn
                className="mt-1"
                onClick={() => {
                  app.commitFin(apagarLancamentos(app.fin, x.ids), `[ ok ] tirado: agora o app bate com o banco`)
                  onDone()
                }}
              >
                {x.ids.length > 1 ? 'tirar esses ajustes' : x.motivo === 'duplicado' ? 'apagar o repetido' : 'tirar esse lançamento'}
              </TxtBtn>
            </div>
          ))}
          <p className="mt-2 text-tinta-suave">não é nada disso? então salve do jeito de baixo.</p>
        </div>
      )}
      {v.trim() && (falta || sobra) && !typo && !emprestimo && suspeitos.length === 0 && Math.abs(diff) >= 20 && (
        <p className="text-[11px] text-tinta-suave">
          não achei um lançamento com esse valor exato. no extrato, do lado de cada dia aparece o saldo daquele dia: compare com o app do banco pra achar o dia em que a
          diferença começou.
        </p>
      )}
      {v.trim() && (falta || sobra) && !typo && !emprestimo && neutro && (
        <div className="text-[11px]">
          <p>
            o saldo do app fica <b>{brl(real)}</b> ({signed(diff)}). foi só erro de digitação: <b>não conta como entrada nem como saída</b> do mês.
          </p>
          <TxtBtn className="mt-1" onClick={() => setNeutro(false)}>
            não, {falta ? 'saiu' : 'entrou'} mesmo
          </TxtBtn>
        </div>
      )}
      {v.trim() && (falta || sobra) && !typo && !emprestimo && !neutro && (
        <div className="space-y-2">
          <p className="text-[11px]">
            {falta ? (
              <>
                saiu <b>{brl(-diff)}</b> que não foi anotado: entra como <b>gasto</b> do mês.
              </>
            ) : (
              <>
                entrou <b>{brl(diff)}</b> que não foi anotado: entra como <b>entrada</b> do mês.
              </>
            )}
          </p>
          {!detalhe && (
            <div className="flex flex-wrap gap-2">
              <TxtBtn onClick={() => setDetalhe(true)}>{falta ? 'lembro com o que foi' : 'lembro de onde veio'}</TxtBtn>
              <TxtBtn onClick={() => setNeutro(true)}>foi erro de digitação</TxtBtn>
            </div>
          )}
          {detalhe && (
          <>
          <p className="text-[11px]">
            {falta ? (
              <>
                faltam <b>{brl(-diff)}</b> no app. foi com o quê?
              </>
            ) : (
              <>
                tem <b>{brl(diff)}</b> a mais que no app. de onde veio?
              </>
            )}{' '}
            <span className="text-tinta-suave">(opcional, pode ser só uma parte)</span>
          </p>
          {parts.map((p, i) => (
            <div key={i} className="flex min-h-[32px] items-center gap-2 border-b border-dashed border-linha/40 text-xs">
              <span className="min-w-0 flex-1 font-bold">{p.emprestimo ? `emprestei: ${p.categoria}` : p.categoria}</span>
              <b>
                {falta ? '-' : '+'}
                {brl(p.valor)}
              </b>
              <TxtBtn danger onClick={() => setParts((ps) => ps.filter((_, j) => j !== i))}>
                x
              </TxtBtn>
            </div>
          ))}
          {resto > 0.005 && (
            <>
              {sobra && recs.length > 0 && (
                <div>
                  <p className="mb-1 text-[11px] font-bold">alguém te pagou?</p>
                  <div className="flex flex-wrap gap-1.5">
                    {recs.map((r) => {
                      const on = pRid === r.id
                      return (
                        <button
                          key={r.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() => {
                            setPRid(on ? null : r.id)
                            setPCat('')
                          }}
                          className={`min-h-[36px] moldura px-2 text-xs font-bold ${on ? 'bg-forte text-white' : 'bg-campo'}`}
                        >
                          {r.desc} · {brl(r.valor)}
                          {r.emprestimo ? ' (emprestei)' : ''}
                        </button>
                      )
                    })}
                  </div>
                  <p className="mb-1 mt-2 text-[11px] font-bold">ou foi outra entrada:</p>
                </div>
              )}
              {falta ? (
                <>
                  <Segmented
                    flat
                    options={[
                      { id: 'gasto', label: 'gastei' },
                      { id: 'emp', label: 'emprestei' },
                    ]}
                    value={emp ? 'emp' : 'gasto'}
                    onChange={(x) => {
                      setEmp(x === 'emp')
                      setPCat('')
                    }}
                  />
                  {emp ? (
                    <Labeled label="pra quem?" help="vira um &quot;a receber&quot;: não conta como gasto, e quando a pessoa devolver não conta como renda.">
                      <Field value={pCat} onChange={(e) => setPCat(e.target.value)} placeholder="ex: namorado" />
                    </Labeled>
                  ) : (
                    <CatPicker value={pCat} onChange={setPCat} />
                  )}
                </>
              ) : (
                <IncomeCatPicker
                  value={pCat}
                  onChange={(x) => {
                    setPCat(x)
                    setPRid(null)
                  }}
                />
              )}
              <div className="flex items-end gap-2">
                <Labeled label="quanto" className="flex-1">
                  <MoneyField value={pVal} onChange={setPVal} onEnter={addPart} placeholder={moneyToInput(resto)} />
                </Labeled>
                <BlockBtn size="sm" onClick={addPart}>
                  [ + ]
                </BlockBtn>
              </div>
            </>
          )}
          </>
          )}
          {opostoHoje > 0.005 && parts.length === 0 && (
            <p className="moldura bg-claro p-2 text-[11px]">
              hoje já tem um ajuste {falta ? 'pra mais' : 'pra menos'} de <b>{brl(opostoHoje)}</b>. sem dizer {falta ? 'com o que foi' : 'de onde veio'}, este
              reajuste <b>desfaz aquele</b> (como se o primeiro tivesse sido digitado errado)
              {Math.abs(diff) > opostoHoje + 0.005 ? ` e só ${brl(round2(Math.abs(diff) - opostoHoje))} vira ajuste novo` : ': nada novo entra no entrou e no saiu'}.
            </p>
          )}
          {detalhe && (
          <p className="text-[11px]">
            {opostoHoje > 0.005 && parts.length === 0 ? null : resto > 0.005 ? (
              <>
                <b>{brl(resto)}</b> {lembrado > 0 ? 'restantes ficam' : 'fica'} como {falta ? 'gasto sem categoria' : 'entrada sem origem'} (conta no{' '}
                {falta ? '"saiu"' : '"entrou"'} do mês).
              </>
            ) : (
              'tudo explicado.'
            )}
          </p>
          )}
        </div>
      )}
      <div className="flex gap-2">
        <BlockBtn tone="neon" size="sm" onClick={save}>
          [ salvar ]
        </BlockBtn>
        <TxtBtn onClick={onDone}>cancelar</TxtBtn>
      </div>
    </FormBox>
  )
}

/** ajuste antigo que foi erro de digitação: vira correção (sai do entrou/saiu, o saldo não muda) */
function AjusteEraErro({ e, onDone }: { e: Entry; onDone: () => void }) {
  const app = useApp()
  return (
    <div className="border-t-2 border-dashed border-linha pt-2">
      <TxtBtn
        onClick={() => {
          const antes = app.fin
          app.setFin((f) => ajusteViraCorrecao(f, e.id))
          app.log('[ ok ] virou correção de digitação: não conta no entrou nem no saiu', () => app.setFin(() => antes))
          onDone()
        }}
      >
        foi erro de digitação
      </TxtBtn>
    </div>
  )
}

/** o gasto que está sendo registrado parece uma conta do cofre ou uma compra do mês ainda em aberto? */
function matchCofre(desc: string, c: FinanceCalc): { bill?: Bill; purchase?: Purchase } | null {
  const d = norm(desc)
  if (d.length < 3) return null
  const hit = (nome: string) => {
    const n = norm(nome)
    return n.length >= 3 && (d.includes(n) || n.includes(d))
  }
  const bill = c.billsDue.find((b) => hit(b.nome))
  if (bill) return { bill }
  const p = c.purchases.find((x) => !x.bought && !x.antes && hit(x.p.nome))
  return p ? { purchase: p.p } : null
}

function LancarCard({ c }: { c: FinanceCalc }) {
  const app = useApp()
  const [kind, setKind] = useState<'gasto' | 'entrada'>('gasto')
  const [desc, setDesc] = useState('')
  const [valor, setValor] = useState('')
  const [cat, setCat] = useState('')
  /** tipo da entrada (presente, reembolso...). vazio = "extra" */
  const [catIn, setCatIn] = useState('')
  const [when, setWhen] = useState<'hoje' | 'outro'>('hoje')
  const [date, setDate] = useState(app.today)
  /** esse gasto já tinha entrado num ajuste de saldo (só dá nome a ele, o saldo não muda) */
  const [doAjuste, setDoAjuste] = useState(false)
  /** o que acabou de ser lançado: fica à mão pra corrigir ou desfazer (some ao lançar outro ou sair da aba) */
  const [lastId, setLastId] = useState<string | null>(null)
  const [editingLast, setEditingLast] = useState(false)
  /** parece que está lançando de novo uma coisa que foi lançada com o valor errado (100 em vez de 1000) */
  const [talvez, setTalvez] = useState<Entry | null>(null)
  const last = lastId ? (app.fin.entries.find((e) => e.id === lastId) ?? null) : null
  const v = parseMoney(valor)

  const isSal = kind === 'entrada' && norm(catIn) === 'salário'
  const dia = when === 'outro' && date ? date : app.today
  // é uma conta do cofre / compra do mês? como gasto solto ela continuaria no cofre (o dinheiro contaria 2x)
  const match = kind === 'gasto' ? matchCofre(desc, c) : null

  const reset = () => {
    setEditingLast(false)
    setDesc('')
    setValor('')
    setWhen('hoje')
    setDoAjuste(false)
    setTalvez(null)
  }

  // todo lançamento dá pra desfazer pelo aviso (e corrigir na caixinha "lançado" logo abaixo)
  const add = (eOutro = false) => {
    if (v <= 0) return app.log('[ !! ] informe o valor')
    if (kind === 'entrada' && !isSal && !desc.trim()) return app.log('[ !! ] diga de onde veio')
    const d = dia
    if (!eOutro && !isSal && !doAjuste) {
      const categoria = kind === 'gasto' ? norm(cat) || 'outros' : norm(catIn) || 'extra'
      const errado = lancadoErrado(app.fin, { kind, desc: desc.trim() || categoria, categoria, valor: v, date: d })
      if (errado) return setTalvez(errado)
    }
    let id = uid()
    if (kind === 'gasto') {
      const categoria = norm(cat) || 'outros'
      if (doAjuste && c.semCategoria > 0.005) {
        const r = classifyAdjust(app.fin, { id, desc: desc.trim() || categoria, categoria, valor: v, date: d }, c.start, c.end)
        const novo = round2(v - r.absorbed)
        app.commitFin(r.fin, `[ ok ] ${brl(r.absorbed)} do ajuste agora é ${categoria}${novo > 0.005 ? ` (+${brl(novo)} de gasto novo)` : ''}`)
      } else {
        app.commitFin(addEntry(app.fin, { id, kind: 'gasto', date: d, desc: desc.trim() || categoria, categoria, valor: v }), `[ ok ] -${brl(v)} em ${categoria}`)
      }
    } else if (isSal) {
      // salário: abre o mês novo se caiu antes do dia, ou corrige o que já entrou (nunca duplica)
      const r = receiveSalary(app.fin, v, d, desc, id)
      const plan = salaryPlan(app.fin, d)
      id = r.id
      app.commitFin(
        r.fin,
        plan.modo === 'abre' ? '[ ok ] salário lançado: o mês novo começou' : plan.modo === 'corrige' ? '[ ok ] salário do mês corrigido' : `[ ok ] +${brl(v)} de salário`,
      )
    } else {
      const categoria = norm(catIn) || 'extra'
      app.commitFin(addEntry(app.fin, { id, kind: 'entrada', date: d, desc: desc.trim(), categoria, valor: v }), `[ ok ] +${brl(v)} em conta`)
    }
    setLastId(id)
    reset()
  }

  const payMatched = (b: Bill) => {
    const valor = v > 0 ? v : b.valor
    app.commitFin(payBill(app.fin, b.id, valor, dia), `[ ok ] ${billLabel(b)} paga: -${brl(valor)} (saiu do cofre)`)
    setLastId(null)
    reset()
  }
  const buyMatched = (p: Purchase) => {
    const valor = v > 0 ? v : p.valor
    app.commitFin(
      addEntry(app.fin, { kind: 'gasto', date: dia, desc: p.nome, categoria: 'compras do mês', valor, origem: { tipo: 'compra', id: p.id } }),
      `[ ok ] ${p.nome} comprado: -${brl(valor)} (saiu do cofre)`,
    )
    setLastId(null)
    reset()
  }

  return (
    <PixelCard title="registrar">
      <div className="space-y-3">
        <Segmented
          flat
          options={[
            { id: 'gasto', label: '- gasto' },
            { id: 'entrada', label: '+ recebi (entrada)' },
          ]}
          value={kind}
          onChange={setKind}
        />
        {/* entrada: campos um embaixo do outro, p/ a dica de exemplos caber inteira */}
        <div className={kind === 'gasto' ? 'grid grid-cols-[1fr_130px] gap-2' : 'space-y-3'}>
          <Labeled label={kind === 'gasto' ? 'o que foi' : isSal ? 'descrição (opcional)' : 'de onde veio'}>
            <Field
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder={kind === 'gasto' ? 'ex: pão' : isSal ? 'ex: salário de dezembro' : 'ex: pix da tia, reembolso, venda'}
            />
          </Labeled>
          <Labeled label="valor">
            <MoneyField value={valor} onChange={(x) => (setValor(x), setTalvez(null))} onEnter={() => add()} />
          </Labeled>
        </div>
        {kind === 'gasto' ? (
          <Labeled label="categoria" help={HELP_CATEGORIA}>
            <CatPicker value={cat} onChange={setCat} />
          </Labeled>
        ) : (
          <Labeled label="tipo (opcional)" help={HELP_TIPO}>
            <IncomeCatPicker value={catIn} onChange={setCatIn} />
          </Labeled>
        )}
        <Labeled label="quando">
          <Segmented
            flat
            options={[
              { id: 'hoje', label: 'hoje' },
              { id: 'outro', label: 'outro dia' },
            ]}
            value={when}
            onChange={setWhen}
          />
          {when === 'outro' && (
            <Field type="date" className="mt-2" value={date} min={app.fin.cycleStart || app.fin.inicio || undefined} max={app.today} onChange={(e) => setDate(e.target.value)} aria-label="data" />
          )}
          {antesDoInicio(app.fin, { date: dia } as Entry) && (
            <p className="mt-1.5 text-[11px] text-tinta-suave">é de antes de você voltar pro app: já está no saldo, então o &quot;em conta&quot; não muda (só o entrou, o saiu e os limites).</p>
          )}
        </Labeled>
        {match?.bill && (
          <div className="moldura bg-salmao p-2 text-[11px] leading-relaxed">
            <p>
              é a conta <b>{billLabel(match.bill)}</b> do cofre (vence {finDate(match.bill.vence, app.today)})? registrada como gasto solto, ela continua
              separada no cofre e o dinheiro conta 2x.
            </p>
            <BlockBtn size="sm" tone="neon" className="mt-1.5" onClick={() => match.bill && payMatched(match.bill)}>
              [ pagar a conta: {brl(v > 0 ? v : match.bill.valor)} ]
            </BlockBtn>
          </div>
        )}
        {match?.purchase && (
          <div className="moldura bg-salmao p-2 text-[11px] leading-relaxed">
            <p>
              é a compra do mês <b>{match.purchase.nome}</b>? registrada como gasto solto, o preço dela continua separado no cofre.
            </p>
            <BlockBtn size="sm" tone="neon" className="mt-1.5" onClick={() => match.purchase && buyMatched(match.purchase)}>
              [ marcar comprei: {brl(v > 0 ? v : match.purchase.valor)} ]
            </BlockBtn>
          </div>
        )}
        {kind === 'gasto' && !match && c.semCategoria > 0.005 && (
          <div className="moldura bg-claro px-2">
            <OptToggle on={doAjuste} onChange={setDoAjuste}>
              <b>esse gasto já entrou num ajuste de saldo</b> ({brl(c.semCategoria)} sem categoria este mês): o saldo não muda, o valor só ganha
              categoria{doAjuste && v > c.semCategoria + 0.005 ? `. passou ${brl(round2(v - c.semCategoria))}: isso entra como gasto novo` : ''}.
            </OptToggle>
          </div>
        )}
        {/* de onde sai / pra onde vai: aparece só depois de digitar o valor */}
        {v > 0 &&
          !match &&
          !(kind === 'gasto' && doAjuste && c.semCategoria > 0.005 && v <= c.semCategoria + 0.005) &&
          (kind === 'gasto' ? (
            <SourceHint cat={cat} valor={v} c={c} />
          ) : isSal ? (
            <PlanHint>{salaryPlanText(salaryPlan(app.fin, dia), app.fin.diaPagamento, app.today)}</PlanHint>
          ) : (
            <IncomeHint valor={v} c={c} />
          ))}
        {talvez ? (
          <div className="moldura bg-claro p-2 text-xs">
            <p>
              já tem <b>&quot;{talvez.desc}&quot;</b> de {brl(talvez.valor)} ({finDate(talvez.date, app.today)}). era ele, digitado errado?
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <BlockBtn
                tone="neon"
                size="sm"
                onClick={() => {
                  const alvo = talvez
                  app.commitFin(
                    { ...app.fin, entries: app.fin.entries.map((e) => (e.id === alvo.id ? { ...e, valor: v } : e)) },
                    `[ ok ] "${alvo.desc}" corrigido: ${brl(alvo.valor)} → ${brl(v)}`,
                  )
                  setLastId(alvo.id)
                  reset()
                }}
              >
                [ era: corrigir pra {brl(v)} ]
              </BlockBtn>
              <TxtBtn onClick={() => add(true)}>não, é outro</TxtBtn>
            </div>
          </div>
        ) : (
          <BlockBtn tone="neon" className="w-full" onClick={() => add()}>
            {kind === 'gasto' ? '[ registrar gasto ]' : '[ registrar o que recebi ]'}
          </BlockBtn>
        )}
        {last &&
          (editingLast ? (
            <EntryEditor e={last} onDone={() => setEditingLast(false)} />
          ) : (
            <div className="moldura bg-claro px-2 pb-0.5 pt-1.5 text-xs">
              <p className="break-words">
                lançado: <b>{last.desc}</b>{' '}
                <b className={`whitespace-nowrap ${last.kind === 'entrada' ? 'bg-destaque px-0.5' : ''}`}>
                  {last.kind === 'entrada' ? '+' : '-'}
                  {brl(last.valor)}
                </b>
              </p>
              <div className="-ml-1.5 flex flex-wrap gap-1">
                <TxtBtn onClick={() => setEditingLast(true)}>editar</TxtBtn>
                <TxtBtn
                  danger
                  onClick={() => {
                    app.commitFin(removeEntry(app.fin, last.id), '[ ok ] lançamento desfeito')
                    setLastId(null)
                  }}
                >
                  desfazer
                </TxtBtn>
              </div>
            </div>
          ))}
      </div>
    </PixelCard>
  )
}

/** os 5 lançamentos mais recentes, com o mesmo toque-pra-editar do extrato */
function Ultimos({ onExtrato }: { onExtrato: () => void }) {
  const app = useApp()
  const list = app.fin.entries.slice(0, 5)
  return (
    <PixelCard title="últimos lançamentos" help="lançou errado? toque no lançamento pra mudar valor, descrição, categoria ou data, ou pra apagar. o saldo se corrige na hora.">

      {list.length === 0 && <p className="text-sm text-tinta-suave">// nada lançado ainda</p>}
      {list.map((e) => (
        <EntryRow key={e.id} e={e} showDate />
      ))}
      <TxtBtn className="mt-2" onClick={onExtrato}>
        ver extrato completo
      </TxtBtn>
    </PixelCard>
  )
}

/** gastou com algo no mês passado e não tem limite? sugere criar */
function Sugestoes({ c }: { c: FinanceCalc }) {
  const app = useApp()
  const f = app.fin
  const list = useMemo(() => {
    const prevStart = prevCycleStart(c.start, f.diaPagamento)
    const byCat = new Map<string, number>()
    for (const e of f.entries) {
      if (e.kind === 'gasto' && !e.origem && e.date >= prevStart && e.date < c.start) byCat.set(norm(e.categoria), (byCat.get(norm(e.categoria)) ?? 0) + e.valor)
    }
    const have = new Set(f.limits.map((l) => norm(l.nome)))
    return [...byCat.entries()]
      .filter(([cat, total]) => cat && total > 0 && !have.has(cat) && !f.dismissed.includes(cat))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
  }, [f, c.start])

  if (!list.length) return null
  return (
    <PixelCard title="sugestão de limite" headerClass="bg-destaque">
      {list.map(([cat, total]) => (
        <div key={cat} className="border-b-2 border-dashed border-linha py-3 text-sm first:pt-0 last:border-b-0 last:pb-0">
          <p>
            mês passado: <b>{brl(total)}</b> em <b>{cat}</b>. criar um limite desse valor?
          </p>
          <div className="mt-2 flex gap-2">
            <BlockBtn
              tone="neon"
              size="sm"
              onClick={() => {
                app.setFin((x) => ({ ...x, limits: [...x.limits, { id: uid(), nome: cat, valor: Math.ceil(total) }] }))
                app.log(`[ ok ] limite de ${brl(Math.ceil(total))} p/ ${cat}`)
              }}
            >
              [ criar limite ]
            </BlockBtn>
            <BlockBtn
              size="sm"
              onClick={() => {
                app.setFin((x) => ({ ...x, dismissed: [...x.dismissed, cat] }))
                app.log(`[ ok ] sem limite pra ${cat} (a sugestão volta no mês que vem)`)
              }}
            >
              [ agora não ]
            </BlockBtn>
          </div>
        </div>
      ))}
    </PixelCard>
  )
}

/* ---------------- a receber ---------------- */

function ReceivableForm({ r, c, onDone }: { r?: Receivable; c: FinanceCalc; onDone: () => void }) {
  const app = useApp()
  const [desc, setDesc] = useState(r?.desc ?? '')
  const [valor, setValor] = useState(r ? moneyToInput(r.valor) : '')
  /** emprestei: a saída e a devolução não contam como gasto nem como renda */
  const [emp, setEmp] = useState(r?.emprestimo ?? false)
  /** o dinheiro emprestado já saiu da conta e já está no saldo (ex.: ajustou o saldo). já vem marcado se este mês tem ajuste pra menos sem categoria */
  const [jaNoSaldo, setJaNoSaldo] = useState(c.semCategoria > 0.005)
  const save = () => {
    const v = parseMoney(valor)
    if (!desc.trim() || v <= 0) return app.log('[ !! ] preencha descrição e valor')
    if (r) {
      app.setFin((f) => ({ ...f, receivables: f.receivables.map((x) => (x.id === r.id ? { ...x, desc: desc.trim(), valor: v, emprestimo: emp || undefined } : x)) }))
      app.log('[ ok ] a receber atualizado')
    } else if (emp) {
      const res = lendMoney(app.fin, { desc: desc.trim(), valor: v, date: app.today, jaNoSaldo, start: c.start, end: c.end })
      app.commitFin(
        res.fin,
        !jaNoSaldo
          ? `[ ok ] emprestei ${brl(v)}: saiu da conta (não conta como gasto)`
          : res.absorbed > 0
            ? `[ ok ] ${brl(res.absorbed)} do ajuste agora é empréstimo`
            : `[ ok ] ${brl(v)} a receber (empréstimo)`,
      )
    } else {
      app.setFin((f) => ({ ...f, receivables: [...f.receivables, { id: uid(), desc: desc.trim(), valor: v }] }))
      app.log(`[ ok ] ${brl(v)} a receber: entra no saldo quando você tocar em [ recebi ]`)
    }
    onDone()
  }
  return (
    <>
      <Segmented
        flat
        options={[
          { id: 'emp', label: 'emprestei (me devem)' },
          { id: 'rec', label: 'vou receber' },
        ]}
        value={emp ? 'emp' : 'rec'}
        onChange={(x) => setEmp(x === 'emp')}
      />
      <p className="text-[11px] text-tinta-suave">
        {emp
          ? 'o dinheiro que saiu e o que voltar não contam como gasto nem como renda: só saiu e voltou.'
          : 'salário atrasado, ajuda, venda, freela: quando cair, toque em [ recebi ] e entra como entrada do mês.'}
      </p>
      <Labeled label={emp ? 'pra quem você emprestou' : 'de quem / do quê'}>
        <Field value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={emp ? 'ex: maria' : 'ex: freela de manutenção'} />
      </Labeled>
      <Labeled label="valor">
        <MoneyField value={valor} onChange={setValor} onEnter={save} />
      </Labeled>
      {emp && !r && (
        <div className="moldura bg-campo p-2 text-xs">
          <p className="mb-1 font-bold">o dinheiro já saiu da conta?</p>
          <Segmented
            flat
            options={[
              { id: 'agora', label: 'lançar a saída agora' },
              { id: 'ja', label: 'já está no saldo' },
            ]}
            value={jaNoSaldo ? 'ja' : 'agora'}
            onChange={(x) => setJaNoSaldo(x === 'ja')}
          />
          <p className="mt-1 text-[11px] text-tinta-suave">
            {jaNoSaldo
              ? c.semCategoria > 0.005
                ? `o saldo não muda. até ${brl(c.semCategoria)} do ajuste sem categoria deste mês passa a contar como empréstimo (sai dos gastos).`
                : 'o saldo não muda: só entra em a receber.'
              : 'o valor sai do "em conta" agora, mas não entra nos gastos do mês.'}
          </p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <BlockBtn tone="neon" size="sm" onClick={save}>
          {r ? '[ salvar ]' : '[ + adicionar ]'}
        </BlockBtn>
        {r && <TxtBtn onClick={onDone}>cancelar</TxtBtn>}
        {r && (
          <span className="ml-auto">
            <ConfirmDelete
              onConfirm={() => app.commitFin({ ...app.fin, receivables: app.fin.receivables.filter((x) => x.id !== r.id) }, `[ ok ] "${r.desc}" saiu de a receber`)}
            />
          </span>
        )}
      </div>
    </>
  )
}

function ReceivableRow({ r, c }: { r: Receivable; c: FinanceCalc }) {
  const app = useApp()
  const [mode, setMode] = useState<'view' | 'receive' | 'edit'>('view')
  const [v, setV] = useState('')
  /** recebeu menos: o resto continua a receber (se ainda vem) */
  const [restoVem, setRestoVem] = useState(true)
  if (mode === 'edit') {
    return (
      <FormBox>
        <ReceivableForm r={r} c={c} onDone={() => setMode('view')} />
      </FormBox>
    )
  }
  const typed = parseMoney(v)
  const resto = round2(r.valor - typed)
  const receive = () => {
    const valor = parseMoney(v)
    if (valor <= 0) return app.log('[ !! ] informe o valor recebido')
    const fica = restoVem && resto > 0.005
    app.commitFin(
      receiveMoney(app.fin, r.id, valor, app.today, restoVem),
      `[ ok ] +${brl(valor)} em conta${r.salario ? ' (salário do mês)' : r.emprestimo ? ' (devolução, não conta como renda)' : ''}${fica ? ` · ${brl(resto)} continuam a receber` : ''}`,
    )
  }
  return (
    <div className="border-b border-dashed border-linha/40 last:border-b-0">
      <div className="flex min-h-[46px] items-center gap-2 text-sm">
        <button type="button" onClick={() => setMode('edit')} className="min-w-0 flex-1 py-1 text-left text-tinta">
          <span className="block truncate">{r.desc}</span>
          {r.salario && <span className="mt-0.5 inline-block bg-destaque px-1 text-[11px] font-bold text-tinta">salário que ainda não caiu</span>}
          {r.emprestimo && <span className="mt-0.5 inline-block bg-destaque px-1 text-[11px] font-bold text-tinta">emprestei</span>}
        </button>
        <b className="text-tinta">{brl(r.valor)}</b>
        {mode === 'view' && (
          <TxtBtn
            onClick={() => {
              setV(moneyToInput(r.valor))
              setRestoVem(true)
              setMode('receive')
            }}
          >
            recebi
          </TxtBtn>
        )}
      </div>
      {mode === 'receive' && (
        <FormBox>
          <Labeled label="quanto recebeu?">
            <MoneyField value={v} onChange={setV} onEnter={receive} autoFocus />
          </Labeled>
          {typed > 0 && resto > 0.005 && (
            <OptToggle on={restoVem} onChange={setRestoVem}>
              o resto ({brl(resto)}) ainda vem: continua em a receber
            </OptToggle>
          )}
          <div className="flex gap-2">
            <BlockBtn tone="neon" size="sm" onClick={receive}>
              [ confirmar ]
            </BlockBtn>
            <TxtBtn onClick={() => setMode('view')}>cancelar</TxtBtn>
          </div>
        </FormBox>
      )}
    </div>
  )
}

function AReceber({ c }: { c: FinanceCalc }) {
  const app = useApp()
  const [help, setHelp] = useState(false)
  const list = app.fin.receivables
  return (
    <section className={CARD}>
      <header className="flex min-h-[48px] items-center justify-between gap-2 border-b-2 border-linha bg-faixa px-3">
        <div className="flex min-w-0 items-center gap-2">
          <Coracoes />
          <h2 className="font-pixel text-xl leading-none">a receber</h2>
          <QBtn open={help} onClick={() => setHelp((h) => !h)} className="ml-0.5" />
        </div>
        <span className="text-sm font-bold text-tinta-suave">{brl(c.aReceber)}</span>
      </header>
      <div className="p-4">
        {help && (
          <HelpBox className="mb-3">
            dinheiro que ainda vai entrar (freela, alguém te devendo, o salário que atrasou). não conta no saldo até você tocar em [ recebi ]: aí vira uma
            entrada e vai pro saldo livre. recebeu só uma parte? o resto pode continuar aqui.
            <br />
            <b>emprestou dinheiro?</b> marque &quot;é dinheiro que eu emprestei&quot;: a saída e a devolução aparecem no extrato, mas não contam como gasto
            nem como renda. assim o &quot;entrou&quot; do mês mostra só o que você ganhou de verdade.
          </HelpBox>
        )}
        {list.length === 0 && <p className="py-1 text-xs text-tinta-clara">// nada a receber</p>}
        {list.map((r) => (
          <ReceivableRow key={r.id} r={r} c={c} />
        ))}
        <AddToggle label="a receber / emprestei">{(close) => <ReceivableForm c={c} onDone={close} />}</AddToggle>
      </div>
    </section>
  )
}

/* ---------------- sobras ---------------- */

/** "29/10 a 28/11" (as sobras antigas só sabem o mês: "out/2026") */
const leftoverLabel = (l: Leftover, today: string) => (l.de && l.ate ? `${finDate(l.de, today)} a ${finDate(l.ate, today)}` : l.ciclo)

/** uma sobra: resgatar / desfazer, e tocar no nome pra mudar o valor ou apagar */
function LeftoverRow({ l }: { l: Leftover }) {
  const app = useApp()
  const label = leftoverLabel(l, app.today)
  const [edit, setEdit] = useState(false)
  const [v, setV] = useState(moneyToInput(l.valor))
  const patch = (p: Partial<Leftover>) => app.setFin((x) => ({ ...x, leftovers: x.leftovers.map((y) => (y.id === l.id ? { ...y, ...p } : y)) }))
  const save = () => {
    const n = parseMoney(v)
    if (n <= 0) return app.log('[ !! ] informe o valor (pra tirar a sobra, use apagar)')
    patch({ valor: n })
    app.log('[ ok ] sobra atualizada')
    setEdit(false)
  }
  if (edit) {
    return (
      <FormBox>
        <Labeled label={`sobra do mês ${label}`}>
          <MoneyField value={v} onChange={setV} onEnter={save} autoFocus />
        </Labeled>
        <div className="flex flex-wrap items-center gap-2">
          <BlockBtn tone="neon" size="sm" onClick={save}>
            [ salvar ]
          </BlockBtn>
          <TxtBtn onClick={() => setEdit(false)}>cancelar</TxtBtn>
          <span className="ml-auto">
            <ConfirmDelete
              label="apagar"
              onConfirm={() =>
                app.commitFin({ ...app.fin, leftovers: app.fin.leftovers.filter((y) => y.id !== l.id) }, `[ ok ] sobra apagada: ${brl(l.valor)} voltaram pro saldo livre`)
              }
            />
          </span>
        </div>
      </FormBox>
    )
  }
  return (
    <Row>
      <button
        type="button"
        onClick={() => {
          setV(moneyToInput(l.valor))
          setEdit(true)
        }}
        className="min-w-0 flex-1 truncate text-left"
        aria-label={`sobra do mês ${label}: editar`}
      >
        {label}
      </button>
      <b className={l.resgatado ? 'text-tinta-clara line-through' : ''}>{brl(l.valor)}</b>
      {l.resgatado ? (
        <TxtBtn
          onClick={() => {
            patch({ resgatado: false })
            app.log('[ ok ] a sobra voltou a ficar guardada')
          }}
        >
          desfazer
        </TxtBtn>
      ) : (
        <TxtBtn
          active
          onClick={() => {
            patch({ resgatado: true })
            app.log(`[ ok ] ${brl(l.valor)} voltaram pro saldo livre`)
          }}
        >
          resgatar
        </TxtBtn>
      )}
    </Row>
  )
}

function Sobras({ c }: { c: FinanceCalc }) {
  const app = useApp()
  const list = app.fin.leftovers
  // todas as guardadas aparecem; das já resgatadas, só as 6 mais recentes
  const shown = [...list.filter((l) => !l.resgatado), ...list.filter((l) => l.resgatado).slice(0, 6)]
  return (
    <PixelCard
      title="sobras guardadas"
      action={<b className="text-sm">{brl(c.guardado)}</b>}
      help="no dia do pagamento, o saldo livre que sobrou do mês vem pra cá. o dinheiro continua na conta, mas fica fora do saldo livre do mês novo. [ resgatar ] devolve pro saldo livre. toque numa sobra pra mudar o valor ou apagar."
    >
      {list.length === 0 && <p className="py-1 text-xs text-tinta-clara">// nenhuma sobra ainda</p>}
      {shown.map((l) => (
        <LeftoverRow key={l.id} l={l} />
      ))}
    </PixelCard>
  )
}

/* ---------------- o cofre: contas ---------------- */

/** curto, pra caber numa linha (a parcela já aparece no nome: "tênis 2/3") */
const repeatLabel = (b: Bill) => (b.repete === 'unica' ? 'única' : b.repete === 'mensal' ? 'mensal' : 'parcelada')

function BillForm({ bill, c, onDone }: { bill?: Bill; c: FinanceCalc; onDone: () => void }) {
  const app = useApp()
  const [nome, setNome] = useState(bill?.nome ?? '')
  const [valor, setValor] = useState(bill ? moneyToInput(bill.valor) : '')
  const [vence, setVence] = useState(bill?.vence ?? '')
  const [repete, setRepete] = useState<BillRepeat>(bill?.repete ?? 'mensal')
  const [total, setTotal] = useState(bill?.parcelas ? String(bill.parcelas) : '')
  const [atual, setAtual] = useState(String(bill?.parcelaAtual ?? 1))
  const entraEm = vence ? finDate(dateKey(cycleStartFor(parseKey(vence), app.fin.diaPagamento)), app.today) : ''

  const save = () => {
    const v = parseMoney(valor)
    if (!nome.trim() || v <= 0) return app.log('[ !! ] preencha nome e valor')
    if (!vence) return app.log('[ !! ] escolha quando vence')
    const n = Math.round(Number(total))
    if (repete === 'parcelada' && !(n >= 2)) return app.log('[ !! ] quantas parcelas no total?')
    const next: Bill = {
      id: bill?.id ?? uid(),
      nome: nome.trim(),
      valor: v,
      vence,
      // mesma data de antes: mantém o dia preferido (uma conta do dia 31 não vira "dia 30" por causa de novembro)
      dia: bill && vence === bill.vence ? bill.dia : parseKey(vence).getDate(),
      repete,
      parcelas: repete === 'parcelada' ? n : 0,
      parcelaAtual: repete === 'parcelada' ? Math.min(n, Math.max(1, Math.round(Number(atual)) || 1)) : 1,
    }
    app.setFin((f) => ({ ...f, bills: bill ? f.bills.map((x) => (x.id === bill.id ? next : x)) : [...f.bills, next] }))
    app.log(vence < c.end ? `[ ok ] ${next.nome}: valor separado no cofre` : `[ ok ] lembrete salvo: entra no cofre em ${entraEm}`)
    onDone()
  }

  return (
    <>
      <Labeled label="conta">
        <Field value={nome} onChange={(e) => setNome(e.target.value)} placeholder="ex: internet" />
      </Labeled>
      <div className="grid grid-cols-2 items-end gap-2">
        <Labeled label="valor">
          <MoneyField value={valor} onChange={setValor} />
        </Labeled>
        <Labeled label="vence em" help="o próximo vencimento em aberto. a deste mês já foi paga? coloque a data da próxima.">
          <Field type="date" value={vence} onChange={(e) => setVence(e.target.value)} />
        </Labeled>
      </div>
      <Labeled label="repete?">
        <Segmented
          flat
          options={[
            { id: 'unica', label: 'uma vez' },
            { id: 'mensal', label: 'todo mês' },
            { id: 'parcelada', label: 'parcelado' },
          ]}
          value={repete}
          onChange={setRepete}
        />
      </Labeled>
      {repete === 'parcelada' && (
        <div className="grid grid-cols-2 gap-2">
          <Labeled label="esta é a parcela nº">
            <Field type="number" min={1} value={atual} onChange={(e) => setAtual(e.target.value)} />
          </Labeled>
          <Labeled label="de quantas">
            <Field type="number" min={2} value={total} onChange={(e) => setTotal(e.target.value)} placeholder="ex: 10" />
          </Labeled>
        </div>
      )}
      {vence && (
        <p className="border-l-4 border-linha bg-campo px-2 py-1.5 text-[11px] leading-relaxed">
          {vence < c.end ? 'entra no cofre agora' : `lembrete: entra no cofre em ${entraEm}`}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <BlockBtn tone="neon" size="sm" onClick={save}>
          {bill ? '[ salvar ]' : '[ + adicionar conta ]'}
        </BlockBtn>
        {bill && <TxtBtn onClick={onDone}>cancelar</TxtBtn>}
        {bill && (
          <span className="ml-auto">
            <ConfirmDelete onConfirm={() => app.commitFin({ ...app.fin, bills: app.fin.bills.filter((x) => x.id !== bill.id) }, `[ ok ] conta ${bill.nome} excluída`)} />
          </span>
        )}
      </div>
    </>
  )
}

function BillRow({ b, c, later }: { b: Bill; c: FinanceCalc; later?: boolean }) {
  const app = useApp()
  const [mode, setMode] = useState<'view' | 'pay' | 'edit'>('view')
  const [v, setV] = useState('')
  /** já tinha pago antes de anotar no app: só marca, sem lançar gasto */
  const [antes, setAntes] = useState(false)
  if (mode === 'edit') {
    return (
      <FormBox>
        <BillForm bill={b} c={c} onDone={() => setMode('view')} />
      </FormBox>
    )
  }
  const left = daysFromTo(app.today, b.vence)
  const tag = left < 0 ? `atrasada ${-left}d` : left === 0 ? 'vence hoje' : left <= 3 ? `vence em ${left}d` : null
  const semSaldo = c.uncovered.has(b.id)
  const next = advanceBill(b)
  const pay = () => {
    if (antes) {
      app.commitFin(payBill(app.fin, b.id, b.valor, app.today, false), `[ ok ] ${billLabel(b)} marcada como paga (sem lançar gasto)`)
      setMode('view')
      return
    }
    const valor = parseMoney(v)
    if (valor <= 0) return app.log('[ !! ] informe quanto pagou')
    app.commitFin(payBill(app.fin, b.id, valor, app.today), `[ ok ] ${billLabel(b)} paga: -${brl(valor)}`)
    setMode('view')
  }
  return (
    <div className="border-b border-dashed border-linha/40 py-1.5 last:border-b-0">
      <div className="flex min-h-[44px] items-center gap-2 text-sm">
        <button type="button" onClick={() => setMode('edit')} className="min-w-0 flex-1 text-left">
          <span className={`font-bold ${later ? 'text-tinta-suave' : ''}`}>{billLabel(b)}</span>
          <span className="block text-[11px] text-tinta-suave">
            vence {finDate(b.vence, app.today)} · {repeatLabel(b)}
            {later && ` · cofre em ${finDate(dateKey(cycleStartFor(parseKey(b.vence), app.fin.diaPagamento)), app.today)}`}
          </span>
          {(tag || semSaldo) && (
            <span className="mt-0.5 flex flex-wrap gap-1 text-[11px] font-bold">
              {tag && <span className="bg-salmao px-1">{tag}</span>}
              {semSaldo && <span className="bg-perigo px-1 text-white">sem saldo</span>}
            </span>
          )}
        </button>
        <b className="shrink-0">{brl(b.valor)}</b>
        {mode === 'view' && (
          <TxtBtn
            onClick={() => {
              setV(moneyToInput(b.valor))
              setAntes(false)
              setMode('pay')
            }}
          >
            pagar
          </TxtBtn>
        )}
      </div>
      {mode === 'pay' && (
        <FormBox>
          {!antes && (
            <Labeled label={`quanto pagou de ${billLabel(b)}?`}>
              <MoneyField value={v} onChange={setV} onEnter={pay} autoFocus />
            </Labeled>
          )}
          <OptToggle on={antes} onChange={setAntes}>
            já estava paga antes de anotar aqui
          </OptToggle>
          {(next || b.repete === 'parcelada') && (
            <p className="text-[11px] text-tinta-suave">{next ? `próxima: ${finDate(next.vence, app.today)}` : 'última parcela'}</p>
          )}
          <div className="flex gap-2">
            <BlockBtn tone="neon" size="sm" onClick={pay}>
              {antes ? '[ marcar como paga ]' : '[ confirmar pagamento ]'}
            </BlockBtn>
            <TxtBtn onClick={() => setMode('view')}>cancelar</TxtBtn>
          </div>
        </FormBox>
      )}
    </div>
  )
}

function PaidRow({ e }: { e: Entry }) {
  const app = useApp()
  return (
    <Row>
      <span className="min-w-0 flex-1 text-tinta-suave">
        <span className="line-through">{e.desc}</span>
        <span className="block text-[11px] text-tinta-suave">paga em {finDate(e.date, app.today)}</span>
      </span>
      <b className="text-tinta-suave">{brl(e.valor)}</b>
      {canUndoPayment(app.fin, e) && (
        <TxtBtn onClick={() => app.commitFin(removeEntry(app.fin, e.id), '[ ok ] pagamento desfeito: a conta voltou pro cofre')}>desfazer</TxtBtn>
      )}
    </Row>
  )
}

/* ---------------- o cofre: limites ---------------- */

function LimitForm({ limit, onDone }: { limit?: Limit; onDone: () => void }) {
  const app = useApp()
  const [nome, setNome] = useState(limit?.nome ?? '')
  const [valor, setValor] = useState(limit ? moneyToInput(limit.valor) : '')
  // gasto deste mês antes de anotar no app (só vale pro mês atual)
  const [antes, setAntes] = useState(limit?.antes && limit.antes.ciclo === app.fin.cycleStart ? moneyToInput(limit.antes.valor) : '')
  const save = () => {
    const v = parseMoney(valor)
    const n = norm(nome)
    const a = parseMoney(antes)
    if (!n || v <= 0) return app.log('[ !! ] preencha categoria e valor')
    if (app.fin.limits.some((x) => x.id !== limit?.id && norm(x.nome) === n)) return app.log(`[ !! ] já existe um limite pra ${n}: toque nele pra mudar`)
    app.setFin((f) => {
      const jaGasto = a > 0 ? { ciclo: f.cycleStart, valor: a } : undefined
      if (!limit) return { ...f, limits: [...f.limits, { id: uid(), nome: n, valor: v, antes: jaGasto }] }
      const old = norm(limit.nome)
      // renomeou: os gastos deste mês com o nome antigo vão junto
      const entries =
        n === old ? f.entries : f.entries.map((e) => (e.kind === 'gasto' && !e.origem && e.date >= f.cycleStart && norm(e.categoria) === old ? { ...e, categoria: n } : e))
      return { ...f, entries, limits: f.limits.map((x) => (x.id === limit.id ? { ...x, nome: n, valor: v, antes: jaGasto } : x)) }
    })
    app.log(limit ? '[ ok ] limite atualizado' : `[ ok ] ${brl(Math.max(0, v - a))} separados p/ ${n}`)
    onDone()
  }
  return (
    <>
      <Labeled label="categoria" help="use o mesmo nome que você escolhe ao registrar o gasto: é por ele que o app sabe que o gasto saiu deste limite.">
        <Field value={nome} onChange={(e) => setNome(e.target.value)} placeholder="ex: mercado" />
      </Labeled>
      <Labeled label="quanto por mês">
        <MoneyField value={valor} onChange={setValor} onEnter={save} />
      </Labeled>
      <Labeled
        label="já gastou algo disso neste mês, antes de anotar aqui? (opcional)"
        help="ex: começou a usar o app no meio do mês e já tinha ido ao mercado. esse valor só desconta do limite: o saldo em conta já está sem ele. vale só pro mês atual."
      >
        <MoneyField value={antes} onChange={setAntes} onEnter={save} label="gasto antes de anotar" />
      </Labeled>
      <div className="flex flex-wrap items-center gap-2">
        <BlockBtn tone="neon" size="sm" onClick={save}>
          {limit ? '[ salvar ]' : '[ + criar limite ]'}
        </BlockBtn>
        {limit && <TxtBtn onClick={onDone}>cancelar</TxtBtn>}
        {limit && (
          <span className="ml-auto">
            <ConfirmDelete
              onConfirm={() => app.commitFin({ ...app.fin, limits: app.fin.limits.filter((x) => x.id !== limit.id) }, `[ ok ] limite de ${limit.nome} excluído`)}
            />
          </span>
        )}
      </div>
    </>
  )
}

/** gasto rápido direto num limite */
function QuickSpend({ cat, onDone }: { cat: string; onDone: () => void }) {
  const app = useApp()
  const [valor, setValor] = useState('')
  const [desc, setDesc] = useState('')
  const add = () => {
    const v = parseMoney(valor)
    if (v <= 0) return app.log('[ !! ] informe o valor')
    app.commitFin(addEntry(app.fin, { kind: 'gasto', date: app.today, desc: desc.trim() || cat, categoria: norm(cat), valor: v }), `[ ok ] -${brl(v)} em ${cat}`)
    onDone()
  }
  return (
    <FormBox>
      <div className="grid grid-cols-[1fr_130px] gap-2">
        <Labeled label="o que foi (opcional)">
          <Field value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={`ex: ${cat} da semana`} />
        </Labeled>
        <Labeled label="valor">
          <MoneyField value={valor} onChange={setValor} onEnter={add} autoFocus />
        </Labeled>
      </div>
      <div className="flex gap-2">
        <BlockBtn tone="neon" size="sm" onClick={add}>
          [ registrar gasto ]
        </BlockBtn>
        <TxtBtn onClick={onDone}>cancelar</TxtBtn>
      </div>
    </FormBox>
  )
}

function LimitRow({ x, c }: { x: LimitCalc; c: FinanceCalc }) {
  const app = useApp()
  const [mode, setMode] = useState<'view' | 'gasto' | 'edit'>('view')
  const { limit: l, spent, antes, left, released } = x
  if (mode === 'edit') {
    return (
      <FormBox>
        <LimitForm limit={l} onDone={() => setMode('view')} />
      </FormBox>
    )
  }
  const setReleased = (on: boolean) => {
    app.setFin((f) => ({ ...f, limits: f.limits.map((y) => (y.id === l.id ? { ...y, liberado: on ? c.start : undefined } : y)) }))
    app.log(on ? `[ ok ] ${brl(left)} voltaram pro saldo livre` : `[ ok ] ${l.nome} voltou pro cofre`)
  }
  return (
    <div className="border-b border-dashed border-linha/40 py-2.5 text-sm last:border-b-0">
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setMode('edit')} className="min-w-0 flex-1 truncate text-left font-bold">
          {l.nome}
        </button>
        <span className="shrink-0 text-xs">limite {brl(l.valor)}</span>
      </div>
      <div className="mt-1.5">
        <MoneyMeter value={spent} max={l.valor} />
      </div>
      <div className="mt-1 flex flex-wrap justify-between gap-x-2 text-[11px]">
        <span>
          gastou <b>{brl(spent)}</b>
          {antes > 0.005 && <span className="text-tinta-suave"> ({brl(antes)} antes de anotar)</span>}
        </span>
        {left < -0.005 ? (
          <span className="bg-salmao px-1 font-bold">passou {brl(-left)} · saiu do saldo livre</span>
        ) : released ? (
          <span className="bg-destaque px-1 font-bold">sobra liberada pro saldo livre</span>
        ) : (
          <span>
            sobram <b>{brl(left)}</b>
          </span>
        )}
      </div>
      {mode === 'gasto' ? (
        <QuickSpend cat={l.nome} onDone={() => setMode('view')} />
      ) : (
        <div className="mt-1 flex flex-wrap gap-1">
          <TxtBtn onClick={() => setMode('gasto')}>+ gasto</TxtBtn>
          {!released && left > 0.005 && <TxtBtn onClick={() => setReleased(true)}>liberar sobra</TxtBtn>}
          {released && <TxtBtn onClick={() => setReleased(false)}>desfazer</TxtBtn>}
        </div>
      )}
    </div>
  )
}

/* ---------------- o cofre: compras do mês ---------------- */

function PurchaseForm({ p, onDone }: { p?: Purchase; onDone: () => void }) {
  const app = useApp()
  const [nome, setNome] = useState(p?.nome ?? '')
  const [valor, setValor] = useState(p ? moneyToInput(p.valor) : '')
  const save = () => {
    const v = parseMoney(valor)
    if (!nome.trim() || v <= 0) return app.log('[ !! ] preencha nome e valor')
    app.setFin((f) => ({
      ...f,
      purchases: p ? f.purchases.map((x) => (x.id === p.id ? { ...x, nome: nome.trim(), valor: v } : x)) : [...f.purchases, { id: uid(), nome: nome.trim(), valor: v }],
    }))
    app.log(p ? '[ ok ] compra do mês atualizada' : `[ ok ] ${brl(v)} separados no cofre pra ${nome.trim()}`)
    onDone()
  }
  return (
    <>
      <Labeled label="o que você compra todo mês">
        <Field value={nome} onChange={(e) => setNome(e.target.value)} placeholder="ex: ração dos gatos" />
      </Labeled>
      <Labeled label="preço previsto">
        <MoneyField value={valor} onChange={setValor} onEnter={save} />
      </Labeled>
      <div className="flex flex-wrap items-center gap-2">
        <BlockBtn tone="neon" size="sm" onClick={save}>
          {p ? '[ salvar ]' : '[ + adicionar ]'}
        </BlockBtn>
        {p && <TxtBtn onClick={onDone}>cancelar</TxtBtn>}
        {p && (
          <span className="ml-auto">
            <ConfirmDelete onConfirm={() => app.commitFin({ ...app.fin, purchases: app.fin.purchases.filter((x) => x.id !== p.id) }, `[ ok ] ${p.nome} saiu das compras do mês`)} />
          </span>
        )}
      </div>
    </>
  )
}

function PurchaseRow({ x, c }: { x: PurchaseCalc; c: FinanceCalc }) {
  const app = useApp()
  const { p, bought, antes } = x
  const [mode, setMode] = useState<'view' | 'buy' | 'edit'>('view')
  const [v, setV] = useState('')
  /** comprou antes de anotar no app: marca sem lançar gasto */
  const [jaComprado, setJaComprado] = useState(false)
  if (mode === 'edit') {
    return (
      <FormBox>
        <PurchaseForm p={p} onDone={() => setMode('view')} />
      </FormBox>
    )
  }
  const setAntes = (ciclo: string | undefined) => app.setFin((f) => ({ ...f, purchases: f.purchases.map((y) => (y.id === p.id ? { ...y, compradoAntes: ciclo } : y)) }))
  const buy = () => {
    if (jaComprado) {
      setAntes(c.start)
      app.log(`[ ok ] ${p.nome} marcado como comprado (sem lançar gasto)`)
      setMode('view')
      return
    }
    const valor = parseMoney(v)
    if (valor <= 0) return app.log('[ !! ] informe quanto custou')
    const d = round2(p.valor - valor)
    app.commitFin(
      addEntry(app.fin, { kind: 'gasto', date: app.today, desc: p.nome, categoria: 'compras do mês', valor, origem: { tipo: 'compra', id: p.id } }),
      d > 0.005 ? `[ ok ] ${brl(d)} voltaram pro saldo livre` : d < -0.005 ? `[ ok ] ${brl(-d)} a mais saíram do saldo livre` : `[ ok ] ${p.nome} comprado`,
    )
    setMode('view')
  }
  const done = !!bought || antes
  const diff = bought ? round2(p.valor - bought.valor) : 0
  return (
    <div className="border-b border-dashed border-linha/40 py-1.5 last:border-b-0">
      <div className="flex min-h-[44px] items-center gap-2 text-sm">
        <button type="button" onClick={() => setMode('edit')} className="min-w-0 flex-1 text-left">
          <span className={done ? 'text-tinta-suave line-through' : 'font-bold'}>{p.nome}</span>
          <span className="block text-[11px] text-tinta-suave">
            {bought ? `comprado por ${brl(bought.valor)} (previsto ${brl(p.valor)})` : antes ? 'comprado antes de anotar' : `previsto ${brl(p.valor)}`}
          </span>
          {bought && Math.abs(diff) > 0.005 && (
            <span className={`mt-0.5 inline-block px-1 text-[11px] font-bold ${diff > 0 ? 'bg-destaque' : 'bg-salmao'}`}>
              {diff > 0 ? `${brl(diff)} voltaram pro saldo livre` : `${brl(-diff)} a mais saíram do saldo livre`}
            </span>
          )}
        </button>
        {done ? (
          <TxtBtn
            onClick={() => {
              if (bought) app.commitFin(removeEntry(app.fin, bought.id), `[ ok ] ${p.nome} voltou pro cofre`)
              else {
                setAntes(undefined)
                app.log(`[ ok ] ${p.nome} voltou pro cofre`)
              }
            }}
          >
            desfazer
          </TxtBtn>
        ) : (
          mode === 'view' && (
            <TxtBtn
              onClick={() => {
                setV(moneyToInput(p.valor))
                setJaComprado(false)
                setMode('buy')
              }}
            >
              comprei
            </TxtBtn>
          )
        )}
      </div>
      {mode === 'buy' && !done && (
        <FormBox>
          {!jaComprado && (
            <Labeled label={`quanto custou ${p.nome}?`}>
              <MoneyField value={v} onChange={setV} onEnter={buy} autoFocus />
            </Labeled>
          )}
          <OptToggle on={jaComprado} onChange={setJaComprado}>
            comprei antes de anotar aqui
          </OptToggle>
          <div className="flex gap-2">
            <BlockBtn tone="neon" size="sm" onClick={buy}>
              {jaComprado ? '[ marcar como comprado ]' : '[ confirmar ]'}
            </BlockBtn>
            <TxtBtn onClick={() => setMode('view')}>cancelar</TxtBtn>
          </div>
        </FormBox>
      )}
    </div>
  )
}

/* ---------------- o cofre ---------------- */

/** o dinheiro em conta cobre o cofre? */
function CoverStatus({ c }: { c: FinanceCalc }) {
  const ok = c.falta <= 0.005
  const status = (
    <>
      <p className="font-bold">{ok ? '[ ok ] o cofre está coberto' : `[ !! ] faltam ${brl(c.falta)} pro cofre`}</p>
      <p className="mt-0.5">
        em conta {brl(c.emConta)} · cofre {brl(c.cofre)}
      </p>
    </>
  )
  return (
    <div className={`mb-3 moldura p-2.5 text-xs ${ok ? 'bg-destaque' : 'bg-salmao'}`}>
      {ok ? (
        status
      ) : (
        <WithHelp
          align="start"
          help={
            <>
              {c.uncovered.size > 0
                ? 'as contas que ficaram sem dinheiro aparecem como "sem saldo" (as que vencem primeiro têm prioridade).'
                : 'as contas estão cobertas (elas têm prioridade): o que falta é dos limites e compras do mês.'}
              <br />
              já tinha gasto parte de um limite antes de anotar aqui? toque no nome dele e preencha &quot;já gastou&quot;.
            </>
          }
        >
          {status}
        </WithHelp>
      )}
    </div>
  )
}

/** previsão: quanto deve sobrar do próximo salário depois das contas, limites e compras do mês que vem */
function PrevisaoBox({ c }: { c: FinanceCalc }) {
  const app = useApp()
  const [aberto, setAberto] = useState(false)
  const p = previsaoProximo(app.fin, c)
  const quando = finDate(p.de, app.today)
  if (p.salario <= 0)
    return (
      <p className="moldura mt-3 bg-claro p-2 text-[11px]">
        // pra ver quanto sobra do próximo salário, coloque o valor dele no mês financeiro (lá embaixo).
      </p>
    )
  const temReserva = p.limites > 0 || p.compras > 0
  // negativo = não sobra: mostra "falta R$ ..." em vermelho
  const valor = (v: number) => <b className={`tabular-nums ${v < 0 ? 'text-forte' : ''}`}>{v < 0 ? `falta ${brl(-v)}` : brl(v)}</b>
  return (
    <div className="moldura mt-3 bg-claro p-3 text-xs">
      <button type="button" onClick={() => setAberto((a) => !a)} className="block w-full text-left">
        <span className="flex min-h-[28px] items-center justify-between gap-2">
          <span className="font-bold">previsão · salário de {quando}</span>
          <span className="text-[11px] text-tinta-suave">{aberto ? '[ - ]' : '[ + ]'}</span>
        </span>
        <span className="flex justify-between gap-2">
          <span>sobra depois das contas</span>
          {valor(p.sobraContas)}
        </span>
        {temReserva && (
          <span className="flex justify-between gap-2">
            <span>sobra depois dos limites{p.compras > 0 ? ' e compras' : ''}</span>
            {valor(p.sobra)}
          </span>
        )}
      </button>
      {aberto && (
        <div className="mt-2 space-y-1 border-t-2 border-dashed border-linha/60 pt-2">
          <div className="flex justify-between">
            <span>+ salário</span>
            <b className="tabular-nums">{brl(p.salario)}</b>
          </div>
          {p.faltaAgora > 0 && (
            <>
              <div className="flex justify-between">
                <span>- falta deste mês</span>
                <b className="tabular-nums text-forte">{brl(p.faltaAgora)}</b>
              </div>
              <p className="pl-3 text-[11px] text-tinta-suave">o dinheiro de hoje não cobre o que ainda vence antes do salário:</p>
              {p.agora.contas.map((x, i) => (
                <div key={i} className="flex justify-between pl-3 text-[11px] text-tinta-suave">
                  <span className="min-w-0 truncate">
                    {x.nome} · {finDate(x.vence, app.today)}
                  </span>
                  <span className="tabular-nums">{brl(x.valor)}</span>
                </div>
              ))}
              {p.agora.limites > 0 && (
                <div className="flex justify-between pl-3 text-[11px] text-tinta-suave">
                  <span>o que falta dos limites deste mês</span>
                  <span className="tabular-nums">{brl(p.agora.limites)}</span>
                </div>
              )}
              {p.agora.compras > 0 && (
                <div className="flex justify-between pl-3 text-[11px] text-tinta-suave">
                  <span>compras deste mês</span>
                  <span className="tabular-nums">{brl(p.agora.compras)}</span>
                </div>
              )}
              <div className="flex justify-between pl-3 text-[11px] text-tinta-suave">
                <span>- em conta hoje{app.fin.leftovers.some((l) => !l.resgatado) ? ' (fora o guardado)' : ''}</span>
                <span className="tabular-nums">{brl(p.agora.emConta)}</span>
              </div>
            </>
          )}
          <div className="flex justify-between">
            <span>- contas até {finDate(lastDay(p.ate), app.today)}</span>
            <b className="tabular-nums">{brl(p.contasTotal)}</b>
          </div>
          {p.contas.map((x, i) => (
            <div key={i} className="flex justify-between pl-3 text-[11px] text-tinta-suave">
              <span className="min-w-0 truncate">
                {x.nome} · {finDate(x.vence, app.today)}
              </span>
              <span className="tabular-nums">{brl(x.valor)}</span>
            </div>
          ))}
          <div className="flex justify-between border-t border-linha/60 pt-1">
            <span className="font-bold">= sobra depois das contas</span>
            {valor(p.sobraContas)}
          </div>
          {p.limites > 0 && (
            <div className="flex justify-between">
              <span>- limites</span>
              <b className="tabular-nums">{brl(p.limites)}</b>
            </div>
          )}
          {p.compras > 0 && (
            <div className="flex justify-between">
              <span>- compras do mês</span>
              <b className="tabular-nums">{brl(p.compras)}</b>
            </div>
          )}
          {temReserva && (
            <div className="flex justify-between border-t-2 border-linha pt-1">
              <span className="font-bold">= sobra depois dos limites{p.compras > 0 ? ' e compras' : ''}</span>
              {valor(p.sobra)}
            </div>
          )}
          <p className="text-[11px] text-tinta-suave">
            {p.sobra < 0 ? `não sobra: faltam ${brl(-p.sobra)}. vale rever os limites ou as contas. ` : ''}
            {p.faltaAgora > 0
              ? `o que falta deste mês já está descontado do salário.`
              : `o que sobrar deste mês (${brl(c.livre)} livre hoje) fica guardado à parte.`}
          </p>
        </div>
      )}
    </div>
  )
}

function Cofre({ c }: { c: FinanceCalc }) {
  const app = useApp()
  const [help, setHelp] = useState(false)
  const fim = finDate(lastDay(c.end), app.today)
  const prox = finDate(c.end, app.today)
  const pago = sum(c.paid.map((e) => e.valor))
  return (
    <section className={CARD}>
      <header className="flex min-h-[48px] items-center justify-between gap-2 border-b-2 border-linha bg-salmao px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <h2 className="flex items-center gap-2 font-pixel text-xl leading-none">
            <Lock />o cofre
          </h2>
          <QBtn open={help} onClick={() => setHelp((h) => !h)} />
        </div>
        <span className="text-sm font-bold">{brl(c.cofre)}</span>
      </header>
      <div className="p-4">
        {help && (
          <HelpBox className="mb-3">
            o cofre separa o dinheiro que <b>já tem destino até o próximo pagamento</b> ({prox}). ele continua na sua conta: o app só tira ele do saldo livre
            pra você não gastar sem querer.
            <br />
            tem três partes: <b>contas</b>, <b>limites por categoria</b> e <b>compras do mês</b>. o [ ? ] de cada uma explica como ela funciona.
            <br />
            <b>começou no meio do mês?</b> o que já saiu da conta antes de anotar aqui não pode contar de novo: ao pagar ou comprar, marque &quot;já estava
            paga / comprei antes de anotar&quot;, e no limite preencha &quot;já gastou&quot;.
          </HelpBox>
        )}
        <CoverStatus c={c} />

        <SubTitle
          help={
            <>
              contas que vencem antes do próximo pagamento ({prox}): o dinheiro delas fica separado. toque no nome pra editar.
              <br />
              pagou? [ pagar ] vira um gasto em &quot;contas&quot; e, se ela repete, pula pro mês seguinte. já estava paga antes de anotar aqui? no [ pagar ],
              marque &quot;já estava paga&quot;: só tira do cofre, sem lançar gasto.
            </>
          }
        >
          contas até {fim} · {brl(c.billsDueTotal)}
        </SubTitle>
        {c.billsDue.length === 0 && <p className="py-1 text-xs text-tinta-clara">// nenhuma conta até {fim}</p>}
        {c.billsDue.map((b) => (
          <BillRow key={b.id} b={b} c={c} />
        ))}
        <AddToggle label="conta a pagar">{(close) => <BillForm c={c} onDone={close} />}</AddToggle>

        {c.paid.length > 0 && (
          <>
            <SubTitle>pagas neste mês · {brl(pago)}</SubTitle>
            {c.paid.map((e) => (
              <PaidRow key={e.id} e={e} />
            ))}
          </>
        )}

        {c.billsLater.length > 0 && (
          <>
            <SubTitle help="só lembrete por enquanto: cada uma entra no cofre sozinha no dia do pagamento que vem antes do vencimento dela (está escrito embaixo do nome).">
              próximas · depois de {fim}
            </SubTitle>
            {c.billsLater.map((b) => (
              <BillRow key={b.id} b={b} c={c} later />
            ))}
          </>
        )}
        <PrevisaoBox c={c} />

        <SubTitle
          help={
            <>
              um teto por mês pra cada categoria. o que ainda não foi gasto fica separado no cofre. todo gasto registrado com essa categoria sai daqui, não do
              saldo livre; o que passar do teto sai do livre.
              <br />
              gastou menos? [ liberar sobra ] devolve o resto pro saldo livre (no dia do pagamento isso acontece sozinho).
              <br />
              já tinha gasto parte antes de anotar aqui? toque no nome do limite e preencha &quot;já gastou&quot;: desconta só do limite, sem mexer no em conta.
            </>
          }
        >
          limites · {brl(c.limitsReserved)}
        </SubTitle>
        {c.limits.length === 0 && <p className="py-1 text-xs text-tinta-clara">// nenhum limite</p>}
        {c.limits.map((x) => (
          <LimitRow key={x.limit.id} x={x} c={c} />
        ))}
        <AddToggle label="limite por categoria">{(close) => <LimitForm onDone={close} />}</AddToggle>

        <SubTitle help="coisas que você compra 1x por mês (ração, remédio...). o preço previsto fica separado até você tocar em [ comprei ] e dizer quanto custou: se foi mais barato, a diferença volta pro saldo livre. comprou antes de anotar aqui? marque isso no [ comprei ]: só tira do cofre, sem lançar gasto.">
          compras do mês · {brl(c.purchasesReserved)}
        </SubTitle>
        {c.purchases.length === 0 && <p className="py-1 text-xs text-tinta-clara">// nenhuma compra do mês</p>}
        {c.purchases.map((x) => (
          <PurchaseRow key={x.p.id} x={x} c={c} />
        ))}
        <AddToggle label="compra do mês">{(close) => <PurchaseForm onDone={close} />}</AddToggle>
      </div>
    </section>
  )
}

/* ---------------- extrato ---------------- */

/** ajuste sem categoria: dizer com o que foi (tudo ou uma parte) */
function ClassifyAdjust({ e, onDone }: { e: Entry; onDone: () => void }) {
  const app = useApp()
  const [cat, setCat] = useState('')
  const [valor, setValor] = useState('')
  const [desc, setDesc] = useState('')
  const [emp, setEmp] = useState(false)
  const save = () => {
    const v = parseMoney(valor) || e.valor
    if (v > e.valor + 0.005) return app.log(`[ !! ] o ajuste é de ${brl(e.valor)}`)
    if (emp) {
      if (!desc.trim()) return app.log('[ !! ] pra quem você emprestou?')
      const { fin } = lendMoney(app.fin, { desc: desc.trim(), valor: v, date: e.date, jaNoSaldo: true, start: e.date, end: '9999-12-31', fromIds: [e.id] })
      app.commitFin(fin, `[ ok ] ${brl(v)} do ajuste agora é empréstimo (${desc.trim()} te deve)`)
      return onDone()
    }
    const categoria = norm(cat)
    if (!categoria) return app.log('[ !! ] escolha a categoria')
    const { fin } = classifyAdjust(app.fin, { desc: desc.trim() || `${categoria} (não lançado)`, categoria, valor: v, date: e.date }, e.date, '9999-12-31', [e.id])
    app.commitFin(fin, `[ ok ] ${brl(v)} do ajuste agora é ${categoria}`)
    onDone()
  }
  return (
    <div className="space-y-2 border-t-2 border-dashed border-linha pt-3">
      <p className="text-xs font-bold">lembrou com o que foi?</p>
      <p className="text-[11px] text-tinta-suave">
        {emp
          ? 'vira empréstimo: sai do "saiu" do mês e a pessoa fica em "a receber" (quando devolver, não conta como renda). o saldo não muda.'
          : 'vira gasto na categoria (e desconta do limite dela). o saldo não muda.'}{' '}
        pode ser só uma parte: o resto continua como ajuste.
      </p>
      <Segmented
        flat
        options={[
          { id: 'gasto', label: 'gastei' },
          { id: 'emp', label: 'emprestei' },
        ]}
        value={emp ? 'emp' : 'gasto'}
        onChange={(x) => setEmp(x === 'emp')}
      />
      {!emp && <CatPicker value={cat} onChange={setCat} />}
      <div className="grid grid-cols-[1fr_130px] gap-2">
        <Labeled label={emp ? 'pra quem?' : 'o que foi (opcional)'}>
          <Field value={desc} onChange={(ev) => setDesc(ev.target.value)} placeholder={emp ? 'ex: namorado' : 'ex: mercado do mês'} />
        </Labeled>
        <Labeled label="quanto">
          <MoneyField value={valor} onChange={setValor} onEnter={save} placeholder={moneyToInput(e.valor)} />
        </Labeled>
      </div>
      <BlockBtn tone="neon" size="sm" onClick={save}>
        {emp ? '[ era empréstimo ]' : '[ dar categoria ]'}
      </BlockBtn>
    </div>
  )
}

/** ajuste pra mais: dizer de onde veio (o salário, um pix, alguém pagando o que devia...) */
function ClassifyIncome({ e, onDone }: { e: Entry; onDone: () => void }) {
  const app = useApp()
  const [cat, setCat] = useState('')
  const [rid, setRid] = useState<string | null>(null)
  const [valor, setValor] = useState('')
  const [desc, setDesc] = useState('')
  /** alguém devolveu um empréstimo que não estava anotado */
  const [dev, setDev] = useState(false)
  const recs = app.fin.receivables
  const save = () => {
    const rec = rid ? recs.find((r) => r.id === rid) : null
    if (dev && !rec) {
      const v = parseMoney(valor) || e.valor
      if (v > e.valor + 0.005) return app.log(`[ !! ] o ajuste é de ${brl(e.valor)}`)
      app.commitFin(classifyIncomeAdjust(app.fin, e.id, { categoria: 'devolução', valor: v, desc, devolucao: true }), `[ ok ] ${brl(v)} do ajuste agora é devolução (não conta como renda)`)
      return onDone()
    }
    const categoria = rec ? rec.desc : norm(cat)
    let v = parseMoney(valor) || e.valor
    if (!categoria) return app.log('[ !! ] escolha de onde veio')
    if (v > e.valor + 0.005) return app.log(`[ !! ] o ajuste é de ${brl(e.valor)}`)
    if (rec && v > rec.valor) v = rec.valor
    app.commitFin(
      classifyIncomeAdjust(app.fin, e.id, { categoria, valor: v, receivableId: rec?.id, desc }),
      rec ? `[ ok ] ${brl(v)} do ajuste: ${rec.desc} pagou${rec.emprestimo ? ' (devolução)' : ''}` : `[ ok ] ${brl(v)} do ajuste agora é ${categoria}`,
    )
    onDone()
  }
  return (
    <div className="space-y-2 border-t-2 border-dashed border-linha pt-3">
      <p className="text-xs font-bold">lembrou de onde veio?</p>
      <p className="text-[11px] text-tinta-suave">vira a entrada certa, no mesmo dia (salário, pix...). o saldo não muda. pode ser só uma parte: o resto continua como ajuste.</p>
      {recs.length > 0 && (
        <div>
          <p className="mb-1 text-[11px] font-bold">alguém te pagou?</p>
          <div className="flex flex-wrap gap-1.5">
            {recs.map((r) => {
              const on = rid === r.id
              return (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setRid(on ? null : r.id)
                    setCat('')
                    setDev(false)
                  }}
                  className={`min-h-[36px] moldura px-2 text-xs font-bold ${on ? 'bg-forte text-white' : 'bg-campo'}`}
                >
                  {r.desc} · {brl(r.valor)}
                  {r.emprestimo ? ' (emprestei)' : ''}
                </button>
              )
            })}
          </div>
          <p className="mb-1 mt-2 text-[11px] font-bold">ou foi outra entrada:</p>
        </div>
      )}
      <OptToggle
        on={dev}
        onChange={(v) => {
          setDev(v)
          setRid(null)
          setCat('')
        }}
      >
        alguém me devolveu dinheiro que eu tinha emprestado (não conta como renda)
      </OptToggle>
      {!dev && (
        <IncomeCatPicker
          value={cat}
          onChange={(x) => {
            setCat(x)
            setRid(null)
          }}
        />
      )}
      <div className="grid grid-cols-[1fr_130px] gap-2">
        <Labeled label={dev ? 'quem devolveu (opcional)' : 'descrição (opcional)'}>
          <Field value={desc} onChange={(ev) => setDesc(ev.target.value)} placeholder={dev ? 'ex: namorado' : 'ex: salário de dezembro'} />
        </Labeled>
        <Labeled label="quanto">
          <MoneyField value={valor} onChange={setValor} onEnter={save} placeholder={moneyToInput(e.valor)} />
        </Labeled>
      </div>
      <BlockBtn tone="neon" size="sm" onClick={save}>
        [ dizer de onde veio ]
      </BlockBtn>
    </div>
  )
}

function EntryEditor({ e, onDone }: { e: Entry; onDone: () => void }) {
  const app = useApp()
  const [desc, setDesc] = useState(e.desc)
  const [valor, setValor] = useState(moneyToInput(e.valor))
  const [cat, setCat] = useState(e.categoria)
  const [date, setDate] = useState(e.date)
  /** categoria escolhida à mão (e gasto <-> entrada) só nos lançamentos comuns (conta paga, compra do mês, salário e ajuste têm a deles) */
  const free = !e.origem
  const [kind, setKind] = useState(e.kind)
  const catVazia = kind === 'gasto' ? 'outros' : 'extra'
  /** entrada comum ou de "a receber": dá pra dizer que foi alguém devolvendo um empréstimo */
  const podeDevol = e.kind === 'entrada' && (!e.origem || e.origem.tipo === 'receber')
  const eraDevol = e.origem?.tipo === 'receber' && !!(e.origem.item?.emprestimo || e.origem.devolucao)
  const [devol, setDevol] = useState(eraDevol)
  const save = () => {
    const v = parseMoney(valor)
    if (v <= 0) return app.log('[ !! ] informe o valor')
    if (!date) return app.log('[ !! ] escolha a data')
    const patch: Partial<Entry> = { desc: desc.trim() || e.desc, valor: v, date, ...(free ? { kind, categoria: norm(cat) || catVazia } : {}) }
    // foi devolução de empréstimo? (não conta como renda)
    if (podeDevol && devol !== eraDevol) {
      const o = e.origem
      if (o?.tipo === 'receber' && o.item) patch.origem = { ...o, item: { ...o.item, emprestimo: devol } }
      else if (devol) patch.origem = { tipo: 'receber', devolucao: true }
      else patch.origem = undefined
      if (!(o?.tipo === 'receber' && o.item)) patch.categoria = devol ? 'devolução' : 'extra'
      if (devol) patch.kind = 'entrada'
    }
    app.commitFin({ ...app.fin, entries: app.fin.entries.map((x) => (x.id === e.id ? { ...x, ...patch } : x)) }, '[ ok ] lançamento atualizado')
    onDone()
  }
  const del = () => {
    const undo = canUndoPayment(app.fin, e)
    app.commitFin(
      removeEntry(app.fin, e.id),
      undo
        ? '[ ok ] apagado: a conta voltou pro cofre'
        : e.origem?.tipo === 'compra'
          ? '[ ok ] apagado: a compra voltou pro cofre'
          : e.origem?.tipo === 'salario' && e.origem.item
            ? '[ ok ] apagado: o salário voltou pra a receber'
            : '[ ok ] lançamento apagado',
    )
  }
  const note =
    e.origem?.tipo === 'conta'
      ? 'pagamento de conta: apagar desfaz o pagamento (a conta volta pro cofre).'
      : e.origem?.tipo === 'compra'
        ? 'compra do mês: apagar desmarca o "comprei".'
        : e.origem?.tipo === 'emprestimo'
          ? 'empréstimo: saiu da conta mas não conta como gasto. apagar tira também de a receber.'
          : e.origem?.tipo === 'ajuste'
          ? isOpenAdjust(e)
            ? 'ajuste de saldo: dinheiro que saiu sem ser lançado. lembrou com o que foi? use "lembrou com o que foi?" aqui embaixo: o gasto entra na categoria e o saldo não muda.'
            : isOpenIncomeAdjust(e)
              ? 'ajuste de saldo: dinheiro que entrou sem ser lançado. foi o salário? um pix? use "lembrou de onde veio?" aqui embaixo: vira a entrada certa e o saldo não muda.'
              : e.origem.correcao
                ? 'correção de digitação: mexe no "em conta", mas não conta como entrada nem saída do mês.'
                : 'ajuste de saldo: mexe direto no "em conta".'
          : e.origem?.tipo === 'salario'
            ? e.origem.reabre
              ? 'salário que caiu antes do dia e abriu o mês novo: dá pra corrigir valor e data; apagar volta pro mês anterior.'
              : e.origem.item
                ? 'salário que atrasou (veio de "a receber"): apagar devolve ele pra lista de a receber.'
                : 'salário: se caiu outro valor ou em outro dia, corrija aqui; se não caiu, apague (ou use [ não caiu ] no mês financeiro, que deixa ele em "a receber").'
            : e.origem?.tipo === 'receber'
              ? 'veio de "a receber": apagar devolve ele pra lista de a receber.'
              : null
  return (
    <FormBox>
      {free ? (
        <Segmented
          flat
          options={[
            { id: 'gasto', label: '- gasto' },
            { id: 'entrada', label: '+ entrada' },
          ]}
          value={kind}
          onChange={(k) => {
            setKind(k)
            // a categoria de um lado não serve pro outro
            if (k !== e.kind) setCat('')
            else setCat(e.categoria)
          }}
        />
      ) : note ? (
        <WithHelp help={note}>
          <p className="text-xs font-bold">editar {e.kind === 'gasto' ? 'gasto' : 'entrada'}</p>
        </WithHelp>
      ) : (
        <p className="text-xs font-bold">editar {e.kind === 'gasto' ? 'gasto' : 'entrada'}</p>
      )}
      <div className="grid grid-cols-[1fr_130px] gap-2">
        <Labeled label="descrição">
          <Field value={desc} onChange={(ev) => setDesc(ev.target.value)} />
        </Labeled>
        <Labeled label="valor">
          <MoneyField value={valor} onChange={setValor} onEnter={save} />
        </Labeled>
      </div>
      {free && kind === 'gasto' && (
        <Labeled label="categoria" help={HELP_CATEGORIA}>
          <CatPicker value={cat} onChange={setCat} />
        </Labeled>
      )}
      {free && kind === 'entrada' && !devol && (
        <Labeled label="tipo (opcional)" help={HELP_TIPO}>
          <IncomeCatPicker value={cat} onChange={setCat} />
        </Labeled>
      )}
      {podeDevol && kind === 'entrada' && (
        <OptToggle on={devol} onChange={setDevol}>
          foi alguém me devolvendo dinheiro que eu emprestei (não conta como renda: vai pra &quot;empréstimos&quot; no resumo)
        </OptToggle>
      )}
      <Labeled label="data">
        <Field type="date" value={date} max={app.today} onChange={(ev) => setDate(ev.target.value)} className="w-44" />
      </Labeled>
      <div className="flex flex-wrap items-center gap-2">
        <BlockBtn tone="neon" size="sm" onClick={save}>
          [ salvar ]
        </BlockBtn>
        <TxtBtn onClick={onDone}>cancelar</TxtBtn>
        <span className="ml-auto">
          <ConfirmDelete label="apagar" onConfirm={del} />
        </span>
      </div>
      {isOpenAdjust(e) && <ClassifyAdjust e={e} onDone={onDone} />}
      {isOpenIncomeAdjust(e) && <ClassifyIncome e={e} onDone={onDone} />}
      {(isOpenAdjust(e) || isOpenIncomeAdjust(e)) && <AjusteEraErro e={e} onDone={onDone} />}
    </FormBox>
  )
}

/** linha de lançamento: tocar abre a edição ali mesmo (valor, descrição, categoria, data ou apagar) */
function EntryRow({ e, showDate }: { e: Entry; showDate?: boolean }) {
  const app = useApp()
  const [edit, setEdit] = useState(false)
  if (edit) return <EntryEditor e={e} onDone={() => setEdit(false)} />
  const plus = e.kind === 'entrada'
  return (
    <button
      type="button"
      onClick={() => setEdit(true)}
      aria-label={`editar ${e.desc}`}
      className="flex min-h-[46px] w-full items-center gap-2 border-b border-dashed border-linha/40 py-1 text-left text-sm last:border-b-0 active:bg-claro"
    >
      {showDate && <span className="w-10 shrink-0 text-[11px] text-tinta-suave">{e.date === app.today ? 'hoje' : finDate(e.date, app.today)}</span>}
      <span className="min-w-0 flex-1 truncate">
        {e.desc} <span className="text-[11px] text-tinta-suave">[{e.categoria}]</span>
      </span>
      <span className="flex shrink-0 flex-col items-end leading-tight">
        <b className={plus ? 'bg-destaque px-1' : ''}>
          {plus ? '+' : '-'}
          {brl(e.valor)}
        </b>
        <span className="text-[10px] font-bold text-tinta-suave">[ editar ]</span>
      </span>
    </button>
  )
}

/**
 * voltou pro app no meio do mês: o que saiu antes disso e não foi lançado não aparece no "saiu".
 * dizendo quanto tinha antes do mês começar, o app mostra esse resto como "saiu antes de voltar pro app" e a conta fecha.
 */
function AntesDoApp() {
  const app = useApp()
  const f = app.fin
  const [edit, setEdit] = useState(false)
  const [v, setV] = useState(f.antesDoApp != null ? moneyToInput(f.antesDoApp) : '')
  const salvar = () => {
    if (!v.trim()) return app.log('[ !! ] digite quanto tinha (pode ser 0)')
    const valor = parseMoney(v)
    app.setFin((x) => informarAntes(x, valor, app.today))
    app.log('[ ok ] agora o saiu do mês conta o que saiu antes de voltar pro app')
    setEdit(false)
  }
  const dia = finDate(f.cycleStart || f.inicio, app.today)
  if (f.antesDoApp != null && !edit)
    return (
      <p className="mt-2 text-[11px] text-tinta-suave">
        antes do dia {dia} você tinha <b>{brl(f.antesDoApp)}</b>.{' '}
        <TxtBtn className="inline-flex min-h-0" onClick={() => setEdit(true)}>
          mudar
        </TxtBtn>
      </p>
    )
  return (
    <div className="mt-3 space-y-2 moldura bg-claro p-3 text-xs">
      <p>
        <b>sobrou demais?</b> você voltou pro app {f.inicio ? `no dia ${finDate(f.inicio, app.today)}` : 'agora'}, no meio do mês. o que saiu entre o dia {dia} e esse dia e não
        foi lançado não entra no <b>saiu</b>, então o <b>sobrou</b> fica maior do que foi.
      </p>
      <p>
        quanto tinha na conta <b>antes do dia {dia}</b> (antes do salário cair)? o resto vira &quot;saiu antes de voltar pro app&quot; e vai diminuindo conforme você
        lança os gastos dessas datas.
      </p>
      <div className="flex items-end gap-2">
        <Labeled label="tinha" className="flex-1">
          <MoneyField value={v} onChange={setV} onEnter={salvar} placeholder="ex: 0,00" />
        </Labeled>
        <BlockBtn tone="neon" size="sm" onClick={salvar}>
          [ salvar ]
        </BlockBtn>
      </div>
      {edit && <TxtBtn onClick={() => setEdit(false)}>cancelar</TxtBtn>}
    </div>
  )
}

function Extrato({ c }: { c: FinanceCalc }) {
  const app = useApp()
  const f = app.fin
  /** 0 = este mês, 1 = o anterior... */
  const [back, setBack] = useState(0)
  const start = useMemo(() => {
    let s = c.start
    for (let i = 0; i < back; i++) s = prevCycleStart(s, f.diaPagamento)
    return s
  }, [back, c.start, f.diaPagamento])
  // o mês anterior termina onde o atual começou (se o salário caiu antes, o atual começou antes do dia)
  const end = back === 0 ? c.end : back === 1 ? c.start : cycleEnd(start, f.diaPagamento)
  const first = useMemo(() => f.entries.reduce((m, e) => (e.date < m ? e.date : m), f.inicio || c.start), [f.entries, f.inicio, c.start])
  /** saldo no fim de cada dia, como no app do banco: soma de tudo que entrou e saiu até aquele dia */
  const saldoDia = useMemo(() => {
    const porDia = new Map<string, number>()
    for (const e of f.entries) porDia.set(e.date, (porDia.get(e.date) ?? 0) + (e.kind === 'entrada' ? e.valor : -e.valor))
    const out = new Map<string, number>()
    let acc = 0
    for (const d of [...porDia.keys()].sort()) {
      acc += porDia.get(d) ?? 0
      out.set(d, round2(acc))
    }
    return out
  }, [f.entries])

  const list = f.entries.filter((e) => e.date >= start && e.date < end).sort((a, b) => b.date.localeCompare(a.date))
  const r = monthSummary(list)
  const { entrou, saiu } = r
  const cats = r.porCategoria
  const days = [...new Set(list.map((e) => e.date))]

  return (
    <>
      <div className={`${CARD} flex items-center gap-1 p-1.5`}>
        <TxtBtn disabled={start <= first} onClick={() => setBack((b) => b + 1)} title="mês anterior">
          {'<'}
        </TxtBtn>
        <div className="min-w-0 flex-1 text-center">
          <p className="font-pixel text-xl leading-none">{back === 0 ? 'este mês' : cycleLabel(start)}</p>
          <p className="text-[11px] text-tinta-suave">
            {finDate(start, app.today)} a {finDate(lastDay(end), app.today)}
          </p>
        </div>
        <TxtBtn disabled={back === 0} onClick={() => setBack((b) => Math.max(0, b - 1))} title="mês seguinte">
          {'>'}
        </TxtBtn>
      </div>

      <PixelCard
        title="resumo do mês"
        action={
          <TxtBtn
            onClick={() => {
              statsAba.inicial = 'gastos'
              app.setView('stats')
            }}
          >
            gráfico
          </TxtBtn>
        }
        help={
          <>
            <b>entrou</b>: o que você ganhou (salário, extras, pix...). ajuste pra mais entra como &quot;sem origem&quot;.
            <br />
            <b>saiu</b>: o que você gastou (gastos, contas, compras). ajuste pra menos entra como &quot;sem categoria&quot;.
            <br />
            os ajustes do mês <b>se compensam</b>: ajustar pra menos e depois pra mais (ou o contrário) conta só a diferença, então os vai-e-voltas não
            inflam o entrou e o saiu. lembrou o que foi um ajuste? abra ele no extrato: dá pra dizer que foi gasto, empréstimo, salário, pix ou
            devolução, ou que foi erro de digitação.
            <br />
            <b>empréstimos</b> não são gasto nem renda: o dinheiro só saiu e voltou. eles aparecem separados, pra o &quot;entrou&quot; mostrar só o que é
            seu de verdade.
            <br />a soma de tudo é quanto a conta mudou no mês, igual ao app do banco.
          </>
        }
        bodyClass="p-4 text-sm"
      >
        <div className="py-1">
          <div className="flex min-h-[28px] items-center justify-between gap-2">
            <span>entrou</span>
            <b className="bg-destaque px-1">+{brl(entrou)}</b>
          </div>
          {r.semOrigem > 0.005 && (
            <p className="text-[11px] text-tinta-suave">
              {r.renda > 0.005 ? `${brl(r.renda)} lançados + ` : ''}{brl(r.semOrigem)} sem origem (ajuste)
            </p>
          )}
        </div>
        <div className="py-1">
          <div className="flex min-h-[28px] items-center justify-between gap-2">
            <span>saiu</span>
            <b>-{brl(saiu)}</b>
          </div>
          {r.semCategoria > 0.005 && (
            <p className="text-[11px] text-tinta-suave">
              {r.gastos > 0.005 ? `${brl(r.gastos)} lançados + ` : ''}{brl(r.semCategoria)} sem categoria (ajuste)
            </p>
          )}
          {r.antesApp > 0.005 && (
            <p className="text-[11px] text-tinta-suave">
              {brl(r.antesApp)} saíram antes de você voltar pro app: o que entrou menos o que tinha na conta quando você voltou.
            </p>
          )}
        </div>
        {r.ajMais > 0.005 && r.ajMenos > 0.005 && (
          <p className="pb-1 text-[11px] text-tinta-suave">
            ajustes do mês: +{brl(r.ajMais)} e -{brl(r.ajMenos)}, que se compensam
            {r.semOrigem > 0.005 ? ` (sobra +${brl(r.semOrigem)} sem origem)` : r.semCategoria > 0.005 ? ` (sobra -${brl(r.semCategoria)} sem categoria)` : ' (dão zero)'}.
          </p>
        )}
        <div className="mt-1 flex min-h-[36px] items-center justify-between gap-2 border-t-2 border-linha pt-1 font-bold">
          <span>{r.resultado >= 0 ? 'sobrou no mês' : 'gastou mais do que ganhou'}</span>
          <span>{signed(r.resultado)}</span>
        </div>
        {voltouNoMeio(f, start, end, app.today) && <AntesDoApp />}
        {(r.emprestou > 0.005 || r.devolveram > 0.005) && (
          <div className="mt-2 border-t border-dashed border-linha/60 pt-2 text-xs">
            <p className="mb-1 font-bold">empréstimos (fora da conta acima)</p>
            {r.emprestou > 0.005 && (
              <div className="flex min-h-[28px] items-center justify-between">
                <span>você emprestou</span>
                <b>-{brl(r.emprestou)}</b>
              </div>
            )}
            {r.devolveram > 0.005 && (
              <div className="flex min-h-[28px] items-center justify-between">
                <span>te devolveram</span>
                <b>+{brl(r.devolveram)}</b>
              </div>
            )}
            {back === 0 && sum(f.receivables.filter((x) => x.emprestimo).map((x) => x.valor)) > 0.005 && (
              <div className="flex min-h-[28px] items-center justify-between text-tinta-suave">
                <span>ainda te devem</span>
                <b>{brl(round2(sum(f.receivables.filter((x) => x.emprestimo).map((x) => x.valor))))}</b>
              </div>
            )}
          </div>
        )}
      </PixelCard>

      <PixelCard title="pra onde foi" action={<b className="text-sm">{brl(saiu)}</b>}>
        {cats.length === 0 && <p className="text-sm text-tinta-suave">// nenhum gasto neste mês</p>}
        {cats.length > 0 && (
          <div className="mb-2 border-b-2 border-dashed border-linha/60 pb-3">
            <GraficoCategorias cats={cats} total={saiu} />
            <TxtBtn
              className="mt-2"
              onClick={() => {
                statsAba.inicial = 'gastos'
                app.setView('stats')
              }}
            >
              ver mês a mês
            </TxtBtn>
          </div>
        )}
        {cats.map(([cat, v]) => (
          <div key={cat} className="py-1.5 text-sm">
            <div className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 truncate font-bold">{cat}</span>
              <span className="text-[11px] text-tinta-suave">{saiu > 0 ? Math.round((v / saiu) * 100) : 0}% dos gastos</span>
              <b>{brl(v)}</b>
            </div>
            <div className="mt-1">
              <MoneyMeter value={v} max={saiu} />
            </div>
          </div>
        ))}
      </PixelCard>

      <PixelCard title="de onde veio" action={<b className="text-sm">{brl(entrou)}</b>}>
        {r.entradasPorCategoria.length === 0 && <p className="text-sm text-tinta-suave">// nenhuma entrada neste mês</p>}
        {r.entradasPorCategoria.length > 0 && (
          <div className="mb-2 border-b-2 border-dashed border-linha/60 pb-3">
            <GraficoCategorias cats={r.entradasPorCategoria} total={entrou} rotulo="entrou" />
          </div>
        )}
        {r.entradasPorCategoria.map(([cat, v]) => (
          <div key={cat} className="py-1.5 text-sm">
            <div className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 truncate font-bold">{cat}</span>
              <span className="text-[11px] text-tinta-suave">{entrou > 0 ? Math.round((v / entrou) * 100) : 0}% das entradas</span>
              <b>{brl(v)}</b>
            </div>
            <div className="mt-1">
              <MoneyMeter value={v} max={entrou} />
            </div>
          </div>
        ))}
      </PixelCard>

      <PixelCard
        title="lançamentos"
        help="toque num lançamento pra editar ou apagar. ao lado de cada dia aparece o saldo em conta no fim daquele dia, como no app do banco."
      >
        {days.length === 0 && <p className="text-sm text-tinta-suave">// nada lançado neste mês</p>}
        {days.map((d) => (
          <div key={d} className="pt-3">
            <SubTitle>
              <span className="flex items-baseline justify-between gap-2">
                <span>{d === app.today ? 'hoje' : finDate(d, app.today)}</span>
                <span className="font-normal text-tinta-suave">saldo {brl(saldoDia.get(d) ?? 0)}</span>
              </span>
            </SubTitle>
            {list
              .filter((e) => e.date === d)
              .map((e) => (
                <EntryRow key={e.id} e={e} />
              ))}
          </div>
        ))}
      </PixelCard>
    </>
  )
}

/* ---------------- configuração ---------------- */

function Setup() {
  const app = useApp()
  const [saldo, setSaldo] = useState('')
  const [neg, setNeg] = useState(false)
  // sem dia sugerido: um "5" que ninguém mudou deixaria o mês inteiro errado
  const [dia, setDia] = useState('')
  const [renda, setRenda] = useState(moneyToInput(app.fin.renda))
  /** começando nos dias antes do pagamento: o salário já caiu? (aí ele já está no saldo e não pode entrar de novo no dia) */
  const [jaCaiu, setJaCaiu] = useState(false)
  const d = Math.round(Number(dia))
  const diaOk = !!dia.trim() && d >= 1 && d <= 31
  const payday = diaOk ? dueOnOrAfter(app.today, d) : ''
  const naJanela = diaOk && payday > app.today && app.today >= salaryWindowStart(payday)
  /** começando no meio do mês: o mês começou num dia que já passou */
  const comecoMes = diaOk ? dateKey(cycleStartFor(parseKey(app.today), d)) : ''
  const meioDoMes = diaOk && comecoMes < app.today && !(naJanela && jaCaiu)
  const [caiu, setCaiu] = useState(true)
  const [salario, setSalario] = useState('')
  const [antes, setAntes] = useState('')
  const start = () => {
    if (!diaOk) return app.log('[ !! ] diga em que dia o dinheiro cai (1 a 31)')
    if (!saldo.trim()) return app.log('[ !! ] diga quanto tem na conta (pode ser 0)')
    const sal = meioDoMes && caiu ? parseMoney(salario) || parseMoney(renda) : 0
    app.setFin((f) =>
      setupFinance(f, {
        saldo: parseMoney(saldo) * (neg ? -1 : 1),
        dia: d,
        renda: parseMoney(renda),
        today: app.today,
        jaCaiu: naJanela && jaCaiu,
        salario: sal,
        antesDoApp: meioDoMes && antes.trim() ? parseMoney(antes) : undefined,
      }),
    )
    app.log(meioDoMes ? `[ ok ] finanças prontas: lance o que entrou e saiu desde ${finDate(comecoMes, app.today)} com a data certa` : '[ ok ] finanças prontas')
  }
  return (
    <PixelCard
      title="começar"
      help={
        <>
          3 respostas e pronto. o seu &quot;mês&quot; começa no dia em que o dinheiro cai.
          <br />
          <b>em conta</b>: o que você tem de verdade, igual ao app do banco. <b>cofre</b>: a parte que já tem destino até o próximo pagamento (contas,
          limites por categoria, compras do mês). <b>saldo livre</b>: o resto, o que dá pra gastar.
        </>
      }
    >
      <div className="space-y-3">
        <Labeled label="1. quanto tem na conta agora?" help="olhe no app do banco. dá pra ajustar depois a qualquer momento.">
          <MoneyField value={saldo} onChange={setSaldo} />
        </Labeled>
        <NegToggle on={neg} onChange={setNeg} />
        <Labeled label="2. em que dia o dinheiro cai?">
          <Field type="number" inputMode="numeric" min={1} max={31} value={dia} onChange={(e) => setDia(e.target.value)} placeholder="ex: 5" className="w-24" />
        </Labeled>
        {naJanela && (
          <OptToggle on={jaCaiu} onChange={setJaCaiu}>
            o pagamento do dia {finDate(payday, app.today)} já caiu (adiantado) e já está nesse saldo
          </OptToggle>
        )}
        <Labeled
          label="3. quanto você recebe por mês? (opcional)"
          help="entra sozinho todo mês nesse dia e banca o cofre do mês. se vier diferente, é só editar no extrato. deixe vazio se a renda varia."
        >
          <MoneyField value={renda} onChange={setRenda} placeholder="2.500,00" onEnter={start} />
        </Labeled>
        {meioDoMes && (
          <div className="space-y-2 moldura bg-claro p-3 text-xs">
            <p>
              <b>começando no meio do mês?</b> o seu mês começou dia <b>{finDate(comecoMes, app.today)}</b>. o que entrou e saiu desde lá você lança depois,
              com a data certa: como já está no saldo de agora, o &quot;em conta&quot; não muda, mas o entrou, o saiu e os limites do cofre ficam certos.
            </p>
            <OptToggle on={caiu} onChange={setCaiu}>
              o salário deste mês já caiu (dia {finDate(comecoMes, app.today)})
            </OptToggle>
            {caiu && (
              <Labeled label="quanto caiu" help="se deixar vazio, vale o valor do item 3.">
                <MoneyField value={salario} onChange={setSalario} placeholder={renda.trim() ? renda : '0,00'} />
              </Labeled>
            )}
            <Labeled
              label={`quanto tinha na conta antes do dia ${finDate(comecoMes, app.today)}? (opcional)`}
              help={'se souber, o app consegue mostrar o que saiu sem você lançar: fica como "saiu antes de voltar pro app" e vai diminuindo conforme você lança os gastos dessas datas. sem isso, o que você não lançar simplesmente não aparece no saiu.'}
            >
              <MoneyField value={antes} onChange={setAntes} placeholder="ex: 50,00" />
            </Labeled>
          </div>
        )}
        <BlockBtn tone="neon" className="w-full" onClick={start}>
          [ começar ]
        </BlockBtn>
      </div>
    </PixelCard>
  )
}

/** salário deste mês: mostra o que entrou (com [ corrigir ]) ou deixa lançar (atrasou, foi apagado, renda variável) */
function SalaryLine({ c }: { c: FinanceCalc }) {
  const app = useApp()
  const f = app.fin
  const [mode, setMode] = useState<'view' | 'edit' | 'lancar'>('view')
  const sal = f.entries.find((e) => e.origem?.tipo === 'salario' && e.date >= c.start && e.date < c.end) ?? null
  const pendente = f.receivables.find((r) => r.salario)
  if (mode === 'edit' && sal) return <EntryEditor e={sal} onDone={() => setMode('view')} />
  if (mode === 'lancar') return <SalaryForm onDone={() => setMode('view')} />
  // salário que não abriu o mês antes do dia: dá pra dizer que ainda não caiu (o que veio de "a receber" volta pra lá)
  const podeNaoCaiu = sal?.origem?.tipo === 'salario' && !sal.origem.reabre
  const naoCaiu = (e: Entry) =>
    app.commitFin(e.origem?.tipo === 'salario' && e.origem.item ? removeEntry(f, e.id) : salaryNotYet(f, e.id), NOT_YET_MSG)
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs text-tinta-suave">
      <span>
        {sal ? (
          <>
            salário deste mês: <b className="text-tinta">{brl(sal.valor)}</b> em {finDate(sal.date, app.today)}
          </>
        ) : pendente ? (
          <>
            salário deste mês: <b className="text-tinta">ainda não caiu</b> (está em a receber)
          </>
        ) : f.renda > 0 ? (
          `salário: ${brl(f.renda)} todo dia ${pad(f.diaPagamento)}`
        ) : (
          'sem salário fixo'
        )}
      </span>
      {sal ? (
        <span className="flex flex-wrap">
          <TxtBtn onClick={() => setMode('edit')}>corrigir</TxtBtn>
          {podeNaoCaiu && <TxtBtn onClick={() => naoCaiu(sal)}>não caiu</TxtBtn>}
        </span>
      ) : (
        !pendente && <TxtBtn onClick={() => setMode('lancar')}>lançar salário</TxtBtn>
      )}
    </div>
  )
}

function MesConfig({ c }: { c: FinanceCalc }) {
  const app = useApp()
  const f = app.fin
  const [open, setOpen] = useState(false)
  const [dia, setDia] = useState(String(f.diaPagamento))
  const [renda, setRenda] = useState(moneyToInput(f.renda))
  /** mudou o dia: quando cai o próximo salário (o app sugere, você confirma) */
  const [proximo, setProximo] = useState<string | null>(null)
  const ate = daysFromTo(app.today, c.end)
  const d = Math.round(Number(dia))
  const diaOk = d >= 1 && d <= 31
  const mudouDia = diaOk && d !== f.diaPagamento
  const opcoes = mudouDia ? nextPaydayOptions(d, app.today) : null
  const prox = mudouDia ? (proximo && opcoes?.includes(proximo) ? proximo : defaultNextPayday(f, d, app.today)) : c.end
  const save = () => {
    if (!diaOk) return app.log('[ !! ] o dia do pagamento vai de 1 a 31')
    app.commitFin(
      changeConfig(f, d, parseMoney(renda), prox),
      mudouDia ? `[ ok ] pagamento agora todo dia ${pad(d)}: o próximo é ${finDate(prox, app.today)}` : '[ ok ] mês financeiro atualizado',
    )
    setOpen(false)
  }
  return (
    <PixelCard
      title="mês financeiro"
      help={
        <>
          o mês financeiro vai de um dia de pagamento ao outro. no dia do pagamento, o salário entra sozinho no extrato, o que sobrou do saldo livre vai pras
          sobras guardadas e os limites e compras do mês recomeçam.
          <br />
          caiu antes do dia (fim de semana, feriado)? nos 10 dias antes aparece [ o salário já caiu ] no saldo: o mês novo começa no dia em que caiu e
          no dia do pagamento não entra outro.
          <br />
          veio outro valor ou em outro dia? toque em [ corrigir ]. ainda não caiu? [ não caiu ] tira ele do saldo e deixa em &quot;a receber&quot; até cair.
          <br />
          mudou o dia do pagamento? em [ editar ] o app pergunta quando cai o próximo. nada do que já foi lançado muda de mês.
        </>
      }
      action={
        <TxtBtn
          active={open}
          onClick={() => {
            setDia(String(f.diaPagamento))
            setRenda(moneyToInput(f.renda))
            setProximo(null)
            setOpen((o) => !o)
          }}
        >
          {open ? 'fechar' : 'editar'}
        </TxtBtn>
      }
    >
      {!open ? (
        <div className="space-y-1 text-sm">
          <p>
            de <b>{finDate(c.start, app.today)}</b> a <b>{finDate(lastDay(c.end), app.today)}</b> · próximo pagamento em{' '}
            <b>
              {ate} {ate === 1 ? 'dia' : 'dias'}
            </b>
          </p>
          <SalaryLine c={c} />
        </div>
      ) : (
        <div className="space-y-3">
          <Labeled label="dia do pagamento">
            <Field type="number" min={1} max={31} value={dia} onChange={(e) => setDia(e.target.value)} className="w-24" />
          </Labeled>
          {opcoes && (
            <Labeled
              label="quando cai o próximo salário?"
              help="o mês atual continua começando onde começou e vai até esse dia. o que já foi lançado não muda de mês."
            >
              <Segmented flat options={opcoes.map((k) => ({ id: k, label: finDate(k, app.today) }))} value={prox} onChange={setProximo} />
            </Labeled>
          )}
          <Labeled label="salário por mês (opcional)" help="o saldo não muda aqui. pra corrigir o saldo, use [ ajustar ] lá em cima.">
            <MoneyField value={renda} onChange={setRenda} onEnter={save} />
          </Labeled>
          <BlockBtn tone="neon" size="sm" onClick={save}>
            [ salvar ]
          </BlockBtn>
          <div className="space-y-1 border-t-2 border-dashed border-linha pt-3">
            <ConfirmDelete label="apagar tudo das finanças" onConfirm={() => app.commitFin(defaultFinance(), '[ ok ] finanças zeradas')} />
          </div>
        </div>
      )}
    </PixelCard>
  )
}

/* ---------------- tela ---------------- */

type FinTab = 'saldo' | 'cofre' | 'extrato'

export function FinanceScreen() {
  const app = useApp()
  const [tab, setTab] = useState<FinTab>('saldo')
  const c = app.finCalc
  if (!c) {
    return (
      <div className="space-y-4">
        <ScreenHeader path="~/financas" onBack={app.voltar} />
        <Setup />
      </div>
    )
  }
  return (
    <div className="space-y-4">
      <ScreenHeader path="~/financas" onBack={app.voltar} />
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
          <ViradaCard />
          <SaldoCard c={c} onCofre={() => setTab('cofre')} />
          <ComoEstaIndo c={c} />
          <LancarCard c={c} />
          <Ultimos onExtrato={() => setTab('extrato')} />
          <Sugestoes c={c} />
          <AReceber c={c} />
          <Sobras c={c} />
          <MesConfig c={c} />
        </>
      )}
      {tab === 'cofre' && <Cofre c={c} />}
      {tab === 'extrato' && <Extrato c={c} />}
    </div>
  )
}
