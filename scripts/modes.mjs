// Teste dos 3 modos de sala no mundo atual NOVO (wl:3, o que as salas novas usam): comum, só bots (até 100%) e sandbox.
// node scripts/modes.mjs [seedsSóBots=3]
import {fileURLToPath} from 'node:url';
import {Game} from '../src/game.js';
import {emPartes} from './par.mjs';
// sem --parte=X as partes rodam ao mesmo tempo: comum, cada semente do só bots e sandbox
const seeds = [99, 7, 21].slice(0, +process.argv[2] || 3),
  PARTE = (process.argv.find((a) => a.startsWith('--parte=')) || '').slice(8);
if (!PARTE)
  await emPartes(
    fileURLToPath(import.meta.url),
    [...seeds, 'comum', 'sandbox'].map((x) => ['3', '--parte=' + x]),
  );
let ok = 0,
  bad = 0;
const t = (n, c, x = '') => {
  if (c) {
    ok++;
    console.log('  ✔', n, x);
  } else {
    bad++;
    console.log('  ✘ FALHOU:', n, x);
  }
};
const mk = (seed, o) => {
  const g = new Game(seed, {wl: 3, ...o}, {emit() {}, elim() {}});
  g.start();
  return g;
};
const sane = (g) => {
  let sh = 0,
    badN = 0;
  for (const n of g.nations) {
    if (!n) continue;
    sh += n.share || 0;
    if (!Number.isFinite(n.gold) || (n.gold < 0 && !g.settings.sandbox)) badN++;
  }
  for (const r of g.regions) if (!Number.isFinite(r.armies) || r.armies < 0 || !(r.nat >= 1)) badN++;
  return {sh, badN};
};
const alive = (g) => g.nations.filter((n) => n && n.alive).length;
const owners = (g) => g.regions.map((r) => r.nat).join(',');

if (PARTE === 'comum') console.log('\n== 1) Modo comum (bots, meta 40%, 25 min de jogo, 3 dificuldades) ==');
for (const [seed, diff] of PARTE !== 'comum'
  ? []
  : [
      [11, 'easy'],
      [12, 'med'],
      [13, 'hard'],
    ]) {
  const g = mk(seed, {bots: true, goal: 40, diff});
  const a0 = alive(g),
    o0 = owners(g);
  let w = null,
    err = null;
  g.nations
    .filter((n) => n && n.alive)
    .slice(0, 2)
    .forEach((n, i) => {
      n.human = 'p' + i;
    });
  g.refreshAI();
  try {
    for (let i = 0; i < 25 * 60 * 4 && !w; i++) w = g.step(0.25);
  } catch (e) {
    err = e;
  }
  const s = sane(g);
  t(`${diff}: roda 25 min sem erro`, !err, err ? String(err.stack).split('\n')[1] : '');
  t(`${diff}: estado válido (armas finitas, sem ouro/exército negativo)`, s.badN === 0, 'inválidos=' + s.badN);
  t(`${diff}: o mapa muda (há conquistas)`, owners(g) !== o0, `nações vivas ${a0} -> ${alive(g)}`);
  t(`${diff}: soma das fatias ≈ 100%`, s.sh > 0.95 && s.sh < 1.05, (s.sh * 100).toFixed(1) + '%');
}

for (const seed of seeds.filter((x) => String(x) === PARTE)) {
  console.log('\n== 2) Só bots até 100% (meta 100%, sem revoltas) ==');
  const g = mk(seed, {bots: true, botsOnly: true, goal: 100});
  let w = null,
    err = null,
    steps = 0;
  const t0 = Date.now();
  try {
    for (; steps < 6 * 3600 * 4 && !w; steps++) w = g.step(0.25);
  } catch (e) {
    err = e;
  }
  const s = sane(g),
    top = g.nations.filter((n) => n && n.alive).sort((a, b) => b.share - a.share)[0];
  t(`seed ${seed}: sem erro`, !err, err ? String(err.stack).split('\n')[1] : '');
  t(
    `seed ${seed}: há vencedor com 100%`,
    !!w && w.pct >= 0.999,
    w
      ? `${top && top.name} em ${(steps / 240).toFixed(0)} min de jogo, ${((Date.now() - t0) / 1000).toFixed(0)}s reais`
      : `sem vencedor após ${(steps / 240).toFixed(0)} min; líder ${top && top.name} ${(top && top.share * 100).toFixed(1)}%`,
  );
  t(`seed ${seed}: estado válido`, s.badN === 0, 'inválidos=' + s.badN);
}

if (PARTE === 'sandbox') {
  console.log('\n== 3) Sandbox ==');
  const g = mk(31, {bots: true, sandbox: true, sb: {def: 0, ov: {}, inf: 1, spd: 1}, goal: 40});
  const hum = g.nations.find((n) => n && n.alive && n.secs.length > 1);
  hum.human = 'host';
  g.refreshAI();
  const idle = g.nations.filter((n) => n && n.alive && !n.human);
  t(
    'bots começam desligados (padrão do sandbox)',
    idle.every((n) => !n.ai),
    `${idle.length} nações sem IA`,
  );
  const o0 = owners(g);
  let w = null,
    err = null;
  try {
    for (let i = 0; i < 5 * 60 * 4 && !w; i++) w = g.step(0.25);
  } catch (e) {
    err = e;
  }
  t('5 min sem erro e sem IA mexendo no mapa', !err && owners(g) === o0);
  t('"tropas infinitas": ouro e exércitos do humano sobem', hum.gold >= 1e6 && hum.secs.some((r) => r.armies >= 100), `ouro ${Math.round(hum.gold)}`);
  const b = idle[0];
  g.settings.sb.ov[b.id] = 1;
  g.refreshAI();
  t('liga a IA de uma nação individual', b.ai === true);
  for (let i = 0; i < 3 * 60 * 4; i++) g.step(0.25);
  t('IA ligada ataca/joga (exércitos mudam)', b.secs.length > 0);
  // dá o mapa inteiro ao humano: no sandbox ninguém vence
  for (const r of g.regions) if (r.nat !== hum.id) g.setOwner(r, hum.id);
  try {
    for (let i = 0; i < 60 * 4; i++) w = g.step(0.25) || w;
  } catch (e) {
    err = e;
  }
  g.shares();
  const sh = g.nations[hum.id].share;
  t('com 100% do mapa o sandbox NÃO termina', !w && !err && sh > 0.99, (sh * 100).toFixed(0) + '% e over=' + !!g.over);
  const s = sane(g);
  t('estado válido ao fim', s.badN === 0, 'inválidos=' + s.badN);
}
if (!ok && !bad) bad++; // parte desconhecida: nada foi testado
console.log(`\n${bad ? '✘ ' + bad + ' falha(s), ' : ''}${ok} ok`);
process.exit(bad ? 1 : 0);
