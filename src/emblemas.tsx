import { categoriaDe, NIVEIS, type Missao } from './missoes'
import { PecaPixel } from './molduras'
import { Icone } from './ui'

/* ============================================================
   emblema de missão: o ícone da categoria (o mesmo do "meu computador") numa plaquinha com a cor do nível
   (bronze, prata, ouro, diamante) e um enfeitinho no canto que diz de qual trilha ela é. a lenda é a coroa.
   ============================================================ */

const TAM = {
  sm: { caixa: 'h-6 w-6', icone: 'h-4 w-4', marca: 'h-2.5 w-2.5' },
  md: { caixa: 'h-10 w-10', icone: 'h-6 w-6', marca: 'h-3.5 w-3.5' },
  lg: { caixa: 'h-14 w-14', icone: 'h-9 w-9', marca: 'h-5 w-5' },
}

export function Emblema({ m, tem = true, tam = 'md' }: { m: Missao; tem?: boolean; tam?: keyof typeof TAM }) {
  const t = TAM[tam]
  const cor = NIVEIS[m.nivel].cor
  // trancado: a plaquinha continua com a cor do nível (dá pra ver o que vem: bronze, prata, ouro...), só o desenho fica apagadinho
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center ${t.caixa}`}
      style={{
        background: `color-mix(in oklab, ${cor} ${tem ? 30 : 12}%, var(--color-campo))`,
        border: `2px ${tem ? 'solid' : 'dashed'} color-mix(in oklab, ${cor} ${tem ? 70 : 55}%, var(--color-linha))`,
        boxShadow: tem ? `inset 0 0 0 1px color-mix(in oklab, ${cor} 45%, white)` : undefined,
      }}
    >
      <span className={tem ? 'contents' : 'contents [&>svg]:opacity-30 [&>svg]:grayscale'}>
        {m.nivel === 0 ? <PecaPixel id="coroa" className={t.icone} /> : <Icone id={categoriaDe(m.categoria).icone} className={t.icone} />}
      </span>
      {m.nivel !== 0 && (
        <span className={`absolute -bottom-1 -right-1 ${tem ? '' : 'opacity-60'}`}>
          <PecaPixel id={m.marca} className={t.marca} />
        </span>
      )}
    </span>
  )
}
