import {Game} from '../src/game.js';
const reasons = {};
for (const seed of [1, 2, 3, 4]) {
  const g = new Game(seed, {bots: true, eco: true, goal: 40}, {emit: () => {}, elim: () => {}});
  g.start();
  for (let i = 0; i < 4 * 60 * 12; i++) {
    g.step(0.25);
    if (i % 240 === 0)
      for (const n of g.nations)
        if (n && !n.neutral && n.alive) {
          n.gold += 200;
        }
  }
  for (const n of g.nations) {
    if (!n || n.neutral || !n.alive) continue;
    n.gold = 1e5;
    n.iron = n.coal = n.wood = n.oil = 2000;
    for (const r of n.secs) {
      if (r.rail) continue;
      const why = r.rebel
        ? 'rebel'
        : g.ban.has('rail')
          ? 'ban'
          : r.q.some((x) => x.k === 'b' && x.b === 'rail')
            ? 'rail ja na fila'
            : r.q.filter((x) => x.k === 'b').length >= 6
              ? 'fila>=6 builds'
              : null;
      const ok = g.build(r, 'rail');
      if (!ok) {
        const k = (why || '??') + ' | ' + n.name;
        reasons[k] = (reasons[k] || 0) + 1;
        if (why === 'rail ja na fila' || why === 'fila>=6 builds') {
          const h = r.q[0];
          reasons['head ' + JSON.stringify({k: h.k, d: h.d, t0: h.t0, gt: +g.gt.toFixed(0)})] =
            (reasons['head ' + JSON.stringify({k: h.k, d: h.d, t0: h.t0, gt: +g.gt.toFixed(0)})] || 0) + 1;
        }
      }
    }
  }
}
console.log(reasons);
