import type { Bill, PetsData, RoutineItem, Task, View } from './types'
import { addDays, dateKey, parseKey } from './lib'
import { lembretesCasa } from './casa'
import { billLabel } from './finance'

/* ============================================================
   avisos: notificações do celular (só no APK)
   - tarefa com horário: avisa uns minutos antes (e na hora, se escolher 0)
   - resumo da manhã: tarefas do dia sem horário, contas vencendo, ração/areia acabando e cuidados dos pets
   - rotina com horário: opcional (pode ser muita coisa)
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
}

export const AVISOS_PADRAO: ConfigAvisos = { ligado: false, manha: '08:00', antes: 15, rotina: false }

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
  bills: Bill[]
  pets: PetsData | null
  despensa: Parameters<typeof lembretesCasa>[0]
}

/** quantos dias pra frente agenda */
const DIAS = 7
/** o android limita quantos alarmes um app pode ter: fica nos primeiros */
const MAX = 60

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

  // resumo da manhã de cada dia
  /** ração/areia que já avisou "acaba hoje" (não repete nos dias seguintes) */
  const acabou = new Set<string>()
  for (let i = 0; i <= DIAS; i++) {
    const dia = dateKey(addDays(agora, i))
    const linhas: string[] = []
    const semHora = d.tasks.filter((t) => !t.doneAt && t.date === dia && !t.time).map((t) => t.title)
    if (semHora.length) linhas.push(`pra fazer: ${semHora.join(', ')}`)
    const comHora = d.tasks.filter((t) => !t.doneAt && t.date === dia && t.time).sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))
    if (comHora.length) linhas.push(`com horário: ${comHora.map((t) => `${t.time} ${t.title}`).join(', ')}`)
    // contas: no dia e na véspera
    for (const b of d.bills) {
      if (b.vence === dia) linhas.push(`${billLabel(b)} vence hoje`)
      else if (b.vence === dateKey(addDays(parseKey(dia), 1))) linhas.push(`${billLabel(b)} vence amanhã`)
    }
    // ração/areia acabando e cuidados dos pets (a conta de quanto falta muda a cada dia)
    if (d.pets) {
      for (const l of lembretesCasa(d.despensa, d.pets, dia)) {
        if (l.tela !== 'pets') continue
        if (l.etiqueta === 'ração') {
          if (acabou.has(l.id)) continue
          if (l.dias <= 0) acabou.add(l.id)
        }
        linhas.push(l.texto)
      }
    }
    if (linhas.length === 0) continue
    // o título é do ponto de vista de quando o aviso chega (de manhã, no próprio dia)
    out.push({ em: quando(dia, cfg.manha), titulo: `bom dia ♥ hoje, ${dia.slice(8)}/${dia.slice(5, 7)}`, texto: linhas.join(' · '), tela: 'dashboard' })
  }

  return out
    .filter((a) => a.em.getTime() > agora.getTime() + 30_000)
    .sort((a, b) => a.em.getTime() - b.em.getTime())
    .slice(0, MAX)
}
