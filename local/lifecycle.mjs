// Ciclo de vida do servidor: passar a porta para uma versão nova sem derrubar salas (retire/handoff/legacy),
// encerrar sem sumir (standby + "Religar"), reiniciar com aviso aos jogadores e cancelar.
//
// Versão antiga aposentada: continua viva só para as salas que já existem (mesmas regras, mesmos jogadores conectados).
// A nova assume a porta, serve o site e encaminha para a antiga tudo o que for de sala antiga. Quando a última sala
// antiga acaba, a antiga se encerra sozinha.
import http from 'node:http';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {presence, dropPresence} from './presence.mjs';
import {PORT, FIRST_RUN, VERSION, EXE_DIR, relaunch, selfArgs, localUrl, INTERNAL_HEADER, CSRF_HEADER, hostOnly, isLoop} from './config.mjs';
import {S} from './state.mjs';
import {lastErrorLine} from './log.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RETIRED_TICK_MS = 5000;
const SAFETY_NET_MS = 45000; // se o servidor novo não assumiu a porta nesse tempo, o que saiu volta a atender

/* ---------- salas que ainda rodam no servidor da versão anterior ---------- */
export const lget = (port, path) => fetch(localUrl(port, path), {headers: INTERNAL_HEADER, signal: AbortSignal.timeout(4000)});

export async function legacyRefresh() {
  if (S.front)
    S.front.ids = await lget(S.front.port, '/__war/rooms')
      .then(
        (r) => r.json(),
        () => S.front && S.front.ids,
      )
      .catch(() => []); // salas na versão escolhida
  if (!S.legacy) return;
  try {
    const r = await lget(S.legacy.port, '/__war/rooms');
    if (!r.ok) throw 0;
    // a lista do processo antigo pode estar atrasada: sala que já roda aqui é daqui
    S.legacy.ids = new Set((await r.json()).filter((id) => !(S.env.ROOM.raw(id) || {}).cfg));
    S.legacy.fail = 0;
  } catch {
    if ((S.legacy.fail = (S.legacy.fail || 0) + 1) >= 3) S.legacy = null;
  }
}
export const legacyOwns = (id) => !!S.legacy && S.legacy.ids.has(id) && !S.env.ROOM.has(id);
export const myRooms = () => [...S.env.ROOM.ids(), ...(S.legacy ? [...S.legacy.ids] : []), ...((S.front && S.front.ids) || [])];

// repassa um pedido a outro processo deste PC. O endereço original (Host) segue junto, e quem veio de outro PC vai marcado
const deOnde = (req) => ({'x-war-from': isLoop(req) ? 'loop' : 'rede'});
export function proxyHttp(req, res, port) {
  const up = http.request({host: '127.0.0.1', port, method: req.method, path: req.url, headers: {...req.headers, ...deOnde(req)}}, (r) => {
    res.writeHead(r.statusCode, r.headers);
    r.pipe(res);
  });
  up.on('error', () => {
    if (!res.headersSent) res.writeHead(502);
    res.end();
  });
  res.on('close', () => up.destroy());
  req.pipe(up);
}

export function proxyWs(req, socket, head, port = S.legacy.port) {
  S.pipes++;
  let done = false;
  let up = null;
  const fin = () => {
    if (!done) {
      done = true;
      S.pipes--;
    }
    try {
      socket.destroy();
    } catch {}
    try {
      up.destroy();
    } catch {}
  };
  up = net.connect(port, '127.0.0.1', () => {
    up.write(
      req.method +
        ' ' +
        req.url +
        ' HTTP/1.1\r\n' +
        Object.entries({...req.headers, ...deOnde(req)})
          .map(([k, v]) => k + ': ' + v)
          .join('\r\n') +
        '\r\n\r\n',
    );
    if (head && head.length) up.write(head);
    socket.pipe(up);
    up.pipe(socket);
  });
  up.on('error', fin);
  socket.on('error', fin);
  up.on('close', fin);
  socket.on('close', fin);
}

export function initLifecycle() {
  let lost = 0; // desde quando a porta pública está sem servidor (quem assumiu já fechou)
  // versão antiga aposentada: encerra quando não resta sala, jogador nem sala ainda mais antiga atrás dela
  setInterval(async () => {
    await legacyRefresh();
    if (S.retired) {
      const up = await fetch(localUrl(PORT, '/api/serverinfo'), {signal: AbortSignal.timeout(1500)}).then(
        () => true,
        () => false,
      );
      lost = up ? 0 : lost || Date.now();
      if (lost && Date.now() - lost > 45000) process.exit(0);
    }
    if (S.retired && !S.env.ROOM.count() && !S.pipes && !(S.legacy && S.legacy.ids.size) && !(S.front && S.front.ids && S.front.ids.length) && !S.wss.clients.size) process.exit(0);
  }, RETIRED_TICK_MS).unref();
  if (S.legacy) legacyRefresh();
}

