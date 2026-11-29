import { useState } from 'react'
import type { DayItem, RoutineItem, Task } from '../types'
import { parseKey, shortDate } from '../lib'
import { DIAS } from '../data'
import { BlockBtn, ConfirmDelete, DayChips, Field, Labeled, Segmented, Tag, TxtBtn } from '../ui'
import { useApp } from '../store'

/* ============================================================
   Peças compartilhadas entre o to-do (~/) e o cronograma (./cron)
   ============================================================ */

type RowMode = 'idle' | 'menu' | 'edit' | 'delete'

/** Uma linha do dia: [ ] concluir · toque no texto abre editar / excluir */
export function ItemRow({ item, date }: { item: DayItem; date: string }) {
  const app = useApp()
  const [mode, setMode] = useState<RowMode>('idle')
  const future = date > app.today
  const routine = item.kind === 'rotina' ? app.routine.find((r) => r.id === item.id) : undefined
  const task = item.kind === 'tarefa' ? app.tasks.find((t) => t.id === item.id) : undefined
  const dayWord = date === app.today ? 'hoje' : 'neste dia'

  if (item.skipped) {
    return (
      <div className="flex min-h-[44px] items-center gap-2 text-sm text-ameixa-clara">
        <span className="shrink-0 font-bold">[-]</span>
        <span className="min-w-0 flex-1 truncate line-through">{item.title}</span>
        <Tag>pulado</Tag>
        <TxtBtn onClick={() => app.skipRoutine(item.id, date, false)}>desfazer</TxtBtn>
      </div>
    )
  }

  return (
    <div className={`border-b border-dashed border-linha/25 last:border-b-0 ${mode !== 'idle' ? '-mx-2 bg-rosa-claro px-2' : ''}`}>
      <div className="flex min-h-[42px] items-center gap-2">
        <button
          type="button"
          onClick={() => app.toggleItem(item, date)}
          // item fixo só no dia dele; tarefa de outro dia dá pra concluir adiantado
          disabled={future && item.kind === 'rotina'}
          aria-label={item.done ? `desmarcar ${item.title}` : `concluir ${item.title}`}
          className={`min-h-[38px] shrink-0 px-0.5 text-sm font-bold disabled:opacity-30 ${item.done ? 'bg-chiclete' : ''}`}
        >
          {item.done ? '[X]' : '[ ]'}
        </button>
        <button
          type="button"
          onClick={() => setMode((m) => (m === 'idle' ? 'menu' : 'idle'))}
          aria-expanded={mode !== 'idle'}
          className="flex min-h-[38px] min-w-0 flex-1 items-center gap-2 text-left text-sm"
        >
          {item.time && <b className="shrink-0 font-pixel text-lg leading-none">{item.time}</b>}
          <span className={`min-w-0 flex-1 truncate ${item.done ? 'text-ameixa-clara line-through' : ''}`}>{item.title}</span>
          {item.kind === 'rotina' && <Tag>fixo</Tag>}
          {item.overdue && task?.date && <Tag tone="salmao">desde {shortDate(task.date)}</Tag>}
        </button>
      </div>

      {mode === 'menu' && (
        <div className="flex flex-wrap gap-1 pb-2 pl-8">
          <TxtBtn onClick={() => setMode('edit')}>editar</TxtBtn>
          <TxtBtn danger onClick={() => setMode('delete')}>
            excluir
          </TxtBtn>
          <TxtBtn onClick={() => setMode('idle')}>fechar</TxtBtn>
        </div>
      )}

      {mode === 'edit' && (
        <div className="pb-3 pl-8">
          <ItemEditor routine={routine} task={task} date={date} onDone={() => setMode('idle')} />
        </div>
      )}

      {mode === 'delete' && (
        <div className="space-y-2 pb-3 pl-8 text-xs">
          {item.kind === 'rotina' ? (
            <>
              <p className="font-bold">esse item é do cronograma fixo. excluir:</p>
              <div className="flex flex-wrap gap-2">
                <BlockBtn size="sm" onClick={() => app.skipRoutine(item.id, date, true)}>
                  [ só {dayWord} ]
                </BlockBtn>
                <BlockBtn size="sm" tone="salmao" onClick={() => app.removeRoutine(item.id)}>
                  [ de todos os dias ]
                </BlockBtn>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold">excluir esta tarefa?</span>
              <BlockBtn size="sm" tone="salmao" onClick={() => app.removeTask(item.id)}>
                [ sim, excluir ]
              </BlockBtn>
            </div>
          )}
          <TxtBtn onClick={() => setMode('idle')}>cancelar</TxtBtn>
        </div>
      )}
    </div>
  )
}

/**
 * Edição com campos rotulados. Tarefa pode mudar de dia.
 * Item fixo aberto a partir de um dia (`day`): a mudança vale só pra aquele dia ou pra todos
 */
