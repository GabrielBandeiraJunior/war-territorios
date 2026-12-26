// Servidor local sob abuso (processo real): endereços malucos, corpos enormes, mensagens quebradas, enxurrada, salas demais e conexões que caem.
//   node scripts/abuso.mjs
// No fim ele tem de continuar respondendo, com uma partida normal funcionando.
import net from 'node:net';
import {startServer} from './srv.mjs';
const srv = await startServer(),
  U = srv.url.replace(/\/$/, ''),
  W = U.replace('http', 'ws'),
  dorme = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0,
  bad = 0;
const t = (n, c, x) => {
  if (c) ok++;
  else {
    bad++;
    console.log('✘ FALHOU: ' + n, x === undefined ? '' : JSON.stringify(x));
  }
};
const st = async (p, o) => {
  try {
    const r = await fetch(U + p, {signal: AbortSignal.timeout(8000), ...o});
    return {s: r.status, x: await r.text()};
  } catch (e) {
    return {s: 0, x: String(e.cause?.code || e.name)};
  }
};
// pedido cru, sem o fetch arrumar o endereço
const cru = (txt) =>
  new Promise((r) => {
    let b = '';
    const s = net.connect(srv.port, '127.0.0.1', () => s.write(txt));
    s.on('data', (d) => (b += d));
    s.on('error', () => r(b));
    s.on('close', () => r(b));
    setTimeout(() => (s.destroy(), r(b)), 1500);
  });
const vivo = async (n) => t('servidor responde depois de: ' + n, (await st('/')).s === 200);
const nova = async (c = {}) => {
  const r = await st('/api/rooms', {method: 'POST', headers: {'x-war': '1'}, body: JSON.stringify({name: 'Abuso', bots: true, goal: 80, ...c})});
  if (r.s === 200) return JSON.parse(r.x);
  t('criar sala não dá erro interno: ' + JSON.stringify(c).slice(0, 40), r.s < 500, r);
  return {};
};
const entra = (id, name = 'A') =>
  new Promise((ok_) => {
    const w = new WebSocket(`${W}/ws/${id}?name=${encodeURIComponent(name)}`),
      p = {w, m: [], fim: 0};
    w.onmessage = (e) => typeof e.data === 'string' && p.m.push(JSON.parse(e.data));
    w.onopen = () => setTimeout(() => ok_(p), 150);
    w.onerror = () => ok_(p);
    w.onclose = (e) => (p.fim = e.code || 1);
  });

/* arquivos de fora da pasta do jogo */
for (const p of [
  '/../package.json',
  '/..%2f..%2fpackage.json',
  '/%2e%2e/%2e%2e/local/server.mjs',
  '/..\\..\\package.json',
  '/%5c..%5c..%5cpackage.json',
  '/C:/Windows/win.ini',
  '//etc/passwd',
  '/partidas/x.json',
  '/%00',
  '/%',
  '/%E0%A4%A',
]) {
  const r = await cru(`GET ${p} HTTP/1.1\r\nHost: 127.0.0.1:${srv.port}\r\nConnection: close\r\n\r\n`);
  t('não entrega arquivo de fora: ' + p, !/"dependencies"|\[fonts\]|createServer|root:/.test(r) && !/^HTTP\/1.1 5/.test(r), r.slice(0, 80));
}
await vivo('endereços malucos');
/* corpos e métodos */
for (const [n, b] of [
  ['vazio', ''],
  ['quebrado', '{'],
  ['lista', '[]'],
  ['nulo', 'null'],
  ['número', '7'],
  ['enorme', 'x'.repeat(3e6)],
  ['fundo', '['.repeat(4000)],
]) {
  const r = await st('/api/rooms', {method: 'POST', headers: {'x-war': '1'}, body: b});
  t('criar sala com corpo ' + n + ' não dá erro interno', r.s < 500, r);
}
for (const m of ['PUT', 'DELETE', 'PATCH', 'OPTIONS', 'HEAD']) t('método ' + m + ' não dá erro interno', (await st('/api/rooms', {method: m})).s < 500);
for (const p of [
  '/api/saves/load?f=../../x',
  '/api/saves/del?f=..%2f..%2fpackage.json',
  '/api/saves/new?id=zzz',
  '/api/saves/load',
  '/api/check/zzzzz',
  '/api/room/close?id=abc',
  '/api/conta/entrar',
  '/api/nada',
])
  for (const m of ['GET', 'POST']) {
    const r = await st(p, {method: m, headers: {'x-war': '1'}});
    t(`${m} ${p} não dá erro interno`, r.s && r.s < 500, r);
  }