/* ---------- passar a porta adiante ---------- */
// esta instância deixa a porta pública e fica só com as salas que já existem (numa porta interna, só deste PC)
export async function retire() {
  await legacyRefresh(); // a lista de salas precisa estar em dia antes de passar a porta
  const inner = http.createServer(S.handler);
  inner.on('upgrade', S.onUpgrade);
  await new Promise((ok, no) => {
    inner.once('error', no);
    inner.listen(0, '127.0.0.1', ok);
  });
  const ip = inner.address().port;
  S.server.close();
  S.retired = true;
  dropPresence();
  S.server.closeIdleConnections();
  return {ip, inner};
}

export function spawnSelf(extra) {
  const [cmd, args] = relaunch(selfArgs(extra));
  const ch = spawn(cmd, args, {detached: true, stdio: 'ignore', windowsHide: true, cwd: EXE_DIR});
  ch.unref();
  return ch;
}

// põe esta instância em modo "só salas antigas" e sobe a nova no lugar
export async function handoff() {
  const {ip, inner} = await retire();
  const ch = spawnSelf(['--no-open', '--retry', '--takeover=' + ip]);
  let dead = false;
  ch.on('exit', () => {
    dead = true;
  });
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    try {
      const j = await (await fetch(localUrl(PORT, '/api/serverinfo'), {signal: AbortSignal.timeout(1500)})).json();
      if (j && j.pid && j.pid !== process.pid) return {ok: true, port: ip};
    } catch {}
    if (dead) break;
  }
  // rede de segurança: se a nova não subir, esta volta a atender a porta
  S.retired = false;
  inner.close();
  await new Promise((r) => S.server.listen(PORT, '0.0.0.0', r));
  return {ok: false, error: 'a nova versão não iniciou'};
}

// um servidor novo está abrindo: este sai da porta, mas as salas abertas continuam aqui até acabarem
export async function retireForNewcomer() {
  const {ip, inner} = await retire();
  setTimeout(async () => {
    if (!S.retired) return;
    try {
      const j = await (await fetch(localUrl(PORT, '/api/serverinfo'), {signal: AbortSignal.timeout(2000)})).json();
      if (j && j.pid && j.pid !== process.pid && !j.old) return;
    } catch {}
    S.retired = false;
    try {
      inner.close();
    } catch {}
    S.server.listen(PORT, '0.0.0.0');
  }, SAFETY_NET_MS);
  return ip;
}

// true = o servidor anterior saiu da porta (e, se tinha salas, elas continuam nele)
export async function replaceOld() {
  try {
    const j = await (await fetch(localUrl(PORT, '/api/serverinfo'), {signal: AbortSignal.timeout(2500)})).json();
    if (!j || !j.local || j.pid === process.pid) return false;
    if (j.standby) {
      await fetch(localUrl(PORT, '/api/quit'), {method: 'POST', headers: CSRF_HEADER, signal: AbortSignal.timeout(3000)});
      return true;
    }
    if (j.old) return false;
    const d = await (await fetch(localUrl(PORT, '/api/retire'), {method: 'POST', headers: CSRF_HEADER, signal: AbortSignal.timeout(8000)})).json();
    if (!d || !d.ok) return false;
    S.legacy = {port: d.port, ids: new Set()};
    legacyRefresh();
    return true;
  } catch {
    return false;
  }
}

/* ---------- aviso aos jogadores antes de reiniciar / atualizar / encerrar ---------- */
export function cancelPending() {
  if (S.pending) clearTimeout(S.pending);
  S.pending = null;
  S.notice = null;
}
// delaySec > 0: os jogadores veem o aviso em /api/serverinfo (campo notice) e a ação roda depois, a menos que seja cancelada
export function schedule(kind, delaySec, action) {
  cancelPending();
  S.lastError = '';
  const at = Date.now();
  S.notice = {kind, at, eta: at + delaySec * 1000};
  S.pending = setTimeout(
    async () => {
      S.pending = null;
      try {
        const r = await action();
        if (r && r.ok === false) throw new Error(r.error || 'falhou');
      } catch (e) {
        S.lastError = String((e && e.message) || e);
        S.notice = null;
        console.error('ação "' + kind + '" falhou:', e);
      }
    },
    Math.max(0, delaySec) * 1000,
  );
}
export const clampDelay = (v) => Math.min(120, Math.max(0, Math.floor(+v || 0)));

/* ---------- encerrar sem sumir ----------
   Ao "Encerrar servidor" as partidas acabam, mas fica um processo mínimo (--standby) na mesma porta mostrando a página
   "Servidor encerrado" com o botão "Religar servidor", que sobe o servidor de verdade de novo. */
