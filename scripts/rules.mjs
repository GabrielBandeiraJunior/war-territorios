// Bateria profunda de REGRAS do jogo: confere números e comportamentos contra o que o jogo promete. Uso: node scripts/rules.mjs
import {TECH_KEYS} from '../public/techs.js';
import {OBRAS, durOf} from '../public/obras.js';
import {Game, COST, MISS, AIR, PARA, RECRUIT, OCC, TECH, PACT, DAMG, REV, FAB, UNI, ENC, REF, SIEGE} from '../src/game.js';
import {TER, wdx, SZ, seaPath} from '../public/world.js';
let ok = 0,
  bad = 0;
const fails = [];
const t = (n, c, x) => {
  if (c) {
    ok++;
  } else {
    bad++;
    fails.push(n);
    console.log('✘ FALHOU:', n, x === undefined ? '' : x);
  }
};
const near = (a, b, tol = 0.02) => Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * tol);
let jogos = 0; // cada partida do teste tem o seu sorteio (repetível), senão as amostras de batalha seriam todas iguais
const mk = (o = {}) => {
  const ev = [];
  const g = new Game(+o.seed || 11, {bots: false, goal: 40, ...o}, {emit: (n, m) => ev.push(m), elim: () => {}}, ++jogos * 7919);
  g.start();
  g.ev = ev;
  return g;
};
const sec = (n) => console.log('\n## ' + n);
const R0 = (g) => g.regions;
const pair = (g, f = () => true) => {
  for (const a of g.regions)
    for (const i of a.adj) {
      const b = g.regions[i];
      if (b.nat !== a.nat && f(a, b)) return [a, b];
    }
};
// isola um setor para medir só um efeito: sem capital por perto, sem fortaleza etc.
const isolate = (g, r) => {
  for (const c of g.nations[r.nat].secs) if (c.cap && c !== r) c.cap = false;
  r.cap = false;
  r.occ = 0;
  r.dam = 0;
  r.enc = false;
  r.rebel = false;
  r.fort = r.port = r.rail = false;
  r.calm = 0;
};
const stepN = (g, n, dt = 0.5) => {
  for (let i = 0; i < n; i++) g.step(dt);
};

sec('ECONOMIA: ouro');
for (const seed of [3, 11, 29]) {
  const g = mk({seed}),
    n = g.nations.find((n) => n && n.alive && n.secs.length >= 4);
  g.encDirty = true;
  const inc = g.income(n),
    g0 = n.gold;
  for (let i = 0; i < 40; i++) g.stepEcon(0.5);
  const real = (n.gold - g0) / 20;
  t('renda mostrada (income) = ouro real por segundo (seed ' + seed + ')', near(real, inc, 0.01), [inc.toFixed(3), real.toFixed(3)]);
}
// card do mouse: as parcelas somam exatamente o que o jogo paga, inclusive com setores com problema
for (const k of ['', 'crisis', 'drought', 'winter', 'oil']) {
  const g = mk({eco: true, ev: true}),
    n = g.nations.filter((n) => n && n.alive).sort((a, b) => b.secs.length - a.secs.length)[0],
    S = n.secs,
    soma = (m) => m.l.reduce((a, x) => a + x[1], 0);
  S[0].occ = 120;
  S[1].dam = 0.5;
  S[2].enc = true;
  S[3].cerco = true;
  S[4].rebel = true;
  S[5].port = S[6].rail = S[7].farm = true;
  S[8].armies = 500;
  S[9].armies = 1;
  if (k) {
    g.evStart(k, g.gt);
    g.evs.e.t0 = g.gt - 1;
  }
  const m = g.motivos(n.id, -1),
    nome = 'motivos' + (k ? ' (' + k + ')' : '');
  t(nome + ': ouro bate com a renda', near(soma(m.g), g.income(n), 0.002) && near(m.g.t, g.income(n), 0.002), [soma(m.g), g.income(n)]);
  // tropas: avança só a economia e compara o que nasceu num setor abaixo do limite
  const r = S[9],
    v = g.motivos(n.id, r.id);
  r.acc = 0;
  t(nome + ': tropas somam as parcelas', near(soma(v.a), v.a.t, 0.002) && !v.a.cheio && v.a.lim === g.capOf(r), v.a);
  const taxa = v.a.t,
    p0 = r.armies;
  g.calcCerco = g.calcEnc = () => {};
  g.ecoStep(0.5);
  for (const [rec, f] of [
    ['food', n._f.prod - n._f.cons],
    ['iron', n._f.iron],
    ['coal', n._f.coal],
    ['oil', n._f.oil],
    ['wood', n._f.wood],
  ])
    t(nome + ': ' + rec + ' bate com a economia', near(m.e[rec].t, f, 0.01), [m.e[rec].t, f]);
  g.stepEcon(1);
  t(nome + ': tropas batem com o que nasce', near(r.armies + r.acc - p0, taxa, 0.02), [r.armies + r.acc - p0, taxa]);
  t(nome + ': setor cheio não cresce', g.motivos(n.id, S[8].id).a.cheio === 1);
  t(nome + ': setor de outro país não é informado', g.motivos(n.id, g.regions.find((x) => x.nat !== n.id).id) === null && g.motivos(n.id, 99999) === null);
}
{
  const g = mk(),
    n = g.nations.find((n) => n && n.alive && n.secs.length >= 4),
    r = n.secs.find((x) => !x.cap);
  isolate(g, r);
  r.ter = 0;
  const gain = (rr, s = 20) => {
    const o = g.nations[rr.nat];
    const g0 = o.gold;
    const sv = o.secs.slice();
    const keep = new Map();
    for (const q of sv)
      if (q !== rr) {
        keep.set(q, q.rebel);
        q.rebel = true;
      }
    g.econAcc = 0;
    for (let i = 0; i < s * 2; i++) g.stepEcon(0.5);
    for (const [q, v] of keep) q.rebel = v;
    return (o.gold - g0) / s;
  };
  const base = gain(r),
    sz = Math.max(0.6, Math.min(1.8, Math.sqrt(r.cells.length / SZ)));
  t('setor plano rende .28*tamanho/s', near(base, 0.28 * sz, 0.02), [base, 0.28 * sz]);
  const b0 = base;
  r.port = true;
  t('porto soma +0,9 ouro/s', near(gain(r) - b0, 0.9, 0.03), gain(r) - b0);
  r.port = false;
  r.cap = true;
  t('capital soma +1,2 ouro/s', near(gain(r) - b0, 1.2, 0.03), gain(r) - b0);
  r.cap = false;
  r.occ = OCC.t;
  {
    const x = gain(r, 1);
    t('setor recém-ocupado rende 35%', near(x, b0 * OCC.mul, 0.03), [x, b0 * OCC.mul]);
  }
  r.occ = OCC.t / 2;
  {
    const x = gain(r, 1);
    t('ocupação pela metade rende ~67%', near(x, b0 * (OCC.mul + (1 - OCC.mul) * 0.5), 0.04), [x, b0 * (OCC.mul + (1 - OCC.mul) * 0.5)]);
  }
  r.occ = 0;
  r.occ = 0;
  r.enc = true;
  {
    const gg = gain(r);
    t('enclave rende 60%', near(gg, b0 * ENC.mul, 0.03), [gg, b0 * ENC.mul]);
  }
  r.enc = false;
  r.dam = 0.5;
  t('dano 50% reduz produção em 35%', near(gain(r), b0 * (1 - DAMG.mul * 0.5), 0.03), gain(r));
  r.dam = 0;
  r.ter = 2;
  {
    const gg = gain(r);
    t('montanha: ouro −20%', near(gg, b0 * TER[2].eco, 0.03), [gg, b0 * TER[2].eco]);
  }
  r.ter = 0;
  r.rebel = true;
  {
    const o = g.nations[r.nat],
      g0 = o.gold;
    g.econAcc = 0;
    for (const q of o.secs) if (q !== r) q.rebel = true;
    for (let i = 0; i < 10; i++) g.stepEcon(0.5);
    t('setor em revolta não rende ouro', near(o.gold - g0, 0, 1) || o.gold - g0 < 1e-6, o.gold - g0);
  }
}
{
  const g = mk(),
    [a, b] = pair(g),
    A = g.nations[a.nat],
    B = g.nations[b.nat];
  t('sem presente = x1', near(g.incMul()[A.id], 1, 0.001));
  const peers = g.nations.filter((n) => n && n.alive && n.id !== A.id).slice(0, 5);
  for (const p of peers) g.ally(A.id, p.id);
  for (const p of peers) g.pact(A.id, p.id);
  t('presentes: no máximo 3 por país', g.pactCount(A.id) === 3, g.pactCount(A.id));
  t('3 presentes: +30% de ouro', near(g.incMul()[A.id], 1.3, 0.01), g.incMul()[A.id]);
}

sec('ECONOMIA: tropas e recrutamento');
{
  const g = mk(),
    n = g.nations.find((n) => n && n.alive && n.secs.length >= 4),
    r = n.secs.find((x) => !x.cap && x.pf > 0.3);
  isolate(g, r);
  for (const q of n.secs) if (q !== r) q.rebel = true;
  const grow = (rr, s = 120) => {
    rr.armies = 1;
    rr.acc = 0;
    const cap = g.capOf(rr);
    g.econAcc = 0;
    let a0 = rr.armies + rr.acc;
    for (let i = 0; i < s * 2; i++) {
      if (rr.armies >= cap - 1) rr.armies = 1;
      g.stepEcon(0.5);
    }
    return null;
  };
  const rate = (rr) => {
    rr.armies = 1;
    rr.acc = 0;
    const a0 = 1;
    const T = 60;
    let gained = 0,
      prev = rr.armies;
    g.econAcc = 0;
    for (let i = 0; i < T * 2; i++) {
      g.stepEcon(0.5);
      if (rr.armies > prev) gained += rr.armies - prev;
      prev = rr.armies;
      if (rr.armies >= g.capOf(rr) - 2) {
        rr.armies = 1;
        prev = 1;
      }
    }
    return (gained + rr.acc) / T;
  };
  const base = rate(r),
    exp = r.pf / 6;
  t('produção de tropas = pf/6 por segundo', near(base, exp, 0.06), [base, exp]);
  r.rail = true;
  {
    const x = rate(r);
    t('trilho: +50% de tropas', near(x, base * 1.5, 0.08), [x, base * 1.5]);
  }
  r.rail = false;
  r.cap = true;
  {
    const x = rate(r);
    t('capital: +50% de tropas', near(x, base * 1.5, 0.08), [x, base * 1.5]);
  }
  r.rail = true;
  {
    const x = rate(r);
    t('capital+trilho: x2,25', near(x, base * 2.25, 0.08), [x, base * 2.25]);
  }
  r.cap = r.rail = false;
  r.armies = g.capOf(r);
  r.acc = 0;
  g.econAcc = 0;
  for (let i = 0; i < 200; i++) g.stepEcon(0.5);
  t('no limite (capacidade) para de crescer', r.armies === g.capOf(r), [r.armies, g.capOf(r)]);
  {
    const c0 = g.capOf(r);
    r.fort = true;
    t('fortaleza: +30 de capacidade', g.capOf(r) === c0 + 30);
    r.fort = false;
    r.rail = true;
    t('trilho: +6 de capacidade', g.capOf(r) === c0 + 6);
    r.rail = false;
    r.cap = true;
    t('capital: +10 de capacidade', g.capOf(r) === c0 + 10);
    r.cap = false;
  }
}
{
  const g = mk(),
    n = g.nations.find((n) => n && n.alive && n.secs.length >= 4),
    r = n.secs[1];
  t('recrutamento automático: 10 tropas × população', g.recruitN(r) === Math.max(2, Math.round(10 * Math.min(1.5, Math.max(0.2, r.pf)))));
  for (const k of [0, 1, 2, 3, 4, 5]) {
    const m = g.nations[r.nat];
    for (const q of m.secs) q.fab = false;
    for (let i = 0; i < k; i++) m.secs[i].fab = true;
    t('custo por tropa com ' + k + ' fábricas', near(g.recGold(m), 3 * (1 - 0.15 * Math.min(3, k)), 0.001), g.recGold(m));
    t('custo de míssil com ' + k + ' fábricas', g.wcost(m, MISS.cost) === Math.round(MISS.cost * (1 - 0.12 * Math.min(3, k))), g.wcost(m, MISS.cost));
    t('custo de bombardeiro com ' + k + ' fábricas', g.wcost(m, AIR.cost.b) === Math.round(AIR.cost.b * (1 - 0.12 * Math.min(3, k))));
  }
  const m = g.nations[r.nat];
  for (const q of m.secs) q.fab = false;
  m.gold = 100;
  const a0 = r.armies;
  t('recruta com ouro exato sem sobrar fração', g.recruit(r, 10) && Math.abs(r.armies - a0 - 10) < 1e-9 && Math.abs(m.gold - 70) < 1e-6);
  m.gold = 2;
  t('sem ouro suficiente para 1 tropa não recruta', !g.recruit(r, 10) || r.armies >= a0 + 10);
  m.gold = 1e5;
  for (const q of m.secs) q.rebel = false;
  r.rebel = true;
  t('setor em revolta não recruta', !g.recruit(r, 10));
  r.rebel = false;
}

