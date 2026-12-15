// Fuzz: ações aleatórias (inclusive entradas hostis) + invariantes. node scripts/fuzz.mjs [seeds] [minutos]
import {Game} from '../src/game.js';
const seeds = +process.argv[2] || 6,
  mins = +process.argv[3] || 25;
let bad = 0;
const fail = (s, m) => {
  bad++;
  if (bad < 40) console.log('✘', s, m);
};
const junk = [NaN, undefined, null, -1, 0, 1e9, -1e9, 0.5, 'x', '', {}, [], true, Infinity, 3.7, 99999, '1', '__proto__'];
const J = () => junk[(Math.random() * junk.length) | 0];
for (let s = 1; s <= seeds; s++) {
  const diff = ['easy', 'med', 'hard'][s % 3],
    bots = s % 4 !== 0;
  const g = new Game(s * 7, {bots: true, goal: process.env.GOAL ? +process.env.GOAL : 25 + s * 5, diff, fog: s % 2 === 0}, {emit() {}, elim() {}});
  g.start();
  const humans = [];
  const N = g.nations.filter((n) => n && n.alive);
  for (let i = 0; i < (process.env.HUM ?? 3); i++) {
    const n = N[(i * 17 + s) % N.length];
    n.human = 'p' + i;
    humans.push(n.id);
  }
  g.refreshAI && g.refreshAI();
  const R = g.regions,
    ri = () => (Math.random() < 0.1 ? J() : (Math.random() * R.length) | 0),
    ni = () => (Math.random() < 0.1 ? J() : (Math.random() * g.nations.length) | 0);
  const acts = [
    (h) => {
      const a = R[ri() | 0],
        b = R[ri() | 0];
      if (a && b && a.nat === h) g.sendTroops(a, b, Math.random() < 0.2 ? J() : [0.05, 0.15, 0.25, 0.45, 0.5, 0.75, 1][(Math.random() * 7) | 0]);
    },
    (h) => {
      const a = g.nations[h].secs[(Math.random() * g.nations[h].secs.length) | 0];
      const b = R[a.adj[(Math.random() * a.adj.length) | 0]];
      if (b) g.sendTroops(a, b, [0.05, 0.5, 1][(Math.random() * 3) | 0]);
    },
    (h) => {
      const r = R[ri() | 0];
      if (r && r.nat === h) g.build(r, ['rail', 'fort', 'port', 'silo', 'aa', 'radar', 'air', 'fab', 'uni', J()][(Math.random() * 10) | 0]);
    },
    (h) => {
      const r = R[ri() | 0];
      if (r && r.nat === h) g.recruit(r);
    },
    (h) => {
      const r = R[ri() | 0];
      if (r && r.nat === h) g.reconstruct(r);
    },
    (h) => g.retreat(h, ri()),
    (h) => {
      const a = g.nations[h].secs[(Math.random() * g.nations[h].secs.length) | 0];
      if (a && a.adj.length) g.sendTroops(a, R[a.adj[0]], 0.05);
    },
    (h) => g.buyTech(h, ['m', 'r', 'a', J()][(Math.random() * 4) | 0]),
    (h) => g.launchMissile(h, ri()),
    (h) => g.launchAir(h, ri(), ['b', 's', J()][(Math.random() * 3) | 0]),
    (h) => {
      const t = ni();
      if (t !== h) g.propose(h, t);
    },
    (h) => g.accept(ni() | 0, h),
    (h) => {
      const t = ni() | 0;
      if (t !== h) g.dip(['truce', 'aid', 'emb', 'pact'][(Math.random() * 4) | 0], h, t);
    },
    (h) => g.dipAccept(['truce', 'aid', 'pact'][(Math.random() * 3) | 0], ni() | 0, h),
    (h) => {
      const t = ni() | 0;
      const mine = g.nations[h].secs.slice(0, 2).map((r) => r.id),
        th = (g.nations[t]?.secs || []).slice(0, 2).map((r) => r.id);
      g.proposeTrade(h, t, {g: Math.random() < 0.3 ? J() : 50, r: Math.random() < 0.3 ? [J()] : mine}, {g: Math.random() < 0.3 ? J() : 20, r: th});
    },
    (h) => g.answerTrade((Math.random() * g.tid) | 0, h, Math.random() < 0.5),
  ];
  let t = 0,
    steps = 0;
  while (t < mins * 60 && !g.over) {
    for (const h of humans)
      if (g.nations[h].alive)
        for (let k = 0; k < 3; k++) {
          try {
            acts[(Math.random() * acts.length) | 0](h);
          } catch (e) {
            fail(s, 'exceção ação: ' + e.stack.split('\n').slice(0, 3).join(' | '));
          }
        }
    try {
      g.step(0.5);
    } catch (e) {
      fail(s, 'exceção step t=' + t + ': ' + e.stack.split('\n').slice(0, 3).join(' | '));
      break;
    }
    t += 0.5;
    steps++;
    if (steps % 40 === 0) {
      for (const n of g.nations) {
        if (!n) continue;
        if (!Number.isFinite(n.gold) || n.gold < -1e-6) fail(s, `ouro inválido ${n.id} ${n.gold}`);
        if (!Number.isFinite(n.rp || 0)) fail(s, 'rp NaN');
        const real = n.secs.length;
        if (n.alive && n.secs.some((r) => r.nat !== n.id)) fail(s, 'secs inconsistente ' + n.id);
      }
      for (const r of R) {
        if (!Number.isFinite(r.armies) || r.armies < 0) fail(s, `armies ${r.id} ${r.armies}`);
        if (!Number.isFinite(r.pop) || r.pop <= 0) fail(s, `pop ${r.id} ${r.pop}`);
        if (r.dam < 0 || r.dam > 1 || Number.isNaN(r.dam)) fail(s, 'dam ' + r.dam);
        if (r.occ < 0 || Number.isNaN(r.occ)) fail(s, 'occ');
        const e = g.regEntry(r);
        if (e.some((x) => typeof x === 'number' && !Number.isFinite(x))) fail(s, 'regEntry NaN ' + r.id);
      }
      let cells = 0;
      for (const n of g.nations) if (n) cells += n.cells;
      if (Math.abs(cells - g.totalLand) > 1) fail(s, `cells ${cells} != ${g.totalLand}`);
      // dump/load
      try {
        const d = JSON.parse(JSON.stringify(g.dump()));
        const g2 = new Game(s * 7, {bots: true, goal: process.env.GOAL ? +process.env.GOAL : 25 + s * 5, diff, fog: s % 2 === 0}, {emit() {}, elim() {}});
        g2.start();
        g2.load(d);
        for (const r of g2.regions) {
          const o = R[r.id];
          if (r.nat !== o.nat || !!r.fab !== !!o.fab || !!r.uni !== !!o.uni || !!r.silo !== !!o.silo) fail(s, 'load diverge ' + r.id);
        }
        g2.step(0.5);
      } catch (e) {
        fail(s, 'dump/load: ' + e.message);
      }
    }
  }
  console.log(`seed ${s} (${diff}) ${(t / 60) | 0}min over=${g.over} falhas=${bad}`);
}
console.log(bad ? `✘ ${bad} problemas` : '✔ sem problemas');
process.exit(bad ? 1 : 0);