export function ItemEditor({ routine, task, date: day, onDone, onDelete }: {
  routine?: RoutineItem
  task?: Task
  date?: string
  onDone: () => void
  onDelete?: () => void
}) {
  const app = useApp()
  const [title, setTitle] = useState(routine?.title ?? task?.title ?? '')
  const [time, setTime] = useState(routine?.time ?? task?.time ?? '')
  const [days, setDays] = useState<number[]>(routine?.days ?? [])
  const [date, setDate] = useState(task?.date ?? '')
  const [once, setOnce] = useState(false)
  const dayWord = day === app.today ? 'hoje' : day ? `${DIAS[parseKey(day).getDay()]} ${shortDate(day)}` : ''

  const save = () => {
    if (!title.trim()) return app.log('[ !! ] dê um nome')
    if (routine && day && once) {
      app.changeRoutineOnce(routine.id, day, title.trim(), time || null)
      return onDone()
    }
    if (routine) {
      if (!time) return app.log('[ !! ] item fixo precisa de horário')
      if (!days.length) return app.log('[ !! ] escolha pelo menos 1 dia')
      app.updateRoutine(routine.id, { title: title.trim(), time, days })
    } else if (task) {
      app.updateTask(task.id, { title: title.trim(), time: time || null, date: date || null })
    }
    app.log('[ ok ] salvo')
    onDone()
  }

  return (
    <div className="space-y-3">
      <Labeled label="o que">
        <Field value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
      </Labeled>
      <div className="flex gap-3">
        <Labeled label="horário" className="w-[120px] shrink-0">
          <Field type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </Labeled>
        {task && (
          <Labeled label="dia" className="flex-1" help="vazio = sem data: fica no to-do de hoje até você concluir.">
            <Field type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Labeled>
        )}
      </div>
      {routine && day && (
        <Labeled label="vale pra" help={`só ${dayWord}: muda só esse dia (ex.: academia mais tarde hoje) e os outros dias continuam iguais. todos os dias: muda o item fixo.`}>
          <Segmented
            flat
            options={[
              { id: 'todos', label: 'todos os dias' },
              { id: 'uma', label: `só ${dayWord}` },
            ]}
            value={once ? 'uma' : 'todos'}
            onChange={(v) => setOnce(v === 'uma')}
          />
        </Labeled>
      )}
      {routine && !once && (
        <Labeled label="dias da semana" help="item fixo: a mudança vale pra todos os dias marcados.">
          <DayChips value={days} onChange={setDays} />
        </Labeled>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <BlockBtn tone="neon" size="sm" onClick={save}>
          [ salvar ]
        </BlockBtn>
        <BlockBtn size="sm" onClick={onDone}>
          [ cancelar ]
        </BlockBtn>
        {onDelete && (
          <span className="ml-auto">
            <ConfirmDelete onConfirm={onDelete} />
          </span>
        )}
      </div>
    </div>
  )
}

/** Adicionar: tarefa só daquele dia ou item fixo (toda semana) */
export function AddItemForm({ date, defaultTime = '', fixedDefault = false, lockFixed = false, onDone }: {
  date: string
  defaultTime?: string
  fixedDefault?: boolean
  lockFixed?: boolean
  onDone: () => void
}) {
  const app = useApp()
  const dow = parseKey(date).getDay()
  const [title, setTitle] = useState('')
  const [time, setTime] = useState(defaultTime)
  const [fixed, setFixed] = useState(fixedDefault)
  const [days, setDays] = useState<number[]>(fixedDefault ? [1, 2, 3, 4, 5] : [dow])
  const dayName = date === app.today ? 'hoje' : DIAS[dow]

  const add = () => {
    if (!title.trim()) return app.log('[ !! ] dê um nome')
    if (fixed) {
      if (!time) return app.log('[ !! ] item fixo precisa de horário')
      if (!days.length) return app.log('[ !! ] escolha pelo menos 1 dia')
      app.addRoutine({ title: title.trim(), time, days })
      app.log('[ ok ] entrou no cronograma fixo')
    } else {
      app.addTask({ title: title.trim(), time: time || null, date })
      app.log('[ ok ] tarefa adicionada')
    }
    onDone()
  }

  return (
    <div className="space-y-3 border-2 border-dashed border-linha bg-rosa-claro p-3">
      <Labeled label="o que">
        <Field autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="ex: academia" onKeyDown={(e) => e.key === 'Enter' && add()} />
      </Labeled>
      <Labeled label="horário" className="w-[120px]">
        <Field type="time" value={time} onChange={(e) => setTime(e.target.value)} />
      </Labeled>
      {!lockFixed && (
        <Labeled label="repete?">
          <Segmented
            flat
            options={[
              { id: 'nao', label: `só ${dayName}` },
              { id: 'sim', label: 'toda semana (fixo)' },
            ]}
            value={fixed ? 'sim' : 'nao'}
            onChange={(v) => setFixed(v === 'sim')}
          />
        </Labeled>
      )}
      {fixed && (
        <Labeled label="em quais dias">
          <DayChips value={days} onChange={setDays} />
        </Labeled>
      )}
      <div className="flex gap-2">
        <BlockBtn tone="neon" size="sm" onClick={add}>
          [ + adicionar ]
        </BlockBtn>
        <BlockBtn size="sm" onClick={onDone}>
          [ cancelar ]
        </BlockBtn>
      </div>
    </div>
  )
}

/** Campo rápido do to-do: nome + horário opcional */
export function QuickAdd() {
  const app = useApp()
  const [title, setTitle] = useState('')
  const [time, setTime] = useState('')
  const add = () => {
    if (!title.trim()) return
    app.addTask({ title: title.trim(), time: time || null, date: app.today })
    setTitle('')
    setTime('')
  }
  return (
    <div className="mt-3 flex gap-2">
      <Field value={title} onChange={(e) => setTitle(e.target.value)} placeholder="nova tarefa" onKeyDown={(e) => e.key === 'Enter' && add()} aria-label="nova tarefa" />
      <Field type="time" value={time} onChange={(e) => setTime(e.target.value)} className="w-[92px] shrink-0 px-1" aria-label="horário (opcional)" />
      <BlockBtn tone="neon" size="sm" onClick={add}>
        [ + ]
      </BlockBtn>
    </div>
  )
}
