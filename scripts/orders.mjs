// Todas as ordens que o navegador manda ao servidor, mais as rotas HTTP: node scripts/orders.mjs
// Roda a sala (src/index.js) dentro deste processo, sem rede, para conferir o efeito de cada ordem no estado do jogo.
// Uma ordem nova em src/index.js sem teste aqui faz este arquivo falhar.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL, fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const {build} = createRequire(path.join(root, 'local/package.json'))('esbuild');
const out = path.join(os.tmpdir(), 'war-ordens-' + process.pid + '.mjs');
await build({
  stdin: {contents: "import './local/shim.mjs'; export * from './src/index.js'; export {default} from './src/index.js';", resolveDir: root},
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: out,
  logLevel: 'error',
  alias: {'cloudflare:workers': path.join(root, 'local/shim.mjs')},
});
const M = await import(pathToFileURL(out));
fs.rmSync(out, {force: true});

let ok = 0,
  bad = 0;
const t = (name, cond, extra) => {
  if (cond) ok++;
  else {
    bad++;
    console.log('✘ FALHOU: ' + name, extra === undefined ? '' : JSON.stringify(extra));
  }
};
const used = new Set(),
  sbUsed = new Set();
const ctx = () => {
  const m = new Map();
  return {
    storage: {get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), delete: async (k) => void m.delete(k), setAlarm: async () => {}},
    blockConcurrencyWhile: (f) => f(),
    waitUntil: (p) => p,
    acceptWebSocket() {},
  };
};
const env = {LOBBY: {idFromName: () => 1, get: () => ({fetch: async () => new Response('{}')})}};

async function room(cfg) {
  const r = new M.Room(ctx(), env);
  r.startTimer = () => {};
  await r.fetch(new Request('https://room/init', {method: 'POST', body: JSON.stringify({id: 'abc', name: 'T', bots: true, goal: 80, hb: false, ...cfg})}));
  return r;
}
async function join(r, name) {
  await r.fetch({url: 'https://room/ws?name=' + name, headers: new Headers({Upgrade: 'websocket'})});
  const p = [...r.players.values()].at(-1);
  p.inbox = [];
  p.ws = {send: (s) => p.inbox.push(JSON.parse(s)), close() {}};
  return p;
}
const send = (r, p, m) => {
  p.n = 0;
  used.add(m.t);
  if (m.t === 'sb') sbUsed.add(m.k);
  r.onMsg(p, p.ws, JSON.stringify(m));
};
const last = (p, type) => p.inbox.findLast((m) => m.t === type);

/* ---------- sala normal com dois jogadores ---------- */
const r = await room({ev: false});
const A = await join(r, 'Ana'),
  B = await join(r, 'Beto');
send(r, A, {t: 'ping'});
t('ping responde pong', !!last(A, 'pong'));
send(r, B, {t: 'start'});
t('só o anfitrião inicia', r.phase === 'lobby');
const N = () => r.game.nations,
  R = () => r.game.regions;
// dois países vizinhos com alguns setores
let na, nb;
for (const n of N()) {
  if (!n || !n.alive || n.neutral || n.secs.length < 5) continue;
  const viz = n.secs.flatMap((s) => s.adj.map((i) => R()[i].nat)).find((i) => i !== n.id && !N()[i].neutral && N()[i].secs.length >= 5);
  if (viz) {
    na = n.id;
    nb = viz;
    break;
  }
}
send(r, A, {t: 'pick', nat: na});
send(r, B, {t: 'pick', nat: na});
t('não dá para escolher país já escolhido', B.nat !== na);
send(r, B, {t: 'pick', nat: nb});
send(r, A, {t: 'start'});
t('anfitrião vai para a escolha', r.phase === 'select', r.phase);
send(r, A, {t: 'skip'});
r.tick();
t('pular inicia a partida', r.phase === 'play', r.phase);

const g = r.game;
g.gt = 700; // passa a proteção de 10 min sem guerra
const me = N()[na],
  you = N()[nb];
const rich = () => {
  me.gold = you.gold = 1e6;
  me.rp = 1e6;
  for (const k of ['iron', 'oil', 'food', 'uran']) if (me[k] !== undefined) me[k] = you[k] = 1e6;
};
rich();
// muitos setores para um só: tudo numa mensagem, sem perder nenhum pelo limite de 40 mensagens/s
{
  const r2 = await room({ev: false}),
    P = await join(r2, 'Lote');
  send(r2, P, {t: 'start'});
  const gr = r2.game.nations.filter((n) => n && n.alive && !n.neutral).sort((a, b) => b.secs.length - a.secs.length)[0];
  send(r2, P, {t: 'pick', nat: gr.id});
  send(r2, P, {t: 'skip'});
  r2.tick();
  const G2 = r2.game,
    to = gr.secs[0],
    L = gr.secs.filter((s) => s !== to && G2.ownPath(s, to));
  for (const s of L) s.armies = 11;
  send(r2, P, {t: 'send', rs: L.map((s) => s.id), to: to.id, p: 0.5});
  t('envio de muitos setores: todos mandam', L.length > 45 && L.every((s) => s.armies === 6), [L.length, L.filter((s) => s.armies !== 6).length]);
  const alheio = G2.regions.find((s) => s.nat !== gr.id && s.nat > 0),
    antes = alheio.armies;
  send(r2, P, {t: 'send', rs: [alheio.id, to.id, 'x', null, 1e9], to: L[0].id, p: 1});
  t('envio em lote ignora setor alheio e lixo', alheio.armies === antes);
}
const border = me.secs.find((s) => s.adj.some((i) => R()[i].nat === nb)),
  target = R()[border.adj.find((i) => R()[i].nat === nb)],
  inner = me.secs.find((s) => s !== border);
border.armies = 500;
inner.armies = 500;
target.armies = 100;

