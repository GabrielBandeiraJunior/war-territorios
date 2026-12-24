// Servidor local do WAR (o mesmo jogo do Cloudflare, rodando neste PC). Módulos: config, log, lan, static, update, lifecycle.
import './shim.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {WebSocketServer} from 'ws';
import worker, {Room, Lobby} from '../src/index.js';
import {PORT, VERSION, STANDBY, NO_OPEN, RETRY, TAKEOVER, ROOM_ID, CSRF_HEADER, BEHIND, CONTA_URL, HOME, sea, localUrl, hostOnly, isLoop} from './config.mjs';
import {installLogger, logFile, logTail} from './log.mjs';
import {S} from './state.mjs';
import {openApp, reopenApp, appPage, gpuOn, setGpu, savePrefs} from './appwin.mjs';
import {addrs, lanStart, peerRooms} from './lan.mjs';
import {serveStatic, serveLive} from './static.mjs';
import {checkUpdate, applyUpdate} from './update.mjs';
import {
  initLifecycle,
  lget,
  legacyOwns,
  legacyRefresh,
  myRooms,
  proxyHttp,
  proxyWs,
  handoff,
  retireForNewcomer,
  replaceOld,
  schedule,
  cancelPending,
  clampDelay,
  toStandby,
  standbyHandler,
} from './lifecycle.mjs';
import {presence, initPresence} from './presence.mjs';
import * as partidas from './partidas.mjs';
import {versions, pick, drop} from './versoes.mjs';

installLogger();
if (TAKEOVER) S.legacy = {port: +TAKEOVER, ids: new Set()};
const env = S.env;

/* ---- "Durable Objects" em memória + ranking salvo em arquivo ---- */
const rankFile = path.join(HOME, 'ranking.json');
const storage = {
  async get(k) {
    try {
      return JSON.parse(fs.readFileSync(rankFile, 'utf8'))[k];
    } catch {
      return undefined;
    }
  },
  async put(k, v) {
    let o = {};
    try {
      o = JSON.parse(fs.readFileSync(rankFile, 'utf8'));
    } catch {}
    o[k] = v;
    fs.writeFileSync(rankFile, JSON.stringify(o));
  },
};
const memStorage = (onPut) => {
  const m = new Map();
  return {
    async get(k) {
      return m.get(k);
    },
    async put(k, v) {
      m.set(k, v);
      if (onPut) onPut(k, v);
    },
    async delete(k) {
      m.delete(k);
    },
  };
};
function ns(Cls, disk) {
  const inst = new Map();
  const get = (name) => {
    let o = inst.get(name);
    if (!o) {
      o = new Cls(
        {
          storage: disk ? storage : memStorage((k, v) => k === 'room' && partidas.autoSave(o, v.d)),
          waitUntil: (p) => void Promise.resolve(p).catch(() => {}),
          blockConcurrencyWhile: (fn) => Promise.resolve().then(fn),
        },
        env,
      );
      inst.set(name, o);
    }
    return o;
  };
  if (!disk) {
    // sala vazia: some depois de 2 min sem ninguém (30 min se já teve jogadores)
    setInterval(() => {
      const now = Date.now();
      for (const [k, o] of inst) {
        const idle = (o.idleSince = o.connected && o.connected() === 0 ? o.idleSince || now : 0);
        if (idle && now - idle > (o.players && o.players.size ? 30 * 60000 : 2 * 60000)) {
          try {
            o.stopTimer && o.stopTimer();
            o.reportLobby && o.reportLobby(true);
          } catch {}
          inst.delete(k);
        }
      }
    }, 30000).unref();
  }
  return {
    del: (id) => {
      const o = inst.get(id);
      if (!o || !o.cfg) return false;
      try {
        partidas.guarda(o); // fechar a sala não perde a partida: ela fica em "Continuar partida"
      } catch (e) {
        console.error(e);
      }
      try {
        o.shutdown && o.shutdown();
      } catch {}
      inst.delete(id);
      return true;
    },
    idFromName: (n) => n,
    count: () => inst.size,
    has: (id) => inst.has(id),
    ids: () => [...inst.keys()],
    raw: (id) => inst.get(id),
    drop: (id) => inst.delete(id),
    get: (id) => ({fetch: (u, init) => get(id).fetch(u instanceof Request ? u : new Request(u, init))}),
  };
}
env.ROOM = ns(Room);
env.LOBBY = ns(Lobby, true);
env.VERSION = VERSION;
env.LOCAL = true;
// as contas ficam no site; aqui só se confere o passe de quem entra (sem internet, a sala segue sem conta)
env.CONTAS = {
  idFromName: (n) => n,
  get: () => ({fetch: (_, init) => fetch(CONTA_URL + '/api/conta/passe', {...init, headers: {'content-type': 'application/json'}, signal: AbortSignal.timeout(4000)})}),
};
process.on('exit', partidas.flushAll);
env.DEVICE =
  String(os.hostname() || 'PC')
    .replace(/[^\w .-]/g, '')
    .slice(0, 24) || 'PC'; // nome do dispositivo que hospeda (aparece na lista de salas)

