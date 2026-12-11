import { useMemo, useState } from 'react'
import type { FinanceState } from '../types'
import { brl } from '../lib'
import { currentEnd, cycleEnd, cycleLabel, monthSummary, prevCycleStart } from '../finance'
import type { MonthSummary } from '../finance'
import { casaData, casaDias, consumoDia, duracaoItem, restoSuprimento, tipoCuidado } from '../casa'
import { PixelCard, SubTitle, TxtBtn } from '../ui'
import { useApp } from '../store'

/* ============================================================
   ~/stats: abas "gastos" (o dinheiro mês a mês) e "casa" (pets e despensa)
   ============================================================ */

/** aba com que ~/stats abre (ex.: o [ gráfico ] de ./financas abre direto em gastos); usada uma vez */
export const statsAba = { inicial: '' }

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
  const max = Math.max(1, ...meses.map((x) => x.r.saiu))
  // a média é dos meses fechados (o atual ainda está no meio)
  const comGasto = meses.slice(0, -1).filter((x) => x.r.saiu > 0)
  const media = comGasto.length ? comGasto.reduce((t, x) => t + x.r.saiu, 0) / comGasto.length : 0
  const cats = m.r.porCategoria.slice(0, 7)
  const resto = m.r.porCategoria.slice(7).reduce((t, [, v]) => t + v, 0)
  const catMax = Math.max(1, ...cats.map(([, v]) => v), resto)

  return (
    <>
      <PixelCard
        title="quanto saiu por mês"
        help="cada barra é um mês financeiro (do dia do pagamento ao próximo): gastos, contas, compras e ajustes pra menos. empréstimos não contam. toque numa barra pra ver o mês."
      >
        {/* barras: uma cor só (a barra do tema), base reta, a do mês escolhido em destaque */}
        <div className="flex h-36 items-end gap-2 border-b-2 border-linha" role="list" aria-label="gastos por mês">
          {meses.map((x, k) => {
            const on = k === i
            const h = x.r.saiu > 0 ? Math.max(4, (x.r.saiu / max) * 100) : 0
            return (
              <button
                key={x.start}
                type="button"
                role="listitem"
                onClick={() => setSel(k)}
                aria-pressed={on}
                aria-label={`${cycleLabel(x.start)}: saiu ${brl(x.r.saiu)}`}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
              >
                {on && <span className="text-[10px] font-bold tabular-nums leading-none">{Math.round(x.r.saiu)}</span>}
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
            {i < meses.length - 1 && m.r.saiu > 0 && media > 0 && ` · ${cycleLabel(m.start)} ficou ${m.r.saiu > media ? `${Math.round((m.r.saiu / media - 1) * 100)}% acima` : `${Math.round((1 - m.r.saiu / media) * 100)}% abaixo`}`}
          </p>
        )}
      </PixelCard>

      <PixelCard title={`pra onde foi · ${cycleLabel(m.start)}`} help="os gastos do mês por categoria, do maior pro menor. 'sem categoria (ajuste)' é o que saiu num ajuste de saldo sem dizer com o quê.">
        {cats.length === 0 ? (
          <p className="text-sm text-tinta-suave">// nenhum gasto nesse mês</p>
        ) : (
          <div className="space-y-2">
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
          <p className="mt-3 text-sm text-tinta-suave">// marque compras na lista de ./despensa e elas aparecem aqui</p>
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
