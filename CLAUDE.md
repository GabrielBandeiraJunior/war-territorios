# WAR — instruções para o Claude

Jogo de conquista de territórios em tempo real (Cloudflare Worker + Durable Objects, cliente em `public/`, servidor local/.exe em `local/`). Responda **sempre em português do Brasil**, de forma concisa.

## Regras fixas do dono do projeto
- **Não mude as regras do jogo sem avisar.** Qualquer alteração de regra ou balanceamento (população, economia, bots, vitória, combate) deve ser dita claramente na resposta.
- **Só faça deploy quando o dono pedir** ("deploy"). Nesse caso: `npm run ship -- "mensagem curta" --release [--minor|--major]` e responda numa linha com a versão + link (https://war-territorios.gbrlbjor.workers.dev).
- Deploy rápido sem nova versão: `deploy.bat` (usa a última tag do git como versão mostrada no site; `npm run deploy` sozinho mantém o `VER` antigo de `public/build.js`).
- Commits com `git -c user.name=GabrielBandeiraJunior -c user.email=gabrielbandeirajunior@users.noreply.github.com commit ...`.

## Novidades de cada versão
A mensagem do `ship` é o que o jogador lê ("O que há de novo" e ⚙ › Versões). Escreva **detalhadamente como o funcionamento do jogo mudou**, com números (porcentagens, custos, tempos, como era e como ficou), no formato `"Título; detalhe; detalhe"` (cada `; ` vira um item da lista; não use `;` nem aspas dentro de um item).

## Versionamento
Usamos `MAJOR.MINOR.PATCH`. **Leia `VERSIONING.md` antes de publicar** e escolha o nível: correção/ajuste pequeno = patch (padrão), recurso novo = `--minor`, mudança grande/incompatível = `--major`.

## Testes
- **Depois de qualquer mudança rode `npm run check:auto`**: escolhe só as etapas que as mudanças desde `origin/main` podem afetar (`scripts/escolha.mjs`; nomes extras forçam grupos: `npm run check:auto -- foco`). Arquivo novo de tela: acrescente-o à lista `TELAS`. Rode `npm run check:full` uma vez só, logo antes de publicar. Etapas que já passaram com os mesmos arquivos são puladas (`scripts/memoria.mjs`; `TUDO=1` roda todas). Dois checks ao mesmo tempo (outro chat) deixam tudo lento e causam falhas falsas.
- **Automação (economiza tokens): `npm run check`** (~1 min: formato, sintaxe, semmar, lógica, marinha/petróleo, test:quick, ciclo de vida). Mexeu em interface, mapa, marinha ou economia? Rode `npm run check:ui` (~4 min, navegador sem janela: layout em 5 tamanhos e 3 temas, fluxo do navio nos 4 cenários, petróleo). Antes de publicar: `npm run check:full`. A saída só mostra o resumo e o que falhou: não repita testes à mão nem faça capturas de tela se o `check` passou; só investigue as etapas com ✘. Prints de falha ficam em `scripts/ui-out/FALHA-*.png`.
- Ao criar recurso novo, acrescente a verificação automática dele em `scripts/navy.mjs`/`scripts/test.mjs` (regras) ou `scripts/e2e.mjs` (navegador), em vez de testar manualmente.
- `npm run test:quick` (~10 s, o que rodar sempre), `npm test` (completo, ~3 min; as simulações longas de bots usam semente fixa), `node scripts/logic.mjs`, `node scripts/scen.mjs` (cenários, ~4 min), `npm run fuzz`.
- `npm run lifecycle`: ciclo de vida do servidor local com processos reais (assumir a porta sem fechar salas, encerrar/religar, reiniciar, avisos, log). `npm run semmar`: confere a lista de países sem mar.
- `node scripts/ui.mjs` abre o jogo no Edge/Chrome (precisa do Edge ou Chrome); é um pouco instável (sala aleatória: os testes de arrastar e o do celular falham de vez em quando).
- **Testes extremos no navegador:** `node scripts/caos.mjs <1..8> [guerra]` (25 s de cliques, atalhos, janelas, arrastos, quedas de conexão; `VER=1` abre a janela no monitor secundário, `PERFIL=1` mostra o que pesou). Com `guerra`, roda dentro da partida salva "Guerra total" (`scripts/cenarios/`: tudo construído, todos em guerra, centenas de mísseis no ar). Se ela não abrir porque o mapa ou o formato mudou, refaça com `node scripts/guerra.mjs`.
- O CI (`.github/workflows/ci.yml`) roda sintaxe, Prettier, semmar, logic, test:quick e lifecycle a cada push; o completo (test + scen) só na main.

## Notas técnicas
- Formatação: Prettier (`npm run format` / `npm run format:check`, config em `.prettierrc.json`, CRLF). Ficam de fora `data.js`, `flags.js`, `terrain.js`, `build.js`, `changelog.js`, `index.html` e `scripts/bake-*.mjs` (gerados ou reescritos por script).
- `local/` é dividido em módulos: `config` (porta, pastas, argumentos, cabeçalhos), `log` (servidor.log com data/hora e rotação), `lan`, `static`, `update`, `lifecycle` (assumir a porta, standby, reiniciar, avisos) e `server` (rotas). `public/host.js` é o painel do servidor no navegador; `audio.js` e `news.js` saíram do `client.js`.
- Países sem mar: `public/semmar.js` (lista de nomes; o Cáspio é exceção em `CASPIO`).
- Os arquivos usam CRLF; edite com cuidado para manter as quebras de linha.
- A pasta `public/` é servida inteira; arquivos novos precisam de extensão aceita em `local/build.mjs` e `local/server.mjs`.
- Opções pessoais (gráficos, tema, layout, estilo do mapa) ficam só na engrenagem ⚙, nunca no menu inicial; o menu tem apenas o que vale para a sala/partida.
- Partidas salvas: `src/partida.js` (o que está em andamento; **campo novo que muda durante a partida precisa entrar nele ou em `dump()`**), `local/partidas.mjs` (arquivos na pasta `partidas`), `public/partidas.js` (telas). Se mudar o mapa ou o formato, salvos antigos só abrem na versão deles (`local/versoes.mjs`, que acha as versões pela linha "Partidas salvas: formato 1" escrita pelo `release.mjs`). Testes: `scripts/salvar.mjs` e `node scripts/e2e.mjs salvar`.
- Sorteio: nas regras (`src/game.js`, `econ`, `bots`, `navy`, `peace`) use sempre `this.rnd()`, nunca `Math.random`; teste: `node scripts/semente.mjs`. O servidor usa um número secreto por partida.
- Erros no navegador: em vez de `catch {}`, use `regAviso` (falha tolerável) ou `regFalha` (erro do jogo) de `public/registro.js`.
- Contas: `src/contas.js` (Durable Object `Contas`, só no site), `public/conta.html` (login, só em HTTPS), `public/conta.js`. Dono redefine com `node scripts/conta.mjs <usuário>`, depois de rodar `--preparar` uma vez após o primeiro deploy. Teste: `scripts/contas.mjs`. Login com o Google (na mesma página): o botão só aparece com `GOOGLE_CLIENT_ID` preenchido em `wrangler.jsonc`; teste de tela: `node scripts/e2e.mjs google`.
- Registro de batalhas: `src/batalhas.js` anota toda luta, míssil, bombardeio e ataque naval (só observa, não sorteia). O jogador baixa o .txt em ⚙ › Partida › ⚔ ou na tela final. Ataque novo no jogo precisa chamar `btlAto` ou `btlFim`. Teste: `node scripts/batalhas.mjs`.
