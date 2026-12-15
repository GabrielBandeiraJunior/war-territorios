import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const here = import.meta.dirname,
  dist = process.env.WAR_DIST ? path.resolve(process.env.WAR_DIST) : path.join(here, 'dist');
const cands = [
  process.env.ISCC,
  path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Inno Setup 6', 'ISCC.exe'),
  'C:/Program Files (x86)/Inno Setup 6/ISCC.exe',
  'C:/Program Files/Inno Setup 6/ISCC.exe',
].filter(Boolean);
const iscc = cands.find((p) => fs.existsSync(p));
if (!iscc) {
  console.error('Inno Setup não encontrado. Instale com: winget install JRSoftware.InnoSetup');
  process.exit(1);
}
const v = process.argv[2] || '1.0.0';
execFileSync(iscc, ['/Qp', '/DVersao=' + v, '/DDist=' + dist, 'installer.iss'], {stdio: 'inherit', cwd: here});
console.log('OK', path.join(dist, 'WAR-Instalador.exe'), (fs.statSync(path.join(dist, 'WAR-Instalador.exe')).size / 1048576).toFixed(0) + ' MB');
