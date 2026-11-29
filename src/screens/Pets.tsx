import { useMemo, useState } from 'react'
import type { Pet, PetCoisa, PetCoisaEstado, PetCuidado, PetCuidadoTipo, PetsData, PetSupply } from '../types'
import { addEntry, removeEntry } from '../finance'
import { brl, shortDate, uid } from '../lib'
import { BlockBtn, CARD, ConfirmDelete, Field, HpBar, Labeled, PixelCard, ScreenHeader, Segmented, Stepper, SubTitle, Tag, TxtBtn } from '../ui'
import { useApp } from '../store'
import {
  casaAba,
  casaData,
  casaDias,
  casaQuando,
  COISA_ESTADOS,
  comprasPets,
  consumoDia,
  CUIDADO_TIPOS,
  CUIDADOS_BASICOS,
  cuidadoFeito,
  idadePet,
  intervaloTxt,
  naLista,
  PET_ESPECIES,
  poeNaLista,
  proximaCuidado,
  restoSuprimento,
  statusCuidado,
  sugestoesPets,
  tipoCuidado,
} from '../casa'
import type { NivelCuidado, Sugestao } from '../casa'
import { CasaChips, CasaLista, CasaNum, CasaSugestoes } from './Casa'

/* ============================================================
   ~/pets — cada pet e as necessidades dele, ração/areia (avisa antes de acabar),
   o que eles têm e precisam, a lista de compras deles e a saúde (vacina, vermífugo...)
   ============================================================ */

type PetsAba = 'pets' | 'racao' | 'coisas' | 'saude' | 'compras'
const PETS_ABAS: { id: PetsAba; label: string }[] = [
  { id: 'pets', label: 'pets' },
  { id: 'racao', label: 'ração' },
  { id: 'coisas', label: 'coisas' },
  { id: 'saude', label: 'saúde' },
  { id: 'compras', label: 'compras' },
]

const especieLabel = (e: Pet['especie']) => PET_ESPECIES.find((x) => x.id === e)?.label ?? e
/** "05/12" este ano, "05/12/27" noutro */
const dataAno = (k: string, hoje: string) => (k.slice(0, 4) === hoje.slice(0, 4) ? shortDate(k) : `${shortDate(k)}/${k.slice(2, 4)}`)
const ultimoDia = (xs: string[]) => [...xs].sort().pop()
/** título de card que pode ser comprido (ração golden castrados...): corta com reticências em vez de passar por cima do [ editar ] */
const PetTitulo = ({ children }: { children: string }) => <span className="min-w-0 truncate">{children}</span>

/** como está um cuidado: venceu (salmão), vence logo (destaque), a data, ou sem data */
function PetCuidadoTag({ st, hojeFeito, hoje }: { st: { prox: string; dias: number; nivel: NivelCuidado }; hojeFeito?: boolean; hoje: string }) {
  if (st.nivel === 'atrasado') return <Tag tone="salmao">venceu {casaQuando(st.dias)}</Tag>
  if (st.nivel === 'perto') return <Tag tone="neon">vence {casaQuando(st.dias)}</Tag>
  if (hojeFeito) return <Tag tone="neon">feito hoje</Tag>
  if (st.nivel === 'sem') return <Tag>sem data</Tag>
  return <Tag>{dataAno(st.prox, hoje)}</Tag>
}

/* ---------------- aba pets ---------------- */

