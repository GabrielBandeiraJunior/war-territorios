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
  const b0 = b.armies;
  const sentFn = () => 100 - a.armies;
  t('manda tropas a setor próprio distante, sem ferrovia nem aeroporto', g.sendTroops(a, b, 0.5), 'dist ' + d);
  const sent = sentFn();
  t('sai da origem e fica em marcha', a.armies < 100 && g.marches.length === 1 && g.marches[0].rest);
  for (let i = 0; i < 20000 && g.marches.length; i++) g.step(0.25);
  t('chegaram ao destino (setor por setor)', g.marches.length === 0 && b.armies > b0, b0 + ' -> ' + b.armies);
  t('todas as tropas enviadas chegaram (nenhuma se perdeu no caminho)', b.armies >= b0 + sent - 0.01, `${sent} enviadas, ${b.armies - b0} a mais`);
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
{
  // economia: o servidor informa em quantos segundos dá para integrar um setor conquistado
  const eco = [],
    g = new Game(3, {bots: false, goal: 60, sc: '', eco: true}, {emit: (n, m) => m.t === 'eco' && eco.push(m), elim() {}});
  g.start();
  const n = g.nations.find((x) => x && !x.neutral && x.secs.length > 2);
  n.human = true;
  const r = n.secs[0];
  r.home = -1;
  r.occ = 230;
  g.ecoSend();
  const e = (eco.pop() || {r: []}).r.find((x) => x[0] === r.id);
  t('economia informa o tempo até poder integrar (230 s de ocupação -> 14 s)', e && e[8] === 14 && e[9] === 230 && e[10] === 0, JSON.stringify(e && e.slice(8)));
  r.occ = 100;
  g.ecoSend();
  const e2 = eco.pop().r.find((x) => x[0] === r.id);
  t('ocupação já avançada: integração liberada', e2[8] === 0 && e2[9] === 100);
}
{
  // troca de recursos entre países (economia avançada)
  const g = new Game(3, {bots: false, goal: 60, sc: '', eco: true}, {emit() {}, elim() {}});
  g.start();
  const [A, B] = g.nations.filter((x) => x && !x.neutral && x.secs.length > 2);
  B.human = true;
  A.iron = 100;
  A.food = 500;
  B.oil = 80;
  B.gold = 500;
  const a0 = {i: A.iron, o: A.oil, g: A.gold, f: A.food};
  g.proposeTrade(A.id, B.id, {g: 0, r: [], x: {iron: 40, food: 100}}, {g: 0, r: [], x: {oil: 30}});
  t('proposta com recursos é registrada', g.trades.size === 1);
  g.answerTrade([...g.trades.keys()][0], B.id, true);
  t('troca de recursos executada', A.iron === a0.i - 40 && A.food === a0.f - 100 && A.oil === a0.o + 30 && B.oil === 50 && B.iron >= 40, `${A.iron} ${A.oil} ${B.oil}`);
  g.proposeTrade(A.id, B.id, {g: 0, r: [], x: {iron: 9999}}, {g: 0, r: [], x: {}});
  t('recurso insuficiente é recusado', g.trades.size === 0);
  const bot = g.nations.find((x) => x && !x.neutral && !x.human && x.id !== A.id && x.secs.length > 2);
  bot.ai = true;
  bot.oil = 100;
  A.gold = 1000;
  const o0 = A.oil;
  g.proposeTrade(A.id, bot.id, {g: 100, r: [], x: {}}, {g: 0, r: [], x: {oil: 10}});
  t('bot aceita recurso por ouro quando vale a pena (100 de ouro por 10 de petróleo)', A.oil === o0 + 10, A.oil + ' vs ' + o0);
}
{
  // aeroporto: voa para qualquer setor do país, por cima de inimigos e sem limite de alcance; sem aeroporto não atravessa inimigo
  const g = mk();
  let par = null;
  for (const n of g.nations) {
    if (!n || n.neutral || n.secs.length < 3) continue;
    for (const a of n.secs) for (const b of n.secs) if (a !== b && !a.adj.includes(b.id) && !g.ownPath(a, b) && !par) par = [a, b, Math.hypot(wdx(a.cx, b.cx), a.cy - b.cy)];
    if (par) break;
  }
  t('há país com dois setores separados por território alheio', !!par);
  if (par) {
    const [a, b, d] = par;
    a.rail = b.rail = false;
    a.armies = 100;
    t('sem aeroporto não atravessa setor inimigo', !g.sendTroops(a, b, 0.5) && g.marches.length === 0);
    a.air = true;
    t('com aeroporto voa por cima (distância ' + Math.round(d) + ')', g.sendTroops(a, b, 0.5) && g.marches[0].k === 'p');
    const b0 = b.armies;
    for (let i = 0; i < 4000 && g.marches.length; i++) g.step(0.25);
    t('as tropas aéreas chegaram', g.marches.length === 0 && b.armies > b0);
  }
}
// avisos de diplomacia: quem propõe sempre é avisado (enviado, aceito, recusado, expirou)
{
  const out = [];
  const g = new Game(3, {bots: false, goal: 60, sc: ''}, {emit: (to, m) => m.t === 'lg' && m.d && out.push([to, m.x]), elim() {}});
  g.start();
  const [A, B] = g.nations.filter((n) => n && !n.neutral && n.alive).slice(0, 2);
  A.human = B.human = true;
  g.truces.clear();
  g.nations.forEach((n) => n && n.allies.clear());
  const last = () => (out.length ? out[out.length - 1][1] : '');
  g.propose(A.id, B.id);
  t('proposta de aliança: quem propôs vê "enviada"', /enviada/.test(last()), last());
  g.declineProp(A.id, B.id);
  t('recusa humana: quem propôs é avisado', /recusou a aliança/.test(last()), last());
  g.propose(A.id, B.id);
  t('repetir logo após a recusa: pede para esperar', /tente de novo em/.test(last()) && !g.pend.size, last());
  g.propCd.clear();
  g.propose(A.id, B.id);
  g.accept(A.id, B.id);
  t(
    'aceite: aviso de aliança formada',
    out.some(([, x]) => /Aliança formada/.test(x)),
  );
  g.propose(A.id, B.id);
  t('já aliados: avisa em vez de ficar mudo', /já são aliados/.test(last()), last());
  g.nations.forEach((n) => n && n.allies.clear());
  g.truces.clear();
  g.dip('truce', A.id, B.id);
  t('cessar-fogo: "enviado"', /enviado/.test(last()), last());
  g.dipDecline('truce', A.id, B.id);
  t('cessar-fogo recusado: aviso', /recusou o tratado de paz/.test(last()), last());
  g.propCd.clear();
  g.dip('truce', A.id, B.id);
  g.gt += 40;
  g.pendExpire();
  t('sem resposta em 30 s: expirou', /expirou/.test(last()), last());
  g.dip('aid', A.id, B.id);
  t('ajuda a quem não é aliado: aviso', /só dá para pedir ajuda|Só dá para pedir/i.test(last()), last());
}
console.log(bad ? '✘ ' + bad + ' falha(s)' : '✔ movimento ok');
process.exit(bad ? 1 : 0);
