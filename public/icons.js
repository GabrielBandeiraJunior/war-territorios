// Ícones vetoriais realistas (mísseis, aviões e construções), desenhados em caixa 64x64 e guardados em sprites.
// Cada camada: {d: caminho SVG, f: preenchimento, s: contorno, w: espessura, t: [a,b,c,d,e,f] transformação opcional}
import {G} from './emoji.js';
const O = '#2b3440'; // contorno escuro
const L = (d, f, s = O, w = 1.6, t) => ({d, f, s, w, t});
const MISSILE = [
  L('M6 27 L1 13 L15 13 L22 27 Z', '#7d8795'),
  L('M6 37 L1 51 L15 51 L22 37 Z', '#7d8795'),
  L('M9 25 L4 19 L12 19 L16 25Z', '#5c6572', null),
  L('M8 26 H44 C52 26 58 30 63 32 C58 34 52 38 44 38 H8 Z', '#e6eaf0'),
  L('M50 27 C55 29 59 31 63 32 C59 33 55 35 50 37 Z', '#c0392b'),
  L('M30 26 H35 V38 H30 Z', '#c0392b', null),
  L('M18 26 H21 V38 H18 Z', '#2b3440', null),
  L('M36 29 C40 28 44 28 46 29 L46 35 C44 36 40 36 36 35Z', '#cfd6df', null),
  L('M8 28 L-1 32 L8 36 Z', '#ffb03a', null),
  L('M8 30 L3 32 L8 34 Z', '#fff3b0', null),
];
const BOMBER = [
  L('M34 30 L12 3 L21 3 L47 30 Z', '#8d99a8'),
  L('M34 34 L12 61 L21 61 L47 34 Z', '#8d99a8'),
  L('M9 29 L2 19 L9 19 L17 29 Z', '#7d8795'),
  L('M9 35 L2 45 L9 45 L17 35 Z', '#7d8795'),
  L('M5 29 H46 C55 29 60 31 63 32 C60 33 55 35 46 35 H5 Z', '#c5ced9'),
  L('M48 30 C52 30 56 31 59 32 C56 33 52 34 48 34 Z', '#33506b', null),
  L('M22 12 a2.6 2.6 0 1 0 .01 0 Z', '#4b5663', null),
  L('M22 52 a2.6 2.6 0 1 0 .01 0 Z', '#4b5663', null),
  L('M28 21 a2.4 2.4 0 1 0 .01 0 Z', '#4b5663', null),
  L('M28 43 a2.4 2.4 0 1 0 .01 0 Z', '#4b5663', null),
];
const SHIP = [
  // navio de transporte visto de cima, proa para a direita (+x)
  L('M2 22 H42 C53 22 60 28 63 32 C60 36 53 42 42 42 H2 Z', '#4a5d73'),
  L('M6 25 H41 C50 25 56 29 59 32 C56 35 50 39 41 39 H6 Z', '#8fa0b3', null),
  L('M10 27 H24 V37 H10 Z', '#d7dee7'),
  L('M27 28 H34 V36 H27 Z', '#c0392b', null),
  L('M38 29 H44 V35 H38 Z', '#6d7b8c', null),
  L('M2 28 H6 V36 H2 Z', '#e6eaf0', null),
];
const PARAPLANE = [
  // avião de transporte (paraquedistas): asa alta, 4 motores, cauda em T
  L('M30 32 L24 2 L33 2 L42 32 Z', '#6f8a5a'),
  L('M30 32 L24 62 L33 62 L42 32 Z', '#6f8a5a'),
  L('M7 29 L1 20 L8 20 L15 29 Z', '#5d7649'),
  L('M7 35 L1 44 L8 44 L15 35 Z', '#5d7649'),
  L('M3 29 H48 C56 29 61 31 63 32 C61 33 56 35 48 35 H3 Z', '#a9b88f'),
  L('M44 30 C48 29.4 52 30 55 31.4 L55 32 H44 Z', '#33506b', null),
  L('M26 8 h5 v4 h-5 Z', '#2b3440', null),
  L('M26 52 h5 v4 h-5 Z', '#2b3440', null),
  L('M33 14 h4 v3 h-4 Z', '#2b3440', null),
  L('M33 47 h4 v3 h-4 Z', '#2b3440', null),
  L('M12 30 H20 V34 H12 Z', '#e8f0d8', null),
];
const SPY = [
  L('M30 31 L25 5 L30 5 L40 31 Z', '#7aa6c8'),
  L('M30 33 L25 59 L30 59 L40 33 Z', '#7aa6c8'),
  L('M6 31 L1 22 L6 22 L14 31 Z', '#6592b4'),
  L('M6 33 L1 42 L6 42 L14 33 Z', '#6592b4'),
  L('M3 30 H48 C56 30 61 31 63 32 C61 33 56 34 48 34 H3 Z', '#dfe8f0'),
  L('M40 28.6 C44 26.6 48 27 51 29.6 L51 30 H40Z', '#33506b', null),
  L('M18 29 a4.5 3 0 1 0 .01 0 Z', '#2b3440', null),
];
const FAB = [
  L('M42 9 H50 V32 H42 Z', '#5b6572'),
  L('M43 6 a4 3 0 1 0 .01 0 Z', '#cfd6df', null),
  L('M48 2 a5 3.5 0 1 0 .01 0 Z', '#e2e7ee', null),
  L('M5 56 V32 L17 21 V32 L29 21 V32 L41 21 V32 H59 V56 Z', '#8c97a5'),
  L('M10 38 H17 V45 H10Z M22 38 H29 V45 H22Z M34 38 H41 V45 H34Z', '#ffd84a', null),
  L('M46 42 H55 V56 H46Z', '#4a5563', null),
];
const UNI = [
  L('M4 22 L32 6 L60 22 Z', '#d7c79a'),
  L('M4 56 H60 V60 H4Z', '#b9a878'),
  L('M8 50 H56 V56 H8Z', '#cdbb8a'),
  L('M11 24 H17 V50 H11Z M22 24 H28 V50 H22Z M36 24 H42 V50 H36Z M47 24 H53 V50 H47Z', '#efe6c8'),
  L('M32 11 a4 4 0 1 0 .01 0 Z', '#c0392b', null),
];
const FARM = [
  L('M4 56 H60 V60 H4Z', '#6b8f3a'),
  L('M8 54 V30 L22 18 L36 30 V54 Z', '#c0392b'),
  L('M16 54 V40 H28 V54Z', '#f1e3c0', null),
  L('M18 30 a4 4 0 1 0 .01 0 Z', '#f1e3c0', null),
  {d: 'M44 54 V30 M50 54 V26 M56 54 V32', s: '#e0b94a', w: 2.5},
  L('M41 34 Q44 28 44 30 Q47 32 44 36Z M47 30 Q50 22 50 26 Q53 28 50 32Z M53 36 Q56 30 56 32 Q59 34 56 38Z', '#f2cf5a', null, 1),
];
const MINE = [
  L('M2 58 H62 V62 H2Z', '#6a7480'),
  L('M6 58 V34 Q32 6 58 34 V58 Z', '#7b6a58'),
  L('M18 58 V40 Q32 26 46 40 V58 Z', '#262c35', null),
  L('M14 58 V38 M50 58 V38 M14 38 H50', '#8a5a2b', O, 3),
  {d: 'M30 20 L42 8 M36 6 Q46 4 50 12', s: '#cfd6df', w: 3},
  L('M24 56 H40 V58 H24Z', '#ffd84a', null),
];
const FORT = [
  L('M6 58 V24 H13 V16 H19 V24 H25 V16 H31 V24 H33 V16 H39 V24 H45 V16 H51 V24 H58 V58 Z', '#a58b6d'),
  L('M24 58 V40 Q32 31 40 40 V58 Z', '#4a3b2d'),
  L('M6 24 H58 V28 H6Z', '#8d7559', null),
  L('M32 15 V3', '#2b3440', O, 2),
  L('M32 3 L44 7 L32 11 Z', '#c0392b', null),
];
const PORT = [
  {d: 'M32 20 V54', s: '#e8eef5', w: 5},
  {d: 'M20 30 H44', s: '#e8eef5', w: 5},
  {d: 'M12 40 Q14 58 32 58 Q50 58 52 40', s: '#e8eef5', w: 5},
  {d: 'M32 12 a6 6 0 1 0 .01 0', s: '#e8eef5', w: 4.5},
  {d: 'M7 41 L12 38 L15 45Z M57 41 L52 38 L49 45Z', f: '#e8eef5', s: '#e8eef5', w: 1},
];
const RAIL = [
  L('M2 54 H62 V58 H2Z', '#6a7480'),
  {d: 'M6 58 V62 M16 58 V62 M26 58 V62 M36 58 V62 M46 58 V62 M56 58 V62', s: '#6b4b2a', w: 3},
  L('M4 30 H44 L50 36 V50 H4Z', '#c0392b'),
  L('M34 16 H50 V36 H34Z', '#a83225'),
  L('M37 19 H47 V28 H37Z', '#bfe3ff', null),
  L('M10 20 H20 V30 H10Z', '#3b4452'),
  L('M12 12 a5 4 0 1 0 .01 0 Z', '#e2e7ee', null),
  L('M4 40 H12 V44 H4Z', '#ffd84a', null),
  L('M12 56 a6 6 0 1 0 .01 0 Z M28 56 a6 6 0 1 0 .01 0 Z M42 56 a6 6 0 1 0 .01 0 Z', '#2b3440', null),
];
const SILO = [
  L('M8 58 V34 Q8 28 14 28 H50 Q56 28 56 34 V58 Z', '#8c97a5'),
  L('M14 34 H50 V58 H14Z', '#59636f', null),
  L('M28 4 C33 9 36 17 36 30 H28 C28 17 31 9 28 4 Z', '#e6eaf0', null, 0, [1, 0, 0, 1, 4, 0]),
  L('M30 5.5 C32.5 8 34 12 35 16 H27 C28 12 29 8 30 5.5Z', '#c0392b', null, 0, [1, 0, 0, 1, 4, 0]),
  L('M30 30 H38 V38 H30Z', '#2b3440', null),
  L('M12 58 H52 V62 H12Z', '#4a5563', null),
];
const AA = [
  L('M4 50 H60 V58 H4Z', '#4a5563'),
  L('M10 58 a4 4 0 1 0 .01 0 Z M28 58 a4 4 0 1 0 .01 0 Z M46 58 a4 4 0 1 0 .01 0 Z', '#2b3440', null),
  L('M16 38 H48 V50 H16Z', '#6b7a5e'),
  L('M22 38 L42 8 L49 13 L29 43 Z', '#7d8795'),
  L('M30 38 L50 8 L57 13 L37 43 Z', '#7d8795'),
  L('M40 6 L46 2 L50 9 L44 11Z', '#c0392b', null),
  L('M48 6 L54 2 L58 9 L52 11Z', '#c0392b', null),
];
const RADAR = [
  L('M29 32 H35 V52 H29Z', '#6a7480'),
  L('M18 52 H46 V60 H18Z', '#4a5563'),
  L('M8 18 Q10 2 34 6 Q24 12 20 30 Q10 28 8 18 Z', '#e6eaf0'),
  L('M34 6 L46 14', '#2b3440', O, 2),
  L('M46 14 a2.4 2.4 0 1 0 .01 0 Z', '#c0392b', null),
  {d: 'M44 26 Q52 22 52 14', s: '#5ad2ff', w: 2.2},
  {d: 'M48 32 Q60 26 58 12', s: '#5ad2ff', w: 2.2},
];
const AIR = [
  L('M2 44 H62 V58 H2Z', '#4a5563'),
  {d: 'M8 51 H16 M24 51 H32 M40 51 H48 M54 51 H60', s: '#ffd84a', w: 2.4},
  L('M46 18 H54 V44 H46Z', '#aeb8c4'),
  L('M42 11 H58 V19 H42Z', '#33506b'),
  L('M50 5 V11', '#2b3440', O, 2),
  {...L('M32 30 L12 3 L21 3 L47 30 Z', '#c5ced9'), t: [0.62, 0, 0, 0.62, 0, 16]},
  {...L('M5 29 H46 C55 29 60 31 63 32 C60 33 55 35 46 35 H5 Z', '#c5ced9'), t: [0.62, 0, 0, 0.62, 0, 16]},
  {...L('M32 34 L12 61 L21 61 L47 34 Z', '#c5ced9'), t: [0.62, 0, 0, 0.62, 0, 16]},
];
export const ICONS = {
  missile: MISSILE,
  bomber: BOMBER,
  ship: SHIP,
  para: PARAPLANE,
  spy: SPY,
  fab: FAB,
  uni: UNI,
  farm: FARM,
  mine: MINE,
  mfe: MINE,
  mca: MINE,
  poc: MINE,
  ser: FARM,
  fort: FORT,
  port: PORT,
  rail: RAIL,
  silo: SILO,
  aa: AA,
  radar: RADAR,
  air: AIR,
};
const cache = new Map(),
  paths = new Map();
