import {DurableObject} from 'cloudflare:workers';
import {Game, mkFim} from './game.js';
import {filaNova, filaCancela, ataqueContra} from './fila.js';
import {MARCAS} from '../public/marcas.js';
import {NAMES} from '../public/data.js';
import {SCN} from '../public/scenarios.js';
import {packTech} from '../public/techs.js';
import {VER} from '../public/build.js';
import {BUILD} from '../public/build.js';
import {velOk} from '../public/vel.js';

const MAXP = 16,
  SELECT_TIME = 20;
const erroLog = (onde) => (e) => console.log(onde, (e && e.message) || e);
const json = (o, s = 200) => new Response(JSON.stringify(o), {status: s, headers: {'content-type': 'application/json', 'cache-control': 'no-store'}});
const norm = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
const COUNTRY_NAMES = new Set(NAMES.map(norm));
const TIMES = [30, 60, 120];
const clean = (s, n) =>
  String(s || '')
    .replace(/[\u0000-\u001f<>&"'`]/g, '')
    .trim()
    .slice(0, n);

const zip = async (txt) => new Uint8Array(await new Response(new Blob([txt]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
const unzip = async (u8) => new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).text();

/* ---------------- Lobby: lista de salas ---------------- */
const SB_ACT = new Set([
  'send',
  'fila',
  'filax',
  'mark',
  'retreat',
  'build',
  'air',
  'equip',
  'bomb',
  'tech',
  'ecoc',
  'ecoi',
  'pacify',
  'recon',
  'redist',
  'grupo',
  'shipb',
  'shipg',
  'shipx',
  'missile',
  'equip',
  'bomb',
  'recruit',
  'prop',
  'acc',
  'pdn',
  'dpd',
  'trade',
  'tra',
  'dip',
  'dpa',
  'trn',
  'pz',
  'pzq',
  'ultq',
  'pza',
  'pzn',
  'mot',
]); // ordens que o anfitrião do sandbox dá em nome do país controlado
const NOVAS_MAX = 10, // salas novas por endereço...
  NOVAS_MS = 600000, // ...a cada 10 min
  VAZIA_MS = 600000; // sala que esvaziou: por 10 min só o anfitrião encerra (os jogadores podem estar voltando)
// IPv6: a casa inteira tem o mesmo começo (/64), e trocar o resto é de graça
const rede = (ip) => {
  if (!ip.includes(':')) return ip;
  const [a, b] = ip.split('::'),
    x = a ? a.split(':') : [],
    y = b ? b.split(':') : [];
  if (b !== undefined) while (x.length + y.length < 8) x.push('0');
  return [...x, ...y]
    .slice(0, 4)
    .map((h) => h.replace(/^0+(?=.)/, '').toLowerCase())
    .join(':');
};
export class Lobby extends DurableObject {
  rooms = new Map();
  saveAt = 0;
  constructor(ctx, env) {
    super(ctx, env);
    // a lista de salas sobrevive a deploy/reinício: salas guardadas voltam como "sem ninguém" (ficam listadas por 30 min) até a própria sala reportar de novo
    ctx.blockConcurrencyWhile(async () => {
      try {
        const saved = (await ctx.storage.get('rooms')) || [];
        for (const r of saved) this.rooms.set(r.id, {...r, players: 0, idle: 1}); // mantém o horário guardado: senão cada reinício renovava os 30 min e a sala nunca saía
      } catch (e) {
        console.log('lobby restore falhou', e && e.message);
      }
    });
  }
  // limite de salas novas por endereço de internet (só no site); o endereço é guardado embaralhado, nunca em claro
  async podeCriar(ip, now) {
    const c = (await this.ctx.storage.get('novas')) || {sal: crypto.randomUUID(), l: {}};
    for (const k in c.l) if (now - c.l[k].t > NOVAS_MS) delete c.l[k];
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(c.sal + '|' + rede(ip)))),
      k = [...h.slice(0, 12)].map((x) => x.toString(16).padStart(2, '0')).join(''),
      e = c.l[k] || (c.l[k] = {n: 0, t: now});
    if (e.n >= NOVAS_MAX) return false;
    e.n++;
    await this.ctx.storage.put('novas', c);
    return true;
  }
  persist(now) {
    if (now - this.saveAt < 5000) return;
    this.saveAt = now;
    this.ctx.waitUntil(this.ctx.storage.put('rooms', [...this.rooms.values()]).catch(erroLog('guardar lista de salas falhou')));
  }
  async score(rows) {
    const lb = (await this.ctx.storage.get('lb')) || {};
    for (const r of Array.isArray(rows) ? rows.slice(0, 20) : []) {
      const nm = clean(r.name, 16);
      if (!nm) continue;
      const k = norm(nm),
        o = lb[k] || {n: nm, g: 0, w: 0, c: 0, k: 0};
      o.n = nm;
      o.g++;
      o.w += r.w ? 1 : 0;
      o.c += Math.max(0, r.c | 0);
      o.k += Math.max(0, r.k | 0);
      lb[k] = o;
    }
    const ks = Object.keys(lb);
    if (ks.length > 300) {
      ks.sort((a, b) => lb[b].w - lb[a].w);
      for (const k of ks.slice(300)) delete lb[k];
    }
    await this.ctx.storage.put('lb', lb);
  }
  async fetch(req) {
    const u = new URL(req.url),
      now = Date.now();
    if (u.pathname === '/nova') return json({ok: await this.podeCriar(req.headers.get('x-ip') || '', now)});
    if (u.pathname === '/score') {
      const rows = await req.json();
      await this.score(rows);
      return json({ok: 1});
    }
    if (u.pathname === '/rank') {
      const lb = (await this.ctx.storage.get('lb')) || {};
      return json(
        Object.values(lb)
          .sort((a, b) => b.w - a.w || b.c - a.c || a.g - b.g)
          .slice(0, 30),
      );
    }
    if (u.pathname === '/update') {
      const r = await req.json();
      if (r.del) this.rooms.delete(r.id);
      else this.rooms.set(r.id, {...r, t: now});
      if (r.del || !this.rooms.has(r.id) || r.idle) this.saveAt = 0; // criar/fechar/ficar vazia: grava na hora; o resto, no máx. a cada 5 s
      this.persist(now);
      return json({ok: 1});
    }
    for (const [k, v] of this.rooms) if (now - v.t > (v.idle ? 1800000 : 90000)) this.rooms.delete(k); // sala vazia (sem ninguém conectado) continua listada por 30 min
    return json([...this.rooms.values()].sort((a, b) => b.players - a.players || b.t - a.t).slice(0, 50));
  }
}

// jogou até o fim da sessão: está conectado ou saiu há menos de 2 min de jogo (o relógio para quando a sala esvazia)
const jogou = (p, gt) => p.on || (p.leftGt !== undefined && gt - p.leftGt < 120);

/* ---------------- Room: uma partida ---------------- */
export class Room extends DurableObject {
  cfg = null;
  game = null;
  paused = false;
  phase = 'lobby';
  selT = SELECT_TIME;
  players = new Map();
  timer = null;
  lastT = 0;
  bc = 0;
  pc = 0;
  lastReg = 0;
  overAt = 0;
  idleAt = 0;
  nextId = 1;
  criador = 0; // quem criou a sala: recebe o comando de volta sempre que reconecta
  res = 0; // quantas vezes esta partida foi retomada de um arquivo
  vazia = 0; // quando o último jogador saiu
  repAt = 0; // último aviso à lista de salas
  claims = new Map(); // pedidos "sou eu, em outro aparelho" esperando o anfitrião
  passes = new Map(); // passes de conta já conferidos
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      try {
        let s = await ctx.storage.get('room');
        if (s && s.z) s = JSON.parse(await unzip(s.d)); // formato novo: JSON comprimido
        if (s) this.restore(s);
      } catch (e) {
        console.log('restore falhou', e && e.message);
      }
    });
  }
  // estado da sala sobrevive a reinício/descarregamento do servidor (jogadores reconectam pelo token)
  save() {
    if (this.cfg && !this.dead) this.ctx.waitUntil(this.persist(this.foto()));
  }
  foto() {
    const gt = this.game.gt;
    const o = {
      vz: this.connected() ? Date.now() : this.vazia, // quando esvaziou (ou a última vez que se viu gente)
      res: this.res,
      cfg: this.cfg,
      seed: this.seed,
      phase: this.phase,
      selT: this.selT,
      nextId: this.nextId,
      cr: this.criador,
      paused: !!this.paused,
      players: [...this.players.values()].map((p) => ({
        id: p.id,
        tok: p.tok,
        name: p.name,
        nat: p.nat,
        host: p.host,
        spec: !!p.spec,
        played: !!p.played,
        acc: p.acc || undefined,
        prot: p.prot ? 1 : undefined,
        here: jogou(p, gt) ? 1 : 0,
        fim: p.fim,
      })),
    };
    if (this.phase === 'play' || this.phase === 'over') o.game = this.game.dump(this.env.DEVICE ? 10000 : undefined); // no PC a gravação é em arquivo e cabem muito mais batalhas
    return o;
  }
  // a partida já passa de 125 KB em JSON puro, perto do limite de 128 KB por valor do armazenamento; comprimida fica em ~35 KB e a gravação não falha mais em silêncio
  async persist(o) {
    const n = (this.saveSeq = (this.saveSeq || 0) + 1);
    try {
      const d = await zip(JSON.stringify(o));
      if (n !== this.saveSeq) return; // chegou um estado mais novo enquanto comprimia
      await this.ctx.storage.put('room', {z: 1, d});
    } catch (e) {
      console.log('salvar sala falhou', e && e.message);
    }
  }
  restore(s) {
    this.cfg = s.cfg;
    this.newGame(s.seed);
    this.nextId = s.nextId || 1;
    this.criador = s.cr || s.players.find((q) => q.host)?.id || 0;
    for (const q of s.players)
      this.players.set(q.id, {
        id: q.id,
        tok: q.tok,
        name: q.name,
        nat: q.nat,
        host: q.host,
        spec: q.spec,
        played: q.played,
        acc: q.acc || '',
        prot: !!q.prot,
        fim: q.fim,
        ws: null,
        on: false,
        n: 0,
        t: 0,
        leftAt: Date.now(),
      });
    this.res = s.res | 0;
    this.vazia = +s.vz || 0;
    this.phase = s.phase;
    this.selT = s.selT;
    this.paused = !!s.paused;
    if (s.game) this.game.load(s.game);
  }
  // continuar uma partida salva em arquivo: volta do ponto exato e fica parada até o primeiro jogador entrar
  retomar(s) {
    if (this.connected() > 0) return 'ocupada';
    this.stopTimer();
    this.players.clear();
    this.claims.clear();
    this.pv = null;
    this.idleAt = 0;
    try {
      this.restore(s);
      if (!s.game || s.game.reg.length !== this.game.regions.length) throw new Error('mapa diferente');
    } catch (e) {
      console.log('continuar partida falhou', e && e.message);
      this.cfg = null;
      this.players.clear();
      return 'versao';
    }
    this.paused = false;
    this.criador = 0; // partida reaberta de um arquivo: o comando é de quem entrar primeiro
    this.res++;
    for (const q of s.players) {
      const p = this.players.get(q.id);
      p.prot = !q.here; // ficou de fora da sessão anterior: 10 min de proteção quando voltar
      p.host = false;
      if (!p.nat && p.played) p.played = p.spec = false; // perdeu o país: pode assumir o de um bot
    }
    this.save();
    this.reportLobby(false, 1);
    return '';
  }
  // conta do jogador (opcional): o passe só vale para o endereço em que foi emitido; sem internet, segue pelo código do navegador
  async conta(u) {
    const passe = String(u.searchParams.get('pa') || '').slice(0, 400),
      aud = String(u.searchParams.get('aud') || '');
    if (!passe || !this.env.CONTAS) return '';
    const k = aud + '|' + passe,
      c = this.passes.get(k);
    if (c && Date.now() - c.t < 600000) return c.u;
    try {
      const r = await this.env.CONTAS.get(this.env.CONTAS.idFromName('main')).fetch('https://contas/passe', {method: 'POST', body: JSON.stringify({passe, aud})});
      const j = r.ok ? await r.json() : {};
      if (this.passes.size > 200) this.passes.clear();
      if (j.user) this.passes.set(k, {u: j.user, t: Date.now()});
      else if (r.ok) this.vencido = passe; // a senha mudou ou o prazo acabou: o navegador precisa entrar de novo
      return j.user || '';
    } catch {
      return '';
    }
  }
  // jogador desta sala: pela conta ou, sem ela, pelo código guardado no navegador
  acha(acc, tok) {
    const l = [...this.players.values()];
    const p = (acc && l.find((x) => x.acc === acc)) || l.find((x) => x.tok === tok);
    return p && acc && p.acc && p.acc !== acc ? null : p; // o mesmo navegador com outra conta é outra pessoa
  }
  async fetch(req) {
    const u = new URL(req.url);
    if (this.dead && u.pathname !== '/close') return json({ok: false, reason: 'room'}, 404); // encerrada: ninguém volta para uma partida fora da lista
    if (u.pathname === '/init') {
      if (this.cfg) return json({ok: 1});
      const c = await req.json();
      if (typeof c.sc !== 'string' || !Object.hasOwn(SCN, c.sc)) c.sc = ''; // '__proto__' e 'constructor' passavam por cenário e davam erro 500
      const bo = !!c.botsOnly; // modo só bots: ninguém joga, os bots lutam sozinhos até um dominar 100% do mundo
      this.cfg = {
        id: clean(c.id, 12),
        name: clean(c.name, 24) || 'Sala',
        bots: bo || !!c.sandbox || !!c.bots,
        sandbox: !bo && !!c.sandbox,
        sb: !bo && c.sandbox ? {def: 0, ov: {}, inf: 1, spd: 1, god: 1} : undefined,
        goal: bo ? 100 : Math.max(SCN[c.sc] ? SCN[c.sc].goal || 0 : 0, 25, Math.min(80, +c.goal || 40)),
        sc: SCN[c.sc] ? String(c.sc) : '',
        style: 'pixels',
        fog: bo ? false : !!c.fog,
        tl: !c.sandbox && !c.tutorial && TIMES.includes(+c.tl) ? +c.tl : 0, // limite de tempo em minutos (0 = sem limite)
        ext: !!c.ext,
        cont: !bo && !!c.cont,
        hb: !c.tutorial && c.hb !== false, // alianças históricas do cenário ou militares reais do mundo atual (ligadas por padrão)
        mil: !c.tutorial && c.mil !== false, // preparo militar real: países começam com pesquisas prontas (ligado por padrão; ver public/techs.js)
        eco: c.eco !== false, // economia avançada (reserva, filas, comida, clima): ligada por padrão, inclusive no só bots e no sandbox
        ev: !!c.ev, // eventos mundiais (PLANO-EVENTOS.md), desligados por padrão

        botsOnly: bo,
        tutorial: !!c.tutorial,
        diff: ['easy', 'med', 'hard'].includes(c.diff) ? c.diff : 'med', // agressividade dos bots: baixa, média ou alta
        vel: c.sandbox || c.tutorial ? 1 : velOk(c.vel), // velocidade da partida (o modo livre tem a própria)
        wl: 4,
      }; // wl: layout do mapa (3 = setores cortados por água ficam separados); salas sem wl usam o layout antigo
      this.newGame();
      this.save();
      this.reportLobby();
      return json({ok: 1});
    }
    if (u.pathname === '/close') {
      // encerrar de vez uma sala vazia (ninguém conectado): qualquer um pode limpar a lista, mas nunca derruba quem está jogando
      if (this.connected() > 0) return json({ok: false, reason: 'ocupada'}, 409);
      // todos caíram há pouco (F5, internet): só o anfitrião encerra; os outros esperam 10 min
      const tok = clean(u.searchParams.get('tok'), 64),
        dono = this.hostPlayer();
      if (this.cfg && !this.dead && this.phase !== 'over' && Date.now() - this.vazia < VAZIA_MS && !(tok && dono && dono.tok === tok))
        return json({ok: false, reason: 'recente'}, 409);
      if (this.cfg) this.shutdown();
      else this.apagar();
      return json({ok: true});
    }
    if (u.pathname === '/check') {
      if (!this.cfg) return json({ok: false, reason: 'room'}, 404);
      const p = this.acha(await this.conta(u), clean(u.searchParams.get('tok'), 64)),
        nm = clean(u.searchParams.get('name'), 16),
        bad = this.badName(nm, p);
      if (bad !== 'em uso') return json({...(bad ? {ok: false, reason: bad} : {ok: true}), ...(this.vencido && this.vencido === u.searchParams.get('pa') ? {sair: 1} : {})});
      const q = !p && this.ausente(nm); // o nome é de quem já joga aqui e está fora: pode ser a mesma pessoa em outro aparelho
      return json(q ? {ok: false, reason: 'dono', nat: this.game.nations[q.nat].name} : {ok: false, reason: bad});
    }
    if (u.pathname === '/load') {
      const e = this.retomar(await req.json());
      return json({ok: !e, reason: e}, e ? 409 : 200);
    }
    if (u.pathname === '/ws') {
      if (!this.cfg) return new Response('sala inexistente', {status: 404});
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('esperava websocket', {status: 426});
      const acc = await this.conta(u);
      let tok = clean(u.searchParams.get('tok'), 64) || crypto.randomUUID();
      let p = this.acha(acc, tok);
      if (!p && [...this.players.values()].some((x) => x.tok === tok)) tok = crypto.randomUUID();
      if (!p && u.searchParams.get('claim') === '1') {
        const q = this.ausente(clean(u.searchParams.get('name'), 16));
        if (!q) return new Response('ninguém para reassumir', {status: 409});
        if (!(this.env.LOCAL && req.headers.get('x-war-loc') === '1')) return this.pedir(q, acc);
        q.tok = tok; // quem está no próprio PC do servidor não precisa de confirmação
        p = q;
      }
      if (!p && this.connected() >= MAXP) return new Response('sala cheia', {status: 403});
      {
        const nm = clean(u.searchParams.get('name'), 16);
        if (!p || nm !== p.name) {
          const bad = this.badName(nm, p);
          if (bad) return new Response('nome ' + bad, {status: 409});
        }
      }
      const pair = new WebSocketPair(),
        [client, server] = Object.values(pair);
      server.accept();
      if (p) {
        try {
          p.ws?.close(4000, 'outra aba');
        } catch {}
      } else {
        p = {id: this.nextId++, tok, nat: 0, host: false, ws: null, on: false, name: '', n: 0, t: 0, spec: u.searchParams.get('spec') === '1' || !!this.cfg.botsOnly};
        this.players.set(p.id, p);
      }
      p.name = clean(u.searchParams.get('name'), 16) || 'Jogador ' + p.id;
      if (u.searchParams.get('spec') === '1') p.spec = true;
      if (acc) p.acc = acc;
      p.ws = server;
      p.on = true;
      // o criador que volta (F5, queda) retoma o comando; sem anfitrião conectado, vale quem entrou
      const h = this.hostPlayer();
      if (!h || !h.on || p.id === this.criador) {
        this.setHost(p);
        if (h && h !== p && this.claims.size) this.send(h, {t: 'claims', l: []});
        this.criador ||= p.id;
      }
      server.addEventListener('message', (e) => this.onMsg(p, server, e.data));
      const gone = () => {
        if (p.ws === server) {
          p.on = false;
          p.ws = null;
          if (!this.connected()) this.vazia = Date.now();
          this.onLeave(p);
          this.save();
        }
      };
      server.addEventListener('close', gone);
      server.addEventListener('error', gone);
      this.hello(p);
      this.startTimer();
      this.broadcastPl();
      this.reportLobby();
      this.save();
      return new Response(null, {status: 101, webSocket: client});
    }
    return new Response('?', {status: 404});
  }
  // nome inválido: igual ao de outro jogador da sala (ou nome de país do jogo)
  badName(name, eu) {
    const k = norm(name);
    if (!k) return 'vazio';
    if (COUNTRY_NAMES.has(k)) return 'pais';
    if (this.game) for (const n of this.game.nations) if (n && norm(n.name) === k) return 'pais';
    for (const q of this.players.values()) {
      if (q === eu) continue;
      if ((q.on || q.nat) && norm(q.name) === k) return 'em uso';
    }
    return null;
  }
  // dono de um país que está desconectado, pelo nome
  ausente(name) {
    const k = norm(name);
    return (k && this.phase === 'play' && [...this.players.values()].find((q) => !q.on && q.nat && norm(q.name) === k)) || null;
  }
  // "sou eu, em outro aparelho": quem pede espera o anfitrião confirmar (não conta como conectado nem recebe nada da partida)
  pedir(q, acc) {
    if (this.claims.size >= 5 || [...this.claims.values()].some((c) => c.q === q)) return new Response('já há um pedido', {status: 409});
    const [client, server] = Object.values(new WebSocketPair()),
      c = {id: this.nextId++, q, acc, ws: server};
    server.accept();
    this.claims.set(c.id, c);
    const sai = () => {
      if (this.claims.delete(c.id)) this.pedidos();
    };
    server.addEventListener('close', sai);
    server.addEventListener('error', sai);
    this.pedidos();
    return new Response(null, {status: 101, webSocket: client});
  }
  pedidos() {
    const h = this.hostPlayer();
    if (h) this.send(h, {t: 'claims', l: [...this.claims.values()].map((c) => ({id: c.id, name: c.q.name, nat: c.q.nat}))});
  }
  responder(id, sim) {
    const c = this.claims.get(id);
    if (!c) return;
    this.claims.delete(id);
    if (c.q.on) sim = false; // o dono de verdade voltou antes
    try {
      if (sim) {
        c.q.tok = crypto.randomUUID();
        if (c.acc) c.q.acc = c.acc;
        c.ws.send(JSON.stringify({t: 'claimok', tok: c.q.tok}));
        this.save();
      }
      c.ws.close(sim ? 4002 : 4003, sim ? 'confirmado' : 'recusado');
    } catch {}
    this.pedidos();
  }
  connected() {
    let n = 0;
    for (const p of this.players.values()) if (p.on) n++;
    return n;
  }
  hostPlayer() {
    for (const p of this.players.values()) if (p.host) return p;
    return null;
  }
  setHost(p) {
    for (const q of this.players.values()) q.host = false;
    p.host = true;
  }
  newGame(seed) {
    this.seed = seed || (Math.random() * 2 ** 31) | 0;
    this.game = new Game(
      this.seed,
      {...this.cfg, warRule: !this.cfg.tutorial},
      {
        emit: (nats, m) => this.route(nats, m),
        elim: (nid, pid) => {
          const p = this.players.get(pid);
          if (p) {
            p.nat = 0;
            p.spec = true;
            const s = this.game.st[nid];
            p.fim = {c: s.conq, k: s.kills}; // o ranking conta também quem foi eliminado
            if (this.res && !p.on && p.leftGt === undefined) p.played = p.spec = p.fim = false; // caiu sem ter voltado à partida retomada: pode assumir outro país
            this.send(p, {t: 'elim', stats: this.game ? this.game.statsOut() : []});
            this.broadcastPl();
            if (this.phase === 'play') this.send(p, this.snapMsg(p));
          }
        },
      },
      crypto.getRandomValues(new Uint32Array(1))[0], // sorteio secreto: a semente do mapa vai para os navegadores
    );
    this.phase = 'lobby';
    this.res = 0;
    this.selT = SELECT_TIME;
    for (const p of this.players.values()) {
      p.nat = 0;
      p.prot = false;
      p.leftGt = undefined;
      p.played = false;
      p.fim = undefined;
    }
  }
  /* ----- envio ----- */
  send(p, m) {
    if (p.ws && p.on) {
      try {
        p.ws.send(typeof m === 'string' ? m : JSON.stringify(m));
      } catch {}
    }
  }
  all(m) {
    const s = JSON.stringify(m);
    for (const p of this.players.values()) this.send(p, s);
  }
  // país cuja economia (ouro, recursos, avisos) o jogador vê: o dele ou, no modo livre, o que o anfitrião está controlando
  // o resto do caminho de uma marcha (8º campo) só vai para o dono dela: os outros não ficam sabendo do destino
  semRota(mk, nat) {
    return mk.some((e) => e[7] && e[4] !== nat) ? mk.map((e) => (e[7] && e[4] !== nat ? (e.length > 9 ? [...e.slice(0, 7), 0, null, e[9], e[10]] : e.slice(0, 7)) : e)) : mk;
  }
  foco(p) {
    const sb = p.host && this.cfg.sandbox && this.cfg.sb && this.phase === 'play' && this.cfg.sb,
      c = sb ? (sb.god ? p.foc : sb.ctl) : 0,
      n = c ? this.game.nations[c] : null;
    return n && n.alive && !n.neutral ? c : p.nat;
  }
  route(nats, m) {
    if (!nats) {
      this.all(m);
      return;
    }
    const s = JSON.stringify(m);
    for (const p of this.players.values()) {
      const f = this.foco(p);
      if ((f && nats.includes(f)) || (p.nat && m.t !== 'eco' && nats.includes(p.nat))) this.send(p, s);
    }
  }
  plMsg() {
    const g = this.game;
    return {
      t: 'pl',
      phase: this.phase,
      selT: Math.max(0, Math.ceil(this.selT)),
      players: [...this.players.values()]
        .filter((p) => p.on || p.nat)
        .map((p) => ({id: p.id, name: p.name, nat: p.nat, host: p.host, on: p.on, spec: !!p.spec, played: !!p.played})),
      bots: this.phase === 'play' || this.phase === 'over' ? g.botList() : [],
    };
  }
  broadcastPl() {
    this.all(this.plMsg());
  }
  hello(p) {
    p.hid = false;
    // reconexão no meio da partida: devolve a nação (que o bot assumiu após 20s offline) ou, se outro já a tomou, vira espectador
    if ((this.phase === 'play' || this.phase === 'over') && p.nat) {
      const n = this.game.nations[p.nat];
      p.leftAt = 0;
      if (n && n.alive && !n.human && !n.neutral) {
        n.human = p.id;
        this.game.refreshAI();
      } else if (!n || n.human !== p.id) p.nat = 0;
      if (p.nat && p.prot && this.phase === 'play') {
        this.game.lateJoin(p.nat, p.id);
        this.all({t: 'lg', x: '👋 ' + p.name + ' voltou à partida com ' + n.name + ' (protegido por ' + this.game.tx(600) + ')'});
      }
      p.prot = false;
    }
    this.send(p, {t: 'init', seed: this.seed, cs: this.game.cs, cfg: this.cfg, you: p.id, tok: p.tok, ver: BUILD});
    if (this.paused) this.send(p, {t: 'pz', v: true});
    if (this.chatLog && this.chatLog.length) this.send(p, {t: 'chathist', h: this.chatLog});
    this.send(p, this.plMsg());
    if (this.phase === 'play' || this.phase === 'over') this.send(p, this.snapMsg(p));
    if (this.phase === 'play' && p.nat) this.game.reenviar(p.nat, (m) => this.send(p, m));
    if (p.host && this.claims.size) this.pedidos();
  }
  fogOn() {
    return !!this.cfg.fog && this.phase === 'play';
  }
  snapMsg(p) {
    const g = this.game,
      f = this.foco(p),
      fog = this.fogOn(),
      v = fog && p.nat ? g.visFor(p.nat) : null;
    let L = null;
    p.luSig = null;
    p.seen = v; // névoa: setores cuja população este cliente conhece
    if (fog) {
      p.last = new Int32Array(g.regions.length * 7).fill(-9);
      L = p.last;
    }
    let mk = g.marches.map((m) => [m.id, m.from, m.to, m.n, m.nat, +(m.dur - m.t).toFixed(2), m.k === 'p' ? 'p' : m.aid ? 'a' : 0, ...mkFim(m)]);
    mk = this.semRota(mk, this.foco(p));
    if (v) mk = mk.filter((e) => v[e[1]] || v[e[2]]);
    return {
      t: 'snap',
      nn: g.nnList(),
      gt: g.gt,
      regs: g.fullRegs(v, L),
      al: g.allyPairs(),
      tc: g.truceList(),
      wr: g.warList(),
      vs: g.vassalList(),
      nb: g.newbieList(),
      mk,
      lu: g.landRows(v),
      du: g.obraRows(v),
      g: f ? Math.floor(g.nations[f].gold) : 0,
      inc: f ? +g.income(g.nations[f]).toFixed(2) : 0,
      tr: g.pactList(),
      ps: g.passList(),
      pp: g.regions.map((r) => (v && !v[r.id] ? 0 : Math.round(r.pop * 100))),
      pg: g.regions.map((r) => (v && !v[r.id] ? 0 : Math.round((r.pg || 0) * 10000))), // taxa de crescimento da população (por minuto, x10000)
      rp: f ? Math.floor(g.nations[f].rp || 0) : 0,
      tk: f ? g.nations[f].tech : null,
      ev: g.evs.e,
      techs: g.nations.map((n) => (n && n.tech ? packTech(n.tech) : 0)),
      ct: g.contList(),
      sh: g.shipList(),
    };
  }
  reportLobby(del, idle) {
    if (!this.cfg || (this.dead && !del)) return;
    this.repAt = Date.now();
    const stub = this.env.LOBBY.get(this.env.LOBBY.idFromName('main'));
    const body = del
      ? {id: this.cfg.id, del: 1}
      : {
          id: this.cfg.id,
          name: this.cfg.name,
          players: this.connected(),
          max: MAXP,
          phase: this.phase,
          bots: this.cfg.bots,
          goal: this.cfg.goal,
          fog: !!this.cfg.fog,
          diff: this.cfg.diff,
          vel: this.cfg.vel || 1,
          idle: idle ? 1 : 0,
          botsOnly: !!this.cfg.botsOnly,
          host: String(this.env.DEVICE || '').slice(0, 24),
          ver: String(this.env.VERSION || VER || '').slice(0, 12),
          sc: this.cfg.sc || '',
        };
    this.ctx.waitUntil(stub.fetch('https://lobby/update', {method: 'POST', body: JSON.stringify(body)}).catch(erroLog('avisar a lista de salas falhou')));
  }
  /* ----- mensagens do cliente ----- */
  // sandbox: o anfitrião pode "controlar" qualquer país; nas ordens de jogo ele age como esse país (p.nat vale o do país controlado só durante a mensagem)
  onMsg(p, ws, raw) {
    const sb = p.host && this.cfg.sandbox && this.cfg.sb,
      t = sb && (sb.ctl || sb.god) && typeof raw === 'string' && raw.length <= 1500 ? /"t":"(\w+)"/.exec(raw) : null;
    let c = 0;
    if (t && SB_ACT.has(t[1])) {
      c = sb.ctl;
      if (sb.god) {
        // modo "todos os países": o país que age é o que vem em `as` ou, na falta, o dono do setor da ordem
        let m = null;
        try {
          m = JSON.parse(raw);
        } catch {}
        const R = this.game.regions,
          r = m && (R[m.from | 0] || R[m.r | 0] || (Array.isArray(m.rs) && R[m.rs[0] | 0]));
        c = (m && m.as | 0) || (r && r.nat) || c;
      }
    }
    const cn = c ? this.game.nations[c] : null;
    if (!cn || !cn.alive || cn.neutral || p.nat === c) return this.onMsg0(p, ws, raw);
    const real = p.nat,
      bot = !cn.human,
      ai = cn.ai;
    p.nat = c;
    if (bot) cn.human = -1; // só durante a ordem: os avisos ("declare guerra primeiro", "sem rota pelo mar") só saem para país de gente (-1 não é jogador nenhum)
    try {
      this.onMsg0(p, ws, raw);
    } finally {
      p.nat = real;
      if (bot && cn.human === -1) ((cn.human = 0), (cn.ai = ai && cn.alive));
    }
  }
  onMsg0(p, ws, raw) {
    const now = Date.now();
    if (now - p.t > 1000) {
      p.t = now;
      p.n = 0;
    }
    if (++p.n > 40 || typeof raw !== 'string' || raw.length > 1500) return;
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (!m || typeof m !== 'object' || Array.isArray(m)) return;
    const g = this.game,
      N = g.nations,
      R = g.regions,
      n = p.nat ? N[p.nat] : null;
    switch (m.t) {
      case 'claimr':
        if (p.host) this.responder(m.id | 0, !!m.v);
        break;
      case 'ping': {
        this.send(p, {t: 'pong'});
        break;
      }
      case 'btl': {
        // registro das batalhas de todos os países: com outras pessoas na sala, só no fim (senão entregaria as tropas escondidas de cada um)
        if (this.phase !== 'over' && (this.phase !== 'play' || this.connected() > 1)) return this.send(p, {t: 'btl', no: 1});
        if (now - (p.btlT || 0) < 3000) return;
        p.btlT = now;
        const x = g.btlArquivo('v' + (this.env.VERSION || VER)),
          k = Math.ceil(x.length / 200000);
        for (let i = 0; i < k; i++) this.send(p, {t: 'btl', i, k, x: x.slice(i * 200000, (i + 1) * 200000)});
        break;
      }
      case 'foc': // modo livre com todos os países: qual está em foco na tela do anfitrião
        p.foc = m.nat | 0;
        this.game.ecoMsgT = 0; // manda a economia do novo país já no próximo passo
        break;
      case 'vis': {
        p.c2 = true;
        const hid = !m.v;
        if (!!p.hid !== hid) {
          p.hid = hid;
          if (!hid && (this.phase === 'play' || this.phase === 'over')) this.send(p, this.snapMsg(p));
        }
        break;
      }
      case 'pause': {
        if (this.phase !== 'play') return;
        if (!m.v) {
          // continuar: só o anfitrião, na hora
          if (!p.host) return;
          this.paused = false;
          this.all({t: 'pz', v: false});
          this.save();
          break;
        }
        // pausar: votação — precisa de pelo menos 51% dos jogadores a favor
        // o anfitrião também abre a votação sem ter país (eliminado, sandbox com todos os países), mas só vota quem joga
        if (this.paused || this.pv || this.cfg.botsOnly || !(p.host || this.canVote(p))) return;
        if (![...this.players.values()].some((q) => this.canVote(q))) {
          // ninguém para votar: pausa na hora
          this.paused = true;
          this.all({t: 'pz', v: true});
          this.save();
          break;
        }
        const falta = Math.ceil(((this.pvCd || 0) - now) / 1000);
        if (falta > 0) return this.send(p, {t: 'lg', b: 1, x: '⏸ A pausa foi recusada há pouco: tente de novo em ' + falta + ' s'});
        this.pv = {by: p.id, name: p.name, yes: new Set([p.id]), no: new Set(), end: Date.now() + 15000};
        this.pvCheck(true);
        break;
      }
      case 'pvote': {
        if (!this.pv || !this.canVote(p)) return;
        this.pv.yes.delete(p.id);
        this.pv.no.delete(p.id);
        (m.v ? this.pv.yes : this.pv.no).add(p.id);
        this.pvCheck(true);
        break;
      }
      case 'spec': {
        p.spec = !!m.v;
        if (p.spec && !n) {
        }
        this.broadcastPl();
        break;
      }
      case 'pick': {
        if (p.spec) return;
        const id = m.nat | 0;
        if (this.phase === 'play') {
          this.lateJoin(p, id);
          break;
        }
        if (!N[id] || !N[id].alive || N[id].neutral || (N[id].human && N[id].human !== p.id)) return;
        if (this.phase === 'lobby' || this.phase === 'select') {
          for (const q of this.players.values()) if (q !== p && q.nat === id) return;
          p.nat = id;
          this.broadcastPl();
        }
        break;
      }
      case 'start':
        if (p.host && this.phase === 'lobby') {
          if (this.cfg.botsOnly) {
            for (const q of this.players.values()) q.spec = true;
            this.beginMatch();
            break;
          }
          if (this.cfg.sandbox && this.cfg.sb && this.cfg.sb.god && this.players.size === 1) {
            // sandbox sozinho com o controle de todos os países: não precisa escolher país
            for (const q of this.players.values()) q.spec = true;
            this.beginMatch();
            break;
          }
          this.phase = 'select';
          this.selT = SELECT_TIME;
          this.broadcastPl();
          this.reportLobby();
        }
        break;
      case 'sb':
        if (p.host && this.cfg.sandbox && this.cfg.sb && this.phase === 'play') {
          const sb = this.cfg.sb,
            v = m.v ? 1 : 0;
          let ok = true;
          switch (m.k) {
            case 'def':
              sb.def = v;
              sb.ov = {};
              break;
            case 'ai':
              if (N[m.nat | 0] && (m.nat | 0) > 0) sb.ov[m.nat | 0] = v;
              break;
            case 'inf':
              sb.inf = v;
              break;
            case 'god':
              sb.god = v;
              break;
            case 'ctl': {
              // controlar outro país (0 = voltar ao meu): o bot dele fica desligado enquanto eu o controlo
              const id = m.nat | 0,
                tn = N[id];
              if (sb.ctl) delete sb.ov[sb.ctl];
              if (tn && tn.alive && !tn.neutral && !tn.human) {
                sb.ctl = id;
                sb.ov[id] = 0;
              } else sb.ctl = 0;
              break;
            }
            case 'ev':
              ok = g.evForce(String(m.v0 || ''));
              break;
            case 'spd':
              sb.spd = [1, 2, 4, 8].includes(m.v | 0) ? m.v | 0 : 1;
              break;
            case 'gold':
              if (N[m.nat | 0] && N[m.nat | 0].alive) {
                N[m.nat | 0].gold = Math.max(0, Math.min(1e7, +m.n || 0));
              }
              break;
            case 'arm':
              {
                const r = R[m.r | 0];
                if (r) r.armies = Math.max(1, Math.min(1e6, +m.n || 1));
              }
              break;
            case 'own':
              {
                const r = R[m.r | 0],
                  t = N[m.nat | 0];
                if (r && t && t.alive && r.nat !== t.id) {
                  g.setOwner(r, t.id);
                  r.rev = 0;
                  r.rebel = false;
                  r.sg = null;
                  r.occ = 0;
                  r.prev = 0;
                }
              }
              break;
            default:
              ok = false;
          }
          if (ok) {
            g.refreshAI();
            this.all({t: 'sb', sb});
            this.save();
          }
        }
        break;
      case 'skip':
        if (p.host && this.phase === 'select') {
          this.selT = 0;
        }
        break;
      case 'cont': // continuar a mesma partida depois da vitória, sem nova checagem de vencedor
        if (p.host && this.phase === 'over' && !this.cfg.tutorial) {
          g.over = false;
          g.livre = true;
          this.phase = 'play';
          this.lastT = Date.now();
          this.all({t: 'cont'});
          this.broadcastPl();
          this.reportLobby();
          this.save();
        }
        break;
      case 'again':
        if (p.host && this.phase === 'over') {
          this.newGame();
          this.all({t: 'init', seed: this.seed, cs: this.game.cs, cfg: this.cfg, you: 0});
          for (const q of this.players.values()) this.send(q, {t: 'init', seed: this.seed, cs: this.game.cs, cfg: this.cfg, you: q.id});
          this.broadcastPl();
          this.reportLobby();
          this.save();
        }
        break;
      case 'send':
        if (this.phase === 'play' && n && !g.over) {
          // rs: vários setores para o mesmo destino numa mensagem só
          const b = R[m.to | 0],
            pc = +m.p;
          for (const a of b ? g.manyRegs(p.nat, Array.isArray(m.rs) ? m.rs.slice(0, 400) : [m.from]) : []) {
            if (a === b) continue;
            // tanques e artilharia que o jogador escolheu levar (sem escolha: proporcional)
            const esc = {};
            for (const k of ['tk', 'art']) if (Number.isInteger(m[k]) && m[k] >= 0 && m[k] <= 100) esc[k] = m[k];
            if (Number.isInteger(m.n) && m.n >= 1 && m.n <= 1e6) g.sendTroops(a, b, 1, m.n, undefined, esc);
            else if ([0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.45, 0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1].includes(pc)) g.sendTroops(a, b, pc, undefined, undefined, esc);
          }
        }
        break;
      case 'retreat':
        if (this.phase === 'play' && n && !g.over) g.retreat(p.nat, m.r | 0, m.d === undefined ? -1 : m.d | 0);
        break;
      case 'build':
        if (this.phase === 'play' && n && !g.over) {
          if (Array.isArray(m.rs)) {
            const o = g.buildReport(p.nat, m.rs.slice(0, 400), m.b);
            if (o.total) this.send(p, {t: 'lg', b: 1, x: o.x}); // b: o cliente mostra também como aviso no topo
          } else {
            const r = R[m.r | 0];
            if (r && r.nat === p.nat) {
              const why = g.buildWhy(r, m.b);
              if (!g.build(r, m.b) && why) this.send(p, {t: 'lg', b: 1, x: '🏗 Não foi possível construir em ' + (r.name || 'o setor') + ': ' + why});
            }
          }
        }
        break;
      case 'fila':
        if (this.phase === 'play' && n && !g.over) filaNova(g, p.nat, m.path, +m.p);
        break;
      case 'filax':
        if (this.phase === 'play' && n) filaCancela(g, p.nat);
        break;
      case 'mark': {
        // aviso pronto no mapa: só quem está do seu lado (e você) recebe
        const r = R[m.r | 0],
          k = m.k | 0;
        if (this.phase !== 'play' || !p.nat || !r || !MARCAS[k] || now - (p.mkT || 0) < 1500) break;
        p.mkT = now;
        const msg = {t: 'mark', r: r.id, k, from: p.id, name: p.name, nat: p.nat};
        for (const q of this.players.values()) if (q === p || (q.nat && g.bloco(q.nat, p.nat))) this.send(q, msg);
        break;
      }
      case 'chat': {
        const x = clean(m.x, 240);
        const now = Date.now();
        if (!x || now - (p.ct || 0) < 700) break;
        p.ct = now;
        const c = m.c === 'ally' ? 'ally' : m.c === 'pm' ? 'pm' : 'all';
        const msg = {t: 'chat', id: (this.chatId = (this.chatId || 0) + 1), from: p.id, name: p.name, nat: p.nat || 0, c, x, ts: now};
        if (c === 'all') {
          (this.chatLog = this.chatLog || []).push(msg);
          if (this.chatLog.length > 60) this.chatLog.shift();
          this.all(msg);
        } else if (c === 'ally') {
          if (!p.nat || !this.game) break;
          const g = this.game;
          msg.to = -1;
          for (const q of this.players.values()) if (q.nat && (q.nat === p.nat || g.bloco(q.nat, p.nat))) this.send(q, msg);
        } else {
          const tq = this.players.get(m.to | 0);
          if (!tq || tq === p) break;
          msg.to = tq.id;
          msg.toName = tq.name;
          this.send(p, msg);
          this.send(tq, msg);
        }
        break;
      }
      case 'equip':
        if (this.phase === 'play' && n && !g.over && Array.isArray(m.rs)) {
          // vários setores: a mesma compra, um por um, até onde o ouro e o ferro derem
          const feitos = m.rs.slice(0, 400).filter((i) => g.buyUnit(p.nat, i, m.k)).length;
          this.send(p, {t: 'lg', b: 1, x: `🛠 ${m.k === 'art' ? 'Artilharia' : 'Tanques'}: comprado em ${feitos} de ${m.rs.length} setores`});
        } else if (this.phase === 'play' && n && !g.over) {
          const r = R[m.r | 0];
          if (r && r.nat === p.nat && !g.buyUnit(p.nat, r.id, m.k) && (m.k === 'tk' || m.k === 'art')) {
            const why = g.landWhy(r, m.k);
            if (why) this.send(p, {t: 'lg', b: 1, x: '🛠 Não foi possível comprar: ' + why});
          }
        }
        break;
      case 'bomb':
        if (this.phase === 'play' && n && !g.over) g.bombard(p.nat, m.r | 0);
        break;
      case 'air':
        if (this.phase === 'play' && n && !g.over) g.launchAir(p.nat, m.r | 0, m.k);
        break;
      case 'tech':
        if (this.phase === 'play' && n && !g.over) g.buyTech(p.nat, m.k);
        break;
      case 'ecoc':
        if (this.phase === 'play' && n && !g.over && g.settings.eco) g.ecoCancel(p.nat, R[m.r | 0], m.i | 0);
        break;
      case 'ecoi':
        if (this.phase === 'play' && n && !g.over && g.settings.eco) {
          if (Array.isArray(m.rs)) g.ecoIntegrateMany(p.nat, g.manyRegs(p.nat, m.rs.slice(0, 400)));
          else g.ecoIntegrate(p.nat, R[m.r | 0]);
        }
        break;
      case 'mot': {
        // por que o ouro, as tropas e os recursos crescem nesta velocidade (card do mouse)
        const x = this.phase === 'play' && n ? g.motivos(p.nat, m.r | 0) : null;
        if (x) this.send(p, x);
        break;
      }
      case 'pacify':
        if (this.phase === 'play' && n && !g.over) g.pacify(p.nat, m.r | 0);
        break;
      case 'redist':
        if (this.phase === 'play' && n && !g.over) {
          // seleções grandes chegam em lotes (more) antes da ordem final (sel)
          const ids = (v) => (Array.isArray(v) ? v.slice(0, 400).map((x) => x | 0) : []);
          if (m.more) {
            p.rd = p.rd || {fm: [], to: []};
            p.rd.fm = p.rd.fm.concat(ids(m.fm)).slice(0, 2000);
            p.rd.to = p.rd.to.concat(ids(m.to)).slice(0, 2000);
            break;
          }
          const L = m.sel ? p.rd || {fm: [], to: []} : null;
          p.rd = null;
          const d = g.redistribute(p.nat, L?.fm, L?.to);
          if (d)
            this.send(p, {
              t: 'lg',
              x:
                '⚖ Redistribuídas ' +
                d.total +
                ' tropas: cerca de ' +
                d.q +
                ' para cada um de ' +
                d.n +
                ' setores' +
                (d.fora ? ' (' + d.fora + ' em combate ou revolta ficaram de fora)' : ''),
            });
        }
        break;
      case 'grupo':
        // vários setores -> vários alvos: as listas chegam em lotes (more) antes da ordem final
        if (this.phase === 'play' && n && !g.over) {
          const ids = (v) => (Array.isArray(v) ? v.slice(0, 400).map((x) => x | 0) : []);
          if (m.more) {
            p.gr = p.gr || {fm: [], to: []};
            p.gr.fm = p.gr.fm.concat(ids(m.fm)).slice(0, 2000);
            p.gr.to = p.gr.to.concat(ids(m.to)).slice(0, 2000);
            break;
          }
          const L = p.gr,
            pc = +m.p,
            qt = Number.isInteger(m.n) && m.n >= 1 && m.n <= 1e6 ? m.n : undefined,
            esc = {};
          p.gr = null;
          if (!L || (qt === undefined && !(pc >= 0.05 && pc <= 1))) break;
          for (const k of ['tk', 'art']) if (Number.isInteger(m[k]) && m[k] >= 0 && m[k] <= 100) esc[k] = m[k];
          const d = g.sendGroup(p.nat, L.fm, L.to, pc, qt, esc),
            fora = [d.longe && d.longe + ' fora de alcance', d.paz && d.paz + ' de países em paz com você', d.sem && d.sem + ' sem tropas suficientes'].filter(Boolean).join(', ');
          this.send(p, {
            t: 'lg',
            b: 1,
            x: d.n
              ? '🎯 ' + d.total + ' tropas a caminho de ' + d.n + (d.n > 1 ? ' alvos: cerca de ' + d.q + ' para cada um' : ' alvo') + (fora ? '. Ficaram de fora: ' + fora : '')
              : '🚫 Nenhuma tropa enviada' + (fora ? ': ' + fora : ': poucas tropas nos setores de origem'),
          });
        }
        break;
      case 'recon':
        if (this.phase === 'play' && n && !g.over) {
          if (Array.isArray(m.rs)) {
            const ids = m.rs.slice(0, 400),
              dm = g.manyRegs(p.nat, ids).filter((r) => g.avariado(r)).length,
              done = g.reconMany(p.nat, ids);
            if (done < dm) this.send(p, {t: 'lg', x: '🛠 Reconstruídos ' + done + ' de ' + dm + ' setores danificados: faltou ouro para ' + (dm - done)});
          } else {
            const r = R[m.r | 0];
            if (r && r.nat === p.nat) g.reconstruct(r);
          }
        }
        break;
      case 'shipb':
        if (this.phase === 'play' && n && !g.over) g.buildShip(p.nat, m.r | 0);
        break;
      case 'shipg':
        if (this.phase === 'play' && n && !g.over) g.moveShip(p.nat, m.id | 0, m.r === undefined ? null : m.r | 0, +m.x, +m.y);
        break;
      case 'shipx':
        if (this.phase === 'play' && n && !g.over) g.scuttle(p.nat, m.id | 0);
        break;
      case 'missile':
        if (this.phase === 'play' && n && !g.over) g.launchMissile(p.nat, m.r | 0);
        break;
      case 'recruit':
        if (this.phase === 'play' && n && !g.over) {
          if (Array.isArray(m.rs)) g.recruitMany(p.nat, m.rs.slice(0, 400), m.n | 0);
          else {
            const r = R[m.r | 0];
            if (r && r.nat === p.nat) g.recruit(r, m.n | 0);
          }
        }
        break;
      case 'prop':
        if (this.phase === 'play' && n) {
          const to = m.to | 0;
          if (to !== p.nat) g.propose(p.nat, to);
        }
        break;
      case 'acc':
        if (this.phase === 'play' && n) g.accept(m.from | 0, p.nat);
        break;
      case 'pdn':
        if (this.phase === 'play' && n) g.declineProp(m.from | 0, p.nat);
        break;
      case 'dpd':
        if (this.phase === 'play' && n && ['truce', 'nap', 'aid', 'pact', 'vas', 'ult'].includes(m.k)) g.dipDecline(m.k, m.from | 0, p.nat);
        break;
      case 'trade':
        if (this.phase === 'play' && n && !g.over) g.proposeTrade(p.nat, m.to | 0, m.give, m.get);
        break;
      case 'tra':
        if (this.phase === 'play' && n && !g.over) g.answerTrade(m.id | 0, p.nat, true, Array.isArray(m.dst) ? m.dst.slice(0, 400) : null);
        break;
      case 'dip':
        if (
          this.phase === 'play' &&
          n &&
          !g.over &&
          ['war', 'truce', 'nap', 'aid', 'pact', 'vas', 'free', 'rebel', 'ind', 'anq', 'anx', 'fund', 'fan', 'fanx', 'ult', 'crv'].includes(m.k)
        ) {
          const to = m.to | 0;
          if (m.k === 'ult') g.ultimato(p.nat, to, m);
          else if (to !== p.nat) g.dip(m.k, p.nat, to, Array.isArray(m.r) ? m.r.slice(0, 2000) : null);
        }
        break;
      case 'dpa':
        if (this.phase === 'play' && n && ['truce', 'nap', 'aid', 'pact', 'vas', 'ult'].includes(m.k)) g.dipAccept(m.k, m.from | 0, p.nat);
        break;
      case 'pz':
        if (this.phase === 'play' && n && !g.over) g.proposePeace(p.nat, m.to | 0, m);
        break;
      case 'pzq':
        if (this.phase === 'play' && n && !g.over) g.peaceQuote(p.nat, m.to | 0, m);
        break;
      case 'ultq':
        if (this.phase === 'play' && n && !g.over) g.ultQuote(p.nat, m.to | 0, m);
        break;
      case 'pza':
      case 'pzn':
        if (this.phase === 'play' && n && !g.over) g.answerPeace(m.id | 0, p.nat, m.t === 'pza');
        break;
      case 'trn':
        if (this.phase === 'play' && n) g.answerTrade(m.id | 0, p.nat, false);
        break;
    }
  }
  onLeave(p) {
    p.leftGt = this.game.gt;
    if (this.phase === 'play' && p.nat) {
      // mantém a nação reservada por 20s; depois um bot assume (se houver bots)
      p.leftAt = Date.now();
    } else if (p.nat && this.phase !== 'play' && this.phase !== 'over') {
      p.nat = 0;
    }
    if (p.host) {
      const h = [...this.players.values()].find((q) => q.on);
      if (h) this.setHost(h);
      if (this.claims.size) this.pedidos();
    }
    this.broadcastPl();
    this.reportLobby();
  }
  /* ----- laço ----- */
  startTimer() {
    if (this.timer) return;
    this.lastT = Date.now();
    this.idleAt = 0;
    this.timer = setInterval(() => this.tick(), 100);
  }
  stopTimer() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
  // apaga o estado guardado; a falha vai para o registro (senão a sala fechada poderia voltar sem ninguém saber por quê)
  apagar() {
    this.ctx.waitUntil(
      Promise.resolve()
        .then(() => this.ctx.storage.delete('room'))
        .catch(erroLog('apagar sala falhou')),
    );
  }
  // fechar a sala (anfitrião do servidor local): desconecta todos, tira da lista e apaga o estado
  shutdown() {
    this.stopTimer();
    for (const p of this.players.values()) {
      try {
        p.ws?.close(4001, 'sala fechada');
      } catch {}
    }
    this.players.clear();
    this.reportLobby(true);
    this.dead = 1;
    this.apagar();
  }
  canVote(p) {
    return !!(p && p.on && p.nat && !p.spec);
  }
  // votação de pausa: aprova com >= 51% dos jogadores; reprova se ficou impossível ou o tempo acabou
  pvCheck(send) {
    const v = this.pv;
    if (!v) return;
    const el = [...this.players.values()].filter((q) => this.canVote(q)),
      total = Math.max(1, el.length),
      yes = el.filter((q) => v.yes.has(q.id)).length,
      no = el.filter((q) => v.no.has(q.id)).length;
    const pass = yes / total >= 0.51,
      fail = !pass && (no / total > 0.49 || Date.now() > v.end);
    if (pass || fail) {
      this.pv = null;
      if (pass) this.paused = true;
      else this.pvCd = Date.now() + 20000;
      this.all({t: 'pv', done: 1, pass, yes, no, total, by: v.name});
      if (pass) {
        this.all({t: 'pz', v: true});
        this.save();
      }
      return;
    }
    if (send) this.all({t: 'pv', by: v.name, yes, no, total, left: Math.max(0, Math.ceil((v.end - Date.now()) / 1000)), voted: {y: [...v.yes], n: [...v.no]}});
  }
  tick() {
    const now = Date.now(),
      dt = Math.min(0.25, (now - this.lastT) / 1000);
    this.lastT = now;
    const g = this.game;
    if (this.connected() === 0) {
      if (!this.idleAt) this.idleAt = now;
      if (now - this.idleAt > 60000) {
        this.save();
        this.stopTimer();
        this.reportLobby(false, 1);
      }
      return;
    }
    this.idleAt = 0;
    if (now - this.repAt > 30000) this.reportLobby(); // também na espera e em pausa: a lista esquece em 90 s quem não dá notícia
    if (this.pv) this.pvCheck(false);
    if (this.phase === 'select') {
      if (this.pc++ % 100 === 0) this.save();
      const before = Math.ceil(this.selT);
      this.selT -= dt;
      if (Math.ceil(this.selT) !== before) this.broadcastPl();
      if (this.selT <= 0) this.beginMatch();
      return;
    }
    if (this.phase !== 'play' || this.paused) return;
    // jogadores desconectados: bot assume depois de 20s
    for (const p of this.players.values())
      if (!p.on && p.nat && p.leftAt && now - p.leftAt > 20000) {
        const n = g.nations[p.nat];
        if (n && n.human === p.id) {
          n.human = 0;
          g.refreshAI();
        }
        p.leftAt = 0;
        this.broadcastPl();
      }
    // velocidade: o tempo de jogo anda vel vezes mais, em passos de no máximo o tamanho normal (batalhas e marchas contam com isso)
    const vel = this.cfg.vel || 1,
      n = this.cfg.sandbox && this.cfg.sb ? this.cfg.sb.spd || 1 : Math.ceil(vel),
      st = this.cfg.sandbox ? dt : (dt * vel) / n;
    let w = null;
    g.foco = this.cfg.sandbox ? [...this.players.values()].map((p) => (p.on && p.host ? this.foco(p) : 0)).find(Boolean) || 0 : 0;
    for (let i = 0; i < n && !w; i++) w = g.step(st);
    this.pc++;
    if (this.pc % 3 === 0) this.avisaAtaque(now); // a marcha mais curta dura 0,8 s
    if (this.pc % 300 === 0) this.save();
    if (this.pc % 3 === 0) this.broadcastDelta();
    if (w) {
      this.phase = 'over';
      this.broadcastDelta();
      this.save();
      this.all({
        t: 'end',
        win: w.win,
        lead: w.lead,
        pct: +w.pct.toFixed(3),
        tempo: !!w.tempo,
        names: w.win.map((i) => g.nations[i].name),
        shares: w.win.map((i) => +g.ownShare(i).toFixed(4)),
        stats: g.statsOut(),
      });
      this.recordRank(w);
      this.broadcastPl();
      this.reportLobby();
    }
  }
  // quem está com a aba escondida não recebe o mapa: avisa o ataque para o navegador notificar (1 a cada 30 s por jogador)
  avisaAtaque(now) {
    const g = this.game;
    for (const p of this.players.values()) {
      const eu = p.nat || (p.host && this.cfg.sandbox && this.cfg.sb && this.cfg.sb.ctl);
      if (!p.on || !p.hid || !eu || now - (p.atkT || 0) < 30000) continue;
      const a = ataqueContra(g, eu);
      if (!a) continue;
      p.atkT = now;
      this.send(p, {t: 'atk', r: a.to, by: a.nat, n: Math.floor(a.n)});
    }
  }
  recordRank(w) {
    const g = this.game,
      hs = [...this.players.values()].filter((p) => p.nat || p.fim);
    if (hs.length < 2) return; // ranking só conta partidas com 2+ jogadores
    const rows = hs.map((p) => ({name: p.name, w: !!p.nat && w.win.includes(p.nat), ...(p.nat ? {c: g.st[p.nat].conq, k: g.st[p.nat].kills} : p.fim)}));
    const stub = this.env.LOBBY.get(this.env.LOBBY.idFromName('main'));
    this.ctx.waitUntil(stub.fetch('https://lobby/score', {method: 'POST', body: JSON.stringify(rows)}).catch(erroLog('guardar ranking falhou')));
  }
  beginMatch() {
    const g = this.game,
      free = g.nations.filter((n) => n && n.alive && !n.neutral && n.secs.length >= 2 && !n.human);
    const taken = new Set([...this.players.values()].map((p) => p.nat).filter(Boolean));
    for (const p of this.players.values()) {
      if (!p.on && !p.nat) continue;
      if (!p.nat && !p.spec) {
        const opts = free.filter((n) => !taken.has(n.id));
        const pick = opts[(Math.random() * opts.length) | 0];
        if (pick) {
          p.nat = pick.id;
          taken.add(pick.id);
        }
      }
      if (p.nat) {
        g.nations[p.nat].human = p.id;
        p.played = true;
      }
    }
    g.start();
    this.phase = 'play';
    this.pc = 0;
    this.all({t: 'go'});
    this.broadcastPl();
    this.save();
    for (const p of this.players.values()) this.send(p, this.snapMsg(p));
    this.reportLobby();
  }
  // entrada com a partida em andamento: só quem ainda não jogou nela (eliminado continua assistindo); id 0 = sorteia um país de bot
  lateJoin(p, id) {
    const g = this.game;
    if (p.nat || p.spec || p.played || g.over || this.cfg.botsOnly || this.cfg.tutorial) return;
    const taken = new Set([...this.players.values()].map((q) => q.nat));
    if (this.cfg.sb && this.cfg.sb.ctl) taken.add(this.cfg.sb.ctl);
    const free = g.nations.filter((n) => n && n.alive && !n.neutral && !n.human && !taken.has(n.id) && n.secs.length);
    let n = free.find((x) => x.id === id);
    if (!id) {
      const big = free.filter((x) => x.secs.length >= 2),
        opts = big.length ? big : free;
      n = opts[(Math.random() * opts.length) | 0];
    }
    if (!n) return;
    p.nat = n.id;
    p.played = true;
    p.fim = undefined;
    p.leftAt = 0;
    g.lateJoin(n.id, p.id);
    this.all({t: 'lg', x: '👋 ' + p.name + ' entrou na partida com ' + n.name + ' (protegido por ' + g.tx(600) + ')'});
    this.broadcastPl();
    this.send(p, this.snapMsg(p));
    this.save();
    this.reportLobby();
  }
  broadcastDelta() {
    const g = this.game,
      fog = this.fogOn(),
      shared = fog ? null : g.deltaRegs(null),
      mk = g.mk,
      ar = g.ar,
      cache = new Map();
    g.mk = [];
    g.ar = [];
    const popRow = (r) => [r.id, Math.round(r.pop * 100), Math.round((r.pg || 0) * 10000)];
    const changed = new Set(g.popD);
    const pp = [...changed].map((id) => {
      const r = g.regions[id];
      r.popS = r.pop;
      r.pgS = r.pg || 0;
      return popRow(r);
    });
    g.popD.clear();
    for (const p of this.players.values()) {
      if (!p.on) continue;
      if (p.hid) {
        if (this.pc % 25 === 0) this.send(p, {t: 'd', gt: +g.gt.toFixed(1)});
        continue;
      } // aba oculta/tela apagada: sem deltas (só um sinal de vida); ao voltar, o cliente pede um snapshot novo
      let regs = shared,
        mkp = mk,
        ppp = pp;
      if (fog) {
        const v = p.nat ? cache.get(p.nat) || (cache.set(p.nat, g.visFor(p.nat)), cache.get(p.nat)) : null;
        if (!p.last) p.last = new Int32Array(g.regions.length * 7).fill(-9);
        regs = g.deltaRegs(v, p.last);
        if (v) {
          mkp = mk.filter((e) => v[e[1]] || v[e[2]]);
          // população: só do que se vê; o que acaba de aparecer vai inteiro e o que some é zerado
          const seen = p.seen || new Uint8Array(g.regions.length).fill(1);
          ppp = [];
          for (const r of g.regions) {
            if (v[r.id]) {
              if (changed.has(r.id) || !seen[r.id]) ppp.push(popRow(r));
            } else if (seen[r.id]) ppp.push([r.id, 0, 0]);
          }
        }
        p.seen = v;
      }
      const base = {t: 'd', gt: +g.gt.toFixed(1)};
      if (regs.length) base.r = p.c2 ? regs.c : regs;
      if (mkp.length) base.mk = this.semRota(mkp, this.foco(p));
      if (ar.length) base.ar = ar;
      if (ppp.length) base.pp = ppp;
      const lu = g.landRows(fog ? p.seen : null),
        sig = JSON.stringify(lu);
      if (sig !== p.luSig) {
        p.luSig = sig;
        base.lu = lu;
      }
      const du = g.obraRows(fog ? p.seen : null),
        dsig = JSON.stringify(du);
      if (dsig !== p.duSig) {
        p.duSig = dsig;
        base.du = du;
      }
      if (this.pc % 30 === 0) base.techs = g.nations.map((n) => (n && n.tech ? packTech(n.tech) : 0));
      const f = this.foco(p),
        n = f ? g.nations[f] : null,
        m = n ? {...base, g: Math.floor(n.gold), inc: +g.income(n).toFixed(2), rp: Math.floor(n.rp || 0), tk: n.tech} : base;
      this.send(p, m);
    }
  }
}

