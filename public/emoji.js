// Troca os emojis da interface por ícones de linha (os mesmos de icons.js): na tela (DOM) e no mapa (canvas).
// Os textos do jogo e do servidor continuam iguais; a troca é feita só na hora de mostrar.
import {ARTE} from './arte.js';
import {CORES} from './cores.js';
const P = (d) => `<path d="${d}"/>`,
  C = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
export const G = {
  spread: C(5, 12, 2.5) + P('M7.5 12H21M18 9.5l3 2.5-3 2.5M7 10l5-5h8M17.5 2.5 20 5l-2.5 2.5M7 14l5 5h8M17.5 16.5 20 19l-2.5 2.5'), // redistribuir: de um ponto para vários
  chain: '<path d="M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.7-5.7l-1.5 1.5M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5"/>',
  news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-3 2M7 9h7M7 12.5h7M7 16h4"/>',
  alert: P('M12 4l9 16H3zM12 10v4M12 17h.01'),
  urgent: C(12, 12, 9) + P('M12 7v6M12 16h.01'),
  user: C(12, 8, 4) + P('M4 21c0-4 4-6 8-6s8 2 8 6'),
  fire: P('M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 0 2 1 3 2 3 1-2 1-5 1-8z'),
  hands: P('M8 12l3-3 5 5a1.5 1.5 0 0 1-2 2M3 7l4-2 5 2 5-2 4 2v7l-3 1M3 7v7l6 6a1.5 1.5 0 0 0 2-2'),
  cap: P('M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6'),
  map: P('M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14'),
  dove: P('M3 7c4 0 6 2 8 5 1-4 4-7 9-7l-2 3c0 7-4 11-9 11l-5 2 2-4c-2-2-3-6-3-10z'),
  shield: P('M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z'),
  gear: C(12, 12, 3) + P('M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1'),
  hourglass: P('M6 3h12M6 21h12M7 3c0 6 10 6 10 9s-10 3-10 9M17 3c0 6-10 6-10 9s10 3 10 9'),
  gift: '<rect x="4" y="11" width="16" height="10"/>' + P('M3 7h18v4H3zM12 7v14M12 7c-2-5-7-3-5 0M12 7c2-5 7-3 5 0'),
  download: P('M12 4v11M7 10l5 5 5-5M5 20h14'),
  rocket: P('M14 4c3-1 6-1 6-1s0 3-1 6l-7 7-4-4zM8 12H4l3-4h4M12 16v4l4-3v-4M6 18l-2 2'),
  scroll: P('M6 3h10a2 2 0 0 1 2 2v14a2 2 0 0 0 2 2H8a2 2 0 0 1-2-2zM6 3a2 2 0 0 0-2 2v2h2M10 8h5M10 12h5M10 16h3'),
  ban: C(12, 12, 9) + P('M5.6 5.6l12.8 12.8'),
  users: C(9, 8, 3) + P('M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5a3 3 0 0 1 0 6M18 14c2 .6 3 2.6 3 6'),
  play: P('M7 4l12 8-12 8z'),
  pause: P('M8 5v14M16 5v14'),
  swords: P('M4 4l11 11M20 4 9 15M5 15l4 4M19 15l-4 4M4 20l3-3M20 20l-3-3'),
  flag: P('M5 21V4M5 4h13l-3 4 3 4H5'),
  coin: C(12, 12, 9) + P('M12 6v12M15 9h-4.5a1.5 1.5 0 0 0 0 3h3a1.5 1.5 0 0 1 0 3H9'),
  music: C(7, 18, 3) + C(18, 16, 3) + P('M10 18V5l11-2v13'),
  mountain: P('m3 20 6-11 4 7 3-4 5 8z'),
  chart: P('M5 20v-8M12 20V5M19 20v-6M3 20h18'),
  radio: '<rect x="3" y="9" width="18" height="11" rx="2"/>' + P('M6 9l12-5M13 13h4M13 16h4') + C(8, 14.5, 2.5),
  antenna: P('M5 5c0 8 6 14 14 14zM12 12l6-6M18 6h.01M10 18l-3 3h8'),
  robot: '<rect x="5" y="8" width="14" height="12" rx="2"/>' + P('M12 8V4M9 13h.01M15 13h.01M9 17h6M2 13v3M22 13v3'),
  chute: P('M3 10a9 7 0 0 1 18 0zM3 10l9 10 9-10M12 10v10') + C(12, 21, 1),
  burst: P('M12 2l2 6 6-3-3 6 5 2-6 2 2 6-6-4-4 5v-7l-6 1 5-4-4-5 6 1z'),
  plane: P('M11 3h2l1 7 8 4v2l-8-2-1 5 3 2v1l-4-1-4 1v-1l3-2-1-5-8 2v-2l8-4z'),
  battery: '<rect x="2" y="8" width="17" height="9" rx="2"/>' + P('M22 11v3M5 11v3M8 11v3M11 11v3'),
  palette: P('M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.3-1.7-.3-.9.2-1.8 1.2-1.8H17a4 4 0 0 0 4-4c0-5-4-9-9-9z') + C(7.5, 11, 0.8) + C(10, 7, 0.8) + C(15, 7.5, 0.8),
  select: P('M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M8 8h8v8H8z'),
  menu: P('M4 6h16M4 12h16M4 18h16'),
  volume: P('M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14'),
  mute: P('M11 5 6 9H2v6h4l5 4zM16 9l6 6M22 9l-6 6'),
  build: P('M3 21V10l6 3V10l6 3V5h3v16zM7 17h2M12 17h2M16 17h1'),
  trend: P('M3 17l6-6 4 4 8-8M15 7h6v6'),
  eye: P('M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z') + C(12, 12, 3),
  phone: '<rect x="7" y="2" width="10" height="20" rx="2"/>' + P('M11 18h2'),
  trophy: P('M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8M10 18h4'),
  peace: C(12, 12, 9) + P('M12 3v18M12 12l-6 6M12 12l6 6'),
  pick: P('M4 20 L14 10 M6 6 Q12 2 19 7 M6 6 Q8 11 14 10 M19 7 Q19 14 14 10'),
  factory: P('M3 21V11l5 3v-3l5 3v-3l5 3V3h3v18zM7 18h2M12 18h2M17 18h1'),
  anchor: C(12, 5, 2) + P('M12 7v14M5 12H3a9 9 0 0 0 18 0h-2M8 10h8'),
  train: '<rect x="6" y="3" width="12" height="14" rx="3"/>' + P('M6 10h12M9 14h.01M15 14h.01M9 17l-3 4M15 17l3 4'),
  dot: C(12, 12, 6),
  target: C(12, 12, 9) + C(12, 12, 5) + C(12, 12, 1),
  monitor: '<rect x="2" y="4" width="20" height="13" rx="2"/>' + P('M8 21h8M12 17v4'),
  sun: C(12, 12, 4) + P('M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'),
  chat: P('M4 5h16v11H9l-5 4z'),
  search: C(11, 11, 7) + P('M20 20l-4-4'),
  flask: P('M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3M8 15h8'),
  refresh: P('M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5'),
  medal: C(12, 15, 6) + P('M9 10 6 3h4l2 4 2-4h4l-3 7'),
  bell: P('M6 10a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 21h4'),
  skull: P('M12 3a8 8 0 0 0-5 14v3h10v-3a8 8 0 0 0-5-14zM10 20v-2M14 20v-2') + C(9, 11, 1.5) + C(15, 11, 1.5),
  fog: P('M4 9h13M7 13h13M4 17h13M8 5h9'),
  tools: P('M14 6a4 4 0 0 0 5 5l-9 9-3-3 9-9M5 4l5 5'),
  cloud: P('M7 18a4 4 0 0 1 0-8 6 6 0 0 1 11 1 3.5 3.5 0 0 1 0 7z'),
  party: P('M4 21l5-13 8 8zM14 4l1 3M19 6l-2 2M20 12l-3 1'),
  power: P('M12 3v9M7 6a8 8 0 1 0 10 0'),
  wheat: P('M12 21V8M12 8c-3 0-4-2-4-5 3 0 4 2 4 5zm0 0c3 0 4-2 4-5-3 0-4 2-4 5zM12 15c-4 0-5-2-5-5 4 0 5 2 5 5zm0 0c4 0 5-2 5-5-4 0-5 2-5 5z'),
  tree: P('M12 3l6 8h-3l4 6H5l4-6H6zM12 17v4'),
  dune: P('M2 19c5-9 9-9 13 0zM11 14c3-5 7-5 11 5h-7'),
  snow: P('M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2'),
  check: P('M4 12.5l5 5L20 6.5'),
  cross: P('M6 6l12 12M18 6 6 18'),
  undo: P('M9 6 4 11l5 5M4 11h10a6 6 0 0 1 0 12h-2'),
  pencil: P('M4 20l1-4L16 5l3 3L8 19zM14 7l3 3'),
  scales: P('M12 4v16M7 20h10M5 7h14M5 7l-3 7a3 2.5 0 0 0 6 0zM19 7l-3 7a3 2.5 0 0 0 6 0z'),
  sprout: P('M12 21v-9M12 13C12 8 9 6 4 6c0 5 3 7 8 7zM12 11c0-4 3-7 8-7 0 5-3 7-8 7z'),
  barrel: P('M7 3h10c3 5 3 13 0 18H7C4 16 4 8 7 3zM5 9h14M5 15h14'),
  log: P('M7 8h11a3 4 0 0 1 0 8H7a3 4 0 0 1 0-8a3 4 0 0 1 0 8'),
  stopwatch: P('M5 14a7 7 0 1 0 14 0a7 7 0 1 0-14 0M12 14v-4M9 2h6M12 2v5M18 8l2-2'),
  bank: P('M3 9l9-5 9 5zM6 12v6M10 12v6M14 12v6M18 12v6M3 21h18'),
  globe: P('M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3 12h18M12 3c-6 5-6 13 0 18M12 3c6 5 6 13 0 18'),
  helmet: P('M4 15a8 8 0 0 1 16 0zM2 18h20M7 18v3'),
  hardhat: P('M4 17a8 8 0 0 1 16 0M2 17h20v3H2zM10 9.5V6h4v3.5'),
  bolt: P('M8 3h8l2 4-2 4H8L6 7zM10 11v10h4V11M10 15h4M10 18h4'),
  coal: P('M4 15l3-8 7-3 6 6-2 8-8 2zM7 7l5 5 8-2M12 12l-2 8'),
  wave: P('M2 8c3-3 4-3 6 0s4 3 6 0 4-3 8 0M2 16c3-3 4-3 6 0s4 3 6 0 4-3 8 0'),
  cold: P('M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0zM18 5h4M18 9h3'),
  cactus: P('M10 21V5a2 2 0 0 1 4 0v16M10 14H7a2 2 0 0 1-2-2V9M14 11h3a2 2 0 0 0 2-2V7M6 21h12'),
  trenddown: P('M3 7l6 6 4-4 8 8M21 11v6h-6'),
  puzzle: P('M4 7h5a2.5 2.5 0 1 1 5 0h5v5a2.5 2.5 0 1 0 0 5v3H4z'),
  sail: P('M11 3v13M11 3l8 11h-8M9 7l-5 9h5M3 18h18l-3 3H6z'),
  ship: P('M3 14h18l-3 6H6zM6 14V9h12v5M10 9V5h4v4'),
  mail: P('M3 6h18v12H3zM3 7l9 7 9-7'),
  bread: P('M5 11a4 4 0 0 1 2-7h10a4 4 0 0 1 2 7v9H5zM9 9l2 3M14 9l2 3'),
  hand: P('M7 13V6a1.5 1.5 0 0 1 3 0v5V4a1.5 1.5 0 0 1 3 0v7V5.5a1.5 1.5 0 0 1 3 0V14l2-2a1.6 1.6 0 0 1 2 2l-5 7a5 5 0 0 1-8-2z'),
  save: P('M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6'),
};
// emoji -> [ícone, cor opcional]
export const MAP = {
  '⚠': ['alert', '#ffb03a'],
  '❗': ['urgent', '#ff6a5a'],
  '👤': ['user'],
  '🔥': ['fire', '#ff6a3a'],
  '🤝': ['hands'],
  '🎓': ['cap'],
  '🗺': ['map'],
  '🕊': ['dove'],
  '🛡': ['shield'],
  '⚙': ['gear'],
  '⏳': ['hourglass'],
  '🎁': ['gift'],
  '⬇': ['download'],
  '🚀': ['rocket'],
  '📜': ['scroll'],
  '⛔': ['ban', '#ff6a5a'],
  '🚫': ['ban', '#ff6a5a'],
  '👥': ['users'],
  '▶': ['play'],
  '⏸': ['pause'],
  '⚔': ['swords'],
  '🏴': ['flag'],
  '💰': ['coin', '#f2b134'],
  '🎵': ['music'],
  '⛰': ['mountain'],
  '📊': ['chart'],
  '📻': ['radio'],
  '📡': ['antenna'],
  '🤖': ['robot'],
  '🪂': ['chute'],
  '💥': ['burst', '#ff8a5a'],
  '✈': ['plane'],
  '🔋': ['battery'],
  '🎨': ['palette'],
  '⛶': ['select'],
  '☰': ['menu'],
  '🔊': ['volume'],
  '🔇': ['mute'],
  '🏗': ['build'],
  '📈': ['trend'],
  '👁': ['eye'],
  '📲': ['phone'],
  '🏆': ['trophy', '#f2b134'],
  '☮': ['peace'],
  '🏭': ['factory'],
  '⚓': ['anchor'],
  '🚆': ['train'],
  '🟢': ['dot', '#2db89a'],
  '🎯': ['target'],
  '🖥': ['monitor'],
  '☀': ['sun'],
  '🌡': ['sun'],
  '💬': ['chat'],
  '🔎': ['search'],
  '🔍': ['search'],
  '🧪': ['flask'],
  '↻': ['refresh'],
  '🥇': ['medal', '#f2b134'],
  '🥈': ['medal', '#c3cbd6'],
  '🥉': ['medal', '#c98a4b'],
  '🛫': ['plane'],
  '🔔': ['bell'],
  '💀': ['skull'],
  '🌫': ['fog'],
  '🛠': ['tools'],
  '☁': ['cloud'],
  '🎉': ['party'],
  '⏻': ['power'],
  '❓': ['urgent'],
  '📍': ['target'],
  '🕵': ['search'],
  '💻': ['monitor'],
  '⛓': ['chain', '#ffb03a'],
  '📰': ['news'],
  '🌾': ['wheat'],
  '⛏': ['pick'],
  '🌲': ['tree'],
  '🏜': ['dune'],
  '❄': ['snow'],
  '✔': ['check', '#2db89a'],
  '✅': ['check', '#2db89a'],
  '✖': ['cross'],
  '❌': ['cross', '#ff6a5a'],
  '↩': ['undo'],
  '✏': ['pencil'],
  '⚖': ['spread'],
  '🌱': ['sprout', '#6fcf6f'],
  '🛢': ['barrel'],
  '🪵': ['log', '#c98a4b'],
  '⏱': ['stopwatch'],
  '🏛': ['bank'],
  '🌍': ['globe'],
  '🪖': ['helmet'],
  '👷': ['hardhat', '#ffb03a'],
  '🔩': ['bolt', '#c3cbd6'],
  '⚫': ['coal', '#9aa3af'],
  '🌊': ['wave', '#5ab4ff'],
  '🥶': ['cold', '#8fd3ff'],
  '🌵': ['cactus', '#6fcf6f'],
  '📉': ['trenddown', '#ff6a5a'],
  '🔄': ['refresh'],
  '🧩': ['puzzle'],
  '⛵': ['sail'],
  '🚢': ['ship'],
  '🏳': ['flag'],
  '✉': ['mail'],
  '🍞': ['bread', '#e0a85a'],
  '👋': ['hand'],
  '💾': ['save'],
};
// ícones preenchidos (arte.js) entram na mesma tabela, reduzidos para a caixa 24x24 dos ícones de linha
const ESCURO = '#14170f';
for (const [n, a] of Object.entries(ARTE))
  G[n] = `<g transform="scale(.046875)" stroke="none">${a.p.map(([d, e]) => `<path fill="${e ? ESCURO : 'currentColor'}" d="${d}"/>`).join('')}</g>`;
