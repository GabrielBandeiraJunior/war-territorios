// Simulação autoritativa (roda só no servidor).
import {scBan} from '../public/scenarios.js';
import {TECH, TECH_KEYS, techName, noTech, startTech, saveK, recK, marchK} from '../public/techs.js';
import {CONTS, HIST_END, REAL_END, genWorld, W, H, SZ, linkOk, alliedRoute, seaAccess, seaLink, seaPath, reach, wdx, pfOf, TER} from '../public/world.js';
import {EVT, EVS, evInfo} from '../public/events.js';
import {partidaMethods} from './partida.js';
import {ecoMethods, ECO, ECO_COST, BUILD_NAMES, climOf} from './econ.js';
import {navyMethods} from './navy.js';
import {peaceMethods} from './peace.js';
import {vassalMethods} from './vassal.js';
import {ultimatoMethods} from './ultimato.js';
import {botMethods} from './bots.js';
import {landMethods} from './land.js';
import {obraMethods} from './obras.js';
import {DUR, avarias, durCusto, durK, trilhoOk} from '../public/obras.js';
import {BOMB_TER, TUNDRA, FLANCO, FLANCO_MIN, ART_DEF, FORT_PESO, BATALHA} from '../public/combate.js';
import {motivoMethods} from './motivos.js';
import {batalhaMethods} from './batalhas.js';
import {durTxt} from '../public/vel.js';
import {LAND_UNITS} from '../public/landdata.js';
import {filaPasso} from './fila.js';
// agressividade dos bots (baixa, média, alta): muda só o quanto atacam. Produção, obras, pesquisa e diplomacia são iguais nas três.
// iv: intervalo entre decisões; atk / civ: chance de a decisão poder ser militar / de gestão (a alta decide mais vezes, mas só para lutar)
export const DIFF = {
  easy: {iv: 1, atk: 0.5, civ: 1, dom: 0.5, minDiff: 5, ratio: 0.6, mis: 0.35, camp: 0.2},
  med: {iv: 1, atk: 1, civ: 1, dom: 1, minDiff: 2, ratio: 0.75, mis: 1, camp: 0.4},
  hard: {iv: 0.6, atk: 1, civ: 0.6, dom: 1.6, minDiff: 1, ratio: 0.85, mis: 1.6, camp: 0.2},
};
export const COST = {rail: 40, fort: 90, port: 70, silo: 120, aa: 100, radar: 80, air: 110, fab: 130, uni: 150};
export const SIEGE = {mul: 0.5, drain: 0.003, min: 2, every: 2}; // cerco: grupo de setores ligados sem litoral, sem aeroporto e só com vizinhos em guerra com ele: cada setor rende 50% e perde 0,3%/s das tropas (mínimo 2)
export const ENC = {mul: 0.6, max: 2}; // enclaves: setor conquistado fora do bloco da capital rende 60%; bots limitam-se a 2 enclaves
// recompensa de extinção (opção da sala): quando uma nação é extinta, cada nação ganha ouro por setor que tomou dela em combate
export const EXT = {per: 15};
export const OCC = {t: 240, mul: 0.35, loot: 40, takeGold: 0.1}; // ocupação: saque ao conquistar; setor ocupado rende só 35% e volta ao normal em 4 min
export const FAB = {max: 3, recruit: 0.15, weapon: 0.12}; // fábricas estatais (até 3 contam): -15% no custo de recrutar e -12% no de mísseis/aviões cada
export const UNI = {rp: 0.6, max: 4}; // universidades: pontos de pesquisa por segundo (até 4 contam)
export {TECH}; // árvore de pesquisa: ver public/techs.js
export const DAMG = {bomb: 0.35, missile: 0.55, recover: 0.1, mul: 0.7, cost: 60}; // dano por bombardeio: produção cai até -70%; recupera 10%/min sozinho; reconstruir custa ouro
export const REF = {round: 0.012, bomb: 0.03, missile: 0.08, conq: 0.1, keep: 0.6, flee: 0.7, min: 0.15, max: 1.5}; // refugiados: fração da população que foge, mínimo/máximo em relação à população original
export const REV = {
  rate: [1 / 400, 1 / 1100, 0],
  assim: 600,
  indep: 600,
  warn: 0.5,
  alert: 0.8,
  garr: 0.45,
  garr3: 0.2,
  garr8: 0.08,
  garrHalf: 0.75,
  fort: 0.65,
  ally: 0.3,
  cap: [18, 0.6, 35, 0.8],
  calm: 90,
  pacCost: 50,
  pacCut: 0.4,
  rebArmy: 4,
  reb: 0.5,
  fk: 0.02,
}; // revoltas (branch futuro): descontentamento/s por afinidade [longe, vizinho, natal]; assimilação em 10 min; independência após 10 min de revolta; v1.17: revoltas muito mais raras (só setores recém-conquistados, sem guarnição e com temperamento alto chegam a 100%) e rebeldes mais fracos
// População dinâmica (v. "Crescimento populacional" nos tipos de mapa): cada setor cresce numa taxa por minuto que depende da região (continente/época),
// do clima (zona + estação do ano, que inverte entre os hemisférios), de eventos mundiais e da guerra (dano, cerco, ocupação, revolta).
// Cresce de forma logística até cap x a população inicial; acima disso encolhe devagar.
export const POP = {
  base: 0.005, // 0,5% ao minuto (base, antes dos multiplicadores)
  cap: 1.7,
  year: 480, // um "ano" do jogo = 8 min: estações de 2 min
  cont: [0.8, 1, 0.35, 2, 1.1, 0.9], // mundo atual: América do Norte, do Sul, Europa, África, Ásia, Oceania (Europa quase estagnada, África crescendo rápido)
  amp: [0.15, 0.5, 0.9], // amplitude da estação por zona: tropical (<23°), temperada (<50°), fria
  war: {dam: 0.05, siege: 0.02, occ: 0.006, rebel: 0.012}, // perdas por minuto (guerra)
  ev: {winter: 0.4, drought: 0.3, droughtLoss: 0.004, crisis: 0.8},
  min: -0.08,
  max: 0.05,
  farm: 1.5, // fazenda (economia avançada): o setor cresce 1,5x mais rápido
};
export const PACT = {t: 360, bonus: 0.1, max: 3}; // PRESENTE (antigo acordo comercial; só com aliado ou tratado, sem aceitar): +10% de ouro para cada lado (até 3 acordos), dura 6 min
export const AIR = {R: 55, spd: 40, cd: 12, cost: {b: 60, s: 25}, chance: 0.7, spyDur: 25, spyR: 14, kill: 0.2, max: 6}; // aeroporto lança bombardeiros (b) e aviões espiões (s)
const AA_SECS = 10; // bots: um antiaéreo a cada tantos setores
const temAA = (s) => s.aa || (s.q && s.q.some((x) => x.b === 'aa')); // pronto ou em obra
export const PARA = {R: AIR.R, spd: 30, aa: 0.35, max: 0.9}; // paraquedistas: saem de um aeroporto até um setor INTERIOR inimigo (alcance R); antiaéreo na região abate aa+nível das tropas (máx. 90%)
export const MISS = {oil: 15, cost: 40, R: 60, AAR: 14, cd: 25, spd: 25, chance: 0.8, max: 4, win: 60, radarR: 35, kill: [0.1, 0.15]}; // míssil: custo, alcance máx. (células), alcance do antiaéreo, recarga do silo (s), velocidade, chance de abate
// recompensa por continente (opção da sala): prêmio único ao dominar (por setor do continente; metade dos setores iniciais de cada um não conta),
// bônus em ouro a cada 2 min de domínio; setor recebido por troca só conta após 5 min; aliança só soma se tiver 60 s
export const CONT = {prize: 30, per: 10, tick: 120, trade: 300, ally: 60, every: 2, ai: {from: 0.15, margin: 1.5, after: 300}}; // ai (bots): alvo = continente em que já têm 15%; folga de tropas no ataque; campanha só após 5 min (chance por decisão: DIFF.camp)
export const START = {base: 3, share: 3}; // tropas iniciais: fixas por setor e parte média (por setor do mundo) que segue o exército real
export const RECRUIT = {n: 10, gold: 3, opts: [10, 50, 100, 500, 1000, 2000]}; // recrutamento: até 10 tropas por clique, 3 de ouro cada (sem teto por setor)
const ROUND = 0.6,
  BATTLE_SUP_MIN = 0.25, // perda mínima do atacante com superioridade esmagadora (ver resolveRound)
  BATTLE_SPEED_MAX = 40,
  BATTLE_MAX = 10, // nenhuma batalha passa deste tempo (s), qualquer que seja o número de tropas
  BATTLE_MIN = 0.5, // nenhuma batalha acaba antes disto (s de relógio, em qualquer velocidade): dá para ver a luta acontecer
  GRUPO = {max: 300, passo: 2}, // envio em grupo: máximo de alvos por ordem e alvos atendidos por passo do servidor
  BATTLE_TICK = 0.25, // maior passo do servidor: a batalha termina um passo antes do limite
  SIEGE_MAX = 150,
  ALLY_TIME = 1800, // aliança: 30 min
  NAP_TIME = 1800, // tratado de não agressão: 30 min (proíbe atacar; não dá passagem nem visão)
  TRADE_TTL = 40,
  TRADE_WARS = 5, // países, no máximo, na cláusula de guerra de cada lado de uma troca
  TRADE_TROOP_VAL = 3, // valor em ouro de cada tropa oferecida numa troca (o custo de recrutar), para os bots avaliarem
  MAX_TRADE_REGS = 40,
  MAX_TRADE_GOLD = 1000000,
  TRADE_RES = ['food', 'iron', 'coal', 'wood', 'oil'], // recursos negociáveis (só com a Economia avançada)
  TRADE_RES_NAME = {food: 'alimentos', iron: 'ferro', coal: 'carvão', wood: 'madeira', oil: 'petróleo'},
  TRADE_RES_VAL = {food: 0.4, iron: 2, coal: 1.5, wood: 1, oil: 3}, // valor em ouro por unidade: os bots só aceitam se receberem 10% a mais do que dão
  MAX_TRADE_RES = 100000,
  PASS_TIME = 1800, // passagem de tropas negociada numa troca: 30 min
  PASS_VAL = 150, // quanto vale (em ouro) para os bots
  TRUCE_TIME = 600,
  WAR_GRACE = 600,
  NEWBIE_TIME = 600, // quem entra com a partida em andamento: tempo sem declarar guerra, atacar nem ser atacado
  BOT_ALLIES = 2, // aliados ao mesmo tempo que um bot aceita (jogadores: sem limite)
  PROP_CD = 120, // depois de uma recusa, espera para propor o mesmo ao mesmo país
  WAR_BOLD = 600, // bot sem declarar guerra por este tempo fica mais ousado
  WAR_STALL = 300, // guerra sem combate por este tempo: os bots propõem paz
  WAR_MAX = {easy: 1, med: 2, hard: 3}, // guerras ao mesmo tempo que um bot aceita antes de declarar outra
  DIPN = {
    truce: 'Tratado de paz',
    nap: 'Proposta de tratado de não agressão',
    aid: 'Pedido de ajuda militar',
    vas: 'Pedido para ser seu vassalo',
    ult: 'Ultimato',
    pact: 'Presente',
  },
  AID_CD = 90,
  CAP_GOLD = 1.2; // alianças duram 10 min de jogo e não podem ser rompidas
export {TRADE_RES, TRADE_RES_VAL, WAR_GRACE};
const rn = (r) => r.name || 'setor ' + r.idx;
const sizeF = (r) => Math.max(0.6, Math.min(1.8, Math.sqrt(r.cells.length / SZ)));

const mmss = (s) => Math.floor(Math.ceil(s) / 60) + ':' + String(Math.ceil(s) % 60).padStart(2, '0');

