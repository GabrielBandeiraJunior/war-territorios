// Névoa sem vazar população, limite de tempo, registro de erros e lista de módulos pré-carregados: node scripts/itens.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL, fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const {build} = createRequire(path.join(root, 'local/package.json'))('esbuild');
const out = path.join(os.tmpdir(), 'war-itens-' + process.pid + '.mjs');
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
  await r.fetch(new Request('https://room/init', {method: 'POST', body: JSON.stringify({id: 'abc', name: 'T', bots: true, goal: 80, ...cfg})}));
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
  r.onMsg(p, p.ws, JSON.stringify(m));
};

/* ---------- névoa: população só do que se vê ---------- */
{
  const r = await room({fog: true});
  const A = await join(r, 'Ana');
  send(r, A, {t: 'start'});
  send(r, A, {t: 'skip'});
  if (r.phase !== 'play') r.beginMatch();
  const g = r.game;
  const snap = r.snapMsg(A),
    v = g.visFor(A.nat);
  const hidden = g.regions.filter((x) => !v[x.id]),
    seen = g.regions.filter((x) => v[x.id]);
  t('névoa: há setores escondidos e visíveis', hidden.length > 0 && seen.length > 0);
  t(
    'névoa: snapshot não traz população escondida',
    hidden.every((x) => snap.pp[x.id] === 0 && snap.pg[x.id] === 0),
  );
  t(
    'névoa: snapshot traz a população visível',
    seen.some((x) => snap.pp[x.id] > 0),
  );
  // um setor escondido muda de população: o cliente não recebe
  const h = hidden[0],
    s = seen[0];
  g.popD.add(h.id);
  g.popD.add(s.id);
  A.inbox.length = 0;
  r.broadcastDelta();
  const d = A.inbox.find((m) => m.t === 'd');
  t('névoa: delta sem o setor escondido', !(d.pp || []).some((e) => e[0] === h.id && e[1] > 0), d.pp && d.pp.length);
  t(
    'névoa: delta com o setor visível',
    (d.pp || []).some((e) => e[0] === s.id),
  );
  // passa a ver (espião): a população chega
  g.spy = [{nat: A.nat, exp: g.gt + 100, ids: [h.id]}];
  A.inbox.length = 0;
  r.broadcastDelta();
  const d2 = A.inbox.find((m) => m.t === 'd');
  t(
    'névoa: ao enxergar o setor, recebe a população',
    (d2.pp || []).some((e) => e[0] === h.id && e[1] === Math.round(h.pop * 100)),
  );
  g.spy = [];
  A.inbox.length = 0;
  r.broadcastDelta();
  const d3 = A.inbox.find((m) => m.t === 'd');
  t(
    'névoa: ao perder a visão, a população é zerada',
    (d3.pp || []).some((e) => e[0] === h.id && e[1] === 0),
  );
}

/* ---------- limite de tempo ---------- */
{
  t('limite: valor inválido vira sem limite', (await room({tl: 7})).cfg.tl === 0);
  t('limite: sandbox não tem limite', (await room({tl: 30, sandbox: true})).cfg.tl === 0);
  const r = await room({tl: 30});
  const A = await join(r, 'Ana');
  send(r, A, {t: 'start'});
  send(r, A, {t: 'skip'});
  if (r.phase !== 'play') r.beginMatch();
  const g = r.game;
  t('limite: a sala guarda 30 min', r.cfg.tl === 30 && g.settings.tl === 30);
  g.gt = 30 * 60 - 1;
  t('limite: antes do tempo ninguém vence', !g.checkWin());
  g.gt = 30 * 60;
  const w = g.checkWin();
  const total = (n) => n.share + [...n.allies].reduce((a, i) => a + g.nations[i].share, 0);
  const max = Math.max(...g.nations.filter((n) => n && n.alive && !n.neutral).map(total));
  t('limite: no tempo vence o maior', w && w.tempo && Math.abs(w.pct - max) < 1e-9, w && {pct: w.pct, max});
  const free = await room({});
  const B = await join(free, 'Bia');
  send(free, B, {t: 'start'});
  send(free, B, {t: 'skip'});
  if (free.phase !== 'play') free.beginMatch();
  free.game.gt = 9999;
  t('limite: sala sem limite segue sem vencedor', !free.game.checkWin());
}

/* ---------- integrar vários setores ---------- */
{
  const r = await room({});
  const A = await join(r, 'Ana');
  send(r, A, {t: 'start'});
  send(r, A, {t: 'skip'});
  if (r.phase !== 'play') r.beginMatch();
  const g = r.game,
    n = g.nations[A.nat];
  for (const x of g.regions) if (n.secs.length < 3 && x.nat !== n.id && g.nations[x.nat].secs.length > 3) g.setOwner(x, n.id); // o país é sorteado e pode ter só 2 setores
  const meus = n.secs.slice(0, 3);
  t('integrar: país com 3 setores', meus.length === 3, n.secs.length);
  for (const s of meus) Object.assign(s, {occ: 1, rev: 0});
  meus[2].rev = 9; // agitado demais
  Object.assign(n, {gold: 1000, iron: 100});
  A.inbox.length = 0;
  send(r, A, {t: 'ecoi', rs: meus.map((s) => s.id)});
  t(
    'integrar: os dois calmos de uma vez',
    !meus[0].occ && !meus[1].occ && meus[2].occ > 0,
    meus.map((s) => s.occ),
  );
  t('integrar: cobra por setor', n.gold === 1000 - 2 * 60 && n.iron === 100 - 2 * 5, [n.gold, n.iron]);
  t(
    'integrar: avisa o resumo',
    A.inbox.some((m) => m.t === 'lg' && m.x.includes('2 de 3')),
    A.inbox,
  );
  for (const s of meus) Object.assign(s, {occ: 1, rev: 0});
  Object.assign(n, {gold: 70, iron: 100});
  send(r, A, {t: 'ecoi', rs: meus.map((s) => s.id)});
  t('integrar: sem ouro para todos, integra o que der', meus.filter((s) => !s.occ).length === 1 && n.gold === 10, [n.gold, meus.map((s) => s.occ)]);
}

