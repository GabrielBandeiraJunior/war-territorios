// "Versão do jogo": baixa uma versão antiga do GitHub e joga nela, para uma atualização não estragar a partida salva.
// Este programa continua dono da porta (firewall, janela e endereço dos amigos não mudam) e repassa tudo para a versão escolhida,
// que roda escondida numa porta interna deste PC e usa a mesma pasta de partidas.
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {pipeline} from 'node:stream/promises';
import {Readable, Transform} from 'node:stream';
import {HOME, PORT, REPO, SEMVER, VERSION, sea, localUrl, INTERNAL_HEADER} from './config.mjs';
import {S} from './state.mjs';

const DIR = path.join(HOME, 'versoes');
const CACHE = path.join(DIR, 'lista.json');
const TEST = process.env.WAR_VERSIONS_TEST ? JSON.parse(process.env.WAR_VERSIONS_TEST) : null; // só para o teste: {feed, cmd}
const MARK = /Partidas salvas: formato 1\b/; // o release.mjs escreve isto nas notas de toda versão que sabe continuar partidas
const file = (v) => path.join(DIR, 'WAR-' + v + '.exe');
const has = (v) => fs.existsSync(file(v));
const cmp = (a, b) => {
  const x = a.split('.').map(Number),
    y = b.split('.').map(Number);
  return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
};
export const canPick = () => !!(sea || TEST);

// a consulta normal tem limite de 60 por hora por rede; o resumo público (as 10 versões mais novas) não tem
async function resumo() {
  const r = await fetch(TEST ? TEST.feed + '.atom' : 'https://github.com/' + REPO + '/releases.atom', {headers: {'user-agent': 'WAR-Servidor'}, signal: AbortSignal.timeout(8000)});
  if (!r.ok) throw new Error('o GitHub respondeu com erro ' + r.status);
  const l = [];
  for (const e of (await r.text()).split('<entry>').slice(1)) {
    const v = (/\/releases\/tag\/v(\d+\.\d+\.\d+)"/.exec(e) || [])[1];
    if (v && MARK.test(e)) l.push({v, url: 'https://github.com/' + REPO + '/releases/download/v' + v + '/WAR-Servidor.exe', size: 0, digest: ''});
  }
  return l;
}

let cache = {at: 0, l: null, err: ''}; // err: por que a última busca falhou
async function feed() {
  if (Date.now() - cache.at < 10 * 60000) return cache.l || [];
  try {
    const l = [];
    for (let p = 1; p <= 5; p++) {
      const r = await fetch((TEST ? TEST.feed : 'https://api.github.com/repos/' + REPO + '/releases') + '?per_page=100&page=' + p, {
        headers: {'user-agent': 'WAR-Servidor', accept: 'application/vnd.github+json'},
        signal: AbortSignal.timeout(8000),
      });
      if (r.status === 403 || r.status === 429) throw new Error('o GitHub limitou as consultas desta rede; tente daqui a alguns minutos');
      if (!r.ok) throw new Error('o GitHub respondeu com erro ' + r.status);
      const j = await r.json();
      const ok = j.filter((x) => !x.draft && MARK.test(x.body || ''));
      for (const x of ok) {
        const v = String(x.tag_name).replace(/^v/, ''),
          a = (x.assets || []).find((y) => y.name === 'WAR-Servidor.exe');
        if (SEMVER.test(v) && a) l.push({v, url: a.browser_download_url, size: a.size, digest: a.digest || ''});
      }
      if (j.length < 100 || !ok.length) break; // as anteriores ainda não salvavam partidas
    }
    cache = {at: Date.now(), l, err: ''};
    fs.mkdirSync(DIR, {recursive: true});
    fs.writeFileSync(CACHE, JSON.stringify(l));
  } catch (e) {
    // usa a última lista, completada pelo resumo, e as que já foram baixadas; tenta de novo em 1 min
    let l = cache.l;
    try {
      l = l || JSON.parse(fs.readFileSync(CACHE, 'utf8'));
    } catch {}
    const novas = await resumo().catch(() => []);
    if (novas.length) {
      const ja = l || [];
      cache = {at: Date.now(), l: [...novas.filter((x) => !ja.some((y) => y.v === x.v)), ...ja], err: ''};
      return cache.l;
    }
    cache = {at: Date.now() - 9 * 60000, l, err: /GitHub/.test(e.message) ? e.message : 'sem internet para buscar as versões'};
  }
  return cache.l || [];
}

let job = null; // {v, pct, err}
export async function versions() {
  const m = new Map();
  if (canPick()) for (const x of await feed()) if (x.v !== VERSION) m.set(x.v, {v: x.v, mb: Math.round(x.size / 1048576), here: has(x.v)});
  try {
    for (const f of fs.readdirSync(DIR)) {
      const q = /^WAR-(\d+\.\d+\.\d+)\.exe$/.exec(f);
      if (q && canPick() && q[1] !== VERSION && !m.has(q[1])) m.set(q[1], {v: q[1], mb: Math.round(fs.statSync(path.join(DIR, f)).size / 1048576), here: true});
    }
  } catch {}
  return {base: VERSION, cur: S.front ? S.front.v : VERSION, can: canPick(), err: cache.err, job, l: [...m.values()].sort((a, b) => cmp(a.v, b.v))};
}

async function download(v) {
  const x = (await feed()).find((y) => y.v === v);
  if (!x) throw new Error(cache.err || 'versão não encontrada');
  if (!TEST && !String(x.url).startsWith('https://github.com/' + REPO + '/releases/download/')) throw new Error('origem inválida');
  fs.mkdirSync(DIR, {recursive: true});
  const tmp = file(v) + '.tmp',
    h = crypto.createHash('sha256');
  let n = 0;
  try {
    const r = await fetch(x.url, {headers: {'user-agent': 'WAR-Servidor'}});
    if (!r.ok || !r.body) throw new Error('download falhou (' + r.status + ')');
    const size = x.size || +r.headers.get('content-length') || 0;
    const conta = new Transform({
      transform(c, _, cb) {
        h.update(c);
        n += c.length;
        job.pct = Math.min(99, Math.round((n / (size || n * 2)) * 100));
        cb(null, c);
      },
    });
    await pipeline(Readable.fromWeb(r.body), conta, fs.createWriteStream(tmp));
    if (size ? n !== size : n < 1e6 && !TEST) throw new Error('arquivo incompleto');
    if (/^sha256:/.test(x.digest) && h.digest('hex') !== x.digest.slice(7)) throw new Error('verificação falhou');
    fs.renameSync(tmp, file(v));
  } catch (e) {
    fs.rmSync(tmp, {force: true});
    throw e;
  }
}

const free = () =>
  new Promise((ok, no) => {
    const s = net.createServer().on('error', no);
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => ok(p));
    });
  });

