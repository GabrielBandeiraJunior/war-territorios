// Log em arquivo (servidor.log) com data/hora e nível por linha; gira sozinho quando passa de ~400 KB (guarda 2 anteriores).
import fs from 'node:fs';
import path from 'node:path';
import util from 'node:util';
import {HOME, BEHIND} from './config.mjs';

export const logFile = path.join(HOME, BEHIND ? 'servidor-versao-antiga.log' : 'servidor.log');
const MAX_BYTES = 400000;
const pad = (n) => String(n).padStart(2, '0');
export const stamp = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

function rotate() {
  try {
    if (fs.statSync(logFile).size < MAX_BYTES) return;
    fs.rmSync(logFile + '.2', {force: true});
    if (fs.existsSync(logFile + '.1')) fs.renameSync(logFile + '.1', logFile + '.2');
    fs.renameSync(logFile, logFile + '.1');
  } catch {} // outro processo pode estar com o arquivo aberto: tenta de novo na próxima
}

const fmt = (a) => (typeof a === 'string' ? a : a instanceof Error ? a.stack || String(a) : util.inspect(a, {depth: 3, breakLength: 160}));
export function write(level, args) {
  try {
    rotate();
    const head = `${stamp()} [${level}] [${process.pid}] `;
    const lines = args
      .map(fmt)
      .join(' ')
      .split('\n')
      .filter((l) => l.trim());
    fs.appendFileSync(logFile, lines.map((l) => head + l).join('\n') + '\n'); // cada linha leva data/hora (os avisos do servidor têm várias)
  } catch {}
}

// últimas linhas do log (para a tela de status e para mostrar por que o servidor não religou)
export function logTail(lines = 200) {
  try {
    return fs.readFileSync(logFile, 'utf8').trimEnd().split('\n').slice(-lines);
  } catch {
    return [];
  }
}
export const lastErrorLine = () =>
  logTail(40)
    .filter((l) => /\[(ERROR|FATAL)\]/.test(l))
    .slice(-1)[0] || logTail(4).join(' | ').slice(-300);

export function installLogger() {
  for (const [method, level] of [
    ['log', 'INFO'],
    ['info', 'INFO'],
    ['warn', 'WARN'],
    ['error', 'ERROR'],
  ]) {
    const orig = console[method].bind(console);
    console[method] = (...a) => {
      write(level, a);
      try {
        orig(...a);
      } catch {}
    };
  }
  process.on('uncaughtException', (e) => {
    write('FATAL', [e]);
    process.exit(1);
  });
}