for (const [e, n] of [
  ['🌾', 'wheat'],
  ['🏡', 'barn'],
  ['⚫', 'coal'],
  ['🔩', 'iron'],
  ['🛢', 'barrel'],
  ['🪵', 'log'],
])
  MAP[e] = [n, ARTE[n].c];
// ícones coloridos (cores.js): o desenho fica uma vez só na página (moldes) e cada ícone aponta para ele
for (const [e, n] of [
  ['🚶', 'bota'],
  ['👑', 'coroa'],
  ['🚚', 'caminhao'],
  ['🚂', 'trem'],
  ['🛒', 'carroca'],
  ['💣', 'canhao'],
  ['🐎', 'cavalaria'],
]) {
  MAP[e] = [n];
  G[n] = `<use href="#cor-${n}"/>`;
}
// depois de a tabela estar completa
const RE = new RegExp('(' + Object.keys(MAP).join('|') + ')\\uFE0F?', 'u'),
  REG = new RegExp(RE.source, 'gu');
function moldes() {
  if (document.getElementById('cores')) return;
  const peca = ([d, cor, w]) => `<path d="${d}" fill="${cor}"${w ? ` stroke="${cor}" stroke-width="${w}"` : ''}/>`,
    luz = ([d, cor]) => (cor === ESCURO ? '' : `<path d="${d}" fill="url(#corluz)"/>`);
  document.body.insertAdjacentHTML(
    'beforeend',
    `<svg id="cores" width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="corluz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient>${Object.entries(
      CORES,
    )
      .map(
        ([n, p]) =>
          `<symbol id="cor-${n}" viewBox="-14 -14 540 540"><g stroke="none" stroke-linejoin="round"><g fill="${ESCURO}" stroke="${ESCURO}">${p.map(([d, , w]) => `<path d="${d}" stroke-width="${24 + (w || 0)}"/>`).join('')}</g>${p.map((x) => peca(x) + luz(x)).join('')}</g></symbol>`,
      )
      .join('')}</defs></svg>`,
  );
}
// ícone colorido avulso para os textos HTML (tanques, cavalaria, artilharia, canhões)
export const arteSvg = (n, px = 16) => `<svg class="li bi" viewBox="0 0 24 24" width="${px}" height="${px}" aria-hidden="true" style="color:${ARTE[n].c}">${G[n]}</svg>`;
// o mesmo no mapa (canvas), centrado em (x,y)
const artes = new Map();
export function drawArte(ctx, n, x, y, size) {
  let c = artes.get(n);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    g.translate(2, 2);
    g.scale(60 / 512, 60 / 512);
    g.lineJoin = 'round';
    g.lineWidth = 30;
    g.strokeStyle = 'rgba(0,0,0,.8)';
    for (const [d] of ARTE[n].p) g.stroke(new Path2D(d));
    for (const [d, e] of ARTE[n].p) {
      g.fillStyle = e ? ESCURO : ARTE[n].c;
      g.fill(new Path2D(d));
    }
    artes.set(n, c);
  }
  ctx.drawImage(c, x - size / 2, y - size / 2, size, size);
}

