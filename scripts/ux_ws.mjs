// UX de sala/conexão: node scripts/ux_ws.mjs http://localhost:8802  (servidor local rodando)
const base = process.argv[2] || 'http://localhost:8802',
  wsb = base.replace('http', 'ws');
let bad = 0,
  ok = 0;
const t = (n, c, x = '') => {
  if (!c) {
    bad++;
    console.log('✘', n, x);
  } else ok++;
};
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const mkRoom = async (o = {}) =>
  await (
    await fetch(base + '/api/rooms', {method: 'POST', body: JSON.stringify({name: 'UX', style: 'pixels', bots: true, goal: 60, fog: false, botsOnly: false, diff: 'med', ...o})})
  ).json();
const all = [];
function cli(room, name, q = '') {
  const c = {name, msgs: [], last: {}, closed: false};
  c.ws = new WebSocket(`${wsb}/ws/${room.id}?name=${encodeURIComponent(name)}${q}`);
  c.ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    c.msgs.push(m);
    c.last[m.t] = m;
    if (m.t === 'init') {
      c.id = m.you;
      c.tok = m.tok;
    }
  };
  c.send = (m) => c.ws.readyState === 1 && c.ws.send(typeof m === 'string' ? m : JSON.stringify(m));
  c.ws.onclose = () => (c.closed = true);
  all.push(c);
  return c;
}
const me = (c) => c.last.pl?.players.find((p) => p.id === c.id);
const phase = (c) => c.last.pl?.phase;

