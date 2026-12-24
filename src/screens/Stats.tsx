import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { DiaryEntry, MoodId } from '../types'
import { addDays, brl, dateKey, dayStat, diasDoHabito, marksBetween, norm, parseKey, shortDate, weekLabel, weekStart } from '../lib'
import type { DayStat } from '../lib'
import { DIAS, TODOS_HUMORES, daysLabel } from '../data'
import { Badge, CARD, Emoticon, HpBar, PixelCard, ScreenHeader, Segmented, SubTitle, Tag, TxtBtn, WithHelp } from '../ui'
import { useApp } from '../store'
import { CasaView, GastosView, statsAba } from './StatsCasa'
import { ConquistasView } from '../ganhou'

/* ============================================================
   ~/stats — progresso e métricas, calculados a partir do que fica
   arquivado: tarefas, hábitos, cronograma, diário, gastos (finanças) e casa (pets e despensa)
   ============================================================ */

type StatsTab = 'semana' | 'habitos' | 'gastos' | 'casa' | 'conquistas' | 'arquivo'

function countMoods(list: DiaryEntry[]) {
  // a calma só aparece se tiver log antigo com ela
  return TODOS_HUMORES.map((m) => ({ id: m.id, n: list.filter((e) => e.mood === m.id).length })).filter((m) => m.n > 0 || (m.id !== 'calma' && m.id !== 'chapado'))
}

/** humor mais frequente do dia (empate: o mais recente) */
function dayMood(list: DiaryEntry[]): MoodId | null {
  const withMood = list.filter((e) => e.mood).sort((a, b) => a.time.localeCompare(b.time))
  if (!withMood.length) return null
  const counts = new Map<MoodId, number>()
  let best: MoodId | null = null
  let bestN = 0
  for (const e of withMood) {
    const n = (counts.get(e.mood!) ?? 0) + 1
    counts.set(e.mood!, n)
    if (n >= bestN) {
      best = e.mood
      bestN = n
    }
  }
  return best
}

const pctOf = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0)

