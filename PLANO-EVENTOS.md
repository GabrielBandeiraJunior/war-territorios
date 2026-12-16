# Plano: eventos mundiais

Branch: `continentes-e-eventos` (criada a partir da v1.28.0). Nada disto está implementado.
Os números são pontos de partida e precisam ser calibrados com simulações e partidas reais.

## Princípios

- É uma **opção da sala**, **desligada por padrão** (em "Opções avançadas").
- Com a opção desligada o jogo fica **igual ao de hoje**, inclusive nos sorteios: o código novo não pode consumir `Math.random`.
- Salas salvas antes da mudança continuam funcionando, sem a opção.
- Não há deploy nem release a partir desta branch. A entrada na `main` sai como `--minor`, só quando pedida.

## Dependência

A **Seca** atinge um continente, então usa a divisão dos setores por continente (fase 1 do [plano de continentes](PLANO-CONTINENTES.md)). Se os eventos vierem primeiro, essa fase entra junto.

## Ritmo

- Primeiro evento aos 5 minutos; depois a cada 4 a 6 minutos.
- Um por vez, anunciado 30 s antes, com duração de 90 a 150 s.
- Nenhum evento causa perda permanente nem escolhe um jogador como alvo.

## Primeira leva

| Evento | Efeito | Onde |
|---|---|---|
| ❄ Inverno rigoroso | produção de tropas -25% | setores de latitude alta de um hemisfério |
| ☀ Seca | ouro e tropas -30% | um continente sorteado |
| 📉 Crise econômica | ouro -30% | mundo todo |
| 🛢 Descoberta de petróleo | setor rende muito ouro extra | 3 a 5 setores sorteados, visíveis mesmo com névoa |
| 🏭 Corrida armamentista | recrutar custa 30% menos | mundo todo |

O petróleo é o mais interessante, porque cria um alvo para disputar.

## Código

- `src/game.js`: estado do evento (tipo, alvos, início, fim, próximo), relógio em `step` e os multiplicadores.
- Entra em `save` e `load`, para o evento sobreviver a um reinício do servidor.
- Nova mensagem do servidor (`t: 'ev'`), enviada quando muda e para quem entra no meio.
- `public/client.js`: faixa no topo com contagem regressiva, destaque dos setores afetados e registro no log.
- Bots: peso extra para setores com petróleo; os outros eventos eles ignoram.
- Sandbox: botão para disparar um evento na hora, útil para testar.

## Fases

Cada fase vira um commit testável.

1. Base (relógio, salvar, mensagem, faixa na tela) com petróleo e crise econômica, opção da sala e testes.
2. Inverno, seca e corrida armamentista.
3. Bots no petróleo, botão do sandbox e simulações (`scripts/scen.mjs`) com a opção ligada e desligada.
4. Partidas reais, ajuste dos números e decisão sobre levar para a `main`.

## Riscos

- **Sorte demais:** um evento ruim na hora errada pode decidir a partida. O aviso de 30 s e a duração curta reduzem isso.
- **Simulações diferentes:** o sorteio dos eventos não pode alterar o jogo com a opção desligada.
- **Avisos demais:** não podem voltar a cobrir a tela.

## Decisões em aberto

| Pergunta | Sugestão |
|---|---|
| De quanto em quanto tempo há evento? | 4 a 6 minutos |
| Quais eventos entram? | os cinco da tabela |
| Os efeitos (percentuais e duração) estão bons? | começar pelos da tabela e ajustar jogando |
