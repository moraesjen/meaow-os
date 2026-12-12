/* página de escolhas (só no npm run dev): http://localhost:5199/opcoes.html
   mostra o que o app tem hoje em cada coisa customizável + opções achadas no pinterest + espaço pra enviar imagem.
   as escolhas ficam em ferramentas/opcoes/escolhas.json (o vite.config grava). não entra no apk. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '../../src/index.css'
import { Icone, Emoticon, Coracoes, BotoesJanela, type IconeId } from '../../src/ui'
import { PecaPixel, ComMoldura, EfeitoCard, type PecaId } from '../../src/molduras'
import { MOLDURAS, EFEITOS } from '../../src/missoes'
import { NOTE_THEMES, STICKER_SHEETS } from '../../src/data'
import dados from './dados.json'

const POOLS = dados as Record<string, string[]>

type Cat = { id: string; nome: string; onde: string; pool?: string; atual?: ReactNode }
type Secao = { id: string; nome: string; dica: string; cats: Cat[] }

const ic = (id: IconeId) => <div style={{ width: 60, height: 60 }}><Icone id={id} className="h-full w-full" /></div>
const pc = (id: PecaId) => <div style={{ width: 56, height: 56 }}><PecaPixel id={id} className="h-full w-full" /></div>
const fotoFake = <div style={{ width: 64, height: 64, background: 'linear-gradient(135deg,#f7b6d2,#c9b2db)', display: 'grid', placeItems: 'center', fontSize: 20 }}>:3</div>

const SECOES: Secao[] = [
  {
    id: 'telas', nome: 'ícones das telas', dica: 'aparecem no "meu computador", no topo de cada tela e nas categorias das missões',
    cats: [
      { id: 'estilo', nome: '★ estilo geral dos ícones (comece por aqui)', onde: 'escolha UM conjunto: todos os ícones do app (telas, emblemas, enfeites) vão sair dele; o que faltar eu desenho no mesmo estilo', pool: 'packs', atual: <div className="flex gap-1">{(['computador', 'calendario', 'porquinho'] as IconeId[]).map((i) => <div key={i} style={{ width: 30, height: 30 }}><Icone id={i} className="h-full w-full" /></div>)}</div> },
      { id: 'computador', nome: 'computador', onde: 'perfil / missões gerais', pool: 'computador', atual: ic('computador') },
      { id: 'calendario', nome: 'calendário', onde: 'cronograma', pool: 'calendario', atual: ic('calendario') },
      { id: 'prancheta', nome: 'prancheta', onde: 'hábitos', pool: 'prancheta', atual: ic('prancheta') },
      { id: 'envelope', nome: 'envelope', onde: 'diário', pool: 'envelope', atual: ic('envelope') },
      { id: 'notas', nome: 'post-it', onde: 'notas', pool: 'notas', atual: ic('notas') },
      { id: 'grafico', nome: 'gráfico', onde: 'progresso', pool: 'grafico', atual: ic('grafico') },
      { id: 'porquinho', nome: 'porquinho', onde: 'finanças', pool: 'porquinho', atual: ic('porquinho') },
      { id: 'geladeira', nome: 'geladeira', onde: 'despensa', pool: 'geladeira', atual: ic('geladeira') },
      { id: 'patinha', nome: 'patinha', onde: 'pets', pool: 'patinha', atual: ic('patinha') },
      { id: 'folha', nome: 'folhinha', onde: 'erva', pool: 'folha', atual: ic('folha') },
    ],
  },
  {
    id: 'humores', nome: 'carinhas de humor', dica: 'diário e home. o ideal é as 6 do mesmo conjunto: escolha o conjunto no primeiro quadro',
    cats: [
      { id: 'humores', nome: 'conjunto de carinhas', onde: 'todas as carinhas', pool: 'humores', atual: <div className="flex gap-1">{(['feliz', 'triste', 'raiva', 'entediada'] as const).map((m) => <Emoticon key={m} id={m} size="lg" />)}</div> },
      ...(['feliz', 'triste', 'raiva', 'entediada', 'calma', 'chapado'] as const).map((m) => ({
        id: `humor-${m}`, nome: { feliz: 'alegria', triste: 'tristeza', raiva: 'raiva', entediada: 'tédio', calma: 'calma', chapado: 'chapadão' }[m], onde: 'só se quiser uma diferente do conjunto', pool: 'humores', atual: <Emoticon id={m} size="lg" />,
      })),
    ],
  },
  {
    id: 'emblemas', nome: 'símbolos dos emblemas', dica: 'missões: a plaquinha colorida (bronze, prata, ouro, diamante) em volta é o app que põe',
    cats: ([
      ['pataBranca', 'patinha branca', 'montar o perfil', 'patinha'], ['paleta', 'paleta', 'personalizar o app', 'paleta'], ['relogio', 'relógio', 'dias usando o app', 'relogio'],
      ['mapa', 'mapa', 'visitar as telas', 'mapa'], ['check', 'check', 'tarefas feitas', 'check'], ['estrelinha', 'estrelinha', 'dias com tarefa feita', 'estrelinha'],
      ['flor', 'florzinha', 'marcações de hábito', 'flor'], ['fogo', 'foguinho', 'hábitos seguidos', 'fogo'], ['livro', 'livrinho', 'registros no diário', 'livro'],
      ['lapis', 'lápis', 'diário dias seguidos', 'lapis'], ['coracao', 'coração', 'humores diferentes', 'coracao'], ['nota', 'notinha', 'notas criadas', 'notas'],
      ['brilhinho', 'brilhinho', 'adesivos usados', 'brilhinho'], ['moeda', 'moeda', 'lançamentos nas finanças', 'moeda'], ['boleto', 'boleto', 'contas pagas', 'boleto'],
      ['laco', 'lacinho', 'meses que sobrou dinheiro', 'laco'], ['maca', 'maçã', 'itens na despensa', 'maca'], ['carrinho', 'carrinho', 'compras', 'carrinho'],
      ['pata', 'pata', 'pets cadastrados', 'patinha'], ['osso', 'ossinho', 'cuidados com pets', 'osso'], ['maconha', 'folha', 'registros na erva', 'folha'],
      ['sacola', 'saquinho', 'compras de erva', 'sacola'], ['balanca', 'balança', 'pesagens', 'balanca'], ['coroa', 'coroa', 'lenda do meaow', 'coroa'],
    ] as [PecaId, string, string, string][]).map(([id, nome, onde, pool]) => ({ id: `emb-${id}`, nome, onde, pool, atual: pc(id) })),
  },
  {
    id: 'molduras', nome: 'molduras da foto', dica: 'em volta da foto do perfil. ideia nova: estilo discord, abraçando a foto (redonda ou quadrada)',
    cats: [
      { id: 'moldura-nova', nome: 'molduras novas (pode escolher várias)', onde: 'vão virar prêmios das missões', pool: 'molduras', atual: <span className="text-xs">as de baixo são as de hoje</span> },
      ...MOLDURAS.filter((m) => m.id !== 'nenhuma').map((m) => ({ id: `moldura-${m.id}`, nome: m.nome, onde: 'moldura de hoje', pool: 'molduras', atual: <ComMoldura moldura={m.id}>{fotoFake}</ComMoldura> })),
    ],
  },
  {
    id: 'cards', nome: 'molduras dos cards', dica: 'novidade: enfeite que sai pra fora do card (tipo as flores no topo do perfil do discord)',
    cats: [{ id: 'card-novas', nome: 'molduras de card (pode escolher várias)', onde: 'card do perfil na home e outros', pool: 'cards', atual: <span className="text-xs">ainda não existe no app</span> }],
  },
  {
    id: 'efeitos', nome: 'efeitos do card', dica: 'animação por cima do card do perfil',
    cats: EFEITOS.filter((e) => e.id !== 'nenhum').map((e) => ({
      id: `efeito-${e.id}`, nome: e.nome, onde: 'efeito de hoje', pool: 'efeitos',
      atual: <div className="relative overflow-hidden" style={{ width: 120, height: 64, background: 'var(--color-janela)', border: '2px solid var(--color-tinta)' }}><EfeitoCard efeito={e.id} /></div>,
    })),
  },
  {
    id: 'papeis', nome: 'papéis das notas', dica: 'fundo de cada nota',
    cats: [{ id: 'papel-novos', nome: 'papéis novos (pode escolher vários)', onde: 'notas', pool: 'papeis', atual: <span className="text-xs">{NOTE_THEMES.map((t) => t.label).join(', ')}</span> }],
  },
  {
    id: 'adesivos', nome: 'adesivos', dica: 'cartelas de adesivos das notas',
    cats: [{
      id: 'adesivos-novos', nome: 'cartelas novas (pode escolher várias)', onde: 'notas', pool: 'adesivos',
      atual: <div className="flex max-w-[260px] flex-wrap gap-1">{STICKER_SHEETS.flatMap((c) => c.items.slice(0, 3)).map((s) => <img key={s.src} src={s.src.slice(1)} className="h-6 w-6 object-contain" style={{ imageRendering: 'pixelated' }} />)}</div>,
    }],
  },
  {
    id: 'interface', nome: 'pedacinhos da interface', dica: 'detalhes pequenos que aparecem em todo lugar',
    cats: [
      { id: 'coracoes', nome: 'coraçõezinhos', onde: 'topo dos cards', pool: 'coracao', atual: <Coracoes /> },
      { id: 'janela', nome: 'botões de janela', onde: 'canto dos cards', pool: 'janela', atual: <BotoesJanela /> },
      { id: 'cadeado', nome: 'cadeado', onde: 'cofre das finanças', pool: 'cadeado', atual: <span className="text-xs">(ver no app)</span> },
      { id: 'semfoto', nome: 'sem foto', onde: 'quando não tem foto', pool: 'semfoto', atual: <span className="text-xs">(ver no app)</span> },
    ],
  },
]
/** seções onde dá pra marcar várias opções no mesmo quadro */
const VARIAS = new Set(['moldura-nova', 'card-novas', 'papel-novos', 'adesivos-novos'])

