// regra de guerra: trégua inicial, declaração, tratado de paz
import {Game} from '../src/game.js';
let bad = 0;
const t = (n, c) => {
  if (!c) {
    bad++;
    console.log('✘', n);
  }
};
const g = new Game(3, {bots: false, goal: 60, warRule: true}, {emit() {}, elim() {}});
g.start();
let a, b;
for (const r of g.regions) {
  const i = r.adj.find((j) => g.regions[j].nat !== r.nat && !g.nations[g.regions[j].nat].neutral);
  if (!g.nations[r.nat].neutral && i !== undefined) {
    a = r;
    b = g.regions[i];
    break;
  }
}
const A = a.nat,
  B = b.nat;
a.armies = 100;
t('sem guerra não invade', !g.sendTroops(a, b, 0.5));
t('sem guerra nos 10 primeiros minutos', !g.declareWar(A, B));
g.gt = 601;
t('declara guerra', g.declareWar(A, B));
t('em guerra invade', g.sendTroops(a, b, 0.5));
g.nations[B].human = 1;
g.dip('truce', A, B);
t('tratado só vale se aceito', g.atWar(A, B));
g.dipAccept('truce', A, B);
t('tratado encerra a guerra e as batalhas', !g.atWar(A, B) && !g.battles.length);
t('não redeclara antes de 10 min', !g.declareWar(A, B));
g.gt += 601;
for (const [k, e] of g.truces) if (e <= g.gt) g.truces.delete(k);
t('redeclara depois', g.declareWar(A, B));
console.log(bad ? bad + ' falha(s)' : 'guerra ok');
process.exit(bad ? 1 : 0);