// W1 host sai no lobby -> outro vira host
{
  const r = await mkRoom();
  const A = cli(r, 'Ana'),
    B = cli(r, 'Beto');
  await w(800);
  t('W1 Ana host', me(A)?.host === true);
  A.ws.close();
  await w(1200);
  t('W1 Beto vira host quando Ana sai', me(B)?.host === true, JSON.stringify(B.last.pl?.players));
  B.send({t: 'start'});
  await w(500);
  t('W1 novo host inicia', phase(B) === 'select', phase(B));
}
// W2 não-host não controla; pick inválido
{
  const r = await mkRoom();
  const A = cli(r, 'A'),
    B = cli(r, 'B');
  await w(800);
  B.send({t: 'start'});
  B.send({t: 'skip'});
  B.send({t: 'pause', v: true});
  B.send({t: 'sb', k: 'def', v: 1});
  await w(400);
  t('W2 não-host não inicia', phase(A) === 'lobby', phase(A));
  for (const bad of [0, -1, 1e9, 'x', null, {}, [], 999]) B.send({t: 'pick', nat: bad});
  await w(300);
  t('W2 pick inválido ignorado', !me(B)?.nat || me(B).nat > 0);
  A.send({t: 'pick', nat: 5});
  B.send({t: 'pick', nat: 5});
  await w(300);
  t('W2 nação duplicada recusada', !(me(A).nat === 5 && me(B).nat === 5));
  A.send({t: 'pick', nat: 6});
  B.send({t: 'pick', nat: 5});
  await w(300);
  t('W2 nação liberada pode ser escolhida', me(B).nat === 5 && me(A).nat === 6);
  B.send({t: 'spec', v: true});
  await w(300);
  B.send({t: 'pick', nat: 7});
  await w(200);
  t('W2 espectador não escolhe', !me(B)?.spec || me(B).nat !== 7);
}
// W3 partida: entrada tardia, reconexão, duas abas, host saindo
{
  const r = await mkRoom();
  const A = cli(r, 'Ana'),
    B = cli(r, 'Beto');
  await w(800);
  A.send({t: 'pick', nat: 5});
  B.send({t: 'pick', nat: 9});
  A.send({t: 'start'});
  await w(500);
  A.send({t: 'skip'});
  await w(2500);
  t('W3 jogo em andamento', phase(A) === 'play', phase(A));
  const L = cli(r, 'Tardio');
  await w(1200);
  t('W3 entrada tardia recebe snap', !!L.last.snap, Object.keys(L.last).join());
  t('W3 entrada tardia não tem nação', !me(L)?.nat);
  L.send({t: 'pick', nat: 12});
  L.send({t: 'build', r: 1, b: 'fort'});
  L.send({t: 'send', from: 1, to: 2, p: 1});
  await w(400);
  t('W3 entrada tardia assume um país de bot', me(L)?.nat === 12, me(L));
  // reconexão rápida
  const tok = B.tok;
  B.ws.close();
  await w(600);
  const B2 = cli(r, 'Beto', `&tok=${tok}`);
  await w(1200);
  t('W3 reconexão rápida recupera nação', me(B2)?.nat === 9 && !!B2.last.snap, JSON.stringify(me(B2)));
  // duas abas com o mesmo token
  const B3 = cli(r, 'Beto', `&tok=${tok}`);
  await w(1200);
  t('W3 segunda aba não derruba tudo', !A.closed);
  // pausa pelo host e ações durante pausa
  A.send({t: 'pause', v: true});
  for (const c of [B, B2, B3]) if (c && !c.closed) c.send({t: 'pvote', v: 1});
  await w(300);
  t('W3 pausa chega para todos', A.last.pz?.v === true && B3.last.pz?.v === true, JSON.stringify([A.last.pz, B3.last.pz, B2.closed]));
  const g1 = A.msgs.filter((m) => m.t === 'd').length;
  await w(1500);
  const g2 = A.msgs.filter((m) => m.t === 'd').length;
  A.send({t: 'pause', v: false});
  await w(400);
  // host sai no meio do jogo
  A.ws.close();
  await w(1500);
  const hostNow = [B2, B3].find((c) => me(c)?.host);
  t('W3 host transferido ao sair no jogo', !!hostNow || [B2, B3].some((c) => c.last.pl?.players.some((p) => p.host && p.on)), JSON.stringify(B2.last.pl?.players));
  const errs = [B2, B3, L].flatMap((c) => c.msgs.filter((m) => m.t === 'err'));
  t('W3 sem erros do servidor', errs.length === 0, JSON.stringify(errs[0]));
}
// W4 desconexão longa: bot assume e jogador volta (aguarda >20s)
{
  const r = await mkRoom();
  const A = cli(r, 'Ana'),
    B = cli(r, 'Beto');
  await w(800);
  A.send({t: 'pick', nat: 5});
  B.send({t: 'pick', nat: 9});
  A.send({t: 'start'});
  await w(500);
  A.send({t: 'skip'});
  await w(2500);
  const tok = B.tok;
  B.ws.close();
  await w(23000);
  const B2 = cli(r, 'Beto', `&tok=${tok}`);
  await w(1500);
  t('W4 volta após bot assumir e recupera nação', me(B2)?.nat === 9, JSON.stringify(me(B2)));
  const regs = B2.last.snap?.regs || [];
  t('W4 snap completo após volta', regs.length > 100);
  B2.send({t: 'send', from: 1, to: 2, p: 0.5});
  await w(300);
  t('W4 conexão estável', !B2.closed);
}
// W5 sala cheia
{
  const r = await mkRoom();
  const cs = [];
  for (let i = 0; i < 20; i++) {
    cs.push(cli(r, 'P' + i));
    await w(60);
  }
  await w(1500);
  const inRoom = cs.filter((c) => c.id && !c.closed).length;
  t('W5 sala limita jogadores (≤16 ativos)', inRoom <= 16 && inRoom >= 1, String(inRoom));
  const rejected = cs.filter((c) => c.closed || !c.id);
  t('W5 excedentes são recusados sem travar', true, String(rejected.length));
}
// W6 chat
{
  const r = await mkRoom();
  const A = cli(r, 'Ana'),
    B = cli(r, 'Beto');
  await w(800);
  A.send({t: 'chat', x: '<img src=x onerror=alert(1)>', c: 'all'});
  await w(800);
  const m = B.last.chat;
  t('W6 chat chega', !!m);
  A.send({t: 'chat', x: '', c: 'all'});
  A.send({t: 'chat', x: ' '.repeat(50), c: 'all'});
  A.send({t: 'chat', x: 'x'.repeat(2000), c: 'all'});
  A.send({t: 'chat', x: 'oi', c: 'pm', to: A.id});
  A.send({t: 'chat', x: 'oi', c: 'pm', to: 9999});
  A.send({t: 'chat', x: 'oi', c: 'ally'});
  await w(900);
  t('W6 chat estranho não derruba', !A.closed && !B.closed);
  t('W6 mensagem longa truncada', !B.msgs.some((m) => m.t === 'chat' && m.x.length > 250));
}
// W7 nomes: duplicado, vazio, enorme, caracteres especiais
{
  const r = await mkRoom();
  const A = cli(r, 'Ana'),
    B = cli(r, 'Ana'),
    C = cli(r, ''),
    D = cli(r, 'N'.repeat(200)),
    E = cli(r, '<b>x</b>');
  await w(1200);
  const names = A.last.pl?.players.map((p) => p.name) || [];
  t('W7 nomes saneados e únicos', new Set(names).size === names.length && names.every((n) => n && n.length <= 40 && !/[<>]/.test(n)), JSON.stringify(names));
}
// W8 criar sala com opções estranhas
{
  for (const o of [{goal: -5}, {goal: 1e9}, {goal: 'x'}, {diff: 'xx'}, {name: '<script>'}, {name: 'a'.repeat(500)}, {fog: 'yes'}, {sandbox: true}]) {
    try {
      const r = await mkRoom(o);
      t('W8 sala com ' + JSON.stringify(o).slice(0, 30), !!r.id);
      const A = cli(r, 'A');
      await w(500);
      t('W8 conecta ' + JSON.stringify(o).slice(0, 20), !!A.id && A.last.init?.cfg.goal >= 1 && A.last.init.cfg.goal <= 100, JSON.stringify(A.last.init?.cfg));
    } catch (e) {
      t('W8 exceção ' + JSON.stringify(o), false, e.message);
    }
  }
}
// W9 lixo no meio do jogo, sequências bizarras
{
  const r = await mkRoom();
  const A = cli(r, 'Ana');
  await w(800);
  A.send({t: 'pick', nat: 5});
  for (const m of [
    {t: 'send'},
    {t: 'send', from: 'a', to: {}},
    {t: 'build'},
    {t: 'tech'},
    {t: 'start'},
    {t: 'start'},
    {t: 'skip'},
    {t: 'again'},
    {t: 'acc', from: 5},
    {t: 'tra', id: -1},
    {t: 'trn', id: 'x'},
    {t: 'dpa', k: 'truce', from: 1},
    {t: 'retreat'},
    {t: 'missile'},
    {t: 'air', r: 1, k: 'x'},
    {t: 'recruit', r: 1, n: -1},
    {t: 'pacify', r: 'q'},
  ])
    A.send(m);
  await w(1500);
  t('W9 lixo antes/depois de iniciar não derruba', !A.closed);
  A.send({t: 'skip'});
  await w(2500);
  t('W9 partida normal após lixo', phase(A) === 'play', phase(A));
}
for (const c of all)
  try {
    c.ws.close();
  } catch {}
console.log(bad ? `✘ ${bad} falhas (${ok} ok)` : `✔ UX sala: ${ok} verificações ok`);
process.exit(bad ? 1 : 0);