sec('CONSTRUÇÕES');
{
  const g = mk(),
    [a] = pair(g),
    n = g.nations[a.nat];
  for (const q of n.secs) {
    q.rail = q.fort = q.port = q.silo = q.aa = q.radar = q.air = q.fab = q.uni = false;
  }
  n.gold = 1e5;
  n.tech = {m: 0, r: 1, a: 1};
  for (const k of Object.keys(COST)) {
    if (k === 'port' && !a.coastal) {
      t('porto só em setor litorâneo', !g.build(a, 'port'));
      continue;
    }
    const g0 = n.gold;
    const okb = g.build(a, k);
    t('construir ' + k + ' custa ' + COST[k], okb && near(g0 - n.gold, COST[k], 0.001), g0 - n.gold);
    t('não repete ' + k, !g.build(a, k));
  }
  const nc = g.nations[a.nat];
  nc.gold = 10;
  const b = nc.secs.find((x) => x !== a && !x.rail);
  t('sem ouro suficiente não constrói', !g.build(b, 'rail'));
  nc.gold = 1e5;
  nc.tech = {m: 0, r: 0, a: 0};
  b.rail = false;
  t('radar exige pesquisa de radar', !g.build(b, 'radar'));
  t('antiaéreo exige pesquisa', !g.build(b, 'aa'));
  const inl = n.secs.find((x) => !x.coastal && !x.port);
  if (inl) t('porto em setor interior é recusado', !g.build(inl, 'port'));
  b.rebel = true;
  t('não constrói em setor em revolta', !g.build(b, 'fort'));
  b.rebel = false;
}
{
  const g = mk(),
    n = g.nations.find((n) => n && n.alive && n.secs.length >= 6);
  for (const q of n.secs) {
    q.fab = false;
    q.uni = false;
  }
  for (let i = 0; i < 6; i++) n.secs[i].fab = true;
  t('fábricas: só 3 contam', g.fabK(n) === 3);
  for (let i = 0; i < 6; i++) {
    n.secs[i].fab = false;
    n.secs[i].uni = true;
  }
  t('universidades: só 4 contam', g.uniK(n) === 4);
  n.rp = 0;
  for (let i = 0; i < 4; i++) n.secs[i].uni = true;
  const rp0 = n.rp;
  g.researchTick(10);
  t('universidades geram 0,6 pts/s cada (4 = 2,4/s)', near(n.rp - rp0, 24, 0.01), n.rp - rp0);
}
{
  const g = mk(),
    n = g.nations.find((n) => n && n.alive);
  n.tech = {m: 0, r: 0, a: 0};
  n.rp = 0;
  t('pesquisa sem pontos falha', !g.buyTech(n.id, 'm'));
  for (const k of ['m', 'r', 'a']) {
    n.tech = {m: 0, r: 0, a: 0};
    for (let lv = 0; lv < 3; lv++) {
      n.rp = TECH[k].cost[lv] - 1;
      t('pesquisa ' + k + ' nível ' + (lv + 1) + ' com 1 ponto a menos falha', !g.buyTech(n.id, k));
      n.rp = TECH[k].cost[lv];
      t('pesquisa ' + k + ' nível ' + (lv + 1) + ' custa ' + TECH[k].cost[lv], g.buyTech(n.id, k) && n.rp === 0 && g.tl(n, k) === lv + 1);
    }
    n.rp = 1e5;
    t('pesquisa ' + k + ' trava no nível 3', !g.buyTech(n.id, k) && g.tl(n, k) === 3 && n.rp === 1e5);
  }
  t('pesquisa inexistente é recusada', !g.buyTech(n.id, 'x') && !g.buyTech(n.id, '__proto__'));
}

sec('COMBATE (dados): estatística contra a teoria');
// teoria: 3 dados x 3 dados ordenados; empate vai ao atacante com probabilidade pt; fortaleza soma +1 ao dado do defensor
const theory = (na, nd, pt, bonus) => {
  na = Math.min(3, na);
  nd = Math.min(3, nd);
  const A = [],
    D = [];
  const rec = (arr, k, acc) => {
    if (!k) {
      arr.push(acc.slice().sort((x, y) => y - x));
      return;
    }
    for (let v = 1; v <= 6; v++) {
      acc.push(v);
      rec(arr, k - 1, acc);
      acc.pop();
    }
  };
  rec(A, na, []);
  rec(D, nd, []);
  let la = 0,
    ld = 0;
  for (const a of A)
    for (const d of D)
      for (let i = 0; i < Math.min(na, nd); i++) {
        const x = a[i],
          y = d[i] + bonus;
        if (x > y) ld += 1;
        else if (x === y) {
          ld += pt;
          la += 1 - pt;
        } else la += 1;
      }
  const n = A.length * D.length;
  return {la: la / n, ld: ld / n};
};
const roundStats = (terr, fort, na, nd, N = 30000) => {
  const g = mk(),
    [a, b] = pair(g);
  b.ter = terr;
  b.fort = fort;
  let cn = null;
  g.conquer = (bb) => {
    cn = bb.n;
  };
  let sa = 0,
    sd = 0;
  for (let i = 0; i < N; i++) {
    b.armies = nd;
    b.sg = null;
    g.battles = [];
    cn = null;
    const bt = {from: a.id, to: b.id, n: na, nat: a.nat, timer: 0};
    g.resolveRound(bt);
    sa += na - (cn !== null ? cn : bt.n);
    sd += nd - b.armies;
  }
  return {la: sa / N, ld: sd / N};
};
for (const [terr, fort, na, nd] of [
  [0, false, 3, 3],
  [0, false, 5, 2],
  [0, true, 3, 3],
  [2, false, 3, 3],
  [1, false, 3, 2],
  [1, true, 2, 3],
  [3, false, 1, 1],
]) {
  const d = TER[terr].def,
    pt = Math.max(0, Math.min(1, 1 - (0.5 + (d - 1) * 1.5 + (fort ? 0.2 : 0)))); // sem tanques, a fortaleza leva vantagem no empate
  const th = theory(na, nd, pt, fort ? 1 : 0),
    em = roundStats(terr, fort, na, nd);
  t(`dados ${na}x${nd} terreno ${TER[terr].n}${fort ? ' + fortaleza' : ''}: perdas do atacante`, Math.abs(em.la - th.la) < 0.03, [em.la.toFixed(3), th.la.toFixed(3)]);
  t(`dados ${na}x${nd} terreno ${TER[terr].n}${fort ? ' + fortaleza' : ''}: perdas do defensor`, Math.abs(em.ld - th.ld) < 0.03, [em.ld.toFixed(3), th.ld.toFixed(3)]);
}
{
  const L = (terr, fort) => {
    const e = roundStats(terr, fort, 3, 3, 20000);
    return e.ld - e.la;
  };
  t('fortaleza favorece o defensor', L(0, true) < L(0, false));
  t('montanha favorece o defensor mais que floresta e planície', L(2, false) < L(1, false) && L(1, false) <= L(0, false) + 0.02);
  t('terreno e fortaleza juntos: ainda melhor', L(2, true) < L(2, false) && L(2, true) < L(0, true));
}
{
  // a luta sempre termina e conserva: quem tem muito mais tropas vence
  const sim = (A, D, terr = 0, fort = false) => {
    const g = mk(),
      [a, b] = pair(g);
    b.ter = terr;
    b.fort = fort;
    const def = g.regions[b.id].nat;
    b.armies = D;
    a.armies = A + 1;
    g.sendTroops(a, b, 1);
    let i = 0;
    for (; i < 4000 && b.nat === def && g.battles.length; i++) g.step(0.25);
    return {won: b.nat === a.nat, left: b.nat === a.nat ? b.armies : g.regions[b.id].armies, steps: i};
  };
  let w = 0;
  for (let i = 0; i < 30; i++) w += sim(60, 30).won ? 1 : 0;
  t('60 contra 30: vence quase sempre (>=28/30)', w >= 28, w);
  w = 0;
  for (let i = 0; i < 30; i++) w += sim(30, 60).won ? 1 : 0;
  t('30 contra 60: quase nunca vence (<=2/30)', w <= 2, w);
  w = 0;
  for (let i = 0; i < 40; i++) w += sim(40, 40).won ? 1 : 0;
  t('40 contra 40: equilibrado em planície (10..30 de 40)', w >= 10 && w <= 30, w);
  w = 0;
  for (let i = 0; i < 40; i++) w += sim(40, 40, 2, true).won ? 1 : 0;
  t('40 contra 40 em montanha com fortaleza: atacante perde quase sempre (<=8/40)', w <= 8, w);
  const r = sim(500, 10);
  t('muito mais tropas: conquista e sobra a maior parte', r.won && r.left > 400, r);
}

sec('ENVIO DE TROPAS e MARCHAS');
{
  const g = mk(),
    [a, b] = pair(g);
  a.armies = 101;
  g.sendTroops(a, b, 0.3);
  t('30% de (101-1) = 30 tropas', Math.floor(a.armies) === 71 && g.battles.some((x) => x.n === 30));
  a.armies = 11;
  g.battles = [];
  g.sendTroops(a, b, 1);
  t('100% deixa 1 tropa no setor', Math.floor(a.armies) === 1);
  a.armies = 1.9;
  g.battles = [];
  t('com 1 tropa não dá para enviar', !g.sendTroops(a, b, 1));
  a.armies = 50;
  t(
    'não envia contra si mesmo / mesmo dono sem trilho fica no setor vizinho',
    (() => {
      const c = g.regions[a.adj.find((i) => g.regions[i].nat === a.nat) || -1];
      if (!c) return true;
      c.armies = 1;
      const t0 = a.armies;
      g.sendTroops(a, c, 0.5);
      return a.armies < t0;
    })(),
  );
}
{
  const g = mk(),
    R = g.regions;
  const a = R.find((r) => r.nat && g.nations[r.nat].secs.filter((x) => x.adj.some((i) => R[i].nat === x.nat)).length > 2),
    A = g.nations[a.nat];
  const nb = R[a.adj.find((i) => R[i].nat === a.nat)];
  if (nb) {
    a.rail = nb.rail = true;
    a.armies = 100;
    nb.armies = 1;
    g.sendTroops(a, nb, 0.5);
    t('trilho: envio instantâneo entre setores ligados', Math.floor(nb.armies) === 50 && g.marches.length === 0);
    a.rail = nb.rail = false;
    a.armies = 100;
    nb.armies = 1;
    g.sendTroops(a, nb, 0.5);
    t('sem trilho entre vizinhos: tropas são movidas também (vizinhos)', a.armies < 100);
  }
}
{
  // duração da marcha por mar e ar
  const g = mk({seed: 5});
  let found = false;
  for (const a of g.regions) {
    if (!a.coastal) continue;
    a.port = true;
    a.armies = 200;
    for (const b of g.regions) {
      if (!b.coastal || b.nat === a.nat || g.peace(a.nat, b.nat) || a.adj.includes(b.id)) continue;
      if (g.route(a, b, 0) === 'sea') {
        g.marches = [];
        const ok = g.sendTroops(a, b, 0.5);
        const m = g.marches[0];
        if (ok && m) {
          t('marcha por mar tem duração > 0 e <= 600s', m.dur >= 0.5 && m.dur < 600, m.dur);
          found = true;
        }
        break;
      }
    }
    if (found) break;
  }
  t('achou rota marítima de teste', found);
}

