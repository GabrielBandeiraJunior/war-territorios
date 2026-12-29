// Travessia automática: tropas do interior vão ao porto e embarcam sozinhas. Uso: node scripts/porto.mjs
import {Game} from '../src/game.js';
import {seaAccess, seaPath} from '../public/world.js';
let bad = 0;
const t = (n, c, x = '') => {
  if (!c) bad++;
  console.log((c ? '✔ ' : '✘ FALHOU: ') + n, c ? '' : x);
};
const R0 = (g) => g.regions;
const novo = () => {
  const av = [],
    g = new Game(3, {bots: false, goal: 100, sc: ''}, {emit: (n, m) => av.push(m.x), elim() {}});
  g.start();
  for (const r of g.regions) r.rail = r.port = r.air = false;
  g.av = av;
  return g;
};
const nac = (g, nm) => g.nations.find((n) => n && n.name === nm);
const anda = (g, cada) => {
  for (let i = 0; i < 40000 && g.marches.length; i++) {
    g.step(0.25);
    if (cada) cada();
  }
};
// Brasil (interior) -> África, com o porto a alguns setores
const cena = () => {
  const g = novo(),
    n = nac(g, 'Brasil');
  n.human = 1;
  const R = R0(g),
    a = n.secs.find((r) => !r.coastal && !r.adj.some((i) => R[i].coastal && R[i].nat === n.id)),
    portos = n.secs.filter((r) => r.coastal),
    b = nac(g, 'Angola').secs.find((r) => r.coastal);
  a.armies = 101;
  b.armies = 5;
  return {g, n, R, a, b, portos};
};
{
  const {g, n, a, b} = cena();
  t('sem porto nenhum: recusa e explica', !g.sendTroops(a, b, 0.5) && a.armies === 101 && g.av.some((x) => /falta um porto/.test(x)), g.av.join());
}
{
  const {g, n, R, a, b, portos} = cena();
  const p = portos.find((r) => seaAccess(R, r, b));
  p.port = true;
  const p0 = p.armies;
  t('um só envio, do interior, com porto no litoral', g.sendTroops(a, b, 1, 60) && a.armies === 41);
  t('primeiro anda por terra até o porto, com o destino final anotado', g.marches.length === 1 && !g.marches[0].sea && g.marches[0].sd === b.id);
  t('a mensagem da marcha leva o destino final', g.mk.at(-1).at(-1) === b.id);
  // salvar no meio do caminho
  const g2 = novo();
  g2.load(JSON.parse(JSON.stringify(g.dump())));
  let mar = 0,
    x = p0;
  anda(g, () => {
    if (g.marches.some((m) => m.sea && m.from === p.id && m.to === b.id && m.n === 60)) mar = 1;
    x = Math.min(x, p.armies);
  });
  t('embarca sozinho no porto com as 60 tropas (a guarnição do porto fica)', mar && x >= p0 - 0.01, `${mar} ${p0} ${x}`);
  for (let i = 0; i < 200; i++) g.step(0.25);
  t('chega e conquista o setor', b.nat === n.id, g.nations[b.nat].name);
  g2.nations[n.id].human = 1;
  anda(g2);
  for (let i = 0; i < 200; i++) g2.step(0.25);
  t('partida salva no meio da viagem: as tropas continuam até o destino', g2.regions[b.id].nat === n.id);
}
{
  // dois portos: usa o que faz chegar antes
  const {g, n, R, a, b, portos} = cena();
  const L = portos
    .filter((r) => seaAccess(R, r, b))
    .map((p) => {
      const c = g.ownPath(a, p);
      return {p, k: c.length};
    });
  L.sort((x, y) => x.k - y.k);
  L[0].p.port = L.at(-1).p.port = true;
  g.sendTroops(a, b, 1, 60);
  let usado = 0;
  anda(g, () => g.marches.forEach((m) => m.sea && (usado = m.from)));
  t('entre dois portos, embarca no que está perto', usado === L[0].p.id, usado + ' ' + L[0].p.id);
}
{
  // o porto some no caminho: usa outro; sem outro, as tropas ficam no setor, nada se perde
  for (const dois of [1, 0]) {
    const {g, n, R, a, b, portos} = cena();
    const L = portos.filter((r) => seaAccess(R, r, b));
    L[0].port = true;
    g.sendTroops(a, b, 1, 60);
    const total = () => Math.round(n.secs.reduce((s, r) => s + r.armies, 0) + g.marches.reduce((s, m) => s + (m.nat === n.id ? m.n : 0), 0));
    L[0].port = false;
    if (dois) L.at(-1).port = true;
    let mar = 0;
    const alvo = g.regions[L[0].id],
      t0 = alvo.armies;
    anda(g, () => g.marches.forEach((m) => m.sea && (mar = m.from)));
    if (dois) t('porto destruído no caminho: embarca em outro', mar === L.at(-1).id);
    else t('porto destruído e sem outro: as tropas esperam no litoral', !mar && alvo.armies >= t0 + 60, `${mar} ${t0} ${alvo.armies} ${total()}`);
  }
}
{
  // destino próprio do outro lado do mar, no interior: desembarca e segue por terra
  const {g, n, R, a, portos} = cena();
  const af = nac(g, 'Angola'),
    x = af.secs.find((r) => !r.coastal && r.adj.some((i) => R[i].coastal && R[i].nat === af.id)),
    c = R[x.adj.find((i) => R[i].coastal && R[i].nat === af.id)];
  g.setOwner(x, n.id);
  g.setOwner(c, n.id);
  x.armies = c.armies = 3;
  portos.find((r) => seaAccess(R, r, c)).port = true;
  t('reforço para setor próprio interior do outro lado do mar', g.sendTroops(a, x, 1, 60));
  anda(g);
  t('chega ao destino', x.armies >= 63 && c.armies < 60, x.armies + ' ' + c.armies);
}
{
  // com trilho até o porto: embarca na hora
  const {g, n, R, a, b, portos} = cena();
  const p = portos.find((r) => seaAccess(R, r, b));
  p.port = true;
  n.secs.forEach((r) => (r.rail = true));
  g.sendTroops(a, b, 1, 60);
  t('com trilho até o porto embarca na hora', g.marches.length === 1 && g.marches[0].sea && g.marches[0].from === p.id && g.marches[0].n === 60);
}
{
  const {g, n, R, a, b, portos} = cena();
  portos.forEach((r) => (r.port = true));
  g.settings.warRule = true;
  t('sem guerra declarada: não sai do lugar', !g.sendTroops(a, b, 1, 60) && a.armies === 101 && !g.marches.length);
  g.settings.warRule = false;
  n.human = 0;
  t('bots continuam com a regra antiga', !g.sendTroops(a, b, 1, 60) && a.armies === 101);
  n.human = 1;
  // desempenho sem relógio: conta as buscas de caminho por ordem (o tempo muda com o PC ocupado; a quantidade de trabalho não)
  let ordens = 0,
    buscas = 0;
  const busca = g.ownPath;
  g.ownPath = function (...x) {
    buscas++;
    return busca.apply(this, x);
  };
  for (const r of n.secs)
    if (r.armies > 3 && r !== b) {
      ordens++;
      g.sendTroops(r, b, 0.5);
    }
  t(`país inteiro de uma vez, todos os litorais com porto: ${ordens} ordens, ${buscas} buscas de caminho`, ordens > 0 && buscas <= ordens * 4);
}
process.exit(bad ? 1 : 0);