/** o card de um pet: dados, necessidades e um resumo de ração, saúde e coisas (toque leva pra aba certa) */
function PetCard({ pet, onEdit, irPara }: { pet: Pet; onEdit: () => void; irPara: (a: PetsAba) => void }) {
  const app = useApp()
  const p = app.pets
  const meta = [especieLabel(pet.especie), idadePet(pet.nascimento, app.today), pet.peso.trim()].filter(Boolean).join(' · ')
  const racoes = p.suprimentos.filter((s) => s.nome.trim() && (s.consumo[pet.id] || 0) > 0).map((s) => ({ s, r: restoSuprimento(s, p.pets, app.today) }))
  const saude = p.cuidados
    .filter((c) => c.petId === pet.id)
    .map((c) => ({ c, st: statusCuidado(c, app.today) }))
    .filter((x) => x.st.nivel !== 'sem')
    .sort((a, b) => a.st.dias - b.st.dias)
  const precisa = p.coisas.filter((c) => c.petId === pet.id && c.estado === 'precisa').length
  const linha = 'flex min-h-[40px] w-full items-center gap-2 border-t-2 border-dashed border-linha text-left text-xs active:bg-claro'
  return (
    <PixelCard title={<PetTitulo>{pet.nome || '(sem nome)'}</PetTitulo>} action={<TxtBtn onClick={onEdit}>editar</TxtBtn>} bodyClass="px-4 pb-2 pt-3">
      {meta && <p className="text-xs text-tinta-suave">{meta}</p>}
      {pet.notas.trim() && <p className="mt-2 whitespace-pre-wrap border-2 border-dashed border-linha bg-claro p-2 text-xs leading-relaxed">{pet.notas}</p>}
      <div className="mt-2">
        {racoes.map(({ s, r }) => (
          <button key={s.id} type="button" className={linha} onClick={() => irPara('racao')}>
            <span className="shrink-0 font-bold">come</span>
            <span className="min-w-0 flex-1 truncate">
              {s.nome} · {s.consumo[pet.id]} {s.unidade === 'kg' ? 'g' : 'un'}/dia
            </span>
            {r && <Tag tone={r.dias <= 2 ? 'salmao' : r.dias <= 7 ? 'neon' : 'gray'}>{r.dias === 0 ? 'acabou' : `acaba em ~${r.dias}d`}</Tag>}
          </button>
        ))}
        {saude.slice(0, 2).map(({ c, st }) => (
          <button key={c.id} type="button" className={linha} onClick={() => irPara('saude')}>
            <span className="shrink-0 font-bold">saúde</span>
            <span className="min-w-0 flex-1 truncate">{c.nome || tipoCuidado(c.tipo).label}</span>
            <PetCuidadoTag st={st} hoje={app.today} hojeFeito={ultimoDia(c.feito) === app.today} />
          </button>
        ))}
        {precisa > 0 && (
          <button type="button" className={linha} onClick={() => irPara('coisas')}>
            <span className="shrink-0 font-bold">precisa</span>
            <span className="min-w-0 flex-1">
              {precisa} coisa{precisa > 1 ? 's' : ''}
            </span>
          </button>
        )}
        {!racoes.length && !saude.length && <p className="pb-1 text-[11px] text-tinta-suave">// diga o que ele come em ração e anote vacinas e remédios em saúde</p>}
      </div>
    </PixelCard>
  )
}

function PetEditor({ pet, onClose }: { pet: Pet; onClose: () => void }) {
  const app = useApp()
  const patch = (x: Partial<Pet>) => app.setPets((d) => ({ ...d, pets: d.pets.map((q) => (q.id === pet.id ? { ...q, ...x } : q)) }))
  const idade = idadePet(pet.nascimento, app.today)
  const pronto = () => {
    // pet novo que ficou sem nome não fica na lista
    if (!pet.nome.trim()) app.setPets((d) => ({ ...d, pets: d.pets.filter((q) => q.id !== pet.id) }))
    onClose()
  }
  const remover = () => {
    const prev = app.pets
    const next: PetsData = {
      ...prev,
      pets: prev.pets.filter((q) => q.id !== pet.id),
      cuidados: prev.cuidados.filter((c) => c.petId !== pet.id),
      coisas: prev.coisas.filter((c) => c.petId !== pet.id),
      suprimentos: prev.suprimentos.map((s) => {
        if (!(pet.id in s.consumo)) return s
        const consumo = { ...s.consumo }
        delete consumo[pet.id]
        return { ...s, consumo }
      }),
    }
    app.setPets(next)
    onClose()
    app.log(`[ ok ] ${pet.nome || 'pet'} apagado, com a saúde e as coisas dele`, () => app.setPets((cur) => (cur === next ? prev : cur)))
  }
  return (
    <section className={`${CARD} space-y-3 p-4`}>
      <Labeled label="nome">
        <Field autoFocus={!pet.nome} value={pet.nome} placeholder="ex: mimi" onChange={(e) => patch({ nome: e.target.value })} />
      </Labeled>
      <Labeled label="espécie">
        <CasaChips options={PET_ESPECIES} value={pet.especie} onChange={(especie) => patch({ especie })} />
      </Labeled>
      <div className="grid grid-cols-2 gap-3">
        <Labeled label="nascimento" hint={idade || 'se não souber, deixe vazio'}>
          <Field type="date" max={app.today} value={pet.nascimento} onChange={(e) => patch({ nascimento: e.target.value })} />
        </Labeled>
        <Labeled label="peso">
          <Field value={pet.peso} placeholder="ex: 4,2 kg" onChange={(e) => patch({ peso: e.target.value })} />
        </Labeled>
      </div>
      <Labeled label="necessidades" help="alergias, remédio de uso contínuo, ração especial, medos, o que for importante lembrar. aparece no card dele.">
        <textarea
          value={pet.notas}
          onChange={(e) => patch({ notas: e.target.value })}
          placeholder="ex: alergia a frango, remédio do rim todo dia"
          className="h-24 w-full resize-none moldura p-2.5 text-sm outline-none placeholder:text-tinta-clara focus:bg-claro"
        />
      </Labeled>
      <div className="flex items-center justify-between border-t-2 border-dashed border-linha pt-2">
        <ConfirmDelete label="apagar pet" onConfirm={remover} />
        <TxtBtn active onClick={pronto}>
          pronto
        </TxtBtn>
      </div>
    </section>
  )
}

function PetsTabPets({ irPara }: { irPara: (a: PetsAba) => void }) {
  const app = useApp()
  const p = app.pets
  const [aberto, setAberto] = useState<string | null>(null)
  const novo = () => {
    const pet: Pet = { id: uid(), nome: '', especie: 'gato', nascimento: '', peso: '', notas: '' }
    app.setPets((d) => ({ ...d, pets: [...d.pets, pet] }))
    setAberto(pet.id)
  }
  return (
    <>
      {p.pets.length === 0 && (
        <PixelCard title="seus pets" help="um card por pet, com as necessidades dele. a ração e a areia ficam em ração, os brinquedos e afins em coisas, vacinas e remédios em saúde, e a lista de compras deles em compras.">
          <p className="text-xs leading-relaxed text-tinta-suave">// nenhum pet ainda. cadastre cada um pra acompanhar ração, coisas, compras e saúde.</p>
        </PixelCard>
      )}
      {p.pets.map((pet) =>
        aberto === pet.id ? <PetEditor key={pet.id} pet={pet} onClose={() => setAberto(null)} /> : <PetCard key={pet.id} pet={pet} onEdit={() => setAberto(pet.id)} irPara={irPara} />,
      )}
      {!aberto && (
        <BlockBtn tone="neon" className="w-full" onClick={novo}>
          [ + novo pet ]
        </BlockBtn>
      )}
    </>
  )
}

/* ---------------- aba ração ---------------- */

/** ração, areia, sachê: quanto falta pra acabar, quem consome quanto, [ abri um pacote novo ] */
function PetSupplyCard({ s, onEdit }: { s: PetSupply; onEdit: () => void }) {
  const app = useApp()
  const p = app.pets
  const r = restoSuprimento(s, p.pets, app.today)
  const dia = consumoDia(s, p.pets)
  const un = s.unidade === 'kg' ? 'g' : 'un'
  const quem = p.pets
    .filter((x) => (s.consumo[x.id] || 0) > 0)
    .map((x) => `${x.nome || '?'} ${s.consumo[x.id]}`)
    .join(' + ')
  const naL = naLista(p.lista, s.id, s.nome)
  const abrirNovo = () => {
    const prev = app.pets
    const sobra = Math.max(0, s.estoque - 1)
    const next = { ...prev, suprimentos: prev.suprimentos.map((x) => (x.id === s.id ? { ...x, aberto: app.today, estoque: sobra } : x)) }
    app.setPets(next)
    app.log(`[ ok ] ${s.nome}: pacote novo aberto hoje${s.estoque > 0 ? ` (${sobra} fechado${sobra === 1 ? '' : 's'} guardado${sobra === 1 ? '' : 's'})` : ''}`, () =>
      app.setPets((cur) => (cur === next ? prev : cur)),
    )
  }
  const praLista = () => {
    app.setPets((d) => ({ ...d, lista: poeNaLista(d.lista, s.nome, s.id) }))
    app.log(`[ ok ] ${s.nome} na lista dos pets`)
  }
  return (
    <PixelCard title={<PetTitulo>{s.nome || '(sem nome)'}</PetTitulo>} action={<TxtBtn onClick={onEdit}>editar</TxtBtn>}>
      {r ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <HpBar value={Math.round(r.fracao * 100)} max={100} color={r.dias <= 2 ? 'var(--color-salmao)' : undefined} />
            <span className="text-sm font-bold">{r.dias === 0 ? 'acaba hoje' : `acaba em ~${r.dias} dia${r.dias > 1 ? 's' : ''}`}</span>
          </div>
          <p className="mt-1 text-xs text-tinta-suave">
            {r.dias > 0 ? `lá pra ${casaData(r.fim)}` : 'ou já acabou'}
            {s.estoque > 0 ? `, contando ${s.estoque} pacote${s.estoque > 1 ? 's' : ''} fechado${s.estoque > 1 ? 's' : ''}` : ''}
          </p>
        </>
      ) : (
        <p className="text-xs text-tinta-suave">
          {!s.aberto ? `// nenhum pacote aberto${s.estoque ? ` · ${s.estoque} fechado${s.estoque > 1 ? 's' : ''}` : ''}` : '// diga o tamanho do pacote e quanto cada pet consome por dia pra saber quando acaba'}
        </p>
      )}
      <p className="mt-2 text-xs leading-relaxed">
        {s.pacote ? `pacote de ${String(s.pacote).replace('.', ',')} ${s.unidade === 'kg' ? 'kg' : 'un'}` : 'pacote sem tamanho'}
        {s.aberto ? `, aberto ${casaQuando(casaDias(app.today, s.aberto))}` : ''}
        <br />
        {dia ? `${quem} = ${dia} ${un}/dia` : 'consumo por dia não informado'}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <BlockBtn size="sm" onClick={abrirNovo}>
          [ abri um pacote novo ]
        </BlockBtn>
        {naL ? (
          <Tag tone="neon">na lista</Tag>
        ) : (
          <BlockBtn size="sm" onClick={praLista}>
            [ + lista dos pets ]
          </BlockBtn>
        )}
      </div>
    </PixelCard>
  )
}