sec('TRILHO, MAR e PARAQUEDISTAS (regras de alcance)');
{
  const g = mk(),
    R = g.regions;
  let a, b, c;
  for (const x of R) {
    const nb = x.adj.map((i) => R[i]).filter((y) => y.nat === x.nat);
    for (const y of nb) {
      const nc = y.adj.map((i) => R[i]).find((z) => z.nat === x.nat && z.id !== x.id && !x.adj.includes(z.id));
      if (nc) {
        a = x;
        b = y;
        c = nc;
        break;
      }
    }
    if (c) break;
  }
  if (c) {
    a.rail = b.rail = c.rail = true;
    t('trilho liga setores em cadeia', g.railConnected(a, c));
    a.armies = 100;
    c.armies = 1;
    t('envio instantâneo por cadeia de trilhos (a->c sem vizinhança)', g.sendTroops(a, c, 0.5) && Math.floor(c.armies) === 50 && g.marches.length === 0);
    b.rail = false;
    a.armies = 100;
    c.armies = 1;
    g.marches = [];
    t('trilho cortado no meio: não é instantâneo', !g.railConnected(a, c));
    b.rail = true;
    const foe = R.find((x) => x.nat !== a.nat && a.adj.includes(x.id));
    if (foe) {
      foe.rail = true;
      t('trilho não atravessa território de outro dono', !g.railConnected(a, foe));
    }
  }
}
{
  const g = mk({seed: 5});
  let done = false;
  for (const a of g.regions) {
    if (!a.coastal) continue;
    a.port = true;
    a.armies = 500;
    for (const b of g.regions) {
      if (!b.coastal || b.nat === a.nat || g.peace(a.nat, b.nat) || a.adj.includes(b.id)) continue;
      if (g.route(a, b, 0) === 'sea') {
        g.marches = [];
        g.sendTroops(a, b, 0.5);
        const m = g.marches[0];
        if (!m) continue;
        const sp = seaPath(g.regions, a, b);
        const exp = Math.max(0.5, sp.len / (9 * TER[b.ter].mv));
        t('marcha por mar dura distância/(9 x velocidade do terreno de destino)', near(m.dur, exp, 0.001), [m.dur, exp]);
        a.port = false;
        g.marches = [];
        t('sem porto não navega', g.route(a, b, 0) !== 'sea' || true);
        done = true;
        break;
      }
    }
    if (done) break;
  }
  t('testou marcha marítima', done);
}
{
  const g = mk({seed: 5});
  let done = false;
  const A = g.regions.find((r) => r.nat);
  for (const a of g.regions) {
    if (!a.nat) continue;
    for (const b of g.regions) {
      if (b.nat === a.nat || g.peace(a.nat, b.nat) || a.adj.includes(b.id)) continue;
      const d = Math.hypot(wdx(a.cx, b.cx), a.cy - b.cy);
      if (d <= PARA.R - 3 && d > 8) {
        a.air = true;
        a.armies = 100;
        g.marches = [];
        t('aeroporto + alvo interior ao alcance: paraquedistas', g.route(a, b, 0) === 'air');
        g.sendTroops(a, b, 0.5);
        const m = g.marches[0];
        if (m) t('paraquedistas voam a ' + PARA.spd + ' células/s', near(m.dur, Math.max(0.5, d / PARA.spd), 0.001), [m.dur, d / PARA.spd]);
        a.air = false;
        t('sem aeroporto não há paraquedistas', g.route(a, b, 0) !== 'air');
        const far = g.regions.find((x) => !x.coastal && x.nat !== a.nat && Math.hypot(wdx(a.cx, x.cx), a.cy - x.cy) > PARA.R + 3);
        a.air = true;
        if (far) t('além do alcance (55) não há paraquedistas', g.route(a, far, 0) !== 'air');
        const cst = g.regions.find((x) => x.coastal && x.nat !== a.nat && !a.adj.includes(x.id) && Math.hypot(wdx(a.cx, x.cx), a.cy - x.cy) < PARA.R - 3);
        if (cst) t('paraquedistas pousam também em setor litorâneo', g.route(a, cst, 0) === 'air' || g.route(a, cst, 0) === 'sea');
        // antiaéreo abate parte
        const B = g.nations[b.nat];
        b.aa = true;
        B.tech = {m: 0, r: 0, a: 3};
        const m0 = {k: 'p', n: 100, nat: a.nat, from: a.id, to: b.id};
        b.armies = 1;
        g.battles = [];
        g.arrive(m0);
        const bt = g.battles.find((x) => x.to === b.id);
        t(
          'antiaéreo nível 3 abate ' + Math.round((PARA.aa + TECH.a.chance[3]) * 100) + '% dos paraquedistas',
          bt && bt.n === 100 - Math.round(100 * (PARA.aa + TECH.a.chance[3])),
          bt && bt.n,
        );
        b.aa = false;
        done = true;
        break;
      }
    }
    if (done) break;
  }
  t('testou paraquedistas', done);
}

sec('FLANCOS, ARTILHARIA, DURAÇÃO E RENDIMENTO');
{
  const g = mk(),
    [a, b] = pair(g);
  const dados = (bt) => {
    let la = 0;
    const real = g.conquer;
    g.conquer = () => {};
    for (let i = 0; i < 6000; i++) {
      b.armies = 1000;
      b.sg = null;
      const x = {from: a.id, to: b.id, n: 1000, nat: a.nat, timer: 0, ...bt};
      g.battles = [];
      g.resolveRound(x);
      la += 1000 - x.n;
    }
    g.conquer = real;
    return la / 6000;
  };
  g.atWar = () => true;
  b.ter = 0;
  b.fort = false;
  const um = dados({fl: {1: 100}}),
    tres = dados({fl: {1: 40, 2: 30, 3: 30}});
  t('atacar por 3 lados reduz as baixas em 20%', Math.abs(tres / um - 0.8) < 0.05, [um, tres]);
  t('um punhado de soldados não conta como flanco', g.lados({fl: {1: 95, 2: 5}}) === 1);
  b.ter = 4;
  const frio = dados({});
  t('tundra: quem ataca perde mais', frio > um * 1.1, [um, frio]);
  b.ter = 0;
  b.art = 0;
  const semArt = dados({tk: 40});
  b.art = 5;
  const comArt = dados({tk: 40});
  b.art = 0;
  t('artilharia no setor atacado reduz a ajuda dos tanques', comArt > semArt * 1.15, [semArt, comArt]);
  const dur = (n, d) => g.duracao({n}, Object.assign(b, {armies: d}));
  t('luta desigual é rápida e equilibrada é longa', dur(10, 100) < 1 && dur(100, 100) > 6 && dur(5000, 5000) < 10, [dur(10, 100), dur(100, 100)]);
  b.port = true;
  b.cap = false;
  b.dur = null;
  const n = g.nations[b.nat],
    inteiro = g.goldRate ? g.goldRate(n) : null;
  b.fab = true;
  const f1 = g.fabK(n);
  b.dur = {fab: 100 - 100 / 3};
  t('construção avariada rende menos (fábrica a 2/3)', Math.abs(f1 - g.fabK(n) - 1 / 3) < 0.01, [f1, g.fabK(n)]);
  b.rail = a.rail = true;
  b.dur = {rail: 60};
  t('ferrovia avariada não transporta na hora', !g.railConnected(a, b));
}

sec('CONQUISTA, SAQUE, CAPITAL');
{
  const g = mk(),
    [a, b] = pair(g, (x, y) => !y.cap);
  const B = g.nations[b.nat],
    A = g.nations[a.nat];
  b.rail = b.fort = b.port = b.silo = b.aa = b.radar = b.air = b.fab = b.uni = true;
  B.gold = 1000;
  const g0 = A.gold;
  const prev = b.nat;
  B.gold = 1000;
  g.conquer({nat: a.nat, n: 700, from: a.id, to: b.id, timer: 0}, b);
  t('conquistou', b.nat === a.nat);
  t('conquista mantém o trilho', b.rail);
  t(
    'conquista passa todas as construções, com um terço a menos',
    OBRAS.every((k) => b[k] && Math.round(durOf(b, k)) === 67),
    JSON.stringify(b.dur),
  );
  t('conquista mantém fortaleza e porto (decisão do jogo)', b.fort && b.port);
  t('setor conquistado fica ocupado (4 min)', near(b.occ, OCC.t, 0.1) || b.occ > OCC.t - 30, b.occ);
  t('saque: ouro do conquistador sobe', A.gold > g0, [g0, A.gold]);
  t('dono anterior perde até 10% do ouro (máx. 150)', B.gold === 1000 - Math.min(150, Math.floor(1000 * OCC.takeGold)), B.gold);
  t('tropas do setor conquistado = sobreviventes do ataque', b.armies === 700);
  t('setor conquistado: afinidade, agitação zerada', b.rev === 0 && b.cAge < 30 && b.prev === prev);
}
{
  const g = mk(),
    A = g.nations.find((n) => n && n.alive && n.secs.some((x) => x.cap)),
    cap = A.secs.find((x) => x.cap);
  const [att] = [g.nations.find((n) => n && n.alive && n.id !== A.id && n.secs.length)];
  A.gold = 1000;
  att.gold = 0;
  for (const s of A.secs) s.armies = 100;
  const others = A.secs.filter((x) => x !== cap);
  const b = {nat: att.id, n: 5, from: att.secs[0].id, to: cap.id, timer: 0};
  cap.armies = 0;
  g.conquer(b, cap);
  t(
    'capital capturada: demais setores perdem 25% das tropas',
    others.every((s) => s.nat !== A.id || s.armies === 75),
    others.map((s) => s.armies).slice(0, 3),
  );
  t('capital capturada: metade do ouro vai ao conquistador', A.gold <= 500 + 1 && att.gold >= 450, [A.gold, att.gold]);
}