/* ---- respostas ---- */
const send = (res, code, obj, extra = {}) => {
  res.writeHead(code, {'content-type': 'application/json', 'cache-control': 'no-store', ...extra});
  res.end(JSON.stringify(obj));
};
async function toNode(r, res) {
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
}

// salas deste processo (e das que ainda rodam na versão anterior) para o painel de status e para o aviso ao encerrar
async function buildStatus() {
  const mine = await worker
    .fetch(new Request('http://localhost/api/rooms'), env)
    .then((r) => r.json())
    .catch(() => []);
  let old = [];
  for (const o of [S.legacy, S.front])
    if (o)
      try {
        old = [...old, ...(await (await lget(o.port, '/api/rooms?own=1')).json())];
      } catch {}
  const tag = (l, legacy) => l.map((r) => ({id: r.id, name: r.name, players: r.players | 0, max: r.max | 0, phase: r.phase, legacy}));
  const rooms = [...tag(mine, false), ...tag(old, true)];
  return {
    version: VERSION,
    pid: process.pid,
    port: PORT,
    standalone: !!sea,
    node: process.version,
    uptime: Math.round(process.uptime()),
    startedAt: S.startedAt,
    memMB: Math.round(process.memoryUsage().rss / 1048576),
    rooms,
    players: rooms.reduce((n, r) => n + r.players, 0),
    legacyRooms: S.legacy ? S.legacy.ids.size : 0,
    notice: S.notice,
    lastError: S.lastError,
    addrs: addrs(),
    logFile,
  };
}

// rotas que continuam com este programa enquanto uma versão antiga atende o jogo (janela, encerrar, atualizar, endereços)
const FRONT_OWN = /^\/(app|api\/(presence|status|log|gpu(\/.*)?|prefs|quit|restart|notice\/cancel|retire|update\/.*))$/;

// sala que ainda roda no servidor da versão anterior (após atualização)
const fechaAntiga = (id) =>
  fetch(localUrl(S.legacy.port, '/api/room/close?id=' + id), {method: 'POST', headers: {...CSRF_HEADER, 'x-war-internal': '1'}, signal: AbortSignal.timeout(5000)}).then(
    (r) => r.ok,
    () => false,
  );

// partidas salvas: só o navegador deste PC lista, salva, continua e apaga
async function saves(req, res, u, p, post) {
  if (!post) return send(res, 200, partidas.list());
  if (!hostOnly(req)) return send(res, 403, {ok: false});
  const f = u.searchParams.get('f') || '',
    id = u.searchParams.get('id') || '';
  // depois de reiniciar ou atualizar, a sala aberta continua no processo anterior: é ele que salva
  if (p === '/api/saves/new' && legacyOwns(id)) return proxyHttp(req, res, S.legacy.port);
  if (p === '/api/saves/new') {
    let ok = null;
    try {
      ok = partidas.saveNow(env.ROOM.raw(id), 'm');
    } catch (e) {
      console.error('salvar falhou:', e);
    }
    return send(res, ok ? 200 : 409, {ok: !!ok});
  }
  if (p === '/api/saves/del') return send(res, 200, {ok: partidas.remove(f)});
  if (p !== '/api/saves/load') return send(res, 404, {});
  let d;
  try {
    d = partidas.read(f);
  } catch (e) {
    console.error('abrir partida salva:', e);
    return send(res, 409, {ok: false, reason: 'arquivo'});
  }
  const rid = d.head.id,
    live = env.ROOM.raw(rid);
  if (legacyOwns(rid)) {
    // parada e vazia no processo anterior: fecha lá (ele salva antes) e continua aqui
    const l = await lget(S.legacy.port, '/api/rooms').then(
      (r) => r.json(),
      () => null, // não respondeu: não dá para saber se há gente
    );
    const la = l && l.find((x) => x.id === rid);
    if (l && (!la || (!la.players && (await fechaAntiga(rid)))) && S.legacy) S.legacy.ids.delete(rid);
  }
  if (legacyOwns(rid) || (live && live.connected() > 0)) return send(res, 409, {ok: false, reason: 'ocupada', id: rid});
  if (live) partidas.guarda(live); // a que estava parada na memória não se perde
  const r = await (await env.ROOM.get(rid).fetch('http://room/load', {method: 'POST', body: JSON.stringify(d.state)})).json();
  if (!r.ok) env.ROOM.drop(rid);
  else partidas.retomada(rid);
  return send(res, r.ok ? 200 : 409, {...r, id: rid});
}