const P2 = (d) => {
  let p = paths.get(d);
  if (!p) {
    p = new Path2D(d);
    paths.set(d, p);
  }
  return p;
};
function paint(g, name) {
  for (const l of ICONS[name]) {
    g.save();
    if (l.t) g.transform(...l.t);
    const p = P2(l.d);
    if (l.f) {
      g.fillStyle = l.f;
      g.fill(p);
    }
    if (l.s && l.w) {
      g.strokeStyle = l.s;
      g.lineWidth = l.w;
      g.lineJoin = g.lineCap = 'round';
      g.stroke(p);
    }
    g.restore();
  }
}
// sprite do ícone com `px` pixels de lado (resolução dobrada para ficar nítido)
export function iconSprite(name, px) {
  const r = Math.max(16, Math.round(px / 8) * 8),
    key = name + r;
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = r * 2;
  const g = c.getContext('2d');
  g.scale((r * 2) / 64, (r * 2) / 64);
  paint(g, name);
  cache.set(key, c);
  return c;
}
// ícone já com a sombra desenhada (o desfoque de sombra do canvas é caro a cada quadro; aqui ele é feito uma vez só)
const shCache = new Map();
function shadowSprite(name, px) {
  const r = Math.max(16, Math.round(px / 8) * 8),
    key = name + r;
  let o = shCache.get(key);
  if (o) return o;
  const s = iconSprite(name, px),
    pad = Math.ceil(r * 0.7),
    c = document.createElement('canvas');
  c.width = c.height = r * 2 + pad * 2;
  const g = c.getContext('2d');
  g.shadowColor = 'rgba(0,0,0,.55)';
  g.shadowBlur = r * 0.28;
  g.shadowOffsetY = r * 0.12;
  g.drawImage(s, pad, pad);
  o = {c, r, pad};
  shCache.set(key, o);
  return o;
}
export function drawIcon(ctx, name, x, y, px, ang = 0, shadow = true) {
  ctx.save();
  ctx.translate(x, y);
  if (ang) ctx.rotate(ang);
  if (shadow) {
    const o = shadowSprite(name, px),
      w = ((o.r * 2 + o.pad * 2) * px) / (o.r * 2);
    ctx.drawImage(o.c, -w / 2, -w / 2, w, w);
  } else ctx.drawImage(iconSprite(name, px), -px / 2, -px / 2, px, px);
  ctx.restore();
}
// <img> pronto para usar dentro de textos HTML (legendas, painéis)
// nos textos HTML (botões e painéis) as construções usam ícones de linha; o desenho detalhado continua só no mapa
const BI = {
  fab: 'factory',
  uni: 'cap',
  farm: 'wheat',
  mine: 'pick',
  mfe: 'pick',
  mca: 'pick',
  poc: 'fire',
  ser: 'tree',
  fort: 'shield',
  port: 'anchor',
  rail: 'train',
  silo: 'rocket',
  aa: 'antenna',
  radar: 'radio',
  air: 'plane',
  bomber: 'burst',
  spy: 'eye',
  missile: 'rocket',
};
// cada construção tem a sua cor (nos botões e painéis; no mapa os desenhos já são coloridos)
const BC = {
  fab: '#ffb347',
  uni: '#7fd0ff',
  farm: '#8fe36a',
  mine: '#d2a86a',
  mfe: '#b9c7d6',
  mca: '#c08a5a',
  poc: '#ffb25a',
  ser: '#7fcf6f',
  fort: '#a5b0ff',
  port: '#4fc3f7',
  rail: '#ff9a8a',
  silo: '#ff6b6b',
  aa: '#7de0c8',
  radar: '#6bffb0',
  air: '#d6dcff',
  bomber: '#ff9f5a',
  spy: '#c79bff',
  missile: '#ff6b6b',
};
export const iconImg = (name, px = 16) =>
  `<svg class="li bi" style="color:${BC[name] || 'currentColor'}" viewBox="0 0 24 24" width="${px}" height="${px}" aria-hidden="true">${G[BI[name]] || ''}</svg>`;
