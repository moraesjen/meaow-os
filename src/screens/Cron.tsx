import { useEffect, useRef, useState } from 'react'
import type { DayItem, RoutineItem } from '../types'
import { addDays, dateKey, itemsForDate, MESES, pad, parseKey, shortDate, weekDates } from '../lib'
import { DIAS, SEMANA } from '../data'
import { BlockBtn, CARD, DaysView, PixelCard, ScreenHeader, Segmented, TxtBtn } from '../ui'
import { useApp } from '../store'
import { AddItemForm, ItemEditor, ItemRow } from './agenda'

/* ============================================================
   ./cron — só o cronograma.
   "dia": linha do tempo 00h–23h de qualquer dia da semana
   "cronograma fixo": a semana padrão que alimenta o to-do sozinha
   ============================================================ */

type CronMode = 'dia' | 'fixo'

export function CronScreen() {
  const app = useApp()
  const [mode, setMode] = useState<CronMode>('dia')
  const [sel, setSel] = useState(app.today)
  return (
    <div className="space-y-4">
      <ScreenHeader path="~/cron" onBack={() => app.setView('dashboard')} />
      <Segmented
        options={[
          { id: 'dia', label: 'ver o dia' },
          { id: 'fixo', label: 'cronograma fixo' },
        ]}
        value={mode}
        onChange={setMode}
      />
      {mode === 'dia' ? <DayView sel={sel} setSel={setSel} /> : <FixedEditor />}
    </div>
  )
}

/* ---------------- visão do dia ---------------- */

function DayView({ sel, setSel }: { sel: string; setSel: (k: string) => void }) {
  const app = useApp()
  const [adding, setAdding] = useState<number | null>(null)
  const [night, setNight] = useState(false)
  const nowRef = useRef<HTMLDivElement>(null)

  const d = parseKey(sel)
  const isToday = sel === app.today
  const items = itemsForDate(app.routine, app.tasks, sel, app.today, true)
  const active = items.filter((i) => !i.skipped)
  const untimed = active.filter((i) => !i.time)
  const doneN = active.filter((i) => i.done).length
  const byHour = new Map<number, DayItem[]>()
  for (const i of items) {
    if (!i.time) continue
    const h = Number(i.time.slice(0, 2))
    byHour.set(h, [...(byHour.get(h) ?? []), i])
  }
  const hours = Array.from({ length: 24 }, (_, h) => h).filter((h) => h >= 6 || night || byHour.has(h) || adding === h)
  const curH = app.now.getHours()

  // ao abrir o dia de hoje, rola até a hora atual
  useEffect(() => {
    if (!isToday) return
    const t = setTimeout(() => nowRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 120)
    return () => clearTimeout(t)
  }, [isToday, sel])

  const pick = (k: string) => {
    setAdding(null)
    setSel(k)
  }

  return (
    <>
      <div className={`${CARD} p-3`}>
        <div className="mb-2 flex items-center justify-between">
          <TxtBtn onClick={() => pick(dateKey(addDays(d, -7)))} title="semana anterior">
            {'<'}
          </TxtBtn>
          <span className="font-pixel text-xl leading-none">
            {MESES[d.getMonth()]} {d.getFullYear()}
          </span>
          <TxtBtn onClick={() => pick(dateKey(addDays(d, 7)))} title="próxima semana">
            {'>'}
          </TxtBtn>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {weekDates(d).map((k) => {
            const kd = parseKey(k)
            const n = itemsForDate(app.routine, app.tasks, k, app.today).length
            const on = k === sel
            return (
              <button
                key={k}
                type="button"
                onClick={() => pick(k)}
                aria-pressed={on}
                className={`flex flex-col items-center gap-0.5 border-2 border-black py-1.5 ${on ? 'bg-black text-verde-neon' : 'bg-white'} ${
                  k === app.today && !on ? 'shadow-[inset_0_-4px_0_0_#7FDB6A]' : ''
                }`}
              >
                <span className="text-[11px] font-bold">{DIAS[kd.getDay()]}</span>
                <span className="font-pixel text-xl leading-none">{kd.getDate()}</span>
                <span className={`text-[11px] ${on ? '' : 'text-gray-500'}`}>{n || '·'}</span>
              </button>
            )
          })}
        </div>
        {!isToday && (
          <div className="mt-2 text-center">
            <TxtBtn onClick={() => pick(app.today)}>voltar p/ hoje</TxtBtn>
          </div>
        )}
      </div>

      <PixelCard
        title={isToday ? 'hoje' : `${DIAS[d.getDay()]} ${shortDate(sel)}`}
        action={
          <span className="text-xs font-bold">
            {doneN}/{active.length} feitos
          </span>
        }
        bodyClass=""
        help="toque num horário vazio pra adicionar algo naquela hora. toque num item pra editar ou excluir."
      >
        <button type="button" onClick={() => setNight((v) => !v)} className="w-full border-b-2 border-dashed border-black/25 py-2 text-xs font-bold text-gray-500">
          [ {night ? '- esconder' : '+ mostrar'} madrugada 00h–05h ]
        </button>
        {hours.map((h) => {
          const list = byHour.get(h) ?? []
          const cur = isToday && h === curH
          return (
            <div key={h} ref={cur ? nowRef : undefined} className={`flex border-b-2 border-dashed border-black/20 last:border-b-0 ${cur ? 'bg-[#f3fff0]' : ''}`}>
              <button
                type="button"
                onClick={() => setAdding(adding === h ? null : h)}
                title={`adicionar às ${pad(h)}:00`}
                className={`w-14 shrink-0 border-r-2 border-black py-3 text-center font-pixel text-lg leading-none ${
                  cur ? 'text-black underline decoration-verde-barra decoration-4 underline-offset-4' : 'text-gray-500'
                }`}
              >
                {pad(h)}h
              </button>
              <div className="min-w-0 flex-1 px-3">
                {list.map((i) => (
                  <ItemRow key={i.key} item={i} date={sel} />
                ))}
                {adding === h ? (
                  <div className="py-2">
                    <AddItemForm date={sel} defaultTime={`${pad(h)}:00`} onDone={() => setAdding(null)} />
                  </div>
                ) : (
                  list.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setAdding(h)}
                      className="block min-h-[44px] w-full text-left text-sm text-gray-300 active:text-black"
                      aria-label={`adicionar às ${pad(h)}h`}
                    >
                      +
                    </button>
                  )
                )}
              </div>
            </div>
          )
        })}
      </PixelCard>

      {untimed.length > 0 && (
        <p className="text-center text-xs">
          + {untimed.length} {untimed.length === 1 ? 'tarefa' : 'tarefas'} sem horário <TxtBtn onClick={() => app.setView('dashboard')}>ver no ~/</TxtBtn>
        </p>
      )}
    </>
  )
}

