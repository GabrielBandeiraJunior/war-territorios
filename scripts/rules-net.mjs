// Regras no servidor de rede (permissões, validações): node scripts/rules-net.mjs [http://localhost:8800]
const base = process.argv[2] || 'http://localhost:8800',
  wsb = base.replace('http', 'ws');
let bad = 0,
  ok = 0;
const t = (n, c, x = '') => {
  if (!c) {
    bad++;
    console.log('✘', n, x);
  } else {
    ok++;
    console.log('✔', n);
  }
};
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const mkRoom = async (o) =>
  await (
    await fetch(base + '/api/rooms', {
      method: 'POST',
      body: JSON.stringify({name: 'QA regras', style: 'pixels', bots: true, goal: 60, fog: false, botsOnly: false, diff: 'med', ...o}),
    })
  ).json();
function cli(room, name, q = '') {
  const c = {name, msgs: [], last: {}};
  c.ws = new WebSocket(`${wsb}/ws/${room.id}?name=${name}${q}`);
  c.ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    c.msgs.push(m);
    c.last[m.t] = m;
    if (m.t === 'init') {
      c.id = m.you;
      c.tok = m.tok;
      c.cfg = m.cfg;
    }
    if (m.t === 'sb') c.sb = m.sb;
  };
  c.send = (m) => c.ws.send(JSON.stringify(m));
  c.closed = false;
  c.ws.onclose = () => (c.closed = true);
  return c;
}
const reg = (c, id) => {
  let e = c.last.snap && c.last.snap.regs.find((r) => r[0] === id);
  for (const m of c.msgs) if (m.t === 'd' && m.r) for (const x of m.r) if (x[0] === id) e = x;
  return e;
};
const gold = (c) => {
  let g = c.last.snap ? c.last.snap.g : 0;
  for (const m of c.msgs) if (m.t === 'd' && m.g !== undefined) g = m.g;
  return g;
};

