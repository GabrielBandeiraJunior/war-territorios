// Tanques (tropa de choque) e artilharia: custos e efeitos. Usado pelo servidor (src/land.js) e pela tela.
export const LAND_UNITS = {
  tk: {gold: 50, iron: 8}, // choque: vai junto no ataque
  art: {gold: 70, iron: 10}, // bombardeia o setor vizinho
  max: 5, // por setor, na compra
  cover: 25, // soldados que cada tanque apoia
  save: 0.3, // baixas evitadas pelo atacante com apoio total
  hit: 0.25, // baixas a mais no defensor com apoio total
  ter: [1, 0.5, 0.25, 1.25, 0.5], // apoio por terreno, na ordem de TER: planície, floresta, montanha, deserto, tundra
  fast: 1.2, // marcha só com tanques
  slow: 0.8, // marcha levando artilharia
  oil: 0.01, // petróleo por segundo por tanque (economia avançada)
  feed: 0.02, // 1803: comida por segundo por cavalaria
  kill: 0.04, // cada peça mata 4% do setor bombardeado...
  min: 3, // ...e no mínimo 3 soldados
  cd: 20, // recarga (s)
  supr: 20, // fortaleza fora de combate (s)
  ammo: 2, // ferro por peça a cada tiro (economia avançada)
};
export const landName = (k, sc) => (k === 'art' ? (sc === 'nap' ? 'Canhões' : 'Artilharia') : sc === 'nap' ? 'Cavalaria' : 'Tanques');
