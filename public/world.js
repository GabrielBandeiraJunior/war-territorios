// Gerador de mundo determinístico — usado igual pelo servidor e pelo navegador.
import {NAMES, FRASTER, RREG, RNAT, RNAME, RCAP, RCN, RREG1, RNAME1, RCAP1, RREG3, RNAT3, RNAME3, RCUT3, RSPLIT3} from './data.js';
import {terrainGrid} from './terrain.js';
import {CITIES} from './cities.js';
import {SCN, NEUTRAL_KEY, REAIS, VAS_REAIS} from './scenarios.js';
import {POP_FIX, POP_SC, ARMY} from './efetivos.js';
import {SEM_MAR} from './semmar.js';
import {LAKES} from './waters.js';
// alianças históricas dos cenários: acabam sozinhas aos 10 min de partida (tempo de jogo); o .05 as distingue das alianças dos jogadores
export const HIST_END = 600.05;
// alianças militares reais do mundo atual: duram 30 min
export const REAL_END = 1800.05;
export const W = 720,
  H = 348,
  SZ = 30,
  BASE_R = 6,
  PORT_R = 24,
  FINE = 4;
// Terrenos (relevo real baked em terrain.js). def = vantagem do defensor (desempate nos dados), mv = velocidade das marchas, eco = produção de ouro.
// Deserto só penaliza a economia. Valores "sutis": o terreno ajuda mas não decide batalhas.
export const TER = [
  {id: 0, n: 'Planície', ic: '🌾', def: 1, mv: 1, eco: 1},
  {id: 1, n: 'Floresta', ic: '🌲', def: 1.1, mv: 0.85, eco: 0.9},
  {id: 2, n: 'Montanha', ic: '⛰', def: 1.25, mv: 0.65, eco: 0.8},
  {id: 3, n: 'Deserto', ic: '🏜', def: 1, mv: 1, eco: 0.7},
  {id: 4, n: 'Tundra', ic: '❄', def: 1.1, mv: 0.75, eco: 0.8},
];
export function rng(s) {
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function vn(x, y, s) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    fx = x - ix,
    fy = y - iy,
    u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, s),
    b = hash(ix + 1, iy, s),
    c = hash(ix, iy + 1, s),
    d = hash(ix + 1, iy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, y, s) => vn(x, y, s) * 0.55 + vn(x * 2, y * 2, s + 7) * 0.3 + vn(x * 4, y * 4, s + 13) * 0.15;
const hueOf = (id) => (id * 137.508) % 360;
const natColor = (id) => `hsl(${hueOf(id).toFixed(0)},${58 + ((id * 7) % 3) * 7}%,${44 + ((id * 5) % 3) * 4}%)`;
class Heap {
  constructor() {
    this.k = [];
    this.v = [];
  }
  push(key, val) {
    const k = this.k,
      v = this.v;
    let i = k.length;
    k.push(key);
    v.push(val);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (k[p] <= key) break;
      k[i] = k[p];
      v[i] = v[p];
      i = p;
    }
    k[i] = key;
    v[i] = val;
  }
  pop() {
    const k = this.k,
      v = this.v,
      rk = k[0],
      rv = v[0],
      lk = k.pop(),
      lv = v.pop(),
      n = k.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && k[c + 1] < k[c]) c++;
        if (k[c] >= lk) break;
        k[i] = k[c];
        v[i] = v[c];
        i = c;
      }
      k[i] = lk;
      v[i] = lv;
    }
    return [rk, rv];
  }
  get size() {
    return this.k.length;
  }
}
function kmeansSeeds(cells, k, R) {
  const n = cells.length;
  const px = new Float32Array(n),
    py = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    px[i] = cells[i] % W;
    py[i] = (cells[i] / W) | 0;
  }
  let mx = 0,
    my = 0;
  for (let i = 0; i < n; i++) {
    mx += px[i];
    my += py[i];
  }
  mx /= n;
  my /= n;
  const snap = (x, y) => {
    let b = 0,
      bd = 1e9;
    for (let i = 0; i < n; i++) {
      const dx = px[i] - x,
        dy = py[i] - y,
        d = dx * dx + dy * dy;
      if (d < bd) {
        bd = d;
        b = i;
      }
    }
    return cells[b];
  };
  if (k <= 1) return [snap(mx, my)];
  const sx = [],
    sy = [],
    d2 = new Float32Array(n).fill(1e9);
  const f = (R() * n) | 0;
  sx.push(px[f]);
  sy.push(py[f]);
  while (sx.length < k) {
    const lx = sx[sx.length - 1],
      ly = sy[sy.length - 1];
    let tot = 0;
    for (let i = 0; i < n; i++) {
      const dx = px[i] - lx,
        dy = py[i] - ly,
        d = dx * dx + dy * dy;
      if (d < d2[i]) d2[i] = d;
      tot += d2[i];
    }
    let r = R() * tot,
      j = 0;
    for (; j < n - 1; j++) {
      r -= d2[j];
      if (r <= 0) break;
    }
    sx.push(px[j]);
    sy.push(py[j]);
  }
  for (let it = 0; it < 4; it++) {
    const ax = new Float32Array(k),
      ay = new Float32Array(k),
      ac = new Int32Array(k);
    for (let i = 0; i < n; i++) {
      let b = 0,
        bd = 1e9;
      for (let s = 0; s < k; s++) {
        const dx = px[i] - sx[s],
          dy = py[i] - sy[s],
          d = dx * dx + dy * dy;
        if (d < bd) {
          bd = d;
          b = s;
        }
      }
      ax[b] += px[i];
      ay[b] += py[i];
      ac[b]++;
    }
    for (let s = 0; s < k; s++)
      if (ac[s]) {
        sx[s] = ax[s] / ac[s];
        sy[s] = ay[s] / ac[s];
      }
  }
  const out = new Set();
  for (let s = 0; s < k; s++) out.add(snap(sx[s], sy[s]));
  return [...out];
}
const b64 = (s) => {
  const b = atob(s),
    a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a;
};
// Setores = províncias/estados reais (junção dos muito pequenos, divisão dos gigantes), pré-calculados em grade de 0,5°.
let RAW = null,
  BREG = null,
  BNAT = null;
const BREGS = {};
function decRegs(s) {
  const a = b64(s),
    B = new Int16Array(W * H);
  let p = 0;
  for (let i = 0; i < a.length; i += 3) {
    const v = ((a[i] << 8) | a[i + 1]) - 1,
      l = a[i + 2];
    for (let k = 0; k < l; k++) B[p++] = v;
  }
  return B;
}
function decodeBaked() {
  BREGS[2] = BREG = decRegs(RREG);
  BNAT = b64(RNAT);
  RAW = new Uint16Array(W * H);
  for (let i = 0; i < W * H; i++) RAW[i] = BREG[i] >= 0 ? BNAT[BREG[i]] : 0;
} // a camada de nações é a mesma nos dois layouts
let MERGE = null,
  MERGE0 = null;
// Mundo atual (layout novo, sem cenário): cada país é uma nação própria, sem fusões. Salas antigas (wl 1) e cenários históricos mantêm as fusões (as regras dos cenários foram escritas em cima delas).
const mergeFor = (wl, sc) => {
  if (wl === 1 || (sc && SCN[sc])) return MERGE;
  if (!MERGE0) MERGE0 = {map: new Uint16Array(NAMES.length + 1).map((_, i) => i), names: new Map(), flag: new Map()};
  return MERGE0;
};
/* Países em raster fino (FINE× a grade do jogo), já com as fusões de nações pequenas aplicadas. */
/* Lagos grandes viram água de verdade (layout 4): máscara por varredura dos polígonos de waters.js (1/4 de grau por unidade). */
export const BIG_LAKE = 24; // área mínima (unidades² de 1/4°): ~6 células de 0,5°; menores ficam só como desenho
// Antártica dividida entre os países que reivindicam (layout 4, sem cenário): faixas de longitude simplificadas (Tratado Antártico).
// O trecho sem reivindicação (Terra de Marie Byrd, que os EUA reservam o direito de reivindicar) fica com os Estados Unidos.
const ANT_CLAIMS = [
  [-180, -150, 'Nova Zelândia'],
  [-150, -90, 'Estados Unidos'],
  [-90, -62, 'Chile'],
  [-62, -52, 'Argentina'],
  [-52, -20, 'Reino Unido'],
  [-20, 45, 'Noruega'],
  [45, 136, 'Austrália'],
  [136, 142, 'França'],
  [142, 160, 'Austrália'],
  [160, 181, 'Nova Zelândia'],
];
const antClaimIds = () => ANT_CLAIMS.map(([a, b, n]) => [a, b, NAMES.indexOf(n) + 1]);
const antOwner = (ids, lon) => {
  for (const [a, b, id] of ids) if (lon >= a && lon < b) return id;
  return 0;
};
const LKMASK = new Map();
export function lakeMask(NX, NY) {
  const key = NX + 'x' + NY;
  if (LKMASK.has(key)) return LKMASK.get(key);
  const m = new Uint8Array(NX * NY),
    sx = 1440 / NX, // x: 360° × 4 unidades; y: 174° × 4 = 696
    sy = 696 / NY;
  for (const a of LAKES) {
    let ar = 0,
      y0 = 1e9,
      y1 = -1e9;
    const n = a.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      ar += a[2 * i] * a[2 * j + 1] - a[2 * j] * a[2 * i + 1];
      y0 = Math.min(y0, a[2 * i + 1]);
      y1 = Math.max(y1, a[2 * i + 1]);
    }
    if (Math.abs(ar) / 2 < BIG_LAKE) continue;
    for (let v = Math.max(0, Math.floor(y0 / sy - 0.5)); v <= Math.min(NY - 1, Math.ceil(y1 / sy)); v++) {
      const yy = (v + 0.5) * sy,
        xs = [];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n,
          ya = a[2 * i + 1],
          yb = a[2 * j + 1];
        if (ya > yy !== yb > yy) xs.push(a[2 * i] + ((yy - ya) / (yb - ya)) * (a[2 * j] - a[2 * i]));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let u = Math.max(0, Math.ceil(xs[k] / sx - 0.5)); u <= Math.min(NX - 1, Math.floor(xs[k + 1] / sx - 0.5)); u++) m[v * NX + u] = 1;
    }
  }
  LKMASK.set(key, m);
  return m;
}
export function fineNations(wl = 2, sc = '') {
  if (!RAW) decodeBaked();
  if (!MERGE) MERGE = mergePlan(RAW);
  const MG = mergeFor(wl, sc);
  const a = b64(FRASTER),
    out = new Uint16Array(W * FINE * H * FINE);
  let p = 0;
  const LK = wl === 4 ? lakeMask(W * FINE, H * FINE) : null;
  for (let i = 0; i < a.length; i += 2) {
    const id = MG.map[a[i]],
      l = a[i + 1];
    for (let k = 0; k < l; k++) out[p++] = id;
  }
  if (LK) for (let i = 0; i < out.length; i++) if (LK[i]) out[i] = 0;
  if (wl >= 3) {
    // faixa do Saara Ocidental até o Atlântico (SAIDA_MAR): o contorno real a desenha como Marrocos
    const mar = MG.map[NAMES.indexOf('Marrocos') + 1],
      saa = MG.map[NAMES.indexOf('Saara Ocidental') + 1];
    for (let v = 124 * FINE; v < 125 * FINE; v++) for (let u = 326 * FINE; u < 331 * FINE; u++) if (out[v * W * FINE + u] === mar) out[v * W * FINE + u] = saa;
  }
  if (wl === 4 && !sc) {
    const ai = NAMES.indexOf('Antártica') + 1,
      ids = antClaimIds(),
      FWf = W * FINE;
    for (let i = 0; i < out.length; i++) if (out[i] === ai) out[i] = antOwner(ids, ((i % FWf) + 0.5) / (FINE * 2) - 180) || ai;
  }
  return out;
}
/* Nações minúsculas (< MERGE_TINY células) são fundidas com vizinhas pequenas para virarem territórios jogáveis.
   Determinístico: servidor e cliente chegam ao mesmo resultado a partir do mesmo raster. */
