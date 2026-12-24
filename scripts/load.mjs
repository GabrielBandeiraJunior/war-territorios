// Teste de carga: node scripts/load.mjs <url> [jogadores=1000] [segundos=60] [conexoes/s=40] [porSala=15]
// Cria salas (16 vagas cada), conecta bots por WebSocket, escolhe nação, inicia a partida e joga (envia tropas, recruta, ping).
const base = (process.argv[2] || 'http://localhost:8800').replace(/\/$/, ''),
  N = +process.argv[3] || 1000,
  DUR = +process.argv[4] || 60,
  RATE = +process.argv[5] || 40,
  PER = +process.argv[6] || 15,
  wsb = base.replace(/^http/, 'ws'),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const S = {conn: 0, fail: 0, closed: 0, codes: {}, rooms: 0, roomFail: 0, started: 0, msgs: 0, bytes: 0, snaps: 0, deltas: 0, rtt: [], connMs: [], sent: 0, picks: 0, errs: {}};
const bots = [],
  roomIds = [];
const err = (k) => (S.errs[k] = (S.errs[k] || 0) + 1);
const pct = (a, p) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor((a.length * p) / 100))] : 0);
async function mkRoom(i) {
  for (let k = 0; k < 3; k++) {
    try {
      const r = await fetch(base + '/api/rooms', {
        method: 'POST',
        headers: {'x-war': '1'},
        body: JSON.stringify({name: 'LOADTEST ' + i, style: 'pixels', bots: true, goal: 90, fog: false, botsOnly: false, diff: 'easy'}),
      });
      const j = await r.json();
      if (j.id) {
        S.rooms++;
        return j.id;
      }
      err('room:' + (j.err || r.status));
    } catch (e) {
      err('room:' + e.message);
    }
    await sleep(500);
  }
  S.roomFail++;
  return null;
}
function bot(room, slot, host) {
  const b = {room, slot, host, me: 0, nat: 0, own: [], t0: Date.now(), ping: 0, open: false, alive: true};
  const name = 'lt' + room + slot;
  b.ws = new WebSocket(`${wsb}/ws/${room}?name=${name}`);
  b.ws.onopen = () => {
    b.open = true;
    S.conn++;
    S.connMs.push(Date.now() - b.t0);
  };
  b.ws.onerror = () => {
    if (!b.open) {
      S.fail++;
      err('ws-error');
    }
  };
  b.ws.onclose = (e) => {
    b.alive = false;
    if (b.open) {
      S.closed++;
      S.codes[e.code] = (S.codes[e.code] || 0) + 1;
    }
  };
  b.ws.onmessage = (e) => {
    const d = typeof e.data === 'string' ? e.data : '';
    S.msgs++;
    S.bytes += d.length;
    let m;
    try {
      m = JSON.parse(d);
    } catch {
      return;
    }
    if (m.t === 'init') {
      b.me = m.you;
      b.tok = m.tok;
    } else if (m.t === 'pl') {
      b.phase = m.phase;
      const mine = m.players.find((p) => p.id === b.me);
      if (mine) b.nat = mine.nat || 0;
    } else if (m.t === 'snap') {
      S.snaps++;
      b.own = m.regs.filter((r) => r[1] === b.nat).map((r) => r[0]);
      b.nr = m.regs.length;
    } else if (m.t === 'd') S.deltas++;
    else if (m.t === 'pong') {
      S.rtt.push(Date.now() - b.ping);
    }
  };
  b.send = (o) => {
    if (b.ws.readyState === 1) b.ws.send(JSON.stringify(o));
  };
  return b;
}
async function drive(b) {
  // escolhe nação (tenta várias até o servidor confirmar)
  for (let k = 0; k < 40 && b.alive && !b.nat; k++) {
    b.send({t: 'pick', nat: 1 + ((b.slot * 11 + k * 3 + (b.room.charCodeAt(0) % 7)) % 150)});
    S.picks++;
    await sleep(250);
  }
}
async function main() {
  const rooms = Math.ceil(N / PER);
  console.log(`alvo: ${N} jogadores em ${rooms} salas (${PER}/sala) em ${base}, ramp ${RATE}/s, jogo ${DUR}s`);
  const t0 = Date.now();
  const per = [];
  let made = 0;
  const gap = 1000 / RATE;
  for (let r = 0; r < rooms; r++) {
    const id = await mkRoom(r);
    if (!id) continue;
    roomIds.push(id);
    const n = Math.min(PER, N - r * PER);
    for (let s = 0; s < n; s++) {
      const b = bot(id, s, s === 0);
      bots.push(b);
      made++;
      await sleep(gap);
    }
  }
  console.log(`conectados em ${((Date.now() - t0) / 1000).toFixed(1)}s: ok=${S.conn} falhas=${S.fail}`);
  await sleep(2000);
  await Promise.all(bots.map((b) => drive(b)));
  // inicia cada sala (o primeiro bot é o anfitrião)
  for (const b of bots) if (b.host) b.send({t: 'start'});
  await sleep(3000);
  for (const b of bots) if (b.host) b.send({t: 'skip'});
  S.started = bots.filter((b) => b.host && b.alive).length;
  console.log('salas iniciadas:', S.started, 'bots com nação:', bots.filter((b) => b.nat).length);
  const tp = Date.now();
  const prev = {m: 0, b: 0};
  const iv = setInterval(() => {
    const s = (Date.now() - tp) / 1000;
    console.log(
      `t=${s.toFixed(0)}s vivos=${bots.filter((b) => b.alive).length} msgs/s=${((S.msgs - prev.m) / 5).toFixed(0)} KB/s=${((S.bytes - prev.b) / 5 / 1024).toFixed(0)} snaps=${S.snaps} d=${S.deltas} rtt p50/p95/max=${pct(S.rtt, 50)}/${pct(S.rtt, 95)}/${Math.max(0, ...S.rtt)}ms`,
    );
    prev.m = S.msgs;
    prev.b = S.bytes;
    S.rtt = [];
  }, 5000);
  const end = Date.now() + DUR * 1000;
  const loops = bots.map(async (b) => {
    await sleep(Math.random() * 2000);
    while (Date.now() < end && b.alive) {
      b.ping = Date.now();
      b.send({t: 'ping'});
      const k = Math.random();
      if (b.own.length && b.nat) {
        const from = b.own[(Math.random() * b.own.length) | 0];
        if (k < 0.5) {
          b.send({t: 'send', from, to: Math.max(0, from + ((Math.random() * 7) | 0) - 3), p: 0.5});
          S.sent++;
        } else if (k < 0.8) {
          b.send({t: 'recruit', r: from, n: 10});
          S.sent++;
        }
      }
      await sleep(1000 + Math.random() * 1500);
    }
  });
  await Promise.all(loops);
  clearInterval(iv);
  const alive = bots.filter((b) => b.alive).length;
  console.log('\n=== RESUMO ===');
  console.log(`conexões ok ${S.conn}/${bots.length}, falhas ${S.fail}, fechadas durante o teste ${S.closed} (códigos ${JSON.stringify(S.codes)}), vivos no fim ${alive}`);
  console.log(`conexão: p50 ${pct(S.connMs, 50)}ms p95 ${pct(S.connMs, 95)}ms max ${Math.max(0, ...S.connMs)}ms`);
  console.log(`snaps ${S.snaps}, deltas ${S.deltas}, ações enviadas ${S.sent}, erros ${JSON.stringify(S.errs)}, salas criadas ${S.rooms} falhas ${S.roomFail}`);
  for (const b of bots)
    try {
      b.ws.close();
    } catch {}
  await sleep(2500);
  let cl = 0;
  for (const id of roomIds) {
    try {
      // logo depois de todos saírem só o anfitrião (o último a sair) encerra
      for (const b of bots.filter((x) => x.room === id).reverse()) {
        const r = await fetch(base + '/api/room/close?id=' + id + '&tok=' + (b.tok || ''), {method: 'POST', headers: {'x-war': '1'}});
        if (!r.ok) continue;
        cl++;
        break;
      }
    } catch {}
  }
  console.log(`salas encerradas: ${cl}/${roomIds.length}`);
  process.exit(0);
}
main();