export const noEmoji = (s) => String(s).replace(REG, '').replace(/ {2,}/g, ' ').trim();
const svg = (e) => {
  const [n, c] = MAP[e],
    t = ARTE[n] || CORES[n] ? '1.45em' : '1.15em';
  return `<svg class="li em${c === '#c3cbd6' ? ' emc' : ''}" viewBox="0 0 24 24" width="${t}" height="${t}" aria-hidden="true"${c ? ` style="color:${c}"` : ''}>${G[n]}</svg>`;
};

// custos: "70 de ouro" ou "8 madeira" aparece como [ícone] 70, em qualquer texto da tela
const RECS = {ouro: 'coin', ferro: 'iron', carvão: 'coal', petróleo: 'barrel', madeira: 'log', comida: 'wheat', alimento: 'wheat', alimentos: 'wheat'};
const CUSTO = /([+\-−~]?)(\d+(?:[.,]\d+)*) (?:de )?(ouro|ferro|carvão|petróleo|madeira|comida|alimentos?)(?![\wà-ú])/;
const CUSTOS = new RegExp(CUSTO, 'g');
export const temCusto = (s) => CUSTO.test(s);
export const recIc = (nome) =>
  `<svg class="li rc" viewBox="0 0 24 24" width="1.3em" height="1.3em" role="img" aria-label="${nome}" style="color:${ARTE[RECS[nome]]?.c || '#f2b134'}">${G[RECS[nome]]}</svg>`;

