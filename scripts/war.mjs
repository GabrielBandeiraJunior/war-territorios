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
// jogador sem limite de aliados e de não agressão; vitória só por alianças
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
  t('jogador pode passar de 2 aliados', me.allies.size > 2);
  t('jogador pode passar de 3 tratados de não agressão', h.naps.size > 3);
  t('nenhum bot passa de 2 aliados', !vivos.some((n) => n !== me && n.allies.size > 2));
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
// avisos de ataque negado, míssil no ar, presente, país renascido e salvamento
{
  const ev = [],
    novo = () => {
      const h = new Game(3, {bots: false, goal: 60, warRule: true}, {emit: (n, m) => ev.push([n, m]), elim() {}});
      h.start();
      h.gt = 601;
      return [h, h.regions[a.id], h.regions[b.id]];
    },
    aviso = (re) => ev.some(([, m]) => m.t === 'lg' && m.d && re.test(m.x));
  let [h, x, y] = novo();
  h.nations[A].human = 1;
  x.armies = 100;
  h.sendTroops(x, y, 0.5);
  t('ataque sem guerra: aviso manda declarar guerra', aviso(/declare guerra primeiro \(botão/));
  ev.length = 0;
  h.sendTroops(x, y, 0.5);
  t('aviso não se repete em sequência', !ev.length);
  h.gt += 3;
  h.launchMissile(A, y.id);
  t('míssil sem guerra: avisa', aviso(/declare guerra primeiro/));
  h.gt = 100;
  h.nations[A].denyT = undefined;
  ev.length = 0;
  h.sendTroops(x, y, 0.5);
  t('na trégua inicial: aviso diz quando libera', aviso(/liberado em 8:20/));
  h.gt = 700;
  h.truce(A, B);
  ev.length = 0;
  h.sendTroops(x, y, 0.5);
  t('com tratado: aviso fala do acordo', aviso(/tratado de paz/));

  [h, x, y] = novo();
  h.nations[A].gold = 9999;
  h.nations[A].oil = 999;
  x.silo = true;
  y.armies = 300;
  h.truce(A, B);
  h.pact(A, B);
  h.truces.clear();
  h.declareWar(A, B);
  t('declarar guerra acaba com o presente', !h.hasPact(A, B));
  t('míssil sai em guerra', h.launchMissile(A, y.id));
  h.truce(A, B);
  const ms = h.missiles[0];
  ms.hit = true;
  h.missileLand(ms);
  t('míssil no ar não causa dano depois da paz', !(y.dam > 0));

  [h, x, y] = novo();
  const C = h.nations.find((n) => n && n.alive && !n.neutral && n.id !== A && n.id !== B).id;
  h.truce(B, C);
  h.truce(B, A, true);
  h.embargo(A, B);
  h.propCd.set('nap:' + A + '>' + B, 9999);
  ev.length = 0;
  for (const r of [...h.nations[B].secs]) h.setOwner(r, A);
  t('país eliminado não deixa tratados', !h.friendly(B, C) && !h.friendly(B, A) && !h.naps.size && !h.propCd.size);
  t('clientes são avisados do fim dos tratados', ev.filter(([, m]) => m.t === 'tc' && !m.v).length === 2);

  [h, x, y] = novo();
  h.declareWar(A, B);
  h.refused('truce', A, B);
  const d = JSON.parse(JSON.stringify(h.dump())),
    ler = (v) => {
      const g2 = new Game(3, h.settings, {emit() {}, elim() {}});
      g2.load(v);
      return g2;
    };
  t('salvar guarda o último combate e a espera', ler(d).fightAt.get(h.allyKey(A, B)) === 601 && ler(d).propCd.size === 1);
  delete d.fightAt;
  t('salvo antigo: conta a partir de agora', ler(d).fightAt.get(h.allyKey(A, B)) === 601);
}
// entrada com a partida em andamento: 10 min sem guerra nem ataque
{
  const h = new Game(3, {bots: false, goal: 60, warRule: true}, {emit() {}, elim() {}});
  h.start();
  h.gt = 601;
  const x = h.regions[a.id],
    y = h.regions[b.id];
  x.armies = 100;
  y.armies = 100;
  h.declareWar(A, B);
  h.sendTroops(x, y, 0.5);
  h.lateJoin(B, 7);
  t('recém-chegado: guerra e batalhas acabam', !h.atWar(A, B) && !h.battles.length && h.nations[B].human === 7);
  t('recém-chegado não é atacado', !h.declareWar(A, B) && !h.sendTroops(x, y, 0.5));
  t('recém-chegado não declara guerra', !h.declareWar(B, A) && !h.sendTroops(y, x, 0.5));
  h.settings.warRule = false;
  t('sem regra de guerra também há proteção', h.peace(A, B));
  h.settings.warRule = true;
  const l = new Game(3, h.settings, {emit() {}, elim() {}});
  l.load(JSON.parse(JSON.stringify(h.dump())));
  t('salvar guarda a proteção', l.shield(B) > 0);
  h.gt += 601;
  t('proteção acaba em 10 min', h.declareWar(A, B));
}
// partidas longas: bots não ficam presos em guerras paradas nem em guerras com países que já acabaram
{
  const h = new Game(5, {bots: true, goal: 60, wl: 4, diff: 'easy', warRule: true}, {emit() {}, elim() {}});
  h.start();
  h.gt = 5000;
  const viz = (n) => new Set(n.secs.flatMap((r) => r.adj.map((i) => h.regions[i].nat)).filter((i) => i !== n.id && !h.nations[i].neutral)),
    bot = h.nations.find((n) => n && n.alive && !n.neutral && n.secs.length > 5 && viz(n).size > 2),
    longe = h.nations.find((n) => n && n.alive && !n.neutral && n.id !== bot.id && !viz(bot).has(n.id));
  longe.human = 1; // jogador que nunca responde à proposta de paz
  for (const r of bot.secs) r.armies = 300;
  h.declareWar(longe.id, bot.id);
  h.gt += 400;
  for (let i = 0; i < 400 && h.foes(bot.id).length < 2; i++) h.aiWar(bot);
  t('guerra parada com jogador ausente não impede outra', h.foes(bot.id).length >= 2);

  const k = new Game(5, h.settings, {emit() {}, elim() {}});
  k.start();
  k.gt = 5000;
  const forte = k.nations[bot.id];
  for (const r of k.regions) r.armies = 100;
  for (const r of forte.secs) r.armies = 25;
  const alvos = [...viz(bot)].map((i) => k.nations[i].secs.length * 100),
    meu = forte.secs.length * 25,
    menor = Math.min(...alvos) / meu;
  forte.warT = k.gt;
  if (menor > 1.3 && menor < 3) {
    for (let i = 0; i < 200; i++) k.aiWar(forte);
    t('sem alvo fraco: espera no começo', !k.foes(forte.id).length);
    k.gt += 1500;
    for (let i = 0; i < 400 && !k.foes(forte.id).length; i++) k.aiWar(forte);
    t('sem alvo fraco há muito tempo: fica mais ousado', k.foes(forte.id).length > 0);
  }

  const d = JSON.parse(JSON.stringify(h.dump())),
    morto = h.nations.find((n) => n && n.alive && !n.neutral && !h.foes(n.id).length && n.id !== bot.id).id;
  d.wars.push(h.allyKey(bot.id, morto));
  d.nat[morto][0] = 0;
  const g2 = new Game(5, h.settings, {emit() {}, elim() {}});
  g2.load(d);
  t('salvo antigo: guerra com país eliminado é descartada', !g2.foes(bot.id).includes(morto) && g2.foes(bot.id).length === h.foes(bot.id).length);
}
console.log(bad ? bad + ' falha(s)' : 'guerra ok');
process.exit(bad ? 1 : 0);