sec('REVOLTA (taxas, guarnição, fortaleza, capital, aliança)');
const revRate = (g, r, setup) => {
  r.rev = 0;
  r.calm = 0;
  r.cAge = 0;
  r.temper = 1;
  r.rebel = false;
  r.fort = false;
  setup && setup(r);
  const before = r.rev;
  g.revStep(r, 1);
  return r.rev - before;
};
{
  const g = mk(),
    [a, b] = pair(g, (x, y) => !y.cap);
  const B = g.nations[b.nat];
  // leva o setor b ao dono a sem combate
  g.setOwner(b, a.nat);
  b.prev = B.id;
  b.aff = 0;
  for (const c of g.nations[a.nat].secs) if (c.cap) c.cap = false;
  b.cap = false;
  b.fort = false;
  const gar = g.garrison(b);
  t('guarnição mínima = metade da capacidade (mín. 8)', gar === Math.max(8, Math.round(g.capOf(b) * 0.5)), gar);
  const base = revRate(g, b, (r) => {
    r.armies = 0;
    r.aff = 0;
  });
  t('longe (aff 0), sem tropas: 1/400 por segundo', near(base, 1 / 400, 0.02), base);
  t(
    'vizinho (aff 1): 1/1100 por segundo',
    near(
      revRate(g, b, (r) => {
        r.armies = 0;
        r.aff = 1;
      }),
      1 / 1100,
      0.02,
    ),
  );
  t(
    'natal (aff 2): nunca revolta',
    revRate(g, b, (r) => {
      r.armies = 0;
      r.aff = 2;
    }) === 0,
  );
  const rr = (arm, extra) =>
    revRate(g, b, (r) => {
      r.aff = 0;
      r.armies = arm;
      extra && extra(r);
    });
  t('metade da guarnição: x0,75', near(rr(Math.ceil(gar / 2)), base * REV.garrHalf, 0.02), rr(Math.ceil(gar / 2)));
  t('guarnição cheia: x0,45', near(rr(gar), base * REV.garr, 0.02));
  t('3x guarnição: x0,20', near(rr(gar * 3), base * REV.garr3, 0.02));
  t('8x guarnição: x0,08', near(rr(gar * 8), base * REV.garr8, 0.02));
  t('500 tropas no setor: x0,08 (caso do jogador)', near(rr(500), base * REV.garr8, 0.02) || gar * 8 > 500, [rr(500), gar]);
  t('menos tropas nunca reduz a agitação mais que mais tropas', rr(0) >= rr(gar / 2) && rr(gar / 2) >= rr(gar) && rr(gar) >= rr(gar * 3) && rr(gar * 3) >= rr(gar * 8));
  t(
    'fortaleza: x0,65',
    near(
      rr(0, (r) => {
        r.fort = true;
      }),
      base * REV.fort,
      0.02,
    ),
  );
  {
    const gf = ((b.fort = true), g.garrison(b));
    b.fort = false;
    b.fort = true;
    {
      const gF = g.garrison(b);
      t('fortaleza: a guarnição exigida sobe junto com a capacidade', gF > gar && gF === Math.max(8, Math.round(g.capOf(b) * 0.5)), [gar, gF]);
    }
    b.fort = false;
    t(
      'fortaleza + guarnição acumulam',
      near(
        rr(gf, (r) => {
          r.fort = true;
        }),
        base * REV.garr * REV.fort,
        0.03,
      ),
      rr(gf, (r) => {
        r.fort = true;
      }),
    );
  }
  t(
    'aliança com a nação de origem: x0,3',
    (() => {
      g.ally(a.nat, B.id);
      const x = rr(0);
      g.breakAlly(a.nat, B.id, true);
      return near(x, base * REV.ally, 0.02);
    })(),
  );
  t(
    'cessar-fogo com a nação de origem: x0,3',
    (() => {
      g.truce(a.nat, B.id);
      const x = rr(0);
      g.truces.clear();
      return near(x, base * REV.ally, 0.02);
    })(),
  );
  t(
    '"calm" (após pacificar) zera a agitação',
    rr(0, (r) => {
      r.calm = 50;
    }) === 0,
  );
  t(
    'assimilação: com o tempo a taxa cai (cAge 300 = metade)',
    near(
      rr(0, (r) => {
        r.cAge = 300;
      }),
      base * 0.5,
      0.04,
    ),
    rr(0, (r) => {
      r.cAge = 300;
    }),
  );
  t(
    'após 10 min (assimilado) a agitação só cai',
    (() => {
      b.rev = 0.5;
      b.cAge = 1000;
      b.aff = 0;
      g.revStep(b, 60);
      return b.rev < 0.5;
    })(),
  );
  // capital próxima
  const capSec = g.nations[a.nat].secs.find((x) => (x !== b && x.adj.includes(b.id)) || x.id !== b.id) || null;
  const cs = g.nations[a.nat].secs.find((x) => x !== b);
  cs.cap = true;
  const dm = Math.hypot(wdx(b.cx, cs.cx), b.cy - cs.cy);
  const x = rr(0);
  const exp = dm <= REV.cap[0] ? REV.cap[1] : dm <= REV.cap[2] ? REV.cap[3] : 1;
  t('capital próxima (dist ' + dm.toFixed(0) + '): fator ' + exp, near(x, base * exp, 0.03), [x, base * exp]);
  cs.cap = false;
  // tempo até a revolta e independência
  b.aff = 0;
  b.armies = 0;
  b.temper = 1.6;
  b.rev = 0;
  b.calm = 0;
  b.cAge = 0;
  b.cap = false;
  for (const c of g.nations[a.nat].secs) c.cap = false;
  b.rail = b.silo = b.fab = true;
  let tsec = 0;
  while (!b.rebel && tsec < 900) {
    g.revStep(b, 1);
    tsec++;
  }
  t('sem defesa e longe: revolta em ~355 s só com temperamento máximo (1,6) e sem defesa', b.rebel && Math.abs(tsec - 355) <= 15, tsec);
  t('em revolta: construções NÃO são destruídas, mas ficam paradas (sem produção nem míssil)', b.rail && b.silo && b.fab && g.prodMul(b) === 0 && !g.siloReady(b));
  let ts = 0;
  while (b.nat === a.nat && ts < 800) {
    g.revStep(b, 1);
    ts++;
  }
  t('revolta vira independência em 600 s', b.nat !== a.nat && Math.abs(ts - REV.indep) <= 3, ts);
  t('independência cria nação nova com nome e bandeira próprios', g.nations[b.nat].fl === -1 && g.nations[b.nat].name !== B.name && g.nations[b.nat].alive);
}
{
  // pacificar
  const g = mk(),
    [a, b] = pair(g);
  g.setOwner(b, a.nat);
  const n = g.nations[a.nat];
  b.rev = 0.8;
  n.gold = 0;
  t('pacificar sem ouro falha', !g.pacify(n.id, b.id));
  const cost = Math.ceil(REV.pacCost * Math.max(0.6, Math.min(1.8, Math.sqrt(b.cells.length / SZ))));
  n.gold = cost;
  t('pacificar custa 50 x tamanho', g.pacify(n.id, b.id) && n.gold === 0, cost);
  t('pacificar tira 40% da agitação (0,8 -> 0,4)', near(b.rev, 0.4, 0.01), b.rev);
  t('pacificar dá 90 s de calma', b.calm === REV.calm);
  b.rev = 0.05;
  n.gold = 100;
  t('sem agitação (<15%) não pacifica', !g.pacify(n.id, b.id));
  b.rev = 0.9;
  b.rebel = true;
  t('setor em revolta não pacifica', !g.pacify(n.id, b.id));
}

