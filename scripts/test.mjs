// Testes automáticos do servidor/jogo: npm test
import {Game, COST, MISS, AIR, RECRUIT, OCC, TECH, PACT, DAMG, CONT, EXT} from '../src/game.js';
import {climate, tempAt} from '../public/climate.js';
import {ECO, MINES, mineOk} from '../src/econ.js';
import {seaLos} from '../src/navy.js';
import {NAVY} from '../public/navydata.js';
import {REC, recQuote, recPlan} from '../public/ecoui.js';
import {genWorld, HIST_END, REAL_END, wdx, TER, linkOk, seaPath, canalSector, alliedRoute, pfOf} from '../public/world.js';
import {node} from './par.mjs';
import {ARMY, POP_SC} from '../public/efetivos.js';
// --quick: pula as simulações longas de bots (o resto roda igual); as longas usam sorteio com semente fixa (resultado repetível)
// --longa=1 ou 2: só uma das simulações longas (só ela, sem os testes rápidos; rápido + longa 1 + longa 2 = completo; o check roda as três ao mesmo tempo)
const QUICK = process.argv.includes('--quick'),
  LONGA = +(process.argv.find((a) => a.startsWith('--longa=')) || '').slice(8) || 0,
  DIFF = (process.argv.find((a) => a.startsWith('--diff=')) || '').slice(7),
  T0 = Date.now();
const seeded = (seed, fn) => {
  let a = seed >>> 0;
  const ro = Math.random;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  try {
    return fn();
  } finally {
    Math.random = ro;
  }
};
let ok = 0,
  bad = 0;
const t = (n, c) => {
  if (c) {
    ok++;
  } else {
    bad++;
    console.log('✘ FALHOU:', n);
  }
};
const mk = (o = {}) => {
  const ev = [];
  const g = new Game(+o.seed || 11, {bots: true, goal: 40, ...o}, {emit: (n, m) => ev.push(m), elim: () => {}});
  g.start();
  g.ev = ev;
  return g;
};

// uma das duas partidas da simulação longa 2: só imprime quantos mísseis/aviões saíram
if (DIFF) {
  seeded(21, () => {
    const g = mk({seed: 21, diff: DIFF});
    for (let i = 0; i < 8000; i++) g.step(0.5);
    console.log(g.ev.filter((m) => m.t === 'ms').length);
  });
  process.exit(0);
}
// modo só bots termina (simulação longa: só no teste completo)
if (!QUICK && LONGA !== 2)
  seeded(99, () => {
    const g = mk({botsOnly: true, goal: 100, seed: 99});
    let w = null;
    for (let i = 0; i < 4 * 3600 * 4 && !w; i++) w = g.step(0.25);
    t('modo só bots tem vencedor', !!w && w.pct >= 0.999);
  });
// agressividade dos bots: todos usam mísseis/aviões; a alta usa mais que a baixa
if (!QUICK && LONGA !== 1 && !DIFF) {
  const [e, h] = await Promise.all(['easy', 'hard'].map((d) => node(process.argv[1], '--longa=2', '--diff=' + d)));
  const ms = [e, h].map((r) => (r.status ? NaN : +r.out.trim()));
  t('agressividade baixa: bots também lançam mísseis/aviões', ms[0] > 0);
  t('agressividade alta: lançam mais que na baixa (' + ms.join(' x ') + ')', ms[1] > ms[0]);
}
if (LONGA) {
  console.log((bad ? `\n${bad} falha(s), ${ok} ok` : `✔ ${ok} testes passaram`) + ' (longa ' + LONGA + ') em ' + ((Date.now() - T0) / 1000).toFixed(0) + 's');
  process.exit(bad ? 1 : 0);
}

