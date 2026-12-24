// Ferramenta do dono: dá um código secreto novo a quem perdeu a senha E o código. Grátis, pelo terminal.
//   node scripts/conta.mjs --preparar     uma vez: cria a chave do dono, guarda neste PC e envia ao Cloudflare
//   node scripts/conta.mjs fulano         mostra o código novo do usuário "fulano" (mande para ele; ele usa em "Esqueci a senha")
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
const arq = path.join(os.homedir(), '.war-conta-dono'),
  site = process.env.WAR_CONTA || 'https://war-territorios.gbrlbjor.workers.dev',
  a = process.argv[2];
if (!a) {
  console.log('Uso: node scripts/conta.mjs <usuário>   (ou --preparar, na primeira vez)');
  process.exit(1);
}
if (a === '--preparar') {
  const k = fs.existsSync(arq) ? fs.readFileSync(arq, 'utf8').trim() : crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(arq, k, {mode: 0o600});
  const r = spawnSync('npx wrangler secret put CONTA_ADMIN', {input: k + '\n', stdio: ['pipe', 'inherit', 'inherit'], shell: true});
  console.log(r.status ? 'Não consegui enviar a chave ao Cloudflare.' : 'Pronto: a chave está neste PC e no Cloudflare.');
  process.exit(r.status || 0);
}
if (!fs.existsSync(arq)) {
  console.log('Falta a chave do dono neste PC. Rode antes: node scripts/conta.mjs --preparar');
  process.exit(1);
}
const r = await fetch(site + '/api/conta/admin', {method: 'POST', body: JSON.stringify({user: a, chave: fs.readFileSync(arq, 'utf8').trim()})}),
  j = await r.json().catch(() => ({}));
console.log(j.ok ? `Código novo de ${a.toLowerCase()}: ${j.codigo}` : 'Não deu: ' + (j.erro || r.status));
process.exitCode = j.ok ? 0 : 1;
