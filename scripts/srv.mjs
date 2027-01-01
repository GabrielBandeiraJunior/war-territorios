// Ajuda dos testes de navegador: empacota e sobe o servidor local numa porta livre. Uso: const s = await startServer(); ... s.stop()
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const here = new URL('../local/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '');
const freePort = () =>
  new Promise((ok) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => ok(p));
    });
  });
export async function startServer(env = {}) {
  const out = path.join(os.tmpdir(), 'war-teste-srv-' + process.pid + '.cjs'),
    {build} = createRequire(here + '/package.json')('esbuild');
  await build({
    entryPoints: [here + '/server.mjs'],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    outfile: out,
    logLevel: 'error',
    alias: {'cloudflare:workers': here + '/shim.mjs'},
    external: ['bufferutil', 'utf-8-validate'],
    define: {'import.meta.dirname': JSON.stringify(here), 'import.meta.url': JSON.stringify('file:///' + here.replace(/\\/g, '/') + '/server.mjs')},
  });
  const casa = fs.mkdtempSync(path.join(os.tmpdir(), 'war-teste-casa-'));
  const port = await freePort(),
    p = spawn(process.execPath, [out, '--port=' + port], {
      stdio: 'ignore',
      cwd: here,
      env: {...process.env, WAR_NO_OPEN: '1', WAR_HOME: casa, WAR_CONTA: 'http://127.0.0.1:1', WAR_UPDATE_FEED: 'http://127.0.0.1:1/', ...env},
    });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch('http://127.0.0.1:' + port + '/')).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  return {
    port,
    url: 'http://127.0.0.1:' + port + '/',
    stop() {
      p.kill();
      try {
        fs.unlinkSync(out);
        fs.rmSync(casa, {recursive: true, force: true, maxRetries: 3});
      } catch {}
    },
  };
}
export async function launchBrowser(opts = {}) {
  const {chromium} = require('playwright-core');
  for (const o of [{channel: 'msedge'}, {channel: 'chrome'}]) {
    try {
      const br = await chromium.launch({headless: true, ...opts, ...o}),
        novo = br.newContext.bind(br);
      br.newContext = (c = {}) => novo({locale: 'pt-BR', ...c}); // os testes leem os textos em português
      return br;
    } catch {}
  }
  throw new Error('nenhum Edge/Chrome encontrado');
}
