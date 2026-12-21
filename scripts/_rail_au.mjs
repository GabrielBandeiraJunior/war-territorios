import {Game} from '../src/game.js';
const ev = [];
const g = new Game(5, {bots: false, eco: true, goal: 40}, {emit: (n, m) => ev.push(m), elim: () => {}});
g.start();
const au = g.nations.findIndex((n) => n && n.name === 'Austrália');
console.log('AU nat', au, g.nations[au] && g.nations[au].secs.length);
const n = g.nations[au];
n.gold = 5000;
n.iron = 500;
n.wood = 500;
n.coal = 500;
n.oil = 500;
let fail = 0;
for (const r of n.secs) {
  const before = {rail: r.rail, q: r.q.length, rebel: r.rebel};
  const ok = g.build(r, 'rail');
  if (!ok) {
    fail++;
    console.log('FALHOU', r.id, r.name, before, 'neutral', n.neutral, 'ban', g.ban.has('rail'), 'qlen', r.q.length);
  }
}
console.log('falhas', fail, 'de', n.secs.length);
// avança e confere conclusão
for (let i = 0; i < 400; i++) g.step(0.25);
console.log('com trilho depois de 100s:', n.secs.filter((r) => r.rail).length);
