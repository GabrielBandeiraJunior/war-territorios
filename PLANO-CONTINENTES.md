# Plano: recompensas por continente

Branch: `continentes-e-eventos` (criada a partir da v1.28.0). Nada disto está implementado.
Os números são pontos de partida e precisam ser calibrados com simulações e partidas reais.

## Princípios

- É uma **opção da sala**, **desligada por padrão** (em "Opções avançadas").
- Com a opção desligada o jogo fica **igual ao de hoje**, inclusive nos sorteios: o código novo não pode consumir `Math.random`.
- Salas salvas antes da mudança continuam funcionando, sem a opção.
- Não há deploy nem release a partir desta branch. A entrada na `main` sai como `--minor`, só quando pedida.

## O que é um continente

Cada **setor** recebe um continente pela posição no mapa (latitude e longitude do centro), com uma lista curta de exceções por nome. Assim vale para o mapa atual e para os cenários históricos, e a Rússia fica dividida entre Europa e Ásia sem tratamento especial. A Antártica não tem recompensa.

## Quem domina

- Domina quem tem **o continente inteiro**, sem precisar das **ilhas minúsculas** (o limite de tamanho é conferido no mapa na fase 1).
- **Aliados somam:** se o continente inteiro estiver com nações aliadas entre si, o grupo domina. O prêmio e o bônus periódico são divididos pela porcentagem de setores de cada um. Exemplo: com 90% e 10%, um prêmio de 5.910 vira 5.319 e 591.
- O título fica com o grupo: se a aliança acabar e um dos membros completar o continente sozinho, não há prêmio de novo.
- A aliança só conta se existir há pelo menos 60 segundos.
- Setor **recebido por troca só conta para o domínio depois de 5 minutos**; tomado em combate, conta na hora. Se for trocado de novo, os 5 minutos recomeçam.

## Recompensa de domínio (conquista do título)

- Ao completar o continente, a nação vira a **atual dominadora** dele e recebe **ouro na hora**, sem espera.
- Valor: **30 de ouro por setor** do continente. Quanto mais setores para conquistar e manter, maior o prêmio.
- **Metade dos seus setores iniciais** naquele continente não conta no prêmio. Exemplo: começando com 40 setores na América do Sul (197), o prêmio é 30 × (197 − 20) = 5.310, em vez de 5.910.
- O título **continua com ela mesmo que perca setores**. Se perder e retomar o continente, **não recebe o prêmio de novo**: volta a ganhar apenas o bônus periódico.
- Ela só pode receber o prêmio outra vez se **outra nação dominar o continente inteiro** e depois ela o retomar.
- Não há tempo de recarga: para o título mudar de mãos, outra nação precisa tomar o continente inteiro, o que já demora.

## Bônus periódico (enquanto mantiver)

- A cada **2 minutos seguidos** de domínio: **10 de ouro por setor**. O bônus é só em ouro.
- Perdeu um setor, a contagem zera. Retomando, começa de novo.
- Ter ou não o título não muda o bônus periódico: quem estiver dominando recebe.

## Valores estimados

Contagem com um corte aproximado do mapa atual (1948 setores). No jogo, o valor é calculado sobre os setores reais do mapa da sala.

| Continente | Setores | Nações | Prêmio de domínio | Ouro a cada 2 min |
|---|---|---|---|---|
| Ásia | 489 | 54 | 14.670 | 4.890 |
| África | 461 | 60 | 13.830 | 4.610 |
| Europa | 414 | 56 | 12.420 | 4.140 |
| América do Norte | 226 | 26 | 6.780 | 2.260 |
| América do Sul | 197 | 22 | 5.910 | 1.970 |
| Oceania | 93 | 12 | 2.790 | 930 |

Referência: um soldado recrutado custa 3 de ouro e um silo, 120.

## Bots

No cálculo de alvos (`aiAct` em `src/game.js`), somar peso aos setores que faltam para um continente em que o bot já tem 75% ou mais, e aos setores de um continente que outra nação domina (para quebrar o bônus).

## Tela

- Quadro "Continentes" junto do painel "Nações": quem domina cada um, a sua porcentagem, o valor do prêmio e o tempo até o próximo bônus.
- Lista dos setores que faltam, para achar a ilha esquecida.
- Aviso ao dominar ou perder um continente, usando o agrupamento de avisos (chave `continente`).

## Código

| Arquivo | Mudança |
|---|---|
| `public/world.js` | dar `cont` a cada setor, na geração do mundo |
| `src/game.js` | verificar o domínio a cada ~2 s; guardar a atual dominadora e o prazo dos setores recebidos por troca; pagar prêmio e bônus; `save`/`load`; peso dos bots |
| `src/index.js` | opção `cont` na configuração da sala e envio do estado aos jogadores |
| `public/index.html`, `public/client.js` | opção no menu, quadro e avisos |
| `scripts/test.mjs` | testes: pagamento, perder e retomar sem prêmio, troca de título, prazo dos setores trocados, contagem que zera, salvar e carregar |

## Fases

Cada fase vira um commit testável.

1. Continente de cada setor, com teste e uma visualização temporária no mapa para conferir as fronteiras.
2. Prêmio, título e bônus periódico no motor, opção da sala e testes.
3. Quadro e avisos na tela.
4. Peso dos bots e simulações (`scripts/scen.mjs`) com a opção ligada e desligada, contando quantas vezes um continente é dominado.
5. Partidas reais, ajuste dos números e decisão sobre levar para a `main`.

## Riscos

- **Continente inteiro é difícil:** uma ilha pequena esquecida anula o domínio, e na África e na Ásia são centenas de setores. Pode acontecer de quase ninguém receber; medir na fase 4.
- **Meta de vitória:** com meta de 40% do mundo, a partida pode acabar antes de alguém dominar um continente grande.
- **Bola de neve:** quem já é grande ganha mais. Se acelerar demais as partidas, baixar os valores.
- **Avisos demais:** não podem voltar a cobrir a tela.

## Decisões

Já definido: prêmio em ouro por dominar o continente inteiro, valor conforme o número de setores, sem prêmio repetido para a atual dominadora, sem tempo de recarga, setor recebido por troca contando só depois de 5 minutos e bônus periódico só em ouro a cada 2 minutos, ilhas minúsculas não exigidas e metade dos setores iniciais fora do prêmio.

Não há perguntas em aberto.

## Bots e visual (implementado)

- Bots: cada um mira o continente em que já tem 15% ou mais (o maior; os já completos ficam de fora). Depois de 5 min de jogo, em parte das decisões (20% no fácil, 40% no médio, 20% no difícil, que já decide mais rápido e faz alianças) faz a campanha: recruta em lote na frente, ataca o alvo mais fácil, desembarca por porto ou constrói um porto.
- Bots: peso extra no alvo para completar um continente em que já têm 75% ou mais (+4) e para quebrar o domínio de outra nação (+2).
- Visual: painel "Continentes"; clicar num continente foca nele (o resto do mapa fica cinza). Esc sai.
- Simulações (8 sementes, 2 h): médio domina de 1 a 3 continentes e, como antes, a partida não termina sozinha. No difícil, os bots dominam 3 ou 4 continentes e 1 de 8 partidas termina antes das 2 h (desligada: 2 de 8). Com 64% no difícil, 7 de 8 terminavam antes, por isso foi suavizado.
