// Ajusta public/terrain.js com polígonos reais de desertos e tundra (Natural Earth 50m geography_regions, domínio público).
// A elevação (montanhas) continua a de antes; só planície/floresta viram deserto/tundra dentro dos polígonos.
// Uso: node scripts/patch-terrain.mjs <ne_50m_geography_regions_polys.geojson>
import fs from 'node:fs';
import {terrainGrid} from '../public/terrain.js';
const W = 720,
  H = 348;
const G = Uint8Array.from(terrainGrid());
const j = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const inRing = (x, y, r) => {
  let c = false;
  for (let i = 0, k = r.length - 1; i < r.length; k = i++) if (r[i][1] > y !== r[k][1] > y && x < ((r[k][0] - r[i][0]) * (y - r[i][1])) / (r[k][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
};
let nd = 0,
  nt = 0;
for (const f of j.features) {
  const cl = f.properties.FEATURECLA,
    to = cl === 'Desert' ? 3 : cl === 'Tundra' ? 4 : 0;
  if (!to) continue;
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const poly of polys) {
    let x0 = 1e9,
      x1 = -1e9,
      y0 = 1e9,
      y1 = -1e9;
    for (const [lo, la] of poly[0]) {
      x0 = Math.min(x0, lo);
      x1 = Math.max(x1, lo);
      y0 = Math.min(y0, la);
      y1 = Math.max(y1, la);
    }
    for (let cy = Math.max(0, Math.floor((84 - y1) * 2)); cy <= Math.min(H - 1, Math.ceil((84 - y0) * 2)); cy++)
      for (let cx = Math.max(0, Math.floor((x0 + 180) * 2)); cx <= Math.min(W - 1, Math.ceil((x1 + 180) * 2)); cx++) {
        const i = cy * W + cx;
        if (G[i] > 1) continue; // montanha, deserto e tundra já definidos ficam
        const lo = cx * 0.5 - 180 + 0.25,
          la = 84 - cy * 0.5 - 0.25;
        if (!inRing(lo, la, poly[0]) || poly.slice(1).some((h) => inRing(lo, la, h))) continue;
        G[i] = to;
        to === 3 ? nd++ : nt++;
      }
  }
}
// florestas reais: máscara 0,5° gerada do mapa MODIS de cobertura do solo (NASA, MCD12C1, domínio público; classes de floresta
// do IGBP, célula é floresta se ≥40% da terra dela é floresta). Uso: node scripts/patch-terrain.mjs <regioes.geojson> [forest.bin]
// Só planície vira floresta (montanha, deserto e tundra ficam).
let nf = 0;
if (process.argv[3]) {
  const M = fs.readFileSync(process.argv[3]);
  for (let i = 0; i < G.length; i++)
    if (M[i] === 1 && G[i] === 0) {
      G[i] = 1;
      nf++;
    }
}
console.log('novas células de floresta', nf);
const out = [];
for (let p = 0; p < G.length;) {
  let n = 1;
  while (p + n < G.length && G[p + n] === G[p] && n < 255) n++;
  out.push(n, G[p]);
  p += n;
}
const src = fs
  .readFileSync(new URL('../public/terrain.js', import.meta.url), 'utf8')
  .replace(/\r\n/g, '\n')
  .split('\n');
src[0] =
  '// Gerado por scripts/bake-terrain.mjs (elevação real: tiles terrarium/Mapzen) e ajustado por scripts/patch-terrain.mjs (desertos e tundra reais: Natural Earth). Não editar à mão.';
src[2] = "const B64='" + Buffer.from(out).toString('base64') + "';";
fs.writeFileSync(new URL('../public/terrain.js', import.meta.url), src.join('\r\n'));
const cnt = [0, 0, 0, 0, 0];
for (const v of G) cnt[v]++;
console.log('novas células deserto', nd, 'tundra', nt, '| totais', cnt.join(' '));