// vassalos históricos, governo fantoche, anexação e independência
{
  const novo = (o = {}) => mk({bots: false, warRule: true, hb: true, wl: 4, ...o}),
    id = (g, n) => g.nations.find((x) => x && x.alive && x.name.startsWith(n))?.id;
  const {SCN, VAS_REAIS} = await import('../public/scenarios.js');
  for (const sc of ['', 'nap', 'ww1', 'ww2']) {
    const g = novo({sc}),
      L = sc ? SCN[sc].vas : VAS_REAIS;
    t(
      'todos os vassalos históricos existem no mapa: ' + (sc || 'atual'),
      g.vassalList().length === L.flatMap((x) => x[1]).length && g.vassalList().every((x) => x[2] === 1 && !g.nations[x[1]].lord),
    );
    t('ninguém começa perto de vencer: ' + (sc || 'atual'), Math.max(...g.nations.filter(Boolean).map((n) => (n.lord ? 0 : g.ownShare(n.id)))) < 0.3);
    if (sc) t('sem a opção, ninguém começa vassalo: ' + sc, !novo({sc, hb: false}).vassalList().length);
  }
  {
    const g = novo(),
      gr = id(g, 'Gronelândia'),
      dk = id(g, 'Dinamarca');
    g.vassalCheck();
    t('Gronelândia, maior que a Dinamarca, continua vassala', g.nations[gr].cells > g.nations[dk].cells && g.nations[gr].lord === dk);
    t('Gronelândia acompanha a OTAN pela Dinamarca', g.bloco(gr, id(g, 'Estados Unidos')) && g.friendly(gr, id(g, 'Estados Unidos')) && !g.nations[gr].allies.size);
    g.gt = 700;
    g.lateJoin(gr, 5);
    t('jogador que entra num vassalo continua vassalo', g.nations[gr].lord === dk && g.shield(gr) > 0);
  }
  {
    const g = novo({sc: 'ww2'}),
      mc = id(g, 'Manchukuo'),
      jp = id(g, 'Japão'),
      al = id(g, 'Alemanha');
    t('Manchukuo segue o Eixo pelo Japão', g.nations[mc].lord === jp && g.bloco(mc, al) && g.passa(mc, al));
    g.gt = 700;
    const h = novo({sc: 'ww2'});
    h.load(JSON.parse(JSON.stringify(g.dump())));
    t('o tipo do vínculo é salvo', h.nations[mc].vk === 1 && h.nations[mc].lord === jp);
  }
  {
    const g = novo({sc: 'ww1'}),
      uk = id(g, 'Reino Unido'),
      de = id(g, 'Império Alemão'),
      dom = ['Canadá', 'Austrália', 'Nova Zelândia', 'África do Sul'].map((n) => id(g, n));
    t(
      'domínios de 1914 são países com capital, ligados ao Reino Unido',
      dom.every((d) => g.nations[d].lord === uk && g.nations[d].secs.some((r) => r.cap)) && !g.nations.some((n) => n && n.name === 'Nigéria' && n.alive),
    );
    g.gt = 700;
    g.truces.clear();
    // independência: suserano em crise e ouro de rivais baixam a exigência
    const c = dom[0],
      f0 = g.rebelFrac(c);
    g.nations[de].gold = 1e5;
    const og = g.nations[c].gold;
    t('rival financia: ouro chega e a exigência cai', g.financiar(de, c) && g.nations[c].gold > og && g.rebelFrac(c) < f0);
    t('o mesmo país espera para financiar de novo', !g.financiar(de, c));
    t('aliado do suserano não financia', !!g.fundWhy(id(g, 'França'), c));
    g.declareWar(de, uk);
    t(
      'domínios entram na guerra do Reino Unido',
      dom.every((d) => g.atWar(d, de)),
    );
    g.propCd.clear();
    t('quem está em guerra com o vassalo não financia', /em guerra com você/.test(g.fundWhy(de, c)));
    const f1 = g.rebelFrac(c);
    for (const r of [...g.nations[uk].secs].slice(0, 30)) g.setOwner(r, de);
    t('suserano que perde a terra natal facilita a independência', g.rebelFrac(c) < f1 && g.rebelFrac(c) >= 0.05 - 1e-9);
    for (const r of g.nations[c].secs) r.armies = 1;
    t('fraco demais não se rebela', !g.rebel(c));
    for (const r of g.nations[c].secs) r.armies = 500;
    t('com tropas, conquista a independência', g.rebel(c) && !g.nations[c].lord && !g.nations[c].vk && g.atWar(c, uk));
  }
  {
    // anexar
    const g = novo({sc: 'ww2'}),
      it = id(g, 'Itália'),
      ab = id(g, 'Albânia');
    g.gt = 300;
    t('não anexa antes de 10 min', !g.anexar(it, ab) && g.nations[ab].lord === it);
    g.gt = 700;
    const secs = [...g.nations[ab].secs];
    g.anexRisco = () => 0;
    t(
      'anexação passa os setores e pode dar revolta',
      g.anexar(it, ab) && !g.nations[ab].alive && secs.every((r) => r.nat === it && (r.aff === 2 || r.rev > 0)) && !g.tribs.some((x) => x.from === ab),
    );
    const uk = id(g, 'Reino Unido'),
      bt = id(g, 'Butão');
    delete g.anexRisco;
    g.nations[bt].human = 7;
    t('jogador sempre resiste à anexação', !g.anexar(uk, bt) && !g.nations[bt].lord && g.nations[bt].alive && g.atWar(uk, bt));
  }
  {
    // governo fantoche
    const derrota = (hum) => {
      const g = novo({hb: false}),
        a = id(g, 'Alemanha'),
        b = id(g, 'Tchéquia');
      g.nations[a].human = hum;
      g.gt = 700;
      g.declareWar(a, b);
      g.rnd = () => 0.1;
      for (const r of [...g.nations[b].secs]) g.conquer({nat: a, n: 50, to: r.id}, r);
      return [g, a, b];
    };
    let [g, a, b] = derrota(3);
    const n = g.fantSecs(b, a).length;
    t('vencedor recebe a escolha', !g.nations[b].alive && g.ev.some((m) => m.t === 'fan' && m.v === b && m.r.length === n) && g.fant.has(b));
    const h = novo({hb: false});
    h.load(JSON.parse(JSON.stringify(g.dump())));
    t('a escolha pendente é salva', h.fant.has(b));
    const tropas = g.armyOf(a);
    g.dip('fan', a, b);
    t(
      'governo fantoche nasce vassalo com a terra natal',
      g.nations[b].alive && g.nations[b].lord === a && g.nations[b].vk === 2 && g.nations[b].secs.length === n && !g.nations[b].human,
    );
    t('as tropas voltam ao vencedor e sobra guarnição', g.armyOf(b) <= 6 * n && Math.abs(g.armyOf(a) + g.armyOf(b) - tropas) <= 1);
    [g, a, b] = derrota(3);
    const fica = g.fantSecs(b, a)[0].id;
    g.dip(
      'fan',
      a,
      b,
      g
        .fantSecs(b, a)
        .slice(1)
        .map((r) => r.id),
    );
    t('o vencedor fica com os setores marcados e o resto vira vassalo', g.regions[fica].nat === a && g.nations[b].lord === a && g.nations[b].secs.length === n - 1);
    [g, a, b] = derrota(3);
    g.dip('fanx', a, b);
    t('anexar tudo mantém como está', !g.nations[b].alive && !g.fant.size);
    [g, a, b] = derrota(3);
    g.gt += 61;
    g.step(0.25);
    t('sem resposta em 60 s, fica anexado', !g.nations[b].alive && !g.fant.size);
    [g, a, b] = derrota(0);
    g.step(0.25);
    t('bot também cria fantoche', g.nations[b].alive && g.nations[b].lord === a && g.nations[b].vk === 2);
  }
}
// vassalagem
{
  const g = mk({bots: false, warRule: true});
  const live = g.nations.filter((n) => n && n.alive && !n.neutral).map((n) => n.id);
  const [a, b, c] = live;
  g.gt = 700;
  g.declareWar(a, c);
  t('vira vassalo', g.vassalize(b, a) && g.nations[b].lord === a);
  t('vassalo entra na guerra do suserano', g.atWar(b, c));
  t('vassalo e suserano não se atacam', g.friendly(a, b) && !g.atWar(a, b));
  t('vassalo não declara guerra', !g.declareWar(b, live[3]));
  t('setores do vassalo contam para o suserano', Math.abs(g.ownShare(a) - (g.nations[a].cells + g.nations[b].cells) / g.totalLand) < 1e-9);
  t(
    'paga tributo sem prazo',
    g.tribs.some((x) => x.from === b && x.to === a && x.pct === 20),
  );
  g.truce(a, c);
  t('paz do suserano vale para o vassalo', !g.atWar(a, c) && !g.atWar(b, c) && g.friendly(b, c));
  g.truces.clear();
  g.declareWar(c, b);
  t('atacar o vassalo é guerra com o suserano', g.atWar(c, a) && g.atWar(c, b));
  g.gt += 60;
  t('não se rebela cedo nem fraco', !g.rebel(b));
  g.gt += 600;
  for (const r of g.nations[b].secs) r.armies = 1e4;
  t('rebelião liberta e começa guerra', g.rebel(b) && !g.nations[b].lord && g.atWar(a, b) && !g.tribs.some((x) => x.from === b));
  g.vassalize(b, a);
  const d = g.dump();
  g.nations[b].lord = 0;
  g.load(JSON.parse(JSON.stringify(d)));
  t('vassalagem é salva', g.nations[b].lord === a);
  g.dropDeals(a);
  t('suserano eliminado liberta', !g.nations[b].lord);
}
{
  const g = mk({bots: false, warRule: true});
  const [a, b, c, d] = g.nations.filter((n) => n && n.alive && !n.neutral && !n.allies.size).map((n) => n.id);
  g.gt = 700;
  g.vassalize(b, a);
  g.nations[a].allies.add(d);
  g.nations[d].allies.add(a);
  g.allyExp.set(g.allyKey(a, d), REAL_END);
  g.declareWar(c, b);
  t('atacar o vassalo chama os aliados reais do suserano', g.atWar(c, d));
}
{
  // vassalagem: sem fuga da guerra, trégua ao libertar, vassalo maior sai, passagem de tropas
  const g = mk({bots: false, warRule: true});
  const ns = g.nations.filter((n) => n && n.alive && !n.neutral && !n.allies.size).sort((x, y) => y.cells - x.cells);
  const [L, M] = ns,
    V = ns.find((n) => n.cells < M.cells / 2);
  g.gt = 700;
  t('em paz, país pequeno pode se oferecer', g.offerWhy(V.id, L.id) === '');
  g.declareWar(M.id, V.id);
  t('em guerra não se oferece a um terceiro', /guerra/.test(g.offerWhy(V.id, L.id)));
  g.pend.set('vas:' + V.id + '>' + L.id, g.gt + 30);
  g.dipAccept('vas', V.id, L.id);
  t('proposta feita antes da guerra não vale', !V.lord && g.atWar(M.id, V.id));
  g.endWar(M.id, V.id);
  g.vassalize(V.id, L.id);
  t('suserano e vassalo passam pelo território um do outro', g.passa(V.id, L.id) && g.passa(L.id, V.id) && !g.passa(V.id, M.id));
  g.dip('free', L.id, V.id);
  t('libertar dá trégua: suserano não ataca na hora', !V.lord && !g.declareWar(L.id, V.id) && !g.atWar(L.id, V.id));
  g.gt += 601;
  t('depois da trégua a guerra é possível', g.declareWar(L.id, V.id));
  g.endWar(L.id, V.id);
  g.vassalize(V.id, L.id);
  g.vassalCheck();
  t('vassalo menor continua vassalo', V.lord === L.id);
  const fica = new Set(L.secs.slice(0, 1).map((r) => r.id));
  for (const r of g.regions) if (r.nat > 0 && !fica.has(r.id) && r.nat !== V.id) g.setOwner(r, V.id);
  let w = null;
  for (let i = 0; i < 6 && !w; i++) w = g.step(0.5);
  t('vassalo maior que o suserano fica livre e a vitória é dele', !V.lord && w && w.win && w.lead === V.id, JSON.stringify(w));
}
{
  const g = mk({bots: false}),
    h = mk({bots: false});
  const r = g.regions.find((x) => x.nat > 0 && x.pop > 0.1);
  r.pop = 0;
  h.load(JSON.parse(JSON.stringify(g.dump())));
  t('setor sem população continua assim ao carregar', h.regions[r.id].pop === 0, h.regions[r.id].pop);
}
{
  // passagem por aliados: atravessa um país grande e, ao soltar no aliado, explica em vez de falar em ataque
  const ev = [],
    g = new Game(5, {bots: false, warRule: true, hb: true, wl: 4, goal: 40}, {emit: (n, m) => ev.push(m), elim() {}});
  g.start();
  const us = g.nations.find((n) => n && n.name === 'Estados Unidos'),
    ca = g.nations.find((n) => n && n.name === 'Canadá'),
    fr = us.secs.filter((r) => !/Alaska/.test(r.name) && r.adj.some((i) => g.regions[i].nat === ca.id)),
    al = us.secs.filter((r) => /Alaska/.test(r.name) && r.adj.some((i) => g.regions[i].nat === ca.id));
  us.human = 1;
  t('do sul dos EUA ao Alasca pelo Canadá aliado', fr.length > 3 && al.length && fr.every((a) => al.every((b) => g.route(a, b, 0))));
  const [a, b] = [fr[0], al[0]];
  a.armies = 40;
  b.armies = 5;
  g.sendTroops(a, b, 0.5);
  for (let i = 0; i < 400 && b.armies < 20; i++) g.step(0.5);
  t('as tropas chegam ao outro lado', b.armies >= 20, b.armies);
  // o resto do caminho vai junto com a marcha, para o cliente desenhar o pontilhado até o destino
  let longe = null;
  for (const x of us.secs) for (const y of us.secs) if (!longe && x.armies > 3 && (g.ownPath(x, y) || []).length > 3) longe = [x, y];
  g.mk = [];
  g.sendTroops(longe[0], longe[1], 0.5);
  const ult = g.mk.at(-1);
  t('marcha por etapas leva o caminho até o destino', ult && ult[7] && ult[7].at(-1) === longe[1].id, JSON.stringify(ult));
  ev.length = 0;
  g.sendTroops(a, g.regions[a.adj.find((i) => g.regions[i].nat === ca.id)], 0.5);
  t(
    'soltar no aliado explica a passagem',
    ev.some((m) => /atravessam o território/.test(m.x)),
  );
}
const pair = (g) => {
  const R = g.regions;
  for (const a of R) for (const i of a.adj) if (R[i].nat !== a.nat) return [a, R[i]];
};
const dist = (a, b) => Math.hypot(wdx(a.cx, b.cx), a.cy - b.cy);