type Escolha = { ops: string[]; ups: string[]; obs: string }
type Estado = Record<string, Escolha>
const vazio = (): Escolha => ({ ops: [], ups: [], obs: '' })
const srcDe = (h: string) => `/opcoes-icones/${h}.jpg`
const pin = (h: string) => `https://i.pinimg.com/474x/${h.slice(0, 2)}/${h.slice(2, 4)}/${h.slice(4, 6)}/${h}.jpg`

/** reduz a imagem enviada (pra caber no arquivo) sem borrar pixel art */
function lerImagem(f: File): Promise<string> {
  return new Promise((ok) => {
    const r = new FileReader()
    r.onload = () => {
      const img = new Image()
      img.onload = () => {
        const max = 256
        const k = Math.min(1, max / Math.max(img.width, img.height))
        const c = document.createElement('canvas')
        c.width = Math.round(img.width * k)
        c.height = Math.round(img.height * k)
        const g = c.getContext('2d')!
        g.imageSmoothingEnabled = false
        g.drawImage(img, 0, 0, c.width, c.height)
        ok(c.toDataURL('image/png'))
      }
      img.src = r.result as string
    }
    r.readAsDataURL(f)
  })
}

const GRANDES = new Set(['packs', 'molduras', 'cards', 'papeis', 'adesivos', 'humores'])
function Opcao({ src, sel, n, onClick, grande }: { src: string; sel: boolean; n: string; onClick: () => void; grande?: boolean }) {
  return (
    <button type="button" onClick={onClick} className="relative flex flex-col items-center gap-1 p-1" style={{ width: grande ? 240 : 128, background: sel ? '#ffe0ee' : '#fff', outline: sel ? '4px solid #d6457f' : '1px solid #ddd' }}>
      <span className="absolute left-0 top-0 px-1 text-[11px] text-white" style={{ background: '#4a3340' }}>{n}</span>
      <img src={src} onError={(e) => { const h = src.match(/([0-9a-f]{32})/)?.[1]; if (h && !e.currentTarget.src.includes('pinimg')) e.currentTarget.src = pin(h) }} style={{ imageRendering: 'pixelated', objectFit: 'contain', width: grande ? 230 : 118, height: grande ? 230 : 100 }} />
      {!grande && <img src={src} className="h-7 w-7 object-contain" style={{ imageRendering: 'pixelated', border: '1px dashed #c9a' }} title="tamanho no celular" />}
      {sel && <span className="text-[11px] font-bold" style={{ color: '#d6457f' }}>✓ escolhido</span>}
    </button>
  )
}

