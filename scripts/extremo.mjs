// Teste extremo: salas inteiras com opções sorteadas (cenários, economia, marinha, eventos, névoa, velocidade, modo livre, só bots),
// três jogadores mandando ordens plausíveis e hostis sem parar, e a partida salva e retomada várias vezes no meio.
//   node scripts/extremo.mjs [primeira semente] [quantas] [minutos de jogo]
// A cada passo confere: nada vira NaN, tropas/ouro/estoques não ficam negativos, cada setor tem um dono só, os totais batem,
// a explicação do ouro soma a renda, o salvamento volta igual e nenhuma mensagem sai com número inválido.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL, fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)),
  {build} = createRequire(path.join(root, 'local/package.json'))('esbuild'),
  out = path.join(os.tmpdir(), 'war-extremo-' + process.pid + '.mjs');
await build({
  stdin: {contents: "import './local/shim.mjs'; export * from './src/index.js';", resolveDir: root},
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: out,
  logLevel: 'error',
  alias: {'cloudflare:workers': path.join(root, 'local/shim.mjs')},
});
const M = await import(pathToFileURL(out));
fs.rmSync(out, {force: true});
const S0 = +process.argv[2] || 1,
  QTD = +process.argv[3] || 6,
  MIN = +process.argv[4] || 8;
