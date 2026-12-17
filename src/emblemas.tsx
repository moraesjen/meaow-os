import { NIVEIS, type Missao } from './missoes'
import { PecaPixel } from './molduras'

/* ============================================================
   emblema de missão: o símbolo da trilha (folhinha, foguinho, relógio...) em pixel art numa plaquinha com a cor do nível
   (bronze, prata, ouro, diamante). a lenda é a coroa.
   ============================================================ */

const TAM = {
  // os desenhos novos (public/novos/emblemas) têm 15 a 40px: em 16px ficavam irreconhecíveis
  sm: { caixa: 'h-7 w-7', icone: 'h-[22px] w-[22px]' },
  md: { caixa: 'h-10 w-10', icone: 'h-7 w-7' },
  lg: { caixa: 'h-14 w-14', icone: 'h-10 w-10' },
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
        <PecaPixel id={m.marca} className={t.icone} />
      </span>
    </span>
  )
}