function PetSupplyEditor({ s, onClose }: { s: PetSupply; onClose: () => void }) {
  const app = useApp()
  const p = app.pets
  const upd = (fn: (x: PetSupply) => PetSupply) => app.setPets((d) => ({ ...d, suprimentos: d.suprimentos.map((x) => (x.id === s.id ? fn(x) : x)) }))
  const patch = (x: Partial<PetSupply>) => upd((q) => ({ ...q, ...x }))
  const un = s.unidade === 'kg' ? 'g' : 'un'
  const pronto = () => {
    if (!s.nome.trim()) app.setPets((d) => ({ ...d, suprimentos: d.suprimentos.filter((x) => x.id !== s.id) }))
    onClose()
  }
  const remover = () => {
    const prev = app.pets
    const next = { ...prev, suprimentos: prev.suprimentos.filter((x) => x.id !== s.id), dispensadas: prev.dispensadas.filter((x) => x !== s.id) }
    app.setPets(next)
    onClose()
    app.log(`[ ok ] "${s.nome || 'sem nome'}" apagado`, () => app.setPets((cur) => (cur === next ? prev : cur)))
  }
  return (
    <section className={`${CARD} space-y-3 p-4`}>
      <Labeled label="o que é">
        <Field autoFocus={!s.nome} value={s.nome} placeholder="ex: ração golden castrados, areia" onChange={(e) => patch({ nome: e.target.value })} />
      </Labeled>
      <div className="grid grid-cols-2 gap-3">
        <Labeled label="vem em">
          <CasaChips
            options={[
              { id: 'kg', label: 'kg' },
              { id: 'un', label: 'unidades' },
            ]}
            value={s.unidade}
            onChange={(unidade) => patch({ unidade })}
          />
        </Labeled>
        <Labeled label={`pacote (${s.unidade === 'kg' ? 'kg' : 'un'})`}>
          <CasaNum value={s.pacote} onChange={(pacote) => patch({ pacote })} placeholder={s.unidade === 'kg' ? 'ex: 3' : 'ex: 12'} label="tamanho do pacote" />
        </Labeled>
      </div>
      <Labeled
        label={`quanto cada um ${s.unidade === 'kg' ? 'come' : 'usa'} por dia (${un})`}
        help="veja a porção na embalagem (pelo peso dele) ou pese um dia. quem não usa, deixe vazio. pra areia, ponha mais ou menos quanto sai por dia."
      >
        {p.pets.length === 0 ? (
          <p className="text-xs text-tinta-suave">// cadastre os pets primeiro (aba pets)</p>
        ) : (
          <div className="space-y-2">
            {p.pets.map((pet) => (
              <div key={pet.id} className="flex items-center gap-2">
                <span className="w-24 truncate text-sm font-bold">{pet.nome || '(sem nome)'}</span>
                <CasaNum
                  value={s.consumo[pet.id] || 0}
                  onChange={(v) => upd((q) => ({ ...q, consumo: { ...q.consumo, [pet.id]: v } }))}
                  className="w-20"
                  placeholder="0"
                  label={`quanto ${pet.nome} consome por dia`}
                />
                <span className="text-xs">{un}/dia</span>
              </div>
            ))}
          </div>
        )}
      </Labeled>
      <div className="grid grid-cols-2 gap-3">
        <Labeled label="abri o pacote em">
          <Field type="date" max={app.today} value={s.aberto} onChange={(e) => patch({ aberto: e.target.value })} />
        </Labeled>
        <Labeled label="fechados guardados">
          <Stepper value={s.estoque} min={0} max={20} onChange={(estoque) => patch({ estoque })} />
        </Labeled>
      </div>
      <div className="flex items-center justify-between border-t-2 border-dashed border-linha pt-2">
        <ConfirmDelete label="apagar" onConfirm={remover} />
        <TxtBtn active onClick={pronto}>
          pronto
        </TxtBtn>
      </div>
    </section>
  )
}