// fim da mensagem de marcha: setores que faltam, destino final pelo mar, tanques e canhões (só quando existem)
export const mkFim = (m) => (m.tk || m.art ? [m.rest || 0, m.sd ?? null, m.tk || 0, m.art || 0] : m.sd !== undefined ? [m.rest || 0, m.sd] : m.rest ? [m.rest] : []);
export class Game {
  // sorteio: número que alimenta os sorteios da partida (dados, bots, clima). Sem ele, sai da semente do mapa: mesma semente e mesmos passos = mesma partida.
  // O servidor passa um número secreto, porque a semente do mapa vai para os navegadores e deixaria prever as batalhas.
  constructor(seed, settings, hooks, sorteio) {
    this.settings = settings;
    this.hooks = hooks;
    this.seed = seed;
    this.fila = []; // envios em grupo à espera: [país, alvo, [[origem, tropas, tanques/artilharia]]]
    this.rs = (sorteio === undefined ? seed ^ 0x2c1b3c6d : sorteio) >>> 0; // estado do sorteio; vai no salvamento
    const w = genWorld(seed, (settings && settings.wl) || 1, (settings && settings.sc) || '');
    this.ban = scBan(settings && settings.sc);
    this.w = w;
    if (settings && settings.goal0 !== undefined) {
      // salas antigas: a meta subia para o tamanho do maior bloco; aliados não somam mais, então volta a escolhida pelo anfitrião
      settings.goal = settings.goal0;
      delete settings.goal0;
    }
    this.regions = w.regions;
    for (const r of this.regions) r.home = r.nat;
    this.encDirty = true;
    this.encT = 0;
    this.nations = w.nations;
    this.NN = w.NN;
    this.totalLand = w.totalLand;
    this.cs = w.cs;
    this.gt = 0;
    this.marches = [];
    this.missiles = [];
    this.ships = []; // marinha (navy.js)
    this.sid = 1;
    this.battles = [];
    this.btl = []; // registro das batalhas terminadas (batalhas.js)
    this.btlN = 0;
    this.mid = 1;
    this.mk = [];
    this.ar = [];
    this.pend = new Map();
    this.propCd = new Map(); // 'tipo:de>para' -> quando pode propor de novo (após recusa)
    this.fightAt = new Map(); // par em guerra -> último combate (ou a declaração)
    this.allyExp = new Map();
    this.allyAt = new Map(); // início de cada aliança (a duração varia: alianças históricas duram mais)
    this.trades = new Map();
    this.passes = new Map(); // 'quem>dono' -> fim da passagem negociada
    this.peaces = new Map(); // exigências de paz aguardando resposta
    this.tribs = []; // tributos em andamento
    this.peaces = new Map(); // exigências de paz aguardando resposta
    this.tribs = []; // tributos em andamento
    this.ults = new Map(); // ultimatos a jogadores, esperando resposta: 'de>para' -> exigência (o prazo fica em pend)
    this.fant = new Map(); // país derrotado -> {by, exp}: o vencedor ainda pode criar um governo fantoche
    this.tid = 1;
    this.truces = new Map();
    this.newbies = new Map(); // nação -> gt em que acaba a proteção de quem entrou depois do início
    this.wars = new Set(); // pares em guerra (só vale com settings.warRule)
    this.naps = new Set(); // chaves de this.truces que são tratados de não agressão (30 min) e não tratados de paz (10 min)
    this.aidCd = new Map();
    this.pacts = new Map();
    this.popD = new Set();
    this.initStats();
    this.evInit();
    this.econAcc = 0;
    this.winAcc = 0;
    this.started = false;
    this.over = false;
    this.livre = false; // continuaram jogando depois da vitória: ninguém mais vence
    this.last = new Int32Array(this.regions.length * 7).fill(-9);
    this.revInit();
  }
  // velocidade da partida: o tempo de jogo (gt) corre vel vezes mais rápido que o relógio
  get vel() {
    return this.settings.vel || 1;
  }
  // segundos de relógio -> tempo de jogo (prazos de resposta, que não encurtam com a velocidade)
  rt(s) {
    return s * this.vel;
  }
  // tempo de jogo -> texto com o tempo de relógio
  tx(s) {
    return durTxt(s / this.vel);
  }
  revInit() {
    this.gone = new Set();
    this.rvs = {rev: 0, indep: 0, join: 0, retake: 0, noslot: 0};
    for (const n of this.nations) if (n) n.born = false;
    for (const r of this.regions) {
      r.home = r.nat;
      r.aff = 2;
      r.rev = 0;
      r.cAge = 0;
      r.rebel = false;
      r.rebT = 0;
      r.rarm = 0;
      r.calm = 0;
      r.prev = 0;
      r.temper = 1;
      r.warned = 0;
    }
  }
  // sorteio próprio da partida (0 a 1); use sempre este nas regras, nunca Math.random
  rnd() {
    let t = (this.rs = (this.rs + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  emit(nats, m) {
    this.hooks.emit(nats, m);
  }
  /* ----- eventos mundiais (opção da sala "ev"): um por vez, anunciado antes; sorteio próprio, separado do sorteio geral (rnd) ----- */
  evInit() {
    this.evs = {nx: EVT.first, e: null, s: (this.seed ^ 0x5e7a11) >>> 0, last: ''};
  }
  evRand() {
    let t = (this.evs.s = (this.evs.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  evInt([a, b]) {
    return a + Math.floor(this.evRand() * (b - a + 1));
  }
  // evento em andamento (já começou e não terminou), ou null
  evOn() {
    const e = this.evs.e;
    return e && this.gt >= e.t0 && this.gt < e.t1 ? e : null;
  }
  evHas(e, r) {
    if (!e.ids) return false;
    if (!e.set) Object.defineProperty(e, 'set', {value: new Set(e.ids), configurable: true}); // fora do JSON (salvar e mandar ao navegador)
    return e.set.has(r.id);
  }
  evMake(k, t0) {
    const R = this.regions,
      e = {k, t0, t1: t0 + this.evInt(EVT.dur), ids: null, a: 'mundo todo'};
    const lat = (r) => 84 - r.cy * 0.5;
    if (k === 'winter') {
      const north = this.evRand() < 0.65;
      e.ids = R.filter((r) => (north ? lat(r) > EVT.winterLat[0] : lat(r) < EVT.winterLat[1])).map((r) => r.id);
      e.a = north ? 'hemisfério norte' : 'hemisfério sul';
    } else if (k === 'drought') {
      const land = R.filter((r) => lat(r) > -45 && lat(r) < 60),
        c = land[Math.floor(this.evRand() * land.length)];
      e.ids = R.filter((r) => Math.hypot(wdx(c.cx, r.cx), c.cy - r.cy) <= EVT.droughtR).map((r) => r.id);
      // nome da área: a nação com mais setores dentro dela
      const n = {};
      for (const i of e.ids) n[R[i].nat] = (n[R[i].nat] || 0) + 1;
      e.a = 'perto de ' + this.nations[+Object.keys(n).sort((a, b) => n[b] - n[a])[0]].name;
    } else if (k === 'oil') {
      const land = R.filter((r) => lat(r) > -60),
        n = Math.min(land.length, this.evInt(EVT.oilN)),
        ids = new Set();
      while (ids.size < n) ids.add(land[Math.floor(this.evRand() * land.length)].id);
      e.ids = [...ids];
      e.a = n + ' setores';
    }
    return e;
  }
  evSet(e) {
    this.evs.e = e;
    this.emit(null, {t: 'ev', e});
  }
  evStart(k, t0) {
    const i = evInfo(k),
      e = this.evMake(k, t0);
    this.evs.last = k;
    this.evs.nx = t0 + this.evInt(EVT.gap);
    this.evSet(e);
    return e;
  }
  // sandbox: o anfitrião dispara um evento na hora
  evForce(k) {
    if (!this.settings.ev || !this.started || !evInfo(k)) return false;
    const e = this.evStart(k, this.gt);
    this.emit(null, {t: 'lg', x: evInfo(k).ic + ' ' + evInfo(k).n + ' começou (' + e.a + '): ' + evInfo(k).fx});
    return true;
  }
  evTick(prev) {
    if (!this.settings.ev) return;
    const e = this.evs.e;
    if (e) {
      const i = evInfo(e.k);
      if (prev < e.t0 && this.gt >= e.t0) this.emit(null, {t: 'lg', x: i.ic + ' ' + i.n + ' começou (' + e.a + '): ' + i.fx});
      if (this.gt >= e.t1) {
        this.emit(null, {t: 'lg', x: i.ic + ' ' + i.end});
        this.evSet(null);
      }
    } else if (this.gt >= this.evs.nx - EVT.warn) {
      const ks = EVS.map((x) => x.k).filter((k) => k !== this.evs.last),
        k = ks[Math.floor(this.evRand() * ks.length)],
        n = this.evStart(k, Math.max(this.gt, this.evs.nx)),
        i = evInfo(k);
      this.emit(null, {t: 'lg', x: i.ic + ' ' + i.n + ' em ' + this.tx(EVT.warn) + ' (' + n.a + ')'});
    }
  }
  // multiplicador do evento sobre um setor; kind: 'army' (produção de tropas) ou 'gold'
  evMul(r, kind) {
    const e = this.evOn();
    if (!e) return 1;
    if (e.k === 'winter') return kind === 'army' && this.evHas(e, r) ? EVT.winter : 1;
    if (e.k === 'drought') return this.evHas(e, r) ? EVT.drought : 1;
    if (e.k === 'crisis') return kind === 'gold' ? EVT.crisis : 1;
    return 1;
  }
  evOil(r) {
    const e = this.evOn();
    return e && e.k === 'oil' && this.evHas(e, r) ? EVT.oil : 0;
  }
  // bots: setor com petróleo (anunciado ou já jorrando) vale mais como alvo
  evBot(r) {
    const e = this.evs.e;
    return e && e.k === 'oil' && this.evHas(e, r) ? EVT.oilBot : 0;
  }
  initStats() {
    this.st = this.nations.map((n) => (n ? {conq: 0, lost: 0, kills: 0, dead: 0, gold: 0, peak: 0} : null));
  }
  // acordo de fato: mesma nação, aliança, tratado de paz ou de não agressão
  friendly(a, b) {
    const x = this.lordOf(a),
      y = this.lordOf(b); // o vassalo segue os acordos do suserano
    return x === y || this.nations[x].allies.has(y) || (this.truces.get(this.allyKey(x, y)) || 0) > this.gt;
  }
  // não pode atacar: há acordo ou (com a regra de guerra) a guerra não foi declarada; terra sem dono é sempre livre
  peace(a, b) {
    if (this.friendly(a, b)) return true;
    if ((this.shield(a) || this.shield(b)) && !this.nations[a].neutral && !this.nations[b].neutral) return true;
    return !!this.settings.warRule && !this.nations[a].neutral && !this.nations[b].neutral && !this.atWar(a, b);
  }
  // peace() com memória, para os laços dos bots que perguntam pelo mesmo país centenas de vezes seguidas (vale só dentro da decisão)
  pazCom(id) {
    const m = [];
    return (x) => (m[x] ??= this.peace(x, id));
  }
  // segundos de proteção que restam a um recém-chegado (0 = sem proteção)
  shield(id) {
    return Math.max(0, (this.newbies.get(id) || 0) - this.gt);
  }
  newbieList() {
    return [...this.newbies].filter(([, e]) => e > this.gt);
  }
  // um jogador assume a nação de um bot no meio da partida: os combates dela param e começa a proteção. As guerras acabam, menos as de um
  // vassalo: são do suserano, e o jogador continua vassalo (a proteção impede combates até acabar)
  lateJoin(id, pid) {
    const n = this.nations[id];
    n.human = pid;
    if (!n.lord) for (const f of this.foes(id)) this.endWar(id, f);
    for (const o of this.nations) if (o && o.id !== id && !o.neutral) this.stopFights(id, o.id);
    const e = +(this.gt + NEWBIE_TIME).toFixed(1);
    this.newbies.set(id, e);
    this.refreshAI();
    this.emit(null, {t: 'nb', a: id, e});
  }
  atWar(a, b) {
    return this.wars.has(this.allyKey(a, b));
  }
  declareWar(from, to) {
    const F = this.nations[from],
      T = this.nations[to],
      say = (x) => F.human && this.emit([from], {t: 'lg', d: 1, x});
    if (!this.settings.warRule || !F || !T || from === to || !F.alive || !T.alive || F.neutral || T.neutral) return false;
    if (this.gt < WAR_GRACE) return (say('🕊 Ninguém pode declarar guerra nos primeiros ' + this.tx(WAR_GRACE) + ' (faltam ' + this.tx(WAR_GRACE - this.gt) + ')'), false);
    if (F.lord) return (say('⛓ Um vassalo não declara guerra: quem decide é ' + this.nations[F.lord].name), false);
    if (this.friendly(from, to)) return (say('🕊 Há aliança ou tratado com ' + T.name + ': ainda não dá para declarar guerra'), false);
    const own = this.shield(from),
      other = this.shield(to) || this.shield(this.lordOf(to)); // atacar um vassalo também é atacar o suserano
    if (own || other)
      return (say('🛡 ' + (own ? 'Você acabou de entrar' : T.name + ' acabou de entrar na partida') + ': sem guerra por mais ' + mmss((own || other) / this.vel)), false);
    if (this.atWar(from, to)) return false;
    this.startWar(from, to); // entram também o suserano e os vassalos dos dois lados
    this.emit(null, {t: 'lg', x: '⚔ ' + F.name + ' declarou guerra a ' + T.name});
    this.emit([to], {t: 'lg', d: 1, x: '⚔ ' + F.name + ' declarou guerra a você'});
    this.defesaMutua(from, to);
    this.avisoGuerra(from, to);
    return true;
  }
  // ataque negado por falta de guerra ou por acordo: diz ao jogador o motivo (no máximo um aviso a cada 2 s: um arrasto pode envolver vários setores)
  denyAttack(from, to) {
    const F = this.nations[from],
      T = this.nations[to];
    if (!F.human || this.gt - (F.denyT ?? -99) < 2) return;
    F.denyT = this.gt;
    const own = this.shield(from),
      other = this.shield(to);
    if (own || other)
      return void this.emit([from], {
        t: 'lg',
        d: 1,
        x: '🛡 ' + (own ? 'Você acabou de entrar e não pode atacar' : T.name + ' acabou de entrar e não pode ser atacado') + ' (mais ' + mmss((own || other) / this.vel) + ')',
      });
    const w = Math.ceil((WAR_GRACE - this.gt) / this.vel);
    this.emit([from], {
      t: 'lg',
      d: 1,
      x: this.passa(from, to)
        ? '🤝 ' + T.name + ' está do seu lado: suas tropas atravessam o território dele, mas não param lá. Arraste até um setor seu ou inimigo do outro lado'
        : this.friendly(from, to)
          ? '🕊 Não dá para atacar ' + T.name + ': há aliança, tratado de paz ou não agressão entre vocês'
          : '⚔ Para atacar ' +
            T.name +
            ', declare guerra primeiro' +
            (w > 0 ? ' (liberado em ' + Math.floor(w / 60) + ':' + String(w % 60).padStart(2, '0') + ')' : ' (botão direito no país)'),
    });
  }
  // país eliminado (ou vaga reaproveitada por um país novo): acaba com guerras, tratados, presentes e propostas dele
  dropDeals(id) {
    this.newbies.delete(id);
    this.freeAll(id);
    const has = (k) => Math.floor(k / 1000) === id || k % 1000 === id;
    for (const f of this.foes(id)) this.endWar(id, f);
    for (const k of [...this.truces.keys()])
      if (has(k)) {
        this.truces.delete(k);
        this.naps.delete(k);
        this.emit(null, {t: 'tc', a: Math.floor(k / 1000), b: k % 1000, v: 0});
      }
    for (const k of [...this.pacts.keys()]) if (has(k)) this.breakPact(Math.floor(k / 1000), k % 1000);
    this.tribs = this.tribs.filter((t) => t.from !== id && t.to !== id);
    this.clearAsks(id);
  }
  endWar(a, b) {
    for (const x of this.group(a)) for (const y of this.group(b)) if (x !== y) this.oneEndWar(x, y);
  }
  // países com quem está em guerra
  foes(id) {
    const o = [];
    for (const k of this.wars) {
      const a = Math.floor(k / 1000),
        b = k % 1000;
      if (a === id) o.push(b);
      else if (b === id) o.push(a);
    }
    return o;
  }
  // tropas que não podem mais lutar voltam para casa: setor de origem, senão um vizinho do alvo, senão o setor próprio mais perto
  sendHome(nat, n, from, to, eq = {}) {
    if (n < 1) return;
    const R = this.regions,
      o =
        from && from.nat === nat && !from.rebel
          ? from
          : to.adj.map((j) => R[j]).find((x) => x.nat === nat && !x.rebel) ||
            this.nations[nat].secs.filter((x) => !x.rebel).sort((x, y) => Math.hypot(wdx(x.cx, to.cx), x.cy - to.cy) - Math.hypot(wdx(y.cx, to.cx), y.cy - to.cy))[0];
    if (o) {
      o.armies += n;
      this.landGive(o, eq);
    }
  }
  // paz ou aliança: os combates entre os dois param e as tropas voltam para casa
  stopFights(a, b) {
    this.battles = this.battles.filter((x) => {
      const t = this.regions[x.to];
      if (!((x.nat === a && t.nat === b) || (x.nat === b && t.nat === a))) return true;
      this.btlFim(x, t, 'parou: paz ou aliança');
      this.sendHome(x.nat, x.n, this.regions[x.from], t, x);
      return false;
    });
  }
  warList() {
    const o = [];
    for (const k of this.wars) o.push([Math.floor(k / 1000), k % 1000]);
    return o;
  }
  // bots: propõem paz quando a guerra empaca e, havendo folga, declaram guerra ao país mais fraco ao alcance (por terra ou, sem opção, pelo mar)
  aiWar(n, war = true) {
    if (!this.settings.warRule || this.gt < WAR_GRACE || this.rnd() > 0.08) return;
    if (n.lord) return void (!this.rebelWhy(n.id) && this.rnd() < 0.3 + this.crise(n.lord) + this.apoioDe(n.id) && this.rebel(n.id)); // vassalo: não decide guerra nem paz, só se rebela
    if (this.aiVassal(n)) return;
    const R = this.regions,
      foes = this.foes(n.id);
    for (const f of foes) if (!this.nations[f].lord && this.aiPeace(n, f)) return;
    for (const f of foes)
      if (!this.nations[f].lord && this.gt - (this.fightAt.get(this.allyKey(n.id, f)) ?? 0) > WAR_STALL && !this.propWait('truce', n.id, f) && this.askOk(this.nations[f])) {
        this.dip('truce', n.id, f);
        if (!this.nations[f].human) break;
      }
    if (!war) return;
    // só ocupa vaga a guerra com combate recente: uma guerra parada (ex.: jogador que ignora a proposta de paz) não impede o bot de lutar com outros
    const hot = this.foes(n.id).filter((f) => this.gt - (this.fightAt.get(this.allyKey(n.id, f)) ?? 0) <= WAR_STALL).length,
      calm = Math.max(0, this.gt - (n.warT ?? WAR_GRACE)) / WAR_BOLD; // há quanto tempo não declara guerra: 1 = 10 min
    if (hot >= (WAR_MAX[this.settings.diff] || WAR_MAX.med) + (calm >= 1 ? 1 : 0)) return;
    const pow = (t) => t.secs.reduce((s, r) => s + r.armies, 0),
      mine = pow(n) * (1.3 + Math.min(1.7, calm * 0.85)), // sem alvo fraco por perto, vai aceitando vizinhos mais fortes (até 3x)
      ok = (t) => t && t.id !== n.id && t.alive && !t.neutral && !this.friendly(n.id, t.id) && !this.atWar(n.id, t.id) && !this.shield(t.id),
      near = new Set();
    for (const s of n.secs) for (const i of reach(R, s)) near.add(R[i].nat);
    let c = [...near].map((i) => this.nations[i]).filter(ok);
    if (!c.length) {
      // ilhas e países só com aliados em volta: os países de litoral mais próximos
      const own = n.secs.filter((s) => s.coastal),
        d = new Map();
      if (!own.length) return;
      for (const r of R) {
        if (!r.coastal || !ok(this.nations[r.nat])) continue;
        for (const s of own) {
          const v = Math.hypot(wdx(s.cx, r.cx), s.cy - r.cy);
          if (v < (d.get(r.nat) ?? 1e9) && seaAccess(R, s, r)) d.set(r.nat, v);
        }
      }
      c = [...d]
        .sort((x, y) => x[1] - y[1])
        .slice(0, 4)
        .map(([i]) => this.nations[i]);
    }
    // conta também os aliados reais do alvo que fazem fronteira: eles entrariam na guerra
    const w = c
      .map((t) => [
        pow(t) +
          this.defensores(n.id, t.id).reduce((s, m) => s + (near.has(m) ? pow(this.nations[m]) : 0), 0) +
          this.group(t.id).reduce((s, m) => s + (m !== t.id && (m === t.lord || near.has(m)) ? pow(this.nations[m]) : 0), 0), // suserano e vassalos também entram
        t,
      ])
      .filter((x) => x[0] <= mine)
      .sort((x, y) => x[0] - y[0]);
    // em geral o mais fraco; às vezes outro ao alcance, para a guerra não girar sempre em torno dos mesmos
    const t = w[this.rnd() < 0.7 ? 0 : (this.rnd() * w.length) | 0];
    if (t && this.declareWar(n.id, t[1].id)) n.warT = this.gt;
  }
  allied(a, b) {
    return a === b || this.nations[a].allies.has(b);
  }
  // do mesmo lado: aliados, ou suserano e vassalos, contando as alianças do suserano (o vassalo acompanha o bloco dele)
  bloco(a, b) {
    return this.allied(a, b) || this.allied(this.lordOf(a), this.lordOf(b));
  }
  start() {
    this.started = true;
    this.gt = 0;
    this.ships = [];
    this.sid = 1;
    this.allyExp.clear();
    this.allyAt.clear();
    this.trades.clear();
    this.ults.clear();
    this.peaces.clear();
    this.fant.clear();
    this.tribs = [];
    this.truces.clear();
    this.newbies.clear();
    this.wars.clear();
    this.propCd.clear();
    this.fightAt.clear();
    this.naps.clear();
    this.aidCd.clear();
    this.initStats();
    this.ex = this.settings.ext ? new Map() : null; // vítima -> (setor -> quem o tomou dela por último)
    this.passes.clear();
    this.pacts.clear();
    this.revInit();
    this.evInit();
    for (const n of this.nations) {
      if (!n) continue;
      n.gold = 0;
      n.rp = 0;
      n.tech = this.iniTech(n);
      n.allies.clear();
      n.lord = 0;
      n.vasT = 0;
      n.vk = 0;
      n.apo = n.apoT = 0;
      n.aiT = 2 + this.rnd() * 4;
      n.lastProp = -99;
      n.pers = this.rollPers();
    }
    this.champTh = 0.2 + this.rnd() * 0.16;
    this.champTh2 = 0.05 + this.rnd() * 0.07; // limiares do campeão (modo só bots) sorteados por partida
    for (const r of this.regions) {
      r.armies = 6;
      r.acc = this.rnd();
      r.sg = null;
      r.dam = 0;
      r.dur = null;
      r.occ = 0;
      r.fab = false;
      r.uni = false;
      r.pop = r.pop0;
      r.pf = pfOf(r.pop);
      r.popS = r.pop;
    }
    for (const r of this.regions)
      if (this.nations[r.nat].neutral) {
        r.armies = 0; // terra sem dono: sem tropas, só ocupar
        r.acc = 0;
      }
    this.startTroops();
    this.popClock();
    for (const r of this.regions) r.pgS = r.pg = this.popRate(r); // taxa inicial de crescimento (o cliente a recebe no 1º snapshot)
    this.histVassals(); // antes das alianças: o vassalo entra no bloco pelo suserano
    this.histAllies();
    if (this.settings.eco) this.ecoInit();
    this.contStart();
    this.refreshAI();
    this.shares();
  }
  // preparo militar real (opção da sala): cada país começa com as pesquisas da tabela de public/techs.js, menos as que não existiam na época
  iniTech(n) {
    const t = this.settings.mil && !n.neutral ? startTech(n.name, this.settings.sc) : noTech();
    for (const k of TECH_KEYS) if (this.ban.has('tech') || this.ban.has('tech:' + k)) t[k] = 0;
    return t;
  }
  // tropas iniciais: metade fixa (3 por setor) + metade repartida entre os países na proporção do efetivo militar real (ver public/efetivos.js)
  startTroops() {
    const L = this.nations.filter((n) => n && !n.neutral && n.secs.length),
      secs = L.reduce((a, n) => a + n.secs.length, 0),
      army = L.reduce((a, n) => a + n.army, 0);
    for (const n of L) {
      const extra = Math.round((START.share * secs * n.army) / army),
        base = Math.floor(extra / n.secs.length);
      n.secs.forEach((r, i) => (r.armies = START.base + base + (i < extra - base * n.secs.length ? 1 : 0)));
    }
  }
  // alianças da época (cenários) ou militares reais (mundo atual), opção hb: valem desde o início e acabam sozinhas aos 10 min (HIST_END) ou 30 min (REAL_END)
  histAllies() {
    if (!this.settings.hb || !this.w.blocs) return;
    const fim = this.w.sc ? HIST_END : REAL_END;
    for (const b of this.w.blocs)
      for (let i = 0; i < b.ids.length; i++)
        for (let j = i + 1; j < b.ids.length; j++) {
          const a = b.ids[i],
            c = b.ids[j];
          if (this.nations[a].lord || this.nations[c].lord) continue; // vassalo: vale a aliança do suserano
          this.nations[a].allies.add(c);
          this.nations[c].allies.add(a);
          this.allyExp.set(this.allyKey(a, c), fim);
        }
  }
  // aliados por aliança militar real (mundo atual); os demais são alianças feitas na partida
  reais(id) {
    return [...this.nations[id].allies].filter((a) => this.allyExp.get(this.allyKey(id, a)) === REAL_END);
  }
  // aliados que vencem junto: só os das alianças feitas pelos próprios jogadores
  socios(id) {
    return [...this.nations[id].allies].filter((a) => {
      const e = this.allyExp.get(this.allyKey(id, a));
      return e !== REAL_END && e !== HIST_END;
    });
  }
  // quem entraria na guerra para defender `to` de um ataque de `from`
  defensores(from, to) {
    return this.reais(this.lordOf(to)).filter(
      (m) => m !== from && this.nations[m].alive && !this.friendly(m, from) && !this.atWar(m, from) && !this.shield(m) && !this.shield(from),
    );
  }
  // defesa mútua: todos os membros das alianças reais do país atacado entram na guerra (a entrada deles não chama mais ninguém)
  defesaMutua(from, to) {
    const ds = this.defensores(from, to);
    if (!ds.length) return;
    const F = this.nations[from],
      T = this.nations[to],
      nomes = ds
        .map((m) => this.nations[m])
        .sort((a, b) => b.cells - a.cells)
        .slice(0, 4)
        .map((n) => n.name)
        .join(', ');
    for (const m of ds) {
      this.startWar(m, from);
      this.emit([m], {t: 'lg', d: 1, x: `🛡 Defesa mútua: ${F.name} atacou ${T.name}, seu aliado, e vocês entraram em guerra`});
    }
    const x = `🛡 Defesa mútua: ${ds.length === 1 ? nomes + ' entrou' : (ds.length > 4 ? nomes + ' e mais ' + (ds.length - 4) : nomes) + ' entraram'} na guerra contra ${F.name}`;
    this.emit(null, {t: 'lg', x});
    this.emit([from, to], {t: 'lg', d: 1, x});
  }
  // ---------- recompensa por continente ----------
  contStart() {
    this.ct = null;
    if (!this.settings.cont) return;
    this.ctReq = CONTS.map((_, c) => this.regions.filter((r) => r.cont === c && !r.tiny).map((r) => r.id));
    this.ct = CONTS.map((_, c) => {
      const init = {};
      for (const id of this.ctReq[c]) {
        const n = this.regions[id].nat;
        init[n] = (init[n] || 0) + 1;
      }
      return {own: [], title: [], since: 0, next: 0, init};
    });
    this.ctCnt = CONTS.map(() => new Map());
    this.ctT = 0;
  }
  allyAge(a, b) {
    const e = this.allyExp.get(this.allyKey(a, b));
    if (e === undefined) return -1;
    const t0 = this.allyAt.get(this.allyKey(a, b));
    return t0 === undefined ? this.gt - (e - ALLY_TIME) : this.gt - t0;
  }
  contStep() {
    if (!this.ct) return;
    const R = this.regions;
    this.ctCnt.forEach((m, c) => {
      m.clear();
      for (const id of this.ctReq[c]) {
        const n = R[id].nat;
        m.set(n, (m.get(n) || 0) + 1);
      }
    });
    this.contGoals();
    this.ct.forEach((c, k) => {
      const req = this.ctReq[k],
        N = req.length,
        cnt = this.ctCnt[k],
        grp = [...cnt.keys()].sort((a, b) => a - b);
      let ok = N > 0 && grp.every((n) => this.nations[n] && this.nations[n].alive);
      if (ok && grp.length > 1) for (let i = 0; ok && i < grp.length; i++) for (let j = i + 1; ok && j < grp.length; j++) ok = this.allyAge(grp[i], grp[j]) >= CONT.ally;
      if (ok) for (const id of req) if (this.gt - (R[id].trT ?? -1e9) < CONT.trade) ok = false;
      if (!ok) {
        if (c.own.length) {
          this.emit(null, {t: 'lg', x: '🌍 ' + c.own.map((n) => this.nations[n].name).join(' + ') + ' perdeu o domínio de ' + CONTS[k]});
          c.own = [];
          this.emit(null, {t: 'ct', c: k, ...this.contOut(k)});
        }
        return;
      }
      const pay = (total, why) => {
        for (const n of grp) {
          const v = Math.round((total * cnt.get(n)) / N);
          this.nations[n].gold += v;
          this.st[n].gold += v;
          this.emit([n], {t: 'lg', x: '💰 ' + why + ' de ' + CONTS[k] + ': +' + v + ' de ouro'});
        }
      };
      if (c.own.join() === grp.join()) {
        if (this.gt >= c.next) {
          c.next += CONT.tick;
          pay(CONT.per * N, 'Bônus');
        }
        return;
      }
      c.own = grp;
      c.since = this.gt;
      c.next = this.gt + CONT.tick;
      const names = grp.map((n) => this.nations[n].name).join(' + ');
      if (grp.some((n) => c.title.includes(n))) {
        c.title = [...new Set([...c.title, ...grp])];
        this.emit(null, {t: 'lg', x: '🌍 ' + names + ' retomou ' + CONTS[k] + ' (sem novo prêmio: já tinha o título)'});
      } else {
        c.title = grp.slice();
        const half = grp.reduce((a, n) => a + Math.floor((c.init[n] || 0) / 2), 0);
        this.emit(null, {t: 'lg', x: '🌍 ' + names + ' dominou ' + CONTS[k] + '!'});
        pay(CONT.prize * Math.max(0, N - half), 'Prêmio de domínio');
      }
      this.emit(null, {t: 'ct', c: k, ...this.contOut(k)});
    });
  }
  // continente-alvo de cada bot: aquele em que já tem a maior parte dos setores (mínimo CONT.ai.from; os já completos ficam de fora)
  contGoals() {
    for (const n of this.nations) {
      if (!n) continue;
      let goal = -1,
        best = CONT.ai.from;
      if (n.ai)
        this.ctCnt.forEach((m, c) => {
          const f = (m.get(n.id) || 0) / (this.ctReq[c].length || 1);
          if (f >= best && f < 1) {
            best = f;
            goal = c;
          }
        });
      n.ctGoal = goal;
    }
  }
  contOut(k) {
    const c = this.ct[k];
    return {own: c.own, title: c.title, next: c.own.length ? +(c.next - this.gt).toFixed(0) : 0};
  }
  contList() {
    return this.ct ? this.ct.map((_, k) => this.contOut(k)) : null;
  }
  // peso extra no alvo dos bots: completar um continente em que já têm 75%, ou quebrar o domínio de outro
  contW(nat, d) {
    if (!this.ct || d.cont < 0 || d.tiny) return 0;
    const N = this.ctReq[d.cont].length,
      c = this.ct[d.cont];
    let w = 0;
    if (N && (this.ctCnt[d.cont].get(nat) || 0) / N >= 0.75) w += 4;
    if (c.own.length && !c.own.includes(nat)) w += 2;
    return w;
  }
  // personalidade do bot (sorteada por partida): agressividade, foco em presas fracas, ritmo, economia e gosto por desembarques
  rollPers() {
    const r = (a, b) => a + this.rnd() * (b - a);
    return {agg: r(0.7, 1.6), exp: r(0.5, 1.8), tempo: r(0.8, 1.3), eco: r(0.92, 1.12), amph: r(0.4, 1.6)};
  }
  pz(n) {
    return n.pers || (n.pers = {agg: 1, exp: 1, tempo: 1, eco: 1, amph: 1});
  }
  refreshAI() {
    const S = this.settings,
      sb = S.sandbox && S.sb;
    for (const n of this.nations) {
      if (!n) continue;
      n.ai = !!(n.alive && !n.human && !n.neutral && S.bots && (!sb || (sb.ov[n.id] !== undefined ? sb.ov[n.id] : sb.def)));
      n.bot = n.ai;
    }
  } // sandbox: o anfitrião liga/desliga os bots (todos ou um a um)
  sbTick(dt = 0.25) {
    const sb = this.settings.sb;
    if (!sb || !sb.inf) return;
    for (const n of this.nations) {
      if (!n || !n.alive || !n.human) continue;
      if (n.gold < 1e6) n.gold = 1e6;
      if (this.settings.eco) this.sbEco(n); // economia avançada: comida, ferro, carvão, madeira, petróleo e reservas também infinitos
      for (const r of n.secs) if (r.armies < 500) r.armies = Math.min(500, r.armies + 100 * dt);
    }
  } // tropas "infinitas": cada setor se reabastece rápido (100/s até 500), mas as tropas enviadas saem de verdade // ouro e tropas infinitos para os jogadores
  // profundidade da invasão: quanto mais tropas atacando (em relação à defesa), mais fundo a frente avança dentro do setor
  frac(r) {
    const s = r.sg;
    if (!s) return 0;
    s.D0 = Math.max(s.D0, r.armies);
    const att = this.battles.reduce((x, b) => (b.to === r.id && b.nat === s.own ? x + b.n : x), 0);
    return Math.max(0, Math.min(0.97, Math.max(1 - r.armies / s.D0, att > 0 ? att / (att + r.armies) : 0)));
  }
  /* ----- ações ----- */
  setOwner(r, nid) {
    this.encDirty = true;
    const old = this.nations[r.nat];
    old.secs.splice(old.secs.indexOf(r), 1);
    old.cells -= r.wc;
    r.rebel = false;
    r.rarm = 0;
    r.tk = r.art = 0; // tanques e canhões de quem perdeu o setor se perdem
    r.supr = 0;
    if (r.q) r.q = []; // obras e treinos em andamento não passam para o novo dono
    r.nat = nid;
    const n = this.nations[nid];
    n.secs.push(r);
    n.cells += r.wc;
    if (!old.secs.length && old.alive) {
      old.alive = false;
      this.gone.add(old.id);
      for (const a of [...old.allies]) this.breakAlly(old.id, a, true);
      this.dropDeals(old.id);
      this.emit(null, {t: 'lg', x: `${old.name} foi eliminada`});
      this.extPay(old);
      if (old.human) {
        const h = old.human;
        old.human = 0;
        this.hooks.elim(old.id, h);
      }
      old.ai = false;
      old.bot = false;
    }
  }
  // paga a extinção e esquece a nação: se o lugar dela for reaproveitado (independência), tudo recomeça do zero
  extPay(old) {
    if (!this.ex) return;
    const took = new Map();
    for (const nat of this.ex.get(old.id)?.values() || []) took.set(nat, (took.get(nat) || 0) + 1);
    this.ex.delete(old.id);
    for (const m of this.ex.values()) for (const [id, nat] of m) if (nat === old.id) m.delete(id); // quem é extinto perde a parte que tinha
    for (const [nat, k] of took) {
      const n = this.nations[nat];
      if (!n.alive) continue;
      const v = EXT.per * k;
      n.gold += v;
      this.st[nat].gold += v;
      this.emit([nat], {t: 'lg', x: `💰 Extinção de ${old.name}: +${v} de ouro (${k} ${k > 1 ? 'setores tomados' : 'setor tomado'})`});
    }
  }
  // caminho por setores do mesmo país (sem revolta) de a até b: as tropas andam setor por setor, sem precisar de ferrovia nem aeroporto
  ownPath(a, b) {
    const R = this.regions,
      prev = new Map([[a.id, -1]]),
      q = [a];
    for (let i = 0; i < q.length; i++)
      for (const n of q[i].adj) {
        const r = R[n];
        if (prev.has(n) || r.nat !== a.nat || (r.rebel && !(r.rarm > 0))) continue;
        prev.set(n, q[i].id);
        if (n === b.id) {
          const path = [];
          for (let x = n; x !== -1; x = prev.get(x)) path.push(x);
          return path.reverse();
        }
        q.push(r);
      }
    return null;
  }
  // tropas em marcha por etapas: ao chegar a um setor do caminho, seguem para o próximo
  hop(m, r) {
    const next = this.regions[m.rest[0]];
    if (!next || next.nat !== m.nat || (next.rebel && !(next.rarm > 0)) || !r.adj.includes(next.id)) return false;
    const nm = {
      id: this.mid++,
      from: r.id,
      to: next.id,
      n: m.n,
      nat: m.nat,
      t: 0,
      dur: Math.max(
        0.5,
        Math.hypot(wdx(r.cx, next.cx), r.cy - next.cy) /
          (14 * this.landSpeed(m) * marchK(this.nations[m.nat].tech) * TER[next.ter].mv * (this.settings.eco ? this.ecoMove(next) : 1)),
      ),
    };
    this.landGive(nm, m);
    if (m.rest.length > 1) nm.rest = m.rest.slice(1);
    if (m.sd !== undefined) nm.sd = m.sd;
    this.marches.push(nm);
    this.mk.push([nm.id, nm.from, nm.to, nm.n, nm.nat, +nm.dur.toFixed(2), 0, ...mkFim(nm)]);
    return true;
  }
  // caminho pelo território do país que usa o máximo de trilho (trecho entre dois setores com trilho custa 0, o resto 1); devolve o último setor
  // do trecho inicial só com trilho (onde as tropas chegam na hora) ou null se não há caminho
  railJump(a, b) {
    const R = this.regions,
      dist = new Map([[a.id, 0]]),
      prev = new Map([[a.id, -1]]),
      dq = [a.id];
    while (dq.length) {
      const id = dq.shift(),
        r = R[id],
        d = dist.get(id);
      if (id === b.id) break;
      for (const n of r.adj) {
        const x = R[n];
        if (x.nat !== a.nat || (x.rebel && !(x.rarm > 0))) continue;
        const w = trilhoOk(r) && trilhoOk(x) ? 0 : 1;
        if (dist.has(n) && dist.get(n) <= d + w) continue;
        dist.set(n, d + w);
        prev.set(n, id);
        if (w) dq.push(n);
        else dq.unshift(n);
      }
    }
    if (!prev.has(b.id)) return null;
    const path = [];
    for (let x = b.id; x !== -1; x = prev.get(x)) path.push(x);
    path.reverse();
    let k = 0;
    while (k + 1 < path.length && trilhoOk(R[path[k]]) && trilhoOk(R[path[k + 1]])) k++;
    return R[path[k]];
  }
  railConnected(a, b) {
    if (!trilhoOk(a) || !trilhoOk(b)) return false;
    const seen = new Set([a.id]),
      q = [a];
    for (let i = 0; i < q.length; i++)
      for (const n of q[i].adj) {
        const r = this.regions[n];
        if (r.nat === a.nat && trilhoOk(r) && !seen.has(n)) {
          if (n === b.id) return true;
          seen.add(n);
          q.push(r);
        }
      }
    return false;
  }
  /* ----- economia: tecnologia, fábricas, acordos, população ----- */
  tl(n, k) {
    return n && n.tech ? n.tech[k] | 0 : 0;
  }
  fabK(n) {
    let c = 0;
    for (const r of n.secs) c += durK(r, 'fab');
    return Math.min(FAB.max, c);
  }
  uniK(n) {
    let c = 0;
    for (const r of n.secs) c += durK(r, 'uni');
    return Math.min(UNI.max, c);
  }
  wcost(n, base) {
    return Math.max(1, Math.round(base * (1 - FAB.weapon * this.fabK(n))));
  } // custo de armas (mísseis/aviões) com fábricas
  recGold(n) {
    const e = this.evOn();
    return RECRUIT.gold * (1 - FAB.recruit * this.fabK(n)) * recK(n.tech) * (e && e.k === 'arms' ? EVT.arms : 1);
  }
  missR(n) {
    return TECH.m.R[this.tl(n, 'm')];
  }
  radR(n) {
    return TECH.r.R[this.tl(n, 'r')];
  }
  buyTech(nat, k) {
    const n = this.nations[nat];
    if (!n || !n.alive || !Object.hasOwn(TECH, k) || this.ban.has('tech') || this.ban.has('tech:' + k)) return false;
    const l = this.tl(n, k);
    if (l >= 3) return false;
    const c = TECH[k].cost[l];
    if ((n.rp || 0) < c) {
      this.emit([nat], {t: 'lg', x: '🎓 Pontos de pesquisa insuficientes (' + Math.floor(n.rp || 0) + '/' + c + ')'});
      return false;
    }
    n.rp -= c;
    n.tech[k] = l + 1;
    this.emit([nat], {t: 'lg', x: '🎓 Pesquisa concluída: ' + techName(k, this.settings.sc) + ' nível ' + (l + 1)});
    return true;
  }
  pactKey(a, b) {
    return this.allyKey(a, b);
  }
  pactCount(a) {
    let c = 0;
    for (const [k, e] of this.pacts) if (e > this.gt && (Math.floor(k / 1000) === a || k % 1000 === a)) c++;
    return c;
  }
  hasPact(a, b) {
    return (this.pacts.get(this.pactKey(a, b)) || 0) > this.gt;
  }
  pact(a, b) {
    if (this.hasPact(a, b) || this.pactCount(a) >= PACT.max || this.pactCount(b) >= PACT.max) return;
    const e = +(this.gt + PACT.t).toFixed(1);
    this.pacts.set(this.pactKey(a, b), e);
    this.emit(null, {t: 'pc', a, b, v: 1, e});
    this.emit([a, b], {t: 'lg', d: 1, x: '🎁 Presente: ' + this.nations[a].name + ' + ' + this.nations[b].name + ' (+10% de ouro para os dois por ' + this.tx(PACT.t) + ')'});
  }
  breakPact(a, b) {
    const k = this.pactKey(a, b);
    if (this.pacts.delete(k)) this.emit(null, {t: 'pc', a, b, v: 0});
  }
  pactList() {
    const o = [];
    for (const [k, e] of this.pacts) if (e > this.gt) o.push([Math.floor(k / 1000), k % 1000, e]);
    return o;
  }
  /* ----- população dinâmica: taxa de crescimento por setor (fração por minuto) ----- */
  popClock() {
    const ph = (this.gt / POP.year) * Math.PI * 2;
    this.popSea = Math.sin(ph - Math.PI / 2); // -1 = inverno do norte (início do ano), +1 = verão do norte
    this.popEv = this.settings.ev ? this.evOn() : null;
  }
  popRate(r) {
    const lat = 84 - r.cy * 0.5,
      al = Math.abs(lat),
      zone = al < 23 ? 0 : al < 50 ? 1 : 2;
    let g = POP.base * (this.settings.sc ? 1 : (POP.cont[r.cont] ?? 1));
    g *= 0.6 + 0.4 * TER[r.ter].eco; // terra fértil cresce mais; deserto e montanha, menos
    if (this.settings.eco) {
      const cl = climOf(r); // clima do setor: amplitude sazonal e umidade próprias (interior x litoral, montanha, deserto)
      g *= Math.max(0.1, 1 + Math.min(0.6, cl.amp / 40) * this.popSea * (cl.north ? 1 : -1)) * (cl.wet < 0.3 ? 0.6 : 1);
    } else g *= Math.max(0.1, 1 + POP.amp[zone] * this.popSea * (lat >= 0 ? 1 : -1)); // estação: inverno cai, verão sobe (no sul é o oposto)
    const e = this.popEv;
    if (e && this.evHas(e, r)) {
      if (e.k === 'winter') g *= POP.ev.winter;
      else if (e.k === 'drought') g = g * POP.ev.drought - POP.ev.droughtLoss;
    }
    if (e && e.k === 'crisis') g *= POP.ev.crisis;
    if (r.farm && g > 0) g *= POP.farm; // fazenda: +50% de crescimento da população naquele setor
    if (r.dam > 0) g -= r.dam * POP.war.dam;
    if (r.sg) g -= POP.war.siege;
    if (r.occ > 0) g -= POP.war.occ;
    if (r.rebel) g -= POP.war.rebel;
    return Math.max(POP.min, Math.min(POP.max, g));
  }
  popStep(r, dt) {
    const p0 = r.pop0 || 0.01,
      g = this.popRate(r);
    r.pg = g;
    if (Math.abs(g - (r.pgS || 0)) > 0.001) this.popD.add(r.id); // o cliente mostra a taxa no mapa "Crescimento populacional"
    const cap = p0 * POP.cap;
    let d = (r.pop * g * dt) / 60;
    if (g > 0) d *= Math.max(0, 1 - r.pop / cap);
    if (r.pop > cap) d -= (r.pop - cap) * dt * 0.0005;
    if (r.draft) r.draft = r.draft < 1e-4 ? 0 : r.draft * Math.max(0, 1 - dt / ECO.rec.popBack); // recrutados voltam à população bem devagar
    if (r.pop < (p0 - (r.draft || 0)) * 0.999 && !r.sg) d += p0 * dt * 0.0002; // recuperação de perdas (refugiados, combates), como antes: ~1,2% da população inicial por minuto
    if (r.pop > p0 * REF.max && g <= 0) d -= (r.pop - p0 * REF.max) * dt * 0.0003; // refugiados em excesso se dispersam
    if (d) this.setPop(r, r.pop + d);
  }
  // refugiados: parte da população foge do setor atacado e vai para os setores vizinhos do mesmo país
  setPop(r, p) {
    r.pop = Math.max(Math.min(0.01, (r.pop0 || 0.01) * 0.1), p);
    r.pf = pfOf(r.pop);
    if (Math.abs(r.pop - r.popS) > Math.max(0.02, r.popS * 0.03)) this.popD.add(r.id);
  }
  refugees(r, frac) {
    if (!r.pop0) return;
    const lost = Math.min(r.pop - r.pop0 * REF.min, r.pop * frac);
    if (lost <= 0) return;
    this.setPop(r, r.pop - lost);
    const R = this.regions,
      nb = r.adj.map((i) => R[i]).filter((o) => o.nat === r.nat && o.pop < o.pop0 * REF.max);
    if (!nb.length) return;
    const add = (lost * REF.flee) / nb.length;
    for (const o of nb) this.setPop(o, Math.min(o.pop0 * REF.max, o.pop + add));
  }
  damage(r, d) {
    r.dam = Math.min(0.9, (r.dam || 0) + d);
  }
  // há o que reconstruir: produção danificada ou construção avariada
  avariado(r) {
    return r.dam >= 0.03 || avarias(r).length > 0;
  }
  reconCost(r) {
    return (r.dam >= 0.03 ? Math.ceil(DAMG.cost * r.dam * sizeF(r)) : 0) + durCusto(r, COST);
  }
  reconstruct(r) {
    const n = this.nations[r.nat];
    if (!n || !this.avariado(r)) return false;
    const c = this.reconCost(r);
    if (n.gold < c) return false;
    n.gold -= c;
    r.dam = 0;
    r.dur = null;
    return true;
  }
  // enclaves: blocos de setores sem ligação por terra com o bloco da capital (ou o maior bloco, sem capital). Território de origem nunca é enclave.
  calcEnc() {
    const R = this.regions;
    this.encDirty = false;
    for (const n of this.nations) {
      if (!n) continue;
      n.encN = 0;
      if (!n.secs.length) continue;
      const comp = new Map(),
        sizes = [];
      let main = -1;
      for (const s of n.secs) {
        if (comp.has(s.id)) continue;
        const ci = sizes.length;
        let sz = 0;
        const q = [s];
        comp.set(s.id, ci);
        for (let k = 0; k < q.length; k++) {
          sz++;
          const a = q[k];
          if (a.cap && a.home === n.id && main < 0) main = ci;
          for (const i of a.adj) {
            const t = R[i];
            if (t.nat === n.id && !comp.has(t.id)) {
              comp.set(t.id, ci);
              q.push(t);
            }
          }
        }
        sizes.push(sz);
      }
      if (main < 0) {
        let b = 0;
        for (let i = 1; i < sizes.length; i++) if (sizes[i] > sizes[b]) b = i;
        main = b;
      }
      const blocks = new Set();
      for (const s of n.secs) {
        const e = comp.get(s.id) !== main && s.home !== n.id;
        s.enc = e;
        if (e) blocks.add(comp.get(s.id));
      }
      n.encN = blocks.size;
    }
  }
  prodMul(r) {
    if (r.rebel) return 0;
    const o = r.occ > 0 ? OCC.mul + (1 - OCC.mul) * (1 - r.occ / OCC.t) : 1;
    return (r.cerco ? SIEGE.mul : 1) * o * (r.enc ? ENC.mul : 1) * (1 - DAMG.mul * (r.dam || 0));
  } // ocupação e danos reduzem a produção
  // travessia automática (jogadores): o setor não alcança o destino, então as tropas vão por terra até um porto do país e embarcam nele. Escolhe o porto
  // que faz chegar antes (normalmente o mais perto). Destino próprio no interior: desembarca num litoral seu ligado a ele e segue por terra.
  viaPorto(a, b, n, reb, esc) {
    if (!this.nations[a.nat].human && !this.segue) return false;
    const R = this.regions,
      ok = (r) => r.nat === a.nat && !(r.rebel && !(r.rarm > 0)),
      // a ida até o porto pode cruzar quem dá passagem, e os portos deles servem
      okIda = (r) => ok(r) || (!this.ban.has('allypass') && !r.rebel && r.nat !== a.nat && this.passa(a.nat, r.nat)),
      // distância por terra a partir de um setor
      terra = (o, vale = ok) => {
        const d = new Map([[o.id, 0]]),
          q = [o];
        for (let i = 0; i < q.length; i++)
          for (const j of q[i].adj) {
            const r = R[j],
              v = d.get(q[i].id) + Math.hypot(wdx(q[i].cx, r.cx), q[i].cy - r.cy);
            if (!vale(r) || (d.has(j) && d.get(j) <= v)) continue;
            d.set(j, v);
            q.push(r);
          }
        return d;
      },
      da = terra(a, okIda),
      db = b.nat === a.nat && !reb && ok(b) ? terra(b) : new Map([[b.id, 0]]),
      L = [];
    for (const [i, d1] of da) {
      const P = R[i];
      if (!P.port || !P.coastal) continue;
      for (const [j, d2] of db) {
        const c = R[j];
        if (c.coastal && c !== P) L.push([(d1 + d2) / 14 + Math.hypot(wdx(P.cx, c.cx), P.cy - c.cy) / 12, P, c, (d1 + d2) / 14]);
      }
    }
    L.sort((x, y) => x[0] - y[0]); // a linha reta (com folga para o tamanho dos setores) descarta cedo quem não pode ganhar
    let best = null,
      bt = Infinity,
      k = 0;
    for (const [mín, P, c, tl] of L) {
      if (mín >= bt || k >= 24) break;
      if (!seaAccess(R, P, c)) continue;
      const sp = seaPath(R, P, c);
      k++;
      if (sp && tl + sp.len / 9 < bt) {
        bt = tl + sp.len / 9;
        best = [P, c];
      }
    }
    if (!best) return false;
    const [P, c] = best;
    if (P !== a && P.nat === a.nat) return this.sendTroops(a, P, 0, n, b.id, esc);
    const ph = c === b ? null : this.ownPath(c, b);
    a.armies -= n;
    this.marcha(a, c, n, 'sea', ph && ph.slice(1), c === b ? undefined : b.id, P === a ? undefined : {porto: P, terra: da.get(P.id) / 14}, esc);
    return true;
  }
  sendTroops(a, b, p, abs, sd, esc) {
    // abs: quantidade exata de tropas (modo 'quantidade'); senão porcentagem. sd: destino final, quando b é só o porto de embarque
    const R = this.regions,
      n = abs !== undefined ? Math.min(abs, Math.floor(a.armies - 1)) : Math.floor((a.armies - 1) * p);
    if (!(n >= 1) || !Number.isFinite(n)) return false;
    if (a.rebel && !(a.rarm > 0)) return false; // setor dominado pelos rebeldes (sem tropas suas) não envia; se ainda há tropas suas lutando lá, elas podem sair
    let rk = null,
      rest = null;
    const reb = !!(b.rebel && b.nat === a.nat && !(b.rarm > 0)); // retomar um setor seu em revolta é uma batalha
    if (b.nat === a.nat && !reb) {
      if (this.railConnected(a, b)) {
        this.landGive(b, this.landTake(a, n, a.armies - 1, false, esc));
        a.armies -= n;
        b.armies += n;
        if (sd !== undefined) this.sendTroops(b, R[sd], 0, n, undefined, esc);
        return true;
      }
      rk = this.route(a, b, 0);
      if (rk === 'air' && esc) {
        // tanques e canhões não voam: se o jogador os leva e há caminho pelo próprio território, o grupo todo vai por terra
        const eq = this.landQty(a, n, a.armies - 1, esc);
        if ((eq.tk || eq.art) && this.ownPath(a, b)) {
          rk = 'terra';
          this.landNoAir(a, eq, true);
        }
      }
      if (a.rail && rk !== 'air') {
        // trilho só até parte do caminho: vai instantâneo até o último setor com trilho da rota e de lá segue na velocidade normal
        const c = this.railJump(a, b);
        if (c && c !== a) {
          this.landGive(c, this.landTake(a, n, a.armies - 1, false, esc));
          a.armies -= n;
          c.armies += n;
          return this.sendTroops(c, b, 0, n, sd, esc) || true;
        }
      }
      // dentro do país vale o caminho por terra: mar e passagem por aliado só quando não há ligação pelo próprio território
      const ph = rk === 'land' || rk === 'air' ? null : this.ownPath(a, b);
      if (ph || !rk) {
        if (!ph) {
          if (this.viaPorto(a, b, n, false, esc)) return true;
          if (this.nations[a.nat].human)
            this.emit([a.nat], {
              t: 'lg',
              b: 'rota',
              x: '🚫 sem caminho por território seu até ' + rn(b) + ': para ir pelo mar falta um porto ligado a ' + rn(a) + '; para ir por cima dos inimigos, um aeroporto',
            });
          return false;
        }
        rest = ph.length > 2 ? ph.slice(2) : null;
        b = R[ph[1]];
        rk = 'land';
      }
    } else if (reb) {
      rk = this.route(a, b, 0);
      if (!rk && this.viaPorto(a, b, n, true, esc)) return true;
      if (!rk) return (this.route(a, b, 1), false);
    } else {
      rk = this.route(a, b, 0);
      const paz = this.peace(a.nat, b.nat);
      if (rk && paz) {
        this.denyAttack(a.nat, b.nat);
        return false;
      }
      if (!rk && !paz && this.viaPorto(a, b, n, false, esc)) return true;
      if (!rk) this.route(a, b, 1);
      if (!rk) return false;
      this.breakPact(a.nat, b.nat);
    }
    if ((b.nat !== a.nat || reb) && a.adj.includes(b.id)) {
      // ataque a setor inimigo vizinho: a luta começa NA HORA, na fronteira (sem marchar até o centro)
      const eq = this.landTake(a, n, a.armies - 1, false, esc);
      a.armies -= n;
      const ex = this.battles.find((x) => x.to === b.id && x.nat === a.nat);
      if (ex) {
        ex.n += n;
        this.flanco(ex, a.id, n);
        this.landGive(ex, eq);
      } else this.battles.push({from: a.id, to: b.id, n, nat: a.nat, timer: ROUND, fl: {[a.id]: n}, ...eq});
      return true;
    }
    a.armies -= n;
    this.marcha(a, b, n, rk, rest, sd, undefined, esc);
    return true;
  }
  // põe as tropas a caminho de a até b. rest: setores que faltam depois de b; sd: destino final a alcançar pelo mar depois do porto
  marcha(a, b, n, rk, rest, sd, via, esc) {
    // via: embarque no porto de um aliado (via.porto), depois de via.terra segundos por terra
    const R = this.regions,
      air = rk === 'air',
      sp = rk === 'sea' ? seaPath(R, via ? via.porto : a, b) : null,
      dd = sp ? sp.len : Math.hypot(wdx(a.cx, b.cx), a.cy - b.cy), // mar: o trajeto é a rota real pela água
      fica = air && esc ? this.landQty(a, n, a.armies + n - 1, esc) : {},
      eq = this.landTake(a, n, a.armies + n - 1, air, esc); // as tropas já saíram de a
    if (fica.tk || fica.art) this.landNoAir(a, fica, false);
    const m = {
      id: this.mid++,
      from: via ? via.porto.id : a.id,
      to: b.id,
      n,
      nat: a.nat,
      t: 0,
      ...eq,
      dur: Math.max(
        0.5,
        air ? dd / PARA.spd : dd / ((sp ? 9 : 14 * this.landSpeed(eq)) * marchK(this.nations[a.nat].tech) * TER[b.ter].mv * (this.settings.eco && !air ? this.ecoMove(b) : 1)),
      ),
    };
    if (via) m.dur += via.terra;
    if (air) m.k = 'p';
    if (rest) m.rest = rest;
    if (sp) m.sea = 1; // travessia real pela água (só estas podem ser atingidas por navios)
    if (sd !== undefined) m.sd = sd;
    this.marches.push(m);
    this.mk.push([m.id, m.from, m.to, m.n, m.nat, +m.dur.toFixed(2), air ? 'p' : 0, ...mkFim(m)]);
  }
  // como as tropas chegam de a até b: 'land' (vizinhos), 'sea' (SÓ de um porto, por rota real na água), 'air' (paraquedistas: aeroporto -> setor INTERIOR inimigo ao alcance) ou null. warn: explica ao jogador por que não dá
  route(a, b, warn) {
    if (a.adj.includes(b.id)) return 'land';
    if (a.air && !this.ban.has('para') && b.nat === a.nat) return 'air'; // ponte aérea: de um setor com aeroporto para qualquer setor do mesmo país, voando por cima de setores amigos ou inimigos (sem limite de alcance)
    if (linkOk(this.regions, a, b) && seaPath(this.regions, a, b)) return 'sea';
    if (!this.ban.has('allypass') && alliedRoute(this.regions, a, b, (x, y) => this.passa(x, y))) return 'ally'; // passagem por país aliado, suserano ou vassalo
    if (a.air && !this.ban.has('para') && b.nat !== a.nat && Math.hypot(wdx(a.cx, b.cx), a.cy - b.cy) <= PARA.R) return 'air';
    if (warn && this.nations[a.nat].human)
      this.emit([a.nat], {
        t: 'lg',
        b: 'rota', // aparece também como aviso no topo (um só, com contador, se vários setores forem recusados)
        x:
          '🚫 ' +
          (a.air && b.nat !== a.nat
            ? '🪂 ' + rn(b) + ' está fora do alcance dos paraquedistas (' + Math.round(Math.hypot(wdx(a.cx, b.cx), a.cy - b.cy)) + ' de ' + PARA.R + ')'
            : b.coastal
              ? a.port && a.coastal
                ? 'sem rota marítima até ' + rn(b)
                : 'setor litorâneo: falta um porto seu ligado por terra a ' + rn(a) + ' (construa um no litoral)'
              : a.air
                ? rn(b) + ' está fora do alcance dos paraquedistas'
                : rn(b) + ' é interior: só por terra ou por paraquedistas (aeroporto)'),
      });
    return null;
  }
  retreat(nat, toId, destId) {
    // recuar: as tropas que atacam esse setor voltam para o setor de origem (ou um vizinho seu)
    const R = this.regions,
      to = R[toId];
    if (!to) return false;
    let back = 0;
    for (let i = this.battles.length - 1; i >= 0; i--) {
      const b = this.battles[i];
      if (b.to !== toId || b.nat !== nat || b.n < 1) continue;
      let o = R[destId];
      if (!(o && o.nat === nat && o.id !== toId && (to.adj.includes(o.id) || o.id === b.from || this.railConnected(R[b.from], o)))) o = R[b.from];
      if (!o || o.nat !== nat)
        o =
          to.adj
            .map((j) => R[j])
            .filter((x) => x.nat === nat)
            .sort((x, y) => y.armies - x.armies)[0] || this.nations[nat].secs[0];
      if (!o) continue;
      this.btlFim(b, to, 'recuou');
      o.armies += b.n;
      this.landGive(o, b);
      back += b.n;
      this.battles.splice(i, 1);
    }
    if (back > 0) this.emit([nat], {t: 'lg', x: `Tropas recuaram de ${rn(to)} (${back})`});
    return back > 0;
  }
  arrive(m) {
    const R = this.regions,
      a = R[m.from],
      r = R[m.to];
    this.ar.push(m.id);
    if (m.k === 'p' && r.nat !== m.nat && !this.bloco(r.nat, m.nat)) {
      const sh = this.shieldAt(r, r.nat, PARA.aa);
      if (sh > -0.99) {
        const loss = Math.min(m.n, Math.max(1, Math.round(m.n * Math.min(PARA.max, PARA.aa + sh)))); // antiaéreo abate parte dos paraquedistas na descida
        m.n -= loss;
        this.btlAto('antiaéreo x paraquedistas', m.nat, r.nat, r, m.n < 1 ? 'todos abatidos' : 'parte abatida', {
          'tropas atacante': m.n + loss,
          'perdas atacante': loss,
          'sobrou atacante': m.n,
        });
        this.emit([m.nat, r.nat], {
          t: 'lg',
          x: '🪂 Antiaéreo de ' + this.nations[r.nat].name + ' abateu ' + loss + ' paraquedistas de ' + this.nations[m.nat].name + ' sobre ' + rn(r),
        });
        if (m.n < 1) return;
      }
    }
    if (r.nat === m.nat && (!r.rebel || r.rarm > 0)) {
      if (m.rest && this.hop(m, r)) return;
      r.armies += m.n;
      this.landGive(r, m);
      if (m.sd !== undefined && m.sd !== r.id) {
        // chegou ao porto (ou o caminho mudou): segue para o destino, mesmo que quem mandou já tenha saído da partida
        this.segue = true;
        this.sendTroops(r, R[m.sd], 0, m.n, undefined, {tk: m.tk || 0, art: m.art || 0}); // seguem só os que vieram
        this.segue = false;
      }
      return;
    }
    if (m.aid && this.friendly(r.nat, m.nat)) {
      r.armies += m.n;
      this.landGive(r, m);
      return;
    }
    if (r.nat !== m.nat && this.peace(r.nat, m.nat)) {
      this.sendHome(m.nat, m.n, a, r, m);
      return;
    }
    const ex = this.battles.find((b) => b.to === r.id && b.nat === m.nat);
    if (ex) {
      ex.n += m.n;
      if (a.adj.includes(r.id)) this.flanco(ex, m.from, m.n);
      this.landGive(ex, m);
    } else
      this.battles.push({
        fl: a.adj.includes(r.id) ? {[m.from]: m.n} : {},
        tk: m.tk,
        art: m.art,
        from: m.from,
        to: r.id,
        n: m.n,
        nat: m.nat,
        timer: 0,
        via: m.k === 'p' ? 'paraquedas' : m.sea ? 'mar' : a.adj.includes(r.id) ? 'terra' : 'por aliado ou trilho',
      });
  }
  conquer(b, r) {
    if (r.rebel && r.nat === b.nat) {
      this.retake(b, r);
      return;
    }
    const att = b.nat,
      prev = r.nat,
      P0 = this.nations[prev],
      free = !!P0.neutral, // terra sem dono: ocupar não é saque nem gera revolta de "povo conquistado"
      aff = free ? 2 : this.affOf(r, att);
    this.st[att].conq++;
    this.st[prev].lost++;
    const loot = free ? 0 : Math.round(OCC.loot * Math.min(1.6, 0.4 + r.pf * 0.6) * sizeF(r)),
      take = Math.min(150, Math.floor(P0.gold * OCC.takeGold));
    P0.gold -= take;
    if (this.ex) {
      // antes de setOwner: o último setor também conta na extinção
      if (!this.ex.has(prev)) this.ex.set(prev, new Map());
      this.ex.get(prev).set(r.id, att);
    }
    this.setOwner(r, att);
    r.aff = aff;
    r.rev = 0;
    r.cAge = 0;
    r.calm = 0;
    r.warned = 0;
    r.prev = free ? 0 : prev;
    r.temper = 0.6 + this.rnd();
    r.trT = undefined;
    r.armies = Math.max(1, b.n);
    this.landGive(r, b);
    r.acc = 0;
    // o trilho nunca é destruído: sobrevive à conquista e passa ao novo dono
    this.obraConquista(r);
    r.sg = null;
    r.occ = OCC.t;
    r.res = r.civ = 0; // o povo ocupado não se alista de imediato (economia avançada)
    r.dam = Math.min(r.dam || 0, 0.3);
    this.refugees(r, REF.conq);
    this.nations[att].gold += loot + take;
    if (!free && !P0.alive) this.fantOferta(prev, att);
    if (free) {
      this.emit([att], {t: 'lg', x: `🏳 Você ocupou ${rn(r)} (terra sem dono)`});
      return;
    }
    this.emit([att], {t: 'lg', x: '💰 Saque em ' + rn(r) + ': +' + (loot + take) + ' de ouro (ocupado: rende pouco por ' + this.tx(OCC.t) + ')'});
    this.emit([att], {t: 'lg', x: `Você conquistou ${rn(r)} (${this.nations[prev].name})`});
    this.emit([prev], {t: 'lg', x: `${this.nations[att].name} tomou ${rn(r)} (${this.nations[prev].name})`});
    if (r.cap) {
      const P = this.nations[prev],
        A = this.nations[att];
      for (const s of P.secs) s.armies = Math.max(1, Math.floor(s.armies * 0.75));
      const loot = Math.floor(P.gold * 0.5);
      P.gold -= loot;
      A.gold += loot;
      this.emit(null, {t: 'lg', x: `★ ${A.name} capturou a capital de ${P.name}${r.capName ? ' (' + r.capName + ')' : ''}! Tropas de ${P.name} -25% e metade do ouro saqueado`});
    }
  }
  settleSiege(r) {
    const bs = this.battles.filter((x) => x.to === r.id && x.nat === r.sg.own && x.n > 0),
      n = bs.reduce((q, x) => q + x.n, 0),
      d = Math.floor(r.armies);
    if (!bs.length) {
      r.sg = null;
      return;
    }
    if (n > d) {
      const b = bs[0];
      for (const x of bs)
        if (x !== b) {
          this.btlFim(x, r, 'juntou-se a outro ataque do mesmo país');
          b.n += x.n;
          this.landGive(b, x);
          x.n = 0;
        }
      this.btlSinc(b, r);
      b.n = Math.max(1, n - d);
      r.armies = 0;
      this.btlRodada(b, r);
      this.btlConquista(b, r, 'conquistou (cerco longo demais, decidido pelo número)');
      b.n = 0;
    } else {
      for (const x of bs) this.btlSinc(x, r);
      r.armies = Math.max(1, r.armies - n);
      for (const x of bs) {
        x.n = 0;
        this.btlRodada(x, r);
        this.btlFim(x, r, 'repelido (cerco longo demais, decidido pelo número)');
      }
    }
    this.battles = this.battles.filter((x) => x.n > 0);
    if ((r.sg && r.sg.own !== r.nat) || !this.battles.some((x) => x.to === r.id)) r.sg = null;
  }
  // limite de tempo: se no ritmo normal a batalha passaria de BATTLE_MAX, faz mais rodadas (e cada dado vale k tropas quando os exércitos são
  // enormes), espalhadas pelo tempo que falta. As chances são as mesmas; só o ritmo muda. No fim do prazo luta até um lado acabar.
  battleRush(b, dt) {
    const r = this.regions[b.to];
    const left = BATTLE_MAX - BATTLE_TICK - (this.gt - b.t0),
      end = left <= 1e-6,
      small = () => Math.min(b.n, Math.max(1, r.armies));
    // rodadas (de ~1,2 baixa no lado menor) que cabem neste passo para terminar no prazo, descontando as que o ritmo normal já faz
    let need = end ? Infinity : Math.ceil(small() / 1.2 / Math.max(1, left / dt)) - Math.floor((2 * dt) / ROUND);
    const k = end ? 0 : Math.max(1, Math.ceil(need / 40));
    if (!end) need = Math.min(need, 40);
    for (let i = 0; i < need && b.n > 0; i++) {
      const kk = k || Math.max(1, Math.ceil(small() / 10));
      if (this.battleHold(b, kk)) break;
      this.resolveRound(b, kk);
    }
  }
  // luta cedo demais para acabar: segura a rodada que deixaria o lado menor abaixo do que ele deve ter neste momento
  // (as baixas se espalham pelo tempo mínimo; as chances não mudam). Tropas chegando em setor próprio não esperam
  battleHold(b, k = 1) {
    const r = this.regions[b.to],
      el = (this.gt - b.t0) / Math.min(this.rt(b.tmin || BATTLE_MIN), BATTLE_MAX - 1);
    if (el >= 1 - 1e-6 || r.nat === b.nat) return false;
    return Math.min(b.n, r.armies) - 3 * k < (b.s0 || 0) * (1 - el);
  }
  // pesquisa militar: das n baixas de um lado, quantas acontecem mesmo (s = fração evitada por Infantaria, Blindados e Defesa)
  hurt(n, s) {
    if (!(s > 0) || n < 1) return n;
    if (n > 30) return Math.floor(n * (1 - s) + this.rnd()); // exércitos enormes: direto pela média
    let c = 0;
    for (let i = 0; i < n; i++) if (this.rnd() >= s) c++;
    return c;
  }
  // rebeldes não herdam a pesquisa do país
  techSave(r, nat, atk) {
    const n = this.nations[nat];
    return n && !(r.rebel && !atk) ? saveK(n.tech, atk) : 0;
  }
  // bots: quanto cada tropa do defensor vale, já com a pesquisa dos dois lados (1 = iguais)
  techEdge(nat, d) {
    return (1 - this.techSave(d, nat, true)) / (1 - this.techSave(d, d.nat, false));
  }
  flanco(b, de, n) {
    (b.fl ||= {})[de] = (b.fl[de] || 0) + n;
  }
  // por quantos lados o ataque vem de verdade (um punhado de soldados não conta como flanco)
  lados(b) {
    const v = Object.values(b.fl || {}),
      tot = v.reduce((s, x) => s + x, 0);
    return v.filter((x) => x >= FLANCO_MIN * tot).length;
  }
  // quanto o defensor vale na conta de um ataque: terreno e fortaleza (os bots usam antes de atacar)
  pesoDef(d) {
    return d.armies * (1 + (FORT_PESO - 1) * durK(d, 'fort')) * TER[d.ter].def;
  }
  // segundos mínimos da luta: equilibrada dura mais; desigual ou pequena acaba logo (o teto de BATTLE_MAX vale sempre)
  duracao(b, r) {
    const d = this.pesoDef(r),
      q = Math.min(b.n, d) / Math.max(1, b.n, d),
      porte = Math.min(1, Math.min(b.n, r.armies) / BATALHA.tropas);
    return BATTLE_MIN + BATALHA.max * q * q * q * porte;
  }
  // k: quantas tropas cada dado representa (1 no ritmo normal)
  resolveRound(b, k = 1) {
    const r = this.regions[b.to];
    if (b.rg && b.rg.dn !== r.nat) this.btlTroca(b, r);
    if (r.nat === b.nat && (!r.rebel || r.rarm > 0)) {
      r.armies += b.n;
      this.landGive(r, b);
      b.n = 0;
      return;
    }
    if (r.nat !== b.nat && this.peace(r.nat, b.nat)) {
      this.btlFim(b, r, 'parou: paz ou aliança');
      this.sendHome(b.nat, b.n, this.regions[b.from], r, b);
      b.n = 0;
      return;
    }
    if (r.nat !== b.nat && this.atWar(r.nat, b.nat)) this.fightAt.set(this.allyKey(r.nat, b.nat), this.gt);
    if (!r.sg || (r.sg.own !== b.nat && this.frac(r) === 0)) r.sg = {own: b.nat, D0: Math.max(1, r.armies), t0: this.gt};
    // registro do combate (para o log): tropas iniciais, reforços que chegaram durante a luta e perdas de cada lado
    const L = b.lg || (b.lg = {a0: b.n, d0: Math.floor(r.armies), la: 0, ld: 0, ra: 0, rd: 0, pa: b.n, pd: r.armies, rounds: 0});
    if (b.n > L.pa) L.ra += b.n - L.pa;
    if (r.armies > L.pd) L.rd += Math.floor(r.armies - L.pd);
    L.rounds++;
    const G = this.btlSinc(b, r);
    const bn0 = b.n,
      rd0 = r.armies;
    const na = Math.min(3, b.n),
      nd = Math.min(3, Math.floor(r.armies)),
      muro = this.fortUp(r) ? durK(r, 'fort') : 0, // fortaleza avariada dá o +1 só em parte das rodadas
      bonus = (muro && this.rnd() < muro ? 1 : 0) - (this.settings.botsOnly && b.nat === this.leadId ? this.leadBonus : 0); // modo só bots: o líder ganha vantagem crescente para fechar a partida
    const ra = Array.from({length: na}, () => 1 + ((this.rnd() * 6) | 0)).sort((x, y) => y - x),
      rd = Array.from({length: nd}, () => 1 + ((this.rnd() * 6) | 0)).sort((x, y) => y - x);
    const seco = !b.tk && !b.art ? muro : 0; // infantaria sozinha contra fortaleza: o empate fica com o defensor
    let la = 0,
      ld = 0;
    for (let i = 0; i < Math.min(na, nd); i++) {
      const x = ra[i],
        y = rd[i] + bonus,
        venceu = x > y || (x === y && this.rnd() > 0.5 + (TER[r.ter].def - 1) * 1.5 + seco * 0.2);
      venceu ? ld++ : la++;
      G[(x === y ? 'e' : 'v') + (venceu ? 'a' : 'd')]++;
    } // empate no dado: 50% para cada lado (antes sempre favorecia o defensor)
    // superioridade numérica esmagadora: o atacante perde bem menos (200 contra 10 não pode custar 100). Até 3x o defensor nada muda;
    // acima disso, cada perda do atacante só acontece com chance 3·defensores/atacantes (mínimo 25%)
    if (la) {
      let pk = Math.max(BATTLE_SUP_MIN, Math.min(1, (3 * Math.max(1, r.armies)) / b.n));
      if (!b.tk && !b.art) pk = 1 - (1 - pk) * (1 - muro); // contra fortaleza, só número não poupa baixas: precisa de tanques ou artilharia
      if (pk < 1) {
        let c = 0;
        for (let i = 0; i < la; i++) if (this.rnd() < pk) c++;
        G.sup += (la - c) * k;
        la = c;
      }
    }
    if (k > 1) {
      la = Math.min(la * k, b.n);
      ld = Math.min(ld * k, Math.floor(r.armies));
    }
    la = this.hurt(la, this.techSave(r, b.nat, true));
    ld = this.hurt(ld, this.techSave(r, r.nat, false));
    la = this.hurt(la, FLANCO[Math.min(3, this.lados(b))]);
    if (r.ter === 4 && la > 0) la = Math.min(b.n, la + Math.floor(la * TUNDRA + this.rnd())); // frio desgasta quem ataca
    if (ld + la > 0) this.refugees(r, REF.round);
    const choque = this.landEdge(b, r) * (1 - Math.min(ART_DEF.max, (r.art || 0) * ART_DEF.peca));
    if (choque > 0) {
      la = this.hurt(la, LAND_UNITS.save * choque);
      ld = Math.min(Math.floor(r.armies), ld + Math.floor(ld * LAND_UNITS.hit * choque + this.rnd()));
    }
    b.n -= la;
    this.landLosses(b, la);
    r.armies -= ld;
    {
      const sa = this.st[b.nat],
        sd = this.st[r.nat];
      sa.dead += la;
      sd.dead += ld;
      sa.kills += ld;
      sd.kills += la;
    }
    G.bon = bonus;
    G.n++;
    this.btlRodada(b, r);
    L.la += bn0 - b.n;
    L.ld += rd0 - r.armies;
    L.pa = b.n;
    L.pd = r.armies;
    if (r.armies < 1 || b.n < 1) {
      const A = this.nations[b.nat],
        D = this.nations[r.nat];
      if ((A && A.human) || (D && D.human))
        this.emit([b.nat, r.nat], {
          t: 'lg',
          x: `⚔ ${rn(r)}: ${A.name} atacou com ${L.a0}${L.ra ? ' (+' + L.ra + ' reforço)' : ''} contra ${L.d0}${L.rd ? ' (+' + L.rd + ' reforços do defensor)' : ''}${r.fort ? ' · fortaleza' : ''} · ${L.rounds} rodadas · perdas ${L.la} × ${L.ld} · ${r.armies < 1 ? A.name + ' conquistou com ' + Math.max(1, b.n) : D.name + ' manteve com ' + Math.floor(r.armies)}`,
        });
    }
    if (r.armies < 1) {
      this.btlConquista(b, r, 'conquistou');
      b.n = 0;
    } else if (b.n < 1) this.btlFim(b, r, 'repelido');
  }
  // população real: setores populosos mobilizam rápido e comportam mais tropas; os quase desabitados (Sibéria, Saara...) são lentíssimos
  capOf(r) {
    return Math.round(10 + 16 * Math.min(1.5, Math.max(0.15, r.pf)) + Math.round(30 * durK(r, 'fort') + 6 * durK(r, 'rail')) + (r.cap ? 10 : 0));
  }
  recruitN(r) {
    return Math.max(2, Math.round(RECRUIT.n * Math.min(1.5, Math.max(0.2, r.pf))));
  }
  recruit(r, want) {
    const n = this.nations[r.nat];
    if (!n || !n.alive || r.rebel) return false;
    if (this.settings.botsOnly && this.champ && r.nat !== this.champ) return false;
    if (this.settings.eco) return this.ecoRecruit(r, want);
    const u = this.recGold(n),
      amt = Math.min(RECRUIT.opts.includes(want) ? want : this.recruitN(r), Math.floor(n.gold / u + 1e-9)); // sem limite de tropas por setor ao recrutar
    if (amt < 1) return false;
    n.gold -= amt * u;
    r.armies += amt;
    return true;
  }
  // seleção múltipla: uma única mensagem para vários setores (o servidor limita 40 mensagens/s por jogador, então um lote por setor perdia setores)
  manyRegs(nat, ids) {
    const seen = new Set(),
      out = [];
    for (const i of ids || []) {
      const r = this.regions[i | 0];
      if (r && r.nat === nat && !seen.has(r.id)) {
        seen.add(r.id);
        out.push(r);
      }
    }
    return out;
  }
  // recruta em todos os setores selecionados; se o ouro não cobre todos, cada um recebe a mesma fração do pedido (em vez do primeiro levar tudo)
  recruitMany(nat, ids, want) {
    const n = this.nations[nat];
    if (!n || !n.alive || (this.settings.botsOnly && this.champ && nat !== this.champ)) return 0;
    const rs = this.manyRegs(nat, ids).filter((r) => !r.rebel);
    if (!rs.length) return 0;
    if (this.settings.eco) return this.ecoRecruitList(rs, want);
    const u = this.recGold(n),
      avail = Math.floor(n.gold / u + 1e-9),
      wants = rs.map((r) => (RECRUIT.opts.includes(want) ? want : this.recruitN(r))),
      tot = wants.reduce((a, b) => a + b, 0),
      f = tot > avail ? avail / tot : 1;
    let done = 0;
    rs.forEach((r, i) => {
      const amt = Math.floor(wants[i] * f);
      if (amt < 1 || amt * u > n.gold + 1e-9) return;
      n.gold -= amt * u;
      r.armies += amt;
      done++;
    });
    return done;
  }
  buildMany(nat, ids, type) {
    let done = 0;
    for (const r of this.manyRegs(nat, ids)) if (this.build(r, type)) done++;
    return done;
  }
  // por que o setor não pode receber a construção agora ('' = pode)
  buildWhy(r, type) {
    if (!Object.hasOwn(BUILD_NAMES, type)) return 'construção inválida';
    const n = this.nations[r.nat];
    if ((type === 'radar' && !this.tl(n, 'r')) || (type === 'aa' && !this.tl(n, 'a'))) return 'precisa de pesquisa';
    if (type === 'port' && !r.coastal) return 'só em setor no litoral';
    if (this.settings.eco) return this.ecoWhy(r, type) || '';
    if (r.rebel) return 'setor em revolta';
    if (!COST[type] || this.ban.has(type)) return 'construção banida nesta sala';
    if (r[type]) return 'já construído';
    return n.gold < COST[type] ? 'faltam ' + Math.ceil(COST[type] - n.gold) + ' de ouro' : '';
  }
  // constrói em vários setores e devolve o texto do resultado real; os motivos são lidos DEPOIS de cada tentativa (o ouro acaba no meio da lista)
  buildReport(nat, ids, type) {
    const rs = this.manyRegs(nat, ids),
      c = {};
    let done = 0;
    for (const r of rs) {
      if (this.build(r, type)) done++;
      else {
        const w = this.buildWhy(r, type) || 'não é possível agora';
        c[w] = (c[w] || 0) + 1;
      }
    }
    const nm = Object.hasOwn(BUILD_NAMES, type) ? BUILD_NAMES[type] : 'Construção',
      top = Object.entries(c)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([w, k]) => `${w} (${k} ${k > 1 ? 'setores' : 'setor'})`)
        .join('; ');
    return {done, total: rs.length, x: `🏗 ${nm}: ${done ? 'construindo em ' + done : 'nenhum'} de ${rs.length} setores${top ? '. Ficou de fora: ' + top : ''}`};
  }
  // reconstrói só os que estão danificados (os demais da seleção são ignorados) enquanto houver ouro
  reconMany(nat, ids) {
    let done = 0;
    for (const r of this.manyRegs(nat, ids)) if (this.reconstruct(r)) done++;
    return done;
  }
  /* ----- mísseis: silo lança (alcance TECH.m.R), antiaéreo do alvo/aliados (alcance TECH.a.R) abate ----- */
  siloReady(a) {
    return a.silo && !a.rebel && (a.cd || 0) <= this.gt;
  }
  // antiaéreo de quem defende (ou aliado): devolve o bônus de chance de abate da melhor cobertura, ou -1 se não há cobertura
  shieldAt(to, def, base = MISS.chance) {
    let b = -1;
    for (const a of this.regions) {
      if (!a.aa || a.rebel || (a.nat !== def && !this.bloco(a.nat, def))) continue;
      const N = this.nations[a.nat],
        lv = this.tl(N, 'a');
      // avariado, abate menos: a parte perdida sai da chance total
      if (Math.hypot(wdx(a.cx, to.cx), a.cy - to.cy) <= TECH.a.R[lv]) b = Math.max(b, TECH.a.chance[lv] - (1 - durK(a, 'aa')) * (base + TECH.a.chance[lv]));
    }
    return Math.max(b, this.shipShield(to, def));
  }
  launchMissile(nat, toId) {
    const R = this.regions,
      to = Number.isInteger(toId) ? R[toId] : null,
      n = this.nations[nat];
    if (!to || !n || !n.alive || to.nat === nat) return false;
    if (this.peace(to.nat, nat)) return (this.denyAttack(nat, to.nat), false);
    if (n.gold < this.wcost(n, MISS.cost)) return false;
    if (this.ecoOn() && n.oil < MISS.oil) {
      this.emit([nat], {t: 'lg', x: '🚀 Míssil exige ' + MISS.oil + ' de petróleo'});
      return false;
    }
    n.mq = (n.mq || []).filter((t) => t > this.gt - MISS.win);
    if (n.mq.length >= MISS.max) {
      this.emit([nat], {t: 'lg', x: '🚀 Limite de ' + MISS.max + ' mísseis por minuto atingido'});
      return false;
    }
    let best = null,
      bd = 1e9;
    for (const a of n.secs) {
      if (!this.siloReady(a)) continue;
      const d = Math.hypot(wdx(a.cx, to.cx), a.cy - to.cy);
      if (d <= this.missR(n) && d < bd) {
        bd = d;
        best = a;
      }
    }
    if (!best) return false;
    n.gold -= this.wcost(n, MISS.cost);
    if (this.ecoOn()) n.oil -= MISS.oil;
    n.mq.push(this.gt);
    best.cd = this.gt + TECH.m.cd[this.tl(n, 'm')] / durK(best, 'silo');
    const def = to.nat;
    this.breakPact(nat, def);
    const sh = this.shieldAt(to, def);
    const hit = !(sh >= -0.99 && this.rnd() < Math.min(0.95, MISS.chance + sh)),
      dur = Math.max(1, bd / MISS.spd);
    this.missiles.push({to: toId, nat, def, t: 0, dur, hit});
    this.emit(null, {t: 'ms', f: best.id, to: toId, nat, dur: +dur.toFixed(2), hit, cd: +(best.cd - this.gt).toFixed(1)});
    return true;
  }
  /* ----- aviões: bombardeiro (mata parte das tropas) e espião (revela setores por um tempo); antiaéreo pode abater ----- */
  launchAir(nat, toId, k) {
    const R = this.regions,
      to = Number.isInteger(toId) ? R[toId] : null,
      n = this.nations[nat];
    k = k === 's' ? 's' : 'b';
    if (!to || !n || !n.alive || to.nat === nat) return false;
    if (k === 'b' && this.peace(to.nat, nat)) return (this.denyAttack(nat, to.nat), false);
    if (n.gold < this.wcost(n, AIR.cost[k])) return false;
    if (k === 'b') {
      n.bq = (n.bq || []).filter((t) => t > this.gt - 60);
      if (n.bq.length >= AIR.max) {
        this.emit([nat], {t: 'lg', x: '✈ Limite de ' + AIR.max + ' bombardeiros por minuto atingido'});
        return false;
      }
    }
    let best = null,
      bd = 1e9;
    for (const a of n.secs) {
      if (!a.air || a.rebel || (a.acd || 0) > this.gt) continue;
      const d = Math.hypot(wdx(a.cx, to.cx), a.cy - to.cy);
      if (d <= AIR.R && d < bd) {
        bd = d;
        best = a;
      }
    }
    if (!best) return false;
    n.gold -= this.wcost(n, AIR.cost[k]);
    if (k === 'b') {
      n.bq.push(this.gt);
      this.breakPact(nat, to.nat);
    }
    best.acd = this.gt + AIR.cd / durK(best, 'air');
    const def = to.nat;
    const sh = this.shieldAt(to, def, AIR.chance);
    const hit = !(sh >= -0.99 && this.rnd() < Math.min(0.95, AIR.chance + sh)),
      dur = Math.max(1, bd / AIR.spd);
    this.missiles.push({k, to: toId, nat, def, t: 0, dur, hit});
    this.emit(null, {t: 'ms', k, f: best.id, to: toId, nat, dur: +dur.toFixed(2), hit, cd: +(best.acd - this.gt).toFixed(1)});
    return true;
  }
  missileLand(ms) {
    const r = this.regions[ms.to];
    if (!r) return;
    if (ms.k === 's') {
      if (!ms.hit) {
        this.emit([ms.nat], {t: 'lg', x: '🛡 Seu avião espião foi abatido pelo antiaéreo'});
        return;
      }
      const ids = this.regions.filter((o) => Math.hypot(wdx(o.cx, r.cx), o.cy - r.cy) <= AIR.spyR).map((o) => o.id);
      (this.spy = this.spy || []).push({nat: ms.nat, ids, exp: this.gt + AIR.spyDur});
      this.emit([ms.nat], {t: 'lg', x: '🕵 Espionagem concluída: setores revelados por ' + this.tx(AIR.spyDur)});
      return;
    }
    if (r.nat !== ms.def) return;
    if (this.peace(ms.nat, ms.def)) {
      // a paz foi assinada durante o voo
      this.emit([ms.nat, ms.def], {
        t: 'lg',
        x: '🕊 ' + (ms.k === 'b' ? 'Bombardeiro' : 'Míssil') + ' de ' + this.nations[ms.nat].name + ' abortado: não há mais guerra com ' + this.nations[ms.def].name,
      });
      return;
    }
    if (ms.k === 'b') {
      if (!ms.hit) {
        this.btlAto('bombardeio', ms.nat, ms.def, r, 'abatido pelo antiaéreo');
        this.emit([ms.nat, ms.def], {t: 'lg', v: ms.def, al: ms.to, x: '🛡 Antiaéreo de ' + this.nations[ms.def].name + ' abateu um bombardeiro de ' + this.nations[ms.nat].name});
        return;
      }
      const loss = Math.floor(r.armies * AIR.kill * BOMB_TER[r.ter]),
        antes = r.armies;
      if (loss > 0 && r.armies - loss >= 1) {
        r.armies -= loss;
        this.emit([ms.nat, ms.def], {
          t: 'lg',
          v: ms.def,
          al: ms.to,
          x: '✈ Bombardeio de ' + this.nations[ms.nat].name + ' matou ' + loss + ' tropas de ' + this.nations[ms.def].name,
        });
      }
      this.btlAto('bombardeio', ms.nat, ms.def, r, 'acertou', {'tropas defensor': antes, 'perdas defensor': antes - r.armies, 'sobrou defensor': r.armies});
      this.damage(r, DAMG.bomb);
      this.refugees(r, REF.bomb);
      {
        // trilho e fortaleza sempre; fábrica e universidade em metade das vezes
        const x = this.obraDano(r, DUR.bomb, this.rnd() < 0.5 ? ['rail', 'fort', 'fab', 'uni'] : ['rail', 'fort']);
        if (x.fim.length + x.resta.length) this.emit([ms.nat, ms.def], {t: 'lg', v: ms.def, al: ms.to, x: '🏭 O bombardeio ' + this.obraTxt(r, x) + ' em ' + rn(r)});
      }
      return;
    }
    if (!ms.hit) {
      this.btlAto('míssil', ms.nat, ms.def, r, 'abatido pelo antiaéreo');
      this.emit([ms.nat, ms.def], {t: 'lg', v: ms.def, al: ms.to, x: '🛡 Antiaéreo de ' + this.nations[ms.def].name + ' abateu um míssil de ' + this.nations[ms.nat].name});
      return;
    }
    // cada míssil tira uma parte da durabilidade de todas as construções, inclusive do trilho
    const antes = r.armies,
      mortos = Math.max(0, Math.min(Math.floor(r.armies - 1), Math.floor(r.armies * (MISS.kill[0] + this.rnd() * (MISS.kill[1] - MISS.kill[0])))));
    r.armies -= mortos;
    this.st[ms.nat].kills += mortos;
    this.st[ms.def].dead += mortos;
    const x = this.obraDano(r, DUR.missile),
      had = x.fim.length + x.resta.length > 0;
    this.btlAto('míssil', ms.nat, ms.def, r, had ? this.obraTxt(r, x) : 'acertou (não havia construções)', {
      'tropas defensor': antes,
      'perdas defensor': mortos,
      'sobrou defensor': r.armies,
    });
    if (mortos) this.emit([ms.nat, ms.def], {t: 'lg', v: ms.def, al: ms.to, x: '💥 Míssil de ' + this.nations[ms.nat].name + ' matou ' + mortos + ' tropas em ' + rn(r)});
    this.damage(r, DAMG.missile);
    this.refugees(r, REF.missile);
    if (had)
      this.emit([ms.nat, ms.def], {
        t: 'lg',
        v: ms.def,
        al: ms.to,
        x: '💥 Míssil de ' + this.nations[ms.nat].name + ' ' + this.obraTxt(r, x) + ' em ' + rn(r) + ', de ' + this.nations[ms.def].name,
      });
  }
  build(r, type) {
    if (this.settings.eco) return this.ecoBuild(r, type, {...COST, ...ECO_COST});
    const n = this.nations[r.nat];
    if (
      r.rebel ||
      !COST[type] ||
      this.ban.has(type) ||
      r[type] ||
      (type === 'radar' && !this.tl(n, 'r')) ||
      (type === 'aa' && !this.tl(n, 'a')) ||
      (type === 'aa' && r.aa) ||
      n.gold < COST[type] ||
      (type === 'port' && !r.coastal)
    )
      return false;
    n.gold -= COST[type];
    r[type] = true;
    this.obraNova(r, type);
    return true;
  }
  allyKey(a, b) {
    return a < b ? a * 1000 + b : b * 1000 + a;
  }
  ally(a, b, dur = ALLY_TIME) {
    this.nations[a].allies.add(b);
    this.nations[b].allies.add(a);
    const e = +(this.gt + dur).toFixed(1);
    this.allyExp.set(this.allyKey(a, b), e);
    this.allyAt.set(this.allyKey(a, b), this.gt);
    this.truces.delete(this.allyKey(a, b));
    this.endWar(a, b);
    for (const x of this.group(a)) for (const y of this.group(b)) this.stopFights(x, y);
    this.emit(null, {t: 'al', a, b, v: 1, e});
    this.emit([a, b], {t: 'lg', d: 1, x: `✔ Aliança formada: ${this.nations[a].name} + ${this.nations[b].name}`});
  }
  breakAlly(a, b, quiet) {
    const A = this.nations[a],
      B = this.nations[b];
    if (!A.allies.has(b)) return;
    A.allies.delete(b);
    B.allies.delete(a);
    this.allyExp.delete(this.allyKey(a, b));
    this.allyAt.delete(this.allyKey(a, b));
    this.emit(null, {t: 'al', a, b, v: 0});
    if (!quiet) this.emit([a, b], {t: 'lg', x: `Aliança rompida: ${A.name} × ${B.name}`});
  }
  botAccepts(bot, from) {
    const nb = this.nations[bot],
      nf = this.nations[from];
    if (this.socios(bot).length >= BOT_ALLIES) return false; // as de bloco não ocupam vaga
    return nf.cells >= nb.cells * 0.5 && this.rnd() < 0.55;
  }
  // ainda não pode repetir a proposta: há uma sem resposta ou uma recusa recente (avisa o jogador)
  propWait(k, from, to) {
    const key = k + ':' + from + '>' + to,
      cd = (this.propCd.get(key) || 0) - this.gt,
      pe = (this.pend.get(k === 'ally' ? from + '>' + to : key) || 0) > this.gt;
    if (!pe && cd <= 0) return false;
    if (this.nations[from].human)
      this.emit([from], {
        t: 'lg',
        d: 1,
        x: pe ? '✉ ' + this.nations[to].name + ' ainda não respondeu' : '⏳ ' + this.nations[to].name + ' recusou há pouco: tente de novo em ' + this.tx(cd),
      });
    return true;
  }
  refused(k, from, to) {
    this.propCd.set(k + ':' + from + '>' + to, this.gt + PROP_CD);
  }
  propose(from, to) {
    const N = this.nations,
      F = N[from],
      T = N[to];
    if (!T || !F || !T.alive || !F.alive || T.neutral) return;
    if (F.lord || T.lord) {
      if (F.human) this.emit([from], {t: 'lg', d: 1, x: '⛓ Vassalos não fazem alianças'});
      return;
    }
    if (this.allied(from, to)) {
      if (F.human) this.emit([from], {t: 'lg', d: 1, x: 'Vocês já são aliados de ' + T.name});
      return;
    }
    if (this.atWar(from, to)) {
      if (F.human) this.emit([from], {t: 'lg', d: 1, x: '⚔ Vocês estão em guerra: envie um tratado de paz primeiro'});
      return;
    }
    if (this.propWait('ally', from, to)) return;
    if (T.human) {
      if (!F.human && this.gt - (T.lastProp || -99) < this.rt(50)) return;
      if (F.human) this.emit([from], {t: 'lg', d: 1, x: `✉ Proposta de aliança enviada para ${T.name}. Aguardando resposta.`});
      T.lastProp = this.gt;
      this.pend.set(from + '>' + to, this.gt + this.rt(30));
      this.emit([to], {t: 'prop', from});
      return;
    }
    if (this.botAccepts(to, from)) this.ally(from, to);
    else {
      this.refused('ally', from, to);
      if (F.human) this.emit([from], {t: 'lg', d: 1, x: `❌ ${T.name} recusou a aliança`});
    }
  }
  accept(from, to) {
    const k = from + '>' + to,
      e = this.pend.get(k);
    if (e === undefined || e < this.gt) return;
    this.pend.delete(k);
    if (!this.nations[from].alive || !this.nations[to].alive || this.atWar(from, to) || this.allied(from, to)) return;
    if (this.nations[from].lord || this.nations[to].lord) return;
    this.ally(from, to);
  }
  /* ----- diplomacia: guerra, tratados, ajuda militar ----- */
  dip(k, from, to, secs) {
    const N = this.nations,
      F = N[from],
      T = N[to];
    if (k === 'fan' || k === 'fanx') return void this.fantResposta(from, to, k === 'fan', secs); // o país derrotado ainda está fora do mapa
    if (k === 'crv') return void (F && F.alive && T && this.criarVassalo(from, to)); // também fora do mapa
    if (!F || !T || from === to || !F.alive || !T.alive || T.neutral) return;
    if (k === 'ult') return void this.ultimato(from, to);
    if (k === 'war') return void this.declareWar(from, to);
    if (k === 'ind') return void (F.lord === to && this.indInfo(from));
    if (k === 'anq') return void (T.lord === from && this.anexInfo(from, to));
    if (k === 'anx') return void (T.lord === from && this.anexar(from, to));
    if (k === 'fund') return void this.financiar(from, to);
    if (k === 'free') return void (T.lord === from && this.libertar(to));
    if (k === 'rebel') return void (F.lord === to && this.rebel(from));
    if (k !== 'pact' && k !== 'vas' && (F.lord || T.lord)) {
      if (F.human) this.emit([from], {t: 'lg', d: 1, x: '⛓ ' + (F.lord ? 'Como vassalo, quem faz a diplomacia é o seu suserano' : T.name + ' é vassalo: trate com o suserano')});
      return;
    }
    if (k === 'pact') {
      // presente: só entre aliados ou com tratado ativo; vale na hora, o outro lado não precisa aceitar
      const say = (x) => {
        if (F.human) this.emit([from], {t: 'lg', d: 1, x});
      };
      if (!this.friendly(from, to)) {
        say('🎁 Presente só com aliados ou com tratado ativo (' + T.name + ')');
        return;
      }
      if (this.hasPact(from, to)) {
        say('🎁 Já há um presente ativo entre você e ' + T.name);
        return;
      }
      if (this.pactCount(from) >= PACT.max || this.pactCount(to) >= PACT.max) {
        say('🎁 Limite de ' + PACT.max + ' presentes ativos (' + (this.pactCount(from) >= PACT.max ? 'você' : T.name) + ')');
        return;
      }
      this.pact(from, to);
      return;
    }
    if (k === 'truce' || k === 'nap') {
      if (this.friendly(from, to)) {
        if (F.human) this.emit([from], {t: 'lg', d: 1, x: 'Já há aliança ou tratado com ' + T.name});
        return;
      }
      if (this.settings.warRule && this.atWar(from, to) !== (k === 'truce')) {
        if (F.human) this.emit([from], {t: 'lg', d: 1, x: k === 'truce' ? 'Vocês não estão em guerra' : '⚔ Em guerra só vale o tratado de paz'});
        return;
      }
      if (this.propWait(k, from, to)) return;
    } else if (k === 'vas') {
      const why = this.offerWhy(from, to);
      if (why) {
        if (F.human) this.emit([from], {t: 'lg', d: 1, x: '⛓ ' + why});
        return;
      }
      if (this.propWait(k, from, to)) return;
    } else if (k === 'aid') {
      if (!this.allied(from, to)) {
        if (F.human) this.emit([from], {t: 'lg', d: 1, x: 'Só dá para pedir ajuda militar a aliados'});
        return;
      }
      if ((this.aidCd.get(from) || 0) > this.gt) {
        this.emit([from], {t: 'lg', d: 1, x: '⏳ Aguarde um pouco para pedir ajuda de novo'});
        return;
      }
      this.aidCd.set(from, this.gt + AID_CD);
    } else return;
    if (T.human) {
      if (F.human) this.emit([from], {t: 'lg', d: 1, x: '✉ ' + DIPN[k] + ' enviado para ' + T.name + '. Aguardando resposta.'});
      this.pend.set(k + ':' + from + '>' + to, this.gt + this.rt(30));
      this.emit([to], {t: 'dprop', k, from});
      return;
    }
    if (k === 'vas') {
      if (this.rnd() < 0.8) this.vassalize(from, to);
      else {
        this.refused(k, from, to);
        if (F.human) this.emit([from], {t: 'lg', d: 1, x: '❌ ' + T.name + ' não quis você como vassalo'});
      }
    } else if (k === 'nap') {
      if (this.rnd() < 0.4) this.truce(from, to, true);
      else {
        this.refused(k, from, to);
        if (F.human) this.emit([from], {t: 'lg', d: 1, x: '❌ ' + T.name + ' recusou o tratado de não agressão'});
      }
    } else if (k === 'truce') {
      if (this.rnd() < 0.5) this.truce(from, to);
      else {
        this.refused(k, from, to);
        if (F.human) this.emit([from], {t: 'lg', d: 1, x: '❌ ' + T.name + ' recusou o tratado de paz'});
      }
    } else if (this.rnd() < 0.7) this.aidSend(to, from);
    else if (F.human) this.emit([from], {t: 'lg', d: 1, x: '❌ ' + T.name + ' recusou ajudar'});
  }
  // o destinatário humano recusou: avisa quem propôs
  declineProp(from, to) {
    if (!this.pend.delete(from + '>' + to)) return;
    this.refused('ally', from, to);
    const F = this.nations[from],
      T = this.nations[to];
    if (F && F.human && T) this.emit([from], {t: 'lg', d: 1, x: '❌ ' + T.name + ' recusou a aliança'});
  }
  dipDecline(k, from, to) {
    if (!this.pend.delete(k + ':' + from + '>' + to)) return;
    if (k === 'ult') {
      this.emit([from], {t: 'lg', d: 1, x: '❌ ' + this.nations[to].name + ' rejeitou o ultimato'});
      return void this.ultRecusado(from, to);
    }
    if (k === 'truce' || k === 'nap' || k === 'vas') this.refused(k, from, to);
    const F = this.nations[from],
      T = this.nations[to];
    if (F && F.human && T)
      this.emit([from], {
        t: 'lg',
        d: 1,
        x:
          '❌ ' +
          T.name +
          ' recusou ' +
          (k === 'vas' ? 'a sua vassalagem' : k === 'truce' ? 'o tratado de paz' : k === 'nap' ? 'o tratado de não agressão' : k === 'aid' ? 'ajudar' : 'o presente'),
      });
  }
  // propostas sem resposta (30 s): quem propôs é avisado
  pendExpire() {
    for (const [key, e] of this.pend) {
      if (e >= this.gt) continue;
      this.pend.delete(key);
      const m = /^(?:(\w+):)?(\d+)>(\d+)$/.exec(key);
      if (!m) continue;
      const F = this.nations[+m[2]],
        T = this.nations[+m[3]];
      if (F && F.human && T) this.emit([+m[2]], {t: 'lg', d: 1, x: '⏳ ' + T.name + ' não respondeu: a proposta expirou'});
      if (m[1] === 'ult') this.ultRecusado(+m[2], +m[3]); // silêncio também é recusa
    }
  }
  dipAccept(k, from, to) {
    const key = k + ':' + from + '>' + to,
      e = this.pend.get(key);
    if (e === undefined || e < this.gt) return;
    this.pend.delete(key);
    if (!this.nations[from].alive || !this.nations[to].alive) return;
    if (k === 'vas') {
      if (!this.offerWhy(from, to)) this.vassalize(from, to);
    } else if (k === 'ult') {
      this.ultAceito(from, to);
    } else if (this.nations[from].lord || this.nations[to].lord) return;
    else if (k === 'truce') this.truce(from, to);
    else if (k === 'nap') {
      if (!this.atWar(from, to)) this.truce(from, to, true);
    } else if (k === 'pact') {
      if (this.pactCount(from) < PACT.max && this.pactCount(to) < PACT.max) this.pact(from, to);
    } else if (k === 'aid' && this.allied(from, to)) this.aidSend(to, from);
  }
  truce(a, b, nap, secs) {
    if (this.friendly(a, b)) return;
    for (const [k, p] of this.peaces) if ((p.from === a && p.to === b) || (p.from === b && p.to === a)) this.peaces.delete(k);
    this.endWar(a, b);
    const e = +(this.gt + (nap ? NAP_TIME : secs || TRUCE_TIME)).toFixed(1);
    this.truces.set(this.allyKey(a, b), e);
    if (nap) this.naps.add(this.allyKey(a, b));
    else this.naps.delete(this.allyKey(a, b));
    for (const x of this.group(a)) for (const y of this.group(b)) this.stopFights(x, y);
    this.emit(null, {t: 'tc', a, b, v: 1, e, nap: nap ? 1 : 0});
    this.emit([a, b], {
      t: 'lg',
      d: 1,
      x:
        (nap ? '✔ Tratado de não agressão (' + this.tx(NAP_TIME) + '): ' : '✔ Tratado de paz (' + this.tx(secs || TRUCE_TIME) + ' sem guerra): ') +
        this.nations[a].name +
        ' + ' +
        this.nations[b].name,
    });
  }
  aidSend(helper, needy) {
    const R = this.regions,
      H = this.nations[helper],
      A = this.nations[needy];
    const src = H.secs
      .filter((r) => r.armies >= 6 && !r.sg)
      .sort((x, y) => y.armies - x.armies)
      .slice(0, 5);
    if (!src.length) {
      this.emit([needy], {t: 'lg', x: H.name + ' não tem tropas para enviar'});
      return;
    }
    const hot = A.secs.filter((r) => r.sg || this.battles.some((b) => b.to === r.id) || r.adj.some((i) => !this.peace(R[i].nat, needy))),
      pool = hot.length ? hot : A.secs;
    let tot = 0;
    for (const s of src) {
      let best = pool[0],
        bd = 1e9;
      for (const d of pool) {
        const dd = Math.hypot(wdx(s.cx, d.cx), s.cy - d.cy);
        if (dd < bd) {
          bd = dd;
          best = d;
        }
      }
      const n = Math.floor((s.armies - 1) * 0.4);
      if (n < 1) continue;
      s.armies -= n;
      tot += n;
      const m = {id: this.mid++, from: s.id, to: best.id, n, nat: helper, t: 0, dur: Math.max(0.8, bd / 14), aid: 1};
      this.marches.push(m);
      this.mk.push([m.id, m.from, m.to, m.n, m.nat, +m.dur.toFixed(2), 'a']);
    }
    this.emit([helper, needy], {t: 'lg', x: `Ajuda militar: ${H.name} enviou ${tot} tropas para ${A.name}`});
  }
  incMul() {
    const c = new Float32Array(this.NN + 1).fill(1);
    for (let i = 1; i < c.length; i++) if (this.nations[i] && this.nations[i].alive) c[i] += PACT.bonus * Math.min(PACT.max, this.pactCount(i));
    return c;
  }
  truceList() {
    const o = [];
    for (const [k, e] of this.truces) if (e > this.gt) o.push([Math.floor(k / 1000), k % 1000, e, this.naps.has(k) ? 1 : 0]);
    return o;
  }
  statsOut() {
    const rows = [];
    for (const n of this.nations) {
      if (!n) continue;
      const s = this.st[n.id];
      rows.push({
        id: n.id,
        name: n.name,
        share: +n.share.toFixed(4),
        peak: +s.peak.toFixed(4),
        conq: s.conq,
        lost: s.lost,
        kills: s.kills,
        dead: s.dead,
        gold: Math.round(s.gold),
        alive: n.alive,
        pl: n.human || 0,
      });
    }
    rows.sort((a, b) => b.peak - a.peak);
    return rows.filter((r, i) => i < 14 || r.pl); // jogadores entram sempre: o perfil deles precisa dos números
  }
  /* ----- troca de setores por ouro / setores ----- */
  regValue(r) {
    return Math.round(150 * sizeF(r) + r.armies * 2 + (r.fort ? COST.fort : 0) + (r.port ? COST.port : 0) + (r.rail ? COST.rail : 0));
  }
  cleanSide(s, max = MAX_TRADE_REGS) {
    const r = [],
      seen = new Set();
    for (const x of Array.isArray(s && s.r) ? s.r.slice(0, max) : []) {
      const id = x | 0;
      if (!seen.has(id) && this.regions[id]) {
        seen.add(id);
        r.push(id);
      }
    }
    const g = Math.max(0, Math.min(MAX_TRADE_GOLD, Math.floor(+(s && s.g) || 0))),
      x = {};
    if (this.ecoOn())
      for (const k of TRADE_RES) {
        const v = Math.max(0, Math.min(MAX_TRADE_RES, Math.floor(+(s && s.x && s.x[k]) || 0)));
        if (v) x[k] = v;
      }
    // tropas oferecidas: [[setor de onde saem, quantidade], ...] (quem recebe escolhe para quais setores dele vão ao aceitar)
    const t = [],
      ts = new Set();
    for (const e of Array.isArray(s && s.t) ? s.t.slice(0, MAX_TRADE_REGS) : []) {
      const id = (e && e[0]) | 0,
        n = Math.max(0, Math.min(1e6, Math.floor(+(e && e[1]) || 0)));
      if (n >= 1 && this.regions[id] && !ts.has(id)) {
        ts.add(id);
        t.push([id, n]);
      }
    }
    return {g, r, x, t, p: s && s.p && !this.ban.has('allypass') ? 1 : 0};
  }
  // cláusula de guerra da troca (s.w): países a quem o lado `quem` se compromete a declarar guerra
  cleanWars(s) {
    const w = [...new Set(Array.isArray(s && s.w) ? s.w.slice(0, 50).map((x) => x | 0) : [])];
    return w.filter((i) => this.nations[i]).slice(0, TRADE_WARS);
  }
  // por que `quem` não pode declarar guerra a `alvo` numa troca com `outro` (null: pode)
  tradeWarError(quem, alvo, outro) {
    const Q = this.nations[quem],
      A = this.nations[alvo];
    if (!this.settings.warRule) return 'esta partida não tem declaração de guerra';
    if (!A || !A.alive || A.neutral) return 'o alvo da guerra não existe mais';
    if (alvo === quem || alvo === outro || this.bloco(quem, alvo)) return A.name + ' é do lado de ' + Q.name;
    if (this.bloco(outro, alvo) || this.defensores(quem, alvo).includes(outro)) return A.name + ' é do lado de ' + this.nations[outro].name;
    if (this.gt < WAR_GRACE) return 'ninguém pode declarar guerra nos primeiros ' + this.tx(WAR_GRACE);
    if (Q.lord) return Q.name + ' é vassalo e não declara guerra';
    if (this.atWar(quem, alvo)) return Q.name + ' já está em guerra com ' + A.name;
    if (this.friendly(quem, alvo)) return Q.name + ' tem um tratado com ' + A.name;
    if (this.shield(quem) || this.shield(alvo) || this.shield(this.lordOf(alvo))) return 'há um jogador que acabou de entrar: sem guerra por enquanto';
    return null;
  }
  // forças que entrariam contra `quem` se ele atacasse `alvo`: o bloco do alvo e quem o defende
  inimigosDe(quem, alvo) {
    return [...new Set([...this.group(alvo), ...this.defensores(quem, alvo)])].reduce((s, i) => s + this.armyOf(i), 0);
  }
  // quanto o bot `quem` cobra, em ouro, para declarar as guerras; Infinity: não aceita por preço nenhum
  warPrice(quem, alvos) {
    let v = 0,
      soma = 0;
    const eu = Math.max(1, this.armyOf(quem));
    for (const a of alvos) {
      const f = this.inimigosDe(quem, a);
      soma += f;
      v += 150 + TRADE_TROOP_VAL * f * Math.max(0.3, Math.min(2, f / eu));
    }
    return soma > eu * 3 ? Infinity : Math.round(v * (1 + 0.5 * this.foes(quem).length));
  }
  // quanto vale para `quem` que `outro` entre em guerra com os alvos: só interessa contra inimigos dele
  warGain(quem, outro, alvos) {
    return alvos.filter((a) => this.atWar(quem, a)).reduce((s, a) => s + Math.min(300, Math.round(TRADE_TROOP_VAL * 0.3 * Math.min(this.armyOf(outro), this.armyOf(a)))), 0);
  }
  // vários setores -> vários alvos numa ordem só: soma o que cada origem pode mandar (p = porcentagem, qt = quantidade por setor) e divide por igual
  // entre os alvos que alguém alcança. Cada alvo é atendido pelas origens mais próximas; as regras de rota, paz e tanques são as de sendTroops.
  sendGroup(nat, from, to, p, qt, esc) {
    const R = this.regions,
      dist = (a, b) => Math.hypot(wdx(a.cx, b.cx), a.cy - b.cy),
      dest = new Set(
        (to || [])
          .slice(0, GRUPO.max)
          .map((i) => R[i | 0])
          .filter(Boolean),
      ),
      F = [];
    for (const r of this.manyRegs(nat, from)) {
      const mx = Math.floor(r.armies - 1),
        n = qt === undefined ? Math.floor((r.armies - 1) * p) : Math.min(qt, mx);
      if (!dest.has(r) && n >= 1 && !(r.rebel && !(r.rarm > 0))) F.push({r, n, ini: n, esc: {...esc}});
    }
    const T = [...dest].filter((b) => b.nat === nat || !this.peace(nat, b.nat)),
      paz = dest.size - T.length,
      nada = {n: 0, total: 0, q: 0, longe: 0, paz, sem: 0};
    if (!F.length || !T.length) return nada;
    // portos que cada origem alcança por terra (setores ligados entre si dividem a mesma lista)
    const portos = new Map(),
      passa = (r) => (r.nat === nat ? !(r.rebel && !(r.rarm > 0)) : !this.ban.has('allypass') && !r.rebel && this.passa(nat, r.nat));
    for (const {r} of F) {
      if (portos.has(r.id)) continue;
      const q = [r],
        vi = new Set([r.id]),
        L = [];
      for (const x of q) {
        if (x.port && x.coastal) L.push(x);
        for (const j of x.adj)
          if (!vi.has(j) && passa(R[j])) {
            vi.add(j);
            q.push(R[j]);
          }
      }
      for (const x of q) portos.set(x.id, L);
    }
    const alvos = [];
    for (const b of T) {
      const mar = new Map(), // lista de portos -> chega ao alvo?
        pelo = (L) => {
          if (!mar.has(L)) mar.set(L, b.coastal && L.some((x) => x !== b && seaAccess(R, x, b)));
          return mar.get(L);
        },
        de = F.filter(({r}) => pelo(portos.get(r.id)) || this.route(r, b, 0) || (b.nat === nat && this.ownPath(r, b)));
      if (de.length) alvos.push({b, de: de.sort((x, y) => dist(x.r, b) - dist(y.r, b))});
    }
    // primeiro os alvos com menos origens possíveis: os outros têm mais de onde tirar
    alvos.sort((x, y) => x.de.length - y.de.length || dist(x.de[0].r, x.b) - dist(y.de[0].r, y.b));
    let resta = F.reduce((s, f) => s + f.n, 0),
      total = 0,
      n = 0,
      sem = 0;
    alvos.forEach(({b, de}, i) => {
      let q = Math.min(resta, Math.max(1, Math.round(resta / (alvos.length - i))));
      const L = [];
      for (const f of de) {
        if (q < 1) break;
        const k = Math.min(q, f.n);
        if (k < 1) continue;
        // tanques e artilharia escolhidos pelo jogador: divididos na mesma proporção das tropas
        const e = {};
        for (const x in f.esc) f.esc[x] -= e[x] = Math.round((f.esc[x] * k) / f.n);
        L.push([f.r.id, k, e]);
        f.n -= k;
        q -= k;
        resta -= k;
        total += k;
      }
      if (L.length) {
        n++;
        this.fila.push([nat, b.id, L]);
      } else sem++;
    });
    return {n, total, q: n ? Math.floor(total / n) : 0, longe: T.length - alvos.length, paz, sem};
  }
  // solta os envios em grupo aos poucos: a primeira rota marítima até cada ilha é cara, e dezenas de uma vez travariam a sala
  filaStep() {
    for (const [nat, to, L] of this.fila.splice(0, GRUPO.passo))
      for (const [from, n, esc] of L) {
        const a = this.regions[from];
        if (a.nat === nat) this.sendTroops(a, this.regions[to], 1, n, undefined, esc);
      }
  }
  // redistribui tropas paradas; setores em revolta ou em combate ficam como estão. Sem listas: o país todo.
  // Com listas: tira das origens e divide entre os destinos. Origem que não é destino fica com 1 tropa;
  // origem que também é destino entra com tudo na conta; destino que não é origem soma a sua parte ao que já tem.
  redistribute(nat, from, to) {
    const n = this.nations[nat];
    if (!n || !n.alive) return null;
    const livre = (r) => r && r.nat === nat && !r.rebel && !r.sg && !this.battles.some((b) => b.to === r.id),
      pick = (ids) => (ids ? [...new Set(ids)].map((i) => this.regions[i]) : n.secs),
      pedidos = new Set([...pick(from), ...pick(to)]),
      F = pick(from).filter(livre),
      T = pick(to).filter(livre),
      dest = new Set(T),
      orig = new Set(F);
    if (!F.length || !T.length || (T.length === 1 && F.length === 1 && orig.has(T[0]))) return null;
    let pool = 0;
    for (const r of F) {
      const leva = dest.has(r) ? r.armies : Math.max(0, Math.floor(r.armies - 1));
      pool += leva;
      r.armies -= leva;
    }
    const q = Math.floor(pool / T.length),
      um = Math.floor(pool - q * T.length);
    if (q < 1) for (const r of T) r.armies += pool / T.length;
    else {
      T.forEach((r, i) => (r.armies += q + (i < um ? 1 : 0)));
      T[0].armies += pool - q * T.length - um;
    }
    return {n: T.length, q: Math.floor(pool / T.length), total: Math.floor(pool), fora: [...pedidos].filter((r) => r && r.nat === nat && !livre(r)).length};
  }
  tradeError(o) {
    const N = this.nations,
      F = N[o.from],
      T = N[o.to];
    if (!F || !T || o.from === o.to || !F.alive || !T.alive) return 'nação inválida';
    const busy = (r) => r.sg || this.battles.some((b) => b.to === r.id);
    if ((o.give.p || o.get.p) && this.atWar(o.from, o.to)) return 'não há passagem entre países em guerra';
    for (const [s, quem, outro] of [
      [o.give, o.from, o.to],
      [o.get, o.to, o.from],
    ])
      for (const a of s.w || []) {
        const e = this.tradeWarError(quem, a, outro);
        if (e) return e;
      }
    for (const id of o.give.r) {
      const r = this.regions[id];
      if (r.nat !== o.from) return 'setor oferecido não pertence ao ofertante';
      if (busy(r)) return 'setor em combate';
    }
    for (const id of o.get.r) {
      const r = this.regions[id];
      if (r.nat !== o.to) return 'setor pedido não pertence ao destinatário';
      if (busy(r)) return 'setor em combate';
    }
    for (const [sd, who] of [
      [o.give, o.from],
      [o.get, o.to],
    ])
      for (const [id, n] of sd.t || []) {
        const r = this.regions[id];
        if (r.nat !== who) return 'as tropas oferecidas saem de setor que não é de ' + N[who].name;
        if (busy(r)) return 'setor das tropas em combate';
        if (n > Math.floor(r.armies - 1)) return 'tropas insuficientes em ' + rn(r);
      }
    for (const k of TRADE_RES) {
      if ((o.give.x[k] || 0) > Math.floor(F[k] || 0)) return TRADE_RES_NAME[k] + ' insuficiente de ' + F.name;
      if ((o.get.x[k] || 0) > Math.floor(T[k] || 0)) return TRADE_RES_NAME[k] + ' insuficiente de ' + T.name;
    }
    if (o.give.g > Math.floor(F.gold)) return 'ouro insuficiente de ' + F.name;
    if (o.get.g > Math.floor(T.gold)) return 'ouro insuficiente de ' + T.name;
    if (F.secs.length - o.give.r.length + o.get.r.length < 1 || T.secs.length - o.get.r.length + o.give.r.length < 1) return 'uma nação ficaria sem setores';
    const nx = (s) => Object.keys(s.x).length;
    if (
      !(o.give.w || []).length &&
      !(o.get.w || []).length &&
      !o.give.p &&
      !o.get.p &&
      !o.give.r.length &&
      !o.give.g &&
      !o.get.r.length &&
      !o.get.g &&
      !nx(o.give) &&
      !nx(o.get) &&
      !(o.give.t || []).length &&
      !(o.get.t || []).length
    )
      return 'troca vazia';
    return null;
  }
  tradeValue(side) {
    let v = side.g;
    for (const k of TRADE_RES) v += (side.x[k] || 0) * TRADE_RES_VAL[k];
    for (const id of side.r) v += this.regValue(this.regions[id]);
    for (const [, n] of side.t || []) v += n * TRADE_TROOP_VAL;
    return v + (side.p ? PASS_VAL : 0);
  }
  proposeTrade(from, to, give, get) {
    const N = this.nations,
      F = N[from],
      T = N[to];
    if (!F || !T) return;
    const o = {id: this.tid++, from, to, give: this.cleanSide(give), get: this.cleanSide(get), exp: this.gt + this.rt(TRADE_TTL)};
    for (const [s, m] of [
      [o.give, give],
      [o.get, get],
    ]) {
      const w = this.cleanWars(m);
      if (w.length) s.w = w;
    }
    const err = this.tradeError(o);
    if (err) {
      this.emit([from], {t: 'lg', d: 1, x: '❌ Troca inválida: ' + err});
      return;
    }
    for (const [k, x] of this.trades) if (x.from === from && x.to === to) this.trades.delete(k); // uma proposta por par
    if (T.human) {
      this.trades.set(o.id, o);
      this.emit([to], {t: 'tr', id: o.id, from, give: o.give, get: o.get});
      this.emit([from], {t: 'lg', d: 1, x: '✉ Proposta de troca enviada para ' + T.name + '. Aguardando resposta.'});
      return;
    }
    // bot: aceita se receber pelo menos 10% mais valor do que entrega
    const custo = o.get.w ? this.warPrice(to, o.get.w) : 0,
      recv = this.tradeValue(o.give) + this.warGain(to, from, o.give.w || []),
      gives = this.tradeValue(o.get) + custo;
    if (T.ai && recv >= gives * 1.1 && recv > 0) {
      this.executeTrade(o);
    } else
      this.emit([from], {
        t: 'lg',
        d: 1,
        x:
          '❌ ' +
          T.name +
          ' recusou a troca' +
          (custo === Infinity ? ': o inimigo é forte demais para ele' : custo ? ': pela guerra ele quer receber cerca de ' + Math.ceil(gives * 1.1) + ' em ouro ou bens' : ''),
      });
  }
  answerTrade(id, to, ok, dst) {
    const o = this.trades.get(id);
    if (!o || o.to !== to) return;
    this.trades.delete(id);
    const F = this.nations[o.from],
      T = this.nations[o.to];
    if (!ok) {
      this.emit([o.from], {t: 'lg', d: 1, x: '❌ ' + T.name + ' recusou a troca'});
      return;
    }
    if (o.exp < this.gt) {
      this.emit([o.from, o.to], {t: 'lg', d: 1, x: '⏳ A proposta de troca expirou'});
      return;
    }
    const err = this.tradeError(o);
    if (err) {
      this.emit([o.from, o.to], {t: 'lg', d: 1, x: '❌ Troca cancelada: ' + err});
      return;
    }
    this.executeTrade(o, dst);
  }
  // tropas da troca: saem dos setores escolhidos por quem dá e chegam (divididas por igual) nos setores que quem recebe escolheu;
  // sem escolha (ou bot), vão para os setores de fronteira mais ameaçados de quem recebe
  tradeTroops(side, giver, taker, dst) {
    let tot = 0;
    for (const [id, n] of side.t || []) {
      const r = this.regions[id],
        k = Math.min(n, Math.floor(r.armies - 1));
      if (r.nat !== giver || k < 1) continue;
      r.armies -= k;
      tot += k;
    }
    if (!tot) return 0;
    const R = this.regions,
      T = this.nations[taker];
    let to = [...new Set((Array.isArray(dst) ? dst : []).map((x) => x | 0))].map((i) => R[i]).filter((r) => r && r.nat === taker && !r.rebel);
    if (!to.length) {
      const front = T.secs.filter((r) => !r.rebel && r.adj.some((i) => !this.peace(R[i].nat, taker)));
      to = (front.length ? front : T.secs.filter((r) => !r.rebel)).sort((a, b) => a.armies - b.armies).slice(0, 3);
    }
    if (!to.length) return 0;
    const per = Math.floor(tot / to.length);
    to.forEach((r, i) => (r.armies += per + (i < tot - per * to.length ? 1 : 0)));
    return tot;
  }
  executeTrade(o, dst, quiet) {
    const F = this.nations[o.from],
      T = this.nations[o.to];
    const tg = this.tradeTroops(o.give, o.from, o.to, dst),
      tr = this.tradeTroops(o.get, o.to, o.from, null);
    const back = []; // tropas dos setores trocados: voltam para o antigo dono (não ficam de presente para quem recebe)
    const own = (id, to) => {
      const r = this.regions[id],
        prev = r.nat;
      if (r.armies > 1) back.push([r, prev, Math.floor(r.armies - 1)]);
      r.armies = Math.min(r.armies, 1);
      this.setOwner(r, to);
      r.aff = this.affOf(r, to);
      r.prev = prev;
      r.rev = 0;
      r.cAge = 0;
      r.calm = 0;
      r.warned = 0;
      r.temper = 0.6 + this.rnd();
      r.trT = this.gt;
    }; // setor trocado: a afinidade é recalculada para o novo dono (não herda a do antigo)
    for (const id of o.give.r) own(id, o.to);
    for (const id of o.get.r) own(id, o.from);
    for (const [r, nat, n] of back) {
      // vão para o setor mais próximo que o antigo dono ainda tem
      let best = null,
        bd = 1e9;
      for (const s of this.nations[nat].secs) {
        const d = Math.hypot(wdx(r.cx, s.cx), r.cy - s.cy);
        if (d < bd && !s.rebel) {
          bd = d;
          best = s;
        }
      }
      if (best) best.armies += n;
    }
    if (o.get.p) this.darPassagem(o.from, o.to);
    if (o.give.p) this.darPassagem(o.to, o.from);
    F.gold += o.get.g - o.give.g;
    T.gold += o.give.g - o.get.g;
    for (const k of TRADE_RES) {
      const d = (o.get.x[k] || 0) - (o.give.x[k] || 0);
      if (d) {
        F[k] = (F[k] || 0) + d;
        T[k] = (T[k] || 0) - d;
      }
    }
    for (const [s, quem] of [
      [o.give, o.from],
      [o.get, o.to],
    ])
      for (const a of s.w || []) if (this.declareWar(quem, a)) this.nations[quem].warT = this.gt;
    for (const b of this.battles) if (b.rg && b.rg.dn !== this.regions[b.to].nat) this.btlTroca(b, this.regions[b.to]);
    this.battles = this.battles.filter((b) => this.regions[b.to].nat !== b.nat);
    const desc = (s) =>
      [
        s.r.length ? s.r.length + ' setor(es)' : '',
        s.g ? s.g + ' de ouro' : '',
        s.p ? 'passagem de tropas' : '',
        s.w ? 'guerra a ' + s.w.map((i) => this.nations[i].name).join(', ') : '',
        s === o.give && tg ? tg + ' tropas' : '',
        s === o.get && tr ? tr + ' tropas' : '',
        ...TRADE_RES.filter((k) => s.x[k]).map((k) => s.x[k] + ' de ' + TRADE_RES_NAME[k]),
      ]
        .filter(Boolean)
        .join(' + ') || 'nada';
    if (!quiet) this.emit([o.from, o.to], {t: 'lg', d: 1, x: '✔ Troca concluída: ' + F.name + ' deu ' + desc(o.give) + ' e recebeu ' + desc(o.get) + ' de ' + T.name});
    this.shares();
  }
  // `quem` passa a cruzar o território de `dono` (e usar os portos dele) por PASS_TIME
  darPassagem(quem, dono) {
    const a = this.lordOf(quem),
      b = this.lordOf(dono),
      e = +(this.gt + PASS_TIME).toFixed(1);
    this.passes.set(a + '>' + b, e);
    this.emit(null, {t: 'ps', a, b, e});
  }
  passList() {
    const o = [];
    for (const [k, e] of this.passes) if (e > this.gt) o.push([...k.split('>').map(Number), e]);
    return o;
  }
  // aviso de tela cheia para quem recebeu a declaração: quem vem junto contra ele e quem entrou para defender
  avisoGuerra(from, to) {
    if (!this.nations[to].human) return;
    const vivos = (f) => this.nations.filter((n) => n && n.alive && f(n.id)).map((n) => n.id);
    this.emit([to], {
      t: 'guerra',
      f: from,
      com: vivos((id) => id !== from && this.atWar(id, to)),
      meu: vivos((id) => id !== to && this.atWar(id, from)),
    });
  }
  /* ----- revoltas (branch futuro) ----- */
  // afinidade: 2 = terra natal do conquistador; 1 = fazia fronteira com a terra natal dele; 0 = longe / desembarque (maior risco)
  affOf(r, att) {
    if (r.home === att) return 2;
    for (const i of r.adj) if (this.regions[i].home === att) return 1;
    return 0;
  }
  garrison(r) {
    return Math.max(8, Math.round(this.capOf(r) * 0.5));
  }
  revStep(r, dt) {
    if (this.settings.revolts === false || this.settings.botsOnly) return; // modo só bots (teste de desfecho) não tem revoltas
    if (r.rebel) {
      r.rebT += dt;
      if (r.rarm > 0) {
        // impasse: as tropas suas ainda no setor lutam contra os rebeldes (Lanchester; rebeldes jogam em casa: x1,25)
        if (r.rarm < 30) {
          r.acc += (dt * r.pf) / 9;
          if (r.acc >= 1) {
            r.acc -= 1;
            r.rarm += 1;
          }
        }
        const A = r.armies,
          Rb = r.rarm,
          k = REV.fk * dt;
        r.armies = Math.max(0, A - 1.25 * k * Rb);
        r.rarm = Math.max(0, Rb - k * A * (1 - 0.3 * durK(r, 'fort')));
        if (r.rarm < 0.5) this.quell(r);
        else if (r.armies < 1) {
          r.armies = Math.max(1, Math.round(r.rarm));
          r.rarm = 0;
          this.emit([r.nat], {t: 'lg', x: `🔥 Suas tropas em ${rn(r)} foram derrotadas pelos rebeldes`});
        }
      } else if (r.armies < 30) {
        r.acc += (dt * r.pf) / 9;
        if (r.acc >= 1) {
          r.acc -= 1;
          r.armies += 1;
        }
      }
      if (r.rebel && r.rebT >= REV.indep) this.independence(r);
      return;
    }
    if (r.calm > 0) r.calm = Math.max(0, r.calm - dt);
    r.cAge += dt;
    const n = this.nations[r.nat];
    if (r.aff >= 2 || !n || !n.alive) return;
    if (r.cAge >= REV.assim) {
      if (r.rev > 0) r.rev = Math.max(0, r.rev - dt / 600);
      return;
    } // com o tempo o setor se assimila e a agitação cai
    let rate = REV.rate[r.aff] * r.temper * Math.max(0, 1 - r.cAge / REV.assim);
    {
      const gq = this.garrison(r);
      rate *= r.armies >= gq * 8 ? REV.garr8 : r.armies >= gq * 3 ? REV.garr3 : r.armies >= gq ? REV.garr : r.armies >= this.garrison(r) / 2 ? REV.garrHalf : 1;
    } // guarnição
    if (r.fort) rate *= 1 - (1 - REV.fort) * durK(r, 'fort');
    if (r.prev && r.prev !== r.nat && this.nations[r.prev] && (this.allied(r.nat, r.prev) || this.friendly(r.nat, r.prev))) rate *= REV.ally; // aliança/trégua com a nação de origem
    {
      let dm = 1e9;
      for (const c of n.secs) if (c.cap) dm = Math.min(dm, Math.hypot(wdx(r.cx, c.cx), r.cy - c.cy));
      rate *= dm <= REV.cap[0] ? REV.cap[1] : dm <= REV.cap[2] ? REV.cap[3] : 1;
    } // perto da capital
    if (r.calm > 0) rate = 0;
    r.rev = Math.min(1.2, r.rev + rate * dt);
    if (r.rev >= REV.warn && !r.warned) {
      r.warned = 1;
      this.emit([r.nat], {t: 'lg', x: `⚠ Agitação em ${rn(r)}: o povo não aceita o domínio de ${n.name}. Reforce a guarnição, construa fortaleza ou pacifique (ouro).`});
    } else if (r.rev < REV.warn - 0.15) r.warned = 0;
    if (r.rev >= 1) this.startRevolt(r);
  }
  startRevolt(r) {
    const n = this.nations[r.nat];
    r.rebel = true;
    r.rebT = 0;
    r.rev = 1;
    r.rarm = Math.max(REV.rebArmy, Math.ceil(r.armies * REV.reb));
    r.armies = Math.max(1, Math.floor(r.armies));
    r.acc = 0;
    r.sg = null;
    for (const x of this.battles) if (x.to === r.id && x.nat === r.nat && x.rg) this.btlTroca(x, r);
    this.battles = this.battles.filter((x) => !(x.to === r.id && x.nat === r.nat));
    this.rvs.rev++;
    this.emit([r.nat], {
      t: 'lg',
      x: `🔥 REVOLTA em ${rn(r)}! O setor se rebelou contra ${n.name}: sem ouro, sem recrutar e sem construir (as construções ficam, mas paradas até o setor ser retomado). Suas tropas ali lutam contra os rebeldes: reforce com tropas vizinhas (ou retire-as) antes que o setor se torne independente.`,
    });
    this.emit([r.nat], {t: 'rv', r: r.id});
    if (r.prev && r.prev !== r.nat && this.nations[r.prev] && this.nations[r.prev].alive) this.emit([r.prev], {t: 'lg', x: `🔥 Revolta contra ${n.name} em ${rn(r)}`});
  }
  quell(r) {
    r.rebel = false;
    r.rarm = 0;
    r.rev = 0.4;
    r.cAge = 0;
    r.calm = 60;
    r.warned = 0;
    r.acc = 0;
    r.sg = null;
    r.occ = OCC.t;
    this.rvs.retake++;
    this.emit([r.nat], {t: 'lg', x: `✔ Revolta sufocada em ${rn(r)}`});
  }
  retake(b, r) {
    r.rebel = false;
    r.rarm = 0;
    r.rev = 0.4;
    r.cAge = 0;
    r.calm = 60;
    r.warned = 0;
    r.armies = Math.max(1, b.n);
    this.landGive(r, b);
    r.acc = 0;
    r.sg = null;
    r.occ = OCC.t;
    this.rvs.retake++;
    this.emit([r.nat], {t: 'lg', x: `✔ Revolta sufocada em ${rn(r)}`});
  }
  pickSlot(r) {
    const nb = new Set();
    for (const i of r.adj) nb.add(this.nations[this.regions[i].nat].color);
    const cand = this.nations.filter((n) => n && !n.alive && !n.secs.length && !n.human && !this.fant.has(n.id)),
      g = cand.filter((n) => this.gone.has(n.id)),
      pool = g.length ? g : cand,
      ok = pool.filter((n) => !nb.has(n.color));
    const arr = ok.length ? ok : pool;
    return arr.length ? arr[(this.rnd() * arr.length) | 0] : null;
  }
  independence(r) {
    const old = this.nations[r.nat],
      R = this.regions;
    let into = null;
    for (const i of r.adj) {
      const o = this.nations[R[i].nat];
      if (o && o.born && o.alive && o.id !== r.nat) {
        into = o;
        break;
      }
    }
    const nn = into || this.pickSlot(r);
    if (!nn) {
      r.rebT = REV.indep - 30;
      this.rvs.noslot++;
      return;
    } // sem vaga para nação nova: a revolta continua
    const prev = r.nat;
    if (!into) {
      const nm = this.newName();
      nn.name = nm;
      nn.fl = -1;
      this.emit(null, {t: 'nn', id: nn.id, name: nm});
      nn.alive = true;
      nn.born = true;
      nn.gold = 40;
      nn.rp = 0;
      nn.tech = noTech();
      nn.allies.clear();
      this.dropDeals(nn.id);
      nn.lastProp = -99;
      nn.aiT = 2 + this.rnd() * 4;
      nn.human = 0;
    }
    this.setOwner(r, nn.id);
    r.home = nn.id;
    r.aff = 2;
    r.rev = 0;
    r.cAge = 0;
    r.rebT = 0;
    r.rebel = false;
    r.calm = 0;
    r.armies = Math.max(10, r.armies);
    r.sg = null;
    this.refreshAI();
    if (into) this.rvs.join++;
    else this.rvs.indep++;
    this.emit(null, {t: 'lg', x: into ? `🏴 ${rn(r)} juntou-se a ${nn.name}, que se separou de ${old.name}` : `🏴 ${nn.name} declarou independência de ${old.name} (${rn(r)})!`});
    if (!into && this.nations[prev].alive && !this.friendly(nn.id, prev)) this.truce(nn.id, prev);
  }
  newName() {
    const A = [
        'Al',
        'Bor',
        'Cal',
        'Dor',
        'El',
        'Fal',
        'Gar',
        'Hel',
        'Ist',
        'Jor',
        'Kar',
        'Lum',
        'Mar',
        'Nor',
        'Ost',
        'Pel',
        'Quor',
        'Rav',
        'Sel',
        'Tor',
        'Ul',
        'Var',
        'Wen',
        'Zan',
        'Bel',
        'Cor',
        'Dun',
        'Esk',
      ],
      B = ['a', 'e', 'o', 'an', 'el', 'or', 'ar', 'il'],
      C = ['dia', 'nia', 'ria', 'vânia', 'lândia', 'mar', 'stão', 'ívia'],
      used = new Set(this.nations.filter(Boolean).map((n) => n.name));
    for (let i = 0; i < 50; i++) {
      const x = A[(this.rnd() * A.length) | 0] + B[(this.rnd() * B.length) | 0] + C[(this.rnd() * C.length) | 0];
      if (!used.has(x)) return x;
    }
    return 'Nova Terra ' + ((this.rnd() * 999) | 0);
  }
  nnList() {
    return this.nations.filter((n) => n && n.fl === -1).map((n) => [n.id, n.name]);
  } // países novos (independência): nome gerado e bandeira nova
  pacify(nid, rid) {
    const r = this.regions[rid],
      n = this.nations[nid];
    if (!r || !n || r.nat !== nid || r.rebel || r.rev < 0.15) return false;
    const c = Math.ceil(REV.pacCost * sizeF(r));
    if (n.gold < c) return false;
    n.gold -= c;
    r.rev = Math.max(0, r.rev - REV.pacCut);
    r.calm = REV.calm;
    r.warned = 0;
    return true;
  }
  /* ----- IA ----- */
  get D() {
    return DIFF[this.settings.diff] || DIFF.med;
  } // agressividade dos bots
  // Como um jogador: a cada "decisão" o bot faz UMA única ação (um ataque, uma movimentação, uma construção, um míssil...), nunca várias ao mesmo tempo.
  // próxima pesquisa do bot: a mais útil para ele por ponto gasto; se ainda não dá para pagar, guarda os pontos
  aiTech(n) {
    const P = this.pz(n),
      w = {
        i: 3,
        b: 2 * P.agg,
        d: 2.4 / P.agg,
        l: 1,
        f: 1.6,
        m: n.secs.some((x) => x.silo) ? 3 : 0.9,
        r: 0.8,
        a: n.secs.some((x) => x.aa) ? 1.6 : n.secs.length >= 2 * AA_SECS ? 2.6 : 1,
      }; // país grande pesquisa antiaéreo cedo
    let best = null,
      bs = 0;
    for (const k of TECH_KEYS) {
      const l = this.tl(n, k);
      if (l >= 3 || this.ban.has('tech') || this.ban.has('tech:' + k)) continue;
      const s = w[k] / TECH[k].cost[l];
      if (s > bs) {
        bs = s;
        best = k;
      }
    }
    return best;
  }
  aiAct(n) {
    const D = this.D,
      R = this.regions,
      secs = n.secs,
      P = this.pz(n);
    if (!secs.length) return;
    const war = this.rnd() < D.atk,
      civ = this.rnd() < D.civ;
    this.aiWar(n, war);
    if (civ && this.navyAI(n)) return;
    if (war && this.aiLand(n)) return;
    if (secs.some((x) => x.rebel || x.rev >= 0.4) && this.rnd() < 0.9) {
      // reage a revoltas: retoma rebeldes, pacifica e reforça a guarnição
      for (const x of secs)
        if (x.rebel) {
          const xr = x.rarm > 0 ? x.rarm : x.armies,
            a = x.adj
              .map((i) => R[i])
              .filter((y) => y.nat === n.id && !y.rebel && y.armies >= xr * 1.1 + 2)
              .sort((p, q) => q.armies - p.armies)[0];
          if (a && this.sendTroops(a, x, 0.8)) return;
        }
      const w = secs.filter((x) => !x.rebel && x.rev >= 0.4).sort((p, q) => q.rev - p.rev)[0];
      if (w) {
        if (this.pacify(n.id, w.id)) return;
        if (w.armies < this.garrison(w) && this.recruit(w)) return;
      }
    }
    if (war && this.ct && n.ctGoal >= 0 && this.gt >= CONT.ai.after && this.rnd() < D.camp && this.aiCont(n)) return;
    const attack = () => {
      const paz = this.pazCom(n.id),
        c = [],
        lead = this.settings.botsOnly && n.id === this.leadId && n.share > 0.6;
      for (const a of secs) {
        if (a.armies < 5) continue;
        for (const id of reach(R, a)) {
          const d = R[id];
          if (paz(d.nat)) continue;
          const sendN = Math.floor((a.armies - 1) * D.ratio),
            diff = sendN - this.pesoDef(d) * this.techEdge(n.id, d);
          if (diff >= D.minDiff / P.agg || (d.armies <= 2 && sendN >= 3) || (lead && sendN >= Math.ceil(d.armies * 0.35) + 4)) {
            const T = this.nations[d.nat],
              fin = T && T.secs.length <= 3 ? 6 : 0,
              prey = T && T.cells > 0 ? Math.max(0, Math.min(3, n.cells / T.cells - 1)) * 1.5 : 0; // incentivo: acabar com nações fracas e dominar vizinhas menores
            const land = a.adj.includes(d.id),
              own = d.adj.reduce((k, i) => k + (R[i].nat === n.id ? 1 : 0), 0); // bots compactos: preferem alvos encostados em vários setores seus e evitam o mar quando há alvo por terra
            c.push([
              diff + this.rnd() * 5 + (d.cap ? 3 : 0) + this.contW(n.id, d) + (fin + prey) * D.dom * P.exp + Math.min(3, own) * 2 - (land ? 0 : 4) + this.evBot(d),
              a,
              d,
              land,
            ]);
          }
        }
      }
      const hasLand = c.some((x) => x[3]),
        cc = hasLand && this.rnd() > 0.08 ? c.filter((x) => x[3]) : c;
      cc.sort((x, y) => y[0] - x[0]);
      for (const [, a, d] of cc) if (this.sendTroops(a, d, D.ratio)) return true;
      return false;
    };
    const reinforce = () => {
      const dist = new Map(),
        q = [];
      for (const a of secs)
        if (a.adj.some((i) => !this.peace(R[i].nat, n.id))) {
          dist.set(a.id, 0);
          q.push(a);
        }
      for (let k = 0; k < q.length; k++)
        for (const i of q[k].adj) {
          const t = R[i];
          if (t.nat === n.id && !dist.has(t.id)) {
            dist.set(t.id, dist.get(q[k].id) + 1);
            q.push(t);
          }
        }
      for (const a of secs) {
        const d0 = dist.get(a.id);
        if (!d0 || a.armies < 8) continue;
        const t = a.adj.map((i) => R[i]).find((m) => m.nat === n.id && dist.get(m.id) < d0);
        if (t && this.sendTroops(a, t, 0.8)) return true;
      }
      return false;
    };
    const builds = () => {
      if (this.gt < 180) return false;
      const bord = secs.filter((a) => a.adj.some((i) => !this.bloco(R[i].nat, n.id)));
      if (n.gold >= COST.fort && this.rnd() < 0.95) {
        const c = bord.filter((a) => !a.fort).sort((x, y) => y.armies - x.armies)[0];
        if (c && this.build(c, 'fort')) return true;
      }
      if (n.gold >= COST.port && this.rnd() < 0.4) {
        const c = secs.filter((a) => a.coastal && !a.port)[0];
        if (c && this.build(c, 'port')) return true;
      }
      if (n.gold >= COST.rail + 60 && this.rnd() < 0.3) {
        const c = secs.filter((a) => !a.rail && a.adj.some((i) => R[i].nat === n.id && R[i].rail))[0] || secs.filter((a) => !a.rail)[0];
        if (c && this.build(c, 'rail')) return true;
      }
      return false;
    };
    const econ = () => {
      if (this.gt < 150) return false;
      if (n.rp >= 60 && this.rnd() < 0.5) {
        const k = this.aiTech(n);
        if (k && this.buyTech(n.id, k)) return true;
      }
      const dm = secs.filter((x) => x.dam > 0.15 || avarias(x).length).sort((x, y) => this.reconCost(y) - this.reconCost(x))[0];
      if (dm && this.reconstruct(dm)) return true;
      if (n.gold >= COST.radar + 60 && this.tl(n, 'r') > 0 && !secs.some((x) => x.radar)) {
        const c = secs.filter((x) => x.adj.some((i) => R[i].nat !== n.id)).sort((x, y) => y.armies - x.armies)[0];
        if (c && this.build(c, 'radar')) return true;
      }
      if (n.gold >= COST.fab + 90 && secs.length >= 4 && !secs.some((x) => x.fab) && this.rnd() < 0.5) {
        const c = secs.filter((x) => !x.adj.some((i) => R[i].nat !== n.id)).sort((x, y) => y.pop - x.pop)[0] || secs[0];
        if (c && this.build(c, 'fab')) return true;
      }
      if (n.gold >= COST.uni + 90 && secs.length >= 4 && this.uniK(n) < 2 && this.rnd() < 0.35) {
        const c = secs.filter((x) => !x.uni && !x.fab && !x.adj.some((i) => R[i].nat !== n.id)).sort((x, y) => y.pop - x.pop)[0];
        if (c && this.build(c, 'uni')) return true;
      }
      if (this.pactCount(n.id) < PACT.max && this.rnd() < 0.15) {
        const nb = new Set();
        for (const a of secs)
          for (const i of a.adj) {
            const t = R[i].nat;
            if (t !== n.id && this.nations[t].alive && !this.hasPact(n.id, t)) nb.add(t);
          }
        const arr = [...nb];
        if (arr.length) {
          this.dip('pact', n.id, arr[(this.rnd() * arr.length) | 0]);
          return true;
        }
      }
      return false;
    };
    const diplo = () => {
      if (this.settings.botsOnly || n.lord || this.rnd() > 0.1 || this.socios(n.id).length >= BOT_ALLIES) return false;
      const nbr = new Set();
      for (const a of secs)
        for (const i of a.adj) {
          const t = R[i].nat;
          if (t !== n.id && !this.allied(t, n.id) && this.nations[t].alive && !this.nations[t].lord) nbr.add(t);
        }
      const arr = [...nbr].filter((t) => this.nations[t].cells >= n.cells * 0.6);
      if (!arr.length) return false;
      this.propose(n.id, arr[(this.rnd() * arr.length) | 0]);
      return true;
    };
    const acts = civ ? [reinforce, builds, diplo, econ, () => this.aiGestao(n), () => this.rnd() < (this.settings.botsOnly ? 0.5 : 0.6) && this.aiRecruit(n)] : [];
    if (war)
      acts.push(
        () => this.aiMissile(n),
        () => this.aiAir(n),
        () => this.rnd() < 0.15 && this.aiPara(n),
      );
    const sea = this.settings.warRule && this.gt >= WAR_GRACE && this.seaWar(n); // só tem inimigos do outro lado do mar: desembarcar vira prioridade
    if (!this.settings.botsOnly && war) acts.push(() => this.rnd() < (sea ? 0.5 : 0.12 * P.amph) && this.aiAmphibious(n)); // jogo normal: bots também tentam desembarques (menos que no modo só bots)
    if (this.settings.botsOnly) {
      acts.push(
        () => this.rnd() < Math.min(1, (n.share > 0.5 ? 1 : 0.5) * P.amph) && this.aiAmphibious(n),
        () => {
          if (n.gold < COST.port || secs.some((x) => x.port)) return false;
          const c = secs.find((x) => x.coastal);
          return !!(c && this.build(c, 'port'));
        },
      );
    } // modo só bots: faz tudo que um jogador faz (construir, pesquisar, recrutar, mísseis, aviões, desembarque)
    // ataque tem prioridade na maioria das vezes; o resto vem em ordem aleatória. Para na primeira ação que der certo.
    const rest = acts.sort(() => this.rnd() - 0.5),
      order = !war ? rest : this.rnd() < (this.settings.botsOnly ? 1 : 0.6) ? [attack, ...rest] : [...rest.slice(0, 2), attack, ...rest.slice(2)];
    for (const f of order) if (f()) return;
  }
  // campanha no continente-alvo: recruta em lote (gasta o ouro parado) até ter força para o alvo mais fácil e ataca;
  // sem alvo por terra, desembarca a partir do porto mais próximo
  aiCont(n) {
    const R = this.regions,
      D = this.D,
      todo = this.ctReq[n.ctGoal].map((id) => R[id]).filter((d) => d.nat !== n.id && !this.peace(d.nat, n.id));
    if (!todo.length) return false;
    const need = (d) => Math.ceil(((this.pesoDef(d) * this.techEdge(n.id, d) + 4) * CONT.ai.margin) / D.ratio) + 1;
    let from = null,
      to = null,
      bs = Infinity;
    for (const d of todo)
      for (const i of d.adj) {
        const a = R[i];
        if (a.nat !== n.id || a.rebel) continue;
        const miss = need(d) - a.armies;
        if (miss < bs) {
          bs = miss;
          from = a;
          to = d;
        }
      }
    if (!from) {
      const coast = todo.filter((d) => d.coastal),
        own = n.secs.filter((a) => a.coastal && !a.rebel),
        ports = own.filter((a) => a.port);
      for (const d of coast)
        for (const a of ports) {
          const dist = Math.hypot(wdx(a.cx, d.cx), a.cy - d.cy) - a.armies / 100;
          if (dist < bs && linkOk(R, a, d)) {
            bs = dist;
            from = a;
            to = d;
          }
        }
      if (!from) {
        // nenhum porto alcança: constrói um no litoral mais próximo do alvo
        const near = (a) => Math.min(...coast.map((d) => Math.hypot(wdx(a.cx, d.cx), a.cy - d.cy))),
          a = coast.length && n.gold >= COST.port ? own.filter((x) => !x.port && coast.some((d) => seaAccess(R, x, d))).sort((x, y) => near(x) - near(y))[0] : null;
        return !!(a && this.build(a, 'port'));
      }
    }
    const want = need(to);
    if (from.armies >= want) return this.sendTroops(from, to, D.ratio);
    const amt = RECRUIT.opts.find((v) => v >= want - from.armies) || RECRUIT.opts[RECRUIT.opts.length - 1];
    return this.recruit(from, amt);
  }
  // em guerra, mas sem nenhum inimigo encostado por terra
  seaWar(n) {
    const f = new Set(this.foes(n.id));
    return f.size > 0 && !n.secs.some((s) => s.adj.some((i) => f.has(this.regions[i].nat)));
  }
  aiAir(n) {
    if (this.gt < 300 || this.rnd() > 0.5 * this.D.mis) return false;
    const R = this.regions;
    if (n.gold >= COST.air + 80 && !n.secs.some((s) => s.air)) {
      const c = n.secs.filter((s) => s.adj.some((i) => R[i].nat !== n.id)).sort((x, y) => y.armies - x.armies)[0];
      if (c && this.build(c, 'air')) return true;
    }
    const paz = this.pazCom(n.id);
    let alvos = null;
    for (const a of n.secs) {
      if (!a.air || (a.acd || 0) > this.gt || n.gold < this.wcost(n, AIR.cost.b) + 50) continue;
      let best = null,
        bs = 0;
      alvos ??= R.filter((d) => d.nat !== n.id && d.armies >= 8 && !paz(d.nat));
      for (const d of alvos) {
        if (Math.hypot(wdx(a.cx, d.cx), a.cy - d.cy) > AIR.R) continue;
        const sc = d.armies + (d.fab ? 40 : 0) + (d.uni ? 25 : 0);
        if (sc > bs) {
          bs = sc;
          best = d;
        }
      }
      if (best && this.launchAir(n.id, best.id, 'b')) return true;
    }
    return false;
  }
  // onde o bot põe o próximo antiaéreo: o setor descoberto que protege mais do que ainda está sem cobertura (null = já tem o bastante)
  aaSite(n) {
    if (this.ban.has('aa') || !this.tl(n, 'a')) return null;
    const own = n.secs.filter((s) => !s.rebel),
      has = own.filter(temAA);
    if (has.length >= Math.ceil(own.length / AA_SECS)) return null;
    const R = TECH.a.R[this.tl(n, 'a')],
      perto = (a, b) => Math.hypot(wdx(a.cx, b.cx), a.cy - b.cy) <= R,
      nus = own.filter((s) => !has.some((a) => perto(a, s))),
      peso = (s) => 1 + Math.min(s.armies, 60) / 20 + (s.cap ? 4 : 0) + (s.silo || s.air || s.fab || s.uni || s.port ? 2 : 0),
      passo = Math.ceil(nus.length / 60); // país enorme: testa uma amostra dos lugares
    let best = null,
      bs = 0;
    for (let i = 0; i < nus.length; i += passo) {
      let v = 0;
      for (const s of nus) if (perto(nus[i], s)) v += peso(s);
      if (v > bs) {
        bs = v;
        best = nus[i];
      }
    }
    return best;
  }
  aiMissile(n) {
    if (this.gt < 240 || this.rnd() > 0.5 * this.D.mis) return false;
    const R = this.regions;
    // o primeiro antiaéreo sai cedo; os seguintes só com ouro sobrando (o silo, mais barato que isso, vem antes)
    if (n.gold >= COST.aa + (n.secs.some((s) => temAA(s)) ? 160 : 60)) {
      const c = this.aaSite(n);
      if (c && this.build(c, 'aa')) return true;
    }
    if (n.gold >= COST.silo + 80 && n.secs.filter((s) => s.silo).length < 2) {
      const c = n.secs.filter((s) => !s.silo && s.adj.some((i) => R[i].nat !== n.id)).sort((x, y) => y.armies - x.armies)[0];
      if (c && this.build(c, 'silo')) return true;
    }
    const paz = this.pazCom(n.id),
      alc = this.missR(n);
    let alvos = null;
    for (const a of n.secs) {
      if (!this.siloReady(a) || n.gold < this.wcost(n, MISS.cost) + 40) continue;
      // alvos com algo a destruir: a lista é a mesma para todos os silos desta decisão
      if (!alvos) {
        alvos = [];
        for (const d of R) {
          if (d.nat === n.id) continue;
          const s = (d.fort ? 3 : 0) + (d.port ? 2 : 0) + (d.silo ? 4 : 0) + (d.rail ? 1 : 0) + (d.aa ? 2 : 0) + (d.fab ? 9 : 0) + (d.uni ? 6 : 0);
          if (s > 0 && !paz(d.nat)) alvos.push([s, d]);
        }
      }
      let best = null,
        bs = 0;
      for (const [s, d] of alvos) {
        if (s <= bs || Math.hypot(wdx(a.cx, d.cx), a.cy - d.cy) > alc) continue;
        if (s > bs) {
          bs = s;
          best = d;
        }
      }
      if (best && this.launchMissile(n.id, best.id)) return true;
    }
    return false;
  }
  // modo só bots: sem alcance marítimo curto, para que ilhas distantes também sejam conquistadas (100% do mundo)
  // recruta tropas nas fronteiras (uma compra por decisão) para que alguém consiga romper o impasse e dominar tudo
  aiRecruit(n) {
    const R = this.regions;
    if (n.gold < RECRUIT.n * RECRUIT.gold * 1.5) return false;
    const pool = n.secs.filter((s) => s.port || s.adj.some((i) => R[i].nat !== n.id && !this.friendly(R[i].nat, n.id))),
      fr = (pool.length ? pool : n.secs).slice().sort((x, y) => y.armies - x.armies)[0];
    if (!fr) return false;
    return this.recruit(fr);
  }
  aiPara(n) {
    const R = this.regions;
    for (const a of n.secs) {
      if (!a.air || a.rebel || a.armies < 14) continue;
      let best = null,
        bs = -1e9; // paraquedistas: alvo inimigo ao alcance que ainda seja vencível depois da perda no antiaéreo
      for (const d of R) {
        if (d.nat === n.id || this.peace(d.nat, n.id) || a.adj.includes(d.id) || Math.hypot(wdx(a.cx, d.cx), a.cy - d.cy) > PARA.R) continue;
        if ((a.armies - 1) * 0.7 * (1 - PARA.aa) <= this.pesoDef(d) * this.techEdge(n.id, d) + 2) continue;
        const sc = (d.cap ? 60 : 0) + (d.fab ? 40 : 0) + (d.uni ? 25 : 0) - d.armies;
        if (sc > bs) {
          bs = sc;
          best = d;
        }
      }
      if (best && this.sendTroops(a, best, 0.7)) return true;
    }
    return false;
  }
  aiAmphibious(n) {
    const R = this.regions;
    if (n.encN >= ENC.max && this.rnd() > 0.1) return false;
    const srcs = n.secs
      .filter((a) => a.port && a.coastal && a.armies >= 14)
      .sort((x, y) => y.armies - x.armies)
      .slice(0, 3);
    if (!srcs.length) return false;
    const paz = this.pazCom(n.id);
    for (const a of srcs) {
      const cand = [];
      for (const d of R) {
        if (!d.coastal || d.nat === n.id || paz(d.nat)) continue;
        const dist = Math.hypot(wdx(a.cx, d.cx), a.cy - d.cy);
        if (dist > 20 && (a.armies - 1) * 0.75 > this.pesoDef(d) * this.techEdge(n.id, d) + 2) cand.push([dist, d]);
      }
      cand.sort((x, y) => x[0] - y[0]);
      const best = cand.length ? cand[(this.rnd() * Math.min(3, cand.length)) | 0][1] : null;
      if (best && this.sendTroops(a, best, 0.75)) return true;
    }
    return false;
  }
  /* ----- passo ----- */
  // cerco: o grupo inteiro de setores ligados do mesmo país sofre quando não tem nenhuma saída.
  // Saída = litoral (margem de lago não conta), aeroporto, ou vizinho com quem não há guerra (terra sem dono também).
  // Sem a regra de guerra (tutorial) todos são hostis desde o início: aí só vale para um setor sozinho.
  calcCerco() {
    const R = this.regions,
      guerra = !!this.settings.warRule,
      visto = new Uint8Array(R.length);
    for (const s of R) {
      if (visto[s.id]) continue;
      visto[s.id] = 1;
      const g = [s];
      let saida = false,
        borda = false;
      for (let k = 0; k < g.length; k++) {
        const r = g[k];
        if ((r.coastal && !r.lake) || r.air) saida = true;
        for (const j of r.adj) {
          const o = R[j];
          if (o.nat === s.nat) {
            if (!visto[j]) {
              visto[j] = 1;
              g.push(o);
            }
            continue;
          }
          borda = true;
          if (!saida && ((guerra && this.nations[o.nat]?.neutral) || this.allied(o.nat, s.nat) || this.peace(o.nat, s.nat))) saida = true;
        }
      }
      const cercado = borda && !saida && (guerra || g.length === 1),
        novos = [];
      for (const r of g) {
        const c = cercado && !r.rebel;
        if (c && !r.cerco) novos.push(r);
        r.cerco = c;
      }
      if (novos.length && this.gt > 20) {
        const todo = g.length === this.nations[s.nat].secs.length && g.length > 1,
          quem = todo ? 'Seu país está CERCADO' : g.length > 1 ? `${rn(novos[0])} e mais ${g.length - 1} setor${g.length > 2 ? 'es' : ''} estão CERCADOS` : rn(s) + ' está CERCADO';
        this.emit([s.nat], {t: 'lg', x: `🪖 ${quem}: sem saída, rende metade e as tropas vão se esgotando. Faça paz com um vizinho, abra caminho ou construa um aeroporto.`});
      }
    }
  }
  stepEcon(dt) {
    if (this.cercoT === undefined || this.gt >= this.cercoT) {
      this.calcCerco();
      this.cercoT = this.gt + SIEGE.every;
    }
    if (this.encDirty && this.gt >= this.encT) {
      this.calcEnc();
      this.encT = this.gt + 1;
    }
    const mul = this.incMul();
    this.popClock();
    if (this.settings.eco) this.ecoStep(dt);
    for (const r of this.regions) {
      if (this.nations[r.nat].neutral) {
        // terra sem dono: sem tropas nem produção; só a população segue o clima
        if (r.armies) r.armies = 0;
        this.popStep(r, dt);
        continue;
      }
      const f = sizeF(r),
        cap = this.capOf(r),
        bm = this.settings.botsOnly ? 1.6 * (this.champ ? (r.nat === this.champ ? 3 : 0.15) : 0.5 + 4 * this.nations[r.nat].share) : 1; // modo só bots: quem tem mais terra produz mais (força o desfecho)
      this.revStep(r, dt);
      const pm = this.prodMul(r);
      if (r.cerco && r.armies > SIEGE.min) r.armies = Math.max(SIEGE.min, r.armies - r.armies * SIEGE.drain * dt);
      if (r.occ > 0) r.occ = Math.max(0, r.occ - dt);
      if (r.dam > 0) r.dam = Math.max(0, r.dam - (dt * DAMG.recover) / 60);
      this.popStep(r, dt);
      if (r.armies < cap) {
        r.acc +=
          ((dt * r.pf) / 6) * (1 + 0.5 * durK(r, 'rail')) * (r.cap ? 1.5 : 1) * bm * pm * this.evMul(r, 'army') * (this.nations[r.nat].ai ? this.pz(this.nations[r.nat]).eco : 1);
        if (r.acc >= 1) {
          r.acc -= 1;
          r.armies += 1;
        }
      }
      const g =
        dt *
          (0.28 * f + 0.9 * durK(r, 'port') + (r.cap ? CAP_GOLD : 0)) *
          TER[r.ter].eco *
          mul[r.nat] *
          bm *
          pm *
          this.evMul(r, 'gold') *
          (this.nations[r.nat].ai ? this.pz(this.nations[r.nat]).eco : 1) +
        dt * this.evOil(r) * pm; // petróleo: ouro fixo, que só a produção do setor (ocupação, revolta, dano) reduz
      this.nations[r.nat].gold += g;
      this.st[r.nat].gold += g;
    }
  }
  researchTick(dt) {
    for (const n of this.nations) {
      if (!n || !n.alive) continue;
      const k = this.uniK(n);
      if (k) n.rp = (n.rp || 0) + dt * UNI.rp * k;
    }
  }
  income(n) {
    const m = this.incMul()[n.id];
    let s = 0,
      oil = 0;
    for (const r of n.secs) {
      s += (0.28 * sizeF(r) + 0.9 * durK(r, 'port') + (r.cap ? CAP_GOLD : 0)) * this.prodMul(r) * TER[r.ter].eco * this.evMul(r, 'gold');
      oil += this.evOil(r) * this.prodMul(r);
    }
    return s * m + oil;
  }
  shares() {
    for (const n of this.nations)
      if (n) {
        n.share = n.cells / this.totalLand;
        const s = this.st[n.id];
        if (n.share > s.peak) s.peak = n.share;
      }
  }
  // limite de tempo (opcional da sala): vence quem tiver a maior parte do mundo (aliados não somam, mas vencem junto)
  timeWin() {
    let best = null;
    for (const n of this.nations) {
      if (!n || !n.alive || n.neutral) continue;
      if (n.lord) continue;
      const own = this.ownShare(n.id); // inclui os vassalos
      if (!best || own > best.share) best = {id: n.id, share: own};
    }
    return best && {win: [best.id, ...this.socios(best.id)], lead: best.id, pct: best.share, tempo: true};
  }
  checkWin() {
    if (this.gt < 10 || this.settings.sandbox || this.livre) return null;
    const goal = this.settings.goal / 100; // sandbox: ninguém vence
    if (this.settings.tl && this.gt >= this.rt(this.settings.tl * 60)) return this.timeWin();
    for (let id = 1; id <= this.NN; id++) {
      const n = this.nations[id];
      if (!n.alive || n.neutral || n.lord) continue;
      // cada país precisa chegar à meta sozinho (com os vassalos): a terra dos aliados não soma
      const own = this.ownShare(id);
      if (own >= goal - 1e-6) return {win: [id, ...this.socios(id)], lead: id, pct: own};
      if (this.settings.botsOnly && own >= 0.999) {
        if (this.nearId !== id) {
          this.nearId = id;
          this.nearT = this.gt;
        } else if (this.gt - this.nearT >= 600) return {win: [id, ...this.socios(id)], lead: id, pct: own};
      } // só bots: 99,9% por 10 min (restam só ilhas inalcançáveis) já vence
    }
    if (this.nearId && !(this.nations[this.nearId] && this.ownShare(this.nearId) >= 0.999)) this.nearId = 0;
    return null;
  }
  step(dt) {
    if (!this.started || this.over) return null;
    const prevGt = this.gt;
    this.gt += dt;
    this.evTick(prevGt);
    if (this.fila.length) this.filaStep();
    filaPasso(this);
    if (this.settings.botsOnly && (this.leadT = (this.leadT || 0) - dt) <= 0) {
      this.leadT = 5;
      let best = 0,
        bs = 0;
      for (const n of this.nations)
        if (n && n.alive && n.share > bs) {
          bs = n.share;
          best = n.id;
        }
      this.leadId = best;
      this.leadBonus = bs >= 0.15 ? 1 + (this.gt > 2400 ? 1 : 0) + (this.gt > 4800 ? 1 : 0) : 0;
      // campeão: quem passa de 45% fica como campeão até cair abaixo de 25%; os demais passam a render pouco (garante o desfecho)
      if (this.champ && this.nations[this.champ].share < 0.15) this.champ = 0;
      if (!this.champ && bs >= (this.gt > 3600 ? this.champTh2 || 0.08 : this.champTh || 0.28)) {
        this.champ = best;
        for (const n of this.nations) if (n && n.id !== best) n.gold = 0;
      }
    }
    for (const m of this.marches) m.t += dt;
    this.landUpkeep(dt);
    this.navyStep(dt);
    if (this.missiles.length) {
      for (const q of this.missiles) q.t += dt;
      const done = this.missiles.filter((q) => q.t >= q.dur);
      if (done.length) {
        this.missiles = this.missiles.filter((q) => q.t < q.dur);
        for (const q of done) this.missileLand(q);
      }
    }
    const arr = this.marches.filter((m) => m.t >= m.dur);
    if (arr.length) {
      this.marches = this.marches.filter((m) => m.t < m.dur);
      for (const m of arr) this.arrive(m);
    }
    for (const b of this.battles) {
      const t = this.regions[b.to],
        sp = t && t.nat !== b.nat ? Math.min(BATTLE_SPEED_MAX, Math.max(1, b.n / Math.max(1, t.armies)) * (b.n > t.armies ? 2 : 1)) : 1; // superioridade acelera o combate: velocidade = atacantes/defensores (55x55 = 1x; 60x10 = 6x)
      b.timer += dt * sp * 2; // todas as batalhas rodam em dobro da velocidade
      if (b.t0 === undefined) {
        b.t0 = this.gt - dt;
        b.s0 = Math.min(b.n, Math.max(0, t.armies));
        b.tmin = this.duracao(b, t);
      }
      while (b.timer >= ROUND && b.n > 0) {
        if (this.battleHold(b)) {
          b.timer = Math.min(b.timer, ROUND * 4); // não acumula: ao liberar, termina logo sem virar tudo num passo só
          break;
        }
        b.timer -= ROUND;
        this.resolveRound(b);
      }
      if (b.n > 0) this.battleRush(b, dt);
    }
    this.battles = this.battles.filter((b) => b.n > 0);
    // cerco longo demais (exércitos gigantes se desgastando): decide pelo lado com mais tropas, para nunca travar
    for (const r of this.regions)
      if (r.sg) {
        if (r.sg.t0 === undefined) r.sg.t0 = this.gt;
        if (this.gt - r.sg.t0 > SIEGE_MAX) this.settleSiege(r);
      }
    // sem tropas atacando o setor, o cerco acaba na hora: o defensor segura o setor inteiro (nunca fica metade de cada lado)
    for (const r of this.regions) if (r.sg && !this.battles.some((b) => b.to === r.id && b.nat === r.sg.own)) r.sg = null;
    let histEnd = 0;
    for (const [k, e] of this.allyExp)
      if (e <= this.gt) {
        const a = Math.floor(k / 1000),
          b = k % 1000;
        this.breakAlly(a, b, true);
        if (e === HIST_END || e === REAL_END)
          histEnd = e; // históricas e reais: um único aviso para todos, no fim
        else this.emit([a, b], {t: 'lg', x: 'A aliança entre ' + this.nations[a].name + ' e ' + this.nations[b].name + ' expirou'});
      }
    if (histEnd)
      this.emit(null, {
        t: 'lg',
        x:
          '🕊 As alianças ' + (histEnd === REAL_END ? 'militares do mundo atual' : 'históricas do cenário') + ' terminaram: todos os países estão livres para firmar novas alianças',
      });
    for (const [k, o] of this.trades)
      if (o.exp < this.gt) {
        this.trades.delete(k);
        const F = this.nations[o.from],
          T = this.nations[o.to];
        if (F && F.human && T) this.emit([o.from], {t: 'lg', d: 1, x: '⏳ ' + T.name + ' não respondeu: a proposta de troca expirou'});
      }
    this.pendExpire();
    this.criaveisStep();
    this.vinStep();
    this.peaceExpire();
    for (const [id, o] of this.fant)
      if (o.exp < this.gt) {
        this.fant.delete(id);
        if (!this.nations[o.by].human) this.fantoche(id, o.by); // bot: já tinha escolhido o fantoche; jogador que não respondeu fica com tudo
      }
    for (const [k, e] of this.truces)
      if (e <= this.gt) {
        this.truces.delete(k);
        const wasNap = this.naps.delete(k);
        const a = Math.floor(k / 1000),
          b = k % 1000;
        this.emit(null, {t: 'tc', a, b, v: 0});
        this.emit([a, b], {
          t: 'lg',
          x: (wasNap ? 'O tratado de não agressão entre ' : 'O tratado de paz entre ') + this.nations[a].name + ' e ' + this.nations[b].name + ' terminou',
        });
      }
    if (this.ct && (this.ctT = (this.ctT || 0) - dt) <= 0) {
      this.ctT = CONT.every;
      this.contStep();
    }
    this.econAcc += dt;
    if (this.econAcc >= 0.5) {
      const antes = this.tribSnap();
      this.stepEcon(this.econAcc);
      this.tribPay(antes);
      this.researchTick(this.econAcc);
      this.econAcc = 0;
    }
    for (const [k, e] of this.pacts)
      if (e <= this.gt) {
        this.pacts.delete(k);
        this.emit(null, {t: 'pc', a: Math.floor(k / 1000), b: k % 1000, v: 0});
      }
    for (const n of this.nations) {
      if (!n || !n.ai || !n.alive) continue;
      n.aiT -= dt;
      if (n.aiT <= 0) {
        n.aiT = (1 + this.rnd() * 1.4) * this.D.iv * this.pz(n).tempo * (this.settings.botsOnly ? 0.12 : 1);
        this.aiAct(n);
      }
    }
    this.sbTick(dt);
    this.shares();
    this.winAcc += dt;
    if (this.winAcc > 1) {
      this.winAcc = 0;
      this.vassalCheck(); // antes da vitória: um vassalo comum maior que o suserano não conta mais para ele
      const w = this.checkWin();
      if (w) {
        this.over = true;
        return w;
      }
    }
    return null;
  }
  /* ----- estado para enviar ----- */
  flags(r) {
    return (
      (r.rail ? 1 : 0) |
      (r.fort ? 2 : 0) |
      (r.port ? 4 : 0) |
      (r.silo ? 8 : 0) |
      (r.aa ? 16 : 0) |
      (r.radar ? 32 : 0) |
      (r.air ? 64 : 0) |
      (r.fab ? 128 : 0) |
      (r.uni ? 256 : 0) |
      (r.dam > 0.05 ? 512 : 0) |
      (r.dam > 0.5 ? 1024 : 0) |
      (r.occ > 0 ? 2048 : 0) |
      (r.rev >= REV.warn ? 4096 : 0) |
      (r.rev >= REV.alert ? 8192 : 0) |
      (r.rebel ? 16384 : 0) |
      (r.cerco ? 1 << 30 : 0) |
      (Math.min(1023, Math.round(r.rarm || 0)) << 20) |
      (r.rebel || !(r.rev > 0.02) ? 0 : Math.min(20, Math.max(1, Math.round(r.rev * 20))) << 15)
    );
  } // bits 15-19: agitação em passos de 5% (para mostrar a estabilidade ao dono)
  regEntry(r) {
    const fr = Math.round(this.frac(r) * 100);
    return [
      r.id,
      r.nat,
      Math.floor(r.armies),
      this.flags(r),
      r.sg ? r.sg.own : 0,
      r.sg ? fr : 0,
      r.sg ? this.battles.reduce((s, b) => (b.to === r.id && b.nat === r.sg.own ? s + b.n : s), 0) : 0,
    ];
  } // [..., dono do cerco, % cercado, tropas atacantes]
  visFor(nid) {
    const R = this.regions,
      v = new Uint8Array(R.length);
    const see = new Set([nid, ...this.nations[nid].allies, ...this.group(nid)]);
    for (const a of this.nations[this.lordOf(nid)].allies) for (const x of this.group(a)) see.add(x); // o bloco inteiro enxerga junto
    for (const id of see)
      for (const r of this.nations[id].secs) {
        v[r.id] = 1;
        for (const i of r.adj) v[i] = 1;
        if (r.radar) {
          const rr = this.radR(this.nations[id]) * durK(r, 'radar');
          for (const o of R) if (!v[o.id] && Math.hypot(wdx(r.cx, o.cx), r.cy - o.cy) <= rr) v[o.id] = 1;
        }
      } // radar: revela setores num raio
    if (this.evs.e && this.evs.e.k === 'oil') for (const i of this.evs.e.ids) v[i] = 1; // petróleo: visível mesmo com névoa
    if (this.spy) for (const s of this.spy) if (s.exp > this.gt && see.has(s.nat)) for (const i of s.ids) v[i] = 1;
    {
      // névoa: setores em combate ficam visíveis para os dois lados (quem ataca vê o alvo; quem é atacado vê de onde vêm as tropas)
      const mine = see;
      for (const b of this.battles) {
        const f = this.regions[b.from],
          t = this.regions[b.to];
        if (!f || !t) continue;
        if (mine.has(b.nat)) {
          v[t.id] = 1;
          v[f.id] = 1;
        } else if (mine.has(t.nat)) {
          v[f.id] = 1;
          v[t.id] = 1;
        }
      }
      for (const m of this.marches) {
        const f = this.regions[m.from],
          t = this.regions[m.to];
        if (!f || !t) continue;
        if (mine.has(m.nat)) v[t.id] = 1;
        else if (mine.has(t.nat)) v[f.id] = 1;
      }
    }
    return v;
  }
  entry(r, v) {
    return v && !v[r.id] ? [r.id, r.nat, -1, 0, 0, 0, 0] : this.regEntry(r);
  }
  fullRegs(v, L) {
    const out = [];
    for (const r of this.regions) {
      const e = this.entry(r, v);
      out.push(e);
      if (L) L.set(e, r.id * 7);
    }
    return out;
  }
  deltaRegs(v, L = this.last) {
    const out = [],
      oc = [];
    out.c = oc; // out = entradas completas (clientes antigos); out.c = versão compacta (clientes novos, que avisam com {t:'vis'})
    for (const r of this.regions) {
      const e = this.entry(r, v),
        o = r.id * 7;
      if (L[o + 1] !== e[1] || L[o + 2] !== e[2] || L[o + 3] !== e[3] || L[o + 4] !== e[4] || L[o + 5] !== e[5] || L[o + 6] !== e[6]) {
        // só as tropas mudaram (o caso mais comum): manda [id,tropas] em vez da entrada inteira (menos bytes por segundo)
        out.push(e);
        if (L[o + 1] === e[1] && L[o + 3] === e[3] && L[o + 4] === e[4] && L[o + 5] === e[5] && L[o + 6] === e[6] && L[o + 2] >= 0 && e[2] >= 0) oc.push([e[0], e[2]]);
        else oc.push(e);
        L.set(e, o);
      }
    }
    return out;
  }
  allyPairs() {
    const out = [];
    for (const n of this.nations) {
      if (!n) continue;
      for (const a of n.allies) if (a > n.id) out.push([n.id, a, this.allyExp.get(this.allyKey(n.id, a)) || 0]);
    }
    return out;
  }
  /* ----- persistência: serializa / restaura a partida ----- */
  dump(nBtl = 600) {
    return {
      nn: this.nnList(),
      gt: this.gt,
      rs: this.rs,
      mid: this.mid,
      tid: this.tid,
      econAcc: this.econAcc,
      winAcc: this.winAcc,
      started: this.started,
      over: this.over,
      livre: this.livre || undefined,
      ev: this.evs,
      reg: this.regions.map((r) => [
        r.nat,
        +r.armies.toFixed(2),
        +r.acc.toFixed(2),
        (this.flags(r) & 127) | (r.fab ? 128 : 0) | (r.uni ? 256 : 0),
        +(r.dam || 0).toFixed(2),
        Math.round(r.occ || 0),
        +r.pop.toFixed(5),
        r.home,
        r.aff,
        +r.rev.toFixed(3),
        Math.round(r.cAge),
        r.rebel ? 1 : 0,
        Math.round(r.rebT),
        r.prev || 0,
        +r.temper.toFixed(2),
        Math.round(r.calm),
        +(r.rarm || 0).toFixed(1),
      ]),
      gone: [...this.gone],
      pacts: [...this.pacts],
      tribs: this.tribs,
      popBase: 0,
      nat: this.nations.map((n) =>
        n
          ? [
              n.alive ? 1 : 0,
              Math.round(n.gold * 10) / 10,
              [...n.allies],
              n.human || 0,
              n.lastProp || 0,
              Math.round((n.rp || 0) * 10) / 10,
              n.tech || noTech(),
              n.born ? 1 : 0,
              n.lord || 0,
              n.vasT || 0,
              n.vk || 0,
            ]
          : 0,
      ),
      eco: this.settings.eco ? this.ecoDump() : undefined,
      allyExp: [...this.allyExp],
      allyAt: [...this.allyAt],
      truces: [...this.truces],
      newbies: [...this.newbies],
      wars: [...this.wars],
      fightAt: [...this.fightAt],
      propCd: [...this.propCd],
      naps: [...this.naps],
      aidCd: [...this.aidCd],
      ships: this.ships.map((x) => ({...x, pa: undefined, wx: undefined, wy: undefined})),
      sid: this.sid,
      marches: this.marches.map((m) => ({...m})),
      rotas: this.rotas || [],
      battles: this.battles.map((b) => ({...b})),
      st: this.st,
      ex: this.ex ? [...this.ex].map(([v, m]) => [v, [...m]]) : undefined,
      ct: this.ct ? {ct: this.ct, tr: this.regions.filter((r) => r.trT !== undefined).map((r) => [r.id, r.trT])} : undefined,
      x: this.extraDump(),
      btl: [this.btlN, this.btlCorta(nBtl)], // o site guarda só as últimas: cada valor do armazenamento tem limite de 128 KB
    };
  }
  load(d) {
    for (const [i, nm] of d.nn || []) {
      const q = this.nations[i];
      if (q) {
        q.name = nm;
        q.fl = -1;
      }
    }
    this.gt = d.gt;
    this.mid = d.mid;
    this.tid = d.tid;
    this.econAcc = d.econAcc || 0;
    this.winAcc = d.winAcc || 0;
    if (d.ev) this.evs = d.ev;
    this.started = d.started;
    this.over = d.over;
    this.livre = !!d.livre;
    for (const n of this.nations)
      if (n) {
        n.secs = [];
        n.cells = 0;
      }
    this.regions.forEach((r, i) => {
      const e = d.reg[i],
        [nat, ar, acc, fl, dam, occ, pop] = e;
      r.home = e[7] !== undefined ? e[7] : r.home;
      r.aff = e[8] !== undefined ? e[8] : 2;
      r.rev = e[9] || 0;
      r.cAge = e[10] || 0;
      r.rebel = !!e[11];
      r.rebT = e[12] || 0;
      r.prev = e[13] || 0;
      r.temper = e[14] || 1;
      r.calm = e[15] || 0;
      r.rarm = e[16] || 0;
      r.warned = 0;
      r.dam = dam || 0;
      r.occ = occ || 0;
      r.fab = !!(fl & 128);
      r.uni = !!(fl & 256);
      r.pop = pop ?? r.pop0; // 0 é valor válido: setor sem gente continua sem gente
      r.pf = pfOf(r.pop);
      r.popS = r.pop;
      r.nat = nat;
      r.armies = ar;
      r.acc = acc;
      r.rail = !!(fl & 1);
      r.fort = !!(fl & 2);
      r.port = !!(fl & 4);
      r.silo = !!(fl & 8);
      r.aa = !!(fl & 16);
      r.radar = !!(fl & 32);
      r.air = !!(fl & 64);
      r.sg = null;
      r.siege = null;
      const n = this.nations[nat];
      n.secs.push(r);
      n.cells += r.wc;
    });
    this.nations.forEach((n, i) => {
      if (!n) return;
      const s = d.nat[i];
      n.alive = !!s[0];
      n.gold = s[1];
      n.allies = new Set(s[2]);
      n.human = s[3];
      n.lastProp = s[4];
      n.rp = s[5] || 0;
      n.tech = {...noTech(), ...s[6]}; // salvos antigos só têm mísseis, radar e antiaéreo
      n.born = !!s[7];
      n.lord = s[8] || 0;
      n.vasT = s[9] || 0;
      n.vk = s[10] || 0;
      n.aiT = 2 + this.rnd() * 4;
    });
    this.gone = new Set(d.gone || []);
    this.pacts = new Map(d.pacts || []);
    this.popD = new Set();
    this.allyExp = new Map(d.allyExp);
    this.allyAt = new Map(d.allyAt || []);
    this.truces = new Map(d.truces);
    this.newbies = new Map(d.newbies || []);
    // versões antigas guardavam guerras com países já eliminados, que ocupariam para sempre as vagas dos bots
    this.wars = new Set((d.wars || []).filter((k) => this.nations[Math.floor(k / 1000)]?.alive && this.nations[k % 1000]?.alive));
    for (const n of this.nations) if (n) n.warT = d.gt || 0;
    this.fightAt = new Map(d.fightAt || [...this.wars].map((k) => [k, d.gt || 0])); // salvos antigos: conta a partir de agora
    this.propCd = new Map(d.propCd || []);
    this.naps = new Set(d.naps || []);
    this.aidCd = new Map(d.aidCd);
    this.marches = d.marches;
    this.rotas = d.rotas || [];
    this.ships = d.ships || [];
    this.sid = d.sid || 1;
    this.battles = d.battles;
    [this.btlN, this.btl] = d.btl || [0, []];
    this.st = d.st;
    this.ex = this.settings.ext ? new Map((d.ex || []).map(([v, m]) => [v, new Map(m)])) : null;
    this.contStart();
    if (this.ct && d.ct) {
      d.ct.ct.forEach((c, k) => this.ct[k] && Object.assign(this.ct[k], c));
      for (const r of this.regions) r.trT = undefined;
      for (const [id, t] of d.ct.tr || []) if (this.regions[id]) this.regions[id].trT = t;
    }
    this.pend.clear();
    this.ults.clear();
    this.trades.clear();
    this.peaces.clear();
    this.tribs = d.tribs || [];
    this.mk = [];
    this.ar = [];
    this.last.fill(-9);
    this.encDirty = true;
    if (this.settings.eco) {
      if (d.eco) this.ecoLoad(d.eco);
      else this.ecoInit();
    }
    this.refreshAI();
    this.shares();
    this.extraLoad(d.x);
    if (Number.isFinite(d.rs)) this.rs = d.rs >>> 0; // por último: o que vem acima também sorteia. Salvos antigos não têm e seguem com um sorteio novo
  }
  botList() {
    const o = [];
    for (const n of this.nations) if (n && n.alive && !n.human) o.push(n.id);
    return o;
  }
}
Object.assign(
  Game.prototype,
  ecoMethods,
  navyMethods,
  peaceMethods,
  vassalMethods,
  ultimatoMethods,
  partidaMethods,
  botMethods,
  motivoMethods,
  batalhaMethods,
  landMethods,
  obraMethods,
);
export {CAP_GOLD, sizeF};