/* ----- tela (DOM) ----- */
// não mexe no que o jogador digitou (chat) nem nas frases rápidas, que vão para a caixa de texto como estão
const SKIP = 'script,style,textarea,svg,#chquick,#chlog .m:not(.sys)';
function swap(t) {
  let s = t.nodeValue;
  if (!RE.test(s) && !temCusto(s)) return;
  const p = t.parentElement;
  if (!p || p.closest(SKIP)) return;
  if (p.tagName === 'OPTION' || p.tagName === 'TITLE') {
    const v = noEmoji(s);
    if (v !== s) t.nodeValue = v;
    return;
  }
  s = s.replace(/💰\s*(?=\d[\d.,]* (?:de )?ouro)/gu, ''); // o ícone do custo já é a moeda
  const box = document.createElement('template');
  box.innerHTML = s
    .split(REG)
    .map((x, i) =>
      i % 2
        ? svg(x)
        : x.replace(/[&<>]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'})[c]).replace(CUSTOS, (_, sinal, n, r) => `<span class="cst">${recIc(r)} ${sinal}${n}</span>`),
    )
    .join('');
  t.replaceWith(box.content);
}
function walk(n) {
  if (n.nodeType === 3) {
    swap(n);
    return;
  }
  if (n.nodeType !== 1 || n.closest(SKIP)) return;
  const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT),
    a = [];
  while (w.nextNode()) a.push(w.currentNode);
  a.forEach(swap);
}
export function watchEmojis(root = document.body) {
  moldes();
  walk(root);
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'characterData') swap(m.target);
      else m.addedNodes.forEach(walk);
    }
  }).observe(root, {childList: true, characterData: true, subtree: true});
}