async function launch(v) {
  const port = await free(),
    [cmd, args] = TEST ? [TEST.cmd[0], TEST.cmd.slice(1)] : [file(v), []];
  const ch = spawn(cmd, [...args, '--no-open', '--port=' + port], {
    stdio: 'ignore',
    windowsHide: true,
    cwd: HOME,
    env: {...process.env, WAR_NO_OPEN: '1', WAR_HOME: HOME, WAR_BEHIND: process.pid + ':' + PORT, ...(TEST ? {WAR_FAKE_VERSION: v} : {})},
  });
  let dead = false;
  ch.on('error', () => (dead = true));
  ch.on('exit', () => {
    dead = true;
    if (S.front && S.front.ch === ch) S.front = null; // a versão antiga caiu: volta a atender com a atual (a partida está salva)
  });
  for (let i = 0; i < 60 && !dead; i++) {
    await new Promise((r) => setTimeout(r, 500));
    try {
      const j = await (await fetch(localUrl(port, '/api/serverinfo'), {signal: AbortSignal.timeout(1500)})).json();
      if (j && j.local) return {v, port, ch};
    } catch {}
  }
  ch.kill();
  throw new Error('a versão ' + v + ' não abriu neste PC');
}
async function stop() {
  const f = S.front;
  S.front = null;
  if (!f) return;
  const gone = new Promise((r) => f.ch.once('exit', r));
  await fetch(localUrl(f.port, '/__war/stop'), {method: 'POST', headers: INTERNAL_HEADER, signal: AbortSignal.timeout(4000)}).catch(() => {});
  await Promise.race([gone, new Promise((r) => setTimeout(r, 4000))]);
  if (f.ch.exitCode === null) f.ch.kill();
}

// troca a versão em uso; responde logo e o andamento sai em versions().job
export function pick(v) {
  if (job && !job.done && !job.err) return {ok: false, error: 'já há uma troca de versão em andamento'};
  if (v !== VERSION && (!SEMVER.test(v) || !canPick())) return {ok: false, error: 'esta versão não pode ser aberta aqui'};
  job = {v, pct: 0};
  const J = job;
  (async () => {
    if (v !== VERSION && !has(v)) await download(v);
    J.pct = 100;
    if ((S.front ? S.front.v : VERSION) === v) return;
    await stop();
    if (v !== VERSION) S.front = await launch(v);
  })().then(
    () => (J.done = true),
    (e) => {
      console.error('trocar de versão falhou:', e);
      J.err = String((e && e.message) || e);
    },
  );
  return {ok: true};
}
export function drop(v) {
  if (!SEMVER.test(v) || (S.front && S.front.v === v)) return false;
  try {
    fs.rmSync(file(v), {force: true});
    return true;
  } catch {
    return false;
  }
}
