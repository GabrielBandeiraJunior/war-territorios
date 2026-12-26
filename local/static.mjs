// Arquivos estáticos (public/) e modo ao vivo (--live: recarrega o navegador quando algo em public/ muda).
import fs from 'node:fs';
import path from 'node:path';
import {sea, PUB, LIVE} from './config.mjs';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
};
export const STATIC_NAME = /^[\w.-]+\.(html|js|png|jpg|webp|ico|webmanifest|woff2|ogg|mp3)$/;

function asset(name) {
  try {
    if (sea) return Buffer.from(sea.getRawAsset ? sea.getRawAsset(name) : sea.getAsset(name));
  } catch {}
  try {
    return fs.readFileSync(path.join(PUB, name));
  } catch {
    return null;
  }
}

const liveClients = new Set();
if (LIVE) {
  let t;
  try {
    fs.watch(PUB, {recursive: true}, () => {
      clearTimeout(t);
      t = setTimeout(() => {
        for (const r of liveClients) r.write('data: reload\n\n');
      }, 150);
    });
  } catch (e) {
    console.error('fs.watch falhou', e);
  }
  setInterval(() => {
    for (const r of liveClients) r.write(': ping\n\n');
  }, 20000);
}
const LIVE_JS = '<script>new EventSource("/__live").onmessage=()=>location.reload()</script>';

export function serveLive(req, res) {
  res.writeHead(200, {'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive'});
  res.write('retry: 1000\n\n');
  liveClients.add(res);
  req.on('close', () => liveClients.delete(res));
}

export function serveStatic(req, res) {
  let p = new URL(req.url, 'http://x').pathname;
  if (p === '/') p = '/index.html';
  const name = p.slice(1);
  if (!STATIC_NAME.test(name)) return false;
  let b = asset(name);
  if (!b) return false;
  if (LIVE && name === 'index.html') b = Buffer.from(b.toString().replace('</body>', LIVE_JS + '</body>'));
  res.writeHead(200, {
    'content-type': TYPES[path.extname(name)] || 'application/octet-stream',
    'cache-control': 'no-cache',
    'x-content-type-options': 'nosniff',
  });
  res.end(b);
  return true;
}
