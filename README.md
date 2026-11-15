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

## Onde ficam os dados

Hoje tudo fica salvo **no próprio aparelho** (`localStorage`, prefixo `jos2:`). Funciona offline, mas se o app for desinstalado ou você trocar de celular, os dados não vão junto. Por isso:

- **backup**: em `~/perfil` dá pra exportar e importar um `.json` com tudo;
- **nada é apagado de verdade**: tarefas concluídas vão pro arquivo, cada marcação de hábito guarda a data, o XP de cada dia fica registrado e a semana dos hábitos é arquivada toda segunda (isso alimenta `./stats`). O histórico guarda ~1 ano.

O GitHub guarda o **código** do app, não os seus dados.

### Próximo passo: nuvem (opcional)

Para sincronizar entre celular e PC, a ideia é usar o **Supabase** (banco Postgres + login, com plano grátis):
o app continua funcionando offline e, com internet, envia/baixa as mudanças. Para isso é preciso criar uma conta no Supabase e um projeto; as chaves públicas entram num `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).

## Estrutura

```
src/
  App.tsx            casca: barra de status, rotas (view), barra de abas, tela de boot
  store.ts           estado global (useAppStore), viradas de dia/semana/mês, migrações
  types.ts           tipos do domínio
  lib.ts             helpers puros (datas, dinheiro, itens do dia, métricas, finanças, hooks)
  data.ts            regras (XP, limites), dias da semana, adesivos, dados iniciais (vazios)
  device.ts          foto de perfil, adesivos e backup .json
  ui.tsx             design system: PixelCard, TxtBtn, BlockBtn, Segmented, MoneyField, Help...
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
scripts/gen-assets.ps1   regenera os PNGs (npm run assets, Windows)
```

## Regras principais

**Cronograma fixo → to-do**: cada item fixo tem horário e dias da semana; aparece sozinho no to-do do dia certo e em "ver o dia". Em qualquer linha: `[ ]` conclui; tocar no nome abre editar/excluir (item fixo: excluir só hoje ou de todos os dias).

**Tarefas**: criadas no to-do (horário opcional) ou num dia do `./cron`. Não feitas continuam aparecendo com "desde dd/mm". Concluídas vão pro arquivo na virada do dia.

**Status e nível**: +10 XP por item concluído, +20 por hábito, nível a cada 1000 XP. `otimizado` = tudo do dia feito; `pendente` = depois das 20h com mais da metade em aberto.

**Hábitos**: meta semanal em quadradinhos, separados em seg a sex / fim de semana. Meta batida → `[ + EXECUTAR EXTRA ]` → `★ x1`, `★ x2`... Regra "1 marcação por dia" pode ser desligada para testar. Tags do diário usadas 3x+ no mês viram sugestão de hábito.

**Notas**: estampas no fundo inteiro com o texto num contêiner translúcido; adesivos prontos ou PNG do celular (arrastar, girar, mudar tamanho); arquivar tira da lista sem apagar.

**Finanças**: o mês começa no dia do pagamento. Saldo livre = entradas − gastos − cofre. Cofre = contas a pagar + limites por categoria + compras fixas do mês. "A receber" só conta ao marcar "recebi". Sobras do mês ficam guardadas para resgatar. Valores são formatados enquanto você digita (1200 → 1.200).

## Last.fm (opcional)

1. Entre no Last.fm e crie uma chave em https://www.last.fm/api/account/create (qualquer nome de aplicação).
2. Copie a **API key** (o "shared secret" não é necessário — não compartilhe).
3. No app, abra `./diario`, preencha usuário e API key e toque em `[ conectar ]` (a conexão é testada antes de salvar).

Ou crie um `.env` (veja `.env.example`) com `VITE_LASTFM_USER` e `VITE_LASTFM_API_KEY`.

## Capacitor (APK)

```bash
npm i @capacitor/core @capacitor/cli @capacitor/android
npx cap init jennyfer.os com.jennyfer.os --web-dir dist
npm run build && npx cap add android && npx cap sync
```

Obs.: no APK, exportar o backup precisa do plugin `@capacitor/filesystem` (no navegador/PWA ele baixa direto).