const falhas = new Map(); // mensagem -> [vezes, exemplo]
let onde = '';
const falha = (m, x) => {
  const e = falhas.get(m) || [0, onde + (x === undefined ? '' : ' ' + JSON.stringify(x))];
  e[0]++;
  falhas.set(m, e);
};
// sorteio com semente: uma falha pode ser repetida
let rs = 1;
const rnd = () => {
  let t = (rs = (rs + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const um = (l) => l[(rnd() * l.length) | 0],
  LIXO = [null, -1, 0, 1e9, -1e9, 0.5, 'x', '', {}, [], true, '__proto__', [1e9, -1, 'a'], '9'.repeat(300)],
  talvez = (v, p = 0.04) => (rnd() < p ? um(LIXO) : v);
const ctx = () => {
    const m = new Map();
    return {
      storage: {get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), delete: async (k) => void m.delete(k), setAlarm: async () => {}},
      blockConcurrencyWhile: (f) => f(),
      waitUntil: (p) => p,
      acceptWebSocket() {},
    };
  },
  env = {LOBBY: {idFromName: () => 1, get: () => ({fetch: async () => new Response('{}')})}};
const NUM = {d: ['gt', 'g', 'inc', 'rp'], mot: ['r'], eco: ['sea']};
function ouvir(p) {
  p.ws = {
    send(s) {
      if (typeof s !== 'string') return;
      const m = JSON.parse(s);
      for (const k of NUM[m.t] || []) if (k in m && !Number.isFinite(m[k])) falha(`mensagem ${m.t}: ${k} inválido`, m[k]);
      if (m.t === 'eco' && m.f.some((x) => !Number.isFinite(x))) falha('mensagem eco com número inválido', m.f);
      if (m.t === 'mot' && /null/.test(s)) falha('mensagem mot com número inválido', s.slice(0, 200));
      if (/undefined|NaN/.test(m.x || '')) falha('aviso com texto quebrado', m.x);
    },
    close() {},
  };
}
const BU = ['rail', 'fort', 'port', 'silo', 'aa', 'radar', 'air', 'fab', 'uni', 'farm', 'mfe', 'mca', 'poc', 'ser', 'mine'];
function ordem(g, nat) {
  const R = g.regions,
    n = g.nations[nat],
    S = n?.secs.length ? n.secs : R,
    a = um(S),
    viz = R[um(a.adj)] || um(R),
    meus = (k) => Array.from({length: k}, () => um(S).id),
    outro = rnd() < 0.7 ? viz.nat : 1 + ((rnd() * (g.nations.length - 1)) | 0),
    id = (m) => [...(m?.keys?.() || [])],
    navio = g.ships?.length ? um(g.ships).id : 1;
  return um([
    () => ({t: 'send', from: a.id, to: viz.id, p: um([0.1, 0.5, 1])}),
    () => ({t: 'send', from: a.id, to: viz.id, p: 1}),
    () => ({t: 'send', from: a.id, to: um(R).id, n: 1 + ((rnd() * a.armies) | 0)}),
    () => ({t: 'send', from: um(R).id, to: um(R).id, p: 1}),
    () => ({t: 'recruit', r: a.id, n: um([10, 50, 100, 500, 1000, 2000, 0])}),
    () => ({t: 'recruit', rs: meus(1 + ((rnd() * 30) | 0)), n: um([10, 100, 2000])}),
    () => ({t: 'build', r: a.id, b: um(BU)}),
    () => ({t: 'build', rs: meus(8), b: um(BU)}),
    () => ({t: 'retreat', r: viz.id, d: rnd() < 0.5 ? a.id : undefined}),
    () => ({t: 'air', r: viz.id, k: um(['b', 's', 'p'])}),
    () => ({t: 'missile', r: viz.id}),
    () => ({t: 'tech', k: um(['m', 'r', 'a'])}),
    () => ({t: 'ecoc', r: a.id, i: (rnd() * 4) | 0}),
    () => ({t: 'ecoi', rs: meus(20)}),
    () => ({t: 'mot', r: rnd() < 0.3 ? -1 : a.id}),
    () => ({t: 'pacify', r: a.id}),
    () => ({t: 'redist'}),
    () => ({t: 'redist', sel: 1, fm: meus(5), to: meus(5)}),
    () => ({t: 'redist', more: 1, fm: meus(9), to: meus(9)}),
    () => ({t: 'recon', rs: meus(9)}),
    () => ({t: 'shipb', r: a.id}),
    () => ({t: 'shipg', id: navio, r: um(R).id}),
    () => ({t: 'shipg', id: navio, x: rnd() * 400, y: rnd() * 200}),
    () => ({t: 'shipx', id: navio}),
    () => ({t: 'prop', to: outro}),
    () => ({t: 'acc', from: outro}),
    () => ({t: 'pdn', from: outro}),
    () => ({t: 'dip', k: um(['truce', 'aid', 'pact', 'war', 'nap']), to: outro}),
    () => ({t: 'dpa', k: um(['truce', 'aid', 'pact', 'nap']), from: outro}),
    () => ({t: 'dpd', k: um(['truce', 'aid', 'pact']), from: outro}),
    () => ({
      t: 'trade',
      to: outro,
      give: {g: talvez(20), r: rnd() < 0.3 ? meus(1) : [], iron: talvez(5)},
      get: {g: talvez(20), r: rnd() < 0.3 ? [viz.id] : [], oil: talvez(5)},
    }),
    () => ({t: 'tra', id: um(id(g.trades)) ?? 1, dst: meus(2)}),
    () => ({t: 'trn', id: um(id(g.trades)) ?? 1}),
    () => ({t: 'pz', to: outro, get: {g: talvez(50), r: [viz.id]}, give: {g: talvez(10), r: []}, dur: 600}),
    () => ({t: 'pzq', to: outro}),
    () => ({t: 'ultq', to: outro, get: {g: talvez(50), r: [viz.id], w: [talvez(3)], x: 7}}),
    () => ({t: 'dip', k: 'ult', to: outro, get: um([{g: talvez(50)}, {w: [talvez(3)], aj: 1}, {r: 'x'}, {v: 1, r: [viz.id]}])}),
    () => ({t: um(['pza', 'pzn']), id: um(id(g.peaces)) ?? 1}),
    () => ({t: 'chat', x: talvez('oi', 0.3), c: um(['all', 'ally', 'x']), to: 2}),
    () => ({t: 'pvote', v: 1}),
    () => ({t: 'vis', v: rnd() < 0.5}),
    () => ({t: 'ping'}),
  ])();
}
const suja = (m) => {
  if (rnd() < 0.1) {
    const k = um(Object.keys(m));
    if (k !== 't') m[k] = um(LIXO);
  }
  return m;
};
const fin = Number.isFinite;
function confere(g, eco) {
  const visto = new Set();
  for (const n of g.nations) {
    if (!n) continue;
    if (!fin(n.gold)) falha('ouro inválido', [n.name, n.gold]);
    else if (n.gold < -0.01) falha('ouro negativo', [n.name, n.gold]);
    if (eco && !n.neutral) for (const k of ['food', 'iron', 'coal', 'wood', 'oil']) if (!fin(n[k]) || n[k] < -0.01) falha('estoque inválido: ' + k, [n.name, n[k]]);
    let c = 0;
    for (const r of n.secs) {
      if (r.nat !== n.id) falha('setor na lista de outro país', [r.id, r.nat, n.id]);
      if (visto.has(r.id)) falha('setor em dois países', r.id);
      visto.add(r.id);
      c += r.wc;
    }
    if (Math.abs(c - n.cells) > 0.01) falha('tamanho do país não bate com os setores', [n.name, c, n.cells]);
    if (n.alive && !n.secs.length) falha('país vivo sem setores', n.name);
    for (const a of n.allies) if (!g.nations[a].allies.has(n.id)) falha('aliança só de um lado', [n.id, a]);
    if (n.alive && n.human && n.secs.length) {
      const m = g.motivos(n.id, -1),
        s = m.g.l.reduce((x, l) => x + l[1], 0);
      if (Math.abs(s - g.income(n)) > 0.01 + Math.abs(s) * 0.002) falha('explicação do ouro não soma a renda', [s, g.income(n)]);
    }
  }
  if (visto.size !== g.regions.length) falha('setor sem país', g.regions.length - visto.size);
  for (const r of g.regions) {
    if (!fin(r.armies) || r.armies < 0) falha('tropas inválidas', [r.id, r.armies]);
    if (!fin(r.pop) || r.pop < 0) falha('população inválida', [r.id, r.pop]);
    if (!fin(r.rev)) falha('agitação inválida', [r.id, r.rev]);
    if (r.occ < 0 || !fin(r.occ || 0)) falha('ocupação inválida', [r.id, r.occ]);
    if (eco && (!fin(r.res) || r.res < 0 || !fin(r.civ) || r.civ < 0)) falha('reserva inválida', [r.id, r.res, r.civ]);
  }
  for (const b of g.battles) if (!fin(b.n) || b.n < 0) falha('batalha com tropas inválidas', b.n);
  for (const m of g.marches) if (!fin(m.n) || m.n <= 0 || !fin(m.t)) falha('marcha inválida', [m.n, m.t]);
  for (const s of g.ships || []) if (!g.nations[s.nat]?.alive && g.gt - (s.orfao ??= g.gt) > 1) falha('navio de país extinto', s.nat); // some no passo seguinte à queda
}
// compara dois estados salvos e aponta os campos que não voltaram iguais
function difere(a, b, p = '', o = []) {
  if (o.length > 8) return o;
  if (typeof a === 'number' && typeof b === 'number') {
    if (Math.abs(a - b) > 0.02 + Math.abs(a) * 1e-3) o.push([p, a, b]);
  } else if (a && b && typeof a === 'object' && typeof b === 'object') for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) difere(a[k], b[k], p + '.' + k, o);
  else if (a !== b && !(a == null && b == null) && !(!a && !b)) o.push([p, a, b]);
  return o;
}
async function sala(cfg) {
  const r = new M.Room(ctx(), env);
  r.startTimer = () => {};
  await r.fetch(new Request('https://room/init', {method: 'POST', body: JSON.stringify({id: 'abc', name: 'T', bots: true, goal: 80, ...cfg})}));
  return r;
}
let ordens = 0,
  salvas = 0;
for (let s = S0; s < S0 + QTD; s++) {
  rs = s * 7919;
  const cfg = {
    sc: um(['', '', 'nap', 'ww1', 'ww2']),
    eco: rnd() < 0.75,
    ev: rnd() < 0.7,
    fog: rnd() < 0.4,
    ext: rnd() < 0.5,
    cont: rnd() < 0.5,
    diff: um(['easy', 'med', 'hard']),
    vel: um([1, 1.5, 2, 3]),
    tl: um([0, 0, 30]),
    sandbox: rnd() < 0.15,
    botsOnly: rnd() < 0.1,
  };
  onde = 'semente ' + s;
  console.log('sala', s, JSON.stringify(cfg));
  const r = await sala(cfg),
    P = [];
  for (const n of ['Ana', 'Beto', 'Caio']) {
    await r.fetch({url: 'https://room/ws?name=' + n, headers: new Headers({Upgrade: 'websocket'})});
    const p = [...r.players.values()].at(-1);
    ouvir(p);
    P.push(p);
  }
  const manda = (p, m) => {
    p.n = 0;
    ordens++;
    try {
      r.onMsg(p, p.ws, JSON.stringify(m));
    } catch (e) {
      falha('ordem derrubou o servidor: ' + m.t + ': ' + e.message.slice(0, 80), [m, e.stack.split('\n')[1]?.trim()]);
    }
  };
  manda(P[0], {t: 'start'});
  manda(P[0], {t: 'skip'});
  r.tick();
  if (r.phase !== 'play') {
    falha('partida não começou', r.phase);
    continue;
  }
  if (cfg.sandbox) manda(P[0], {t: 'sb', k: 'ctl', nat: 5});
  // metade das salas começa rica, para chegar às armas, navios e pesquisas
  if (rnd() < 0.6)
    for (const p of P) {
      const n = r.game.nations[p.nat];
      if (n) Object.assign(n, {gold: 50000, food: 5000, iron: 2000, coal: 2000, wood: 2000, oil: 2000, rp: 5000});
    }
  let passo = 0;
  while (r.game.gt < MIN * 60 && !r.game.over && falhas.size < 40) {
    const g = r.game;
    for (const p of P) for (let i = 0; i < 2; i++) manda(p, suja(ordem(g, p.nat || (cfg.sandbox ? 5 : 1))));
    if (cfg.sandbox && rnd() < 0.1)
      manda(
        P[0],
        suja({
          t: 'sb',
          k: um(['own', 'arm', 'gold', 'ctl', 'ai', 'inf', 'god', 'def', 'spd', 'ev']),
          r: um(g.regions).id,
          nat: 1 + ((rnd() * 60) | 0),
          n: 500,
          v: um([0, 1, 2, 4]),
          v0: um(['crisis', 'oil', 'winter', 'drought']),
        }),
      );
    try {
      g.step(0.25);
      r.lastT = Date.now() - 250;
      if (passo % 4 === 0) r.tick();
    } catch (e) {
      falha('passo do jogo quebrou: ' + e.message.slice(0, 100), e.stack.split('\n').slice(1, 4));
      break;
    }
    if (passo % 20 === 0) confere(r.game, cfg.eco);
    if (passo % 400 === 399 && !r.game.over) {
      // salva, abre numa sala nova e compara; a partida continua da sala aberta
      salvas++;
      const foto = JSON.parse(JSON.stringify(r.foto())),
        q = await sala(cfg);
      try {
        q.restore(foto);
        confere(q.game, cfg.eco);
        const d = difere(foto.game, JSON.parse(JSON.stringify(q.foto())).game);
        for (const [c, a, b] of d) falha('salvar e abrir muda ' + c.replace(/\d+/g, '#'), [c, a, b]);
        for (let i = 0; i < 8; i++) q.game.step(0.25);
        confere(q.game, cfg.eco);
      } catch (e) {
        falha('abrir a partida salva quebrou: ' + e.message.slice(0, 100), e.stack.split('\n').slice(1, 3));
      }
    }
    passo++;
  }
}
for (const [m, [v, x]] of falhas) console.log(`✘ FALHOU: ${m} (${v}×) ${x.slice(0, 420)}`);
console.log(`${falhas.size ? '✘' : '✔'} extremo: ${QTD} salas, ${ordens} ordens, ${salvas} salvamentos, ${falhas.size} tipos de falha`);
process.exit(falhas.size ? 1 : 0);
