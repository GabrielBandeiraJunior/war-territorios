// Testes de UX: sequências de ações que jogadores reais fazem (e erram), com invariantes. node scripts/ux.mjs
import {Game} from '../src/game.js';
let bad = 0,
  okc = 0;
const out = [];
const t = (n, c, x = '') => {
  if (!c) {
    bad++;
    console.log('✘', n, x);
  } else okc++;
};
const mk = (seed = 11, cfg = {}) => {
  const log = [];
  const g = new Game(
    seed,
    {bots: true, goal: 60, diff: 'med', ...cfg},
    {
      emit(to, m) {
        log.push([to, m]);
      },
      elim() {},
    },
  );
  g.start();
  g.log = log;
  return g;
};
const hum = (g, k) => {
  const N = g.nations.filter((n) => n && n.alive && n.secs.length >= 3 && !n.human);
  const n = N[k % N.length];
  n.human = 'p' + k;
  g.refreshAI();
  return n;
};
const step = (g, s, dt = 0.5) => {
  for (let t0 = 0; t0 < s; t0 += dt) g.step(dt);
};
const inv = (g, tag) => {
  for (const n of g.nations) {
    if (!n) continue;
    if (!Number.isFinite(n.gold) || n.gold < -1e-6) t(tag + ' ouro ' + n.id, false, n.gold);
    if (n.alive && n.secs.some((r) => r.nat !== n.id)) t(tag + ' secs ' + n.id, false);
  }
  for (const r of g.regions) {
    if (!Number.isFinite(r.armies) || r.armies < 0) t(tag + ' armies ' + r.id, false, r.armies);
    if (r.nat && !g.nations[r.nat]) t(tag + ' dono inválido', false);
  }
  let c = 0;
  for (const n of g.nations) if (n) c += n.cells;
  t(tag + ' cells', Math.abs(c - g.totalLand) <= 1, c + ' vs ' + g.totalLand);
  for (const m of g.marches) if (!(m.n >= 1)) t(tag + ' march n', false, m.n);
  for (const b of g.battles) if (!(b.n >= 1)) t(tag + ' battle n', false, b.n);
};
const nb = (g, r, pred = () => true) => r.adj.map((i) => g.regions[i]).find((x) => pred(x));
const tot = (n) => n.secs.reduce((s, r) => s + r.armies, 0);
const guard = (name, f) => {
  try {
    f();
  } catch (e) {
    t(name + ' exceção', false, e.stack.split('\n').slice(0, 3).join(' | '));
  }
};