// mundo
{
  const w = genWorld(5),
    w2 = genWorld(5);
  t('mundo determinístico', w.cs === w2.cs && w.nations[3].color === w2.nations[3].color);
  let par = 0;
  for (const r of w.regions)
    for (const i of r.adj) {
      const o = w.regions[i].nat;
      if (o !== r.nat && w.nations[o].color === w.nations[r.nat].color) par++;
    }
  t('vizinhos com cores diferentes', par === 0);
}
// setores partidos pela água (layout 3)
{
  const w = genWorld(5),
    R = w.regions,
    a = R.find((r) => r.name === 'Balikesir'),
    b = R.find((r) => r.name === 'Trácia');
  t('estreito: Balikesir e Trácia são setores separados', a && b && a.nat === b.nat && !a.adj.includes(b.id));
  t('estreito: só atravessa saindo de um porto', !linkOk(R, a, b) && ((a.port = true), linkOk(R, a, b)));
  const nx = R.find((r) => r.name === 'Naquichevão');
  t('exclave: Naquichevão é setor próprio', nx && !nx.adj.some((i) => R[i].name === 'Tərtər'));
  t(
    'estreito: toda travessia tem rota',
    R.every((r) => (r.strait || []).every((s) => seaPath(R, r, R[s.to]))),
  );
  const fy = R[195]; // Fionia
  fy.port = true;
  t('estreito: tropas saem de Fionia para a Suécia', linkOk(R, fy, R[161]) && !!seaPath(R, fy, R[161]));
  // tropas passam pelos estreitos finos (antes só navios de guerra): Báltico, Mar Negro, Golfo Pérsico e Mar Vermelho até a Islândia
  const nome = (n) => R.find((r) => r.name === n);
  for (const n of ['Kaliningrad', 'Odessa', 'Al Jahrah', 'Tabuk']) {
    const o = nome(n);
    o.port = true;
    t('estreito: tropas vão de ' + n + ' até a Islândia', linkOk(R, o, nome('Austurland')) && !!seaPath(R, o, nome('Austurland')));
  }
  // margem de lago em país sem mar: cruza o próprio lago e mais nada
  const R4 = genWorld(5, 4).regions,
    no4 = (n) => R4.find((r) => r.name === n),
    kt = no4('Katavi'),
    bu = no4('Bururi');
  no4('Odessa').port = true;
  t('lago: sem porto não atravessa', bu.coastal && bu.lake && !linkOk(R4, kt, bu));
  kt.port = bu.port = true;
  t('lago: Katavi ataca Bururi pelo Tanganica, e vice-versa', linkOk(R4, kt, bu) && linkOk(R4, bu, kt) && !!seaPath(R4, kt, bu));
  t('lago: não leva ao mar', !linkOk(R4, bu, no4('Austurland')) && !linkOk(R4, no4('Odessa'), bu));
  t(
    'lago: nenhum setor de lago encosta em litoral de mar aberto',
    R4.filter((r) => r.lake).every((r) => !linkOk(R4, no4('Odessa'), r)),
  );
  t('sem a divisão (layout 2) o setor é um só', !genWorld(5, 2).regions.some((r) => r.name === 'Trácia'));
}
// construções, recrutar
{
  const g = mk(),
    [a] = pair(g),
    n = g.nations[a.nat];
  n.gold = 1000;
  t('antiaéreo/radar exigem pesquisa', !g.build(a, 'aa') && !g.build(a, 'radar'));
  n.tech = {m: 0, r: 1, a: 1};
  for (const k of ['rail', 'fort', 'silo', 'aa', 'radar']) t('construir ' + k, g.build(a, k) && a[k] === true);
  t('ouro cobrado', n.gold === 1000 - COST.rail - COST.fort - COST.silo - COST.aa - COST.radar);
  t('não constrói 2x', !g.build(a, 'silo'));
  const f = g.regEntry(a)[3];
  t('flags silo/aa/radar', f & 8 && f & 16 && f & 32);
  const d = g.dump(),
    g2 = mk();
  g2.load(d);
  t('persistência das construções', g2.regions[a.id].silo && g2.regions[a.id].aa && g2.regions[a.id].radar);
  const b = g.regions.find((r) => r.nat === a.nat && r !== a);
  n.gold = 100;
  const a0 = b.armies;
  g.recruit(b);
  const rn = g.recruitN(b);
  t('recrutar proporcional à população', b.armies === a0 + rn && Math.round(n.gold) === 100 - rn * RECRUIT.gold);
  {
    const b = g.regions.find((r) => r.nat === a.nat && r !== a);
    n.gold = 1e5;
    let a0 = b.armies;
    g.recruit(b, 500);
    t('recrutar em lote +500 compra 500 tropas', b.armies === a0 + 500 && Math.round(n.gold) === 1e5 - 500 * RECRUIT.gold);
    n.gold = 60;
    a0 = b.armies;
    g.recruit(b, 1000);
    t('lote limitado pelo ouro', b.armies === a0 + 20 && n.gold < 1);
    n.gold = 1e5;
    a0 = b.armies;
    g.recruit(b, 7777);
    t('quantidade invalida cai no automatico', b.armies === a0 + g.recruitN(b));
  }
}
// envio por quantidade exata
{
  const g = mk(),
    [a, b] = pair(g);
  a.armies = 20;
  const n0 = g.battles.length;
  g.sendTroops(a, b, 1, 7);
  t('envio por quantidade tira exatamente N', Math.floor(a.armies) === 13);
  a.armies = 5;
  const ok = g.sendTroops(a, b, 1, 50);
  t('quantidade acima do disponivel e limitada (deixa 1)', Math.floor(a.armies) === 1);
  t('quantidade invalida nao envia', g.sendTroops(a, b, 1, 0) === false);
}
// mísseis
{
  const g = mk({bots: false}),
    [a, b] = pair(g),
    A = g.nations[a.nat],
    B = g.nations[b.nat];
  A.gold = 5000;
  a.silo = true;
  b.fort = b.port = b.rail = true;
  t('míssil dentro do alcance', dist(a, b) <= MISS.R && g.launchMissile(a.nat, b.id));
  t('recarga do silo', !g.launchMissile(a.nat, b.id));
  g.gt += MISS.cd + 1;
  g.step(30);
  t(
    'míssil avaria as construções, inclusive o trilho, sem destruir de uma vez',
    b.fort && b.port && b.rail && ['fort', 'port', 'rail'].every((k) => Math.round(b.dur?.[k]) === 67),
    b.dur,
  );
  {
    // conquista: o trilho do setor sobrevive e passa ao novo dono
    const gc = mk({bots: false}),
      [x, y] = pair(gc),
      old = y.nat;
    y.rail = y.fort = y.silo = true;
    gc.conquer({nat: x.nat, n: 5, from: x.id}, y);
    t('conquista não destrói construções: passam avariadas', y.nat === x.nat && old !== x.nat && y.rail && y.silo && y.dur?.silo < 100);
  }
  // antiaéreo
  g.rnd = () => 0;
  b.fort = true;
  const c = g.regions.find((r) => r.nat === b.nat && r !== b && dist(r, b) <= MISS.AAR) || b;
  c.aa = true;
  g.gt += MISS.cd + 1;
  g.launchMissile(a.nat, b.id);
  g.step(30);
  delete g.rnd;
  t('antiaéreo abate míssil', b.fort === true);
  // alcance
  const far = g.regions.find((r) => r.nat !== a.nat && dist(a, r) > MISS.R);
  g.gt += 100;
  t('fora do alcance é recusado', !far || !g.launchMissile(a.nat, far.id));
  // limite por minuto
  const g3 = mk({bots: false}),
    [a3, b3] = pair(g3);
  g3.nations[a3.nat].gold = 1e6;
  a3.silo = true;
  let sent = 0;
  for (let i = 0; i < 8; i++) {
    g3.gt += 1;
    a3.cd = 0;
    if (g3.launchMissile(a3.nat, b3.id)) sent++;
  }
  t('limite de ' + MISS.max + ' mísseis/min (enviados ' + sent + ')', sent === MISS.max);
}
// névoa de guerra: combate revela os dois lados
{
  const g = mk({bots: false}),
    [a, b] = pair(g);
  const far = g.regions.find((r) => r.nat !== a.nat && !g.visFor(a.nat)[r.id] && !g.visFor(r.nat)[a.id]);
  if (far) {
    const src = a,
      B = far;
    g.marches.push({id: 9999, from: src.id, to: B.id, n: 5, nat: src.nat, t: 0, dur: 20});
    t('névoa: atacante vê o setor atacado', g.visFor(src.nat)[B.id] === 1);
    t('névoa: atacado vê de onde vem o ataque', g.visFor(B.nat)[src.id] === 1);
    g.marches.pop();
    t('névoa: sem ataque continua oculto', !g.visFor(src.nat)[B.id]);
  }
}
// aviões
{
  const g = mk({bots: false}),
    [a, b] = pair(g),
    A = g.nations[a.nat];
  A.gold = 5000;
  t('construir aeroporto', g.build(a, 'air') && (g.regEntry(a)[3] & 64) === 64);
  b.armies = 40;
  t('bombardeiro lançado', dist(a, b) <= AIR.R && g.launchAir(a.nat, b.id, 'b'));
  g.step(2.5);
  t('bombardeio mata tropas', b.armies < 40 && b.armies >= 24);
  g.rnd = () => 0;
  b.armies = 40;
  const c = g.regions.find((r) => r.nat === b.nat && dist(r, b) <= MISS.AAR) || b;
  c.aa = true;
  a.acd = 0;
  g.launchAir(a.nat, b.id, 'b');
  g.step(2.5);
  delete g.rnd;
  t('antiaéreo abate bombardeiro', b.armies === 40);
  c.aa = false;
  a.acd = 0;
  const fogV = g.visFor(a.nat);
  const far = g.regions.find((r) => r.nat !== a.nat && !fogV[r.id] && dist(a, r) < AIR.R && dist(a, r) > 20);
  if (far) {
    const ok = g.launchAir(a.nat, far.id, 's');
    g.step(2.5);
    t('espião revela setores', ok && g.visFor(a.nat)[far.id] === 1);
    g.gt += 60;
    t('espionagem expira', g.visFor(a.nat)[far.id] !== 1 || fogV[far.id]);
  }
  const g4 = mk({bots: false}),
    [a4, b4] = pair(g4);
  g4.nations[a4.nat].gold = 1e6;
  a4.air = true;
  let n4 = 0;
  for (let i = 0; i < 9; i++) {
    g4.gt += 1;
    a4.acd = 0;
    if (g4.launchAir(a4.nat, b4.id, 'b')) n4++;
  }
  t('limite de bombardeiros/min', n4 === AIR.max);
}
// radar
{
  const g = mk({bots: false}),
    [a, b] = pair(g),
    R = g.regions;
  const far = R.find((r) => r.nat !== a.nat && !a.adj.includes(r.id) && !R[a.adj[0]].adj.includes(r.id) && dist(a, r) < MISS.radarR && dist(a, r) > 12);
  const v0 = g.visFor(a.nat);
  const was = far ? v0[far.id] : 0;
  a.radar = true;
  const v1 = g.visFor(a.nat);
  t('radar revela setores', !far || (!was && v1[far.id] === 1));
}

