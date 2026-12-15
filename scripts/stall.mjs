import {Game} from '../src/game.js';
for (const [s, diff] of [
  [1, 'med'],
  [2, 'hard'],
  [3, 'easy'],
]) {
  const g = new Game(s * 7, {bots: true, goal: 60, diff}, {emit() {}, elim() {}});
  g.start();
  let ch = 0,
    last = null;
  const own = () => g.regions.map((r) => r.nat).join();
  for (let t = 0; t < 7200; t += 0.5) {
    g.step(0.5);
    if (t % 600 === 0 && t) {
      const sh = g.nations
        .filter((n) => n && n.alive)
        .map((n) => n.share)
        .sort((a, b) => b - a);
      const o = g.regions.reduce((a, r, i) => a + (last && last[i] !== r.nat ? 1 : 0), 0);
      console.log(`${s}/${diff} ${t / 60}min líder ${(sh[0] * 100).toFixed(1)}% 2º ${(sh[1] * 100).toFixed(1)}% vivos ${sh.length} setores trocados nos últimos 10min: ${o}`);
      last = g.regions.map((r) => r.nat);
    }
  }
}
