// Pausa, espectador e retomada de sala. node scripts/mp3.mjs [url]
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
const room = await (await fetch(base + '/api/rooms', {method: 'POST', body: JSON.stringify({name: 'P', bots: true, goal: 60, diff: 'med'})})).json();
const cli = (n, q = '') => {
  const c = {msgs: []};
  c.ws = new WebSocket(`${wsb}/ws/${room.id}?name=${n}${q}`);
  c.ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    c.msgs.push(m);
    c[m.t] = m;
    if (m.t === 'init') c.tok = m.tok;
  };
  c.send = (o) => c.ws.send(JSON.stringify(o));
  return c;
};
const A = cli('Host'),
  B = cli('Conv');
await w(900);
A.send({t: 'pick', nat: 7});
B.send({t: 'pick', nat: 12});
await w(300);
A.send({t: 'start'});
await w(600);
A.send({t: 'skip'});
await w(3000);
t('fase play', A.pl.phase === 'play');
B.send({t: 'pause', v: true});
await w(500);
t('não-host não pausa', !B.pz && !A.pz);
const d0 = A.msgs.filter((m) => m.t === 'd').length;
A.send({t: 'pvote', v: 1});
await w(600);
t('host pausa, todos recebem', A.pz && A.pz.v === true && B.pz && B.pz.v === true);
const gt0 = (A.msgs.filter((m) => m.gt !== undefined).pop() || {}).gt;
await w(3000);
const gt1 = (A.msgs.filter((m) => m.gt !== undefined).pop() || {}).gt;
t('tempo congela pausado', gt1 === gt0, gt0 + ' ' + gt1);
const S = cli('Espec', '&spec=1');
await w(1200);
t('espectador entra e recebe snap', !!S.snap);
t('espectador sabe que está pausado', S.pz && S.pz.v === true);
t('espectador vê todos os setores', S.snap && S.snap.regs.every((e) => e[2] !== -1));
A.send({t: 'pause', v: false});
await w(600);
t('retoma para todos', A.pz.v === false && B.pz.v === false && S.pz.v === false);
await w(3000);
const gt2 = (A.msgs.filter((m) => m.gt !== undefined).pop() || {}).gt;
t('tempo volta a correr', gt2 > gt1, gt1 + ' ' + gt2);
A.send({t: 'pause', v: true});
B.send({t: 'pvote', v: 1});
await w(400);
// todos saem pausado; reentra: sala restaurada continua pausada e com a partida
A.ws.close();
B.ws.close();
S.ws.close();
await w(1500);
const A2 = cli('Host', '&tok=' + A.tok);
await w(1500);
t('reentrada recupera partida', !!A2.snap);
t('continua pausada ao voltar', A2.pz && A2.pz.v === true);
A2.send({t: 'pause', v: false});
await w(300);
console.log(bad ? `\n${bad} falha(s)` : '✔ pausa/espectador ok');
process.exit(bad ? 1 : 0);