{
  // sala normal: 2 jogadores
  const room = await mkRoom({});
  t('sala criada', !!room.id);
  const A = cli(room, 'Ana'),
    B = cli(room, 'Beto');
  await w(900);
  A.send({t: 'pick', nat: 5});
  B.send({t: 'pick', nat: 9});
  await w(400);
  B.send({t: 'start'});
  await w(600);
  t('quem não é anfitrião não inicia a partida', A.last.pl.phase === 'lobby', A.last.pl.phase);
  A.send({t: 'start'});
  await w(1200);
  A.send({t: 'skip'});
  await w(2500);
  t('anfitrião inicia e pula a escolha', A.last.pl.phase === 'play', A.last.pl.phase);
  B.send({t: 'pause', v: 1});
  await w(400);
  t('1 voto de 2 (50%) não pausa', !A.last.pz || A.last.pz.v !== true);
  A.send({t: 'pvote', v: 1});
  await w(500);
  t('votação com 51% pausa', A.last.pz && A.last.pz.v === true);
  A.send({t: 'pause', v: 0});
  await w(400);
  const mineA = A.last.snap.regs.filter((e) => e[1] === 5),
    mineB = A.last.snap.regs.filter((e) => e[1] === 9);
  t('cada jogador tem setores', mineA.length > 0 && mineB.length > 0);
  // B tenta agir sobre setores de A
  const target = mineA[0][0];
  const f0 = reg(B, target)[3];
  const gB0 = gold(B),
    gA0 = gold(A);
  B.send({t: 'build', r: target, b: 'rail'});
  B.send({t: 'build', r: target, b: 'fort'});
  B.send({t: 'recruit', r: target, n: 10});
  B.send({t: 'recon', r: target});
  await w(900);
  t('jogador não constrói/recruta em setor de outro', (reg(A, target)[3] & 3) === (f0 & 3) && gold(B) >= gB0 - 1, [reg(A, target)[3], f0, gold(B), gB0]);
  const a0 = reg(A, target)[2];
  B.send({t: 'send', from: target, to: mineB[0][0], p: 1});
  await w(700);
  t('jogador não envia tropas de setor de outro', reg(A, target)[2] >= a0 - 1, [reg(A, target)[2], a0]);
  // percentuais fora da lista e quantidade absurda são ignorados
  const own = mineA[0][0];
  const adj = A.last.snap.regs.find((e) => e[1] === 5 && e[0] !== own);
  const arm0 = reg(A, own)[2];
  A.send({t: 'send', from: own, to: mineB[0][0], p: 0.33});
  A.send({t: 'send', from: own, to: mineB[0][0], p: -1});
  A.send({t: 'send', from: own, to: mineB[0][0], p: 2});
  A.send({t: 'send', from: own, to: mineB[0][0], n: 1e9});
  A.send({t: 'send', from: own, to: mineB[0][0], n: 0});
  A.send({t: 'send', from: own, to: mineB[0][0], n: 1.5});
  await w(800);
  t('percentuais e quantidades inválidas são ignorados', reg(A, own)[2] >= arm0 - 2, [reg(A, own)[2], arm0]);
  // sandbox não existe em sala normal
  A.send({t: 'sb', k: 'inf', v: 1});
  A.send({t: 'sb', k: 'def', v: 1});
  await w(500);
  t('comandos de sandbox ignorados em sala normal', !A.sb);
  // espectador
  const S = cli(room, 'Vigia', '&spec=1');
  await w(1000);
  const gS = gold(S);
  S.send({t: 'build', r: target, b: 'fort'});
  S.send({t: 'send', from: target, to: mineB[0][0], p: 1});
  S.send({t: 'recruit', r: target, n: 10});
  S.send({t: 'pick', nat: 12});
  await w(800);
  t('espectador não age', (reg(A, target)[3] & 2) === 0 && S.last.pl.players.every((p) => p.name !== 'Vigia' || !p.nat));
  // 'again' só no fim, só anfitrião
  B.send({t: 'again'});
  A.send({t: 'again'});
  await w(700);
  t('"jogar de novo" é ignorado durante a partida', A.last.pl.phase === 'play');
  const err = [...A.msgs, ...B.msgs].filter((m) => m.t === 'err');
  t('sem erros do servidor', err.length === 0, JSON.stringify(err[0]));
  for (const c of [A, B, S])
    try {
      c.ws.close();
    } catch {}
}
{
  // sala sandbox
  const room = await mkRoom({sandbox: true, bots: false});
  const A = cli(room, 'Ana'),
    B = cli(room, 'Beto');
  await w(900);
  t(
    'sala sandbox: cfg.sandbox ligado e bots completam nações',
    A.cfg && A.cfg.sandbox === true && A.cfg.bots === true && A.cfg.sb && A.cfg.sb.def === 0 && A.cfg.sb.inf === 1,
    JSON.stringify(A.cfg && A.cfg.sb),
  );
  A.send({t: 'pick', nat: 5});
  B.send({t: 'pick', nat: 9});
  await w(300);
  A.send({t: 'sb', k: 'def', v: 1});
  await w(300);
  t('sandbox não vale antes da partida começar', !A.sb);
  A.send({t: 'start'});
  await w(1200);
  A.send({t: 'skip'});
  await w(2500);
  B.send({t: 'sb', k: 'def', v: 1});
  B.send({t: 'sb', k: 'inf', v: 0});
  await w(500);
  t('não-anfitrião não controla o sandbox', !B.sb && !A.sb);
  A.send({t: 'sb', k: 'def', v: 1});
  await w(500);
  t('anfitrião liga todos os bots', A.sb && A.sb.def === 1 && B.sb && B.sb.def === 1);
  A.send({t: 'sb', k: 'ai', nat: 20, v: 0});
  await w(400);
  t('anfitrião desliga um bot específico', A.sb.ov['20'] === 0);
  A.send({t: 'sb', k: 'spd', v: 3});
  await w(300);
  t('velocidade inválida cai para 1×', A.sb.spd === 1);
  A.send({t: 'sb', k: 'spd', v: 8});
  await w(300);
  t('velocidade 8× aceita', A.sb.spd === 8);
  A.send({t: 'sb', k: 'spd', v: 1});
  A.send({t: 'sb', k: 'gold', nat: 5, n: 12345});
  A.send({t: 'sb', k: 'inf', v: 0});
  await w(1500);
  A.send({t: 'sb', k: 'own', r: 1, nat: 5});
  A.send({t: 'sb', k: 'arm', r: 1, n: 777});
  await w(1200);
  const r1 = reg(A, 1);
  t('anfitrião define dono e tropas de um setor', r1 && r1[1] === 5 && Math.floor(r1[2]) >= 700, JSON.stringify(r1));
  A.send({t: 'sb', k: 'lixo', v: 1});
  A.send({t: 'sb', k: 'own', r: -4, nat: 5});
  A.send({t: 'sb', k: 'arm', r: 'x', n: 'y'});
  A.send({t: 'sb', k: 'ai', nat: 'zzz', v: 1});
  A.send({t: 'sb', k: 'gold', nat: 5, n: 'x'});
  await w(600);
  t('comandos inválidos não derrubam', !A.closed && !B.closed && [...A.msgs].filter((m) => m.t === 'err').length === 0);
  for (const c of [A, B])
    try {
      c.ws.close();
    } catch {}
}
{
  // criação de sala: limites
  const r1 = await mkRoom({goal: 5});
  const A = cli(r1, 'Ana');
  await w(700);
  t('meta mínima de vitória é 25%', A.cfg.goal >= 25, A.cfg.goal);
  A.ws.close();
  const r2 = await mkRoom({goal: 999});
  const B = cli(r2, 'Beto');
  await w(700);
  t('meta máxima de vitória é 80%', B.cfg.goal <= 80, B.cfg.goal);
  B.ws.close();
  const r3 = await mkRoom({diff: 'insano', sc: 'xyz', name: 'x'.repeat(200)});
  const C = cli(r3, 'Caio');
  await w(700);
  t(
    'dificuldade/cenário inválidos viram padrão e nome é limitado',
    C.cfg.diff === 'med' && C.cfg.sc === '' && C.cfg.name.length <= 24,
    JSON.stringify([C.cfg.diff, C.cfg.sc, C.cfg.name.length]),
  );
  C.ws.close();
  const r4 = await mkRoom({sc: 'ww2', goal: 30});
  const D = cli(r4, 'Duda');
  await w(700);
  t('meta nunca fica abaixo da mínima do cenário', D.cfg.goal >= 40, D.cfg.goal);
  D.ws.close();
}
console.log(bad ? `\n✘ ${bad} falhas, ${ok} ok` : `\n✔ regras de rede: ${ok} ok`);
process.exit(bad ? 1 : 0);
