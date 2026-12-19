// Gera public/cities.js a partir do Natural Earth "populated places" (domínio público, naturalearthdata.com).
// Uso: node scripts/bake-cities.mjs <ne_10m_populated_places_simple.geojson>
import fs from 'node:fs';
const j = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const out = [];
for (const f of j.features) {
  const p = f.properties,
    pop = p.pop_max || 0;
  if (pop < 150000) continue;
  out.push([Math.round(p.longitude * 10), Math.round(p.latitude * 10), Math.round(pop / 1000)]);
}
out.sort((a, b) => b[2] - a[2]);
fs.writeFileSync(
  new URL('../public/cities.js', import.meta.url),
  '// Cidades com 150 mil+ habitantes (Natural Earth, domínio público): [longitude*10, latitude*10, população em milhares (atual)]. Gerado por scripts/bake-cities.mjs; não editar.\r\nexport const CITIES=' +
    JSON.stringify(out.flat()) +
    ';\r\n',
);
console.log(out.length, 'cidades');
