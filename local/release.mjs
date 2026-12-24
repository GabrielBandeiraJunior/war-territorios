// Publica uma nova versão no GitHub: gera o .exe, zipa e cria a Release (que vira o "último" download).
// Uso:  npm run release            (próxima versão patch: v1.0.1, v1.0.2...)
//       npm run release -- 1.2.0   (versão específica)
//       npm run release -- 1.2.0 "o que mudou"
import {execSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {stale} from './procs.mjs';
const here = import.meta.dirname,
  dist = process.env.WAR_DIST ? path.resolve(process.env.WAR_DIST) : path.join(here, 'dist'),
  sh = (c, o = {}) => execSync(c, {stdio: 'inherit', cwd: here, ...o});
const out = (c) => execSync(c, {cwd: here, encoding: 'utf8'}).trim();
const tags = out('gh release list --limit 100 --json tagName -q ".[].tagName"').split(/\s+/).filter(Boolean);
// versão semântica MAJOR.MINOR.PATCH (veja VERSIONING.md). argv[2]: 'major' | 'minor' | 'patch' (ou vazio = patch) | versão explícita, ex. 2.0.0
let v = process.argv[2];
if (!v || /^(major|minor|patch)$/.test(v)) {
  const bump = v || 'patch',
    last = tags
      .map((t) => t.replace(/^v/, '').split('.').map(Number))
      .filter((a) => a.length === 3)
      .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])
      .pop() || [1, 0, -1];
  v = bump === 'major' ? `${last[0] + 1}.0.0` : bump === 'minor' ? `${last[0]}.${last[1] + 1}.0` : `${last[0]}.${last[1]}.${last[2] + 1}`;
}
v = v.replace(/^v/, '');
const tag = 'v' + v;
if (tags.includes(tag)) {
  console.error('A versão ' + tag + ' já existe.');
  process.exit(1);
}
const notes = process.argv[3] || 'Nova versão do servidor local do WAR. Dê dois cliques em WAR-Servidor.exe e leia o LEIA-ME.txt.';
sh('node build.mjs', {env: {...process.env, WAR_VERSION: v}});
sh('node installer.mjs ' + v);
const zip = path.join(here, 'WAR-Servidor.zip');
fs.rmSync(zip, {force: true});
sh(`powershell -NoProfile -Command "Compress-Archive -Force -Path '${dist.replace(/\\/g, '/')}/WAR-Servidor.exe','LEIA-ME.txt' -DestinationPath 'WAR-Servidor.zip'"`);
const head = out('git rev-parse --short HEAD');
fs.writeFileSync(
  path.join(dist, 'notes.md'),
  notes +
    '\n\nCommit: `' +
    head +
    '`\n\n**Como usar:** baixe e execute `WAR-Instalador.exe` (instala tudo sozinho, inclusive o Radmin VPN). Amigos entram pelo Radmin VPN em `http://IP:PORTA`. O `.zip` é a versão portátil, sem instalação.\n\nPartidas salvas: formato 1\n', // versoes.mjs procura esta última linha: não tire
);
sh(
  `gh release create ${tag} "${path.join(dist, 'WAR-Instalador.exe')}" "${zip}" "${path.join(dist, 'WAR-Servidor.exe')}" --title "WAR ${tag}" --notes-file "${path.join(dist, 'notes.md')}" --latest`,
);
console.log('\nPublicado: ' + tag);
stale(dist); // não deixa servidor de teste aberto depois do release
