# meaow

app pessoal de organização em estilo 8-bit / "computador antigo" (cronograma, hábitos, diário, notas, finanças, despensa, pets, erva, missões e emblemas).
react + typescript + tailwind v4 + vite; vira apk android com capacitor 7.

## como trabalhar aqui

- responder sempre em **português**, simples e direto (a dona não é programadora).
- textos do app: tudo minúsculo, fofinho e simples, sem frufru. **sem palavras de gênero** (nada de "cansada/cansado": usar formas neutras).
- quando terminar uma alteração, subir também pra `main` (a dona autorizou), pra ela baixar o apk novo. nada de pull request sem pedir.
- cada push nesse branch roda o github actions (`.github/workflows/android.yml`) e publica o apk em
  https://github.com/moraesjen/meaow-os/releases/download/apk/meaow.apk (release `apk`).
- antes de commitar: `npm run typecheck` e `npm run build`.
- dados ficam no localStorage (`jos2:<chave>`, via `usePersisted` em `src/store.ts`); nunca mudar o formato sem migrar o que já existe.

## mapa rápido

- `src/store.ts`: estado do app (`useApp()`), missões, apagar dados, backup.
- `src/finance.ts`: contas das finanças (entradas/saídas, ajustes, cofre, começar no meio do mês).
- `src/missoes.ts`: missões por categoria e nível (bronze → diamante), títulos, molduras e efeitos ganhos.
- `src/molduras.tsx`: peças pixel art (emblemas e enfeites), molduras quadradas, efeitos do card.
- `src/avisos.ts`: notificações do celular (o que avisar e quando); o agendamento fica em `src/native.ts`, ligar em ~/perfil > avisos.
- `src/ganhou.tsx`: janelinha de "desbloqueado!" quando completa missão.
- `src/ui.tsx`: componentes base e os ícones pixel art das telas e dos humores.
- `src/screens/*`: cada tela.

## tarefa em andamento: trocar os ícones

ver **ICONES.md**: lista de todos os ícones, onde estão no código e o que procurar.
a ideia é buscar pixel art no pinterest dela pelo chrome (extensão claude in chrome), mostrar as opções e só então trocar.
