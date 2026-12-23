// Nada fica em segundo plano: a janela do jogo mantém uma conexão aberta com o servidor (/api/presence);
// quando a última janela deste PC fecha, o processo encerra.
import {S} from './state.mjs';
import {NO_OPEN, RETRY} from './config.mjs';

const env = +process.env.WAR_PRESENCE_MS || 0; // só para o teste
const ON = !!env || !process.env.WAR_NO_OPEN;
const GRACE = env || 12000; // cobre F5, reabrir a janela (placa de vídeo) e reinício do servidor
const FIRST = env ? env * 3 : 180000; // janela que nunca apareceu
const open = new Set();
let timer = null;

function arm(ms) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (!open.size && !S.retired) process.exit(0);
  }, ms);
  timer.unref();
}

export function presence(req, res) {
  res.writeHead(200, {'content-type': 'text/event-stream', 'cache-control': 'no-store'});
  res.write('retry: 1000\n\n');
  open.add(res);
  clearTimeout(timer);
  req.on('close', () => {
    open.delete(res);
    if (ON && !open.size) arm(GRACE);
  });
}

// ao trocar de processo: solta as janelas para reconectarem no novo
export function dropPresence() {
  for (const r of open) r.end();
}

export function initPresence() {
  if (ON && (!NO_OPEN || RETRY || env)) arm(FIRST);
}
