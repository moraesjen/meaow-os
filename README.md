# meaow

App de gestão pessoal em pixel art fofo — React + Tailwind v4 + Vite, mobile-first (PWA / Capacitor).

Visual: OS antigo fofo em pixel art. Cada card é uma janelinha com barra de título e três coraçõezinhos, a barra de abas embaixo é uma barra de tarefas (o `~/` na ponta, feito o botão iniciar, e até 4 atalhos com o caminho), e o `~/` tem a janela **meu computador**, como num explorador de arquivos antigo: barra de endereço, as 9 telas do app em ícone numa grade 3x3 e o contador de objetos. Os ícones (`Icone` em `src/ui.tsx`) são versões minimalistas dos desenhos de referência, todos na mesma grade de 15x15 e do mesmo tamanho (30px): cada letra vira uma cor do tema (`--color-ic-*` em `src/index.css`), então eles trocam de cor junto com o tema. O endereço mostra `C:\meaow\<nome>\`. Borda fina de cantos de pixel (`moldura`) e sombra suave. Em `~/perfil → tema` dá pra escolher a paleta, cada uma mostrada como uma janelinha, uma pra cada paleta de referência. Cada tema tem o nome da cor principal e o código dela, como num computador. Claros: rosa `#ca217c` (padrão), vinho `#7e2a53`, púrpura `#872d72`, violeta `#7546e8`, marinho `#2f3a6e`, azul `#1747bb`, azul-aço `#477698`, vermelho `#a30002`, bordô `#781727`, castanho `#724e4d`, marrom `#7a3b2e` e bege `#dcc8a4`. Escuros: preto `#0e0e12` (só tons de preto e cinza), azul-noite `#0f1328` e escarlate `#bb040b`. A cor principal é a forte do tema, menos no bege (as janelas), no preto (o fundo) e no azul-noite (as janelas). Por dentro cada tema guarda o id antigo (rosa, framboesa, amora, uva, hortensia, mirtilo, algodao, morango, cereja, figo, chocolate, outono, preto, noite, brasa), que é o que fica salvo, então ninguém perde o tema escolhido. Cada paleta vai do bem claro ao bem escuro: fundo e janelas, a barra de título, uma cor forte pro que está escolhido, uma de destaque (botão principal, o que já foi feito, barras) e o tom mais escuro (ou o mais claro, nos escuros) no texto. Campos, botões e caixinhas usam a cor `campo` (branca nos claros, cinza-escura nos escuros), e nos escuros o papel das notas continua claro (classe `papel`). Quem tinha escolhido um tema antigo (lavanda, menta, pêssego, céu, baunilha) passa pro parecido de agora. As cores ficam em `src/index.css` com nome de papel (fundo, janela, faixa, forte, destaque, tinta...), e cada tema troca só os valores. Os humores (alegria, raiva, tristeza, calma e tédio) são carinhas desenhadas em vetor (`Emoticon` em `src/ui.tsx`), de traço macio, com brilho e bochechas esfumadas, e cada uma puxa uma cor do tema (classes `.humor-*` em `src/index.css`): alegria o pastel, raiva a cor forte, tristeza o destaque, calma a cor das barras e tédio um pastel apagado. Assim elas mudam junto com o tema, inclusive nos escuros.

## Rodar

Requer Node 18+.

```bash
npm install
npm run dev
```

`npm run typecheck` checa os tipos; `npm run build` gera o `dist/`.

## Abas

| aba | o que tem |
| --- | --- |
| `~/` | humor, to-do de hoje (cronograma fixo + tarefas), sua semana, hábitos, notas rápidas. Toque na foto → perfil |
| `./cron` | só o cronograma: **ver o dia** (00h–23h, qualquer dia) e **cronograma fixo** (a semana padrão) |
| `./diario` | logs com humor opcional, tags e Last.fm |
| `./notas` | notas com rich text, 7 papéis de parede, adesivos (PNG) e arquivo |
| `./stats` | progresso: semana dia a dia, hábitos nas últimas 8 semanas, semanas e tarefas arquivadas |
| `./financas` | saldo · cofre · extrato |

A barra de baixo mostra o `~/` e até 4 atalhos (no começo: `./cron`, `./diario`, `./notas` e `./financas`). Em `~/perfil → barra de baixo` dá pra escolher quais telas ficam nela, na mesma ordem do meu computador. As outras (perfil, hábitos, stats, despensa, pets...) abrem pelo **meu computador**, no `~/`, que fica aceso na barra quando a tela aberta não tem atalho.