const LANDLOCKED = new Set(SEM_MAR); // sem acesso ao mar (a célula de 0,5° encosta no litoral/lago, mas o país não): lista em semmar.js
const MERGE_TINY = 25,
  MERGE_PART = 60,
  MERGE_CAP = 75;
function mergePlan(raw) {
  const NN = NAMES.length,
    cnt = new Int32Array(NN + 1),
    adj = new Map();
  for (let i = 0; i < W * H; i++) if (raw[i]) cnt[raw[i]]++;
  const add = (x, y) => {
    if (!x || !y || x === y) return;
    const k = Math.min(x, y) * 1000 + Math.max(x, y);
    adj.set(k, (adj.get(k) || 0) + 1);
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (x < W - 1) add(raw[i], raw[i + 1]);
      if (y < H - 1) add(raw[i], raw[i + W]);
    }
  const grp = new Int32Array(NN + 1).map((_, i) => i),
    size = new Int32Array(cnt),
    mem = new Map();
  for (let i = 1; i <= NN; i++) if (cnt[i]) mem.set(i, [i]);
  const find = (x) => (grp[x] === x ? x : (grp[x] = find(grp[x])));
  for (;;) {
    let best = null;
    for (const g of [...mem.keys()].sort((x, y) => size[x] - size[y])) {
      if (size[g] >= MERGE_TINY) break;
      const bl = new Map();
      for (const [k, v] of adj) {
        const x = find(Math.floor(k / 1000)),
          y = find(k % 1000);
        if (x === y) continue;
        if (x === g) bl.set(y, (bl.get(y) || 0) + v);
        else if (y === g) bl.set(x, (bl.get(x) || 0) + v);
      }
      const c = [...bl].filter(([n]) => size[n] < MERGE_PART && size[n] + size[g] <= MERGE_CAP).sort((x, y) => y[1] - x[1] || size[x[0]] - size[y[0]])[0];
      if (c) {
        best = [g, c[0]];
        break;
      }
    }
    if (!best) break;
    const [g, n] = best;
    grp[g] = n;
    size[n] += size[g];
    mem.set(n, [...mem.get(n), ...mem.get(g)]);
    mem.delete(g);
  }
  const map = new Uint16Array(NN + 1).map((_, i) => i),
    names = new Map(),
    flag = new Map();
  for (const [rep, m] of mem) {
    if (m.length < 2) continue;
    const ms = [...m].sort((x, y) => cnt[y] - cnt[x]);
    for (const i of ms) map[i] = rep;
    names.set(rep, NAMES[ms[0] - 1]);
    flag.set(rep, ms[0]);
  } // o território fundido leva o nome e a bandeira do maior país (os menores deixam o nome)
  return {map, names, flag};
}
// Litoral estreito demais para a grade de 0,5°: países que têm mar na vida real e ficavam sem ele.
// [x, y, x de origem, y de origem]: a célula passa ao setor da célula de origem; sem origem, vira água.
// Roda depois de numerar os setores, então nenhum id muda (partidas em andamento e salvas continuam valendo).
const SAIDA_MAR = [
  [326, 140, 329, 140], // Gâmbia: as margens do rio até o Atlântico
  [327, 140, 329, 140],
  [328, 140, 329, 140],
  [387, 76, 388, 76], // Eslovênia: Koper
  [387, 77, 388, 76],
  [428, 105, 430, 104], // Palestina: Gaza
  [326, 124, 331, 124], // Saara Ocidental: faixa do sul até o Atlântico
  [327, 124, 331, 124],
  [328, 124, 331, 124],
  [329, 124, 331, 124],
  [330, 124, 331, 124],
  [429, 109], // golfo de Aqaba
  [429, 110],
  [429, 111],
  [430, 109, 430, 108], // Jordânia: Aqaba
  [456, 108], // Iraque: canal de Khor Abdullah, ao sul de Al-Faw
];
function saidaMar(reg, LAND) {
  const n = new Map();
  for (const r of reg) if (r >= 0) n.set(r, (n.get(r) || 0) + 1);
  for (const [x, y, ox, oy] of SAIDA_MAR) {
    const i = y * W + x,
      o = ox === undefined ? -1 : oy * W + ox,
      r = reg[i];
    if (r < 0 || n.get(r) < 2 || (o >= 0 && reg[o] < 0)) continue; // cenário sem esse pedaço do mapa; nunca apaga um setor inteiro
    n.set(r, n.get(r) - 1);
    reg[i] = o < 0 ? -1 : reg[o];
    if (o >= 0) {
      n.set(reg[o], n.get(reg[o]) + 1);
      LAND[i] = LAND[o];
    }
  }
}
export function genWorld(seed, wl = 3, sc = '') {
  // wl = layout dos setores: 1 = Rússia antiga (95 setores, salas criadas antes da v1.1.0), 2 = sem a divisão por água,
  // 3 = atual (setores cortados por água viram setores separados; gerado por scripts/bake-water.mjs)
  const NN = NAMES.length;
  if (!RAW) decodeBaked();
  const LAKEWATER = wl === 4; // layout 4 = layout 3 com os lagos grandes como água de verdade
  if (wl !== 1 && wl !== 2) wl = 3;
  if (!BREGS[wl]) BREGS[wl] = decRegs(wl === 1 ? RREG1 : RREG3);
  BREG = BREGS[wl];
  BNAT = b64(wl === 3 ? RNAT3 : RNAT); // os setores novos do layout 3 entram no fim: os ids antigos não mudam
  const RN = wl === 1 ? RNAME1 : wl === 2 ? RNAME : RNAME3,
    RC = wl === 1 ? RCAP1 : RCAP;
  if (!MERGE) MERGE = mergePlan(RAW);
  const R = rng(seed),
    nz = (R() * 1000) | 0;
  const LAND = new Uint16Array(W * H),
    reg = new Int16Array(W * H).fill(-1),
    disp = new Uint16Array(W * H);
  LAND.set(RAW);
  if (LAKEWATER) {
    const lm = lakeMask(W, H);
    for (let i = 0; i < W * H; i++) if (lm[i]) LAND[i] = 0;
  }
  const ANTDIV = LAKEWATER && !sc; // layout 4 sem cenário: a Antártica é dividida entre os países
  if (wl === 3) for (let i = 0; i < W * H; i++) if (LAND[i] && BREG[i] >= 0) LAND[i] = BNAT[BREG[i]]; // exclaves que ganharam células no layout 3
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < 2 || y < 2 || x > W - 3 || y > H - 3) LAND[y * W + x] = 0;
  const MG = mergeFor(wl, sc);
  for (let i = 0; i < W * H; i++) if (LAND[i]) LAND[i] = MG.map[LAND[i]];
  if (ANTDIV) {
    const ai = NAMES.indexOf('Antártica') + 1,
      ids = antClaimIds();
    for (let i = 0; i < W * H; i++) if (LAND[i] === ai) LAND[i] = antOwner(ids, (i % W) * 0.5 - 179.75) || ai;
  }
  const N4 = (c, f) => {
    const x = c % W;
    if (x > 0) f(c - 1);
    if (x < W - 1) f(c + 1);
    if (c >= W) f(c - W);
    if (c < W * H - W) f(c + W);
  };
  const SCd = sc && SCN[sc] ? SCN[sc] : null;
  let SCP = null;
  const inBox = (c, lat, lon) => lat >= c[0] && lat <= c[1] && lon >= c[2] && lon <= c[3];
  const modName = (id) => MG.names.get(id) || NAMES[id - 1],
    idOf = new Map();
  for (let id = 1; id <= NAMES.length; id++) idOf.set(modName(id), id);
  if (SCd) {
    // cenário histórico: recorta o mapa e reatribui o dono de cada setor-base
    const nb = BNAT.length,
      cnt = new Int32Array(nb),
      sx = new Float64Array(nb),
      sy = new Float64Array(nb),
      mod = new Uint16Array(nb),
      nmAll = RN.split('|');
    for (let i = 0; i < W * H; i++) {
      const b = BREG[i];
      if (b < 0 || !LAND[i]) continue;
      cnt[b]++;
      sx[b] += (i % W) + 0.5;
      sy[b] += ((i / W) | 0) + 0.5;
      mod[b] = LAND[i];
    }
    SCP = {slot: new Int32Array(nb), mod, key: new Array(nb).fill(null)};
    for (let b = 0; b < nb; b++) {
      if (!cnt[b]) continue;
      let rule = SCd.own[modName(mod[b])];
      const lat = 84 - (sy[b] / cnt[b]) * 0.5,
        lon = (sx[b] / cnt[b]) * 0.5 - 180;
      if (SCd.world) rule = rule || modName(mod[b]); // cenário de mundo inteiro: o país que não tem regra continua sendo ele mesmo
      if (!rule) continue;
      if (SCd.crop && !SCd.crop.some((c) => inBox(c, lat, lon))) continue;
      let key = rule;
      if (Array.isArray(rule)) {
        key = rule[rule.length - 1];
        for (const r of rule.slice(0, -1))
          if (Array.isArray(r[0]) ? inBox(r[0], lat, lon) : r[0].test(nmAll[b] || '')) {
            key = r[1];
            break;
          }
      } // regra: regex do nome do setor OU caixa [lat mín, lat máx, lon mín, lon máx]
      if (SCd.neutral && SCd.neutral.includes(key)) key = NEUTRAL_KEY; // território que ainda não era de ninguém: neutro, qualquer país pode ocupar
      const d = SCd.nat[key],
        hn = (d && d.host) || key,
        sl = idOf.get(hn);
      if (!sl) throw new Error('cenário ' + sc + ': sem casa para ' + key);
      SCP.slot[b] = sl;
      SCP.key[b] = key;
    }
  }
  const secNat = [],
    secMod = [],
    secKey = [],
    remap = new Int32Array(BNAT.length).fill(-1);
  for (let i = 0; i < W * H; i++) {
    const b = BREG[i];
    if (b < 0 || !LAND[i]) continue;
    if (SCP && !SCP.slot[b]) continue;
    if (remap[b] < 0) {
      remap[b] = secNat.length;
      secNat.push(SCP ? SCP.slot[b] : LAND[i]);
      secMod.push(SCP ? SCP.mod[b] : LAND[i]);
      secKey.push(SCP ? SCP.key[b] : null);
    }
    reg[i] = remap[b];
  }
  const secName = []; // nomes dos setores extras criados pelos cortes históricos
  if (SCP && SCd.cut) {
    // cortes históricos: uma fronteira da época que passa DENTRO de um setor atual cria um setor extra (polígono [lat,lon]...)
    const inPoly = (poly, lat, lon) => {
      let c = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[i],
          b = poly[j];
        if (a[1] > lon !== b[1] > lon && lat < ((b[0] - a[0]) * (lon - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
      }
      return c;
    };
    const nmc = RN.split('|');
    for (const [country, rx, poly, key, label] of SCd.cut) {
      const d = SCd.nat[key],
        sl = idOf.get((d && d.host) || key);
      if (!sl) throw new Error('corte ' + sc + ': sem casa para ' + key);
      const box = poly.length === 4 && typeof poly[0] === 'number';
      for (let b = 0; b < remap.length; b++) {
        const rs = remap[b];
        if (rs < 0 || modName(secMod[rs]) !== country || (rx && !rx.test(nmc[b] || ''))) continue;
        const inside = [];
        let tot = 0;
        for (let i = 0; i < W * H; i++)
          if (reg[i] === rs) {
            tot++;
            const lat = 84 - ((i / W) | 0) * 0.5 - 0.25,
              lon = (i % W) * 0.5 - 180 + 0.25;
            if (box ? inBox(poly, lat, lon) : inPoly(poly, lat, lon)) inside.push(i);
          }
        if (!inside.length) continue;
        if (inside.length >= tot * 0.97) {
          secNat[rs] = sl;
          secKey[rs] = key;
          continue;
        }
        if (inside.length < tot * 0.04) continue; // fatia pequena demais para virar setor
        const ns = secNat.length;
        secNat.push(sl);
        secMod.push(secMod[rs]);
        secKey.push(key);
        secName[ns] = (nmc[b] || '') + ' (' + (label || 'fronteira') + ')';
        for (const i of inside) reg[i] = ns;
      }
    }
  }
  const splitCnt = new Map();
  if (wl !== 1)
    for (let pass = 0; pass < 10; pass++) {
      // setor desconexo (separado por água ou por terra de outro setor) vira um setor por pedaço; o maior pedaço mantém o id (e a capital)
      const comp = new Int32Array(W * H).fill(-1),
        sizes = [],
        owner = [];
      for (let i = 0; i < W * H; i++) {
        if (reg[i] < 0 || comp[i] >= 0) continue;
        const r = reg[i],
          c = sizes.length,
          q = [i];
        comp[i] = c;
        for (let h = 0; h < q.length; h++) {
          const k = q[h],
            x = k % W;
          if (x > 0 && reg[k - 1] === r && comp[k - 1] < 0) {
            comp[k - 1] = c;
            q.push(k - 1);
          }
          if (x < W - 1 && reg[k + 1] === r && comp[k + 1] < 0) {
            comp[k + 1] = c;
            q.push(k + 1);
          }
          if (k >= W && reg[k - W] === r && comp[k - W] < 0) {
            comp[k - W] = c;
            q.push(k - W);
          }
          if (k < W * H - W && reg[k + W] === r && comp[k + W] < 0) {
            comp[k + W] = c;
            q.push(k + W);
          }
        }
        sizes.push(q.length);
        owner.push(r);
      }
      const best = new Map();
      for (let c = 0; c < sizes.length; c++) {
        const b = best.get(owner[c]);
        if (b === undefined || sizes[c] > sizes[b]) best.set(owner[c], c);
      }
      if (best.size === sizes.length) break; // nenhum setor desconexo
      const votes = new Map(); // fragmento minúsculo encostado em outro setor é absorvido por ele (em vez de virar um setor de 1-5 células)
      for (let i = 0; i < W * H; i++) {
        const c = comp[i];
        if (c < 0 || best.get(owner[c]) === c || sizes[c] >= 6) continue;
        const x = i % W;
        for (const k of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i >= W ? i - W : -1, i < W * H - W ? i + W : -1]) {
          if (k < 0 || reg[k] < 0 || comp[k] === c || best.get(owner[comp[k]]) !== comp[k]) continue;
          let m = votes.get(c);
          if (!m) votes.set(c, (m = new Map()));
          m.set(reg[k], (m.get(reg[k]) || 0) + 1);
        }
      }
      const target = new Int32Array(sizes.length),
        nmb = RN.split('|'),
        bOf = new Map();
      for (let b = 0; b < remap.length; b++) if (remap[b] >= 0) bOf.set(remap[b], b);
      for (let c = 0; c < sizes.length; c++) {
        const r = owner[c];
        if (best.get(r) === c) {
          target[c] = r;
          continue;
        }
        const m = votes.get(c);
        if (m) {
          let bb = -1,
            bv = 0;
          for (const [o, v] of m)
            if (v > bv || (v === bv && o < bb)) {
              bb = o;
              bv = v;
            }
          target[c] = bb;
          continue;
        }
        const k = (splitCnt.get(r) || 1) + 1;
        splitCnt.set(r, k);
        const ns = secNat.length;
        secNat.push(secNat[r]);
        secMod.push(secMod[r]);
        secKey.push(secKey[r]);
        target[c] = ns;
        const base = secName[r] || nmb[bOf.get(r)] || '';
        secName[ns] = base ? base + ' (' + k + ')' : '';
      }
      for (let i = 0; i < W * H; i++) if (reg[i] >= 0) reg[i] = target[comp[i]];
    }
  if (wl === 3) saidaMar(reg, LAND);
  for (let i = 0; i < W * H; i++)
    if (reg[i] < 0) LAND[i] = 0;
    else if (SCP) LAND[i] = secNat[reg[i]];
  let totalLand = 0;
  for (let i = 0; i < W * H; i++) if (LAND[i]) totalLand++;
  const regions = secNat.map((nat, id) => ({
    id,
    nat,
    armies: 6,
    acc: 0,
    cells: [],
    adj: [],
    sea: [],
    box: [W, H, 0, 0],
    cx: 0,
    cy: 0,
    coastal: false,
    coast: [],
    mod: secMod[id],
    key: secKey[id],
    rail: false,
    fort: false,
    port: false,
    siege: null,
    sg: null,
    fill: null,
    line: null,
    idx: 0,
    name: '',
    cap: false,
    capName: '',
  }));
  {
    const nm = RN.split('|'),
      ca = b64(RC),
      cn = RCN.split('|');
    for (let b = 0; b < remap.length; b++) if (remap[b] >= 0) regions[remap[b]].name = nm[b] || '';
    secName.forEach((n, i) => {
      if (n && regions[i]) regions[i].name = n;
    });
    for (const g of regions) if (!g.name) g.name = (NAMES[g.nat - 1] || 'Território') + ' (ilhas)'; // setor sem nome na base
    for (let c = 1; c <= NN; c++) {
      const bi = ((ca[c * 2] << 8) | ca[c * 2 + 1]) - 1;
      if (bi >= 0 && remap[bi] >= 0) {
        const g = regions[remap[bi]];
        g.cap = true;
        g.capName = cn[c] || '';
      }
    }
  }
  if (SCd) {
    // capitais do cenário: uma por dono
    const by = new Map();
    for (const g of regions) {
      g.cap0 = g.cap;
      g.cap = false;
      (by.get(g.nat) || by.set(g.nat, []).get(g.nat)).push(g);
    }
    for (const L of by.values()) {
      const k = L[0].key,
        rx = SCd.cap && SCd.cap[k];
      let c = (rx && L.find((g) => rx.test(g.name))) || L.find((g) => g.cap0) || L[0];
      c.cap = true;
      if (!c.cap0) c.capName = '';
    }
  }
  for (let i = 0; i < W * H; i++) {
    const r = reg[i];
    if (r < 0) continue;
    const g = regions[r],
      x = i % W,
      y = (i / W) | 0;
    g.cells.push(i);
    if (x < g.box[0]) g.box[0] = x;
    if (y < g.box[1]) g.box[1] = y;
    if (x > g.box[2]) g.box[2] = x;
    if (y > g.box[3]) g.box[3] = y;
  }
  {
    // peso de terra: a Antártica (enorme em células por causa da projeção) conta como ~9,5% da terra do mundo, como na vida real
    const ai = NAMES.indexOf('Antártica') + 1;
    let other = 0,
      ant = 0;
    const isAnt = (g) => g.mod === ai || (ANTDIV && g.cells.reduce((s, c) => s + ((c / W) | 0), 0) / g.cells.length > 288); // latitude abaixo de 60°S
    for (const g of regions) {
      if (isAnt(g))
        ant += g.cells.length; // pelo país de origem do setor (nos cenários a Antártica pode ser "terra sem dono" junto de outros)
      else other += g.cells.length;
    }
    const f = ai && ant ? (0.06 * other) / 0.94 / ant : 1;
    for (const g of regions) g.wc = isAnt(g) ? g.cells.length * f : g.cells.length;
    totalLand = other + ant * f;
  }
  const adj = regions.map(() => new Set());
  const g_coast = (i) => {
    const x = i % W;
    return (x > 0 && reg[i - 1] < 0) || (x < W - 1 && reg[i + 1] < 0) || (i >= W && reg[i - W] < 0) || (i < W * H - W && reg[i + W] < 0);
  };
  for (let i = 0; i < W * H; i++) {
    const r = reg[i];
    if (r < 0) continue;
    const x = i % W;
    if (x < W - 1 && reg[i + 1] >= 0 && reg[i + 1] !== r) {
      adj[r].add(reg[i + 1]);
      adj[reg[i + 1]].add(r);
    }
    if (i < W * H - W && reg[i + W] >= 0 && reg[i + W] !== r) {
      adj[r].add(reg[i + W]);
      adj[reg[i + W]].add(r);
    }
    if (wl === 3 && i < W * H - W)
      // cantos que se encostam na diagonal também são fronteira: no desenho em pixels eles parecem vizinhos, então as tropas passam por ali
      for (const dx of [-1, 1]) {
        const b = x + dx >= 0 && x + dx < W ? reg[i + W + dx] : -1;
        if (b >= 0 && b !== r) {
          adj[r].add(b);
          adj[b].add(r);
        }
      }
    if (g_coast(i)) {
      const g = regions[r];
      if (g.coast.length < 400) g.coast.push(i);
    }
  }
  if (wl === 3) {
    // água mais estreita que uma célula não dá passagem por terra: vira estreito (travessia curta por mar, saindo de um porto)
    for (const [i, j, terra] of RCUT3) {
      // [célula, célula vizinha] onde os dois setores só se encostam na grade do jogo; terra=1: há outro setor no meio (sem travessia)
      const a = reg[i],
        b = reg[j];
      if (!(a >= 0 && b >= 0) || !adj[a].has(b)) continue;
      adj[a].delete(b);
      adj[b].delete(a);
      if (terra) continue;
      for (const [g, o, mine, other] of [
        [regions[a], b, i, j],
        [regions[b], a, j, i],
      ]) {
        (g.strait || (g.strait = [])).push({to: o, from: mine, cell: other});
        g.coast.unshift(mine);
      }
    }
    for (const group of RSPLIT3) for (const b of group) if (remap[b] >= 0) regions[remap[b]].grp = group[0]; // pedaços do mesmo setor original (o cliente usa no desenho)
  }
  const per = {};
  for (const g of regions) {
    g.adj = [...adj[g.id]].sort((a, b) => a - b);
    g.coastal = g.coast.length > 0 && !LANDLOCKED.has(NAMES[g.mod - 1]);
    if (g.coastal && !g.strait && puddleShore(reg, g)) g.coastal = false; // só encosta em água isolada entre vizinhos (furo da grade ou lago pequeno): não é litoral
    if (g.coast.length && !g.coastal && lakeShore(reg, g)) g.coastal = g.lake = true; // margem de lago: porto e travessia só dentro do próprio lago (sem navio de guerra)
    let sx = 0,
      sy = 0;
    for (const c of g.cells) {
      sx += c % W;
      sy += (c / W) | 0;
    }
    sx /= g.cells.length;
    sy /= g.cells.length;
    let bd = 1e9;
    for (const c of g.cells) {
      const dx = (c % W) - sx,
        dy = ((c / W) | 0) - sy,
        d = dx * dx + dy * dy;
      if (d < bd) {
        bd = d;
        g.cx = (c % W) + 0.5;
        g.cy = ((c / W) | 0) + 0.5;
      }
    }
    const step = Math.max(1, Math.floor(g.coast.length / 24));
    g.cs = g.coast.filter((_, i) => i % step === 0);
    if (g.strait) for (const s of g.strait) if (!g.cs.includes(s.from)) g.cs.push(s.from);
    per[g.nat] = (per[g.nat] || 0) + 1;
    g.idx = per[g.nat];
  }
  for (let a = 0; a < regions.length; a++) {
    const A = regions[a];
    if (!A.coastal) continue;
    for (let b = a + 1; b < regions.length; b++) {
      const B = regions[b];
      if (!B.coastal || A.adj.includes(b)) continue;
      if (Math.abs(wdx(A.cx, B.cx)) > 70 || Math.abs(A.cy - B.cy) > 70) continue; // o mapa dá a volta: leste e oeste se encontram (Pacífico)
      let bd = 1e9,
        ca = 0,
        cb = 0;
      for (const p of A.cs) {
        const px = p % W,
          py = (p / W) | 0;
        for (const q of B.cs) {
          const dx = wdx(px, q % W),
            dy = py - ((q / W) | 0),
            d = Math.sqrt(dx * dx + dy * dy);
          if (d < bd) {
            bd = d;
            ca = p;
            cb = q;
          }
        }
      }
      if (bd <= PORT_R) {
        A.sea.push({to: b, d: bd, cell: cb});
        B.sea.push({to: a, d: bd, cell: ca});
      }
    }
  }
  for (let i = 0; i < W * H; i++) disp[i] = reg[i] >= 0 ? regions[reg[i]].nat : 0;
  const nations = [null],
    natBox = [null];
  for (let id = 1; id <= NN; id++)
    nations.push({
      id,
      fl: MG.flag.get(id) || id,
      name: MG.names.get(id) || NAMES[id - 1],
      secs: [],
      cells: 0,
      gold: 0,
      allies: new Set(),
      alive: false,
      ai: false,
      aiT: 0,
      path: null,
      pix: null,
      cx: 0,
      cy: 0,
      share: 0,
      color: natColor(id),
      lastAlly: 0,
      human: 0,
      pl: null,
      bot: false,
    });
  for (const g of regions) {
    nations[g.nat].secs.push(g);
    nations[g.nat].cells += g.wc;
  }
  if (SCd)
    for (const [k, d] of Object.entries(SCd.nat)) {
      const sl = idOf.get(d.host || k),
        n = sl && nations[sl];
      if (!n) continue;
      n.name = d.name || k;
      if (d.fl) {
        const f = NAMES.indexOf(d.fl) + 1;
        if (f) n.fl = f;
      }
      if (k === NEUTRAL_KEY) {
        n.neutral = true; // terras sem dono: sem tropas, sem produção, sem bot; quem chegar primeiro ocupa
        for (const g of n.secs) g.cap = false;
      }
    }
  {
    // cores: coloração de grafo em espaço perceptual (Lab): países próximos recebem cores bem distintas, mesmo sem fazer fronteira
    const lab = (h, sa, l) => {
      sa /= 100;
      l /= 100;
      const k = (n) => (n + h / 30) % 12,
        a = sa * Math.min(l, 1 - l),
        f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
      const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)),
        r = lin(f(0)),
        g = lin(f(8)),
        bl = lin(f(4));
      const X = (r * 0.4124 + g * 0.3576 + bl * 0.1805) / 0.95047,
        Y = r * 0.2126 + g * 0.7152 + bl * 0.0722,
        Z = (r * 0.0193 + g * 0.1192 + bl * 0.9505) / 1.08883,
        t = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
      return [116 * t(Y) - 16, 500 * (t(X) - t(Y)), 200 * (t(Y) - t(Z))];
    };
    const PAL = [];
    for (let h = 0; h < 360; h += 15)
      for (const [sa, l] of [
        [85, 46],
        [55, 30],
        [88, 62],
        [45, 76],
        [70, 38],
      ])
        PAL.push({h, sa, l, lab: lab(h, sa, l)});
    const dE = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const nb = Array.from({length: NN + 1}, () => new Set());
    for (const g of regions)
      for (const i of g.adj) {
        const o = regions[i].nat;
        if (o !== g.nat) {
          nb[g.nat].add(o);
          nb[o].add(g.nat);
        }
      }
    const cen = Array.from({length: NN + 1}, () => [0, 0, 0]);
    for (const g of regions) {
      const c = cen[g.nat];
      c[0] += g.cx;
      c[1] += g.cy;
      c[2]++;
    }
    const prox = (x, y) => {
      if (nb[x].has(y)) return 1;
      for (const m of nb[x]) if (nb[m].has(y)) return 0.75;
      const A = cen[x],
        B = cen[y];
      if (!A[2] || !B[2]) return 0;
      const d = Math.hypot(wdx(A[0] / A[2], B[0] / B[2]), A[1] / A[2] - B[1] / B[2]);
      return Math.max(0, 0.55 * (1 - d / 220));
    };
    const order = [];
    for (let id = 1; id <= NN; id++) if (cen[id][2]) order.push(id);
    order.sort((x, y) => nb[y].size - nb[x].size || cen[y][2] - cen[x][2] || x - y);
    const col = new Array(NN + 1).fill(-1),
      use = new Array(PAL.length).fill(0),
      done = [];
    for (const id of order) {
      let best = 0,
        bs = -1e9;
      const nbc = new Set();
      for (const o of done) if (nb[id].has(o)) nbc.add(col[o]); // vizinhos diretos nunca repetem a cor
      for (let k = 0; k < PAL.length; k++) {
        if (nbc.has(k)) continue;
        let m = 1e9;
        for (const o of done) {
          const w = prox(id, o);
          if (w <= 0) continue;
          const d = dE(PAL[k].lab, PAL[col[o]].lab) / w;
          if (d < m) m = d;
        }
        const sc = Math.min(m, 400) - use[k] * 3;
        if (sc > bs) {
          bs = sc;
          best = k;
        }
      }
      col[id] = best;
      use[best]++;
      done.push(id);
      const p = PAL[best];
      nations[id].color = `hsl(${p.h},${p.sa}%,${p.l}%)`;
    }
    for (const n of nations) if (n && n.neutral) n.color = 'hsl(36,8%,52%)'; // terras sem dono: cinza-areia, fora da paleta das nações
  }
  {
    // população estimada de cada setor (milhões): população real do país distribuída por densidade (clima, latitude, litoral, capital)
    const dens = (g) => {
      const lat = 84 - g.cy * 0.5,
        lon = g.cx * 0.5 - 180,
        al = Math.abs(lat);
      let d = 1;
      if (al > 66) d *= 0.05;
      else if (al > 58) d *= 0.25;
      else if (al > 52) d *= 0.7;
      const box = (a, b, c, e, f) => {
        if (lat >= a && lat <= b && lon >= c && lon <= e) d *= f;
      };
      box(15, 30, -17, 36, 0.07);
      box(18, 31, 38, 56, 0.15);
      box(36, 46, 80, 118, 0.18);
      box(28, 36, 80, 100, 0.1);
      box(-33, -18, 120, 141, 0.07);
      box(-29, -17, 12, 26, 0.15);
      box(-28, -18, -72, -68, 0.1);
      box(37, 45, 55, 66, 0.2);
      box(-11, 5, -75, -52, 0.35);
      box(22, 36, -117, -100, 0.4);
      if (g.mod === 3) {
        if (lon > 60) d *= 0.3;
        if (lon > 105) d *= 0.45;
      }
      if (g.mod === 5 && lat > 52) d *= 0.3;
      if (g.mod === 8 && lat > -30 && lat < -12 && lon > 128 && lon < 142) d *= 0.5;
      if (g.coastal) d *= 1.35;
      if (g.cap) d *= 3;
      return d;
    };
    const P = {
      160: 0.005,
      1: 335,
      2: 5.2,
      3: 144,
      4: 68,
      5: 39,
      6: 29,
      7: 1410,
      8: 26,
      9: 19.5,
      10: 215,
      11: 0.057,
      12: 5.5,
      13: 1420,
      14: 275,
      15: 46,
      16: 19.5,
      17: 128,
      18: 60,
      19: 124,
      20: 45,
      21: 48,
      22: 6,
      23: 3.4,
      24: 36,
      25: 89,
      26: 22,
      27: 10.3,
      28: 34,
      29: 37,
      30: 46,
      31: 6.8,
      32: 235,
      33: 52,
      34: 26,
      35: 10.5,
      36: 33,
      37: 123,
      38: 18,
      39: 35,
      40: 54,
      41: 2.6,
      42: 12,
      43: 28,
      44: 10,
      45: 4.7,
      46: 115,
      47: 35,
      48: 17,
      49: 41,
      50: 38,
      51: 34,
      52: 59,
      53: 71,
      54: 85,
      55: 65,
      56: 112,
      57: 20,
      58: 224,
      59: 5.6,
      60: 5.5,
      61: 99,
      62: 6.5,
      63: 67,
      64: 18,
      65: 30,
      66: 11,
      67: 28,
      68: 2.6,
      69: 55,
      70: 44,
      71: 34,
      72: 4.6,
      73: 84,
      74: 6.8,
      75: 102,
      76: 7.5,
      77: 0.7,
      78: 10.4,
      79: 38,
      80: 0.6,
      81: 16,
      82: 9.2,
      83: 23,
      84: 7,
      85: 19,
      86: 14,
      87: 28,
      88: 4.5,
      89: 0.8,
      90: 2.4,
      91: 11,
      92: 0.38,
      93: 10,
      94: 26,
      95: 22,
      96: 30,
      97: 48,
      98: 0.29,
      99: 12,
      100: 34,
      101: 18,
      102: 52,
      103: 172,
      104: 3.4,
      105: 20,
      106: 6,
      107: 17,
      108: 6,
      109: 16,
      110: 5.9,
      111: 18,
      112: 13,
      113: 11.7,
      114: 9.6,
      115: 21,
      116: 6.5,
      117: 19,
      118: 1.9,
      119: 5.3,
      120: 5.1,
      121: 0.6,
      122: 3.7,
      123: 9.4,
      124: 10.5,
      125: 18,
      126: 14,
      127: 2.8,
      128: 4.4,
      129: 1.4,
      130: 23.5,
      131: 2.6,
      132: 4,
      134: 5.4,
      136: 8.4,
      138: 22,
      139: 22,
      140: 1.7,
      145: 0.78,
      146: 2.1,
      148: 2.3,
      150: 1.3,
      154: 25,
      157: 4.3,
    };
    for (const [nm, v] of Object.entries(POP_FIX)) if (idOf.get(nm)) P[idOf.get(nm)] = v;
    if (SCd && SCd.popf) for (const id of Object.keys(P)) P[id] *= SCd.popf; // mundo inteiro: países sem população própria usam a atual reduzida pelo fator da época
    if (SCd)
      for (const [nm, v] of Object.entries(SCd.pop)) {
        const id = idOf.get(nm);
        if (id) P[id] = v;
      }
    // parcela urbana: cidades reais (Natural Earth) dentro de cada setor; o resto é distribuído pela densidade rural estimada.
    // Nos cenários históricos as cidades pesam menos (a população era mais rural) e as maiores pesam proporcionalmente menos.
    const URB = {nap: [0.1, 0.7], ww1: [0.25, 0.8], ww2: [0.3, 0.85]}[sc] || [0.3, 0.8],
      uw = new Map();
    for (let k = 0; k < CITIES.length; k += 3) {
      const cx = Math.min(W - 1, Math.max(0, Math.floor((CITIES[k] / 10 + 180) * 2))),
        cy = Math.min(H - 1, Math.max(0, Math.floor((84 - CITIES[k + 1] / 10) * 2)));
      let id = reg[cy * W + cx];
      for (let d = 1; id < 0 && d <= 2; d++)
        // cidade litorânea cai na água: procura o setor mais próximo
        for (const [ox, oy] of [
          [d, 0],
          [-d, 0],
          [0, d],
          [0, -d],
          [d, d],
          [-d, -d],
          [d, -d],
          [-d, d],
        ]) {
          const x2 = (cx + ox + W) % W,
            y2 = cy + oy;
          if (y2 >= 0 && y2 < H && reg[y2 * W + x2] >= 0) {
            id = reg[y2 * W + x2];
            break;
          }
        }
      if (id >= 0) uw.set(id, (uw.get(id) || 0) + Math.pow(CITIES[k + 2], URB[1]));
    }
    const tot = new Map(),
      totU = new Map(),
      dd = new Map(),
      du = new Map();
    for (const g of regions) {
      const w = g.cells.length * dens(g),
        u = uw.get(g.id) || 0;
      dd.set(g, w);
      du.set(g, u);
      tot.set(g.mod, (tot.get(g.mod) || 0) + w);
      totU.set(g.mod, (totU.get(g.mod) || 0) + u);
    }
    for (const g of regions) {
      const us = totU.get(g.mod) > 0 ? URB[0] : 0, // nações sem nenhuma cidade grande: tudo rural
        share = (1 - us) * (dd.get(g) / tot.get(g.mod)) + (us ? us * (du.get(g) / totU.get(g.mod)) : 0);
      g.pop = (P[g.mod] ?? g.cells.length * 0.1) * share;
      g.pop0 = g.pop;
      g.pf = pfOf(g.pop);
    } // fator de mobilização: 1 = setor típico (~2,5 milhões)
    // cenários: a população total de cada dono (com colônias) segue a estimativa da época
    const alvo = (SCd && POP_SC[sc]) || {},
      armies = ARMY[SCd ? sc : ''];
    for (let id = 1; id <= NN; id++) {
      const n = nations[id];
      if (n.neutral || !n.secs.length) continue;
      const sum = n.secs.reduce((a, g) => a + g.pop, 0);
      if (alvo[n.name] && sum > 0)
        for (const g of n.secs) {
          g.pop *= alvo[n.name] / sum;
          g.pop0 = g.pop;
          g.pf = pfOf(g.pop);
        }
      // efetivo militar (milhares); sem dado, 0,4% da população
      n.army = armies[n.name] ?? (alvo[n.name] ?? sum) * 4;
    }
  }
  for (let id = 1; id <= NN; id++) {
    const n = nations[id];
    n.alive = n.secs.length > 0;
    let b = [W, H, 0, 0];
    for (const g of n.secs) {
      b = [Math.min(b[0], g.box[0]), Math.min(b[1], g.box[1]), Math.max(b[2], g.box[2]), Math.max(b[3], g.box[3])];
    }
    natBox.push(b);
  }
  {
    const TG = terrainGrid();
    for (const g of regions) {
      const c = [0, 0, 0, 0, 0];
      for (const i of g.cells) c[TG[i]]++;
      let b = 0;
      for (let k = 1; k < 5; k++) if (c[k] > c[b]) b = k;
      g.ter = b;
    }
  }
  contOf(regions, NAMES);
  let cs = regions.length;
  for (const g of regions) cs = (cs * 31 + g.cells.length * 7 + g.adj.length + g.nat) % 1000000007;
  regions.wg = {reg}; // grade de água (reg<0) usada nas rotas marítimas
  const blocs = [];
  const idsDe = (keys) => keys.map((k) => idOf.get((SCd && SCd.nat[k] && SCd.nat[k].host) || k)).filter((sl) => sl && nations[sl] && nations[sl].alive);
  const lista = SCd ? SCd.blocs : REAIS;
  if (lista)
    for (const [bn, keys] of lista) {
      const ids = idsDe(keys);
      if (ids.length > 1) blocs.push({n: bn, ids});
    }
  // vassalos no início da partida: [[vassalo, suserano], ...]
  const vas = [];
  for (const [l, keys] of (SCd ? SCd.vas : VAS_REAIS) || []) {
    const [lord] = idsDe([l]);
    if (lord) for (const v of idsDe(keys)) vas.push([v, lord]);
  }
  return {NN, NAMES, LAND, reg, disp, regions, nations, natBox, totalLand, cs, blocs, vas, sc: SCd ? sc : ''};
}
/* Setores partidos pela água (wl 3): o voto ponderado do desenho pode jogar pixels da margem para o pedaço do outro lado.
   Fragmento que não é o corpo principal de um pedaço e encosta num irmão (mesmo setor original) passa para o irmão.
   px = setor de cada pixel fino (-1 = água), fw = largura. Devolve [[pixel, setor novo], ...]. */