function PetsTabRacao() {
  const app = useApp()
  const p = app.pets
  const [aberto, setAberto] = useState<string | null>(null)
  const novo = () => {
    const s: PetSupply = { id: uid(), nome: '', unidade: 'kg', pacote: 0, consumo: {}, aberto: app.today, estoque: 0 }
    app.setPets((d) => ({ ...d, suprimentos: [...d.suprimentos, s] }))
    setAberto(s.id)
  }
  return (
    <>
      {p.suprimentos.length === 0 && (
        <PixelCard title="ração e areia" help="cadastre cada ração (e a areia, o sachê...) com o tamanho do pacote, o dia em que abriu e quanto cada pet consome por dia. o app calcula quando acaba, avisa no ~/ e sugere comprar antes.">
          <p className="text-xs leading-relaxed text-tinta-suave">// nada cadastrado. com o tamanho do pacote e quanto cada um come por dia, o app avisa antes de acabar.</p>
        </PixelCard>
      )}
      {p.suprimentos.map((s) => (aberto === s.id ? <PetSupplyEditor key={s.id} s={s} onClose={() => setAberto(null)} /> : <PetSupplyCard key={s.id} s={s} onEdit={() => setAberto(s.id)} />))}
      {!aberto && (
        <BlockBtn tone="neon" className="w-full" onClick={novo}>
          [ + ração, areia, sachê... ]
        </BlockBtn>
      )}
    </>
  )
}

/* ---------------- aba coisas ---------------- */

