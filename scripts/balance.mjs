// Teste de equilíbrio: partidas só com bots (sem humano) numa dificuldade, medindo ritmo, concentração e eficiência dos ataques.
//   node scripts/balance.mjs <easy|med|hard> [sementes=4] [minutosDeJogo=30] [mapa: atual|1914|1938|1803]
import {Game} from '../src/game.js';
const diff = process.argv[2] || 'med',
  N = +process.argv[3] || 4,
  MIN = +process.argv[4] || 30,
  MAP = process.argv[5] || 'atual';
const SC = {atual: ['', 4], 1914: ['ww1', 4], 1938: ['ww2', 4], 1803: ['nap', 4]}[MAP] || ['', 4];
const out = [];
for (let k = 0; k < N; k++) {
  const g = new Game(
    11 + k * 17,
    {wl: SC[1], sc: SC[0], bots: true, botsOnly: false, goal: 100, diff, eco: true, warRule: !process.argv.includes('semguerra')},
    {emit() {}, elim() {}},
  );
  const B = []; // batalhas terminadas
  const rr = g.resolveRound.bind(g);
  g.resolveRound = (b) => {
    const r = g.regions[b.to],
      fort = !!r.fort,
      ter = r.ter,
      own0 = r.nat;
    rr(b);
    const L = b.lg;
    if (L && !L.done && (r.armies < 1 || b.n < 1 || r.nat !== own0)) {
      L.done = 1;
      B.push({a: L.a0, d: L.d0, fort, win: r.nat === b.nat && own0 !== b.nat, la: L.la, ld: L.ld});
    }
  };
  g.start();
  let w = null,
    i = 0;
  const marks = {};
  for (; i < MIN * 240 && !w; i++) {
    w = g.step(0.25);
    if (i % 2400 === 2399) {
      g.shares();
      const al = g.nations.filter((n) => n && n.alive && !n.neutral).sort((a, b) => b.share - a.share);
      marks[(i + 1) / 240] = {
        top: +al[0].share.toFixed(3),
        top3: +al
          .slice(0, 3)
          .reduce((s, n) => s + n.share, 0)
          .toFixed(3),
        alive: al.length,
      };
    }
  }
  g.shares();
  const al = g.nations.filter((n) => n && n.alive && !n.neutral).sort((a, b) => b.share - a.share);
  const tot = g.nations.filter((n) => n && !n.neutral).length;
  const f = B.filter((x) => x.fort),
    nf = B.filter((x) => !x.fort),
    rate = (a) => (a.length ? a.filter((x) => x.win).length / a.length : null),
    // ataques "que valiam": atacante com pelo menos 1,5x o defensor
    fav = B.filter((x) => x.a >= x.d * 1.5),
    lossA = B.reduce((s, x) => s + x.la, 0),
    lossD = B.reduce((s, x) => s + x.ld, 0);
  out.push({
    seed: 11 + k * 17,
    min: +(i / 240).toFixed(0),
    won: !!w,
    top: +al[0].share.toFixed(3),
    topName: al[0].name,
    alive: al.length,
    of: tot,
    marks,
    battles: B.length,
    winRate: +rate(B).toFixed(3),
    fortBattles: f.length,
    fortWin: f.length ? +rate(f).toFixed(3) : null,
    favBattles: fav.length,
    favWin: fav.length ? +rate(fav).toFixed(3) : null,
    favFortWin: fav.filter((x) => x.fort).length ? +rate(fav.filter((x) => x.fort)).toFixed(3) : null,
    favFortN: fav.filter((x) => x.fort).length,
    lossRatio: lossD ? +(lossA / lossD).toFixed(2) : null,
  });
}
console.log('RESULT ' + JSON.stringify({diff, map: MAP, out}));
process.exit(0);