export function fixPieces(px, fw, regions) {
  const n = px.length,
    grp = (r) => (r >= 0 ? regions[r].grp : undefined),
    comp = new Int32Array(n).fill(-1),
    list = [],
    main = new Map();
  const around = (q) => [q % fw > 0 ? q - 1 : -1, q % fw < fw - 1 ? q + 1 : -1, q - fw, q + fw];
  for (let p = 0; p < n; p++) {
    const r = px[p];
    if (comp[p] >= 0 || grp(r) === undefined) continue;
    const c = list.length,
      m = [p];
    comp[p] = c;
    for (let h = 0; h < m.length; h++)
      for (const t of around(m[h]))
        if (t >= 0 && t < n && comp[t] < 0 && px[t] === r) {
          comp[t] = c;
          m.push(t);
        }
    list.push(m);
    if (!main.has(r) || m.length > list[main.get(r)].length) main.set(r, c);
  }
  const out = [];
  list.forEach((m, c) => {
    const r = px[m[0]];
    if (main.get(r) === c) return;
    const votes = new Map();
    for (const q of m) for (const t of around(q)) if (t >= 0 && t < n && px[t] !== r && grp(px[t]) === grp(r)) votes.set(px[t], (votes.get(px[t]) || 0) + 1);
    const best = [...votes].sort((a, b) => b[1] - a[1])[0];
    if (best) for (const q of m) out.push([q, best[0]]);
  });
  return out;
}
export const pfOf = (pop) => Math.max(0.05, Math.min(2.4, Math.pow(pop / 2.5, 0.7))); // fator de mobilização a partir da população (milhões)
export const linkOk = (regions, a, b) => {
  if (a.id === b.id) return false;
  if (a.adj.includes(b.id)) return true;
  return !!(a.port && a.coastal && b.coastal && seaAccess(regions, a, b));
}; // pelo mar SÓ saindo de um porto (sem porto não há travessia) e só se houver água ligando os dois litorais
// Passagem por país aliado: de a até b por terra atravessando setores de aliados (pelo menos um). Vale para atacar um setor inimigo que
// encosta no corredor, ou para ligar dois setores seus separados por um aliado. allied(natA, natB) diz se são do mesmo país ou aliados.
export const ALLY_HOPS = 80; // na prática, sem limite: atravessa países grandes como o Canadá e a Rússia
export function alliedRoute(regions, a, b, allied) {
  if (!a || !b || a.id === b.id || a.adj.includes(b.id)) return false;
  const seen = new Set([a.id * 2]);
  let cur = [[a, 0]];
  for (let d = 0; d < ALLY_HOPS && cur.length; d++) {
    const nx = [];
    for (const [r, hasAlly] of cur)
      for (const id of r.adj) {
        const q = regions[id];
        if (!q || q.rebel || !allied(a.nat, q.nat)) continue;
        const ha = hasAlly || q.nat !== a.nat ? 1 : 0,
          key = id * 2 + ha;
        if (seen.has(key)) continue;
        seen.add(key);
        if (ha && q.adj.includes(b.id) && q.id !== b.id) return true;
        nx.push([q, ha]);
      }
    cur = nx;
  }
  return false;
}
export const wdx = (ax, bx) => {
  let d = bx - ax;
  if (d > W / 2) d -= W;
  else if (d < -W / 2) d += W;
  return d;
}; // diferença em x pelo caminho mais curto (o mundo é cíclico)
export const seaLink = (a, b) => a.sea.find((l) => l.to === b.id);
// vizinhos por mar não mudam durante a partida: calcula uma vez por setor (quem chama só lê a lista)
const RCH = new WeakMap();
export const reach = (regions, a) => {
  if (!a.port || !a.coastal) return a.adj;
  let l = RCH.get(a);
  if (!l) {
    const out = new Set(a.adj);
    for (const s of a.sea) if (s.d <= PORT_R && seaAccess(regions, a, regions[s.to])) out.add(s.to);
    RCH.set(a, (l = [...out]));
  }
  return l;
};
/* ---------- rotas marítimas reais ----------
   Tropas que cruzam o mar saem de um porto e seguem pela ÁGUA (A* sobre as células de mar; o mundo dá a volta em x), contornando a terra.
   O mundo é determinístico: servidor e cliente calculam a MESMA rota (o servidor só decide; ambos a desenham). */