guard('S1', () => {
  // mandar 100% duas vezes seguidas / de setor com 1 tropa
  const g = mk(),
    A = hum(g, 0);
  const a = A.secs.find((r) => nb(g, r, (x) => x.nat !== A.id && x.nat));
  a.armies = 30;
  const b = nb(g, a, (x) => x.nat !== A.id && x.nat);
  const s1 = g.sendTroops(a, b, 1),
    s2 = g.sendTroops(a, b, 1);
  t('S1 100% dá 1 sobrando', a.armies >= 1, a.armies);
  t('S1 segundo envio não cria tropa', !s2 || a.armies >= 1);
  a.armies = 1;
  t('S1 setor com 1 tropa não envia', g.sendTroops(a, b, 1) === false);
  inv(g, 'S1');
  step(g, 20);
  inv(g, 'S1b');
});
guard('S2', () => {
  // enviar para si/mar/não adjacente/aliado
  const g = mk(),
    A = hum(g, 0),
    B = hum(g, 1);
  const a = A.secs[0];
  a.armies = 40;
  t('S2 para si mesmo (setor)', g.sendTroops(a, a, 0.5) === false || a.armies >= 1);
  const far = g.regions.find((r) => r.nat && r.nat !== A.id && !a.adj.includes(r.id) && !r.coastal);
  const before = a.armies;
  t('S2 não adjacente interior não envia', g.sendTroops(a, far, 0.5) === false && a.armies === before);
  g.ally(A.id, B.id);
  const bb = B.secs[0];
  const x = g.regions.find((r) => r.nat === A.id && r.adj.some((i) => g.regions[i].nat === B.id));
  if (x) {
    const y = x.adj.map((i) => g.regions[i]).find((r) => r.nat === B.id);
    x.armies = 50;
    const ob = y.nat;
    g.sendTroops(x, y, 1);
    step(g, 10);
    t('S2 aliado não perde setor para aliado', y.nat === ob);
  }
  inv(g, 'S2');
});
guard('S3', () => {
  // troca: mesmo setor oferecido a dois jogadores; setor perdido antes de aceitar; nação eliminada
  const g = mk(13),
    A = hum(g, 0),
    B = hum(g, 1),
    C = hum(g, 2);
  A.gold = 1000;
  B.gold = 1000;
  C.gold = 1000;
  const r = A.secs[0];
  const give = {g: 0, r: [r.id]},
    get = {g: 10, r: []};
  g.proposeTrade(A.id, B.id, give, get);
  g.proposeTrade(A.id, C.id, give, get);
  const ids = [...g.trades.keys()];
  t('S3 duas propostas pendentes', ids.length >= 1);
  for (const id of ids) g.answerTrade(id, g.trades.get(id)?.to, true);
  t('S3 setor tem um dono só', [B.id, C.id, A.id].includes(r.nat));
  t(
    'S3 secs consistentes',
    [A, B, C].every((n) => n.secs.every((x) => x.nat === n.id)),
  );
  // perder setor antes de aceitar
  const D = hum(g, 3);
  D.gold = 500;
  const q = D.secs[0];
  g.proposeTrade(D.id, A.id, {g: 0, r: [q.id]}, {g: 5, r: []});
  const id2 = [...g.trades.keys()].pop();
  g.setOwner(q, C.id);
  g.answerTrade(id2, A.id, true);
  t('S3 troca com setor perdido é cancelada', q.nat === C.id);
  // trocar tudo (ficar sem setor)
  const E = hum(g, 4);
  g.proposeTrade(E.id, A.id, {g: 0, r: E.secs.map((x) => x.id)}, {g: 0, r: []});
  t('S3 não permite ficar sem setor', ![...g.trades.values()].some((o) => o.from === E.id && o.give.r.length === E.secs.length));
  inv(g, 'S3');
});
guard('S4', () => {
  // construir: ouro exato, duas vezes, em setor com construção, setor sem ouro
  const g = mk(),
    A = hum(g, 0);
  const r = A.secs[0];
  A.gold = 1e5;
  g.build(r, 'fort');
  const g1 = A.gold;
  g.build(r, 'fort');
  t('S4 construir 2x não cobra 2x', A.gold === g1);
  A.gold = 0;
  const r2 = A.secs[1];
  t('S4 sem ouro não constrói', g.build(r2, 'fab') === false && !r2.fab);
  A.gold = 1e5;
  g.build(r2, 'port');
  inv(g, 'S4');
});
guard('S5', () => {
  // nação eliminada tenta agir
  const g = mk(),
    A = hum(g, 0),
    B = hum(g, 1);
  const sec = [...B.secs];
  for (const r of sec) g.setOwner(r, A.id);
  step(g, 2);
  t('S5 B eliminada', !B.alive, B.alive);
  const a = A.secs[0];
  let err = null;
  try {
    g.sendTroops(g.regions[sec[0].id], a, 0.5);
    g.build(sec[0], 'fort');
    g.buyTech(B.id, 'm');
    g.launchMissile(B.id, a.id);
    g.launchAir(B.id, a.id, 'b');
    g.propose(B.id, A.id);
    g.dip('truce', B.id, A.id);
    g.proposeTrade(B.id, A.id, {g: 5, r: []}, {g: 0, r: []});
    g.pacify(B.id, a.id);
    g.retreat(B.id, a.id);
  } catch (e) {
    err = e;
  }
  t('S5 ações da eliminada não explodem', !err, err && err.message);
  step(g, 10);
  inv(g, 'S5');
});
guard('S6', () => {
  // dump/load no meio de marchas/batalhas/revoltas
  const g = mk(21);
  const A = hum(g, 0);
  A.gold = 5e4;
  for (const r of A.secs) {
    r.armies = 60;
    for (const j of r.adj) {
      const b = g.regions[j];
      if (b.nat && b.nat !== A.id && !g.peace(A.id, b.nat)) {
        g.sendTroops(r, b, 0.8);
        break;
      }
    }
  }
  step(g, 8);
  const d = JSON.parse(JSON.stringify(g.dump()));
  const h = mk(21);
  h.load(d);
  t('S6 marchas preservadas', h.marches.length === g.marches.length, h.marches.length + ' vs ' + g.marches.length);
  t('S6 batalhas preservadas', h.battles.length === g.battles.length, h.battles.length + ' vs ' + g.battles.length);
  step(h, 30);
  inv(h, 'S6');
  step(g, 30);
  inv(g, 'S6g');
});
guard('S7', () => {
  // revolta: ações possíveis com o setor contestado
  const g = mk(31),
    A = hum(g, 0);
  A.gold = 1e5;
  const r = A.secs.find((x) => nb(g, x, (y) => y.nat === A.id)) || A.secs[0];
  r.armies = 40;
  g.startRevolt(r);
  t('S7 rarm >0', r.rarm > 0);
  const gold0 = A.gold;
  t('S7 não constrói em revolta', g.build(r, 'fort') === false);
  t('S7 não recruta em revolta', g.recruit(r, 5) === false);
  t('S7 não pacifica', g.pacify(A.id, r.id) === false);
  const o = nb(g, r, (y) => y.nat === A.id);
  if (o) {
    o.armies = 30;
    const ra = r.armies;
    g.sendTroops(o, r, 0.5);
    step(g, 3);
    t('S7 reforço entra no setor contestado', r.armies >= ra - 8);
  }
  t('S7 ouro não muda por ações negadas', A.gold >= gold0 - 1);
  const E = g.nations.find((n) => n && n.alive && n.id !== A.id && !n.human && r.adj.some((i) => g.regions[i].nat === n.id));
  if (E) {
    const f = g.regions[r.adj.find((i) => g.regions[i].nat === E.id)];
    f.armies = 200;
    g.sendTroops(f, r, 1);
    step(g, 10);
    inv(g, 'S7e');
  }
  step(g, 60);
  inv(g, 'S7');
  // salvar durante revolta e carregar
  const g2 = mk(31);
  const A2 = hum(g2, 0);
  const r2 = A2.secs[0];
  r2.armies = 40;
  g2.startRevolt(r2);
  step(g2, 5);
  const d = JSON.parse(JSON.stringify(g2.dump()));
  const h = mk(31);
  h.load(d);
  t('S7 load preserva rarm', Math.abs(h.regions[r2.id].rarm - r2.rarm) < 1.1, h.regions[r2.id].rarm + ' vs ' + r2.rarm);
  step(h, 20);
  inv(h, 'S7h');
});
guard('S8', () => {
  // aliança: aceitar depois de eliminar, propor a si mesmo, a morto, 2x
  const g = mk(),
    A = hum(g, 0),
    B = hum(g, 1);
  g.propose(A.id, A.id);
  g.propose(A.id, 0);
  g.propose(A.id, 9999);
  g.propose(A.id, B.id);
  g.propose(A.id, B.id);
  g.accept(A.id, B.id);
  t('S8 aliança criada', g.allied(A.id, B.id));
  g.accept(A.id, B.id);
  g.propose(A.id, B.id);
  g.breakAlly(A.id, B.id);
  t('S8 aliança desfeita', !g.allied(A.id, B.id));
  // aceitar proposta quando um dos lados foi eliminado
  g.propose(A.id, B.id);
  for (const r of [...B.secs]) g.setOwner(r, A.id);
  step(g, 2);
  g.accept(A.id, B.id);
  t('S8 não alia com eliminada', !g.allied(A.id, B.id) || !B.alive);
  inv(g, 'S8');
});
guard('S9', () => {
  // tecnologia: sem pontos, nível máximo, tipo inválido
  const g = mk(),
    A = hum(g, 0);
  A.rp = 0;
  t('S9 sem pontos não compra', g.buyTech(A.id, 'm') === false);
  A.rp = 1e6;
  let k = 0;
  while (g.buyTech(A.id, 'm')) k++;
  t('S9 nível máximo para', k <= 3, k);
  for (const bad of ['__proto__', 'constructor', 'toString', undefined, null, 5, 'zz']) t('S9 tech inválida ' + bad, g.buyTech(A.id, bad) === false);
  inv(g, 'S9');
});
guard('S10', () => {
  // mísseis/aéreo: contra aliado/próprio/mar/região inexistente
  const g = mk(),
    A = hum(g, 0),
    B = hum(g, 1);
  g.ally(A.id, B.id);
  A.gold = 1e6;
  A.rp = 1e6;
  for (const k of ['m', 'a', 'r']) while (g.buyTech(A.id, k));
  const own = A.secs[0],
    al = B.secs[0];
  const gold = A.gold;
  g.launchMissile(A.id, own.id);
  g.launchMissile(A.id, al.id);
  g.launchMissile(A.id, -5);
  g.launchMissile(A.id, 1e9);
  g.launchAir(A.id, al.id, 'b');
  g.launchAir(A.id, own.id, 's');
  step(g, 15);
  t('S10 não destrói aliado/próprio', al.nat === B.id && own.nat === A.id);
  inv(g, 'S10');
});
guard('S11', () => {
  // recuar: sem batalha, região alheia, repetido
  const g = mk(),
    A = hum(g, 0);
  A.secs.forEach((r) => {
    g.retreat(A.id, r.id);
    g.retreat(A.id, r.id, r.id);
    g.retreat(A.id, r.id, 99999);
  });
  g.retreat(A.id, -1);
  g.retreat(A.id, 1e9);
  const a = A.secs.find((r) => nb(g, r, (x) => x.nat && x.nat !== A.id));
  a.armies = 60;
  const b = nb(g, a, (x) => x.nat && x.nat !== A.id);
  const tt = tot(A);
  g.sendTroops(a, b, 0.9);
  g.retreat(A.id, b.id);
  t('S11 recuo devolve tropas', Math.abs(tot(A) - tt) <= 2, tot(A) + ' vs ' + tt);
  inv(g, 'S11');
});
guard('S12', () => {
  // enviar por quantidade: 0, negativo, > tropas, NaN
  const g = mk(),
    A = hum(g, 0);
  const a = A.secs.find((r) => nb(g, r, (x) => x.nat && x.nat !== A.id));
  const b = nb(g, a, (x) => x.nat && x.nat !== A.id);
  a.armies = 20;
  for (const q of [0, -5, NaN, Infinity, 1e9, 0.4, '7'])
    try {
      g.sendTroops(a, b, 1, q);
    } catch (e) {
      t('S12 abs ' + q, false, e.message);
    }
  t('S12 sobra ≥1', a.armies >= 1, a.armies);
  inv(g, 'S12');
});
guard('S13', () => {
  // partida longa só de bots com 3 humanos ociosos (jogador AFK): nada quebra, humanos AFK não "congelam" o jogo
  const g = mk(41);
  hum(g, 0);
  hum(g, 1);
  hum(g, 2);
  step(g, 60 * 15, 1);
  inv(g, 'S13');
  t('S13 jogo segue (gt avança)', g.gt > 600);
});
guard('S14', () => {
  // bot toma humano: humano vira bot e volta (refreshAI) várias vezes
  const g = mk(),
    A = hum(g, 0);
  for (let i = 0; i < 5; i++) {
    A.human = 0;
    g.refreshAI();
    step(g, 10);
    A.human = 'p0';
    g.refreshAI();
    step(g, 2);
  }
  inv(g, 'S14');
  t('S14 ainda viva ou eliminada coerente', A.alive === A.secs.length > 0);
});
guard('S15', () => {
  // humano toma todos os setores de bot vizinho num loop (conquistar tudo), sem travar; eliminado vira alive=false e some das listas
  const g = mk(51),
    A = hum(g, 0);
  A.gold = 1e6;
  let n = 0;
  for (const e of g.nations) {
    if (!e || e.id === A.id || !e.alive) continue;
    for (const r of [...e.secs]) g.setOwner(r, A.id);
    n++;
    if (n > 6) break;
  }
  step(g, 5);
  inv(g, 'S15');
  t(
    'S15 nações eliminadas fora de secs',
    g.nations.every((x) => !x || x.alive || x.secs.length === 0),
  );
});
guard('S16', () => {
  // vitória: meta atingida encerra, e ações depois não explodem
  const g = mk(61, {goal: 5}),
    A = hum(g, 0);
  for (const e of g.nations) {
    if (!e || e.id === A.id) continue;
    for (const r of [...e.secs]) {
      if (A.cells >= g.totalLand * 0.06) break;
      g.setOwner(r, A.id);
    }
  }
  step(g, 12);
  const w = g.checkWin();
  t('S16 meta atingida é detectada', !!w && w.lead === A.id, JSON.stringify(w) + ' share ' + A.share);
  g.over = true;
  guard('S16b', () => {
    const r = A.secs[0];
    g.build(r, 'fort');
    g.sendTroops(r, r.adj.map((i) => g.regions[i])[0], 0.5);
    g.step(0.5);
  });
  inv(g, 'S16');
});
console.log(bad ? `✘ ${bad} falhas (${okc} ok)` : `✔ UX: ${okc} verificações ok`);
process.exit(bad ? 1 : 0);
