import {RIVERS, LAKES} from './waters.js';
// Clima por setor (modelo simples, igual no servidor e no cliente). Estimativa: não usa dados de estações.
// Temperatura média anual pela latitude; amplitude sazonal cresce com a latitude e com a continentalidade (interior x litoral);
// montanhas e planaltos são mais frios; umidade por terreno, faixa de latitude e regiões secas conhecidas.
// sea = fase da estação do hemisfério norte: -1 = pleno inverno do norte, +1 = pleno verão do norte (no sul é o oposto).
export const CLS = ['equatorial', 'tropical', 'desértico', 'mediterrâneo', 'temperado', 'continental', 'subártico', 'polar'];
export const CLS_PT = ['Equatorial', 'Tropical', 'Desértico', 'Mediterrâneo', 'Temperado', 'Continental', 'Subártico', 'Polar'];
const lat = (r) => 84 - r.cy * 0.5,
  lon = (r) => r.cx * 0.5 - 180;
const inBox = (la, lo, a, b, c, d) => la >= a && la <= b && lo >= c && lo <= d;
// regiões de interior muito continental (maior amplitude) e de clima marítimo (menor amplitude)
const contBoxes = [
  [45, 72, 55, 145, 1.6], // Sibéria e Ásia Central
  [48, 66, -125, -85, 1.25], // interior do Canadá
  [38, 50, -108, -85, 1.15], // planícies dos EUA
  [35, 48, 60, 90, 1.2], // Cazaquistão e Ásia Central
];
const marBoxes = [
  [42, 62, -12, 8, 0.6], // Europa atlântica
  [-48, -35, -76, -70, 0.6], // sul do Chile
  [-46, -34, 166, 179, 0.6], // Nova Zelândia
  [44, 56, -130, -122, 0.65], // costa do Pacífico norte-americano
];
const dryBoxes = [
  [15, 32, -18, 36, 0.12], // Saara
  [16, 32, 36, 60, 0.15], // Arábia
  [36, 46, 80, 106, 0.2], // Taklamakan/Gobi
  [-33, -18, 118, 142, 0.15], // Austrália central
  [-30, -17, 12, 26, 0.2], // Namíbia/Kalahari
  [-28, -17, -72, -68, 0.1], // Atacama
  [37, 45, 55, 66, 0.25], // Kara-Kum/Kyzyl-Kum
  [24, 36, -117, -100, 0.4], // sudoeste dos EUA/norte do México
];
const wetBoxes = [
  [-6, 8, -78, -50, 1.5], // Amazônia
  [-6, 6, 8, 30, 1.5], // Congo
  [-10, 8, 95, 150, 1.5], // sudeste asiático equatorial
  [20, 32, 85, 100, 1.3], // monção do leste da Índia
];
// correntes quentes e efeitos regionais na temperatura média anual (°C): [lat min, lat max, lon min, lon max, delta]
const warmBoxes = [
  [44, 72, -25, 35, 5], // Atlântico Norte (Corrente do Golfo): Europa e Islândia bem mais quentes que a latitude indica
  [44, 62, 35, 60, 3], // Rússia europeia (ar úmido do Atlântico)
  [62, 68, -25, -12, 5], // Islândia
  [50, 62, -140, -125, 3], // costa do Pacífico Norte
  [30, 46, 125, 145, 1.5], // Japão (Kuroshio)
];
export function climate(r) {
  const la = lat(r),
    lo = lon(r),
    al = Math.abs(la);
  let tm = 27.5 - 0.0085 * al * al; // média anual (°C)
  if (r.ter === 2) tm -= 6;
  if (inBox(la, lo, 28, 40, 78, 104)) tm -= 8; // Planalto Tibetano
  for (const [a, b, c2, d, dt] of warmBoxes) if (inBox(la, lo, a, b, c2, d)) tm += dt;
  let k = r.coastal ? 0.8 : 1.15;
  for (const [a, b, c, d, f] of contBoxes) if (inBox(la, lo, a, b, c, d)) k *= f;
  for (const [a, b, c, d, f] of marBoxes) if (inBox(la, lo, a, b, c, d)) k *= f;
  let amp = Math.pow(al / 90, 1.25) * 24 * k; // meia-amplitude anual (°C)
  let wet = r.ter === 3 ? 0.15 : r.ter === 4 ? 0.5 : al < 10 ? 1.3 : al < 25 ? 0.9 : 0.8;
  for (const [a, b, c, d, f] of dryBoxes) if (inBox(la, lo, a, b, c, d)) wet = Math.min(wet, f);
  for (const [a, b, c, d, f] of wetBoxes) if (inBox(la, lo, a, b, c, d)) wet = Math.max(wet, f);
  if (wet < 0.28) {
    tm += 2.5; // deserto: dias quentes e noites frias, média e amplitude maiores
    amp *= 1.25;
  }
  const tmin = tm - amp,
    tmax = tm + amp;
  let cls;
  if (tmax < 10) cls = 7;
  else if (wet < 0.28) cls = 2;
  else if (tmin < -22) cls = 6;
  else if (al > 28 && al < 46 && r.coastal && wet < 0.9 && tmin > -2 && lo < 50 && lo > -130) cls = 3;
  else if (al < 8 && wet > 1.1) cls = 0;
  else if (tmin >= 15) cls = 1;
  else if (tmin < -4) cls = 5;
  else cls = 4;
  return {la, tm, amp, wet, cls, north: la >= 0};
}
// temperatura (°C) do setor na fase sea da estação (o sul tem as estações invertidas)
export const tempAt = (c, sea) => c.tm + c.amp * sea * (c.north ? 1 : -1);
// fator de produção de alimentos pela temperatura e umidade (0.05–1.3)
export const foodK = (c, sea) => {
  const t = tempAt(c, sea),
    g = Math.max(0, Math.min(1, (t - 3) / 15)), // frio demais: nada cresce
    h = t > 36 ? 0.8 : 1, // calor extremo reduz
    w = Math.min(1.2, 0.25 + c.wet * 0.9); // seca derruba
  return Math.max(0.05, Math.min(1.3, g * h * w));
};
// velocidade das tropas pela temperatura (neve/gelo e calor extremo atrasam)
export const moveK = (c, sea) => {
  const t = tempAt(c, sea);
  return t < -15 ? 0.75 : t < -5 ? 0.9 : t > 38 ? 0.9 : 1;
};

