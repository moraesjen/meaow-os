import { useState } from 'react'
import type { Habit, View } from '../types'
import { addDays, dateKey, dayStat, fmtIn, hm, parseKey, remainingDays, toMin, weekStart } from '../lib'
import { DIAS_LETRA, HUMOR_SECRETO, MOODS } from '../data'
import { ComMoldura, EfeitoCard, estiloMolduraCard, FaixaCard } from '../molduras'
import { categoriaDe, MISSOES, nomeNivel } from '../missoes'
import { Emblema } from '../emblemas'
import { BlockBtn, CARD, Emoticon, HpBar, Icone, PixelCard, ProfilePhoto, Tag, TxtBtn, WithHelp } from '../ui'
import type { IconeId } from '../ui'
import { useApp } from '../store'
import { ItemRow, QuickAdd } from './agenda'
import { CasaLembretes } from './Casa'

/* ============================================================
   ~/ — o dia de hoje: humor, atalhos, to-do (rotina fixa + tarefas), hábitos
   ============================================================ */

/** atalhos do "meu computador": todas as telas do app, com os ícones desenhados pro app */
const ATALHOS: { v: View; label: string; icone: IconeId }[] = [
  // você e o seu dia
  { v: 'perfil', label: 'perfil', icone: 'computador' },
  { v: 'cron', label: 'cronograma', icone: 'calendario' },
  { v: 'habitos', label: 'hábitos', icone: 'prancheta' },
  // o que você escreve e acompanha
  { v: 'diario', label: 'diário', icone: 'envelope' },
  { v: 'notas', label: 'notas', icone: 'notas' },
  { v: 'listas', label: 'listas', icone: 'listas' },
  { v: 'stats', label: 'progresso', icone: 'grafico' },
  // a casa
  { v: 'financas', label: 'finanças', icone: 'porquinho' },
  { v: 'despensa', label: 'despensa', icone: 'geladeira' },
  { v: 'pets', label: 'pets', icone: 'patinha' },
  { v: 'erva', label: 'erva', icone: 'folha' },
]

function HabitRow({ habit }: { habit: Habit }) {
  const app = useApp()
  const complete = habit.checks >= habit.goal
  const needs = habit.goal - habit.checks
  const left = remainingDays(habit.period, app.now)
  const urgent = needs > 0 && (needs >= left || left <= (habit.period === 'seg-sex' ? 2 : 1))
  const locked = app.lockedToday(habit)

  return (
    <div className="border-b-2 border-dashed border-linha py-2 last:border-b-0">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-bold">{habit.name}</span>
        <span className="shrink-0 text-[11px] text-tinta-suave">
          {habit.category && `${habit.category} // `}
          {habit.goal}x/sem
        </span>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
        {habit.stars > 0 ? (
          <span className="moldura bg-forte px-2 py-0.5 text-sm font-bold text-white">★ x{habit.stars}</span>
        ) : (
          Array.from({ length: habit.goal }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => app.habitBox(habit.id, i)}
              className={`min-h-[36px] text-sm font-bold ${i < habit.checks ? 'bg-destaque' : ''}`}
              aria-label={`${habit.name} ${i + 1}/${habit.goal}`}
            >
              {i < habit.checks ? '[X]' : '[ ]'}
            </button>
          ))
        )}
        {complete && (
          <button
            type="button"
            onClick={() => app.habitExtra(habit.id)}
            className="ml-auto min-h-[36px] moldura bg-destaque px-2 text-[11px] font-bold shadow-[2px_2px_0px_0px_var(--color-sombra)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          >
            [ + EXECUTAR EXTRA ]
          </button>
        )}
      </div>
      {(urgent || locked) && (
        <p className="mt-1 flex flex-wrap gap-1 text-[11px] font-bold">
          {urgent && <Tag tone="salmao">! {left <= 1 ? 'vence hoje' : `vence em ${left}d`} // faltam {needs}</Tag>}
          {locked && <span className="text-tinta-suave">// marcado hoje</span>}
        </p>
      )}
    </div>
  )
}

/** mini gráfico da semana (o detalhe fica em ./stats) */
function WeekMini() {
  const app = useApp()
  const ws = weekStart(app.now)
  const keys = Array.from({ length: 7 }, (_, i) => dateKey(addDays(ws, i)))
  const stats = keys.map((k) => dayStat(k, app.routine, app.tasks, app.taskArchive, app.since, app.today))
  const planned = stats.reduce((a, s) => a + (s?.planned ?? 0), 0)
  const done = stats.reduce((a, s) => a + (s?.done ?? 0), 0)
  return (
    <PixelCard title="sua semana" action={<TxtBtn onClick={() => app.setView('stats')}>ver progresso</TxtBtn>} bodyClass="px-4 pb-3 pt-3">
      <div className="grid grid-cols-7 gap-1.5">
        {keys.map((k, i) => {
          const s = stats[i]
          const pct = s && s.planned ? Math.round((s.done / s.planned) * 100) : 0
          return (
            <div key={k} className="flex flex-col items-center gap-1">
              <div className={`flex h-10 w-full items-end moldura ${s ? 'bg-campo' : 'border-dashed'}`}>
                {s && s.planned > 0 && <div className="w-full bg-barra" style={{ height: `${Math.max(pct, 6)}%` }} />}
              </div>
              <span className={`px-0.5 text-[11px] font-bold ${k === app.today ? 'bg-forte text-white' : ''}`}>{DIAS_LETRA[parseKey(k).getDay()]}</span>
            </div>
          )
        })}
      </div>
      <p className="mt-2 text-xs text-tinta-suave">
        {planned ? `${Math.round((done / planned) * 100)}% do planejado feito até agora` : '// nada marcado ainda'}
      </p>
    </PixelCard>
  )
}

