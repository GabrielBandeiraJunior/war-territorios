// Eventos mundiais (opção da sala): dados usados pelo servidor (src/game.js) e pelo navegador (client.js).
// Ver PLANO-EVENTOS.md. Os números são o ponto de partida para calibrar.
export const EVT = {
  first: 300, // 1º evento aos 5 min de jogo
  warn: 30, // aviso antes de começar
  gap: [240, 360], // intervalo entre o início de um e o do próximo
  dur: [90, 150],
  winter: 0.75, // produção de tropas
  winterLat: [45, -35], // inverno do norte acima de 45°; do sul abaixo de -35°
  drought: 0.85, // ouro e tropas
  droughtR: 45, // raio da seca, em células do mapa (~22°)
  crisis: 0.7, // ouro
  arms: 0.7, // custo de recrutar
  oil: 2, // ouro por segundo em cada setor com petróleo
  oilN: [3, 5],
  oilBot: 6, // peso extra do bot para atacar um setor com petróleo
};
export const EVS = [
  {k: 'winter', ic: '❄', n: 'Inverno rigoroso', fx: 'tropas −25%', col: '#8fc7ff', veil: '214,236,255', end: 'O inverno acabou'},
  {k: 'drought', ic: '☀', n: 'Seca', fx: 'ouro e tropas −15%', col: '#ffa347', veil: '214,160,60', end: 'A seca acabou'},
  {k: 'crisis', ic: '📉', n: 'Crise econômica', fx: 'ouro −30%', col: '#ff7b6e', end: 'A crise acabou'},
  {k: 'oil', ic: '🛢', n: 'Descoberta de petróleo', fx: '+2 de ouro/s por setor', col: '#ffd84a', end: 'O petróleo se esgotou'},
  {k: 'arms', ic: '🏭', n: 'Corrida armamentista', fx: 'recrutar −30%', col: '#b9c4d4', end: 'A corrida armamentista acabou'},
];
export const evInfo = (k) => EVS.find((x) => x.k === k);
export const evClock = (s) => {
  s = Math.max(0, Math.ceil(s));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