const coisaTom = (e: PetCoisaEstado) => (e === 'precisa' || e === 'gasto' ? 'salmao' : e === 'novo' ? 'neon' : 'gray')

function PetCoisaRow({ c, onOpen }: { c: PetCoisa; onOpen: () => void }) {
  const app = useApp()
  const naL = naLista(app.pets.lista, c.id, c.nome)
  const label = COISA_ESTADOS.find((x) => x.id === c.estado)?.label ?? c.estado
  return (
    <div className="flex items-center gap-2 border-b-2 border-dashed border-linha last:border-b-0">
      <button type="button" onClick={onOpen} className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 text-left">
        <span className="min-w-0 flex-1 truncate text-sm font-bold">{c.nome}</span>
        <Tag tone={coisaTom(c.estado)}>{label}</Tag>
      </button>
      {(c.estado === 'precisa' || c.estado === 'gasto') &&
        (naL ? (
          <Tag tone="neon">na lista</Tag>
        ) : (
          <TxtBtn
            className="shrink-0"
            onClick={() => {
              app.setPets((d) => ({ ...d, lista: poeNaLista(d.lista, c.nome, c.id) }))
              app.log(`[ ok ] "${c.nome}" na lista dos pets`)
            }}
          >
            + lista
          </TxtBtn>
        ))}
    </div>
  )
}

function PetCoisaEditor({ c, onClose }: { c: PetCoisa; onClose: () => void }) {
  const app = useApp()
  const p = app.pets
  const [nomeAntes] = useState(c.nome)
  const patch = (x: Partial<PetCoisa>) => app.setPets((d) => ({ ...d, coisas: d.coisas.map((q) => (q.id === c.id ? { ...q, ...x } : q)) }))
  // passou a ter (comprou, ganhou): "desde" vira hoje. precisa: já entra na lista dos pets
  const mudaEstado = (estado: PetCoisaEstado) =>
    app.setPets((d) => ({
      ...d,
      coisas: d.coisas.map((q) => (q.id !== c.id ? q : { ...q, estado, desde: q.estado === 'precisa' && estado !== 'precisa' ? app.today : q.desde })),
      lista: estado === 'precisa' ? poeNaLista(d.lista, c.nome, c.id) : d.lista,
    }))
  const pronto = () => {
    if (!c.nome.trim()) patch({ nome: nomeAntes })
    onClose()
  }
  const remover = () => {
    const prev = app.pets
    const next = { ...prev, coisas: prev.coisas.filter((x) => x.id !== c.id), dispensadas: prev.dispensadas.filter((x) => x !== c.id) }
    app.setPets(next)
    onClose()
    app.log(`[ ok ] "${c.nome}" apagado`, () => app.setPets((cur) => (cur === next ? prev : cur)))
  }
  const donos = [{ id: '', label: 'todos' }, ...p.pets.map((x) => ({ id: x.id, label: x.nome || '(sem nome)' }))]
  return (
    <section className="-mx-4 space-y-3 border-b-2 border-dashed border-linha bg-claro px-4 py-3">
      <Labeled label="nome">
        <Field value={c.nome} onChange={(e) => patch({ nome: e.target.value })} />
      </Labeled>
      <Labeled label="como está" help="novo e bom: tudo certo. gasto: hora de trocar (aparece nas sugestões). precisa: ainda não tem (vai pra lista dos pets).">
        <CasaChips options={COISA_ESTADOS} value={c.estado} onChange={mudaEstado} />
      </Labeled>
      {p.pets.length > 0 && (
        <Labeled label="de quem">
          <CasaChips options={donos} value={c.petId} onChange={(petId) => patch({ petId })} />
        </Labeled>
      )}
      {c.desde && c.estado !== 'precisa' && <p className="text-xs text-tinta-suave">tem desde {casaData(c.desde)}</p>}
      <div className="flex items-center justify-between border-t-2 border-dashed border-linha pt-2">
        <ConfirmDelete label="apagar" onConfirm={remover} />
        <TxtBtn active onClick={pronto}>
          pronto
        </TxtBtn>
      </div>
    </section>
  )
}