export function Dashboard() {
  const app = useApp()
  const atalhos = ATALHOS.filter((a) => app.telaLigada(a.v))
  const weekend = app.period === 'fds'
  /** emblema tocado no card: mostra o nome e o que é (sem sair da home) */
  const [emblema, setEmblema] = useState<string | null>(null)
  const emblemaAberto = emblema ? (MISSOES.find((m) => m.id === emblema) ?? null) : null
  const date = app.now.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })
  const total = app.todayItems.length
  const next = app.nextItem

  return (
    <div className="space-y-4">
      {/* HEADER: foto + saudação + humores */}
      <section className={`${CARD} relative p-4 ${app.profile.molduraCard ? 'mt-5' : ''}`} style={estiloMolduraCard(app.profile.molduraCard)}>
        <FaixaCard id={app.profile.molduraCard} />
        <EfeitoCard efeito={app.efeitoAtual} />
        <div className="flex items-start gap-3">
          <ComMoldura moldura={app.molduraAtual}>
            <button
              type="button"
              onClick={() => app.setView('perfil')}
              title="./perfil"
              aria-label="perfil e foto"
              className="block shrink-0 moldura shadow-[2px_2px_0_0_var(--color-sombra)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              <ProfilePhoto profile={app.profile} className="h-[88px] w-[88px]" />
            </button>
          </ComMoldura>
          <div className="min-w-0 flex-1">
            <p className="break-words font-pixel text-[22px] leading-tight">&gt;_ olá, {app.profile.name || 'você'}</p>
            <button type="button" onClick={() => app.setView('perfil')} className="mt-1 block max-w-full truncate text-left text-[11px] font-bold">
              <span className="bg-destaque px-1">★ {app.tituloAtual}</span>
            </button>
            <p className="mt-1.5 text-xs text-tinta-suave">{date}</p>
            <div className="mt-1 flex min-h-4 flex-wrap items-center gap-1">
              <span className="text-xs text-tinta-suave">humor hoje:</span>
              {app.todayMoods.length === 0 ? (
                <span className="text-[11px] text-tinta-clara">--</span>
              ) : (
                app.todayMoods.map((m, i) => <Emoticon key={i} id={m} size="sm" />)
              )}
            </div>
            {app.emblemasHome.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1" aria-label="emblemas das missões">
                {MISSOES.filter((m) => app.emblemasHome.includes(m.id)).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={emblema === m.id}
                    aria-label={`emblema: ${m.nome}`}
                    onClick={() => setEmblema(emblema === m.id ? null : m.id)}
                    className={emblema === m.id ? 'outline outline-2 outline-offset-1 outline-[var(--color-barra)]' : ''}
                  >
                    <Emblema m={m} tam="sm" />
                  </button>
                ))}
              </div>
            )}
            <BlockBtn tone="neon" size="sm" className="mt-2" onClick={() => app.startLog(null)}>
              [ + diário ]
            </BlockBtn>
          </div>
        </div>
        {emblemaAberto && (
          <div className="mt-3 flex items-start gap-2.5 moldura afundado bg-claro p-2 text-xs">
            <Emblema m={emblemaAberto} />
            <p className="min-w-0 flex-1 leading-snug">
              <b>{emblemaAberto.nome}</b>
              <span className="text-tinta-suave">
                {' '}
                · {categoriaDe(emblemaAberto.categoria).nome} · {nomeNivel(emblemaAberto)}
              </span>
              <br />
              {emblemaAberto.desc}
            </p>
            <TxtBtn onClick={() => setEmblema(null)}>x</TxtBtn>
          </div>
        )}
        <div className="mt-4 border-t-2 border-dashed border-linha pt-3">
          <WithHelp help="toque num humor pra abrir um log novo no diário, já com ele.">
            <p className="text-xs font-bold">qual o humor agora?</p>
          </WithHelp>
          <div className="mt-3 flex justify-around">
            {(app.ervaLigada && app.erva.becks.some((b) => b.date === app.today) ? [...MOODS, HUMOR_SECRETO] : MOODS).map((m) => (
              <Emoticon key={m.id} id={m.id} label={m.label} onClick={() => app.startLog(m.id)} />
            ))}
          </div>
        </div>
      </section>

      {/* MEU COMPUTADOR: todas as telas do app em ícone, numa janela de explorador de arquivos de OS antigo
          (barra de endereço em cima, grade 3x3 no meio, contador de objetos embaixo) */}
      <PixelCard title="meu computador" bodyClass="">
        <p className="flex items-center gap-2 border-b-2 border-linha px-3 py-1.5 text-[11px]">
          <span className="font-bold text-tinta-suave">endereço</span>
          {/* a "pasta" de quem usa: C:\meaow\nome\ (sem nome, só C:\meaow\) */}
          <span className="min-w-0 flex-1 truncate moldura bg-campo px-1.5 font-bold">
            {`C:\\meaow\\${app.profile.name.trim() ? `${app.profile.name.trim()}\\` : ''}`}
          </span>
        </p>
        <nav aria-label="todas as telas" className="grid grid-cols-3 gap-y-1 px-2 py-2">
          {atalhos.map((a) => (
            <button
              key={a.v}
              type="button"
              onClick={() => app.setView(a.v)}
              className="group flex min-h-[60px] flex-col items-center justify-center gap-1.5 active:translate-y-px"
            >
              {/* todos os ícones na mesma caixa de 34px, centralizados: os desenhos ficam do mesmo tamanho e os nomes alinhados */}
              <span className="flex h-[34px] w-[34px] items-center justify-center">
                <Icone id={a.icone} className="h-[34px] w-[34px]" />
              </span>
              {/* tocar seleciona o nome, como no windows */}
              <span className="px-1 text-[11px] font-bold leading-4 group-active:bg-forte group-active:text-white">{a.label}</span>
            </button>
          ))}
        </nav>
        <p className="border-t-2 border-linha px-3 py-1 text-[11px] text-tinta-suave">{atalhos.length} objetos</p>
      </PixelCard>

      {/* HOJE: rotina fixa do dia + tarefas */}
      <PixelCard
        title="hoje"
        action={<TxtBtn onClick={() => app.setView('cron')}>ver cronograma</TxtBtn>}
        bodyClass="px-4 pb-4 pt-3"
        help="escreva uma tarefa no campo de baixo (o horário é opcional). toque no nome de um item pra editar ou excluir. itens [fixo] vêm do cronograma fixo (./cron) e entram sozinhos no dia certo."
      >
        <div className="mb-1.5 flex items-center gap-2 text-xs">
          <HpBar value={app.itemsDone} max={Math.max(1, total)} />
          <b>
            {app.itemsDone}/{total} feitos
          </b>
        </div>
        {total > 0 && (
          <p className="mb-1 truncate text-xs text-tinta-suave">
          {next?.time ? (
            <>
              próximo:{' '}
              <b className="text-tinta">
                {next.time} {next.title}
              </b>{' '}
              · {fmtIn(toMin(next.time) - toMin(hm(app.now)))}
            </>
          ) : (
            '// nada mais com horário hoje'
          )}
          </p>
        )}
        {total === 0 && <p className="py-2 text-xs text-tinta-suave">// dia livre</p>}
        {app.todayItems.map((i) => (
          <ItemRow key={i.key} item={i} date={app.today} />
        ))}
        <QuickAdd />
      </PixelCard>

      {/* LEMBRETES da casa: mercado, saúde e ração dos pets (só aparece quando tem algo) */}
      <CasaLembretes />

      {/* SUA SEMANA (atalho p/ ./stats) */}
      <WeekMini />

      {/* HÁBITOS */}
      <PixelCard
        title="hábitos"
        action={<TxtBtn onClick={() => app.setView('habitos')}>editar</TxtBtn>}
        bodyClass="px-4 py-1"
        help={`marque um quadradinho cada vez que fizer. a meta é por semana; depois de batida, [ + executar extra ] conta as vezes a mais. ${
          weekend ? 'no fim de semana aparecem só os hábitos de fim de semana.' : 'de seg a sex aparecem só os hábitos de seg a sex.'
        } [ editar ] cria e muda os hábitos.`}
      >
        {app.todayHabits.length === 0 && <p className="py-3 text-xs text-tinta-suave">// sem hábitos {weekend ? 'de fim de semana' : 'de seg a sex'}</p>}
        {app.todayHabits.map((h) => (
          <HabitRow key={h.id} habit={h} />
        ))}
        {app.allHabitsDone && (
          <p className="-mx-4 -mb-1 mt-1 border-t-2 border-linha bg-destaque px-4 py-2.5 text-xs font-bold">
            [ OK ] metas da semana batidas!
          </p>
        )}
      </PixelCard>

      {/* NOTAS RÁPIDAS */}
      <PixelCard
        title="notas rápidas"
        action={<TxtBtn onClick={() => app.setView('notas')}>ver notas</TxtBtn>}
        bodyClass="p-4 space-y-2"
        help="salva sozinho enquanto você escreve. [ salvar como nota ] transforma o texto numa nota de ./notas e limpa aqui."
      >
        <textarea
          value={app.quickNote}
          onChange={(e) => app.setQuickNote(e.target.value)}
          placeholder=">_ despejo mental..."
          className="h-28 w-full resize-none moldura p-3 text-[15px] leading-relaxed outline-none placeholder:text-tinta-clara focus:bg-claro"
        />
        {app.quickNote.trim() && <TxtBtn onClick={app.archiveQuickNote}>salvar como nota</TxtBtn>}
      </PixelCard>
    </div>
  )
}