// endereço por onde o jogador chegou, só se for mesmo o deste PC (o passe da conta é preso a ele); nunca aceita o que o navegador mandar aqui
function marca(req) {
  const h = String(req.headers.host || ''),
    m = /^(\d+(?:\.\d+){3}):(\d+)$/.exec(h),
    meu = m && +m[2] === (BEHIND ? BEHIND.port : PORT) && addrs().some((a) => a.ip === m[1]);
  req.headers['x-war-loc'] = isLoop(req) ? '1' : '0';
  req.headers['x-war-aud'] = isLoop(req) || meu ? h : '';
}

const handler = async (req, res) => {
  marca(req);
  if (S.retired) res.setHeader('connection', 'close');
  try {
    const u = new URL(req.url, 'http://x');
    const p = u.pathname;
    const post = req.method === 'POST';
    if (p === '/api/presence' && isLoop(req)) return void presence(req, res);
    if (p.startsWith('/api/versions') && isLoop(req)) {
      const v = u.searchParams.get('v') || '';
      if (!post) return send(res, 200, await versions());
      if (!hostOnly(req)) return send(res, 403, {});
      if (p.endsWith('/drop')) return send(res, 200, {ok: drop(v)});
      const st = await buildStatus();
      if (st.players) return send(res, 409, {ok: false, error: 'há jogadores numa sala aberta: saiam dela antes de trocar de versão'});
      return send(res, 200, pick(v));
    }
    if (S.front && !p.startsWith('/__war/') && !(p === '/api/serverinfo' || p === '/api/rooms' ? !post : FRONT_OWN.test(p))) return void proxyHttp(req, res, S.front.port);
    if (p === '/api/serverinfo')
      return send(res, 200, {
        local: true,
        port: PORT,
        addrs: addrs(),
        version: S.front ? S.front.v : VERSION,
        conta: CONTA_URL,
        pid: process.pid,
        old: S.retired,
        notice: S.notice,
        err: S.lastError,
        startedAt: S.startedAt,
      });
    if (p === '/__war/stop' && post && BEHIND && req.headers['x-war-internal'] === '1' && isLoop(req)) {
      send(res, 200, {ok: true});
      return void setTimeout(() => process.exit(0), 100); // o 'exit' salva as partidas
    }
    if (p.startsWith('/api/saves') && isLoop(req)) return void (await saves(req, res, u, p, post));
    if (p === '/__war/rooms' && req.headers['x-war-internal'] === '1' && isLoop(req)) return send(res, 200, myRooms());
    if (process.env.WAR_TEST === '1' && p === '/__war/handoff' && isLoop(req)) return send(res, 200, await handoff());
    if (p === '/api/status' && isLoop(req)) return send(res, 200, await buildStatus());
    if (p === '/api/log' && isLoop(req)) {
      res.writeHead(200, {'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store'});
      return void res.end(logTail(Math.min(1000, +u.searchParams.get('n') || 200)).join('\n'));
    }
    if (p === '/api/room/close' && post) {
      // só o anfitrião (navegador neste PC) fecha salas
      const id = u.searchParams.get('id') || '';
      const may = hostOnly(req) && ROOM_ID.test(id);
      let ok = may && env.ROOM.del(id);
      if (!ok && may && legacyOwns(id)) ok = await fechaAntiga(id);
      return send(res, ok ? 200 : 403, {ok: !!ok});
    }
    // janela do jogo (só no PC do anfitrião): página de entrada, opção da GPU e preferências do perfil antigo
    if (p === '/app' && isLoop(req)) {
      res.writeHead(200, {'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store'});
      return void res.end(appPage(u.searchParams.get('r') || ''));
    }
    if (p === '/api/gpu' && isLoop(req) && !post) return send(res, 200, {on: gpuOn(), can: process.platform === 'win32'});
    if (post && (p === '/api/gpu' || p === '/api/gpu/reopen' || p === '/api/prefs')) {
      if (!hostOnly(req)) return send(res, 403, {});
      if (p === '/api/gpu') setGpu(u.searchParams.get('on') !== '0');
      else if (p === '/api/prefs') {
        let b = '';
        for await (const c of req.setEncoding('utf8')) if ((b += c).length > 4e6) return send(res, 413, {});
        savePrefs(JSON.parse(b));
      } else if (!process.env.WAR_NO_OPEN) setTimeout(() => reopenApp(u.searchParams.get('r') || '').catch((e) => console.error('reabrir a janela:', e)), 300);
      return send(res, 200, {ok: true, on: gpuOn()});
    }
    if (post && p === '/api/quit') {
      if (!hostOnly(req)) return send(res, 403, {});
      const delay = clampDelay(u.searchParams.get('delay'));
      send(res, 200, {ok: true, delay});
      return void schedule('quit', delay, toStandby);
    }
    if (post && p === '/api/restart') {
      // reinicia sem fechar salas: a versão nova sobe e as salas abertas continuam neste processo até acabarem
      if (!hostOnly(req)) return send(res, 403, {});
      const delay = clampDelay(u.searchParams.get('delay'));
      send(res, 200, {ok: true, delay});
      return void schedule('restart', delay, handoff);
    }
    if (post && p === '/api/notice/cancel') {
      if (!hostOnly(req)) return send(res, 403, {});
      cancelPending();
      return send(res, 200, {ok: true});
    }
    if (post && p === '/api/retire') {
      // um servidor novo está abrindo: este sai da porta, mas as salas abertas continuam aqui até acabarem
      if (!hostOnly(req) || S.retired) return send(res, S.retired ? 409 : 403, {});
      return send(res, 200, {ok: true, port: await retireForNewcomer()}, {connection: 'close'});
    }
    if (p === '/api/update/check') {
      const d = await checkUpdate(u.searchParams.get('force') === '1' && isLoop(req));
      return send(res, 200, {...d, updating: S.updating});
    }
    if (post && p === '/api/update/apply') {
      if (!hostOnly(req)) return send(res, 403, {ok: false, error: 'só o anfitrião pode atualizar'});
      const delay = clampDelay(u.searchParams.get('delay'));
      if (delay > 0) {
        send(res, 200, {ok: true, delayed: true, delay});
        return void schedule('update', delay, applyUpdate);
      }
      const ok = await applyUpdate();
      return send(res, ok.ok ? 200 : 403, ok);
    }
    if (process.argv.includes('--live') && p === '/__live') return void serveLive(req, res);
    if (req.method === 'GET' && serveStatic(req, res)) return;
    const ck = p.match(/^\/api\/check\/([a-z0-9]{3,12})$/);
    if (ck && legacyOwns(ck[1])) return void proxyHttp(req, res, S.legacy.port);
    const chunks = [];
    let sz = 0;
    for await (const c of req) {
      sz += c.length;
      if (sz > 65536) return send(res, 413, {});
      chunks.push(c);
    }
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    if (p === '/api/rooms' && req.method === 'GET') {
      const own = u.searchParams.get('own') === '1';
      const mine = S.front
        ? await lget(S.front.port, '/api/rooms?own=1')
            .then((r) => r.json())
            .catch(() => [])
        : await worker.fetch(new Request('http://localhost/api/rooms'), env).then((r) => r.json());
      let old = [];
      if (S.legacy && !own) {
        try {
          old = await (await lget(S.legacy.port, '/api/rooms')).json();
        } catch {}
      }
      const lan = own ? [] : await peerRooms().catch(() => []); // ?own=1: só as salas deste PC (evita um servidor repassar o do outro)
      const seen = new Set();
      return send(
        res,
        200,
        [...mine, ...old, ...lan]
          .filter((r) => !seen.has(r.id) && seen.add(r.id))
          .sort((a, b) => b.players - a.players || b.t - a.t)
          .slice(0, 50),
      );
    }
    const r = new Request('http://localhost' + req.url, {method: req.method, headers: req.headers, body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body});
    await toNode(await worker.fetch(r, env), res);
  } catch (e) {
    console.error(e);
    try {
      res.writeHead(500);
      res.end('erro');
    } catch {}
  }
};