function PetsTabCoisas() {
  const app = useApp()
  const p = app.pets
  const [nome, setNome] = useState('')
  const [dono, setDono] = useState('')
  const [aberto, setAberto] = useState<string | null>(null)
  const add = (estado: PetCoisaEstado) => {
    const n = nome.trim()
    if (!n) return
    const c: PetCoisa = { id: uid(), petId: dono, nome: n, estado, desde: estado === 'precisa' ? undefined : app.today }
    app.setPets((d) => ({ ...d, coisas: [...d.coisas, c], lista: estado === 'precisa' ? poeNaLista(d.lista, n, c.id) : d.lista }))
    setNome('')
    app.log(estado === 'precisa' ? `[ ok ] "${n}" anotado e na lista dos pets` : `[ ok ] "${n}" anotado`)
  }
  const donos = [{ id: '', label: 'todos' }, ...p.pets.map((x) => ({ id: x.id, label: x.nome || '(sem nome)' }))]
  const grupos = [...p.pets.map((x) => ({ id: x.id, label: x.nome || '(sem nome)' })), { id: '', label: 'de todos' }]
    .map((g) => ({ ...g, itens: p.coisas.filter((c) => (g.id ? c.petId === g.id : !p.pets.some((x) => x.id === c.petId))) }))
    .filter((g) => g.itens.length)
  return (
    <>
      <PixelCard
        title="anotar coisa"
        help="brinquedo, cama, arranhador, caixa de transporte, comedouro... [ + tem ] anota o que eles já têm. [ + precisa ] anota o que falta e já põe na lista dos pets."
      >
        <Field value={nome} placeholder="ex: varinha de pena, arranhador" aria-label="coisa nova" onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add('bom')} />
        {p.pets.length > 0 && (
          <div className="mt-2">
            <p className="mb-1 text-xs font-bold">de quem</p>
            <CasaChips options={donos} value={dono} onChange={setDono} />
          </div>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <BlockBtn onClick={() => add('bom')}>[ + tem ]</BlockBtn>
          <BlockBtn tone="neon" onClick={() => add('precisa')}>
            [ + precisa ]
          </BlockBtn>
        </div>
      </PixelCard>
      {grupos.length > 0 && (
        <PixelCard
          title="o que eles têm"
          bodyClass="px-4 pb-2 pt-1"
          help="toque numa coisa pra mudar como está: novo, bom, gasto (hora de trocar) ou precisa (ainda não tem). gasto e precisa aparecem nas sugestões da lista dos pets."
        >
          {grupos.map((g) => (
            <div key={g.id || 'todos'} className="pt-2">
              <SubTitle>{g.label}</SubTitle>
              {g.itens.map((c) => (aberto === c.id ? <PetCoisaEditor key={c.id} c={c} onClose={() => setAberto(null)} /> : <PetCoisaRow key={c.id} c={c} onOpen={() => setAberto(c.id)} />))}
            </div>
          ))}
        </PixelCard>
      )}
    </>
  )
}

/* ---------------- aba saúde ---------------- */

function PetCuidadoRow({ c, st, pet, onOpen }: { c: PetCuidado; st: ReturnType<typeof statusCuidado>; pet: Pet; onOpen: () => void }) {
  const app = useApp()
  const t = tipoCuidado(c.tipo)
  const ultima = ultimoDia(c.feito)
  const hojeFeito = ultima === app.today
  const feito = () => {
    const prev = app.pets
    const next = { ...prev, cuidados: prev.cuidados.map((x) => (x.id === c.id ? cuidadoFeito(x, app.today) : x)) }
    app.setPets(next)
    const prox = proximaCuidado(cuidadoFeito(c, app.today))
    app.log(`[ ok ] ${pet.nome}: ${c.nome || t.label} feito hoje${prox ? ` · próxima ${casaData(prox)}` : ''}`, () => app.setPets((cur) => (cur === next ? prev : cur)))
  }
  const meta = [c.nome && c.nome !== t.label ? t.label : '', ultima ? `última ${dataAno(ultima, app.today)}` : 'falta a última vez', c.intervalo ? `a cada ${intervaloTxt(c.intervalo)}` : '']
    .filter(Boolean)
    .join(' · ')
  return (
    <div className="border-b-2 border-dashed border-linha py-2 last:border-b-0">
      <button type="button" onClick={onOpen} className="flex min-h-[36px] w-full items-center gap-2 text-left">
        <span className="min-w-0 flex-1 truncate text-sm font-bold">{c.nome || t.label}</span>
        <PetCuidadoTag st={st} hoje={app.today} hojeFeito={hojeFeito} />
      </button>
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 text-[11px] leading-snug text-tinta-suave">{meta}</span>
        {!hojeFeito && (
          <BlockBtn size="sm" tone={st.nivel === 'atrasado' || st.nivel === 'perto' ? 'neon' : 'white'} onClick={feito}>
            [ feito hoje ]
          </BlockBtn>
        )}
      </div>
    </div>
  )
}

function PetCuidadoEditor({ c, onClose }: { c: PetCuidado; onClose: () => void }) {
  const app = useApp()
  const upd = (fn: (x: PetCuidado) => PetCuidado) => app.setPets((d) => ({ ...d, cuidados: d.cuidados.map((x) => (x.id === c.id ? fn(x) : x)) }))
  const patch = (x: Partial<PetCuidado>) => upd((q) => ({ ...q, ...x }))
  const hist = [...c.feito].sort()
  const ultima = hist[hist.length - 1] ?? ''
  // mudar a "última vez" troca a mais recente do histórico (ou cria, se não tinha)
  const setUltima = (v: string) =>
    upd((q) => {
      const antes = [...q.feito].sort().slice(0, -1)
      return { ...q, feito: v ? [...new Set([...antes, v])].sort() : antes }
    })
  // trocar o tipo traz o intervalo padrão dele (se o intervalo ainda era o padrão do tipo anterior)
  const mudaTipo = (tipo: PetCuidadoTipo) => upd((q) => ({ ...q, tipo, intervalo: q.intervalo === tipoCuidado(q.tipo).intervalo ? tipoCuidado(tipo).intervalo : q.intervalo }))
  const pronto = () => {
    if (!c.nome.trim()) patch({ nome: tipoCuidado(c.tipo).label })
    onClose()
  }
  const remover = () => {
    const prev = app.pets
    const next = { ...prev, cuidados: prev.cuidados.filter((x) => x.id !== c.id) }
    app.setPets(next)
    onClose()
    app.log(`[ ok ] "${c.nome || tipoCuidado(c.tipo).label}" apagado`, () => app.setPets((cur) => (cur === next ? prev : cur)))
  }
  const prox = proximaCuidado(c)
  return (
    <section className="-mx-4 space-y-3 border-b-2 border-dashed border-linha bg-claro px-4 py-3">
      <Labeled label="tipo">
        <CasaChips options={CUIDADO_TIPOS} value={c.tipo} onChange={mudaTipo} />
      </Labeled>
      <Labeled label="nome">
        <Field autoFocus={!c.nome} value={c.nome} placeholder="ex: v4, vermífugo, remédio do rim" onChange={(e) => patch({ nome: e.target.value })} />
      </Labeled>
      <Labeled label="repete a cada" help="o padrão vem do tipo (vacina 1 ano, vermífugo 3 meses, antipulgas 1 mês), mas siga o que o veterinário falou. 0 = não repete.">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { n: 1, l: 'dia' },
            { n: 30, l: 'mês' },
            { n: 90, l: '3 meses' },
            { n: 365, l: 'ano' },
          ].map((o) => (
            <TxtBtn key={o.n} active={c.intervalo === o.n} onClick={() => patch({ intervalo: o.n })}>
              {o.l}
            </TxtBtn>
          ))}
          <CasaNum value={c.intervalo} onChange={(v) => patch({ intervalo: Math.max(0, Math.round(v)) })} className="w-16" label="intervalo em dias" />
          <span className="text-xs">dias</span>
        </div>
      </Labeled>
      <div className="grid grid-cols-2 gap-3">
        <Labeled label="última vez">
          <Field type="date" max={app.today} value={ultima} onChange={(e) => setUltima(e.target.value)} />
        </Labeled>
        <Labeled label="próxima" help="se o veterinário marcou um dia, ponha aqui. vazio: a última vez + o intervalo.">
          <Field type="date" value={c.proxima} onChange={(e) => patch({ proxima: e.target.value })} />
        </Labeled>
      </div>
      <p className="text-xs text-tinta-suave">
        {prox ? `próxima: ${casaData(prox)}${prox.slice(0, 4) !== app.today.slice(0, 4) ? ` de ${prox.slice(0, 4)}` : ''}${c.proxima ? ' (marcada à mão)' : ''}` : '// sem próxima: ponha a última vez ou o dia marcado'}
      </p>
      {hist.length > 1 && (
        <p className="text-[11px] leading-relaxed text-tinta-suave">
          histórico:{' '}
          {[...hist]
            .reverse()
            .map((k) => dataAno(k, app.today))
            .join(', ')}
        </p>
      )}
      <div className="flex items-center justify-between border-t-2 border-dashed border-linha pt-2">
        <ConfirmDelete label="apagar" onConfirm={remover} />
        <TxtBtn active onClick={pronto}>
          pronto
        </TxtBtn>
      </div>
    </section>
  )
}

