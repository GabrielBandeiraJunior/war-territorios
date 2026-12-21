// Movimento de tropas entre setores do mesmo país: por etapas sem aeroporto e ponte aérea com base aérea. Uso: node scripts/move.mjs
import {Game} from '../src/game.js';
import {wdx} from '../public/world.js';
let bad = 0;
const t = (n, c, x = '') => {
  if (!c) {
    bad++;
    console.log('✘', n, x);
  } else console.log('✔', n);
};
const mk = () => {
  const g = new Game(3, {bots: false, goal: 60, sc: ''}, {emit() {}, elim() {}});
  g.start();
  return g;
};
const dist = (a, b) => Math.hypot(wdx(a.cx, b.cx), a.cy - b.cy);
// nação com um setor "a" e um "b" do mesmo país a pelo menos 3 setores de distância (sem vizinhança) e sem ferrovia
const pick = (g, far) => {
  for (const n of g.nations) {
    if (!n || n.neutral || n.secs.length < 6) continue;
    for (const a of n.secs) {
      a.rail = false;
      const p = new Map([[a.id, 0]]),
        q = [a];
      for (let i = 0; i < q.length; i++)
        for (const j of q[i].adj) {
          const r = g.regions[j];
          if (r.nat !== a.nat || p.has(j)) continue;
          p.set(j, p.get(q[i].id) + 1);
          q.push(r);
        }
      const b = [...p].find(([id, d]) => d >= far && !g.regions[id].rail);
      if (b) return [a, g.regions[b[0]], b[1]];
    }
  }
};
{
  const g = mk(),
    [a, b, d] = pick(g, 3);
  g.nations[a.nat].secs.forEach((r) => (r.rail = false));
  a.armies = 100;
  const b0 = b.armies,
    tot0 = g.nations[a.nat].secs.reduce((s, r) => s + r.armies, 0);
  t('manda tropas a setor próprio distante, sem ferrovia nem aeroporto', g.sendTroops(a, b, 0.5), 'dist ' + d);
  t('sai da origem e fica em marcha', a.armies < 100 && g.marches.length === 1 && g.marches[0].rest);
  for (let i = 0; i < 20000 && g.marches.length; i++) g.step(0.25);
  t('chegaram ao destino (setor por setor)', g.marches.length === 0 && b.armies > b0, b0 + ' -> ' + b.armies);
  const tot1 = g.nations[a.nat].secs.reduce((s, r) => s + r.armies, 0);
  t('nenhuma tropa se perdeu no caminho', Math.abs(tot1 - tot0) < 60, tot0 + ' vs ' + tot1);
}
{
  const g = mk(),
    [a, b] = pick(g, 2);
  a.air = true;
  a.armies = 80;
  const far = dist(a, b) <= 55;
  const ok = g.sendTroops(a, b, 0.5);
  t('setor de teste ao alcance da base aérea', far);
  t('com base aérea e no alcance: viaja por ar', ok && g.marches[0].k === 'p', 'dist ' + dist(a, b).toFixed(1));
  for (let i = 0; i < 4000 && g.marches.length; i++) g.step(0.25);
  t('tropas aéreas chegam ao setor do mesmo país', g.marches.length === 0);
}
console.log(bad ? '✘ ' + bad + ' falha(s)' : '✔ movimento ok');
process.exit(bad ? 1 : 0);
