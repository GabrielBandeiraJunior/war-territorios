// grava a versão do build (usada para avisar clientes desatualizados) e a versão do jogo mostrada no site. Rodado por `npm run deploy`.
import {writeFileSync, readFileSync} from 'node:fs';
const f = new URL('../public/build.js', import.meta.url);
let ver = process.env.WAR_SITE_VERSION || '';
if (!ver) {
  try {
    ver = (readFileSync(f, 'utf8').match(/VER='([^']*)'/) || [])[1] || '';
  } catch {}
}
writeFileSync(f, `export const BUILD='${Date.now().toString(36)}';\nexport const VER='${ver}';\n`);
