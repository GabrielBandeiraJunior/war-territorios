// Passagem de tropas (aliados e negociada), portos de aliados, troca com passagem e aviso de guerra. Uso: node scripts/passagem.mjs
import {Game} from '../src/game.js';
let bad = 0;
const t = (n, c, x = '') => {
  if (!c) {
    bad++;
    console.log('✘', n, x);
  } else console.log('✔', n);
};
const ev = [];
const mk = () => {
  const g = new Game(3, {bots: false, goal: 60, eco: true, warRule: true}, {emit: (to, m) => ev.push([to, m]), elim() {}});
  g.start();
  g.gt = 700;
  return g;
};
const g = mk(),
  [A, B] = g.nations.filter((n) => n && n.id && n.alive && !n.neutral && n.secs.length > 3);
A.human = true;
B.ai = true;
B.gold = A.gold = 5000;
t('sem acordo não passa', !g.passa(A.id, B.id));
t('bot recusa passagem de graça', (g.proposeTrade(A.id, B.id, {g: 0}, {p: 1}), !g.passa(A.id, B.id)));
g.proposeTrade(A.id, B.id, {g: 500}, {p: 1});
t('bot aceita passagem paga', g.passa(A.id, B.id) && !g.passa(B.id, A.id));
t(
  'lista para a tela',
  g.passList().some(([a, b]) => a === A.id && b === B.id),
);
const s = JSON.parse(JSON.stringify(g.dump())),
  g2 = mk();
g2.load(s);
t('salva e carrega', g2.passa(A.id, B.id));
g.gt += 1801;
t('passagem vence em 30 min', !g.passa(A.id, B.id));
g.darPassagem(A.id, B.id);
B.human = true;
ev.length = 0;
g.declareWar(B.id, A.id);
t('guerra acaba com a passagem', !g.passa(A.id, B.id));
const w = ev.find(([, m]) => m.t === 'guerra');
t('aviso de guerra vai para o alvo', w && w[0][0] === A.id && w[1].f === B.id, JSON.stringify(w));
t('em guerra não há passagem', (g.proposeTrade(A.id, B.id, {g: 500}, {p: 1}), !g.passa(A.id, B.id)));

// porto de aliado: país sem porto próprio embarca no do aliado
{
  const g = mk(),
    R = g.regions;
  let achou = null;
  for (const P of R) {
    if (!P.coastal || P.nat < 1) continue;
    for (const i of P.adj) {
      const a = R[i];
      if (a.nat < 1 || a.nat === P.nat || g.nations[a.nat].neutral || g.nations[P.nat].neutral) continue;
      for (const r of g.nations[a.nat].secs) r.port = false;
      a.armies = 100;
      P.port = true;
      const N = g.nations[a.nat];
      N.human = true;
      g.ally(a.nat, P.nat);
      const alvo = R.find((c) => c.coastal && c.nat !== a.nat && c.nat !== P.nat && !g.friendly(a.nat, c.nat) && !g.route(a, c, 0) && g.viaPorto(a, c, 50));
      if (alvo) {
        achou = {a, P, alvo};
        break;
      }
    }
    if (achou) break;
  }
  const m = achou && g.marches.at(-1);
  t('embarca pelo porto do aliado', m && m.sea === 1 && m.from === achou.P.id && achou.a.armies === 50, achou && JSON.stringify(m));
}
process.exit(bad ? 1 : 0);
