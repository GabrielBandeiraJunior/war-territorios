// Verificação automática em UM comando, com saída mínima (só o resumo e o que falhou).
//   npm run check        rápido (~1 min): formato, sintaxe, semmar, lógica, marinha, test:quick, ciclo de vida
//   npm run check:ui     + navegador sem janela: layout, marinha e petróleo (~4 min)
//   npm run check:full   + npm test completo e cenários só-bots (~12 min)
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
const lvl = process.argv[2] || 'fast';
const run = (cmd, args) => spawnSync(cmd, args, {encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 1 << 28});
const files = [
  'public/client.js',
  'public/world.js',
  'public/data.js',
  'src/index.js',
  'src/game.js',
  'src/econ.js',
  'src/navy.js',
  ...fs
    .readdirSync('public')
    .filter((f) => f.endsWith('.js'))
    .map((f) => 'public/' + f),
  ...fs
    .readdirSync('local')
    .filter((f) => f.endsWith('.mjs'))
    .map((f) => 'local/' + f),
];
const syntax = () => {
  for (const f of new Set(files)) {
    if (!fs.existsSync(f)) continue;
    const r = run('node', ['--check', f]);
    if (r.status) return {status: 1, stdout: '', stderr: f + '\n' + r.stderr};
  }
  return {status: 0, stdout: '', stderr: ''};
};
const S = [
  ['formatação', () => run('npx', ['prettier', '--check', 'public/*.js', 'local/*.mjs', 'src/*.js', 'scripts/*.mjs'])],
  ['sintaxe', syntax],
  ['países sem mar', () => run('node', ['scripts/semmar.mjs'])],
  ['lógica', () => run('node', ['scripts/logic.mjs'])],
  ['guerra', () => run('node', ['scripts/war.mjs'])],
  ['batalhas até 10 s', () => run('node', ['scripts/battle.mjs'])],
  ['marinha e petróleo', () => run('node', ['scripts/navy.mjs'])],
  ['movimento de tropas', () => run('node', ['scripts/move.mjs'])],
  ['testes rápidos', () => run('node', ['scripts/test.mjs', '--quick'])],
  ['ciclo de vida do servidor', () => run('node', ['scripts/lifecycle.mjs'])],
];
if (lvl === 'ui' || lvl === 'full') S.push(['navegador (layout, marinha, petróleo)', () => run('node', ['scripts/e2e.mjs'])]);
if (lvl === 'full') S.push(['testes completos', () => run('node', ['scripts/test.mjs'])], ['cenários só-bots', () => run('node', ['scripts/scen.mjs'])]);
let bad = 0;
const t0 = Date.now();
for (const [nome, fn] of S) {
  const t = Date.now(),
    r = fn(),
    s = Math.round((Date.now() - t) / 1000);
  if (r.status === 0) console.log(`✔ ${nome} (${s}s)`);
  else {
    bad++;
    console.log(`✘ ${nome} (${s}s)`);
    const txt = ((r.stdout || '') + (r.stderr || '')).split('\n').filter((l) => /✘|FALHOU|Error|erro|warn|falh|×/.test(l) || false);
    const all = ((r.stdout || '') + (r.stderr || '')).trim().split('\n');
    console.log(
      (txt.length ? txt : all.slice(-15))
        .slice(0, 25)
        .map((l) => '    ' + l)
        .join('\n'),
    );
  }
}
console.log(`\n${bad ? '✘ ' + bad + ' etapa(s) com falha' : '✔ tudo certo'} — ${Math.round((Date.now() - t0) / 1000)}s`);
process.exit(bad ? 1 : 0);