const WC = new WeakMap(),
  WS = new WeakMap();
const nb4 = (i) => {
  const x = i % W,
    y = (i / W) | 0;
  return [x > 0 ? i - 1 : i + W - 1, x < W - 1 ? i + 1 : i - W + 1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1];
};
// diagonais de água: valem se as duas células ao lado são água, ou se são terra de MASSAS DE TERRA DIFERENTES (canal mais fino que a grade, como o Dover);
// quina de terra da mesma massa continua bloqueando
const landLabels = (reg) => {
  const N = W * H,
    lc = new Int32Array(N).fill(-1),
    q = new Int32Array(N);
  let k = 0;
  for (let s = 0; s < N; s++) {
    if (reg[s] < 0 || lc[s] >= 0) continue;
    let h = 0,
      t = 0;
    q[t++] = s;
    lc[s] = k;
    while (h < t) {
      const i = q[h++];
      for (const j of nb4(i))
        if (j >= 0 && reg[j] >= 0 && lc[j] < 0) {
          lc[j] = k;
          q[t++] = j;
        }
    }
    k++;
  }
  return lc;
};
// estreitos mais finos que a grade que o mapa não liga sozinho: pares de células de água que navios e tropas podem cruzar
const FORCE_DIAG = new Map();
for (const [x0, y0, x1, y1] of [
  [471, 115, 472, 114], // Ormuz (Golfo Pérsico - Golfo de Omã)
  [347, 95, 350, 95], // Gibraltar
  [416, 84, 416, 86], // Bósforo (Mar Negro - Mármara)
  [415, 86, 410, 86],
  [445, 141, 450, 142], // Bab el-Mandeb (Mar Vermelho - Golfo de Áden)
  [410, 48, 412, 48], // Golfo da Finlandia (leste)
  [403, 52, 405, 52], // Golfo de Riga
  [384, 55, 385, 57], // Oresund/Belts (Kattegat - Baltico): 1 celula de terra
]) {
  const p = y0 * W + x0,
    q = y1 * W + x1;
  FORCE_DIAG.set(p, [...(FORCE_DIAG.get(p) || []), q]);
  FORCE_DIAG.set(q, [...(FORCE_DIAG.get(q) || []), p]);
}
// o trecho entre dois pontos da rota é a passagem de um estreito fino? (a grade tem terra no meio, mas ali há água de verdade)
export const isStrait = (x0, y0, x1, y1) => {
  const c = (x, y) => Math.floor(y) * W + (((Math.floor(x) % W) + W) % W);
  return (FORCE_DIAG.get(c(x0, y0)) || []).includes(c(x1, y1));
};
// Grande Belt: a água ao norte de Fionia ficava presa numa célula só, e nada saía de lá nem chegava por mar
const BELT = new Map([
  [56 * W + 381, [55 * W + 382]],
  [55 * W + 382, [56 * W + 381]],
]);
const nbDiag = (i, reg, lc, ship) => {
  const x = i % W,
    y = (i / W) | 0,
    out = [],
    xl = x > 0 ? i - 1 : i + W - 1,
    xr = x < W - 1 ? i + 1 : i - W + 1;
  for (const dy of [-1, 1]) {
    const yy = y + dy;
    if (yy < 0 || yy >= H) continue;
    const v = i + dy * W;
    for (const hx of [xl, xr]) {
      const d = hx + dy * W;
      if (reg[d] >= 0) continue;
      const lv = reg[v] >= 0,
        lh = reg[hx] >= 0;
      if (!lv && !lh) out.push(d);
      else if (lv && lh && lc[v] !== lc[hx]) out.push(d);
    }
  }
  const fd = [...(FORCE_DIAG.get(i) || []), ...(BELT.get(i) || [])]; // estreitos finos: navios de guerra e tropas passam (Báltico, Mar Negro, Golfo Pérsico, Mar Vermelho)
  for (const d of fd) if (reg[d] < 0 && !out.includes(d)) out.push(d);
  // Arquipelago artico canadense: os canais entre as ilhas sao mais finos que a grade; navios pulam 1 celula de terra
  if (ship && y < 60 && x > 90 && x < 260 && reg[i] < 0) {
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x1 = x + dx,
        y1 = y + dy,
        x2 = x + 2 * dx,
        y2 = y + 2 * dy;
      if (y2 < 0 || y2 >= H || x2 < 0 || x2 >= W) continue;
      if (reg[y1 * W + x1] >= 0 && reg[y2 * W + x2] < 0) out.push(y2 * W + x2);
    }
  }
  return out;
};
const waterFlood = (wg, ship) => {
  const {reg, lc} = wg,
    N = W * H,
    comp = new Int32Array(N).fill(-1),
    q = new Int32Array(N);
  let k = 0;
  for (let s = 0; s < N; s++) {
    if (reg[s] >= 0 || comp[s] >= 0) continue;
    let h = 0,
      t = 0;
    q[t++] = s;
    comp[s] = k;
    while (h < t) {
      const i = q[h++];
      for (const j of nb4(i))
        if (j >= 0 && reg[j] < 0 && comp[j] < 0) {
          comp[j] = k;
          q[t++] = j;
        }
      for (const j of nbDiag(i, reg, lc, ship))
        if (comp[j] < 0) {
          comp[j] = k;
          q[t++] = j;
        }
    }
    k++;
  }
  return comp;
};
const wComp = (regions) => {
  const wg = regions.wg;
  if (!wg) return null;
  if (wg.comp) return wg; // componentes de água (mares ligados entre si)
  wg.lc = landLabels(wg.reg);
  wg.comp = waterFlood(wg, false);
  return wg;
};
const shipComp = (wg) => wg.compS || (wg.compS = waterFlood(wg, true)); // para navios: inclui os estreitos finos (Ormuz, Gibraltar, Bósforo...)
const coastWater = (wg, a) => {
  let c = WC.get(a);
  if (c) return c;
  const {reg} = wg,
    seen = new Set();
  c = []; // células de água encostadas no litoral do setor
  for (const i of a.cells)
    for (const j of nb4(i))
      if (j >= 0 && reg[j] < 0 && !seen.has(j)) {
        seen.add(j);
        c.push(j);
      }
  WC.set(a, c);
  return c;
};
const compsOf = (wg, a) => {
  let s = WS.get(a);
  if (!s) {
    s = new Set();
    for (const i of coastWater(wg, a)) s.add(wg.comp[i]);
    WS.set(a, s);
  }
  return s;
};
// setor de país sem mar que encosta só em água fechada (lago), nunca no oceano nem em mar ligado a ele; o lago precisa levar a um setor que não seja vizinho por terra
let LK = null;
const lakeData = (reg) => {
  if (!LK || LK.reg !== reg) {
    const comp = waterFlood({reg, lc: landLabels(reg)}, true),
      n = new Map();
    for (const c of comp) if (c >= 0) n.set(c, (n.get(c) || 0) + 1);
    const tc = new Map(); // corpo de água -> setores na margem
    for (let i = 0; i < reg.length; i++)
      if (reg[i] >= 0)
        for (const j of nb4(i))
          if (j >= 0 && reg[j] < 0) {
            if (!tc.has(comp[j])) tc.set(comp[j], new Set());
            tc.get(comp[j]).add(reg[i]);
          }
    LK = {reg, comp, tc, sea: [...n].sort((a, b) => b[1] - a[1])[0][0]};
  }
};
const lakeShore = (reg, g) => {
  lakeData(reg);
  let ok = false;
  for (const i of g.cells)
    for (const j of nb4(i))
      if (j >= 0 && reg[j] < 0) {
        if (LK.comp[j] === LK.sea) return false;
        if (!ok) for (const r of LK.tc.get(LK.comp[j])) if (r !== g.id && !g.adj.includes(r)) ok = true;
      }
  return ok;
};
// setor que encosta em água, mas só em água fechada cuja margem inteira é dele e de vizinhos por terra (vale para todos os países)
const puddleShore = (reg, g) => {
  lakeData(reg);
  let any = false;
  for (const i of g.cells)
    for (const j of nb4(i))
      if (j >= 0 && reg[j] < 0) {
        if (LK.comp[j] === LK.sea) return false;
        for (const r of LK.tc.get(LK.comp[j])) if (r !== g.id && !g.adj.includes(r)) return false;
        any = true;
      }
  return any;
};
const straitTo = (a, b) => a.strait && a.strait.find((s) => s.to === b.id);
export const seaAccess = (regions, a, b) => {
  if (straitTo(a, b)) return true;
  const wg = wComp(regions);
  if (!wg) return true;
  const ca = compsOf(wg, a),
    cb = compsOf(wg, b);
  for (const c of ca) if (cb.has(c)) return true;
  return false;
};
// Canal do Panamá: quem controla o setor do canal atravessa do Pacífico ao Atlântico sem dar a volta pela América do Sul.
// Células de água (grade de 0,5°) dos dois lados do canal e a célula de terra que o contém (o setor dono do canal).
const CANAL = {atl: 148 * W + 200, pac: 150 * W + 201, sec: 150 * W + 200, cost: 2};
export const canalSector = (regions) => {
  const wg = regions.wg;
  if (!wg || wg.reg[CANAL.atl] >= 0 || wg.reg[CANAL.pac] >= 0) return null;
  const id = wg.reg[CANAL.sec];
  return id >= 0 ? regions[id] : null;
};
const canalOpen = (regions, a) => {
  const c = canalSector(regions);
  return !!c && c.nat === a.nat && !c.rebel;
};
let ST = null;
export function seaPath(regions, a, b) {
  // {p:[x0,y0,x1,y1,...] (x "desenrolado", sem pular a borda), c:[distância acumulada], len} ou null se não há rota
  const wg = wComp(regions);
  if (!wg) return null;
  const pc = wg.pc || (wg.pc = new Map()),
    open = canalOpen(regions, a),
    key = a.id * 65536 + b.id + (open ? 4294967296 : 0);
  if (pc.has(key)) return pc.get(key);
  const st = straitTo(a, b);
  if (st) {
    // estreito: a água é fina demais para a grade, então a travessia é uma linha curta direta
    const x = (st.from % W) + 0.5,
      y = ((st.from / W) | 0) + 0.5,
      x1 = x + wdx(x, (st.cell % W) + 0.5),
      y1 = ((st.cell / W) | 0) + 0.5,
      len = Math.hypot(x1 - x, y1 - y),
      res = {p: [x, y, x1, y1], c: [0, len], len};
    pc.set(key, res);
    return res;
  }
  const {reg, comp, lc} = wg,
    N = W * H;
  if (!ST) ST = {g: new Float32Array(N), st: new Int32Array(N), cl: new Int32Array(N), par: new Int32Array(N), tg: new Int32Array(N), ver: 0};
  const S = ST,
    v = ++S.ver,
    srcAll = coastWater(wg, a),
    dstAll = coastWater(wg, b);
  let res = null;
  const dc = new Set(dstAll.map((i) => comp[i])),
    src = srcAll.filter((i) => dc.has(comp[i])),
    sc = new Set(src.map((i) => comp[i])),
    dst = dstAll.filter((i) => sc.has(comp[i]));
  if (src.length && dst.length) {
    let rb = 0;
    for (const i of dst) {
      S.tg[i] = v;
      const d = Math.hypot(wdx(b.cx, (i % W) + 0.5), b.cy - ((i / W) | 0) - 0.5);
      if (d > rb) rb = d;
    }
    const H0 = (i) => Math.max(0, Math.hypot(wdx((i % W) + 0.5, b.cx), ((i / W) | 0) + 0.5 - b.cy) - rb); // heurística admissível: distância ao centro do destino menos o raio do litoral dele
    const hf = [],
      hi = [];
    const push = (f, i) => {
      let k = hf.length;
      hf.push(f);
      hi.push(i);
      while (k > 0) {
        const p = (k - 1) >> 1;
        if (hf[p] <= f) break;
        hf[k] = hf[p];
        hi[k] = hi[p];
        k = p;
      }
      hf[k] = f;
      hi[k] = i;
    };
    const pop = () => {
      const ri = hi[0],
        lf = hf.pop(),
        li = hi.pop(),
        n = hf.length;
      if (n) {
        let k = 0;
        for (;;) {
          let c = 2 * k + 1;
          if (c >= n) break;
          if (c + 1 < n && hf[c + 1] < hf[c]) c++;
          if (hf[c] >= lf) break;
          hf[k] = hf[c];
          hi[k] = hi[c];
          k = c;
        }
        hf[k] = lf;
        hi[k] = li;
      }
      return ri;
    };
    for (const i of src) {
      S.g[i] = 0;
      S.st[i] = v;
      S.par[i] = -1;
      push(H0(i), i);
    }
    let goal = -1;
    while (hf.length) {
      const i = pop();
      if (S.cl[i] === v) continue;
      S.cl[i] = v;
      if (S.tg[i] === v) {
        goal = i;
        break;
      }
      const gi = S.g[i];
      for (const j of nb4(i)) {
        if (j < 0 || reg[j] >= 0 || S.cl[j] === v) continue;
        const ng = gi + 1;
        if (S.st[j] !== v || ng < S.g[j]) {
          S.st[j] = v;
          S.g[j] = ng;
          S.par[j] = i;
          push(ng + H0(j), j);
        }
      }
      if (open && (i === CANAL.atl || i === CANAL.pac)) {
        const j = i === CANAL.atl ? CANAL.pac : CANAL.atl; // o canal: atalho entre os dois oceanos
        if (S.cl[j] !== v && (S.st[j] !== v || gi + CANAL.cost < S.g[j])) {
          S.st[j] = v;
          S.g[j] = gi + CANAL.cost;
          S.par[j] = i;
          push(S.g[j] + H0(j), j);
        }
      }
      for (const j of nbDiag(i, reg, lc)) {
        if (S.cl[j] === v) continue;
        const ng = gi + Math.max(1.4142, Math.hypot(wdx(i % W, j % W), ((j / W) | 0) - ((i / W) | 0))); // estreito: conta a distância de verdade
        if (S.st[j] !== v || ng < S.g[j]) {
          S.st[j] = v;
          S.g[j] = ng;
          S.par[j] = i;
          push(ng + H0(j), j);
        }
      }
    }
    if (goal >= 0) {
      const idx = [];
      for (let i = goal; i !== -1; i = S.par[i]) idx.push(i);
      idx.reverse();
      let px = (idx[0] % W) + 0.5,
        pr = idx[0] % W;
      const P = [[px, ((idx[0] / W) | 0) + 0.5]];
      for (let k = 1; k < idx.length; k++) {
        const x = idx[k] % W;
        px += wdx(pr, x);
        pr = x;
        P.push([px, ((idx[k] / W) | 0) + 0.5]);
      }
      const water = (x, y) => {
        const ix = ((Math.floor(x) % W) + W) % W,
          iy = Math.floor(y);
        return iy >= 0 && iy < H && reg[iy * W + ix] < 0;
      };
      const los = (p, q) => {
        const dx = q[0] - p[0],
          dy = q[1] - p[1],
          n = Math.ceil(Math.hypot(dx, dy) * 4);
        let ox = p[0],
          oy = p[1]; // linha reta só se toda ela for água (sem raspar em quinas de terra)
        for (let s = 1; s <= n; s++) {
          const x = p[0] + (dx * s) / n,
            y = p[1] + (dy * s) / n;
          if (!water(x, y)) return false;
          if (Math.floor(x) !== Math.floor(ox) && Math.floor(y) !== Math.floor(oy) && (!water(x, oy) || !water(ox, y))) return false;
          ox = x;
          oy = y;
        }
        return true;
      };
      const out = [P[0]];
      let i = 0;
      while (i < P.length - 1) {
        let j = Math.min(P.length - 1, i + 120);
        while (j > i + 1 && !los(P[i], P[j])) j--;
        out.push(P[j]);
        i = j;
      }
      const fp = [],
        c = [0];
      let len = 0;
      for (let k = 0; k < out.length; k++) {
        fp.push(out[k][0], out[k][1]);
        if (k) {
          len += Math.hypot(out[k][0] - out[k - 1][0], out[k][1] - out[k - 1][1]);
          c.push(len);
        }
      }
      res = {p: fp, c, len};
    }
  }
  pc.set(key, res);
  return res;
}
// rota de um navio entre dois pontos de água quaisquer (A* na grade, só por água, suavizada): {p,c,len} ou null (terra ou mares separados)
export function waterRoute(regions, x0, y0, x1, y1) {
  const wg = wComp(regions);
  if (!wg) return null;
  const {reg, lc} = wg,
    comp = shipComp(wg),
    N = W * H,
    cell = (x, y) => {
      const ix = ((Math.floor(x) % W) + W) % W,
        iy = Math.floor(y);
      return iy < 0 || iy >= H ? -1 : iy * W + ix;
    },
    a = cell(x0, y0),
    b = cell(x1, y1);
  if (a < 0 || b < 0 || reg[a] >= 0 || reg[b] >= 0 || comp[a] !== comp[b]) return null;
  const water = (x, y) => {
    const i = cell(x, y);
    return i >= 0 && reg[i] < 0;
  };
  const los = (p, q) => {
    const dx = q[0] - p[0],
      dy = q[1] - p[1],
      n = Math.ceil(Math.hypot(dx, dy) * 4);
    let ox = p[0],
      oy = p[1];
    for (let s = 1; s <= n; s++) {
      const x = p[0] + (dx * s) / n,
        y = p[1] + (dy * s) / n;
      if (!water(x, y)) return false;
      if (Math.floor(x) !== Math.floor(ox) && Math.floor(y) !== Math.floor(oy) && (!water(x, oy) || !water(ox, y))) return false;
      ox = x;
      oy = y;
    }
    return true;
  };
  let P;
  if (los([x0, y0], [x0 + wdx(x0, x1), y1]))
    P = [
      [x0, y0],
      [x0 + wdx(x0, x1), y1],
    ];
  else {
    const g = new Float32Array(N).fill(1e9),
      par = new Int32Array(N).fill(-1),
      cl = new Uint8Array(N),
      gx = (b % W) + 0.5,
      gy = ((b / W) | 0) + 0.5,
      h = (i) => Math.hypot(wdx((i % W) + 0.5, gx), ((i / W) | 0) + 0.5 - gy),
      hf = [],
      hi = [];
    const push = (f, i) => {
      let k = hf.length;
      hf.push(f);
      hi.push(i);
      while (k > 0) {
        const q = (k - 1) >> 1;
        if (hf[q] <= f) break;
        hf[k] = hf[q];
        hi[k] = hi[q];
        k = q;
      }
      hf[k] = f;
      hi[k] = i;
    };
    const pop = () => {
      const ri = hi[0],
        lf = hf.pop(),
        li = hi.pop(),
        n = hf.length;
      if (n) {
        let k = 0;
        for (;;) {
          let c = 2 * k + 1;
          if (c >= n) break;
          if (c + 1 < n && hf[c + 1] < hf[c]) c++;
          if (hf[c] >= lf) break;
          hf[k] = hf[c];
          hi[k] = hi[c];
          k = c;
        }
        hf[k] = lf;
        hi[k] = li;
      }
      return ri;
    };
    g[a] = 0;
    push(h(a), a);
    let found = false;
    while (hf.length) {
      const i = pop();
      if (cl[i]) continue;
      cl[i] = 1;
      if (i === b) {
        found = true;
        break;
      }
      for (const [j, w] of [
        ...nb4(i)
          .filter((j) => j >= 0 && reg[j] < 0)
          .map((j) => [j, 1]),
        ...nbDiag(i, reg, lc, true).map((j) => [j, 1.4142]),
      ]) {
        if (cl[j] || g[i] + w >= g[j]) continue;
        g[j] = g[i] + w;
        par[j] = i;
        push(g[j] + h(j), j);
      }
    }
    if (!found) return null;
    const idx = [];
    for (let i = b; i !== -1; i = par[i]) idx.push(i);
    idx.reverse();
    let px = (idx[0] % W) + 0.5,
      pr = idx[0] % W;
    const Q = [[px, ((idx[0] / W) | 0) + 0.5]];
    for (let k = 1; k < idx.length; k++) {
      const x = idx[k] % W;
      px += wdx(pr, x);
      pr = x;
      Q.push([px, ((idx[k] / W) | 0) + 0.5]);
    }
    P = [Q[0]];
    let i = 0;
    while (i < Q.length - 1) {
      let j = Math.min(Q.length - 1, i + 120);
      while (j > i + 1 && !los(Q[i], Q[j])) j--;
      P.push(Q[j]);
      i = j;
    }
    P[0] = [x0, y0]; // começa e termina nos pontos exatos (mesma célula)
    P[P.length - 1] = [Q[Q.length - 1][0] - 0.5 + (x1 - Math.floor(x1)), y1];
  }
  const fp = [],
    c = [0];
  let len = 0;
  for (let k = 0; k < P.length; k++) {
    fp.push(P[k][0], P[k][1]);
    if (k) {
      len += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]);
      c.push(len);
    }
  }
  return {p: fp, c, len};
}
// mar (componente de água para navios) de uma célula: -1 se for terra
export function waterComp(regions, x, y) {
  const wg = wComp(regions);
  if (!wg) return -1;
  const iy = Math.floor(y);
  if (iy < 0 || iy >= H) return -1;
  const i = iy * W + (((Math.floor(x) % W) + W) % W);
  return wg.reg[i] >= 0 ? -1 : shipComp(wg)[i];
}
export function seaPos(sp, f) {
  // posição (x,y) e ângulo a uma fração f do trajeto
  if (sp.p.length < 4) return [sp.p[0], sp.p[1], 0]; // rota de 1 ponto (baía/estreito de 1 célula)
  const d = Math.max(0, Math.min(1, f)) * sp.len,
    c = sp.c;
  let k = 1;
  while (k < c.length - 1 && c[k] < d) k++;
  const x0 = sp.p[2 * k - 2],
    y0 = sp.p[2 * k - 1],
    x1 = sp.p[2 * k],
    y1 = sp.p[2 * k + 1],
    t = c[k] > c[k - 1] ? (d - c[k - 1]) / (c[k] - c[k - 1]) : 0;
  return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, Math.atan2(y1 - y0, x1 - x0)];
}

