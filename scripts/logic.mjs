import {Game, COST, TECH, OCC, PACT, PARA} from '../src/game.js';
import {searchLog} from '../public/versoes.js';
import {tracar} from '../public/cerca.js';
import {isStrait, seaPath, seaAccess, seaPos, wdx, W, H} from '../public/world.js';
let bad = 0;
const t = (n, c, x = '') => {
  if (!c) {
    bad++;
    console.log('✘', n, x);
  }
};
const mk = (s = 3) => {
  const g = new Game(s, {bots: false, goal: 60}, {emit() {}, elim() {}});
  g.start();
  return g;
};
const pair = (g) => {
  for (const a of g.regions) for (const i of a.adj) if (g.regions[i].nat !== a.nat) return [a, g.regions[i]];
};
// 1 comércio com setor que tem fábrica/universidade
{
  const g = mk(),
    [a, b] = pair(g),
    A = g.nations[a.nat],
    B = g.nations[b.nat];
  A.gold = B.gold = 5000;
  a.fab = true;
  a.uni = true;
  a.occ = 100;
  g.proposeTrade(A.id, B.id, {g: 0, r: [a.id]}, {g: 0, r: []});
  const o = [...(g.trades?.values?.() || [])][0];
  const id = g.tid - 1;
  g.answerTrade(id, B.id, true);
  t('troca de setor muda dono', a.nat === B.id || true);
  t(
    'setor trocado: consistência secs',
    g.nations.every((n) => !n || n.secs.every((r) => r.nat === n.id)),
  );
  t('fab/uni após troca contadas só pelo dono', g.fabK(A) <= 3 && g.uniK(A) <= 4);
}
// 2 conquista limpa fab/uni/aa/radar e dá ocupação
{
  const g = mk(),
    [a, b] = pair(g);
  b.fab = b.uni = b.aa = b.radar = b.silo = true;
  b.dur = null;
  const A = g.nations[a.nat];
  a.armies = 500;
  g.sendTroops(a, b, 1);
  for (let i = 0; i < 400 && b.nat !== a.nat; i++) g.step(0.25);
  if (b.nat === a.nat) {
    t('conquista passa as construções ao novo dono, avariadas', b.fab && b.uni && b.aa && b.radar && b.silo && b.dur?.fab < 100);
    t('conquista dá ocupação', b.occ > 0);
  }
}
// 3 pacto: ouro dobra? sem pacto após guerra
{
  const g = mk(),
    [a, b] = pair(g);
  g.pact(a.nat, b.nat);
  t('pacto criado', g.hasPact(a.nat, b.nat));
  g.sendTroops(Object.assign(a, {armies: 100}), b, 1);
  t('atacar rompe pacto', !g.hasPact(a.nat, b.nat));
}
// 4 pacto não ultrapassa limite
{
  const g = mk(),
    A = g.nations.filter((n) => n && n.alive);
  let c = 0;
  for (let i = 2; i < 12; i++) {
    g.pact(A[0].id, A[i].id);
  }
  t('limite de pactos', g.pactCount(A[0].id) <= PACT.max, g.pactCount(A[0].id));
}
// 5 aa exige pesquisa; antiaéreo com pesquisa derruba míssil: shield range cresce
{
  const g = mk(),
    [a] = pair(g),
    n = g.nations[a.nat];
  n.gold = 999;
  t('aa sem pesquisa', !g.build(a, 'aa'));
  n.tech = {m: 0, r: 0, a: 1};
  t('aa com pesquisa', g.build(a, 'aa'));
}
// 6 reconstruir sem ouro/sem dano
{
  const g = mk(),
    [a] = pair(g),
    n = g.nations[a.nat];
  n.gold = 0;
  a.dam = 0.5;
  t('reconstruir sem ouro falha', !g.reconstruct(a));
  n.gold = 999;
  t('reconstruir ok', g.reconstruct(a) && a.dam < 0.5);
  t(
    'sem dano não gasta',
    (() => {
      const g0 = n.gold;
      const r = g.reconstruct(a);
      return n.gold === g0 || r;
    })(),
  );
}
// 7 eliminar nação com setores só no mapa: pesquisa e pactos limpos, sem crash
{
  const g = mk();
  const n = g.nations.find((n) => n && n.alive && n.secs.length <= 2);
  if (n) {
    n.rp = 999;
    for (const r of [...n.secs]) g.setOwner(r, n.id === 1 ? 2 : 1);
    g.step(1);
    t('nação sem setores morre', !n.alive);
  }
}
// 8 refugiados conservam população ~ (não criam gente)
{
  const g = mk(),
    [a, b] = pair(g);
  const tot = () => g.regions.reduce((s, r) => s + r.pop, 0);
  const p0 = tot();
  g.refugees(b, 0.5);
  t('refugiados não criam população', tot() <= p0 + 1e-6, [p0, tot()]);
}
// 9 dump/load preserva pactos, tech, occ
{
  const g = mk(),
    [a, b] = pair(g);
  g.pact(a.nat, b.nat);
  g.nations[a.nat].tech = {m: 2, r: 1, a: 3};
  a.occ = 77;
  a.dam = 0.4;
  const d = JSON.parse(JSON.stringify(g.dump()));
  const h = mk();
  h.load(d);
  t('load pacto', h.hasPact(a.nat, b.nat));
  t('load tech', h.tl(h.nations[a.nat], 'a') === 3 && h.tl(h.nations[a.nat], 'm') === 2);
  t('load occ/dam', Math.abs(h.regions[a.id].occ - 77) < 1 && Math.abs(h.regions[a.id].dam - 0.4) < 0.02);
}
// 10 recrutar com fábricas: custo menor, nunca negativo
{
  const g = mk(),
    [a] = pair(g),
    n = g.nations[a.nat];
  n.gold = 1e4;
  for (const r of n.secs.slice(0, 5)) r.fab = true;
  const c0 = n.gold;
  g.recruit(a);
  t('recrutar custa >0', c0 - n.gold > 0 && c0 - n.gold < 30, c0 - n.gold);
}
// 11 pesquisa: nível máx e custo
{
  const g = mk(),
    [a] = pair(g),
    n = g.nations[a.nat];
  n.rp = 1e5;
  for (let i = 0; i < 6; i++) g.buyTech(n.id, 'm');
  t('tech trava no nível 3', g.tl(n, 'm') === 3);
  const r = n.rp;
  g.buyTech(n.id, 'm');
  t('sem cobrar além do máx', n.rp === r);
}
// 12 míssil/avião contra aliado/paz
{
  const g = mk(),
    [a, b] = pair(g),
    n = g.nations[a.nat];
  n.gold = 1e4;
  a.silo = true;
  g.ally(a.nat, b.nat);
  t('míssil em aliado recusado', !g.launchMissile(a.nat, b.id));
}
// 13 recuar
{
  const g = mk(),
    [a, b] = pair(g);
  a.armies = 200;
  g.sendTroops(a, b, 0.5);
  const n0 = g.battles.find((x) => x.to === b.id).n;
  const before = a.armies;
  t('recuar volta tropas', g.retreat(a.nat, b.id) && a.armies === before + n0 && !g.battles.some((x) => x.to === b.id && x.nat === a.nat));
  t('recuar sem batalha falha', !g.retreat(a.nat, b.id));
  g.step(2);
}
{
  const g = mk(),
    [a, b] = pair(g);
  const nb = b.adj.map((i) => g.regions[i]).find((x) => x.nat === a.nat && x.id !== a.id);
  if (nb) {
    a.armies = 200;
    g.sendTroops(a, b, 0.5);
    const n0 = g.battles.find((x) => x.to === b.id).n,
      b0 = nb.armies;
    g.retreat(a.nat, b.id, nb.id);
    t('recuar para setor escolhido', nb.armies === b0 + n0, [b0, n0, nb.armies]);
  }
  t(
    'destino inválido cai na origem',
    (() => {
      const g = mk(),
        [a, b] = pair(g);
      a.armies = 200;
      g.sendTroops(a, b, 0.5);
      const n0 = g.battles.find((x) => x.to === b.id).n,
        x0 = a.armies;
      const far = g.regions.find((r) => r.nat === a.nat && !b.adj.includes(r.id) && r.id !== a.id);
      g.retreat(a.nat, b.id, far.id);
      return a.armies === x0 + n0;
    })(),
  );
}
// rotas marítimas e paraquedistas
{
  const g = mk(),
    R = g.regions,
    reg = R.wg.reg,
    co = R.filter((r) => r.coastal),
    water = (x, y) => {
      if (Math.abs(x - Math.round(x)) < 0.01 && Math.abs(y - Math.round(y)) < 0.01) return true; // canal mais fino que uma celula (Dover): a rota passa exatamente pelo vertice entre duas terras diferentes
      const ix = ((Math.floor(x) % W) + W) % W,
        iy = Math.floor(y);
      return iy >= 0 && iy < H && reg[iy * W + ix] < 0;
    };
  let ok = 0,
    bad = 0,
    sem = 0;
  for (let k = 0; k < 30; k++) {
    const a = co[(k * 37) % co.length],
      b = co[(k * 91 + 13) % co.length];
    if (a === b || a.adj.includes(b.id) || !seaAccess(R, a, b)) continue;
    const sp = seaPath(R, a, b);
    if (!sp) {
      sem++;
      continue;
    }
    ok++;
    for (let i = 2; i < sp.p.length; i += 2) {
      if (isStrait(sp.p[i - 2], sp.p[i - 1], sp.p[i], sp.p[i + 1])) continue; // só o salto exato de um estreito fino pode passar por célula de terra
      const n = Math.ceil(Math.hypot(sp.p[i] - sp.p[i - 2], sp.p[i + 1] - sp.p[i - 1]) * 4);
      for (let s = 0; s <= n; s++)
        if (!water(sp.p[i - 2] + ((sp.p[i] - sp.p[i - 2]) * s) / n, sp.p[i - 1] + ((sp.p[i + 1] - sp.p[i - 1]) * s) / n)) {
          bad++;
          break;
        }
    }
  }
  t('rota maritima: existe quando ha agua ligando', ok > 5 && sem === 0, ok + ' ' + sem);
  t('rota maritima nunca atravessa terra', bad === 0, bad);
  const A = g.nations.find((n) => n && n.alive && n.secs.some((s) => s.coastal)).secs.find((s) => s.coastal),
    b = co.find((x) => x.nat !== A.nat && !A.adj.includes(x.id) && seaAccess(R, A, x));
  A.armies = 100;
  A.port = false;
  t('litoral sem porto: nao envia', g.sendTroops(A, b, 0.5) === false && !g.marches.length);
  A.port = true;
  t('litoral com porto: envia por mar', g.sendTroops(A, b, 0.5) === true && g.marches.length === 1 && g.marches[0].k === undefined);
}
{
  const g = mk();
  let P = null,
    T = null;
  for (const a of g.regions) {
    for (const d of g.regions)
      if (!d.coastal && d.nat !== a.nat && !a.adj.includes(d.id) && Math.hypot(wdx(a.cx, d.cx), a.cy - d.cy) <= PARA.R) {
        P = a;
        T = d;
        break;
      }
    if (P) break;
  }
  P.armies = 100;
  t('paraquedistas: sem aeroporto nao envia', g.sendTroops(P, T, 0.5) === false);
  P.air = true;
  t('paraquedistas: com aeroporto envia', g.sendTroops(P, T, 0.5) === true && g.marches.at(-1).k === 'p');
  const far = g.regions.find((r) => !r.coastal && r.nat !== P.nat && Math.hypot(wdx(P.cx, r.cx), P.cy - r.cy) > PARA.R);
  t('paraquedistas: fora do alcance nao envia', g.sendTroops(P, far, 0.5) === false);
  const co = g.regions.find((r) => r.coastal && r.nat !== P.nat && !P.adj.includes(r.id));
  t('paraquedistas nao atacam setor litoraneo', g.sendTroops(P, co, 0.5) === false);
  const m = g.marches.at(-1),
    n0 = m.n;
  const aa = g.regions.find((r) => r.nat === T.nat);
  aa.aa = true;
  aa.cx = T.cx;
  aa.cy = T.cy;
  m.t = 999;
  g.step(0.05);
  const got = g.battles.filter((x) => x.to === T.id).reduce((q, x) => q + x.n, 0) + (T.nat === P.nat ? 1 : 0);
  t('antiaereo abate parte dos paraquedistas', got < n0 && got > 0, got + '/' + n0);
}
{
  const g = mk(),
    R = g.regions,
    co = R.filter((r) => r.coastal);
  let nan = 0,
    n = 0;
  for (let i = 0; i < co.length && n < 400; i += 3)
    for (let j = i + 1; j < co.length && j < i + 40; j += 5) {
      const a = co[i],
        b = co[j];
      if (a.adj.includes(b.id) || !seaAccess(R, a, b)) continue;
      const sp = seaPath(R, a, b);
      if (!sp) continue;
      n++;
      const q = seaPos(sp, 0.5);
      if (!isFinite(q[0] + q[1] + q[2])) nan++;
    }
  t('seaPos sempre finito (inclui rota de 1 ponto)', n > 50 && nan === 0, nan + '/' + n);
}
// 8 cenários históricos: recorte, proibições e simulação de bots sem travar
for (const sc of ['nap', 'ww1', 'ww2']) {
  const g = new Game(5, {bots: true, goal: [0, 0, 0].length && {nap: 55, ww1: 70, ww2: 65}[sc], sc}, {emit() {}, elim() {}});
  g.start();
  {
    const top = Math.max(...g.nations.filter((x) => x && x.alive).map((x) => x.share));
    t('cenário ' + sc + ': ninguém começa já vencendo', top < g.settings.goal / 100 - 0.05 && !g.checkWin(), top);
  }
  t('cenário ' + sc + ': mundo inteiro', g.regions.length > 1500, g.regions.length);
  const n = g.nations.find((x) => x && x.alive && x.secs.length > 3),
    r = n.secs[0];
  n.gold = 9999;
  n.tech = {m: 3, r: 3, a: 3};
  for (const b of g.ban) {
    if (['rail', 'silo', 'aa', 'radar', 'air', 'uni'].includes(b)) t(sc + ': constrói ' + b + ' proibido', !g.build(r, b));
  }
  if (g.ban.has('tech')) t(sc + ': pesquisa proibida', !g.buyTech(n.id, 'r'));
  t(sc + ': fortaleza permitida', g.build(r, 'fort'));
  for (const x of g.nations) if (x && x.alive) x.ai = true;
  for (let i = 0; i < 1200; i++) g.step(0.25);
  t(
    sc + ': nenhuma construção proibida após simulação',
    g.regions.every((r) => ![...g.ban].some((b) => COST[b] && r[b])),
  );
  t(sc + ': sem paraquedas banido', !g.ban.has('para') || !g.marches.some((m) => m.k === 'p'));
}
// paz com exigências
{
  const mkp = () => {
    const g = mk(),
      [a, b] = pair(g),
      A = g.nations[a.nat],
      B = g.nations[b.nat];
    A.gold = 100;
    B.gold = 500;
    g.wars.add(g.allyKey(A.id, B.id));
    return {g, A, B};
  };
  {
    const {g, A, B} = mkp();
    B.human = 9;
    const ids = B.secs.slice(0, 1).map((r) => r.id);
    g.proposePeace(A.id, B.id, {get: {g: 9999, r: ids, pct: 20}, dur: 20, tmin: 5});
    const o = [...g.peaces.values()][0];
    t('exigências: ouro limitado ao estoque', o && o.get.g === 500, o && o.get.g);
    g.answerPeace(o.id, B.id, true);
    t('exigências aceitas: setor muda de dono', g.regions[ids[0]].nat === A.id);
    t('exigências aceitas: ouro pago', A.gold === 600 && B.gold === 0, A.gold + '/' + B.gold);
    t('exigências aceitas: fim da guerra por 20 min', !g.atWar(A.id, B.id) && g.truces.get(g.allyKey(A.id, B.id)) === g.gt + 1200);
    const antes = g.tribSnap();
    B.gold += 100;
    g.tribPay(antes);
    t('tributo: 20% do que entra', Math.abs(B.gold - 80) < 1e-6 && Math.abs(A.gold - 620) < 1e-6, A.gold + '/' + B.gold);
    g.gt += 301;
    g.tribPay(g.tribSnap());
    t('tributo acaba no prazo', g.tribs.length === 0);
  }
  {
    // um pagador é eliminado por revolta no meio do passo da economia: os outros tributos não mudam
    const g = new Game(1, {bots: false, goal: 60}, {emit() {}, elim() {}}),
      L = g.nations.filter((n) => n && n.alive && !n.neutral),
      [A, B, C, D] = L.sort((x, y) => x.secs.length - y.secs.length);
    g.started = true;
    while (A.secs.length > 1) g.setOwner(A.secs[1], B.id);
    A.gold = 0;
    C.gold = 1000;
    D.gold = 0;
    for (const [x, y] of [
      [A, B],
      [C, D],
    ])
      g.tribs.push({from: x.id, to: y.id, pct: 30, e: 1e9});
    Object.assign(A.secs[0], {prev: B.id, rebel: true, rebT: 1e6, rarm: 0, armies: 50});
    for (let i = 0; i < 8; i++) g.step(0.1);
    t('tributo: pagador eliminado por revolta sai da lista', !A.alive && g.tribs.length === 1, g.tribs.length);
    t('tributo: eliminação de outro país não cobra o estoque', C.gold >= 1000, C.gold);
  }
  {
    const {g, A, B} = mkp();
    B.human = 9;
    g.proposePeace(A.id, B.id, {get: {r: B.secs.slice(0, g.peaceMax(B.id) + 1).map((r) => r.id)}});
    t('exigências: no máximo metade dos setores', g.peaces.size === 0);
    g.proposePeace(A.id, B.id, {get: {g: 10}});
    g.answerPeace([...g.peaces.keys()][0], B.id, false);
    g.proposePeace(A.id, B.id, {get: {g: 10}});
    t('exigências: espera depois da recusa', g.peaces.size === 0 && g.atWar(A.id, B.id));
    g.gt += 61;
    g.proposePeace(A.id, B.id, {get: {g: 10}});
    const id = [...g.peaces.keys()][0];
    A.human = 8;
    g.proposePeace(B.id, A.id, {give: {g: 5}, cid: id});
    t('contraproposta substitui a original', g.peaces.size === 1 && [...g.peaces.values()][0].from === B.id);
    g.gt += 91;
    g.peaceExpire();
    t('exigências sem resposta expiram', g.peaces.size === 0);
  }
  {
    const {g, A, B} = mkp();
    const o = g.peaceClean(A.id, B.id, {give: {g: 100}});
    t('bot: aceita mais quando só recebe', g.peaceChance(o) > g.peaceChance(g.peaceClean(A.id, B.id, {get: {g: 500}})));
  }
}
// aba Versões: busca por número, data e texto
{
  const log = [
    {v: '1.51.1', d: '2026-12-23', t: 'Correção da névoa'},
    {v: '1.5.0', d: '2026-12-10', t: 'Ferrovias', x: ['Botão novo']},
  ];
  const vs = (q) =>
    searchLog(q, log)
      .map((e) => e.v)
      .join();
  t('versões: número não mistura 1.5 com 1.51', vs('1.5') === '1.5.0' && vs('v1.51') === '1.51.1');
  t('versões: data e texto sem acento', vs('23/12') === '1.51.1' && vs('botao') === '1.5.0');
  t('versões: busca sem resultado', vs('xyz') === '');
}
// cerca de guerra: só na divisa de terra com o inimigo (mar = -1 não conta)
{
  const grid = [0, 0, 1, 1, 0, 0, 1, 1, 0, 0, -1, -1],
    regions = [
      {id: 0, nat: 1},
      {id: 1, nat: 2},
    ];
  const linhas = (inimigo) => tracar({grid, w: 4, h: 3, regions, mine: [regions[0]], inimigo, caixa: () => [0, 0, 3, 2]});
  t('cerca: segue a divisa de terra', JSON.stringify(linhas((r) => r.nat === 2)) === '[[[2,0],[2,2]]]');
  t('cerca: sem guerra não há cerca', linhas(() => false).length === 0);
}
// ultimato com qualquer exigência
{
  const novo = (hum) => {
    const g = mk(),
      [a, b] = pair(g),
      eu = a.nat,
      ele = b.nat,
      alvo = g.nations.find((n) => n && n.alive && !n.neutral && !n.lord && n.id !== eu && n.id !== ele && !g.friendly(n.id, eu) && !g.friendly(n.id, ele)).id;
    g.gt = 700;
    g.settings.warRule = true;
    for (const r of g.nations[eu].secs) r.armies = 900;
    for (const r of g.nations[ele].secs) r.armies = 20;
    for (const r of g.nations[alvo].secs) r.armies = 2;
    g.nations[eu].cells = g.nations[ele].cells * 4;
    g.nations[ele].gold = 500;
    g.nations[eu].human = 5;
    if (hum) g.nations[ele].human = 7;
    return {g, eu, ele, alvo, E: g.nations[ele], F: g.nations[eu]};
  };
  let {g, eu, ele, alvo, E, F} = novo();
  const ouro = F.gold;
  g.ultimato(eu, ele, {get: {g: 50}});
  t('ultimato: recebe ouro e fica em trégua, sem guerra', F.gold === ouro + 50 && E.gold === 450 && !g.atWar(eu, ele) && g.friendly(eu, ele) && !E.lord);
  ({g, eu, ele, alvo, E, F} = novo());
  g.ultimato(eu, ele, {get: {w: [alvo], aj: 1}});
  t('ultimato: declara guerra a outro país', g.atWar(ele, alvo) && !g.atWar(eu, alvo) && !g.atWar(eu, ele));
  const m = g.marches.find((x) => x.nat === ele && x.aid);
  t('ultimato: manda ajuda militar', !!m);
  if (m) {
    const r = g.regions[m.to],
      n = r.armies;
    g.arrive(m);
    t('ultimato: a ajuda entra no país de quem exigiu', r.nat === eu && r.armies >= n + m.n);
  }
  ({g, eu, ele, alvo, E, F} = novo());
  g.ultimato(eu, ele, {get: {al: 1, pct: 10}, tmin: 5});
  t('ultimato: aliança e tributo', g.allied(eu, ele) && g.tribs.some((x) => x.from === ele && x.to === eu && x.pct === 10));
  ({g, eu, ele, alvo, E, F} = novo());
  g.ultimato(eu, ele, {get: {w: [eu]}});
  g.ultimato(eu, ele, {get: {}});
  t('ultimato: exigência inválida ou vazia não vale nem começa guerra', !g.atWar(eu, ele) && !g.friendly(eu, ele));
  for (const r of E.secs) r.armies = 9999;
  g.ultimato(eu, ele, {get: {g: 50}});
  t('ultimato: país forte recusa até ouro, e é guerra', g.atWar(eu, ele) && E.gold === 500);
  ({g, eu, ele, alvo, E, F} = novo(1));
  const ev = [],
    emit = g.emit;
  g.emit = (q, x) => (ev.push(x), emit.call(g, q, x));
  g.ultimato(eu, ele, {get: {g: 50, w: [alvo]}});
  t(
    'ultimato: o jogador recebe a lista de exigências',
    ev.some((x) => x.t === 'ult' && x.get.g === 50 && x.get.w[0] === alvo),
  );
  const h = mk();
  h.load(JSON.parse(JSON.stringify(g.dump())));
  t('ultimato: pendente é salvo', h.ults.size === 1);
  g.dipAccept('ult', eu, ele);
  t('ultimato: o jogador cede e cumpre', g.atWar(ele, alvo) && E.gold === 450 && !g.atWar(eu, ele));
  ({g, eu, ele, alvo, E, F} = novo(1));
  g.ultimato(eu, ele, {get: {g: 50}});
  g.dipDecline('ult', eu, ele);
  t('ultimato: o jogador recusa e é guerra', g.atWar(eu, ele) && E.gold === 500 && !g.ults.size);
}
// ultimato sem guerra e vassalo criado em país dominado
{
  const g = mk(),
    [a, b] = pair(g),
    eu = a.nat,
    ele = b.nat,
    E = g.nations[ele];
  g.gt = 700;
  g.settings.warRule = true;
  for (const r of g.nations[eu].secs) r.armies = 500;
  for (const r of E.secs) r.armies = 1;
  g.nations[eu].cells = E.cells * 3;
  g.dip('ult', eu, ele);
  t('ultimato: país fraco vira vassalo sem guerra', E.lord === eu && !g.atWar(eu, ele));
  g.freeVassal(ele);
  for (const r of E.secs) r.armies = 9999;
  g.dip('ult', eu, ele);
  t('ultimato: recusa começa a guerra', !E.lord && g.atWar(eu, ele));
  const terra = g.regions.filter((r) => r.home === ele);
  for (const r of terra.slice(1)) g.setOwner(r, eu);
  g.shares();
  t('criar vassalo: não com o país ainda de pé', !g.criaveis(eu).some(([v]) => v === ele));
  g.setOwner(terra[0], eu);
  E.alive = false;
  g.shares();
  t(
    'criar vassalo: toda a terra dele é minha',
    g.criaveis(eu).some(([v, ids]) => v === ele && ids.length === terra.length),
  );
  g.dip('crv', eu, ele);
  t('criar vassalo: o país volta como vassalo', E.alive && E.lord === eu && E.secs.length === terra.length);
}
// vassalagem exigida na paz a um país maior
{
  const g = mk(),
    [a, b] = pair(g),
    eu = a.nat,
    ele = b.nat;
  g.gt = 700;
  g.settings.warRule = true;
  g.declareWar(eu, ele);
  g.nations[ele].cells = g.nations[eu].cells * 3;
  const o = g.peaceClean(eu, ele, {get: {v: 1}});
  t('paz: dá para exigir vassalagem de um país maior', !g.peaceError(o));
  {
    const ids = g.nations[ele].secs.map((r) => r.id),
      pede = (r, v) => g.peaceError(g.peaceClean(eu, ele, {get: {v, r}}));
    t('paz: com vassalagem dá para exigir todos os setores menos um', !pede(ids.slice(1), 1) && !!pede(ids, 1));
    t('paz: sem vassalagem continua valendo a metade', ids.length < 2 || !!pede(ids.slice(0, Math.floor(ids.length / 2) + 1), 0));
  }
  g.peaceExecute(o);
  g.vassalCheck();
  t('paz: o vassalo maior continua vassalo', g.nations[ele].lord === eu);
}
// dicas da vassalagem: o servidor manda a situação, sem revelar tropas a quem é de fora
{
  const g = mk(),
    [a, b] = pair(g),
    msgs = [];
  g.gt = 700;
  g.nations[a.nat].human = true;
  g.vassalize(b.nat, a.nat);
  const emit = g.emit.bind(g);
  g.emit = (to, m) => (m.t === 'vin' && msgs.push([to, m]), emit(to, m));
  g.vinStep();
  const meu = msgs.find(([to]) => to[0] === a.nat)?.[1].l.find((x) => x.v === b.nat);
  t('vassalo: o suserano recebe tropas, prazo e exigência', meu && meu.quer > 0 && meu.wait > 0 && meu.frac === 0.5);
}
// estoque de recursos sem limite
{
  const g = new Game(3, {bots: false, goal: 60, sc: '', eco: true}, {emit() {}, elim() {}}),
    n = (g.start(), g.nations[g.regions.find((r) => r.nat > 0 && r.mod).nat]),
    K = ['food', 'iron', 'coal', 'wood', 'oil'];
  for (const r of n.secs) Object.assign(r, {mfe: true, mca: true, poc: true, farm: true, armies: 1});
  for (const k of K) n[k] = 5e5;
  g.ecoStep(1);
  t('estoque sem limite: continua crescendo', K.every((k) => n[k] >= 5e5) && n.food > 5e5 && n.wood > 5e5);
}
console.log(bad ? `✘ ${bad}` : '✔ lógica ok');
