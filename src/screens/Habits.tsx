import { useState } from 'react'
import type { Habit } from '../types'
import { dateKey, rollWeek, uid, weekStart } from '../lib'
import { BlockBtn, CARD, ConfirmDelete, Field, Labeled, PixelCard, ScreenHeader, Segmented, Stepper, TxtBtn } from '../ui'
import { useApp } from '../store'

/* ============================================================
   ~/habitos — cadastro de hábitos (um cartão por hábito, sem pop-ups)
   ============================================================ */

function HabitCard({ h, autoFocus }: { h: Habit; autoFocus?: boolean }) {
  const app = useApp()
  const patch = (p: Partial<Habit>) => app.setHabits((prev) => prev.map((x) => (x.id === h.id ? { ...x, ...p } : x)))
  return (
    <section className={`${CARD} space-y-3 p-4`}>
      <Labeled label="hábito">
        <Field autoFocus={autoFocus} value={h.name} placeholder="ex: beber 2L de água" onChange={(e) => patch({ name: e.target.value })} />
      </Labeled>
      <div className="grid grid-cols-2 gap-3">
        <Labeled label="categoria">
          <Field value={h.category} placeholder="ex: saúde" onChange={(e) => patch({ category: e.target.value })} />
        </Labeled>
        <Labeled label="vezes por semana">
          <Stepper value={h.goal} min={1} max={7} suffix="x" onChange={(goal) => patch({ goal, checks: Math.min(h.checks, goal) })} />
        </Labeled>
      </div>
      <Labeled label="vale em" hint="hábitos de seg a sex somem no fim de semana, e vice-versa">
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
      <Labeled label="repetir" hint={h.repeat ? 'na segunda ele volta zerado pra nova semana' : 'some sozinho na próxima virada de semana'}>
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
        <ConfirmDelete onConfirm={() => app.setHabits((p) => p.filter((x) => x.id !== h.id))} />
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

      <PixelCard title="regra: 1 marcação por dia">
        <Segmented
          flat
          options={[
            { id: 'on', label: 'ligada' },
            { id: 'off', label: 'desligada (teste)' },
          ]}
          value={app.settings.testMode ? 'off' : 'on'}
          onChange={(v) => app.setSettings((s) => ({ ...s, testMode: v === 'off' }))}
        />
        <p className="mt-3 text-xs leading-relaxed text-gray-700">
          {app.settings.testMode
            ? 'agora está desligada: você pode marcar vários quadradinhos do mesmo hábito no mesmo dia. serve pra testar o app.'
            : 'agora está ligada: cada hábito ganha no máximo 1 quadradinho por dia, como na vida real (não dá pra "adiantar" a meta da semana num dia só).'}
        </p>
      </PixelCard>

      <BlockBtn tone="neon" className="w-full" onClick={add}>
        [ + novo hábito ]
      </BlockBtn>

      {app.habits.length === 0 && <p className="text-center text-sm">// nenhum hábito ainda</p>}
      {app.habits.map((h) => (
        <HabitCard key={h.id} h={h} autoFocus={h.id === newId} />
      ))}

      <PixelCard title="avançado">
        <p className="text-xs leading-relaxed text-gray-700">
          toda segunda a semana anterior vai pro resumo e os quadradinhos zeram sozinhos. só use o botão abaixo se quiser fazer isso agora.
        </p>
        <BlockBtn className="mt-3 w-full" onClick={newWeek}>
          [ arquivar e zerar a semana agora ]
        </BlockBtn>
      </PixelCard>
    </div>
  )
}
