// Salvamentos em situações difíceis: todos os modos e cenários, vários ciclos com extinção, arquivos estragados, reiniciar o servidor com sala aberta,
// abrir o programa de novo durante uma versão antiga, e voltar a um salvamento antigo sem perder o mais novo.
import zlib from 'node:zlib';
import {PORT, api, compila, fs, github, jogador, kids, kill, limpa, path, sleep, start, tmp, until} from './casa.mjs';

let ok = 0,
  bad = 0;
const t = (n, c, x = '') => (c ? ok++ : (bad++, console.log('✘ FALHOU:', n, x)));
const dir = path.join(tmp, 'partidas');
const le = (f) => {
  const b = fs.readFileSync(path.join(dir, f)),
    i = b.indexOf(10);
  return {b, i, s: JSON.parse(zlib.gunzipSync(b.subarray(i + 1)))};
};
const grava = (f, s) => {
  const {b, i} = le(f);
  fs.writeFileSync(path.join(dir, f), Buffer.concat([b.subarray(0, i + 1), zlib.gzipSync(JSON.stringify(s))]));
};
const lista = async (id) => (await api('/api/saves')).j.filter((x) => !id || x.id === id);
const load = async (f) => (await api('/api/saves/load?f=' + f, 'POST')).j;
const vazio = () => until(async () => !(await api('/api/status')).j.players);
const cria = async (o) => (await api('/api/rooms', 'POST', JSON.stringify({name: 'T', bots: true, ...o}))).j.id;
async function comeca(o, nome = 'Ana') {
  const id = await cria(o),
    a = jogador(id, nome);
  await a.tem((m) => m.t === 'pl');
  a.send({t: 'start'});
  await until(() => a.msgs.some((m) => m.t === 'snap') || a.msgs.some((m) => m.t === 'pl' && m.phase === 'select'), 6000);
  a.send({t: 'skip'});
  await a.tem((m) => m.t === 'snap', 9000);
  await until(() => a.gt > 1, 9000);
  a.sala = id;
  return a;
}
try {
  await compila();
  let srv = await start();

  // 1) todos os modos e cenários: salva, mata o servidor, continua
  const modos = {
    cenario1803: {sc: 'nap'},
    cenario1914: {sc: 'ww1'},
    cenario1938: {sc: 'ww2'},
    sandbox: {sandbox: true},
    soBots: {botsOnly: true},
    tudoLigado: {fog: true, tl: 60, ext: true, cont: true, ev: true, eco: true, hb: true, diff: 'hard'},
    classicoSemBots: {eco: false, bots: false, tl: 30},
  };
  const feitos = {};
  for (const [n, o] of Object.entries(modos)) {
    const a = await comeca(o);
    t(n + ': salva', (await api('/api/saves/new?id=' + a.sala, 'POST')).j.ok);
    feitos[n] = {id: a.sala, tok: a.tok, nat: a.eu && a.eu.nat};
    await a.sai();
  }
  await vazio();
  await kill(srv);
  srv = await start();
  for (const [n, x] of Object.entries(feitos)) {
    const s = (await lista(x.id)).find((y) => !y.auto),
      foto = le(s.f).s;
    t(n + ': continua', (await load(s.f)).ok);
    const a = jogador(x.id, 'Ana', x.tok);
    await a.tem((m) => m.t === 'snap');
    t(
      n + ': mesmo ponto, país e opções',
      a.snap && a.eu.nat === x.nat && Math.abs(a.snap.gt - foto.game.gt) < 1 && JSON.stringify(a.msgs.find((m) => m.t === 'init').cfg?.goal) === JSON.stringify(foto.cfg.goal),
      JSON.stringify([a.eu, x.nat]),
    );
    if (n !== 'tudoLigado') t(n + ': donos iguais', a.snap && a.snap.regs.every((r, i) => r[1] === foto.game.reg[i][0]));
    t(n + ': a partida anda', !!(await until(() => a.gt > foto.game.gt + 0.8, 6000)));
    await a.sai();
  }

  // 2) cinco ciclos de salvar/fechar/continuar, com o país extinto em dois deles
  let a = await comeca({}, 'Bia');
  const id = a.sala;
  let tok = a.tok,
    nat = a.eu.nat;
  for (let i = 0; i < 5; i++) {
    await api('/api/saves/new?id=' + id, 'POST');
    await a.sai();
    await vazio();
    await kill(srv);
    srv = await start();
    const s = (await lista(id)).find((x) => !x.auto),
      ext = i === 1 || i === 3;
    if (ext) {
      const f = le(s.f).s,
        p = f.players.find((q) => q.name === 'Bia');
      f.game.nat[p.nat][3] = 0;
      Object.assign(p, {nat: 0, spec: true, played: true});
      grava(s.f, f);
    }
    t(`ciclo ${i + 1}: continua`, (await load(s.f)).ok);
    a = jogador(id, 'Bia', tok);
    await a.tem((m) => m.t === 'snap');
    if (ext) {
      t(`ciclo ${i + 1}: extinto pode escolher`, !a.eu.nat && !a.eu.spec);
      a.send({t: 'pick', nat: 0});
      await until(() => a.eu.nat);
      nat = a.eu.nat;
    }
    t(`ciclo ${i + 1}: país certo`, a.eu.nat === nat && nat > 0, [a.eu.nat, nat]);
    tok = a.tok;
    await sleep(400);
  }

  // 3) voltar a um salvamento antigo não apaga o automático mais novo
  const velho = (await lista(id)).find((x) => !x.auto); // só ficam 5 manuais: o primeiro já teria saído
  await until(() => a.gt > velho.gt + 3);
  await a.sai();
  await vazio();
  await sleep(400);
  const novo = (await lista(id)).find((x) => x.auto);
  t('continua o antigo', (await load(velho.f)).ok);
  a = jogador(id, 'Bia', tok);
  await a.tem((m) => m.t === 'snap');
  await sleep(500);
  const ainda = (await lista(id)).find((x) => x.f === novo.f);
  t('o automático mais novo continua guardado', ainda && ainda.gt === novo.gt, JSON.stringify([novo, ainda]));

  // 4) reiniciar o servidor com a sala aberta: a partida segue no processo antigo e ainda salva
  const n0 = (await lista(id)).length,
    pid0 = (await api('/api/serverinfo')).j.pid;
  await api('/api/restart', 'POST');
  const j1 = await until(async () => {
    const j = (await api('/api/serverinfo')).j;
    return j.pid && j.pid !== pid0 && !j.standby && !j.old && j;
  }, 25000);
  t('servidor reiniciou', !!j1);
  if (j1) kids.add(j1.pid);
  if (a.code) a = jogador(id, 'Bia', tok);
  t('jogador volta à mesma partida', !!(await a.tem((m) => m.t === 'snap')) && a.eu.nat > 0);
  t('Salvar funciona depois de reiniciar', (await api('/api/saves/new?id=' + id, 'POST')).j.ok && (await lista(id)).length >= n0);
  t('com gente dentro, avisa que está aberta', (await load(velho.f)).reason === 'ocupada');
  const ck = await (await fetch(`http://127.0.0.1:${PORT}/api/check/${id}?name=Bia&tok=${tok}&pa=qualquer`)).json();
  t('reiniciar não derruba a conta do jogador', ck.ok && !ck.sair, JSON.stringify(ck));
  await a.sai();
  await vazio();
  await sleep(500);
  const r4 = await load(velho.f);
  t('sala parada no processo antigo: continua no novo', r4.ok, JSON.stringify(r4));
  a = jogador(id, 'Bia', tok);
  await a.tem((m) => m.t === 'snap');
  t('continuou do salvamento escolhido', a.snap && Math.abs(a.snap.gt - velho.gt) < 2, a.snap && a.snap.gt + ' x ' + velho.gt);
  await a.sai();
  await vazio();

  // 5) versão antiga em uso e o programa é aberto de novo: ninguém perde a partida
  await api('/api/versions/pick?v=8.0.0', 'POST');
  let v;
  await until(async () => (v = (await api('/api/versions')).j).job.done || v.job.err, 40000);
  t('abriu a versão antiga', v.cur === '8.0.0', JSON.stringify(v.job));
  t('continua nela', (await load(velho.f)).ok);
  a = jogador(id, 'Bia', tok);
  await a.tem((m) => m.t === 'snap');
  const srv2 = await start();
  t('segundo programa assumiu', (await api('/api/serverinfo')).j.pid === srv2.pid);
  t('a sala continua na lista', !!(await until(async () => (await api('/api/rooms')).j.some((r) => r.id === id), 8000)));
  if (a.code) a = jogador(id, 'Bia', tok);
  const g0 = a.gt || 0;
  t('a partida continua andando', !!(await until(() => a.gt > g0 + 1, 9000)));
  t('e ainda salva', (await api('/api/saves/new?id=' + id, 'POST')).j.ok);
  await a.sai();
  await vazio();

  // 6) arquivos estragados, vazios, de outro mapa ou de formato velho: recusa sem derrubar nada
  const bom = (await lista(id)).find((x) => !x.auto),
    {b, i, s} = le(bom.f),
    casos = {
      cortado: b.subarray(0, i + 200),
      vazio: Buffer.alloc(0),
      lixo: Buffer.from('nada'),
      'sem estado': b.subarray(0, i + 1),
      'outro mapa': Buffer.concat([b.subarray(0, i + 1), zlib.gzipSync(JSON.stringify({...s, game: {...s.game, reg: s.game.reg.slice(5)}}))]),
      'sem jogadores': Buffer.concat([b.subarray(0, i + 1), zlib.gzipSync(JSON.stringify({cfg: s.cfg}))]),
      nulo: Buffer.concat([b.subarray(0, i + 1), zlib.gzipSync('null')]),
    };
  let k = 0;
  for (const [n, c] of Object.entries(casos)) {
    const f = `${id}-m-${1700000000000 + k++}.war`;
    fs.writeFileSync(path.join(dir, f), c);
    const r = await load(f);
    t('arquivo ' + n + ' é recusado', r && !r.ok && r.reason, JSON.stringify(r));
    fs.rmSync(path.join(dir, f), {force: true});
  }
  fs.writeFileSync(path.join(dir, 'abc-m-1700000000000.war'), 'x');
  fs.writeFileSync(path.join(dir, 'leia.txt'), 'x');
  t('lista ignora o que não presta', (await api('/api/saves')).s === 200 && (await lista()).every((x) => x.id !== 'abc'));
  const r60 = await load(bom.f);
  t('depois disso, o bom ainda abre', r60.ok, JSON.stringify(r60));
  // salvo por uma versão sem os campos novos
  const sem = le(bom.f).s;
  delete sem.game.x;
  delete sem.res;
  for (const p of sem.players) delete p.here;
  grava(bom.f, sem);
  const r66 = await load(bom.f);
  t('salvo sem os campos novos ainda abre', r66.ok, JSON.stringify(r66));
  a = jogador(id, 'Bia', tok);
  t('e a partida roda', !!(await a.tem((m) => m.t === 'snap')) && !!(await until(() => a.gt > sem.game.gt + 0.5)));

  // 7) GitHub limitando as consultas: a lista vem do resumo público
  await a.sai();
  await vazio();
  await kill(srv2);
  fs.rmSync(path.join(tmp, 'versoes'), {recursive: true, force: true, maxRetries: 5, retryDelay: 500});
  github.limite = true;
  srv = await start();
  const vl = (await api('/api/versions')).j;
  t('versões aparecem mesmo com o GitHub limitando', vl.l.map((x) => x.v).join() === '7.0.0' && !vl.err, JSON.stringify(vl));
} catch (e) {
  bad++;
  console.log('✘ FALHOU: erro no teste', e);
} finally {
  await limpa(bad);
}
console.log(bad ? `✘ ${bad} falha(s), ${ok} ok` : `✔ ${ok} verificações: salvamentos em situações difíceis`);
process.exit(bad ? 1 : 0);
