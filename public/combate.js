// Regras de batalha usadas pelo servidor (src/game.js) e pela tela.
// Vetores por terreno na ordem de TER: planície, floresta, montanha, deserto, tundra.
export const BOMB_TER = [1, 0.6, 0.5, 1.25, 1]; // bombardeio: floresta e montanha escondem as tropas; deserto expõe
export const TUNDRA = 0.2; // baixas a mais de quem ataca um setor de tundra
export const FLANCO = [0, 0, 0.1, 0.2]; // baixas evitadas atacando por 1, 2 ou 3+ setores vizinhos
export const FLANCO_MIN = 0.15; // um lado só conta se trouxer ao menos essa parte do ataque
export const ART_DEF = {peca: 0.15, max: 0.75}; // artilharia no setor atacado reduz a ajuda dos tanques
export const FORT_PESO = 3.1; // quanto um defensor em fortaleza inteira vale na conta de um ataque sem apoio (bots)
export const BATALHA = {max: 7, tropas: 40}; // luta equilibrada e com 40+ de cada lado dura perto de 7 s a mais; desigual acaba logo

// o que a tela explica sobre cada construção (dica ao passar o mouse)
export const OBRA_EXPL = {
  rail: 'Mais tropas e envio instantâneo entre setores ligados. Com qualquer avaria, o envio instantâneo para até o reparo.',
  fort: 'Defesa +1 e mais tropas. Infantaria sozinha precisa de cerca de 3x mais soldados; tanques ou artilharia abrem caminho. Ajuda a evitar revoltas. Avariada, protege menos.',
  port: 'Rende ouro e dá alcance marítimo. Avariado, rende menos ouro.',
  silo: 'Lança mísseis. Avariado, recarrega mais devagar.',
  aa: 'Pode abater mísseis, bombardeiros e paraquedistas dentro do raio. Avariado, abate menos.',
  radar: 'Revela setores inimigos dentro do raio. Avariado, o raio encolhe.',
  air: 'Lança bombardeiros e aviões espiões. Avariado, recarrega mais devagar.',
  fab: 'Barateia o recrutamento, os mísseis e os aviões. Avariada, barateia menos.',
  uni: 'Gera pontos de pesquisa. Avariada, gera menos.',
};
export const AVARIA_EXPL = 'Cada míssil tira um terço (3 destroem). Ao ser conquistada, a construção perde um terço, sem ser destruída.';
export const LUTA_EXPL = [
  'Fortaleza: só número quase não basta; use tanques, artilharia, mísseis ou bombardeio',
  'Atacar por 2 setores vizinhos: 10% menos baixas; por 3 ou mais: 20% (cada lado com ao menos 15% das tropas)',
  'Tundra: quem ataca perde 20% a mais',
  'Artilharia na defesa: cada peça tira 15% da ajuda dos tanques inimigos (até 75%)',
  'Batalha equilibrada e grande dura mais; desigual ou pequena acaba rápido (nunca passa de 10 s)',
];
