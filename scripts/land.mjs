// Tanques e artilharia (src/land.js): comprar, viajar com as tropas, combate, bombardeio, manutenção e salvar. Uso: node scripts/land.mjs
import {Game, mkFim} from '../src/game.js';
import {LAND_UNITS as U} from '../public/landdata.js';
let bad = 0;
const t = (n, c, x = '') => {
  if (!c) {
    bad++;
    console.log('✘', n, x);
  } else console.log('✔', n);
};
const mk = (extra = {}) => {
  const g = new Game(3, {bots: false, goal: 60, sc: 'ww2', eco: true, ...extra}, {emit() {}, elim() {}});
  g.start();
  g.declareWar = () => {};
  g.peace = () => false;
  g.shield = () => false;
  return g;
};
// um setor meu em planície e um vizinho de outro país
const par = (g) => {
  for (const a of g.regions) {
    if (a.nat < 1 || g.nations[a.nat].neutral) continue;
    const b = a.adj.map((i) => g.regions[i]).find((d) => d.nat > 0 && d.nat !== a.nat && !g.nations[d.nat].neutral && !g.friendly(a.nat, d.nat));
    if (b) {
      const A = g.nations[a.nat];
      A.gold = 5000;
      A.iron = A.oil = A.food = 500;
      a.ter = b.ter = 0;
      return [a, b, A];
    }
  }
};
{
  const g = mk(),
    [a, b, A] = par(g);
  const g0 = A.gold,
    i0 = A.iron;
  t('compra tanque', g.buyUnit(A.id, a.id, 'tk') && a.tk === 1);
  t('cobra ouro e ferro', A.gold < g0 && i0 - A.iron === U.tk.iron);
  t('não compra em setor alheio', !g.buyUnit(A.id, b.id, 'tk'));
  t('tipo inválido é recusado', !g.buyUnit(A.id, a.id, 'armies'));
  for (let i = 0; i < 9; i++) g.buyUnit(A.id, a.id, 'tk');
  t('limite por setor', a.tk === U.max);
  a.armies = 101;
  b.armies = 50;
  g.sendTroops(a, b, 0.5);
  const bt = g.battles[0];
  t('tanques vão com as tropas (metade)', bt && bt.tk === 3 && a.tk === 2, JSON.stringify([bt && bt.tk, a.tk]));
  t('apoio conta em planície', g.landEdge(bt, b) > 0);
  A.dry = true;
  t('sem petróleo não apoia', g.landEdge(bt, b) === 0);
  A.dry = false;
  g.retreat(A.id, b.id, a.id);
  t('recuo devolve os tanques', a.tk === U.max, a.tk);
}
{
  const g = mk(),
    [a, b, A] = par(g);
  a.armies = 1000;
  a.tk = 4;
  b.armies = 5;
  g.sendTroops(a, b, 0.9);
  for (let i = 0; i < 400 && b.nat !== A.id; i++) g.step(0.25);
  t('tanques entram no setor conquistado', b.nat === A.id && b.tk > 0, b.tk);
}
{
  const g = mk(),
    [a, b, A] = par(g);
  t('sem artilharia não bombardeia', !g.bombard(A.id, b.id));
  g.buyUnit(A.id, a.id, 'art');
  g.buyUnit(A.id, a.id, 'art');
  b.armies = 100;
  b.fort = true;
  const i0 = A.iron;
  t('bombardeia o vizinho', g.bombard(A.id, b.id));
  t('mata parte das tropas', b.armies === 100 - 2 * 4, b.armies);
  t('cala a fortaleza', b.fort && !g.fortUp(b));
  t('gasta munição', i0 - A.iron === 2 * U.ammo);
  t('precisa recarregar', !g.bombard(A.id, b.id));
  g.gt += U.cd + 1;
  t('recarregado atira de novo', g.bombard(A.id, b.id));
  t(
    'lista para a tela',
    g.landRows(null).some((e) => e[0] === a.id && e[2] === 2 && e[3] > 0),
  );
  const s = JSON.parse(JSON.stringify(g.dump())),
    g2 = mk();
  g2.load(s);
  t('salva e carrega', g2.regions[a.id].art === 2 && g2.regions[a.id].gcd === a.gcd);
}
{
  const g = mk(),
    [a, , A] = par(g);
  a.tk = 5;
  A.oil = 100;
  g.landUpkeep(10);
  t('tanque gasta petróleo', Math.abs(100 - A.oil - 5 * U.oil * 10) < 1e-9, A.oil);
  A.oil = 0;
  g.landUpkeep(1);
  t('fica sem combustível', A.dry === true);
  let avisos = 0;
  g.emit = () => avisos++;
  A.human = true;
  A.dry = false;
  A.dryGt = undefined;
  for (let i = 0; i < 40; i++) {
    A.oil = i % 2 ? 0.001 : 0; // o poço pinga e o tanque bebe
    g.gt += 0.25;
    g.landUpkeep(0.25);
  }
  t('estoque pingando avisa uma vez só', avisos === 1, avisos);
}
{
  const g = mk(),
    [a, b] = par(g);
  const dur = (k) => {
    a.tk = a.art = 0;
    if (k) a[k] = 5;
    a.armies = 100;
    g.marcha(a, b, 99, 'land');
    return g.marches.pop().dur;
  };
  const d0 = dur(),
    d1 = dur('tk'),
    d2 = dur('art');
  t('tanque acelera e artilharia atrasa a marcha', d1 <= d0 && d2 > d0, [d0, d1, d2].join(' '));
}
{
  const g = mk(),
    [a, b, A] = par(g);
  const vai = (esc) => {
    a.armies = 101;
    a.tk = 4;
    a.art = 2;
    b.armies = 500;
    g.battles.length = 0;
    g.sendTroops(a, b, 0.5, undefined, undefined, esc);
    const x = g.battles[0];
    return [x.tk || 0, x.art || 0, a.tk, a.art].join();
  };
  t('escolha 0: tanques e canhões ficam', vai({tk: 0, art: 0}) === '0,0,4,2', vai({tk: 0, art: 0}));
  t('escolha da quantidade', vai({tk: 3, art: 2}) === '3,2,1,0', vai({tk: 3, art: 2}));
  t('escolha maior que o estoque leva o que há', vai({tk: 99}) === '4,1,0,1', vai({tk: 99}));
}
{
  // a tela recebe quantos tanques e canhões vão em cada marcha
  const f = (m) => JSON.stringify(mkFim(m));
  t('marcha só com infantaria não muda a mensagem', f({}) === '[]' && f({rest: [4]}) === '[[4]]' && f({sd: 7}) === '[0,7]');
  t('marcha leva tanques e canhões na mensagem', f({tk: 3, art: 2}) === '[0,null,3,2]' && f({tk: 1, sd: 7, rest: [4]}) === '[[4],7,1,0]');
}
{
  // tanque e canhão não voam: com caminho por terra o grupo todo vai por terra; sem caminho, só as tropas voam e o jogador é avisado
  const voo = (esc, achar) => {
    const g = mk(),
      msg = [];
    g.emit = (_, m) => msg.push(m.x || '');
    for (const a of g.regions) {
      if (a.nat < 1 || a.rebel || g.nations[a.nat].neutral) continue;
      a.air = true;
      const b = g.regions.find((d) => d !== a && !d.rebel && g.route(a, d, 0) === 'air' && achar(g, a, d));
      if (b) {
        g.nations[a.nat].human = true;
        Object.assign(a, {armies: 101, tk: 5, art: 4, rail: false});
        const ok = g.sendTroops(a, b, 1, undefined, undefined, esc),
          m = g.marches.at(-1);
        return {ok, a, m, avisou: msg.some((x) => x.includes('Avião não leva'))};
      }
      a.air = false;
    }
  };
  const dentro = (g, a, d) => d.nat === a.nat && g.ownPath(a, d),
    ilha = (g, a, d) => d.nat === a.nat && !g.ownPath(a, d),
    fora = (g, a, d) => d.nat > 0 && d.nat !== a.nat;
  let v = voo({}, dentro);
  t('com tanques e canhões, dentro do país o grupo vai por terra', v.ok && v.m.k !== 'p' && v.m.tk === 5 && v.m.art === 4 && v.avisou);
  v = voo({tk: 0, art: 2}, dentro);
  t('só com artilharia também vai por terra', v.ok && v.m.k !== 'p' && !v.m.tk && v.m.art === 2 && v.a.tk === 5);
  v = voo({tk: 0, art: 0}, dentro);
  t('deixando o equipamento no setor, as tropas voam', v.ok && v.m.k === 'p' && v.a.tk === 5 && v.a.art === 4 && !v.avisou);
  for (const [nome, f] of [
    ['território seu sem caminho por terra', ilha],
    ['setor inimigo distante', fora],
  ]) {
    v = voo({}, f);
    t(nome + ': só as tropas voam, equipamento fica e avisa', v && v.ok && v.m.k === 'p' && !v.m.tk && !v.m.art && v.a.tk === 5 && v.a.art === 4 && v.avisou);
  }
}
process.exit(bad ? 1 : 0);
