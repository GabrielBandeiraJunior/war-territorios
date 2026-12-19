// Gera public/waters.js a partir do Natural Earth (domínio público): lagos e rios principais em coordenadas da grade do jogo.
// Uso: node scripts/bake-waters.mjs <lakes.geojson> <rivers.geojson>
import fs from 'node:fs';
const lakes = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')),
  rivers = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const q = (lon, lat) => [Math.round((lon + 180) * 4), Math.round((84 - lat) * 4)]; // 0,25 célula
const simp = (pts) => {
  const o = [];
  for (const p of pts.map(([lo, la]) => q(lo, la))) {
    const l = o[o.length - 1];
    if (!l || l[0] !== p[0] || l[1] !== p[1]) o.push(p);
  }
  return o;
};
const L = [],
  Rv = [];
for (const f of lakes.features) {
  const p = f.properties;
  if ((p.scalerank ?? 9) > 3) continue;
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const poly of polys) {
    const s = simp(poly[0]);
    if (s.length >= 4) L.push(s.flat());
  }
}
for (const f of rivers.features) {
  const p = f.properties;
  if ((p.scalerank ?? 9) > 5) continue;
  const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const ln of lines) {
    const s = simp(ln);
    if (s.length >= 2) Rv.push(s.flat());
  }
}
fs.writeFileSync(
  new URL('../public/waters.js', import.meta.url),
  '// Lagos e rios principais (Natural Earth, domínio público) em 1/4 de célula da grade (x=(lon+180)*4, y=(84-lat)*4). Gerado por scripts/bake-waters.mjs; não editar.\r\nexport const LAKES=' +
    JSON.stringify(L) +
    ';\r\nexport const RIVERS=' +
    JSON.stringify(Rv) +
    ';\r\n',
);
console.log(L.length, 'lagos', Rv.length, 'rios');
