// Pesquisas militares e "Preparo militar real": tabela dos países, efeitos em combate/marcha/recrutamento, bots, cenários e salvamento.
import {Game} from '../src/game.js';
import {TECH, TECH_KEYS, TECH_INI, noTech, startTech, packTech, unpackTech, saveK, techName} from '../public/techs.js';
import {genWorld} from '../public/world.js';
let ok = 0,
  bad = 0;
const t = (n, c, x) => {
  if (c) ok++;
  else {
    bad++;
    console.log('FALHOU', n, x === undefined ? '' : JSON.stringify(x));
  }
};
const mk = (o = {}, seed = 11) => {
  const g = new Game(seed, {wl: 4, sc: '', bots: false, goal: 80, eco: true, mil: true, ...o}, {emit() {}, elim() {}});
  g.start();
  return g;
};
const nat = (g, nome) => g.nations.find((n) => n && n.name === nome);

// tabela: nomes existem no cenário, letras e níveis valem, nada do que não existia na época
for (const [sc, L] of Object.entries(TECH_INI)) {
  const w = genWorld(11, 4, sc),
    nomes = new Set(w.nations.filter((n) => n && !n.neutral && n.secs.length).map((n) => n.name)),
    g = mk({sc});
  for (const [nome, v] of Object.entries(L)) {
    t(`${sc || 'atual'}: ${nome} existe no mapa`, nomes.has(nome));
    const p = v.split(' ');
    t(`${sc || 'atual'}: ${nome} escrito certo`, p.every((x) => /^[ibdlfmra][1-3]$/.test(x)) && new Set(p.map((x) => x[0])).size === p.length, v);
    t(`${sc || 'atual'}: ${nome} começa como na tabela`, JSON.stringify(nat(g, nome)?.tech) === JSON.stringify(startTech(nome, sc)));
    t(
      `${sc || 'atual'}: ${nome} sem pesquisa proibida`,
      p.every((x) => !g.ban.has('tech:' + x[0])),
    );
  }
}
{
  const g = mk(),
    c = nat(g, 'Suíça').tech;
  t('Suíça só tem Defesa', c.d === 3 && TECH_KEYS.every((k) => k === 'd' || !c[k]), c);
  const soma = (n) => packTech(nat(g, n).tech).reduce((a, b) => a + b, 0);
  t('EUA > Rússia e China > Brasil > Uruguai', soma('Estados Unidos') > soma('Rússia') && soma('China') > soma('Brasil') && soma('Brasil') > soma('Uruguai') && !soma('Uruguai'));
  const o = mk({mil: false});
  t(
    'opção desligada: todos do zero',
    o.nations.every((n) => !n || packTech(n.tech).every((x) => !x)),
  );
}
// combate: duelos repetidos, sem fortaleza e em terreno neutro
{
  const g = mk({eco: false}),
    A = nat(g, 'Argentina'),
    B = nat(g, 'Uruguai');
  g.declareWar?.(A.id, B.id);
  g.wars.add(g.allyKey(A.id, B.id));
  const r = B.secs.find((x) => A.secs.some((y) => y.adj.includes(x.id))),
    a = A.secs.find((y) => y.adj.includes(r.id));
  r.fort = false;
  r.cap = false;
  const conq = g.conquer;
  const duelo = (ta, tb, N = 1500) => {
    A.tech = {...noTech(), ...ta};
    B.tech = {...noTech(), ...tb};
    let v = 0,
      la = 0,
      ld = 0;
    for (let i = 0; i < N; i++) {
      r.armies = 40;
      r.sg = null;
      g.conquer = () => v++;
      const b = {from: a.id, to: r.id, n: 40, nat: A.id, timer: 0};
      let q = 0;
      while (b.n > 0 && r.armies >= 1 && q++ < 5000) g.resolveRound(b);
      if (q >= 5000) t('batalha termina', false);
      la += b.lg.la;
      ld += b.lg.ld;
    }
    g.conquer = conq;
    return {v: v / N, troca: la / ld};
  };
  t('é inimigo de verdade', !g.peace(A.id, B.id));
  const z = duelo({}, {}),
    inf = duelo({i: 3}, {}),
    bl = duelo({b: 3}, {}),
    df = duelo({}, {d: 3}),
    nada = duelo({d: 3}, {b: 3}),
    max = duelo({i: 3, b: 3}, {}),
    igual = duelo({i: 3, b: 3}, {i: 3, d: 3});
  const perto = (n, x, alvo) => t(n, Math.abs(x / z.troca / alvo - 1) < 0.07, {troca: x / z.troca, alvo});
  perto('Infantaria 3 no ataque: 18% menos baixas', inf.troca, 0.82);
  perto('Blindados 3: 15% menos baixas ao atacar', bl.troca, 0.85);
  perto('Defesa 3: 15% menos baixas ao defender', df.troca, 1 / 0.85);
  perto('Defesa não ajuda a atacar nem Blindados a defender', nada.troca, 1);
  perto('máximo do ataque: 33%', max.troca, 0.67);
  perto('os dois no máximo: equilibrado', igual.troca, 1);
  t('atacante bem preparado vence mais', max.v > z.v + 0.2, [z.v, max.v]);
  // exércitos enormes (dados que valem muitas tropas)
  A.tech = {...noTech(), i: 3, b: 3};
  B.tech = noTech();
  let lA = 0;
  for (let i = 0; i < 3000; i++) lA += g.hurt(1000, saveK(A.tech, true));
  t('baixas em massa: média certa', Math.abs(lA / 3e6 - 0.67) < 0.01, lA / 3e6);
  r.rebel = 1;
  B.tech = {...noTech(), i: 3, d: 3};
  t('rebeldes não usam a pesquisa do país', g.techSave(r, B.id, false) === 0);
  r.rebel = 0;
  t('bot: defensor preparado vale mais', g.techEdge(A.id, r) === 1 && ((A.tech = noTech()), g.techEdge(A.id, r) > 1.4), g.techEdge(A.id, r));
}
// marcha e recrutamento
{
  const g = mk({eco: false}),
    n = nat(g, 'Rússia'),
    longe = (x, y) => Math.hypot(x.cx - y.cx, x.cy - y.cy),
    [a, b] = n.secs
      .flatMap((x) => x.adj.filter((i) => g.regions[i].nat === n.id).map((i) => [x, g.regions[i]]))
      .filter(([x, y]) => Math.abs(x.cx - y.cx) < 200)
      .sort((p, q) => longe(...q) - longe(...p))[0]; // vizinhos bem distantes: perto demais cai no tempo mínimo de 0,5 s
  const dur = (l) => {
    n.tech.l = l;
    a.armies = 50;
    a.rail = b.rail = false;
    g.marches.length = 0;
    g.sendTroops(a, b, 0.5);
    return g.marches[0]?.dur;
  };
  const d0 = dur(0),
    d3 = dur(3);
  t('Logística 3: 24% mais rápido', d0 > 0.7 && Math.abs(d0 / d3 - 1.24) < 0.001, [d0, d3]);
  n.tech.f = 0;
  const c0 = g.recGold(n);
  n.tech.f = 3;
  t('Indústria militar 3: 15% mais barato', Math.abs(g.recGold(n) / c0 - 0.85) < 1e-9);
}
// comprar, bots, cenários antigos, rede e salvamento
{
  const g = mk(),
    n = nat(g, 'Uruguai');
  for (const k of TECH_KEYS) {
    n.rp = 460;
    t('compra os 3 níveis de ' + TECH[k].name, g.buyTech(n.id, k) && g.buyTech(n.id, k) && g.buyTech(n.id, k) && n.rp === 0 && !g.buyTech(n.id, k));
  }
  const m = nat(g, 'Bolívia');
  m.rp = 3680;
  let q = 0;
  while (g.aiTech(m) && g.buyTech(m.id, g.aiTech(m)) && q < 40) q++;
  t('bot pesquisa os 8 ramos até o fim', q === 24 && m.rp === 0 && !g.aiTech(m), q);
  t('rede: ida e volta', JSON.stringify(unpackTech(packTech(startTech('Rússia', '')))) === JSON.stringify(startTech('Rússia', '')) && packTech(unpackTech(0)).every((x) => !x));
  const d = JSON.parse(JSON.stringify(g.dump())),
    h = mk();
  h.load(d);
  t('salvar e abrir mantém as pesquisas', JSON.stringify(h.nations.map((x) => x && x.tech)) === JSON.stringify(g.nations.map((x) => x && x.tech)));
  d.nat[m.id][6] = {m: 2, r: 1, a: 0};
  h.load(d);
  t('salvo antigo (só 3 pesquisas) abre', h.nations[m.id].tech.m === 2 && h.nations[m.id].tech.i === 0 && Number.isFinite(h.recGold(h.nations[m.id])));
  for (const sc of ['nap', 'ww1']) {
    const x = mk({sc}),
      p = x.nations.find((y) => y && !y.neutral && y.secs.length > 3);
    p.rp = 1e4;
    t(sc + ': pesquisa da época vale, mísseis/radar/antiaéreo não', x.buyTech(p.id, 'd') && !['m', 'r', 'a'].some((k) => x.buyTech(p.id, k)));
    p.gold = 1e5;
    Object.assign(p, {iron: 1e4, coal: 1e4, wood: 1e4, oil: 1e4});
    t(sc + ': universidade pode ser construída', x.build(p.secs[0], 'uni') !== false);
  }
  t('nome da época', techName('b', 'nap') === 'Cavalaria' && techName('b', 'ww1') === 'Artilharia' && techName('b', '') === 'Blindados');
}
console.log(`preparo: ${ok} ok, ${bad} falha(s)`);
process.exit(bad ? 1 : 0);