send(r, A, {t: 'send', from: border.id, to: target.id, p: 0.5});
t('sem guerra o ataque é recusado', !g.battles.length);
send(r, A, {t: 'dip', k: 'war', to: nb});
t('declarar guerra', g.atWar(na, nb));
send(r, B, {t: 'send', from: border.id, to: target.id, p: 0.5});
t('ninguém ordena tropas de outro país', !g.battles.length);
send(r, A, {t: 'send', from: border.id, to: target.id, p: 0.5});
t('atacar', g.battles.length === 1);
send(r, A, {t: 'retreat', r: target.id});
t('recuar', !g.battles.length);
border.armies = 500;
send(r, A, {t: 'send', from: border.id, to: inner.id, n: 7});
t('mover número exato de tropas', border.armies === 493, border.armies);

// mesmo país, litoral a litoral: com caminho por dentro, as tropas vão por terra (e não dando a volta pelo mar)
{
  const perto = (x, y) => x.adj.includes(y.id);
  let par;
  for (const n of N()) {
    if (!n || !n.alive || n.neutral || par) continue;
    for (const x of n.secs.filter((s) => s.coastal)) {
      const porto = x.port;
      x.port = true;
      const y = n.secs.find((s) => s !== x && s.coastal && !perto(x, s) && g.route(x, s, 0) === 'sea' && g.ownPath(x, s));
      if (y) par = [n, x, y];
      else x.port = porto;
      if (par) break;
    }
  }
  t('há um caso com rota por mar e por terra', !!par);
  if (par) {
    const [n, x, y] = par;
    x.armies = 100;
    g.marches.length = 0;
    g.sendTroops(x, y, 0, 10);
    const m = g.marches.at(-1);
    t('tropas vão por dentro do país', !!m && !m.sea && x.adj.includes(m.to) && R()[m.to].nat === n.id, m && {sea: m.sea, to: m.to, destino: y.id});
    g.marches.length = 0;
  }
}

send(r, A, {t: 'dip', k: 'truce', to: nb});
send(r, B, {t: 'dpd', k: 'truce', from: na});
t('recusar tratado de paz mantém a guerra', g.atWar(na, nb));
g.gt += 200;
send(r, A, {t: 'dip', k: 'truce', to: nb});
send(r, B, {t: 'dpa', k: 'truce', from: na});
t('aceitar tratado de paz encerra a guerra', !g.atWar(na, nb));

send(r, A, {t: 'prop', to: nb});
send(r, B, {t: 'pdn', from: na});
t('recusar aliança', !g.allied(na, nb));
g.gt += 200;
send(r, A, {t: 'prop', to: nb});
send(r, B, {t: 'acc', from: na});
t('aceitar aliança', g.allied(na, nb));

const offer = () => {
  g.gt += 60;
  rich();
  send(r, A, {t: 'trade', to: nb, give: {g: 50}, get: {r: [target.id]}});
  return [...g.trades.keys()].at(-1);
};
let id = offer();
t('propor troca', id !== undefined, last(A, 'lg'));
send(r, B, {t: 'trn', id});
t('recusar troca', !g.trades.has(id));
id = offer();
send(r, B, {t: 'tra', id});
t('aceitar troca', !g.trades.has(id) && target.nat === na, [target.nat, na]);

// paz com exigências
g.nations[na].allies.delete(nb);
g.nations[nb].allies.delete(na);
g.truces.delete(g.allyKey(na, nb));
g.wars.add(g.allyKey(na, nb));
g.nations[nb].gold = 300;
send(r, A, {t: 'pzq', to: nb, get: {g: 10}});
t('prévia das exigências', last(A, 'pzq')?.max >= 0, last(A, 'pzq'));
send(r, A, {t: 'ultq', to: nb, get: {g: 10}});
t('prévia do ultimato', /paz/.test(last(A, 'ultq')?.e || ''), last(A, 'ultq'));
const exigir = () => {
  send(r, A, {t: 'pz', to: nb, get: {g: 100}, dur: 10});
  return last(B, 'pz')?.id;
};
let pz = exigir();
t('propor exigências', g.peaces.has(pz), last(A, 'lg'));
send(r, B, {t: 'pzn', id: pz});
t('recusar exigências', !g.peaces.has(pz) && g.atWar(na, nb));
g.propCd.clear();
pz = exigir();
send(r, B, {t: 'pza', id: pz});
t('aceitar exigências', !g.peaces.has(pz) && !g.atWar(na, nb), last(A, 'lg'));
g.truces.delete(g.allyKey(na, nb));
g.wars.add(g.allyKey(na, nb));
g.propCd.clear();
pz = exigir();
send(r, B, {t: 'pz', to: na, get: {g: 5}, dur: 10, cid: pz});
t('contraproposta tira a original da lista de quem respondeu', !g.peaces.has(pz) && last(B, 'pzx')?.from === na && last(A, 'pz')?.counter === 1, last(B, 'lg'));
send(r, A, {t: 'pzn', id: last(A, 'pz')?.id});
g.truces.delete(g.allyKey(na, nb));

// construção, reserva, fila e pesquisa
rich();
inner.occ = 0;
send(r, A, {t: 'build', r: inner.id, b: 'fort'});
t('construir', inner.fort || inner.q?.length > 0, last(A, 'lg'));
if (inner.q?.length) {
  const n0 = inner.q.length;
  send(r, A, {t: 'ecoc', r: inner.id, i: 0});
  t('cancelar item da fila', (inner.q?.length || 0) === n0 - 1);
} else send(r, A, {t: 'ecoc', r: inner.id, i: 0});
inner.occ = 100;
inner.rev = 0;
rich();
send(r, A, {t: 'ecoi', r: inner.id});
t('integrar setor ocupado', inner.integ !== undefined || inner.occ < 100 || me.gold < 1e6, last(A, 'lg'));
inner.occ = 0;
send(r, A, {t: 'build', rs: me.secs.map((s) => s.id), b: 'fort'});
t('construir em vários setores', me.secs.filter((s) => s.fort || s.q?.length).length > 1, last(A, 'lg'));
rich();
const q0 = JSON.stringify(inner.q || []),
  a0 = inner.armies;
