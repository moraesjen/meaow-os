# jennyfer.os

App de gestão pessoal 8-bit — React + Tailwind v4 + Vite, mobile-first (PWA / Capacitor).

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

Fora do `~/`, toda tela tem `[ < ]` no topo, que volta pro `~/` (no editor de nota, volta pra lista de notas). O cabeçalho fica preso no topo ao rolar, então o botão está sempre à mão; o `~/` da barra de baixo também leva pra home. Sem foto de perfil, aparece um avatar 8-bit padrão (silhueta sem rosto). As explicações de como cada parte funciona ficam escondidas atrás de um `[ ? ]`: toque pra abrir ali mesmo, toque de novo pra fechar.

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
  native.ts          só no APK: botão voltar do Android e compartilhar o backup
  cloud.ts           sincronização com o Supabase (opcional)
  ui.tsx             design system: PixelCard, TxtBtn, BlockBtn, Segmented, MoneyField, [ ? ]...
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
public/              emoticons (4 humores), estampas das notas, adesivos prontos, ícones PWA
assets/logo.png      ícone e tela de abertura do APK
capacitor.config.json    configuração do app Android (Capacitor)
.github/workflows/android.yml   monta o APK no GitHub a cada push
supabase/schema.sql  tabela e regras de acesso da nuvem
scripts/gen-assets.ps1   regenera os PNGs (npm run assets, Windows)
```

## Regras principais

**Cronograma fixo → to-do**: cada item fixo tem horário e dias da semana; aparece sozinho no to-do do dia certo e em "ver o dia". Em qualquer linha: `[ ]` conclui; tocar no nome abre editar/excluir (item fixo: excluir só hoje ou de todos os dias).

**Tarefas**: criadas no to-do (horário opcional) ou num dia do `./cron`. Não feitas continuam aparecendo com "desde dd/mm". Concluídas vão pro arquivo na virada do dia.

**Status e nível**: +10 XP por item concluído, +20 por hábito, nível a cada 1000 XP. `otimizado` = tudo do dia feito; `pendente` = depois das 20h com mais da metade em aberto.

**Hábitos**: meta semanal em quadradinhos, separados em seg a sex / fim de semana. Meta batida → `[ + EXECUTAR EXTRA ]` → `★ x1`, `★ x2`... Regra "1 marcação por dia" pode ser desligada para testar. Tags do diário usadas 3x+ no mês viram sugestão de hábito. Em `~/habitos` cada hábito é uma linha (meta, categoria, dias); toque pra editar.

**Notas**: estampas no fundo inteiro com o texto num contêiner translúcido; adesivos prontos ou PNG do celular (arrastar, girar, mudar tamanho), sempre dentro do papel da nota (até os salvos num aparelho de tela maior). A lista mostra só o papel com o título e o começo do texto; arquivar (tira da lista sem apagar) e apagar ficam dentro da nota. Nota criada e deixada vazia some sozinha ao sair.

**Finanças**: `em conta − cofre − sobras guardadas = saldo livre`. A tela mostra só números e botões: cada card, cada parte do cofre e os campos que precisam de explicação têm um `[ ? ]`, que abre o "como funciona" ali mesmo (toque de novo pra fechar).

- **Em conta** é o saldo real (soma de todos os lançamentos, igual ao app do banco). Esqueceu de lançar algo? `[ ajustar ]` lança a diferença como "ajuste de saldo".
- **O mês financeiro** vai de um dia de pagamento ao outro. O **cofre** separa só o que tem destino até o próximo pagamento:
  - **contas** que vencem antes dele (com data completa; as de depois ficam em "próximas", como lembrete, e entram sozinhas no cofre quando o mês delas começa). `[ pagar ]` vira gasto em "contas"; contas mensais e parceladas pulam pro mês seguinte. Dá pra desfazer;
  - **limites por categoria**: o que ainda não foi gasto. Gastos dessa categoria saem do limite, não do saldo livre; o que passar sai do livre. `[ liberar sobra ]` devolve o resto pro saldo livre;
  - **compras do mês**: o preço previsto; `[ comprei ]` pergunta quanto custou e a diferença volta pro livre.
- **Gastar com o que está no cofre não mexe no saldo livre**: o valor já estava separado. Ex.: salário R$ 2.500, cofre R$ 1.600 → livre R$ 900; R$ 200 no mercado (limite) ou a luz paga → livre continua R$ 900; R$ 100 de lanche (fora do cofre) → livre R$ 800.
- **O saldo livre nunca fica negativo.** Se os gastos fora do cofre passarem dele, aparece "o livre acabou" + quanto foi usado das sobras guardadas ou "faltam R$ X pro cofre", e as contas descobertas ficam marcadas "sem saldo" (as que vencem primeiro têm prioridade).
- **Começou no meio do mês?** O que já saiu da conta antes de anotar no app não conta de novo: "já estava paga" (conta) e "comprei antes de anotar" (compra do mês) só marcam, sem lançar gasto; no limite, "já gastou algo disso neste mês" desconta só do limite. Não use `[ + gasto ]` pra isso: ele lança um gasto novo e tira o valor de novo do "em conta". Trocar o dia do pagamento no meio do mês mantém essas marcações.
- **Virada do mês** (dia do pagamento): o saldo livre que sobrou vai pras **sobras guardadas** (resgatáveis), limites e compras recomeçam e o **salário entra sozinho** (se vier diferente ou não vier, edite ou apague no extrato).
- **Entrou dinheiro sem esperar?** No card "registrar", escolha `+ recebi (entrada)`, diga de onde veio (pix da tia, reembolso, venda...) e, se quiser, o tipo (presente, reembolso, venda, pix, extra; sem escolher fica "extra"). Vai pro "em conta" e pro saldo livre e aparece com + verde. No extrato, cada dia mostra o **saldo no fim do dia**, como no app do banco.
- **Lançou errado?** Logo depois de lançar aparece `lançado: … [ editar ] [ desfazer ]` no card "registrar"; a aba saldo mostra os **últimos 5 lançamentos** e o extrato mostra todos (toque em qualquer um pra mudar valor, descrição, categoria ou data, ou apagar). O saldo se corrige na hora. Contas, limites, compras e "a receber" também se editam tocando no nome. Valores são formatados enquanto você digita (1200 → 1.200).
- Dados da versão anterior são convertidos sozinhos, mantendo o mesmo saldo.

## Last.fm (opcional)

1. Entre no Last.fm e crie uma chave em https://www.last.fm/api/account/create (qualquer nome de aplicação).
2. Copie a **API key** (o "shared secret" não é necessário — não compartilhe).
3. No app, abra `./diario`, toque em `[ conectar ]` no card last.fm, preencha usuário e API key e toque em `[ conectar ]` (a conexão é testada antes de salvar).

Ou crie um `.env` (veja `.env.example`) com `VITE_LASTFM_USER` e `VITE_LASTFM_API_KEY`.

## Android (APK)

O APK é montado sozinho pelo GitHub: a cada `git push`, o workflow [`.github/workflows/android.yml`](.github/workflows/android.yml) gera o `jennyfer-os.apk` (Capacitor 7) e coloca na release **apk** do repositório. Ele também fica como artefato da execução, em **Actions → apk android**. Leva uns 10 minutos.

Instalar no celular:

1. No celular, entre no GitHub com a sua conta (o repositório é privado), abra o repositório → **Releases** → **jennyfer.os (android)** e baixe `jennyfer-os.apk`. Ou baixe no PC e mande pro celular (Drive, WhatsApp, cabo).
2. Abra o arquivo. Na 1ª vez o Android pede pra liberar "instalar apps desconhecidos" pro navegador ou gerenciador de arquivos: libere e toque em **Instalar**.
3. Pra atualizar, baixe o APK novo e instale por cima. A chave de assinatura é sempre a mesma (`android-keystore/`, criada pelo próprio workflow na 1ª vez), então os dados continuam.

No APK:

- os dados ficam no celular, separados do navegador do PC. Pra ter os mesmos dados nos dois, ligue a **nuvem** em `~/perfil` ou use o backup `.json`;
- `[ exportar ]` do backup abre o "compartilhar" do Android (Drive, WhatsApp, arquivos...);
- o botão "voltar" do Android volta uma tela (no `~/`, fecha o app);
- ícone e tela de abertura saem de `assets/logo.png` (fundo rosa); as barras do sistema ficam rosa.

Montar no próprio PC (opcional; precisa de Node 20+, JDK 21 e Android SDK):

```bash
npm install
npx cap add android
npm run android
cd android && ./gradlew assembleDebug
```