Fora do `~/`, toda tela tem `[ < ]` no topo, que volta pro `~/` (no editor de nota, volta pra lista de notas). O cabeçalho fica preso no topo ao rolar, então o botão está sempre à mão; o `~/` da barra de baixo também leva pra home. Sem foto de perfil, aparece um avatar 8-bit padrão (silhueta sem rosto). As explicações de como cada parte funciona ficam escondidas atrás de um `[ ? ]`: toque pra abrir ali mesmo, toque de novo pra fechar.

**Tudo se desfaz**: cada ação mostra um aviso logo acima da barra de abas (nada de pop-up). Quando ela apaga ou muda algo (tarefa, item fixo, hábito, entrada do diário, nota, adesivo, foto, conta, limite, compra, lançamento, sobra, salário, finanças inteiras...), o aviso traz `[ desfazer ]` por 10 segundos. Tocar no texto fecha o aviso.

No celular, a barra de abas some enquanto o teclado está aberto (mais espaço pra escrever). Se o Android fechar o app no meio do caminho (ex.: ao escolher uma foto), ele volta na mesma tela.

## Onde ficam os dados

Tudo fica salvo **no próprio aparelho** (`localStorage`, prefixo `jos2:`), então o app funciona offline. Para os dados não ficarem presos num aparelho só:

- **nuvem (opcional)**: com o Supabase ligado, cada mudança vai junto pra sua conta e os outros aparelhos recebem (veja abaixo);
- **backup**: em `~/perfil` dá pra exportar e importar um `.json` com tudo;
- **nada é apagado de verdade**: tarefas concluídas vão pro arquivo, cada marcação de hábito guarda a data, o XP de cada dia fica registrado e a semana dos hábitos é arquivada toda segunda (isso alimenta `./stats`). O histórico guarda ~1 ano.

O GitHub guarda o **código** do app, não os seus dados.

### Nuvem (Supabase)

Como funciona:

- cada parte dos dados (to-do, hábitos, notas, finanças...) vira uma linha na tabela `app_data`, só da sua conta (regras de acesso RLS: cada conta só lê e altera as próprias linhas);
- cada mudança sobe sozinha ~1,5 s depois. Ao abrir o app, ao voltar pra ele e a cada minuto, ele baixa o que mudou no outro aparelho;
- sem internet tudo continua funcionando, e as mudanças sobem quando a conexão voltar;
- se a mesma parte mudar em dois aparelhos, vale a alteração mais recente (ex.: notas editadas no celular e no PC ao mesmo tempo: fica a última). As viradas de dia e semana (`meta`) ficam só em cada aparelho;
- na 1ª vez de uma conta num aparelho que já tem dados, se a nuvem também tiver, o app pergunta qual versão fica.

Para ligar (uma vez só):

1. Crie uma conta em https://supabase.com e um projeto novo (o plano grátis basta). A senha do banco que ele pede é sua: guarde.
2. No projeto, abra **SQL Editor**, cole o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e toque em **Run**.
3. Opcional: em **Authentication → Sign In / Providers → Email**, desligue **Confirm email** para entrar sem precisar confirmar o e-mail.
4. Toque em **Connect** (no topo do projeto) ou vá em **Project Settings → API Keys** e copie o **Project URL** e a chave **publishable** (ou a **anon public**, em *Legacy API Keys*).
5. No app, em `~/perfil` → **nuvem**, toque em `[ ligar nuvem ]`, cole os dois, toque em `[ conectar projeto ]` e crie sua conta (e-mail + senha). Nos outros aparelhos: conectar o mesmo projeto e entrar com a mesma conta.

