// Ajuda dos testes de salvamento: compila o servidor numa pasta temporária, sobe processos reais e cria jogadores.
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
  const r = await fetch(url(p), {method, body, headers: {'x-war': '1'}, signal: AbortSignal.timeout(60000)});
  return {s: r.status, j: await r.json().catch(() => null)};
};
// versões de mentira: o "download" é um arquivo qualquer e quem roda é este mesmo servidor com outro número
export const github = {limite: false}; // simula o GitHub recusando por excesso de consultas
const feed = http.createServer((q, r) => {
  if (q.url === '/.atom')
    return void r.end(
      '<feed><entry><link href="https://github.com/x/y/releases/tag/v7.0.0"/>&lt;p&gt;Partidas salvas: formato 1&lt;/p&gt;</entry><entry><link href="https://github.com/x/y/releases/tag/v1.0.0"/>antiga</entry></feed>',
    );
  if (github.limite && !q.url.startsWith('/exe')) {
    r.statusCode = 403;
    return void r.end('{}');
  }
  if (q.url.startsWith('/exe')) return r.end('conteudo');
  const v = (n, nota) => ({tag_name: 'v' + n, body: nota, assets: [{name: 'WAR-Servidor.exe', size: 8, browser_download_url: `http://127.0.0.1:${feed.address().port}/exe`}]});
  r.end(JSON.stringify([v('8.0.0', 'x\n\nPartidas salvas: formato 1\n'), v('7.0.0', 'antiga, sem salvamento')]));
});
await new Promise((r) => feed.listen(0, '127.0.0.1', r));
const env = {
  ...process.env,
  WAR_NO_OPEN: '1',
  WAR_UPDATE_FEED: 'http://127.0.0.1:1/', // o GitHub limita as consultas por hora: teste não consulta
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
export async function compila() {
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
}
export async function limpa(bad) {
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
  feed.close();
  // processos que o próprio servidor abriu (reinício) dizem o pid em /api/serverinfo
  await api('/api/serverinfo')
    .then((r) => kids.add(r.j.pid))
    .catch(() => {});
  for (const p of kids)
    try {
      process.kill(p, 'SIGKILL');
    } catch {}
  await sleep(2600); // a versão antiga percebe e fecha sozinha
  try {
    fs.rmSync(tmp, {recursive: true, force: true, maxRetries: 5});
  } catch {}
}
export {PORT, api, bundle, env, fs, http, jogador, kids, kill, path, sleep, start, tmp, until, url};
