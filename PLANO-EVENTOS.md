# Plano: eventos mundiais

Status: fases 1 a 3 **na `main`** (PR #3, lançado na v1.28.x como opção da sala). Falta a fase 4 (calibrar com partidas reais).
Os números são pontos de partida e precisam ser calibrados com simulações e partidas reais.

## Princípios

- É uma **opção da sala**, **desligada por padrão** (em "Opções avançadas").
- Com a opção desligada o jogo fica **igual ao de hoje**, inclusive nos sorteios: o código novo não pode consumir `Math.random`.
- Salas salvas antes da mudança continuam funcionando, sem a opção.
- Não há deploy nem release a partir desta branch. A entrada na `main` sai como `--minor`, só quando pedida.

## Independência

Este plano **não depende de nenhum outro**: não usa a divisão por continentes nem a recompensa de extinção, e pode ser feito e levado para a `main` sozinho.

## Ritmo

- Primeiro evento aos 5 minutos; depois a cada 4 a 6 minutos.
- Um por vez, anunciado 30 s antes, com duração de 90 a 150 s.
- Nenhum evento causa perda permanente nem escolhe um jogador como alvo.

## Primeira leva

| Evento | Efeito | Onde |
|---|---|---|
| ❄ Inverno rigoroso | produção de tropas -25% | setores de latitude alta de um hemisfério |
| ☀ Seca | ouro e tropas -15% | uma região sorteada do mapa (setores próximos de um ponto) |
| 📉 Crise econômica | ouro -30% | mundo todo |
| 🛢 Descoberta de petróleo | setor rende muito ouro extra | 3 a 5 setores sorteados, visíveis mesmo com névoa |
| 🏭 Corrida armamentista | recrutar custa 30% menos | mundo todo |

O petróleo é o mais interessante, porque cria um alvo para disputar.

## Tela

### Faixa do evento

- **Aviso, 30 s antes:** nome, contagem, área e efeito. Os setores que serão afetados já aparecem com contorno piscando.
- **Durante:** faixa pequena no topo, com nome, efeito, tempo restante, barra esvaziando e botão "ver no mapa".
- **Recolher:** o botão `–` reduz a faixa a um botãozinho com ícone e tempo (`❄ 1:47`), que reabre com um clique. Não há como fechar de vez. A escolha fica salva no aparelho; recolhida, o aviso de 30 s continua aparecendo e o botão pisca uma vez.
- Sem evento em andamento, a faixa e o botão não aparecem.
- **No painel do setor:** o efeito do evento naquele setor (ex.: `❄ Inverno: tropas -25%`).
- **No fim:** um aviso curto (`O inverno acabou`).
- Quem entra no meio ou reconecta recebe o evento com o tempo certo.
- A contagem segue o relógio do jogo: para no pause e acompanha a velocidade do sandbox.
- Sem janela no meio da tela nem aviso repetido.

### Mapa

| Evento | No mapa | Na faixa |
|---|---|---|
| ❄ Inverno | véu branco-azulado nos setores atingidos | azul |
| ☀ Seca | tom amarelado e ressecado na região | laranja |
| 📉 Crise | nada (afeta todos) | vermelho |
| 🛢 Petróleo | ícone e contorno dourado nos setores sorteados | dourado |
| 🏭 Corrida armamentista | nada; o preço de recrutar aparece destacado | cinza |

- O efeito é uma camada transparente com borda no limite da área; a cor do dono continua visível.
- Entra e sai em cerca de 1 segundo.
- Sem neve animada nem partículas, por desempenho: o véu é desenhado junto com o fundo do mapa, só quando o evento começa ou acaba.
- A engrenagem ⚙ tem uma opção para desligar o efeito no mapa (a faixa e o ícone continuam).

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

## Implementado

- Motor em `src/game.js`, dados em `public/events.js`, tela em `public/evui.js`.
- Os cinco eventos com os números da tabela; petróleo = +2 de ouro por segundo por setor, de 3 a 5 setores.
- O sorteio tem gerador próprio (não usa `Math.random`), e o evento é salvo com a partida.
- Diferenças em relação ao texto acima: o aviso curto só aparece com a faixa recolhida (aberta, ela já avisa); o contorno marca os setores da borda da área; inverno e seca têm também um pontilhado, para aparecer sobre países de cor forte.
- Não conferido: gráfico "Ultra" (WebGL), celular e partida com amigos.

