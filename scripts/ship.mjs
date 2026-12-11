// Publica tudo de uma vez: confere a sintaxe, faz o deploy na Cloudflare, commita e envia ao GitHub.
// Branches: 'main' = jogo no ar (deploy + release). Qualquer outra branch (ex.: 'futuro') só faz commit e push, sem deploy.
// Uso:  npm run ship -- "mensagem do commit"
//       npm run ship -- "mensagem" --release     (também publica uma nova versão do .exe no GitHub)
import {execSync} from 'node:child_process';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const args=process.argv.slice(2),release=args.includes('--release'),msg=args.filter(a=>a!=='--release').join(' ').trim();
if(!msg){console.error('Informe a mensagem do commit:  npm run ship -- "o que mudou"');process.exit(1)}
const branch=execSync('git rev-parse --abbrev-ref HEAD',{cwd:root,encoding:'utf8'}).trim(),live=branch==='main';
if(!live&&release){console.error('--release só é permitido na branch main (você está em '+branch+').');process.exit(1)}
const sh=(c,o={})=>execSync(c,{stdio:'inherit',cwd:root,...o});
const out=c=>execSync(c,{cwd:root,encoding:'utf8'}).trim();
const step=t=>console.log('\n\x1b[36m▶ '+t+'\x1b[0m');
step('Conferindo a sintaxe');
for(const f of['public/client.js','public/world.js','public/data.js','src/index.js','src/game.js'])sh(`node --check ${f}`);
if(live){step('Deploy na Cloudflare');sh('npm run deploy')}else console.log('\nBranch '+branch+': sem deploy (só main vai ao ar).');
step('Commit');
sh('git add -A');
if(!out('git status --porcelain')){console.log('Nada para commitar.')}
else{
  const m=msg.replace(/"/g,'\\"');
  sh(`git -c user.name="GabrielBandeiraJunior" -c user.email="gabrielbandeirajunior@users.noreply.github.com" commit -q -m "${m}" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`);
  console.log(out('git log --oneline -1'))}
step('Push');
sh('git push -u origin '+branch);
if(release){step('Nova versão no GitHub (.exe, instalador e .zip)');sh(`npm run release -- "" "${msg.replace(/"/g,'\\"')}"`,{cwd:path.join(root,'local')})}
console.log(live?'\n\x1b[32m✔ Pronto: https://war-territorios.gbrlbjor.workers.dev\x1b[0m':'\n\x1b[32m✔ Enviado para a branch '+branch+' (não foi ao ar)\x1b[0m');
