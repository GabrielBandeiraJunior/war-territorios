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
  [45, 72, 55, 145, 1.35], // Sibéria e Ásia Central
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
  [36, 46, 80, 118, 0.2], // Taklamakan/Gobi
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
export function climate(r) {
  const la = lat(r),
    lo = lon(r),
    al = Math.abs(la);
  let tm = 27.5 - 0.0085 * al * al; // média anual (°C)
  if (r.ter === 2) tm -= 6;
  if (inBox(la, lo, 28, 40, 78, 104)) tm -= 8; // Planalto Tibetano
  let k = r.coastal ? 0.8 : 1.15;
  for (const [a, b, c, d, f] of contBoxes) if (inBox(la, lo, a, b, c, d)) k *= f;
  for (const [a, b, c, d, f] of marBoxes) if (inBox(la, lo, a, b, c, d)) k *= f;
  const amp = Math.pow(al / 90, 1.25) * 24 * k; // meia-amplitude anual (°C)
  let wet = r.ter === 3 ? 0.15 : r.ter === 4 ? 0.5 : al < 10 ? 1.3 : al < 25 ? 0.9 : 0.8;
  for (const [a, b, c, d, f] of dryBoxes) if (inBox(la, lo, a, b, c, d)) wet = Math.min(wet, f);
  for (const [a, b, c, d, f] of wetBoxes) if (inBox(la, lo, a, b, c, d)) wet = Math.max(wet, f);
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
