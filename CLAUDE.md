# WAR — instruções para o Claude

Jogo de conquista de territórios em tempo real (Cloudflare Worker + Durable Objects, cliente em `public/`, servidor local/.exe em `local/`). Responda **sempre em português do Brasil**, de forma concisa.

## Regras fixas do dono do projeto
- **Não mude as regras do jogo sem avisar.** Qualquer alteração de regra ou balanceamento (população, economia, bots, vitória, combate) deve ser dita claramente na resposta.
- **Só faça deploy quando o dono pedir** ("deploy"). Nesse caso: `npm run ship -- "mensagem curta" --release [--minor|--major]` e responda numa linha com a versão + link (https://war-territorios.gbrlbjor.workers.dev).
- Commits com `git -c user.name=GabrielBandeiraJunior -c user.email=gabrielbandeirajunior@users.noreply.github.com commit ...`.

## Versionamento
Usamos `MAJOR.MINOR.PATCH`. **Leia `VERSIONING.md` antes de publicar** e escolha o nível: correção/ajuste pequeno = patch (padrão), recurso novo = `--minor`, mudança grande/incompatível = `--major`.

## Testes
`node scripts/test.mjs` (lento, ~3 min; o teste "modo só bots tem vencedor" usa aleatoriedade e pode falhar raramente), `node scripts/logic.mjs`, `npm run fuzz`.

## Notas técnicas
- Os arquivos usam CRLF; edite com cuidado para manter as quebras de linha.
- A pasta `public/` é servida inteira; arquivos novos precisam de extensão aceita em `local/build.mjs` e `local/server.mjs`.
- Opções pessoais (gráficos, tema, layout, estilo do mapa) ficam só na engrenagem ⚙, nunca no menu inicial; o menu tem apenas o que vale para a sala/partida.
