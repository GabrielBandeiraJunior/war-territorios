// Gera dist/WAR-Servidor.exe (Node SEA: o servidor + o jogo num único executável)
import {build} from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import {execSync} from 'node:child_process';
import {stale} from './procs.mjs';
const here = import.meta.dirname,
  dist = process.env.WAR_DIST ? path.resolve(process.env.WAR_DIST) : path.join(here, 'dist');
{
  const n = stale(dist);
  if (n) console.log('Fechei ' + n + ' WAR-Servidor.exe que ficou aberto (build/teste anterior)');
}
fs.rmSync(dist, {recursive: true, force: true});
fs.mkdirSync(dist, {recursive: true});
await build({
  entryPoints: [path.join(here, 'server.mjs')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  outfile: path.join(dist, 'server.cjs'),
  alias: {'cloudflare:workers': path.join(here, 'shim.mjs')},
  external: ['bufferutil', 'utf-8-validate'],
  define: {__WAR_VERSION__: JSON.stringify(process.env.WAR_VERSION || 'dev'), 'import.meta.dirname': JSON.stringify(path.join(here)), 'import.meta.url': '__importMetaUrl'},
  banner: {js: 'const __importMetaUrl=require("url").pathToFileURL(__filename).href;'},
  logLevel: 'warning',
});
const pub = path.join(here, '..', 'public'),
  assets = {};
for (const f of fs.readdirSync(pub)) if (/^[\w.-]+\.(html|js|png|jpg|webp|ico|webmanifest|woff2|ogg|mp3)$/.test(f)) assets[f] = path.join(pub, f); // tudo de public/ (exceto _headers)
fs.writeFileSync(
  path.join(dist, 'sea-config.json'),
  JSON.stringify({main: path.join(dist, 'server.cjs'), output: path.join(dist, 'sea.blob'), disableExperimentalSEAWarning: true, assets}),
);
execSync(`node --experimental-sea-config "${path.join(dist, 'sea-config.json')}"`, {stdio: 'inherit'});
const exe = path.join(dist, 'WAR-Servidor.exe');
fs.copyFileSync(process.execPath, exe);
// o node.exe vem assinado: injetar o jogo invalida a assinatura e o postject reclama ("Error while parsing the signature"). Tira a assinatura antes (entrada 4 do diretório de dados do PE).
function stripSignature(file) {
  const buf = fs.readFileSync(file),
    pe = buf.readUInt32LE(0x3c);
  if (buf.toString('latin1', pe, pe + 4) !== 'PE\0\0') return false;
  const opt = pe + 24,
    dd = opt + (buf.readUInt16LE(opt) === 0x20b ? 112 : 96) + 4 * 8,
    off = buf.readUInt32LE(dd),
    size = buf.readUInt32LE(dd + 4);
  if (!off || !size) return false;
  buf.writeUInt32LE(0, dd);
  buf.writeUInt32LE(0, dd + 4);
  buf.writeUInt32LE(0, opt + 64);
  fs.writeFileSync(file, off + size >= buf.length ? buf.subarray(0, off) : buf);
  return true;
}
console.log(stripSignature(exe) ? 'Assinatura do node.exe removida (o .exe do WAR não é assinado)' : 'node.exe sem assinatura');
// ícone e informações do .exe (antes de injetar o jogo)
const {rcedit} = await import('rcedit');
await rcedit(exe, {
  icon: path.join(here, 'assets', 'war.ico'),
  'version-string': {ProductName: 'WAR', FileDescription: 'WAR - Servidor local', CompanyName: 'WAR', OriginalFilename: 'WAR-Servidor.exe', InternalName: 'WAR-Servidor'},
});
execSync(`npx postject "${exe}" NODE_SEA_BLOB "${path.join(dist, 'sea.blob')}" --sentinel-fuse NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2`, {stdio: 'inherit', cwd: here});
{
  // subsistema GUI: o .exe abre sem janela de console (o jogo roda no navegador/janela de app)
  const buf = fs.readFileSync(exe),
    pe = buf.readUInt32LE(0x3c);
  if (buf.toString('latin1', pe, pe + 4) === 'PE\0\0') {
    buf.writeUInt16LE(2, pe + 24 + 68);
    fs.writeFileSync(exe, buf);
  }
}
console.log('OK', exe, (fs.statSync(exe).size / 1048576).toFixed(0) + ' MB');