t('nome de sala com código não quebra', (await nova({name: '<img src=x onerror=1>'})).id);
const loucas = [
  {goal: 'x'},
  {goal: -5},
  {goal: 1e99},
  {sc: '__proto__'},
  {sc: 'constructor'},
  {vel: 999},
  {tl: -1},
  {diff: 7},
  {name: {a: 1}},
  {name: '😀'.repeat(200)},
  {sandbox: 1, tutorial: 1, botsOnly: 1},
];
for (const c of loucas) {
  const {id} = await nova(c),
    p = id && (await entra(id));
  t('sala com opção estranha abre: ' + JSON.stringify(c).slice(0, 40), p && p.m.length > 0);
  p?.w.close();
}
await vivo('corpos e opções estranhas');
/* mensagens pelo WebSocket */
const {id} = await nova(),
  A = await entra(id, 'Ana'),
  B = await entra(id, '<b>x</b>'.repeat(20));
for (const x of [
  '',
  '{',
  'null',
  '[]',
  '1',
  '"x"',
  '{"t":null}',
  '{"t":{}}',
  '{"t":"__proto__"}',
  '{"t":"constructor"}',
  '\u0000',
  '{"t":"chat","x":"' + 'a'.repeat(1400) + '"}',
  'x'.repeat(2e5),
  '['.repeat(1400),
])
  A.w.send(x);
A.w.send(new Uint8Array(1000));
await dorme(400);
t('jogador continua ligado depois de mensagens quebradas', !A.fim, A.fim);
A.w.send('{"t":"start"}');
await dorme(300);
A.w.send('{"t":"skip"}');
await dorme(2500);
const deltas = () => A.m.filter((m) => m.t === 'd').length;
t('partida começou', deltas() > 0, [...new Set(A.m.map((m) => m.t))]);
for (let i = 0; i < 30000; i++) B.w.send('{"t":"send","from":' + (i % 900) + ',"to":' + ((i * 7) % 900) + ',"p":1}');
const d0 = deltas(),
  t0 = Date.now();
await dorme(3000);
t('a partida segue durante a enxurrada', deltas() - d0 > 5, [deltas() - d0, Date.now() - t0]);
/* cai e volta 60 vezes; 40 pessoas na mesma sala */
for (let i = 0; i < 60; i++) {
  const w = new WebSocket(`${W}/ws/${id}?name=cai${i}`);
  w.onerror = () => {};
  if (i % 2) w.onopen = () => w.close();
  else setTimeout(() => w.close(), 1);
}
const G = await Promise.all(Array.from({length: 40}, (_, i) => entra(id, 'g' + i)));
await dorme(500);
t('sala lotada não derruba quem jogava', !A.fim, A.fim);
const d1 = deltas();
await dorme(2000);
t('a partida segue com a sala lotada', deltas() - d1 > 4, deltas() - d1);
for (const g of G) g.w.close();
/* ws para sala que não existe ou caminho inválido */
for (const p of ['zzzzz', '../x', 'A', 'a'.repeat(50)]) {
  const x = await entra(p);
  t('sala inexistente não entra em partida: ' + p.slice(0, 8), !x.m.some((m) => m.t === 'd'));
}
/* cabeçalhos e conexões penduradas */
await cru('LIXO\r\n\r\n');
await cru(`GET /ws/${id} HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n`);
const pend = Array.from({length: 150}, () => net.connect(srv.port, '127.0.0.1').on('error', () => {}));
await dorme(300);
await vivo('150 conexões penduradas');
for (const s of pend) s.destroy();
/* salas demais: recusa com aviso, sem cair */
const cod = {};
await Promise.all(
  Array.from({length: 4}, async () => {
    for (let k = 0; k < 40; k++) {
      const r = await st('/api/rooms', {method: 'POST', headers: {'x-war': '1'}, body: '{"name":"n"}', signal: AbortSignal.timeout(60000)}); // cada sala monta um mapa: ~0,3 s
      cod[r.s] = (cod[r.s] || 0) + 1;
    }
  }),
);
t('salas demais: aceita até o limite e recusa o resto', cod[200] > 50 && cod[429] > 0 && Object.keys(cod).every((c) => c === '200' || c === '429'), cod);
await vivo('160 pedidos de sala');
const d2 = deltas();
await dorme(2000);
t('a partida normal chegou ao fim do teste viva', !A.fim && deltas() - d2 > 4, [A.fim, deltas() - d2]);
console.log(`${bad ? '✘' : '✔'} abuso: ${ok} verificações ok, ${bad} falhas`);
A.w.close();
B.w.close();
srv.stop();
process.exit(bad ? 1 : 0);