/* ----- mapa (canvas) ----- */
const paths = new Map();
function path(n) {
  let p = paths.get(n);
  if (p) return p;
  p = new Path2D();
  for (const [, tag, at] of G[n].matchAll(/<(path|circle|rect)([^>]*?)\/>/g)) {
    const a = (k) => (at.match(new RegExp('\\s' + k + '="([^"]*)"')) || [])[1];
    if (tag === 'path') p.addPath(new Path2D(a('d')));
    else if (tag === 'circle') {
      const q = new Path2D();
      q.arc(+a('cx'), +a('cy'), +a('r'), 0, 7);
      p.addPath(q);
    } else p.rect(+a('x'), +a('y'), +a('width'), +a('height'));
  }
  paths.set(n, p);
  return p;
}
// desenha o ícone do emoji centrado em (x,y), com contorno escuro para aparecer sobre qualquer país
// imagem pronta de cada ícone (por tamanho arredondado): desenhar o traço duplo a cada quadro em cada setor era caro com o mapa cheio
const spr = new Map();
const EM = 3; // margem (em unidades de 24) para o contorno escuro não ser cortado
function sprite(e, m, size, color) {
  const r = Math.max(8, Math.round(size / 4) * 4),
    key = e + '|' + r + '|' + (m[1] || color);
  let c = spr.get(key);
  if (c) return c;
  const px = Math.ceil(((r * (24 + 2 * EM)) / 24) * 2);
  c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d'),
    p = ARTE[m[0]] ? null : path(m[0]);
  g.scale(px / (24 + 2 * EM), px / (24 + 2 * EM));
  g.translate(EM, EM);
  if (!p) {
    drawArte(g, m[0], 12, 12, 26);
    spr.set(key, c);
    return c;
  }
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = 'rgba(0,0,0,.75)';
  g.lineWidth = 4.5;
  g.stroke(p);
  g.strokeStyle = m[1] || color;
  g.lineWidth = 2;
  g.stroke(p);
  spr.set(key, c);
  return c;
}
export function drawEmoji(ctx, e, x, y, size, color = '#fff') {
  const m = MAP[e];
  if (!m) return;
  const k = size / 24,
    w = (24 + 2 * EM) * k;
  ctx.drawImage(sprite(e, m, size, color), x - size / 2 - EM * k, y - size / 2 - EM * k, w, w);
}
