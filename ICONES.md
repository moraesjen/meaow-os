# ícones do meaow: o que tem, onde está no código e o que procurar

objetivo: trocar a maioria dos ícones por pixel art achada no pinterest da dona do app (pelo chrome, com a extensão claude in chrome).
mostrar as opções achadas antes de trocar. o ideal: quadrada, fundo transparente, pixel art nítida, todas no mesmo estilo.
a página `icones-do-meaow.html` (se existir na pasta) mostra o desenho atual de cada um.

## como os ícones são feitos hoje

quase todos são pixel art desenhada em código (grades de letras, cada letra uma cor), não imagens:

| grupo | onde | formato |
|---|---|---|
| telas | `src/ui.tsx` → `ICONES` + `Icone` | grade 15x15 de letras; cores em `COR_ICONE` → `--color-ic-*` em `src/index.css` (puxam um pouco a cor do tema) |
| humores | `src/ui.tsx` → `PALETA_HUMOR`, `TRACOS_HUMOR`, `Emoticon` | grade 18x18: rosto base + traços de cada humor |
| emblemas e enfeites das molduras | `src/molduras.tsx` → `PECAS` + `PecaPixel` | grade com paleta própria por peça |
| corações do título | `src/ui.tsx` → `Coracao`/`Coracoes` | path svg 7x6 |
| botões de janela | `src/ui.tsx` → `BotoesJanela` | path svg 9x9 |
| cadeado | `src/screens/Finance.tsx` → `Lock` | path svg 8x9 |
| sem foto | `src/ui.tsx` → `PixelPerson` | svg 16x16 |
| setinha | `src/ui.tsx` → `Seta` | svg 7x4 |
| ícone do app | `android-res/mipmap-*/meaow_icon*.png` (+ `public/icon-192.png`, `icon-512.png`); gerados por `scripts/gen-assets.ps1` | png |
| fundos dos temas | `public/pattern-*.png` | png repetível |
| papéis das notas | `public/papel/*` | png/jpg |
| adesivos | `public/stickers/<cartela>/*.png`, lista em `STICKER_SHEETS` (`src/data.ts`) | png |

pra trocar por imagem achada, dá pra (a) converter a imagem pra grade de letras (mantém o estilo e as cores do tema)
ou (b) salvar o png em `public/icones/` e trocar o componente pra `<img class="pixelated">`. combinar com a dona qual prefere.
pixel art tem que ficar nítida: `image-rendering: pixelated` e tamanho em múltiplo inteiro.

## a lista (nome · onde aparece · ideia do que procurar)

### 1. telas (home "meu computador", topo das telas, categorias das missões)
- computador · perfil, missões gerais "meaow" · computadorzinho de tubo com tela acesa
- calendario · cronograma · calendário com um dia marcado
- prancheta · hábitos · prancheta com checklist ✓
- envelope · diário · envelope com selo de coração, ou diário com cadeado
- notas · notas · post-it amarelo
- grafico · progresso · gráfico de barras subindo, ou troféu
- porquinho · finanças · cofrinho de porco, ou carteira
- geladeira · despensa · geladeira, ou cesta de mercado
- patinha · pets · patinha, ou carinha de gato/cachorro
- folha · erva · folha de maconha

### 2. humores (diário) — todos no mesmo estilo, mudando expressão e cor
- feliz (alegria) · sorrindo, amarelo
- triste (tristeza) · com lágrima, azul
- raiva · brava, vermelho
- entediada (tédio) · olho meio fechado, lilás
- calma · olhos fechados, verde-menta (só em registros antigos)
- chapado (chapadão) · olho vermelhinho e sorrisão, verde (humor secreto da ~/erva)

### 3. símbolos dos emblemas (missões) — a plaquinha colorida em volta (bronze/prata/ouro/diamante) é o app que põe
- pataBranca · montar o perfil · patinha ou crachá
- paleta · personalizar o app · paleta de pintura
- relogio · dias usando o app · relógio ou ampulheta
- mapa · visitar as telas · mapinha ou lupa
- check · tarefas feitas · ✓ grandão
- estrelinha · dias com tarefa feita · estrelinha
- flor · marcações de hábito · florzinha ou plantinha
- fogo · hábitos seguidos · foguinho
- livro · registros no diário · livrinho
- lapis · diário dias seguidos · lápis
- coracao · humores diferentes · coração
- nota · notas criadas · papelzinho com linhas
- brilhinho · adesivos usados · brilhinho ✦
- moeda · lançamentos nas finanças · moeda
- boleto · contas pagas · boleto com ✓ ou carimbo "pago"
- laco · meses que sobrou dinheiro · lacinho ou presente
- maca · itens na despensa · maçã
- carrinho · compras · carrinho de mercado
- pata · pets cadastrados · pata colorida ou coleira
- osso · cuidados com pets · ossinho
- maconha · registros na erva · folha de maconha
- sacola · compras de erva · saquinho
- balanca · pesagens · balança
- coroa · lenda do meaow (todas as missões) · coroa ou troféu

### 4. enfeites das molduras (em volta da foto do perfil; alguns são as mesmas peças dos emblemas)
orelha (de gato), coracao, brilho, brilhinho, flor, florAzul, folha, nuvem, pata, pataBranca, moeda, laco, coroa, asa, chapeu (de bruxa), estrelinha

### 5. pedacinhos da interface
- coracoes · 3 coraçõezinhos no topo dos cards
- botoes-janela · _ □ x no canto dos cards
- cadeado · cofre das finanças
- sem-foto · bonequinho quando não tem foto
- setinha · ▼ nos campos de data/hora
- icone-app · ícone do meaow na tela do celular

### 6. fundos dos temas
floral, lavanda, menta, pessego, ursos

### 7. papéis das notas
cortica, hamster-topo, pudim-topo, quadri-coelho, quadri-estrelas, recorte-estrelas, recorte-jeans

### 8. adesivos
cartelas carinhas, retrô, arcade, kawaii, papelaria (ver `STICKER_SHEETS` em `src/data.ts`)