// continentes (recompensa por continente): 0 Am. do Norte, 1 Am. do Sul, 2 Europa, 3 África, 4 Ásia, 5 Oceania; -1 = Antártica (sem recompensa)
export const CONTS = ['América do Norte', 'América do Sul', 'Europa', 'África', 'Ásia', 'Oceania'];
const contPos = (lat, lon) => {
  if (lat < -60) return -1;
  if (lon > 165 && lat > 45) return 0; // Aleutas
  if ((lon > 165 || lon < -130) && lat < 30) return 5;
  if (lon < -30 || (lat > 59 && lon < -10)) return lat > 12.5 || (lat > 7 && lon < -77.3) ? 0 : 1;
  if (lon > 128 && lat < -1) return 5;
  if (lon > 110 && lat < -10) return 5;
  if (lat < (lon < 12 ? 37.5 : 34.5) && lon > -30 && lon < 52 && !(lat > 12 && lon > 34 + Math.max(0, (30 - lat) * 0.55))) return 3;
  if (lat >= 34.5 && lon > -30 && lon < 60) return 2;
  return 4;
};
// cada setor fica no continente do seu país (decidido pela maior parte do território); a Rússia se divide nos Urais e territórios distantes
// (ultramar) ficam no continente onde estão. tiny = setor de ilha minúscula (até 5 células de terra): não é exigido para dominar o continente
const CONT_PAIS = new Set(['Cazaquistão', 'Turcomenistão', 'Uzbequistão', 'Irã', 'Iraque', 'Síria', 'Turquia', 'Egito', 'Espanha', 'Indonésia', 'Panamá']);
function contOf(R, NAMES) {
  const ll = (r) => [84 - r.cy * 0.5, r.cx * 0.5 - 180],
    by = new Map();
  for (const r of R) {
    const m = by.get(r.mod) || [0, 0, 0, 0, 0, 0, 0];
    m[contPos(...ll(r)) + 1] += r.cells.length;
    by.set(r.mod, m);
  }
  const main = new Map();
  for (const [mod, m] of by) {
    let b = 0;
    for (let i = 1; i < 7; i++) if (m[i] > m[b]) b = i;
    main.set(mod, b - 1);
  }
  for (const r of R) {
    const nm = NAMES[r.mod - 1],
      [la, lo] = ll(r),
      pp = contPos(la, lo);
    let c = main.get(r.mod);
    if (nm === 'Rússia') c = lo > 0 && lo < 60 ? 2 : 4;
    else if (pp !== c && pp >= 0 && !CONT_PAIS.has(nm) && !r.adj.some((i) => R[i].mod === r.mod && contPos(...ll(R[i])) === c)) c = pp;
    r.cont = la < -60 ? -1 : c;
  }
  const comp = new Int32Array(R.length).fill(-1),
    size = [];
  for (const r of R) {
    if (comp[r.id] >= 0) continue;
    const id = size.length,
      q = [r];
    let n = 0;
    comp[r.id] = id;
    while (q.length) {
      const a = q.pop();
      n += a.cells.length;
      for (const i of a.adj)
        if (comp[i] < 0) {
          comp[i] = id;
          q.push(R[i]);
        }
    }
    size.push(n);
  }
  for (const r of R) r.tiny = size[comp[r.id]] <= 5;
}
