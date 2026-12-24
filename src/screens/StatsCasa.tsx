import { useMemo, useState } from 'react'
import type { FinanceState } from '../types'
import { brl } from '../lib'
import { currentEnd, cycleEnd, cycleLabel, monthSummary, prevCycleStart } from '../finance'
import type { MonthSummary } from '../finance'
import { casaData, casaDias, consumoDia, duracaoItem, restoSuprimento, tipoCuidado } from '../casa'
import { PixelCard, Segmented, SubTitle, TxtBtn } from '../ui'
import { useApp } from '../store'

/* ============================================================
   ~/stats: abas "gastos" (o dinheiro mês a mês) e "casa" (pets e despensa)
   ============================================================ */

/** aba com que ~/stats abre (ex.: o [ gráfico ] de ./financas abre direto em gastos); usada uma vez */
export const statsAba = { inicial: '' }

/* ---- gráfico de rosca dos gastos por categoria (usado aqui e no extrato de ./financas) ---- */

/** cores fixas (não mudam com o tema) pra cada fatia ser fácil de achar na legenda */
const CORES_FATIA = ['#E0457B', '#F29B30', '#3F9BD8', '#5DB83C', '#9A62D0', '#E3C21F', '#2BB3A3']
const COR_OUTRAS = '#9A8F94'

