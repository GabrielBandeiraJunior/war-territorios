const B = '127.0.0.1:8811';
let ok = 0,
  bad = 0;
const T = (n, c) => {
  c ? ok++ : bad++;
  console.log(c ? 'ok  ' : 'FAIL', n);
};
const sleep = (t) => new Promise((r) => setTimeout(r, t));
const {id} = await (await fetch(`http://${B}/api/rooms`, {method: 'POST', body: JSON.stringify({name: 'x', bots: true, goal: 40})})).json();
const conn = (name, q = '') =>
  new Promise((res) => {
    const ws = new WebSocket(`ws://${B}/ws/${id}?name=${name}${q}`);
    const o = {ws, msgs: [], ok: false};
    ws.onopen = () => {
      o.ok = true;
    };
    ws.onmessage = (e) => o.msgs.push(JSON.parse(e.data));
    ws.onerror = () => res(o);
    setTimeout(() => res(o), 1200);
  });
const a = await conn('Ana');
await sleep(500);
T(
  'conectou e recebeu init',
  a.msgs.some((m) => m.t === 'init'),
);
T(
  'recebeu pl',
  a.msgs.some((m) => m.t === 'pl' && m.players.length === 1),
);
const dup = await conn('ana');
T('nome repetido recusado', !dup.ok || !dup.msgs.some((m) => m.t === 'init'));
const cty = await conn('Brasil');
T('nome de país recusado', !cty.msgs.some((m) => m.t === 'init'));
const chk = await (await fetch(`http://${B}/api/check/${id}?name=Brasil`)).json();
T('/api/check pais', chk.ok === false && chk.reason === 'pais');
const b = await conn('Bia');
await sleep(300);
const nat = a.msgs.find((m) => m.t === 'init');
a.ws.send(JSON.stringify({t: 'pick', nat: 10}));
b.ws.send(JSON.stringify({t: 'pick', nat: 11}));
await sleep(300);
a.ws.send(JSON.stringify({t: 'start'}));
await sleep(500);
a.ws.send(JSON.stringify({t: 'skip'}));
await sleep(1500);
T(
  'partida iniciou (go)',
  a.msgs.some((m) => m.t === 'go'),
);
T(
  'snapshot recebido',
  a.msgs.some((m) => m.t === 'snap' && m.regs.length > 1000),
);
await sleep(2500);
T('deltas chegando', a.msgs.filter((m) => m.t === 'd').length > 3);
const snap = a.msgs.find((m) => m.t === 'snap');
const mine = snap.regs.find((r) => r[1] === 10 && r[2] > 0);
a.ws.send(JSON.stringify({t: 'build', r: mine[0], b: 'fort'}));
const rk = await (await fetch(`http://${B}/api/ranking`)).json();
T('ranking responde', Array.isArray(rk));
const info = await (await fetch(`http://${B}/api/serverinfo`)).json();
T('serverinfo', info.local && info.port === 8811);
b.ws.close();
await sleep(300);
T('jogador B saiu sem derrubar servidor', (await fetch(`http://${B}/api/rooms`)).ok);
console.log(ok, 'ok', bad, 'falhas');
process.exit(bad ? 1 : 0);
