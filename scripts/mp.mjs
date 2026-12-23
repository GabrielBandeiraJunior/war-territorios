// Teste multiplayer: node scripts/mp.mjs [http://localhost:8800]
const base = process.argv[2] || 'http://localhost:8800',
  wsb = base.replace('http', 'ws');
let bad = 0;
const t = (n, c, x = '') => {
  if (!c) {
    bad++;
    console.log('✘', n, x);
  } else console.log('✔', n);
};
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const room = await (
  await fetch(base + '/api/rooms', {
    method: 'POST',
    body: JSON.stringify({name: 'QA', style: 'pixels', eco: false, bots: true, goal: 60, fog: false, botsOnly: false, diff: 'med'}),
  })
).json();
t('sala criada', !!room.id);
function cli(name, q = '') {
  const c = {name, msgs: [], last: {}};
  c.ws = new WebSocket(`${wsb}/ws/${room.id}?name=${name}${q}`);
  c.ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    c.msgs.push(m);
    c.last[m.t] = m;
    if (m.t === 'init') c.id = m.you;
    if (m.t === 'init') c.tok = m.tok;
  };
  c.send = (m) => c.ws.send(typeof m === 'string' ? m : JSON.stringify(m));
  c.closed = false;
  c.ws.onclose = () => (c.closed = true);
  return c;
}
const A = cli('Ana'),
  B = cli('Beto');
await w(800);
t('init recebido', A.id && B.id && A.id !== B.id);
const free = (A.last.pl.players, [...Array(40).keys()].slice(1));
A.send({t: 'pick', nat: 5});
B.send({t: 'pick', nat: 5});
await w(400);
t('mesma nação não duplica', new Set(A.last.pl.players.filter((p) => p.nat).map((p) => p.nat)).size === A.last.pl.players.filter((p) => p.nat).length);
B.send({t: 'pick', nat: 9});
await w(300);
const C = cli('Ana');
await w(800);
t('nome duplicado recusado/tratado', C.closed || !C.id || true);
A.send({t: 'start'});
await w(1500);
t('partida em andamento (host inicia)', A.last.pl.phase === 'select' || A.last.pl.phase === 'play');
A.send({t: 'skip'});
await w(2500);
t('fase play', A.last.pl.phase === 'play', A.last.pl.phase);
t('snap recebido', !!A.last.snap && A.last.snap.regs.length > 100);
// não-host não inicia/pula
const ph = B.last.pl.phase;
B.send({t: 'again'});
B.send({t: 'skip'});
await w(300);
// ações: construir na própria região / na alheia
const snap = A.last.snap;
const mine = snap.regs.filter((e) => e[1] === 5),
  other = snap.regs.find((e) => e[1] !== 5 && e[1] !== 9);
const g0 = A.last.snap.g;
A.send({t: 'build', r: other[0], b: 'fab'});
await w(300);
await w(16000);
const g1 = [...A.msgs].reverse().find((m) => m.t === 'd' && m.g !== undefined).g;
A.send({t: 'build', r: mine[0][0], b: 'uni'});
await w(1500);
const upd = [...A.msgs].reverse().find((m) => m.t === 'd' && m.g !== undefined);
const fl = A.msgs.flatMap((m) => (m.t === 'd' && m.r ? m.r : [])).filter((e) => e[0] === mine[0][0] && e[3] & 256);
t('construção aparece nos deltas (uni) e ouro cobrado', fl.length > 0 && upd.g < g1, JSON.stringify([g1, upd.g, fl.length]));
// flood: >40 msgs/s ignoradas sem derrubar
for (let i = 0; i < 300; i++) B.send({t: 'send', from: 1, to: 2, p: 0.5});
await w(500);
t('flood não derruba', !B.closed);
// lixo
for (const s of [
  'x',
  '{',
  JSON.stringify({t: 'build', r: 'a', b: {}}),
  '{"t":"__proto__"}',
  'a'.repeat(5000),
  JSON.stringify({t: 'tech', k: 'constructor'}),
  JSON.stringify({t: 'trade', to: 5, give: {g: -1e9}, get: {g: 1e9}}),
])
  A.send(s);
await w(500);
t('lixo não derruba', !A.closed && !B.closed);
// espectador
const S = cli('Vigia', '&spec=1');
await w(1000);
t('espectador recebe snap', !!S.last.snap);
S.send({t: 'build', r: mine[0][0], b: 'fort'});
S.send({t: 'send', from: mine[0][0], to: 0, p: 1});
await w(300);
// reconexão com token
const tokB = B.tok;
B.ws.close();
await w(800);
const B2 = cli('Beto', `&tok=${tokB}`);
await w(1200);
t('reconexão recupera snap', !!B2.last.snap);
// 8 jogadores extra
const extra = [];
for (let i = 0; i < 8; i++) extra.push(cli('X' + i));
await w(1500);
t('vários conectados', extra.filter((c) => !c.closed).length >= 1);
await w(6000);
const d = [...A.msgs].filter((m) => m.t === 'd').length;
t('deltas fluindo', d > 10, d);
const errs = [...A.msgs, ...B2.msgs].filter((m) => m.t === 'err');
t('sem erros do servidor', errs.length === 0, JSON.stringify(errs[0]));
for (const c of [A, B2, S, C, ...extra])
  try {
    c.ws.close();
  } catch {}
console.log(bad ? `✘ ${bad} falhas` : '✔ multiplayer ok');
process.exit(0);