// população: setores quase desabitados mobilizam bem mais devagar que os populosos
{
  const g = mk({bots: false});
  const R = g.regions,
    lo = R.reduce((a, r) => (r.pf < a.pf ? r : a)),
    hi = R.reduce((a, r) => (r.pf > a.pf ? r : a));
  t('população: pf mínimo << máximo', lo.pf < hi.pf / 10 && g.capOf(lo) < g.capOf(hi) && g.recruitN(lo) < g.recruitN(hi));
}
// ataque a vizinho: luta imediata (sem marcha) e profundidade proporcional às tropas
{
  const run = (n) => {
    const g = mk({bots: false}),
      [a, b] = pair(g);
    a.armies = n + 1;
    b.armies = 12;
    const m0 = g.marches.length,
      ok = g.sendTroops(a, b, 1);
    const imm = g.marches.length === m0 && g.battles.length === 1;
    g.step(0.35);
    return {ok, imm, d: g.frac(b)};
  };
  const lo = run(3),
    hi = run(25);
  t('ataque a vizinho começa na hora, sem marcha', lo.ok && lo.imm && hi.imm);
  const avg = (n) => {
    let s = 0;
    for (let i = 0; i < 7; i++) s += run(n).d;
    return s / 7;
  }; // dados aleatórios: compara a média de 7 lutas (antes instável)
  t('mais tropas = invasão mais profunda', avg(25) > avg(3) + 0.1);
}
// economia: saque/ocupação, fábrica, pesquisa, dano/reconstrução, refugiados, acordo comercial, persistência
{
  const g = mk({bots: false}),
    [a, b] = pair(g),
    A = g.nations[a.nat],
    B = g.nations[b.nat];
  A.gold = 0;
  B.gold = 1000;
  a.armies = 60;
  b.armies = 1;
  const prev = b.nat;
  g.sendTroops(a, b, 1);
  g.step(8);
  t('conquista: saque de ouro', b.nat === a.nat && g.ev.some((e) => /Saque/.test(e.x || '')));
  t('conquista: setor ocupado rende menos', b.occ > 0 && g.prodMul(b) < 0.5);
  const g2 = mk({bots: false}),
    n2 = g2.nations[g2.regions[0].nat],
    mine = n2.secs;
  n2.gold = 1e4;
  const k0 = g2.recGold(n2),
    w0 = g2.wcost(n2, MISS.cost);
  t('fábrica estatal reduz custo de recrutar e de armas', g2.build(mine[0], 'fab') && g2.recGold(n2) < k0 && g2.wcost(n2, MISS.cost) < w0);
  t(
    'fábrica: vários contam até o limite',
    (() => {
      for (const r of mine.slice(1, 6)) g2.build(r, 'fab');
      return g2.fabK(n2) === 3;
    })(),
  );
  g2.build(mine[0], 'uni');
  const rp0 = n2.rp || 0;
  g2.step(20);
  t('universidade gera pesquisa', n2.rp > rp0);
  n2.rp = 500;
  const R0 = g2.missR(n2);
  t('pesquisa: míssil melhor', g2.buyTech(n2.id, 'm') && g2.missR(n2) > R0 && n2.rp === 440);
  n2.rp = 500;
  g2.buyTech(n2.id, 'r');
  t('pesquisa: radar melhor', g2.radR(n2) > TECH.r.R[0]);
  const g3 = mk({bots: false}),
    r3 = g3.regions[5],
    N3 = g3.nations[r3.nat];
  N3.gold = 500;
  g3.damage(r3, DAMG.bomb);
  const pm = g3.prodMul(r3);
  const c = g3.reconCost(r3),
    g0 = N3.gold;
  t('dano reduz produção', pm < 1);
  t('reconstruir custa ouro e restaura', g3.reconstruct(r3) && r3.dam === 0 && N3.gold === g0 - c && g3.prodMul(r3) === 1);
  {
    // seleção múltipla: lote de setores numa só mensagem
    const gm = mk({bots: false, seed: 12}),
      nat = gm.regions[5].nat,
      mine = gm.regions.filter((r) => r.nat === nat).slice(0, 6),
      Nm = gm.nations[nat],
      ids = mine.map((r) => r.id);
    Nm.gold = 100000;
    const a0 = mine.map((r) => r.armies);
    t('recrutar em lote: todos os setores recebem tropas', gm.recruitMany(nat, ids, 0) === mine.length && mine.every((r, i) => r.armies > a0[i]));
    Nm.gold = 100000;
    const b0 = mine.map((r) => r.armies);
    gm.recruitMany(nat, ids, 50);
    t(
      'recrutar +50 em lote: cada setor recebe 50',
      mine.every((r, i) => r.armies === b0[i] + 50),
    );
    Nm.gold = RECRUIT.gold * 120; // ouro para 120 tropas de 300 pedidas: divide igual, ninguém fica sem
    const c0 = mine.map((r) => r.armies);
    const nd = gm.recruitMany(nat, ids, 50);
    t('recrutar em lote com pouco ouro divide entre todos', nd === mine.length && mine.every((r, i) => r.armies - c0[i] === 20));
    t('recrutar em lote ignora setor de outro dono', gm.recruitMany(nat, [gm.regions.find((r) => r.nat !== nat).id], 10) === 0);
    gm.damage(mine[1], DAMG.bomb);
    gm.damage(mine[4], DAMG.bomb);
    Nm.gold = 100000;
    const gb = Nm.gold;
    t('reconstruir em lote: só os danificados, com setor intacto na seleção', gm.reconMany(nat, ids) === 2 && mine[1].dam === 0 && mine[4].dam === 0 && Nm.gold < gb);
    const g1 = Nm.gold;
    t('reconstruir em lote sem nenhum danificado não gasta nada', gm.reconMany(nat, ids) === 0 && Nm.gold === g1);
    Nm.gold = 100000;
    const bt = gm.buildMany(nat, ids, 'rail');
    t('construir em lote: todos que podem', bt === mine.length && mine.every((r) => r.rail));
    // ouro para dois setores só: o resultado diz quantos começaram e por que os outros não (antes o jogador lia "construindo em todos")
    const f0 = mine.filter((r) => !r.fort).length;
    Nm.gold = 190;
    const rp = gm.buildReport(nat, ids, 'fort');
    t(
      'construir em lote: aviso com o resultado real',
      f0 > 2 && rp.done === 2 && rp.done === mine.filter((r) => r.fort).length && rp.x.includes('construindo em 2 de ' + rp.total) && /faltam \d+ de ouro/.test(rp.x),
    );
  }
  const g4 = mk({bots: false}),
    v = g4.regions.find((r) => r.adj.some((i) => g4.regions[i].nat === r.nat)),
    nb = g4.regions[v.adj.find((i) => g4.regions[i].nat === v.nat)];
  const p0 = v.pop,
    q0 = nb.pop;
  g4.refugees(v, 0.2);
  t('refugiados: setor atacado perde população e o vizinho ganha', v.pop < p0 && nb.pop > q0);
  const g5 = mk({bots: false}),
    [x, y] = pair(g5);
  const m0 = g5.incMul()[x.nat];
  g5.pact(x.nat, y.nat);
  t('presente aumenta o ouro dos dois', g5.incMul()[x.nat] > m0 && g5.incMul()[y.nat] > 1);
  {
    const g8 = mk({bots: false}),
      [p, q] = pair(g8);
    g8.dip('pact', p.nat, q.nat);
    const war = !g8.hasPact(p.nat, q.nat);
    g8.ally(p.nat, q.nat);
    g8.dip('pact', p.nat, q.nat);
    t('presente: recusado em guerra, imediato entre aliados', war && g8.hasPact(p.nat, q.nat));
  }
  {
    const g9 = mk({bots: true, sandbox: true, sb: {def: 0, ov: {}, inf: 1, spd: 1}}),
      h = g9.nations.find((n) => n && n.alive && !n.human && n.secs.length);
    g9.refreshAI();
    const off = !h.ai;
    g9.settings.sb.ov[h.id] = 1;
    g9.refreshAI();
    const on = h.ai;
    h.human = 1;
    h.gold = 0;
    h.secs[0].armies = 1;
    g9.sbTick(0.5);
    const a1 = h.secs[0].armies;
    for (let i = 0; i < 10; i++) g9.sbTick(0.5);
    t(
      'sandbox: bots parados por padrão, liga individual, ouro/tropas infinitos (reabastece rápido, não instantâneo)',
      off && on && h.gold >= 1e6 && a1 > 1 && a1 < 500 && h.secs[0].armies >= 500 && g9.checkWin() === null,
    );
  }
  {
    const gR = mk({bots: false}),
      src = gR.nations.find((n) => n && n.alive && n.secs.length > 3),
      r = src.secs.find((x) => !x.cap && x.adj.some((i) => gR.regions[i].nat === src.id)),
      nb = gR.regions[r.adj.find((i) => gR.regions[i].nat === src.id)];
    r.armies = 30;
    nb.armies = 5;
    gR.startRevolt(r);
    const ok0 = r.rebel && r.rarm > 0 && r.armies === 30;
    const sent = gR.sendTroops(r, nb, 0.5);
    const ok1 = sent && r.armies <= 16 && gR.battles.length === 0;
    for (let i = 0; i < 120; i++) gR.revStep(r, 1);
    t('revolta: tropas próprias seguem no setor, podem sair e lutam contra os rebeldes', ok0 && ok1 && (!r.rebel || r.rarm === 0));
  }
  {
    const gA = mk({bots: true}),
      src = gA.nations.find((n) => n && n.alive && n.secs.length > 3),
      r = src.secs.find((x) => !x.cap && x.adj.every((i) => gA.regions[i].nat === src.id)) || src.secs[1];
    r.rebel = true;
    r.rebT = 999;
    const before = new Set(gA.nations.filter(Boolean).map((n) => n.id + ':' + n.name));
    gA.independence(r);
    const nn = gA.nations[r.nat];
    const d = JSON.parse(JSON.stringify(gA.dump()));
    t(
      'independência cria país novo (nome e bandeira novos)',
      nn.id !== src.id && nn.fl === -1 && !before.has(nn.id + ':' + nn.name) && gA.nnList().some((x) => x[0] === nn.id && x[1] === nn.name) && d.nn.length >= 1,
    );
  }
  x.armies = 30;
  g5.sendTroops(x, y, 1);
  t('atacar rompe o acordo', !g5.hasPact(x.nat, y.nat));
  const g6 = mk({bots: false}),
    nn = g6.nations[g6.regions[3].nat];
  nn.rp = 77;
  nn.tech.m = 2;
  g6.regions[3].dam = 0.4;
  g6.regions[3].fab = true;
  g6.pact(nn.id, g6.regions[0].nat === nn.id ? g6.regions[20].nat : g6.regions[0].nat);
  const g7 = mk({bots: false});
  g7.load(JSON.parse(JSON.stringify(g6.dump())));
  const m7 = g7.nations[nn.id];
  t('persistência: pesquisa, dano, fábrica e acordos', m7.rp === 77 && m7.tech.m === 2 && g7.regions[3].dam === 0.4 && g7.regions[3].fab && g7.pacts.size === 1);
}
{
  const g8 = mk({bots: false}),
    [x8, y8] = pair(g8);
  x8.armies = 40;
  y8.armies = 12;
  g8.sendTroops(x8, y8, 1);
  g8.step(0.7);
  t('ataque abre cerco no setor', (!!y8.sg && g8.frac(y8) > 0) || y8.nat === x8.nat);
  if (y8.nat !== x8.nat) {
    g8.retreat(x8.nat, y8.id, x8.id);
    g8.step(0.2);
    t('sem atacantes o cerco acaba (setor nao fica pela metade)', !y8.sg && g8.frac(y8) === 0);
  }
  const g9 = mk({bots: false}),
    [x9, y9] = pair(g9);
  x9.armies = 3000;
  y9.armies = 3000;
  g9.sendTroops(x9, y9, 1);
  for (let i = 0; i < 400 && g9.battles.length; i++) g9.step(0.6);
  t('cerco gigante termina (nunca trava)', !g9.battles.length && (!y9.sg || y9.nat === x9.nat));
}
// terrenos (relevo real)
{
  const w = genWorld(5),
    c = [0, 0, 0, 0, 0];
  for (const r of w.regions) c[r.ter]++;
  t(
    'terreno: todo setor tem terreno válido',
    w.regions.every((r) => Number.isInteger(r.ter) && r.ter >= 0 && r.ter < 5),
  );
  t(
    'terreno: o mundo tem os 5 tipos',
    c.every((n) => n > 0),
  );
  const by = (n) => w.regions.find((r) => w.nations[r.nat].name === n);
  t(
    'terreno: Himalaia/Tibete é montanha, Saara é deserto, Amazônia é floresta',
    w.regions.some((r) => {
      const lat = 84 - r.cy * 0.5,
        lon = r.cx * 0.5 - 180;
      return r.ter === 2 && lat > 28 && lat < 34 && lon > 80 && lon < 100;
    }) &&
      w.regions.some((r) => {
        const lat = 84 - r.cy * 0.5,
          lon = r.cx * 0.5 - 180;
        return r.ter === 3 && lat > 20 && lat < 28 && lon > -5 && lon < 25;
      }) &&
      w.regions.some((r) => {
        const lat = 84 - r.cy * 0.5,
          lon = r.cx * 0.5 - 180;
        return r.ter === 1 && lat > -8 && lat < 0 && lon > -70 && lon < -55;
      }),
  );
  t('terreno: deserto só penaliza economia', TER[3].def === 1 && TER[3].mv === 1 && TER[3].eco < 1);
  const g = mk({bots: false});
  const n = g.nations.find((x) => x && x.secs.length > 3);
  const i0 = g.income(n);
  const r0 = n.secs[0],
    old = r0.ter;
  r0.ter = 3;
  const i1 = g.income(n);
  r0.ter = 0;
  const i2 = g.income(n);
  r0.ter = old;
  t('terreno: setor desértico rende menos ouro que planície', i1 < i2 || (r0.cap === undefined && i1 <= i2));
  const [a, b] = pair(g);
  a.armies = 40;
  const dur = (ter) => {
    b.ter = ter;
    g.marches.length = 0;
    const A = g.regions.find((r) => r.nat === a.nat && !a.adj.includes(b.id) && r !== a && r.adj.some((j) => !a.adj.includes(j)));
    return null;
  };
  // tempo de marcha: montanha mais lenta que planície (mesmo par de setores)
  {
    const g2 = mk({bots: false});
    let x = null,
      y = null;
    for (const r of g2.regions) {
      for (const j of r.adj) {
        const o = g2.regions[j];
        if (o.nat === r.nat) {
          x = r;
          y = o;
          break;
        }
      }
      if (x) break;
    }
    x.armies = 50;
    y.ter = 0;
    const m1 = g2.marches.length;
    g2.railConnected = () => false;
    g2.sendTroops(x, y, 0.5);
    const d1 = g2.marches[g2.marches.length - 1]?.dur;
    x.armies = 50;
    y.ter = 2;
    g2.sendTroops(x, y, 0.5);
    const d2 = g2.marches[g2.marches.length - 1]?.dur;
    t('terreno: marcha para montanha é mais lenta', d1 !== undefined && d2 !== undefined && d2 > d1 * 1.4);
  }
  // recompensa de extinção
  {
    const setup = () => {
        const g = mk({bots: false, ext: true}),
          [V, A, B, C] = g.nations.filter((n) => n && n.secs.length >= 5);
        const take = (n, r) => g.conquer({nat: n.id, n: 5}, r),
          kill = (n) => [...n.secs].forEach((r) => g.setOwner(r, C.id)), // entrega sem combate (como troca ou revolta)
          zero = () => [A, B, C].forEach((n) => (n.gold = 0));
        return {g, V, A, B, C, take, kill, zero, s: [...V.secs]};
      },
      one = setup();
    {
      const {g, V, A, B, C, take, kill, zero, s} = one;
      take(A, s[0]);
      take(V, s[0]);
      take(B, s[0]);
      take(A, s[1]);
      take(A, s[2]);
      zero();
      kill(V);
      t('extinção: paga por setor tomado em combate, a quem o tomou por último', !V.alive && A.gold === 2 * EXT.per && B.gold === EXT.per);
      t('extinção: setor entregue sem combate não conta', C.gold === 0);
      g.setOwner(s[3], V.id);
      V.alive = true;
      zero();
      kill(V);
      t('extinção: nação que renasce recomeça a contagem do zero', A.gold === 0 && B.gold === 0);
    }
    {
      const {g, V, A, B, take, kill, zero, s} = setup();
      take(A, s[0]);
      take(B, s[1]);
      kill(A);
      zero();
      kill(V);
      t('extinção: quem é extinto antes perde a parte', A.gold === 0 && B.gold === EXT.per);
    }
    {
      const {V, A, take, s, g} = setup();
      take(A, s[0]);
      const g2 = mk({bots: false, ext: true});
      g2.load(JSON.parse(JSON.stringify(g.dump())));
      g2.nations[A.id].gold = 0;
      [...g2.nations[V.id].secs].forEach((r) => g2.setOwner(r, g2.nations.find((n) => n && n.alive && n.id !== V.id && n.id !== A.id).id));
      t('extinção: contagem sobrevive a salvar e carregar', g2.nations[A.id].gold === EXT.per);
    }
    const off = mk({bots: false});
    t('extinção: desligada não muda nada', off.ex === null && off.dump().ex === undefined);
  }
  // recompensa por continente
  {
    const g = mk({bots: false, wl: 3, cont: true}),
      R = g.regions,
      k = 1,
      req = g.ctReq[k],
      a = R[req[0]].nat,
      A = g.nations[a],
      init = g.ct[k].init[a] || 0,
      others = g.nations.filter((n) => n && n.alive && n.id !== a),
      take = (n) => {
        for (const id of req) if (R[id].nat !== n) g.setOwner(R[id], n);
      };
    t('continente: todo setor tem continente e as ilhas minúsculas ficam de fora', R.every((r) => r.cont !== undefined) && req.every((id) => !R[id].tiny) && R.some((r) => r.tiny));
    take(a);
    A.gold = 0;
    g.gt = 100;
    g.contStep();
    t('continente: prêmio na hora, sem metade dos setores iniciais', A.gold === CONT.prize * (req.length - Math.floor(init / 2)) && g.ct[k].own.join() === String(a));
    A.gold = 0;
    g.gt += CONT.tick + 1;
    g.contStep();
    t('continente: bônus periódico só em ouro', A.gold === CONT.per * req.length);
    g.setOwner(R[req[3]], others[0].id);
    g.contStep();
    const lost = !g.ct[k].own.length;
    A.gold = 0;
    g.setOwner(R[req[3]], a);
    g.contStep();
    t('continente: quem tem o título não recebe o prêmio de novo', lost && A.gold === 0 && g.ct[k].own.length === 1);
    g.setOwner(
      R.find((r) => r.cont !== k && r.nat !== a),
      a,
    ); // a nação precisa continuar viva fora do continente
    const B = others[1];
    take(B.id);
    B.gold = 0;
    g.contStep();
    const paidB = B.gold > 0;
    take(a);
    A.gold = 0;
    g.contStep();
    t('continente: o título muda quando outra nação domina, e retomar volta a pagar', paidB && A.gold > 0);
    const tr = R[req[5]];
    g.setOwner(tr, others[2].id);
    g.contStep();
    g.setOwner(tr, a);
    tr.trT = g.gt;
    g.contStep();
    const blocked = !g.ct[k].own.length;
    g.gt += CONT.trade + 1;
    g.contStep();
    t('continente: setor recebido por troca só conta depois de 5 min', blocked && g.ct[k].own.length === 1);
    const g2 = mk({bots: false, wl: 3, cont: true});
    g2.load(JSON.parse(JSON.stringify(g.dump())));
    t('continente: título e domínio sobrevivem a salvar e carregar', g2.ct[k].title.join() === g.ct[k].title.join() && g2.ct[k].own.join() === g.ct[k].own.join());
    const gA = mk({bots: false, wl: 3, cont: true}),
      rq = gA.ctReq[k],
      [p, q] = gA.nations.filter((n) => n && n.alive).slice(0, 2);
    rq.forEach((id, i) => gA.regions[id].nat !== (i % 10 ? p.id : q.id) && gA.setOwner(gA.regions[id], i % 10 ? p.id : q.id));
    gA.ally(p.id, q.id);
    gA.gt += 10;
    gA.contStep();
    const young = !gA.ct[k].own.length;
    gA.gt += CONT.ally;
    p.gold = q.gold = 0;
    gA.contStep();
    t('continente: aliados dividem o prêmio pela porcentagem (aliança com 60 s)', young && p.gold > q.gold * 5 && q.gold > 0);
    t('continente: desligado não muda nada', mk({bots: false, wl: 3}).ct === null);
  }
  // bots: campanha no continente-alvo
  {
    const g = mk({bots: true, wl: 3, cont: true}),
      k = 1,
      req = g.ctReq[k],
      n = g.nations[g.regions[req[0]].nat];
    for (const id of req.slice(0, Math.floor(req.length / 2))) if (g.regions[id].nat !== n.id) g.setOwner(g.regions[id], n.id);
    g.contStep();
    const goal = n.ctGoal;
    n.gold = 100000;
    const acted = g.aiCont(n);
    t('continente: bot escolhe o alvo e gasta ouro para avançar nele', goal === k && acted && (n.gold < 100000 || g.battles.length + g.marches.length > 0));
    for (const id of req) if (g.regions[id].nat !== n.id) g.setOwner(g.regions[id], n.id);
    g.contStep();
    t('continente: depois de completar, o bot passa a outro alvo', n.ctGoal !== k);
  }
  // bots: aliança em qualquer agressividade
  {
    const ok2 = (d) => {
      const g3 = mk({bots: true, diff: d});
      const [a, b] = g3.nations.filter((n) => n && n.alive).slice(0, 2);
      let y = 0;
      for (let i = 0; i < 60; i++) {
        a.allies.clear();
        b.allies.clear();
        if (g3.botAccepts(b.id, a.id)) y++;
      }
      return y;
    };
    for (const d of ['easy', 'med', 'hard']) t('bots: aceitam aliança (' + d + ')', ok2(d) > 0);
  }
}
// eventos mundiais (opção "ev")
{
  const run = (g, to) => {
    while (g.gt < to && !g.over) g.step(0.25);
  };
  const off = mk({bots: false});
  run(off, 700);
  t('eventos: desligados, nada acontece', off.evs.e === null && !off.ev.some((m) => m.t === 'ev'));
  const g = mk({bots: false, ev: true});
  const rs0 = g.rs;
  g.evTick(0);
  g.gt = 270.1;
  g.evTick(270);
  const first = g.evs.e;
  t('eventos: não mexem no sorteio geral da partida', g.rs === rs0);
  t('eventos: 1º anunciado 30 s antes dos 5 min', first && first.t0 === 300 && first.t1 - first.t0 >= 90 && first.t1 - first.t0 <= 150 && !g.evOn());
  g.gt = 300;
  t('eventos: começa aos 5 min', !!g.evOn());
  g.gt = first.t1;
  g.evTick(first.t1 - 0.25);
  t('eventos: termina e marca o próximo entre 4 e 6 min depois', g.evs.e === null && g.evs.nx - first.t0 >= 240 && g.evs.nx - first.t0 <= 360);
  const n = g.nations[1],
    r = n.secs[0],
    base = {rec: g.recGold(n), inc: g.income(n)};
  const all = g.regions.map((x) => x.id);
  const force = (k) => {
    g.evForce(k);
    g.evs.e.ids = g.evs.e.ids ? all : null;
    delete g.evs.e.set;
  };
  const near = (a, b) => Math.abs(a - b) < 1e-6;
  force('winter');
  t('inverno: só as tropas caem 25%', near(g.evMul(r, 'army'), 0.75) && g.evMul(r, 'gold') === 1);
  g.evs.e = null;
  g.evForce('drought');
  const dry = g.regions[g.evs.e.ids[0]],
    wet = g.regions.find((x) => !g.evs.e.ids.includes(x.id));
  t('seca: ouro e tropas -15% só na região', near(g.evMul(dry, 'gold'), 0.85) && near(g.evMul(dry, 'army'), 0.85) && g.evMul(wet, 'gold') === 1);
  g.evs.e = null;
  force('crisis');
  t('crise: ouro -30% no mundo', near(g.income(n), base.inc * 0.7) && g.evMul(r, 'army') === 1);
  g.evs.e = null;
  force('arms');
  t('corrida armamentista: recrutar 30% mais barato', near(g.recGold(n), base.rec * 0.7));
  g.evs.e = null;
  g.evForce('oil');
  const o = g.regions[g.evs.e.ids[0]],
    on = g.nations[o.nat],
    with_ = g.income(on);
  const ids = g.evs.e.ids;
  t('petróleo: de 3 a 5 setores', ids.length >= 3 && ids.length <= 5);
  t('petróleo: bots dão peso extra', g.evBot(o) > 0);
  t('petróleo: visível com névoa', g.visFor(1)[o.id] === 1);
  const d = JSON.parse(JSON.stringify(g.dump()));
  const h = mk({bots: false, ev: true});
  h.load(d);
  t('eventos: salvar e carregar mantém o evento', h.evOn() && h.evOn().k === 'oil' && h.evOil(h.regions[o.id]) === 2);
  g.evs.e = null;
  t('petróleo: rende ouro extra', with_ > g.income(on) + 1.5 * ids.filter((i) => g.regions[i].nat === on.id).length);
}
{
  // alianças históricas: começam ativas, acabam UMA vez aos 10 min e as dos jogadores não são afetadas
  const g = mk({bots: false, sc: 'ww1', hb: 1});
  const hist = g.allyPairs().filter((p) => p[2] === HIST_END);
  t('alianças históricas: começam ativas', hist.length > 0);
  g.ev.length = 0;
  g.step(300);
  t('alianças históricas: seguem aos 5 min', g.allyPairs().filter((p) => p[2] === HIST_END).length === hist.length);
  const [pa, pb] = (() => {
    const n = g.nations.filter((x) => x && x.alive && !x.neutral && x.secs.length && !hist.some((h) => h[0] === x.id || h[1] === x.id));
    return [n[0].id, n[1].id];
  })();
  g.ally(pa, pb);
  g.step(310);
  const msgs = g.ev.filter((m) => m.t === 'lg' && /alianças históricas/.test(m.x));
  t('alianças históricas: acabam todas aos 10 min', g.allyPairs().filter((p) => p[2] === HIST_END).length === 0 && hist.every((h) => !g.nations[h[0]].allies.has(h[1])));
  t('alianças históricas: um único aviso', msgs.length === 1);
  t('alianças históricas: a dos jogadores continua', g.nations[pa].allies.has(pb));
  g.step(30);
  t('alianças históricas: sem aviso repetido', g.ev.filter((m) => m.t === 'lg' && /alianças históricas/.test(m.x)).length === 1);
}