Também dá pra deixar o projeto pré-configurado num `.env` (veja `.env.example`): `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.

Cuidados: nunca use a chave **secret / service_role** no app (ela passa por cima das regras de acesso; o app recusa). No plano grátis, o Supabase pausa projetos que ficam ~1 semana sem uso: se isso acontecer, é só reativar no painel. O código da sincronização fica em `src/cloud.ts` (fetch puro, sem SDK).

## Estrutura

```
src/
  App.tsx            casca: barra de status, rotas (view), barra de abas, tela de boot
  store.ts           estado global (useAppStore), viradas de dia/semana/mês, migrações
  types.ts           tipos do domínio
  lib.ts             helpers puros (datas, dinheiro, itens do dia, métricas, hooks)
  finance.ts         regras das finanças: saldo, cofre, contas, limites, virada do mês, migração
  data.ts            regras (XP, limites), dias da semana, adesivos, dados iniciais (vazios)
  device.ts          foto de perfil, adesivos e backup .json
  native.ts          só no APK: botão voltar do Android, compartilhar e backup automático em Documentos
  cloud.ts           sincronização com o Supabase (opcional)
  ui.tsx             design system: PixelCard (moldura rosa), TxtBtn, BlockBtn, Segmented, MoneyField, [ ? ]...
  screens/
    agenda.tsx       linha do dia (concluir/editar/excluir) e formulários (~/ e ./cron)
    Dashboard.tsx    ~/
    Cron.tsx         ./cron
    Profile.tsx      ~/perfil
    Habits.tsx       ~/habitos
    Diary.tsx        ./diario + Last.fm
    Notes.tsx        ./notas
    Stats.tsx        ./stats
    Finance.tsx      ./financas