const NIVEL_ORDEM: Record<NivelCuidado, number> = { atrasado: 0, perto: 1, ok: 2, sem: 3 }

function PetsTabSaude() {
  const app = useApp()
  const p = app.pets
  const [aberto, setAberto] = useState<string | null>(null)
  const novo = (pet: Pet) => {
    const t = CUIDADO_TIPOS[0]
    const c: PetCuidado = { id: uid(), petId: pet.id, tipo: t.id, nome: '', intervalo: t.intervalo, feito: [], proxima: '' }
    app.setPets((d) => ({ ...d, cuidados: [...d.cuidados, c] }))
    setAberto(c.id)
  }
  const basicos = (pet: Pet) => {
    const prev = app.pets
    const novos: PetCuidado[] = CUIDADOS_BASICOS[pet.especie].map(([tipo, nome]) => ({ id: uid(), petId: pet.id, tipo, nome, intervalo: tipoCuidado(tipo).intervalo, feito: [], proxima: '' }))
    const next = { ...prev, cuidados: [...prev.cuidados, ...novos] }
    app.setPets(next)
    app.log(`[ ok ] ${novos.length} cuidados anotados pra ${pet.nome}: toque em cada um e ponha a última vez`, () => app.setPets((cur) => (cur === next ? prev : cur)))
  }
  if (!p.pets.length)
    return (
      <PixelCard title="saúde">
        <p className="text-xs text-tinta-suave">// cadastre os pets primeiro (aba pets)</p>
      </PixelCard>
    )
  return (
    <>
      {p.pets.map((pet, i) => {
        const itens = p.cuidados
          .filter((c) => c.petId === pet.id)
          .map((c) => ({ c, st: statusCuidado(c, app.today) }))
          .sort((a, b) => NIVEL_ORDEM[a.st.nivel] - NIVEL_ORDEM[b.st.nivel] || a.st.dias - b.st.dias)
        return (
          <PixelCard
            key={pet.id}
            title={<PetTitulo>{pet.nome || '(sem nome)'}</PetTitulo>}
            bodyClass="px-4 py-1"
            action={<TxtBtn onClick={() => novo(pet)}>+ cuidado</TxtBtn>}
            help={
              i === 0
                ? 'vacinas, vermífugo, antipulgas, consultas, banho/tosa e remédios. cada um tem a última vez e de quanto em quanto tempo repete, e o app calcula a próxima. [ feito hoje ] guarda no histórico. vencido fica em salmão, perto de vencer em destaque, e os dois aparecem nos lembretes do ~/.'
                : undefined
            }
          >
            {itens.length === 0 && (
              <div className="py-3">
                <p className="text-xs text-tinta-suave">// nada anotado ainda</p>
                <BlockBtn size="sm" className="mt-2" onClick={() => basicos(pet)}>
                  [ + cuidados básicos{pet.especie !== 'outro' ? ` de ${especieLabel(pet.especie)}` : ''} ]
                </BlockBtn>
              </div>
            )}
            {itens.map(({ c, st }) =>
              aberto === c.id ? <PetCuidadoEditor key={c.id} c={c} onClose={() => setAberto(null)} /> : <PetCuidadoRow key={c.id} c={c} st={st} pet={pet} onOpen={() => setAberto(c.id)} />,
            )}
          </PixelCard>
        )
      })}
    </>
  )
}

