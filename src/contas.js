// Contas dos jogadores (opcionais): usuário + senha, e um código secreto para quem esquecer a senha. Ficam só no site (Durable Object com SQLite).
// Nunca guarda senha nem código em claro. O navegador recebe um "passe" assinado, válido só para o endereço de onde o jogador veio.
import {DurableObject} from 'cloudflare:workers';

const ITER = 100000, // o máximo que o Workers aceita no PBKDF2
  WAIT = 10 * 60000,
  DIAS = 90 * 864e5,
  ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // sem 0/O e 1/I
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (s) => new Uint8Array((s.match(/../g) || []).map((x) => parseInt(x, 16)));
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const same = (a, b) => {
  let d = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
  return d === 0;
};
const derive = async (senha, sal) =>
  hex(
    await crypto.subtle.deriveBits(
      {name: 'PBKDF2', hash: 'SHA-256', salt: unhex(sal), iterations: ITER},
      await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']),
      256,
    ),
  );
const novoCodigo = () =>
  [...rnd(16)]
    .map((x) => ABC[x & 31])
    .join('')
    .replace(/(.{4})(?=.)/g, '$1-');
const limpo = (c) =>
  String(c || '')
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '');

// endereço de um servidor do WAR: o próprio site, este PC ou uma rede particular (casa, Radmin, Hamachi, Tailscale). Nunca um site qualquer.
export function origem(aud, site) {
  if (!aud || aud === site) return 'https://' + site;
  const m = /^(localhost|\d{1,3}(?:\.\d{1,3}){3})(?::\d{1,5})?$/.exec(aud);
  if (!m) return '';
  if (m[1] === 'localhost' || m[1] === '127.0.0.1') return 'http://' + aud;
  const [a, b] = m[1].split('.').map(Number);
  return a === 10 || a === 25 || a === 26 || (a === 192 && b === 168) || (a === 172 && b > 15 && b < 32) || (a === 100 && b > 63 && b < 128) ? 'http://' + aud : '';
}

