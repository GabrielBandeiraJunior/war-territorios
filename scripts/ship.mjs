// Publica tudo de uma vez: confere a sintaxe, faz o deploy na Cloudflare, commita e envia ao GitHub.
// Branches: 'main' = jogo no ar (deploy + release). Qualquer outra branch (ex.: 'futuro') só faz commit e push, sem deploy.
// Uso:  npm run ship -- "mensagem do commit"
//       npm run ship -- "mensagem" --release     (também publica uma nova versão do .exe no GitHub; por padrão sobe o PATCH)
//       npm run ship -- "mensagem" --release --minor   (recurso novo: 1.2.3 -> 1.3.0)
//       npm run ship -- "mensagem" --release --major   (mudança grande/incompatível: 1.2.3 -> 2.0.0)
//       Regras de quando usar cada uma: VERSIONING.md
import {execSync} from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
const root = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2),
  release = args.includes('--release'),
  bump = args.includes('--major') ? 'major' : args.includes('--minor') ? 'minor' : 'patch',
  msg = args
    .filter((a) => !['--release', '--major', '--minor', '--patch'].includes(a))
    .join(' ')
    .trim();
if (!msg) {
  console.error('Informe a mensagem do commit:  npm run ship -- "o que mudou"');
  process.exit(1);
}
const branch = execSync('git rev-parse --abbrev-ref HEAD', {cwd: root, encoding: 'utf8'}).trim(),
  live = branch === 'main';
if (!live && release) {
  console.error('--release só é permitido na branch main (você está em ' + branch + ').');
  process.exit(1);
}
const sh = (c, o = {}) => execSync(c, {stdio: 'inherit', cwd: root, ...o});
const localDate = () => {
  const d = new Date(),
    p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}; // data local (toISOString dava o dia seguinte à noite)
const out = (c) => execSync(c, {cwd: root, encoding: 'utf8'}).trim();
const step = (t) => console.log('\n\x1b[36m▶ ' + t + '\x1b[0m');
// Cópia atrasada em relação ao GitHub: para ANTES do deploy (senão o site iria ao ar sem o que outra sessão já publicou e o push falharia depois)
function checkRemote() {
  try {
    execSync('git fetch -q --tags origin', {cwd: root, stdio: 'pipe', timeout: 60000});
  } catch (e) {
    console.error('\nNão consegui consultar o GitHub; nada foi publicado.\n' + String(e.stderr || e.message).trim());
    process.exit(1);
  }
  if (!out('git branch -r --list origin/' + branch)) return; // branch nova, ainda não enviada
  const news = out('git log --format="%h %s" HEAD..origin/' + branch);
  if (!news) return;
  console.error(
    `\nSua cópia está atrasada: o GitHub tem ${news.split('\n').length} commit(s) que não estão aqui. Nada foi publicado.\n${news}\n\nCommite, junte com:  git pull --no-rebase origin ${branch}\ne rode o ship de novo.`,
  );
  process.exit(1);
}
step('Conferindo se a cópia está em dia com o GitHub');
checkRemote();
step('Conferindo a sintaxe');
const checkFiles = [
  ...['client', 'host', 'audio', 'news', 'world', 'semmar', 'data'].map((n) => 'public/' + n + '.js'),
  'src/index.js',
  'src/game.js',
  ...fs
    .readdirSync(path.join(root, 'local'))
    .filter((f) => f.endsWith('.mjs'))
    .map((f) => 'local/' + f),
];
for (const f of checkFiles) sh(`node --check ${f}`);
step('Conferindo a formatação e a lista de países sem mar');
sh('npm run format:check --silent');
sh('node scripts/semmar.mjs');
// versão que o site mostra no canto da tela: a próxima (com --release) ou a última publicada
let verTxt = '';
if (live) {
  try {
    const tags = out('gh release list --limit 100 --json tagName -q ".[].tagName"').split(/\s+/).filter(Boolean),
      last = tags
        .map((t) => t.replace(/^v/, '').split('.').map(Number))
        .filter((a) => a.length === 3)
        .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])
        .pop() || [1, 0, -1];
    verTxt = release ? (bump === 'major' ? `${last[0] + 1}.0.0` : bump === 'minor' ? `${last[0]}.${last[1] + 1}.0` : `${last[0]}.${last[1]}.${last[2] + 1}`) : last.join('.');
  } catch {}
}
if (live && release && verTxt) {
  // novidades mostradas ao jogador na primeira abertura depois de atualizar
  try {
    const f = path.join(root, 'public', 'changelog.js');
    let c = fs.readFileSync(f, 'utf8');
    const nl = c.includes('\r\n') ? '\r\n' : '\n',
      e = JSON.stringify({v: verTxt, d: localDate(), t: msg});
    if (!c.includes('"v":"' + verTxt + '"')) {
      c = c.replace('export const LOG=[' + nl, 'export const LOG=[' + nl + e + ',' + nl);
      fs.writeFileSync(f, c);
      console.log('Novidades: ' + verTxt + ' acrescentada ao changelog');
    }
  } catch (e) {
    console.warn('changelog não atualizado:', e.message);
  }
}
if (live) {
  checkRemote(); // de novo: alguém pode ter publicado durante as conferências
  step('Deploy na Cloudflare');
  sh('npm run deploy', {env: {...process.env, WAR_SITE_VERSION: verTxt}});
} else console.log('\nBranch ' + branch + ': sem deploy (só main vai ao ar).');
step('Commit');
sh('git add -A');
if (!out('git status --porcelain')) {
  console.log('Nada para commitar.');
} else {
  const m = msg.replace(/"/g, '\\"');
  sh(
    `git -c user.name="GabrielBandeiraJunior" -c user.email="gabrielbandeirajunior@users.noreply.github.com" commit -q -m "${m}" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"`,
  );
  console.log(out('git log --oneline -1'));
}
step('Push');
sh('git push -u origin ' + branch);
if (release) {
  step('Nova versão no GitHub (.exe, instalador e .zip)');
  sh(`npm run release -- "${verTxt || bump}" "${msg.replace(/"/g, '\\"')}"`, {cwd: path.join(root, 'local')});
}
console.log(live ? '\n\x1b[32m✔ Pronto: https://war-territorios.gbrlbjor.workers.dev\x1b[0m' : '\n\x1b[32m✔ Enviado para a branch ' + branch + ' (não foi ao ar)\x1b[0m');