/* ---------- redistribuir tropas ---------- */
{
  const r = await room({});
  const A = await join(r, 'Ana');
  send(r, A, {t: 'start'});
  send(r, A, {t: 'skip'});
  if (r.phase !== 'play') r.beginMatch();
  const g = r.game,
    n = g.nations.filter((x) => x && !x.neutral).sort((x, y) => y.secs.length - x.secs.length)[0],
    S = ((A.nat = n.id), n.secs),
    soma = () => S.reduce((s, x) => s + x.armies, 0);
  S.forEach((x, i) => (x.armies = i ? 2 : 100));
  S[S.length - 1].rebel = true;
  const antes = soma(),
    livres = S.slice(0, -1),
    fora = S[S.length - 1].armies;
  send(r, A, {t: 'redist'});
  const v = livres.map((x) => Math.floor(x.armies));
  t('redistribuir: partes iguais (diferença de no máximo 1)', Math.max(...v) - Math.min(...v) <= 1, v);
  t('redistribuir: o total não muda', Math.abs(soma() - antes) < 1e-6, [antes, soma()]);
  t('redistribuir: setor em revolta fica como está', S[S.length - 1].armies === fora);
  t(
    'redistribuir: avisa o jogador',
    A.inbox.some((m) => m.t === 'lg' && m.x.includes('Redistribuídas')),
    A.inbox.slice(-3),
  );
  // origens e destinos escolhidos
  S[S.length - 1].rebel = false;
  const [a, b, c] = S,
    ordem = (fm, to) => {
      send(r, A, {t: 'redist', fm: fm.map((x) => x.id), more: 1});
      send(r, A, {t: 'redist', to: to.map((x) => x.id), more: 1});
      send(r, A, {t: 'redist', sel: 1});
    },
    zera = () => ([a.armies, b.armies, c.armies] = [21, 11, 5]);
  zera();
  ordem([a, b], [c]);
  t('redistribuir: tira das origens deixando 1 e soma no destino', a.armies === 1 && b.armies === 1 && c.armies === 35, [a.armies, b.armies, c.armies]);
  zera();
  ordem([a, b], [a, b]);
  t('redistribuir: mesmos setores ficam iguais', a.armies === 16 && b.armies === 16 && c.armies === 5, [a.armies, b.armies, c.armies]);
  zera();
  ordem([a, b], [b, c]);
  t('redistribuir: origem que também é destino entra na divisão', a.armies === 1 && b.armies === 16 && c.armies === 20, [a.armies, b.armies, c.armies]);
}

/* ---------- registro de erros ---------- */
{
  const logs = [],
    orig = console.log;
  console.log = (...a) => logs.push(a.join(' '));
  const post = (body) => M.default.fetch(new Request('https://x/api/err', {method: 'POST', body}), env);
  const r1 = await post(JSON.stringify({m: 'ERRO: teste\nlinha', v: '1.0.0', d: 'pc', b: 'Edg/1'}));
  const r2 = await post('isto não é json');
  for (let i = 0; i < 60; i++) await post(JSON.stringify({m: 'repetido ' + i}));
  console.log = orig;
  t('erros: responde 204', r1.status === 204 && r2.status === 204, [r1.status, r2.status]);
  t(
    'erros: vai para o log sem quebra de linha',
    logs.some((l) => l.includes('[erro-cliente]') && l.includes('ERRO: teste linha')),
  );
  t('erros: há limite por minuto', logs.length <= 30, logs.length);
}

/* ---------- módulos pré-carregados ---------- */
{
  const seen = new Set(['client.js']);
  const walk = (f) => {
    const src = fs.readFileSync(path.join(root, 'public', f), 'utf8');
    for (const m of src.matchAll(/^(?:import|export)\s[^;]*?(?:from\s+)?'\.\/([\w.-]+\.js)'/gm))
      if (!seen.has(m[1])) {
        seen.add(m[1]);
        walk(m[1]);
      }
  };
  walk('client.js');
  const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
  const pre = [...html.matchAll(/rel="modulepreload" href="\/([\w.-]+)"/g)].map((m) => m[1]);
  const falta = [...seen].filter((f) => !pre.includes(f)),
    sobra = pre.filter((f) => !seen.has(f));
  t('pré-carregamento: lista igual aos imports do jogo', !falta.length && !sobra.length, {falta, sobra});
}

console.log(`${bad ? '✘' : '✔'} itens novos: ${ok} ok, ${bad} falhas`);
process.exit(bad ? 1 : 0);
