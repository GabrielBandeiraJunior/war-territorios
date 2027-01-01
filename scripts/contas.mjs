// Contas: regras do serviço (senha, código, trocas, bloqueio, passe) com SQLite de verdade, e o reconhecimento do jogador na sala pela conta.
import {createRequire} from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
const local = path.resolve(import.meta.dirname, '../local'),
  {build} = createRequire(pathToFileURL(path.join(local, 'package.json')))('esbuild'),
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'war-contas-'));
await build({
  entryPoints: [path.resolve(import.meta.dirname, '../src/index.js')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: tmp + '/w.mjs',
  logLevel: 'error',
  alias: {'cloudflare:workers': path.join(local, 'shim.mjs')},
});
const {Contas, default: worker} = await import(pathToFileURL(tmp + '/w.mjs').href);
let ok = 0,
  bad = 0;
const t = (n, c, x = '') => (c ? ok++ : (bad++, console.log('✘ FALHOU:', n, x)));
const db = new DatabaseSync(':memory:'),
  sql = {
    exec(q, ...a) {
      const s = db.prepare(q),
        r = /^(SELECT|.*RETURNING)/s.test(q) ? s.all(...a) : (s.run(...a), []);
      return {toArray: () => r};
    },
  };
const env = {CONTA_ADMIN: 'chave-de-teste-com-mais-de-20-letras'},
  obj = new Contas({storage: {sql}}, env);
env.CONTAS = {idFromName: (n) => n, get: () => ({fetch: (u, i) => obj.fetch(new Request(u, i))})};
const api = async (op, b, ip = '1.1.1.1', h = {}) => {
  const r = await worker.fetch(new Request('https://war.exemplo/api/conta/' + op, {method: 'POST', body: JSON.stringify(b), headers: {'cf-connecting-ip': ip, ...h}}), env);
  return {s: r.status, ...(await r.json())};
};
const aud = '26.5.6.7:8787';
const a = await api('criar', {user: 'Fulano', senha: 'segredo-1', aud});
t('cria conta e mostra o código', a.ok && a.user === 'fulano' && /^([2-9A-Z]{4}-){3}[2-9A-Z]{4}$/.test(a.codigo) && a.volta === 'http://' + aud, JSON.stringify(a));
t('usuário repetido', (await api('criar', {user: 'fulano', senha: 'outrasenha', aud})).s === 409);
t('senha curta', !(await api('criar', {user: 'beltrano', senha: '123', aud})).ok);
t('usuário inválido', !(await api('criar', {user: 'a b~', senha: 'segredo-1', aud})).ok);
const linha = JSON.stringify(db.prepare('SELECT * FROM conta').all()) + JSON.stringify(db.prepare('SELECT * FROM falha').all());
t(
  'não guarda senha, código nem endereço em claro',
  !linha.includes('segredo-1') && !linha.includes(a.codigo) && !linha.includes(a.codigo.replace(/-/g, '')) && !linha.includes('1.1.1.1'),
);
const quem = async (passe, d = aud) => (await api('passe', {passe, aud: d})).user;
t('passe vale no endereço certo', (await quem(a.passe)) === 'fulano');
t('passe não vale em outro servidor', !(await quem(a.passe, '26.9.9.9:8787')));
t('passe adulterado não vale', !(await quem(a.passe.replace('fulano', 'outrem'))) && !(await quem(a.passe.replace(/.$/, (c) => (c === '0' ? '1' : '0')))));
for (const x of ['site-falso.com', '8.8.8.8:80', 'localhost.falso.com', '26.1.1.1@falso.com', '10.0.0.1:80/x'])
  t('não devolve o login para ' + x, !(await api('entrar', {user: 'fulano', senha: 'segredo-1', aud: x})).ok);
t('outra página não usa o login', (await api('entrar', {user: 'fulano', senha: 'segredo-1', aud}, '1.1.1.1', {origin: 'https://falso.com'})).s === 403);
const e = await api('entrar', {user: ' FULANO ', senha: 'segredo-1', aud: 'localhost:8787'});
t('entra com usuário e senha', e.ok && !e.codigo && e.volta === 'http://localhost:8787');
const e1 = await api('entrar', {user: 'fulano', senha: 'errada-1', aud}),
  e2 = await api('entrar', {user: 'naoexiste', senha: 'errada-1', aud});
t('mesmo erro para senha errada e usuário inexistente', e1.s === 401 && e1.erro === e2.erro);
// trocar com a senha atual
const tr = await api('trocar', {user: 'fulano', senha: 'segredo-1', nova: 'segredo-2', aud});
t('troca com a senha atual, sem mudar o código', tr.ok && !tr.codigo);
t('passes antigos caem depois da troca', !(await quem(a.passe)) && (await quem(tr.passe)) === 'fulano');
t('senha antiga não entra', !(await api('entrar', {user: 'fulano', senha: 'segredo-1', aud})).ok);
// código secreto: digitado sem traço e em minúsculas também serve; dois usos ao mesmo tempo, só um passa
const cod = a.codigo.replace(/-/g, ' ').toLowerCase(),
  dois = await Promise.all([api('recuperar', {user: 'fulano', codigo: cod, nova: 'segredo-3', aud}), api('recuperar', {user: 'fulano', codigo: cod, nova: 'segredo-4', aud})]),
  rec = dois.find((x) => x.ok);
t('código serve uma vez só', dois.filter((x) => x.ok).length === 1 && rec.codigo && rec.codigo !== a.codigo, JSON.stringify(dois));
t('código usado não vale mais', !(await api('recuperar', {user: 'fulano', codigo: a.codigo, nova: 'segredo-5', aud})).ok);
t('senha nova entra', (await api('entrar', {user: 'fulano', senha: dois[0].ok ? 'segredo-3' : 'segredo-4', aud})).ok);
// bloqueio
const tent = await Promise.all([...Array(12)].map(() => api('entrar', {user: 'fulano', senha: 'chute-123', aud}, '2.2.2.2')));
t('bloqueia depois de 5 erros, mesmo simultâneos', tent.filter((x) => x.s === 401).length === 5 && tent.filter((x) => x.s === 429).length === 7, tent.map((x) => x.s).join());
const certa = dois[0].ok ? 'segredo-3' : 'segredo-4';
t('bloqueado não entra nem com a senha certa', (await api('entrar', {user: 'fulano', senha: certa, aud}, '2.2.2.2')).s === 429);
t('o dono, de outra rede, continua entrando', (await api('entrar', {user: 'fulano', senha: certa, aud}, '3.3.3.3')).ok);
db.prepare('UPDATE falha SET ate = ?').run(Date.now() - 1);
t('libera depois do prazo', (await api('entrar', {user: 'fulano', senha: certa, aud}, '2.2.2.2')).ok);
// dono redefine
t('ferramenta do dono exige a chave', (await api('admin', {user: 'fulano', chave: 'x'})).s === 403);
const ad = await api('admin', {user: 'fulano', chave: env.CONTA_ADMIN});
t('dono gera código novo e ele funciona', ad.ok && (await api('recuperar', {user: 'fulano', codigo: ad.codigo, nova: 'segredo-9', aud})).ok);
delete env.CONTA_ADMIN;
t('sem chave configurada a ferramenta fica desligada', (await api('admin', {user: 'fulano', chave: ''}, '4.4.4.4')).s === 403);
// Google: chaves de mentira no lugar das do Google, assinando tokens de verdade
const par = await crypto.subtle.generateKey({name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'}, true, ['sign', 'verify']),
  pub = {...(await crypto.subtle.exportKey('jwk', par.publicKey)), kid: 'k1'};
globalThis.fetch = async () => new Response(JSON.stringify({keys: [pub]}));
const u64 = (x) => Buffer.from(x).toString('base64url');
const token = async (c = {}) => {
  const corpo =
    u64(JSON.stringify({alg: 'RS256', kid: 'k1'})) +
    '.' +
    u64(JSON.stringify({iss: 'https://accounts.google.com', aud: 'cli', sub: '123', exp: Date.now() / 1000 + 600, email: 'x@y.z', ...c}));
  return corpo + '.' + u64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', par.privateKey, new TextEncoder().encode(corpo))));
};
const g = async (b, c) => api('google', {credencial: await token(c), aud, ...b}, '5.5.5.5');
t('sem o ID configurado o Google fica desligado', (await api('config', {})).google === '' && (await g({})).s === 401);
env.GOOGLE_CLIENT_ID = 'cli';
t('o site informa o ID', (await api('config', {})).google === 'cli');
t('token de outro site não vale', (await g({}, {aud: 'outro'})).s === 401);
t('token vencido não vale', (await g({}, {exp: 1})).s === 401);
t('token adulterado não vale', (await api('google', {credencial: (await token()).replace(/.{8}$/, 'AAAAAAAA'), aud})).s === 401);
t('primeira vez pede o usuário', (await g({})).falta === 'usuario');
const gn = await g({user: 'googlero'});
t('cria a conta com o usuário escolhido', gn.ok && gn.user === 'googlero' && (await quem(gn.passe)) === 'googlero', JSON.stringify(gn));
t('da segunda vez entra direto', (await g({})).user === 'googlero');
t('conta só do Google não entra por senha', (await api('entrar', {user: 'googlero', senha: '', aud}, '5.5.5.5')).s === 401);
t('não toma conta de outra pessoa', (await g({user: 'fulano'}, {sub: '456'})).s === 409 && (await g({user: 'fulano', senha: 'chute-000'}, {sub: '456'})).s === 401);
const lg = await g({user: 'fulano', senha: 'segredo-9'}, {sub: '456'});
t('com a senha liga a conta antiga', lg.ok && lg.user === 'fulano' && (await g({}, {sub: '456'})).user === 'fulano', JSON.stringify(lg));
const tudo = JSON.stringify(db.prepare('SELECT * FROM google').all());
t('não guarda e-mail nem o número do Google', !tudo.includes('x@y.z') && !tudo.includes('"123"'));
env.LOCAL = true;
t('servidor de casa não recebe senha', (await api('entrar', {user: 'fulano', senha: 'segredo-9', aud})).s === 404);
fs.rmSync(tmp, {recursive: true, force: true});
console.log(bad ? `✘ ${bad} falha(s), ${ok} ok` : `✔ ${ok} verificações: contas`);
process.exit(bad ? 1 : 0);
