// Teste do ciclo de vida do servidor local: assumir a porta sem fechar salas, encerrar/religar, reiniciar, avisos e log.
// Uso: node scripts/lifecycle.mjs      (compila o servidor numa pasta temporária e abre processos reais; limpa tudo no fim)
import http from 'node:http';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const local = path.join(root, 'local');
const {build} = createRequire(pathToFileURL(path.join(local, 'package.json')))('esbuild');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'war-life-'));
const bundle = path.join(tmp, 'srv.cjs');
process.env.WAR_APP_DIR = path.join(tmp, 'app');
const PORT = 20000 + Math.floor(Math.random() * 20000);
const base = (p) => `http://127.0.0.1:${PORT}${p}`;
const pids = new Set();
let ok = 0;
let bad = 0;
const t = (name, cond, extra = '') => {
  if (cond) ok++;
  else {
    bad++;
    console.log('✘ FALHOU:', name, extra);
  }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
async function until(fn, ms = 20000, step = 300) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      const v = await fn();
      if (v) return v;
    } catch {}
    await sleep(step);
  }
  return null;
}
const get = async (p) => (await fetch(base(p), {signal: AbortSignal.timeout(20000)})).json();
const post = async (p) =>
  (await fetch(base(p), {method: 'POST', headers: {'x-war': '1', 'content-type': 'application/json'}, body: '{}', signal: AbortSignal.timeout(30000)})).json();
const info = async () => {
  const j = await get('/api/serverinfo');
  if (j.pid) pids.add(j.pid);
  return j;
};
const mkRoom = async () => (await post('/api/rooms')).id;
const start = (extra = []) => {
  const ch = spawn(process.execPath, [bundle, '--no-open', `--port=${PORT}`, ...extra], {cwd: tmp, stdio: 'ignore', windowsHide: true});
  pids.add(ch.pid);
  return ch;
};
const waitUp = () => until(async () => (await info()).local && !(await info()).standby && (await info()));
const cleanup = () => {
  for (const pid of pids) {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {}
  }
  try {
    fs.rmSync(tmp, {recursive: true, force: true});
  } catch {}
};