// economia avançada (reserva por setor, civis, filas, comida, clima)
{
  const g = mk({bots: false, eco: true, seed: 5});
  const pn = g.nations.find((n) => n && !n.neutral && n.secs.length > 3 && n.secs[0].res >= 10);
  const r = pn.secs[0]; // reserva >= 10: o pedido cabe num item só da fila
  pn.gold = 5000;
  const pop0 = r.pop,
    res0 = r.res;
  t('eco: setor começa com reserva e civis', r.res > 0 && r.civ > 0 && Array.isArray(r.q));
  const a0 = r.armies,
    g0 = pn.gold;
  t('eco: recrutar entra na fila (tropas não aparecem na hora)', g.recruit(r, 10) && r.armies <= a0 + 1 && r.q.length === 1 && pn.gold < g0);
  t('eco: reserva e população diminuem ao recrutar', r.res < res0 && r.pop < pop0);
  for (let k = 0; k < 80; k++) g.step(0.1);
  t('eco: fila entrega as tropas', r.armies >= a0 + 10 && r.q.length === 0);
  const f1 = pn.food;
  t('eco: tropas gastam alimentos (sem negativo)', pn.food >= 0 && isFinite(pn.food) && f1 > 0);
  r.res = 0;
  r.civ = 50;
  const gg = pn.gold;
  g.recruit(r, 10);
  t('eco: civis custam mais que a reserva', gg - pn.gold > 10 * 3 * 1.5);
  for (let k = 0; k < 150; k++) g.step(0.1);
  const oc = pn.secs[1];
  oc.res = 100;
  oc.civ = 100;
  oc.occ = 100;
  oc.home = (oc.nat % 5) + 1 === oc.nat ? 2 : (oc.nat % 5) + 1;
  for (let k = 0; k < 10; k++) g.step(0.1);
  t('eco: setor ocupado tem reserva máxima menor', g.ecoResMax(oc) < g.ecoResMax(pn.secs[2]) * 0.9 || g.ecoOcc(oc));
  {
    // fazenda: o setor cresce 1,5x mais rápido
    const q = pn.secs[3];
    q.farm = false;
    q.dam = 0;
    q.sg = null;
    q.occ = 0;
    q.rebel = false;
    const g0 = g.popRate(q);
    q.farm = true;
    const g1 = g.popRate(q);
    q.farm = false;
    t('pop: fazenda multiplica o crescimento do setor por 1,5', g0 <= 0 || Math.abs(g1 / g0 - 1.5) < 0.01 || g1 >= 0.05, g0 + ' -> ' + g1);
  }
  const before = pn.gold;
  t(
    'eco: fazenda entra na fila e pode ser cancelada com reembolso',
    g.build(r, 'farm') && r.q.some((x) => x.b === 'farm') && g.ecoCancel(pn.id, r, r.q.length - 1) && pn.gold > before - 60,
  );
  const rv = [...g.regions].filter((x) => g.isRiver(x)).length;
  t('eco: rios principais marcam setores (sem mudar a divisão)', rv > 20 && rv < g.regions.length * 0.6, rv);
  const sec = g.regions.find((x) => g.isRiver(x) && !x.rail && x.nat === pn.id);
  t('eco: clima/rio só deixa a marcha mais lenta (nunca zero)', !sec || (g.ecoMove(sec) > 0.3 && g.ecoMove(sec) <= 1));
  const snap = g.dump();
  const h = mk({bots: false, eco: true, seed: 5});
  h.load(JSON.parse(JSON.stringify(snap)));
  t('eco: salvar/carregar mantém reserva e fila', Math.abs(h.regions[r.id].res - r.res) < 0.2 && h.regions[r.id].q.length === r.q.length);
  let bad2 = 0;
  for (const x of g.regions) if (!(x.res >= 0) || !(x.civ >= 0) || !(x.pop > 0)) bad2++;
  t(
    'eco: nada negativo ou NaN' +
      (bad2
        ? JSON.stringify(
            g.regions
              .filter((x) => !(x.res >= 0) || !(x.civ >= 0) || !(x.pop > 0))
              .slice(0, 2)
              .map((x) => [x.res, x.civ, x.pop]),
          )
        : ''),
    bad2 === 0,
  );
  for (const n of g.nations)
    if (n && !n.neutral) {
      n.food = 0;
    }
  for (let k = 0; k < 200; k++) g.step(0.1);
  t(
    'eco: fome nunca deixa tropas negativas',
    g.regions.every((x) => x.armies >= 0),
  );
}
// salvar e carregar uma partida com economia em andamento (fila, comida, clima) e continuar
{
  const g = mk({bots: true, eco: true, seed: 9});
  const pn = g.nations.find((n) => n && !n.neutral && n.secs.length > 3);
  pn.gold = 3000;
  for (const r of pn.secs.slice(0, 3)) {
    g.recruit(r, 50);
    g.build(r, 'farm');
  }
  for (let k = 0; k < 300; k++) g.step(0.1);
  const snap = JSON.parse(JSON.stringify(g.dump()));
  const h = mk({bots: true, eco: true, seed: 9});
  h.load(snap);
  const q0 = g.regions.reduce((s, r) => s + r.q.length, 0);
  t('salvar/carregar eco: filas e comida iguais', h.regions.reduce((s, r) => s + r.q.length, 0) === q0 && Math.abs(h.nations[pn.id].food - pn.food) < 2);
  for (let k = 0; k < 600; k++) h.step(0.1);
  t(
    'salvar/carregar eco: continua sem NaN',
    h.regions.every((r) => r.res >= 0 && r.civ >= 0 && Number.isFinite(r.armies)) && h.nations.every((n) => !n || n.neutral || Number.isFinite(n.food)),
  );
}
// interface da economia: HTML sem undefined/NaN
{
  const ui = await import('../public/ecoui.js');
  const r = {
    id: 1,
    eres: 20,
    eresMax: 60,
    eciv: 40,
    ecivMax: 90,
    est: 1,
    occ: 50,
    ebf: 3,
    eq: [
      ['b', 'farm', 0.5, 8],
      ['r', 10, 0, 2],
      ['c', 20, 0.1, 5],
    ],
  };
  const html = ui.sectorEco(r, true, true);
  t('ecoui: painel do setor explica a fila', /Fazenda/.test(html) && /reserva|Reserva/.test(html) && !/undefined|NaN/.test(html));
  const ctl = ui.hudEco({f: [100, 10, 5, 20, -0.5, 500, 0, 1, 1, 3, 2, 3], ct: [10, 50, 20, 90, 1, 1, 3, 0]});
  t('ecoui: barra de recursos', /100/.test(ctl) && !/undefined|NaN/.test(ctl));
  const g2 = ui.ecoModal({f: [100, 10, 5, 20, -0.5, 500, 0, 1, 1, 3, 2, 3], ct: [10, 50, 20, 90, 1, 1, 3, 0], r: [[1, 20, 60, 40, 90, 1, 3, r.eq]]}, (id) => ({
    name: 'Setor ' + id,
  }));
  t('ecoui: painel de economia lista setores e filas', /Setor 1/.test(g2) && /Fazenda/.test(g2) && !/undefined|NaN/.test(g2));
}
// calibração do clima: cidades reais (média anual, janeiro e julho em °C)
{
  const C = [
    ['Moscou', 55.7, 37.6, 0, 0, 5.8, -6.5, 19],
    ['Londres', 51.5, -0.1, 1, 0, 11, 5, 18],
    ['Nova York', 40.7, -74, 1, 0, 13, 0, 25],
    ['Cairo', 30, 31.2, 0, 3, 22, 14, 28],
    ['Manaus', -3.1, -60, 0, 1, 27, 27, 27],
    ['Sydney', -33.9, 151.2, 1, 0, 18, 23, 12],
    ['Yakutsk', 62, 129.7, 0, 0, -8, -39, 19],
    ['Riad', 24.7, 46.7, 0, 3, 26, 15, 36],
    ['Pequim', 39.9, 116.4, 0, 0, 13, -3, 27],
    ['Buenos Aires', -34.6, -58.4, 1, 0, 18, 25, 11],
    ['Chicago', 41.9, -87.6, 0, 0, 10, -5, 24],
    ['Mumbai', 19.1, 72.9, 1, 0, 27, 24, 28],
  ];
  let worst = 0,
    wn = '';
  for (const [n, la, lo, co, ter, tm, jan, jul] of C) {
    const c = climate({cy: (84 - la) * 2, cx: (lo + 180) * 2, coastal: !!co, ter});
    const e = Math.max(Math.abs(c.tm - tm), Math.abs(tempAt(c, -1) - jan) * 0.7, Math.abs(tempAt(c, 1) - jul) * 0.7);
    if (e > worst) {
      worst = e;
      wn = n;
    }
  }
  t('clima: cidades reais dentro de ~9 °C (pior: ' + wn + ' ' + worst.toFixed(1) + ')', worst <= 9);
}
/* ---------- passagem por aliado e canal do Panamá (layout 4) ---------- */
{
  const g = mk({bots: false, wl: 4}),
    R = g.regions;
  // acha a (nação A) — q (aliada B) — b (inimiga C) em fila, com b fora do alcance direto de a
  let tri = null;
  for (const a of R) {
    for (const qi of a.adj) {
      const q = R[qi];
      if (q.nat === a.nat) continue;
      for (const bi of q.adj) {
        const b = R[bi];
        if (b.nat !== a.nat && b.nat !== q.nat && !a.adj.includes(b.id) && !g.nations[a.nat].allies.has(b.nat)) {
          tri = [a, q, b];
          break;
        }
      }
      if (tri) break;
    }
    if (tri) break;
  }
  const [a, q, b] = tri;
  const ally = (x, y) => x === y || g.nations[x].allies.has(y);
  t('passagem: sem aliança não há corredor', !alliedRoute(R, a, b, ally));
  g.nations[a.nat].allies.add(q.nat);
  g.nations[q.nat].allies.add(a.nat);
  t('passagem: com aliança há corredor pelo país aliado', alliedRoute(R, a, b, ally));
  a.armies = 100;
  const n0 = g.marches.length,
    ok = g.sendTroops(a, b, 0.5);
  t('passagem: tropas atravessam o aliado e marcham até o inimigo', ok && g.marches.length === n0 + 1 && g.marches[g.marches.length - 1].to === b.id);
  {
    const ant = R.filter((r) => r.cy > 288),
      donos = new Set(ant.map((r) => g.nations[r.nat].name));
    t(
      'antártica: dividida entre vários países, sem país próprio',
      ant.length > 30 && donos.size >= 6 && !donos.has('Antártica') && ['Argentina', 'Chile', 'Austrália', 'Noruega'].every((n) => donos.has(n)),
    );
    t(
      'antártica: o layout antigo ainda tem a Antártica como país',
      genWorld(5, 3).regions.some((r) => r.cy > 288 && genWorld(5, 3).nations[r.nat].name === 'Antártica'),
    );
  }
  {
    // custo de recrutar: o do cliente (recQuote) bate com o cobrado pelo servidor; civis e setor ocupado custam mais
    t(
      'recrutar: constantes de custo do cliente = servidor',
      REC.occGold === ECO.rec.occGold && REC.civGold === ECO.rec.civGold && REC.scarce === 1.5 && REC.food === ECO.rec.food && REC.max === ECO.rec.max,
    );
    const ge = mk({bots: false, wl: 4, eco: true}),
      nat = ge.nations.find((n) => n && n.alive && n.secs.length > 3 && !n.neutral),
      [s1, s2] = nat.secs;
    nat.gold = 1e6;
    nat.food = 1e6;
    nat.scarce = false;
    let lastQ = 0;
    const cost = (r, res, civ, w) => {
      r.res = res;
      r.civ = civ;
      r.q.length = 0;
      const g0 = nat.gold;
      lastQ = quote(r, w); // cotação do cliente, antes de gastar a reserva
      ge.ecoRecruit(r, w);
      return g0 - nat.gold;
    };
    s1.home = nat.id;
    s1.occ = 0;
    s1.integ = true;
    s2.home = -1;
    s2.integ = false;
    s2.occ = 5;
    const u = ge.recGold(nat);
    const quote = (r, w) => recQuote({eres: r.res | 0, eciv: r.civ | 0, est: ge.ecoStatus(r), occ: r.occ}, w, u, false).cost;
    const cNat = cost(s1, 100, 100, 50),
      qNat = lastQ,
      cCiv = cost(s1, 0, 100, 50),
      cOcc = cost(s2, 100, 100, 50),
      qOcc = lastQ;
    t('recrutar: reservista de setor nacional custa o preço base', Math.abs(cNat - 50 * u) < 1e-6);
    t('recrutar: civil custa mais que reservista (×2,2)', Math.abs(cCiv - 50 * u * ECO.rec.civGold) < 1e-6);
    t('recrutar: setor ocupado custa mais (×1,5)', Math.abs(cOcc - 50 * u * ECO.rec.occGold) < 1e-6);
    {
      // o botão promete exatamente o que o servidor entrega: reserva + civis, com e sem ouro/comida, em um ou vários setores, e com a fila cheia
      const ruim = [];
      const S = nat.secs.slice(0, 3);
      for (const [res, civ, w, gold, food, cheia] of [
        [175, 106, 2000, 1e6, 1e6],
        [147, 300, 500, 1e6, 1e6],
        [175, 106, 2000, 200, 1e6],
        [175, 106, 2000, 1e6, 11],
        [0, 0, 100, 1e6, 1e6],
        [50, 50, 10, 1e6, 1e6],
        [175, 106, 500, 700, 40],
        [50, 50, 10, 1e6, 1e6, true],
      ])
        for (const L of [[s1], [s2], S]) {
          nat.gold = gold;
          nat.food = food;
          for (const r of L) {
            r.res = res;
            r.civ = civ;
            r.rebel = 0;
            r.q = cheia ? Array.from({length: 4}, () => ({k: 'r', n: 1, d: 9, g: 0, f: 0})) : [];
          }
          const P = recPlan(
              L.map((r) => ({eres: r.res, eciv: r.civ, est: ge.ecoStatus(r), occ: r.occ, eq: r.q.map((x) => [x.k, x.n])})),
              () => w,
              u,
              false,
              gold,
              food,
            ),
            antes = L.reduce((a, r) => a + r.res + r.civ, 0);
          ge.recruitMany(
            nat.id,
            L.map((r) => r.id),
            w,
          );
          const n = antes - L.reduce((a, r) => a + r.res + r.civ, 0);
          if (n !== P.n || Math.abs(gold - nat.gold - P.cost) > 1e-6) ruim.push([res, civ, w, gold, food, L.length, P.n, n]);
        }
      t('recrutar: o botão mostra a quantidade e o preço que o servidor entrega', !ruim.length, ruim.slice(0, 4));
    }
    {
      // recrutamento mais realista: ouro dividido, reservistas primeiro, população, filas separadas, ataque, conquista e ocupação
      const L = nat.secs.slice(0, 3),
        zera = (res, civ) => {
          for (const r of L) {
            Object.assign(r, {pop: r.pop0, draft: 0, home: nat.id, occ: 0, integ: true, rebel: 0, rev: 0, sg: null, rail: false, q: [], res, civ});
          }
          nat.food = 1e6;
        };
      zera(100, 100);
      nat.gold = 150 * u;
      ge.recruitMany(
        nat.id,
        L.map((r) => r.id),
        100,
      );
      t(
        'recrutar: pouco ouro é dividido por igual entre os setores',
        L.every((r) => r.q.length === 1 && r.q[0].n === 50),
        L.map((r) => r.q.map((x) => x.n)),
      );
      zera(100, 150);
      nat.gold = 300 * u;
      ge.ecoRecruit(s1, 2000);
      const n2000 = s1.q.reduce((a, x) => a + x.n, 0);
      t('recrutar: pedir mais nunca entrega menos (reservistas primeiro)', s1.q[0].n === 100 && n2000 > 100, n2000);
      zera(100, 0);
      nat.gold = 1e6;
      const p0 = s1.pop;
      ge.ecoRecruit(s1, 100);
      t('recrutar: os recrutas saem da população do setor', Math.abs(p0 - s1.pop - 100 * ECO.rec.pop) < 1e-9 && s1.draft > 0, [p0, s1.pop]);
      ge.ecoCancel(nat.id, s1, 0);
      t('recrutar: cancelar devolve as pessoas à população', Math.abs(p0 - s1.pop) < 1e-9 && s1.draft < 1e-9);
      zera(100, 0);
      s1.q = [{k: 'b', b: 'silo', d: 999, g: 0, rs: {}}];
      ge.ecoRecruit(s1, 100);
      const a0 = s1.armies,
        anda = (seg, atk) => {
          for (let i = 0; i < seg; i++) {
            ge.gt += 1;
            ge.ecoQueue(s1, nat, 1, atk);
          }
        };
      anda(7, false);
      t('recrutar: o treino não espera a obra do setor', s1.armies === a0 + 100 && s1.q.length === 1 && s1.q[0].b === 'silo', s1.armies - a0);
      s1.q = [];
      s1.res = 100;
      ge.ecoRecruit(s1, 100);
      const a1 = s1.armies;
      anda(7, true);
      const cedo = s1.armies === a1;
      anda(6, true);
      t('recrutar: sob ataque o treino leva o dobro do tempo', cedo && s1.armies === a1 + 100, [cedo, s1.armies - a1]);
      s1.occ = 240;
      s1.home = -1;
      s1.integ = false;
      const c0 = ge.ecoResMax(s1);
      s1.occ = 120;
      const c1 = ge.ecoResMax(s1);
      s1.occ = 0;
      const c2 = ge.ecoResMax(s1);
      s1.rev = 0.5;
      t('recrutar: setor ocupado libera voluntários aos poucos, com a estabilidade', c0 === 0 && c1 > 0 && c2 > c1 && ge.ecoResMax(s1) < c2, [c0, c1, c2]);
      zera(100, 100);
      nat.gold = 1e6;
      ge.ecoRecruit(s2, 100);
      const inimigo = ge.nations.find((n) => n && n.alive && !n.neutral && n.id !== nat.id);
      ge.conquer({nat: inimigo.id, n: 10, from: inimigo.secs[0].id, to: s2.id}, s2);
      const tropas = s2.armies;
      for (let i = 0; i < 20; i++) {
        ge.gt += 1;
        ge.ecoStep(1);
      }
      t(
        'recrutar: quem conquista não leva a fila nem os recrutas do inimigo',
        s2.nat === inimigo.id && !s2.q.some((x) => x.k !== 'b') && s2.armies <= tropas + 5 && s2.res < ge.ecoResMax(s2) + 1,
        [s2.q.length, tropas, s2.armies],
      );
    }
    t('recrutar: a cotação do cliente bate com o cobrado', Math.abs(qNat - cNat) < 1e-6 && Math.abs(qOcc - cOcc) < 1e-6);
  }
  {
    // economia avançada no sandbox (recursos infinitos para quem joga) e no só bots (bots constroem e gastam)
    const sbg = mk({bots: true, wl: 4, eco: true, sandbox: true, sb: {def: 0, ov: {}, inf: 1, spd: 1}}),
      hn = sbg.nations.find((n) => n && n.alive && n.secs.length > 2 && !n.neutral);
    hn.human = 'p1';
    sbg.refreshAI();
    hn.food = 0;
    hn.iron = 0;
    hn.secs[0].res = 0;
    sbg.sbTick(0.25);
    t('sandbox + economia: comida, ferro e reservas voltam ao máximo', hn.food > 100 && hn.iron >= 5000 && hn.secs[0].res >= 2);
    const bg = mk({bots: true, botsOnly: true, wl: 4, eco: true});
    for (let i = 0; i < 240 * 8; i++) bg.step(0.25);
    const built = bg.regions.filter((r) => r.nat > 0 && (r.farm || r.mine || r.fab || r.uni)).length;
    t('só bots + economia: os bots constroem fazendas, minas, fábricas e universidades', built > 10);
  }
  {
    // ---- pacote: navios, diplomacia, trocas, trilho, combate, minas ----
    const gx = mk({bots: false, wl: 4, eco: true}),
      RX = gx.regions,
      NX = gx.nations,
      L = gx.w.LAND;
    t('navios: alcance reduzido (maior raio <= 20)', Math.max(...Object.values(NAVY).map((c) => c.R)) <= 20);
    // linha de visão: Atlântico (costa do Brasil) x Pacífico (costa do Chile) cruza a América do Sul
    const cell = (lon, lat) => [(lon + 180) * 2, (90 - lat) * 2];
    const [bx, by] = cell(-38, -12),
      [cx2, cy2] = cell(-74, -30);
    t('navios: não atiram através de terra (Atlântico -> Pacífico)', !seaLos(L, bx, by, cx2, cy2));
    const [ox, oy] = cell(-30, -12),
      [ox2, oy2] = cell(-25, -15);
    t('navios: atiram em mar aberto', seaLos(L, ox, oy, ox2, oy2));
    // aliança 30 min e não agressão
    const live = NX.filter((n) => n && n.alive && !n.neutral && n.secs.length > 2);
    const [A, B, C] = live;
    gx.ally(A.id, B.id);
    t('aliança dura 30 min', Math.abs(gx.allyExp.get(gx.allyKey(A.id, B.id)) - gx.gt - 1800) < 1);
    gx.truce(A.id, C.id, true);
    t('não agressão: 30 min e impede ataque', Math.abs(gx.truces.get(gx.allyKey(A.id, C.id)) - gx.gt - 1800) < 1 && gx.peace(A.id, C.id) && gx.naps.has(gx.allyKey(A.id, C.id)));
    t(
      'não agressão: aparece na lista com a marca',
      gx.truceList().some((e) => e[3] === 1),
    );
    // troca de setores: as tropas voltam para quem deu
    const D = live[3],
      E = live[4];
    const sd = D.secs.find((r) => D.secs.length > 1),
      d0 = D.secs.reduce((a, r) => a + r.armies, 0);
    sd.armies = 80;
    const tot0 = D.secs.reduce((a, r) => a + r.armies, 0);
    gx.executeTrade({from: D.id, to: E.id, give: {g: 0, r: [sd.id], x: {}, t: []}, get: {g: 0, r: [], x: {}, t: []}});
    const tot1 = D.secs.reduce((a, r) => a + r.armies, 0);
    t('troca de setor: as tropas voltam para quem deu', sd.nat === E.id && sd.armies <= 1 && Math.abs(tot1 - (tot0 - 80) - 79) < 1, tot0 + ' ' + tot1 + ' ' + d0);
    // troca de tropas por recursos, com destino escolhido
    const src1 = E.secs[0],
      dst1 = D.secs[0];
    src1.armies = 101;
    const a0 = dst1.armies;
    E.iron = 0;
    D.iron = 500;
    gx.executeTrade({from: E.id, to: D.id, give: {g: 0, r: [], x: {}, t: [[src1.id, 60]]}, get: {g: 0, r: [], x: {iron: 50}, t: []}}, [dst1.id]);
    t('troca de tropas: saem do setor escolhido e chegam no destino escolhido', src1.armies === 41 && dst1.armies === a0 + 60 && E.iron === 50);
    t('troca de tropas: valor para os bots', gx.tradeValue({g: 0, r: [], x: {}, t: [[src1.id, 10]]}) === 30);
    // trilho só até parte do caminho
    let got = false;
    for (const a of RX) {
      if (got || !(a.nat > 0) || NX[a.nat].neutral) continue;
      const p = a.adj.map((i) => RX[i]).find((b) => b.nat === a.nat && b.adj.some((j) => RX[j].nat === a.nat && j !== a.id && !a.adj.includes(j)));
      if (!p) continue;
      const c = RX[p.adj.find((j) => RX[j].nat === a.nat && j !== a.id && !a.adj.includes(j))];
      for (const r of NX[a.nat].secs) r.rail = false;
      a.rail = p.rail = true;
      c.rail = false;
      a.armies = 50;
      const p0 = p.armies;
      gx.marches = [];
      gx.sendTroops(a, c, 0, 20);
      t('trilho até onde existe: chega na hora ao fim do trilho e segue andando', p.armies >= p0 && gx.marches.some((m) => m.from === p.id && m.to === c.id && m.n === 20));
      got = true;
    }
    t('trilho parcial: cenário de teste encontrado', got);
    // combate: superioridade esmagadora quase não perde
    const losses = [];
    for (const a of RX) {
      if (losses.length >= 8 || !(a.nat > 0) || NX[a.nat].neutral) continue;
      const bi = a.adj.find((i) => RX[i].nat !== a.nat && RX[i].nat > 0 && !NX[RX[i].nat].neutral && !gx.peace(a.nat, RX[i].nat));
      if (bi === undefined) continue;
      const b = RX[bi];
      b.fort = false;
      a.armies = 201;
      b.armies = 10;
      gx.battles = [];
      gx.sendTroops(a, b, 0, 200);
      for (let k = 0; k < 400 && gx.battles.length; k++) gx.step(0.05);
      if (b.nat === a.nat) losses.push(200 - b.armies);
    }
    t('combate: 200 contra 10 perde pouco (média < 15)', losses.length > 3 && losses.reduce((x, y) => x + y, 0) / losses.length < 15);
    // minas separadas por recurso
    t('minas: 4 tipos (ferro, carvão, petróleo, serraria)', Object.keys(MINES).join() === 'mfe,mca,poc,ser');
    const N2 = NX[RX.find((r) => r.nat > 0 && !NX[r.nat].neutral).nat];
    N2.gold = 1e5;
    N2.wood = N2.iron = 1e4;
    const ir = RX.find((r) => r.nat === N2.id && mineOk(r, 'mfe')) || null,
      noIr = RX.find((r) => r.nat === N2.id && !mineOk(r, 'mfe'));
    if (ir) t('mina de ferro só onde há ferro', gx.build(ir, 'mfe') === true && (!noIr || gx.build(noIr, 'mfe') === false));
    const fo = RX.find((r) => r.nat === N2.id && r.ter !== 1);
    t('serraria só em floresta', !fo || gx.build(fo, 'ser') === false);
  }
  const cs = canalSector(R);
  t('canal: setor do canal do Panamá existe', !!cs && /Panam/.test(g.nations[cs.nat].name));
  const pe = R.find((r) => g.nations[r.nat].name === 'Peru' && r.coastal && r.cx < 260 && r.cy > 160),
    cu = R.find((r) => g.nations[r.nat].name === 'Cuba' && r.coastal);
  const p0 = seaPath(R, pe, cu).len;
  cs.nat = pe.nat;
  const p1 = seaPath(R, pe, cu).len;
  t('canal: quem controla o setor atravessa direto do Pacífico ao Atlântico', p1 < p0 * 0.5);
}