S.handler = handler;
S.server = http.createServer(STANDBY ? standbyHandler : handler);
if (!STANDBY && !BEHIND) lanStart();
// versão antiga: se quem atende os jogadores fechou, salva e fecha também
if (BEHIND)
  setInterval(() => {
    try {
      process.kill(BEHIND.pid, 0);
    } catch {
      process.exit(0);
    }
  }, 2000);
S.wss = new WebSocketServer({noServer: true});

S.onUpgrade = async (req, socket, head) => {
  marca(req);
  try {
    const wm = new URL(req.url, 'http://x').pathname.match(/^\/ws\/([a-z0-9]{3,12})$/);
    if (wm && legacyOwns(wm[1])) return void proxyWs(req, socket, head);
    if (S.front) return void proxyWs(req, socket, head, S.front.port);
    const r = new Request('http://localhost' + req.url, {headers: {...req.headers, upgrade: 'websocket'}});
    const resp = await worker.fetch(r, env);
    if (resp.status !== 101) {
      const t = await resp.text();
      socket.write(`HTTP/1.1 ${resp.status} X\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: ${Buffer.byteLength(t)}\r\nConnection: close\r\n\r\n${t}`);
      socket.destroy();
      return;
    }
    S.wss.handleUpgrade(req, socket, head, (ws) => resp.webSocket._srv.attach(ws));
  } catch (e) {
    console.error(e);
    try {
      socket.destroy();
    } catch {}
  }
};
if (!STANDBY) S.server.on('upgrade', S.onUpgrade);
initLifecycle();
initPresence();

