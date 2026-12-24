// Salvar, fechar, religar e continuar a partida; volta de quem faltou; pedido de lugar; troca de versão. Processos reais numa pasta temporária.
import http from 'node:http';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const local = path.resolve(import.meta.dirname, '../local'),
  req = createRequire(pathToFileURL(path.join(local, 'package.json'))),
  {build} = req('esbuild'),
  WS = req('ws');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'war-salvar-')),
  bundle = path.join(tmp, 'srv.cjs'),
  PORT = 20000 + Math.floor(Math.random() * 20000),
  kids = new Set();
let ok = 0,
  bad = 0;
const t = (n, c, x = '') => (c ? ok++ : (bad++, console.log('✘ FALHOU:', n, x)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 20000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) {
    try {
      const v = await fn();
      if (v) return v;
    } catch {}
  }
  return null;
}
const url = (p) => `http://127.0.0.1:${PORT}${p}`;
const api = async (p, method = 'GET', body) => {
  const r = await fetch(url(p), {method, body, headers: {'x-war': '1'}, signal: AbortSignal.timeout(9000)});
  return {s: r.status, j: await r.json().catch(() => null)};
};
// versões de mentira: o "download" é um arquivo qualquer e quem roda é este mesmo servidor com outro número
const feed = http.createServer((q, r) => {
  if (q.url.startsWith('/exe')) return r.end('conteudo');
  const v = (n, nota) => ({tag_name: 'v' + n, body: nota, assets: [{name: 'WAR-Servidor.exe', size: 8, browser_download_url: `http://127.0.0.1:${feed.address().port}/exe`}]});
  r.end(JSON.stringify([v('8.0.0', 'x\n\nPartidas salvas: formato 1\n'), v('7.0.0', 'antiga, sem salvamento')]));
});
await new Promise((r) => feed.listen(0, '127.0.0.1', r));
const env = {
  ...process.env,
  WAR_NO_OPEN: '1',
  WAR_CONTA: 'http://127.0.0.1:1', // sem internet: tudo precisa funcionar sem conta
  WAR_VERSIONS_TEST: JSON.stringify({feed: `http://127.0.0.1:${feed.address().port}/`, cmd: [process.execPath, bundle]}),
};
const start = async () => {
  const ch = spawn(process.execPath, [bundle, '--no-open', '--port=' + PORT], {cwd: tmp, stdio: 'ignore', windowsHide: true, env});
  kids.add(ch.pid);
  await until(async () => (await api('/api/serverinfo')).j.pid === ch.pid);
  return ch;
};
const kill = async (ch) => {
  const g = new Promise((r) => ch.once('exit', r));
  ch.kill('SIGKILL');
  await g;
};
// jogador: host=true usa o endereço local; senão o cabeçalho Host de outro PC
function jogador(id, name, tok = '', q = '', remoto = false) {
  const o = {msgs: [], tok, name, code: 0};
  o.ws = new WS(`ws://127.0.0.1:${PORT}/ws/${id}?name=${encodeURIComponent(name)}&tok=${tok}${q}`, remoto ? {headers: {host: '26.1.2.3:' + PORT}} : {});
  o.ws.on('message', (d) => {
    const m = JSON.parse(d);
    o.msgs.push(m);
    if (m.t === 'init') ((o.id = m.you), (o.tok = m.tok));
    if (m.t === 'claimok') o.tok = m.tok;
    if (m.t === 'pl') o.eu = m.players.find((p) => p.id === o.id);
    if (m.t === 'snap') o.snap = m;
    if (m.t === 'd') o.gt = m.gt;
  });
  o.ws.on('close', (c) => (o.code = c));
  o.ws.on('error', () => (o.code = o.code || -1));
  o.send = (m) => o.ws.send(JSON.stringify(m));
  o.tem = (f, ms) => until(() => o.msgs.find(f), ms);
  o.sai = async () => {
    o.ws.close();
    await until(() => o.code);
  };
  return o;
}
// estado da partida: o que está em andamento volta igual
{
  const {mineOk} = await import('../src/econ.js');
  const {Game} = await import('../src/game.js'),
    o = {bots: true, goal: 80, eco: true, ev: true, cont: true},
    h = {emit() {}, elim() {}},
    g = new Game(7, o, h);
  g.start();
  const [A, B] = g.nations.filter((n) => n && n.id && n.secs.length > 3).map((n) => n.id);
  g.nations[A].human = 1;
  g.nations[B].human = 2;
  for (let i = 0; i < 1500; i++) g.step(0.1);
  const r = g.nations[A].secs[0];
  for (const x of g.regions.filter((y) => y.nat && !y.mine).slice(0, 40)) x.mfe = x.mine = mineOk(x, 'mfe'); // setores só com ferro
  g.missiles.push({id: 9999, from: r.id, to: g.nations[B].secs[0].id, nat: A, kind: 'msl', t: 1, dur: 60});
  g.peaces.set(77, {id: 77, from: B, to: A, exp: g.gt + 20, get: {r: [], g: 5, x: {}, pct: 0}, give: {r: [], g: 0, x: {}, pct: 0}, dur: 5, tmin: 5});
  g.trades.set(78, {id: 78, from: B, to: A, exp: g.gt + 20, give: {g: 1}, get: {g: 2}});
  g.pend.set(B + '>' + A, g.gt + 20);
  r.sg = {own: B, D0: 10, t0: g.gt - 5};
  r.cd = g.gt + 100;
  const foto = JSON.parse(JSON.stringify(g.dump())),
    g2 = new Game(7, o, h);
  g2.start();
  g2.load(foto);
  const j = JSON.stringify;
  t('mísseis em voo', j(g2.missiles) === j(g.missiles) && g2.missiles.length > 0);
  t('cerco e recarga do silo', j(g2.regions[r.id].sg) === j(r.sg) && g2.regions[r.id].cd === r.cd);
  t(
    'memória dos bots',
    g.nations.every((n, i) => !n || (j(n.pers) === j(g2.nations[i].pers) && n.warT === g2.nations[i].warT)),
  );
  const re = [];
  g2.reenviar(A, (m) => re.push(m.t));
  t('propostas esperando resposta são mostradas de novo', re.sort().join() === 'prop,pz,tr', re.join());
  t(
    'minas iguais',
    g.regions.every((x, i) => ['mfe', 'mca', 'poc', 'ser', 'farm'].every((k) => !!x[k] === !!g2.regions[i][k])),
  );
  t('salvar de novo dá o mesmo resultado', j(JSON.parse(j(g2.dump())).x) === j(foto.x) && g2.dump().reg.every((x, i) => x[0] === foto.reg[i][0] && x[1] === foto.reg[i][1]));
  for (let i = 0; i < 200; i++) g2.step(0.1);
  t('a partida continuada anda', g2.gt > g.gt + 19);
}
try {
  await build({
    entryPoints: [path.join(local, 'server.mjs')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    outfile: bundle,
    logLevel: 'error',
    alias: {'cloudflare:workers': path.join(local, 'shim.mjs')},
    external: ['bufferutil', 'utf-8-validate'],
    define: {__WAR_VERSION__: '"9.0.0"', 'import.meta.dirname': JSON.stringify(local), 'import.meta.url': JSON.stringify(pathToFileURL(path.join(local, 'server.mjs')).href)},
  });
  fs.symlinkSync(path.join(local, 'node_modules'), path.join(tmp, 'node_modules'), 'junction');
  let srv = await start();
  const id = (await api('/api/rooms', 'POST', JSON.stringify({name: 'Teste', bots: true}))).j.id;
  let a = jogador(id, 'Ana');
  await a.tem((m) => m.t === 'pl');
  let b = jogador(id, 'Beto', '', '', true);
  let c = jogador(id, 'Caio', '', '', true);
  await c.tem((m) => m.t === 'pl');
  a.send({t: 'start'});
  await a.tem((m) => m.t === 'pl' && m.phase === 'select');
  a.send({t: 'skip'});
  t('partida começou', !!(await a.tem((m) => m.t === 'snap')) && !!(await b.tem((m) => m.t === 'snap')) && !!(await c.tem((m) => m.t === 'snap')));
  await until(() => a.gt > 1.5);
  const nat = [a, b, c].map((x) => x.eu.nat);
  t('três países diferentes', new Set(nat).size === 3 && nat.every(Boolean), nat);
  // botão Salvar
  t('botão salvar grava', (await api('/api/saves/new?id=' + id, 'POST')).j.ok);
  t('sala inexistente não salva', !(await api('/api/saves/new?id=zzzzz', 'POST')).j.ok);
  let l = (await api('/api/saves')).j;
  t('lista mostra o manual e o automático', l.some((x) => !x.auto) && l.some((x) => x.auto) && l[0].pl.length === 3 && l[0].ver === '9.0.0', JSON.stringify(l).slice(0, 300));
  const f = l.find((x) => !x.auto).f;
  for (const p of ['../x', '..%5Cranking.json', 'a.war']) t('arquivo fora da pasta é recusado: ' + p, !(await api('/api/saves/load?f=' + p, 'POST')).j.ok);
  const fora = await new Promise((r) =>
    http.get({host: '127.0.0.1', port: PORT, path: '/api/saves', headers: {host: '26.1.2.3:' + PORT}}, (x) => {
      x.resume();
      r(x.statusCode);
    }),
  );
  t('outro PC não vê os salvos', fora === 404, fora);
  t('não continua com gente dentro', (await api('/api/saves/load?f=' + f, 'POST')).j.reason === 'ocupada');
  await kill(srv); // queda de energia

  // religa: a partida volta igual e fica parada até alguém entrar
  srv = await start();
  t('partida continua depois da queda', (await api('/api/saves/load?f=' + f, 'POST')).j.ok);
  await sleep(1200);
  const [ta, tb, tc] = [a.tok, b.tok, c.tok],
    snap0 = JSON.parse(
      (await import('node:zlib')).gunzipSync(fs.readFileSync(path.join(tmp, 'partidas', f)).subarray(fs.readFileSync(path.join(tmp, 'partidas', f)).indexOf(10) + 1)),
    );
  a = jogador(id, 'Ana', ta);
  await a.tem((m) => m.t === 'snap');
  t('volta no mesmo ponto (tempo parado sem ninguém)', a.snap && Math.abs(a.snap.gt - snap0.game.gt) < 0.5, a.snap && a.snap.gt + ' x ' + snap0.game.gt);
  t('mesmo país', a.eu.nat === nat[0]);
  t(
    'setores e donos iguais',
    a.snap.regs.every((r, i) => r[1] === snap0.game.reg[i][0]),
  );
  t('quem estava jogando não ganha proteção', !a.snap.nb.some((x) => x[0] === nat[0]));
  // a partida anda sem esperar os outros; Beto troca de aparelho e pede o lugar
  t('a partida já corre com um só', !!(await until(() => a.gt > snap0.game.gt + 1)));
  const ck = (await api(`/api/check/${id}?name=Beto&tok=outro`)).j;
  t('nome de quem está fora: pergunta se é a pessoa', ck.reason === 'dono' && !!ck.nat, JSON.stringify(ck));
  b = jogador(id, 'Beto', 'novoaparelho', '&claim=1', true);
  let ped = await a.tem((m) => m.t === 'claims' && m.l.length);
  t('anfitrião recebe o pedido', ped && ped.l[0].name === 'Beto');
  a.send({t: 'claimr', id: ped.l[0].id, v: 0});
  await until(() => b.code);
  t('recusado sai com 4003', b.code === 4003 && !b.snap, b.code);
  b = jogador(id, 'Beto', 'novoaparelho', '&claim=1', true);
  a.msgs.length = 0;
  ped = await a.tem((m) => m.t === 'claims' && m.l.length);
  a.send({t: 'claimr', id: ped.l[0].id, v: 1});
  await until(() => b.code);
  t('aceito recebe código novo', b.code === 4002 && b.tok !== 'novoaparelho' && b.tok !== tb);
  b = jogador(id, 'Beto', b.tok, '', true);
  await b.tem((m) => m.t === 'snap');
  t('Beto reassume o mesmo país', b.eu.nat === nat[1]);
  // Caio falta à sessão inteira; salva, fecha e continua: ele volta protegido, os outros não
  await sleep(500);
  await a.sai();
  await b.sai();
  await sleep(600);
  await kill(srv);
  srv = await start();
  l = (await api('/api/saves')).j;
  t('salvou sozinho ao sair', l[0].auto && l[0].gt >= Math.floor(snap0.game.gt), JSON.stringify(l[0]));
  t('continua do automático', (await api('/api/saves/load?f=' + l[0].f, 'POST')).j.ok);
  c = jogador(id, 'Caio', tc, '', true);
  b = jogador(id, 'Beto', b.tok, '', true);
  await b.tem((m) => m.t === 'snap');
  await c.tem((m) => m.t === 'snap');
  t('quem faltou volta com o país e 10 min de proteção', c.eu.nat === nat[2] && !!(await until(() => c.snap.nb.some((x) => x[0] === nat[2]))), JSON.stringify(c.snap.nb));
  t('quem jogou volta sem proteção', b.eu.nat === nat[1] && !b.snap.nb.some((x) => x[0] === nat[1]));
  // país extinto: assume o de um bot
  const arq = path.join(tmp, 'partidas', l[0].f);
  await c.sai();
  await b.sai();
  await sleep(500);
  await api('/api/saves/new?id=' + id, 'POST');
  const zlib = await import('node:zlib'),
    man = (await api('/api/saves')).j.find((x) => !x.auto),
    arqM = path.join(tmp, 'partidas', man.f),
    raw = fs.readFileSync(arqM),
    st = JSON.parse(zlib.gunzipSync(raw.subarray(raw.indexOf(10) + 1)));
  const cp = st.players.find((p) => p.name === 'Caio');
  st.game.nat[cp.nat][3] = 0;
  Object.assign(cp, {nat: 0, spec: true, played: true}); // como fica quem foi eliminado
  fs.writeFileSync(arqM, Buffer.concat([raw.subarray(0, raw.indexOf(10) + 1), zlib.gzipSync(JSON.stringify(st))]));
  t('continua na mesma execução (sala vazia)', (await api('/api/saves/load?f=' + man.f, 'POST')).j.ok);
  c = jogador(id, 'Caio', tc, '', true);
  await c.tem((m) => m.t === 'snap');
  t('eliminado pode escolher outro país', !c.eu.nat && !c.eu.spec && !c.eu.played, JSON.stringify(c.eu));
  c.send({t: 'pick', nat: 0});
  t('assume um país de bot, protegido', !!(await until(() => c.eu.nat && c.snap.nb.some((x) => x[0] === c.eu.nat))));
  let d = jogador(id, 'Duda', '', '', true);
  await d.tem((m) => m.t === 'snap');
  d.send({t: 'pick', nat: 0});
  t('jogador novo entra no meio', !!(await until(() => d.eu.nat)));

  // versões
  t('não troca com gente jogando', (await api('/api/versions/pick?v=8.0.0', 'POST')).s === 409);
  await c.sai();
  await d.sai();
  let v = (await api('/api/versions')).j;
  t('lista só versões que salvam partidas', v.cur === '9.0.0' && v.l.length === 1 && v.l[0].v === '8.0.0' && !v.l[0].here, JSON.stringify(v));
  await until(async () => !(await api('/api/status')).j.players);
  t('troca aceita', (await api('/api/versions/pick?v=8.0.0', 'POST')).j.ok);
  await until(async () => (v = (await api('/api/versions')).j).job.done || v.job.err, 40000);
  t('versão antiga atendendo na mesma porta', v.cur === '8.0.0' && !v.job.err && (await api('/api/serverinfo')).j.version === '8.0.0', JSON.stringify(v));
  l = (await api('/api/saves')).j;
  t('vê as mesmas partidas', l.length > 1);
  t('continua a partida na versão antiga', (await api('/api/saves/load?f=' + l[0].f, 'POST')).j.ok);
  b = jogador(id, 'Beto', b.tok, '', true);
  t('joga através do repasse', !!(await b.tem((m) => m.t === 'snap')) && b.eu.nat === nat[1]);
  t(
    'sala aparece na lista',
    (await api('/api/rooms')).j.some((r) => r.id === id),
  );
  const fora2 = await new Promise((r) =>
    http.get({host: '127.0.0.1', port: PORT, path: '/api/saves', headers: {host: '26.1.2.3:' + PORT}}, (x) => {
      x.resume();
      r(x.statusCode);
    }),
  );
  t('pelo repasse, outro PC também não vê os salvos', fora2 === 404, fora2);
  t('não oferece atualização enquanto isso', !(await api('/api/update/check')).j.newer);
  await until(() => b.gt > l[0].gt + 1);
  await b.sai();
  await until(async () => !(await api('/api/status')).j.players);
  await api('/api/versions/pick?v=9.0.0', 'POST');
  await until(async () => (v = (await api('/api/versions')).j).cur === '9.0.0' && v.job.done);
  t('volta para a versão instalada', (await api('/api/serverinfo')).j.version === '9.0.0');
  t('o que foi jogado na antiga ficou salvo', (await api('/api/saves')).j[0].ver === '8.0.0');
  // no máximo 5 manuais
  await api('/api/saves/load?f=' + (await api('/api/saves')).j[0].f, 'POST');
  a = jogador(id, 'Ana', ta);
  await a.tem((m) => m.t === 'snap');
  for (let i = 0; i < 7; i++) await api('/api/saves/new?id=' + id, 'POST');
  l = (await api('/api/saves')).j;
  t('guarda os 5 últimos', l.filter((x) => !x.auto).length === 5, l.length);
  t('apagar', (await api('/api/saves/del?f=' + l[0].f, 'POST')).j.ok && !(await api('/api/saves')).j.some((x) => x.f === l[0].f));
} catch (e) {
  bad++;
  console.log('✘ FALHOU: erro no teste', e);
} finally {
  if (bad)
    try {
      console.log(
        fs
          .readFileSync(path.join(tmp, 'servidor.log'), 'utf8')
          .split('\n')
          .filter((x) => /ERROR|FATAL|falhou/.test(x))
          .slice(-12)
          .join('\n'),
      );
    } catch {}
  for (const p of kids)
    try {
      process.kill(p, 'SIGKILL');
    } catch {}
  await sleep(2600); // a versão antiga percebe e fecha sozinha
  try {
    fs.rmSync(tmp, {recursive: true, force: true, maxRetries: 5});
  } catch {}
}
console.log(bad ? `✘ ${bad} falha(s), ${ok} ok` : `✔ ${ok} verificações: salvar e continuar partida`);
process.exit(bad ? 1 : 0);
