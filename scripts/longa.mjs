// Partida longa com a regra de guerra: os bots precisam continuar atacando (já pararam uma vez, aos 144 min).
// node scripts/longa.mjs [minutosDeJogo=100]
import {Game} from '../src/game.js';

const MIN = +process.argv[2] || 100;
let seed = 5;
Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const g = new Game(5, {bots: true, goal: 100, wl: 4, eco: true, warRule: true, diff: 'easy'}, {emit() {}, elim() {}});
g.start();
const who = new Set(),
  conquer = g.conquer.bind(g);
g.conquer = (b, r) => {
  if (!r.rebel && g.time0) who.add(b.nat);
  return conquer(b, r);
};
let bad = 0;
while (g.gt < MIN * 60 && !g.over) {
  g.time0 = g.gt > (MIN - 25) * 60;
  g.step(0.5);
}
const vivos = g.nations.filter((n) => n && n.alive && !n.neutral),
  ativos = vivos.filter((n) => who.has(n.id)).length,
  pct = Math.round((100 * ativos) / vivos.length);
const t = (name, cond, extra) => {
  if (!cond) bad++;
  console.log(`${cond ? '✔' : '✘ FALHOU:'} ${name} ${extra ?? ''}`);
};
t('bots continuam atacando nos últimos 25 min (mínimo 60%)', pct >= 60 || g.over, `${ativos}/${vivos.length} = ${pct}%`);
t(
  'exércitos são números válidos',
  g.regions.every((r) => Number.isFinite(r.armies) && r.armies >= 0),
);
t(
  'nenhuma guerra com país eliminado',
  [...g.wars].every((k) => g.nations[Math.floor(k / 1000)].alive && g.nations[k % 1000].alive),
);
const d = JSON.stringify(g.dump()),
  h = new Game(5, g.settings, {emit() {}, elim() {}});
h.load(JSON.parse(d));
for (let i = 0; i < 100; i++) h.step(0.5);
t('partida longa salva e retomada continua', h.gt > g.gt, Math.round(d.length / 1024) + ' KB');
process.exit(bad ? 1 : 0);