send(r, A, {t: 'recruit', r: inner.id, n: 10});
t('recrutar', inner.armies > a0 || JSON.stringify(inner.q || []) !== q0 || me.gold < 1e6, last(A, 'lg'));
rich();
const g0 = me.gold;
send(r, A, {t: 'recruit', rs: me.secs.slice(0, 5).map((s) => s.id), n: 5});
t('recrutar em vários setores', me.gold < g0, last(A, 'lg'));
rich();
const tec = JSON.stringify(me.tech);
for (const k of ['m', 'r', 'a']) send(r, A, {t: 'tech', k});
t('pesquisar', JSON.stringify(me.tech) !== tec, me.tech);
inner.rev = 0.5;
{
  // card do mouse: só responde sobre o próprio país
  const got = [],
    env = r.send;
  r.send = (p, m) => got.push(m);
  try {
    send(r, A, {t: 'mot', r: -1});
    send(r, A, {t: 'mot', r: inner.id});
    send(r, A, {t: 'mot', r: r.game.regions.find((x) => x.nat !== A.nat).id});
  } finally {
    r.send = env;
  }
  const L = got.filter((m) => m && m.t === 'mot');
  t('motivos: país e setor próprios respondem, setor alheio não', L.length === 2 && L[0].r === -1 && L[1].r === inner.id && L[0].g.l.length > 0, L.length);
}
send(r, A, {t: 'pacify', r: inner.id});
t('pacificar', inner.rev < 0.5);
inner.dam = 0.5;
send(r, A, {t: 'recon', r: inner.id});
t('reconstruir', !inner.dam);
inner.dam = 0.5;
send(r, A, {t: 'recon', rs: [inner.id]});
t('reconstruir vários', !inner.dam);
{
  // seleção misturada: só os danificados são reconstruídos e cobrados; sem ouro para todos, avisa
  const [a, b, c] = me.secs;
  a.dam = 0.5;
  b.dam = c.dam = 0;
  const g1 = me.gold,
    custo = g.reconCost(a);
  send(r, A, {t: 'recon', rs: [a.id, b.id, c.id]});
  t('reconstruir seleção misturada cobra só o danificado', !a.dam && Math.abs(g1 - me.gold - custo) < 0.01, [g1, me.gold, custo]);
  a.dam = b.dam = 0.5;
  me.gold = g.reconCost(a);
  send(r, A, {t: 'recon', rs: [a.id, b.id, c.id]});
  t('reconstruir sem ouro para todos avisa', !a.dam && b.dam === 0.5 && /1 de 2/.test(JSON.stringify(last(A, 'lg'))), last(A, 'lg'));
  b.dam = 0;
  rich();
}

{
  const [a, b] = me.secs;
  Object.assign(a, {armies: 30, rebel: false, sg: null});
  Object.assign(b, {armies: 2, rebel: false, sg: null});
  send(r, A, {t: 'redist'});
  t('redistribuir tropas', a.armies < 30 && b.armies > 2, [a.armies, b.armies]);
}
{
  // envio em grupo: listas em lotes, setor alheio como origem é ignorado, e a ordem sem listas ou sem quantidade não faz nada
  const [a, b, c] = me.secs;
  for (const x of [a, b, c]) Object.assign(x, {armies: 30, rebel: false, sg: null});
  send(r, A, {t: 'grupo', p: 0.5});
  send(r, A, {t: 'grupo', fm: [a.id], to: [b.id, c.id], more: 1});
  send(r, A, {t: 'grupo', p: 'x'});
  t('envio em grupo inválido não faz nada', !g.fila.length);
  send(r, A, {t: 'grupo', fm: [a.id, you.secs[0].id], more: 1});
  send(r, A, {t: 'grupo', to: [b.id, c.id, -1, 1e9], more: 1});
  send(r, A, {t: 'grupo', n: 10});
  const ps = g.fila.map((f) => f[2]);
  t('envio em grupo divide entre os alvos', ps.length === 2 && ps.every((l) => l.length === 1 && l[0][0] === a.id && l[0][1] === 5), JSON.stringify(g.fila));
  g.fila = [];
}

// guerra de novo, para mísseis, aviação e marinha
g.gt += 700;
send(r, A, {t: 'dip', k: 'war', to: nb});
if (g.allied(na, nb)) g.ally && (me.allies.delete(nb), you.allies.delete(na), send(r, A, {t: 'dip', k: 'war', to: nb}));
t('guerra depois da paz', g.atWar(na, nb), [g.allied(na, nb), g.friendly(na, nb)]);
// o par de setores (meu, dele) mais próximo: silo e aeroporto ficam ao alcance
const perto = me.secs.flatMap((x) => you.secs.map((y) => [Math.hypot(x.cx - y.cx, x.cy - y.cy), x, y])).sort((x, y) => x[0] - y[0])[0],
  base = perto[1],
  foe = perto[2];
me.oil = 1e6;
base.silo = base.air = true;
base.cd = base.acd = base.occ = 0;
base.rebel = false;
rich();
const nm = g.missiles.length;
send(r, A, {t: 'missile', r: foe.id});
t('lançar míssil', g.missiles.length > nm || me.gold < 1e6, last(A, 'lg'));
rich();
const ng = me.gold;
send(r, A, {t: 'air', r: foe.id, k: 'b'});
t('bombardeio aéreo', me.gold < ng, last(A, 'lg'));
const porto = me.secs.find((s) => s.coastal) || R().find((s) => s.coastal);
if (porto.nat !== na) g.setOwner(porto, na);
porto.port = true;
porto.occ = 0;
porto.rev = 0;
rich();
const ships = () => g.ships.filter((s) => s.nat === na);
send(r, A, {t: 'shipb', r: porto.id});
t('encomendar navio', ships().length > 0 || porto.q?.length > 0 || me.gold < 1e6, last(A, 'lg'));
if (!ships().length) g.ships.push({id: 999, nat: na, x: porto.cx, y: porto.cy, hp: 100, path: []});
if (ships().length) {
  const s = ships()[0];
  send(r, A, {t: 'shipg', id: s.id, r: porto.id});
  send(r, A, {t: 'shipx', id: s.id});
  t('afundar o próprio navio', !g.ships.some((x) => x.id === s.id));
}