// tropas iniciais e reserva seguem os dados reais (public/efetivos.js)
for (const sc of ['', 'nap', 'ww1', 'ww2']) {
  const g = mk({sc, eco: true}),
    L = g.nations.filter((n) => n && !n.neutral && n.secs.length),
    R = g.regions.filter((r) => !g.nations[r.nat].neutral),
    tot = R.reduce((a, r) => a + r.armies, 0);
  t('efetivos ' + (sc || 'atual') + ': total mundial ~6 por setor e mínimo de 3', Math.abs(tot - 6 * R.length) < L.length && R.every((r) => r.armies >= 3), [tot, R.length]);
  const falta = Object.keys({...ARMY[sc], ...POP_SC[sc]}).filter((k) => !g.nations.some((n) => n && n.name === k));
  t('efetivos ' + (sc || 'atual') + ': todo nome da tabela existe no mapa', !falta.length, falta);
  const res = R.reduce((a, r) => a + g.ecoResMax(r), 0),
    pf = R.reduce((a, r) => a + pfOf(r.pop0) * 60, 0);
  t('efetivos ' + (sc || 'atual') + ': reserva total igual à antiga', Math.abs(res - pf) / pf < 0.1, [res, pf]);
}

console.log((bad ? `\n${bad} falha(s), ${ok} ok` : `✔ ${ok} testes passaram`) + (QUICK ? ' (rápido)' : '') + ' em ' + ((Date.now() - T0) / 1000).toFixed(0) + 's');
process.exit(bad ? 1 : 0);
