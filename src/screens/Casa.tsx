import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { ShopItem } from '../types'
import { parseMoney } from '../lib'
import { BlockBtn, Check, Field, Labeled, MoneyField, PixelCard, SubTitle, Tag, TxtBtn } from '../ui'
import { useApp } from '../store'
import { casaAba, lembretesCasa, mesmoNome, poeNaLista } from '../casa'
import { estoque, gramas, previsao } from '../erva'
import type { Lembrete, Sugestao } from '../casa'

/* ============================================================
   peças da casa usadas pela despensa e pelos pets:
   sugestões, lista de compras, escolha em chips e o card de lembretes do ~/
   ============================================================ */

/** escolha de uma opção em chips [ a ] [ b ] (quebra linha se precisar) */
export function CasaChips<T extends string>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T | null; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map((o) => (
        <TxtBtn key={o.id} active={value === o.id} onClick={() => onChange(o.id)}>
          {o.label}
        </TxtBtn>
      ))}
    </div>
  )
}

/** campo de número que aceita vírgula (3,5). vazio não muda nada, pra dar pra apagar e digitar outro */
export function CasaNum({ value, onChange, placeholder, className = '', label }: {
  value: number
  onChange: (v: number) => void
  placeholder?: string
  className?: string
  label?: string
}) {
  const fmt = (v: number) => (v ? String(v).replace('.', ',') : '')
  const [txt, setTxt] = useState(() => fmt(value))
  // mudou por fora (chip, outro campo): mostra o valor novo
  useEffect(() => {
    if ((Number(txt.replace(',', '.')) || 0) !== value) setTxt(fmt(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return (
    <Field
      inputMode="decimal"
      value={txt}
      placeholder={placeholder}
      aria-label={label}
      className={className}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.,]/g, '')
        setTxt(t)
        if (t) onChange(Number(t.replace(',', '.')) || 0)
      }}
    />
  )
}

/** sugestões pra lista: cada uma com o motivo, [ + ] põe na lista e [ x ] deixa pra outra vez */
export function CasaSugestoes({ itens, onAdd, onAll, onSkip, help }: {
  itens: Sugestao[]
  onAdd: (s: Sugestao) => void
  onAll: () => void
  onSkip: (s: Sugestao) => void
  help: ReactNode
}) {
  if (!itens.length) return null
  return (
    <PixelCard title="sugestões" help={help} bodyClass="px-4 py-1" action={itens.length > 1 ? <TxtBtn onClick={onAll}>+ todas</TxtBtn> : undefined}>
      {itens.map((s) => (
        <div key={s.id} className="flex items-center gap-1.5 border-b-2 border-dashed border-linha py-1.5 last:border-b-0">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">
              {s.nome}
              {s.qtd && <span className="font-normal text-tinta-suave"> · {s.qtd}</span>}
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-tinta-suave">{s.peso === 0 ? <Tag tone="salmao">{s.motivo}</Tag> : s.motivo}</p>
          </div>
          <TxtBtn className="shrink-0" title="agora não (volta depois da próxima compra)" onClick={() => onSkip(s)}>
            x
          </TxtBtn>
          <BlockBtn size="sm" tone="neon" onClick={() => onAdd(s)}>
            [ + ]
          </BlockBtn>
        </div>
      ))}
    </PixelCard>
  )
}

/**
 * lista de compras: [ ] / [X] (no carrinho), [ x ] tira, campo pra pôr mais coisa
 * e [ fiz as compras ] (com o valor gasto opcional, que vai pras finanças)
 */
