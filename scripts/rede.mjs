// Multiplayer de verdade: sobe o servidor local e roda os testes que falam com ele por WebSocket. node scripts/rede.mjs [parte]
import {spawnSync} from 'node:child_process';
import {startServer} from './srv.mjs';

const s = await startServer();
let bad = 0;
try {
  for (const f of process.argv[2] ? [process.argv[2]] : ['rules-net', 'mp', 'mp2', 'mp3', 'ux_ws']) {
    const r = spawnSync('node', ['scripts/' + f + '.mjs', s.url.slice(0, -1)], {encoding: 'utf8', timeout: 120000}),
      out = (r.stdout || '') + (r.stderr || ''),
      falhas = out.split('\n').filter((l) => /✘|FALHOU/.test(l));
    // alguns destes scripts saem com código 0 mesmo com falha: vale o texto
    const ruim = r.status !== 0 || falhas.length > 0;
    if (ruim) bad++;
    console.log(`${ruim ? '✘' : '✔'} ${f}`);
    if (ruim) console.log((falhas.length ? falhas : out.trim().split('\n').slice(-6)).slice(0, 8).join('\n'));
  }
} finally {
  s.stop();
}
process.exit(bad ? 1 : 0);