/* ---------------- cronograma fixo (a semana padrão) ---------------- */

function FixedItem({ r }: { r: RoutineItem }) {
  const app = useApp()
  const [editing, setEditing] = useState(false)
  if (editing) {
    return (
      <div className="-mx-4 border-b border-dashed border-black/25 bg-rosa-claro px-4 py-3 last:border-b-0">
        <ItemEditor
          routine={r}
          onDone={() => setEditing(false)}
          onDelete={() => {
            app.removeRoutine(r.id)
            app.log('[ ok ] removido do cronograma fixo')
          }}
        />
      </div>
    )
  }
  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      className="flex w-full items-center gap-3 border-b border-dashed border-black/25 py-2.5 text-left last:border-b-0 active:bg-rosa-claro"
    >
      <span className="w-[62px] shrink-0 font-pixel text-2xl leading-none">{r.time}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold">{r.title || '(sem nome)'}</span>
        <span className="mt-1.5 block">
          <DaysView days={r.days} />
        </span>
      </span>
      <span className="shrink-0 text-xs font-bold">[ editar ]</span>
    </button>
  )
}

function FixedEditor() {
  const app = useApp()
  const [adding, setAdding] = useState(false)
  const sorted = [...app.routine].sort((a, b) => a.time.localeCompare(b.time))
  const perDay = SEMANA.map((day) => ({ day, n: app.routine.filter((r) => r.title.trim() && r.days.includes(day)).length }))

  return (
    <>
      {adding ? (
        <AddItemForm date={app.today} fixedDefault lockFixed onDone={() => setAdding(false)} />
      ) : (
        <BlockBtn tone="neon" className="w-full" onClick={() => setAdding(true)}>
          [ + item fixo ]
        </BlockBtn>
      )}
      <PixelCard
        title="sua semana padrão"
        bodyClass="px-4 py-1"
        help={
          <>
            o que você faz sempre nos mesmos dias e horários. cada item entra sozinho no to-do do dia certo (com a etiqueta [fixo]) e aparece em &quot;ver o
            dia&quot;. toque num item pra editar.
          </>
        }
      >
        {sorted.length === 0 && <p className="py-3 text-sm text-gray-500">// nenhum item fixo ainda</p>}
        {sorted.map((r) => (
          <FixedItem key={r.id} r={r} />
        ))}
      </PixelCard>
      <PixelCard title="itens por dia" bodyClass="grid grid-cols-7 gap-1 p-3">
        {perDay.map(({ day, n }) => (
          <div key={day} className="flex flex-col items-center border-2 border-black py-1.5">
            <span className="text-[11px] font-bold">{DIAS[day]}</span>
            <span className="font-pixel text-2xl leading-none">{n}</span>
          </div>
        ))}
      </PixelCard>
    </>
  )
}
