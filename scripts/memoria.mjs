// Memória do check: uma etapa que já passou com exatamente os mesmos arquivos não precisa rodar de novo.
// A chave é o conteúdo de tudo o que a etapa usa; qualquer mudança neles faz a etapa rodar. TUDO=1 ignora a memória.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const ARQ = 'scripts/ui-out/check-passou.json',
  DIAS = 7; // depois disso roda de novo, mesmo sem mudança
let passou = {};
try {
  passou = JSON.parse(fs.readFileSync(ARQ, 'utf8'));
} catch {}
const sha = (x) => createHash('sha1').update(x).digest('hex');
const conteudo = {};
// build.js só muda o número da versão a cada publicação: não conta
const lido = (f) => (conteudo[f] ??= f === 'public/build.js' ? '' : sha(fs.readFileSync(f)));
// arquivos importados, direto ou não
export function importados(inicio) {
  const vistos = new Set(),
    fila = [inicio];
  for (const f of fila) {
    if (vistos.has(f) || !fs.existsSync(f)) continue;
    vistos.add(f);
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) fila.push(path.posix.join(path.posix.dirname(f), m[1]));
  }
  return vistos;
}
const pasta = (d) =>
  fs
    .readdirSync(d, {withFileTypes: true})
    .filter((e) => e.isFile() && !/\.(log|zip)/.test(e.name))
    .map((e) => d + '/' + e.name);
let todos = null;
// etapas que abrem o servidor, o navegador, outro processo ou leem arquivos dependem de tudo; as outras, só do que importam
function arquivos(j) {
  const f = 'scripts/' + j.args[0] + '.mjs';
  if (j.args[0] === 'extremo') return [...new Set([...importados(f), ...importados('src/index.js')])]; // empacota só o servidor
  if (j.tipo !== 'cpu' || /child_process|readFile|readdir|srv\.mjs|import\([^'"]/.test(fs.readFileSync(f, 'utf8')))
    return (todos ??= [...['public', 'src', 'local', 'scripts'].flatMap(pasta), 'package.json']);
  return [...importados(f)];
}
export const chave = (j) =>
  j.args
    ? sha(
        [
          process.version,
          ...j.args,
          ...arquivos(j)
            .filter((f) => !/changelog\.js$|ranking\.json$/.test(f))
            .sort()
            .map((f) => f + lido(f)),
        ].join('\n'),
      )
    : null;
export const jaPassou = (k) => !process.env.TUDO && k && Date.now() - (passou[k] || 0) < DIAS * 864e5;
// só vale se os arquivos não mudaram enquanto a etapa rodava
export function anota(j, k) {
  if (!k) return;
  for (const f in conteudo) delete conteudo[f];
  todos = null;
  if (chave(j) !== k) return;
  passou[k] = Date.now();
  for (const x in passou) if (Date.now() - passou[x] > DIAS * 864e5) delete passou[x];
  fs.mkdirSync(path.dirname(ARQ), {recursive: true});
  fs.writeFileSync(ARQ, JSON.stringify(passou));
}