const Tile = ({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) => (
  <div className={`${CARD} p-3`}>
    <p className="text-[11px] font-bold leading-tight">{label}</p>
    <p className="mt-1 font-pixel text-3xl leading-none">{value}</p>
    {sub && <p className="mt-1 text-[11px] text-tinta-suave">{sub}</p>}
  </div>
)

/** resumo de uma semana (usado na semana atual, nas anteriores e no arquivo) */
function useWeek(ws: Date) {
  const app = useApp()
  const keys = Array.from({ length: 7 }, (_, i) => dateKey(addDays(ws, i)))
  const from = keys[0]
  const to = keys[6]
  const stats = keys.map((k) => dayStat(k, app.routine, app.tasks, app.taskArchive, app.since, app.today))
  const valid = stats.filter((s): s is DayStat => s !== null)
  const planned = valid.reduce((a, s) => a + s.planned, 0)
  const done = valid.reduce((a, s) => a + s.done, 0)
  const routineTotal = valid.reduce((a, s) => a + s.routineTotal, 0)
  const routineDone = valid.reduce((a, s) => a + s.routineDone, 0)
  const tasksDone = valid.reduce((a, s) => a + s.tasksDone, 0)
  const habitMarks = app.habits.reduce((a, h) => a + marksBetween(h, from, to), 0)
  const isCurrent = from === dateKey(weekStart(app.now))
  const snapshot = app.habitWeeks.find((w) => w.weekStart === from)
  const goals = isCurrent
    ? app.habits.filter((h) => h.name.trim()).map((h) => h.checks >= h.goal)
    : (snapshot?.items.map((i) => i.checks >= i.goal) ?? [])
  const xp = keys.reduce((a, k) => a + (app.xpLog[k] ?? 0), 0)
  const entries = app.diary.filter((e) => e.date >= from && e.date <= to)
  return { keys, from, to, stats, planned, done, routineTotal, routineDone, tasksDone, habitMarks, goals, xp, entries, hasData: valid.length > 0 }
}

/* ---------------- semana ---------------- */

function WeekView() {
  const app = useApp()
  const [offset, setOffset] = useState(0)
  const ws = weekStart(addDays(app.now, offset * 7))
  const w = useWeek(ws)
  const moods = countMoods(w.entries)
  const best =
    [...w.entries]
      .filter((e) => e.text.trim())
      .sort((a, b) => {
        const good = (e: DiaryEntry) => (e.mood === 'feliz' || e.mood === 'calma' ? 1 : 0)
        return good(b) - good(a) || b.text.length - a.text.length
      })[0] ?? null

  return (
    <>
      <div className={`${CARD} flex items-center justify-between gap-2 p-2`}>
        <TxtBtn onClick={() => setOffset(offset - 1)} title="semana anterior">
          {'<'}
        </TxtBtn>
        <div className="min-w-0 text-center">
          <p className="truncate font-pixel text-xl leading-none">{offset === 0 ? 'esta semana' : weekLabel(ws)}</p>
          <p className="mt-0.5 text-[11px] text-tinta-suave">
            {shortDate(w.from)} a {shortDate(w.to)}
          </p>
        </div>
        <TxtBtn onClick={() => setOffset(Math.min(0, offset + 1))} disabled={offset >= 0} title="próxima semana">
          {'>'}
        </TxtBtn>
      </div>

      <PixelCard
        title="dia a dia"
        action={<span className="text-xs font-bold">{pctOf(w.done, w.planned)}% feito</span>}
        help="a barra de cada dia mostra quanto do que tinha pra fazer (cronograma fixo + tarefas) foi feito. a tarefa conta no dia em que você fez: se era de outro dia, ela sobe a barra de hoje e o dia marcado fica como não feito."
      >
        <div className="grid grid-cols-7 gap-1.5">
          {w.keys.map((k, i) => {
            const s = w.stats[i]
            const pct = s ? pctOf(s.done, s.planned) : 0
            const mood = dayMood(app.diary.filter((e) => e.date === k))
            const isToday = k === app.today
            return (
              <div key={k} className="flex flex-col items-center gap-1">
                <span className={`px-0.5 text-[11px] font-bold ${isToday ? 'bg-forte text-white' : ''}`}>{DIAS[parseKey(k).getDay()]}</span>
                <div className={`flex h-24 w-full items-end moldura ${s ? 'bg-campo' : 'border-dashed bg-transparent'}`}>
                  {s && s.planned > 0 && <div className="w-full bg-barra" style={{ height: `${Math.max(pct, 4)}%` }} />}
                </div>
                <span className="text-[11px] font-bold">{s ? (s.planned ? `${pct}%` : '–') : '·'}</span>
                <span className="flex h-4 items-center">{mood && <Emoticon id={mood} size="sm" />}</span>
              </div>
            )
          })}
        </div>
      </PixelCard>

      {!w.hasData && <p className="text-center text-sm">// sem dados nessa semana</p>}

      <div className="grid grid-cols-2 gap-3">
        <Tile label="tarefas concluídas" value={w.tasksDone} />
        <Tile label="cronograma fixo" value={`${w.routineDone}/${w.routineTotal}`} sub={w.routineTotal ? `${pctOf(w.routineDone, w.routineTotal)}% cumprido` : undefined} />
        <div className="col-span-2">
          <Tile label="marcações de hábito" value={w.habitMarks} sub={w.goals.length ? `${w.goals.filter(Boolean).length}/${w.goals.length} metas batidas` : undefined} />
        </div>
      </div>

      <PixelCard title="humor da semana">
        <div className="flex flex-wrap gap-4 text-sm">
          {moods.map((m) => (
            <span key={m.id} className={`flex items-center gap-1 ${m.n ? '' : 'opacity-30'}`}>
              <Emoticon id={m.id} size="sm" />
              <b>x{m.n}</b>
            </span>
          ))}
        </div>
      </PixelCard>

      <PixelCard title="retrato do diário">
        {best ? (
          <blockquote className="border-l-4 border-linha bg-claro p-3 text-sm leading-relaxed">
            <p className="mb-1 flex items-center gap-1 text-[11px] font-bold text-tinta-suave">
              {best.mood && <Emoticon id={best.mood} size="sm" />} melhor dia: {shortDate(best.date)}
            </p>
            <p className="whitespace-pre-wrap">{best.text.length > 200 ? `${best.text.slice(0, 200)}...` : best.text}</p>
          </blockquote>
        ) : (
          <p className="text-sm text-tinta-suave">// nada no diário nessa semana</p>
        )}
      </PixelCard>
    </>
  )
}

/* ---------------- hábitos ---------------- */

type Cell = 'hit' | 'part' | 'miss' | 'none'
const CELL_CLASS: Record<Cell, string> = {
  hit: 'bg-barra',
  part: 'bg-destaque',
  miss: 'bg-campo',
  none: 'border-dashed bg-transparent',
}

function HabitsProgress() {
  const app = useApp()
  const ws = weekStart(app.now)
  const past = Array.from({ length: 7 }, (_, i) => dateKey(addDays(ws, -(7 - i) * 7))) // mais antiga -> mais recente
  const byWeek = new Map(app.habitWeeks.map((w) => [w.weekStart, w]))
  const live = app.habits.filter((h) => h.name.trim())

  return (
    <>
      <WithHelp
        className={`${CARD} p-3`}
        help={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-bold">
            <span className="flex items-center gap-1">
              <span className="block h-4 w-4 moldura bg-barra" /> meta batida
            </span>
            <span className="flex items-center gap-1">
              <span className="block h-4 w-4 moldura bg-destaque" /> fez um pouco
            </span>
            <span className="flex items-center gap-1">
              <span className="block h-4 w-4 moldura bg-campo" /> não fez
            </span>
            <span className="flex items-center gap-1">
              <span className="block h-4 w-4 border-2 border-dashed border-linha" /> não existia
            </span>
          </span>
        }
      >
        <p className="text-xs font-bold">últimas 8 semanas de cada hábito</p>
      </WithHelp>

      {live.length === 0 && <p className="text-center text-sm">// nenhum hábito cadastrado</p>}
      {live.map((h) => {
        const cells: Cell[] = [
          ...past.map((wk): Cell => {
            // pelo id (continua certo se o hábito mudou de nome); semanas antigas não tinham id: vale o nome
            const items = byWeek.get(wk)?.items ?? []
            const it = items.find((i) => i.id === h.id) ?? items.find((i) => norm(i.name) === norm(h.name))
            if (!it) return 'none'
            return it.checks >= it.goal ? 'hit' : it.checks > 0 ? 'part' : 'miss'
          }),
          h.checks >= h.goal ? 'hit' : h.checks > 0 ? 'part' : 'miss',
        ]
        // sequência de semanas batendo a meta (a semana atual só conta se já bateu)
        let streak = 0
        for (let i = cells.length - 1; i >= 0; i--) {
          if (cells[i] === 'hit') streak += 1
          else if (i === cells.length - 1) continue
          else break
        }
        return (
          <PixelCard key={h.id} title={h.name} action={<Tag>{daysLabel(diasDoHabito(h))}</Tag>}>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <HpBar value={h.checks} max={h.goal} segments={Math.max(1, h.goal)} />
              <b>
                {h.checks}/{h.goal}
              </b>
              <span className="text-tinta-suave">esta semana</span>
              {h.stars > 0 && <b className="bg-forte px-1 text-white">★ x{h.stars}</b>}
            </div>
            <p className="mt-3 text-[11px] font-bold">últimas 8 semanas</p>
            <div className="mt-1 flex gap-1">
              {cells.map((c, i) => (
                <span key={i} className={`h-7 flex-1 moldura ${CELL_CLASS[c]} ${i === cells.length - 1 ? 'shadow-[inset_0_-3px_0_0_var(--color-forte)]' : ''}`} />
              ))}
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-tinta-suave">
              <span>8 sem. atrás</span>
              <span>esta semana</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 border-t-2 border-dashed border-linha pt-2 text-xs">
              <span>
                sequência: <b>{streak} sem.</b>
              </span>
              <span>
                marcações: <b>{h.history?.length ?? 0}</b>
              </span>
            </div>
          </PixelCard>
        )
      })}
    </>
  )
}

/* ---------------- arquivo ---------------- */

function WeekRow({ ws }: { ws: Date }) {
  const w = useWeek(ws)
  const moods = countMoods(w.entries).filter((m) => m.n > 0)
  return (
    <div className="border-b-2 border-dashed border-linha py-3 first:pt-0 last:border-b-0 last:pb-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold">{weekLabel(ws)}</span>
        <span className="text-[11px] text-tinta-suave">
          {shortDate(w.from)} a {shortDate(w.to)}
        </span>
      </div>
      {w.hasData ? (
        <>
          <div className="mt-1.5 flex items-center gap-2 text-xs">
            <HpBar value={w.done} max={Math.max(1, w.planned)} />
            <b>{pctOf(w.done, w.planned)}% feito</b>
          </div>
          <p className="mt-1 text-xs text-tinta">
            {w.tasksDone} tarefas · {w.goals.length ? `${w.goals.filter(Boolean).length}/${w.goals.length} metas` : 'sem metas'}
          </p>
          {moods.length > 0 && (
            <div className="mt-1 flex gap-2 text-xs">
              {moods.map((m) => (
                <span key={m.id} className="flex items-center gap-0.5">
                  <Emoticon id={m.id} size="sm" />x{m.n}
                </span>
              ))}
            </div>
          )}
        </>
      ) : (
        <p className="mt-1 text-xs text-tinta-clara">// sem dados</p>
      )}
    </div>
  )
}

function ArchiveView() {
  const app = useApp()
  const weeks = Array.from({ length: 8 }, (_, i) => weekStart(addDays(app.now, -i * 7)))
  const done = [
    ...app.tasks.filter((t) => t.doneAt).map((t) => ({ id: t.id, title: t.title, doneAt: t.doneAt as string })),
    ...app.taskArchive.map((t) => ({ id: t.id, title: t.title, doneAt: t.doneAt })),
  ].sort((a, b) => b.doneAt.localeCompare(a.doneAt))
  const days = [...new Set(done.map((t) => t.doneAt))].slice(0, 21)
  const monthEntries = app.diary.filter((e) => e.date.startsWith(app.today.slice(0, 7)))
  const tagCounts = new Map<string, number>()
  for (const e of monthEntries) for (const t of e.tags) tagCounts.set(norm(t), (tagCounts.get(norm(t)) ?? 0) + 1)
  const topTags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)
  const c = app.finCalc

  return (
    <>
      <PixelCard title="semanas">
        {weeks.map((ws) => (
          <WeekRow key={dateKey(ws)} ws={ws} />
        ))}
      </PixelCard>

      <PixelCard
        title="tarefas concluídas"
        action={<b className="text-sm">{done.length}</b>}
        help="tudo que você concluiu fica guardado aqui (as riscadas saem do to-do na virada do dia). marcou sem querer ou precisa refazer? [ reabrir ] devolve a tarefa pro to-do."
      >
        {days.length === 0 && <p className="text-sm text-tinta-suave">// nada concluído ainda</p>}
        {days.map((d) => (
          <div key={d}>
            <SubTitle>{d === app.today ? 'hoje' : shortDate(d)}</SubTitle>
            {done
              .filter((t) => t.doneAt === d)
              .map((t) => (
                <div key={t.id} className="flex min-h-[40px] items-center gap-2 text-sm">
                  <span className="shrink-0 bg-destaque px-0.5 font-bold">[X]</span>
                  <span className="min-w-0 flex-1 truncate">{t.title}</span>
                  <TxtBtn onClick={() => app.restoreTask(t.id)}>reabrir</TxtBtn>
                </div>
              ))}
          </div>
        ))}
      </PixelCard>

      <PixelCard title="tags do mês">
        {topTags.length === 0 ? (
          <p className="text-sm text-tinta-suave">// nenhuma tag neste mês</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {topTags.map(([t, n]) => (
              <Badge key={t}>
                --{t} x{n}
              </Badge>
            ))}
          </div>
        )}
      </PixelCard>

      <PixelCard title="dinheiro do mês">
        {c ? (
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="moldura bg-destaque p-2">
              entrou
              <p className="text-sm font-bold">{brl(c.entradas)}</p>
            </div>
            <div className="moldura p-2">
              saiu
              <p className="text-sm font-bold">{brl(c.gastos)}</p>
            </div>
            <div className="col-span-2 moldura p-2">
              saldo livre <b>{brl(Math.max(0, c.livre))}</b> · no cofre <b>{brl(c.cofre)}</b>
              {c.falta > 0.005 && <p className="mt-1 font-bold text-perigo">faltam {brl(c.falta)} pro cofre</p>}
            </div>
          </div>
        ) : (
          <p className="text-sm text-tinta-suave">// finanças ainda não começaram</p>
        )}
      </PixelCard>
    </>
  )
}

/* ---------------- tela ---------------- */

export function StatsScreen() {
  const app = useApp()
  const [tab, setTab] = useState<StatsTab>(() => (statsAba.inicial || 'semana') as StatsTab)
  // consome o pedido só depois de montar (no modo estrito o inicializador roda duas vezes)
  useEffect(() => {
    statsAba.inicial = ''
  }, [])
  return (
    <div className="space-y-4">
      <ScreenHeader path="~/stats" onBack={app.voltar} />
      <Segmented
        options={[
          { id: 'semana', label: 'semana' },
          { id: 'habitos', label: 'hábitos' },
          { id: 'gastos', label: 'gastos' },
          { id: 'casa', label: 'casa' },
          { id: 'conquistas', label: 'ganhos' },
          { id: 'arquivo', label: 'arquivo' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'semana' && <WeekView />}
      {tab === 'habitos' && <HabitsProgress />}
      {tab === 'gastos' && <GastosView />}
      {tab === 'casa' && <CasaView />}
      {tab === 'conquistas' && <ConquistasView />}
      {tab === 'arquivo' && <ArchiveView />}
    </div>
  )
}