export function GraficoCategorias({ cats, total, rotulo = 'saiu' }: { cats: [string, number][]; total: number; rotulo?: string }) {
  if (cats.length === 0 || total <= 0) return null
  const top = cats.slice(0, 6)
  const resto = cats.slice(6).reduce((t, [, v]) => t + v, 0)
  const fatias = [...top.map(([n, v], i) => ({ n, v, cor: CORES_FATIA[i] })), ...(resto > 0.005 ? [{ n: 'outras', v: resto, cor: COR_OUTRAS }] : [])]
  const soma = fatias.reduce((t, f) => t + f.v, 0)
  const R = 15.9155 // circunferência 100: dá pra usar % direto no dasharray
  let acc = 0
  return (
    <div className="flex items-center gap-4">
      <div className="relative w-32 shrink-0">
        <svg viewBox="0 0 42 42" className="block w-full -rotate-90">
          <circle cx="21" cy="21" r={R} fill="none" stroke="var(--color-campo)" strokeWidth="8" />
          {fatias.map((f) => {
            const pct = (f.v / soma) * 100
            const el = <circle key={f.n} cx="21" cy="21" r={R} fill="none" stroke={f.cor} strokeWidth="8" strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={-acc} />
            acc += pct
            return el
          })}
          <circle cx="21" cy="21" r={R + 4} fill="none" stroke="var(--color-linha)" strokeWidth="0.8" />
          <circle cx="21" cy="21" r={R - 4} fill="none" stroke="var(--color-linha)" strokeWidth="0.8" />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight">
          {/* sem centavos e com o R$ em cima: cabe no buraco do donut até R$ 99.999 */}
          <span className="text-[10px] leading-none text-tinta-suave">{rotulo} R$</span>
          <b className="mt-0.5 text-[13px] leading-none tabular-nums">
            {total >= 100000 ? `${Math.round(total / 1000).toLocaleString('pt-BR')} mil` : Math.round(total).toLocaleString('pt-BR')}
          </b>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-1 text-xs">
        {fatias.map((f) => (
          <li key={f.n} className="flex items-center gap-1.5">
            <span className="h-3 w-3 shrink-0 border border-linha" style={{ backgroundColor: f.cor }} />
            <span className="min-w-0 flex-1 truncate">{f.n}</span>
            <b className="shrink-0 tabular-nums">{Math.round((f.v / total) * 100)}%</b>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** os últimos N meses financeiros (do mais antigo pro atual), com o resumo de cada um */
function mesesFinanceiros(f: FinanceState, n: number): { start: string; end: string; label: string; r: MonthSummary }[] {
  if (!f.cycleStart) return []
  const out: { start: string; end: string; label: string; r: MonthSummary }[] = []
  let start = f.cycleStart
  let end = currentEnd(f)
  for (let i = 0; i < n; i++) {
    const s = start
    const e = end
    out.unshift({ start: s, end: e, label: cycleLabel(s).slice(0, 3), r: monthSummary(f.entries.filter((x) => x.date >= s && x.date < e)) })
    end = start
    start = prevCycleStart(start, f.diaPagamento)
    // o mês de antes termina onde este começou (o fim calculado pode passar um pouco: o daqui manda)
    if (cycleEnd(start, f.diaPagamento) < end) end = cycleEnd(start, f.diaPagamento)
  }
  // meses antes de começar a usar o app não entram (ficam todos zerados)
  const primeiro = out.findIndex((m) => m.r.saiu > 0 || m.r.entrou > 0)
  return primeiro < 0 ? out.slice(-1) : out.slice(primeiro)
}

/** gráfico de barras do que saiu em cada mês: tocar numa barra mostra o mês embaixo */
export function GastosView() {
  const app = useApp()
  const f = app.fin
  const meses = useMemo(() => mesesFinanceiros(f, 6), [f])
  const [sel, setSel] = useState<number | null>(null)
  /** as barras mostram o que saiu ou o que entrou */
  const [lado, setLado] = useState<'saiu' | 'entrou'>('saiu')
  if (!f.cycleStart) {
    return (
      <PixelCard title="gastos">
        <p className="text-sm text-tinta-suave">// configure ./financas pra ver seus gastos aqui</p>
        <TxtBtn className="mt-2" onClick={() => app.setView('financas')}>
          abrir finanças
        </TxtBtn>
      </PixelCard>
    )
  }
  const i = sel ?? meses.length - 1
  const m = meses[i]
  const val = (x: (typeof meses)[number]) => (lado === 'saiu' ? x.r.saiu : x.r.entrou)
  const max = Math.max(1, ...meses.map(val))
  // a média é dos meses fechados (o atual ainda está no meio)
  const comGasto = meses.slice(0, -1).filter((x) => val(x) > 0)
  const media = comGasto.length ? comGasto.reduce((t, x) => t + val(x), 0) / comGasto.length : 0
  const cats = m.r.porCategoria.slice(0, 7)
  const resto = m.r.porCategoria.slice(7).reduce((t, [, v]) => t + v, 0)
  const catMax = Math.max(1, ...cats.map(([, v]) => v), resto)

  return (
    <>
      <PixelCard
        title={lado === 'saiu' ? 'quanto saiu por mês' : 'quanto entrou por mês'}
        help="cada barra é um mês financeiro (do dia do pagamento ao próximo). saiu: gastos, contas, compras e ajustes pra menos. entrou: salário, extras, pix e ajustes pra mais. empréstimos não contam. toque numa barra pra ver o mês."
      >
        <div className="mb-3">
          <Segmented
            flat
            options={[
              { id: 'saiu', label: 'saiu' },
              { id: 'entrou', label: 'entrou' },
            ]}
            value={lado}
            onChange={setLado}
          />
        </div>
        {/* barras: uma cor só (a barra do tema), base reta, a do mês escolhido em destaque */}
        <div className="flex h-36 items-end gap-2 border-b-2 border-linha" role="list" aria-label="gastos por mês">
          {meses.map((x, k) => {
            const on = k === i
            const h = val(x) > 0 ? Math.max(4, (val(x) / max) * 100) : 0
            return (
              <button
                key={x.start}
                type="button"
                role="listitem"
                onClick={() => setSel(k)}
                aria-pressed={on}
                aria-label={`${cycleLabel(x.start)}: ${lado} ${brl(val(x))}`}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
              >
                {on && <span className="text-[10px] font-bold tabular-nums leading-none">{Math.round(val(x))}</span>}
                <span className={`block w-full max-w-[34px] ${on ? 'bg-forte' : 'bg-barra'}`} style={{ height: `${h}%` }} />
              </button>
            )
          })}
        </div>
        <div className="mt-1 flex gap-2">
          {meses.map((x, k) => (
            <span key={x.start} className={`min-w-0 flex-1 text-center text-[11px] font-bold ${k === i ? '' : 'text-tinta-suave'}`}>
              {x.label}
            </span>
          ))}
        </div>
        {/* o mês escolhido em números */}
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="moldura bg-campo px-1 py-2">
            <p className="text-[11px] text-tinta-suave">entrou</p>
            <p className="text-sm font-bold tabular-nums">{brl(m.r.entrou)}</p>
          </div>
          <div className="moldura bg-campo px-1 py-2">
            <p className="text-[11px] text-tinta-suave">saiu</p>
            <p className="text-sm font-bold tabular-nums">{brl(m.r.saiu)}</p>
          </div>
          <div className="moldura bg-campo px-1 py-2">
            <p className="text-[11px] text-tinta-suave">{m.r.resultado >= 0 ? 'sobrou' : 'faltou'}</p>
            <p className={`text-sm font-bold tabular-nums ${m.r.resultado < 0 ? 'text-perigo' : ''}`}>{brl(Math.abs(m.r.resultado))}</p>
          </div>
        </div>
        {comGasto.length > 0 && (
          <p className="mt-2 text-xs text-tinta-suave">
            média: <b className="text-tinta">{brl(media)}</b> nos meses fechados
            {i < meses.length - 1 && val(m) > 0 && media > 0 && ` · ${cycleLabel(m.start)} ficou ${val(m) > media ? `${Math.round((val(m) / media - 1) * 100)}% acima` : `${Math.round((1 - val(m) / media) * 100)}% abaixo`}`}
          </p>
        )}
      </PixelCard>

      <PixelCard title={`pra onde foi · ${cycleLabel(m.start)}`} help="os gastos do mês por categoria, do maior pro menor. 'sem categoria (ajuste)' é o que saiu num ajuste de saldo sem dizer com o quê.">
        {cats.length === 0 ? (
          <p className="text-sm text-tinta-suave">// nenhum gasto nesse mês</p>
        ) : (
          <div className="space-y-2">
            <div className="mb-3 border-b-2 border-dashed border-linha/60 pb-3">
              <GraficoCategorias cats={m.r.porCategoria} total={m.r.saiu} />
            </div>
            {[...cats, ...(resto > 0 ? ([['outras', resto]] as [string, number][]) : [])].map(([nome, v]) => (
              <div key={nome}>
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="min-w-0 truncate font-bold">{nome}</span>
                  <span className="shrink-0 tabular-nums">
                    {brl(v)} <span className="text-tinta-suave">· {Math.round((v / Math.max(1, m.r.saiu)) * 100)}%</span>
                  </span>
                </div>
                <div className="mt-0.5 h-2.5 moldura bg-campo">
                  <div className="h-full bg-barra" style={{ width: `${Math.max(2, (v / catMax) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </PixelCard>

      <PixelCard title={`de onde veio · ${cycleLabel(m.start)}`} help="as entradas do mês por categoria. 'sem origem (ajuste)' é o que entrou num ajuste de saldo sem dizer de onde.">
        {m.r.entradasPorCategoria.length === 0 ? (
          <p className="text-sm text-tinta-suave">// nenhuma entrada nesse mês</p>
        ) : (
          <div className="space-y-2">
            <div className="mb-3 border-b-2 border-dashed border-linha/60 pb-3">
              <GraficoCategorias cats={m.r.entradasPorCategoria} total={m.r.entrou} rotulo="entrou" />
            </div>
            {m.r.entradasPorCategoria.map(([nome, v]) => (
              <div key={nome}>
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="min-w-0 truncate font-bold">{nome}</span>
                  <span className="shrink-0 tabular-nums">
                    {brl(v)} <span className="text-tinta-suave">· {Math.round((v / Math.max(1, m.r.entrou)) * 100)}%</span>
                  </span>
                </div>
                <div className="mt-0.5 h-2.5 moldura bg-campo">
                  <div className="h-full bg-barra" style={{ width: `${Math.max(2, (v / Math.max(1, m.r.entradasPorCategoria[0][1])) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </PixelCard>
    </>
  )
}

/** pets (cuidados e ração) e despensa (o que mais compra, quanto dura, o que mais acaba) */
export function CasaView() {
  const app = useApp()
  const { pets: p, despensa: d, today } = app
  const ha = (dias: number) => (x: string) => casaDias(x, today) >= 0 && casaDias(x, today) < dias

  const maisComprados = [...d.itens]
    .map((it) => ({ it, n: new Set(it.compras).size, dur: duracaoItem(it) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || a.it.nome.localeCompare(b.it.nome))
    .slice(0, 6)
  const maxN = Math.max(1, ...maisComprados.map((x) => x.n))
  const comprasMes = d.itens.reduce((t, it) => t + new Set(it.compras.filter(ha(30))).size, 0)
  const acabouMes = d.itens.reduce((t, it) => t + it.acabou.filter(ha(30)).length, 0)
  const faltando = d.itens.filter((i) => i.estado !== 'tem').length

  return (
    <>
      {app.petsLigado && (
      <PixelCard title="pets" help="os cuidados feitos nos últimos 12 meses, o último de cada pet e quanto de ração/areia eles usam por mês (pelo consumo que você pôs em ./pets).">
        {p.pets.length === 0 ? (
          <p className="text-sm text-tinta-suave">// nenhum pet em ./pets ainda</p>
        ) : (
          <div className="space-y-3">
            {p.pets.map((pet) => {
              const cuid = p.cuidados.filter((c) => c.petId === pet.id)
              const feitos = cuid.flatMap((c) => c.feito.filter(ha(365)).map((dia) => ({ dia, c })))
              const ultimo = feitos.sort((a, b) => (a.dia < b.dia ? 1 : -1))[0]
              const porTipo = new Map<string, number>()
              for (const x of feitos) porTipo.set(tipoCuidado(x.c.tipo).label, (porTipo.get(tipoCuidado(x.c.tipo).label) ?? 0) + 1)
              return (
                <div key={pet.id} className="border-b-2 border-dashed border-linha pb-2 last:border-b-0 last:pb-0">
                  <p className="text-sm font-bold">{pet.nome || 'sem nome'}</p>
                  <p className="text-xs text-tinta-suave">
                    {feitos.length} cuidado{feitos.length === 1 ? '' : 's'} em 12 meses
                    {ultimo && ` · último: ${ultimo.c.nome || tipoCuidado(ultimo.c.tipo).label} em ${casaData(ultimo.dia)}`}
                  </p>
                  {porTipo.size > 0 && (
                    <p className="mt-1 flex flex-wrap gap-1.5 text-[11px]">
                      {[...porTipo.entries()].map(([t, n]) => (
                        <span key={t} className="moldura bg-campo px-1.5">
                          {t} x{n}
                        </span>
                      ))}
                    </p>
                  )}
                </div>
              )
            })}
            {p.suprimentos.some((s) => consumoDia(s, p.pets) > 0) && (
              <>
                <SubTitle>ração e areia</SubTitle>
                {p.suprimentos
                  .filter((s) => consumoDia(s, p.pets) > 0)
                  .map((s) => {
                    const dia = consumoDia(s, p.pets)
                    const mes = dia * 30
                    const pacoteTot = s.pacote * (s.unidade === 'kg' ? 1000 : 1)
                    const r = restoSuprimento(s, p.pets, today)
                    return (
                      <p key={s.id} className="text-xs">
                        <b>{s.nome}</b>: {s.unidade === 'kg' ? `${(mes / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg` : `${Math.round(mes)} un`} por mês
                        {pacoteTot > 0 && <span className="text-tinta-suave"> · ~{(mes / pacoteTot).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} pacote(s)</span>}
                        {r && <span className="text-tinta-suave"> · dura até {casaData(r.fim)}</span>}
                      </p>
                    )
                  })}
              </>
            )}
          </div>
        )}
      </PixelCard>
      )}

      <PixelCard title="despensa" help="o que você mais compra (cada marcação de comprado conta) e quanto cada coisa costuma durar, aprendido do 'acabou' e das compras.">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="moldura bg-campo px-1 py-2">
            <p className="font-pixel text-2xl leading-none">{comprasMes}</p>
            <p className="mt-1 text-[11px] text-tinta-suave">compras em 30 dias</p>
          </div>
          <div className="moldura bg-campo px-1 py-2">
            <p className="font-pixel text-2xl leading-none">{acabouMes}</p>
            <p className="mt-1 text-[11px] text-tinta-suave">acabaram em 30 dias</p>
          </div>
          <div className="moldura bg-campo px-1 py-2">
            <p className="font-pixel text-2xl leading-none">{faltando}</p>
            <p className="mt-1 text-[11px] text-tinta-suave">faltando agora</p>
          </div>
        </div>
        {maisComprados.length === 0 ? (
          <p className="mt-3 text-sm text-tinta-suave">// marque compras na lista de ./casa (despensa) e elas aparecem aqui</p>
        ) : (
          <>
            <SubTitle>o que você mais compra</SubTitle>
            <div className="space-y-2">
              {maisComprados.map(({ it, n, dur }) => (
                <div key={it.id}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="min-w-0 truncate font-bold">{it.nome}</span>
                    <span className="shrink-0 tabular-nums">
                      {n}x{dur && <span className="text-tinta-suave"> · {dur.base === 'acabou' ? `dura ~${dur.dias}d` : `a cada ~${dur.dias}d`}</span>}
                    </span>
                  </div>
                  <div className="mt-0.5 h-2.5 moldura bg-campo">
                    <div className="h-full bg-barra" style={{ width: `${(n / maxN) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </PixelCard>
    </>
  )
}
