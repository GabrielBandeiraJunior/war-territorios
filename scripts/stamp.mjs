// grava a versão do build (usada para avisar clientes desatualizados). Rodado por `npm run deploy`.
import {writeFileSync} from 'node:fs';
writeFileSync(new URL('../public/build.js',import.meta.url),`export const BUILD='${Date.now().toString(36)}';\n`);