// tanques e artilharia
base.tk = base.art = 0;
me.iron = 1e6;
rich();
send(r, A, {t: 'equip', r: base.id, k: 'art'});
t('comprar artilharia', base.art === 1, last(A, 'lg'));
const viz = base.adj.map((i) => R()[i]).find((x) => x.nat === nb);
if (viz) viz.armies = 100;
send(r, A, {t: 'bomb', r: viz ? viz.id : foe.id});
t('bombardear com artilharia', !viz || viz.armies < 100, last(A, 'lg'));

// relações que não mudam a guerra
send(r, A, {t: 'dip', k: 'pact', to: nb});
send(r, B, {t: 'dpd', k: 'pact', from: na});

// chat, pausa, espectador, visibilidade
send(r, A, {t: 'chat', x: 'oi a todos'});
t('chat geral chega ao outro', last(B, 'chat')?.x === 'oi a todos');
A.ct = 0;
send(r, A, {t: 'chat', x: 'segredo', c: 'pm', to: B.id});
t('chat privado', last(B, 'chat')?.c === 'pm');
A.ct = 0;
send(r, A, {t: 'chat', x: 'aliados', c: 'ally'});
t('chat de aliados não vaza', last(B, 'chat')?.x !== 'aliados' || g.allied(na, nb));
send(r, B, {t: 'btl'});
t('registro de batalhas: negado com mais gente na sala', last(B, 'btl')?.no === 1);
send(r, B, {t: 'vis', v: 0});
t('aba escondida', B.hid === true);
const inbox = B.inbox.length;
send(r, B, {t: 'vis', v: 1});
t('voltar à aba recebe o mapa', B.inbox.length > inbox);
send(r, B, {t: 'spec', v: 1});
t('virar espectador', B.spec === true);
send(r, B, {t: 'spec', v: 0});
send(r, B, {t: 'pause', v: 1});
send(r, A, {t: 'pvote', v: 1});
t('pausa por votação', r.paused === true);
send(r, B, {t: 'pause', v: 0});
t('só o anfitrião retoma', r.paused === true);
send(r, A, {t: 'pause', v: 0});
t('anfitrião retoma', r.paused === false);
send(r, A, {t: 'again'});
t('jogar de novo não vale no meio da partida', r.phase === 'play');
send(r, A, {t: 'sb', k: 'gold', nat: na, n: 5});
t('comando de sandbox é recusado em sala normal', me.gold !== 5);
send(r, A, {t: 'cont'});
t('continuar não vale no meio da partida', r.phase === 'play' && !g.livre);
{
  // vitória de verdade (meta mínima), depois segue jogando sem novo vencedor
  const meta = g.settings.goal,
    fim = () => {
      for (let i = 0; i < 12 && r.phase === 'play'; i++) {
        r.lastT = Date.now() - 250;
        r.tick();
      }
    };
  g.settings.goal = 0.001;
  fim();
  t('a meta termina a partida', r.phase === 'over' && g.over, r.phase);
  send(r, B, {t: 'cont'});
  t('só o anfitrião continua a partida', r.phase === 'over');
  send(r, A, {t: 'cont'});
  t('continua depois da vitória e avisa todos', r.phase === 'play' && !g.over && !!last(A, 'cont') && !!last(B, 'cont'));
  const antes = g.gt;
  fim();
  t('segue jogando sem terminar de novo', r.phase === 'play' && g.gt > antes + 1, [r.phase, g.gt - antes]);
  t('partida salva lembra que ninguém mais vence', g.dump().livre === true);
  g.settings.goal = meta;
}
g.over = true;
r.phase = 'over';
send(r, A, {t: 'again'});
t('jogar de novo', r.phase === 'lobby', r.phase);

/* ---------- sandbox ---------- */
const s = await room({sandbox: true, ev: true});
const H = await join(s, 'Ana'),
  G = await join(s, 'Beto');
send(s, H, {t: 'start'});
send(s, H, {t: 'skip'});
s.tick();
t('sandbox inicia', s.phase === 'play', s.phase);
const sg = s.game,
  sr = sg.regions[0],
  dono = sr.nat,
  outro = sg.nations.find((n) => n && n.alive && !n.neutral && n.id !== dono && n.id !== H.nat).id;
