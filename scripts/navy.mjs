// Marinha (src/navy.js): construir, guardar um setor, atirar em navios/marchas/setores, vida, antiaéreo naval, salvar/carregar. Uso: node scripts/navy.mjs
import {Game} from '../src/game.js';
import {W} from '../public/world.js';
import {NAVY, navyKey} from '../public/navydata.js';
import {wdx, seaPath, seaPos, waterRoute} from '../public/world.js';
import {depOf} from '../public/climate.js';
let bad = 0;
const t = (n, c, x = '') => {
  if (!c) {
    bad++;
    console.log('✘', n, x);
  } else console.log('✔', n);
};
const log = [];
const mk = (sc = '', extra = {}) => {
  const g = new Game(3, {bots: false, goal: 60, sc, ...extra}, {emit: (n, m) => m.t === 'lg' && log.push(m.x), elim() {}});
  g.start();
  return g;
};
const dist = (a, b) => Math.hypot(wdx(a.cx, b.cx), a.cy - b.cy);
// um setor com porto possível e um inimigo litorâneo qualquer
const setup = (g) => {
  const a = g.regions.find((r) => r.coastal && !g.nations[r.nat].neutral && r.nat > 0);
  const A = g.nations[a.nat];
  a.port = true;
  A.gold = 5000;
  return [a, A];
};
{
  // países de litoral estreito (SAIDA_MAR em world.js): fazem porto, constroem navio e ele chega ao oceano
  const g = mk('', {wl: 4}),
    longe = g.nations.find((n) => n && n.name === 'Brasil').secs.find((r) => r.coastal && !r.lake);
  for (const nome of ['Iraque', 'Saara Ocidental', 'Jordânia', 'Eslovênia', 'Gâmbia', 'Palestina']) {
    const n = g.nations.find((x) => x && x.name === nome),
      a = n && n.secs.find((r) => r.coastal && !r.lake);
    if (!a) {
      t(nome + ' tem setor com mar', false);
      continue;
    }
    n.gold = 1e6;
    const porto = g.build(a, 'port');
    a.port = true;
    const navio = g.buildShip(n.id, a.id),
      s = g.ships[g.ships.length - 1];
    t(nome + ': porto, navio e viagem até o Brasil', porto && navio && s.nat === n.id && g.moveShip(n.id, s.id, longe.id) && s.st === 'sail', [porto, navio]);
  }
}
for (const [sc, key] of [
  ['nap', 'linha'],
  ['ww1', 'dread'],
  ['ww2', 'cruz'],
  ['', 'destro'],
  ['ww1', 'dread'],
]) {
  t('era ' + (sc || 'atual') + ' => ' + key, navyKey(sc) === key);
}
{
  const g = mk('ww1'),
    [a, A] = setup(g),
    cfg = NAVY.dread,
    gold0 = A.gold;
  t('sem porto não constrói', (a.port = false) || !g.buildShip(A.id, a.id));
  a.port = true;
  t('constrói com porto', g.buildShip(A.id, a.id) && g.ships.length === 1);
  t('cobra ouro (com desconto de fábrica)', gold0 - A.gold === g.wcost(A, cfg.cost));
  t('nasce com vida cheia e parado', g.ships[0].hp === cfg.hp && g.ships[0].st === 'guard');
  const other = g.regions.find((r) => r.nat !== A.id && r.nat > 0 && g.nations[r.nat].alive && r.nat !== a.nat);
  for (let i = 0; i < 5; i++) g.buildShip(A.id, a.id);
  t('sem limite de navios por nação', g.ships.length === 6);
  t('não constrói em setor de outro dono', !g.buildShip(A.id, other.id));
  {
    // navio parado em terra (dado antigo ou posto ruim) volta sozinho para a água
    const sh = g.ships[1],
      c = a.cells[0];
    sh.x = sh.tx = (c % W) + 0.5;
    sh.y = sh.ty = Math.floor(c / W) + 0.5;
    sh.st = 'guard';
    g.step(0.25);
    t('navio parado em terra é levado à água mais próxima', !g.w.LAND[Math.floor(sh.y) * W + (Math.floor(sh.x) % W)], [sh.x, sh.y]);
  }
  // mover
  const far = g.regions.filter((r) => r.coastal && dist(r, a) > 120)[0];
  const s = g.ships[0];
  t('manda guardar setor litorâneo distante', g.moveShip(A.id, s.id, far.id) && s.st === 'sail');
  let onLand = 0,
    n0 = 0;
  for (let i = 0; i < 4000 && s.st === 'sail'; i++, n0++) {
    g.step(0.25);
    if (g.w.LAND[Math.floor(s.y) * W + (Math.floor(s.x) % W)]) onLand++;
  }
  t('viaja só pela água (nunca sobre a terra)', n0 > 3 && s.st === 'guard' && onLand === 0);
  const inl = g.regions.find((r) => !r.coastal);
  t('interior não serve de posto', !g.moveShip(A.id, g.ships[1].id, inl.id));
  // posto em pleno mar (sem setor): vale; em terra interior não
  const sea = (() => {
    for (let y = 40; y < 300; y += 7) for (let x = 3; x < 700; x += 7) if (!g.w.LAND[y * W + x]) return [x + 0.5, y + 0.5];
  })();
  t('posto em ponto do mar', g.moveShip(A.id, s.id, null, sea[0], sea[1]) && s.st === 'sail' && s.at === -1);
  t('posto em terra interior é recusado', !g.moveShip(A.id, s.id, null, inl.cx, inl.cy));
  t('só o dono manda', !g.moveShip(other.nat, s.id, far.id));
  for (let i = 0; i < 4000 && s.st === 'sail'; i++) g.step(0.25);
  t('chega e fica de guarda', s.st === 'guard');
  t('dispensar', g.scuttle(A.id, g.ships[2].id) && g.ships.length === 5);
  // salvar/carregar
  const d = JSON.parse(JSON.stringify(g.dump()));
  const g2 = mk('ww1');
  g2.load(d);
  t('salvar/carregar mantém navios', g2.ships.length === g.ships.length && g2.ships[0].at === s.at);
}
{
  // combate: navio não ataca terra firme (só navios e tropas em marcha)
  const g = mk('ww2'),
    [a, A] = setup(g);
  g.buildShip(A.id, a.id);
  const s = g.ships[0],
    cfg = NAVY.cruz;
  const foe = g.regions.find((r) => r.coastal && r.nat !== A.id && !g.nations[r.nat].neutral && !g.peace(A.id, r.nat) && dist(r, a) > 0);
  const F = g.nations[foe.nat];
  foe.armies = 80;
  g.moveShip(A.id, s.id, foe.id);
  for (let i = 0; i < 4000 && s.st === 'sail'; i++) g.step(0.25);
  const b0 = foe.armies;
  log.length = 0;
  for (let i = 0; i < 80; i++) g.step(0.25);
  t('não ataca setor em terra firme', foe.armies >= b0 && !log.some((l) => /bombardeou/.test(l)), `${b0} -> ${foe.armies}`);
  g.ally(A.id, F.id);
  g.breakAlly(A.id, F.id, true);
  // navio contra navio
  const g3 = mk('nap'),
    [a3, A3] = setup(g3);
  g3.buildShip(A3.id, a3.id);
  const foe3 = g3.regions.find((r) => r.coastal && r.port !== undefined && r.nat !== A3.id && !g3.nations[r.nat].neutral && !g3.peace(A3.id, r.nat));
  foe3.port = true;
  g3.nations[foe3.nat].gold = 5000;
  g3.buildShip(foe3.nat, foe3.id);
  const my = g3.ships.find((x) => x.nat === A3.id),
    en = g3.ships.find((x) => x.nat === foe3.nat);
  my.x = en.x + 1;
  my.y = en.y;
  my.st = en.st = 'guard';
  my.cd = en.cd = 0;
  for (let i = 0; i < 4000 && g3.ships.length === 2; i++) g3.step(0.25);
  t('navios inimigos se atacam até um afundar', g3.ships.length < 2, g3.ships.map((x) => x.hp).join());
  // transporte pelo mar é afundado
  const g4 = mk('ww1'),
    [a4, A4] = setup(g4);
  g4.buildShip(A4.id, a4.id);
  const sh = g4.ships[0],
    tgt = g4.regions.find((r) => r.coastal && r.nat !== A4.id && !g4.nations[r.nat].neutral && r.nat !== a4.nat && !g4.peace(A4.id, r.nat)),
    E = g4.nations[tgt.nat];
  g4.moveShip(A4.id, sh.id, tgt.id);
  for (let i = 0; i < 4000 && sh.st === 'sail'; i++) g4.step(0.25);
  tgt.armies = 1;
  const att = g4.regions.find((r) => r.nat === tgt.nat && r.id !== tgt.id);
  g4.marches.push({id: g4.mid++, from: att.id, to: tgt.id, n: 100, nat: E.id, t: 0, dur: 99});
  sh.nat = A4.id;
  sh.cd = 0;
  const m = g4.marches[g4.marches.length - 1];
  m.nat = E.id;
  // inimigo da marcha é a nação do alvo?? precisa ser inimigo do navio: usa outra nação
  const E2 = g4.nations.find((n) => n && n.alive && !n.neutral && n.id !== A4.id && n.id !== tgt.nat && !g4.peace(A4.id, n.id));
  m.nat = E2.id;
  m.to = tgt.id;
  const n0 = m.n;
  g4.step(0.25);
  t('tropas em marcha por terra NÃO levam tiro do navio', m.n === n0, `${n0} -> ${m.n}`);
  // tropas em travessia real pelo mar, com o navio parado no meio da rota: perdem tropas mesmo sendo muitas
  {
    const g5 = mk('ww1'),
      R5 = g5.regions;
    let pr = null;
    for (const a5 of R5) {
      if (!a5.coastal || a5.nat <= 0 || g5.nations[a5.nat].neutral) continue;
      a5.port = true;
      for (const b5 of R5) {
        if (b5.id === a5.id || !b5.coastal || b5.nat === a5.nat || b5.nat <= 0 || g5.nations[b5.nat].neutral || a5.adj.includes(b5.id) || g5.route(a5, b5) !== 'sea') continue;
        const sp = seaPath(R5, a5, b5);
        if (sp && sp.len > 60) {
          pr = [a5, b5, sp];
          break;
        }
      }
      if (pr) break;
      a5.port = false;
    }
    const [a5, b5, sp] = pr;
    b5.port = true;
    g5.nations[b5.nat].gold = 9999;
    g5.buildShip(b5.nat, b5.id);
    const s5 = g5.ships[0],
      mid = seaPos(sp, 0.5);
    Object.assign(s5, {x: mid[0], y: mid[1], tx: mid[0], ty: mid[1], st: 'guard', at: -1});
    g5.truces.clear();
    g5.nations[a5.nat].allies.delete(b5.nat);
    g5.nations[b5.nat].allies.delete(a5.nat);
    a5.armies = 2000;
    g5.sendTroops(a5, b5, 1);
    const m5 = g5.marches[g5.marches.length - 1];
    for (let i = 0; i < 800 && g5.marches.includes(m5); i++) g5.step(0.25);
    t('cada salva mata 50 tropas do transporte no mar', 1999 - m5.n >= 50 && (1999 - m5.n) % 50 === 0, `restaram ${m5.n} de 1999`);
  }
}
{
  // antiaéreo naval + bots + modo eco
  const g = mk('', {eco: true}),
    [a, A] = setup(g);
  t('eco: sem ferro/carvão não constrói', (A.iron = 0) === 0 && !g.buildShip(A.id, a.id));
  A.iron = A.coal = A.wood = 500;
  A.oil = 5;
  t('eco: sem petróleo não constrói (destróier exige petróleo)', !g.buildShip(A.id, a.id));
  A.oil = 500;
  const i0 = A.iron;
  t('eco: constrói e gasta recursos (inclusive petróleo)', g.buildShip(A.id, a.id) && A.iron < i0 && A.oil === 500 - NAVY.destro.eco.oil);
  const s = g.ships[0];
  {
    // combustível: navegar gasta petróleo; sem petróleo anda à metade da velocidade
    const far = g.regions.find((r) => r.coastal && r.id !== a.id && g.route(a, r) === 'sea' && (seaPath(g.regions, a, r) || {len: 0}).len > 150);
    const o0 = A.oil;
    g.moveShip(A.id, s.id, far.id);
    for (let i = 0; i < 8; i++) g.step(0.25);
    t('navegar gasta petróleo', A.oil < o0, `${o0} -> ${A.oil}`);
    const p0 = s.pd;
    A.oil = 0;
    g.step(1);
    t('sem petróleo o navio anda à metade da velocidade', Math.abs(s.pd - p0 - NAVY.destro.spd * 0.5) < 0.2, `${s.pd - p0}`);
    A.oil = 500;
  }
  s.st = 'guard';
  t('sem navio perto o escudo naval é nulo', g.shipShield({cx: (a.cx + 300) % 720, cy: a.cy}, A.id) === -1);
  t('destróier reforça o antiaéreo de setor próximo', g.shipShield({cx: s.x + 3, cy: s.y}, A.id) === NAVY.destro.aa);
  t(
    'o escudo vale para aliados e não para inimigos',
    g.shipShield({cx: s.x + 3, cy: s.y}, g.nations.find((n) => n && n.id !== A.id && !n.neutral && !g.allied(n.id, A.id)).id) === -1,
  );
  {
    // petróleo: mina em setor com depósito produz; míssil gasta
    const og = mk('', {eco: true}),
      oils = og.regions.filter((r) => depOf(r).oil && r.nat > 0 && !og.nations[og.regions[r.id].nat].neutral);
    t('há setores com petróleo no mapa (>=10)', oils.length >= 10, String(oils.length));
    const o = oils[0],
      N = og.nations[o.nat];
    N.gold = 5000;
    N.wood = 500;
    t('mina/poço em setor com petróleo é aceita', og.ecoBuild(o, 'mine', {mine: 90}) === true);
    for (let i = 0; i < 4 * 60; i++) og.step(0.25);
    const o1 = N.oil;
    for (let i = 0; i < 4 * 60; i++) og.step(0.25);
    t('poço produz petróleo', o.mine && N.oil > o1 + 1, `${o1} -> ${N.oil}`);
    const dry = og.regions.find((r) => !depOf(r).oil && !depOf(r).iron && !depOf(r).coal && r.nat === o.nat);
    t('sem depósito não há mina/poço', !dry || !og.ecoBuild(dry, 'mine', {mine: 90}));
  }
  const g2 = mk('', {});
  let built = 0;
  for (const n of g2.nations)
    if (n && n.alive && !n.neutral && n.secs.length) {
      const p = n.secs.find((r) => r.coastal);
      if (p) p.port = true;
      n.gold = 3000;
    }
  for (let i = 0; i < 600; i++) {
    for (const n of g2.nations) if (n && n.alive && !n.neutral) g2.navyAI(n);
    g2.step(0.25);
  }
  built = g2.ships.length;
  t('bots constroem navios e os posicionam', built > 0, 'navios=' + built);
  t(
    'bots respeitam o limite',
    g2.nations.every((n) => !n || g2.shipsOf(n.id).length <= 2),
  );
}
{
  // Estreito de Ormuz: o navio sai do Golfo Pérsico para o Golfo de Omã
  const g = mk();
  t('Ormuz: há rota pelo mar do Golfo Pérsico ao Golfo de Omã', !!waterRoute(g.regions, 462, 114, 478, 121));
  const P = (lo, la) => [(lo + 180) * 2, (84 - la) * 2];
  t('Gibraltar: navio vai do Atlântico ao Mediterrâneo', !!waterRoute(g.regions, ...P(-30, 35), ...P(18, 35)));
  t('Bósforo: do Mediterrâneo ao Mar Negro', !!waterRoute(g.regions, ...P(25, 38), ...P(34, 43)));
  t('Golfo da Finlândia (leste) e Golfo de Riga alcançáveis', !!waterRoute(g.regions, ...P(3, 56), 414, 48) && !!waterRoute(g.regions, ...P(3, 56), 406, 52));
  t(
    'Passagem do Noroeste: Beaufort ao Mar de Baffin pelo arquipélago canadense',
    !!waterRoute(g.regions, ...P(-135, 72), ...P(-65, 74)) && !!waterRoute(g.regions, ...P(-135, 72), ...P(-90, 74.3)),
  );
  t('Báltico liga ao Mar do Norte', !!waterRoute(g.regions, ...P(19, 58), ...P(3, 56)));
  t('Mar Vermelho liga ao Mar da Arábia', !!waterRoute(g.regions, ...P(38, 20), ...P(65, 15)));
}
console.log(bad ? `\n${bad} falha(s)` : '\n✔ marinha ok');
process.exit(bad ? 1 : 0);
