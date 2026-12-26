import type { RoutineItem, Task, View } from './types'
import { addDays, dateKey, itemsForDate, parseKey } from './lib'
import { type DadosLembretes, lembretesDoDia } from './lembretes'
import { refeicoesDe } from './casa'

/* ============================================================
   avisos: notificações do celular (só no APK)
   - tarefa com horário: avisa uns minutos antes; rotina com horário: na hora
   - resumo da manhã: o que tem pra fazer no dia + os lembretes (contas, salário, ração, erva, despensa, dinheiro acabando)
   - de tarde e de noite: o que ainda falta fazer hoje (some quando marca como feito)
   o app recalcula tudo sempre que algo muda ou quando abre: os avisos agendados valem pros próximos dias.
   ============================================================ */

export interface ConfigAvisos {
  ligado: boolean
  /** hora do resumo da manhã (HH:MM) */
  manha: string
  /** quantos minutos antes da tarefa com horário */
  antes: number
  /** avisar também a rotina (itens fixos com horário) */
  rotina: boolean
  /** de tarde e de noite, lembrar o que ainda falta fazer hoje */
  pendentes: boolean
}

/** horários dos lembretes do que falta fazer */
export const HORAS_PENDENTES = ['14:00', '20:00']

export const AVISOS_PADRAO: ConfigAvisos = { ligado: true, manha: '08:00', antes: 15, rotina: true, pendentes: true }

export interface Aviso {
  /** quando (data e hora local) */
  em: Date
  titulo: string
  texto: string
  /** tela que abre ao tocar */
  tela: View
}

export interface DadosAvisos {
  tasks: Task[]
  routine: RoutineItem[]
  lembretes: DadosLembretes
}

/** quantos dias pra frente agenda */
const DIAS = 7
/** o android limita quantos alarmes um app pode ter: fica nos primeiros */
const MAX = 100

const quando = (dia: string, hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  const d = parseKey(dia)
  d.setHours(h || 0, m || 0, 0, 0)
  return d
}

/** todos os avisos dos próximos dias, do mais cedo pro mais tarde (só os que ainda vão acontecer) */
export function planejarAvisos(d: DadosAvisos, cfg: ConfigAvisos, agora: Date): Aviso[] {
  const out: Aviso[] = []
  const hoje = dateKey(agora)
  const fim = dateKey(addDays(agora, DIAS))
  const antes = Math.max(0, cfg.antes)

  // tarefas com horário: X minutos antes
  for (const t of d.tasks) {
    if (t.doneAt || !t.date || !t.time || t.date < hoje || t.date > fim) continue
    const em = new Date(quando(t.date, t.time).getTime() - antes * 60_000)
    out.push({ em, titulo: antes > 0 ? `daqui ${antes} min: ${t.title}` : `agora: ${t.title}`, texto: `às ${t.time}`, tela: 'cron' })
  }

  // rotina com horário (opcional)
  if (cfg.rotina) {
    for (let i = 0; i <= DIAS; i++) {
      const dia = dateKey(addDays(agora, i))
      const sem = parseKey(dia).getDay()
      for (const r of d.routine) {
        if (!r.time || !r.days.includes(sem) || r.done.includes(dia) || r.skip.includes(dia)) continue
        if (r.createdAt && dia < r.createdAt) continue
        out.push({ em: quando(dia, r.time), titulo: `agora: ${r.title}`, texto: `rotina · ${r.time}`, tela: 'cron' })
      }
    }
  }

  // hora da ração (pets ligado): um aviso em cada horário que ainda não foi marcado
  const pets = d.lembretes.pets
  if (pets && pets.pets.length) {
    const r = refeicoesDe(pets)
    const nomes = pets.pets.map((x) => x.nome).filter(Boolean).join(', ')
    for (let i = 0; i <= DIAS; i++) {
      const dia = dateKey(addDays(agora, i))
      for (const h of r.horarios) {
        if ((r.feitas[dia] ?? []).includes(h)) continue
        out.push({ em: quando(dia, h), titulo: 'hora da ração', texto: nomes ? `colocar a ração pra ${nomes}` : 'colocar a ração dos pets', tela: 'pets' })
      }
    }
  }

  // resumo da manhã e o que falta fazer (tarde e noite), dia por dia
  for (let i = 0; i <= DIAS; i++) {
    const dia = dateKey(addDays(agora, i))
    const ddmm = `${dia.slice(8)}/${dia.slice(5, 7)}`
    const fazer = itemsForDate(d.routine, d.tasks, dia, hoje).filter((x) => !x.done && !x.skipped)
    const nomes = (xs: typeof fazer) => {
      const ord = [...xs].sort((a, b) => (a.time || '99').localeCompare(b.time || '99'))
      const t = ord.slice(0, 5).map((x) => (x.time ? `${x.time} ${x.title}` : x.title)).join(', ')
      return ord.length > 5 ? `${t} e +${ord.length - 5}` : t
    }
    const lembs = lembretesDoDia(d.lembretes, dia, hoje)
    const linhas: string[] = []
    if (fazer.length) linhas.push(`pra fazer: ${nomes(fazer)}`)
    for (const l of lembs) linhas.push(l.texto)
    if (linhas.length) out.push({ em: quando(dia, cfg.manha), titulo: `bom dia ♥ hoje, ${ddmm}`, texto: linhas.join(' · '), tela: 'dashboard' })
    // de tarde: o que falta + o que é urgente (quem abriu o app depois do resumo da manhã não perde). de noite: só o que falta
    const urgente = lembs.filter((l) => l.tom === 'salmao').map((l) => l.texto)
    HORAS_PENDENTES.forEach((h, k) => {
      if (h <= cfg.manha) return
      const falta = cfg.pendentes ? fazer : []
      const extra = k === 0 ? urgente : []
      if (!falta.length && !extra.length) return
      const texto = [...(falta.length ? [nomes(falta)] : []), ...extra].join(' · ')
      out.push({ em: quando(dia, h), titulo: falta.length ? `ainda pra hoje (${falta.length})` : 'lembrete do meaow', texto, tela: 'dashboard' })
    })
  }

  return out
    .filter((a) => a.em.getTime() > agora.getTime() + 30_000)
    .sort((a, b) => a.em.getTime() - b.em.getTime())
    .slice(0, MAX)
}