export function CasaLista({ titulo, lista, setLista, secaoDe, secoes, onComprar, categoria, placeholder, help, depois, onCheck }: {
  titulo: string
  lista: ShopItem[]
  setLista: (fn: (l: ShopItem[]) => ShopItem[]) => void
  /** em que seção cada item aparece (ex: lugar da despensa) e a ordem das seções */
  secaoDe?: (i: ShopItem) => string
  secoes?: { id: string; label: string }[]
  /** fecha as compras; valor = quanto gastou (0 = não lança nas finanças) */
  onComprar: (valor: number) => void
  /** categoria do gasto em ./financas */
  categoria: string
  placeholder: string
  help: ReactNode
  /** o que acontece com o que foi pro carrinho, em poucas palavras */
  depois: string
  /** comprou: marcar já leva o item pra casa (sem carrinho); o botão de baixo fica só pra lançar o gasto */
  onCheck?: (it: ShopItem) => void
}) {
  const app = useApp()
  const [nome, setNome] = useState('')
  const [fechando, setFechando] = useState(false)
  const [valor, setValor] = useState('')
  const feitos = lista.filter((x) => x.feito).length

  const add = () => {
    const n = nome.trim()
    if (!n) return
    if (lista.some((x) => mesmoNome(x.nome, n))) return app.log(`[ !! ] "${n}" já está na lista`)
    setLista((l) => poeNaLista(l, n))
    setNome('')
  }
  const toggle = (id: string) => {
    const it = lista.find((x) => x.id === id)
    if (onCheck && it) return onCheck(it)
    setLista((l) => l.map((x) => (x.id === id ? { ...x, feito: !x.feito } : x)))
  }
  const tirar = (it: ShopItem) => {
    const i = lista.findIndex((x) => x.id === it.id)
    setLista((l) => l.filter((x) => x.id !== it.id))
    app.log(`[ ok ] "${it.nome}" saiu da lista`, () => setLista((l) => (l.some((x) => x.id === it.id) ? l : [...l.slice(0, i), it, ...l.slice(i)])))
  }
  const fechar = () => {
    onComprar(parseMoney(valor))
    setValor('')
    setFechando(false)
  }

  const grupos =
    secaoDe && secoes
      ? secoes.map((g) => ({ ...g, itens: lista.filter((x) => secaoDe(x) === g.id) })).filter((g) => g.itens.length)
      : [{ id: '', label: '', itens: lista }]

  return (
    <PixelCard title={titulo} help={help} bodyClass="px-4 pb-4 pt-3">
      <div className="flex gap-2">
        <Field value={nome} placeholder={placeholder} aria-label="pôr na lista" onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <BlockBtn tone="neon" onClick={add}>
          [ + ]
        </BlockBtn>
      </div>
      {lista.length === 0 ? (
        <p className="pt-3 text-xs text-tinta-suave">// lista vazia</p>
      ) : onCheck ? (
        <p className="pt-2 text-xs text-tinta-suave">marque o que comprou: já vai pra casa</p>
      ) : (
        <p className="pt-2 text-xs text-tinta-suave">
          no carrinho:{' '}
          <b className="text-tinta">
            {feitos} de {lista.length}
          </b>
        </p>
      )}
      {grupos.map((g) => (
        <div key={g.id} className="mt-2">
          {g.label && <SubTitle>{g.label}</SubTitle>}
          {g.itens.map((it) => (
            <div key={it.id} className="flex items-center gap-1 border-b-2 border-dashed border-linha last:border-b-0">
              <Check
                checked={it.feito}
                onToggle={() => toggle(it.id)}
                label={
                  <>
                    {it.nome}
                    {it.qtd && <span className="text-tinta-suave"> · {it.qtd}</span>}
                  </>
                }
              />
              <TxtBtn className="shrink-0" title="tirar da lista" onClick={() => tirar(it)}>
                x
              </TxtBtn>
            </div>
          ))}
        </div>
      ))}
      {fechando ? (
        <div className="mt-3 space-y-3 border-t-2 border-dashed border-linha pt-3 text-xs">
          {!onCheck && (
            <p className="font-bold leading-relaxed">
              {feitos ? `${feitos} no carrinho: ${depois}.` : 'nada marcado no carrinho.'}
              {lista.length - feitos > 0 && ` ${lista.length - feitos} continua${lista.length - feitos > 1 ? 'm' : ''} na lista pra próxima.`}
            </p>
          )}
          {app.fin.cycleStart ? (
            <Labeled label="quanto gastou? (opcional)" hint={`vai pro extrato de ./financas, na categoria ${categoria}.`}>
              <MoneyField value={valor} onChange={setValor} onEnter={fechar} label="quanto gastou" />
            </Labeled>
          ) : (
            <p className="text-tinta-suave">// com ./financas configurada, dá pra lançar o gasto daqui</p>
          )}
          <div className="flex flex-wrap gap-2">
            <BlockBtn tone="neon" size="sm" onClick={fechar}>
              [ registrar ]
            </BlockBtn>
            <BlockBtn size="sm" onClick={() => setFechando(false)}>
              [ cancelar ]
            </BlockBtn>
          </div>
        </div>
      ) : (
        <BlockBtn tone={onCheck ? 'white' : 'neon'} className="mt-3 w-full" onClick={() => setFechando(true)}>
          {onCheck ? '[ lançar quanto gastei ]' : '[ fiz as compras ]'}
        </BlockBtn>
      )}
    </PixelCard>
  )
}

/** ~/: avisos da casa (mercado chegando, cuidado dos pets vencendo, ração acabando). some quando não tem nada */
export function CasaLembretes() {
  const app = useApp()
  const itens = useMemo(() => {
    const xs = lembretesCasa(app.despensa, app.pets, app.today).filter((l) => app.petsLigado || l.tela !== 'pets')
    // ~/erva: acabou (depois de ter comprado alguma vez) ou acaba dentro do aviso
    const e = app.erva
    const tem = estoque(e)
    const prev = previsao(e, app.today)
    if (!app.ervaLigada) return xs
    if (e.compras.length && tem <= 0) xs.unshift({ id: 'erva', texto: 'a erva acabou', dias: -1, tom: 'salmao', etiqueta: 'erva', tela: 'erva', aba: '' })
    else if (prev && prev.dias <= e.avisoDias)
      xs.push({ id: 'erva', texto: `erva acaba ${prev.dias <= 0 ? 'hoje' : prev.dias === 1 ? 'amanhã' : `em ~${prev.dias} dias`} (${gramas(tem)})`, dias: prev.dias, tom: prev.dias <= 1 ? 'salmao' : 'neon', etiqueta: 'erva', tela: 'erva', aba: '' })
    return xs.sort((a, b) => (a.tom === b.tom ? a.dias - b.dias : a.tom === 'salmao' ? -1 : 1))
  }, [app.despensa, app.pets, app.erva, app.ervaLigada, app.petsLigado, app.today])
  if (!itens.length) return null
  const abrir = (l: Lembrete) => {
    if (l.tela !== 'erva') casaAba[l.tela] = l.aba
    app.setView(l.tela)
  }
  return (
    <PixelCard
      title="lembretes"
      bodyClass="px-4 py-1"
      help="avisos da despensa, dos pets e da erva: dia de mercado chegando, vacina ou remédio perto de vencer (ou atrasado), ração ou erva acabando. toque num aviso pra abrir."
    >
      {itens.map((l) => (
        <button
          key={l.id}
          type="button"
          onClick={() => abrir(l)}
          className="flex min-h-[44px] w-full items-center gap-2 border-b-2 border-dashed border-linha py-1.5 text-left text-xs last:border-b-0 active:bg-claro"
        >
          <Tag tone={l.tom}>{l.etiqueta}</Tag>
          <span className="min-w-0 flex-1 font-bold leading-snug">{l.texto}</span>
          <span className="shrink-0 font-bold">[ abrir ]</span>
        </button>
      ))}
    </PixelCard>
  )
}