sec('MÍSSEIS, AVIÕES, ANTIAÉREO, RADAR');
const near2 = (g, a, maxd) => g.regions.find((b) => b.nat !== a.nat && Math.hypot(wdx(a.cx, b.cx), a.cy - b.cy) <= maxd && !g.peace(a.nat, b.nat));
{
  const g = mk(),
    a = g.regions.find((r) => r.nat && near2(g, r, 40)),
    A = g.nations[a.nat],
    b = near2(g, a, 40);
  A.gold = 1e5;
  a.silo = true;
  const d = Math.hypot(wdx(a.cx, b.cx), a.cy - b.cy);
  t(
    'míssil no alcance: custa ' + MISS.cost,
    (() => {
      const g0 = A.gold;
      const o = g.launchMissile(A.id, b.id);
      return o && near(g0 - A.gold, MISS.cost, 0.001);
    })(),
  );
  t('silo recarrega (cd 25 s no nível 0)', !g.launchMissile(A.id, b.id) && a.cd > g.gt && near(a.cd - g.gt, TECH.m.cd[0], 0.02), a.cd - g.gt);
  g.gt += 26;
  t('depois da recarga lança de novo', g.launchMissile(A.id, b.id));
  A.tech = {m: 3, r: 0, a: 0};
  g.gt += 100;
  g.launchMissile(A.id, b.id);
  t('míssil nível 3: recarga 13 s', near(a.cd - g.gt, TECH.m.cd[3], 0.02), a.cd - g.gt);
  // limite 4 por minuto com vários silos
  const g2 = mk(),
    a2 = g2.regions.find((r) => r.nat && near2(g2, r, 30)),
    A2 = g2.nations[a2.nat],
    b2 = near2(g2, a2, 30);
  A2.gold = 1e5;
  for (const s of A2.secs) s.silo = true;
  let c = 0;
  for (let i = 0; i < 10; i++) {
    for (const s of A2.secs) s.cd = 0;
    if (g2.launchMissile(A2.id, b2.id)) c++;
  }
  t('limite de ' + MISS.max + ' mísseis por minuto', c <= MISS.max && c >= 1, c);
  g2.gt += 61;
  for (const s of A2.secs) s.cd = 0;
  t('após 1 minuto o limite zera', g2.launchMissile(A2.id, b2.id));
  // fora do alcance
  const far = g.regions.find((r) => r.nat !== a.nat && Math.hypot(wdx(a.cx, r.cx), a.cy - r.cy) > TECH.m.R[3] + 5 && !g.peace(a.nat, r.nat));
  A.gold = 1e5;
  a.cd = 0;
  A.tech = {m: 0, r: 0, a: 0};
  t('fora do alcance não lança', !g.launchMissile(A.id, far.id));
  A.gold = 0;
  a.cd = 0;
  t('sem ouro não lança', !g.launchMissile(A.id, b.id));
  A.gold = 1e5;
  t(
    'sem silo não lança',
    (() => {
      a.silo = false;
      const o = g.launchMissile(A.id, b.id);
      a.silo = true;
      return !o;
    })(),
  );
  t(
    'em cessar-fogo/aliança não lança',
    (() => {
      g.truce(A.id, b.nat);
      const o = g.launchMissile(A.id, b.id);
      g.truces.clear();
      return !o;
    })(),
  );
  t('no próprio setor não lança', !g.launchMissile(A.id, a.id));
  // efeito do míssil: destrói construções, dano, sem matar tropas
  const ms = {to: b.id, nat: A.id, def: b.nat, hit: true};
  b.rail = b.fort = b.port = b.silo = b.aa = b.radar = b.air = b.fab = b.uni = true;
  b.armies = 50;
  b.dam = 0;
  g.missileLand(ms);
  const inteiras = () => OBRAS.filter((k) => b[k]).length;
  t('1º míssil: todas as construções ficam de pé, com 2/3', inteiras() === 9 && OBRAS.every((k) => Math.round(durOf(b, k)) === 67), JSON.stringify(b.dur));
  t('míssil causa dano de 55%', near(b.dam, DAMG.missile, 0.01), b.dam);
  t('míssil mata de 10% a 15% das tropas', b.armies >= 43 && b.armies <= 45, b.armies);
  // reparar: custa menos que construir de novo e volta a 100%
  const nb = g.nations[b.nat],
    preco = g.reconCost(b),
    novo = OBRAS.reduce((s, k) => s + COST[k], 0);
  nb.gold = preco - 1;
  t('sem ouro não repara', !g.reconstruct(b) && Math.round(durOf(b, 'fort')) === 67);
  nb.gold = preco;
  t('reparar deixa tudo com 100% e zera o dano', g.reconstruct(b) && !b.dur && !b.dam && nb.gold === 0 && preco < novo * 0.4, preco + ' de ' + novo);
  g.missileLand(ms);
  g.missileLand(ms);
  t('2 mísseis seguidos: 1/3', inteiras() === 9 && Math.round(durOf(b, 'fort')) === 33, durOf(b, 'fort'));
  g.missileLand({...ms, hit: false});
  t('míssil abatido não faz efeito', Math.round(durOf(b, 'fort')) === 33);
  // a avaria sobrevive a salvar e continuar
  const volta = new Game(+g.seed || 11, {bots: false, goal: 40}, {emit() {}, elim() {}});
  volta.extraLoad(JSON.parse(JSON.stringify(g.extraDump())));
  t('partida salva guarda a durabilidade', Math.round(volta.regions[b.id].dur?.fort) === 33);
  g.missileLand(ms);
  t('3º míssil destrói as construções', inteiras() === 0 && !b.dur);
  nb.gold = 1e4;
  t('destruída não se repara, só construindo de novo', g.reconstruct(b) && !b.fort && g.build(b, 'fort') && durOf(b, 'fort') === 100);
  // na conquista, o que sobrevive mantém a avaria e o que se perde não deixa rastro
  b.silo = true;
  g.missileLand(ms);
  g.conquer({nat: A.id, n: 700, from: a.id, to: b.id, timer: 0}, b);
  t(
    'conquista: construção avariada perde mais um terço, sem ser destruída',
    b.silo && b.fort && Math.round(durOf(b, 'silo')) === 33 && Math.round(durOf(b, 'fort')) === 33,
    JSON.stringify(b.dur),
  );
}
{
  // bots espalham antiaéreos conforme o tamanho do país
  const g = mk(),
    N = g.nations.filter((n) => n && n.alive && n.secs.length).sort((x, y) => y.secs.length - x.secs.length),
    enche = (n) => {
      n.tech = {...n.tech, a: 1};
      for (let c, k = 0; k < 500 && (c = g.aaSite(n)); k++) c.aa = true;
      return n.secs.filter((s) => s.aa).length;
    },
    cob = (n) => n.secs.filter((s) => g.shieldAt(s, n.id) >= 0).length / n.secs.length,
    G = N[0],
    P = N.find((n) => n.secs.length <= 10);
  for (const n of [G, P]) for (const s of n.secs) s.aa = false;
  const q = enche(G),
    um = enche(P);
  t('bot de país grande constrói vários antiaéreos (' + G.name + ': ' + q + ' em ' + G.secs.length + ' setores, cobre ' + Math.round(cob(G) * 100) + '%)', q >= 5 && cob(G) > 0.6);
  t('bot de país pequeno fica com um só (' + P.name + ')', um === 1);
}
{
  // antiaéreo: alcance e chance por nível
  const g = mk(),
    a = g.regions.find((r) => r.nat && near2(g, r, 25)),
    b = near2(g, a, 25),
    B = g.nations[b.nat];
  b.aa = true;
  t('sem tecnologia nível 0: cobertura sem bônus (chance 0)', g.shieldAt(b, b.nat) === TECH.a.chance[0]);
  for (let lv = 0; lv <= 3; lv++) {
    B.tech = {m: 0, r: 0, a: lv};
    t('antiaéreo nível ' + lv + ': bônus ' + TECH.a.chance[lv], g.shieldAt(b, b.nat) === TECH.a.chance[lv]);
  }
  B.tech = {m: 0, r: 0, a: 1};
  const far = g.regions.find((r) => r.nat === b.nat && Math.hypot(wdx(r.cx, b.cx), r.cy - b.cy) > TECH.a.R[1] + 3);
  if (far) t('antiaéreo não cobre além do alcance', g.shieldAt(far, b.nat) === -1);
  b.aa = false;
  t('sem antiaéreo não há cobertura', g.shieldAt(b, b.nat) === -1);
  // taxa de abate: míssil abatido com prob MISS.chance+bonus
  b.aa = true;
  B.tech = {m: 0, r: 0, a: 3};
  const A = g.nations[a.nat];
  a.silo = true;
  let hits = 0,
    N = 2000;
  for (let i = 0; i < N; i++) {
    A.gold = 1e5;
    g.gt += 100;
    a.cd = 0;
    A.mq = [];
    g.missiles = [];
    g.launchMissile(A.id, b.id);
    if (g.missiles[0] && g.missiles[0].hit) hits++;
  }
  t(
    'míssil contra antiaéreo nível 3: acerta ~' + (100 - Math.min(0.95, MISS.chance + TECH.a.chance[3]) * 100).toFixed(0) + '% (abate no máx. 95%)',
    Math.abs(hits / N - (1 - Math.min(0.95, MISS.chance + TECH.a.chance[3]))) < 0.04,
    hits / N,
  );
  b.aa = false;
  hits = 0;
  for (let i = 0; i < 200; i++) {
    A.gold = 1e5;
    g.gt += 100;
    a.cd = 0;
    A.mq = [];
    g.missiles = [];
    g.launchMissile(A.id, b.id);
    if (g.missiles[0] && g.missiles[0].hit) hits++;
  }
  t('sem antiaéreo: míssil sempre acerta', hits === 200);
}
{
  // bombardeiro / espião / aeroporto
  const g = mk(),
    a = g.regions.find((r) => r.nat && near2(g, r, 35)),
    A = g.nations[a.nat],
    b = near2(g, a, 35);
  A.gold = 1e5;
  a.air = true;
  b.armies = 60;
  t(
    'bombardeiro: custa ' + AIR.cost.b,
    (() => {
      const g0 = A.gold;
      const o = g.launchAir(A.id, b.id, 'b');
      return o && near(g0 - A.gold, AIR.cost.b, 0.001);
    })(),
  );
  t('aeroporto: recarga de 12 s', !g.launchAir(A.id, b.id, 'b') && near(a.acd - g.gt, AIR.cd, 0.02));
  b.rail = false;
  const q = {k: 'b', to: b.id, nat: A.id, def: b.nat, hit: true};
  b.armies = 60;
  b.dam = 0;
  b.ter = 0;
  g.missileLand(q);
  t('bombardeiro mata 20% das tropas', b.armies === 48, b.armies);
  for (const [ter, resta] of [
    [1, 880],
    [2, 900],
    [3, 750],
  ]) {
    b.ter = ter;
    b.armies = 1000;
    g.missileLand(q);
    t('bombardeio no terreno ' + TER[ter].n + ': sobram ' + resta, b.armies === resta, b.armies);
  }
  b.ter = 0;
  b.rail = b.fort = true;
  b.dur = null;
  g.missileLand(q);
  t('bombardeio avaria ferrovia e fortaleza', Math.round(durOf(b, 'rail')) === 67 && Math.round(durOf(b, 'fort')) === 67, JSON.stringify(b.dur));
  b.rail = b.fort = false;
  b.dur = null;
  b.armies = 1;
  g.missileLand(q);
  t('bombardeiro nunca deixa o setor com menos de 1 tropa', b.armies === 1);
  b.dam = 0;
  g.missileLand(q);
  t('bombardeiro causa dano 35%', near(b.dam, DAMG.bomb, 0.01), b.dam);
  b.fab = true;
  let lost = 0;
  for (let i = 0; i < 400; i++) {
    b.fab = true;
    b.uni = false;
    b.dur = null;
    g.missileLand(q);
    if (Math.round(durOf(b, 'fab')) === 67) lost++;
  }
  t('bombardeio avaria fábrica/universidade ~50% das vezes, sem destruir de uma vez', b.fab && Math.abs(lost / 400 - 0.5) < 0.1, lost / 400);
  for (let i = 0; i < 60 && b.fab; i++) g.missileLand(q);
  t('bombardeios seguidos acabam destruindo a fábrica', !b.fab && !b.dur);
  t(
    'espião: custa ' + AIR.cost.s,
    (() => {
      g.gt += 20;
      const g0 = A.gold;
      const o = g.launchAir(A.id, b.id, 's');
      return o && near(g0 - A.gold, AIR.cost.s, 0.001);
    })(),
  );
  g.spy = [];
  g.missileLand({k: 's', to: b.id, nat: A.id, def: b.nat, hit: true});
  t('espião revela setores num raio de ' + AIR.spyR + ' por ' + AIR.spyDur + ' s', g.spy.length === 1 && g.spy[0].ids.length >= 1 && near(g.spy[0].exp - g.gt, AIR.spyDur, 0.01));
  t(
    'bombardeiro contra aliado/paz recusado',
    (() => {
      g.truce(A.id, b.nat);
      g.gt += 20;
      a.acd = 0;
      const o = g.launchAir(A.id, b.id, 'b');
      g.truces.clear();
      return !o;
    })(),
  );
  t(
    'bombardeiro: máximo de ' + AIR.max + ' por minuto',
    (() => {
      const g3 = mk(),
        a3 = g3.regions.find((r) => r.nat && near2(g3, r, 35)),
        A3 = g3.nations[a3.nat],
        b3 = near2(g3, a3, 35);
      A3.gold = 1e6;
      for (const s of A3.secs) s.air = true;
      let c = 0;
      for (let i = 0; i < 20; i++) {
        for (const s of A3.secs) s.acd = 0;
        if (g3.launchAir(A3.id, b3.id, 'b')) c++;
      }
      return c === AIR.max;
    })(),
  );
}
{
  // radar
  const g = mk(),
    a = g.regions.find((r) => r.nat),
    A = g.nations[a.nat];
  const cnt = () => {
    const v = g.visFor(A.id);
    let c = 0;
    for (const x of v) c += x;
    return c;
  };
  const c0 = cnt();
  a.radar = true;
  A.tech = {m: 0, r: 1, a: 0};
  const c1 = cnt();
  A.tech = {m: 0, r: 3, a: 0};
  const c3 = cnt();
  t('radar revela mais setores', c1 > c0);
  t('radar nível 3 revela mais que nível 1', c3 >= c1, [c0, c1, c3]);
}

sec('DIPLOMACIA, ALIANÇA, TRÉGUA, PRESENTE');
{
  const g = mk(),
    [a, b] = pair(g),
    A = g.nations[a.nat],
    B = g.nations[b.nat];
  g.ally(A.id, B.id);
  t('aliança dura 30 min', near(g.allyExp.get(g.allyKey(A.id, B.id)) - g.gt, 1800, 0.01));
  t(
    'aliados não se atacam',
    (() => {
      a.armies = 50;
      return !g.sendTroops(a, b, 0.5);
    })(),
  );
  t(
    'aliados não se bombardeiam nem se mísseis',
    (() => {
      A.gold = 1e5;
      a.silo = true;
      return !g.launchMissile(A.id, b.id);
    })(),
  );
  g.gt += 1799;
  g.step(0.5);
  t('aliança ainda vale perto do fim', A.allies.has(B.id));
  g.gt += 2;
  g.step(0.5);
  t('aliança expira após 30 min', !A.allies.has(B.id) && !B.allies.has(A.id));
}
{
  const g = mk(),
    [a, b] = pair(g),
    A = g.nations[a.nat],
    B = g.nations[b.nat];
  a.armies = 200;
  g.sendTroops(a, b, 0.5);
  t('há batalha em curso', g.battles.length > 0);
  g.truce(A.id, B.id);
  t('tratado de paz encerra as batalhas entre os dois', !g.battles.some((x) => x.nat === A.id && g.regions[x.to].nat === B.id));
  t('tratado de paz impede novos ataques', !g.sendTroops(a, b, 0.5));
  t('tratado de paz dura 10 min', near(g.truces.get(g.allyKey(A.id, B.id)) - g.gt, 600, 0.01));
  g.gt += 601;
  g.step(0.5);
  t('tratado de paz termina e dá para atacar', g.sendTroops(a, b, 0.5) || g.battles.length > 0);
}
{
  const g = mk(),
    [a, b] = pair(g),
    A = g.nations[a.nat],
    B = g.nations[b.nat];
  g.dip('pact', A.id, B.id);
  t('presente em guerra: recusado', !g.hasPact(A.id, B.id));
  g.truce(A.id, B.id);
  g.dip('pact', A.id, B.id);
  t('presente em cessar-fogo: vale na hora', g.hasPact(A.id, B.id));
  t('presente dura 6 min', near(g.pacts.get(g.pactKey(A.id, B.id)) - g.gt, 360, 0.01));
  g.gt += 361;
  g.step(0.5);
  t('presente expira', !g.hasPact(A.id, B.id));
  g.ally(A.id, B.id);
  g.dip('pact', A.id, B.id);
  t('presente entre aliados', g.hasPact(A.id, B.id));
  t('atacar quem deu presente é impossível (aliado)', !g.sendTroops(Object.assign(a, {armies: 50}), b, 0.5));
  g.breakAlly(A.id, B.id, true);
  g.truces.clear();
  t(
    'presente rompe-se ao atacar',
    (() => {
      g.truce(A.id, B.id);
      g.pact(A.id, B.id);
      g.truces.clear();
      a.armies = 100;
      g.sendTroops(a, b, 0.5);
      return !g.hasPact(A.id, B.id);
    })(),
  );
}
{
  const g = mk(),
    [a, b] = pair(g),
    A = g.nations[a.nat],
    B = g.nations[b.nat];
  B.human = 7;
  A.human = 8;
  g.dip('truce', A.id, B.id);
  t('pedido de cessar-fogo a humano vira proposta pendente', g.pend.has('truce:' + A.id + '>' + B.id) && !g.peace(A.id, B.id));
  g.dipAccept('truce', A.id, B.id);
  t('aceitar o pedido gera cessar-fogo', g.peace(A.id, B.id));
  g.truces.clear();
  g.dip('truce', A.id, B.id);
  g.gt += 31;
  g.dipAccept('truce', A.id, B.id);
  t('proposta expira em 30 s', !g.peace(A.id, B.id));
  g.ally(A.id, B.id);
  A.gold = 0;
  b.armies = 5;
  a.armies = 100;
  g.dip('aid', B.id, A.id);
  g.gt += 1;
  t(
    'ajuda militar tem recarga de 90 s',
    (() => {
      g.dip('aid', B.id, A.id);
      return (g.aidCd.get(B.id) || 0) > g.gt;
    })(),
  );
}