// bacias reais de ferro (i), carvão (c) e petróleo (o): [lat, lon, raio em graus]. Estimativa por região, não por jazida.
const DEP = [
  // petróleo (estimativa por região: Golfo Pérsico, Golfo do México, Alasca, Alberta, Venezuela, Mar do Norte, Volga-Urais, Sibéria, Cáspio, Baku, Ploiești, Nigéria, Líbia, Argélia, Angola, Indonésia, Daqing, México, Brasil, Califórnia)
  ['o', 27, 49, 4],
  ['o', 31, 47, 2.5],
  ['o', 31, -97, 3.5],
  ['o', 29.5, -91, 2.5],
  ['o', 70, -150, 3],
  ['o', 55, -112, 3],
  ['o', 9, -66, 3.5],
  ['o', 60, 3, 2.5],
  ['o', 54, 53, 4],
  ['o', 62, 72, 4],
  ['o', 46, 52, 3],
  ['o', 40.5, 49.8, 1.8],
  ['o', 45, 26, 1.5],
  ['o', 5, 6, 2.5],
  ['o', 29, 18, 3],
  ['o', 31, 6, 2.5],
  ['o', -8, 13, 2],
  ['o', 0, 110, 3],
  ['o', 46, 125, 2.5],
  ['o', 19, -92, 2.5],
  ['o', -22, -41, 2.5],
  ['o', 35, -119, 1.8],
  ['i', 49, 6, 2.2],
  ['i', 67.8, 20.2, 2],
  ['i', 47.9, 33.4, 2],
  ['i', 55, 60, 3],
  ['i', 47.5, -92.7, 2.5],
  ['i', -20, -44, 3],
  ['i', -22.5, 118, 3.5],
  ['i', 41, 123, 2.5],
  ['i', 23.5, 86, 3],
  ['i', -27.7, 23, 2.5],
  ['i', 60, 15, 2.5],
  ['i', 43.3, -3, 1.5],
  ['i', 53, -67, 3],
  ['i', 7.5, -63, 3],
  ['i', 40.5, -78, 2.5],
  ['i', 54, 59, 2],
  ['i', 35, 135, 3],
  ['i', -27, -70, 2.5],
  ['i', 30, 108, 3],
  ['i', 58, -100, 2],
  ['c', 51.4, 7, 2],
  ['c', 50.2, 19, 2],
  ['c', 48, 38, 2.5],
  ['c', 54, 87, 3],
  ['c', 38, -81, 3],
  ['c', 51.7, -3.4, 1.5],
  ['c', 55, -1.6, 1.8],
  ['c', 53.5, -1.4, 1.5],
  ['c', -23, 148, 3.5],
  ['c', -32.9, 150.5, 2],
  ['c', 37.5, 112.5, 3.5],
  ['c', 39, 118, 2.5],
  ['c', 23.5, 86, 3],
  ['c', -26, 29, 2.5],
  ['c', 49.8, 73, 3],
  ['c', 50.4, 3.5, 2],
  ['c', 50.9, 13, 2],
  ['c', 41.9, 124, 2.5],
  ['c', 33.5, 130.7, 2],
  ['c', -1, 116, 3.5],
  ['c', 53, -117, 3],
  ['c', 11, -72.5, 2.5],
  ['c', 40.5, -108, 3.5],
  ['c', 38.5, 112, 3],
  ['c', 43, 90, 3],
  ['c', 63, 62, 3],
  ['c', 70, 120, 4],
  ['c', 46, 30, 1.5],
];
export function depOf(r) {
  if (r.dep) return r.dep;
  const la = lat(r),
    lo = lon(r),
    d = {iron: 0, coal: 0, oil: 0};
  for (const [k, a, b, rad] of DEP) {
    const dl = Math.abs(((lo - b + 540) % 360) - 180); // diferença de longitude com volta ao mundo
    if (Math.hypot(la - a, dl * Math.cos((la * Math.PI) / 180)) <= rad) {
      const key = k === 'i' ? 'iron' : k === 'o' ? 'oil' : 'coal';
      d[key] = Math.min(2, d[key] + 1);
    }
  }
  return (r.dep = d);
}
// setores atravessados por rios principais (Natural Earth): atrasam quem chega sem ferrovia e dão terra mais fértil. Só marca; não altera divisas.
let _rs = null;
export function riverSectors(reg, W, H) {
  if (_rs && _rs.reg === reg) return _rs.set;
  const set = new Set();
  for (const a of RIVERS)
    for (let i = 0; i + 3 < a.length; i += 2) {
      const n = Math.max(1, Math.ceil(Math.hypot(a[i + 2] - a[i], a[i + 3] - a[i + 1]) / 2));
      for (let s = 0; s <= n; s++) {
        const x = Math.floor((a[i] + ((a[i + 2] - a[i]) * s) / n) / 4),
          y = Math.floor((a[i + 1] + ((a[i + 3] - a[i + 1]) * s) / n) / 4);
        if (x >= 0 && x < W && y >= 0 && y < H && reg[y * W + x] >= 0) set.add(reg[y * W + x]);
      }
    }
  _rs = {reg, set};
  return set;
}
// setores à beira de lagos grandes (borda do lago): terra mais fértil e com água para abastecer. Só marca; não altera divisas.
let _ls = null;
export function lakeSectors(reg, W, H) {
  if (_ls && _ls.reg === reg) return _ls.set;
  const set = new Set();
  for (const a of LAKES) {
    if (a.length < 40) continue; // só lagos grandes
    for (let i = 0; i < a.length; i += 2) {
      const x = Math.floor(a[i] / 4),
        y = Math.floor(a[i + 1] / 4);
      for (const [dx, dy] of [
        [0, 0],
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const xx = x + dx,
          yy = y + dy;
        if (xx >= 0 && xx < W && yy >= 0 && yy < H && reg[yy * W + xx] >= 0) set.add(reg[yy * W + xx]);
      }
    }
  }
  _ls = {reg, set};
  return set;
}
// recursos extras (além do ouro) de cada construção na economia avançada; usado pelo servidor (econ.js) e pelos botões do cliente
export const BUILD_RES = {
  rail: {iron: 5, wood: 3},
  fort: {iron: 10},
  port: {wood: 6},
  silo: {iron: 12, coal: 6, oil: 8},
  aa: {iron: 8},
  radar: {iron: 6},
  air: {iron: 12, coal: 6, oil: 6},
  fab: {iron: 10, coal: 8},
  uni: {wood: 6},
  farm: {wood: 6},
  mfe: {wood: 8},
  mca: {wood: 8},
  poc: {iron: 6},
  ser: {iron: 3},
};