try {
  console.log('compilando o servidor de teste…');
  await build({
    entryPoints: [path.join(local, 'server.mjs')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    outfile: bundle,
    logLevel: 'error',
    alias: {'cloudflare:workers': path.join(local, 'shim.mjs')},
    external: ['bufferutil', 'utf-8-validate'],
    define: {__WAR_VERSION__: '"9.9.9"', 'import.meta.dirname': JSON.stringify(local), 'import.meta.url': JSON.stringify(pathToFileURL(path.join(local, 'server.mjs')).href)},
  });
  fs.symlinkSync(path.join(local, 'node_modules'), path.join(tmp, 'node_modules'), 'junction');

  // 1) sobe o servidor A
  const A = start();
  const a = await waitUp();
  t('servidor A sobe', !!a && a.version === '9.9.9');
  const st0 = await get('/api/status');
  t('status: versão, pid e salas', st0.version === '9.9.9' && st0.pid === a.pid && Array.isArray(st0.rooms) && st0.rooms.length === 0 && st0.uptime >= 0);
  const r1 = await mkRoom();
  const r2 = await mkRoom();
  const st1 = await get('/api/status');
  t('status lista as duas salas criadas', st1.rooms.length === 2 && st1.rooms.some((r) => r.id === r1));

  // 2) um servidor novo assume a porta e as salas continuam
  const B = start();
  const b = await until(async () => {
    const j = await info();
    return j.pid && j.pid !== a.pid && !j.standby && j;
  }, 25000);
  t('servidor B assume a porta', !!b);
  const stB = await get('/api/status');
  t('salas continuam listadas depois da troca', stB.rooms.some((r) => r.id === r1) && stB.rooms.some((r) => r.id === r2));
  t('salas antigas marcadas como da versão anterior', stB.legacyRooms === 2);
  await sleep(8000);
  t('A continua vivo enquanto tem salas', alive(a.pid) && A.exitCode === null);
  await post('/api/room/close?id=' + r1);
  await post('/api/room/close?id=' + r2);
  const aGone = await until(() => A.exitCode !== null || !alive(a.pid), 25000);
  t('A se encerra sozinho quando as salas acabam', !!aGone);

  // 3) aviso aos jogadores e cancelamento
  const q = await post('/api/quit?delay=60');
  t('encerrar com aviso responde ok', q.ok && q.delay === 60);
  const n1 = await get('/api/serverinfo');
  t('serverinfo mostra o aviso (quit)', n1.notice && n1.notice.kind === 'quit' && n1.notice.eta > Date.now() + 30000);
  await post('/api/notice/cancel');
  const n2 = await get('/api/serverinfo');
  t('cancelar remove o aviso', !n2.notice);

  // 4) encerrar -> standby -> religar
  await post('/api/quit');
  const sb = await until(async () => {
    const j = await info();
    return j.standby && j;
  }, 15000);
  t('encerrar deixa a página de standby', !!sb);
  const html = await (await fetch(base('/'))).text();
  t('standby mostra o botão Religar', html.includes('Religar servidor'));
  await post('/api/start');
  const c = await until(async () => {
    const j = await info();
    return !j.standby && j;
  }, 30000);
  t('religar sobe o servidor de novo', !!c);

  // 5) reiniciar sem perder sala
  const r3 = await mkRoom();
  const before = (await info()).pid;
  const rs = await post('/api/restart');
  t('reiniciar responde ok', rs.ok);
  const d = await until(async () => {
    const j = await info();
    return j.pid !== before && !j.standby && j;
  }, 40000);
  t('reiniciar troca o processo', !!d);
  const stD = await get('/api/status');
  t(
    'sala sobrevive ao reinício',
    stD.rooms.some((r) => r.id === r3),
  );
  t('processo anterior segue vivo com a sala', alive(before));
  await post('/api/room/close?id=' + r3);
  const gone = await until(() => !alive(before), 25000);
  t('processo anterior sai depois que a sala acaba', !!gone);

  // 6) log com data/hora e nível
  const logLines = (await (await fetch(base('/api/log?n=50'))).text()).split('\n').filter(Boolean);
  t(
    'log tem linhas com data/hora, nível e pid',
    logLines.length > 0 && logLines.every((l) => /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d \[(INFO|WARN|ERROR|FATAL)\] \[\d+\] /.test(l)),
    logLines[0],
  );
  t('servidor.log existe na pasta do servidor', fs.existsSync(path.join(tmp, 'servidor.log')));

  // 6b) janela do jogo: GPU ligada por padrão, opção salva, preferências do perfil antigo e só o anfitrião muda
  const gpu = async () => (await get('/api/gpu')).on;
  t('GPU vem ligada por padrão', (await gpu()) === true);
  await post('/api/gpu?on=0');
  t('GPU desligada fica salva', (await gpu()) === false && (await (await fetch(base('/app'))).text()).includes('"gpu":"0"'));
  await post('/api/gpu?on=1');
  t('GPU religada', (await gpu()) === true);
  await fetch(base('/api/prefs'), {method: 'POST', headers: {'x-war': '1'}, body: JSON.stringify({war_name: '</script>Zé', outra: 'x'})});
  const pg = await (await fetch(base('/app?r=abc123'))).text();
  t('janela recebe as preferências (só as do WAR, sem quebrar o HTML)', pg.includes('\\u003c/script>Zé') && !pg.includes('outra') && pg.includes('/?r=abc123'), pg);
  t('sem o cabeçalho do painel a opção não muda', (await fetch(base('/api/gpu?on=0'), {method: 'POST'})).status === 403 && (await gpu()) === true);

  // 7) outros endereços só respondem ao anfitrião (host de outra origem não passa)
  const status = await new Promise((res) => {
    const rq = http.request({host: '127.0.0.1', port: PORT, path: '/api/quit', method: 'POST', headers: {'x-war': '1', host: 'exemplo.com'}}, (r) => {
      r.resume();
      res(r.statusCode);
    });
    rq.on('error', () => res(0));
    rq.end();
  });
  t('POST com host estranho é recusado', status === 403);
  t('servidor continua de pé depois do POST estranho', !!(await info()).pid);
  // 8) fechou a janela do jogo, o processo do servidor acaba (nada em segundo plano)
  process.env.WAR_PRESENCE_MS = '1500';
  for (const pid of pids) if (alive(pid)) process.kill(pid, 'SIGKILL');
  await sleep(800);
  const J = start();
  await waitUp();
  const janela = new AbortController();
  await fetch(base('/api/presence'), {signal: janela.signal});
  await sleep(6000);
  t('com a janela aberta o servidor continua', J.exitCode === null);
  janela.abort();
  t('fechou a janela, o servidor encerra', !!(await until(() => J.exitCode !== null, 8000)));
  delete process.env.WAR_PRESENCE_MS;
} catch (e) {
  bad++;
  console.log('✘ ERRO no teste:', e);
} finally {
  cleanup();
}
await sleep(300);
const leftovers = [...pids].filter(alive);
console.log(leftovers.length ? '⚠ processos que sobraram: ' + leftovers.join(',') : '✔ nenhum processo sobrou');
if (leftovers.length) bad++;
console.log(bad ? `\n${bad} falha(s), ${ok} ok` : `✔ ciclo de vida ok (${ok} verificações)`);
process.exit(bad ? 1 : 0);
