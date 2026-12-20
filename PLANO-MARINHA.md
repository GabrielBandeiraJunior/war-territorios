# Marinha (branch `futuro`)

Navio de guerra por era, construído em setor com **porto** e enviado para **guardar um setor litorâneo qualquer do mapa** (perto ou longe da costa do jogador). Código: `src/navy.js` (servidor, mixin de `Game`), `public/navydata.js` (dados), `public/navyui.js` (mapa, painel Frota). Teste: `node scripts/navy.mjs`.

## Regras novas (mudam o jogo)
- Tipo pelo cenário: `nap` navio de linha, `ww1` encouraçado, `ww2` cruzador pesado, demais (mundo atual) destróier de mísseis.
- Construir: botão no painel do setor com porto (litorâneo, não em revolta). Custa ouro (com o desconto de fábrica das armas); no modo Economia avançada também ferro/carvão/madeira.
- Enviar: painel **Frota** (canto esquerdo) → "Guardar outro setor" → clicar num setor litorâneo. Esc cancela. Viaja em linha reta na velocidade do navio.
- Parado no posto atira sozinho, UM alvo por salva, só dentro do círculo: 1º navio inimigo, 2º tropas inimigas em marcha (transportes pelo mar): a salva atinge TODAS as marchas dentro do círculo, cada uma perde a % de "tropas" do navio (sem teto). **Nunca ataca setores em terra firme.** Só em quem está em guerra com você (aliança, cessar-fogo e terra sem dono ficam fora). Atacar quebra o acordo de paz, como míssil.
- Perto (até 12 células) de um porto próprio/aliado o navio se cura 0,4%/s.
- Cruzador (+10%) e destróier (+25%) somam chance de abate no antiaéreo de setores próximos/aliados (raio 25 e 35).
- Sem limite de navios por nação para o jogador (os bots, por escolha própria, constroem no máximo 2) e os mandam guardar o litoral inimigo mais próximo.

Valores (vida, custo, alcance, dano, recarga, velocidade) em `public/navydata.js`.

## Imagens
Sprite no mapa (vista de cima, `public/navio-*.webp`): destróier, cruzador e encouraçado vêm do Sea Warfare Set (CC0, OpenGameArt) girados; o navio de linha é o veleiro do jogo escurecido com portinholas. Fichas (`public/navio-ficha-*.webp`): fotos reais do Wikimedia Commons, todas em domínio público:

- **Navio de linha — Guerras Napoleônicas**: Victory by Constable.JPG — John Constable — Public domain — https://commons.wikimedia.org/wiki/File:Victory_by_Constable.JPG
- **Encouraçado (Dreadnought) — 1ª Guerra**: HMS Dreadnought 1906 H61017.jpg — Adam Cuerden — Public domain — https://commons.wikimedia.org/wiki/File:HMS_Dreadnought_1906_H61017.jpg
- **Cruzador pesado — 2ª Guerra**: USS Pensacola (CA-24) underway at sea in September 1935 (NH 97838).jpg — Unknown authorUnknown author — Public domain — https://commons.wikimedia.org/wiki/File:USS_Pensacola_(CA-24)_underway_at_sea_in_September_1935_(NH_97838).jpg
- **Destróier de mísseis guiados — mundo atual**: USS Arleigh Burke (DDG-51) underway during sea trials in 1991.jpg — U.S. Navy — Public domain — https://commons.wikimedia.org/wiki/File:USS_Arleigh_Burke_(DDG-51)_underway_during_sea_trials_in_1991.jpg

## Som
Canhão das Guerras Napoleônicas: `public/navio-canhao.ogg` (disparo) e `public/navio-impacto.ogg` (impacto), de "Cannon fire"/"Cannon hit" por Thimras, CC0, OpenGameArt (opengameart.org/content/cannon-fire e /cannon-hit). Só tocam no cenário `nap`, para o que está na tela.
