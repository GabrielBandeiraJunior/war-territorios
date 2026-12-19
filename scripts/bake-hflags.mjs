// Baixa as bandeiras históricas (Wikimedia Commons, domínio público ou licença livre) listadas em scripts/hflags.json,
// converte para WebP 80x60 e grava public/hflags.js + FLAGS-FONTES.md. Uso: node scripts/bake-hflags.mjs [pasta-de-cache]
// hflags.json: {"nap": {"Nome da nação no jogo": "Arquivo no Commons.svg"}, "ww1": {...}, "ww2": {...}}
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const sharp = createRequire(import.meta.url)('../local/node_modules/sharp');
const root = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const cache = process.argv[2] || path.join(root, 'scripts', 'ui-out', 'hflags-cache');
fs.mkdirSync(cache, {recursive: true});
const map = JSON.parse(fs.readFileSync(path.join(root, 'scripts', 'hflags.json'), 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(file) {
  const f = path.join(cache, file.replace(/[^\w.-]/g, '_') + '.png');
  if (fs.existsSync(f)) return fs.readFileSync(f);
  const url = 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(file.replace(/ /g, '_')) + '?width=320';
  for (let a = 0; a < 6; a++) {
    await sleep(2500 + a * 4000);
    const r = await fetch(url, {redirect: 'follow', headers: {'user-agent': 'war-flag-bake/1.0'}});
    if (r.ok && /image/.test(r.headers.get('content-type') || '')) {
      const b = Buffer.from(await r.arrayBuffer());
      fs.writeFileSync(f, b);
      return b;
    }
    if (r.status === 404) return null;
  }
  return null;
}
const out = {},
  src = [],
  miss = [];
for (const [sc, m] of Object.entries(map)) {
  out[sc] = {};
  for (const [nat, file] of Object.entries(m)) {
    const b = await get(file);
    if (!b) {
      miss.push(`${sc}: ${nat} (${file})`);
      continue;
    }
    const w = await sharp(b).resize(80, 60, {fit: 'fill'}).webp({quality: 82}).toBuffer();
    out[sc][nat] = w.toString('base64');
    src.push(`- ${sc} · ${nat}: https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, '_'))}`);
  }
}
fs.writeFileSync(path.join(root, 'public', 'hflags.js'), '// Bandeiras da época de cada cenário (WebP 80x60 em base64, Wikimedia Commons). Gerado por scripts/bake-hflags.mjs; não editar.\r\nexport const HFLAGS=' + JSON.stringify(out) + ';\r\n');
fs.writeFileSync(path.join(root, 'FLAGS-FONTES.md'), '# Bandeiras históricas: fontes (Wikimedia Commons)\n\nCada arquivo está em domínio público ou sob licença livre; confira a página de cada um.\n\n' + src.join('\n') + '\n');
console.log('ok', src.length, 'bandeiras');
if (miss.length) console.log('FALTARAM:\n' + miss.join('\n'));