const sb = (k, o) => send(s, H, {t: 'sb', k, ...o});
send(s, G, {t: 'sb', k: 'arm', r: 0, n: 777});
t('só o anfitrião mexe no sandbox', sr.armies !== 777);
sb('arm', {r: 0, n: 777});
t('sandbox: tropas', sr.armies === 777);
sb('own', {r: 0, nat: outro});
t('sandbox: dono do setor', sr.nat === outro);
sb('gold', {nat: outro, n: 4321});
t('sandbox: ouro', sg.nations[outro].gold === 4321);
for (const k of ['def', 'inf', 'god']) {
  sb(k, {v: 0});
  t('sandbox: desligar ' + k, s.cfg.sb[k] === 0);
  sb(k, {v: 1});
  t('sandbox: ligar ' + k, s.cfg.sb[k] === 1);
}
sb('ai', {nat: outro, v: 0});
t('sandbox: desligar o bot de um país', s.cfg.sb.ov[outro] === 0);
sb('ctl', {nat: outro});
t('sandbox: controlar outro país', s.cfg.sb.ctl === outro);
sb('ctl', {nat: 0});
t('sandbox: voltar ao meu país', s.cfg.sb.ctl === 0);
sb('spd', {v: 4});
t('sandbox: velocidade', s.cfg.sb.spd === 4);
sb('spd', {v: 3});
t('sandbox: velocidade inválida vira 1', s.cfg.sb.spd === 1);
{
  // modo livre: a ordem recusada precisa dizer por quê (antes o país controlado contava como bot e nada aparecia)
  const a = sg.regions.find(
      (x) =>
        x.nat !== outro &&
        sg.nations[x.nat].alive &&
        !sg.nations[x.nat].human &&
        !sg.nations[x.nat].neutral &&
        x.adj.some((i) => sg.regions[i].nat !== x.nat && !sg.friendly(x.nat, sg.regions[i].nat)),
    ),
    b = sg.regions[a.adj.find((i) => sg.regions[i].nat !== a.nat && !sg.friendly(a.nat, sg.regions[i].nat))],
    ia = sg.nations[a.nat].ai;
  a.armies = 50;
  H.inbox.length = 0;
  send(s, H, {t: 'send', from: a.id, to: b.id, p: 0.5, as: a.nat});
  t('sandbox: ataque recusado explica o motivo', /declare guerra/.test(last(H, 'lg')?.x || ''), last(H, 'lg'));
  // e a economia do país em foco chega ao navegador (antes: ouro 0 e Recrutar apagado)
  send(s, H, {t: 'foc', nat: a.nat});
  sg.nations[a.nat].gold = 777;
  H.inbox.length = 0;
  s.pc = 2;
  s.lastT = Date.now() - 250;
  s.tick();
  t('sandbox: recebe o ouro do país em foco', last(H, 'd')?.g >= 777 && last(H, 'd')?.g < 900 && last(H, 'd')?.inc > 0, last(H, 'd'));
  // construção avariada chega a quem joga e some da tela depois do reparo
  const passo = () => {
    H.inbox.length = 0;
    s.pc = 2;
    s.lastT = Date.now() - 250;
    s.tick();
    return last(H, 'd')?.du;
  };
  a.fort = true;
  sg.obraDano(a, 40, ['fort']);
  const du1 = passo();
  t(
    'avaria chega à tela',
    du1?.some(([i, d]) => i === a.id && d.fort === 60),
    du1,
  );
  t('sem mudança não reenvia', passo() === undefined);
  a.rebel = false;
  sg.nations[a.nat].gold = 777;
  send(s, H, {t: 'recon', r: a.id, as: a.nat});
  const du2 = passo();
  t('reparo chega à tela', Array.isArray(du2) && !du2.some(([i]) => i === a.id) && !a.dur, du2);
  for (let i = 0; i < 8; i++) {
    s.lastT = Date.now() - 250;
    s.tick();
  }
  t(
    'sandbox: recebe os recursos do país em foco',
    last(H, 'eco')?.r.some((x) => x[0] === a.id),
  );
  t('sandbox: explica o ouro do setor do país em foco', (send(s, H, {t: 'mot', r: a.id, as: a.nat}), !!last(H, 'mot')));
  t('sandbox: o país controlado volta a ser bot depois da ordem', !sg.nations[a.nat].human && sg.nations[a.nat].ai === ia);
}
const n0 = H.inbox.length;
sb('ev', {v0: 'seca'});
sb('ev', {v0: 'nao-existe'});
t('sandbox: forçar evento não derruba a sala', H.inbox.length >= n0);
sb('xpto', {});

/* ---------- marcha alheia: tropas à vista, destino não ---------- */
{
  const e = [1, 2, 3, 50, 9, 4, 0, [4], 7, 3, 2],
    ve = (nat) => JSON.stringify(M.Room.prototype.semRota([e], nat)[0]);
  t('os outros veem as tropas da marcha, mas não o destino', ve(5) === '[1,2,3,50,9,4,0,0,null,3,2]', ve(5));
  t('o dono vê o destino da própria marcha', ve(9) === JSON.stringify(e), ve(9));
}

/* ---------- entradas inválidas em todas as ordens ---------- */
const code = fs.readFileSync(path.join(root, 'src/index.js'), 'utf8');
const body = code.slice(code.indexOf('  onMsg0('), code.indexOf('  onLeave('));
const [sbPart] = body.slice(body.indexOf("case 'sb':")).split(/case 'skip':/);
const sbKeys = [...sbPart.matchAll(/case '(\w+)':/g)].map((m) => m[1]).filter((k) => k !== 'sb');
const orders = [...body.matchAll(/case '(\w+)':/g)].map((m) => m[1]).filter((k) => !sbKeys.includes(k));
const junk = [undefined, null, -1, 0, 1e9, 1.5, 'x', '__proto__', 'constructor', [], [1e9, -1], {}, true];
let thrown = [];
for (const room_ of [r, s]) {
  if (room_ === r) {
    send(r, A, {t: 'start'});
    send(r, A, {t: 'skip'});
    r.tick();
  }
  const p = [...room_.players.values()][0];
  for (const type of orders)
    for (const v of junk) {
      p.n = 0;
      const m = {
        t: type,
        from: v,
        to: v,
        r: v,
        rs: Array.isArray(v) ? v : undefined,
        p: v,
        n: v,
        nat: v,
        m: v,
        k: v,
        b: v,
        id: v,
        v,
        x: v,
        c: v,
        d: v,
        i: v,
        y: v,
        give: v,
        get: v,
        dst: v,
        as: v,
      };
      try {
        room_.onMsg(p, p.ws, JSON.stringify(m));
      } catch (e) {
        thrown.push(type + ' ' + JSON.stringify(v) + ': ' + e.message);
      }
    }
  for (const raw of ['', '{', '[]', 'null', '1', '"a"', 'x'.repeat(2000)]) {
    p.n = 0;
    try {
      room_.onMsg(p, p.ws, raw);
    } catch (e) {
      thrown.push('texto ' + raw.slice(0, 10) + ': ' + e.message);
    }
  }
  try {
    for (let i = 0; i < 40 && room_.phase === 'play'; i++) room_.game.step(0.5);
    room_.tick();
  } catch (e) {
    thrown.push('depois do lixo: ' + e.message);
  }
}
t('ordens inválidas não geram erro no servidor', !thrown.length, thrown.slice(0, 6));
const bad_ = r.game.regions.filter((x) => !Number.isFinite(x.armies) || x.armies < 0);
t('ordens inválidas não corrompem o mapa', !bad_.length && r.game.nations.every((n) => !n || Number.isFinite(n.gold)));

