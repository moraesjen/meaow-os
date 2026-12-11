import { useEffect, useMemo, useRef, useState } from 'react'
import type { DiaryEntry } from '../types'
import { norm } from '../lib'
import { HUMOR_SECRETO, MOODS, TODOS_HUMORES } from '../data'
import { Badge, BlockBtn, CARD, ConfirmDelete, Emoticon, Field, Labeled, PixelCard, ScreenHeader, TxtBtn } from '../ui'
import { useApp } from '../store'

/* ============================================================
   ~/diario — logs com horário, humor opcional e tags
   ============================================================ */

function AutoTextarea({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.max(150, el.scrollHeight)}px`
  }, [value])
  return (
    <textarea
      ref={ref}
      autoFocus
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full resize-none overflow-hidden moldura p-3 text-[15px] leading-relaxed outline-none placeholder:text-tinta-clara focus:bg-claro"
    />
  )
}

function TagInput({ tags, onChange }: { tags: string[]; onChange: (t: string[]) => void }) {
  const [v, setV] = useState('')
  const add = () => {
    const t = norm(v.replace(/^-*tag\s+/i, '').replace(/^-+/, '')).replace(/\s+/g, '_')
    if (t && !tags.includes(t)) onChange([...tags, t])
    setV('')
  }
  return (
    <div>
      <div className="flex gap-2">
        <Field
          value={v}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
          placeholder="ex: cozinhar (enter)"
          autoCapitalize="none"
          aria-label="adicionar tag"
        />
        <BlockBtn size="sm" onClick={add}>
          [ + ]
        </BlockBtn>
      </div>
      {tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {tags.map((t) => (
            <Badge key={t} onRemove={() => onChange(tags.filter((x) => x !== t))}>
              --{t}
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}

/** argolas do fichário */
const Rings = () => (
  <div className="absolute bottom-3 left-1.5 top-3 flex flex-col justify-around" aria-hidden>
    {[0, 1, 2].map((i) => (
      <span key={i} className="block h-3 w-3 moldura bg-fundo" />
    ))}
  </div>
)

export function DiaryScreen() {
  const app = useApp()
  const active = app.diary.find((e) => e.id === app.activeLogId) ?? null
  const patch = (id: string, p: Partial<DiaryEntry>) => app.setDiary((prev) => prev.map((x) => (x.id === id ? { ...x, ...p } : x)))

  const grouped = useMemo(() => {
    const map = new Map<string, DiaryEntry[]>()
    for (const e of app.diary) if (e.id !== app.activeLogId) map.set(e.date, [...(map.get(e.date) ?? []), e])
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([d, list]) => [d, list.sort((a, b) => b.time.localeCompare(a.time))] as const)
  }, [app.diary, app.activeLogId])

  /** humor secreto (chapadão): aparece no dia em que teve beck em ~/erva */
  const secreto = app.ervaLigada && app.erva.becks.some((b) => b.date === app.today)
  const todayCounts = TODOS_HUMORES.map((m) => ({ id: m.id, n: app.todayMoods.filter((x) => x === m.id).length })).filter((x) => x.n > 0)

  const editEntry = (id: string) => {
    app.closeLog()
    app.setActiveLogId(id)
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="space-y-4">
      <ScreenHeader path="~/diario" onBack={() => app.setView('dashboard')} right={<TxtBtn onClick={() => app.setView('stats')}>progresso</TxtBtn>} />

      {active ? (
        <PixelCard
          title={`${active.date.split('-').reverse().slice(0, 2).join('/')} · ${active.time.slice(0, 5)}`}
          action={
            <TxtBtn active onClick={app.closeLog}>
              pronto
            </TxtBtn>
          }
          bodyClass="p-4 space-y-4"
          help="salva sozinho enquanto você escreve. o humor é opcional: toque de novo no mesmo pra tirar. tags que se repetem 3x ou mais no mês viram sugestão de hábito. esqueceu de escrever na hora? mude o dia e a hora lá embaixo."
        >
          <div>
            <p className="mb-1 text-xs font-bold">humor (opcional)</p>
            <div className="flex justify-around">
              {(secreto || active.mood === 'chapado' ? [...MOODS, HUMOR_SECRETO] : MOODS).map((m) => (
                <span key={m.id} className={`border-2 ${active.mood === m.id ? 'border-linha bg-destaque' : 'border-transparent'}`}>
                  <Emoticon id={m.id} label={m.label} onClick={() => patch(active.id, { mood: active.mood === m.id ? null : m.id })} />
                </span>
              ))}
            </div>
          </div>
          <AutoTextarea value={active.text} onChange={(v) => patch(active.id, { text: v })} placeholder=">_ o que aconteceu hoje?" />
          <Labeled label="o que você fez hoje? (tags)">
            <TagInput tags={active.tags} onChange={(tags) => patch(active.id, { tags })} />
          </Labeled>
          <div className="flex items-end gap-3 border-t-2 border-dashed border-linha pt-3">
            <Labeled label="dia" className="min-w-0 flex-1">
              <Field type="date" value={active.date} max={app.today} onChange={(e) => e.target.value && patch(active.id, { date: e.target.value })} />
            </Labeled>
            <Labeled label="hora" className="w-[112px] shrink-0">
              <Field
                type="time"
                value={active.time.slice(0, 5)}
                onChange={(e) => e.target.value && patch(active.id, { time: `${e.target.value}:${active.time.slice(6, 8) || '00'}` })}
              />
            </Labeled>
          </div>
          <div className="flex justify-end">
            <ConfirmDelete label="apagar entrada" onConfirm={() => app.removeDiary(active.id)} />
          </div>
        </PixelCard>
      ) : (
        <PixelCard title="nova entrada">
          <div className="mb-2 flex min-h-5 flex-wrap items-center gap-1.5 text-xs">
            <span className="font-bold">humor de hoje:</span>
            {todayCounts.length === 0 && <span className="text-tinta-clara">nenhum ainda</span>}
            {todayCounts.map((c) => (
              <span key={c.id} className="flex items-center gap-0.5">
                <Emoticon id={c.id} size="sm" />x{c.n}
              </span>
            ))}
          </div>
          <div className="flex justify-around">
            {(secreto ? [...MOODS, HUMOR_SECRETO] : MOODS).map((m) => (
              <Emoticon key={m.id} id={m.id} label={m.label} onClick={() => app.startLog(m.id)} />
            ))}
          </div>
          <BlockBtn tone="neon" className="mt-3 w-full" onClick={() => app.startLog(null)}>
            [ + escrever sem humor ]
          </BlockBtn>
        </PixelCard>
      )}

      {grouped.length === 0 && !active && <p className="text-center text-sm">// nenhum log ainda</p>}
      {grouped.map(([date, list]) => (
        <section key={date} className="space-y-3">
          <p className="inline-block bg-forte px-2 py-0.5 text-xs font-bold text-white">
            {date === app.today ? 'hoje' : date.split('-').reverse().join('/')}
          </p>
          {list.map((e) => (
            <article key={e.id} className={`${CARD} relative pl-6`}>
              <Rings />
              <div className="flex items-start gap-2 p-4">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => editEntry(e.id)}>
                  <p className="text-[11px] font-bold text-tinta-suave">{e.time.slice(0, 5)}</p>
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{e.text || <span className="text-tinta-clara">(sem texto)</span>}</p>
                  {e.tags.length > 0 && (
                    <span className="mt-2 flex flex-wrap gap-1">
                      {e.tags.map((t) => (
                        <Badge key={t}>--{t}</Badge>
                      ))}
                    </span>
                  )}
                </button>
                {e.mood && <Emoticon id={e.mood} />}
                <ConfirmDelete label="x" onConfirm={() => app.removeDiary(e.id)} />
              </div>
            </article>
          ))}
        </section>
      ))}
    </div>
  )
}
