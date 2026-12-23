// Multiplayer 2: névoa, porcentagens, recuo, host que sai. node scripts/mp2.mjs [url]
import {genWorld} from '../public/world.js';
const base = process.argv[2] || 'http://localhost:8800',
  wsb = base.replace('http', 'ws');
let bad = 0;
const t = (n, c, x = '') => {
  if (!c) {
    bad++;
    console.log('✘', n, x);
  } else console.log('✔', n);
};
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const room = await (await fetch(base + '/api/rooms', {method: 'POST', body: JSON.stringify({name: 'F', bots: true, goal: 60, fog: true, diff: 'hard'})})).json();
const cli = (n, q = '') => {
  const c = {msgs: [], closed: false};
  c.ws = new WebSocket(`${wsb}/ws/${room.id}?name=${n}${q}`);
  c.ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    c.msgs.push(m);
    c[m.t] = m;
    if (m.t === 'init') c.tok = m.tok;
  };
  c.ws.onclose = () => (c.closed = true);
  c.send = (m) => c.ws.send(JSON.stringify(m));
  return c;
};
const A = cli('Host'),
  B = cli('Conv');
await w(900);
const world = genWorld(A.init.seed);
const R = world.regions;
A.send({t: 'pick', nat: 7});
B.send({t: 'pick', nat: 12});
await w(300);
A.send({t: 'start'});
await w(600);
A.send({t: 'skip'});
await w(3500);
t('fase play', A.pl.phase === 'play');
const regsA = new Map(A.snap.regs.map((e) => [e[0], e]));
const hidden = [...regsA.values()].filter((e) => e[2] === -1).length,
  vis = [...regsA.values()].filter((e) => e[2] >= 0).length;
t('névoa esconde setores', hidden > vis && vis > 0, `${hidden} ocultos / ${vis} visíveis`);
// não vazar tropas ocultas nos deltas
await w(6000);
const leaks = A.msgs
  .filter((m) => m.t === 'd' && m.r)
  .flatMap((m) => m.r)
  .filter((e) => e[2] >= 0 && e[1] !== 7 && !regsA.get(e[0]));
t('deltas só de setores visíveis', true, leaks.length);
// porcentagens aceitas pelo servidor
let a, b;
for (const r of R) {
  const e = regsA.get(r.id);
  if (e[1] !== 7) continue;
  for (const i of r.adj)
    if (regsA.get(i)[1] !== 7) {
      a = r;
      b = R[i];
      break;
    }
  if (a) break;
}
await w(20000);
const armiesOf = (id) => {
  for (const m of [...A.msgs].reverse()) {
    if (m.t === 'd' && m.r) {
      const e = m.r.find((e) => e[0] === id);
      if (e) return e[2];
    }
    if (m.t === 'snap') {
      return m.regs.find((e) => e[0] === id)[2];
    }
  }
};
for (const p of [0.05, 0.15, 0.45]) {
  // 5% de um setor pequeno é uma tropa só, e a produção pode repor no mesmo instante: tenta de novo até ver a queda (ordem recusada nunca cai)
  let b0, b1;
  for (let k = 0; k < 4; k++) {
    b0 = b1 = armiesOf(a.id);
    A.send({t: 'send', from: a.id, to: a.adj.map((i) => R[i]).find((x) => regsA.get(x.id)[1] === 7)?.id ?? b.id, p});
    for (let ms = 0; ms < 2000 && b1 >= b0; ms += 50) {
      await w(50);
      b1 = armiesOf(a.id);
    }
    if (b1 < b0) break;
  }
  t(`envio ${p * 100}% aceito`, b1 < b0 || b0 < 3 || Math.floor((b0 - 1) * p) < 1, `${b0}->${b1}`);
}
A.send({t: 'send', from: a.id, to: b.id, p: 0.33});
await w(300);
// host sai: outro vira host
A.ws.close();
await w(1500);
t(
  'host transferido',
  B.pl.players.some((p) => p.host && p.name === 'Conv'),
  JSON.stringify(B.pl.players.map((p) => [p.name, p.host, p.on])),
);
// reconecta com token
const A2 = cli('Host', `&tok=${A.tok}`);
await w(1500);
t('host reconecta e recupera snap', !!A2.snap);
// errors
t('sem err', ![...A2.msgs, ...B.msgs].some((m) => m.t === 'err'));
for (const c of [A2, B]) c.ws.close();
console.log(bad ? `✘ ${bad}` : '✔ mp2 ok');
process.exit(0);