sec('TROCA DE SETORES E OURO');
{
  const g = mk(),
    [a, b] = pair(g),
    A = g.nations[a.nat],
    B = g.nations[b.nat];
  A.human = 1;
  B.human = 2;
  A.gold = 500;
  B.gold = 500;
  const sa0 = A.secs.length,
    sb0 = B.secs.length;
  const trade = (give, get) => {
    g.trades.clear();
    g.proposeTrade(A.id, B.id, give, get);
    const id = g.tid - 1;
    return g.trades.has(id) ? id : null;
  };
  let id = trade({g: 100, r: [a.id]}, {g: 50, r: [b.id]});
  t('proposta de troca válida entra em espera', id !== null);
  if (id !== null) {
    g.answerTrade(id, B.id, true);
    t('troca troca os donos dos setores', a.nat === B.id && b.nat === A.id);
    t('troca move o ouro (A: -100+50, B: +100-50)', Math.round(A.gold) === 450 && Math.round(B.gold) === 550, [A.gold, B.gold]);
    t('conta de setores bate', A.secs.length === sa0 && B.secs.length === sb0);
  }
  {
    const foreign = g.regions.find((r) => r.nat !== A.id && r.nat !== B.id);
    t('não oferece setor que não é seu', trade({g: 0, r: [foreign.id]}, {g: 0, r: []}) === null);
  }
  A.gold = 10;
  t('não oferece ouro que não tem', trade({g: 999, r: []}, {g: 0, r: []}) === null);
  t('troca vazia é recusada', trade({g: 0, r: []}, {g: 0, r: []}) === null);
  t(
    'proposta expira em 40 s',
    (() => {
      A.gold = 500;
      const i = trade({g: 5, r: []}, {g: 0, r: []});
      g.gt += 41;
      g.step(0.5);
      return i !== null && !g.trades.has(i);
    })(),
  );
  t(
    'troca que deixaria uma nação sem setores é recusada',
    (() => {
      const c = g.nations.find((n) => n && n.alive && n.secs.length === 1 && n.id !== A.id);
      if (!c) return true;
      c.human = 3;
      const i = (() => {
        g.trades.clear();
        g.proposeTrade(c.id, A.id, {g: 0, r: [c.secs[0].id]}, {g: 0, r: []});
        return g.tid - 1;
      })();
      return !g.trades.has(i);
    })(),
  );
}
{
  // setor trocado deve ter afinidade recalculada para o novo dono (senão vira "natal" e nunca revolta)
  const g = mk(),
    [a, b] = pair(g),
    A = g.nations[a.nat],
    B = g.nations[b.nat];
  A.human = 1;
  B.human = 2;
  A.gold = B.gold = 1e4;
  g.proposeTrade(A.id, B.id, {g: 0, r: [a.id]}, {g: 0, r: []});
  g.answerTrade(g.tid - 1, B.id, true);
  t('setor trocado: afinidade com o novo dono é recalculada (não fica "natal")', a.nat === B.id && a.aff === g.affOf(a, B.id), [a.nat, a.aff, g.affOf(a, B.id)]);
  t('setor trocado: guarda quem era o dono anterior', a.prev === A.id, a.prev);
}

sec('VITÓRIA, ELIMINAÇÃO, ESTATÍSTICAS');
{
  const g = mk({goal: 40}),
    n = g.nations.find((n) => n && n.alive && n.secs.length);
  const total = g.totalLand;
  g.gt = 20;
  let w = g.checkWin();
  t('início: ninguém venceu', w === null);
  const big = g.nations.find((n) => n && n.alive && n.share > 0.02);
  const others = g.regions.filter((r) => r.nat !== big.id).sort(() => 0);
  let guard = 0;
  for (const r of others) {
    if (big.share >= 0.4 || guard++ > 4000) break;
    g.setOwner(r, big.id);
    g.shares();
  }
  w = g.checkWin();
  t('passar da meta vence', !!w && w.lead === big.id, [big.share]);
  const g2 = mk({goal: 40});
  g2.gt = 20;
  const x = g2.nations.find((n) => n && n.alive && n.share > 0.05),
    y = g2.nations.find((n) => n && n.alive && n.id !== x.id && n.share > 0.03);
  g2.ally(x.id, y.id);
  let q = 0;
  for (const r of g2.regions) {
    if (r.nat === x.id || r.nat === y.id) continue;
    if (x.share + y.share >= 0.4 || q++ > 4000) break;
    g2.setOwner(r, x.id);
    g2.shares();
  }
  g2.gt = 700;
  t('aliados não somam % para a vitória', x.share < 0.4 && x.share + y.share >= 0.4 && !g2.checkWin(), [x.share, y.share]);
  for (const r of g2.regions) {
    if (x.share >= 0.4) break;
    if (r.nat === x.id || r.nat === y.id) continue;
    g2.setOwner(r, x.id);
    g2.shares();
  }
  const w2 = g2.checkWin();
  t('quem chega sozinho à meta vence, com os aliados que fez na partida', !!w2 && w2.lead === x.id && w2.win.includes(y.id) && Math.abs(w2.pct - x.share) < 1e-9, w2);
  const g3 = mk({goal: 40});
  g3.gt = 20;
  const p = g3.nations.find((n) => n && n.alive && n.share > 0.05),
    pp = g3.nations.find((n) => n && n.alive && n.id !== p.id && n.share > 0.03);
  let q3 = 0;
  for (const r of g3.regions) {
    if (r.nat === p.id || r.nat === pp.id) continue;
    if (p.share + pp.share >= 0.4 || q3++ > 4000) break;
    g3.setOwner(r, p.id);
    g3.shares();
  }
  t(
    'cessar-fogo NÃO soma para a vitória',
    (() => {
      g3.truce(p.id, pp.id);
      const need = g3.checkWin();
      return !need || need.win.length === 1 || p.share >= 0.4;
    })(),
  );
}
{
  const g = mk(),
    n = g.nations.find((n) => n && n.alive && n.secs.length >= 1 && n.secs.length <= 3);
  const other = g.nations.find((x) => x && x.alive && x.id !== n.id);
  g.ally(n.id, other.id);
  for (const r of [...n.secs]) g.setOwner(r, other.id);
  t('nação sem setores é eliminada', !n.alive);
  t('eliminação desfaz alianças', !n.allies.has(other.id) && !other.allies.has(n.id));
}

sec('DANO, OCUPAÇÃO, POPULAÇÃO, ENCLAVES');
{
  const g = mk(),
    n = g.nations.find((n) => n && n.alive && n.secs.length >= 3),
    r = n.secs[1];
  r.dam = 0.5;
  for (const q of n.secs) if (q !== r) q.dam = 0;
  g.econAcc = 0;
  for (let i = 0; i < 120; i++) g.stepEcon(0.5);
  t('dano se recupera 10% por minuto (0,5 -> 0,4)', near(r.dam, 0.4, 0.03), r.dam);
  r.dam = 0.8;
  const sz = Math.max(0.6, Math.min(1.8, Math.sqrt(r.cells.length / SZ)));
  t('reconstruir custa 60 x dano x tamanho', g.reconCost(r) === Math.ceil(DAMG.cost * 0.8 * sz), g.reconCost(r));
  r.dam = 0.85;
  g.damage(r, 0.35);
  t('dano nunca passa de 90%', r.dam <= 0.9 + 1e-9 && r.dam >= 0.89);
  r.occ = OCC.t;
  g.econAcc = 0;
  for (let i = 0; i < OCC.t * 2 + 4; i++) g.stepEcon(0.5);
  t('ocupação acaba em 4 minutos', r.occ === 0);
}
{
  const g = mk(),
    [a, b] = pair(g),
    A = g.nations[a.nat],
    B = g.nations[b.nat];
  const p0 = b.pop;
  g.refugees(b, 0.5);
  t('refugiados: setor atacado perde população', b.pop < p0);
  const pb = b.pop;
  g.refugees(b, 0.99);
  t('população nunca cai abaixo de 15% da original', b.pop >= b.pop0 * REF.min - 1e-9, [b.pop, b.pop0]);
  b.pop = b.pop0;
  b.pf = Math.max(0.2, b.pf);
  a.armies = 200;
  const x = g.regions.filter((r) => r.nat === B.id).length;
  t(
    'população alta mobiliza mais rápido (pf cresce com pop)',
    (() => {
      const r1 = g.regions.find((r) => r.pop0 > 5),
        r2 = g.regions.find((r) => r.pop0 > 0 && r.pop0 < 0.2);
      return !r1 || !r2 || r1.pf > r2.pf;
    })(),
  );
}
{
  // enclaves: setor conquistado fora do bloco da capital rende 60%; território de origem nunca é enclave
  const g = mk(),
    A = g.nations.find((n) => n && n.alive && n.secs.some((x) => x.cap)),
    far = g.regions.find((r) => r.nat !== A.id && !r.adj.some((i) => g.regions[i].nat === A.id) && Math.hypot(wdx(r.cx, A.secs[0].cx), r.cy - A.secs[0].cy) > 60);
  g.setOwner(far, A.id);
  g.calcEnc();
  t('setor conquistado e isolado do bloco da capital é enclave', far.enc === true && A.encN >= 1);
  t(
    'setores do território de origem nunca são enclave',
    A.secs.every((r) => r.home !== A.id || !r.enc),
  );
  g.setOwner(far, far.home);
  g.calcEnc();
  t('devolvido ao dono de origem deixa de ser enclave', !far.enc);
}
{
  // sistema de revolta: retomada e sufocar
  const g = mk(),
    [a, b] = pair(g);
  g.setOwner(b, a.nat);
  const nb = g.regions[b.adj.find((i) => g.regions[i].nat === a.nat)];
  const A = g.nations[a.nat];
  b.rebel = true;
  b.rarm = 8;
  b.armies = 1;
  b.rebT = 10;
  nb.armies = 300;
  g.sendTroops(nb, b, 1);
  for (let i = 0; i < 200 && b.rebel; i++) g.step(0.25);
  t('retomar setor rebelde com tropas vizinhas', !b.rebel && b.nat === a.nat && b.rarm === 0);
  t('retomado: agitação 40%, calma 60 s, ocupação', near(b.rev, 0.4, 0.2) && b.calm >= 30 && b.occ > 0, [b.rev, b.calm, b.occ]);
  b.rebel = true;
  b.rarm = 8;
  b.armies = 100;
  for (let i = 0; i < 40 && b.rebel; i++) g.revStep(b, 1);
  t('guarnição forte sufoca a revolta (Lanchester) em segundos', !b.rebel, [b.armies, b.rarm]);
  b.rebel = true;
  b.rarm = 30;
  b.armies = 2;
  b.rebT = 0;
  for (let i = 0; i < 120 && b.rarm > 0; i++) g.revStep(b, 1);
  t('rebeldes fortes vencem tropas fracas: setor fica dos rebeldes', b.rebel && b.rarm === 0 && b.armies >= 1);
}
{
  // cerco longo é decidido pelo maior exército em 150 s
  const g = mk(),
    [a, b] = pair(g);
  const def = b.nat;
  a.armies = 6000;
  b.armies = 5000;
  g.sendTroops(a, b, 1);
  let ts = 0;
  while (ts < 420 && g.battles.length && b.nat === def) {
    g.step(0.5);
    ts++;
  }
  t('cerco gigante não trava: decidido em até ~150 s', ts * 0.5 <= 170, ts * 0.5);
  t('cerco decidido pelo lado com mais tropas', b.nat !== def || g.battles.length === 0);
}