// Login com o Google: o navegador manda o token assinado pelo Google; aqui se confere a assinatura, para quem foi emitido e o prazo.
// Do Google só se usa o número da pessoa (sub), guardado embaralhado. E-mail, nome e foto são ignorados.
const b64 = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const jdec = (s) => JSON.parse(new TextDecoder().decode(b64(s)));
let chavesG = {t: 0, k: []};
async function chaveGoogle(kid) {
  let k = chavesG.k.find((x) => x.kid === kid);
  // busca de novo se venceu ou se o Google trocou de chave (no máximo uma vez por minuto)
  if (Date.now() - chavesG.t > 36e5 || (!k && Date.now() - chavesG.t > 6e4)) {
    const r = await fetch('https://www.googleapis.com/oauth2/v3/certs');
    if (!r.ok) throw Error('certs ' + r.status);
    chavesG = {t: Date.now(), k: (await r.json()).keys || []};
    k = chavesG.k.find((x) => x.kid === kid);
  }
  return k;
}
export async function conferirGoogle(token, cliente) {
  try {
    const [h, p, s, x] = String(token || '').split('.');
    if (!cliente || !s || x !== undefined) return '';
    const cab = jdec(h),
      c = jdec(p);
    if (cab.alg !== 'RS256') return '';
    if (!['accounts.google.com', 'https://accounts.google.com'].includes(c.iss) || c.aud !== cliente || !(c.exp * 1000 > Date.now()) || !c.sub) return '';
    const jwk = await chaveGoogle(cab.kid);
    if (!jwk) return '';
    const k = await crypto.subtle.importKey('jwk', jwk, {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'}, false, ['verify']);
    return (await crypto.subtle.verify('RSASSA-PKCS1-v1_5', k, b64(s), enc.encode(h + '.' + p))) ? String(c.sub) : '';
  } catch {
    return '';
  }
}

export class Contas extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS conta (user TEXT PRIMARY KEY, sal TEXT, senha TEXT, codigo TEXT, ver INTEGER, em INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS falha (k TEXT PRIMARY KEY, n INTEGER, ate INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS chave (id INTEGER PRIMARY KEY, v TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS google (id TEXT PRIMARY KEY, user TEXT UNIQUE)');
    this.sql.exec('INSERT OR IGNORE INTO chave VALUES (1, ?)', hex(rnd(32)));
    this.chave = this.um('SELECT v FROM chave WHERE id = 1').v;
  }
  um(q, ...a) {
    return this.sql.exec(q, ...a).toArray()[0];
  }
  async sign(s) {
    const k = await crypto.subtle.importKey('raw', unhex(this.chave), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
    return hex(await crypto.subtle.sign('HMAC', k, enc.encode(s)));
  }
  // contagem de tentativas dentro de uma janela de 10 min (ou do prazo dado)
  cheio(k, max) {
    const f = this.um('SELECT n, ate FROM falha WHERE k = ?', k);
    return !!f && f.ate > Date.now() && f.n >= max;
  }
  conta(k, prazo = WAIT) {
    const t = Date.now();
    this.sql.exec('DELETE FROM falha WHERE ate <= ?', t);
    this.sql.exec('INSERT INTO falha VALUES (?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = n + 1', k, t + prazo);
  }
  async passe(user, ver, aud) {
    const exp = Date.now() + DIAS;
    return [user, ver, exp, await this.sign(['passe', user, ver, exp, aud].join('|'))].join('~');
  }
  async fetch(req) {
    const u = new URL(req.url),
      out = (o, s = 200) => new Response(JSON.stringify(o), {status: s, headers: {'content-type': 'application/json', 'cache-control': 'no-store'}}),
      erro = (e, s = 400) => out({ok: false, erro: e}, s);
    let m;
    try {
      m = JSON.parse((await req.text()).slice(0, 6000)) || {};
    } catch {
      return erro('Pedido inválido.');
    }
    const op = u.pathname.slice(1),
      user = String(m.user || '')
        .trim()
        .toLowerCase(),
      senha = String(m.senha || ''),
      nova = String(m.nova || ''),
      aud = String(m.aud || ''),
      ip = await sha(this.chave + '|' + (req.headers.get('x-ip') || '')); // o endereço de quem tenta nunca é guardado em claro
    if (op === 'passe') {
      const p = String(m.passe || '').split('~');
      if (p.length !== 4 || !(+p[2] > Date.now()) || !same(p[3], await this.sign(['passe', p[0], p[1], p[2], aud].join('|')))) return out({});
      const c = this.um('SELECT ver FROM conta WHERE user = ?', p[0]);
      return out(c && c.ver === +p[1] ? {user: p[0]} : {});
    }
    if (op === 'admin') {
      const k = this.env.CONTA_ADMIN || '';
      if (k.length < 20 || this.cheio('adm|' + ip, 5)) return erro('Indisponível.', 403);
      if (!same(await sha(String(m.chave || '')), await sha(k))) {
        this.conta('adm|' + ip);
        return erro('Indisponível.', 403);
      }
      if (!this.um('SELECT 1 AS x FROM conta WHERE user = ?', user)) return erro('Esse usuário não existe.', 404);
      const codigo = novoCodigo();
      this.sql.exec('UPDATE conta SET codigo = ? WHERE user = ?', await sha(user + '|' + limpo(codigo)), user);
      this.sql.exec("DELETE FROM falha WHERE k = ? OR k LIKE 'c|' || ? || '|%'", 'u|' + user, user);
      return out({ok: true, codigo});
    }
    if (!['criar', 'entrar', 'recuperar', 'trocar', 'google'].includes(op)) return erro('Pedido inválido.', 404);
    const volta = origem(aud, m.site);
    if (!volta) return erro('Este endereço não pode usar contas.');
    const ruimUser = /^[a-z0-9][a-z0-9_.-]{2,15}$/.test(user) ? '' : 'Usuário: de 3 a 16 letras sem acento, números, ponto, traço ou sublinhado.';
    let gid = '';
    if (op === 'google') {
      const sub = await conferirGoogle(m.credencial, this.env.GOOGLE_CLIENT_ID);
      if (!sub) return erro('O Google não confirmou o login. Tente de novo.', 401);
      gid = await sha(this.chave + '|g|' + sub);
      const lig = this.um('SELECT c.user AS user, c.ver AS ver FROM google g JOIN conta c ON c.user = g.user WHERE g.id = ?', gid);
      if (lig) return out({ok: true, user: lig.user, volta, passe: await this.passe(lig.user, lig.ver, aud || m.site)});
      // primeira vez: a pessoa escolhe o nome de usuário (ou liga a uma conta que já tem, com a senha dela)
      if (!user) return out({ok: false, falta: 'usuario'});
    }
    if (ruimUser) return erro(ruimUser);
    if (op === 'google' && !this.um('SELECT 1 AS x FROM conta WHERE user = ?', user)) {
      if (this.cheio('n|' + ip, 10)) return erro('Muitas contas criadas nesta rede hoje. Tente amanhã.', 429);
      this.sql.exec("INSERT OR IGNORE INTO conta VALUES (?, '', '', '', 1, ?)", user, Date.now());
      if (this.um('SELECT sal FROM conta WHERE user = ?', user).sal !== '') return erro('Esse usuário já existe. Escolha outro.', 409);
      this.sql.exec('INSERT OR REPLACE INTO google VALUES (?, ?)', gid, user);
      this.conta('n|' + ip, 864e5);
      return out({ok: true, user, volta, passe: await this.passe(user, 1, aud || m.site)});
    }
    if (op === 'google' && !senha) return erro('Esse usuário já existe. Escolha outro ou, se a conta for sua, digite a senha dela para ligar ao Google.', 409);
    const ruim = (s) =>
      s.length < 8
        ? 'A senha precisa de pelo menos 8 caracteres.'
        : s.length > 100
          ? 'Senha longa demais.'
          : s.toLowerCase() === user
            ? 'A senha não pode ser igual ao usuário.'
            : '';
    if (op === 'criar') {
      if (ruim(senha)) return erro(ruim(senha));
      if (this.cheio('n|' + ip, 10)) return erro('Muitas contas criadas nesta rede hoje. Tente amanhã.', 429);
      if (this.um('SELECT 1 AS x FROM conta WHERE user = ?', user)) return erro('Esse usuário já existe. Escolha outro.', 409);
      const sal = hex(rnd(16)),
        codigo = novoCodigo(),
        h = await derive(senha, sal),
        hc = await sha(user + '|' + limpo(codigo));
      this.sql.exec('INSERT OR IGNORE INTO conta VALUES (?, ?, ?, ?, 1, ?)', user, sal, h, hc, Date.now());
      if (this.um('SELECT sal FROM conta WHERE user = ?', user).sal !== sal) return erro('Esse usuário já existe. Escolha outro.', 409); // dois pedidos ao mesmo tempo
      this.conta('n|' + ip, 864e5);
      return out({ok: true, user, codigo, volta, passe: await this.passe(user, 1, aud || m.site)});
    }
    // as outras três provam quem é a pessoa: por senha ou por código
    const ku = 'c|' + user + '|' + ip,
      kt = 'u|' + user,
      ki = 'i|' + ip;
    if (this.cheio(ku, 5) || this.cheio(kt, 40) || this.cheio(ki, 30)) return erro('Muitas tentativas erradas. Espere 10 minutos e tente de novo.', 429);
    const porCodigo = op === 'recuperar' || (op === 'trocar' && !senha);
    const troca = op === 'recuperar' || op === 'trocar';
    if (troca && ruim(nova)) return erro(ruim(nova));
    // conta a tentativa antes de conferir: pedidos simultâneos não furam o limite
    this.conta(ku);
    this.conta(kt);
    this.conta(ki);
    const c = this.um('SELECT * FROM conta WHERE user = ?', user);
    const ok = porCodigo
      ? same(await sha(user + '|' + limpo(m.codigo)), c ? c.codigo : '-')
      : same(await derive(senha.slice(0, 100), c ? c.sal : '00'.repeat(16)), c ? c.senha : '-');
    if (!ok || !c) return erro(porCodigo ? 'Usuário ou código incorreto.' : 'Usuário ou senha incorretos.', 401);
    for (const k of [ku, kt, ki]) this.sql.exec('UPDATE falha SET n = n - 1 WHERE k = ?', k);
    this.sql.exec('DELETE FROM falha WHERE k = ?', ku);
    let ver = c.ver,
      codigo;
    if (op === 'google') this.sql.exec('INSERT OR REPLACE INTO google VALUES (?, ?)', gid, user); // liga a conta que já existia
    if (troca) {
      const sal = hex(rnd(16)),
        h = await derive(nova, sal);
      if (porCodigo) codigo = novoCodigo(); // o código usado deixa de valer
      const hc = codigo ? await sha(user + '|' + limpo(codigo)) : c.codigo;
      // só grava se ninguém trocou no meio (o mesmo código não serve para dois pedidos ao mesmo tempo)
      if (this.um('SELECT ver, codigo FROM conta WHERE user = ?', user).codigo !== c.codigo) return erro('Usuário ou código incorreto.', 401);
      ver = this.um('UPDATE conta SET sal = ?, senha = ?, codigo = ?, ver = ver + 1 WHERE user = ? RETURNING ver', sal, h, hc, user).ver; // sai de todos os outros aparelhos
    }
    return out({ok: true, user, codigo, volta, passe: await this.passe(user, ver, aud || m.site)});
  }
}