// ícones de interface (traço, estilo único) — usados nos botões
const LP = {
  monitor: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  volume: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  gamepad:
    '<path d="M6 12h4M8 10v4"/><path d="M15 13h.01M18 11h.01"/><path d="M17.3 5H6.7a4 4 0 0 0-3.9 3.2L2 15.5a2.5 2.5 0 0 0 4.5 1.8L8 15h8l1.5 2.3a2.5 2.5 0 0 0 4.5-1.8l-.8-7.3A4 4 0 0 0 17.3 5z"/>',
  layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>',
  mountain: '<path d="m3 20 6-11 4 7 3-4 5 8z"/>',
  build: '<path d="M3 21V10l6 3V10l6 3V5h3v16zM7 17h2M12 17h2M16 17h1"/>',
  chart: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5a3 3 0 0 1 0 6M18 14c2 .6 3 2.6 3 6"/>',
  scroll: '<path d="M6 3h10a2 2 0 0 1 2 2v14a2 2 0 0 0 2 2H8a2 2 0 0 1-2-2zM6 3a2 2 0 0 0-2 2v2h2M10 8h5M10 12h5M10 16h3"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  sliders: '<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h.01"/>',
  palette:
    '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.3-1.7-.3-.9.2-1.8 1.2-1.8H17a4 4 0 0 0 4-4c0-5-4-9-9-9z"/><circle cx="7.5" cy="11" r=".8"/><circle cx="10" cy="7" r=".8"/><circle cx="15" cy="7.5" r=".8"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M12 6v12M15 9h-4.5a1.5 1.5 0 0 0 0 3h3a1.5 1.5 0 0 1 0 3H9"/>',
  swords: '<path d="M4 4l11 11M20 4 9 15M5 15l4 4M19 15l-4 4M4 20l3-3M20 20l-3-3"/>',
  cap: '<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6"/>',
  bell: '<path d="M6 10a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 21h4"/>',
  flask: '<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3M8 15h8"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8M10 18h4"/>',
  save: '<path d="M5 3h11l4 4v14H4V4a1 1 0 0 1 1-1zM8 3v6h7V3M8 21v-7h8v7"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  play: '<path d="M7 4l12 8-12 8z"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  exit: '<path d="M14 4H5v16h9M10 12h11M17 8l4 4-4 4"/>',
  pin: '<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  minus: '<path d="M5 12h14"/>',
};
export const li = (n, px = 18) => `<svg class="li" viewBox="0 0 24 24" width="${px}" height="${px}" aria-hidden="true">${LP[n] || ''}</svg>`;