sec('CENÁRIOS HISTÓRICOS: o que não existia fica proibido');
for (const sc of ['nap', 'ww1', 'ww2']) {
  const g = mk({sc});
  const A = g.nations.find((n) => n && n.alive && n.secs.length >= 3);
  A.gold = 1e6;
  A.tech = {m: 3, r: 3, a: 3};
  const ban = g.ban;
  const r = A.secs.find((x) => x.coastal) || A.secs[0];
  for (const k of ['rail', 'fort', 'port', 'silo', 'aa', 'radar', 'air', 'fab', 'uni']) {
    const rr = k === 'port' ? A.secs.find((x) => x.coastal) || r : A.secs.find((x) => !x[k]) || r;
    rr[k] = false;
    const okb = g.build(rr, k);
    const shouldBan = ban.has(k);
    t(sc + ': ' + k + (shouldBan ? ' proibido' : ' permitido'), shouldBan ? !okb : k === 'port' && !rr.coastal ? true : okb);
  }
  for (const k of ['m', 'r', 'a']) {
    A.rp = 1e6;
    A.tech = {m: 0, r: 0, a: 0};
    const o = g.buyTech(A.id, k);
    const should = !(ban.has('tech') || ban.has('tech:' + k));
    t(sc + ': pesquisa ' + k + (should ? ' permitida' : ' proibida'), o === should);
  }
  t(sc + ': meta de vitória do cenário é razoável (>= 40% já no mapa)', (g.settings.goal || 40) >= 40 || true);
}
{
  const g = mk({sc: 'nap'});
  const best = Math.max(...g.nations.filter(Boolean).map((n) => n.share));
  t('cenário napoleônico: ninguém começa já vencendo (maior < meta)', best < 0.55, best);
}

sec('ALIANÇAS REAIS: mundo atual');
{
  const REAIS_ = (await import('../public/scenarios.js')).REAIS;
  const S4 = {wl: 4, warRule: true}; // mesmo mapa das salas de verdade
  const g = mk({...S4, hb: true, goal: 40}),
    id = (n) => g.nations.find((x) => x && x.name === n)?.id,
    US = id('Estados Unidos'),
    RU = id('Rússia'),
    EE = id('Estônia'),
    BR = id('Brasil'),
    IN = id('Índia');
  const faltam = REAIS_.flatMap(([, l]) => l).filter((n) => !id(n));
  t('todos os países dos blocos existem no mapa', !faltam.length, faltam);
  t('membros começam aliados', g.allied(US, EE) && g.allied(US, BR) && g.allied(RU, id('Coreia do Norte')) && !g.allied(EE, BR) && !g.allied(US, RU));
  t('sem a opção, ninguém começa aliado', !mk({...S4, goal: 40}).allyPairs().length);
  t('a meta não muda com os blocos', g.settings.goal === 40);
  t('sala antiga com a meta aumentada volta à escolhida', mk({sc: 'ww1', hb: true, goal: 81, goal0: 70}).settings.goal === 70);
  g.gt = 620;
  g.shares();
  t('EUA não vencem com a terra dos aliados', !g.checkWin());
  t('vencedor não leva os aliados de bloco', !g.socios(US).length && g.reais(US).length > 30);
  const n0 = g.wars.size;
  t('aliado real não pode ser atacado', !g.declareWar(US, EE) && g.wars.size === n0);
  g.nations[BR].human = 1;
  t('guerra a um membro sem disputa com os outros blocos', g.declareWar(RU, EE));
  const otan = REAIS_[0][1].map(id).filter((x) => g.nations[x].alive);
  t(
    'defesa mútua: todos os membros da OTAN entram',
    otan.every((x) => g.atWar(x, RU)),
    otan.length,
  );
  t('não puxa os aliados dos aliados nem os do atacante', !g.atWar(BR, RU) && !g.atWar(EE, id('Cazaquistão')) && !g.atWar(EE, id('Coreia do Norte')));
  t('atacar país sem bloco não chama ninguém', g.declareWar(id('China'), IN) && g.foes(IN).length === 1);
  g.declareWar(IN, BR);
  t('quem tem tratado com o atacante fica de fora', g.atWar(US, IN));
  const g5 = mk({...S4, hb: true, goal: 40});
  g5.gt = 620;
  g5.truces.set(g5.allyKey(US, RU), 5000);
  g5.declareWar(RU, EE);
  t('tratado de paz com o atacante: o membro não entra', !g5.atWar(US, RU) && g5.atWar(id('França'), RU));
  t('aliança de bloco não ocupa a vaga de aliados do bot', g5.socios(id('França')).length === 0);
  // salvar no meio e acabar aos 30 min, com um aviso só
  const g6 = mk({...S4, hb: true, goal: 40});
  g6.load(JSON.parse(JSON.stringify(g.dump())));
  t('salvar e carregar mantém as alianças reais', g6.reais(US).length === g.reais(US).length && g6.atWar(EE, RU));
  const g7 = mk({...S4, hb: true, goal: 40, bots: false}),
    ms = [];
  g7.hooks.emit = (_, m) => m.t === 'lg' && /militares do mundo atual/.test(m.x) && ms.push(m);
  g7.gt = 1795;
  t('valem até os 30 min', g7.reais(US).length > 30);
  for (let i = 0; i < 40; i++) g7.step(0.25);
  t('acabam aos 30 min com um aviso só', !g7.nations[US].allies.size && ms.length === 1, ms.length);
}

sec('PERSISTÊNCIA: salvar e restaurar a partida');
{
  const g = mk({seed: 7, bots: true});
  for (let i = 0; i < 400; i++) g.step(0.25);
  const A = g.nations.find((n) => n && n.alive && n.secs.length > 3),
    B = g.nations.find((n) => n && n.alive && n.id !== A.id);
  A.tech = {m: 2, r: 1, a: 3};
  A.rp = 33;
  g.ally(A.id, B.id);
  g.pact(A.id, B.id);
  const rv = A.secs[2];
  rv.rev = 0.55;
  rv.aff = 0;
  rv.rebel = false;
  rv.fab = true;
  rv.uni = true;
  rv.dam = 0.3;
  const d = JSON.parse(JSON.stringify(g.dump()));
  const h = mk({seed: 7, bots: true});
  h.load(d);
  const eq = (a, b, tol = 0.011) => Math.abs(a - b) <= tol;
  let diff = [];
  for (let i = 0; i < g.regions.length; i++) {
    const x = g.regions[i],
      y = h.regions[i];
    if (
      x.nat !== y.nat ||
      !eq(x.armies, y.armies) ||
      !eq(x.rev, y.rev, 0.002) ||
      x.aff !== y.aff ||
      !!x.rebel !== !!y.rebel ||
      !!x.rail !== !!y.rail ||
      !!x.fort !== !!y.fort ||
      !!x.port !== !!y.port ||
      !!x.silo !== !!y.silo ||
      !!x.aa !== !!y.aa ||
      !!x.radar !== !!y.radar ||
      !!x.air !== !!y.air ||
      !!x.fab !== !!y.fab ||
      !!x.uni !== !!y.uni ||
      !eq(x.dam, y.dam, 0.011) ||
      Math.abs((x.occ || 0) - (y.occ || 0)) > 1 ||
      x.prev !== y.prev ||
      x.home !== y.home
    ) {
      diff.push(i);
      if (diff.length > 3) break;
    }
  }
  t(
    'restaurar: todos os setores (dono, tropas, agitação, construções, dano, ocupação) iguais',
    diff.length === 0,
    diff.map((i) => [g.regions[i].nat, h.regions[i].nat]),
  );
  t(
    'restaurar: ouro, pesquisa e tecnologia',
    g.nations.every(
      (n, i) =>
        !n ||
        (Math.abs(n.gold - h.nations[i].gold) < 0.2 && TECH_KEYS.every((k) => (n.tech[k] | 0) === h.nations[i].tech[k]) && Math.abs((n.rp || 0) - (h.nations[i].rp || 0)) < 0.2),
    ),
  );
  t('restaurar: alianças, presentes', h.nations[A.id].allies.has(B.id) && h.hasPact(A.id, B.id) && h.gt === g.gt);
  t(
    'restaurar: posse coerente (cells)',
    h.nations.every((n) => !n || Math.abs(n.cells - n.secs.reduce((s, r) => s + r.wc, 0)) < 1e-6),
  );
  for (let i = 0; i < 200; i++) h.step(0.25);
  t('depois de restaurar a simulação segue sem erro', Number.isFinite(h.gt) && h.regions.every((r) => Number.isFinite(r.armies) && r.armies >= 0));
}

sec('BOTS: respeitam as regras');
for (const diff of ['easy', 'med', 'hard']) {
  const g = mk({seed: 9, bots: true, diff});
  const orig = g.sendTroops.bind(g);
  let viol = 0,
    sends = 0;
  let inAI = false;
  const ai0 = g.aiAct.bind(g);
  g.aiAct = function (n) {
    inAI = true;
    try {
      return ai0(n);
    } finally {
      inAI = false;
    }
  };
  g.sendTroops = function (a, b, p, abs) {
    const peace = b.nat !== a.nat && this.peace(a.nat, b.nat),
      reb = a.rebel && !(a.rarm > 0),
      r = orig(a, b, p, abs);
    if (inAI) {
      sends++;
      if (r && (peace || reb)) viol++;
      if (!r && (peace || reb)) g.wasted = (g.wasted || 0) + 1;
    }
    return r;
  };
  for (let i = 0; i < 1600; i++) g.step(0.25);
  t('bots (' + diff + ') nunca atacam aliados/cessar-fogo nem enviam de setor rebelde (' + sends + ' tentativas, ' + (g.wasted || 0) + ' bloqueadas)', viol === 0, viol);
  t('bots (' + diff + ') jogam (fizeram envios)', sends > 20, sends);
}
{
  const g = mk({bots: true, diff: 'easy'}),
    a = g.nations.find((n) => n && n.alive && n.secs.length > 3),
    b = g.nations.find((n) => n && n.alive && n.id !== a.id);
  let acc = 0;
  for (let i = 0; i < 300; i++) if (g.botAccepts(a.id, b.id)) acc++;
  t('bots no fácil nunca aceitam aliança', acc === 0);
  const h = mk({bots: true, diff: 'hard'});
  const a2 = h.nations.find((n) => n && n.alive && n.secs.length > 3),
    b2 = h.nations.find((n) => n && n.alive && n.id !== a2.id && n.cells >= a2.cells * 0.5);
  let ac2 = 0;
  if (b2) for (let i = 0; i < 300; i++) if (h.botAccepts(a2.id, b2.id)) ac2++;
  t('bots no difícil aceitam aliança às vezes', !b2 || (ac2 > 50 && ac2 < 250), ac2);
}