function Quadro({ cat, e, set }: { cat: Cat; e: Escolha; set: (f: (x: Escolha) => Escolha) => void }) {
  const varias = VARIAS.has(cat.id)
  const pool = cat.pool ? (POOLS[cat.pool] ?? []) : []
  const troca = e.ops.length + e.ups.length > 0
  const arq = useRef<HTMLInputElement>(null)
  const alterna = (h: string) => set((x) => ({ ...x, ops: x.ops.includes(h) ? x.ops.filter((y) => y !== h) : varias ? [...x.ops, h] : [h], ups: varias ? x.ups : [] }))
  return (
    <div className="my-3 rounded-lg bg-white p-3" style={{ border: troca ? '3px solid #d6457f' : '2px solid #e9b8cc' }}>
      <div className="mb-2 flex flex-wrap items-baseline gap-2">
        <b className="text-[15px]">{cat.nome}</b>
        <span className="text-xs text-[#8a6a79]">{cat.onde}</span>
        <span className="ml-auto rounded px-2 py-0.5 text-xs font-bold" style={{ background: troca ? '#d6457f' : '#eee', color: troca ? '#fff' : '#666' }}>
          {troca ? (varias ? `${e.ops.length + e.ups.length} escolhido(s)` : 'vai trocar') : varias ? 'nenhum ainda' : 'mantém o atual'}
        </span>
      </div>
      <div className="flex flex-wrap items-stretch gap-2">
        <button type="button" onClick={() => !varias && set((x) => ({ ...x, ops: [], ups: [] }))} className="flex flex-col items-center justify-center gap-1 p-2" style={{ minWidth: 128, background: '#f6f1f4', outline: !troca && !varias ? '4px solid #4a3340' : '1px solid #ddd' }}>
          <span className="text-[11px] font-bold">{varias ? 'o que tem hoje' : 'ATUAL no app'}</span>
          <div className="flex min-h-[64px] items-center justify-center">{cat.atual}</div>
          {!varias && <span className="text-[10px]">{troca ? 'clique pra manter' : '✓ mantendo'}</span>}
        </button>
        {pool.map((h, i) => <Opcao key={h} src={srcDe(h)} n={String(i + 1)} sel={e.ops.includes(h)} onClick={() => alterna(h)} grande={GRANDES.has(cat.pool ?? '')} />)}
        {e.ups.map((u, i) => (
          <div key={i} className="relative flex flex-col items-center gap-1 p-1" style={{ width: 128, background: '#ffe0ee', outline: '4px solid #d6457f' }}>
            <span className="absolute left-0 top-0 px-1 text-[11px] text-white" style={{ background: '#d6457f' }}>sua</span>
            <img src={u} className="h-[100px] w-[118px] object-contain" style={{ imageRendering: 'pixelated' }} />
            <img src={u} className="h-7 w-7 object-contain" style={{ imageRendering: 'pixelated' }} />
            <button type="button" className="text-[11px] underline" onClick={() => set((x) => ({ ...x, ups: x.ups.filter((_, j) => j !== i) }))}>tirar</button>
          </div>
        ))}
        <button type="button" onClick={() => arq.current?.click()} className="flex flex-col items-center justify-center gap-1 p-2 text-[#8a6a79]" style={{ width: 128, border: '2px dashed #d6457f', background: '#fff8fb' }}>
          <span className="text-2xl">＋</span>
          <span className="text-[12px] font-bold">enviar minha imagem</span>
          <span className="text-[10px]">(ou cole com ctrl+v aqui)</span>
        </button>
        <input ref={arq} type="file" accept="image/*" hidden onChange={async (ev) => {
          const f = ev.target.files?.[0]
          if (!f) return
          const u = await lerImagem(f)
          set((x) => ({ ...x, ops: varias ? x.ops : [], ups: varias ? [...x.ups, u] : [u] }))
          ev.target.value = ''
        }} />
      </div>
      {!pool.length && <p className="mt-2 text-xs italic text-[#a88]">ainda buscando opções pra cá… por enquanto dá pra enviar a sua</p>}
      <input value={e.obs} onChange={(ev) => set((x) => ({ ...x, obs: ev.target.value }))} placeholder="recado pra mim sobre esse (opcional). ex.: do pack, só o de baixo à direita" className="mt-2 w-full rounded border px-2 py-1 text-xs" />
    </div>
  )
}

