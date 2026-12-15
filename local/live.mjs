// Servidor de desenvolvimento: public/ recarrega o navegador sozinho; mudanças em src/ reiniciam o servidor.
import {build} from 'esbuild';
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const here = import.meta.dirname,
  out = path.join(here, 'dist', 'live.cjs'),
  port = process.argv.find((a) => a.startsWith('--port=')) || '--port=8800';
fs.mkdirSync(path.join(here, 'dist'), {recursive: true});
let child = null,
  t;
async function start() {
  try {
    await build({
      entryPoints: [path.join(here, 'server.mjs')],
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node22',
      outfile: out,
      logLevel: 'error',
      alias: {'cloudflare:workers': path.join(here, 'shim.mjs')},
      external: ['bufferutil', 'utf-8-validate'],
      define: {'import.meta.dirname': JSON.stringify(here), 'import.meta.url': JSON.stringify('file:///' + here.replace(/\\/g, '/') + '/server.mjs')},
    });
  } catch (e) {
    console.error('erro no build — corrija e salve de novo');
    return;
  }
  if (child) child.kill();
  child = spawn(process.execPath, [out, '--live', port, ...(process.argv.includes('--open') ? [] : ['--no-open'])], {stdio: 'inherit'});
}
await start();
fs.watch(path.join(here, '..', 'src'), {recursive: true}, () => {
  clearTimeout(t);
  t = setTimeout(() => {
    console.log('\n[src mudou: reiniciando servidor]');
    start();
  }, 300);
});
process.on('SIGINT', () => {
  child && child.kill();
  process.exit();
});