{
  // "sou eu, em outro aparelho": só o anfitrião responde ao pedido
  const h = [...r.players.values()].find((p) => p.host),
    o = [...r.players.values()].find((p) => p !== h),
    fim = [],
    q = {tok: 'velho', on: false, name: 'X', nat: 1},
    pede = () => r.claims.set(900, {id: 900, q, ws: {send() {}, close: (c) => fim.push(c)}});
  pede();
  if (o) send(r, o, {t: 'claimr', id: 900, v: 1});
  t('quem não é anfitrião não confirma o pedido', !!o && r.claims.has(900) && q.tok === 'velho');
  send(r, h, {t: 'claimr', id: 900, v: 0});
  t('anfitrião recusa', fim[0] === 4003 && q.tok === 'velho' && !r.claims.size);
  pede();
  send(r, h, {t: 'claimr', id: 900, v: 1});
  t('anfitrião aceita e o código antigo deixa de valer', fim[1] === 4002 && q.tok !== 'velho');
}

{
  // fila de ordens e aviso no mapa
  const r3 = await room({ev: false}),
    P = await join(r3, 'Fila');
  send(r3, P, {t: 'start'});
  const n3 = r3.game.nations.filter((n) => n && n.alive && !n.neutral).sort((a, b) => b.secs.length - a.secs.length)[0];
  send(r3, P, {t: 'pick', nat: n3.id});
  send(r3, P, {t: 'skip'});
  r3.tick();
  const G3 = r3.game,
    a = n3.secs.find((s) => s.adj.filter((i) => G3.regions[i].nat === n3.id).length > 1),
    [b, c] = a.adj.filter((i) => G3.regions[i].nat === n3.id);
  a.armies = 50;
  send(r3, P, {t: 'fila', path: [a.id, b, c], p: 0.5});
  t('fila: primeiro envio sai e a fila fica guardada', G3.rotas?.length === 1 && a.armies < 50, [G3.rotas, a.armies]);
  send(r3, P, {t: 'filax'});
  t('filax: cancela as filas', !G3.rotas.length, G3.rotas);
  send(r3, P, {t: 'mark', r: a.id, k: 0});
  const mk = last(P, 'mark');
  t('mark: o aviso chega a quem mandou', !!mk && mk.r === a.id && mk.nat === n3.id, mk);
}

t(
  'toda ordem do servidor é testada',
  !orders.filter((o) => !used.has(o)).length,
  orders.filter((o) => !used.has(o)),
);
t(
  'todo comando de sandbox é testado',
  !sbKeys.filter((o) => !sbUsed.has(o)).length,
  sbKeys.filter((o) => !sbUsed.has(o)),
);

/* ---------- ajuda militar, cerco e o que o servidor envia durante a partida ---------- */
{
  const w = await room({});
  const C = await join(w, 'Caio');
  send(w, C, {t: 'start'});
  send(w, C, {t: 'skip'});
  w.tick();
  const gm = w.game,
    eu = gm.nations[C.nat],
    R_ = gm.regions,
    ali = gm.nations.find((n) => n && n.alive && !n.neutral && n.id !== eu.id && n.secs.length > 3);
  gm.gt = 700;
  gm.ally(eu.id, ali.id);
  for (const x of ali.secs) x.armies = 100;
  const soma = () => eu.secs.reduce((q, x) => q + x.armies, 0) + gm.battles.length + (gm.marches?.length || 0),
    antes = soma() + ali.secs.reduce((q, x) => q - x.armies, 0);
  send(w, C, {t: 'dip', k: 'aid', to: ali.id});
  gm.aidSend(ali.id, eu.id);
  t(
    'ajuda militar tira tropas do aliado',
    ali.secs.some((x) => x.armies < 100),
    antes,
  );

  const alvo = R_.find((x) => x.nat !== eu.id && !gm.nations[x.nat].neutral),
    cerco = (n, d) => {
      alvo.armies = d;
      alvo.sg = {own: eu.id, t0: -1e4};
      gm.battles.push({nat: eu.id, n, from: eu.secs[0].id, to: alvo.id, timer: 0});
      gm.settleSiege(alvo);
    };
  gm.battles.length = 0;
  cerco(5, 500);
  t('cerco vencido pelo defensor acaba', !alvo.sg && alvo.nat !== eu.id);
  gm.battles.length = 0;
  cerco(900, 10);
  t('cerco vencido pelo atacante conquista', alvo.nat === eu.id);

  const linhas = gm.statsOut();
  // os 14 maiores e, depois deles, as pessoas que ficaram fora (o perfil precisa dos números de quem jogou)
  t(
    'placar final traz os 14 maiores, em ordem',
    linhas.length >= 14 && linhas.slice(14).every((l) => l.pl) && linhas.every((l, k) => Number.isFinite(l.share) && (!k || linhas[k - 1].peak >= l.peak)),
  );
  const marca = C.inbox.length;
  for (let k = 0; k < 30; k++) {
    w.last = Date.now() - 500;
    w.tick();
  }
  t(
    'servidor envia atualizações durante a partida',
    C.inbox.slice(marca).some((m) => m.t === 'd'),
    C.inbox
      .slice(marca)
      .map((m) => m.t)
      .slice(0, 5),
  );
  send(w, C, {t: 'vis', v: 0});
  send(w, C, {t: 'vis', v: 1});
  t('mapa completo sob demanda', !!last(C, 'snap')?.regs?.length);
}

