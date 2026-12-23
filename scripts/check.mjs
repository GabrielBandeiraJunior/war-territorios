// Verificação automática em UM comando, com saída mínima (só o resumo e o que falhou).
//   npm run check        rápido (~2 min): formato, sintaxe, semmar, lógica, guerra, marinha, ordens, regras, ciclo de vida
//   npm run check:ui     + navegador sem janela: layout, marinha, petróleo e todos os botões (~6 min)
//   npm run check:full   + npm test, cenários, erros de jogador, fuzz, modos, partida longa e multiplayer (~30 min)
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
  ['ordens do servidor e rotas', () => run('node', ['scripts/orders.mjs'])],
  ['regras do jogo', () => run('node', ['scripts/rules.mjs'])],
  ['névoa, limite de tempo e erros', () => run('node', ['scripts/itens.mjs'])],
  ['ciclo de vida do servidor', () => run('node', ['scripts/lifecycle.mjs'])],
];
if (lvl === 'ui' || lvl === 'full')
  S.push(
    ['navegador (layout, marinha, petróleo)', () => run('node', ['scripts/e2e.mjs'])],
    ['todos os botões (PC e celular)', () => run('node', ['scripts/botoes.mjs'])],
    ['recursos novos na tela', () => run('node', ['scripts/itens-ui.mjs'])],
  );
if (lvl === 'full')
  S.push(
    ['testes completos', () => run('node', ['scripts/test.mjs'])],
    ['cenários só-bots', () => run('node', ['scripts/scen.mjs'])],
    ['ações de jogadores (erros comuns)', () => run('node', ['scripts/ux.mjs'])],
    ['ordens aleatórias e hostis', () => run('node', ['scripts/fuzz.mjs', '3', '12'])],
    ['modos de sala', () => run('node', ['scripts/modes.mjs'])],
    ['partida longa com guerra', () => run('node', ['scripts/longa.mjs'])],
    ['multiplayer pela rede', () => run('node', ['scripts/rede.mjs'])],
  );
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
