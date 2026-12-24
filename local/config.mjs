// Configuração e constantes do servidor local (um só lugar para porta, pastas, argumentos e cabeçalhos internos).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
export let sea = null;
try {
  const s = require('node:sea');
  if (s.isSea()) sea = s;
} catch {}

export const ARGS = process.argv.slice(2);
export const hasArg = (flag) => ARGS.includes(flag);
const PORT_ARG = +((ARGS.find((a) => a.startsWith('--port=')) || '').slice(7) || process.env.PORT) || 0;
export const LIVE = hasArg('--live');
export const NO_OPEN = hasArg('--no-open') || !!process.env.WAR_NO_OPEN; // WAR_NO_OPEN: testes e scripts nunca abrem janela
export const RETRY = hasArg('--retry');
export const TAKEOVER = (ARGS.find((a) => a.startsWith('--takeover=')) || '').slice(11);
// Ao abrir o .exe (atalho, instalador) o servidor LIGA sozinho, numa porta livre (a partir de 8787). Scripts, testes e reinícios internos
// (--no-open, --retry, --takeover, --live, --standby, --start ou --port=) continuam como antes.
const OPENED_BY_USER = !!sea && !process.env.WAR_NO_OPEN && !hasArg('--start') && !hasArg('--standby') && !hasArg('--no-open') && !RETRY && !TAKEOVER && !LIVE && !PORT_ARG;
// FIRST_RUN (tela inicial com o botão "Ligar servidor") só existe para teste: WAR_FIRST_RUN=1
export const FIRST_RUN = !!process.env.WAR_FIRST_RUN && !hasArg('--start') && !hasArg('--standby') && !hasArg('--no-open') && !RETRY && !TAKEOVER && !LIVE && !PORT_ARG;
export const STANDBY = hasArg('--standby') || FIRST_RUN;

// portas que já têm alguém escutando (qualquer endereço): netstat, para não cair em cima de outro programa
function listeningPorts() {
  try {
    const out = execFileSync('netstat', ['-ano', '-p', 'TCP'], {encoding: 'utf8', timeout: 4000, windowsHide: true});
    const s = new Set();
    for (const l of out.split(/\r?\n/)) {
      const m = l.match(/^\s*TCP\s+\S+:(\d+)\s+\S+\s+LISTENING/i);
      if (m) s.add(+m[1]);
    }
    return s;
  } catch {
    return new Set();
  }
}
// primeira porta livre a partir de 8787 (a própria 8787 se estiver livre)
export function freePort(from = 8787) {
  const used = listeningPorts();
  for (let p = from; p < from + 200; p++) if (!used.has(p)) return p;
  return from;
}
export const PORT = PORT_ARG || (FIRST_RUN || OPENED_BY_USER ? freePort(8787) : 8787);

export const VERSION = process.env.WAR_FAKE_VERSION || (typeof __WAR_VERSION__ !== 'undefined' ? __WAR_VERSION__ : 'dev'); // WAR_FAKE_VERSION: só para o teste
// versão antiga rodando por trás da instalada (versoes.mjs): "pid:porta" de quem atende os jogadores
const [BEHIND_PID, BEHIND_PORT] = (process.env.WAR_BEHIND || '').split(':').map(Number);
export const BEHIND = BEHIND_PID ? {pid: BEHIND_PID, port: BEHIND_PORT} : null;
export const CONTA_URL = process.env.WAR_CONTA || 'https://war-territorios.gbrlbjor.workers.dev'; // onde ficam as contas dos jogadores
export const REPO = 'GabrielBandeiraJunior/war-territorios';
export const PUB = path.resolve(import.meta.dirname || '.', '../public');
export const EXE_DIR = sea ? path.dirname(process.execPath) : process.cwd();

// pasta onde ficam ranking.json e servidor.log: ao lado do .exe, ou em %LOCALAPPDATA%\WAR se ali não der para gravar
export const HOME = (() => {
  if (process.env.WAR_HOME) return process.env.WAR_HOME;
  try {
    fs.accessSync(EXE_DIR, fs.constants.W_OK);
    return EXE_DIR;
  } catch {
    const h = path.join(process.env.LOCALAPPDATA || os.homedir(), 'WAR');
    fs.mkdirSync(h, {recursive: true});
    return h;
  }
})();

export const LOOP_IP = '127.0.0.1';
export const localUrl = (port = PORT, p = '') => `http://${LOOP_IP}:${port}${p}`;
export const ROOM_ID = /^[a-z0-9]{3,12}$/;
export const CSRF_HEADER = {'x-war': '1'}; // POST do próprio painel (anti-CSRF)
export const INTERNAL_HEADER = {'x-war-internal': '1'}; // conversa entre o servidor novo e o antigo (só em loopback)
export const SEMVER = /^\d+\.\d+\.\d+$/;

// anti-CSRF: um site qualquer aberto no navegador não pode mandar POST para o servidor local
export const csrfOk = (req) => req.headers['x-war'] === '1' && (req.headers['sec-fetch-site'] || 'same-origin') !== 'cross-site';
export const isLoop = (req) => {
  if (req.headers['x-war-from'] === 'rede') return false; // veio de outro PC, repassado por outro processo deste (só tira permissão, nunca dá)
  const a = req.socket.remoteAddress || '';
  return /^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(a) && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host || '');
};
export const hostOnly = (req) => isLoop(req) && csrfOk(req);

// como este mesmo programa é aberto de novo (no .exe ou com node)
export const relaunch = (args) => (sea ? [process.execPath, args] : [process.execPath, [process.argv[1], ...args]]);
// (selfArgs fica abaixo de PORT, que já existe aqui)
const DROP_ON_RESPAWN = new Set(['--no-open', '--retry', '--standby']);
export const selfArgs = (extra = []) => [
  ...ARGS.filter((x) => x.startsWith('--') && !DROP_ON_RESPAWN.has(x) && !x.startsWith('--takeover=') && x !== '--start'),
  ...(ARGS.some((x) => x.startsWith('--port=')) ? [] : ['--port=' + PORT]), // a porta escolhida na 1ª abertura vale para quem sobe depois
  ...extra,
];
