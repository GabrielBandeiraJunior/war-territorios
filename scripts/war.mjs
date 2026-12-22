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
// paz e aliança devolvem as tropas que estavam atacando
for (const k of ['truce', 'ally']) {
  const h = new Game(3, {bots: false, goal: 60, warRule: true}, {emit() {}, elim() {}});
  h.start();
  h.gt = 601;
  const x = h.regions[a.id],
    y = h.regions[b.id];
  x.armies = 501;
  y.armies = 300;
  h.declareWar(x.nat, y.nat);
  h.sendTroops(x, y, 1, 500);
  h[k](x.nat, y.nat);
  t(k + ': tropas em combate voltam para casa', x.armies === 501 && !h.battles.length);
}
// limites e espera entre propostas; vitória só por alianças
{
  const h = new Game(31, {bots: true, goal: 40, wl: 4, diff: 'hard', warRule: true}, {emit() {}, elim() {}});
  h.start();
  const vivos = h.nations.filter((n) => n && n.alive && !n.neutral),
    me = vivos.find((n) => n.name === 'Canadá');
  me.human = 1;
  me.ai = false;
  let w = null;
  for (let i = 0; i < 480 && !w; i++) {
    w = h.step(0.25);
    for (const n of vivos) if (n !== me && n.alive) (h.propose(me.id, n.id), h.dip('nap', me.id, n.id));
  }
  t('não vence nos primeiros minutos só com alianças', !w);
  t('no máximo 2 aliados', me.allies.size === 2);
  t('no máximo 3 tratados de não agressão', h.napCount(me.id) === 3);
  t('nenhum bot passa de 2 aliados', !vivos.some((n) => n.allies.size > 2));
}
// bots: ilhas declaram guerra pelo mar; guerra sem combate leva a proposta de paz
{
  const h = new Game(5, {bots: true, goal: 60, wl: 4, warRule: true}, {emit() {}, elim() {}});
  h.start();
  h.gt = 601;
  const jp = h.nations.find((n) => n && n.name === 'Japão');
  for (const r of jp.secs) r.armies = 200;
  for (let i = 0; i < 400 && !h.foes(jp.id).length; i++) h.aiWar(jp);
  const f = h.foes(jp.id)[0];
  t('país-ilha declara guerra', f !== undefined);
  h.gt += 400;
  for (let i = 0; i < 4000 && h.atWar(jp.id, f); i++) (h.propCd.clear(), h.aiWar(jp));
  t('guerra parada termina em paz', !h.atWar(jp.id, f));
  h.declareWar(jp.id, h.nations.find((n) => n && n.name === 'Cuba').id);
  for (const r of [...jp.secs]) h.setOwner(r, f);
  t('país eliminado sai das guerras', !h.foes(jp.id).length);
}
console.log(bad ? bad + ' falha(s)' : 'guerra ok');
process.exit(bad ? 1 : 0);
