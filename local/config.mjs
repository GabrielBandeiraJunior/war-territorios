// Configuração e constantes do servidor local (um só lugar para porta, pastas, argumentos e cabeçalhos internos).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
export let sea = null;
try {
  const s = require('node:sea');
  if (s.isSea()) sea = s;
} catch {}

export const ARGS = process.argv.slice(2);
export const hasArg = (flag) => ARGS.includes(flag);
export const PORT = +((ARGS.find((a) => a.startsWith('--port=')) || '').slice(7) || process.env.PORT) || 8787;
export const STANDBY = hasArg('--standby');
export const LIVE = hasArg('--live');
export const NO_OPEN = hasArg('--no-open') || !!process.env.WAR_NO_OPEN; // WAR_NO_OPEN: testes e scripts nunca abrem janela
export const RETRY = hasArg('--retry');
export const TAKEOVER = (ARGS.find((a) => a.startsWith('--takeover=')) || '').slice(11);

export const VERSION = typeof __WAR_VERSION__ !== 'undefined' ? __WAR_VERSION__ : 'dev';
export const REPO = 'GabrielBandeiraJunior/war-territorios';
export const PUB = path.resolve(import.meta.dirname || '.', '../public');
export const EXE_DIR = sea ? path.dirname(process.execPath) : process.cwd();

// pasta onde ficam ranking.json e servidor.log: ao lado do .exe, ou em %LOCALAPPDATA%\WAR se ali não der para gravar
export const HOME = (() => {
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
  const a = req.socket.remoteAddress || '';
  return /^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(a) && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host || '');
};
export const hostOnly = (req) => isLoop(req) && csrfOk(req);

// como este mesmo programa é aberto de novo (no .exe ou com node)
export const relaunch = (args) => (sea ? [process.execPath, args] : [process.execPath, [process.argv[1], ...args]]);
const DROP_ON_RESPAWN = new Set(['--no-open', '--retry', '--standby']);
export const selfArgs = (extra = []) => [...ARGS.filter((x) => x.startsWith('--') && !DROP_ON_RESPAWN.has(x) && !x.startsWith('--takeover=')), ...extra];