/* ---------- rotas HTTP ---------- */
const rooms = new Map();
const httpEnv = {
  LOBBY: {idFromName: () => 1, get: () => ({fetch: async (u) => new Response(JSON.stringify(u.includes('rank') ? [] : {rooms: []}))})},
  ROOM: {idFromName: (x) => x, get: (x) => ({fetch: (u, o) => (rooms.get(x) || rooms.set(x, new M.Room(ctx(), env)).get(x)).fetch(new Request(u, o))})},
};
const http = (p, o) => M.default.fetch(new Request('https://war.test' + p, o), httpEnv);
t('GET /api/rooms', (await http('/api/rooms')).status === 200);
t('GET /api/ranking', (await http('/api/ranking')).status === 200);
const cr = await http('/api/rooms', {method: 'POST', body: '{"name":"x","bots":true}'});
const cj = await cr.json();
t('criar sala', /^[a-z0-9]{5}$/.test(cj.id), cj);
t('corpo não-JSON é recusado', (await http('/api/rooms', {method: 'POST', body: '{'})).status === 400);
t('lista como corpo é recusada', (await http('/api/rooms', {method: 'POST', body: '[1]'})).status === 400);
t('corpo grande demais é recusado', (await http('/api/rooms', {method: 'POST', body: 'x'.repeat(5000)})).status === 413);
t('consultar sala', (await http('/api/check/' + cj.id)).status === 200);
t('fechar sala vazia', (await http('/api/room/close', {method: 'POST', body: JSON.stringify({id: cj.id})})).status < 500);
t('websocket sem upgrade', (await http('/ws/' + cj.id)).status >= 400);
/* ---------- encerrar sala, limite de salas e lista ---------- */
{
  const w = await room({}),
    sai = (p) => {
      p.on = false;
      p.ws = null;
      w.vazia = Date.now();
    },
    fecha = async (tok = '') => (await w.fetch(new Request('https://room/close?tok=' + tok, {method: 'POST'}))).status;
  const D = await join(w, 'Dono'),
    E = await join(w, 'Outro');
  send(w, D, {t: 'start'});
  send(w, D, {t: 'skip'});
  w.tick();
  t('não encerra sala com gente', (await fecha(D.tok)) === 409);
  sai(D);
  sai(E);
  t('estranho não encerra partida que acabou de esvaziar', (await fecha()) === 409 && (await fecha('x')) === 409 && !w.dead);
  t('quem não é anfitrião também espera', (await fecha(w.hostPlayer() === D ? E.tok : D.tok)) === 409);
  const guardada = JSON.parse(JSON.stringify(w.foto())),
    w2 = new M.Room(ctx(), env);
  w2.restore(guardada);
  t('a espera sobrevive a reinício do servidor', Math.abs(w2.vazia - w.vazia) < 5 && (await w2.fetch(new Request('https://room/close', {method: 'POST'}))).status === 409);
  t('anfitrião encerra na hora', (await fecha(w.hostPlayer().tok)) === 200);
  t('sala encerrada não aceita ninguém de volta', (await w.fetch(new Request('https://room/check?name=Dono&tok=' + D.tok))).status === 404);
  const g0 = w.saveSeq;
  w.save();
  t('sala encerrada não volta a ser gravada', w.saveSeq === g0);
  w2.vazia = Date.now() - 11 * 60000;
  t('depois de 10 min qualquer um limpa a lista', (await w2.fetch(new Request('https://room/close', {method: 'POST'}))).status === 200);

  const L = new M.Lobby(ctx(), env),
    nova = async (ip) => (await (await L.fetch(new Request('https://lobby/nova', {method: 'POST', headers: {'x-ip': ip}}))).json()).ok;
  let n = 0;
  for (let i = 0; i < 15; i++) if (await nova('1.2.3.4')) n++;
  t('limite de 10 salas novas por endereço', n === 10, n);
  t('outro endereço não é afetado', await nova('1.2.3.5'));
  n = 0;
  for (let i = 0; i < 15; i++) if (await nova('2001:db8:0:7::' + i.toString(16))) n++;
  t('IPv6: a mesma casa conta junto', n === 10, n);
  const c = await L.ctx.storage.get('novas');
  t('endereço não fica guardado em claro', !JSON.stringify(c.l).includes('1.2.3'));
  for (const k in c.l) c.l[k].t -= 11 * 60000;
  t('o limite passa depois de 10 min', await nova('1.2.3.4'));
  const cheio = {...httpEnv, LOBBY: {idFromName: () => 1, get: () => ({fetch: async () => new Response('{"ok":false}')})}};
  const rq = () => new Request('https://war.test/api/rooms', {method: 'POST', body: '{}', headers: {'cf-connecting-ip': '1.2.3.4'}});
  t('site recusa sala acima do limite', (await M.default.fetch(rq(), cheio)).status === 429);
  t('servidor de casa não tem esse limite', (await M.default.fetch(rq(), {...cheio, LOCAL: true})).status === 200);

  /* ---------- eliminado, ranking, pausa e comando da sala ---------- */
  {
    const linhas = [],
      cai = (w, p) => {
        p.on = false;
        p.ws = null;
        w.onLeave(p);
      },
      volta = async (w, p) => {
        await w.fetch({url: 'https://room/ws?name=' + p.name + '&tok=' + p.tok, headers: new Headers({Upgrade: 'websocket'})});
        p.inbox = [];
        p.ws = {send: (s) => p.inbox.push(JSON.parse(s)), close() {}};
      },
      dois = async () => {
        const w = await room({goal: 25}),
          A = await join(w, 'Ana'),
          B = await join(w, 'Beto'),
          N = w.game.nations.filter((n) => n && !n.neutral && n.secs.length > 4);
        w.env = {LOBBY: {idFromName: () => 1, get: () => ({fetch: async (u, o) => (u.endsWith('/score') && linhas.push(JSON.parse(o.body)), new Response('{}'))})}};
        send(w, A, {t: 'pick', nat: N[0].id});
        send(w, B, {t: 'pick', nat: N[1].id});
        return {w, A, B};
      },
      comeca = (w, p) => {
        send(w, p, {t: 'start'});
        send(w, p, {t: 'skip'});
        w.tick();
      },
      toma = (w, de, para) => {
        for (const r of [...w.game.nations[de].secs]) w.game.setOwner(r, para);
      };

    // ranking: vitória por eliminação conta para os dois
    const {w, A, B} = await dois();
    comeca(w, A);
    w.game.st[B.nat].conq = 3;
    toma(w, B.nat, A.nat);
    t('eliminado perde o país', !B.nat && B.spec);
    const w2 = new M.Room(ctx(), w.env);
    w2.restore(JSON.parse(JSON.stringify(w.foto())));
    t('eliminado continua contando depois de reinício', w2.players.get(B.id).fim?.c === 3);
    w.recordRank({win: [A.nat]});
    t(
      'ranking conta vitória por eliminação',
      linhas.length === 1 && linhas[0].length === 2 && linhas[0].find((x) => x.name === 'Ana').w && !linhas[0].find((x) => x.name === 'Beto').w,
      linhas,
    );
    t('ranking guarda as conquistas do eliminado', linhas[0]?.find((x) => x.name === 'Beto').c === 3);
    w.newGame();
    w.recordRank({win: []});
    t('partida nova não herda o eliminado', linhas.length === 1);

    // anfitrião eliminado: abre a votação, não vota, e só ele retoma
    const p2 = await dois();
    comeca(p2.w, p2.A);
    toma(p2.w, p2.A.nat, p2.B.nat);
    send(p2.w, p2.A, {t: 'pause', v: 1});
    t('anfitrião eliminado abre a votação e não decide sozinho', !!p2.w.pv && !p2.w.paused);
    send(p2.w, p2.B, {t: 'pvote', v: 1});
    t('quem joga aprova a pausa', p2.w.paused);
    send(p2.w, p2.B, {t: 'pause', v: 0});
    t('só o anfitrião retoma, mesmo eliminado', p2.w.paused);
    send(p2.w, p2.A, {t: 'pause', v: 0});
    t('anfitrião eliminado retoma', !p2.w.paused);
    send(p2.w, p2.A, {t: 'pause', v: 1});
    send(p2.w, p2.B, {t: 'pvote', v: 0});
    send(p2.w, p2.A, {t: 'pause', v: 1});
    t('pausa recusada há pouco: avisa quanto falta', /tente de novo/.test(last(p2.A, 'lg')?.x) && !p2.w.pv);

    // sandbox com todos os países: não há quem votar, pausa na hora
    const s = await room({sandbox: true}),
      H = await join(s, 'Ana');
    send(s, H, {t: 'start'});
    send(s, H, {t: 'pause', v: 1});
    t('sandbox com todos os países pausa na hora', s.phase === 'play' && s.paused);
    const gt = s.game.gt;
    s.tick();
    send(s, H, {t: 'pause', v: 0});
    t('sandbox: parou e retoma', s.game.gt === gt && !s.paused);

    // comando da sala: F5 do criador
    for (const fase of ['espera', 'partida']) {
      const {w, A, B} = await dois();
      if (fase === 'partida') comeca(w, A);
      cai(w, A);
      t(fase + ': sem o criador, outro assume', w.hostPlayer() === B);
      await volta(w, A);
      t(fase + ': criador que volta retoma o comando', w.hostPlayer() === A && !B.host);
      cai(w, B);
      await volta(w, B);
      t(fase + ': F5 de outro jogador não mexe no comando', w.hostPlayer() === A);
      cai(w, A);
      const w3 = new M.Room(ctx(), env);
      w3.startTimer = () => {};
      w3.restore(JSON.parse(JSON.stringify(w.foto())));
      const q = (p) => w3.players.get(p.id);
      await volta(w3, q(B));
      await volta(w3, q(A));
      t(fase + ': vale também depois de o servidor reiniciar', w3.hostPlayer() === q(A));
    }
  }

  // a lista: sala vazia sai em 30 min mesmo se o servidor da lista reiniciar no meio
  const cx = ctx();
  await cx.storage.put('rooms', [
    {id: 'velha', players: 0, idle: 1, t: Date.now() - 31 * 60000},
    {id: 'nova1', players: 3, t: Date.now() - 5000},
  ]);
  const L2 = new M.Lobby(cx, env);
  await new Promise((ok) => setTimeout(ok, 20));
  const ids = (await (await L2.fetch(new Request('https://lobby/list'))).json()).map((x) => x.id);
  t('reinício não ressuscita sala vazia antiga', ids.join() === 'nova1', ids);

  // sala na espera ou em pausa, com gente, continua dando notícia
  const avisos = [],
    e2 = {LOBBY: {idFromName: () => 1, get: () => ({fetch: async (u, o) => (avisos.push(JSON.parse(o.body)), new Response('{}'))})}};
  const w3 = await room({});
  w3.env = e2;
  await join(w3, 'Espera');
  avisos.length = 0;
  w3.repAt = Date.now() - 31000;
  w3.tick();
  w3.tick();
  t('sala na espera avisa a lista (uma vez a cada 30 s)', avisos.length === 1 && avisos[0].players === 1, avisos.length);
}
t('rota desconhecida', (await http('/nao-existe')).status === 404);

console.log(`\n${bad ? '✘' : '✔'} ordens: ${ok} ok, ${bad} falhas`);
process.exit(bad ? 1 : 0);
