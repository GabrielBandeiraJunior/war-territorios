// velocidade da partida, meio segundo mínimo por batalha e bots com todas as ações de jogador em qualquer agressividade
import {Game} from '../src/game.js';
import {durTxt, velOk} from '../public/vel.js';
let bad = 0,
  ok = 0;
const t = (n, c, x = '') => (c ? ok++ : (bad++, console.log('✘ FALHOU:', n, x)));
t('velocidades aceitas', [1, 1.5, 2, 3, '2'].every((v) => velOk(v) === +v) && [0, 4, 100, -1, NaN, undefined, 'x'].every((v) => velOk(v) === 1));
t('tempo por extenso', durTxt(600) === '10 min' && durTxt(200) === '3 min 20 s' && durTxt(25) === '25 s');

const novo = (o = {}, emit = () => {}) => {
  const g = new Game(3, {bots: false, goal: 100, eco: true, warRule: true, ...o}, {emit, elim() {}});
  g.start();
  return g;
};
// ---- batalhas: entre 0,5 s de relógio e 10 s de jogo, em qualquer velocidade ----
for (const vel of [1, 1.5, 2, 3]) {
  const g = novo({vel, warRule: false}),
    passo = (0.1 * vel) / Math.ceil(vel),
    a = g.regions.find(
      (r) => !g.nations[r.nat].neutral && r.adj.some((i) => g.regions[i].nat !== r.nat && !g.nations[g.regions[i].nat].neutral && g.nations[g.regions[i].nat].secs.length > 2),
    ),
    b = g.regions[a.adj.find((i) => g.regions[i].nat !== a.nat && !g.nations[g.regions[i].nat].neutral && g.nations[g.regions[i].nat].secs.length > 2)],
    D = b.nat;
  for (const [n, d] of [
    [3, 0],
    [2, 1],
    [10, 2],
    [2, 10],
    [30, 30],
    [500, 20],
    [2000, 2000],
  ]) {
    if (b.nat !== D) g.setOwner(b, D);
    Object.assign(b, {armies: d, sg: null, occ: 0, rebel: false, rarm: 0, rev: 0});
    a.armies = n + 1;
    g.battles = [];
    g.sendTroops(a, b, 1, n);
    const t0 = g.gt;
    while (g.battles.length && g.gt - t0 < 60) {
      b.acc = 0;
      g.step(passo);
    }
    const s = (g.gt - t0) / vel;
    t(`batalha ${n} x ${d} a ${vel}x: de 0,5 s a ${(10 / vel).toFixed(1)} s`, s >= 0.5 - 1e-6 && s <= 10 / vel + 0.11, s.toFixed(2) + ' s');
  }
}
// ---- prazos: resposta e limite de tempo são de relógio; o resto é tempo de jogo ----
{
  const msgs = [],
    g = novo({vel: 3, tl: 1}, (n, m) => msgs.push(m)),
    [A, B] = g.nations.filter((n) => n && n.alive && !n.neutral);
  A.human = 1;
  B.human = 2;
  t('aviso de guerra mostra o tempo real', !g.declareWar(A.id, B.id) && msgs.some((m) => /3 min 20 s/.test(m.x || '')));
  g.propose(A.id, B.id);
  g.gt += 80;
  g.pendExpire();
  t('3x: proposta ainda vale depois de 26 s', g.pend.size === 1);
  g.gt += 15;
  g.pendExpire();
  t('3x: proposta vence depois de 30 s', g.pend.size === 0);
  g.gt = 170;
  t('3x: limite de 1 min não acaba antes', !g.step(0.1) && !g.over);
  g.gt = 179.95;
  let w = null;
  for (let i = 0; i < 40 && !w; i++) w = g.step(0.1); // a vitória é conferida uma vez por segundo
  t('3x: limite de 1 min acaba em 1 min de relógio', !!w || g.over);
}
// ---- bots: na agressividade baixa também fazem tudo; e não enchem o jogador de propostas ----
for (const [diff, vel] of [
  ['easy', 1],
  ['hard', 3],
]) {
  const c = {},
    pedidos = [];
  let H = null;
  const g = new Game(
    7,
    {bots: true, goal: 100, diff, eco: true, warRule: true, vel},
    {
      emit(n, m) {
        const x = m.x || '',
          k =
            m.t === 'al' && m.v !== 0
              ? 'aliança'
              : m.t === 'tc' && m.v
                ? m.nap
                  ? 'não agressão'
                  : 'paz'
                : m.t === 'ms'
                  ? {s: 'espião', b: 'bombardeiro'}[m.k] || 'míssil'
                  : m.t === 'eb' && m.v
                    ? 'embargo'
                    : m.t === 'wr' && m.v
                      ? 'guerra'
                      : /^✔ Troca/.test(x)
                        ? 'troca'
                        : /^Ajuda militar/.test(x)
                          ? 'ajuda'
                          : '';
        if (k) c[k] = (c[k] || 0) + 1;
        if (H && Array.isArray(n) && n.includes(H.id) && ['prop', 'dprop', 'tr', 'pz'].includes(m.t)) pedidos.push(g.gt / vel);
      },
      elim() {},
    },
  );
  const oi = g.ecoIntegrate;
  g.ecoIntegrate = function (...a) {
    const r = oi.apply(this, a);
    if (r) c.integrar = (c.integrar || 0) + 1;
    return r;
  };
  g.start();
  H = g.nations.filter((n) => n && n.alive && !n.neutral).sort((a, b) => b.cells - a.cells)[0];
  H.human = 1;
  g.refreshAI();
  while (g.gt < 25 * 60 && !g.over) g.step(0.1);
  for (const k of ['aliança', 'não agressão', 'troca', 'embargo', 'espião', 'bombardeiro', 'míssil', 'guerra', 'ajuda', 'integrar'])
    t(`bots ${diff}: ${k}`, c[k] > 0, JSON.stringify(c));
  const gap = pedidos.slice(1).map((x, i) => x - pedidos[i]);
  t(
    `bots ${diff} ${vel}x: propostas ao jogador com pelo menos 50 s de intervalo`,
    pedidos.length > 0 && gap.every((x) => x >= 49.9),
    pedidos.length + ' · menor ' + Math.min(...gap).toFixed(1),
  );
}
console.log(bad ? `${bad} falha(s), ${ok} ok` : `velocidade e bots: ${ok} ok`);
process.exit(bad ? 1 : 0);
