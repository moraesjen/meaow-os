import { useState } from 'react'
import type { Habit } from '../types'
import { dateKey, rollWeek, uid, weekStart } from '../lib'
import { BlockBtn, ConfirmDelete, Field, Labeled, PixelCard, ScreenHeader, Segmented, Stepper, TxtBtn } from '../ui'
import { useApp } from '../store'

/* ============================================================
   ~/habitos — cadastro de hábitos (um cartão por hábito, sem pop-ups)
   ============================================================ */

/** um hábito da lista: linha compacta; tocar abre a edição ali mesmo */
function HabitItem({ h, startOpen }: { h: Habit; startOpen?: boolean }) {
  const app = useApp()
  const [open, setOpen] = useState(Boolean(startOpen))
  const patch = (p: Partial<Habit>) => app.setHabits((prev) => prev.map((x) => (x.id === h.id ? { ...x, ...p } : x)))
  if (!open) {
    const meta = [h.category, `${h.goal}x/sem`, h.period === 'fds' ? 'fim de semana' : 'seg a sex', h.repeat ? '' : 'só esta semana'].filter(Boolean).join(' · ')
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 border-b border-dashed border-black/25 py-2.5 text-left last:border-b-0 active:bg-rosa-claro"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{h.name || '(sem nome)'}</span>
          <span className="block truncate text-[11px] text-gray-500">{meta}</span>
        </span>
        <span className="shrink-0 text-xs font-bold">
          {h.checks}/{h.goal}
          {h.stars > 0 && ` ★${h.stars}`}
        </span>
        <span className="shrink-0 text-xs font-bold">[ editar ]</span>
      </button>
    )
  }
  return (
    <section className="-mx-4 space-y-3 border-b border-dashed border-black/25 bg-rosa-claro px-4 py-3 last:border-b-0">
      <Labeled label="hábito">
        <Field autoFocus={startOpen} value={h.name} placeholder="ex: beber 2L de água" onChange={(e) => patch({ name: e.target.value })} />
      </Labeled>
      <div className="grid grid-cols-2 gap-3">
        <Labeled label="categoria">
          <Field value={h.category} placeholder="ex: saúde" onChange={(e) => patch({ category: e.target.value })} />
        </Labeled>
        <Labeled label="vezes por semana">
          <Stepper value={h.goal} min={1} max={7} suffix="x" onChange={(goal) => patch({ goal, checks: Math.min(h.checks, goal) })} />
        </Labeled>
      </div>
      <Labeled label="vale em" help="hábitos de seg a sex somem no fim de semana, e vice-versa.">
        <Segmented
          flat
          options={[
            { id: 'seg-sex', label: 'seg a sex' },
            { id: 'fds', label: 'fim de semana' },
          ]}
          value={h.period}
          onChange={(period) => patch({ period })}
        />
      </Labeled>
      <Labeled label="repetir" help="toda semana: na segunda ele volta zerado pra semana nova. só esta semana: some sozinho na próxima virada de semana.">
        <Segmented
          flat
          options={[
            { id: 'sim', label: 'toda semana' },
            { id: 'nao', label: 'só esta semana' },
          ]}
          value={h.repeat ? 'sim' : 'nao'}
          onChange={(v) => patch({ repeat: v === 'sim' })}
        />
      </Labeled>
      <div className="flex items-center justify-between border-t-2 border-dashed border-black pt-2 text-xs">
        <span>
          esta semana: <b>{h.checks}/{h.goal}</b>
          {h.stars > 0 && (
            <>
              {' '}
              · <b>★ x{h.stars}</b>
            </>
          )}
        </span>
        <span className="flex items-center gap-1">
          <ConfirmDelete onConfirm={() => app.setHabits((p) => p.filter((x) => x.id !== h.id))} />
          <TxtBtn active onClick={() => setOpen(false)}>
            pronto
          </TxtBtn>
        </span>
      </div>
    </section>
  )
}

export function HabitsScreen() {
  const app = useApp()
  const [newId, setNewId] = useState<string | null>(null)
  const back = () => app.setView('dashboard')
  const blank = (over: Partial<Habit> = {}): Habit => ({
    id: uid(),
    name: '',
    category: '',
    goal: 3,
    period: app.period,
    repeat: true,
    checks: 0,
    stars: 0,
    ...over,
  })

  const add = () => {
    const h = blank()
    app.setHabits((p) => [h, ...p])
    setNewId(h.id)
  }

  const promote = (tag: string, count: number) => {
    app.setHabits((p) => [blank({ name: tag, category: 'orgânico', goal: Math.max(1, Math.min(7, Math.round(count / 4))), period: 'seg-sex' }), ...p])
    app.log(`[ ok ] [${tag}] virou hábito`)
  }

  const newWeek = () => {
    const ws = dateKey(weekStart(app.now))
    const { habits, archive } = rollWeek(app.habits, ws)
    if (archive) app.setHabitWeeks((w) => [archive, ...w].slice(0, 26))
    app.setHabits(habits)
    app.log('[ ok ] semana arquivada e zerada')
  }

  return (
    <div className="space-y-4">
      <ScreenHeader
        path="~/habitos"
        onBack={back}
        right={
          <TxtBtn active onClick={back}>
            pronto
          </TxtBtn>
        }
      />

      {app.tagSuggestions.length > 0 && (
        <PixelCard title="sugestões do diário" headerClass="bg-verde">
          {app.tagSuggestions.map((s) => (
            <div key={s.tag} className="flex items-center gap-3 border-b-2 border-dashed border-black py-2 text-sm last:border-b-0">
              <p className="flex-1">
                você marcou <b>--{s.tag}</b> {s.count}x este mês. vira meta semanal?
              </p>
              <BlockBtn tone="neon" size="sm" onClick={() => promote(s.tag, s.count)}>
                [ virar hábito ]
              </BlockBtn>
            </div>
          ))}
        </PixelCard>
      )}

      <PixelCard
        title="1 marcação por dia"
        help={
          <>
            <b>ligada</b>: cada hábito ganha no máximo 1 quadradinho por dia, como na vida real (não dá pra &quot;adiantar&quot; a meta da semana num dia só).
            <br />
            <b>desligada</b>: dá pra marcar vários quadradinhos do mesmo hábito no mesmo dia. serve pra testar o app.
          </>
        }
      >
        <Segmented
          flat
          options={[
            { id: 'on', label: 'ligada' },
            { id: 'off', label: 'desligada (teste)' },
          ]}
          value={app.settings.testMode ? 'off' : 'on'}
          onChange={(v) => app.setSettings((s) => ({ ...s, testMode: v === 'off' }))}
        />
      </PixelCard>

      <BlockBtn tone="neon" className="w-full" onClick={add}>
        [ + novo hábito ]
      </BlockBtn>

      <PixelCard
        title="seus hábitos"
        bodyClass="px-4 py-1"
        help="toque num hábito pra editar. o número à direita é quanto você já marcou da meta desta semana (★ = execuções extras)."
      >
        {app.habits.length === 0 && <p className="py-3 text-xs text-gray-500">// nenhum hábito ainda</p>}
        {app.habits.map((h) => (
          <HabitItem key={h.id} h={h} startOpen={h.id === newId} />
        ))}
      </PixelCard>

      <PixelCard
        title="avançado"
        help="toda segunda a semana anterior vai pro resumo e os quadradinhos zeram sozinhos. só use o botão se quiser fazer isso agora."
      >
        <BlockBtn className="w-full" onClick={newWeek}>
          [ arquivar e zerar a semana agora ]
        </BlockBtn>
      </PixelCard>
    </div>
  )
}