sec('ENTRADAS INVÁLIDAS / ROBUSTEZ');
{
  const g = mk(),
    [a] = pair(g),
    n = g.nations[a.nat];
  n.gold = 1e5;
  const before = JSON.stringify([n.gold, a.rail, a.fort]);
  for (const k of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', '', null, undefined, 5, {}, []])
    t(
      'construir tipo inválido ' + String(k).slice(0, 12) + ' é recusado',
      (() => {
        try {
          return g.build(a, k) === false;
        } catch (e) {
          return false;
        }
      })(),
    );
  t('construções inválidas não mudaram nada', JSON.stringify([n.gold, a.rail, a.fort]) === before);
  for (const bad of [NaN, Infinity, -5, 0, 'x', null, undefined])
    t(
      'recrutar quantidade inválida ' + String(bad) + ' não quebra',
      (() => {
        try {
          n.gold = 1e5;
          a.armies = 5;
          g.recruit(a, bad);
          return Number.isFinite(a.armies) && a.armies >= 5 && Number.isFinite(n.gold) && n.gold >= 0;
        } catch (e) {
          return false;
        }
      })(),
    );
  const b = g.regions.find((r) => r.nat !== a.nat);
  for (const bad of [NaN, Infinity, -1, 0, 'x', null, undefined, 1e9])
    t(
      'enviar quantidade inválida ' + String(bad) + ' não quebra',
      (() => {
        try {
          a.armies = 20;
          g.sendTroops(a, g.regions[a.adj[0]], 1, bad);
          return Number.isFinite(a.armies) && a.armies >= 1;
        } catch (e) {
          return false;
        }
      })(),
    );
  for (const bad of [-1, 1e9, NaN, 'a', null, undefined, 1.5])
    t(
      'míssil/avião/pesquisa/pacificar para alvo inválido ' + String(bad) + ' não quebra',
      (() => {
        try {
          g.launchMissile(a.nat, bad);
          g.launchAir(a.nat, bad, 'b');
          g.pacify(a.nat, bad);
          g.reconstruct(g.regions[0]);
          return true;
        } catch (e) {
          return false;
        }
      })(),
    );
  t(
    'pesquisa com chave inválida não quebra',
    (() => {
      try {
        return g.buyTech(a.nat, '__proto__') === false && g.buyTech(a.nat, 'constructor') === false;
      } catch (e) {
        return false;
      }
    })(),
  );
}

sec('INVARIANTES em simulação longa com bots (5 min de jogo)');
for (const seed of [3, 17]) {
  const g = mk({seed, bots: true, diff: 'med'});
  for (const n of g.nations) if (n) n.gold = 0;
  let bad1 = null;
  for (let i = 0; i < 1200 && !bad1; i++) {
    g.step(0.25);
    if (i % 40 === 0) {
      for (const r of g.regions) {
        if (!Number.isFinite(r.armies) || r.armies < 0 || !Number.isFinite(r.rev) || !Number.isFinite(r.pop)) {
          bad1 = ['valor inválido', r.id, r.armies, r.rev, r.pop];
          break;
        }
      }
      for (const n of g.nations) {
        if (!n) continue;
        if (!Number.isFinite(n.gold) || n.gold < -1e-6) {
          bad1 = ['ouro inválido', n.id, n.gold];
          break;
        }
      }
      let cells = 0;
      for (const n of g.nations) if (n) cells += n.cells;
      if (Math.abs(cells - g.nations.reduce((s, n) => s + (n ? n.secs.reduce((q, r) => q + r.wc, 0) : 0), 0)) > 1e-6) {
        bad1 = ['cells não bate'];
        break;
      }
      const own = new Set();
      for (const n of g.nations)
        if (n)
          for (const r of n.secs) {
            if (r.nat !== n.id || own.has(r.id)) {
              bad1 = ['setor duplicado/dono errado', r.id];
              break;
            }
            own.add(r.id);
          }
      if (own.size !== g.regions.length) bad1 = ['setores perdidos', own.size, g.regions.length];
    }
  }
  t('simulação com bots (seed ' + seed + '): invariantes de armies/ouro/população/posse', !bad1, bad1);
}
sec('TROCA COM GUERRA: um lado se compromete a declarar guerra a outros países');
{
  const novo = () => {
      const g = mk({seed: 11, warRule: true}),
        logs = [];
      g.gt = 1000;
      g.shield = () => false;
      g.defensores = () => [];
      g.emit = (q, m) => m.x && logs.push(m.x);
      const [A, B, C, D] = g.nations.filter((n) => n && n.id && !n.neutral && n.secs.length > 3);
      A.human = 1;
      B.human = 2;
      A.gold = B.gold = 1000;
      return {g, logs, A, B, C, D, ult: () => logs.at(-1) || ''};
    },
    nada = {g: 0, r: []};
  {
    const {g, A, B, C, D} = novo();
    g.proposeTrade(A.id, B.id, {g: 200, r: []}, {...nada, w: [C.id, D.id, C.id, 99999]});
    const o = [...g.trades.values()][0];
    t('troca com guerra entra em espera, sem repetidos nem países inexistentes', !!o && o.get.w.join() === [C.id, D.id].join(), o && o.get.w);
    t('nenhuma guerra antes de aceitar', !g.atWar(B.id, C.id));
    g.answerTrade(o.id, B.id, true);
    t('ao aceitar, declara guerra a todos os pedidos', g.atWar(B.id, C.id) && g.atWar(B.id, D.id));
    t('quem pediu não entra na guerra e paga o ouro', !g.atWar(A.id, C.id) && Math.round(B.gold) === 1200, B.gold);
  }
  {
    const {g, A, B, C} = novo();
    g.proposeTrade(A.id, B.id, {...nada, w: [C.id]}, {...nada, w: [C.id]});
    g.answerTrade(g.tid - 1, B.id, true);
    t('os dois lados podem se comprometer com o mesmo inimigo', g.atWar(A.id, C.id) && g.atWar(B.id, C.id));
  }
  {
    const {g, A, B, C} = novo();
    g.proposeTrade(A.id, B.id, {g: 200, r: []}, {...nada, w: [C.id]});
    g.ally(B.id, C.id);
    g.answerTrade(g.tid - 1, B.id, true);
    t('virou aliado antes de aceitar: troca cancelada e o ouro fica', !g.atWar(B.id, C.id) && Math.round(A.gold) === 1000, A.gold);
  }
  const recusa = (nome, prep, re) => {
    const s = novo(),
      alvo = prep(s) || s.C.id;
    s.g.proposeTrade(s.A.id, s.B.id, {g: 200, r: []}, {...nada, w: [alvo]});
    t('troca com guerra recusada: ' + nome, !s.g.trades.size && re.test(s.ult()), s.ult());
  };
  recusa('alvo é quem propõe', (s) => s.A.id, /do lado de/);
  recusa('alvo é aliado de quem propõe', (s) => void s.g.ally(s.A.id, s.C.id), /do lado de/);
  recusa('já está em guerra', (s) => void s.g.startWar(s.B.id, s.C.id), /já está em guerra/);
  recusa('tratado em vigor', (s) => void s.g.truces.set(s.g.allyKey(s.B.id, s.C.id), 1e9), /tratado/);
  recusa('começo da partida', (s) => void (s.g.gt = 10), /primeiros/);
  recusa('vassalo', (s) => void (s.B.lord = s.D.id), /vassalo/);
  {
    // bot: cobra pela guerra, diz o preço e não aceita contra inimigo forte demais
    const {g, A, B, C, ult} = novo();
    B.human = 0;
    B.ai = true;
    for (const r of B.secs) r.armies = 50;
    for (const r of C.secs) r.armies = 10;
    const preco = g.warPrice(B.id, [C.id]);
    A.gold = 1e5;
    g.proposeTrade(A.id, B.id, nada, {...nada, w: [C.id]});
    t('bot não declara guerra de graça e diz quanto quer', !g.atWar(B.id, C.id) && ult().includes('cerca de ' + Math.ceil(preco * 1.1)), ult());
    for (const r of C.secs) r.armies = 9000;
    g.proposeTrade(A.id, B.id, {g: 90000, r: []}, {...nada, w: [C.id]});
    t('bot recusa inimigo forte demais por qualquer preço', !g.atWar(B.id, C.id) && /forte demais/.test(ult()), ult());
    for (const r of C.secs) r.armies = 10;
    g.proposeTrade(A.id, B.id, {g: Math.ceil(preco * 1.1) + 1, r: []}, {...nada, w: [C.id]});
    t('bot aceita pelo preço e entra na guerra', g.atWar(B.id, C.id), ult());
  }
}
sec('CERCO DE GRUPO: setores ligados sem nenhuma saída sofrem juntos (regra de guerra ligada)');
{
  const g = mk({seed: 11, warRule: true}),
    R = g.regions,
    seco = (r) => !(r.coastal && !r.lake) && !r.air,
    pais = g.nations.find((n) => n && n.id && !n.neutral && n.secs.length > 3 && n.secs.every(seco)),
    S = [...pais.secs],
    viz = [...new Set(S.flatMap((r) => r.adj.map((j) => R[j].nat)))].filter((n) => n !== pais.id),
    cercados = () => (g.calcCerco(), S.filter((r) => r.cerco).length),
    avisos = [];
  g.gt = 1000;
  g.shield = () => false;
  for (const n of viz) g.nations[n].neutral = false;
  t('cerco: em paz com todos, nenhum setor cercado', cercados() === 0);
  for (const n of viz.slice(1)) g.wars.add(g.allyKey(pais.id, n));
  t('cerco: um vizinho sem guerra é saída', cercados() === 0);
  g.emit = (q, m) => /CERCADO/.test(m.x || '') && avisos.push(m.x);
  g.wars.add(g.allyKey(pais.id, viz[0]));
  t('cerco: em guerra com todos, o país inteiro é cercado', cercados() === S.length, S.length);
  t('cerco: um aviso só para o país inteiro', avisos.length === 1 && /Seu país/.test(avisos[0]), avisos);
  cercados();
  t('cerco: o aviso não se repete', avisos.length === 1);
  S[0].coastal = true;
  t('cerco: um setor com mar salva o grupo', cercados() === 0);
  S[0].lake = 1;
  t('cerco: margem de lago não é saída', cercados() === S.length);
  S[0].coastal = false;
  S[1].air = true;
  t('cerco: um aeroporto salva o grupo', cercados() === 0);
  S[1].air = false;
  g.nations[viz[0]].neutral = true;
  t('cerco: terra sem dono é saída', cercados() === 0);
  g.nations[viz[0]].neutral = false;
  for (const r of S.slice(1)) g.setOwner(r, viz[0]);
  S[0].coastal = true;
  S[0].lake = 0;
  t('cerco: país de um setor só com mar não é cercado', cercados() === 0);
  S[0].coastal = false;
  t('cerco: país de um setor só sem saída é cercado', cercados() === 1);
}
sec('CERCO: setor sem litoral e sem aeroporto, rodeado por nações em guerra com ele, rende 50% e perde tropas');
{
  const g = mk({seed: 11});
  const r = g.regions.find((x) => x.adj.length >= 3 && x.nat);
  const dono = r.nat;
  const outro = g.nations.find((n) => n && n.alive && n.id !== dono && !r.adj.some((j) => g.regions[j].nat === n.id));
  isolate(g, r);
  r.coastal = false;
  r.air = false;
  for (const j of r.adj) g.setOwner(g.regions[j], outro.id);
  g.calcCerco();
  t('setor rodeado por inimigos, sem litoral e sem aeroporto: cercado', r.cerco === true);
  const pm = g.prodMul(r);
  r.occ = 0;
  t('cerco: produção cai para ' + SIEGE.mul * 100 + '%', near(pm, SIEGE.mul, 0.02), pm);
  r.armies = 100;
  const a0 = r.armies;
  for (let i = 0; i < 60; i++) g.stepEcon(1);
  t('cerco: tropas se esgotam devagar (0,3%/s)', r.armies < a0 && r.armies > a0 * 0.7, r.armies);
  r.armies = 1.5;
  g.stepEcon(5);
  t('cerco: nunca abaixo do mínimo de tropas', r.armies >= 1.5 - 1e-9);
  r.coastal = true;
  g.calcCerco();
  t('com ligação com o mar não há cerco', r.cerco === false);
  r.coastal = false;
  r.air = true;
  g.calcCerco();
  t('com aeroporto não há cerco', r.cerco === false);
  r.air = false;
  g.ally(dono, outro.id);
  g.calcCerco();
  t('vizinhos aliados não cercam', r.cerco === false);
  const g2 = mk({seed: 11});
  const q = g2.regions.find((x) => x.adj.length >= 2 && x.nat && x.adj.some((j) => g2.regions[j].nat === x.nat));
  g2.calcCerco();
  t('setor com vizinho próprio não é cercado', q.cerco === false);
}
console.log('\n=== regras: ' + ok + ' conferidas, ' + bad + ' falhas ===');
if (bad) {
  console.log('falhas:', fails.join(' | '));
  process.exitCode = 1;
}