export function toStandby() {
  try {
    spawnSelf(['--standby', '--no-open', '--retry']);
  } catch (e) {
    console.error(e);
  }
  try {
    S.server.close();
  } catch {}
  try {
    S.server.closeAllConnections();
  } catch {}
  try {
    for (const c of S.wss.clients) c.terminate();
  } catch {}
  setTimeout(() => process.exit(0), 300);
}

const standbyHtml = () => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>WAR — servidor local</title>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b1118;color:#fff;font:16px system-ui;text-align:center">
<div><h1 style="margin:0 0 8px">WAR</h1><p id="m" style="opacity:.8;margin:0 0 22px;max-width:440px">${FIRST_RUN ? 'O servidor do WAR está desligado. Ligue quando quiser criar salas ou jogar com amigos (ele escolhe uma porta livre sozinho).' : 'Servidor encerrado. As partidas ficaram salvas: continue pelo menu quando ligar de novo.'}</p>
<button id="b" style="padding:12px 26px;font-size:17px;font-weight:800;border:0;border-radius:999px;background:linear-gradient(180deg,#7dffb0,#2fd66f);color:#05230f;cursor:pointer">⏻ ${FIRST_RUN ? 'Ligar servidor' : 'Religar servidor'}</button>
<button id="x" style="padding:12px 18px;font-size:14px;border:1px solid #3a4a5c;border-radius:999px;background:none;color:#9db4cd;cursor:pointer">Fechar de vez</button></div>
<script>
  new EventSource('/api/presence');
const $=i=>document.getElementById(i),m=$("m");
$("b").onclick=async()=>{
  $("b").disabled=true;m.textContent="Ligando o servidor…";
  try{await fetch("/api/start",{method:"POST",headers:{"x-war":"1"}})}catch(e){}
  let n=0;
  const t=setInterval(()=>{
    n++;
    fetch("/api/serverinfo",{cache:"no-store"}).then(r=>r.json()).then(j=>{
      if(j&&!j.standby){clearInterval(t);location.replace("/")}
      else if(j&&j.err){clearInterval(t);m.textContent="Não consegui ligar: "+j.err;$("b").disabled=false}
    }).catch(()=>{});
    if(n>60){clearInterval(t);m.textContent="Não consegui ligar. Abra o WAR-Servidor de novo.";$("b").disabled=false}
  },500);
};
$("x").onclick=()=>{fetch("/api/quit",{method:"POST",headers:{"x-war":"1"}}).catch(()=>{});document.body.textContent="Pode fechar esta janela."};
</script>`;

let startErr = '';
let starting = false;
const json = (res, code, obj) => {
  res.writeHead(code, {'content-type': 'application/json', 'cache-control': 'no-store'});
  res.end(JSON.stringify(obj));
};

export const standbyHandler = (req, res) => {
  try {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/api/presence' && isLoop(req)) return void presence(req, res);
    if (u.pathname === '/api/serverinfo') return json(res, 200, {local: true, standby: true, port: PORT, version: VERSION, pid: process.pid, err: startErr, starting});
    if (req.method === 'POST' && (u.pathname === '/api/start' || u.pathname === '/api/quit')) {
      if (!hostOnly(req)) return json(res, 403, {});
      json(res, 200, {ok: true});
      if (u.pathname === '/api/quit') return void setTimeout(() => process.exit(0), 200);
      if (!starting) startFromStandby();
      return;
    }
    res.writeHead(200, {'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store'});
    res.end(standbyHtml());
  } catch {
    try {
      res.writeHead(500);
      res.end();
    } catch {}
  }
};

async function startFromStandby() {
  starting = true;
  startErr = '';
  let ch = null;
  let dead = false;
  try {
    ch = spawnSelf(['--no-open', '--retry']);
    ch.on('exit', () => {
      dead = true;
    });
    ch.on('error', (e) => {
      dead = true;
      startErr = String((e && e.message) || e);
    });
  } catch (e) {
    dead = true;
    startErr = String((e && e.message) || e);
  }
  try {
    S.server.close();
  } catch {}
  try {
    S.server.closeAllConnections();
  } catch {}
  for (let i = 0; i < 50 && !dead; i++) {
    await sleep(500);
    try {
      const j = await (await fetch(localUrl(PORT, '/api/serverinfo'), {signal: AbortSignal.timeout(1500)})).json();
      if (j && !j.standby && j.pid !== process.pid) process.exit(0);
    } catch {}
  }
  // não subiu: mostra o motivo e volta a atender esta página, para tentar de novo
  try {
    if (ch && !dead) ch.kill();
  } catch {}
  const why = lastErrorLine();
  startErr = (startErr || 'O servidor não iniciou') + (why ? ' — ' + why : '');
  starting = false;
  S.server.listen(PORT, '0.0.0.0');
}