function App() {
  const [est, setEst] = useState<Estado>({})
  const [carregou, setCarregou] = useState(false)
  const [status, setStatus] = useState('')
  const [aba, setAba] = useState(SECOES[0].id)
  const [importar, setImportar] = useState(false)
  const [txt, setTxt] = useState('')

  useEffect(() => {
    fetch('/__escolhas').then((r) => r.json()).then((j) => { setEst(j); setCarregou(true) }).catch(() => setCarregou(true))
  }, [])
  // salva sozinho a cada mudança
  useEffect(() => {
    if (!carregou) return
    setStatus('salvando…')
    const t = setTimeout(() => {
      fetch('/__escolhas', { method: 'POST', body: JSON.stringify(est, null, 1) }).then(() => setStatus('salvo ✓')).catch(() => setStatus('não salvou! o app tá rodando?'))
    }, 400)
    return () => clearTimeout(t)
  }, [est, carregou])

  const set = (id: string) => (f: (x: Escolha) => Escolha) => setEst((s) => ({ ...s, [id]: f(s[id] ?? vazio()) }))
  const trocas = useMemo(() => Object.values(est).filter((e) => e.ops.length + e.ups.length > 0).length, [est])
  const secao = SECOES.find((s) => s.id === aba)!

  // ctrl+v cola imagem no último quadro que você mexeu
  const ultimo = useRef<string | null>(null)
  useEffect(() => {
    const cola = async (ev: ClipboardEvent) => {
      const f = [...(ev.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'))
      const alvo = ultimo.current
      if (!f || !alvo) return
      const u = await lerImagem(f)
      set(alvo)((x) => ({ ...x, ops: VARIAS.has(alvo) ? x.ops : [], ups: VARIAS.has(alvo) ? [...x.ups, u] : [u] }))
    }
    window.addEventListener('paste', cola)
    return () => window.removeEventListener('paste', cola)
  }, [])

  const fazImport = () => {
    // aceita o texto copiado da página antiga: "computador 5 (a441fd), calendário 1 (2175a9)..."
    const novos: Estado = { ...est }
    for (const m of txt.matchAll(/\(([0-9a-f]{6})\)/g)) {
      for (const s of SECOES) for (const c of s.cats) {
        const h = c.pool && POOLS[c.pool]?.find((x) => x.startsWith(m[1]))
        if (h && !c.id.startsWith('humor-') && !c.id.startsWith('emb-') && !c.id.startsWith('moldura-')) {
          const e = novos[c.id] ?? vazio()
          novos[c.id] = { ...e, ops: VARIAS.has(c.id) ? [...new Set([...e.ops, h])] : [h] }
        }
      }
    }
    setEst(novos)
    setImportar(false)
  }

  return (
    <div style={{ background: '#fdf6f9', minHeight: '100vh', color: '#4a3340', fontFamily: 'system-ui,sans-serif' }}>
      <header className="sticky top-0 z-50 px-4 py-2 text-white" style={{ background: '#4a3340' }}>
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center gap-3">
          <b className="text-lg">escolhas do meaow</b>
          <span className="text-sm">{trocas} quadro(s) com escolha</span>
          <span className="text-sm opacity-80">{status}</span>
          <button type="button" className="ml-auto rounded bg-[#8a6a79] px-3 py-1 text-sm" onClick={() => setImportar((v) => !v)}>trazer escolhas da página antiga</button>
        </div>
        <nav className="mx-auto mt-2 flex max-w-[1100px] flex-wrap gap-1">
          {SECOES.map((s) => {
            const n = s.cats.filter((c) => (est[c.id]?.ops.length ?? 0) + (est[c.id]?.ups.length ?? 0) > 0).length
            return (
              <button key={s.id} type="button" onClick={() => setAba(s.id)} className="rounded-t px-3 py-1 text-sm" style={{ background: aba === s.id ? '#fdf6f9' : '#6b5260', color: aba === s.id ? '#4a3340' : '#fff', fontWeight: aba === s.id ? 700 : 400 }}>
                {s.nome}{n ? ` (${n})` : ''}
              </button>
            )
          })}
        </nav>
      </header>
      <main className="mx-auto max-w-[1100px] px-4 pb-20">
        {importar && (
          <div className="my-3 rounded-lg bg-white p-3" style={{ border: '2px solid #4a3340' }}>
            <p className="text-sm">na página antiga, aperte <b>copiar</b> lá em cima e cole aqui:</p>
            <textarea value={txt} onChange={(e) => setTxt(e.target.value)} className="mt-1 h-20 w-full border p-1 text-xs" />
            <button type="button" onClick={fazImport} className="mt-1 rounded bg-[#d6457f] px-3 py-1 text-sm text-white">trazer</button>
          </div>
        )}
        <div className="my-3 rounded-lg p-3 text-sm" style={{ background: '#fff', border: '2px solid #e9b8cc' }}>
          <b>como usar:</b> clique numa opção pra escolher (clique de novo pra desmarcar). <b>se não escolher nada, fica o que já está no app.</b> achou uma imagem melhor? use <b>＋ enviar minha imagem</b> ou copie a imagem e cole com ctrl+v depois de clicar no quadro.
          tudo salva sozinho; quando terminar é só me avisar no chat.
        </div>
        <h2 className="mt-4 text-xl font-bold">{secao.nome}</h2>
        <p className="text-sm text-[#8a6a79]">{secao.dica}</p>
        {secao.cats.map((c) => (
          <div key={c.id} onMouseDown={() => (ultimo.current = c.id)}>
            <Quadro cat={c} e={est[c.id] ?? vazio()} set={set(c.id)} />
          </div>
        ))}
      </main>
    </div>
  )
}

// o app trava a rolagem do html/body (rola por dentro); aqui a página rola normal
for (const el of [document.documentElement, document.body]) {
  el.style.overflow = 'auto'
  el.style.height = 'auto'
  el.style.overscrollBehavior = 'auto'
}

createRoot(document.getElementById('raiz')!).render(<App />)