public/              estampas das notas, adesivos prontos, ícone do gatinho (PWA)
assets/logo.png      gatinho da tela de abertura do APK
android-res/         ícone do APK (gatinho nítido em cada densidade do Android)
capacitor.config.json    configuração do app Android (Capacitor)
.github/workflows/android.yml   monta o APK no GitHub a cada push
supabase/schema.sql  tabela e regras de acesso da nuvem
scripts/gen-assets.ps1   regenera os PNGs (npm run assets, Windows)
```

## Regras principais

**Cronograma fixo → to-do**: cada item fixo tem horário e dias da semana; aparece sozinho no to-do do dia certo e em "ver o dia" (a partir do dia em que foi criado). Em qualquer linha: `[ ]` conclui; tocar no nome abre editar/excluir. Item fixo: excluir só naquele dia ou de todos os dias; editar vale pra **todos os dias** ou **só aquele dia** (ex.: academia mais tarde hoje: o fixo sai só de hoje e entra uma tarefa avulsa no lugar).

**Tarefas**: criadas no to-do (horário opcional) ou num dia do `./cron`. Não feitas continuam aparecendo com "desde dd/mm". Tarefa de outro dia dá pra concluir adiantado (conta como feita hoje). Concluídas vão pro arquivo na virada do dia; em `./stats → arquivo`, `[ reabrir ]` devolve uma tarefa pro to-do (marcou sem querer ou precisa refazer).

**Status e nível**: +10 XP por item concluído, +20 por hábito, nível a cada 1000 XP. Cada nível é uma carta dos arcanos maiores do tarô, na ordem da jornada do louco, e o status no topo mostra o nome dela: 01 o louco, 02 o mago, 03 a papisa, 04 a imperatriz, 05 o imperador, 06 o hierofante, 07 os amantes, 08 o carro, 09 a força, 10 o eremita, 11 a roda (da fortuna), 12 a justiça, 13 o enforcado, 14 a morte, 15 a temperança, 16 o diabo, 17 a torre, 18 a estrela, 19 a lua, 20 o sol, 21 o julgamento e 22 o mundo (`ARCANOS` em `src/data.ts`; os nomes têm até 12 letras pra caber no topo de um celular de 360px). Os níveis não acabam: do nv 22 em diante o nome fica "o mundo" pra sempre, e só o número continua subindo. A cor do nome mostra o dia: forte = tudo do dia feito (`otimizado`); salmão = depois das 20h com mais da metade em aberto (`pendente`). Tocar no status abre `~/perfil`, onde o card **jornada** mostra a carta (com o numeral e o que ela quer dizer), quanto falta pra próxima e as 22 cartas.

**Hábitos**: meta semanal em quadradinhos, separados em seg a sex / fim de semana. Meta batida → `[ + EXECUTAR EXTRA ]` → `★ x1`, `★ x2`... Regra "1 marcação por dia" pode ser desligada para testar. Tags do diário usadas 3x+ no mês viram sugestão de hábito. Em `~/habitos` cada hábito é uma linha (meta, categoria, dias); toque pra editar. Na edição, **esta semana** mostra os dias do hábito: toque num dia pra marcar ou desmarcar (esqueceu de marcar ontem, marcou no dia errado); `[ tirar 1 ★ ]` tira uma extra marcada sem querer. Mudar a meta não perde o que já foi feito (o que passar dela vira ★). `[ arquivar e zerar a semana agora ]` pede confirmação e se desfaz.

**Diário**: o log aberto salva sozinho; dá pra mudar o **dia e a hora** (esqueceu de escrever na hora) e apagar a entrada.

**Notas**: estampas no fundo inteiro com o texto num contêiner translúcido; adesivos prontos ou PNG do celular (arrastar, girar, mudar tamanho), sempre dentro do papel da nota (até os salvos num aparelho de tela maior). A lista mostra só o papel com o título e o começo do texto; arquivar (tira da lista sem apagar) e apagar ficam dentro da nota. Nota criada e deixada vazia some sozinha ao sair.

**Finanças**: `em conta − cofre − sobras guardadas = saldo livre`. A tela mostra só números e botões: cada card, cada parte do cofre e os campos que precisam de explicação têm um `[ ? ]`, que abre o "como funciona" ali mesmo (toque de novo pra fechar).

- **Em conta** é o saldo real (soma de todos os lançamentos, igual ao app do banco). Esqueceu de lançar algo? `[ ajustar ]` lança a diferença. Se faltou dinheiro, dá pra dizer com o que foi (tudo ou uma parte): essas partes viram gastos comuns na categoria (e descontam do limite), e só o resto fica como ajuste "sem categoria". Lembrou depois? Registre o gasto marcando "esse gasto já entrou num ajuste de saldo", ou toque no ajuste no extrato → "lembrou com o que foi?": o gasto ganha categoria e o saldo não muda (nada conta 2x).
- **Entrou × saiu do mês** (extrato → resumo do mês): *entrou* = salário + extras + ajustes pra mais ("sem origem"); *saiu* = gastos, contas, compras + ajustes pra menos ("sem categoria"). **Empréstimos ficam fora dos dois**: em `a receber / emprestei`, marque "é dinheiro que eu emprestei" (a saída pode ser lançada agora ou, se você já tinha ajustado o saldo, tirada do ajuste sem categoria). A devolução, pelo `[ recebi ]` ou pelo ajuste pra mais ("alguém te pagou?"), também não conta como renda. Assim: variação da conta = entrou − saiu − emprestou + devolveram.
- **O mês financeiro** vai de um dia de pagamento ao outro. O **cofre** separa só o que tem destino até o próximo pagamento:
  - **contas** que vencem antes dele (com data completa; as de depois ficam em "próximas", como lembrete, e entram sozinhas no cofre quando o mês delas começa). `[ pagar ]` vira gasto em "contas"; contas mensais e parceladas pulam pro mês seguinte. Dá pra desfazer;
  - **limites por categoria**: o que ainda não foi gasto. Gastos dessa categoria saem do limite, não do saldo livre; o que passar sai do livre. `[ liberar sobra ]` devolve o resto pro saldo livre;
  - **compras do mês**: o preço previsto; `[ comprei ]` pergunta quanto custou e a diferença volta pro livre.
- **Gastar com o que está no cofre não mexe no saldo livre**: o valor já estava separado. Ex.: salário R$ 2.500, cofre R$ 1.600 → livre R$ 900; R$ 200 no mercado (limite) ou a luz paga → livre continua R$ 900; R$ 100 de lanche (fora do cofre) → livre R$ 800.
- **O saldo livre nunca fica negativo.** Se os gastos fora do cofre passarem dele, aparece "o livre acabou" + quanto foi usado das sobras guardadas ou "faltam R$ X pro cofre", e as contas descobertas ficam marcadas "sem saldo" (as que vencem primeiro têm prioridade).
- **Começou no meio do mês?** O que já saiu da conta antes de anotar no app não conta de novo: "já estava paga" (conta) e "comprei antes de anotar" (compra do mês) só marcam, sem lançar gasto; no limite, "já gastou algo disso neste mês" desconta só do limite. Não use `[ + gasto ]` pra isso: ele lança um gasto novo e tira o valor de novo do "em conta". Ao começar nos dias antes do pagamento, dá pra marcar que o salário já caiu (aí ele não entra de novo no dia). O dia do pagamento não vem preenchido: precisa dizer qual é.
- **Virada do mês** (dia do pagamento): o que sobrou em conta até a véspera (menos contas atrasadas) vai pras **sobras guardadas**, limites e compras recomeçam e o **salário entra sozinho**. Se o app ficou fechado por mais de um mês, cada mês vira no seu dia. Na aba saldo aparece o card **mês novo** dizendo o que aconteceu e perguntando se o salário caiu mesmo: `[ caiu ]`, `[ outro valor ]`, `[ ainda não caiu ]` ou `já tinha lançado / já estava no saldo`. As sobras aparecem com o período ("29/10 a 28/11"), se resgatam, se editam (toque no nome) e o resgate se desfaz.
- **Salário caiu antes do dia?** (fim de semana, feriado, adiantamento) Nos 10 dias antes do pagamento, o card do saldo mostra `pagamento em N dias [ o salário já caiu ]`. Ou registre em `+ recebi (entrada)` com o tipo **salário**. O mês novo começa no dia em que caiu, o cofre do mês novo passa a valer e no dia do pagamento **não entra outro salário**. Se o salário tiver sido lançado como uma entrada comum com "salário" na descrição, a virada também reconhece e não duplica (e dados que já ficaram duplicados na versão anterior são consertados sozinhos ao abrir).
- **Salário atrasou?** `[ ainda não caiu ]` (no card mês novo) ou `[ não caiu ]` (em **mês financeiro**) tira o salário do saldo e deixa ele em **a receber**, marcado "salário que ainda não caiu". Quando cair, `[ recebi ]` lança como o salário do mês. Veio outro valor ou em outro dia? `[ corrigir ]`. Lançar de novo com o tipo salário corrige o do mês em vez de duplicar. Apagar um salário que abriu o mês antes do dia volta tudo pro mês anterior.
- **Mudou o dia do pagamento?** Em **mês financeiro → editar**, o app pergunta quando cai o próximo salário (as duas datas possíveis). O mês atual continua começando onde começou e vai até esse dia: nada do que já foi lançado muda de mês.
- **Pagou uma conta ou fez uma compra do mês pelo "registrar"?** Se o nome bate com uma conta do cofre ou uma compra do mês em aberto, o app avisa e oferece `[ pagar a conta ]` / `[ marcar comprei ]` (como gasto solto, o valor continuaria separado no cofre e contaria 2x).
- **A receber**: recebeu só uma parte? O resto pode continuar na lista ("o resto ainda vem").
- **Entrou dinheiro sem esperar?** No card "registrar", escolha `+ recebi (entrada)`, diga de onde veio (pix da tia, reembolso, venda...) e, se quiser, o tipo (presente, reembolso, venda, pix, extra; sem escolher fica "extra"). Vai pro "em conta" e pro saldo livre e aparece com + verde. No extrato, cada dia mostra o **saldo no fim do dia**, como no app do banco.
- **Lançou errado?** Logo depois de lançar aparece `lançado: … [ editar ] [ desfazer ]` no card "registrar"; a aba saldo mostra os **últimos 5 lançamentos** e o extrato mostra todos (toque em qualquer um pra mudar valor, descrição, categoria ou data, ou apagar). O saldo se corrige na hora, e apagar desfaz o que o lançamento tinha feito (conta paga volta pro cofre, compra volta pra lista, "recebi" volta pro a receber). Lançou um gasto que era entrada (ou o contrário)? Na edição dá pra trocar o lado. Contas, limites, compras, "a receber" e sobras também se editam tocando no nome (não dá pra ter dois limites com o mesmo nome). Valores são formatados enquanto você digita (1200 → 1.200).
- Dados da versão anterior são convertidos sozinhos, mantendo o mesmo saldo.

## Last.fm (opcional)

1. Entre no Last.fm e crie uma chave em https://www.last.fm/api/account/create (qualquer nome de aplicação).
2. Copie a **API key** (o "shared secret" não é necessário — não compartilhe).
3. No app, abra `./diario`, toque em `[ conectar ]` no card last.fm, preencha usuário e API key e toque em `[ conectar ]` (a conexão é testada antes de salvar). A chave fica nas configurações do app e, com a nuvem ligada, vai junto pros outros aparelhos.

Ou crie um `.env` (veja `.env.example`) com `VITE_LASTFM_USER` e `VITE_LASTFM_API_KEY`.

### Collage da semana

No card last.fm, `[ collage da semana ]` abre ali mesmo (sem pop-up) uma collage com as capas dos álbuns que você mais ouviu nos **últimos 7 dias**, do mais ouvido pro menos (no empate, o que tocou por último vem antes):

- o app conta os seus **scrobbles das últimas 168 horas até agora**, um por um (`user.getrecenttracks`, 200 por página, no máximo 3 páginas ao mesmo tempo). O ranking pronto do Last.fm (`user.gettopalbums`) fica em cache e demora pra atualizar, por isso não bate com o perfil e não é usado. Não contam a faixa tocando agora (ainda não virou scrobble) nem faixa sem álbum; o mesmo álbum escrito com maiúsculas ou espaços diferentes conta como um só (artista + álbum);
- escolha a grade (3x3, 4x4 ou 5x5) e se os **nomes** vão em cima das capas (álbum, artista e quantas vezes tocou), e toque em `[ montar collage ]`;
- a imagem é um PNG com 300 px por capa e um rodapé nas cores do tema (os três coraçõezinhos, seu usuário e a janela contada, ex.: 22/11 a 29/11). Álbum sem capa no Last.fm vira o disquinho do card. Se a semana teve menos álbuns que a grade, os quadrados que sobram ficam vazios e o app avisa;
- `[ salvar imagem ]` baixa o `meaow-lastfm-AAAA-MM-DD.png` no navegador; no APK, abre o compartilhar do Android (galeria, WhatsApp, Drive...).

A chamada da API e o desenho da collage ficam em `src/lastfm.ts`.

## Android (APK)

O APK é montado sozinho pelo GitHub: a cada `git push`, o workflow [`.github/workflows/android.yml`](.github/workflows/android.yml) gera o `meaow.apk` (Capacitor 7) e coloca na release **apk** do repositório. Ele também fica como artefato da execução, em **Actions → apk android**. Leva uns 10 minutos. A release tem só o `meaow.apk`: a cópia com o nome antigo (`jennyfer-os.apk`) saiu, e o workflow apaga ela se ainda estiver lá.

Instalar no celular:

1. No celular, entre no GitHub com a sua conta (o repositório é privado), abra o repositório → **Releases** → **meaow (android)** e baixe `meaow.apk`. Ou baixe no PC e mande pro celular (Drive, WhatsApp, cabo).
2. Abra o arquivo. Na 1ª vez o Android pede pra liberar "instalar apps desconhecidos" pro navegador ou gerenciador de arquivos: libere e toque em **Instalar**.
3. Pra atualizar, baixe o APK novo e instale por cima, **sem desinstalar**: os dados continuam. Isso depende de duas coisas que o workflow garante:
   - **mesma chave de assinatura** (`android-keystore/debug.keystore`), ligada no `build.gradle` pelo workflow. Até a 0.1.12 a chave só era copiada pra `~/.android` e o Gradle não lia de lá: cada APK saía com uma chave nova e o Android dizia "conflito com um pacote já existente". Agora o workflow confere a assinatura do APK e **não publica** se ela não for a chave fixa. Se a chave sumir, o build falha em vez de gerar outra.
   - **número de versão sempre maior**: `versionCode` = 100 + nº da execução, `versionName` = `0.1.<nº>`. Os APKs antigos saíam todos com `versionCode 1`, e vários celulares recusam "atualizar" para a mesma versão. A versão aparece em `~/perfil → backup`.
4. **Backup automático**: no APK, o app grava uma cópia de tudo em `Documentos/meaow/meaow-backup.json` ao abrir e sempre que vai pro fundo (no máx. 1x a cada 10 min). A pasta é pública e o arquivo continua lá mesmo se o app for desinstalado. Pra recuperar: `~/perfil → backup → [ importar ]` e escolha esse arquivo. Depois de reinstalar, o Android não deixa o app novo regravar o arquivo do antigo, então ele passa a gravar em `meaow-backup-<data>.json` na mesma pasta.

No APK:

- os dados ficam no celular, separados do navegador do PC. Pra ter os mesmos dados nos dois, ligue a **nuvem** em `~/perfil` ou use o backup `.json`;
- `[ exportar ]` do backup abre o "compartilhar" do Android (Drive, WhatsApp, arquivos...);
- o botão "voltar" do Android volta uma tela (no `~/`, fecha o app);
- o ícone é o gatinho de `android-res/` (fundo branco; no Android 13+ com ícones temáticos, só a silhueta) e a tela de abertura é o gatinho de `assets/logo.png` no fundo rosa. Os dois saem do `scripts/gen-assets.ps1`. As barras do sistema ficam rosa;
- o nome que aparece no celular é **meaow**. O identificador interno (`com.jennyfer.os`) não mudou de propósito: é ele que faz o APK novo instalar por cima do antigo sem perder os dados.

Montar no próprio PC (opcional; precisa de Node 20+, JDK 21 e Android SDK):

```bash
npm install
npx cap add android
npm run android
cd android && ./gradlew assembleDebug
```