const alreadyInUse = () => console.error(`\n  A porta ${PORT} já está em uso. Feche o outro servidor ou rode com:  WAR-Servidor.exe --port=8800\n`);
S.server.on('error', (e) => {
  const inUse = e.code === 'EADDRINUSE';
  if (inUse && (RETRY || globalThis.__replacing) && (globalThis.__retry = (globalThis.__retry || 0) + 1) < 40) return void setTimeout(() => S.server.listen(PORT, '0.0.0.0'), 500);
  if (inUse && STANDBY) return void setTimeout(() => process.exit(1), 500);
  if (inUse && !globalThis.__replacing) {
    // já há um servidor do WAR nesta porta: ele passa as salas abertas para trás e este assume
    globalThis.__replacing = true;
    replaceOld().then((ok) => {
      if (ok) return void setTimeout(() => S.server.listen(PORT, '0.0.0.0'), 400);
      if (NO_OPEN) return alreadyInUse();
      fetch(localUrl(PORT, '/api/serverinfo'))
        .then((r) => r.json())
        .then((j) => {
          if (j && j.local) {
            openApp();
            setTimeout(() => process.exit(0), 800);
          } else throw 0;
        })
        .catch(() => console.error('A porta ' + PORT + ' já está em uso.'));
    });
    return;
  }
  if (inUse) alreadyInUse();
  else console.error(e);
  setTimeout(() => process.exit(1), 8000);
});

S.server.listen(PORT, BEHIND ? '127.0.0.1' : '0.0.0.0', () => {
  if (STANDBY) {
    console.log('\n  WAR — servidor desligado. Abra http://localhost:' + PORT + ' e clique em "Ligar servidor".\n');
    if (!NO_OPEN) openApp({plain: true});
    return;
  }
  const a = addrs();
  const rad = a.filter((x) => x.kind === 'radmin');
  const lan = a.filter((x) => x.kind !== 'radmin');
  console.log('\n  ============  WAR — SERVIDOR LOCAL  ============\n');
  console.log('  Você (anfitrião) abre:     http://localhost:' + PORT);
  if (rad.length) for (const x of rad) console.log(`\n  AMIGOS PELO RADMIN VPN:    IP ${x.ip}   Porta ${PORT}\n                             link: http://${x.ip}:${PORT}`);
  else console.log('\n  (Radmin VPN não detectado: abra o Radmin, entre na rede e reinicie este programa)');
  for (const x of lan) console.log(`  Mesma rede (Wi-Fi/cabo):   http://${x.ip}:${PORT}`);
  console.log('\n  Se o Windows perguntar sobre o Firewall, clique em PERMITIR (redes privadas e públicas).');
  console.log('  Para encerrar, feche esta janela. As partidas ficam salvas em "Continuar partida".\n');
  if (!NO_OPEN) openApp();
});
