# Plano: recompensa de extinção

Branch: `recompensa-extincao` (criada a partir da v1.28.0). Fases 1 a 3 implementadas; faltam partidas reais.
Os números são pontos de partida e precisam ser calibrados com simulações e partidas reais.

## Princípios

- É uma **opção da sala**, **desligada por padrão** (em "Opções avançadas"); não depende dos outros dois planos.
- Com a opção desligada o jogo fica **igual ao de hoje**, inclusive nos sorteios: o código novo não pode consumir `Math.random`.
- Salas salvas antes da mudança continuam funcionando, sem a opção.
- Não há deploy nem release a partir desta branch. A entrada na `main` sai como `--minor`, só quando pedida.

## Regra

Quando uma nação é extinta, **cada nação ganha 15 de ouro por setor que tomou dela em combate** durante a partida.

Exemplo: a Amarela é extinta. A Azul tomou 30 setores dela ao longo da partida e a Vermelha tomou os últimos 10. A Azul recebe 450 e a Vermelha, 150.

Não é preciso medir o tamanho do país: país pequeno tem poucos setores e paga pouco; país que cresceu exige tomar mais setores e paga mais. O golpe final não vale mais que os outros setores.

## Contagem

- Cada setor conta **uma vez** por nação extinta, para quem o tomou dela **por último**. Perder e retomar o mesmo setor não aumenta o prêmio.
- Só combate conta (inclui paraquedistas e desembarques). Troca, revolta e independência não contam.
- Quem for extinto antes da vítima perde a sua parte.
- Se a nação renascer por uma revolta ou independência, a contagem dela recomeça do zero.

## Brechas aceitas na primeira versão

| Brecha | Por que fica assim |
|---|---|
| Fugir para uma ilha e nunca ser extinto | dá motivo para caçar; medir se acontece muito |
| Amigo que se entrega para dar ouro | risco baixo, porque ele sai da partida |
| Mísseis e bombardeios não dão participação | só tomar setor conta, para a regra ficar simples |
| Bola de neve | hoje cada conquista já rende saque (cerca de 40 de ouro por setor) e 10% do ouro da vítima, até 150; os 15 extras são modestos, mas precisam de teste |

## Código

| Arquivo | Mudança |
|---|---|
| `src/game.js` | guardar, por nação, quem tomou cada setor dela (em `conquer`); pagar na extinção (em `setOwner`); zerar no renascimento; `save`/`load` |
| `src/index.js` | opção na configuração da sala |
| `public/index.html`, `public/client.js` | opção no menu e aviso do ouro recebido |
| `scripts/test.mjs` | testes: divisão entre duas nações, vai e volta, troca e revolta sem contar, renascimento, salvar e carregar |

## Fases

Cada fase vira um commit testável.

1. Contagem e pagamento no motor, com salvar e carregar e testes.
2. Opção da sala e aviso do ouro recebido.
3. Simulações (`scripts/scen.mjs`) para ver quanto ouro a regra distribui e quantas nações nunca são extintas.
4. Partidas reais, ajuste do valor e decisão sobre levar para a `main`.

## Decisões

Já definido: a recompensa é de **15 de ouro por setor**, dividida pelos setores tomados em combate e paga quando a nação é extinta. O valor pode ser ajustado depois das simulações e partidas reais.

Não há perguntas em aberto.

## Simulações

8 sementes, só bots, 2 h, médio e difícil, com a opção ligada: de 570 a 730 pagamentos por partida, menos de 1% de todo o ouro ganho, maior pagamento 1380. Sem efeito visível nos bots, que já juntam ouro sem gastar.