/* ---------------- aba compras ---------------- */

function PetsTabCompras() {
  const app = useApp()
  const p = app.pets
  const sugestoes = useMemo(() => sugestoesPets(p, app.today), [p, app.today])
  const set = app.setPets
  const addSug = (s: Sugestao) => set((d) => ({ ...d, lista: poeNaLista(d.lista, s.nome, s.id, s.qtd) }))
  const addTodas = () => {
    set((d) => ({ ...d, lista: sugestoes.reduce((l, s) => poeNaLista(l, s.nome, s.id, s.qtd), d.lista) }))
    app.log(`[ ok ] ${sugestoes.length} sugestões na lista`)
  }
  const pular = (s: Sugestao) => {
    set((d) => ({ ...d, dispensadas: [...d.dispensadas, s.id] }))
    app.log(`[ ok ] "${s.nome}" fica pra depois`, () => set((d) => ({ ...d, dispensadas: d.dispensadas.filter((x) => x !== s.id) })))
  }
  const comprar = (valor: number) => {
    const prev = app.pets
    const feitos = prev.lista.filter((x) => x.feito).length
    const next = comprasPets(prev, app.today)
    set(next)
    const entry = valor > 0 && app.fin.cycleStart ? uid() : ''
    if (entry) app.setFin((f) => addEntry(f, { id: entry, kind: 'gasto', date: app.today, desc: 'compras dos pets', categoria: 'pets', valor }))
    app.log(`[ ok ] compras dos pets feitas${feitos ? `: ${feitos} ${feitos === 1 ? 'item' : 'itens'} em casa` : ''}${entry ? ` · -${brl(valor)} em pets` : ''}`, () => {
      set((cur) => (cur === next ? prev : cur))
      if (entry) app.setFin((f) => removeEntry(f, entry))
    })
  }
  return (
    <>
      <CasaSugestoes
        itens={sugestoes}
        onAdd={addSug}
        onAll={addTodas}
        onSkip={pular}
        help="ração ou areia que acaba em até 7 dias, o que eles precisam e o que está gasto. [ x ] deixa pra depois."
      />
      <CasaLista
        titulo="lista dos pets"
        lista={p.lista}
        setLista={(fn) => set((d) => ({ ...d, lista: fn(d.lista) }))}
        categoria="pets"
        placeholder="ex: petisco, areia, brinquedo"
        depois="ração e areia viram pacote guardado (ou o aberto, se o de agora acabou) e as coisas passam a ser 'novo'"
        onComprar={comprar}
        help="marque [X] o que for pegando. [ fiz as compras ]: ração e areia entram como pacote fechado (ou viram o pacote aberto, se o de agora acabou) e o que eles precisavam passa a ser 'novo'. o resto fica pra próxima."
      />
    </>
  )
}

export function PetsScreen() {
  const app = useApp()
  const [aba, setAbaRaw] = useState<PetsAba>(() => PETS_ABAS.find((a) => a.id === casaAba.pets)?.id ?? 'pets')
  const setAba = (a: PetsAba) => {
    casaAba.pets = a
    setAbaRaw(a)
  }
  return (
    <div className="space-y-4">
      <ScreenHeader path="~/pets" onBack={() => app.setView('dashboard')} />
      <Segmented options={PETS_ABAS} value={aba} onChange={setAba} />
      {aba === 'pets' && <PetsTabPets irPara={setAba} />}
      {aba === 'racao' && <PetsTabRacao />}
      {aba === 'coisas' && <PetsTabCoisas />}
      {aba === 'saude' && <PetsTabSaude />}
      {aba === 'compras' && <PetsTabCompras />}
    </div>
  )
}
