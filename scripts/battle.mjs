// batalhas: nenhuma passa de 10 s, com qualquer quantidade de tropas, e o resultado continua coerente com as forças
import {Game} from '../src/game.js';
let bad = 0;
const t = (n, c, x = '') => {
  if (!c) bad++;
  if (!c || process.argv.includes('-v')) console.log(c ? '✔' : '✘', n, x);
};
const g = new Game(3, {bots: false, goal: 100}, {emit() {}, elim() {}});
g.start();
let a, b;
for (const r of g.regions) {
  const j = r.adj.find((i) => g.regions[i].nat !== r.nat && !g.nations[g.regions[i].nat].neutral && g.nations[g.regions[i].nat].secs.length > 2);
  if (j !== undefined && !g.nations[r.nat].neutral) {
    a = r;
    b = g.regions[j];
    break;
  }
}
const A = a.nat,
  D = b.nat;
// luta de n contra d; feed: reforço do defensor por passo
function fight(n, d, {dt = 0.25, feed = 0, more = 0, fort = false} = {}) {
  if (b.nat !== D) g.setOwner(b, D);
  Object.assign(b, {armies: d, sg: null, fort, occ: 0, rebel: false, rarm: 0, rev: 0, dam: 0, acc: 0});
  a.armies = n + 1;
  g.battles = [];
  g.sendTroops(a, b, 1, n);
  const t0 = g.gt;
  let mid = 0;
  while (g.battles.length && g.gt - t0 < 60) {
    b.acc = 0;
    g.step(typeof dt === 'function' ? dt() : dt);
    if (feed && g.battles.length) b.armies += feed;
    if (more && g.battles.length) {
      a.armies = more + 1;
      g.sendTroops(a, b, 1, more);
    }
    if (!mid && g.gt - t0 >= 5) mid = g.battles.length ? g.battles[0].n : -1;
  }
  return {s: g.gt - t0, win: b.nat === A, mid, att: b.nat === A ? b.armies : 0};
}
for (const [n, d] of [
  [5, 5],
  [50, 50],
  [100, 100],
  [500, 500],
  [3000, 3000],
  [100000, 100000],
  [1e6, 1e6],
  [1e6, 10],
  [10, 1e6],
  [400, 1200],
  [1200, 400],
])
  for (const fort of [false, true]) {
    const f = fight(n, d, {fort});
    t(`${n} x ${d}${fort ? ' com fortaleza' : ''}: até 10 s`, f.s <= 10 + 1e-6, f.s.toFixed(2) + ' s');
  }
t(
  'passos irregulares: até 10 s',
  [1, 2, 3, 4].every(() => fight(5000, 5000, {dt: () => 0.02 + Math.random() * 0.23}).s <= 10 + 1e-6),
);
t('defensor reforçado sem parar: até 10 s', fight(5000, 5000, {feed: 300}).s <= 10 + 1e-6);
t('atacante reforçado sem parar: até 10 s', fight(5000, 5000, {more: 300}).s <= 10 + 1e-6);
{
  const f = fight(20000, 20000);
  t('batalha grande vai se desgastando (não resolve tudo no último instante)', f.mid > 2000 && f.mid < 18000, f.mid);
}
const rate = (n, d, N = 40) => {
  let w = 0;
  for (let i = 0; i < N; i++) w += fight(n, d).win;
  return w / N;
};
t('com o dobro de tropas o atacante vence', rate(4000, 2000) > 0.95);
t('com metade das tropas o atacante perde', rate(2000, 4000) < 0.05);
{
  // o ritmo não muda as chances: compara as perdas do vencedor com a luta rodada por rodada, sem limite
  const N = 400;
  let x = 0,
    y = 0;
  for (let i = 0; i < N; i++) {
    x += fight(1500, 1000).att;
    if (b.nat !== D) g.setOwner(b, D);
    Object.assign(b, {armies: 1000, sg: null, fort: false});
    const bt = {from: a.id, to: b.id, n: 1500, nat: A, timer: 0};
    while (bt.n > 0 && b.nat === D) g.resolveRound(bt);
    y += b.nat === A ? b.armies : 0;
  }
  t('perdas do vencedor iguais às do ritmo normal (±10%)', Math.abs(x - y) / Math.max(1, y) < 0.1, (x / N).toFixed(0) + ' x ' + (y / N).toFixed(0));
}
console.log(bad ? bad + ' falha(s)' : 'batalhas ok');
process.exit(bad ? 1 : 0);