/* ---------------- Worker ---------------- */
// erros do navegador dos jogadores: vão só para o log do servidor (Cloudflare > Workers > Logs, ou servidor.log no .exe)
let errT = 0,
  errN = 0;
async function clientErr(req) {
  const now = Date.now();
  if (now - errT > 60000) {
    errT = now;
    errN = 0;
  }
  if (++errN <= 30 && +(req.headers.get('content-length') || 0) <= 2000) {
    try {
      const e = JSON.parse((await req.text()).slice(0, 2000));
      const f = (x, n) =>
        String(x || '')
          .replace(/[\u0000-\u001f]+/g, ' ')
          .slice(0, n);
      console.log('[erro-cliente]', f(e.v, 12), f(e.d, 8), f(e.b, 20), '|', f(e.m, 400));
    } catch {}
  }
  return new Response(null, {status: 204});
}
// contas: só no site (o servidor de casa manda o jogador para a página segura e aqui confere o passe)
async function rotaConta(req, env, u) {
  const op = u.pathname.slice('/api/conta/'.length);
  if (req.method !== 'POST' || env.LOCAL || !env.CONTAS || !/^[a-z]+$/.test(op)) return json({}, 404);
  const o = req.headers.get('origin');
  if (o && o !== u.origin) return json({ok: false, erro: 'Origem inválida.'}, 403);
  if (op === 'config') return json({google: env.GOOGLE_CLIENT_ID || ''}); // sem o ID, o botão do Google não aparece
  let m;
  try {
    m = JSON.parse((await req.text()).slice(0, 6000)) || {}; // o token do Google passa de 1 KB
  } catch {
    return json({}, 400);
  }
  return env.CONTAS.get(env.CONTAS.idFromName('main')).fetch('https://contas/' + op, {
    method: 'POST',
    headers: {'x-ip': req.headers.get('cf-connecting-ip') || ''},
    body: JSON.stringify({...m, site: u.host}),
  });
}
export {Contas} from './contas.js';

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname === '/api/err' && req.method === 'POST') return clientErr(req);
    if (u.pathname.startsWith('/api/conta/')) return rotaConta(req, env, u);
    if (u.pathname === '/api/ranking') return env.LOBBY.get(env.LOBBY.idFromName('main')).fetch('https://lobby/rank');
    if (u.pathname === '/api/rooms' && req.method === 'GET') return env.LOBBY.get(env.LOBBY.idFromName('main')).fetch('https://lobby/list');
    if (u.pathname === '/api/rooms' && req.method === 'POST') {
      if (env.ROOM.count && env.ROOM.count() >= 150) return json({err: 'limite de salas atingido'}, 429);
      const txt = await req.text();
      if (txt.length > 4096) return json({err: 'corpo grande demais'}, 413);
      let c;
      try {
        c = txt ? JSON.parse(txt) : {};
      } catch {
        return json({err: 'json inválido'}, 400);
      }
      if (!c || typeof c !== 'object' || Array.isArray(c)) return json({err: 'json inválido'}, 400);
      const ip = !env.LOCAL && req.headers.get('cf-connecting-ip');
      if (ip) {
        const l = await env.LOBBY.get(env.LOBBY.idFromName('main')).fetch('https://lobby/nova', {method: 'POST', headers: {'x-ip': ip}});
        if ((await l.json()).ok === false) return json({err: 'Muitas salas criadas em pouco tempo. Espere alguns minutos ou entre em uma já aberta.'}, 429);
      }
      const A = 'abcdefghjkmnpqrstuvwxyz23456789';
      let id = '';
      const b = crypto.getRandomValues(new Uint8Array(5));
      for (const x of b) id += A[x % A.length];
      const stub = env.ROOM.get(env.ROOM.idFromName(id));
      await stub.fetch('https://room/init', {method: 'POST', body: JSON.stringify({...c, id})});
      return json({id});
    }
    if (u.pathname === '/api/room/close' && req.method === 'POST') {
      const id = u.searchParams.get('id') || '';
      if (!/^[a-z0-9]{3,12}$/.test(id) || req.headers.get('x-war') !== '1') return json({ok: false}, 400);
      const r = await env.ROOM.get(env.ROOM.idFromName(id)).fetch('https://room/close?tok=' + encodeURIComponent(u.searchParams.get('tok') || ''), {method: 'POST'});
      if (r.ok) await env.LOBBY.get(env.LOBBY.idFromName('main')).fetch('https://lobby/update', {method: 'POST', body: JSON.stringify({id, del: 1})});
      return r.ok ? json({ok: true}) : json(await r.json(), r.status);
    }
    const ck = u.pathname.match(/^\/api\/check\/([a-z0-9]{3,12})$/);
    // endereço que o jogador abriu: o passe da conta só vale para ele
    u.searchParams.set('aud', env.LOCAL ? req.headers.get('x-war-aud') || '' : u.host);
    if (ck) return env.ROOM.get(env.ROOM.idFromName(ck[1])).fetch('https://room/check' + u.search);
    const m = u.pathname.match(/^\/ws\/([a-z0-9]{3,12})$/);
    if (m) {
      const stub = env.ROOM.get(env.ROOM.idFromName(m[1]));
      const r = new Request('https://room/ws' + u.search, req);
      return stub.fetch(r);
    }
    return new Response('Not found', {status: 404});
  },
};
