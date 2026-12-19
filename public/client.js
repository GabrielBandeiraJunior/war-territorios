import {climate, tempAt, foodK, depOf} from './climate.js';
import {LAKES, RIVERS} from './waters.js';
import {BUILD, VER} from './build.js';
import {SINFO, getSRV, getHostBase, initHost} from './host.js';
import {showNews as showNewsImpl} from './news.js';
import {AU, auCtx, SFX, sfx, bindAudio} from './audio.js';
import {terrainGrid} from './terrain.js';
import {drawIcon, iconImg, li} from './icons.js';
import {watchEmojis, drawEmoji} from './emoji.js';
import {EVS} from './events.js';
import {eventsUI} from './evui.js';
// botões de ferramentas e abas do mapa: ícones de traço no mesmo estilo (em vez de emojis coloridos)
{
  const ic = (el, n) => {
    if (!el) return;
    for (const x of [...el.childNodes]) if ((x.nodeType === 3 && x.textContent.trim() !== '?') || x.nodeType === 3) x.remove();
    el.insertAdjacentHTML('afterbegin', li(n, 18));
  };
  for (const [id, n] of Object.entries({
    btheme: 'sun',
    bvm: 'map',
    bmt: 'palette',
    bplay: 'users',
    bdip: 'scroll',
    bchat: 'chat',
    bgear: 'sliders',
    bfull: 'full',
    bhelp: 'help',
    bzin: 'plus',
    bzout: 'minus',
  }))
    ic(document.getElementById(id), n);
  document.querySelectorAll('[data-ic]').forEach((el) => el.insertAdjacentHTML('afterbegin', li(el.dataset.ic, 16)));
  for (const [v, n] of Object.entries({normal: 'map', terrain: 'mountain', build: 'build', troops: 'chart', dip: 'users', popgr: 'chart', pop: 'users'})) {
    const b = document.querySelector('#vmodes [data-vm=' + v + ']');
    if (b) {
      const t = b.textContent.replace(/^[^\wÀ-ú]+/, '').trim();
      b.innerHTML = li(n, 15) + ' ' + t;
    }
  }
}
watchEmojis(); // emojis dos textos viram ícones de linha (depois dos botões acima, para não duplicar)

import {SCN, SCN_LIST, scBan} from './scenarios.js';
import {W, H, HIST_END, CONTS, genWorld, fbm, fineNations, linkOk as _linkOk, seaLink, seaPath, seaPos, reach as _reach, wdx, pfOf, TER, fixPieces} from './world.js';
let _star = null;
const _cfl = new Map();
function capFlag(id) {
  const u = flagURL(id); // a URL muda quando as bandeiras reais/da época terminam de carregar ou o cenário troca: refaz a imagem
  let i = _cfl.get(id);
  if (!i || i._u !== u) {
    i = new Image();
    i._u = u;
    i.src = u;
    _cfl.set(id, i);
  }
  return i;
}
function starImg() {
  if (!_star) {
    _star = document.createElement('canvas');
    _star.width = _star.height = 64;
    const g = _star.getContext('2d');
    g.font = '700 40px system-ui';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(5,13,24,.9)';
    g.strokeText('★', 32, 34);
    g.fillStyle = '#ffd84a';
    g.fillText('★', 32, 34);
  }
  return _star;
} // estrela da capital pré-renderizada (strokeText a cada quadro era caro)
const fxp = [];
function spark(x, y, col, n, spd, life) {
  const mx = fxMax();
  if (!mx) return;
  for (let i = 0; i < n && fxp.length < mx; i++) {
    const a = Math.random() * 6.283,
      s = spd * (0.4 + Math.random());
    fxp.push({x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, l: life * (0.6 + Math.random() * 0.6), c: col, r: 1 + Math.random() * 1.7});
  }
}
const TRPI = new Image(); // Kenney Tiny Battle (CC0)
const FXI = new Image(); // sprites de fumaça/fogo/explosão (Kenney Smoke Particles, CC0): atlas 4x4 de 128px — linhas: 0 explosão, 1 fumaça preta, 2 fumaça branca, 3 clarão
function fxSpr(x, y, row, sz, l, vx, vy, kind) {
  const mx = fxMax();
  if (!mx || fxp.length >= mx) return;
  fxp.push({x, y, vx, vy, t: 0, l, spr: 1, row, col: (Math.random() * 4) | 0, sz, rot: Math.random() * 6.283, vr: (Math.random() - 0.5) * 0.6, kind: kind || 0});
}
function smoke(x, y, n) {
  const mx = fxMax();
  if (!mx) return;
  for (let i = 0; i < n && fxp.length < mx; i++) {
    const a = Math.random() * 6.283,
      sp = 0.25 + Math.random() * 0.7;
    if (FXI.complete && FXI.naturalWidth)
      fxSpr(
        x + (Math.random() - 0.5) * 2,
        y,
        Math.random() < 0.35 ? 2 : 1,
        2.6 + Math.random() * 2,
        2.6 + Math.random() * 2,
        Math.cos(a) * sp * 0.4,
        -sp * 0.8 - Math.random() * 0.4,
        1,
      );
    else
      fxp.push({
        x: x + (Math.random() - 0.5) * 2,
        y,
        vx: Math.cos(a) * sp * 0.5,
        vy: -sp - Math.random() * 0.5,
        t: 0,
        l: 2.2 + Math.random() * 1.8,
        c: '#5a5a5a',
        r: 3 + Math.random() * 3,
        sm: 1,
      });
  }
}
function boom(r, big) {
  if (GOV.scars) scars.push({x: r.cx, y: r.cy, t0: performance.now(), big: !!big});
  if (r.nat === humanNat) sfx('boom');
  ring(r.cx, r.cy, '#ff7a3a', big ? 9 : 6);
  ring(r.cx, r.cy, '#ffd84a', big ? 5 : 3);
  spark(r.cx, r.cy, '#ffb03a', big ? 36 : 20, big ? 5 : 3.5, 1.1);
  smoke(r.cx, r.cy, big ? 10 : 5);
  fxSpr(r.cx, r.cy, 3, big ? 10 : 6, 0.45, 0, 0, 2);
  fxSpr(r.cx, r.cy, 0, big ? 9 : 5.5, 0.9, 0, 0, 3);
  if (big) {
    fxSpr(r.cx - 2, r.cy - 1, 0, 6, 0.8, -0.6, -0.3, 3);
    fxSpr(r.cx + 2, r.cy, 0, 6, 0.8, 0.6, -0.2, 3);
  }
}
function ring(x, y, col, size) {
  if (!fxMax()) return;
  fxp.push({x, y, t: 0, l: 0.9, c: col, ring: size, vx: 0, vy: 0});
}
function stepFx(dt) {
  stepFx2(dt);
  for (const p of fxp) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.95;
    p.vy *= 0.95;
  }
  for (let i = fxp.length - 1; i >= 0; i--) if (fxp[i].t >= fxp[i].l) fxp.splice(i, 1);
  if (!fxMax() || !GOV.siegefx) return;
  for (const r of regions) {
    const s = r.siege;
    if (!s || s.conq || s.idx < 1 || fxp.length >= fxMax() || !visible(r)) continue;
    if (Math.random() < dt * 9) {
      const i = Math.max(0, s.idx - 1 - ((Math.random() * 8) | 0)),
        cl = s.order[i],
        x = (cl % W) + 0.5,
        y = ((cl / W) | 0) + 0.5;
      spark(x, y, Math.random() < 0.35 ? '#fff' : nations[s.own].color, 1, 1.6, 0.55);
    }
  }
}
let S = 4,
  FW = W * S,
  FH = H * S,
  NF = FW * FH;
const $ = (q) => document.querySelector(q),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const COST = {rail: 40, fort: 90, port: 70, silo: 120, aa: 100, radar: 80, air: 110, fab: 130, uni: 150},
  TECH = {
    m: {
      name: 'Mísseis',
      ico: '🚀',
      cost: [60, 140, 260],
      R: [60, 72, 86, 100],
      info: ['alcance 60', 'alcance 72 · recarga menor', 'alcance 86 · recarga menor', 'alcance 100 · recarga mínima'],
    },
    r: {name: 'Radar', ico: '📻', cost: [60, 140, 260], R: [35, 45, 58, 72]},
    a: {name: 'Antiaéreo', ico: '📡', cost: [60, 140, 260], R: [45, 57, 69, 83], chance: [0, 0.075, 0.15, 0.225]},
  },
  AIR = {R: 55, cost: {b: 60, s: 25}, max: 6},
  MISS = {cost: 40, R: 60, AAR: 30, radarR: 35, max: 4},
  missiles = [],
  RECRUIT = {n: 10, gold: 3, opts: [10, 50, 100, 500, 1000, 2000]},
  SZ = 30,
  recN0 = (r) => Math.max(2, Math.round(RECRUIT.n * Math.min(1.5, Math.max(0.2, r.pf))));
let recSel = 0;
try {
  recSel = +localStorage.getItem('war_recn') || 0;
  if (!RECRUIT.opts.includes(recSel)) recSel = 0;
} catch {}
const recN = (r) => (recSel ? Math.max(1, Math.min(recSel, Math.floor(Math.floor(myGold) / recG()))) : recN0(r));
let NN = 0,
  regions = [],
  nations = [],
  natBox = [],
  totalLand = 0,
  style = 'pixels',
  spectOnly = false;
const LAND = new Uint16Array(W * H),
  reg = new Int16Array(W * H),
  disp = new Uint16Array(W * H),
  ORIG = new Uint16Array(W * H); // país de origem da célula (o raster fino de pixels é por país real; LAND, nos cenários, traz o dono do setor)
let warpX = null,
  warpY = null;
const bL = new Float32Array(W * H),
  BLW = new Float32Array(W * H),
  BI = new Float32Array(W * H),
  IND = new Float32Array(W * H),
  tA = new Float32Array(W * H),
  tB = new Float32Array(W * H);
const bL1 = new Float32Array(W * H);
/* ---------- qualidade gráfica ---------- */
// S = pixels por célula do mapa (4 = pixels finíssimos); dpr = resolução máxima da tela; fps = limite (0 = livre); rr = intervalo mínimo de redesenho do mapa
const GFX = {
  alto: {S: 6, dpr: 2, fps: 0, rr: 90, minZ: 0.9, rel: true, fx: 260},
  ultra: {S: 6, dpr: 2, fps: 0, rr: 110, minZ: 0.9, rel: true, fx: 260},
  medio: {S: 4, dpr: 2, px: 3.6e6, fps: 45, rr: 140, minZ: 1.1, rel: true, fx: 100},
  baixo: {S: 2, dpr: 1, fps: 30, rr: 300, minZ: 2.2, rel: false, fx: 0, idle: true},
}; // minZ: zoom mínimo (x o ajuste ao mundo); no Baixo o mundo todo não cabe na tela
function detectGfx() {
  const cores = navigator.hardwareConcurrency || 2,
    mem = navigator.deviceMemory || 0,
    mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  let gpu = '';
  try {
    const cc = document.createElement('canvas'),
      gl = cc.getContext('webgl') || cc.getContext('experimental-webgl');
    const e = gl && gl.getExtension('WEBGL_debug_renderer_info');
    gpu = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '';
  } catch {}
  if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu)) return 'baixo';
  if (mobile) return (mem && mem <= 3) || cores <= 4 ? 'baixo' : 'medio';
  if (/NVIDIA|GeForce|RTX|GTX|Radeon RX|Radeon Pro|Apple M|Apple GPU|Arc\b/i.test(gpu)) return cores >= 4 ? 'alto' : 'medio';
  if (/Intel/i.test(gpu)) {
    return /Iris|UHD|Xe/i.test(gpu) && cores >= 8 ? 'medio' : 'baixo';
  } // vídeo integrado Intel antigo (ex.: i5 3ª geração + HD 4000) -> baixo
  if (/Radeon.*Graphics|Vega|Mali|Adreno|PowerVR/i.test(gpu)) return cores >= 8 ? 'medio' : 'baixo';
  if (cores <= 4 || (mem && mem <= 4)) return 'baixo';
  return cores >= 8 && (!mem || mem >= 8) ? 'alto' : 'medio';
}
{
  const Q = new URLSearchParams(location.search);
  for (const g in GFX) {
    GFX[g].sea = GFX[g].rel;
    if (Q.has('norel')) GFX[g].rel = false;
    if (Q.has('nosea')) GFX[g].sea = false;
    if (Q.has('nofx')) GFX[g].fx = 0;
  }
} // diagnóstico: ?norel ?nosea ?nofx
let BAT = false;
try {
  BAT = localStorage.getItem('war_bat') === '1';
} catch {} // economia de bateria: 30 fps e sem efeitos pesados
let gfx = 'alto',
  gfxAuto = true,
  waves = true;
try {
  waves = localStorage.getItem('war_waves') !== '0';
} catch {}
/* ---------- detalhes gráficos individuais (cada um liga/desliga; o padrão vem do nível escolhido) ---------- */
// [chave, rótulo, grupo, padrão em [Baixo, Médio, Alto, Ultra]]
const GOL = [
  ['sea', 'Textura e águas rasas do oceano', 'Mapa', [0, 1, 1, 1]],
  ['waves', 'Ondas animadas no oceano', 'Mapa', [0, 1, 1, 1]],
  ['prov', 'Divisas entre setores', 'Mapa', [1, 1, 1, 1]],
  ['relief', 'Relevo sombreado (tema Terrenos)', 'Mapa', [1, 1, 1, 1]],
  ['stripes', 'Listras nos setores em impasse', 'Mapa', [1, 1, 1, 1]],
  ['stars', 'Estrelas das capitais', 'Mapa', [1, 1, 1, 1]],
  ['bicons', 'Ícones das construções nos setores', 'Mapa', [1, 1, 1, 1]],
  ['evfx', 'Efeito dos eventos mundiais no mapa', 'Mapa', [1, 1, 1, 1]],
  ['labels', 'Nomes das nações', 'Mapa', [1, 1, 1, 1]],
  ['lblo', 'Contorno nos nomes (mais legível)', 'Mapa', [0, 1, 1, 1]],
  ['hover', 'Realce ao passar o mouse', 'Realces', [1, 1, 1, 1]],
  ['pulse', 'Realces pulsantes (seleção e alvos)', 'Realces', [0, 1, 1, 1]],
  ['relb', 'Bordas de aliados e inimigos', 'Realces', [0, 1, 1, 1]],
  ['siegering', 'Anel pulsante nos impasses', 'Realces', [0, 1, 1, 1]],
  ['trails', 'Rastros e setas das marchas e mísseis', 'Efeitos', [0, 1, 1, 1]],
  ['fx', 'Faíscas, fumaça e ondas de choque', 'Efeitos', [0, 1, 1, 1]],
  ['siegefx', 'Clarões nos combates', 'Efeitos', [0, 1, 1, 1]],
  ['scars', 'Marcas e fumaça persistente das explosões', 'Efeitos', [0, 1, 1, 1]],
  ['fronts', 'Frentes de batalha pulsantes', 'Efeitos', [0, 1, 1, 1]],
  ['flags', 'Bandeiras das nações', 'Interface', [1, 1, 1, 1]],
  ['alerts', 'Setas de alerta nas bordas da tela', 'Interface', [1, 1, 1, 1]],
  ['card', 'Cartão da nação ao passar o mouse', 'Interface', [1, 1, 1, 1]],
  ['keys', 'Legenda de atalhos na tela (só no PC)', 'Interface', [1, 1, 1, 1]],
  ['cursor', 'Cursor temático', 'Interface', [1, 1, 1, 1]],
  ['uianim', 'Animações da interface', 'Interface', [1, 1, 1, 1]],
  ['geo', 'Nomes de mares, montanhas e rios', 'Mapa', [0, 1, 1, 1]],
  ['hires', 'Resolução total da tela (mais nítido, mais pesado)', 'Interface', [0, 1, 1, 1]],
];
const GOV = {};
// eventos mundiais (só aparecem se a sala ligar a opção)
const EVUI = eventsUI({
  toast: (m, b, k) => toast(m, b, k),
  regions: () => regions,
  regPaths: (r) => regPaths(r),
  gt: () => gt,
  center: (x, y) => {
    cam.x = cw / 2 - x * cam.k;
    cam.y = ch / 2 - y * cam.k;
    clampCam();
    camT = performance.now();
  },
});
let GOO = {};
try {
  GOO = JSON.parse(localStorage.getItem('war_gopt') || '{}') || {};
  if (typeof GOO !== 'object') GOO = {};
  if (GOO.waves === undefined && localStorage.getItem('war_waves') === '0') GOO.waves = false;
} catch {
  GOO = {};
}
const GLV = {baixo: 0, medio: 1, alto: 2, ultra: 3};
function goRecalc() {
  const li = GLV[gfx] ?? 2;
  for (const [k, , , d] of GOL) {
    const o = GOO[k];
    GOV[k] = typeof o === 'boolean' ? o : !!d[li];
  }
  if (BAT) for (const k of ['waves', 'sea', 'fx', 'siegefx', 'scars', 'fronts', 'pulse', 'siegering', 'trails', 'hires', 'geo']) GOV[k] = false;
  waves = GOV.waves;
  document.body && document.body.classList.toggle('noanim', !GOV.uianim);
}
const fxMax = () => (GOV.fx ? GFX[gfx].fx || 80 : 0);
const provLvl = () => (GOV.prov ? (cam.k < 2.6 ? 0 : cam.k < 5 ? 1 : 2) : 0);
function goSave() {
  try {
    localStorage.setItem('war_gopt', JSON.stringify(GOO));
    if (GOO.waves !== undefined) localStorage.setItem('war_waves', GOO.waves ? '1' : '0');
    else localStorage.removeItem('war_waves');
  } catch {}
}
function goApply(k) {
  try {
    if (k === 'sea' || k === 'waves') {
      if (worldReady) {
        buildOcean();
        mapDirty = true;
      }
    } else if (k === 'relief') {
      if (worldReady && fLand && fDisp) {
        buildTerShade();
        pixRow = 0;
        mapDirty = true;
      }
    } else if (k === 'prov' || k === 'stripes') {
      if (k === 'stripes' && !GOV.stripes) for (const r of regions) r.stripe = false;
      if (worldReady && fDisp) {
        pixRow = 0;
        mapDirty = true;
      }
    } else if (k === 'flags') {
      hideNatCard();
      if (phase !== 'menu') {
        updRank();
        updHud();
      }
    } else if (k === 'hires') {
      resize();
      if (worldReady) {
        clampCam();
        camT = performance.now();
        snap = null;
        mapDirty = true;
      }
    } else if (k === 'keys') updKeys();
    else if (k === 'cursor') {
      themedCursor.c = null;
      cv.style.cursor = '';
    } else if (k === 'card') hideNatCard();
    else mapDirty = true;
  } catch (e) {
    console.warn('opção gráfica', k, e);
  }
}
function setGO(k, v) {
  if (!GOL.some((x) => x[0] === k)) return;
  GOO[k] = !!v;
  goRecalc();
  goSave();
  goApply(k);
  goRender();
}
function goAll(v) {
  for (const [k] of GOL) GOO[k] = !!v;
  goRecalc();
  goSave();
  for (const [k] of GOL) goApply(k);
  goRender();
}
function goRender() {
  const el = document.querySelector('#golist');
  document.querySelectorAll('.wavesck').forEach((c) => (c.checked = GOV.waves));
  if (!el) return;
  let h = '',
    g = '';
  for (const [k, l, gr] of GOL) {
    if (gr !== g) {
      g = gr;
      h += `<div class="gogr">${gr}</div>`;
    }
    h += `<label class="chk${typeof GOO[k] === 'boolean' ? ' ov' : ''}"><input type="checkbox" data-go="${k}" ${GOV[k] ? 'checked' : ''}> ${l}</label>`;
  }
  el.innerHTML = h;
  el.querySelectorAll('[data-go]').forEach((c) => (c.onchange = () => setGO(c.dataset.go, c.checked)));
}
goRecalc();
try {
  const sv = localStorage.getItem('war_gfx');
  if (GFX[sv]) {
    gfx = sv;
    gfxAuto = false;
  } else gfx = detectGfx();
} catch {
  gfx = detectGfx();
}
goRecalc();
document.body.classList.toggle('lowfx', gfx === 'baixo');
const gfxS = () => GFX[gfx].S;
let FA,
  FLB,
  FR,
  nb1 = null,
  nb2 = null,
  vis = null,
  fLand = null;
let fogOn = false,
  light = false,
  pixProv = 2,
  fNat = null,
  fReg = null,
  fDisp = null,
  fineC = null,
  fCtx = null,
  fImg = null,
  f32 = null,
  natRGB = [],
  pixBW = 2,
  pixRow = 0;
const pixDirty = new Set();
function setScale(s) {
  // resolução fina do mapa: S=3 no modo Pixels (pixels de 1/3 de célula), S=2 no modo Linhas
  if (S === s && FA) return;
  S = s;
  FW = W * S;
  FH = H * S;
  NF = FW * FH;
  FA = new Float32Array(NF);
  FLB = FR = null;
  fNat = fReg = fDisp = fineC = fImg = f32 = null;
  nb1 = nb2 = vis = null;
  warpX = warpY = null;
  fLand = null;
}
setScale(1);
let landPath = null,
  landCoast = null,
  pixLand = null,
  provPath = null;
let phase = 'menu';
function initWarp() {
  if (warpX || style === 'pixels') return;
  warpX = new Float32Array(NF);
  warpY = new Float32Array(NF);
  const q = (0.03 * 2) / S;
  for (let v = 0; v < FH; v++)
    for (let u = 0; u < FW; u++) {
      const p = v * FW + u;
      warpX[p] = (fbm(u * q, v * q, 21) - 0.5) * 3.2;
      warpY[p] = (fbm(u * q + 40, v * q + 9, 5) - 0.5) * 3.2;
    }
}
function blurWin(src, ww, hh, out, n = 2) {
  let s = src;
  for (let it = 0; it < n; it++) {
    for (let y = 0; y < hh; y++) {
      const r = y * ww;
      for (let x = 0; x < ww; x++) {
        const i = r + x;
        tA[i] = ((x > 0 ? s[i - 1] : 0) + s[i] + (x < ww - 1 ? s[i + 1] : 0)) / 3;
      }
    }
    const d = it === n - 1 ? out : tB;
    for (let y = 0; y < hh; y++) {
      const r = y * ww;
      for (let x = 0; x < ww; x++) {
        const i = r + x;
        d[i] = ((y > 0 ? tA[i - ww] : 0) + tA[i] + (y < hh - 1 ? tA[i + ww] : 0)) / 3;
      }
    }
    s = d;
  }
}
function upWin(src, ww, hh, x0, y0, out, nowarp) {
  const fw = ww * S,
    fh = hh * S;
  for (let v = 0; v < fh; v++) {
    const gv = (y0 * S + v) * FW + x0 * S;
    for (let u = 0; u < fw; u++) {
      const gi = gv + u;
      let cx = (u + 0.5) / S - 0.5 + (nowarp ? 0 : warpX[gi]),
        cy = (v + 0.5) / S - 0.5 + (nowarp ? 0 : warpY[gi]);
      if (cx < 0) cx = 0;
      else if (cx > ww - 1.001) cx = ww - 1.001;
      if (cy < 0) cy = 0;
      else if (cy > hh - 1.001) cy = hh - 1.001;
      const i0 = cx | 0,
        j0 = cy | 0,
        fx = cx - i0,
        fy = cy - j0,
        p = j0 * ww + i0,
        a = src[p],
        b = src[p + 1],
        c = src[p + ww],
        d = src[p + ww + 1];
      out[v * fw + u] = (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
    }
  }
}
function contour(F, fw, fh, th, ox, oy) {
  const path = new Path2D(),
    touched = [],
    N = fw * fh;
  const add = (a, b) => {
    if (nb1[a] < 0) nb1[a] = b;
    else nb2[a] = b;
    if (nb1[b] < 0) nb1[b] = a;
    else nb2[b] = a;
    touched.push(a, b);
  };
  for (let j = 0; j < fh - 1; j++)
    for (let i = 0; i < fw - 1; i++) {
      const p = j * fw + i,
        c = (F[p] > th ? 8 : 0) | (F[p + 1] > th ? 4 : 0) | (F[p + fw + 1] > th ? 2 : 0) | (F[p + fw] > th ? 1 : 0);
      if (c === 0 || c === 15) continue;
      const T = p,
        R = N + p + 1,
        B = p + fw,
        L = N + p;
      switch (c) {
        case 1:
        case 14:
          add(L, B);
          break;
        case 2:
        case 13:
          add(B, R);
          break;
        case 3:
        case 12:
          add(L, R);
          break;
        case 4:
        case 11:
          add(T, R);
          break;
        case 6:
        case 9:
          add(T, B);
          break;
        case 7:
        case 8:
          add(T, L);
          break;
        case 5:
          add(T, L);
          add(B, R);
          break;
        case 10:
          add(T, R);
          add(L, B);
          break;
      }
    }
  const pt = (k) => {
    let a, b, x, y;
    if (k < N) {
      a = k;
      b = k + 1;
      const t = (th - F[a]) / (F[b] - F[a]);
      x = (a % fw) + t;
      y = (a / fw) | 0;
    } else {
      a = k - N;
      b = a + fw;
      const t = (th - F[a]) / (F[b] - F[a]);
      x = a % fw;
      y = ((a / fw) | 0) + t;
    }
    return [ox + (x + 0.5) / S, oy + (y + 0.5) / S];
  };
  for (const k0 of touched) {
    if (vis[k0]) continue;
    let k = k0,
      prev = -1,
      first = true;
    for (;;) {
      vis[k] = 1;
      const [x, y] = pt(k);
      first ? path.moveTo(x, y) : path.lineTo(x, y);
      first = false;
      let n = nb1[k];
      if (n === prev) n = nb2[k];
      if (n < 0 || vis[n]) break;
      prev = k;
      k = n;
    }
    path.closePath();
  }
  for (const t of touched) {
    nb1[t] = nb2[t] = -1;
    vis[t] = 0;
  }
  return path;
}
/* campo suave de um rótulo dentro de uma janela; confinado à terra */
function labelFA(box, test) {
  const x0 = Math.max(0, box[0] - 4),
    y0 = Math.max(0, box[1] - 4),
    x1 = Math.min(W - 1, box[2] + 4),
    y1 = Math.min(H - 1, box[3] + 4),
    ww = x1 - x0 + 1,
    hh = y1 - y0 + 1;
  for (let y = 0; y < hh; y++) for (let x = 0; x < ww; x++) IND[y * ww + x] = test((y0 + y) * W + x0 + x) ? 1 : 0;
  // contorno anguloso (estilo HOI4): 1 passe de blur e sem deformação nas bordas internas;
  // a costa continua usando o campo suave de terra. Soma das províncias = nação, então as bordas coincidem.
  blurWin(IND, ww, hh, BI, 1);
  for (let y = 0; y < hh; y++)
    for (let x = 0; x < ww; x++) {
      const g = (y0 + y) * W + x0 + x;
      BLW[y * ww + x] = bL[g];
      tB[y * ww + x] = bL1[g];
    }
  for (let i = 0; i < ww * hh; i++) BI[i] = tB[i] > 0.03 ? Math.min(1, BI[i] / tB[i]) : 0;
  upWin(BI, ww, hh, x0, y0, FR, true);
  upWin(BLW, ww, hh, x0, y0, FLB);
  const n = ww * S * hh * S;
  for (let p = 0; p < n; p++) {
    const f = (FLB[p] - 0.5) * 6 + 0.5;
    FA[p] = FR[p] * (f < 0 ? 0 : f > 1 ? 1 : f);
  }
  return {x0, y0, fw: ww * S, fh: hh * S};
}
function labelPath(box, test) {
  const a = labelFA(box, test);
  return contour(FA, a.fw, a.fh, 0.5, a.x0, a.y0);
}
/* modo Pixels: pixels finos (1/S de célula) a partir do mesmo campo suave das linhas */
// th<.5 nas máscaras de país/província: em encontros de 3 vizinhos o maior campo é ≥1/3, então não sobram buracos
function fineMask(a, th = 0.5, clip) {
  const m = new Uint8Array(a.fw * a.fh),
    {x0, y0, fw, fh} = a;
  if (clip && fLand) {
    const gx0 = x0 * S,
      gy0 = y0 * S;
    for (let v = 0; v < fh; v++) {
      const gr = (gy0 + v) * FW + gx0,
        r = v * fw;
      for (let u = 0; u < fw; u++) m[r + u] = FA[r + u] >= th && fLand[gr + u] ? 1 : 0;
    }
  } else for (let p = 0; p < m.length; p++) m[p] = FA[p] >= th ? 1 : 0;
  m.a = a;
  return m;
}
// engorda a máscara em r pixels (só sobre terra): camada por baixo que cobre os bolsões nos encontros de 3 países
function dilateMask(m, r) {
  const {x0, y0, fw, fh} = m.a,
    t = new Uint8Array(fw * fh),
    o = new Uint8Array(fw * fh);
  o.a = m.a;
  for (let v = 0; v < fh; v++) {
    const row = v * fw;
    let d = 1e9;
    for (let u = 0; u < fw; u++) {
      d = m[row + u] ? 0 : d + 1;
      if (d <= r) t[row + u] = 1;
    }
    d = 1e9;
    for (let u = fw - 1; u >= 0; u--) {
      d = m[row + u] ? 0 : d + 1;
      if (d <= r) t[row + u] = 1;
    }
  }
  const gx0 = x0 * S,
    gy0 = y0 * S,
    dv = new Int32Array(fw).fill(1e9),
    mark = new Uint8Array(fw * fh);
  for (let v = 0; v < fh; v++)
    for (let u = 0; u < fw; u++) {
      dv[u] = t[v * fw + u] ? 0 : dv[u] + 1;
      if (dv[u] <= r) mark[v * fw + u] = 1;
    }
  dv.fill(1e9);
  for (let v = fh - 1; v >= 0; v--)
    for (let u = 0; u < fw; u++) {
      dv[u] = t[v * fw + u] ? 0 : dv[u] + 1;
      if (dv[u] <= r) mark[v * fw + u] = 1;
    }
  for (let v = 0; v < fh; v++) {
    const gr = (gy0 + v) * FW + gx0,
      row = v * fw;
    for (let u = 0; u < fw; u++) if (mark[row + u] && fLand[gr + u]) o[row + u] = 1;
  }
  return o;
}
function fineRects(path, m, a = m.a) {
  const {x0, y0, fw, fh} = a,
    q = 1 / S;
  for (let v = 0; v < fh; v++) {
    let u = 0;
    while (u < fw) {
      if (m[v * fw + u]) {
        let e = u;
        while (e + 1 < fw && m[v * fw + e + 1]) e++;
        path.rect(x0 + u * q, y0 + v * q, (e - u + 1) * q, q);
        u = e + 1;
      } else u++;
    }
  }
}
// arestas entre o pixel da máscara e o vizinho de fora; needLand: só se o vizinho for terra (borda entre países/províncias)
function fineEdges(path, m, needLand, a = m.a) {
  const {x0, y0, fw, fh} = a,
    q = 1 / S,
    gx0 = x0 * S,
    gy0 = y0 * S;
  const out = (u, v) => {
    if (u >= 0 && v >= 0 && u < fw && v < fh && m[v * fw + u]) return false;
    if (!needLand) return true;
    const gx = gx0 + u,
      gy = gy0 + v;
    return gx >= 0 && gy >= 0 && gx < FW && gy < FH && fLand[gy * FW + gx] === 1;
  };
  for (let v = 0; v < fh; v++)
    for (let u = 0; u < fw; u++) {
      const i = v * fw + u;
      if (!m[i]) continue;
      if (u > 0 && u < fw - 1 && v > 0 && v < fh - 1 && m[i - 1] && m[i + 1] && m[i - fw] && m[i + fw]) continue;
      const x = x0 + u * q,
        y = y0 + v * q;
      if (out(u - 1, v)) {
        path.moveTo(x, y);
        path.lineTo(x, y + q);
      }
      if (out(u + 1, v)) {
        path.moveTo(x + q, y);
        path.lineTo(x + q, y + q);
      }
      if (out(u, v - 1)) {
        path.moveTo(x, y);
        path.lineTo(x + q, y);
      }
      if (out(u, v + 1)) {
        path.moveTo(x, y + q);
        path.lineTo(x + q, y + q);
      }
    }
}
/* contornos em pixels (modo pixels) */
function rectRuns(path, box, test) {
  for (let y = box[1]; y <= box[3]; y++) {
    let x = box[0];
    while (x <= box[2]) {
      if (test(y * W + x)) {
        let e = x;
        while (e + 1 <= box[2] && test(y * W + e + 1)) e++;
        path.rect(x, y, e - x + 1, 1);
        x = e + 1;
      } else x++;
    }
  }
}
function edgePath(path, box, test, other) {
  // arestas onde test(i) e other(i,j) verdadeiro
  for (let y = box[1]; y <= box[3]; y++)
    for (let x = box[0]; x <= box[2]; x++) {
      const i = y * W + x;
      if (!test(i)) continue;
      if (x > 0 && other(i, i - 1)) {
        path.moveTo(x, y);
        path.lineTo(x, y + 1);
      }
      if (x < W - 1 && other(i, i + 1)) {
        path.moveTo(x + 1, y);
        path.lineTo(x + 1, y + 1);
      }
      if (y > 0 && other(i, i - W)) {
        path.moveTo(x, y);
        path.lineTo(x + 1, y);
      }
      if (y < H - 1 && other(i, i + W)) {
        path.moveTo(x, y + 1);
        path.lineTo(x + 1, y + 1);
      }
    }
}
/* Fronteiras de província como grafo único: cada borda entre duas províncias é traçada UMA vez
   (sem vãos nem linhas duplas) e simplificada em segmentos retos (visual angular, estilo HOI4). */
function buildChains(eps) {
  const VW = W + 1,
    NV = VW * (H + 1),
    head = new Int32Array(NV).fill(-1),
    eu = [],
    ev = [],
    ek = [],
    nx = [];
  const R = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : reg[y * W + x]);
  const addE = (u, v, a, b) => {
    if (a < 0 || b < 0 || a === b) return;
    const id = eu.length;
    eu.push(u);
    ev.push(v);
    ek.push(a < b ? a * 65536 + b : b * 65536 + a);
    nx.push(head[u]);
    nx.push(head[v]);
    head[u] = id * 2;
    head[v] = id * 2 + 1;
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      addE(y * VW + x, (y + 1) * VW + x, R(x - 1, y), R(x, y));
      addE(y * VW + x, y * VW + x + 1, R(x, y - 1), R(x, y));
    }
  const E = eu.length,
    term = new Uint8Array(NV),
    seen = new Uint8Array(E),
    path = new Path2D();
  for (let v = 0; v < NV; v++) {
    if (head[v] < 0) continue;
    let d = 0,
      k0 = -1,
      diff = 0;
    for (let i = head[v]; i >= 0; i = nx[i]) {
      d++;
      const e = i >> 1;
      if (k0 < 0) k0 = ek[e];
      else if (ek[e] !== k0) diff = 1;
    }
    term[v] = d !== 2 || diff ? 1 : 0;
  }
  const other = (e, v) => (eu[e] === v ? ev[e] : eu[e]);
  const walk = (s, e0) => {
    const pts = [s];
    let v = s,
      e = e0;
    for (;;) {
      seen[e] = 1;
      const w = other(e, v);
      pts.push(w);
      if (term[w]) break;
      let ne = -1;
      for (let i = head[w]; i >= 0; i = nx[i]) {
        const f = i >> 1;
        if (f !== e) {
          ne = f;
          break;
        }
      }
      if (ne < 0 || seen[ne]) break;
      v = w;
      e = ne;
    }
    return pts;
  };
  const X = (v) => v % VW,
    Y = (v) => (v / VW) | 0;
  const dp = (P, a, b, out) => {
    // Douglas-Peucker em P[a..b]; empilha índices mantidos (sem o primeiro)
    let best = -1,
      bd = eps * eps;
    const ax = X(P[a]),
      ay = Y(P[a]),
      bx = X(P[b]),
      by = Y(P[b]),
      dx = bx - ax,
      dy = by - ay,
      l2 = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const px = X(P[i]) - ax,
        py = Y(P[i]) - ay;
      let d;
      if (l2 === 0) d = px * px + py * py;
      else {
        const t = Math.max(0, Math.min(1, (px * dx + py * dy) / l2)),
          qx = px - t * dx,
          qy = py - t * dy;
        d = qx * qx + qy * qy;
      }
      if (d > bd) {
        bd = d;
        best = i;
      }
    }
    if (best < 0) {
      out.push(b);
      return;
    }
    dp(P, a, best, out);
    dp(P, best, b, out);
  };
  const emit = (P) => {
    let a = 0,
      b = P.length - 1;
    const keep = [0];
    if (P[0] === P[b] && b > 2) {
      // laço fechado: divide no ponto mais distante
      let m = 1,
        md = -1;
      for (let i = 1; i < b; i++) {
        const dx = X(P[i]) - X(P[0]),
          dy = Y(P[i]) - Y(P[0]),
          d = dx * dx + dy * dy;
        if (d > md) {
          md = d;
          m = i;
        }
      }
      dp(P, 0, m, keep);
      dp(P, m, b, keep);
    } else dp(P, 0, b, keep);
    path.moveTo(X(P[keep[0]]), Y(P[keep[0]]));
    for (let i = 1; i < keep.length; i++) path.lineTo(X(P[keep[i]]), Y(P[keep[i]]));
  };
  for (let v = 0; v < NV; v++) {
    if (!term[v]) continue;
    for (let i = head[v]; i >= 0; i = nx[i]) {
      const e = i >> 1;
      if (!seen[e]) emit(walk(v, e));
    }
  }
  for (let e = 0; e < E; e++) if (!seen[e]) emit(walk(eu[e], e));
  return path;
}
function buildStatic() {
  // campo de terra
  if (style === 'pixels') {
    {
      const f = fineNations(curWl, curSc),
        st = (4 / S) | 0;
      if (S > 4) {
        // Ultra: mais pixels que o raster-fonte (4x) -> reamostra com votação bilinear para suavizar as bordas
        fNat = new Uint16Array(NF);
        const FWf = W * 4,
          FHf = H * 4,
          k = 4 / S;
        for (let v = 0; v < FH; v++) {
          const sy = (v + 0.5) * k - 0.5,
            y0 = Math.floor(sy),
            fy = sy - y0;
          for (let u = 0; u < FW; u++) {
            const sx = (u + 0.5) * k - 0.5,
              x0 = Math.floor(sx),
              fx = sx - x0;
            let land = 0,
              bid = 0,
              bw = 0,
              i1 = 0,
              w1 = 0,
              i2 = 0,
              w2 = 0;
            for (let q = 0; q < 4; q++) {
              const x = Math.min(FWf - 1, Math.max(0, x0 + (q & 1))),
                y = Math.min(FHf - 1, Math.max(0, y0 + (q >> 1))),
                id = f[y * FWf + x],
                wt = (q & 1 ? fx : 1 - fx) * (q >> 1 ? fy : 1 - fy);
              if (!id) continue;
              land += wt;
              if (id === i1) w1 += wt;
              else if (id === i2) w2 += wt;
              else if (!i1) {
                i1 = id;
                w1 = wt;
              } else {
                i2 = id;
                w2 = wt;
              }
            }
            if (land >= 0.5) {
              if (i2 && w2 > w1) {
                bid = i2;
              } else bid = i1;
              fNat[v * FW + u] = bid;
            }
          }
        }
      } else if (st === 1) fNat = f;
      else {
        fNat = new Uint16Array(NF);
        const FWf = W * 4,
          h = st * st;
        for (let v = 0; v < FH; v++)
          for (let u = 0; u < FW; u++) {
            const cnt = new Map();
            let land = 0;
            for (let dy = 0; dy < st; dy++)
              for (let dx = 0; dx < st; dx++) {
                const id = f[(v * st + dy) * FWf + u * st + dx];
                if (id) {
                  land++;
                  cnt.set(id, (cnt.get(id) || 0) + 1);
                }
              }
            if (land * 4 >= h) {
              let b = 0,
                bc = 0;
              for (const [k, n] of cnt)
                if (n > bc) {
                  bc = n;
                  b = k;
                }
              fNat[v * FW + u] = b;
            }
          }
      }
    }
    fLand = new Uint8Array(NF);
    for (let p = 0; p < NF; p++) fLand[p] = fNat[p] ? 1 : 0;
    provPath = null;
    buildPix();
    return;
  }
  for (let i = 0; i < W * H; i++) IND[i] = LAND[i] ? 1 : 0;
  blurWin(IND, W, H, bL);
  blurWin(IND, W, H, bL1, 1);
  upWin(bL, W, H, 0, 0, FA, false);
  landPath = contour(FA, FW, FH, 0.5, 0, 0);
  provPath = buildChains(1);
  for (const g of regions) {
    g.fill = labelPath(g.box, (i) => reg[i] === g.id);
    g.line = g.fill;
  }
}
/* ---------- modo Pixels: mapa em pixels finos (1/S de célula), partição exata sem vãos ----------
   Cada pixel pertence a exatamente uma província (voto ponderado das 4 células vizinhas) e a uma nação (idem, pelo dono exibido).
   Bordas = pixels cujo vizinho pertence a outra província/nação/mar; o que se vê é exatamente o que se clica. */
let focusNat = 0,
  focusCont = -1; // foco num continente (quadro Continentes): o resto do mapa fica cinza
const outF = (r) => (focusNat ? r.nat !== focusNat : focusCont >= 0 && r.cont !== focusCont);
const C_FOC = 0xff36d7ff,
  C_FOCB = 0xff9aa6ad;
const grayc = (c) => {
  const r = c & 255,
    g = (c >>> 8) & 255,
    b = (c >>> 16) & 255,
    y = (r * 0.3 + g * 0.59 + b * 0.11) * 0.62 + 52;
  return (0xff000000 | (((y * 1.02) | 0) << 16) | ((y | 0) << 8) | ((y * 0.98) | 0)) >>> 0;
};
const C_LAND = 0xff3c2816,
  C_WHITE = 0xfffbf7f4,
  C_COAST = 0xff180d05;
function packColor(css) {
  const hx = /^#([0-9a-f]{6})$/i.exec(css);
  if (hx) {
    const v = parseInt(hx[1], 16);
    return (0xff000000 | ((v & 255) << 16) | (v & 0xff00) | (v >> 16)) >>> 0;
  } // cor própria do jogador: usada como está
  const m = /hsl\((\d+),(\d+)%,(\d+)%\)/.exec(css);
  if (!m) return C_LAND;
  const atl = mapTheme === 'atlas'; // mapa histórico: cores dessaturadas, como tinta antiga
  const h = +m[1] / 360,
    s = atl ? (+m[2] / 100) * 0.5 : +m[2] / 100,
    l = atl ? 0.3 + 0.36 * (+m[3] / 100) : +m[3] / 100,
    q = l < 0.5 ? l * (1 + s) : l + s - l * s,
    p = 2 * l - q;
  const f = (t) => {
    t = ((t % 1) + 1) % 1;
    return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
  };
  const R = Math.round(f(h + 1 / 3) * 255),
    G = Math.round(f(h) * 255),
    B = Math.round(f(h - 1 / 3) * 255);
  return (0xff000000 | (B << 16) | (G << 8) | R) >>> 0;
}
const lit = (c, s) => {
  const k = 1 + s / 100,
    r = (c & 255) * k,
    g = ((c >>> 8) & 255) * k,
    b = ((c >>> 16) & 255) * k;
  return (0xff000000 | ((b > 255 ? 255 : b | 0) << 16) | ((g > 255 ? 255 : g | 0) << 8) | (r > 255 ? 255 : r | 0)) >>> 0;
};
let shadeF = null,
  oceanC = null,
  oceanB = null;
function boxBlur(a, w, h, r, wrap) {
  const t = new Float32Array(a.length),
    o = new Float32Array(a.length),
    n = 2 * r + 1;
  const X = wrap ? (x) => ((x % w) + w) % w : (x) => Math.max(0, Math.min(w - 1, x)),
    Y = wrap ? (y) => ((y % h) + h) % h : (y) => Math.max(0, Math.min(h - 1, y));
  for (let y = 0; y < h; y++) {
    let s = 0;
    for (let x = -r; x <= r; x++) s += a[y * w + X(x)];
    for (let x = 0; x < w; x++) {
      t[y * w + x] = s / n;
      s += a[y * w + X(x + r + 1)] - a[y * w + X(x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += t[Y(y) * w + x];
    for (let y = 0; y < h; y++) {
      o[y * w + x] = s / n;
      s += t[Y(y + r + 1) * w + x] - t[Y(y - r) * w + x];
    }
  }
  return o;
}
// relevo procedural (sombreado de terreno + neve nos polos); ligado nos gráficos Médio/Alto
function buildRelief() {
  buildTerShade();
  return; // relevo só no tema Terrenos (o mar tem textura nos outros)
  if (!GFX[gfx].rel || !fLand) {
    shadeF = null;
    return;
  }
  const hh = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) hh[y * W + x] = fbm(x * 0.045, y * 0.06, 3) + fbm(x * 0.16, y * 0.2, 9) * 0.4;
  const sh = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - 1),
        y0 = Math.max(0, y - 1),
        x1 = Math.min(W - 1, x + 1),
        y1 = Math.min(H - 1, y + 1);
      const lat = Math.abs(84 - y * 0.5),
        snow = Math.max(0, Math.min(1, (lat - 60) / 14)) * 0.3;
      sh[y * W + x] = ((hh[y0 * W + x0] - hh[y1 * W + x1]) * 7 + (hh[y * W + x] - 0.55) * 0.5 + snow) * 100;
    }
  shadeF = new Int8Array(NF);
  for (let v = 0; v < FH; v++) {
    const gy = Math.max(0, Math.min(H - 1.001, (v + 0.5) / S - 0.5)),
      y0 = gy | 0,
      fy = gy - y0;
    for (let u = 0; u < FW; u++) {
      const p = v * FW + u;
      if (!fLand[p]) continue;
      const gx = Math.max(0, Math.min(W - 1.001, (u + 0.5) / S - 0.5)),
        x0 = gx | 0,
        fx = gx - x0,
        i = y0 * W + x0;
      const s = (sh[i] * (1 - fx) + sh[i + 1] * fx) * (1 - fy) + (sh[i + W] * (1 - fx) + sh[i + W + 1] * fx) * fy;
      shadeF[p] = Math.max(-30, Math.min(40, s));
    }
  }
}
// oceano: águas rasas perto da costa e textura de ondas
function buildOcean() {
  if (!GOV.sea || !LAND) {
    oceanC = null;
    oceanB = null;
    return;
  }
  const OW = W * 2,
    OH = H * 2,
    a = new Float32Array(W * H);
  for (let i = 0; i < a.length; i++) a[i] = LAND[i] ? 1 : 0;
  const m = boxBlur(boxBlur(a, W, H, 3, true), W, H, 3, true);
  const KX = (Math.PI * 2 * 92) / W,
    KY = (Math.PI * 2 * 28) / H,
    pn = (x, y) => {
      const u = x / W,
        v = y / H;
      return (
        fbm(x * 0.09, y * 0.12, 31) * (1 - u) * (1 - v) +
        fbm((x - W) * 0.09, y * 0.12, 31) * u * (1 - v) +
        fbm(x * 0.09, (y - H) * 0.12, 31) * (1 - u) * v +
        fbm((x - W) * 0.09, (y - H) * 0.12, 31) * u * v
      );
    }; // ruído e ondas periódicos: sem emenda onde o mapa dá a volta (Pacífico)
  oceanC = document.createElement('canvas');
  oceanC.width = OW;
  oceanC.height = OH;
  const g = oceanC.getContext('2d'),
    img = g.createImageData(OW, OH),
    px = new Uint32Array(img.data.buffer);
  const tat = mapTheme === 'atlas',
    tm = mapTheme === 'terreno',
    D = tat ? [176, 194, 190] : tm ? [150, 184, 206] : light ? [150, 194, 228] : [7, 24, 42],
    S2 = tat ? [228, 228, 212] : tm ? [205, 226, 238] : light ? [190, 224, 242] : [20, 76, 104];
  for (let oy = 0; oy < OH; oy++)
    for (let ox = 0; ox < OW; ox++) {
      const x = ox / 2,
        y = oy / 2,
        t = Math.min(1, m[(y | 0) * W + (x | 0)] * 2.4),
        n = waves ? pn(x, y) - 0.5 : 0,
        w = waves ? Math.sin(x * KX + y * KY + n * 14) * 0.5 + 0.5 : 0,
        k = waves ? (n * 12 + w * 2.2) * (light ? 0.6 : 1) : 0;
      const r = D[0] + (S2[0] - D[0]) * t + k,
        gg = D[1] + (S2[1] - D[1]) * t + k,
        b = D[2] + (S2[2] - D[2]) * t + k * 1.2;
      px[oy * OW + ox] = (0xff000000 | ((b < 0 ? 0 : b > 255 ? 255 : b | 0) << 16) | ((gg < 0 ? 0 : gg > 255 ? 255 : gg | 0) << 8) | (r < 0 ? 0 : r > 255 ? 255 : r | 0)) >>> 0;
    }
  g.putImageData(img, 0, 0);
  if (tat) {
    g.strokeStyle = 'rgba(70,95,105,.2)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = 0; x <= OW; x += OW / 36) {
      g.moveTo(x, 0);
      g.lineTo(x, OH);
    }
    for (let y = 0; y <= OH; y += OH / 14.2) {
      g.moveTo(0, y);
      g.lineTo(OW, y);
    }
    g.stroke();
    g.strokeStyle = 'rgba(70,95,105,.16)';
    let sd = 7;
    const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    g.beginPath();
    for (let i = 0; i < 34; i++) {
      const x = rnd() * OW,
        y = rnd() * OH,
        a = rnd() * 6.283,
        L = OW * (0.15 + rnd() * 0.3);
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L);
    }
    g.stroke();
  } // atlas: graticula e rotas marítimas finas
  oceanB = null;
  if (window.createImageBitmap)
    createImageBitmap(oceanC)
      .then((b) => {
        oceanB = b;
        mapDirty = true;
      })
      .catch(() => {});
}
const fogLit = (c) => {
  const r = c & 255,
    g = (c >>> 8) & 255,
    b = (c >>> 16) & 255,
    m = (r + g + b) / 3,
    k = 1.18,
    f = (x) => Math.max(0, Math.min(255, ((m + (x - m) * k) * 0.9) | 0));
  return (0xff000000 | (f(b) << 16) | (f(g) << 8) | f(r)) >>> 0;
}; // névoa de guerra: setor com tropas ocultas fica um pouco mais saturado e só levemente mais escuro
const darken = (c, k) => (0xff000000 | (((((c >>> 16) & 255) * k) | 0) << 16) | (((((c >>> 8) & 255) * k) | 0) << 8) | (((c & 255) * k) | 0)) >>> 0;
const vIds = [0, 0, 0, 0],
  vDs = [0, 0, 0, 0],
  vWs = [0, 0, 0, 0];
let vr = -1,
  vd = 0;
const pixFix = new Map(); // pixel fino -> setor, onde o voto cairia no pedaço do outro lado da água (setores partidos, ver fixPieces)
function votePix(u, v) {
  if (pixFix.size) {
    const s = pixFix.get(v * FW + u);
    if (s !== undefined) {
      vr = s;
      vd = disp[regions[s].cells[0]];
      return;
    }
  }
  const fn = fNat[v * FW + u],
    cx = (u + 0.5) / S - 0.5,
    cy = (v + 0.5) / S - 0.5,
    i0 = Math.floor(cx),
    j0 = Math.floor(cy),
    fx = cx - i0,
    fy = cy - j0;
  let n = 0;
  for (let k = 0; k < 4; k++) {
    const x = i0 + (k & 1),
      y = j0 + (k >> 1);
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const cc = y * W + x;
    if (ORIG[cc] !== fn) continue;
    vIds[n] = reg[cc];
    vDs[n] = disp[cc];
    vWs[n] = (k & 1 ? fx : 1 - fx) * (k >> 1 ? fy : 1 - fy) + 1e-6;
    n++;
  }
  for (let pass = 0; !n && pass < 2; pass++) {
    let bd = 1e9;
    const RR = pass ? 10 : 4;
    for (let dy = -RR; dy <= RR; dy++)
      for (let dx = -RR; dx <= RR; dx++) {
        const x = Math.round(cx) + dx,
          y = Math.round(cy) + dy;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const cc = y * W + x;
        if (!LAND[cc] || (pass === 0 && ORIG[cc] !== fn)) continue;
        const d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
        if (d < bd) {
          bd = d;
          vIds[0] = reg[cc];
          vDs[0] = disp[cc];
          vWs[0] = 1;
          n = 1;
        }
      }
  }
  if (!n) {
    vr = -1;
    vd = 0;
    return;
  }
  let br = -1,
    bw = -1,
    bdn = 0,
    bdw = -1;
  for (let a = 0; a < n; a++) {
    let sr = 0,
      sd = 0;
    for (let b = 0; b < n; b++) {
      if (vIds[b] === vIds[a]) sr += vWs[b];
      if (vDs[b] === vDs[a]) sd += vWs[b];
    }
    if (sr > bw) {
      bw = sr;
      br = vIds[a];
    }
    if (sd > bdw) {
      bdw = sd;
      bdn = vDs[a];
    }
  }
  vr = br;
  vd = bdn;
}
// tema "Terrenos": a cor do chão vem do terreno do setor, com um tom leve da nação por cima
const TERC = [
  [190, 214, 104],
  [34, 116, 58],
  [150, 112, 84],
  [234, 190, 96],
  [214, 232, 248],
]; // uma cor bem distinta por terreno: planície, floresta, montanha, deserto, tundra
const terMix = (t, c) => {
  const k = 0.3,
    cr = c & 255,
    cg = (c >>> 8) & 255,
    cb = (c >>> 16) & 255;
  return (0xff000000 | (((t[2] * (1 - k) + cb * k) | 0) << 16) | (((t[1] * (1 - k) + cg * k) | 0) << 8) | ((t[0] * (1 - k) + cr * k) | 0)) >>> 0;
};
function pixColor(u, v) {
  const p = v * FW + u;
  if (!fLand[p]) return 0;
  const d = fDisp[p],
    r = fReg[p];
  let base = d ? natRGB[d] : C_LAND;
  if (mapTheme === 'terreno' && d && r >= 0) {
    const t = TERC[regions[r].ter];
    base = (0xff000000 | (t[2] << 16) | (t[1] << 8) | t[0]) >>> 0;
  } // mapa de terreno: cor pura do terreno (sem misturar com a cor do país nem escurecer)
  if ((focusNat && d && d !== focusNat) || (focusCont >= 0 && d && r >= 0 && regions[r].cont !== focusCont)) base = grayc(base);
  else if (fogOn && d && r >= 0 && regions[r].fg) base = fogLit(base);
  if (focusNat && r >= 0 && d === focusNat && regions[r].stripe && ((u + v) & 3) < 2) base = darken(base, 0.68);
  let fE = false;
  if (shadeF && mapTheme !== 'terreno') {
    const sv = shadeF[p];
    if (sv) base = lit(base, sv);
  }
  if (fogOn && r >= 0 && regions[r].fg) base = darken(base, 0.5);
  let nat = false,
    prov = false;
  for (let k = 0; k < 4; k++) {
    let q;
    if (k === 0) {
      if (u === 0) continue;
      q = p - 1;
    } else if (k === 1) {
      if (u === FW - 1) continue;
      q = p + 1;
    } else if (k === 2) {
      if (v === 0) continue;
      q = p - FW;
    } else {
      if (v === FH - 1) continue;
      q = p + FW;
    }
    if (!fLand[q]) return C_COAST;
    const dq = fDisp[q];
    if (focusNat && (d === focusNat || dq === focusNat) && (dq !== d || (d === focusNat && fReg[q] !== r && regions[r].stripe && regions[fReg[q]] && regions[fReg[q]].stripe)))
      fE = true;
    if (dq !== d) {
      if (pixBW === 2 || d > dq) nat = true;
    } else if (pixProv && fReg[q] !== r && r > fReg[q]) prov = true;
  }
  if (fE) return C_FOC;
  if (nat) return focusNat ? C_FOCB : C_WHITE;
  if (prov) return darken(base, pixProv === 1 ? 0.8 : 0.6);
  if (r >= 0 && regions[r].stripe && ((u + v) & 3) < 2) return darken(base, 0.68); // setor em impasse: listras diagonais no tom de cada lado (conquistado x a conquistar)
  return base;
}
// copia só o retângulo para um ImageData pequeno e o grava inteiro: o putImageData com retângulo "sujo" (4 últimos argumentos) falha no Safari/iOS, e as mudanças de dono ficavam sem aparecer
let _pr = null;
function putRect(g, src, stride, x0, y0, w, h) {
  if (w <= 0 || h <= 0) return;
  if (!_pr || _pr.width !== w || _pr.height !== h) _pr = new ImageData(w, h);
  const d = new Uint32Array(_pr.data.buffer);
  for (let j = 0; j < h; j++) {
    const o = (y0 + j) * stride + x0;
    d.set(src.subarray(o, o + w), j * w);
  }
  g.putImageData(_pr, x0, y0);
}
function paintPix(u0, v0, u1, v1) {
  u0 = Math.max(0, u0);
  v0 = Math.max(0, v0);
  u1 = Math.min(FW - 1, u1);
  v1 = Math.min(FH - 1, v1);
  if (u1 < u0 || v1 < v0) return;
  for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) f32[v * FW + u] = pixColor(u, v);
  putRect(fCtx, f32, FW, u0, v0, u1 - u0 + 1, v1 - v0 + 1);
}
function buildPix() {
  fReg = new Int16Array(NF).fill(-1);
  fDisp = new Int16Array(NF);
  pixFix.clear();
  for (let v = 0; v < FH; v++)
    for (let u = 0; u < FW; u++) {
      const p = v * FW + u;
      if (fLand[p]) {
        votePix(u, v);
        if (vr < 0) {
          fLand[p] = 0;
          fNat[p] = 0;
          continue;
        }
        fReg[p] = vr;
        fDisp[p] = vd;
      }
    }
  for (const [p, s] of fixPieces(fReg, FW, regions)) {
    pixFix.set(p, s);
    fReg[p] = s;
    fDisp[p] = disp[regions[s].cells[0]];
  }
  natRGB = nations.map((n) => (n ? packColor(n.color) : 0));
  fineC = document.createElement('canvas');
  fineC.width = FW;
  fineC.height = FH;
  fCtx = fineC.getContext('2d');
  fineC.addEventListener('contextrestored', () => {
    pixRow = 0;
    hiRow = -1;
    mapDirty = true;
    lastRender = 0;
  }); // GPU reiniciou (suspensão, troca de monitor, driver): o raster base voltava em branco e só a área que mudava era repintada
  buildRelief();
  fImg = new ImageData(FW, FH);
  f32 = new Uint32Array(fImg.data.buffer);
  pixDirty.clear();
  pixBW = cam.k < S ? 2 : 1;
  pixProv = provLvl();
  for (let v = 0; v < FH; v++) for (let u = 0; u < FW; u++) f32[v * FW + u] = pixColor(u, v);
  fCtx.putImageData(fImg, 0, 0);
  pixRow = FH;
  landPath = new Path2D();
}
// atualiza o que mudou (células que trocaram de dono e mudança de espessura das bordas com o zoom), com orçamento de tempo
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && fineC) {
    pixRow = 0;
    mapDirty = true;
    lastRender = 0;
  }
}); // ao voltar para a janela, repinta o raster base (a GPU pode ter descartado o canvas)
let sweepP = 0;
function pixSweep() {
  // rede de segurança: com a fila vazia, reconfere aos poucos todos os pixels finos (voto atual x cor guardada). Se algum ficou com a cor do antigo dono
  // (ponta de costa, ilhota, setor conquistado por inteiro), corrige. Um passe completo leva alguns segundos e custa ~3 ms a cada 100 ms.
  if (fLand && fDisp && !pixDirty.size && !document.hidden) {
    const sweepEnd = performance.now() + 3;
    let fixed = 0;
    while (performance.now() < sweepEnd) {
      for (let k = 0; k < 600; k++) {
        const p = sweepP++;
        if (sweepP >= NF) sweepP = 0;
        if (!fLand[p]) continue;
        const u = p % FW,
          v = (p / FW) | 0;
        votePix(u, v);
        if (vr >= 0 && vd !== fDisp[p]) {
          fDisp[p] = vd;
          glCell(u - 1, v - 1, u + 1, v + 1);
          paintPix(u - 2, v - 2, u + 2, v + 2);
          if (hiOk) hiDirty.add(((v / S) | 0) * W + ((u / S) | 0));
          fixed++;
        }
      }
    }
    if (fixed) mapDirty = true;
  }
}
setInterval(pixSweep, 100); // roda sozinha, mesmo com o mapa parado (o renderMap só roda quando algo muda)
function pixUpdate() {
  if (!fineC) return;
  const t0 = performance.now();
  const bw = cam.k < S ? 2 : 1,
    pv = provLvl();
  if (bw !== pixBW || pv !== pixProv) {
    if (performance.now() - camT > 350) {
      pixBW = bw;
      pixProv = pv;
      pixRow = 0;
    } else mapDirty = true;
  } // só repinta tudo quando o zoom assenta (evita travadas ao dar zoom)
  for (const c of pixDirty) {
    pixDirty.delete(c);
    const x = c % W,
      y = (c / W) | 0,
      u0 = x * S - 2,
      v0 = y * S - 2,
      u1 = x * S + S + 1,
      v1 = y * S + S + 1;
    for (let v = Math.max(0, v0); v <= Math.min(FH - 1, v1); v++)
      for (let u = Math.max(0, u0); u <= Math.min(FW - 1, u1); u++) {
        const p = v * FW + u;
        if (fLand[p]) {
          votePix(u, v);
          fDisp[p] = vd;
        }
      }
    glCell(u0, v0, u1, v1);
    paintPix(u0 - 1, v0 - 1, u1 + 1, v1 + 1);
    if (hiOk || hiRow >= 0) hiDirty.add(c); // a camada em alta resolução lê fDisp: se ela já foi pintada (ou está sendo) com o valor antigo, refaz esta célula
    if (performance.now() - t0 > 10) break;
  }
  let nr = 0;
  while (!hiOk && !glOn && pixRow < FH && (nr === 0 || performance.now() - t0 < 12)) {
    nr++;
    const e = Math.min(FH - 1, pixRow + 79);
    paintPix(0, pixRow, FW - 1, e);
    pixRow = e + 1;
  }
}
/* ---------- zoom próximo: reamostra o mapa em resolução de tela ----------
   Com muito zoom cada pixel fino do raster vira um bloco grande (serrilhado). Aqui o mapa visível é refeito por pixel de tela:
   costa = limiar de 50% da cobertura de terra interpolada; província/nação = voto ponderado dos 4 pixels finos vizinhos (bordas viram diagonais suaves).
   É refeito em faixas, só com a câmera parada, e as trocas de dono atualizam só o retângulo afetado. */
let hiC = null,
  hiI = null,
  hi32 = null,
  hiRow = -1,
  hiOk = false,
  hiBuilt = null,
  hiLast = {x: 0, y: 0, k: 0},
  hiAt = 0,
  hiSig = '',
  hiNat = null,
  hiReg = null;
const hiDirty = new Set();
let hL = new Uint8Array(0),
  hR = new Int16Array(0),
  hD = new Int16Array(0),
  hUT = new Int32Array(0),
  hWX = new Float32Array(0);
const hVT = new Int32Array(6),
  hWY = new Float32Array(6),
  kR = new Int16Array(40),
  kD = new Int16Array(40),
  kRW = new Float32Array(40),
  kDW = new Float32Array(40);
const hiWant = () => gfx === 'ultra' && glOK !== true && style === 'pixels' && !!fReg && phase !== 'menu' && cam.k / S >= 1.6;
/* ---------- Ultra: mapa desenhado na GPU (WebGL2) ----------
   O servidor de pixels finos (fReg/fDisp) vira textura; a cada quadro, para cada pixel da tela, a GPU faz o mesmo voto ponderado do reamostrador
   (costa, setor, nação) e pinta cores, fronteiras, listras, foco, névoa e os realces (hover/seleção) a partir do MESMO campo de pixels.
   Resultado: zoom e arrasto sem "recarregar" a qualidade, e contornos exatamente sobre os mesmos pixels do preenchimento. */
let glOK = null,
  glOn = false,
  glC = null,
  glG = null,
  glP1 = null,
  glP2 = null,
  glTex = {},
  glFbo = null,
  glSrc = null,
  glSig = '',
  glVer = 0,
  glSz = '',
  glTW = 1024,
  glHl = new Map(),
  glHlCur = new Map(),
  hlRec = false;
const GL_VS = '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}';
const GL_F1 = `#version 300 es
precision highp float;precision highp int;precision highp usampler2D;
uniform usampler2D uF;uniform vec2 uRes,uCam;uniform float uK,uS,uDpr;uniform ivec2 uFS;out uvec4 o;
int wrapI(int a,int m){return a-m*int(floor(float(a)/float(m)));}
ivec4 ft(int u,int v){return ivec4(texelFetch(uF,ivec2(wrapI(u,uFS.x),wrapI(v,uFS.y)),0));}
void main(){
  float xc=gl_FragCoord.x/uDpr,yc=(uRes.y-gl_FragCoord.y)/uDpr,inv=uS/uK,fx=(xc-uCam.x)*inv-.5,fy=(yc-uCam.y)*inv-.5;
  int u0=int(floor(fx)),v0=int(floor(fy));
  int rid[36];int did[36];float wt[36];int n=0;float tot=0.,land=0.;
  for(int ty=0;ty<6;ty++){int vv=v0-2+ty;float wy=max(0.,1.-abs(float(vv)-fy)/1.5);if(wy==0.)continue;
    for(int tx=0;tx<6;tx++){int uu=u0-2+tx;float w=wy*max(0.,1.-abs(float(uu)-fx)/1.5);if(w==0.)continue;tot+=w;
      ivec4 p=ft(uu,vv);int rg=p.r+p.g*256;if(rg==0)continue;land+=w;rid[n]=rg;did[n]=p.b;wt[n]=w;n++;}}
  // costa: interpolação bilinear do raster (preserva ilhas, canais e detalhes finos); o voto largo só suaviza as divisas entre setores
  {float wx=fx-float(u0),wy1=fy-float(v0);
    float bil=(ft(u0,v0).r+ft(u0,v0).g>0?(1.-wx)*(1.-wy1):0.)+(ft(u0+1,v0).r+ft(u0+1,v0).g>0?wx*(1.-wy1):0.)+(ft(u0,v0+1).r+ft(u0,v0+1).g>0?(1.-wx)*wy1:0.)+(ft(u0+1,v0+1).r+ft(u0+1,v0+1).g>0?wx*wy1:0.);
    if(bil<.5||n==0){o=uvec4(0u);return;}}
  int br=0,bd=0;float bwr=-1.,bwd=-1.;
  for(int i=0;i<n;i++){float sr=0.;for(int j=0;j<n;j++){if(rid[j]==rid[i])sr+=wt[j];}
    if(sr>bwr){bwr=sr;br=rid[i];}}
  for(int i=0;i<n;i++)if(rid[i]==br){float sd=0.;for(int j=0;j<n;j++)if(rid[j]==br&&did[j]==did[i])sd+=wt[j];if(sd>bwd){bwd=sd;bd=did[i];}} // a nação sai do MESMO setor vencedor: sem fatias soltas entre setores
  o=uvec4(uint(br&255),uint(br>>8),uint(bd),1u);
}`;
const GL_F2 = `#version 300 es
precision highp float;precision highp int;precision highp usampler2D;
uniform usampler2D uC;uniform sampler2D uPal,uTA,uTF,uTS;uniform vec3 uTer[8];uniform vec2 uRes;uniform float uDpr;uniform int uFocus,uProv,uTW;uniform bool uTerM;out vec4 o;
ivec4 cf(ivec2 p){p=clamp(p,ivec2(0),ivec2(uRes)-1);return ivec4(texelFetch(uC,p,0));}
vec4 tab(sampler2D t,int r){return texelFetch(t,ivec2(r%uTW,r/uTW),0);}
vec3 gray(vec3 c){float y=(c.r*.3+c.g*.59+c.b*.11)*.62+.2039;return vec3(y*.98,y,y*1.02);}
vec3 fogLit(vec3 c){float m=(c.r+c.g+c.b)/3.;return clamp((vec3(m)+(c-vec3(m))*1.18)*.9,0.,1.);}
void main(){
  ivec2 fc=ivec2(gl_FragCoord.xy);ivec4 c=cf(fc);if(c.a==0){o=vec4(0.);return;}
  int r=c.r+c.g*256-1,d=c.b;vec4 ta=tab(uTA,r);
  vec3 base=texelFetch(uPal,ivec2(d,0),0).rgb;
  int tb=int(ta.b*255.+.5);
  bool grayed=(uFocus>0&&d>0&&d!=uFocus)||(d>0&&tb>=128);
  if(uTerM&&d>0){base=uTer[tb&127];}
  if(grayed)base=gray(base);
  if(!grayed&&ta.g>.5)base=fogLit(base);
  int off=max(1,int(uDpr+.5));
  ivec2 dirs[4]=ivec2[4](ivec2(-1,0),ivec2(1,0),ivec2(0,-1),ivec2(0,1));
  bool coast=false,nat=false,prov=false,fe=false;
  for(int q=0;q<4;q++){ivec4 n=cf(fc+dirs[q]*off);if(n.a==0){coast=true;break;}
    int dq=n.b,rq=n.r+n.g*256-1;
    if(dq!=d){nat=true;if(uFocus>0&&(d==uFocus||dq==uFocus))fe=true;}else if(uProv>0&&rq!=r&&r>rq)prov=true;}
  vec3 col=base;
  int xi=int(floor(gl_FragCoord.x/uDpr)),yi=int(floor((uRes.y-gl_FragCoord.y)/uDpr));
  if(coast)col=vec3(5.,13.,24.)/255.;else if(fe)col=vec3(1.,.843,.212);
  else if(nat)col=uFocus>0?vec3(.678,.651,.604):vec3(.957,.969,.984);
  else if(prov)col=base*(uProv==1?.8:.6);
  else if(ta.r>.5&&((xi+yi)&7)<4)col=base*.68;
  vec4 hf=tab(uTF,r);if(hf.a>0.)col=mix(col,hf.rgb,hf.a);
  float w=ta.a*255./40.;
  if(w>0.){vec4 hs=tab(uTS,r);float dd=max(1.,w*.8*uDpr);bool edge=false;
    for(int k=0;k<8;k++){float a=float(k)*.785398;ivec4 n=cf(fc+ivec2(round(vec2(cos(a),sin(a))*dd)));if(n.a==0||n.r+n.g*256-1!=r){edge=true;break;}}
    if(edge)col=mix(col,hs.rgb,hs.a);}
  o=vec4(col,1.);
}`;
function glInit() {
  if (glOK !== null) return glOK;
  glOK = false;
  try {
    glC = document.createElement('canvas');
    glC.width = glC.height = 16;
    const g = glC.getContext('webgl2', {alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true});
    if (!g || NN > 255) return false;
    glG = g;
    glC.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      glOK = false;
      glOn = false;
      mapDirty = true;
      lastRender = 0;
      console.warn('WebGL do mapa perdeu o contexto: voltando ao modo normal');
    }); // placa de vídeo reiniciou / hibernou: sem isso o mapa ficava em branco
    glC.addEventListener('webglcontextrestored', () => {
      glOK = null;
      glC = glG = glP1 = glP2 = glFbo = glSrc = null;
      glTex = {};
      glSig = '';
      glSz = '';
      mapDirty = true;
    });
    const mk = (fs) => {
      const p = g.createProgram();
      for (const [t, s] of [
        [g.VERTEX_SHADER, GL_VS],
        [g.FRAGMENT_SHADER, fs],
      ]) {
        const sh = g.createShader(t);
        g.shaderSource(sh, s);
        g.compileShader(sh);
        if (!g.getShaderParameter(sh, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(sh));
        g.attachShader(p, sh);
      }
      g.linkProgram(p);
      if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
      return p;
    };
    glP1 = mk(GL_F1);
    glP2 = mk(GL_F2);
    glOK = true;
  } catch (e) {
    console.warn('WebGL do mapa indisponível:', e);
    glOK = false;
  }
  return glOK;
}
function glTexMk(name, w, h, ifmt, fmt, type, filter) {
  const g = glG,
    t = g.createTexture();
  g.bindTexture(g.TEXTURE_2D, t);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
  g.texImage2D(g.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null);
  if (glTex[name]) g.deleteTexture(glTex[name].t);
  glTex[name] = {t, w, h};
  return t;
}
function glPackRect(u0, v0, u1, v1) {
  const w = u1 - u0 + 1,
    h = v1 - v0 + 1,
    b = new Uint8Array(w * h * 4);
  let o = 0;
  for (let v = v0; v <= v1; v++)
    for (let u = u0; u <= u1; u++) {
      const p = v * FW + u,
        r = fLand[p] && fReg[p] >= 0 ? fReg[p] + 1 : 0;
      b[o++] = r & 255;
      b[o++] = r >> 8;
      b[o++] = fDisp[p];
      b[o++] = 0;
    }
  return b;
}
function glUpload() {
  // textura do raster fino (regiao+1 em RG, nação em B)
  const g = glG;
  glTexMk('F', FW, FH, g.RGBA8UI, g.RGBA_INTEGER, g.UNSIGNED_BYTE);
  g.bindTexture(g.TEXTURE_2D, glTex.F.t);
  g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
  for (let v = 0; v < FH; v += 256) {
    const v1 = Math.min(FH - 1, v + 255);
    g.texSubImage2D(g.TEXTURE_2D, 0, 0, v, FW, v1 - v + 1, g.RGBA_INTEGER, g.UNSIGNED_BYTE, glPackRect(0, v, FW - 1, v1));
  }
  glSrc = fReg;
  glVer++;
}
function glCell(u0, v0, u1, v1) {
  if (!glG || !glTex.F || glSrc !== fReg) return;
  u0 = Math.max(0, u0);
  v0 = Math.max(0, v0);
  u1 = Math.min(FW - 1, u1);
  v1 = Math.min(FH - 1, v1);
  if (u1 < u0 || v1 < v0) return;
  const g = glG;
  g.bindTexture(g.TEXTURE_2D, glTex.F.t);
  g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
  g.texSubImage2D(g.TEXTURE_2D, 0, u0, v0, u1 - u0 + 1, v1 - v0 + 1, g.RGBA_INTEGER, g.UNSIGNED_BYTE, glPackRect(u0, v0, u1, v1));
  glVer++;
}
const cssCache = new Map();
function cssRGBA(s) {
  let o = cssCache.get(s);
  if (o) return o;
  let m;
  if ((m = /^#([0-9a-f]{3})$/i.exec(s))) o = [...m[1]].map((x) => parseInt(x + x, 16) / 255).concat(1);
  else if ((m = /^#([0-9a-f]{6})$/i.exec(s))) o = [0, 2, 4].map((i) => parseInt(m[1].substr(i, 2), 16) / 255).concat(1);
  else if ((m = /^rgba?\(([^)]+)\)$/.exec(s))) {
    const p = m[1].split(',').map(Number);
    o = [p[0] / 255, p[1] / 255, p[2] / 255, p.length > 3 ? p[3] : 1];
  } else o = [1, 1, 1, 1];
  cssCache.set(s, o);
  return o;
}
function grayCss(s) {
  const c = cssRGBA(s),
    y = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) * 0.62 + 0.2;
  return `rgba(${(y * 250) | 0},${(y * 255) | 0},${(y * 255) | 0},${c[3]})`;
}
function glHlAdd(r, fa, stroke, w) {
  let e = glHl.get(r.id);
  if (!e) {
    e = {f: null, s: null, w: 0};
    glHl.set(r.id, e);
  }
  if (fa) {
    const n = cssRGBA(fa);
    if (!e.f) e.f = n.slice();
    else {
      const a = n[3] + e.f[3] * (1 - n[3]);
      if (a > 0) for (let i = 0; i < 3; i++) e.f[i] = (n[i] * n[3] + e.f[i] * e.f[3] * (1 - n[3])) / a;
      e.f[3] = a;
    }
  }
  if (stroke) {
    e.s = cssRGBA(stroke);
    e.w = w;
  }
}
function glRender() {
  const g = glG,
    cwD = Math.max(1, Math.round(cw * dpr)),
    chD = Math.max(1, Math.round(ch * dpr));
  if (glSrc !== fReg || !glTex.F) glUpload();
  const sz = cwD + 'x' + chD;
  if (sz !== glSz) {
    glSz = sz;
    glC.width = cwD;
    glC.height = chD;
    glTexMk('C', cwD, chD, g.RGBA8UI, g.RGBA_INTEGER, g.UNSIGNED_BYTE);
    if (!glFbo) glFbo = g.createFramebuffer();
    g.bindFramebuffer(g.FRAMEBUFFER, glFbo);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, glTex.C.t, 0);
    glSig = '';
  }
  const nR = regions.length,
    rows = Math.ceil(nR / glTW) || 1;
  if (!glTex.TA || glTex.TA.h !== rows) {
    for (const k of ['TA', 'TF', 'TS']) glTexMk(k, glTW, rows, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE);
    glTexMk('P', 256, 1, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE);
  }
  const sig = [cam.x, cam.y, cam.k, cwD, chD, dpr, glVer].join();
  g.bindVertexArray(null);
  if (sig !== glSig) {
    glSig = sig;
    g.bindFramebuffer(g.FRAMEBUFFER, glFbo);
    g.viewport(0, 0, cwD, chD);
    g.useProgram(glP1);
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D, glTex.F.t);
    g.uniform1i(g.getUniformLocation(glP1, 'uF'), 0);
    g.uniform2f(g.getUniformLocation(glP1, 'uRes'), cwD, chD);
    g.uniform2f(g.getUniformLocation(glP1, 'uCam'), cam.x, cam.y);
    g.uniform1f(g.getUniformLocation(glP1, 'uK'), cam.k);
    g.uniform1f(g.getUniformLocation(glP1, 'uS'), S);
    g.uniform1f(g.getUniformLocation(glP1, 'uDpr'), dpr);
    g.uniform2i(g.getUniformLocation(glP1, 'uFS'), FW, FH);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }
  // tabelas por setor: [listra, névoa, terreno, largura do traço], preenchimento e traço dos realces
  const A = new Uint8Array(glTW * rows * 4),
    Fb = new Uint8Array(glTW * rows * 4),
    Sb = new Uint8Array(glTW * rows * 4);
  for (let i = 0; i < nR; i++) {
    const r = regions[i],
      o = i * 4;
    A[o] = r.stripe ? 255 : 0;
    A[o + 1] = fogOn && r.fg ? 255 : 0;
    A[o + 2] = r.ter | 0 | (focusCont >= 0 && r.cont !== focusCont ? 128 : 0);
  }
  for (const [id, e] of glHlCur) {
    const o = id * 4;
    if (e.f) {
      Fb[o] = e.f[0] * 255;
      Fb[o + 1] = e.f[1] * 255;
      Fb[o + 2] = e.f[2] * 255;
      Fb[o + 3] = e.f[3] * 255;
    }
    if (e.s) {
      Sb[o] = e.s[0] * 255;
      Sb[o + 1] = e.s[1] * 255;
      Sb[o + 2] = e.s[2] * 255;
      Sb[o + 3] = e.s[3] * 255;
      A[o + 3] = Math.min(255, Math.round(e.w * 40));
    }
  }
  const up = (k, b, w, h) => {
    g.bindTexture(g.TEXTURE_2D, glTex[k].t);
    g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, b);
  };
  up('TA', A, glTW, rows);
  up('TF', Fb, glTW, rows);
  up('TS', Sb, glTW, rows);
  const pal = new Uint32Array(256);
  for (let d = 0; d < 256; d++) {
    let c = d && natRGB[d] ? natRGB[d] : C_LAND;
    if (focusNat && d && d !== focusNat) c = grayc(c);
    pal[d] = c;
  }
  up('P', new Uint8Array(pal.buffer), 256, 1);
  g.bindFramebuffer(g.FRAMEBUFFER, null);
  g.viewport(0, 0, cwD, chD);
  g.useProgram(glP2);
  const bt = (u, k, i) => {
    g.activeTexture(g.TEXTURE0 + i);
    g.bindTexture(g.TEXTURE_2D, glTex[k].t);
    g.uniform1i(g.getUniformLocation(glP2, u), i);
  };
  bt('uC', 'C', 0);
  bt('uPal', 'P', 1);
  bt('uTA', 'TA', 2);
  bt('uTF', 'TF', 3);
  bt('uTS', 'TS', 4);
  g.uniform2f(g.getUniformLocation(glP2, 'uRes'), cwD, chD);
  g.uniform1f(g.getUniformLocation(glP2, 'uDpr'), dpr);
  g.uniform1i(g.getUniformLocation(glP2, 'uFocus'), focusNat | 0);
  g.uniform1i(g.getUniformLocation(glP2, 'uProv'), pixProv);
  g.uniform1i(g.getUniformLocation(glP2, 'uTW'), glTW);
  g.uniform1i(g.getUniformLocation(glP2, 'uTerM'), mapTheme === 'terreno' ? 1 : 0);
  g.uniform3fv(
    g.getUniformLocation(glP2, 'uTer[0]'),
    new Float32Array([...TERC.flatMap((t) => [t[0] / 255, t[1] / 255, t[2] / 255]), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0].slice(0, 24)),
  );
  g.drawArrays(g.TRIANGLES, 0, 3);
}
function hiPaint(x0, y0, x1, y1) {
  x0 = Math.max(0, x0);
  y0 = Math.max(0, y0);
  x1 = Math.min(cw - 1, x1);
  y1 = Math.min(ch - 1, y1);
  if (x1 < x0 || y1 < y0) return;
  const bw = x1 - x0 + 3,
    bh = y1 - y0 + 3,
    n = bw * bh;
  if (hL.length < n) {
    hL = new Uint8Array(n);
    hR = new Int16Array(n);
    hD = new Int16Array(n);
  }
  const inv = S / cam.k,
    ox = cam.x,
    oy = cam.y,
    TR = 3; // núcleo triangular de raio 3 pixels finos (6x6 amostras): alisa degraus de vários pixels
  if (hUT.length < bw * 6) {
    hUT = new Int32Array(bw * 6);
    hWX = new Float32Array(bw * 6);
  }
  for (let i = 0; i < bw; i++) {
    const fx = (x0 - 1 + i + 0.5 - ox) * inv - 0.5,
      u0 = Math.floor(fx);
    for (let t = 0; t < 6; t++) {
      const uu = u0 - 2 + t;
      hUT[i * 6 + t] = ((uu % FW) + FW) % FW;
      hWX[i * 6 + t] = Math.max(0, 1 - Math.abs(uu - fx) / TR);
    }
  }
  for (let j = 0; j < bh; j++) {
    const fy = (y0 - 1 + j + 0.5 - oy) * inv - 0.5,
      v0 = Math.floor(fy);
    for (let t = 0; t < 6; t++) {
      const vv = v0 - 2 + t;
      hVT[t] = (((vv % FH) + FH) % FH) * FW;
      hWY[t] = Math.max(0, 1 - Math.abs(vv - fy) / TR);
    }
    const wy1 = fy - v0,
      wyb0 = 1 - wy1;
    for (let i = 0; i < bw; i++) {
      const id = j * bw + i,
        ib = i * 6;
      let land = 0,
        tot = 0,
        nr = 0,
        nd = 0;
      for (let ty = 0; ty < 6; ty++) {
        const wy = hWY[ty],
          row = hVT[ty];
        if (wy === 0) continue;
        for (let tx = 0; tx < 6; tx++) {
          const w = wy * hWX[ib + tx];
          if (w === 0) continue;
          tot += w;
          const p = row + hUT[ib + tx];
          if (!fLand[p]) continue;
          land += w;
          const r = fReg[p],
            d = fDisp[p];
          let q = 0;
          while (q < nr && kR[q] !== r) q++;
          if (q === nr) {
            kR[q] = r;
            kRW[q] = 0;
            nr++;
          }
          kRW[q] += w;
          q = 0;
          while (q < nd && kD[q] !== d) q++;
          if (q === nd) {
            kD[q] = d;
            kDW[q] = 0;
            nd++;
          }
          kDW[q] += w;
        }
      }
      let isl = false;
      if (land / tot < 0.5) {
        // ilhotas menores que o núcleo: mantém se a interpolação simples (4 amostras) diz que é terra
        if (land / tot >= 0.02) {
          const fx = (x0 - 1 + i + 0.5 - ox) * inv - 0.5,
            u0 = Math.floor(fx),
            wx = fx - u0,
            ua = ((u0 % FW) + FW) % FW,
            ub = ua + 1 === FW ? 0 : ua + 1,
            r0 = hVT[2],
            r1 = hVT[3];
          const bil = (fLand[r0 + ua] ? (1 - wx) * wyb0 : 0) + (fLand[r0 + ub] ? wx * wyb0 : 0) + (fLand[r1 + ua] ? (1 - wx) * wy1 : 0) + (fLand[r1 + ub] ? wx * wy1 : 0);
          isl = bil >= 0.5;
        }
        if (!isl) {
          hL[id] = 0;
          hR[id] = -1;
          hD[id] = 0;
          continue;
        }
      }
      let br = -1,
        bwr = -1,
        bd = 0,
        bwd = -1;
      for (let q = 0; q < nr; q++)
        if (kRW[q] > bwr) {
          bwr = kRW[q];
          br = kR[q];
        }
      for (let q = 0; q < nd; q++)
        if (kDW[q] > bwd) {
          bwd = kDW[q];
          bd = kD[q];
        }
      hL[id] = 1;
      hR[id] = br;
      hD[id] = bd;
    }
  }
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const id = (y - y0 + 1) * bw + (x - x0 + 1),
        o = y * cw + x;
      if (!hL[id]) {
        hi32[o] = 0;
        continue;
      }
      const d = hD[id],
        r = hR[id];
      let base = d ? natRGB[d] : C_LAND;
      if (mapTheme === 'terreno' && d && r >= 0) {
        const t = TERC[regions[r].ter];
        base = (0xff000000 | (t[2] << 16) | (t[1] << 8) | t[0]) >>> 0;
      }
      if ((focusNat && d && d !== focusNat) || (focusCont >= 0 && d && r >= 0 && regions[r].cont !== focusCont)) base = grayc(base);
      else if (fogOn && d && r >= 0 && regions[r].fg) base = fogLit(base);
      let col = base,
        nat = false,
        prov = false,
        coast = false,
        fE = false;
      for (let q = 0; q < 4; q++) {
        const nb = id + (q === 0 ? -1 : q === 1 ? 1 : q === 2 ? -bw : bw);
        if (!hL[nb]) {
          coast = true;
          break;
        }
        const dq = hD[nb];
        if (dq !== d) {
          nat = true;
          if (focusNat && (d === focusNat || dq === focusNat)) fE = true;
        } else if (pixProv && hR[nb] !== r && r > hR[nb]) prov = true;
      }
      if (coast) col = C_COAST;
      else if (fE) col = C_FOC;
      else if (nat) col = focusNat ? C_FOCB : C_WHITE;
      else if (prov) col = darken(base, pixProv === 1 ? 0.8 : 0.6);
      else if (r >= 0 && regions[r].stripe && ((x + y) & 7) < 4) col = darken(base, 0.68);
      hi32[o] = col;
    }
  putRect(hiC.getContext('2d'), hi32, cw, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
}
function hiStep(now) {
  if (!hiWant()) {
    hiOk = false;
    hiRow = -1;
    return;
  }
  if (hiLast.x !== cam.x || hiLast.y !== cam.y || hiLast.k !== cam.k) {
    hiLast = {x: cam.x, y: cam.y, k: cam.k};
    hiAt = now;
    hiOk = false;
    hiRow = -1;
    return;
  }
  if (now - hiAt < 90) return;
  const sig = [mapTheme, pixProv, cw, ch, S, gfx, focusNat, focusCont].join();
  if (hiRow < 0 || sig !== hiSig || hiNat !== natRGB || hiReg !== fReg) {
    hiSig = sig;
    hiNat = natRGB;
    hiReg = fReg;
    hiRow = 0;
    hiOk = false;
    hiDirty.clear();
    hiBuilt = {x: cam.x, y: cam.y, k: cam.k};
    if (!hiC || hiC.width !== cw || hiC.height !== ch) {
      hiC = document.createElement('canvas');
      hiC.width = cw;
      hiC.height = ch;
      hiI = new ImageData(cw, ch);
      hi32 = new Uint32Array(hiI.data.buffer);
    }
  }
  const t0 = performance.now();
  let adv = false;
  while (hiRow < ch && performance.now() - t0 < 10) {
    const e = Math.min(ch - 1, hiRow + 15);
    hiPaint(0, hiRow, cw - 1, e);
    hiRow = e + 1;
    adv = true;
  }
  if (adv && hiRow < ch) mapDirty = true;
  if (hiRow >= ch) {
    if (!hiOk) {
      hiOk = true;
      mapDirty = true;
    } else if (hiDirty.size) {
      const P = W * cam.k,
        Q = H * cam.k,
        k = cam.k,
        m = Math.ceil(k * 0.6) + 4; // o voto dos pixels finos vizinhos muda até ~0,5 célula além da célula trocada
      let n = 0;
      for (const c of hiDirty) {
        if (pixDirty.has(c)) continue;
        hiDirty.delete(c);
        const cx = c % W,
          cy = (c / W) | 0;
        for (let ci = -2; ci <= 2; ci++)
          for (let cj = -2; cj <= 2; cj++) {
            const sx = cam.x + ci * P + cx * k,
              sy = cam.y + cj * Q + cy * k;
            if (sx > cw + 4 || sx + k < -4 || sy > ch + 4 || sy + k < -4) continue;
            hiPaint(Math.floor(sx - m), Math.floor(sy - m), Math.ceil(sx + k + m), Math.ceil(sy + k + m));
          }
        mapDirty = true;
        if (++n >= 6 || performance.now() - t0 > 8) break;
      }
    }
  }
}

function regPaths(r) {
  const f = new Path2D(),
    l = new Path2D(),
    q = 1 / S,
    u0 = Math.max(0, (r.box[0] - 1) * S),
    u1 = Math.min(FW - 1, (r.box[2] + 2) * S),
    v0 = Math.max(0, (r.box[1] - 1) * S),
    v1 = Math.min(FH - 1, (r.box[3] + 2) * S),
    id = r.id;
  const inR = (u, v) => u >= 0 && v >= 0 && u < FW && v < FH && fReg[v * FW + u] === id;
  for (let v = v0; v <= v1; v++) {
    let u = u0;
    while (u <= u1) {
      if (fReg[v * FW + u] === id) {
        let e = u;
        while (e + 1 <= u1 && fReg[v * FW + e + 1] === id) e++;
        f.rect(u * q, v * q, (e - u + 1) * q, q);
        u = e + 1;
      } else u++;
    }
  }
  for (let v = v0; v <= v1; v++)
    for (let u = u0; u <= u1; u++) {
      if (fReg[v * FW + u] !== id) continue;
      const x = u * q,
        y = v * q;
      if (!inR(u - 1, v)) {
        l.moveTo(x, y);
        l.lineTo(x, y + q);
      }
      if (!inR(u + 1, v)) {
        l.moveTo(x + q, y);
        l.lineTo(x + q, y + q);
      }
      if (!inR(u, v - 1)) {
        l.moveTo(x, y);
        l.lineTo(x + q, y);
      }
      if (!inR(u, v + 1)) {
        l.moveTo(x, y + q);
        l.lineTo(x + q, y + q);
      }
    }
  r.fill = f;
  r.line = l;
}
/* ---------- caminhos dinâmicos por nação ---------- */
const dirtyNat = new Set();
function markNat(n) {
  dirtyNat.add(n);
}
function buildNat(nid) {
  const n = nations[nid];
  if (!n.secs.length && !n.path) {
    n.path = null;
    n.pix = null;
    return;
  }
  const box = natBox[nid];
  if (style === 'lines') n.path = labelPath(box, (i) => disp[i] === nid);
  let sx = 0,
    sy = 0,
    c = 0;
  for (const g of n.secs) {
    sx += g.cx * g.cells.length;
    sy += g.cy * g.cells.length;
    c += g.cells.length;
  }
  if (c) {
    n.cx = sx / c;
    n.cy = sy / c;
    let bd = 1e9,
      bg = null;
    for (const g of n.secs) {
      const d = Math.hypot(wdx(n.cx, g.cx), g.cy - n.cy);
      if (d < bd) {
        bd = d;
        bg = g;
      }
    }
    n.px = bg.cx;
    n.py = bg.cy;
  } // (px,py) = ponto de um setor real perto do centro (o centro de nações espalhadas cai no oceano)
  if (c && n.secs.length > 1) {
    // o nome e o centro ficam no MAIOR bloco contíguo: enclaves e ilhas distantes não puxam o rótulo para longe do território principal
    const seen = new Set();
    let bq = null,
      bcx = 0,
      bcy = 0,
      bs = -1;
    for (const g of n.secs) {
      if (seen.has(g.id)) continue;
      const q = [g];
      seen.add(g.id);
      let X = 0,
        Y = 0,
        C = 0;
      for (let k = 0; k < q.length; k++) {
        const r = q[k],
          w = r.cells.length;
        X += r.cx * w;
        Y += r.cy * w;
        C += w;
        for (const i of r.adj) {
          const t = regions[i];
          if (t.nat === nid && !seen.has(t.id)) {
            seen.add(t.id);
            q.push(t);
          }
        }
      }
      if (C > bs) {
        bs = C;
        bq = q;
        bcx = X / C;
        bcy = Y / C;
      }
    }
    if (bq) {
      n.cx = bcx;
      n.cy = bcy;
      let bd2 = 1e9,
        bg2 = bq[0];
      for (const g of bq) {
        const d = Math.hypot(wdx(bcx, g.cx), g.cy - bcy);
        if (d < bd2) {
          bd2 = d;
          bg2 = g;
        }
      }
      n.px = bg2.cx;
      n.py = bg2.cy;
    }
  }
}
function flip(c, nid) {
  const old = disp[c];
  if (old === nid) return;
  recFlip(c, nid);
  disp[c] = nid;
  markNat(old);
  markNat(nid);
  if (fDisp) {
    pixDirty.add(c);
    if (hiOk || hiRow >= 0) hiDirty.add(c);
  }
  const b = natBox[nid],
    x = c % W,
    y = (c / W) | 0;
  if (x < b[0]) b[0] = x;
  if (y < b[1]) b[1] = y;
  if (x > b[2]) b[2] = x;
  if (y > b[3]) b[3] = y;
  mapDirty = true;
}

/* ---------- câmera / canvas ---------- */
const cv = $('#c'),
  ctx = cv.getContext('2d'),
  mapC = document.createElement('canvas'),
  mctx = mapC.getContext('2d');
let dpr = 1,
  cw = 0,
  ch = 0,
  cam = {x: 0, y: 0, k: 1},
  snap = null,
  mapDirty = true,
  camT = 0,
  lastRender = 0,
  fitK = 1;
let lite = 1;
try {
  if (localStorage.getItem('war_lite') === '1') lite = 0.7;
} catch {} // modo leve automático: reduz a resolução quando nem o gráfico Baixo roda bem
function resize() {
  cw = innerWidth;
  ch = innerHeight;
  dpr = (GOV.hires ? Math.max(1, Math.min(GFX[gfx].dpr, devicePixelRatio || 1, GFX[gfx].px ? Math.sqrt(GFX[gfx].px / (cw * ch)) : 9)) : 1) * lite; // Médio: até 2x (celular fica nítido), mas limitado a ~3,6 milhões de pixels para telas grandes não pesarem

  for (const c of [cv, mapC]) {
    c.width = Math.round(cw * dpr);
    c.height = Math.round(ch * dpr);
  }
  cv.style.width = cw + 'px';
  cv.style.height = ch + 'px';
  fitK = Math.min(cw / W, ch / H);
  mapDirty = true;
  if (!snap) fitWorld();
}
const minK = () => fitK * GFX[gfx].minZ;
function fitWorld() {
  const sb = scBox();
  if (sb) {
    const bw = sb[2] - sb[0] + 1,
      bh = sb[3] - sb[1] + 1;
    cam.k = Math.max(minK(), Math.min(cw / bw, ch / bh) * 0.96);
    cam.x = cw / 2 - (sb[0] + bw / 2) * cam.k;
    cam.y = ch / 2 - (sb[1] + bh / 2) * cam.k;
    clampCam();
    camT = performance.now();
    return;
  }
  cam.k = Math.max(fitK * 0.98, minK(), phase === 'menu' || phase === 'room' ? ch / H : 0); // menu/sala de espera: o mapa de fundo cobre a tela (sem repetir na vertical)
  cam.x = (cw - W * cam.k) / 2;
  cam.y = (ch - H * cam.k) / 2;
  camT = performance.now();
}
function focusBox(b) {
  const bw = b[2] - b[0] + 1,
    bh = b[3] - b[1] + 1;
  const k = Math.max(minK(), Math.min(14, Math.min((cw * 0.5) / bw, (ch * 0.55) / bh)));
  cam.k = k;
  cam.x = cw / 2 - (b[0] + bw / 2) * k - (cw > 700 ? 100 : 0);
  cam.y = ch / 2 - (b[1] + bh / 2) * k;
  camT = performance.now();
}
function focusCore(nid) {
  const n = nations[nid];
  if (!n || !n.secs.length) return;
  let c = n.secs.find((r) => r.cap) || n.secs.reduce((a, b) => (b.cells.length > a.cells.length ? b : a));
  const D = W * 0.07;
  let b = null;
  for (const r of n.secs) {
    if (Math.abs(r.cx - c.cx) > D || Math.abs(r.cy - c.cy) > D) continue;
    const q = r.box || [r.cx, r.cy, r.cx, r.cy];
    if (!b) b = q.slice();
    else {
      b[0] = Math.min(b[0], q[0]);
      b[1] = Math.min(b[1], q[1]);
      b[2] = Math.max(b[2], q[2]);
      b[3] = Math.max(b[3], q[3]);
    }
  }
  focusBox(b || natBox[nid]);
} // foca o núcleo da nação (capital e vizinhas), não as colônias do outro lado do mundo
function clampCam() {
  cam.k = Math.max(minK(), Math.min(45, cam.k));
  {
    const P = W * cam.k;
    cam.x = -(((-cam.x % P) + P) % P);
  } // mundo contínuo: a câmera dá a volta horizontalmente
  {
    const Q = H * cam.k;
    cam.y = -(((-cam.y % Q) + Q) % Q);
  }
} // e verticalmente: depois da Antártica vem o norte da Rússia/Canadá (mapa redondo)

/* ---------- renderização do mapa ---------- */
function copyIdx() {
  const P = W * cam.k,
    o = [];
  for (let i = -1; i <= 2; i++) {
    const x = cam.x + i * P;
    if (x < cw && x + P > 0) o.push(i);
  }
  return o;
} // cópias do mundo visíveis na tela (mapa contínuo)
function copyIdy() {
  const Q = H * cam.k,
    o = [];
  for (let i = -1; i <= 2; i++) {
    const y = cam.y + i * Q;
    if (y < ch && y + Q > 0) o.push(i);
  }
  return o;
}
function visible(g) {
  const k = cam.k;
  return g.box[2] * k + cam.x > -20 && g.box[0] * k + cam.x < cw + 20 && g.box[3] * k + cam.y > -20 && g.box[1] * k + cam.y < ch + 20;
}
// fronteiras de província (estilo HOI4): sempre visíveis, mais finas/discretas com o mapa afastado
function provLines(g, px) {
  if (phase === 'menu') return;
  const far = cam.k < 2.4;
  if (provPath) {
    g.save();
    g.clip(landPath, 'evenodd');
    g.strokeStyle = far ? 'rgba(0,0,0,.3)' : 'rgba(0,0,0,.38)';
    g.lineWidth = px * (far ? 0.8 : 1.1);
    g.lineJoin = 'miter';
    g.stroke(provPath);
    g.restore();
    return;
  }
  g.strokeStyle = far ? 'rgba(0,0,0,.22)' : 'rgba(0,0,0,.3)';
  g.lineWidth = px * (far ? 0.7 : 1);
  for (const r of regions) if (visible(r)) g.stroke(r.line);
}
function renderMap() {
  const tb = performance.now(); // orçamento de tempo por quadro: nações grandes continuam sujas e são refeitas no quadro seguinte
  for (const nid of dirtyNat) {
    buildNat(nid);
    dirtyNat.delete(nid);
    if (performance.now() - tb > 14) break;
  }
  const g = mctx;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, mapC.width, mapC.height);
  g.setTransform(dpr * cam.k, 0, 0, dpr * cam.k, dpr * cam.x, dpr * cam.y);
  g.lineJoin = g.lineCap = 'round';
  const px = 1 / cam.k,
    showNat = phase !== 'menu';
  const P = W * cam.k,
    cps = copyIdx(),
    cpy = copyIdy(),
    Q = H * cam.k,
    shiftT = (ci, cj) => g.setTransform(dpr * cam.k, 0, 0, dpr * cam.k, dpr * (cam.x + ci * P), dpr * (cam.y + cj * Q));
  if (oceanB) {
    g.imageSmoothingEnabled = true;
    for (const ci of cps)
      for (const cj of cpy) {
        shiftT(ci, cj);
        g.drawImage(oceanB, 0, 0, W, H);
      }
  } // oceano vai no cache do mapa (não é redesenhado a cada quadro)
  if (style === 'lines') {
    g.fillStyle = '#16283c';
    g.fill(landPath, 'evenodd');
    for (let id = 1; id <= NN; id++) {
      const n = nations[id];
      if (n.path) {
        g.fillStyle = n.color;
        g.fill(n.path, 'evenodd');
      }
    }
    provLines(g, px);
    for (let id = 1; id <= NN; id++) {
      const n = nations[id];
      if (n.path) {
        g.strokeStyle = 'rgba(0,0,0,.55)';
        g.lineWidth = px * 4.2;
        g.stroke(n.path);
        g.strokeStyle = '#f4f7fb';
        g.lineWidth = px * 1.6;
        g.stroke(n.path);
      }
    }
    g.strokeStyle = '#050d18';
    g.lineWidth = px * 2.2;
    g.stroke(landPath);
  } else {
    pixUpdate();
    g.imageSmoothingEnabled = cam.k / S < 1; // ampliando os pixels finos: sem suavizar (bordas nítidas); reduzindo: suaviza
    g.imageSmoothingQuality = 'high';
    if (glOn) {
    } else if (hiOk && hiC && hiBuilt && hiBuilt.x === cam.x && hiBuilt.y === cam.y && hiBuilt.k === cam.k) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.drawImage(hiC, 0, 0, cw, ch);
    } else {
      for (const ci of cps)
        for (const cj of cpy) {
          shiftT(ci, cj);
          g.drawImage(fineC, 0, 0, W, H);
        }
      if (hiC && hiRow > 8 && hiBuilt && hiBuilt.x === cam.x && hiBuilt.y === cam.y && hiBuilt.k === cam.k) {
        // faixa de cima já refeita em alta qualidade: troca só ela
        const hr = Math.min(ch, hiRow),
          hd = Math.ceil(hr * dpr);
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.beginPath();
        g.rect(0, 0, mapC.width, hd);
        g.clip();
        g.clearRect(0, 0, mapC.width, hd);
        if (oceanB) {
          for (const ci of cps)
            for (const cj of cpy) {
              shiftT(ci, cj);
              g.drawImage(oceanB, 0, 0, W, H);
            }
        }
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.drawImage(hiC, 0, 0, cw, ch);
        g.restore();
      }
    }
  }
  snap = {x: cam.x, y: cam.y, k: cam.k};
  mapDirty = dirtyNat.size > 0 || pixDirty.size > 0 || pixRow < FH;
  lastRender = performance.now();
}
let multi = new Set(); // seleção múltipla (Ctrl+arrastar / Shift+clique): ids dos setores seus
const selAll = () => {
  if (multi.size > 1) return [...multi].map((i) => regions[i]).filter((r) => r && r.nat === humanNat);
  return selReg && selReg.nat === humanNat ? [selReg] : [];
};
const multiSet = (r, on) => {
  if (!r || r.nat !== humanNat) return;
  if (on) {
    if (!multi.size && selReg && selReg.nat === humanNat) multi.add(selReg.id);
    multi.add(r.id);
    selReg = r;
  } else {
    multi.delete(r.id);
    if (selReg === r) selReg = multi.size ? regions[[...multi].pop()] : null;
  }
};
let hoverReg = -1,
  selReg = null,
  inspectReg = null,
  pct = 0.5,
  selNat = 0,
  humanNat = 0;
let lastDrawT = 0,
  inputT = 0,
  lastSig = '',
  lastFull = 0;
for (const ev of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchmove'])
  addEventListener(
    ev,
    () => {
      inputT = performance.now();
    },
    {passive: true, capture: true},
  );
function draw(now) {
  if (document.hidden) {
    requestAnimationFrame(draw);
    return;
  }
  const lim = phase === 'menu' ? 30 : BAT ? Math.min(30, GFX[gfx].fps || 30) : GFX[gfx].fps;
  if (lim && now - lastDrawT < 1000 / lim - 3) {
    requestAnimationFrame(draw);
    return;
  }
  lastDrawT = now;
  if (GFX[gfx].idle && worldReady && (phase === 'play' || phase === 'over')) {
    // PC fraco: com o mapa parado, só avança o jogo e redesenha a cada ~0,45 s (ou na hora, se algo mudou/se mexe)
    const sg =
      cam.x +
      '|' +
      cam.y +
      '|' +
      cam.k +
      '|' +
      hoverReg +
      '|' +
      (selReg ? selReg.id : -1) +
      '|' +
      (inspectReg ? inspectReg.id : -1) +
      '|' +
      multi.size +
      '|' +
      selNat +
      '|' +
      paused +
      '|' +
      focusNat +
      '|' +
      viewMode +
      '|' +
      cw +
      '|' +
      ch;
    const busy =
      marches.length ||
      fxp.length ||
      missiles.length ||
      scars.length ||
      alertC.l.length ||
      dirtyNat.size ||
      mapDirty ||
      pixDirty.size ||
      pixRow < FH ||
      now - inputT < 400 ||
      GOV.pulse ||
      GOV.fronts ||
      GOV.trails;
    if (!busy && sg === lastSig && now - lastFull < 450) {
      frame(now);
      requestAnimationFrame(draw);
      return;
    }
    lastSig = sg;
    lastFull = now;
  }
  drawMini(now);
  hiStep(now);
  const t = now;
  {
    const gw = gfx === 'ultra' && style === 'pixels' && !!fReg && phase !== 'menu' && cam.k / S >= 1.6 && glInit();
    if (gw !== glOn) {
      glOn = gw;
      mapDirty = true;
      lastRender = 0;
    }
    if (glOn) pixUpdate();
  }
  if (phase !== 'menu' && landPath) {
    const moving = snap && (snap.x !== cam.x || snap.y !== cam.y || snap.k !== cam.k);
    if (!snap || (mapDirty && t - lastRender > GFX[gfx].rr) || (moving && t - camT > 140 && t - lastRender > GFX[gfx].rr * 0.7) || dirtyNat.size > 40) renderMap();
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const gr = ctx.createRadialGradient(cw / 2, ch / 2, 0, cw / 2, ch / 2, Math.max(cw, ch) * 0.7);
  if (mapTheme === 'atlas') {
    gr.addColorStop(0, '#c6d3cc');
    gr.addColorStop(1, '#a9bcb7');
  } else if (mapTheme === 'terreno') {
    gr.addColorStop(0, '#cfe2ee');
    gr.addColorStop(1, '#a5c3d8');
  } else {
    gr.addColorStop(0, light ? '#cfe6f8' : '#10304f');
    gr.addColorStop(1, light ? '#a8cbe8' : '#06101c');
  }
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, cw, ch);
  if (snap) {
    const s = cam.k / snap.k;
    ctx.save();
    ctx.translate(cam.x, cam.y);
    ctx.scale(s, s);
    ctx.translate(-snap.x, -snap.y);
    ctx.drawImage(mapC, 0, 0, cw, ch);
    ctx.restore();
  }
  if (glOn) {
    try {
      if (glG.isContextLost()) throw new Error('contexto WebGL perdido');
      glRender();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(glC, 0, 0, cv.width, cv.height);
    } catch (e) {
      console.warn('GL falhou, voltando ao modo normal', e);
      glOK = false;
      glOn = false;
      mapDirty = true;
    }
  }
  if (phase === 'menu' || !landPath) {
    requestAnimationFrame(draw);
    return;
  }
  {
    const cx0 = cam.x,
      cy0 = cam.y,
      P = W * cam.k,
      Q = H * cam.k,
      cpy = copyIdy();
    let first = true;
    glHl = new Map();
    for (const ci of copyIdx())
      for (const cj of cpy) {
        cam.x = cx0 + ci * P;
        cam.y = cy0 + cj * Q;
        hlRec = first;
        first = false;
        drawWorld(now);
      }
    cam.x = cx0;
    cam.y = cy0;
    hlRec = false;
    glHlCur = glHl;
  }
  frame(now);
  requestAnimationFrame(draw);
}
const relC = {t: -1e9, al: [], en: [], dm: []};
function stripeUpdate(now) {
  if (now - (stripeUpdate.t || 0) < 350 || !fImg) return;
  stripeUpdate.t = now;
  for (const r of regions) {
    const want = !!(GOV.stripes && r.siege && !r.siege.conq && r.att > 0 && r.siege.idx > 0 && r.siege.idx < r.siege.order.length);
    if (want !== !!r.stripe) {
      r.stripe = want;
      if (hiOk) for (const c of r.cells) hiDirty.add(c);
      paintPix((r.box[0] - 1) * S, (r.box[1] - 1) * S, (r.box[2] + 2) * S, (r.box[3] + 2) * S);
      mapDirty = true;
    }
  }
}
function relUpdate(now) {
  if (now - relC.t < 500) return;
  relC.t = now;
  relC.al = [];
  relC.en = [];
  relC.dm = [];
  if (!humanNat) return;
  const seen = new Set();
  for (const r of regions) {
    if (r.dam && visible(r)) relC.dm.push(r);
    if (r.nat === humanNat || !visible(r)) continue;
    if (allied(r.nat, humanNat)) {
      relC.al.push(r);
      continue;
    }
    if (!peaceC(r.nat, humanNat) && r.adj.some((i) => regions[i].nat === humanNat)) relC.en.push(r);
  }
}
let terOn = false;
try {
  terOn = localStorage.getItem('war_ter') === '1';
} catch {}
const terPat = [null, null, null, null, null];
function terPatterns() {
  if (terPat[1]) return;
  const mk = (draw) => {
    const c = document.createElement('canvas');
    c.width = c.height = 18;
    const g = c.getContext('2d');
    draw(g);
    return ctx.createPattern(c, 'repeat');
  };
  terPat[1] = mk((g) => {
    g.fillStyle = 'rgba(10,60,20,.55)';
    for (const [x, y] of [
      [4, 4],
      [13, 3],
      [8, 10],
      [2, 14],
      [15, 15],
    ]) {
      g.beginPath();
      g.arc(x, y, 2.3, 0, 7);
      g.fill();
    }
  });
  terPat[2] = mk((g) => {
    g.strokeStyle = 'rgba(40,25,15,.7)';
    g.lineWidth = 1.6;
    for (const [x, y] of [
      [5, 7],
      [14, 15],
      [13, 5],
    ]) {
      g.beginPath();
      g.moveTo(x - 4, y + 3);
      g.lineTo(x, y - 3);
      g.lineTo(x + 4, y + 3);
      g.stroke();
    }
  });
  terPat[3] = mk((g) => {
    g.fillStyle = 'rgba(130,85,10,.55)';
    for (const [x, y] of [
      [3, 3],
      [9, 6],
      [15, 3],
      [6, 12],
      [13, 13],
      [2, 16],
      [17, 9],
    ]) {
      g.fillRect(x, y, 1.6, 1.6);
    }
  });
  terPat[4] = mk((g) => {
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(0, 9);
    g.lineTo(18, 9);
    g.moveTo(9, 0);
    g.lineTo(9, 18);
    g.stroke();
  });
}
function setTerOn(v) {
  terOn = !!v;
  try {
    localStorage.setItem('war_ter', terOn ? '1' : '0');
  } catch {}
  document.querySelectorAll('#terlay button').forEach((b) => b.classList.toggle('on', (b.dataset.tl === '1') === terOn));
  mapDirty = true;
}
const _ns = new Map(),
  _mw = new Map();
function numSprite(txt, sz, col) {
  const key = txt + '|' + Math.round(sz * 2) + '|' + col + '|' + dpr;
  let e = _ns.get(key);
  if (e) return e;
  if (_ns.size > 900) _ns.clear();
  const f = `700 ${sz}px system-ui`,
    m = document.createElement('canvas').getContext('2d');
  m.font = f;
  const w = Math.ceil(m.measureText(txt).width) + 4,
    h = Math.ceil(sz * 1.5),
    c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr);
  c.height = Math.ceil(h * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  g.font = f;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = col;
  g.fillText(txt, w / 2, h / 2 + 0.5);
  e = {c, w, h};
  _ns.set(key, e);
  return e;
}
// texto pré-renderizado (contorno + preenchimento) num canvas pequeno: desenhar uma imagem custa bem menos que strokeText+fillText a cada quadro
const _ts = new Map();
function txtSpr(txt, font, fill, stroke, lw, ls) {
  const key = font + '|' + fill + '|' + (stroke || '') + '|' + lw + '|' + (ls || '') + '|' + txt + '|' + dpr;
  let e = _ts.get(key);
  if (e) return e;
  if (_ts.size > 700) _ts.clear();
  const mm = font.match(/([\d.]+)px/),
    sz = mm ? +mm[1] : 12,
    c0 = document.createElement('canvas').getContext('2d');
  c0.font = font;
  if (ls && c0.letterSpacing !== undefined) c0.letterSpacing = ls;
  const pad = Math.ceil(lw / 2) + 3,
    w = Math.ceil(c0.measureText(txt).width) + pad * 2,
    h = Math.ceil(sz * 1.4) + pad * 2,
    c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr);
  c.height = Math.ceil(h * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  g.font = font;
  if (ls && g.letterSpacing !== undefined) g.letterSpacing = ls;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  if (stroke) {
    g.lineWidth = lw;
    g.strokeStyle = stroke;
    g.strokeText(txt, w / 2, h / 2);
  }
  g.fillStyle = fill;
  g.fillText(txt, w / 2, h / 2);
  e = {c, w, h};
  _ts.set(key, e);
  return e;
}
function measureCached(font, txt) {
  const k = font + '|' + txt;
  let v = _mw.get(k);
  if (v === undefined) {
    if (_mw.size > 2000) _mw.clear();
    v = ctx.measureText(txt).width;
    _mw.set(k, v);
  }
  return v;
}
/* ===== extras (futuro): bandeiras, frentes, rotas, explosões, alertas, cartão de nação, espectador, replay ===== */
const fightAt = new Map(),
  scars = [],
  _flagC = new Map(),
  _flagU = new Map();
const markFight = (id) => fightAt.set(id, performance.now());
// relevo sombreado do tema "Terrenos": altura derivada do terreno (montanha alta, floresta/tundra levemente elevadas), luz vindo do noroeste
function buildTerShade() {
  if (mapTheme !== 'terreno' || !fLand || !GOV.relief) {
    shadeF = null;
    return;
  }
  const tg = terrainGrid(),
    HT = [0, 0.22, 1, 0.04, 0.28],
    hh = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x,
        t = tg[i];
      hh[i] = HT[t] * (t === 2 ? 0.75 + 0.5 * fbm(x * 0.22, y * 0.3, 5) : 1);
    }
  const b = boxBlur(boxBlur(hh, W, H, 2), W, H, 1),
    sh = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - 1),
        y0 = Math.max(0, y - 1),
        x1 = Math.min(W - 1, x + 1),
        y1 = Math.min(H - 1, y + 1);
      sh[y * W + x] = (b[y0 * W + x0] - b[y1 * W + x1]) * 230 + b[y * W + x] * 10;
    }
  shadeF = new Int8Array(NF);
  for (let v = 0; v < FH; v++) {
    const gy = Math.max(0, Math.min(H - 1.001, (v + 0.5) / S - 0.5)),
      y0 = gy | 0,
      fy = gy - y0;
    for (let u = 0; u < FW; u++) {
      const p = v * FW + u;
      if (!fLand[p]) continue;
      const gx = Math.max(0, Math.min(W - 1.001, (u + 0.5) / S - 0.5)),
        x0 = gx | 0,
        fx = gx - x0,
        i = y0 * W + x0;
      const s = (sh[i] * (1 - fx) + sh[i + 1] * fx) * (1 - fy) + (sh[i + W] * (1 - fx) + sh[i + W + 1] * fx) * fy;
      shadeF[p] = Math.max(-34, Math.min(40, s));
    }
  }
}
// bandeiras procedurais (uma por nação, sempre as mesmas): listras, cruz, círculo, diagonal, triângulo…
function flagCanvas(id) {
  let c = _flagC.get(id);
  if (c) return c;
  const n = nations[id],
    w = 60,
    h = 40;
  c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  let s = (id * 2654435761 + 12345) >>> 0;
  const R = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const m = n && /hsl\((\d+)/.exec(n.color0 || n.color),
    hue = m ? +m[1] : R() * 360,
    A = n ? n.color : '#888',
    B = `hsl(${(hue + 150) % 360},62%,42%)`,
    Cc = `hsl(${(hue + 35) % 360},75%,60%)`,
    L = '#f6f2e4',
    D = '#1d2632',
    P = [A, B, Cc, L, D];
  const pick = () => P[(R() * P.length) | 0];
  let f1 = pick(),
    f2 = pick(),
    f3 = pick();
  while (f2 === f1) f2 = pick();
  while (f3 === f2) f3 = pick();
  const pat = Math.floor(R() * 9);
  g.fillStyle = f1;
  g.fillRect(0, 0, w, h);
  if (pat === 0) {
    g.fillStyle = f2;
    g.fillRect(0, h / 3, w, h / 3);
    g.fillStyle = f3;
    g.fillRect(0, (2 * h) / 3, w, h / 3);
  } else if (pat === 1) {
    g.fillStyle = f2;
    g.fillRect(w / 3, 0, w / 3, h);
    g.fillStyle = f3;
    g.fillRect((2 * w) / 3, 0, w / 3, h);
  } else if (pat === 2) {
    g.fillStyle = f2;
    g.fillRect(0, h * 0.4, w, h * 0.2);
    g.fillRect(w * 0.28, 0, w * 0.16, h);
  } else if (pat === 3) {
    g.fillStyle = f2;
    g.beginPath();
    g.moveTo(w, 0);
    g.lineTo(w, h);
    g.lineTo(0, h);
    g.closePath();
    g.fill();
  } else if (pat === 4) {
    g.fillStyle = f2;
    g.beginPath();
    g.arc(w / 2, h / 2, h * 0.3, 0, 7);
    g.fill();
  } else if (pat === 5) {
    g.strokeStyle = f2;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(w, h);
    g.moveTo(w, 0);
    g.lineTo(0, h);
    g.stroke();
  } else if (pat === 6) {
    g.fillStyle = f2;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(w * 0.45, h / 2);
    g.lineTo(0, h);
    g.closePath();
    g.fill();
    g.fillStyle = f3;
    g.fillRect(w * 0.7, 0, w * 0.15, h);
  } else if (pat === 7) {
    g.fillStyle = f2;
    g.fillRect(0, 0, w, h / 2);
    g.fillStyle = f3;
    g.beginPath();
    g.arc(w * 0.5, h / 2, h * 0.16, 0, 7);
    g.fill();
  } else {
    g.fillStyle = f2;
    g.fillRect(0, 0, w / 2, h);
    g.fillStyle = f3;
    g.beginPath();
    g.moveTo(w * 0.75, h * 0.2);
    g.lineTo(w * 0.82, h * 0.45);
    g.lineTo(w * 0.68, h * 0.45);
    g.closePath();
    g.fill();
  }
  g.strokeStyle = 'rgba(0,0,0,.45)';
  g.lineWidth = 2;
  g.strokeRect(1, 1, w - 2, h - 2);
  _flagC.set(id, c);
  return c;
}
let HF = null; // bandeiras da época de cada cenário (hflags.js: {cenário: {nome da nação: webp}})
import('./hflags.js')
  .then((m) => {
    HF = m.HFLAGS;
    _flagU.clear();
    try {
      updRank();
      updHud();
    } catch {}
  })
  .catch(() => {});
let FL = null; // bandeiras reais (arquivo à parte, carregado depois do jogo para não atrasar a abertura)
import('./flags.js')
  .then((m) => {
    FL = m;
    _flagU.clear();
    try {
      updRank();
      updHud();
    } catch {}
  })
  .catch(() => {});
function renameNat(id, name) {
  const n = nations[id];
  if (!n) return;
  n.name = name;
  n.fl = -1;
  _flagU.delete(id);
  _flagC.delete(id);
  _cfl.delete(id);
} // país novo (independência): nome gerado e bandeira desenhada
const flagURL = (id) => {
  let u = _flagU.get(id);
  if (!u) {
    const n = nations[id],
      hb = HF && n && n.fl !== -1 && curSc && HF[curSc] && HF[curSc][n.name],
      iso = FL && n && FL.FLAG_ISO[(n.fl || id) - 1],
      b = hb || (iso && FL.FLAGS[iso]);
    u = b ? 'data:image/webp;base64,' + b : flagCanvas(id).toDataURL();
    if (b || !FL || (n && n.fl === -1)) _flagU.set(id, u);
  }
  return u;
};
const flagImg = (id) =>
  !GOV.flags
    ? `<i class="dot" style="display:inline-block;width:11px;height:11px;border-radius:50%;flex:none;background:${nations[id] ? nations[id].color : '#888'}"></i>`
    : `<img class="fl" src="${flagURL(id)}" alt="" style="border-color:${nations[id] ? nations[id].color : '#888'}">`;
// registro de trocas de dono (para o replay no fim da partida)
const rec = {d0: null, c: [], n: [], t: []};
function recFlip(c, nid) {
  if (!rec.d0) rec.d0 = disp.slice();
  if (rec.c.length < 1500000) {
    rec.c.push(c);
    rec.n.push(nid);
    rec.t.push(Math.min(65535, gt | 0));
  }
}
function recReset() {
  rec.d0 = null;
  rec.c = [];
  rec.n = [];
  rec.t = [];
}
// cartão de nação ao passar o mouse
const natCard = document.createElement('div');
natCard.id = 'natcard';
natCard.className = 'panel';
document.body.appendChild(natCard);
let ncN = 0,
  ncT = 0;
function showNatCard(nid, x, y) {
  const n = nations[nid];
  if (!n || !n.secs.length || phase !== 'play') {
    natCard.style.display = 'none';
    return;
  }
  const rel = !humanNat || nid === humanNat ? '' : allied(nid, humanNat) ? '🤝 aliado' : peaceC(nid, humanNat) ? '🕊 em trégua' : '⚔ sem acordo';
  let tr = 0,
    vis = 0;
  for (const r of n.secs)
    if (r.armies >= 0) {
      tr += Math.floor(r.armies);
      vis++;
    }
  const al = [...n.allies]
    .map((a) => nations[a])
    .filter((a) => a && a.secs.length)
    .slice(0, 3)
    .map((a) => a.name)
    .join(', ');
  const nt = !!n.neutral; // terra sem dono: sem bandeira, sem tropas, sem relação
  if (nt) vis = 0;
  natCard.innerHTML = `<div class="nch">${nt ? '' : flagImg(nid)}<div><b>${n.name}</b>${nt ? '<br><small>ninguém governa: é só ocupar</small>' : n.pl ? `<br><small>👤 ${chEsc(n.pl)}</small>` : n.bot ? '<br><small>🤖 bot</small>' : ''}</div></div><div class="ncl"><span>Mundo</span><b>${((n.cells / totalLand) * 100).toFixed(1)}%</b></div><div class="ncl"><span>Setores</span><b>${n.secs.length}</b></div>${vis ? `<div class="ncl"><span>Tropas${vis < n.secs.length ? ' (visíveis)' : ''}</span><b>${tr}</b></div>` : ''}${al && !nt ? `<div class="ncl"><span>Aliados</span><b>${chEsc(al)}</b></div>` : ''}${rel && !nt ? `<div class="ncl"><b>${rel}</b></div>` : ''}`;
  $('#tip').style.display = 'none';
  natCard.style.display = 'block';
  const w = natCard.offsetWidth,
    h = natCard.offsetHeight;
  natCard.style.left = Math.max(6, Math.min(innerWidth - w - 6, x + 18)) + 'px';
  natCard.style.top = Math.max(6, Math.min(innerHeight - h - 6, y + 18)) + 'px';
}
function hideNatCard() {
  clearTimeout(ncT);
  ncN = 0;
  natCard.style.display = 'none';
}
// cursor temático
const CUR_ATK =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'><circle cx='16' cy='16' r='9' fill='none' stroke='%23ff4b3a' stroke-width='2.5'/><path d='M16 2v9M16 21v9M2 16h9M21 16h9' stroke='%23ff4b3a' stroke-width='2.5'/></svg>\") 16 16,crosshair";
const CUR_REI = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'><circle cx='16' cy='16' r='11' fill='none' stroke='%2366e59a' stroke-width='2.5'/><path d='M9 16h12M17 11l5 5-5 5' fill='none' stroke='%2366e59a' stroke-width='2.5'/></svg>") 16 16,alias`;
function themedCursor(r) {
  let c = '';
  if (GOV.cursor && phase === 'play' && humanNat) {
    if (ord) c = r && r !== ord.src ? (r.nat === humanNat ? CUR_REI : CUR_ATK) : CUR_ATK;
    else if (selReg && selReg.nat === humanNat && r && r !== selReg && linkOk(selReg, r))
      c = r.nat === humanNat || allied(r.nat, humanNat) ? CUR_REI : peaceC(r.nat, humanNat) ? 'not-allowed' : CUR_ATK;
  }
  if (themedCursor.c !== c) {
    themedCursor.c = c;
    cv.style.cursor = c;
  }
}
// alertas nas bordas: setas para setores seus sob ataque fora da tela
let alertC = {t: 0, l: []},
  underAtk = 0;
function alertScan(now) {
  if (now - alertC.t < 400) return;
  alertC.t = now;
  const l = [];
  if (humanNat) {
    for (const r of nations[humanNat].secs) {
      const s = r.siege;
      if (s && !s.conq && r.att > 0) l.push(r);
    }
    for (const m of marches) {
      const b = regions[m.to];
      if (b && b.nat === humanNat && m.nat !== humanNat && !allied(m.nat, humanNat) && !l.includes(b)) l.push(b);
    }
  }
  alertC.l = l;
  underAtk = l.length;
}
function drawAlerts(now, k) {
  if (!GOV.alerts || !humanNat || !alertC.l.length || phase !== 'play') return;
  const pad = 26,
    rightPad = cw > 900 ? 300 : 0,
    pulse = 0.55 + 0.45 * Math.sin(now / 180),
    cx0 = (cw - rightPad) / 2,
    cy0 = ch / 2;
  let n = 0;
  for (const r of alertC.l) {
    let x = r.cx * k + cam.x;
    const P = W * k;
    x = ((((x - cx0) % P) + P * 1.5) % P) - P * 0.5 + cx0; // cópia do mundo mais próxima do centro da tela
    const y = r.cy * k + cam.y;
    if (x > 8 && x < cw - rightPad - 8 && y > 56 && y < ch - 60) continue;
    if (++n > 7) break;
    const a = Math.atan2(y - cy0, x - cx0),
      ex = Math.max(pad, Math.min(cw - rightPad - pad, x)),
      ey = Math.max(pad + 50, Math.min(ch - pad - 50, y));
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(a);
    ctx.globalAlpha = 0.55 + 0.45 * pulse;
    ctx.fillStyle = '#ff3b2f';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-9, -12);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-9, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#fff';
    ctx.font = '700 11px system-ui';
    drawEmoji(ctx, '⚔', ex - Math.cos(a) * 20, ey - Math.sin(a) * 20, 13);
  }
  ctx.globalAlpha = 1;
}
// frentes de batalha, rotas animadas, cicatrizes de explosão (espaço do mundo)
const FIGHT_MAX = 40;
function drawWorld2(now, hl, px, k) {
  if (phase !== 'play' && phase !== 'over') return;
  const pulse = 0.5 + 0.5 * Math.sin(now / 230);
  const fl = [];
  for (const [id, t] of fightAt) {
    const age = now - t;
    if (age > 26000) {
      fightAt.delete(id);
      continue;
    }
    if (!GOV.fronts && viewMode !== 'war') continue;
    const r = regions[id];
    if (!visible(r)) continue;
    fl.push([r, age]);
  }
  if (fl.length > FIGHT_MAX) fl.sort((a, b) => a[1] - b[1]); // com muitas lutas ao mesmo tempo, só as 40 mais recentes ganham destaque (cada uma é um contorno inteiro do setor)
  for (let i = 0; i < fl.length && i < FIGHT_MAX; i++) {
    const [r, age] = fl[i],
      f = 1 - age / 26000,
      col = nations[r.nat] ? nations[r.nat].color : '#f55';
    hl(r, `rgba(255,${(90 + 60 * pulse) | 0},40,${(0.07 + 0.1 * pulse) * f})`, col, 1.4 + 2.6 * f * pulse);
  }
  for (let i = scars.length - 1; i >= 0; i--) {
    const s = scars[i],
      age = (now - s.t0) / 1000;
    if (age > 45) {
      scars.splice(i, 1);
      continue;
    }
    if (!(s.x * k + cam.x > -60 && s.x * k + cam.x < cw + 60 && s.y * k + cam.y > -60 && s.y * k + cam.y < ch + 60)) continue;
    const a = Math.max(0, 1 - age / 45) * 0.28,
      rad = s.big ? 2.6 : 1.6,
      gr = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, rad);
    gr.addColorStop(0, `rgba(20,10,5,${a})`);
    gr.addColorStop(0.6, `rgba(40,20,10,${a * 0.6})`);
    gr.addColorStop(1, 'rgba(40,20,10,0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(s.x, s.y, rad, 0, 7);
    ctx.fill();
  }
  if (viewMode === 'war') {
    // modo Guerra: seta de cada marcha visível (cor da nação, espessura pelo tamanho do exército)
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const m of marches) {
      const a = regions[m.from],
        b = regions[m.to];
      if (!a || !b || (!visible(a) && !visible(b))) continue;
      if (focusNat && m.nat !== focusNat && b.nat !== focusNat) continue;
      const f = Math.min(1, m.t / m.dur),
        dx = wdx(a.cx, b.cx),
        x0 = a.cx,
        y0 = a.cy,
        x1 = a.cx + dx,
        y1 = b.cy,
        col = nations[m.nat] ? nations[m.nat].color : '#fff',
        sea = !a.adj.includes(b.id) && m.k !== 'p',
        lw = (2.2 + Math.min(4, Math.log10(m.n + 1) * 2.2)) / k;
      ctx.setLineDash(sea ? [8 / k, 6 / k] : []);
      ctx.lineWidth = lw + 2.2 / k;
      ctx.strokeStyle = 'rgba(0,0,0,.75)';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.lineWidth = lw;
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.setLineDash([]);
      const px0 = x0 + (x1 - x0) * f,
        py0 = y0 + (y1 - y0) * f,
        an = Math.atan2(y1 - y0, x1 - x0),
        hs = (9 + lw * k * 0.6) / k;
      ctx.fillStyle = col;
      ctx.strokeStyle = 'rgba(0,0,0,.85)';
      ctx.lineWidth = 1.6 / k;
      ctx.beginPath();
      ctx.moveTo(px0 + hs * Math.cos(an), py0 + hs * Math.sin(an));
      ctx.lineTo(px0 - hs * Math.cos(an - 0.5), py0 - hs * Math.sin(an - 0.5));
      ctx.lineTo(px0 - hs * Math.cos(an + 0.5), py0 - hs * Math.sin(an + 0.5));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (k >= 1.2) {
        ctx.font = '700 ' + 11 / k + 'px system-ui';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3 / k;
        ctx.strokeStyle = 'rgba(0,0,0,.85)';
        ctx.strokeText(m.n, px0, py0 - hs * 1.3);
        ctx.fillStyle = '#fff';
        ctx.fillText(m.n, px0, py0 - hs * 1.3);
      }
    }
    ctx.restore();
  }
  if (!GOV.anim || k < 1.6) return;
  // (removido: trens, navios e linhas de pacto comercial animados — a economia continua igual, só não é mais desenhada no mapa)
}
// espectador: seguir uma nação / câmera automática
const spec = {follow: 0, auto: false, t: 0};
function specUpd() {
  const on = phase === 'play' && !humanNat;
  $('#specbar').style.display = on ? 'flex' : 'none';
  document.body.classList.toggle('spectating', on);
  if (!on) return;
  const sel = $('#specsel'),
    cur = sel.value,
    list = nations
      .filter((n) => n && n.secs.length)
      .sort((a, b) => b.cells - a.cells)
      .slice(0, 24);
  const h = '<option value="0">Seguir nação…</option>' + list.map((n) => `<option value="${n.id}">${n.name} (${((n.cells / totalLand) * 100).toFixed(1)}%)</option>`).join('');
  if (sel.dataset.h !== h) {
    sel.innerHTML = h;
    sel.dataset.h = h;
    sel.value = cur;
  }
}
function specTick(now) {
  if (phase !== 'play' || humanNat) return;
  if (now - spec.t < (spec.follow ? 3500 : 7000)) return;
  spec.t = now;
  if (spec.follow) {
    const n = nations[spec.follow];
    if (n && n.secs.length) focusCore(n.id);
    else {
      spec.follow = 0;
      $('#specsel').value = '0';
    }
    return;
  }
  if (!spec.auto) return;
  let best = null,
    bs = 0;
  for (const r of regions) {
    const s = r.siege;
    if (s && !s.conq && r.att > 0) {
      const sc = r.att + r.armies;
      if (sc > bs) {
        bs = sc;
        best = r;
      }
    }
  }
  if (!best) {
    for (const [id, t] of fightAt)
      if (now - t < 9000) {
        best = regions[id];
        break;
      }
  }
  if (best) focusBox(best.box ? best.box : [best.cx - 6, best.cy - 6, best.cx + 6, best.cy + 6]);
}
// replay (timelapse) das trocas de território no fim da partida
let rpl = {raf: 0, i: 0, p: 0, play: false, cur: null, tEnd: 1};
function replayInit() {
  const box = $('#replaybox');
  if (!rec.d0 || rec.c.length < 20) {
    box.style.display = 'none';
    return;
  }
  box.style.display = '';
  const cvs = $('#rplcv');
  cvs.width = W;
  cvs.height = H;
  rpl.cur = rec.d0.slice();
  rpl.i = 0;
  rpl.p = 0;
  rpl.tEnd = Math.max(1, rec.t[rec.t.length - 1] || 1);
  rpl.play = false;
  $('#rplgo').textContent = '▶';
  rplDraw(true);
}
function rplDraw(full) {
  const cvs = $('#rplcv'),
    g = cvs.getContext('2d');
  if (full || !rpl.img) {
    rpl.img = g.createImageData(W, H);
    rpl.px = new Uint32Array(rpl.img.data.buffer);
    rpl.cols = nations.map((n) => {
      if (!n) return 0;
      const [r, gg, b] = cssRGB(n.color);
      return (0xff000000 | (b << 16) | (gg << 8) | r) >>> 0;
    });
    for (let i = 0; i < W * H; i++) rpl.px[i] = LAND[i] ? rpl.cols[rpl.cur[i]] || 0xff3a3a3a : 0xff1a1208;
    g.putImageData(rpl.img, 0, 0);
  }
}
function rplStep(tgt) {
  const {c, n, t} = rec;
  let ch = false;
  while (rpl.i < c.length && t[rpl.i] <= tgt) {
    const k = c[rpl.i];
    rpl.cur[k] = n[rpl.i];
    rpl.px[k] = rpl.cols[n[rpl.i]] || 0xff3a3a3a;
    rpl.i++;
    ch = true;
  }
  if (ch) $('#rplcv').getContext('2d').putImageData(rpl.img, 0, 0);
}
function rplFrame() {
  if (!rpl.play) return;
  rpl.p += rpl.tEnd / (22 * 60);
  rplStep(rpl.p);
  $('#rplbar').value = Math.min(1000, Math.round((rpl.p / rpl.tEnd) * 1000));
  $('#rpltm').textContent = Math.floor(rpl.p / 60) + ':' + String(Math.floor(rpl.p % 60)).padStart(2, '0');
  if (rpl.p >= rpl.tEnd) {
    rpl.play = false;
    $('#rplgo').textContent = '↻';
  } else rpl.raf = requestAnimationFrame(rplFrame);
}
function rplSeek(f) {
  const tg = f * rpl.tEnd;
  if (tg < rpl.p) {
    rpl.cur = rec.d0.slice();
    rpl.i = 0;
    rplDraw(true);
  }
  rpl.p = tg;
  rplStep(tg);
  $('#rpltm').textContent = Math.floor(tg / 60) + ':' + String(Math.floor(tg % 60)).padStart(2, '0');
}
// pódio animado na tela final
let endWin = [];
function podium() {
  const list = nations
      .filter((n) => n && n.secs.length)
      .sort((a, b) => b.cells - a.cells)
      .slice(0, 3),
    el = $('#podium');
  if (list.length < 2) {
    el.innerHTML = '';
    return;
  }
  const hs = [110, 80, 58],
    order = [1, 0, 2].filter((i) => list[i]);
  el.innerHTML = order
    .map((i) => {
      const n = list[i];
      return `<div class="pd p${i + 1}"><div class="pdn">${flagImg(n.id)}<b>${n.name}</b>${n.pl ? `<small>👤 ${chEsc(n.pl)}</small>` : ''}<span>${((n.cells / totalLand) * 100).toFixed(1)}%</span>${endWin.includes(n.id) ? '<small title="Aliança vencedora: as porcentagens se somam">🤝 aliança vencedora</small>' : ''}</div><div class="pdb" style="--h:${hs[i]}px;background:${n.color}"><i>${['🥇', '🥈', '🥉'][i]}</i></div></div>`;
    })
    .join('');
}
function stepFx2(dt) {
  const now = performance.now();
  if (now - (stepFx2.t || 0) > 500) {
    stepFx2.t = now;
    for (const r of regions) {
      const s = r.siege;
      if (s && !s.conq && s.idx > 0 && r.att > 0) fightAt.set(r.id, now);
    }
  }
  if (GOV.scars)
    for (const s of scars) {
      const age = (now - s.t0) / 1000,
        sx = s.x * cam.k + cam.x,
        sy = s.y * cam.k + cam.y;
      if (age > 30 || sx < -40 || sx > cw + 40 || sy < -40 || sy > ch + 40) continue;
      if (Math.random() < dt * (s.big ? 4 : 2)) smoke(s.x, s.y, 1);
      if (age < 12 && Math.random() < dt * 1.2) spark(s.x, s.y, '#ff8a2a', 1, 0.9, 0.8);
    }
  if (GOV.siegefx)
    for (const [id, t] of fightAt)
      if (now - t < 2000 && Math.random() < dt * 2) {
        const r = regions[id];
        if (visible(r) && (!focusNat || r.nat === focusNat)) {
          const c = r.cells[(Math.random() * r.cells.length) | 0];
          ring((c % W) + 0.5, ((c / W) | 0) + 0.5, '#fff3b0', 1.6);
          if (Math.random() < 0.5) fxSpr((c % W) + 0.5, ((c / W) | 0) + 0.5, Math.random() < 0.5 ? 2 : 3, 1.8, 0.7, 0, -0.15, Math.random() < 0.5 ? 2 : 1);
        }
      }
}
/* ---------- tipos de mapa (visões): normal, terrenos, construções, tropas ---------- */
let viewMode = 'normal',
  prevTheme = null;
const VMS = ['normal', 'terrain', 'build', 'troops', 'war', 'dip', 'popgr', 'pop', 'clim', 'rec'],
  VIC = {normal: '🗺', terrain: '⛰', build: '🏗', troops: '📈', war: '⚔', dip: '🤝', popgr: '🌱', pop: '👥', clim: '🌡', rec: '⛏'},
  VNM = {
    normal: 'Mapa normal',
    terrain: 'Terrenos',
    build: 'Construções',
    troops: 'Crescimento das tropas',
    war: 'Guerra: quem ataca quem',
    dip: 'Diplomático: alianças',
    popgr: 'Crescimento populacional',
    pop: 'População atual',
    clim: 'Clima e temperatura',
    rec: 'Recursos e alimentos',
  };
const BLD = [
  ['fab', '🏭', 'Fábrica'],
  ['uni', '🎓', 'Universidade'],
  ['fort', '🛡', 'Fortaleza'],
  ['port', '⚓', 'Porto'],
  ['rail', '🚆', 'Ferrovia'],
  ['silo', '🚀', 'Silo'],
  ['aa', '📡', 'Antiaéreo'],
  ['radar', '📻', 'Radar'],
  ['air', '🛫', 'Base aérea'],
  ['farm', '🌾', 'Fazenda'],
  ['mine', '⛏', 'Mina'],
];
const pctS = (v) => {
  const p = Math.round((v - 1) * 100);
  return p === 0 ? 'normal' : (p > 0 ? '+' : '−') + Math.abs(p) + '%';
};
function legendHtml() {
  if (viewMode === 'terrain' || (viewMode === 'normal' && mapTheme === 'terreno'))
    return (
      '<span class="tlh"><b>Cada cor é um tipo de terreno.</b> <b>Defesa</b> = vantagem de quem defende · <b>Velocidade das tropas</b> = rapidez do deslocamento · <b>Ouro</b> = produção do setor.</span>' +
      TER.map((t, i) => {
        const ef =
          [t.def !== 1 ? 'defesa ' + pctS(t.def) : '', t.mv !== 1 ? 'marcha ' + pctS(t.mv) : '', t.eco !== 1 ? 'ouro ' + pctS(t.eco) : ''].filter(Boolean).join(' · ') ||
          'sem bônus nem penalidade';
        return `<span class="tli"><i style="background:rgb(${TERC[i].join(',')})"></i><b>${t.n}</b> ${ef}</span>`;
      }).join('')
    );
  if (viewMode === 'build') {
    const mine = humanNat ? nations[humanNat].secs : [];
    return (
      BLD.map(([k, ic, nm]) => `<span>${iconImg(k, 16)} ${nm}${humanNat ? ` <b>${mine.filter((r) => r[k]).length}</b>` : ''}</span>`).join('') +
      '<span class="muted">· números = suas construções</span>'
    );
  }
  if (viewMode === 'war')
    return '<span class="tlh"><b>⚔ Guerra:</b> setas = tropas em marcha, na cor da nação (o número é o tamanho do exército; tracejada = por mar) · <b style="color:#ff6a5a">vermelho</b> = combate em andamento · só aparece o que você enxerga</span>';
  if (viewMode === 'troops')
    return '<span class="tlh" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span>perdendo</span><span class="grad"></span><span>crescendo</span><span class="muted">· tropas por segundo em cada setor</span></span>';
  if (viewMode === 'clim')
    return '<span class="tlh" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span>gelado</span><span class="grad" style="background:linear-gradient(90deg,#6aa8ff,#9be0c4,#ffe27a,#ff6a3a)"></span><span>muito quente</span> <small>temperatura agora, pela estação e pela região</small></span>';
  if (viewMode === 'rec')
    return '<span class="tlh"><b>Verde</b> = terra boa para comida · <b>cinza</b> = ferro · <b>preto</b> = carvão · <b>azul</b> = ambos · ⛏/🌾 = mina/fazenda</span>';
  if (viewMode === 'popgr')
    return '<span class="tlh" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span>população caindo</span><span class="grad"></span><span>crescendo mais</span><span class="muted">· % ao minuto: as estações, o clima, eventos e a guerra mudam o ritmo. Cor forte = melhor lugar para recrutar mais tropas.</span></span>';
  if (viewMode === 'pop')
    return '<span class="tlh" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span>poucos habitantes</span><span class="grad" style="background:linear-gradient(90deg,rgba(255,150,30,.1),rgba(255,150,30,.9))"></span><span>muito populoso</span><span class="muted">· população atual de cada setor (a cor não depende do crescimento)</span></span>';
  if (viewMode === 'dip') {
    const st = dipGroups(),
      nm = (L) =>
        L.slice(0, 4)
          .map((n) => n.name)
          .join(' + ') + (L.length > 4 ? ' +' + (L.length - 4) : '');
    return (
      '<span class="tlh"><b>🤝 Diplomático:</b> países aliados têm a mesma cor; os sem aliança mantêm a cor própria</span>' +
      (st.groups.length
        ? st.groups
            .slice(0, 8)
            .map((L, i) => `<span class="tli"><i style="background:rgb(${DIPC[i % DIPC.length].join(',')})"></i><b>${nm(L)}</b></span>`)
            .join('')
        : '<span class="muted">Nenhuma aliança no momento.</span>')
    );
  }
  return '';
}
function updLegend() {
  const el = $('#terleg'),
    h = legendHtml();
  if (el.parentNode !== $('#secinfo')) $('#secinfo').appendChild(el);
  el.innerHTML = h;
  el.classList.toggle('on', !!h);
  document.body.classList.toggle('vleg', !!h);
  requestAnimationFrame(() => document.documentElement.style.setProperty('--vlh', (h ? el.offsetHeight + 8 : 30) + 'px'));
}
addEventListener('resize', () => {
  if (viewMode !== 'normal' || mapTheme === 'terreno') updLegend();
});
function setView(m) {
  if (!VMS.includes(m)) m = 'normal';
  viewMode = m;
  if (m === 'terrain' && mapTheme !== 'terreno') {
    prevTheme = mapTheme;
    setMapTheme('terreno');
  } else if (m !== 'terrain' && prevTheme) {
    const p = prevTheme;
    prevTheme = null;
    setMapTheme(p);
  }
  document.querySelectorAll('#vmodes button').forEach((b) => b.classList.toggle('on', b.dataset.vm === viewMode));
  $('#bvm').innerHTML = li({normal: 'map', terrain: 'mountain', build: 'build', troops: 'chart', war: 'chart', dip: 'users', popgr: 'chart', pop: 'users'}[viewMode], 18);
  $('#bvm').title = 'Tipo de mapa: ' + VNM[viewMode] + ' (M)';
  updLegend();
  mapDirty = true;
}
function cycleView() {
  setView(VMS[(VMS.indexOf(viewMode) + 1) % VMS.length]);
  toast('🗺 ' + VNM[viewMode]);
}
// variação de tropas por setor (tropas/s), amostrada a cada 2 s
function troopSample(now) {
  if (now - (troopSample.t || 0) < 2000) return;
  const dt = troopSample.t ? (now - troopSample.t) / 1000 : 0;
  troopSample.t = now;
  for (const r of regions) {
    const a = r.armies;
    if (a < 0) {
      r.pa = undefined;
      r.gr = 0;
      continue;
    }
    if (r.pa !== undefined && dt > 0) r.gr = (r.gr || 0) * 0.5 + ((a - r.pa) / dt) * 0.5;
    r.pa = a;
  }
}
function rateFill(g) {
  const a = Math.min(0.62, (Math.abs(g) / 0.45) * 0.62);
  if (a < 0.04) return null;
  return g > 0 ? `rgba(60,220,110,${a})` : `rgba(255,70,60,${a})`;
}
/* ---------- tipos de mapa novos: diplomático, crescimento populacional e população atual ---------- */
const DIPC = [
  [59, 130, 246],
  [239, 68, 68],
  [34, 197, 94],
  [245, 158, 11],
  [168, 85, 247],
  [20, 184, 166],
  [236, 72, 153],
  [132, 204, 22],
];
let dipC = {key: '', of: new Map(), groups: []};
// grupos de aliados (componentes das alianças atuais); cada grupo recebe uma cor, a mesma para todos os membros
function dipGroups() {
  const key = [...allyExp.keys()].sort().join(',') + '|' + nations.filter((n) => n && n.secs.length).length;
  if (dipC.key === key) return dipC;
  const par = new Map(),
    find = (x) => {
      while (par.get(x) !== x) {
        par.set(x, par.get(par.get(x)));
        x = par.get(x);
      }
      return x;
    };
  for (const n of nations) if (n && n.secs.length) par.set(n.id, n.id);
  for (const n of nations) if (n && par.has(n.id)) for (const a of n.allies) if (par.has(a)) par.set(find(n.id), find(a));
  const by = new Map();
  for (const id of par.keys()) {
    const g = find(id);
    (by.get(g) || by.set(g, []).get(g)).push(nations[id]);
  }
  const groups = [...by.values()]
    .filter((L) => L.length > 1)
    .map((L) => L.sort((a, b) => b.cells - a.cells))
    .sort((a, b) => b.reduce((s, n) => s + n.cells, 0) - a.reduce((s, n) => s + n.cells, 0) || a[0].id - b[0].id);
  const of = new Map();
  groups.forEach((L, i) => {
    const c = DIPC[i % DIPC.length];
    for (const n of L) of.set(n.id, {i, c});
  });
  dipC = {key, of, groups};
  if (viewMode === 'dip') updLegend();
  return dipC;
}
// escala do mapa de crescimento: o 90º percentil da taxa (em % ao minuto), para o contraste sempre mostrar onde cresce MAIS agora (atualiza 1x/s)
let _pgs = {t: 0, v: 0.5};
const popgrScale = () => {
  const now = performance.now();
  if (now - _pgs.t > 1000) {
    const a = regions
      .filter((r) => r.pg && visible(r))
      .map((r) => Math.abs(r.pg) * 100)
      .sort((x, y) => x - y);
    _pgs = {t: now, v: Math.max(0.4, a.length ? a[Math.floor(a.length * 0.9)] : 0.5)};
  }
  return _pgs.v;
};
const popMax = () => {
  let m = 0.01;
  for (const r of regions) if (r.pop > m && visible(r)) m = r.pop;
  return m;
};
const popTxt = (p) => (p >= 1 ? p.toFixed(1) + ' mi' : Math.round(p * 1000) + ' mil');
// preenchimento de cada setor nos mapas novos; null = sem destaque
function viewFill(r, st) {
  if (viewMode === 'dip') {
    const d = st.of.get(r.nat);
    return d ? `rgba(${d.c.join(',')},.72)` : null; // sem aliança: mantém a cor própria do país
  }
  if (viewMode === 'popgr') {
    const g = (r.pg || 0) * 100; // % ao minuto
    const a = Math.min(0.7, (Math.abs(g) / st.sc) * 0.7);
    if (a < 0.05) return 'rgba(150,160,175,.12)';
    return g > 0 ? `rgba(40,220,110,${a})` : `rgba(255,70,60,${a})`;
  }
  if (viewMode === 'clim') {
    const t = tempAt(climOfR(r), ECOS ? ECOS.sea : 0),
      u = Math.max(0, Math.min(1, (t + 25) / 65));
    const stops = [
        [106, 168, 255],
        [155, 224, 196],
        [255, 226, 122],
        [255, 106, 58],
      ],
      x = u * 3,
      i = Math.min(2, Math.floor(x)),
      f = x - i,
      cc = stops[i].map((v, k) => Math.round(v + (stops[i + 1][k] - v) * f));
    return `rgba(${cc.join(',')},.62)`;
  }
  if (viewMode === 'rec') {
    const d = depOf(r),
      fk = foodK(climOfR(r), ECOS ? ECOS.sea : 0);
    if (d.iron && d.coal) return 'rgba(90,150,255,.7)';
    if (d.iron) return 'rgba(190,195,205,.7)';
    if (d.coal) return 'rgba(30,30,34,.75)';
    return `rgba(60,200,90,${0.12 + 0.55 * Math.min(1, fk)})`;
  }
  const a = 0.12 + 0.68 * Math.pow(Math.min(1, r.pop / st.max), 0.5); // população absoluta: mais gente = cor mais forte
  return `rgba(255,150,30,${a})`;
}
// fileira de ícones de um setor (estados + construções) já desenhada: setores com o mesmo conjunto e tamanho dividem a mesma imagem
const _strip = new Map();
// gray: fileira dos setores apagados pelo foco numa nação. O filtro do canvas é muito lento, então só roda aqui, ao criar a imagem
// (antes rodava por ícone, por setor e por quadro, e o jogo travava com o foco ligado no meio da partida).
function stripSprite(fl, ks, isz, gray) {
  const S = Math.max(8, Math.round(isz / 2) * 2),
    key = fl.join('') + '|' + ks.map((b) => b[0]).join(',') + '|' + S + (gray ? '|g' : '');
  let o = _strip.get(key);
  if (o) return o;
  if (_strip.size > 500) _strip.clear();
  const n = fl.length + ks.length,
    P = Math.ceil(S * 0.2),
    RS = 2,
    c = document.createElement('canvas');
  c.width = Math.ceil((n * S + 2 * P) * RS);
  c.height = Math.ceil((S + 2 * P) * RS);
  const g = c.getContext('2d');
  g.scale(RS, RS);
  let cx = P + S / 2;
  for (const e of fl) {
    drawEmoji(g, e, cx, P + S / 2, S);
    cx += S;
  }
  if (gray) g.filter = 'grayscale(1) opacity(.7)'; // só as construções; os estados (🔥 🏴 💥) continuam coloridos
  for (const b of ks) {
    drawIcon(g, b[0], cx, P + S / 2, S, 0, false);
    cx += S;
  }
  o = {c, S, P, n};
  _strip.set(key, o);
  return o;
}
function drawBuildIcons(r, k, CF) {
  const sz = Math.max(11, Math.min(24, k * Math.sqrt(r.cells.length) * 0.42)),
    x = r.cx * k + cam.x,
    y = r.cy * k + cam.y,
    L = BLD.filter((b) => r[b[0]]);
  if (!L.length) {
    if (k >= 1.6 && r.nat === humanNat) {
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, 7);
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.fill();
    }
    return;
  }
  if (k < 1.3) {
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, 7);
    ctx.fillStyle = '#ffd84a';
    ctx.fill();
    ctx.strokeStyle = '#000a';
    ctx.lineWidth = 1;
    ctx.stroke();
    return;
  }
  const per = Math.min(L.length, 4),
    rows = Math.ceil(L.length / per),
    w = Math.min(L.length, per) * sz * 1.05 + 6,
    h = rows * sz * 1.1 + 4;
  ctx.fillStyle = CF;
  ctx.strokeStyle = r.nat === humanNat ? '#ffd84a' : nations[r.nat].color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, 6);
  ctx.fill();
  ctx.stroke();
  L.forEach((b, i) => drawIcon(ctx, b[0], x - w / 2 + 3 + ((i % per) + 0.5) * sz * 1.05, y - h / 2 + 2 + (Math.floor(i / per) + 0.5) * sz * 1.1 + 1, sz * 1.02));
}
// Bandeiras: uma por território contínuo de cada nação (setores ligados por terra). Separado por outra nação ou por água = outra bandeira.
// Fica no setor da capital, se o território tiver uma; senão, no maior setor. Recalcula no máximo a cada meio segundo.
let _fa = new Set(),
  _faAt = 0;
function flagAnchors() {
  const now = performance.now();
  if (now - _faAt < 500) return _fa;
  _faAt = now;
  const out = new Set(),
    seen = new Uint8Array(regions.length);
  for (const r0 of regions) {
    if (seen[r0.id] || !r0.nat) continue;
    let best = r0,
      stack = [r0];
    seen[r0.id] = 1;
    while (stack.length) {
      const r = stack.pop();
      if (r.cap && !best.cap) best = r;
      else if (!!r.cap === !!best.cap && r.cells.length > best.cells.length) best = r;
      for (const a of r.adj) {
        const q = regions[a];
        if (q && !seen[a] && q.nat === r0.nat) {
          seen[a] = 1;
          stack.push(q);
        }
      }
    }
    out.add(best.id);
  }
  return (_fa = out);
}
function drawWorld(now) {
  const atl = mapTheme === 'atlas' || mapTheme === 'terreno',
    CF = atl ? 'rgba(242,232,206,.93)' : 'rgba(8,16,28,.82)',
    CF2 = atl ? 'rgba(242,232,206,.95)' : 'rgba(8,16,28,.88)',
    CT = atl ? '#3a2a1e' : '#fff'; // desenha uma cópia do mundo (cam.x já deslocado para a cópia)
  ctx.setTransform(dpr * cam.k, 0, 0, dpr * cam.k, dpr * cam.x, dpr * cam.y);
  ctx.lineJoin = ctx.lineCap = 'round';
  const px = 1 / cam.k,
    pulse = GOV.pulse ? 0.5 + 0.5 * Math.sin(now / 200) : 0.5;
  const hl = (r, fa, stroke, w) => {
    if (outF(r)) {
      if (fa) fa = grayCss(fa);
      if (stroke) stroke = grayCss(stroke);
    }
    if (glOn) {
      if (hlRec) glHlAdd(r, fa, stroke, w);
      return;
    }
    if (style === 'pixels' && !r.fill) regPaths(r);
    if (fa) {
      ctx.fillStyle = fa;
      ctx.fill(r.fill, style === 'lines' ? 'evenodd' : 'nonzero');
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = px * w;
      ctx.stroke(r.line);
    }
  };
  if (picking()) {
    const hn = hoverReg >= 0 ? regions[hoverReg].nat : 0;
    for (const id of [hn, ...takenNats(), selNat])
      if (id)
        for (const r of nations[id].secs)
          hl(r, id === selNat ? 'rgba(255,255,255,.3)' : id === hn ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.1)', id === selNat ? '#fff' : null, 3);
  } else {
    if (terOn && phase !== 'menu' && cam.k >= 1.1) {
      terPatterns();
      const sc = new DOMMatrix([px, 0, 0, px, 0, 0]);
      ctx.save();
      for (let t = 1; t < 5; t++) {
        const pt = terPat[t];
        pt.setTransform(sc);
        ctx.fillStyle = pt;
        for (const r of regions)
          if (r.ter === t && visible(r)) {
            {
              const mg = Math.sqrt(r.cells.length) * cam.k * 1.2 + 30,
                x0 = r.cx * cam.k + cam.x,
                y0 = r.cy * cam.k + cam.y;
              if (x0 < -mg || y0 < -mg || x0 > cw + mg || y0 > ch + mg) continue;
            } // setor fora da tela
            if (!r.fill) regPaths(r);
            ctx.fill(r.fill);
          }
      }
      ctx.restore();
    }
    if (tradePick) {
      for (const id of tradePick.give) hl(regions[id], 'rgba(255,70,70,.5)');
      for (const id of tradePick.get) hl(regions[id], 'rgba(60,255,120,.5)');
    }
    if (GOV.hover && hoverReg >= 0) hl(regions[hoverReg], 'rgba(255,255,255,.12)');
    if (phase === 'play' && GOV.evfx) EVUI.draw(ctx, px, now);
    if (phase === 'play') stripeUpdate(now);
    if (phase === 'play' && GOV.relb && cam.k >= 0.9) {
      relUpdate(now);
      for (const r of relC.al) hl(r, null, 'rgba(90,255,140,.9)', 2.4);
      for (const r of relC.en) hl(r, null, 'rgba(255,80,80,.6)', 1.8);
      for (const r of relC.dm) hl(r, r.dam > 1 ? 'rgba(30,8,0,.5)' : 'rgba(40,16,0,.3)', null, 0);
    }
    if (inspectReg && inspectReg !== selReg) hl(inspectReg, null, 'rgba(255,255,255,.8)', 3);
    if (GOV.siegering && cam.k >= 1.2)
      for (const r of regions)
        if (r.siege && !r.siege.conq && r.siege.idx > 0 && visible(r) && (!focusNat || r.nat === focusNat)) {
          ctx.beginPath();
          ctx.arc(r.cx, r.cy, Math.sqrt(r.cells.length) * 0.6 + 0.3 * pulse, 0, 7);
          ctx.strokeStyle = `rgba(255,${(90 + pulse * 110) | 0},60,${0.4 + 0.5 * pulse})`;
          ctx.lineWidth = px * 2.4;
          ctx.stroke();
        }
    if (multi.size > 1)
      for (const i of multi) {
        const m = regions[i];
        if (m && m !== selReg && m.nat === humanNat) hl(m, 'rgba(255,255,255,.22)', '#fff', 3);
      }
    if (selReg) {
      hl(selReg, 'rgba(255,255,255,.2)', '#fff', 4);
      if (selReg.nat !== humanNat) {
        for (const l of selReg.adj) {
          const t = regions[l];
          if (t.nat === humanNat) hl(t, `rgba(120,255,160,${0.12 + 0.12 * pulse})`, 'rgba(120,255,160,.8)', 3);
        }
      } // setor em impasse selecionado: destinos possíveis do recuo
      else
        for (const l of reach(selReg)) {
          const t = regions[l];
          if (t.nat === selReg.nat) hl(t, `rgba(120,255,160,${0.08 + 0.1 * pulse})`);
          else if (!peaceC(t.nat, selReg.nat)) hl(t, `rgba(255,60,60,${0.1 + 0.14 * pulse})`, `rgba(255,90,90,${0.5 + 0.5 * pulse})`, 3);
        }
    }
  }
  drawWorld2(now, hl, px, cam.k);
  if (viewMode === 'troops' && (phase === 'play' || phase === 'over')) {
    troopSample(now);
    for (const r of regions) {
      if (!visible(r) || r.armies < 0) continue;
      const f = rateFill(r.gr || 0);
      if (f) hl(r, f);
    }
  }
  if ((viewMode === 'dip' || viewMode === 'popgr' || viewMode === 'pop' || viewMode === 'clim' || viewMode === 'rec') && (phase === 'play' || phase === 'over')) {
    const st = viewMode === 'dip' ? dipGroups() : viewMode === 'pop' ? {max: popMax()} : {sc: popgrScale()};
    for (const r of regions) {
      if (!visible(r) || r.armies < 0) continue;
      const fc = viewFill(r, st);
      if (fc) hl(r, fc);
    }
  }
  // rios e lagos reais (camada só visual; as divisas dos setores não mudam)
  if (phase === 'play' || phase === 'over' || phase === 'select') drawWaters();
  // textos / marcadores em tela
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const k = cam.k;
  if (phase !== 'select' || true) {
    // marchas
    for (const m of marches) {
      const a = regions[m.from],
        b = regions[m.to],
        f = Math.min(1, m.t / m.dur),
        dxw = wdx(a.cx, b.cx),
        para = m.k === 'p',
        sp = para || m.k === 'a' || a.adj.includes(b.id) ? null : seaPath(regions, a, b); // sp: rota real pela água (nunca corta terra); paraquedistas voam em linha reta
      {
        const ax = a.cx * k + cam.x,
          ay = a.cy * k + cam.y,
          bx = ax + dxw * k,
          by = b.cy * k + cam.y,
          so = sp ? Math.round((a.cx - sp.p[0]) / W) * W : 0, // so: desloca a rota para a cópia do mundo onde o setor de origem está
          at = (ff) => {
            if (sp) {
              const q = seaPos(sp, ff);
              return [(q[0] + so) * k + cam.x, q[1] * k + cam.y, q[2]];
            }
            return [ax + (bx - ax) * ff, ay + (by - ay) * ff, Math.atan2(by - ay, bx - ax)];
          },
          [x, y, ang] = at(f);
        if (x < -20 || y < -20 || x > cw + 20 || y > ch + 20) continue;
        const mine = m.nat === humanNat,
          rr = Math.max(mine ? 7 : 4, Math.min(mine ? 13 : 10, k * (mine ? 1.5 : 1.1)));
        ctx.beginPath();
        if (sp) {
          for (let i = 0; i < sp.p.length; i += 2) {
            const X = (sp.p[i] + so) * k + cam.x,
              Y = sp.p[i + 1] * k + cam.y;
            if (i) ctx.lineTo(X, Y);
            else ctx.moveTo(X, Y);
          }
        } else {
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
        }
        if (para && (mine || b.nat === humanNat || GOV.trails)) {
          // paraquedistas: rota em linha cheia com brilho + mira no destino (vermelha se é um setor seu sob ataque)
          const tg = b.nat === humanNat;
          ctx.save();
          ctx.lineCap = 'round';
          ctx.strokeStyle = tg ? 'rgba(255,80,60,.35)' : 'rgba(120,225,255,.3)';
          ctx.lineWidth = 8;
          ctx.stroke();
          ctx.strokeStyle = tg ? '#ff6a4a' : mine ? '#7be3ff' : 'rgba(255,255,255,.8)';
          ctx.lineWidth = 2.6;
          ctx.setLineDash([12, 7]);
          ctx.lineDashOffset = -now / 30;
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
          const tx = bx,
            ty = by,
            pr = 11 + 3 * Math.sin(now / 180);
          ctx.save();
          ctx.strokeStyle = tg ? '#ff6a4a' : '#7be3ff';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(tx, ty, pr, 0, 7);
          ctx.moveTo(tx - pr - 5, ty);
          ctx.lineTo(tx - pr + 5, ty);
          ctx.moveTo(tx + pr - 5, ty);
          ctx.lineTo(tx + pr + 5, ty);
          ctx.moveTo(tx, ty - pr - 5);
          ctx.lineTo(tx, ty - pr + 5);
          ctx.moveTo(tx, ty + pr - 5);
          ctx.lineTo(tx, ty + pr + 5);
          ctx.stroke();
          ctx.restore();
        } else if (mine || GOV.trails) {
          ctx.strokeStyle = mine ? 'rgba(255,216,74,.75)' : 'rgba(255,255,255,.35)';
          ctx.lineWidth = mine ? 2.5 : 1.5;
          ctx.setLineDash([6, 5]);
          ctx.lineDashOffset = -now / 45;
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.lineDashOffset = 0;
        }
        if (sp) {
          // navio: esteira de espuma atrás + casco rotacionado pela rota
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (const [len, al, w] of [[0.18, 0.12, 1.5]]) {
            ctx.strokeStyle = `rgba(255,255,255,${al})`;
            ctx.lineWidth = rr * w;
            ctx.beginPath();
            for (let j = 0; j <= 8; j++) {
              const q = at(Math.max(0, f - (len * j) / 8));
              j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]);
            }
            ctx.stroke();
          }
          ctx.restore();
          if (FXI.complete && FXI.naturalWidth)
            for (let j = 1; j <= 9; j++) {
              const q = at(Math.max(0, f - 0.011 * j)),
                a = 0.62 * (1 - j / 10),
                z = rr * (1.5 + j * 0.42),
                c = (j + ((m.id | 0) % 4)) % 4;
              ctx.save();
              ctx.globalAlpha = a;
              ctx.translate(q[0], q[1]);
              ctx.rotate(j * 1.7);
              ctx.drawImage(FXI, c * 128, 256, 128, 128, -z / 2, -z / 2, z, z);
              ctx.restore();
            }
          drawShip(x, y, Math.max(16, rr * 1.4), ang);
        }
        if (GOV.trails) {
          const spr = FXI.complete && FXI.naturalWidth;
          for (let j = 1; j <= 4; j++) {
            const [tx, ty] = at(Math.max(0, f - 0.035 * j));
            if (spr) {
              const z = rr * (2.6 - j * 0.35);
              ctx.save();
              ctx.globalAlpha = 0.5 - j * 0.09;
              ctx.translate(tx, ty);
              ctx.rotate(j * 2.1 + (m.id | 0));
              ctx.drawImage(FXI, ((j + (m.id | 0)) % 4) * 128, 256, 128, 128, -z / 2, -z / 2, z, z);
              ctx.restore();
            } else {
              ctx.beginPath();
              ctx.arc(tx, ty, rr * (1 - j * 0.17), 0, 7);
              ctx.globalAlpha = 0.36 - j * 0.07;
              ctx.fillStyle = nations[m.nat].color;
              ctx.fill();
            }
          }
          ctx.globalAlpha = 1;
        }
        if (GOV.trails && (sp || Math.hypot(bx - ax, by - ay) > 30)) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(rr + 10, 0);
          ctx.lineTo(rr + 2, -5);
          ctx.lineTo(rr + 2, 5);
          ctx.closePath();
          ctx.fillStyle = mine ? '#ffd84a' : 'rgba(255,255,255,.7)';
          ctx.fill();
          ctx.restore();
        } // seta: sentido da marcha
        ctx.beginPath();
        ctx.arc(x, y, rr, 0, 7);
        ctx.fillStyle = nations[m.nat].color;
        ctx.fill();
        ctx.lineWidth = mine ? 2.5 : 1.5;
        ctx.strokeStyle = mine ? '#ffd84a' : '#fff';
        ctx.stroke();
        if (para) {
          ctx.save();
          ctx.shadowColor = 'rgba(255,255,255,.9)';
          ctx.shadowBlur = 10;
          drawIcon(ctx, 'para', x, y - rr - 14, Math.max(48, rr * 4.4), ang);
          ctx.restore();
          ctx.fillStyle = '#fff';
          drawEmoji(ctx, '🪂', x + rr + 10, y - rr - 2, Math.max(14, rr * 1.5));
        } // paraquedistas: avião de transporte bem visível acima da tropa
        if (!sp && !para && curSc && curSc !== 'nap' && TRPI.complete && TRPI.naturalWidth) {
          const ti = {nap: 0, ww1: 1, ww2: 2}[curSc];
          if (ti !== undefined) {
            const ts = Math.max(26, Math.min(60, rr * 3.4)),
              fl = Math.cos(ang) < -0.2;
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.translate(x, y - rr - ts * 0.38);
            if (fl) ctx.scale(-1, 1);
            ctx.drawImage(TRPI, ti * 16, 0, 16, 16, -ts / 2, -ts / 2, ts, ts);
            ctx.restore();
          }
        } // soldado de época (mosquete / fuzil) ou tanque em 1938
        if (rr >= 6) {
          ctx.fillStyle = '#fff';
          ctx.font = `700 ${rr}px system-ui`;
          ctx.fillText(m.n, x, y + 0.5);
        }
      }
    }
    {
      const sr = inspectReg || selReg;
      if (sr && sr.nat === humanNat && (sr.silo || sr.aa || sr.radar || sr.air)) {
        // alcance de CADA construção do setor (míssil, aeroporto, antiaéreo, radar), cada um com sua cor e rótulo
        const RG = [
          [sr.silo, tkR(humanNat, 'm'), '255,90,70', 'míssil'],
          [sr.air, AIR.R, '255,170,60', 'aeroporto'],
          [sr.aa, tkR(humanNat, 'a'), '80,190,255', 'antiaéreo'],
          [sr.radar, tkR(humanNat, 'r'), '120,235,140', 'radar'],
        ].filter((x) => x[0]);
        ctx.save();
        ctx.font = '700 11px system-ui';
        ctx.textAlign = 'center';
        for (const [, R0, c, nm] of RG) {
          const cx0 = sr.cx * k + cam.x,
            cy0 = sr.cy * k + cam.y;
          ctx.beginPath();
          ctx.arc(cx0, cy0, R0 * k, 0, 7);
          ctx.setLineDash([8, 6]);
          ctx.lineWidth = 2;
          ctx.strokeStyle = 'rgba(' + c + ',.85)';
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(' + c + ',.06)';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(0,0,0,.7)';
          const ty = cy0 - R0 * k - 4;
          ctx.strokeText(nm + ' · ' + R0, cx0, ty);
          ctx.fillStyle = 'rgba(' + c + ',1)';
          ctx.fillText(nm + ' · ' + R0, cx0, ty);
        }
        ctx.restore();
      }
    }
    const tnow = performance.now(),
      slotN = new Map();
    for (const q of missiles) slotN.set(q.f, (slotN.get(q.f) || 0) + 1);
    const slotI = new Map();
    for (let i = missiles.length - 1; i >= 0; i--) {
      const q = missiles[i],
        a = regions[q.f],
        b = regions[q.to],
        f = (tnow - q.t0) / 1000 / q.dur;
      if (f >= 1) {
        const bx = b.cx * k + cam.x,
          by = b.cy * k + cam.y;
        ring(b.cx, b.cy, q.hit && q.k !== 's' ? '#ff7a3a' : '#5ad2ff', q.hit ? (q.k ? 7 : 12) : 7);
        ring(b.cx, b.cy, '#ffd84a', 5);
        spark(b.cx, b.cy, q.hit && q.k !== 's' ? '#ffb03a' : '#5ad2ff', q.hit ? (q.k ? 20 : 60) : 30, q.hit ? (q.k ? 3 : 6) : 4, 1.3);
        if (q.hit && !q.k) spark(b.cx, b.cy, '#777', 30, 2.5, 1.6);
        if (humanNat && (b.nat === humanNat || q.nat === humanNat)) sfx(q.hit ? 'lost' : 'build');
        missiles.splice(i, 1);
        continue;
      }
      const dxw = wdx(a.cx, b.cx),
        ax = a.cx * k + cam.x,
        ay = a.cy * k + cam.y,
        bx = ax + dxw * k,
        by = b.cy * k + cam.y,
        x = ax + (bx - ax) * f,
        y = ay + (by - ay) * f - Math.sin(Math.PI * f) * Math.hypot(bx - ax, by - ay) * (q.k ? 0.04 : 0.18);
      {
        const mg = Math.hypot(bx - ax, by - ay) * 0.25 + 60; // míssil inteiro fora da tela (a trajetória sobe até ~18% do comprimento): não desenha
        if (Math.max(ax, bx) < -mg || Math.min(ax, bx) > cw + mg || Math.max(ay, by) < -mg || Math.min(ay, by) > ch + mg) continue;
      }
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.strokeStyle = 'rgba(255,120,60,.35)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      if (GOV.trails)
        for (let j = 1; j <= 7; j++) {
          const fj = Math.max(0, f - 0.018 * j),
            px = ax + (bx - ax) * fj,
            py = ay + (by - ay) * fj - Math.sin(Math.PI * fj) * Math.hypot(bx - ax, by - ay) * 0.18;
          ctx.beginPath();
          ctx.arc(px, py, 3 + j * 1.4, 0, 7);
          ctx.fillStyle = `rgba(${j < 3 ? '255,170,70' : '190,190,190'},${0.5 - j * 0.06})`;
          ctx.fill();
        }
      {
        const dd = Math.hypot(bx - ax, by - ay),
          hh = q.k ? 0.04 : 0.18,
          vy = by - ay - Math.cos(Math.PI * f) * Math.PI * dd * hh,
          ang = Math.atan2(vy, bx - ax),
          sz = q.k ? 30 : 34,
          sn = slotN.get(q.f),
          si = slotI.get(q.f) || 0;
        slotI.set(q.f, si + 1);
        const lo = sn > 1 ? (si - (sn - 1) / 2) * sz * 0.8 * (1 - f) : 0,
          ln = Math.hypot(bx - ax, by - ay) || 1; // vários projéteis do mesmo setor abrem em leque (não se empilham na saída)
        drawIcon(ctx, q.k === 'b' ? 'bomber' : q.k === 's' ? 'spy' : 'missile', x - ((by - ay) / ln) * lo, y + ((bx - ax) / ln) * lo, sz, ang);
      }
    }
  }
  if (phase === 'play' || phase === 'over') {
    if (GOV.bicons && k >= 1.2) {
      ctx.save();
      ctx.lineCap = 'round'; // trilhos: linha entre setores vizinhos do mesmo dono que têm trilho (é isso que liga o envio instantâneo)
      const rw = Math.max(3, Math.min(9, k * 0.5));
      ctx.beginPath(); // todos os trilhos num traço só (dois traços por trilho, um deles tracejado, pesavam com muitos trilhos)
      for (const r of regions) {
        if (!r.rail || !visible(r)) continue;
        for (const j of r.adj) {
          const o = regions[j];
          if (j < r.id || !o.rail || o.nat !== r.nat || !visible(o)) continue;
          const ax = r.cx * k + cam.x,
            ay = r.cy * k + cam.y,
            bx = ax + wdx(r.cx, o.cx) * k,
            by = o.cy * k + cam.y;
          if (Math.max(ax, bx) < -20 || Math.min(ax, bx) > cw + 20 || Math.max(ay, by) < -20 || Math.min(ay, by) > ch + 20) continue;
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
        }
      }
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(28,20,14,.9)';
      ctx.lineWidth = rw;
      ctx.stroke();
      ctx.setLineDash([rw * 0.5, rw * 0.9]);
      ctx.strokeStyle = 'rgba(235,220,190,.95)';
      ctx.lineWidth = rw * 0.55;
      ctx.stroke();
      ctx.restore();
    }
    const flagR = [],
      anch = flagAnchors();
    for (const r of regions) {
      if (!visible(r)) continue;
      {
        const mg = Math.sqrt(r.cells.length) * k * 0.6 + 60,
          x0 = r.cx * k + cam.x,
          y0 = r.cy * k + cam.y;
        if (x0 < -mg || y0 < -mg || x0 > cw + mg || y0 > ch + mg) continue;
      } // fora da tela: nem calcula
      let star = GOV.stars && r.cap && k >= 1.5 ? Math.max(10, Math.min(20, k * 1.7)) : 0; // tamanho da estrela da capital (0 = não desenha)
      if (GOV.flags && anch.has(r.id) && k >= 3.5 && nations[r.nat] && !nations[r.nat].neutral && viewMode !== 'dip') {
        const fi = capFlag(r.nat);
        if (fi && fi.complete && fi.naturalWidth) {
          const fw = Math.max(22, Math.min(46, k * 3.4)),
            fh = fw * 0.66,
            x = r.cx * k + cam.x,
            y = r.cy * k + cam.y - Math.min(14, k * Math.sqrt(r.cells.length) * 0.32) - fh * 0.5;
          if (!flagR.some((o) => Math.abs(o[0] - x) < (o[2] + fw) / 2 + 2 && Math.abs(o[1] - y) < (o[3] + fh) / 2 + 2)) {
            flagR.push([x, y, fw, fh]);
            ctx.save();
            ctx.strokeStyle = '#e8e2d0';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x - fw / 2, y + fh * 0.9);
            ctx.lineTo(x - fw / 2, y - fh * 0.5);
            ctx.stroke();
            ctx.shadowColor = 'rgba(0,0,0,.6)';
            ctx.shadowBlur = 5;
            ctx.drawImage(fi, x - fw / 2, y - fh * 0.5, fw, fh);
            ctx.shadowBlur = 0;
            ctx.strokeStyle = 'rgba(255,255,255,.7)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x - fw / 2, y - fh * 0.5, fw, fh);
            ctx.restore();
            if (star) {
              // com bandeira, a estrela vai no canto dela (antes a bandeira tomava o lugar e a capital perdia a estrela no zoom)
              ctx.drawImage(starImg(), x + fw / 2 - star * 0.7, y - fh * 0.5 - star * 0.7, star * 1.4, star * 1.4);
              star = 0;
            }
          }
        }
      }
      if (star) {
        const x = r.cx * k + cam.x,
          y = r.cy * k + cam.y - Math.min(14, k * Math.sqrt(r.cells.length) * 0.32) - star * 0.45;
        ctx.drawImage(starImg(), x - star * 0.7, y - star * 0.7, star * 1.4, star * 1.4);
      }
      if (r.armies < 0) continue;
      if (viewMode === 'build') {
        drawBuildIcons(r, k, CF);
        continue;
      }
      if (viewMode === 'terrain' || viewMode === 'dip') continue; // visão de terrenos: sem números, para ver o mapa limpo
      const rr = Math.min(14, k * Math.sqrt(r.cells.length) * 0.32);
      if (rr < (gfx === 'baixo' ? 8 : 6) || ((gfx === 'alto' || gfx === 'ultra') && k < fitK * 1.3)) continue; // no Alto, com a visão mais ampla (zoom mínimo) as quantidades de tropas somem e voltam com um pouco mais de zoom
      if (
        gfx === 'baixo' &&
        r.nat !== humanNat &&
        r !== selReg &&
        !multi.has(r.id) &&
        !fightAt.has(r.id) &&
        !(r.att > 0) &&
        !(humanNat && r.adj.some((i) => regions[i].nat === humanNat))
      )
        continue; // Baixo: sem números nos setores distantes
      const x = r.cx * k + cam.x,
        y = r.cy * k + cam.y;
      {
        const s = r.siege;
        if (s && !s.conq && r.att > 0 && s.idx > 0 && s.idx < s.order.length) {
          // impasse: atacantes no lado dominado, defensores no lado que resiste
          const tn = performance.now();
          if (!s.cc || tn - s.cc.t > 450) {
            let ax = 0,
              ay = 0,
              dx = 0,
              dy = 0,
              na = 0,
              nd = 0;
            const st = Math.max(1, Math.floor(s.order.length / 300));
            for (let i = 0; i < s.order.length; i += st) {
              const c = s.order[i],
                cx = (c % W) + 0.5,
                cy = ((c / W) | 0) + 0.5;
              if (i < s.idx) {
                ax += cx;
                ay += cy;
                na++;
              } else {
                dx += cx;
                dy += cy;
                nd++;
              }
            }
            s.cc = {t: tn, ax: na ? ax / na : r.cx, ay: na ? ay / na : r.cy, dx: nd ? dx / nd : r.cx, dy: nd ? dy / nd : r.cy};
          }
          const r2 = Math.max(7, rr * 0.85),
            pts = [
              [s.cc.ax, s.cc.ay, Math.floor(r.att), nations[s.own].color, '⚔'],
              [s.cc.dx, s.cc.dy, Math.floor(r.armies), nations[r.nat].color, '🛡'],
            ];
          {
            const pr = Math.min(1, s.idx / s.order.length),
              bw = Math.max(34, r2 * 3),
              bx0 = x - bw / 2,
              by0 = y + Math.max(r2, rr) + 6 + r2 * 0.3;
            ctx.fillStyle = 'rgba(8,16,28,.85)';
            ctx.fillRect(bx0 - 1, by0 - 1, bw + 2, 7);
            ctx.fillStyle = nations[s.own].color;
            ctx.fillRect(bx0, by0, bw * pr, 5);
            const fl2 = 0.5 + 0.5 * Math.sin(now / 120);
            ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.4 * fl2})`;
            ctx.fillRect(bx0 + bw * pr - 2, by0 - 1, 3, 7);
          } // barra do cerco: quanto o atacante já avançou
          {
            const bw2 = Math.max(34, r2 * 3),
              bx2 = x - bw2 / 2,
              by2 = y + Math.max(r2, rr) + 6 + r2 * 0.3 + 9,
              tt = Math.max(1, r.att + r.armies),
              fa = Math.max(0, Math.min(1, r.att / tt));
            ctx.fillStyle = 'rgba(8,16,28,.85)';
            ctx.fillRect(bx2 - 1, by2 - 1, bw2 + 2, 7);
            ctx.fillStyle = nations[s.own].color;
            ctx.fillRect(bx2, by2, bw2 * fa, 5);
            ctx.fillStyle = nations[r.nat].color;
            ctx.fillRect(bx2 + bw2 * fa, by2, bw2 * (1 - fa), 5);
          }
          for (const [px, py, n, col, ic] of pts) {
            const X = px * k + cam.x,
              Y = py * k + cam.y;
            ctx.beginPath();
            ctx.arc(X, Y, r2, 0, 7);
            ctx.fillStyle = CF2;
            ctx.fill();
            ctx.lineWidth = 3;
            ctx.strokeStyle = col;
            ctx.stroke();
            ctx.fillStyle = CT;
            ctx.font = `700 ${r2 * 1.05}px system-ui`;
            ctx.fillText(n, X, Y + 0.5);
            if (r2 >= 9) {
              ctx.font = `${r2 * 0.75}px system-ui`;
              ctx.fillText(ic, X, Y - r2 - 4);
            }
          }
          continue;
        }
      }
      const hot = r.nat === humanNat || r === selReg || multi.has(r.id) || fightAt.has(r.id),
        rb = hot ? rr : rr * 0.8;
      ctx.globalAlpha = hot ? 1 : 0.8;
      ctx.beginPath();
      ctx.arc(x, y, rb, 0, 7);
      ctx.fillStyle = CF;
      ctx.fill();
      ctx.lineWidth = hot ? 2 : 1.4;
      ctx.strokeStyle = outF(r) ? '#9aa4ad' : r.nat === humanNat ? (atl ? '#b8860b' : '#ffd84a') : nations[r.nat].color;
      ctx.stroke();
      {
        const sp = numSprite(String(Math.floor(r.armies)), rb * 1.05, CT);
        ctx.drawImage(sp.c, x - sp.w / 2, y - sp.h / 2, sp.w, sp.h);
      }
      ctx.fillStyle = CT;
      ctx.globalAlpha = 1;
      if (viewMode === 'troops' && rr >= 8 && Math.abs(r.gr || 0) >= 0.05) {
        const g = r.gr;
        ctx.font = `700 ${Math.max(9, rr * 0.7)}px system-ui`;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,.75)';
        const tx = (g > 0 ? '▲' : '▼') + Math.abs(g).toFixed(1);
        ctx.strokeText(tx, x, y - rr - 6);
        ctx.fillStyle = g > 0 ? '#6dff9a' : '#ff7a6e';
        ctx.fillText(tx, x, y - rr - 6);
        ctx.fillStyle = CT;
      }
      if ((viewMode === 'popgr' || viewMode === 'pop') && rr >= 8) {
        const tx = viewMode === 'pop' ? popTxt(r.pop) : ((r.pg || 0) >= 0 ? '+' : '−') + Math.abs((r.pg || 0) * 100).toFixed(1) + '%';
        ctx.font = `700 ${Math.max(9, rr * 0.7)}px system-ui`;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,.75)';
        ctx.strokeText(tx, x, y - rr - 6);
        ctx.fillStyle = viewMode === 'pop' ? '#ffd9a0' : (r.pg || 0) >= 0 ? '#6dff9a' : '#ff7a6e';
        ctx.fillText(tx, x, y - rr - 6);
        ctx.fillStyle = CT;
      }
      if (
        GOV.bicons &&
        rr >= 9 &&
        (r.farm || r.mine || r.rail || r.fort || r.port || r.silo || r.aa || r.radar || r.air || r.fab || r.uni || r.dam || r.occ || r.rebel || r.revw || r.cerco)
      ) {
        const ks = BLD.filter((b) => r[b[0]]),
          isz = rr * 0.95,
          fl = [r.cerco ? '⛓' : '', r.rebel ? '🔥' : r.reva ? '❗' : r.revw ? '⚠' : '', r.occ ? '🏴' : '', r.dam ? '💥' : ''].filter(Boolean),
          gf = outF(r);
        // a fileira inteira de ícones (estados + construções) é uma imagem pronta, reaproveitada por todos os setores com o mesmo conjunto
        const o = stripSprite(fl, ks, isz, gf),
          sk = isz / o.S;
        ctx.drawImage(o.c, x - (o.n * isz) / 2 - o.P * sk, y + rr + 7 - isz / 2 - o.P * sk, (o.n * o.S + 2 * o.P) * sk, (o.S + 2 * o.P) * sk);
      }
    }
  }
  if (phase === 'play') EVUI.icons(ctx, cam, cw, ch);
  drawAlerts(now, k);
  if (ord) {
    const k = cam.k,
      nc = (wx) => {
        const s0 = wx * k + cam.x;
        return s0 + Math.round((ord.x - s0) / (W * k)) * W * k;
      },
      sx = nc(ord.src.cx),
      sy = ord.src.cy * k + cam.y,
      tr = regionAt({clientX: ord.x, clientY: ord.y}),
      ok = tr && tr !== ord.src,
      ex = ok ? nc(tr.cx) : ord.x,
      ey = ok ? tr.cy * k + cam.y : ord.y;
    if (ord.front && ok) {
      ctx.save();
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = tr.nat === humanNat ? 'rgba(110,231,160,.8)' : 'rgba(255,107,90,.85)';
      for (const x of frontOf(tr)) {
        ctx.beginPath();
        ctx.moveTo(nc(x.cx), x.cy * k + cam.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = ok ? (tr.nat === humanNat ? '#6ee7a0' : '#ff6b5a') : 'rgba(255,255,255,.55)';
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);
    const an = Math.atan2(ey - sy, ex - sx);
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - 16 * Math.cos(an - 0.45), ey - 16 * Math.sin(an - 0.45));
    ctx.lineTo(ex - 16 * Math.cos(an + 0.45), ey - 16 * Math.sin(an + 0.45));
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx, sy, 7, 0, 7);
    ctx.fill();
    ctx.restore();
  }
  if (fxp.length) {
    for (const p of fxp) {
      const a = 1 - p.t / p.l,
        x = p.x * k + cam.x,
        y = p.y * k + cam.y;
      if (x < -40 || y < -40 || x > cw + 40 || y > ch + 40) continue;
      ctx.globalAlpha = Math.max(0, a);
      if (p.ring) {
        ctx.beginPath();
        ctx.arc(x, y, Math.max(2, p.ring * k * (1 - a)), 0, 7);
        ctx.strokeStyle = p.c;
        ctx.lineWidth = 3 * a + 0.5;
        ctx.stroke();
      } else if (p.spr) {
        if (!(FXI.complete && FXI.naturalWidth)) continue;
        const g = 1 - a,
          sz = Math.max(10, Math.min(p.kind === 1 ? 64 : 240, p.sz * k)),
          sc = p.kind === 1 ? 0.55 + g * 0.95 : p.kind === 2 ? 0.5 + g * 0.9 : 0.45 + Math.min(1, g * 3) * 0.75; // fumaça cresce e some; clarão estoura rápido; explosão cresce
        ctx.globalAlpha = Math.max(0, p.kind === 1 ? Math.min(1, a * 1.6) * 0.45 : p.kind === 2 ? a * a : Math.pow(a, 0.7));
        ctx.save();
        if (p.kind === 1) ctx.globalCompositeOperation = 'darken';
        /* fumaça só escurece: linhas de fronteira (escuras) nunca são cobertas */ ctx.translate(x, y);
        ctx.rotate(p.rot + g * p.vr);
        const w = sz * sc;
        ctx.drawImage(FXI, p.col * 128, p.row * 128, 128, 128, -w / 2, -w / 2, w, w);
        ctx.restore();
      } else if (p.sm) {
        ctx.beginPath();
        ctx.arc(x, y, (p.r + (1 - a) * 9) * Math.max(0.6, Math.min(1.8, k * 0.5)), 0, 7);
        ctx.globalAlpha = Math.max(0, a * 0.42);
        ctx.fillStyle = p.c;
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, p.r * (0.6 + a * 0.6), 0, 7);
        ctx.fillStyle = p.c;
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  if (GOV.geo) drawGeo(k);
  if (k < 10 && GOV.labels) {
    // só os maiores países aparecem com o mapa afastado; quanto mais zoom, mais nomes. Rótulos que colidem são omitidos.
    const minSz = k < 2 ? 15 : k < 3 ? 12 : k < 5 ? 10 : 9,
      placed = [],
      list = [];
    _lfBudget = 3;
    for (let id = 1; id <= NN; id++) {
      const n = nations[id];
      if (!n.secs.length) continue;
      if (Math.sqrt(n.cells) * k * 1.3 < minSz) continue; // pequeno demais para este zoom
      const lf = labelFit(n);
      if (!lf) continue;
      const sz = Math.round(Math.min(24, lf.fw * k * 0.97) * 2) / 2;
      if (sz < minSz) continue;
      const x = lf.cx * k + cam.x,
        y = lf.cy * k + cam.y;
      if (x < -80 || y < -60 || x > cw + 80 || y > ch + 60) continue;
      list.push([n, sz, x, y, lf]);
    }
    list.sort((p, q) => q[0].cells - p[0].cells);
    for (const [n, sz, x, y, lf] of list) {
      ctx.font = mapTheme === 'atlas' ? `700 ${sz}px Georgia,'Times New Roman',serif` : `700 ${sz}px system-ui`;
      if (mapTheme === 'atlas') ctx.letterSpacing = Math.max(1, sz * 0.12) * 0.5 + 'px';
      let mw = 0;
      for (const ln of lf.lines) mw = Math.max(mw, measureCached(ctx.font + ctx.letterSpacing, ln));
      const w = mw / 2 + 2,
        h = (lf.hh * k) / 2;
      if (placed.some((r) => Math.abs(r[0] - x) < r[2] + w && Math.abs(r[1] - y) < r[3] + h)) continue;
      placed.push([x, y, w, h]);
      const top = y - (lf.hh * k) / 2,
        lh = 1.05 * sz;
      lf.lines.forEach((ln, i) => {
        const yy = top + (i + 0.5) * lh,
          so = GOV.lblo && now - camT > 200,
          sp = txtSpr(ln, ctx.font, atl ? '#3a2a1e' : '#fff', so ? (atl ? 'rgba(244,236,214,.9)' : 'rgba(5,13,24,.85)') : null, 3, mapTheme === 'atlas' ? ctx.letterSpacing : '');
        ctx.drawImage(sp.c, x - sp.w / 2, yy - sp.h / 2, sp.w, sp.h);
      });
      if (mapTheme === 'atlas') ctx.letterSpacing = '0px';
      if (n.pl && sz >= 10) {
        const yp = top + lf.lines.length * lh + 0.4 * sz;
        ctx.font = `600 ${Math.max(9, sz * 0.55)}px system-ui`;
        ctx.fillStyle = atl ? '#7a1f1f' : '#ffd84a';
        {
          const fs = Math.max(9, sz * 0.55),
            ic = fs * 1.1;
          ctx.strokeText(n.pl, x + ic / 2, yp);
          ctx.fillText(n.pl, x + ic / 2, yp);
          drawEmoji(ctx, '👤', x - ctx.measureText(n.pl).width / 2 - ic * 0.2, yp, ic, ctx.fillStyle);
        }
      }
    }
  }
}
/* ---------- rótulos dos países: o maior texto que cabe DENTRO do território (1 ou 2 linhas) ---------- */
let _lfS = null;
let _lfBudget = 3;
function labelFit(n) {
  const cells = n.cells,
    ok = n._lf !== undefined && n._lfs === n.secs.length && n._lfp === !!n.pl && n._lft === mapTheme && Math.abs(cells - n._lfc) <= Math.max(2, n._lfc * 0.04);
  if (ok) return n._lf;
  if (n._lf !== undefined && _lfBudget <= 0) return n._lf; // limita recálculos por quadro (usa o anterior)
  _lfBudget--;
  const b = natBox[n.id];
  if (!b) return null;
  const bx = b[0],
    by = b[1],
    bw = b[2] - b[0] + 1,
    bh = b[3] - b[1] + 1;
  n._lfc = cells;
  n._lfs = n.secs.length;
  n._lfp = !!n.pl;
  n._lft = mapTheme;
  if (bw < 2 || bh < 2 || bw * bh > 260000) {
    n._lf = null;
    return null;
  }
  const need = (bw + 1) * (bh + 1);
  if (!_lfS || _lfS.length < need) _lfS = new Int32Array(need + 1024);
  const S = _lfS,
    st = bw + 1;
  for (let x = 0; x <= bw; x++) S[x] = 0;
  for (let y = 0; y < bh; y++) {
    let row = 0;
    S[(y + 1) * st] = 0;
    const o = (by + y) * W + bx;
    for (let x = 0; x < bw; x++) {
      if (disp[o + x] === n.id) row++;
      S[(y + 1) * st + x + 1] = S[y * st + x + 1] + row;
    }
  }
  const atlas = mapTheme === 'atlas';
  ctx.font = atlas ? "700 100px Georgia,'Times New Roman',serif" : '700 100px system-ui';
  const adj = atlas ? 1.12 : 1,
    wd = (t) => (measureCached(ctx.font, t) / 100) * adj,
    name = n.name,
    opts = [{L: [name], r: wd(name)}];
  const ws = name.split(' ');
  if (ws.length > 1) {
    let bs = null;
    for (let i = 1; i < ws.length; i++) {
      const a = ws.slice(0, i).join(' '),
        c = ws.slice(i).join(' '),
        r = Math.max(wd(a), wd(c));
      if (!bs || r < bs.r) bs = {L: [a, c], r};
    }
    opts.push(bs);
  }
  const pl = n.pl ? 1 : 0,
    step = bw * bh > 20000 ? 3 : bw * bh > 3000 ? 2 : 1,
    cx0 = n.cx - bx,
    cy0 = n.cy - by;
  let res = null;
  for (let fw = Math.min(40, bh, bw); fw >= 1.2 && !res; fw *= 0.9) {
    for (const o of opts) {
      const w = o.r * fw + 1,
        hh = (o.L.length * 1.05 + pl * 0.75) * fw + 0.6;
      if (w > bw || hh > bh) continue;
      const wi = Math.ceil(w),
        hi = Math.ceil(hh);
      let bd = 1e18,
        px = 0,
        py = 0;
      for (let y = 0; y + hi <= bh; y += step)
        for (let x = 0; x + wi <= bw; x += step) {
          const f = S[(y + hi) * st + x + wi] - S[y * st + x + wi] - S[(y + hi) * st + x] + S[y * st + x];
          if (f < wi * hi * 0.95) continue;
          const dx = x + wi / 2 - cx0,
            dy = y + hi / 2 - cy0,
            d = dx * dx + dy * dy;
          if (d < bd) {
            bd = d;
            px = x;
            py = y;
          }
        }
      if (bd < 1e18) {
        res = {fw, cx: bx + px + wi / 2, cy: by + py + hi / 2, lines: o.L, hh};
        break;
      }
    }
  }
  n._lf = res;
  return res;
}
// nomes de mares, montanhas e rios (lon, lat, nome, tamanho, ângulo): aparecem conforme o zoom e somem onde o cenário recortou o mapa
const GEO = [
  ['s', -35, 28, 'OCEANO ATLÂNTICO', 9, -12],
  ['s', -22, -18, 'OCEANO ATLÂNTICO SUL', 7, -30],
  ['s', -150, 15, 'OCEANO PACÍFICO', 9, 0],
  ['s', -120, -30, 'OCEANO PACÍFICO SUL', 7, 0],
  ['s', 80, -18, 'OCEANO ÍNDICO', 9, 0],
  ['s', 20, 80, 'OCEANO ÁRTICO', 6, 0],
  ['s', 18, 34.5, 'MAR MEDITERRÂNEO', 3.2, 0],
  ['s', 3, 56, 'MAR DO NORTE', 2.2, 0],
  ['s', 19.5, 58.3, 'MAR BÁLTICO', 1.8, -65],
  ['s', 34, 43.3, 'MAR NEGRO', 2.1, 0],
  ['s', 51, 41, 'MAR CÁSPIO', 1.6, -80],
  ['s', 38.6, 20.5, 'MAR VERMELHO', 2, -55],
  ['s', 51.5, 27, 'GOLFO PÉRSICO', 1.5, -35],
  ['s', 113, 13, 'MAR DA CHINA MERIDIONAL', 3, -35],
  ['s', 134, 40, 'MAR DO JAPÃO', 2.2, -50],
  ['s', 65, 15, 'MAR ARÁBICO', 3, 0],
  ['s', -90, 24.5, 'GOLFO DO MÉXICO', 2.6, 0],
  ['s', -75, 15, 'MAR DO CARIBE', 2.6, 0],
  ['s', -175, 59, 'MAR DE BERING', 2.6, 0],
  ['s', -85, 60, 'BAÍA DE HUDSON', 2.2, 0],
  ['s', 85, 10, 'BAÍA DE BENGALA', 2.2, -30],
  ['m', 86, 28.2, 'HIMALAIA', 2.4, -8],
  ['m', -70, -20, 'ANDES', 2.6, -82],
  ['m', 9, 46.5, 'ALPES', 1.4, -8],
  ['m', -111, 45, 'MONTANHAS ROCHOSAS', 2.6, -70],
  ['m', 59.5, 58, 'URAIS', 1.8, -85],
  ['m', 44, 42.6, 'CÁUCASO', 1.2, -18],
  ['m', -3, 31.5, 'ATLAS', 1.6, -12],
  ['m', -80, 38, 'APALACHES', 1.5, -48],
  ['m', 24.5, 47.6, 'CÁRPATOS', 1.3, -30],
  ['r', 31.2, 25.5, 'Rio Nilo', 1.8, -88],
  ['r', -61, -3.2, 'Rio Amazonas', 2.2, -6],
  ['r', -91.2, 35.5, 'Rio Mississippi', 1.6, -88],
  ['r', 24, 45.2, 'Rio Danúbio', 1.2, -4],
  ['r', 47, 51, 'Rio Volga', 1.5, -80],
  ['r', 112.5, 30.8, 'Rio Yangtzé', 1.6, -8],
  ['r', 80, 26, 'Rio Ganges', 1.4, 12],
];
let _gb = null,
  _gbK = '';
function geoBox() {
  const key = curSc + '|' + regions.length;
  if (key !== _gbK) {
    _gbK = key;
    const b = scBox();
    _gb = b ? [b[0] - 30, b[2] + 30, b[1] - 30, b[3] + 30] : null;
  }
  return _gb;
}
function drawGeo(k) {
  if (k < 0.5) return;
  const B = geoBox();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [t, lo, la, nm, w, an] of GEO) {
    const wx = (lo + 180) * 2,
      wy = (84 - la) * 2;
    if ((t === 'm' && k < 2.2) || (t === 'r' && k < 3) || (t === 's' && w < 4 && k < 1.1)) continue;
    if (w >= 4 && k > 5) continue;
    if (B && !(wx >= B[0] && wx <= B[1] && wy >= B[2] && wy <= B[3])) continue;
    const sz = Math.round(Math.min(t === 's' ? (w >= 4 ? 14 : 9) : 10, w * k * (t === 's' ? (w >= 4 ? 0.45 : 0.5) : 0.7)) * 2) / 2;
    if (sz < 5.5) continue; // o texto acompanha o zoom (sem tamanho mínimo): afastando fica pequeno e some, só dá para ler aproximando
    for (const off of [-W, 0, W]) {
      const x = (wx + off) * k + cam.x,
        y = wy * k + cam.y;
      if (x < -160 || x > cw + 160 || y < -40 || y > ch + 40) continue;
      const txt = t === 'm' ? '▲ ' + nm : nm,
        sp = txtSpr(
          txt,
          `${t === 's' ? 'italic 600' : t === 'm' ? '700' : 'italic 500'} ${sz}px Georgia,serif`,
          t === 's' ? 'rgba(170,205,235,.38)' : t === 'm' ? 'rgba(235,225,200,.6)' : 'rgba(120,195,235,.65)',
          'rgba(6,16,28,.45)',
          2,
          (t === 's' ? sz * 0.18 : sz * 0.08) + 'px',
        );
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((an * Math.PI) / 180);
      ctx.drawImage(sp.c, -sp.w / 2, -sp.h / 2, sp.w, sp.h);
      ctx.restore();
    }
  }
  ctx.restore();
}
function applyGfx(level, manual) {
  if (!GFX[level]) return;
  gfx = level;
  if (manual) {
    lite = 1;
    try {
      localStorage.removeItem('war_lite');
    } catch {}
    gfxAuto = false;
    GOO = {};
    goSave();
    try {
      localStorage.setItem('war_gfx', level);
    } catch {}
  }
  goRecalc();
  goRender();
  document.body.classList.toggle('lowfx', gfx === 'baixo');
  document.querySelectorAll('.gfxseg button').forEach((b) => b.classList.toggle('on', b.dataset.g === gfx));
  const gs = document.querySelector('#gfxauto');
  if (gs) gs.textContent = gfxAuto ? '(automático para o seu dispositivo)' : '';
  resize();
  if (worldReady) {
    clampCam();
    camT = performance.now();
  }
  if (worldReady) {
    setScale(gfxS());
    buildStatic();
    buildOcean();
    for (let id = 1; id <= NN; id++) buildNat(id);
    snap = null;
    mapDirty = true;
  }
}
/* ---------- estado de jogo (cliente) ---------- */
const NAT_ME = () => nations[humanNat];
let paused = false,
  logs = [],
  marches = [],
  gt = 0,
  last = 0,
  uiAcc = 0,
  selT = 0,
  ws = null,
  me = {id: 0, tok: ''},
  players = [],
  queue = [],
  worldReady = false,
  cfg = {},
  isHost = false,
  botSet = new Set();
const picking = () => phase === 'room' || phase === 'select';
const takenNats = () => players.filter((p) => p.nat && p.id !== me.id).map((p) => p.nat);
const allied = (a, b) => a === b || nations[a].allies.has(b);
function log(t) {
  logs.push(t);
  if (logs.length > 6) logs.shift();
  const el = $('#log');
  if (el) el.innerHTML = logs.map((l) => `<div>${l}</div>`).join('');
}
const NTF = [];
let ntfU = 0;
function ntfRender() {
  const l = $('#ntfl');
  if (!l) return;
  l.innerHTML = NTF.length ? NTF.map((n) => `<div><small>${n.t}</small>${n.m}</div>`).join('') : '<div class="muted">Sem avisos.</div>';
  const b = $('#ntf');
  $('#ntfn').textContent = ntfU ? ntfU : '';
  b.classList.toggle('new', ntfU > 0);
}
function ntfAdd(m, key) {
  const d = new Date(),
    t = String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0');
  if (key && NTF[0] && NTF[0].key === key) {
    const n = ++NTF[0].n;
    Object.assign(NTF[0], {t, m: m + ` <b>×${n}</b>`});
  } else {
    NTF.unshift({t, m, key, n: 1});
    if (NTF.length > 40) NTF.pop();
    if (!$('#ntfp').classList.contains('on')) ntfU++;
  }
  ntfRender();
}
// Avisos do mesmo tipo (key: ataque, míssil, revolta...) viram um só, com contador; e no máximo TOAST_MAX avisos simples ficam na tela
// (antes uma chuva de mísseis ou capturas empilhava até cobrir o mapa). Os que têm botões (pedem resposta) não entram no limite.
const TOAST_MAX = 3;
function toast(msg, btns, key) {
  if (!btns && document.body.classList.contains('tmv')) {
    ntfAdd(msg, key);
    return;
  } // celular: avisos simples vão para a caixinha 🔔 (os que pedem resposta continuam na tela)
  const box = $('#toasts'),
    old = key && box.querySelector(`.toast[data-k="${key}"]`),
    d = document.createElement('div'),
    n = old ? +old.dataset.n + 1 : 1;
  if (old) old.remove();
  d.className = 'toast';
  if (key) d.dataset.k = key;
  if (btns) d.dataset.ask = 1;
  d.dataset.n = n;
  d.innerHTML = `<span>${msg}${n > 1 ? ` <b>×${n}</b>` : ''}</span>`;
  for (const [t, f] of btns || []) {
    const b = document.createElement('button');
    b.textContent = t;
    b.onclick = () => {
      f();
      d.remove();
    };
    d.appendChild(b);
  }
  box.appendChild(d);
  const simple = box.querySelectorAll('.toast:not([data-ask])');
  for (let i = 0; i < simple.length - TOAST_MAX; i++) simple[i].remove(); // saem os mais antigos
  setTimeout(() => d.remove(), btns ? 30000 : 4500);
}
const paraOk = (a, b) => !!(a.air && !BAN.has('para') && !b.coastal && b.nat !== a.nat && !a.adj.includes(b.id) && Math.hypot(wdx(a.cx, b.cx), a.cy - b.cy) <= AIR.R); // paraquedistas: do aeroporto a setor INTERIOR inimigo ao alcance
const linkOk = (a, b) => _linkOk(regions, a, b) || paraOk(a, b),
  reach = (a) => {
    const l = _reach(regions, a);
    if (a.air) for (const b of regions) if (paraOk(a, b)) l.push(b.id);
    return l;
  };
function setOwner(r, nid) {
  const old = nations[r.nat];
  old.secs.splice(old.secs.indexOf(r), 1);
  old.cells -= r.wc;
  r.nat = nid;
  const n = nations[nid];
  n.secs.push(r);
  n.cells += r.wc;
  n.alive = true;
  if (!old.secs.length) old.alive = false;
  const b = natBox[nid];
  for (const c of [
    [r.box[0], r.box[1]],
    [r.box[2], r.box[3]],
  ]) {
    b[0] = Math.min(b[0], c[0]);
    b[1] = Math.min(b[1], c[1]);
    b[2] = Math.max(b[2], c[0]);
    b[3] = Math.max(b[3], c[1]);
  }
  markNat(old.id);
  markNat(nid);
}
/* frente de conquista (só visual) */
const TD = new Int16Array(W * H);
function buildSiege(r, own) {
  const q = [];
  for (const c of r.cells) TD[c] = -1;
  for (const c of r.cells) {
    const x = c % W;
    const nb = [x > 0 ? c - 1 : -1, x < W - 1 ? c + 1 : -1, c >= W ? c - W : -1, c < W * H - W ? c + W : -1];
    for (const n of nb)
      if (n >= 0 && reg[n] !== r.id && disp[n] === own) {
        TD[c] = 0;
        q.push(c);
        break;
      }
  }
  if (!q.length) {
    TD[r.cells[0]] = 0;
    q.push(r.cells[0]);
  }
  for (let k = 0; k < q.length; k++) {
    const c = q[k],
      x = c % W;
    for (const n of [x > 0 ? c - 1 : -1, x < W - 1 ? c + 1 : -1, c >= W ? c - W : -1, c < W * H - W ? c + W : -1])
      if (n >= 0 && reg[n] === r.id && TD[n] < 0) {
        TD[n] = TD[c] + 1;
        q.push(n);
      }
  }
  const order = r.cells
    .map((c) => [(TD[c] < 0 ? 999 : TD[c]) + Math.random() * 2.4, c])
    .sort((a, b) => a[0] - b[0])
    .map((o) => o[1]);
  return {own, order, idx: 0, target: 0, conq: false};
}
function revertSiege(r) {
  const s = r.siege;
  if (!s) return;
  for (let i = 0; i < s.idx; i++) flip(s.order[i], r.nat);
  r.siege = null;
}
function finishSiege(r) {
  const s = r.siege;
  if (!s) return;
  for (let i = s.idx; i < s.order.length; i++) flip(s.order[i], s.own);
  r.siege = null;
}
// garantia de repintura: ao terminar a conquista de um setor, refaz todas as células dele (se algum pixel ficou com a cor do antigo dono, volta para a do novo)
function repaintReg(r) {
  for (const c of r.cells) {
    if (disp[c] !== r.nat) flip(c, r.nat);
    else if (fDisp) {
      pixDirty.add(c);
      if (hiOk) hiDirty.add(c);
    }
  }
  markNat(r.nat);
  mapDirty = true;
  lastRender = 0;
}
let sweepI = 0;
// rede de segurança: setor sem cerco ativo nunca fica com pixels da cor do dono antigo (varre alguns setores por quadro)
function sweepColors() {
  for (let k = 0; k < 6; k++) {
    const r = regions[sweepI++ % regions.length];
    if (!r || r.siege) continue;
    for (const c of r.cells)
      if (disp[c] !== r.nat) {
        repaintReg(r);
        break;
      }
  }
}
function stepSieges(dt) {
  sweepColors();
  for (const r of regions) {
    const s = r.siege;
    if (!s) continue;
    const rate = s.conq ? Math.max(90, Math.abs(s.target - s.idx) * 8) * dt : Math.max(10, Math.abs(s.target - s.idx) * 3) * dt;
    let mv = Math.max(1, Math.round(rate));
    if (s.idx < s.target) {
      while (mv-- > 0 && s.idx < s.target) flip(s.order[s.idx++], s.own);
    } else if (s.idx > s.target) {
      while (mv-- > 0 && s.idx > s.target) flip(s.order[--s.idx], r.nat);
    }
    if (s.conq && s.idx >= s.order.length) {
      r.siege = null;
      repaintReg(r);
    } else if (!s.conq && s.idx === 0 && s.target === 0) r.siege = null;
  }
}
function applyReg(e, instant) {
  if (e.length === 2) {
    // só as tropas mudaram (servidor manda [id,tropas])
    const r = regions[e[0]],
      oldA = r.armies,
      arm = e[1];
    if (!instant && oldA >= 0 && arm >= 0 && arm < oldA - 1 && visible(r)) spark(r.cx, r.cy, '#ff5a4a', Math.min(14, (oldA - arm) * 2), 2.6, 0.6);
    r.armies = arm;
    return;
  }
  const [id, nat, arm, fl, so, fr, att] = e,
    r = regions[id],
    oldArm = r.armies,
    oldFl =
      (r.rail ? 1 : 0) | (r.fort ? 2 : 0) | (r.port ? 4 : 0) | (r.silo ? 8 : 0) | (r.aa ? 16 : 0) | (r.radar ? 32 : 0) | (r.air ? 64 : 0) | (r.fab ? 128 : 0) | (r.uni ? 256 : 0),
    oldNat = r.nat;
  if (!instant && nat !== oldNat && nations[nat] && visible(r)) {
    ring(r.cx, r.cy, nations[nat].color, Math.sqrt(r.cells.length) * 0.9 + 1);
    spark(r.cx, r.cy, nations[nat].color, 16, 3.2, 0.9);
  }
  if (!instant) {
    if (nat !== oldNat) {
      if (nat === humanNat) sfx('conquer');
      else if (oldNat === humanNat) sfx('lost');
    } else if (nat === humanNat && fl & ~oldFl & 511) sfx('build');
  }
  if (!instant && nat !== oldNat && humanNat && nations[nat]) {
    // avisos de captura (seu setor perdido / setor inimigo conquistado por você)
    const nm = rn(r);
    let msg = null,
      cls = '';
    if (oldNat === humanNat) msg = `⚠ Seu setor <b>${nm}</b> foi capturado por ${nations[nat].name}!`;
    else if (nat === humanNat) msg = `✔ Você capturou <b>${nm}</b>${oldNat && nations[oldNat] ? ' de ' + nations[oldNat].name : ''}!`;
    if (msg) {
      log(msg);
      toast(msg, null, oldNat === humanNat ? 'perdeu' : 'capturou');
    }
  }
  if (!instant && visible(r)) {
    if (fl & ~oldFl & 511) {
      ring(r.cx, r.cy, '#7dffb0', 5);
      spark(r.cx, r.cy, '#7dffb0', 14, 2.4, 0.9);
    } else if (nat === oldNat && oldArm >= 0 && arm >= 0 && arm < oldArm - 1) {
      spark(r.cx, r.cy, '#ff5a4a', Math.min(14, (oldArm - arm) * 2), 2.6, 0.6);
    }
  }
  {
    const nd = fl & 1024 ? 2 : fl & 512 ? 1 : 0;
    if (!instant && nd > (r.dam || 0) && visible(r)) boom(r, nd > 1);
  }
  r.cerco = !!(fl & (1 << 30));
  r.att = att || 0;
  r.armies = arm;
  r.rail = !!(fl & 1);
  r.fort = !!(fl & 2);
  r.port = !!(fl & 4);
  r.silo = !!(fl & 8);
  r.aa = !!(fl & 16);
  r.radar = !!(fl & 32);
  r.air = !!(fl & 64);
  r.fab = !!(fl & 128);
  r.uni = !!(fl & 256);
  r.dam = fl & 1024 ? 2 : fl & 512 ? 1 : 0;
  r.occ = !!(fl & 2048);
  r.revw = !!(fl & 4096);
  r.revp = (fl >> 15) & 31;
  r.reva = !!(fl & 8192);
  r.rebel = !!(fl & 16384);
  r.rarm = (fl >> 20) & 1023;
  {
    const fg = arm < 0;
    if (fg !== !!r.fg) {
      r.fg = fg;
      if (fogOn && fDisp) {
        pixRow = 0;
        mapDirty = true;
      }
    }
  }
  if (nat !== r.nat) {
    if (instant) {
      r.siege = null;
      setOwner(r, nat);
      for (const c of r.cells) flip(c, nat);
      repaintReg(r);
      return;
    }
    if (r.siege && r.siege.own !== nat) revertSiege(r);
    if (!r.siege) r.siege = buildSiege(r, nat);
    r.siege.conq = true;
    r.siege.target = r.siege.order.length;
    setOwner(r, nat);
    return;
  }
  if (so && fr > 0) {
    if (r.siege && (r.siege.conq || r.siege.own !== so)) {
      if (r.siege.conq) finishSiege(r);
      else revertSiege(r);
    }
    if (!r.siege) r.siege = buildSiege(r, so);
    const s = r.siege;
    s.target = Math.round((fr / 100) * s.order.length);
    if (instant) {
      while (s.idx < s.target) flip(s.order[s.idx++], s.own);
    }
  } else if (r.siege && !r.siege.conq) r.siege.target = 0;
}
const income = (n) => {
  let s = 0;
  for (const r of n.secs) {
    if (r.rebel) continue;
    const f = Math.max(0.6, Math.min(1.8, Math.sqrt(r.cells.length / SZ)));
    s += (0.28 * f + (r.port ? 0.9 : 0)) * TER[r.ter].eco;
  }
  return s;
};
let myGold = 0,
  myInc = 0,
  lastProp = 0,
  myRp = 0,
  myTk = {m: 0, r: 0, a: 0},
  techs = [];
const pacts = new Map();
const tkR = (nat, k) => {
  const t = nat === humanNat ? myTk : techs[nat] ? {m: techs[nat][0], r: techs[nat][1], a: techs[nat][2]} : {m: 0, r: 0, a: 0};
  return TECH[k].R[t[k] | 0];
};
const fabK = () => (humanNat ? Math.min(3, nations[humanNat].secs.filter((s) => s.fab).length) : 0),
  recG = () => RECRUIT.gold * (1 - 0.15 * fabK()) * EVUI.recMul();
const truces = new Map(),
  embs = new Map(),
  rn = (r) => r.name || 'setor ' + r.idx,
  peaceC = (a, b) => allied(a, b) || (truces.get(akey(a, b)) || 0) > gt;
const isHist = (e) => e === HIST_END; // aliança histórica do cenário: acaba sozinha aos 10 min (world.js)
const allyExp = new Map(); // par "a,b" -> tempo de jogo em que a aliança expira
const akey = (a, b) => (a < b ? a + ',' + b : b + ',' + a);

/* ---------- rede ---------- */
const send = (o) => {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(o));
  if (TUT) tutSeen(o);
};
let sendMode = 'pct',
  sendQty = 0,
  sendSel = -1;
try {
  sendMode = localStorage.getItem('war_smode') === 'qty' ? 'qty' : 'pct';
} catch {}
function setSendMode(m) {
  sendMode = m === 'qty' ? 'qty' : 'pct';
  try {
    localStorage.setItem('war_smode', sendMode);
  } catch {}
  document.body.classList.toggle('sm-qty', sendMode === 'qty');
  document.querySelectorAll('#smode button').forEach((b) => b.classList.toggle('on', b.dataset.sm === sendMode));
  sendSel = -1;
  updSendN();
}
const sendTroops = (a, b, p) => {
  if (sendMode === 'qty') {
    const mx = Math.floor(a.armies - 1);
    if (mx < 1) {
      toast('Poucas tropas em ' + rn(a) + ' para enviar');
      return;
    }
    const n = Math.max(1, Math.min(sendQty || Math.floor(mx / 2) || 1, mx));
    sfx('send');
    return send({t: 'send', from: a.id, to: b.id, n});
  }
  if (Math.floor((a.armies - 1) * p) < 1) {
    toast('Poucas tropas em ' + rn(a) + ' para enviar ' + Math.round(p * 100) + '% — escolha uma porcentagem maior');
    return;
  }
  sfx('send');
  return send({t: 'send', from: a.id, to: b.id, p});
};
// seleção múltipla: uma mensagem por lote de setores (o servidor aceita só 40 mensagens/s e 1500 caracteres por mensagem)
const sendMany = (t, ids, extra) => {
  for (let i = 0; i < ids.length; i += 150) send({t, rs: ids.slice(i, i + 150), ...extra});
};
let _wp = null;
function drawWaters() {
  if (!_wp) {
    const L = new Path2D(),
      R = new Path2D();
    for (const a of LAKES) {
      L.moveTo(a[0] / 4, a[1] / 4);
      for (let i = 2; i < a.length; i += 2) L.lineTo(a[i] / 4, a[i + 1] / 4);
      L.closePath();
    }
    for (const a of RIVERS) {
      R.moveTo(a[0] / 4, a[1] / 4);
      for (let i = 2; i < a.length; i += 2) R.lineTo(a[i] / 4, a[i + 1] / 4);
    }
    _wp = {L, R};
  }
  ctx.save();
  ctx.fillStyle = 'rgba(70,140,225,.7)';
  ctx.strokeStyle = 'rgba(100,170,240,.85)';
  ctx.lineWidth = Math.max(0.18, 0.9 / cam.k);
  ctx.lineJoin = 'round';
  ctx.fill(_wp.L);
  ctx.stroke(_wp.R);
  ctx.restore();
}
let ECOS = null;
const ECO_BN = {
  farm: ['🌾 Construindo Fazenda', 'Aumenta bastante a produção de alimentos do setor.'],
  mine: ['⛏ Construindo Mina', 'Produz ferro e carvão se o setor tem depósitos.'],
  rail: ['🚆 Construindo Ferrovia', '+50% de tropas, envio instantâneo entre setores ligados e abastecimento.'],
  fort: ['🛡 Construindo Fortaleza', 'Defesa +1 e mais tropas no setor.'],
  port: ['⚓ Construindo Porto', 'Mais ouro, alcance marítimo e abastecimento.'],
  silo: ['🚀 Construindo Silo', 'Permite lançar mísseis que destroem construções.'],
  aa: ['📡 Construindo Antiaéreo', 'Abate bombardeiros e mísseis inimigos na região.'],
  radar: ['📻 Construindo Radar', 'Mostra o que acontece num raio maior.'],
  air: ['🛫 Construindo Base aérea', 'Permite bombardear e lançar paraquedistas.'],
  fab: ['🏭 Construindo Fábrica', 'Reduz o custo de recrutar e de mísseis/aviões.'],
  uni: ['🎓 Construindo Universidade', 'Gera pesquisa para melhorar as tecnologias.'],
};
const climOfR = (r) => r._cl || (r._cl = climate(r));
const fmtQ = (s) => (s >= 60 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : s + 's');
function ecoPanel(r, mine) {
  if (!ecoOn() || !mine || r.eres === undefined) return '';
  const q = (r.eq || [])
    .map((x, i) => {
      const pct = Math.round(x[2] * 100),
        eta = x[2] > 0 ? 'faltam ' + fmtQ(x[3]) : 'na fila (' + fmtQ(x[3]) + ')',
        bar = `<div style="height:4px;background:#2a3446;border-radius:2px;margin-top:3px"><div style="height:4px;width:${pct}%;background:#7fd6a0;border-radius:2px"></div></div>`;
      const nm =
        x[0] === 'b'
          ? ECO_BN[x[1]] || [x[1], '']
          : x[0] === 'r'
            ? ['🪖 Recrutando ' + x[1] + ' tropas', 'Reservistas do setor: rápido e barato. Chegam como tropas ao terminar.']
            : ['👷 Recrutando ' + x[1] + ' tropas de civis', 'Civis mobilizados: mais caro e demorado. Chegam como tropas ao terminar.'];
      return `<div class="row" style="font-size:12px;gap:6px;align-items:flex-start" title="${nm[1]}"><div style="flex:1"><div><b>${nm[0]}</b> · ${pct}% · ${eta}</div><div class="muted" style="font-size:11px">${nm[1]}</div>${bar}</div><button class="alt" data-qc="${i}" title="Cancelar e recuperar parte do custo">✕</button></div>`;
    })
    .join('');
  const st = r.est | 0;
  return `<div style="font-size:12px;margin-top:4px"><span style="color:${ECO_STC[st]}">● ${ECO_ST[st]}</span> · <span title="Reservistas voluntários do setor: recrutar usa estes primeiro (barato e rápido). Não reduz a população.">🪖 Reserva <b>${r.eres}</b>/${r.eresMax}</span> · <span title="Civis mobilizáveis: custam mais e demoram mais">👷 Civis <b>${r.eciv}</b>/${r.ecivMax}</span>${r.ebf & 1 ? ' · 🌾 Fazenda' : ''}${r.ebf & 2 ? ' · ⛏ Mina' : ''}</div>${r.est === 1 && r.occ > 0 ? `<div class="row"><button class="alt" data-integ title="Paga 60 de ouro: reduz a ocupação a 25%">🏛 Integrar (60)</button></div>` : ''}${q}`;
}
const ECO_ST = ['Nacional', 'Ocupado', 'Integrado', 'Em disputa'],
  ECO_STC = ['#8fe3a0', '#ffb86b', '#9fd0ff', '#ff7a6a'],
  ECO_COSTC = {farm: 60, mine: 90};
const ecoOn = () => !!(cfg && cfg.eco);
const build = (r, type) => {
  const L = selAll();
  if (L.length > 1) {
    // só os setores que podem receber a construção (sem revolta, sem ela já feita, porto só no litoral); os outros são ignorados
    const ok = L.filter((x) => !x.rebel && !x[type] && !(type === 'port' && !x.coastal));
    if (ok.length)
      sendMany(
        'build',
        ok.map((x) => x.id),
        {b: type},
      );
    toast(ok.length ? 'Construindo em ' + ok.length + ' de ' + L.length + ' setores selecionados' : 'Nenhum dos setores selecionados pode receber isso');
  } else send({t: 'build', r: r.id, b: type});
};
// reconstrói os setores danificados da seleção (ou só o indicado, sem seleção múltipla)
const reconAll = (r) => {
  const S = selAll();
  if (S.length > 1) {
    // manda a seleção inteira: o servidor reconstrói só os danificados e ignora os demais
    const dm = S.filter((x) => x.dam > 0.03).length;
    sendMany(
      'recon',
      S.map((x) => x.id),
    );
    toast(dm ? 'Reconstruindo ' + dm + ' de ' + S.length + ' setores selecionados' : 'Nenhum setor selecionado precisa de reconstrução');
  } else send({t: 'recon', r: r.id});
};
const recruit = (r) => {
  const L = selAll();
  if (L.length > 1) {
    const ok = L.filter((y) => !y.rebel);
    sendMany(
      'recruit',
      ok.map((x) => x.id),
      {n: recSel},
    );
    toast('Recrutando em ' + ok.length + ' setores selecionados');
  } else send({t: 'recruit', r: r.id, n: recSel});
  sfx('notify');
};
function showOverlay(id) {
  document.body.classList.toggle('inmenu', id === 'menu');
  if (id === 'menu') setTimeout(staleReload, 0);
  for (const o of ['menuov', 'roomsov', 'rankov', 'loading', 'end', 'lost']) $('#' + o).style.display = o === id || (id === 'menu' && o === 'menuov') ? 'flex' : 'none';
}
let curWl = 0,
  curSc = '',
  BAN = new Set();
bindAudio({sc: () => curSc, atk: () => underAtk}); // audio.js
const SHIPIMG = {};
for (const k of ['sail', 'modern', 'steamer', 'freighter']) SHIPIMG[k] = new Image();
// imagens do jogo (WebP) só são baixadas ao entrar numa partida: o menu abre mais leve
let _sprL = false;
function loadSprites() {
  if (_sprL) return;
  _sprL = true;
  TRPI.src = 'troops.png';
  FXI.src = 'fx.webp';
  for (const k in SHIPIMG) SHIPIMG[k].src = 'ship-' + k + '.webp';
} // navios (Kenney, CC0): veleiro (1799), vapor (1914), cargueiro de guerra (1938), moderno no resto
function drawShip(x, y, px, ang) {
  const im = SHIPIMG[{nap: 'sail', ww1: 'steamer', ww2: 'freighter'}[curSc] || 'modern'];
  if (!im || !im.complete || !im.naturalWidth) {
    drawIcon(ctx, 'ship', x, y, px, ang);
    return;
  }
  const o = shipSprite(im),
    k = (px * 1.25) / o.w;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.drawImage(o.c, -(o.w / 2 + o.pad) * k, -(o.h / 2 + o.pad) * k, (o.w + 2 * o.pad) * k, (o.h + 2 * o.pad) * k);
  ctx.restore();
}
// navio já com a sombra desenhada, uma vez só (o desfoque de sombra a cada quadro pesava com várias marchas)
const _shipSh = new Map();
function shipSprite(im) {
  let o = _shipSh.get(im);
  if (o) return o;
  const w = 128,
    h = Math.max(1, Math.round((w * im.naturalHeight) / im.naturalWidth)),
    pad = 14,
    c = document.createElement('canvas');
  c.width = w + pad * 2;
  c.height = h + pad * 2;
  const g = c.getContext('2d');
  g.shadowColor = 'rgba(0,0,0,.55)';
  g.shadowBlur = 12;
  g.drawImage(im, pad, pad, w, h);
  o = {c, w, h, pad};
  _shipSh.set(im, o);
  return o;
}
const techBan = (k) => BAN.has('tech') || BAN.has('tech:' + k);
// nomes e dicas de construção de acordo com a época (sem mísseis em 1799, sem 'aeroporto' em 1914 etc.)
const ERA_BLD = {
  nap: {fab: ['Manufatura', 'Manufatura 130: -15% no custo de recrutar (até 3). Alvo prioritário do inimigo!']},
  ww1: {
    air: ['Campo de aviação', 'Campo de aviação 110. Lança bombardeiros e aviões de reconhecimento (alcance 55)'],
    fab: ['Fábrica', 'Fábrica estatal 130: -15% no custo de recrutar e -12% nos aviões (até 3 fábricas). Alvo prioritário de bombas!'],
  },
  ww2: {
    air: ['Aeródromo', 'Aeródromo 110. Lança bombardeiros e aviões de reconhecimento; permite paraquedistas (alcance 55)'],
    fab: ['Fábrica', 'Fábrica estatal 130: -15% no custo de recrutar e -12% nos aviões (até 3 fábricas). Alvo prioritário de bombas!'],
  },
};
function eraText(root) {
  const E = ERA_BLD[curSc] || {};
  for (const [k, [n, t]] of Object.entries(E)) {
    const b = root.querySelector('[data-b="' + k + '"]');
    if (!b) continue;
    const sp = b.querySelector('.n');
    if (sp) sp.textContent = ' ' + n;
    b.title = t.replace(/(\d+)/, '$1');
  }
  const h = [...root.querySelectorAll('div')].find((d) => d.textContent.startsWith('Trilho:') && !d.children.length);
  if (h) {
    const x = [];
    if (!BAN.has('rail')) x.push('Trilho: +50% tropas e envio instantâneo entre setores ligados.');
    x.push('Fortaleza: defesa +1 e mais tropas.', 'Porto: ouro e alcance marítimo.');
    h.textContent = x.join(' ');
  }
}
function scApplyUI() {
  const b = document.getElementById('bres');
  if (b) b.style.display = BAN.has('tech') ? 'none' : '';
}
async function loadWorld(seed, cs, wl, sc) {
  curWl = wl;
  curSc = sc || '';
  worldReady = false;
  $('#loadtxt').textContent = 'GERANDO MUNDO…';
  showOverlay('loading');
  await sleep(40);
  setScale(gfxS());
  const w = genWorld(seed, wl, sc || '');
  LAND.set(w.LAND);
  reg.set(w.reg);
  disp.set(w.disp);
  regions = w.regions;
  for (let i = 0; i < W * H; i++) ORIG[i] = reg[i] >= 0 ? regions[reg[i]].mod : 0;
  nations = w.nations;
  natBox = w.natBox;
  bornNats = new Set(nations.filter((n) => n && n.secs.length).map((n) => n.id));
  goneNats = [];
  totalLand = w.totalLand;
  NN = w.NN;
  {
    const an = nations.findIndex((n) => n && n.name === 'Antártica');
    if (an > 0) nations[an].color = 'hsl(205,30%,80%)';
  } // Antártica: gelo neutro (só visual)
  applyColOv();
  if (w.cs !== cs) console.warn('mundo diferente do servidor', w.cs, cs);
  await sleep(10);
  buildStatic();
  buildOcean();
  await sleep(10);
  for (let id = 1; id <= NN; id++) buildNat(id);
  dirtyNat.clear();
  multi.clear();
  hist = [];
  histT = -99;
  marches = [];
  logs = [];
  {
    const el = $('#log');
    if (el) el.innerHTML = '';
  }
  selReg = null;
  inspectReg = null;
  snap = null;
  mapDirty = true;
  fitWorld();
  showOverlay(null);
  worldReady = true;
}
let curSeed = null;
// versão nova no servidor: sem aviso nem botão (quem joga pelo site só precisa recarregar); recarrega sozinho ao voltar ao menu, uma vez por versão
function verCheck(v) {
  if (v && v !== BUILD && parseInt(v, 36) > parseInt(BUILD, 36)) window.__stale = v;
} // só recarrega se o servidor da sala for MAIS NOVO (sala antiga, de versão anterior, continua jogando normalmente)
function staleReload() {
  const v = window.__stale;
  if (!v) return;
  try {
    if (sessionStorage.getItem('war_rl') === v) return;
    sessionStorage.setItem('war_rl', v);
  } catch {
    return;
  }
  location.reload();
}
async function onInit(m) {
  verCheck(m.ver);
  cfg = m.cfg;
  document.body.classList.toggle('eco', !!(cfg && cfg.eco));
  recReset();
  paused = false;
  style = 'pixels';
  fogOn = !!cfg.fog;
  truces.clear();
  embs.clear();
  me.id = m.you;
  if (m.tok) {
    me.tok = m.tok;
    try {
      localStorage.setItem('war_tok_' + cfg.id, m.tok);
    } catch {}
  }
  BAN = scBan(cfg.sc);
  scApplyUI();
  if (!(worldReady && curSeed === m.seed && curWl === (cfg.wl || 1) && curSc === (cfg.sc || ''))) await loadWorld(m.seed, m.cs, cfg.wl || 1, cfg.sc || '');
  curSeed = m.seed;
  rcN = 0;
  hideReconn();
  phase = 'room';
  humanNat = 0;
  selNat = 0;
  $('#hud').style.display = 'none';
  $('#side').style.display = 'none';
  const q = queue;
  queue = [];
  for (const x of q) handle(x);
  updRoomBar();
}
function onMsg(e) {
  lastMsgT = Date.now();
  const m = JSON.parse(e.data);
  if (m.t === 'init') {
    queue = [];
    onInit(m);
    return;
  }
  if (!worldReady) {
    queue.push(m);
    return;
  }
  handle(m);
}
function handle(m) {
  switch (m.t) {
    case 'pl': {
      players = m.players;
      selT = m.selT;
      setTimeout(renderPlayers, 0);
      botSet = new Set(m.bots || []);
      const mine = players.find((p) => p.id === me.id);
      isHost = !!(mine && mine.host);
      sbRender();
      for (let id = 1; id <= NN; id++) {
        nations[id].pl = null;
        nations[id].bot = botSet.has(id);
      }
      for (const p of players) if (p.nat) nations[p.nat].pl = p.name;
      humanNat = mine ? mine.nat : 0;
      if (mine) spectOnly = !!mine.spec;
      if (picking()) selNat = humanNat;
      const np = m.phase === 'lobby' ? 'room' : m.phase;
      if (np === 'play' && phase !== 'play' && phase !== 'over') {
        startPlayUI();
      } else if (np === 'room' || np === 'select') {
        if (phase === 'play' || phase === 'over') {
          /* nova partida chega via init */
        } else phase = np;
      }
      if (m.phase === 'select' || m.phase === 'lobby') updRoomBar();
      if (TUT && TUT.auto && isHost) {
        // tutorial: monta a partida sozinho (Brasil, nações neutras)
        if (m.phase === 'lobby' && !TUT.s1) {
          TUT.s1 = 1;
          send({t: 'start'});
        } else if (m.phase === 'select') {
          if (!humanNat) {
            const b = nations.find((n) => n && n.name === 'Brasil');
            if (b && !TUT.s2) {
              TUT.s2 = 1;
              send({t: 'pick', nat: b.id});
            }
          } else if (!TUT.s3) {
            TUT.s3 = 1;
            send({t: 'skip'});
          }
        }
      }
      if (phase === 'play') {
        updHud();
        pauseBtnUpd();
        saveMark();
      }
      break;
    }
    case 'go':
      startPlayUI();
      break;
    case 'snap': {
      ctState = null;
      if (m.ct) m.ct.forEach((e, k) => ctApply(k, e, true));
      for (const [i, nm] of m.nn || []) renameNat(i, nm);
      gt = m.gt;
      for (const e of m.regs) applyReg(e, true);
      for (const n of nations) if (n) n.allies.clear();
      allyExp.clear();
      for (const [a, b, e] of m.al) {
        nations[a].allies.add(b);
        nations[b].allies.add(a);
        allyExp.set(akey(a, b), e);
      }
      marches = m.mk.map(([id, from, to, n, nat, left, k]) => ({id, from, to, n, nat, t: 0, dur: left, k}));
      truces.clear();
      for (const [a, b, e] of m.tc || []) truces.set(akey(a, b), e);
      embs.clear();
      for (const [a, b, e] of m.eb || []) embs.set(a + '>' + b, e);
      myGold = m.g;
      myInc = m.inc;
      myRp = m.rp | 0;
      if (m.tk) myTk = m.tk;
      if (m.techs) techs = m.techs;
      pacts.clear();
      for (const [a, b, e] of m.tr || []) pacts.set(akey(a, b), e);
      EVUI.set(m.ev || null, true);
      if (m.pp)
        m.pp.forEach((v, i) => {
          regions[i].pop = v / 100;
          regions[i].pf = pfOf(regions[i].pop);
          regions[i].pg = ((m.pg && m.pg[i]) || 0) / 10000;
        });
      if (phase !== 'play' && phase !== 'over') startPlayUI();
      updHud();
      break;
    }
    case 'd': {
      gt = m.gt;
      if (m.r) for (const e of m.r) applyReg(e, false);
      if (m.mk)
        for (const [id, from, to, n, nat, dur, k] of m.mk) {
          marches.push({id, from, to, n, nat, t: 0, dur, k});
          if (k === 'p' && humanNat && (nat === humanNat || (regions[to] && regions[to].nat === humanNat))) sfx('para');
          if (humanNat && nat !== humanNat && regions[to] && regions[to].nat === humanNat && !allied(nat, humanNat)) {
            const t = performance.now();
            if (t - (chat.at || 0) > 4000) {
              chat.at = t;
              sfx('alarm');
            }
            toast(`⚠ <b>${nations[nat].name}</b> está atacando <b>${rn(regions[to])}</b> (${n} tropas)!`, null, 'ataque');
          }
        }
      if (m.ar) {
        const s = new Set(m.ar);
        for (const x of marches)
          if (s.has(x.id)) {
            const b = regions[x.to];
            if (b && x.nat !== b.nat && !allied(x.nat, b.nat)) markFight(b.id);
            if (b && nations[x.nat] && visible(b)) spark(b.cx, b.cy, nations[x.nat].color, 6, 2.2, 0.6);
          }
        marches = marches.filter((x) => !s.has(x.id));
      }
      if (m.pp)
        for (const [i, v, gq] of m.pp) {
          const r = regions[i];
          r.pop = v / 100;
          r.pf = pfOf(r.pop);
          r.pg = (gq || 0) / 10000;
        }
      if (m.techs) techs = m.techs;
      if (m.g !== undefined) {
        myGold = m.g;
        myInc = m.inc;
      }
      if (m.rp !== undefined) {
        const ch = m.rp !== myRp || JSON.stringify(m.tk) !== JSON.stringify(myTk);
        myRp = m.rp;
        myTk = m.tk || myTk;
        if (ch && $('#resov').style.display === 'flex') renderRes();
      }
      break;
    }
    case 'eco': {
      ECOS = m;
      for (const e of m.r) {
        const r = regions[e[0]];
        if (r) {
          [, r.eres, r.eresMax, r.eciv, r.ecivMax, r.est, r.ebf, r.eq] = e;
          r.farm = !!(r.ebf & 1);
          r.mine = !!(r.ebf & 2);
        }
      }
      break;
    }
    case 'al': {
      const A = nations[m.a],
        B = nations[m.b];
      if (m.v) {
        dropProp('al' + m.a);
        dropProp('al' + m.b);
        A.allies.add(m.b);
        B.allies.add(m.a);
        allyExp.set(akey(m.a, m.b), m.e);
        if (m.a === humanNat || m.b === humanNat) sfx('ally');
      } else {
        A.allies.delete(m.b);
        B.allies.delete(m.a);
        allyExp.delete(akey(m.a, m.b));
      }
      updRank();
      break;
    }
    case 'pv':
      csVoteShow(m);
      break;
    case 'pz':
      setPaused(m.v);
      break;
    case 'nn':
      renameNat(m.id, m.name);
      break;
    case 'ev':
      EVUI.set(m.e, false);
      break;
    case 'sb':
      cfg.sb = m.sb;
      sbRender();
      break;
    case 'chat':
      chAdd(m);
      break;
    case 'chathist':
      chat.log = chat.log.filter((x) => x.c !== 'all');
      for (const x of m.h) chat.log.unshift(x);
      chat.log.sort((a, b) => a.ts - b.ts);
      if (chat.open) chRender();
      break;
    case 'ms': {
      if (regions[m.f] && regions[m.f].nat === humanNat) sfx('launch');
      if (regions[m.to] && regions[m.to].nat === humanNat && m.nat !== humanNat && m.k !== 's') {
        sfx('alarm');
        toast(`${m.k === 'b' ? '✈ Bombardeiro' : '🚀 Míssil'} a caminho de <b>${rn(regions[m.to])}</b>!`, null, 'missil');
      }
      missiles.push({k: m.k || 'm', f: m.f, to: m.to, nat: m.nat, dur: m.dur, hit: m.hit, t0: performance.now()});
      if (m.nat === humanNat && !m.k) regions[m.f].cd = gt + 25;
      if (m.nat === humanNat) sfx('conquer');
      break;
    }
    case 'tr': {
      const f = nations[m.from];
      addProp('tr' + m.id, m.from, `${f.name} propõe uma troca`, 40, [
        ['Ver', () => openTrade(m.from, m), true],
        ['Recusar', () => send({t: 'trn', id: m.id})],
      ]);
      break;
    }
    case 'lg':
      {
        const mg = /Saque em .*?\+(\d+) de ouro/.exec(m.x || '');
        if (mg) goldPop(+mg[1]);
      }
      {
        const me = /^💰 Extinção de .*?\+(\d+) de ouro/u.exec(m.x || '');
        if (me) {
          goldPop(+me[1]);
          toast(m.x, null, 'extincao');
        }
      }
      log(m.x);
      if (m.x.startsWith('🪂') && m.x.includes('Antiaéreo')) sfx('flak');
      if (m.x.startsWith('★') && humanNat && m.x.includes(nations[humanNat].name)) sfx('capital');
      break;
    case 'rv': {
      const r = regions[m.r];
      if (r) {
        toast(`🔥 <b>Revolta</b> em ${rn(r)}! Suas tropas lutam contra os rebeldes: mande reforços ou retire-as.`, null, 'revolta');
        ring(r.cx, r.cy, '#ff5a4a', 7);
        sfx('revolt');
      }
      break;
    }
    case 'ct':
      ctApply(m.c, m);
      break;
    case 'tc': {
      if (m.v) {
        dropProp('truce' + m.a);
        dropProp('truce' + m.b);
      }
      if (m.v) truces.set(akey(m.a, m.b), m.e);
      else truces.delete(akey(m.a, m.b));
      updRank();
      break;
    }
    case 'pc': {
      if (m.v) pacts.set(akey(m.a, m.b), m.e);
      else pacts.delete(akey(m.a, m.b));
      break;
    }
    case 'eb': {
      if (m.v) embs.set(m.from + '>' + m.to, m.e);
      else embs.delete(m.from + '>' + m.to);
      break;
    }
    case 'dprop': {
      const f = nations[m.from];
      addProp(
        m.k + m.from,
        m.from,
        m.k === 'aid' ? `${f.name} pede ajuda militar` : m.k === 'pact' ? `${f.name} enviou um presente (+10% de ouro, 6 min)` : `${f.name} propõe cessar-fogo de 2 min`,
        30,
        [
          ['Aceitar', () => send({t: 'dpa', k: m.k, from: m.from})],
          ['Recusar', () => {}],
        ],
      );
      break;
    }
    case 'prop': {
      const f = nations[m.from];
      addProp('al' + m.from, m.from, `${f.name} propõe aliança`, 30, [
        ['Aceitar', () => send({t: 'acc', from: m.from})],
        ['Recusar', () => {}],
      ]);
      break;
    }
    case 'elim': {
      sfx('lose');
      humanNat = 0;
      selReg = null;
      inspectReg = null;
      spectOnly = true;
      updHud();
      showStats(m.stats || [], 'loststats');
      $('#loststats').style.display = 'none';
      $('#lost').style.display = 'flex';
      break;
    }
    case 'end': {
      phase = 'over';
      updKeys();
      saveDrop(cfg.id);
      setPaused(false);
      const mine = humanNat && m.win.includes(humanNat);
      if (humanNat) sfx(mine ? 'win' : 'lose');
      $('#endmsg').textContent = humanNat ? (mine ? 'VITÓRIA' : 'DERROTA') : 'FIM DE JOGO';
      endWin = m.win.length > 1 ? m.win : [];
      if (m.win.length > 1) {
        // vitória em aliança: mostra quem são os aliados e a soma das porcentagens
        const sh = m.shares || m.win.map((i) => nations[i].cells / totalLand);
        $('#endsub').innerHTML =
          `<b>🤝 Vitória em aliança:</b> as porcentagens dos aliados se somam para a meta de ${cfg.goal}%.<br>` +
          m.win.map((i, k) => `${chEsc(m.names[k])} <b>${(sh[k] * 100).toFixed(1)}%</b>`).join(' + ') +
          ` = <b>${(m.pct * 100).toFixed(1)}%</b> do mundo`;
      } else $('#endsub').textContent = `${m.names[0]} dominou ${(m.pct * 100).toFixed(0)}% do mundo.`;
      showStats(m.stats || []);
      podium();
      replayInit();
      $('#again').style.display = isHost ? '' : 'none';
      $('#waithost').style.display = isHost ? 'none' : '';
      showOverlay('end');
      break;
    }
  }
}
let hist = [],
  histT = -99;
const _cc = document.createElement('canvas');
_cc.width = _cc.height = 1;
const _cx = _cc.getContext('2d', {willReadFrequently: true});
function cssRGB(css) {
  _cx.clearRect(0, 0, 1, 1);
  _cx.fillStyle = css;
  _cx.fillRect(0, 0, 1, 1);
  const d = _cx.getImageData(0, 0, 1, 1).data;
  return [d[0], d[1], d[2]];
}
function sampleHist() {
  if (!totalLand || gt - histT < 10) return;
  histT = gt;
  hist.push([gt, nations.map((n) => (n ? +(n.cells / totalLand).toFixed(4) : 0))]);
  if (hist.length > 1500) hist.splice(1, 1);
}
function drawEndViz(root) {
  const mc = root.querySelector('.endmap'),
    lc = root.querySelector('.endchart');
  if (mc) {
    mc.width = W;
    mc.height = H;
    const g = mc.getContext('2d'),
      img = g.createImageData(W, H),
      px = new Uint32Array(img.data.buffer),
      cols = nations.map((n) => {
        if (!n) return 0;
        const [r, gg, b] = cssRGB(n.color);
        return (0xff000000 | (b << 16) | (gg << 8) | r) >>> 0;
      });
    for (let i = 0; i < W * H; i++) {
      const rg = reg[i],
        rr = rg >= 0 ? regions[rg] : null;
      px[i] = LAND[i] ? cols[rr ? rr.nat : disp[i]] || 0xff3a3a3a : 0xff1a1208;
    }
    g.putImageData(img, 0, 0);
  } // mapa final pelo dono real do setor (o dono 'exibido' pode estar defasado no fim)
  if (lc && hist.length > 1) {
    const w = (lc.width = 640),
      h = (lc.height = 200),
      g = lc.getContext('2d'),
      last = hist[hist.length - 1][1],
      ids = [];
    const top = nations
      .filter((n) => n)
      .sort((a, b) => (last[b.id] || 0) - (last[a.id] || 0))
      .slice(0, 5)
      .map((n) => n.id);
    if (humanNat && !top.includes(humanNat)) top.push(humanNat);
    let mx = 0.05;
    for (const [, v] of hist) for (const id of top) mx = Math.max(mx, v[id] || 0);
    mx = Math.ceil(mx * 20) / 20;
    const t0 = hist[0][0],
      t1 = hist[hist.length - 1][0] || 1,
      X = (t) => 34 + ((t - t0) / Math.max(1, t1 - t0)) * (w - 44),
      Y = (v) => h - 22 - (v / mx) * (h - 34);
    g.fillStyle = 'rgba(255,255,255,.04)';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.12)';
    g.fillStyle = '#8aa2bd';
    g.font = '11px system-ui';
    g.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const v = (mx * i) / 4,
        y = Y(v);
      g.beginPath();
      g.moveTo(34, y);
      g.lineTo(w - 8, y);
      g.stroke();
      g.fillText((v * 100).toFixed(0) + '%', 2, y + 4);
    }
    const tm = Math.max(1, Math.round((t1 - t0) / 60));
    g.fillText('0', 34, h - 6);
    g.fillText(tm + ' min', w - 48, h - 6);
    for (const id of top) {
      const n = nations[id];
      g.beginPath();
      hist.forEach(([t, v], i) => {
        const x = X(t),
          y = Y(v[id] || 0);
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      });
      g.strokeStyle = n.color;
      g.lineWidth = id === humanNat ? 3.2 : 2;
      g.stroke();
    }
  }
}
function showStats(st, target) {
  const el = $('#' + (target || 'endstats'));
  if (!st.length) {
    el.innerHTML = '';
    return;
  }
  const best = (k) => st.slice().sort((a, b) => b[k] - a[k])[0];
  const aw = [
    ['🏆 Maior pico de território', best('peak'), (r) => (r.peak * 100).toFixed(1) + '%'],
    ['⚔ Mais conquistas', best('conq'), (r) => r.conq + ' setores'],
    ['💀 Mais baixas causadas', best('kills'), (r) => r.kills + ' tropas'],
    ['💰 Mais ouro acumulado', best('gold'), (r) => r.gold],
  ];
  const nm = (r) => r.name + (r.pl ? ' (👤 ' + (players.find((p) => p.nat === r.id)?.name || 'jogador') + ')' : '');
  el.innerHTML = `<div class="endviz"><div><small>Mapa final</small><canvas class="endmap"></canvas></div><div><small>Território ao longo da partida</small><canvas class="endchart"></canvas><div class="lgd">${
    hist.length > 1
      ? [
          ...new Set(
            [
              ...nations
                .filter((n) => n)
                .sort((a, b) => b.cells - a.cells)
                .slice(0, 5)
                .map((n) => n.id),
              humanNat,
            ].filter(Boolean),
          ),
        ]
          .map((id) => `<span><i style="background:${nations[id].color}"></i>${nations[id].name}</span>`)
          .join('')
      : ''
  }</div></div></div><div class="awards">${aw.map(([t, r, f]) => `<div><small>${t}</small><b>${r.name}</b><span>${f(r)}</span></div>`).join('')}</div>
  <table class="stt"><tr><th>Nação</th><th>Final</th><th>Pico</th><th>Conquistas</th><th>Perdas</th><th>Baixas causadas</th><th>Ouro</th></tr>${st.map((r) => `<tr class="${r.id === humanNat ? 'me' : ''}"><td>${nm(r)}</td><td>${(r.share * 100).toFixed(1)}%</td><td>${(r.peak * 100).toFixed(1)}%</td><td>${r.conq}</td><td>${r.lost}</td><td>${r.kills}</td><td>${r.gold}</td></tr>`).join('')}</table>`;
  drawEndViz(el);
}
function startPlayUI() {
  loadSprites();
  phase = 'play';
  updKeys();
  if (cfg && SCN[cfg.sc]) toast('📜 ' + SCN[cfg.sc].name + ' — ' + SCN[cfg.sc].date);
  if (TUT && TUT.auto) {
    TUT.auto = 0;
    tutShow(0);
  }
  setPaused(paused);
  document.body.classList.add('playing');
  $('#bbar').style.display = 'flex';
  $('#selbar').style.display = 'none';
  $('#hud').style.display = 'flex';
  $('#side').style.display = 'flex';
  if (humanNat && nations[humanNat].secs.length) focusCore(humanNat);
  inspectReg = humanNat ? nations[humanNat].secs[0] : null;
  selReg = null;
  mapDirty = true;
  updHud();
  log(humanNat ? `Você comanda ${nations[humanNat].name}. Bom jogo!` : 'Você é espectador: a partida já começou, então só dá para assistir.');
}
const TOUCH = matchMedia('(pointer:coarse)').matches; // celular/tablet: sem dicas de teclado/mouse
function updKeys() {
  const e = document.getElementById('keyhint');
  if (e) e.style.display = !TOUCH && GOV.keys && phase === 'play' && innerWidth >= 1150 ? 'flex' : 'none';
} // legenda de atalhos: só no PC, só em jogo
addEventListener('resize', updKeys);
document.addEventListener('click', (e) => {
  if (e.target && e.target.id === 'keyx') setGO('keys', false);
});
const perf = {t0: 0, n: 0, done: false};
function frame(now) {
  if (props.size && now - propT > 400) {
    propT = now;
    tickProps();
  }
  const rdt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (phase === 'play' && !perf.done && !document.hidden) {
    if (!perf.t0) perf.t0 = now + 2500; // ignora os 2,5 s iniciais (carregamento)
    if (now >= perf.t0) {
      if (!perf.s) {
        perf.s = now;
        perf.n = 0;
      }
      perf.n++;
      const el = (now - perf.s) / 1000;
      if (el > (gfxAuto ? 4 : 7)) {
        const fps = perf.n / el,
          nx = gfx === 'ultra' ? 'alto' : gfx === 'alto' ? 'medio' : 'baixo',
          nm = nx === 'alto' ? 'altos' : nx === 'medio' ? 'médios' : 'baixos';
        perf.s = 0;
        if (gfxAuto && gfx === 'baixo' && fps < 14 && lite > 0.6) {
          lite = lite > 0.75 ? 0.7 : 0.6;
          try {
            localStorage.setItem('war_lite', '1');
          } catch {}
          resize();
          if (worldReady) {
            clampCam();
            camT = performance.now();
            mapDirty = true;
          }
          perf.t0 = performance.now() + 2500;
          toast(`Seu PC estava a ${fps.toFixed(0)} fps: ativei o <b>modo leve</b> (menos resolução). Para voltar ao normal, escolha outra qualidade em ⚙.`);
        } else if (fps < (gfxAuto ? 20 : 22) && gfx !== 'baixo') {
          if (gfxAuto) {
            applyGfx(nx, false);
            perf.t0 = performance.now() + 2500;
            toast(`Seu PC estava a ${fps.toFixed(0)} fps: ajustei os gráficos para ${nm}. Mude em ⚙ se quiser.`);
          } // automático: já baixa sozinho e reavalia
          else {
            perf.done = true;
            toast(`Desempenho baixo (${fps.toFixed(0)} fps). Usar gráficos ${nm}?`, [
              ['Sim', () => applyGfx(nx, true)],
              ['Não', () => {}],
            ]);
          }
        } else perf.done = true;
      }
    }
  }
  if (phase === 'select') {
    selT = Math.max(0, selT - rdt);
    updRoomBar();
  }
  if (phase !== 'play' && phase !== 'over') return;
  if (phase === 'play') {
    alertScan(now);
    specTick(now);
  }
  if (paused) {
    stepFx(rdt * 0.3);
    return;
  }
  gt += rdt;
  for (const m of marches) m.t += rdt;
  marches = marches.filter((m) => m.t < m.dur + 3);
  stepSieges(rdt);
  stepFx(rdt);
  uiAcc += rdt;
  if (uiAcc > 0.25) {
    uiAcc = 0;
    updHud();
  }
}
/* ---------- interface ---------- */
function scBox() {
  // caixa (células) dos setores do cenário, para enquadrar a câmera
  if (!curSc || !regions.length) return null;
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1,
    y1 = -1;
  for (const r of regions) {
    x0 = Math.min(x0, r.box[0]);
    y0 = Math.min(y0, r.box[1]);
    x1 = Math.max(x1, r.box[2]);
    y1 = Math.max(y1, r.box[3]);
  }
  return [x0, y0, x1, y1];
}
function updRoomBar() {
  if (phase !== 'room' && phase !== 'select') {
    $('#selbar').style.display = 'none';
    return;
  }
  $('#selbar').style.display = 'flex';
  const n = humanNat ? nations[humanNat] : null;
  $('#selkick').textContent = `${cfg.name || 'Sala'} · ${players.length} jogador${players.length === 1 ? '' : 'es'}`;
  {
    let h = '';
    if (cfg.botsOnly) h = '';
    else if (n) {
      const sum = (k) => n.secs.reduce((a, r) => a + k(r), 0),
        p = sum((r) => r.pop);
      h = `<div class="seltop">${flagImg(humanNat)}<div><small>Sua nação</small><b>${n.name}</b></div></div><div class="seltiles"><div><small>Setores</small><b>${n.secs.length}</b></div><div><small>Tropas</small><b>${sum((r) => Math.floor(r.armies))}</b></div><div><small>População</small><b>${p >= 1 ? p.toFixed(p < 10 ? 1 : 0) + ' mi' : Math.round(p * 1000) + ' mil'}</b></div></div>`;
    } else h = '<div class="seltop"><div><small>Sua nação</small><b>Nenhuma ainda</b></div></div>';
    if ($('#selnat')._h !== h) {
      $('#selnat')._h = h;
      $('#selnat').innerHTML = h;
    }
  }
  $('#selmsg').textContent = phase === 'select' ? `Escolha sua nação · ${Math.max(0, Math.ceil(selT))}s` : cfg.botsOnly ? 'Modo só bots' : 'Escolha sua nação';
  const list = players
    .map((p) => `<span style="color:${p.nat ? '#ffd84a' : '#9db4cd'}">${p.name}${p.nat ? ' → ' + nations[p.nat].name : ''}${p.host ? ' ★' : ''}</span>`)
    .join(' · ');
  $('#selsub').innerHTML =
    (cfg.botsOnly
      ? '<b style="color:#ffd84a">Modo só bots:</b> os bots jogam sozinhos até um dominar 100% do mundo. Você assiste. '
      : n
        ? ''
        : 'Clique num país no mapa ou busque pelo nome. ') + `<div style="margin-top:4px">${list}</div>`;
  $('#selgo').style.display = isHost && phase === 'room' ? '' : 'none';
  {
    const bo = !!cfg.botsOnly;
    $('#selpickbox').style.display = bo ? 'none' : '';
    if (!bo) {
      const q = ($('#selq').value || '').toLowerCase();
      const lh =
        nations
          .filter((n) => n && n.alive && !n.neutral && n.secs.length >= 2 && !n.pl && n.name.toLowerCase().includes(q))
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((n) => `<div data-pk="${n.id}"><span class="dot" style="background:${n.color}"></span> ${n.name} <small>${n.secs.length} setores</small></div>`)
          .join('') || '<div style="cursor:default">Nenhum país livre</div>';
      if ($('#sellist')._h !== lh) {
        $('#sellist')._h = lh;
        $('#sellist').innerHTML = lh;
      }
      $('#sellist')
        .querySelectorAll('[data-pk]')
        .forEach(
          (d) =>
            (d.onclick = () => {
              send({t: 'pick', nat: +d.dataset.pk});
              const n = nations[+d.dataset.pk];
              if (n && n.secs.length) focusCore(n.id);
              d.blur();
              $('#sellist').blur();
              $('#selq').blur();
            }),
        );
    }
  }
  $('#selskip').style.display = isHost && phase === 'select' ? '' : 'none';
  $('#selhint').textContent =
    phase === 'room'
      ? isHost
        ? cfg.botsOnly
          ? 'Você é o anfitrião: inicie quando quiser (todos assistem).'
          : 'Você é o anfitrião: inicie quando todos entrarem.'
        : 'Aguardando o anfitrião iniciar.'
      : 'Quem não escolher recebe uma nação aleatória; o resto fica com bots.';
  $('#link').textContent = (getHostBase() || location.origin) + '/?r=' + cfg.id;
}
function goldPop(n) {
  const g = $('#hgold');
  if (!g) return;
  const b = g.getBoundingClientRect(),
    d = document.createElement('div');
  d.className = 'goldpop';
  d.textContent = '+' + n + ' 💰';
  d.style.left = b.left - 4 + 'px';
  d.style.top = b.top - 6 + 'px';
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1800);
  g.classList.add('flash');
  setTimeout(() => g.classList.remove('flash'), 700);
}
function updHud() {
  const n = humanNat ? nations[humanNat] : null;
  if (n) {
    $('#hnat').innerHTML = `${flagImg(humanNat)}<b>${n.name}</b>`;
    $('#hgold').textContent = Math.floor(myGold);
    if (ecoOn() && ECOS) {
      let he = $('#heco');
      if (!he) {
        he = document.createElement('span');
        he.id = 'heco';
        he.className = 'st';
        he.style.cssText = 'display:inline-flex;gap:10px;align-items:center';
        $('#htime').closest('.st').after(he);
      }
      const f = ECOS.f,
        sg = (v) => (v >= 0 ? '+' : '') + v.toFixed(v % 1 ? 1 : 0),
        item = (ic, nm, st, rate, tip, bad) => `<span title="${tip}" style="white-space:nowrap;${bad ? 'color:#ff6a5a' : ''}">${ic} <b>${st}</b> <small>${rate}/min</small></span>`;
      const html =
        item(
          '🌾',
          'Alimentos',
          f[0],
          sg(f[4] * 60),
          `Alimentos: estoque ${f[0]} de ${f[5]}. Produção ${f[10]}/min (setores e fazendas) − consumo das tropas ${f[11]}/min = saldo ${sg(f[4] * 60)}/min. Sem estoque as tropas passam fome.`,
          f[6],
        ) +
        item(
          '⛓',
          'Ferro',
          f[1],
          sg(f[7]),
          `Ferro: estoque ${f[1]}, produção ${sg(f[7])}/min. Vem de minas em setores com depósito; usado em fortes, silos, bases aéreas, fábricas...`,
        ) +
        item('⚫', 'Carvão', f[2], sg(f[8]), `Carvão: estoque ${f[2]}, produção ${sg(f[8])}/min. Vem de minas em setores com depósito; usado em silos, bases aéreas e fábricas.`) +
        item('🪵', 'Madeira', f[3], sg(f[9]), `Madeira: estoque ${f[3]}, produção ${sg(f[9])}/min. Vem das florestas; usada em ferrovia, porto, universidade, fazenda e mina.`);
      if (he._h !== html) {
        he._h = html;
        he.innerHTML = html;
      }
    }
    $('#hinc').textContent = `(+${income(n).toFixed(1)}/s)`;
    $('#htroops').textContent = n.secs.reduce((s, r) => s + Math.floor(r.armies), 0);
    let s = n.cells / totalLand;
    for (const a of n.allies) s += nations[a].cells / totalLand;
    $('#hshare').textContent = ((n.cells / totalLand) * 100).toFixed(1) + '%' + (n.allies.size ? ` + aliados = ${(s * 100).toFixed(1)}%` : '');
    $('#hworld').title = n.allies.size ? 'Você e seus aliados somam as porcentagens para a meta de vitória' : '';
    $('#hmeta i').style.width = Math.min(100, (s * 10000) / cfg.goal) + '%';
  } else {
    $('#hnat').innerHTML = '<b>Espectador</b>';
    $('#hgold').textContent = '–';
    $('#hinc').textContent = '';
    $('#htroops').textContent = '–';
    $('#hshare').textContent = '–';
    $('#hmeta i').style.width = '0';
  }
  $('#hgoal').textContent = 'meta ' + cfg.goal + '%';
  $('#specbtn').style.display = 'none'; // sem "voltar a jogar": não se entra numa partida já iniciada
  const t = Math.floor(gt);
  $('#htime').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  updSector();
  updRank();
}
const terTxt = (r) => {
  const t = TER[r.ter],
    p = [];
  if (t.def > 1) p.push('defesa +' + Math.round((t.def - 1) * 100) + '%');
  if (t.mv < 1) p.push('velocidade das tropas −' + Math.round((1 - t.mv) * 100) + '%');
  if (t.eco < 1) p.push('ouro −' + Math.round((1 - t.eco) * 100) + '%');
  return t.ic + ' ' + t.n + (p.length ? ' · ' + p.join(' · ') : ' · sem efeitos');
};
// ----- celular: Mover -> toque no destino -> escolhe % -> Confirmar -----
$('#ntf').onclick = () => {
  const p = $('#ntfp');
  p.classList.toggle('on');
  if (p.classList.contains('on')) ntfU = 0;
  ntfRender();
};
$('#ntfx').onclick = () => {
  $('#ntfp').classList.remove('on');
};
$('#ntfclr').onclick = () => {
  NTF.length = 0;
  ntfU = 0;
  ntfRender();
};
$('#secinfo').onclick = (e) => {
  if (document.body.classList.contains('tmv') && !e.target.closest('button,select')) $('#secinfo').classList.toggle('open');
};
// gaveta de ações (celular): lista rolável de recrutar/construir, montada a partir dos botões do setor
function actFill() {
  const dr = $('#actdrawer');
  if (!dr.classList.contains('on')) return;
  if (document.activeElement && document.activeElement.closest && document.activeElement.closest('#actlist')) return;
  const L0 = $('#actlist'),
    L = document.createElement('div'),
    bb = $('#bbuild'),
    st0 = L0.scrollTop,
    fin = () => {
      const sg = (inspectReg ? inspectReg.id : '') + '|' + (bb.querySelector('#rcsel') || {}).value + '|' + L.innerHTML;
      if (L0._h === sg) return;
      L0._h = sg;
      L0.replaceChildren(...L.childNodes);
      requestAnimationFrame(() => {
        L0.scrollTop = st0;
      });
    }; // só troca a lista se mudou (recriar a cada 0,5 s perdia o toque)
  const rc = bb.querySelector('[data-rc]'),
    bs = [...bb.querySelectorAll('[data-b]')];
  if (!rc && !bs.length) {
    L.innerHTML = '<div class="muted" style="font-size:12px">' + (bb.textContent.trim() || 'Selecione um setor seu para construir ou recrutar') + '</div>';
    fin();
    return;
  }
  const hd = bb.querySelector('.st');
  if (hd) {
    const h = document.createElement('div');
    h.className = 'muted';
    h.style.fontSize = '12px';
    h.textContent = hd.textContent;
    L.appendChild(h);
  }
  if (rc) {
    const row = document.createElement('div');
    row.className = 'rcrow';
    const sel = document.createElement('select'),
      o = bb.querySelector('#rcsel');
    if (o) {
      sel.innerHTML = o.innerHTML;
      sel.value = o.value;
      sel.onchange = () => {
        o.value = sel.value;
        o.onchange && o.onchange();
      };
    }
    const b = document.createElement('button');
    b.className = 'actit';
    b.disabled = rc.disabled;
    b.innerHTML =
      '<b>' +
      li('swords', 15) +
      ' Recrutar</b><small>' +
      (rc.title || '')
        .replace(/ — faltam.*/, '')
        .split(/[;(]/)[0]
        .trim() +
      (rc.classList.contains('poor') ? ' — ' + (rc.title.match(/faltam.*/) || [''])[0] : '') +
      '</small>';
    b.onclick = () => rc.click();
    row.appendChild(sel);
    row.appendChild(b);
    L.appendChild(row);
  }
  for (const x of bs) {
    const b = document.createElement('button');
    b.className = 'actit alt' + (x.classList.contains('poor') ? ' poor' : '');
    b.disabled = x.disabled;
    const nm = x.textContent.replace(/\s+/g, ' ').trim(),
      tt = (x.title || '').replace(/^[^:.—]*[:.]\s*/, ''),
      fa = (x.title.match(/faltam \d+ de ouro/) || [''])[0];
    b.innerHTML =
      '<b>' + (x.querySelector('.bi') ? x.querySelector('.bi').outerHTML + ' ' : '') + nm + '</b><small>' + tt.replace(/ — faltam.*/, '') + (fa ? ' · ' + fa : '') + '</small>';
    b.onclick = () => {
      x.click();
      $('#actdrawer').classList.remove('on');
    };
    L.appendChild(b);
  }
  fin();
}
/* dica (hover) dos botões de construir: nome + preço + o que faz; funciona também nos botões desabilitados (sem ouro) */
const bbTip = $('#bbtip');
let bbCur = '';
function bbBtns() {
  return [...$('#bbuild').querySelectorAll('[data-b],[data-rc]')];
}
function bbKey(b) {
  return b.dataset.b || 'rc';
}
function bbShow(b) {
  if (!b || document.body.classList.contains('tmv')) {
    bbTip.style.display = 'none';
    bbCur = '';
    return;
  }
  if (b.title) {
    b.dataset.tip = b.title;
    b.removeAttribute('title');
  }
  const t = b.dataset.tip || '',
    m = t.match(/^(.*?)( — faltam [^]*)?$/),
    main = m ? m[1] : t,
    need = m && m[2] ? m[2].replace(/^ — /, '') : '',
    h = main.match(/^([^:.]*?)[:.]\s+([^]*)$/),
    nm = h ? h[1] : '',
    ds = h ? h[2] : main;
  bbTip.innerHTML = (nm ? '<b>' + nm + '</b>' : '') + ds + (need ? '<span class="need">' + need + '</span>' : '');
  bbCur = bbKey(b);
  bbTip.style.display = 'block';
  const r = b.getBoundingClientRect(),
    pr = $('#bbuild').getBoundingClientRect(),
    th = bbTip.offsetHeight;
  bbTip.style.top = Math.max(8, Math.min(innerHeight - th - 8, r.top + r.height / 2 - th / 2)) + 'px';
  if ($('#bbuild').parentElement.id === 'bbar') {
    bbTip.style.right = 'auto';
    bbTip.style.left = Math.max(8, Math.min(innerWidth - bbTip.offsetWidth - 8, r.left + r.width / 2 - bbTip.offsetWidth / 2)) + 'px';
    bbTip.style.top = Math.max(8, r.top - th - 10) + 'px';
  } // na barra: dica acima do botão
  else if (pr.left > innerWidth / 2) {
    bbTip.style.left = 'auto';
    bbTip.style.right = innerWidth - pr.left + 8 + 'px';
  } else {
    bbTip.style.right = 'auto';
    bbTip.style.left = pr.right + 8 + 'px';
  }
}
function bbTipRefresh() {
  // a lista é refeita a cada atualização: tira o title nativo dos novos botões e atualiza a dica aberta
  if (document.body.classList.contains('tmv')) return;
  const L = bbBtns();
  for (const b of L)
    if (b.title) {
      b.dataset.tip = b.title;
      b.removeAttribute('title');
    }
  if (bbCur && bbTip.style.display === 'block') {
    const b = L.find((x) => bbKey(x) === bbCur);
    b ? bbShow(b) : bbShow(null);
  }
}
$('#bbuild').addEventListener('mousemove', (e) => {
  const b = bbBtns().find((x) => {
    const r = x.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  });
  bbShow(b || null);
});
$('#bbuild').addEventListener('mouseleave', () => bbShow(null));
$('#actbtn').onclick = () => {
  $('#actdrawer').classList.toggle('on');
  actFill();
};
$('#actx').onclick = () => $('#actdrawer').classList.remove('on');
setInterval(actFill, 500);
/* ===== sandbox (modo de teste): só o anfitrião controla ===== */
const SBT = {tool: 0};
function sbSend(o) {
  send({t: 'sb', ...o});
}
function sbRender() {
  const on = !!(cfg && cfg.sandbox);
  document.body.classList.toggle('sbx', on && isHost);
  if (!on || !cfg.sb) return;
  const sb = cfg.sb,
    P = $('#sbp');
  if (!P) return;
  const tg = (b, v, a, c) => {
    b.textContent = v ? a : c;
    b.className = 'alt ' + (v ? 'on' : 'off');
  };
  tg($('#sbdef'), sb.def, '🟢 sim', '⛔ não');
  tg($('#sbinf'), sb.inf, '🟢 ligado', '⛔ desligado');
  $('#sbevw').style.display = cfg.ev ? '' : 'none';
  $('#sbev').innerHTML = EVS.map((x) => `<button class="alt" data-k="${x.k}" title="${x.n}: ${x.fx}">${x.ic}</button>`).join('');
  [...$('#sbev').children].forEach((b) => (b.onclick = () => sbSend({k: 'ev', v0: b.dataset.k})));
  $('#sbspd').innerHTML = [1, 2, 4, 8].map((v) => `<button class="alt ${sb.spd === v ? 'on' : ''}" data-v="${v}">${v}×</button>`).join('');
  [...$('#sbspd').children].forEach((b) => (b.onclick = () => sbSend({k: 'spd', v: +b.dataset.v})));
  const L = $('#sbl');
  if (!L.contains(document.activeElement)) {
    L.innerHTML = nations
      .filter((n) => n && n.alive && !n.neutral && !n.pl && n.id !== humanNat && !n.human)
      .sort((a, b) => b.cells - a.cells)
      .map((n) => {
        const v = sb.ov[n.id] !== undefined ? sb.ov[n.id] : sb.def;
        return `<div class="sr" data-n="${n.id}"><span style="display:flex;align-items:center;gap:5px;min-width:0">${flagImg(n.id)}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${n.name}</span></span><button class="alt ${v ? 'on' : 'off'}">${v ? 'ataca' : 'parado'}</button></div>`;
      })
      .join('');
    L.querySelectorAll('.sr').forEach(
      (r) =>
        (r.querySelector('button').onclick = () => {
          const id = +r.dataset.n,
            v = sb.ov[id] !== undefined ? sb.ov[id] : sb.def;
          sbSend({k: 'ai', nat: id, v: v ? 0 : 1});
        }),
    );
  }
  const S = $('#sbnat');
  if (!S.dataset.f || S.dataset.f !== String(nations.length)) {
    S.dataset.f = nations.length;
    S.innerHTML = nations
      .filter((n) => n && n.alive)
      .map((n) => `<option value="${n.id}">${n.name}</option>`)
      .join('');
  }
  [0, 1, 2].forEach((i) => $('#sbt' + i).classList.toggle('on', SBT.tool === i));
  document.body.classList.toggle('sbt', SBT.tool > 0);
  $('#sbnat').style.display = SBT.tool === 1 ? '' : 'none';
  $('#sbn').style.display = SBT.tool === 2 ? '' : 'none';
}
{
  const P = $('#sbp');
  $('#sbbtn').onclick = () => {
    P.classList.toggle('on');
    sbRender();
  };
  $('#sbx').onclick = () => {
    P.classList.remove('on');
    SBT.tool = 0;
    sbRender();
  };
  $('#sbdef').onclick = () => sbSend({k: 'def', v: cfg.sb && cfg.sb.def ? 0 : 1});
  $('#sbinf').onclick = () => sbSend({k: 'inf', v: cfg.sb && cfg.sb.inf ? 0 : 1});
  [0, 1, 2].forEach(
    (i) =>
      ($('#sbt' + i).onclick = () => {
        SBT.tool = i;
        if (i === 1 && humanNat) $('#sbnat').value = humanNat;
        sbRender();
      }),
  );
  $('#sbgo').onclick = () => {
    if (humanNat) sbSend({k: 'gold', nat: humanNat, n: +$('#sbg').value || 0});
  };
  setInterval(() => {
    if (P.classList.contains('on')) sbRender();
  }, 1500);
}
const MV = {on: false, from: null, to: null};
function mvReset() {
  MV.on = false;
  MV.from = null;
  MV.to = null;
}
function updMv() {
  const t = phase === 'play' && humanNat && !spectOnly; // Mover vale no celular e no PC (PC: classe pcmv, sem o resto do layout de celular)
  if (!t || (MV.on && (!MV.from || MV.from.nat !== humanNat))) mvReset();
  document.body.classList.toggle('tmv', !!t && TOUCH);
  document.body.classList.toggle('pcmv', !!t && !TOUCH);
  document.body.classList.toggle('tmvc', !!(t && MV.on && MV.to));
  const bar = $('#mvbar');
  if (!bar) return;
  const own = t && selReg && selReg.nat === humanNat;
  const show = t && !MV.to && (MV.on || own);
  bar.classList.toggle('on', !!show);
  if (show) {
    $('#mvgo').style.display = MV.on ? 'none' : '';
    $('#mvx').style.display = MV.on ? '' : 'none';
    $('#mvtxt').textContent = MV.on ? (TOUCH ? 'Toque' : 'Clique') + ' no setor de destino (' + rn(MV.from) + ' →) — arraste e dê zoom no mapa à vontade' : rn(selReg);
  }
}
let orLock = false;
setInterval(() => {
  updMv();
  if (!orLock && TOUCH && phase === 'play') {
    orLock = true;
    try {
      screen.orientation.lock('landscape').catch(() => {});
    } catch {}
  } // trava na horizontal quando o navegador deixa (senão aparece o aviso para girar)
}, 200);
/* ===== disposição dos painéis: cartão do setor + barras (computador) e folha inferior (celular) ===== */
$('#bdip2').onclick = () => $('#bdip').click();
// esconder o HUD para ver o mapa inteiro (tecla V ou botão do olho); vale só até o fim da partida
function toggleHud() {
  document.body.classList.toggle('nohud');
}
$('#bhud').onclick = $('#showhud').onclick = toggleHud;
$('#tmore').onclick = () => $('#tmore').setAttribute('aria-expanded', $('#tools').classList.toggle('open'));
$('#secinfo').addEventListener('click', (e) => {
  if (e.target.closest('.secx')) {
    inspectReg = null;
    updSector();
  }
});
const sheetMq = matchMedia('(max-width:760px) and (min-height:521px)'),
  artMq = matchMedia('(min-width:1100px) and (min-height:600px), (pointer:coarse) and (orientation:landscape)');
function artLayout() {
  const B = document.body,
    play = B.classList.contains('playing');
  B.classList.toggle('picking', $('#selbar').style.display === 'flex');
  if (!play) B.classList.remove('nohud');
  B.classList.toggle('art', play && artMq.matches && layout === 'padrao');
  {
    const bb = $('#bbuild'),
      dentro = bb.parentElement.id === 'bbar',
      art = B.classList.contains('art');
    if (art && !dentro) $('#bbar').insertBefore(bb, $('#bdip2'));
    else if (!art && dentro) $('#bbar').after(bb);
  }
  const sheet = play && sheetMq.matches;
  B.classList.toggle('sheet', sheet);
  let y = 0;
  for (const id of ['#bbar', '#mvbar', '#sendp', '#secinfo']) {
    const e = $(id);
    if (!sheet) {
      e.style.removeProperty('--y');
      continue;
    }
    e.style.setProperty('--y', y + 'px');
    if (getComputedStyle(e).display !== 'none') y += e.offsetHeight;
  }
  B.style.setProperty('--sheet', y + 'px');
}
setInterval(artLayout, 200);
addEventListener('resize', artLayout);

$('#mvgo').onclick = () => {
  if (selReg && selReg.nat === humanNat) {
    MV.on = true;
    MV.from = selReg;
    MV.to = null;
    updMv();
  }
};
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && MV.on) {
    mvReset();
    updMv();
  }
});
$('#mvx').onclick = $('#mvx2').onclick = () => {
  mvReset();
  updMv();
};
$('#mvok').onclick = () => {
  if (MV.from && MV.to) sendTroops(MV.from, MV.to, pct);
  const f = MV.from;
  mvReset();
  selReg = f;
  updSector();
  updMv();
};
// o painel é recriado quando ouro/tropas mudam: se isso acontece entre apertar e soltar o botão, o clique se perdia (precisava clicar 2x). Aqui o soltar aciona o botão equivalente do painel novo.
function keepClicks(box) {
  let pd = null;
  const key = (b) =>
    [...b.attributes]
      .filter((a) => a.name.startsWith('data-'))
      .map((a) => a.name + '=' + a.value)
      .join(',');
  box.addEventListener('pointerdown', (e) => {
    const b = e.target.closest && e.target.closest('button');
    pd = b ? {b, k: key(b)} : null;
  });
  box.addEventListener('pointerup', (e) => {
    const p = pd;
    pd = null;
    if (!p || p.b.isConnected) return;
    const nb = document.elementFromPoint(e.clientX, e.clientY)?.closest('button');
    if (nb && box.contains(nb) && !nb.disabled && key(nb) === p.k) nb.click();
  });
}
keepClicks($('#bbuild'));
keepClicks($('#secbody'));
function updSector() {
  if (document.activeElement && document.activeElement.id === 'rcsel') return; // não recria a barra com a lista aberta
  const r = inspectReg,
    el = $('#secbody');
  $('#secinfo').classList.toggle('empty', !r);
  if (!r) {
    el._h = null;
    $('#bbuild')._h = null;
    el.innerHTML = '<div class="muted">Nenhum setor selecionado. Clique num setor para ver os detalhes.</div>';
    $('#bbuild').innerHTML = '<span class="hint">Selecione um setor seu para construir ou recrutar</span>';
    return;
  }
  let bh = '';
  const n = nations[r.nat],
    mine = r.nat === humanNat;
  let h = `<button class="alt secx" aria-label="Fechar painel do setor" title="Fechar">✕</button><div class="t">${
    mine && !r.rebel && r.revp > 0
      ? (() => {
          const rk = r.revp * 5,
            c = rk >= 80 ? '#ff5a4a' : rk >= 50 ? '#ffb03a' : rk >= 25 ? '#ffe27a' : '#8fe3a0';
          return `<span class="stb" title="Estabilidade do setor (100% = sem agitação; em 0% o setor se revolta)" style="color:${c};border-color:${c}">🕊${100 - rk}%</span>`;
        })()
      : ''
  }<span class="dot" style="background:${n.color}"></span>${n.name} · ${rn(r)}${n.pl ? ` · 👤 ${n.pl}` : n.bot ? ' · 🤖' : ''}</div>
  <div class="sectiles"><div><small>Tropas</small><b>${r.fg ? '?' : Math.floor(r.armies)}</b></div><div><small>População</small><b>${r.pop >= 1 ? r.pop.toFixed(r.pop < 10 ? 1 : 0) + ' mi' : r.pop >= 0.01 ? Math.round(r.pop * 1000) + ' mil' : '~0'}</b></div></div>
  ${r.cap ? `<div style="color:#ffd84a">★ Capital${r.capName ? ' · ' + r.capName : ''} <small class="muted">(+ouro, +tropas; perdê-la custa 25% das tropas e metade do ouro)</small></div>` : ''}
  <div><span class="poptxt">👥 ~${r.pop >= 1 ? r.pop.toFixed(r.pop < 10 ? 1 : 0) : r.pop >= 0.01 ? Math.round(r.pop * 1000) + ' mil' : 'quase desabitado'}${r.pop >= 1 ? ' mi' : ''} · </span>mobilização ${r.pf < 0.3 ? 'muito lenta' : r.pf < 0.7 ? 'lenta' : r.pf < 1.3 ? 'normal' : 'rápida'}${r.pg && !r.fg ? ` · população ${r.pg > 0 ? '+' : '−'}${Math.abs(r.pg * 100).toFixed(1)}%/min` : ''}${r.coastal ? ' · litoral' : ''}${r.fg ? ' · 🌫 fora de visão' : ''}</div>
  ${
    mine && !r.rebel && r.revp > 0
      ? (() => {
          const rk = r.revp * 5,
            st = 100 - rk,
            col = rk >= 80 ? '#ff5a4a' : rk >= 50 ? '#ffb03a' : rk >= 25 ? '#ffe27a' : '#8fe3a0';
          return `<div style="font-size:12px" title="A agitação sobe em setores conquistados e cai com o tempo, guarnição, fortaleza e pacificação. Em 100% o setor entra em revolta.">🕊 Estabilidade <b style="color:${col}">${st}%</b> · risco de revolta <b style="color:${col}">~${rk}%</b> <span style="display:inline-block;width:60px;height:6px;background:#1f3a58;border-radius:3px;vertical-align:middle"><i style="display:block;height:6px;width:${rk}%;background:${col};border-radius:3px"></i></span></div>`;
        })()
      : ''
  }
  <div class="muted" style="font-size:12px">${r.rail ? iconImg('rail', 14) + ' Trilho ' : ''}${r.fort ? iconImg('fort', 14) + ' Fortaleza ' : ''}${r.port ? iconImg('port', 14) + ' Porto ' : ''}${r.silo ? iconImg('silo', 14) + ' Silo ' : ''}${r.aa ? iconImg('aa', 14) + ' Antiaéreo ' : ''}${r.radar ? iconImg('radar', 14) + ' Radar ' : ''}${r.air ? iconImg('air', 14) + ' Aeroporto ' : ''}${r.fab ? iconImg('fab', 14) + ' Fábrica estatal ' : ''}${r.uni ? iconImg('uni', 14) + ' Universidade ' : ''}${r.farm ? iconImg('farm', 14) + ' Fazenda ' : ''}${r.mine ? iconImg('mine', 14) + ' Mina' : ''}${!r.farm && !r.mine && !r.rail && !r.fort && !r.port && !r.silo && !r.aa && !r.radar && !r.air && !r.fab && !r.uni ? 'Sem construções' : ''}</div>
  <div class="muted" style="font-size:12px">${terTxt(r)}</div>
  ${EVUI.sectorLine(r)}
  ${r.cerco ? `<div style="font-size:12px;color:#ffb03a">⛓ <b>Cercado</b>: sem porto e rodeado por inimigos — rende metade e as tropas se esgotam aos poucos.</div>` : ''}
  ${r.rebel ? (r.rarm > 0 ? `<div style="font-size:12px;color:#ff6a5a">🔥 <b>Em revolta</b>: ${r.rarm} rebeldes lutam contra as suas ${Math.floor(r.armies)} tropas. Você pode retirá-las ou mandar reforços; sem sufocar a revolta a tempo, o setor vira país independente.</div>` : '<div style="font-size:12px;color:#ff6a5a">🔥 <b>Em revolta</b>: os rebeldes dominam o setor. Ataque com tropas vizinhas para retomar; se durar demais vira país independente.</div>') : r.revw ? `<div style="font-size:12px;color:#ffc24a">⚠ Agitação ${r.reva ? 'alta' : 'crescente'}: o povo resiste ao domínio estrangeiro. Guarnição, fortaleza e ouro (pacificar) seguram a revolta${mine ? ` · <button class="alt" data-pac style="padding:2px 8px;font-size:11px" ${myGold < Math.ceil(50 * Math.max(0.6, Math.min(1.8, Math.sqrt(r.cells.length / SZ)))) ? 'disabled' : ''} title="Gasta ouro para acalmar o setor por 90 s">☮ Pacificar</button>` : ''}</div>` : ''}
  ${r.occ ? '<div style="font-size:12px;color:#ffb86b">🏴 Setor ocupado: rende pouco até a ocupação acabar</div>' : ''}${ecoPanel(r, mine)}${r.dam ? `<div style="font-size:12px;color:#ff8a7a">💥 Setor ${r.dam > 1 ? 'muito ' : ''}danificado: produção reduzida${mine ? ` · <button class="alt" data-recon style="padding:2px 8px;font-size:11px" ${myGold < Math.ceil(60 * (r.dam > 1 ? 0.7 : 0.3) * Math.max(0.6, Math.min(1.8, Math.sqrt(r.cells.length / SZ)))) ? 'disabled' : ''}>🛠 Reconstruir</button>` : ''}</div>` : ''}`;
  if (!mine && humanNat && !spectOnly) {
    const bs = nations[humanNat].secs.filter((s) => s.air);
    if (bs.length) {
      const dm = Math.min(...bs.map((s) => Math.hypot(wdx(s.cx, r.cx), s.cy - r.cy))),
        ok = dm <= AIR.R,
        g2 = Math.floor(myGold),
        ally = allied(r.nat, humanNat);
      h += `<div class="row"><button data-air="b" ${!ok || ally || g2 < AIR.cost.b ? 'disabled' : ''} title="Mata até 40% das tropas (máx. 25). Antiaéreo pode abater.">${iconImg('bomber', 15)} Bombardear ${AIR.cost.b}</button><button data-air="s" ${!ok || g2 < AIR.cost.s ? 'disabled' : ''} title="Revela os setores ao redor por 25 s">${iconImg('spy', 15)} Espionar ${AIR.cost.s}</button></div>${ok ? '' : `<div class="muted" style="font-size:11px">Fora do alcance do aeroporto (${Math.round(dm)} > ${AIR.R}).</div>`}`;
    }
  }
  if (!mine && humanNat && !spectOnly && !allied(r.nat, humanNat)) {
    const sil = nations[humanNat].secs.filter((s) => s.silo);
    if (sil.length) {
      const dm = Math.min(...sil.map((s) => Math.hypot(wdx(s.cx, r.cx), s.cy - r.cy)));
      const ok = dm <= MISS.R,
        rd = sil.some((s) => (s.cd || 0) <= gt && Math.hypot(wdx(s.cx, r.cx), s.cy - r.cy) <= MISS.R);
      h += `<div class="row"><button data-ms ${!ok || !rd || Math.floor(myGold) < MISS.cost ? 'disabled' : ''} title="Destrói as construções do setor (antiaéreo inimigo pode abater). Alcance ${MISS.R}.">${iconImg('missile', 15)} Lançar míssil ${MISS.cost}</button></div><div class="muted" style="font-size:11px">${ok ? (rd ? 'Alvo dentro do alcance.' : 'Silo recarregando…') : 'Fora do alcance do seu silo mais próximo (' + Math.round(dm) + ' > ' + MISS.R + ').'}</div>`;
    }
  }
  // seleção múltipla: o painel vale para os setores que PODEM (os em revolta são ignorados); botão some só se nenhum puder
  const mSel = selAll(),
    rb = mine ? r : mSel.length > 1 ? mSel[mSel.length - 1] : r, // sem setor seu inspecionado (ex.: acabou de mandar tropas contra um inimigo) mas com seleção múltipla: o painel vale para a seleção
    mineB = rb.nat === humanNat,
    mOn = mineB && mSel.length > 1,
    mE = mOn ? mSel.filter((x) => !x.rebel) : [];
  const has = (k) => (mOn ? mE.every((x) => x[k]) : rb[k]);
  const noPort = mOn ? mE.every((x) => x.port || !x.coastal) : rb.port || !rb.coastal;
  if (mineB && (mOn ? !mE.length : rb.rebel)) bh = '<span class="hint">🔥 Setor em revolta: não é possível recrutar nem construir</span>';
  else if (mineB) {
    const g = Math.floor(myGold);
    bh =
      `<span class="st" class="muted" style="font-size:12px">${li('pin', 14)} ${rn(rb)}</span><div class="row"><select id="rcsel" title="Quantas tropas recrutar por clique"><option value="0">Auto</option>${RECRUIT.opts.map((o) => `<option value="${o}" ${o === recSel ? 'selected' : ''}>+${o}</option>`).join('')}</select><button data-rc ${g < recG() ? 'disabled' : ''} title="Recrutar: compra tropas para este setor (${RECRUIT.gold} de ouro cada, sem limite por setor). Auto = depende da população do setor; ou escolha +10 a +2000 (limitado pelo seu ouro).">${li('swords', 15)}<span class="n"> Recrutar</span> +${recN(rb)} · ${EVUI.recMul() < 1 ? `<b style="color:#6ee787" title="Corrida armamentista">${Math.ceil(recN(rb) * recG())} ▼30%</b>` : Math.ceil(recN(rb) * recG())} ${li('coin', 14)}</button></div>${(() => {
        const dm = mOn ? mSel.filter((x) => x.dam > 0.03) : [];
        return dm.length
          ? `<div class="row"><button class="alt" data-recall title="Reconstrói de uma vez todos os setores danificados da seleção (cada um custa ouro)">🛠 Reconstruir ${dm.length} danificados</button></div>`
          : '';
      })()}` +
      `<div class="row">` +
      `<button data-b="rail" ${has('rail') || g < COST.rail ? 'disabled' : ''} title="Trilho ${COST.rail}: +50% de tropas e envio instantâneo entre setores ligados">${iconImg('rail', 15)}<span class="n"> Trilho</span> ${COST.rail}</button>` +
      `<button data-b="fort" ${has('fort') || g < COST.fort ? 'disabled' : ''} title="Fortaleza ${COST.fort}: defesa +1 e mais tropas">${iconImg('fort', 15)}<span class="n"> Fortaleza</span> ${COST.fort}</button>` +
      `<button data-b="port" ${noPort || g < COST.port ? 'disabled' : ''} title="Porto ${COST.port}: ouro e alcance marítimo">${iconImg('port', 15)}<span class="n"> Porto</span> ${COST.port}</button></div>
    <div class="row"><button data-b="silo" ${has('silo') || g < COST.silo ? 'disabled' : ''} title="Silo ${COST.silo}. Lança mísseis que destroem construções (alcance ${tkR(humanNat, 'm')})">${iconImg('silo', 15)}<span class="n"> Silo</span> ${COST.silo}</button>${myTk.a > 0 || rb.aa ? `<button data-b="aa" ${has('aa') || g < COST.aa ? 'disabled' : ''} title="Antiaéreo ${COST.aa}. Abate mísseis contra setores seus e aliados num raio de ${tkR(humanNat, 'a')}">${iconImg('aa', 15)}<span class="n"> Antiaéreo</span> ${COST.aa}</button>` : ''}${myTk.r > 0 || rb.radar ? `<button data-b="radar" ${has('radar') || g < COST.radar ? 'disabled' : ''} title="Radar ${COST.radar}. Revela setores inimigos num raio de ${tkR(humanNat, 'r')} (útil com névoa de guerra)">${iconImg('radar', 15)}<span class="n"> Radar</span> ${COST.radar}</button>` : ''}<button data-b="air" ${has('air') || g < COST.air ? 'disabled' : ''} title="Aeroporto ${COST.air}. Lança bombardeiros e aviões espiões (alcance ${AIR.R})">${iconImg('air', 15)}<span class="n"> Aeroporto</span> ${COST.air}</button></div>
    ${ecoOn() ? `<div class="row"><button data-b="farm" ${has('farm') || g < 60 ? 'disabled' : ''} title="Fazenda 60 de ouro + 6 madeira: produz bastante alimento">🌾<span class="n"> Fazenda</span> 60</button><button data-b="mine" ${has('mine') || g < 90 ? 'disabled' : ''} title="Mina 90 de ouro + 8 madeira: produz ferro/carvão se o setor tem depósitos">⛏<span class="n"> Mina</span> 90</button></div>` : ''}
    <div class="row"><button data-b="fab" ${has('fab') || g < COST.fab ? 'disabled' : ''} title="Fábrica estatal ${COST.fab}: -15% no custo de recrutar e -12% nos mísseis/aviões (até 3 fábricas). Alvo prioritário de bombas!">${iconImg('fab', 15)}<span class="n"> Fábrica</span> ${COST.fab}</button><button data-b="uni" ${has('uni') || g < COST.uni ? 'disabled' : ''} title="Universidade ${COST.uni}: gera pontos de pesquisa para a árvore de tecnologia (🎓 no canto)">${iconImg('uni', 15)}<span class="n"> Universidade</span> ${COST.uni}</button></div>
    <div style="font-size:11px;color:#7c93ad;margin-top:6px">Trilho: +50% tropas e envio instantâneo entre setores ligados. Fortaleza: defesa +1 e mais tropas. Porto: ouro e alcance marítimo.</div>`;
  }
  // só refaz o DOM quando algo mudou: recriar os botões a cada 0,25 s fazia o toque/clique se perder (no celular era preciso tocar várias vezes)
  const bbHtml = bh
      ? selAll().length > 1
        ? `<span class="hint" style="color:#9fd0ff">⛶ ${selAll().length} setores · </span>` + bh
        : bh
      : '<span class="hint">Selecione um setor seu para construir ou recrutar</span>',
    sigS = r.id + '|' + h,
    sigB = rb.id + '|' + bbHtml + '|' + BAN.size + '|' + curSc,
    bb = $('#bbuild');
  if (el._h !== sigS) {
    el._h = sigS;
    el.innerHTML = h;
    el.querySelectorAll('[data-pac]').forEach((b) => (b.onclick = () => send({t: 'pacify', r: r.id})));
    el.querySelectorAll('[data-recon]').forEach((b) => (b.onclick = () => reconAll(r)));
    el.querySelectorAll('[data-ms]').forEach((b) => (b.onclick = () => send({t: 'missile', r: r.id})));
    el.querySelectorAll('[data-air]').forEach((b) => (b.onclick = () => send({t: 'air', r: r.id, k: b.dataset.air})));
    el.querySelectorAll('[data-qc]').forEach((b) => (b.onclick = () => send({t: 'ecoc', r: r.id, i: +b.dataset.qc})));
    el.querySelectorAll('[data-integ]').forEach((b) => (b.onclick = () => send({t: 'ecoi', r: r.id})));
    el.querySelectorAll('[data-take]').forEach((b) => (b.onclick = () => send({t: 'pick', nat: +b.dataset.take})));
  }
  if (bb._h !== sigB) {
    bb._h = sigB;
    bb.innerHTML = bbHtml;
    if (BAN.size) {
      bb.querySelectorAll('[data-b]').forEach((b) => {
        if (BAN.has(b.dataset.b)) b.remove();
      });
      bb.querySelectorAll('.row').forEach((x) => {
        if (!x.children.length) x.remove();
      });
      eraText(bb);
    }
    bb.querySelectorAll('[data-b],[data-rc]').forEach((b) => (b.dataset.t0 = b.title || ''));
    bb.querySelectorAll('[data-b]').forEach((b) => (b.onclick = () => build(rb, b.dataset.b)));
    bb.querySelectorAll('[data-rc]').forEach((b) => (b.onclick = () => recruit(rb)));
    bb.querySelectorAll('[data-recall]').forEach((b) => (b.onclick = () => reconAll(rb)));
    const rs = bb.querySelector('#rcsel');
    if (rs)
      rs.onchange = () => {
        recSel = +rs.value;
        try {
          localStorage.setItem('war_recn', recSel);
        } catch {}
        rs.blur();
        updSector();
      };
  }
  if (mineB) {
    const gg = Math.floor(myGold);
    bb.querySelectorAll('[data-b],[data-rc]').forEach((b) => {
      const c = b.dataset.b ? COST[b.dataset.b] : Math.ceil(recN(rb) * recG()),
        poor = b.disabled && gg < c;
      b.classList.toggle('poor', poor);
      if (poor) {
        b.style.setProperty('--p', Math.max(0, Math.min(100, (gg / c) * 100)) + '%');
        b.title = (b.dataset.t0 || '') + ` — faltam ${c - gg} de ouro`;
      } else {
        b.style.removeProperty('--p');
        b.title = b.dataset.t0 || '';
      }
    });
  }
  bbTipRefresh();
}
const allyWarn = new Set();
// recompensa por continente: estado vindo do servidor ({own, title, next} por continente) e quadro no painel lateral
let ctState = null;
function ctApply(k, e, quiet) {
  if (!ctState) ctState = CONTS.map(() => ({own: [], title: [], next: 0}));
  const old = ctState[k].own.join();
  ctState[k] = {...e, at: performance.now()};
  if (!quiet && old !== e.own.join() && humanNat) {
    const mine = e.own.includes(humanNat),
      was = old.split(',').map(Number).includes(humanNat);
    if (mine) toast('🌍 Você domina <b>' + CONTS[k] + '</b>!', null, 'continente');
    else if (was) toast('🌍 Você perdeu o domínio de <b>' + CONTS[k] + '</b>', null, 'continente');
    else if (e.own.length) toast('🌍 <b>' + e.own.map((n) => nations[n].name).join(' + ') + '</b> domina ' + CONTS[k], null, 'continente');
  }
}
function updConts() {
  const box = $('#conts');
  if (!cfg || !cfg.cont || !ctState) {
    box.style.display = 'none';
    return;
  }
  box.style.display = '';
  const html = CONTS.map((nm, k) => {
    const req = regions.filter((r) => r.cont === k && !r.tiny),
      e = ctState[k],
      my = humanNat ? req.filter((r) => r.nat === humanNat).length : 0,
      who = e.own.length ? e.own.map((n) => flagImg(n)).join('') : '',
      left = e.own.length ? Math.max(0, Math.ceil(e.next - (performance.now() - e.at) / 1000)) : 0,
      st = e.own.length
        ? e.own.includes(humanNat)
          ? 'bônus em ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')
          : ''
        : humanNat
          ? Math.round((my / Math.max(1, req.length)) * 100) + '%'
          : '';
    return `<div class="rk ct ${focusCont === k ? 'me' : ''}" data-c="${k}">${who}<span>${nm}</span><small>${st}</small><b title="Prêmio de domínio">${req.length * 30}</b></div>`;
  }).join('');
  const b = $('#contbody');
  if (b._h !== html) {
    b._h = html;
    b.innerHTML = html;
    b.querySelectorAll('.rk').forEach((d) => (d.onclick = () => (focusCont === +d.dataset.c ? setFocus(0) : setFocusCont(+d.dataset.c))));
  }
}
// países extintos: os que já tiveram território nesta partida e não têm mais (o último a cair vem primeiro). Revolta pode trazer um de volta.
let bornNats = new Set(),
  goneNats = [],
  goneOpen = false;
function updGone() {
  for (const n of nations) if (n && n.secs.length) bornNats.add(n.id);
  goneNats = goneNats.filter((id) => !nations[id].secs.length);
  for (const id of bornNats) if (!nations[id].secs.length && !goneNats.includes(id)) goneNats.unshift(id);
  const hd = $('#gonehd'),
    body = $('#gonebody'),
    head = `💀 Países extintos (${goneNats.length}) ${goneOpen ? '▾' : '▸'}`;
  hd.style.display = goneNats.length ? '' : 'none';
  body.style.display = goneNats.length && goneOpen ? '' : 'none';
  $('#goneq').style.display = goneNats.length && goneOpen ? '' : 'none';
  if (hd._h !== head) {
    hd._h = head;
    hd.textContent = head;
  }
  const nq = (t) =>
      String(t)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase(),
    q = nq($('#goneq').value.trim()),
    list = q ? goneNats.filter((id) => nq(nations[id].name).includes(q)) : goneNats,
    html = goneOpen
      ? list.length
        ? list.map((id) => `<div class="rk gone">${flagImg(id)}<span>${nations[id].name}</span></div>`).join('')
        : '<div class="rk gone"><span>Nenhum país encontrado</span></div>'
      : '';
  if (body._h !== html) {
    body._h = html;
    body.innerHTML = html;
  }
}
$('#goneq').oninput = updGone;
$('#goneq').onkeydown = (e) => e.stopPropagation();
$('#gonehd').onclick = () => {
  goneOpen = !goneOpen;
  updGone();
};
function updRank() {
  sampleHist();
  updConts();
  updGone();
  renderPlayers();
  specUpd();
  {
    const me = humanNat ? nations[humanNat] : null,
      al = me ? nations.filter((n) => n && n.id !== humanNat && allied(n.id, humanNat) && n.secs.length).sort((x, y) => y.cells - x.cells) : [];
    $('#allies').style.display = al.length ? '' : 'none';
    const alH = al
      .map((n) => {
        const left = Math.max(0, Math.ceil((allyExp.get(akey(n.id, humanNat)) || 0) - gt));
        const hist = isHist(allyExp.get(akey(n.id, humanNat))),
          pc = Math.min(100, (left / 600) * 100),
          low = left < 60;
        if (low && !allyWarn.has(n.id)) {
          allyWarn.add(n.id);
          toast(`⏳ Aliança ${hist ? 'histórica ' : ''}com <b>${n.name}</b> termina em menos de 1 minuto`);
        }
        if (!low) allyWarn.delete(n.id);
        return `<div class="rk al ${low ? 'low' : ''}" data-n="${n.id}"><i style="background:${n.color}"></i><span>${n.name}${n.pl ? ` 👤${n.pl}` : ''} 🤝</span><b>${((n.cells / totalLand) * 100).toFixed(1)}%</b><small>${hist ? '★ ' : ''}${Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')}</small><u style="width:${pc}%"></u></div>`;
      })
      .join('');
    const alB = $('#allybody');
    if (alB._h !== alH) {
      alB._h = alH;
      alB.innerHTML = alH;
      alB.querySelectorAll('.rk').forEach(
        (d) =>
          (d.onclick = () => {
            const n = nations[+d.dataset.n];
            if (n.secs.length) focusCore(n.id);
          }),
      );
    }
  }
  const list = nations.filter((n) => n && n.secs.length && !n.neutral).sort((a, b) => b.cells - a.cells);
  const top = list.slice(0, 9);
  const me2 = humanNat ? nations[humanNat] : null;
  if (me2 && me2.secs.length && !top.includes(me2)) top.push(me2);
  const rkH = top
      .map((n) => {
        const al = humanNat && allied(n.id, humanNat) && n.id !== humanNat;
        const left = al ? Math.max(0, Math.ceil((allyExp.get(akey(n.id, humanNat)) || 0) - gt)) : 0,
          hh = al && isHist(allyExp.get(akey(n.id, humanNat))),
          mm = String(Math.floor(left / 60)),
          ss = String(left % 60).padStart(2, '0');
        const btn =
          humanNat && n.id !== humanNat
            ? al
              ? `<button class="alt" disabled title="Aliança não pode ser rompida">${(hh ? '★ ' : '') + mm + ':' + ss}</button>`
              : `<button class="alt" data-a="${n.id}">Aliar</button>`
            : '';
        return `<div class="rk ${n.id === humanNat ? 'me' : ''}" data-n="${n.id}">${flagImg(n.id)}<span>${n.name}${n.pl ? ` 👤${n.pl}` : ''}${al ? ' 🤝' : humanNat && n.id !== humanNat && peaceC(n.id, humanNat) ? ' 🕊' : ''}</span><b>${((n.cells / totalLand) * 100).toFixed(1)}%</b>${btn}</div>`;
      })
      .join(''),
    rkB = $('#rankbody');
  if (rkB._h !== rkH) {
    rkB._h = rkH;
    rkB.innerHTML = rkH; // sem recriar a cada 0,25 s (o toque no botão Aliar se perdia)
    rkB.querySelectorAll('.rk').forEach(
      (d) =>
        (d.onclick = (e) => {
          if (e.target.dataset.a) return;
          const n = nations[+d.dataset.n];
          if (n.secs.length) focusCore(n.id);
        }),
    );
    rkB.querySelectorAll('[data-a]').forEach(
      (b) =>
        (b.onclick = () => {
          const id = +b.dataset.a;
          if (!allied(id, humanNat)) send({t: 'prop', to: id});
        }),
    );
  }
}
/* ---------- menu de nação (botão direito) e trocas ---------- */
const cmenu = document.createElement('div');
cmenu.id = 'ctxmenu';
document.body.appendChild(cmenu);
/* ---------- lista de propostas recebidas (lado esquerdo) ---------- */
const props = new Map(),
  propBox = document.createElement('div');
propBox.id = 'props';
document.body.appendChild(propBox);
let propT = 0;
function addProp(key, from, text, ttl, acts) {
  props.set(key, {key, from, text, exp: performance.now() + ttl * 1000, acts});
  sfx('notify');
  renderProps();
}
function dropProp(key) {
  if (props.delete(key)) renderProps();
}
function renderProps() {
  if (phase === 'menu' || !props.size) {
    propBox.style.display = 'none';
    propBox.innerHTML = '';
    return;
  }
  propBox.style.display = 'flex';
  propBox.innerHTML = '<div class="ph">PROPOSTAS (' + props.size + ')</div>';
  for (const p of props.values()) {
    const d = document.createElement('div');
    d.className = 'pi';
    d.innerHTML =
      '<div class="pn"><i style="background:' +
      (nations[p.from] ? nations[p.from].color : '#888') +
      '"></i>' +
      p.text +
      ' <span class="pt" data-k="' +
      p.key +
      '"></span></div><div class="pb"></div>';
    const pb = d.querySelector('.pb');
    for (const [t, f, keep] of p.acts) {
      const b = document.createElement('button');
      b.textContent = t;
      b.className = t === 'Aceitar' ? '' : 'alt';
      b.onclick = () => {
        f();
        if (!keep) dropProp(p.key);
      };
      pb.appendChild(b);
    }
    propBox.appendChild(d);
  }
  tickProps();
}
function tickProps() {
  const n = performance.now();
  let ch = false;
  for (const [k, p] of props)
    if (p.exp <= n) {
      props.delete(k);
      ch = true;
    }
  if (ch) {
    renderProps();
    return;
  }
  propBox.querySelectorAll('.pt').forEach((e) => {
    const p = props.get(e.dataset.k);
    if (p) e.textContent = Math.max(0, Math.ceil((p.exp - n) / 1000)) + 's';
  });
}
const tdlg = document.createElement('div');
tdlg.id = 'tradeov';
tdlg.className = 'overlay';
document.body.appendChild(tdlg);
function setFocusCont(c) {
  setFocus(0, c);
  const L = regions.filter((r) => r.cont === c && !r.tiny);
  if (!L.length) return;
  const mx = L.map((r) => r.cx).sort((x, y) => x - y)[L.length >> 1];
  let bx = null;
  for (const r of L) {
    if (Math.abs(wdx(mx, r.cx)) > W * 0.3) continue; // ignora o pedaço que dá a volta no mapa (Tchukotka, Aleutas)
    const q = r.box;
    bx = bx ? [Math.min(bx[0], q[0]), Math.min(bx[1], q[1]), Math.max(bx[2], q[2]), Math.max(bx[3], q[3])] : q.slice();
  }
  if (bx) focusBox(bx);
}
function setFocus(id, cont = -1) {
  focusNat = id | 0;
  focusCont = focusNat ? -1 : cont;
  pixRow = 0;
  hiOk = false;
  hiRow = -1;
  mapDirty = true;
  let b = document.getElementById('focbar');
  if (!b) {
    b = document.createElement('div');
    b.id = 'focbar';
    b.onclick = () => setFocus(0);
    document.body.appendChild(b);
  }
  if ((focusNat && nations[focusNat]) || focusCont >= 0) {
    b.innerHTML = '🎯 Foco: <b>' + chEsc(focusNat ? nations[focusNat].name : CONTS[focusCont]) + '</b> <small>(clique ou Esc para sair)</small>';
    b.style.display = 'block';
  } else b.style.display = 'none';
}
function hideMenu() {
  cmenu.style.display = 'none';
}
const embOn = (nid) => humanNat && ((embs.get(humanNat + '>' + nid) || 0) > gt || (embs.get(nid + '>' + humanNat) || 0) > gt);
function showNatMenu(nid, x, y) {
  const n = nations[nid];
  if (!n || !n.alive) return hideMenu();
  const mine = nid === humanNat,
    al = humanNat && allied(nid, humanNat) && !mine,
    can = humanNat && !mine;
  const left = al ? Math.max(0, Math.ceil((allyExp.get(akey(nid, humanNat)) || 0) - gt)) : 0;
  cmenu.innerHTML =
    `<div class="ct"><span class="dot" style="background:${n.color}"></span>${n.name}${n.pl ? ' · 👤 ' + n.pl : n.bot ? ' · 🤖' : ''}</div>` +
    `<button data-o="focus">${focusNat === nid ? '✖ Tirar foco' : '🎯 Focar nesta nação'}</button><button data-o="color">🎨 Alterar cor</button>` +
    (mine
      ? '<div class="ci">Sua nação</div>'
      : !humanNat
        ? '<div class="ci">Entre numa nação para negociar</div>'
        : `<button data-o="ally" ${al ? 'disabled' : ''}>${al ? (isHist(allyExp.get(akey(nid, humanNat))) ? 'Aliados históricos ★ · acabam em ' : 'Aliados · restam ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')) : '🤝 Propor aliança (10 min)'}</button><button data-o="trade" ${embOn(nid) ? 'disabled' : ''}>⇄ Propor troca…${embOn(nid) ? ' (embargo)' : ''}</button><button data-o="pact" ${embOn(nid) || (pacts.get(akey(nid, humanNat)) || 0) > gt || !peaceC(nid, humanNat) ? 'disabled' : ''} title="Presente: +10% de ouro para os dois por 6 min, na hora (sem precisar aceitar). Só com aliados ou cessar-fogo. Até 3 ao mesmo tempo.">${(pacts.get(akey(nid, humanNat)) || 0) > gt ? '🎁 Presente ativo' : '🎁 Presente (+10% ouro)'}</button>` +
          (al
            ? '<button data-o="aid">🛡 Pedir ajuda militar</button>'
            : (() => {
                const tl = Math.ceil((truces.get(akey(nid, humanNat)) || 0) - gt),
                  eo = (embs.get(humanNat + '>' + nid) || 0) > gt;
                return `<button data-o="truce" ${tl > 0 ? 'disabled' : ''}>${tl > 0 ? '🕊 Cessar-fogo · restam ' + Math.floor(tl / 60) + ':' + String(tl % 60).padStart(2, '0') : '🕊 Propor cessar-fogo (2 min)'}</button><button data-o="emb" ${eo || myGold < 80 ? 'disabled' : ''}>${eo ? '⛔ Embargo ativo' : '⛔ Impor embargo (80 ouro)'}</button>`;
              })()));
  cmenu.style.display = 'block';
  const w = cmenu.offsetWidth,
    h = cmenu.offsetHeight;
  cmenu.style.left = Math.min(x, innerWidth - w - 8) + 'px';
  cmenu.style.top = Math.min(y, innerHeight - h - 8) + 'px';
  cmenu.querySelector('[data-o=ally]')?.addEventListener('click', () => {
    send({t: 'prop', to: nid});
    hideMenu();
  });
  for (const k of ['aid', 'truce', 'emb', 'pact'])
    cmenu.querySelector('[data-o=' + k + ']')?.addEventListener('click', () => {
      send({t: 'dip', k, to: nid});
      hideMenu();
    });
  cmenu.querySelector('[data-o=color]')?.addEventListener('click', () => {
    hideMenu();
    openColorPick(nid);
  });
  cmenu.querySelector('[data-o=focus]')?.addEventListener('click', () => {
    setFocus(focusNat === nid ? 0 : nid);
    hideMenu();
  });
  cmenu.querySelector('[data-o=trade]')?.addEventListener('click', () => {
    hideMenu();
    openTrade(nid);
  });
}
let tradePick = null; // escolha de setores da troca direto no mapa: {other, give:Set, get:Set, gg, gr}
/* ---------- cor própria das nações (só neste navegador, ninguém mais vê) ---------- */
let colOv = {};
try {
  colOv = JSON.parse(localStorage.getItem('war_colov') || '{}') || {};
} catch {}
function applyColOv() {
  for (const n of nations) {
    if (!n) continue;
    if (n.color0 === undefined) n.color0 = n.color;
    n.color = colOv[n.name] || n.color0;
  }
}
function refreshColors() {
  applyColOv();
  natRGB = nations.map((n) => (n ? packColor(n.color) : 0));
  if (fDisp) {
    buildTerShade();
    pixRow = 0;
  }
  hiRow = -1;
  mapDirty = true;
  try {
    updRank();
  } catch {}
}
function openColorPick(nid) {
  const n = nations[nid];
  if (!n) return;
  const toHex = (css) => {
    const [r, g, b] = cssRGB(css);
    return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  };
  const ini = toHex(n.color);
  let dlg = $('#colordlg');
  if (!dlg) {
    dlg = document.createElement('div');
    dlg.id = 'colordlg';
    dlg.style.cssText = 'position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.55)';
    document.body.appendChild(dlg);
  }
  const ch = (k, v) =>
    `<label style="display:flex;align-items:center;gap:8px;margin:6px 0"><b style="width:14px">${k}</b><input type="range" min="0" max="255" value="${v}" data-c="${k}" style="flex:1"><input type="number" min="0" max="255" value="${v}" data-n="${k}" class="tx" style="width:64px"></label>`;
  const v0 = [1, 3, 5].map((i) => parseInt(ini.substr(i, 2), 16));
  dlg.innerHTML = `<div class="card" style="min-width:280px;max-width:92vw"><h2>Cor de ${n.name}</h2><p style="opacity:.7;margin:0 0 8px">Só você vê essa cor.</p>
  <div style="display:flex;gap:10px;align-items:center"><input type="color" id="cpk" value="${ini}" style="width:64px;height:48px;padding:0;border:0;background:none"><div id="cpv" style="flex:1;height:48px;border-radius:8px;background:${ini}"></div></div>
  ${ch('R', v0[0])}${ch('G', v0[1])}${ch('B', v0[2])}
  <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button id="cpr" class="alt">Restaurar</button><button id="cpc" class="alt">Cancelar</button><button id="cpo">OK</button></div></div>`;
  dlg.style.display = 'flex';
  const val = () => [...dlg.querySelectorAll('[data-c]')].map((i) => +i.value);
  const hex = () =>
    '#' +
    val()
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('');
  const upd = () => {
    $('#cpv').style.background = hex();
    $('#cpk').value = hex();
  };
  dlg.querySelectorAll('[data-c]').forEach((i) =>
    i.addEventListener('input', () => {
      dlg.querySelector('[data-n=' + i.dataset.c + ']').value = i.value;
      upd();
    }),
  );
  dlg.querySelectorAll('[data-n]').forEach((i) =>
    i.addEventListener('input', () => {
      const v = Math.max(0, Math.min(255, +i.value || 0));
      dlg.querySelector('[data-c=' + i.dataset.n + ']').value = v;
      upd();
    }),
  );
  $('#cpk').addEventListener('input', (e) => {
    const h = e.target.value;
    ['R', 'G', 'B'].forEach((k, j) => {
      const v = parseInt(h.substr(1 + j * 2, 2), 16);
      dlg.querySelector('[data-c=' + k + ']').value = v;
      dlg.querySelector('[data-n=' + k + ']').value = v;
    });
    upd();
  });
  const close = () => (dlg.style.display = 'none');
  $('#cpc').onclick = close;
  dlg.onclick = (e) => {
    if (e.target === dlg) close();
  };
  $('#cpr').onclick = () => {
    delete colOv[n.name];
    try {
      localStorage.setItem('war_colov', JSON.stringify(colOv));
    } catch {}
    refreshColors();
    close();
  };
  $('#cpo').onclick = () => {
    colOv[n.name] = hex();
    try {
      localStorage.setItem('war_colov', JSON.stringify(colOv));
    } catch {}
    refreshColors();
    close();
  };
}
function openTrade(other, incoming, keep) {
  if (!humanNat) return;
  const me2 = nations[humanNat],
    ot = nations[other];
  if (!ot || !ot.alive) return;
  const regList = (n, pre, sel) =>
    n.secs
      .slice()
      .sort((a, b) => a.idx - b.idx)
      .map(
        (r) =>
          `<label><input type="checkbox" data-${pre}="${r.id}" ${sel.includes(r.id) ? 'checked' : ''}> ${rn(r)}${r.cap ? ' ★' : ''} · ${r.armies < 0 ? '?' : Math.floor(r.armies)} tropas${r.fort ? ' 🛡' : ''}${r.port ? ' ⚓' : ''}${r.rail ? ' 🚆' : ''}</label>`,
      )
      .join('');
  const inc = incoming || null; // proposta recebida: lados invertidos (o que ele dá é o que eu recebo)
  const mineSel = inc ? inc.get.r : keep ? keep.g : [],
    theirSel = inc ? inc.give.r : keep ? keep.r : [];
  tdlg.innerHTML = `<div class="card tcard"><h2>${inc ? 'Proposta de ' + ot.name : 'Troca com ' + ot.name}</h2>
  <div class="tcols"><div><h4>VOCÊ DÁ</h4><label>Ouro (você tem ${Math.floor(myGold)})<input id="tgg" class="tx" type="number" min="0" value="${inc ? inc.get.g : keep ? keep.gg : 0}" ${inc ? 'disabled' : ''}></label>${inc ? '' : '<input class="tx ts" data-ts="g" placeholder="Buscar setor…">'}<div class="tl">${regList(me2, 'g', mineSel)}</div></div>
  <div><h4>VOCÊ RECEBE</h4><label>Ouro${inc ? '' : ''}<input id="tgr" class="tx" type="number" min="0" value="${inc ? inc.give.g : keep ? keep.gr : 0}" ${inc ? 'disabled' : ''}></label>${inc ? '' : '<input class="tx ts" data-ts="r" placeholder="Buscar setor…">'}<div class="tl">${regList(ot, 'r', theirSel)}</div></div></div>
  <div class="tbtn" style="display:flex;gap:8px;justify-content:flex-end">${inc ? '' : '<button id="tmap" class="alt" title="Fechar esta janela e clicar nos setores direto no mapa">📍 Escolher no mapa</button>'}${inc ? '<button id="tok">Aceitar</button><button id="tno" class="alt">Recusar</button>' : '<button id="tok">Enviar proposta</button><button id="tno" class="alt">Cancelar</button>'}</div></div>`;
  tdlg.style.display = 'flex';
  if (inc) {
    tdlg.querySelectorAll('input[type=checkbox]').forEach((i) => (i.disabled = true));
    $('#tok').onclick = () => {
      send({t: 'tra', id: inc.id});
      dropProp('tr' + inc.id);
      tdlg.style.display = 'none';
    };
    $('#tno').onclick = () => {
      send({t: 'trn', id: inc.id});
      dropProp('tr' + inc.id);
      tdlg.style.display = 'none';
    };
    return;
  }
  tdlg.querySelectorAll('.ts').forEach((i) => {
    i.oninput = () => {
      const q = i.value.trim().toLowerCase();
      i.nextElementSibling.querySelectorAll('label').forEach((l) => (l.style.display = !q || l.textContent.toLowerCase().includes(q) ? '' : 'none'));
    };
  });
  $('#tmap').onclick = () => {
    const pick = (k) => [...tdlg.querySelectorAll('[data-' + k + ']:checked')].map((i) => +i.dataset[k]);
    tradePick = {other, give: new Set(pick('g')), get: new Set(pick('r')), gg: Math.max(0, Math.floor(+$('#tgg').value || 0)), gr: Math.max(0, Math.floor(+$('#tgr').value || 0))};
    tdlg.style.display = 'none';
    tradeBar();
  };
  $('#tok').onclick = () => {
    const pick = (k) => [...tdlg.querySelectorAll('[data-' + k + ']:checked')].map((i) => +i.dataset[k]);
    const give = {g: Math.max(0, Math.floor(+$('#tgg').value || 0)), r: pick('g')},
      get = {g: Math.max(0, Math.floor(+$('#tgr').value || 0)), r: pick('r')};
    send({t: 'trade', to: other, give, get});
    tdlg.style.display = 'none';
  };
  $('#tno').onclick = () => {
    tdlg.style.display = 'none';
  };
}
tdlg.addEventListener('pointerdown', (e) => {
  if (e.target === tdlg) tdlg.style.display = 'none';
});
const tpbar = document.createElement('div');
tpbar.id = 'tpbar';
document.body.appendChild(tpbar);
function tradeBar() {
  if (!tradePick) {
    tpbar.style.display = 'none';
    return;
  }
  const o = nations[tradePick.other];
  tpbar.style.display = 'flex';
  tpbar.innerHTML = `<span>📍 Clique nos setores no mapa: <b style="color:#ff8a8a">seus (você dá: ${tradePick.give.size})</b> e <b style="color:#7dffa0">de ${o ? o.name : 'outro país'} (você recebe: ${tradePick.get.size})</b></span><button id="tpok">Voltar à troca</button><button id="tpno" class="alt">Cancelar</button>`;
  $('#tpok').onclick = () => {
    const t = tradePick;
    tradePick = null;
    tradeBar();
    openTrade(t.other, null, {g: [...t.give], r: [...t.get], gg: t.gg, gr: t.gr});
  };
  $('#tpno').onclick = () => {
    tradePick = null;
    tradeBar();
  };
}
/* ---------- menu / salas ---------- */
let roomTimer = null;
const mm = (v) =>
  String(v || '')
    .split('.')
    .slice(0, 2)
    .join('.');
function verTag(r) {
  if (!r.ver) return '';
  const diff = VER && mm(r.ver) !== mm(VER);
  return ` · <span title="${diff ? (r.url ? 'Servidor de outro PC em versão diferente da sua: o jogo carrega a versão dele.' : 'Sala criada numa versão diferente da sua: pode haver diferenças.') : 'Versão da sala'}" style="${diff ? 'color:#ffd84a' : ''}">${diff ? '⚠ ' : ''}v${chEsc(r.ver)}</span>`;
}
const DIFFN = {easy: 'Fácil', med: 'Médio', hard: 'Difícil'};
let ROOMS = [];
const RF = {q: '', min: null, max: null, diff: '', bots: '', fog: ''}; // filtros da lista de salas (só no navegador)
function roomMatch(r) {
  const bots = !!(r.bots || r.botsOnly);
  if (RF.q) {
    const t = (r.name + ' ' + r.id + ' ' + (r.host || (r.url ? 'rede local' : 'servidor online'))).toLowerCase();
    if (!t.includes(RF.q)) return false;
  }
  if (RF.min != null && r.players < RF.min) return false;
  if (RF.max != null && r.players > RF.max) return false;
  if (RF.diff && !(bots && (r.diff || 'med') === RF.diff)) return false;
  if (RF.bots && (RF.bots === '1') !== bots) return false;
  if (RF.fog && (RF.fog === '1') !== !!r.fog) return false;
  return true;
}
async function refreshRooms() {
  try {
    ROOMS = await (await fetch('/api/rooms')).json();
    renderRooms();
  } catch {}
}
function renderRooms() {
  try {
    const all = ROOMS,
      l = all.filter(roomMatch);
    const here = all.filter((r) => !r.url).length,
      lan = all.length - here;
    $('#roomsnote').textContent = (lan ? `· ${here} neste servidor, ${lan} na sua rede` : '') + (l.length !== all.length ? ` · mostrando ${l.length} de ${all.length}` : '');
    const canClose = !!(getSRV() && getSRV().local) && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    const row = (r) => {
      const ph = r.phase === 'play' ? 'em jogo' : r.phase === 'over' ? 'terminou' : 'aguardando',
        bots = r.botsOnly ? 'só bots' : r.bots ? 'sim' : 'não',
        df = r.bots || r.botsOnly ? DIFFN[r.diff] || 'Médio' : '—';
      const host = r.url ? chEsc(r.host || 'rede local') : r.host ? chEsc(r.host) + ' (este PC)' : 'Servidor online';
      return `<div class="room"><div class="tt"><b>${chEsc(r.name)}</b><small>${chEsc(r.id)} · ${ph} · meta ${r.goal | 0}%${r.sc && SCN[r.sc] ? ' · 📜 ' + chEsc(SCN[r.sc].short) : ''}${verTag(r)}</small></div><div data-l="Jogadores">${r.players}/${r.max}</div><div data-l="Dificuldade">${df}</div><div data-l="Bots">${bots}</div><div data-l="Névoa">${r.fog ? 'ligada' : 'desligada'}</div><div data-l="Dispositivo" class="${r.url ? 'lan' : ''}" title="${host}">${r.url ? '🖥 ' : '☁ '}${host}</div><div class="rb">${(canClose || r.players === 0) && !r.url ? `<button class="alt" data-x="${chEsc(r.id)}" title="${r.players === 0 ? 'Encerrar de vez esta sala vazia' : 'Fechar esta sala (desconecta todos)'}">${r.players === 0 ? 'Encerrar' : 'Fechar'}</button>` : ''}<button data-j="${chEsc(r.id)}"${r.url ? ` data-u="${chEsc(r.url)}"` : ''}>Entrar</button><button class="alt" data-s="${chEsc(r.id)}"${r.url ? ` data-u="${chEsc(r.url)}"` : ''} title="Assistir sem jogar">Espectar</button></div></div>`;
    };
    $('#rooms').innerHTML = l.length
      ? '<div class="rhead"><div>Sala</div><div>Jogadores</div><div>Bots: nível</div><div>Bots</div><div>Névoa</div><div>Dispositivo</div><div></div></div>' + l.map(row).join('')
      : `<div class="muted" style="font-size:13px">${all.length ? 'Nenhuma sala com esses filtros.' : 'Nenhuma sala aberta. Crie a primeira!'}</div>`;
    // partidas em que este aparelho jogou e que não estão na lista (ex.: o servidor reiniciou): botão para voltar direto pelo código
    const mine = savesGet().filter((x) => Date.now() - x.at < 7 * 864e5 && !all.some((r) => r.id === x.id));
    if (mine.length)
      $('#rooms').insertAdjacentHTML(
        'beforeend',
        '<div class="muted" style="font-size:12px;margin:10px 0 4px">Suas partidas neste aparelho que não estão na lista (o servidor pode ter reiniciado):</div>' +
          mine
            .map(
              (x) =>
                '<div class="room"><div class="tt"><b>' +
                chEsc(x.name || 'Sala') +
                '</b><small>' +
                chEsc(x.id) +
                ' · ' +
                chEsc(x.nat || '') +
                ' · meta ' +
                (x.goal | 0) +
                '%</small></div><div></div><div></div><div></div><div></div><div></div><div><button class="alt" data-sx="' +
                chEsc(x.id) +
                '" title="Esquecer esta partida neste aparelho">Remover</button> <button data-sv="' +
                chEsc(x.id) +
                '">Voltar</button></div></div>',
            )
            .join(''),
      );
    const go = (id, u, spec) => {
      if (u && /^http:\/\/\d{1,3}(\.\d{1,3}){3}:\d{2,5}$/.test(u)) {
        let nm = '';
        try {
          nm = ($('#pname').value || '').trim().slice(0, 16);
        } catch {}
        location.href = u + '/?r=' + encodeURIComponent(id) + '&go=1' + (spec ? '&spec=1' : '') + (nm ? '&nm=' + encodeURIComponent(nm) : '');
      } else join(id, spec);
    };
    $('#rooms')
      .querySelectorAll('[data-x]')
      .forEach(
        (b) =>
          (b.onclick = async () => {
            if (!confirm('Encerrar esta sala de vez? Quem estiver nela será desconectado e a partida se perde.')) return;
            let ok = false;
            try {
              ok = (await fetch('/api/room/close?id=' + encodeURIComponent(b.dataset.x), {method: 'POST', headers: {'x-war': '1'}})).ok;
            } catch {}
            if (!ok) toast('Não foi possível fechar esta sala (talvez ela rode em uma versão antiga do servidor: reinicie o WAR-Servidor).');
            saveDrop(b.dataset.x);
            refreshRooms();
          }),
      );
    $('#rooms')
      .querySelectorAll('[data-sx]')
      .forEach(
        (b) =>
          (b.onclick = () => {
            saveDrop(b.dataset.sx);
            refreshRooms();
          }),
      );
    $('#rooms')
      .querySelectorAll('[data-sv]')
      .forEach(
        (b) =>
          (b.onclick = async () => {
            const id = b.dataset.sv;
            try {
              const nm = ($('#pname').value || 'Jogador').trim().slice(0, 16);
              if ((await fetch('/api/check/' + id + '?name=' + encodeURIComponent(nm), {signal: AbortSignal.timeout(6000)})).status === 404) {
                saveDrop(id);
                toast('Essa sala não existe mais.');
                return void renderRooms();
              }
            } catch {}
            join(id, false);
          }),
      );
    $('#rooms')
      .querySelectorAll('[data-j]')
      .forEach((b) => (b.onclick = () => go(b.dataset.j, b.dataset.u, false)));
    $('#rooms')
      .querySelectorAll('[data-s]')
      .forEach((b) => (b.onclick = () => go(b.dataset.s, b.dataset.u, true)));
  } catch {}
}
let rcN = 0,
  rcBar = null;
function showReconn(n) {
  if (!rcBar) {
    rcBar = document.createElement('div');
    rcBar.className = 'toast';
    rcBar.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:20;border-color:#ffd84a';
    document.body.appendChild(rcBar);
  }
  rcBar.textContent = 'Conexão perdida — reconectando… (' + n + ')';
}
function hideReconn() {
  if (rcBar) {
    rcBar.remove();
    rcBar = null;
  }
}
let lastMsgT = Date.now();
// volta ao app (celular desbloqueado, aba reaberta, rede voltou): confere se a conexão ainda vive e reconecta na hora, sem esperar o tempo de espera
function wakeCheck() {
  if (!ws || !cfg || !cfg.id || phase === 'menu') return;
  const s = ws;
  if (s.readyState > 1) {
    rcN = 0;
    openSock(cfg.id, spectOnly, false);
    return;
  }
  if (s.readyState === 1) {
    const t0 = Date.now();
    try {
      s.send('{"t":"ping"}');
    } catch {}
    setTimeout(() => {
      if (ws === s && lastMsgT < t0) {
        try {
          s.close();
        } catch {}
      }
    }, 3500);
  }
}
// aba oculta: avisa o servidor para parar de mandar atualizações (economiza dados e bateria); ao voltar ele manda um estado novo
let visSent = true;
function sendVis() {
  const v = !document.hidden;
  if (v === visSent || !ws || ws.readyState !== 1 || phase === 'menu') return;
  visSent = v;
  try {
    ws.send(JSON.stringify({t: 'vis', v: v ? 1 : 0}));
  } catch {}
}
document.addEventListener('visibilitychange', () => {
  sendVis();
  if (!document.hidden) wakeCheck();
});
addEventListener('online', wakeCheck);
addEventListener('pageshow', (e) => {
  if (e.persisted) wakeCheck();
});
function openSock(id, spec, first) {
  const name = ($('#pname').value || 'Jogador').trim().slice(0, 16);
  let tok = '';
  try {
    tok = localStorage.getItem('war_tok_' + id) || '';
  } catch {}
  const url =
    (location.protocol === 'https:' ? 'wss://' : 'ws://') +
    location.host +
    '/ws/' +
    id +
    '?name=' +
    encodeURIComponent(name) +
    (tok ? '&tok=' + encodeURIComponent(tok) : '') +
    (spec ? '&spec=1' : '');
  const sock = new WebSocket(url);
  ws = sock;
  let opened = false;
  sock.onopen = () => {
    opened = true;
    visSent = !document.hidden;
    try {
      sock.send(JSON.stringify({t: 'vis', v: document.hidden ? 0 : 1}));
    } catch {}
  }; // também avisa o servidor que este cliente entende deltas compactos
  sock.onmessage = onMsg;
  setTimeout(() => {
    if (!opened && ws === sock && sock.readyState === 0) sock.close(); // conexão que não completa (servidor trocando de versão): fecha para tentar de novo
  }, 8000);
  sock.onclose = (ev) => {
    if (ws !== sock) return;
    if (ev.code === 4000) {
      toMenu('Esta sala foi aberta em outra aba.');
      return;
    }
    if (ev.code === 4001) {
      saveDrop(id);
      toMenu('A sala foi fechada pelo anfitrião do servidor.');
      return;
    }
    if (first && !opened) {
      toMenu('Não foi possível entrar (sala cheia, inexistente ou nome em uso).');
      return;
    }
    if (rcN >= 60) {
      toMenu('Conexão perdida.');
      return;
    }
    rcN++;
    showReconn(rcN);
    setTimeout(
      async () => {
        if (ws !== sock) return;
        try {
          const r = await fetch('/api/check/' + id + '?name=' + encodeURIComponent(name) + '&tok=' + encodeURIComponent(tok), {signal: AbortSignal.timeout(6000)}); // sem prazo, um deploy no meio deixava a tela em "reconectando" para sempre
          if (r.status === 404) {
            toMenu('A sala não existe mais.');
            return;
          }
        } catch {}
        if (ws === sock) openSock(id, spec, false);
      },
      Math.min(4000, 600 * rcN),
    );
  };
}
document.querySelectorAll('#vmodes button').forEach((b) => (b.onclick = () => setView(b.dataset.vm)));
$('#bvm').onclick = cycleView;
setInterval(() => {
  if (viewMode === 'build' && phase === 'play') updLegend();
}, 1500);
$('#goall1').onclick = () => goAll(true);
$('#goall0').onclick = () => goAll(false);
goRender();
$('#specsel').onchange = (e) => {
  spec.follow = +e.target.value;
  spec.t = 0;
};
$('#specauto').onchange = (e) => {
  spec.auto = e.target.checked;
  spec.t = 0;
};
$('#rplgo').onclick = () => {
  if (rpl.p >= rpl.tEnd - 0.5) rplSeek(0);
  rpl.play = !rpl.play;
  $('#rplgo').textContent = rpl.play ? '⏸' : '▶';
  if (rpl.play) rpl.raf = requestAnimationFrame(rplFrame);
};
$('#rplbar').oninput = (e) => {
  rpl.play = false;
  $('#rplgo').textContent = '▶';
  rplSeek(e.target.value / 1000);
};
/* ---------- pausa e partidas salvas ---------- */
function setPaused(v) {
  paused = !!v;
  document.body.classList.toggle('paused', paused && phase === 'play');
  $('#pausetag').style.display = paused && phase === 'play' ? 'block' : 'none';
  const b = $('#pausebtn');
  if (b) {
    b.innerHTML = li(paused ? 'play' : 'pause', 18);
    b.title = paused ? 'Continuar a partida (só quem criou a sala)' : 'Pausar (votação: 51% dos jogadores)';
  }
}
/* ===== votação de pausa (visual estilo CS2): precisa de 51% dos jogadores a favor ===== */
const VOTE = {el: null, mine: 0, hide: 0};
{
  const st = document.createElement('style');
  st.textContent = `#csvote{position:fixed;left:0;top:34%;z-index:99999;width:min(250px,74vw);aspect-ratio:487/328;display:flex;flex-direction:column;box-sizing:border-box;color:#eceef0;font:400 13px Stratum2,Oxanium,'Segoe UI',Arial,sans-serif;background:radial-gradient(rgba(255,255,255,.05) 1px,transparent 1.4px) 0 0/4px 4px,linear-gradient(172deg,#53565a 0%,#44474c 22%,#2b2e33 62%,#2c2f34 80%,#34373c 100%);border-radius:2px;overflow:hidden;box-shadow:0 0 0 1px rgba(20,22,25,.7);transform:translateX(-105%);transition:transform .3s ease-out;user-select:none;-webkit-user-select:none}
#csvote.in{transform:translateX(0)}
#csvote .h{flex:0 0 17%;box-sizing:border-box;font-size:14px;color:#f1f2f3;padding:8px 10px;border-bottom:1px solid rgba(255,255,255,.07);box-shadow:0 1px 0 rgba(0,0,0,.35);display:flex;align-items:center;gap:6px;white-space:nowrap;overflow:hidden;background:linear-gradient(180deg,rgba(255,255,255,.05),rgba(0,0,0,.12))}
#csvote .h svg{width:22px;height:22px;fill:#f4f5f6;flex:none}
#csvote .m{flex:1;display:flex;justify-content:space-between;align-items:center;gap:6px;padding:0 10px 0 14px}
#csvote .q{font-size:14.5px;line-height:1.3;color:#f4f5f6;max-width:120px}
#csvote .v{display:flex;flex-direction:column;gap:9px;flex:none}
#csvote .b{display:flex;align-items:center;justify-content:flex-end;gap:7px;cursor:pointer}
#csvote .b i{width:28px;height:28px;display:grid;place-items:center;font-style:normal;font-weight:900;font-size:19px;line-height:1;color:#3a3f43}
#csvote .b.y i{background:#5f9b50;border-radius:4px}
#csvote .b.n i{background:#e5534b;border-radius:50%}
#csvote .b em{font-style:normal;min-width:16px;font-size:22px;font-weight:600}
#csvote .b.y em{color:#6cc04a}#csvote .b.n em{color:#ef5a52}
#csvote .f{font-size:13px;display:flex;justify-content:flex-end;padding:0 12px 10px;color:#c9ccd0;white-space:pre}
#csvote .f b{font-weight:500}#csvote .f .g{color:#6cc04a}#csvote .f .r{color:#ef5a52}`;
  document.head.appendChild(st);
}
function csVoteShow(m) {
  let e = VOTE.el;
  if (!e) {
    e = VOTE.el = document.createElement('div');
    e.id = 'csvote';
    e.innerHTML = `<div class="h"><svg viewBox="0 0 24 24"><circle cx="8" cy="7" r="3.6"/><path d="M1.5 20c0-4.2 2.9-7 6.5-7s6.5 2.8 6.5 7z"/><path d="M14 4.5l7-3v8.5l-7-2.5zM16 11.2l1.5.5-.8 3.2-1.6-.5z"/></svg><span class="by"></span></div><div class="m"><div class="q">Pausar a partida?</div><div class="v"><div class="b y" data-k="1"><i>✔</i><em class="n1">0</em></div><div class="b n" data-k="0"><i>✖</i><em class="n2">0</em></div></div></div><div class="f"></div>`;
    e.querySelectorAll('.b').forEach((b) => (b.onclick = () => csVoteCast(+b.dataset.k)));
    document.body.appendChild(e);
    VOTE.mine = -1;
    sfx('vote');
    requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add('in')));
  }
  clearTimeout(VOTE.hide);
  e.querySelector('.by').textContent = 'Votação de: ' + m.by;
  e.querySelector('.n1').textContent = m.yes;
  e.querySelector('.n2').textContent = m.no;
  if (m.voted) {
    const id = me && me.id;
    VOTE.mine = m.voted.y.includes(id) ? 1 : m.voted.n.includes(id) ? 0 : -1;
  }
  const f = e.querySelector('.f');
  if (m.done) {
    VOTE.hide = setTimeout(() => {
      e.classList.remove('in');
      setTimeout(() => e.remove(), 400);
      if (VOTE.el === e) VOTE.el = null;
    }, 2500);
    f.innerHTML = m.pass ? '<b class="g">Votação aprovada</b>' : '<b class="r">Votação reprovada</b>';
    if (m.pass) sfx('votepass');
  } else if (VOTE.mine >= 0) f.innerHTML = 'Você votou: <b class="' + (VOTE.mine ? 'g' : 'r') + '">' + (VOTE.mine ? 'SIM' : 'NÃO') + '</b>';
  else f.innerHTML = humanNat ? '<b class="g">Y</b> SIM · <b class="r">N</b> NÃO' : 'Só jogadores votam';
}
function csVoteCast(k) {
  if (!VOTE.el || !humanNat || spectOnly) return;
  send({t: 'pvote', v: k});
}
addEventListener('keydown', (e) => {
  if (!VOTE.el || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName)) return;
  const k = e.key.toLowerCase();
  if (k !== 'y' && k !== 'n') return;
  e.preventDefault();
  csVoteCast(k === 'y' ? 1 : 0);
});
function pauseBtnUpd() {
  const b = $('#pausebtn');
  if (b) b.style.display = (isHost || (humanNat && !spectOnly)) && phase === 'play' && !cfg.botsOnly ? '' : 'none';
}
$('#pausebtn').onclick = () => send({t: 'pause', v: !paused});
const SAVEK = 'war_saved';
function savesGet() {
  try {
    return JSON.parse(localStorage.getItem(SAVEK) || '[]').filter((x) => x && x.id);
  } catch {
    return [];
  }
}
function savesPut(l) {
  try {
    localStorage.setItem(SAVEK, JSON.stringify(l.slice(0, 8)));
  } catch {}
}
function saveMark() {
  if (!cfg || !cfg.id || phase !== 'play') return;
  const l = savesGet().filter((x) => x.id !== cfg.id);
  l.unshift({id: cfg.id, name: cfg.name, at: Date.now(), nat: humanNat ? nations[humanNat].name : 'espectador', goal: cfg.goal});
  savesPut(l);
}
function saveDrop(id) {
  savesPut(savesGet().filter((x) => x.id !== id));
}
setInterval(() => {
  if (phase === 'play') saveMark();
}, 30000);
async function join(id, spec) {
  id = String(id || '')
    .trim()
    .toLowerCase();
  if (!/^[a-z0-9]{3,12}$/.test(id)) return;
  const name = ($('#pname').value || 'Jogador').trim().slice(0, 16);
  try {
    localStorage.setItem('war_name', name);
  } catch {}
  let tok = '';
  try {
    tok = localStorage.getItem('war_tok_' + id) || '';
  } catch {}
  $('#loadtxt').textContent = 'ENTRANDO NA SALA…';
  showOverlay('loading');
  try {
    const r = await fetch('/api/check/' + id + '?name=' + encodeURIComponent(name) + '&tok=' + encodeURIComponent(tok));
    if (r.status === 404) {
      saveDrop(id);
      toMenu('Sala inexistente (ou já apagada pelo servidor).');
      return;
    }
    const j = await r.json();
    if (!j.ok) {
      const why = j.reason === 'pais' ? `"${name}" é nome de um país do jogo` : j.reason === 'em uso' ? `Já existe um jogador chamado "${name}" nessa sala` : 'Digite um nome';
      toMenu(why + '. Escolha outro nome para entrar.');
      $('#pname').focus();
      $('#pname').select();
      return;
    }
  } catch {}
  if (ws) {
    try {
      ws.onclose = null;
      ws.close();
    } catch {}
  }
  spectOnly = !!spec;
  rcN = 0;
  openSock(id, spec, true);
  history.replaceState(null, '', '/?r=' + id);
}
async function createRoom(pre) {
  const body = pre
    ? {style: 'pixels', ...pre}
    : {
        sc: $('#scSel').value,
        name: $('#roomName').value,
        style: 'pixels',
        bots: document.querySelector('#botSeg .on').dataset.b === '1',
        goal: +$('#goal').value,
        fog: document.querySelector('#fogSeg .on').dataset.f === '1',
        ext: document.querySelector('#extSeg .on').dataset.f === '1',
        cont: document.querySelector('#contSeg .on').dataset.f === '1',
        ev: document.querySelector('#evSeg .on').dataset.f === '1',
        hb: document.querySelector('#hbSeg .on').dataset.f === '1',
        botsOnly: document.querySelector('#modeSeg .on').dataset.m === '1',
        sandbox: document.querySelector('#modeSeg .on').dataset.m === '2',
        diff: document.querySelector('#diffSeg .on').dataset.d,
      };
  $('#create').disabled = true;
  try {
    const rs = await fetch('/api/rooms', {method: 'POST', body: JSON.stringify(body)});
    const r = await rs.json();
    if (!rs.ok || !r.id) {
      toMenu(r.err || 'Falha ao criar sala.');
      return;
    }
    join(r.id);
  } catch {
    toMenu('Falha ao criar sala.');
  }
  $('#create').disabled = false;
}
function toMenu(msg) {
  EVUI.reset();
  hideReconn();
  curSeed = null;
  if (ws) {
    const s = ws;
    ws = null;
    try {
      s.onclose = null;
      s.close();
    } catch {}
  }
  phase = 'menu';
  updKeys();
  if (TUT) tutEnd();
  props.clear();
  renderProps();
  worldReady = false;
  queue = [];
  players = [];
  humanNat = 0;
  snap = null;
  document.body.classList.remove('playing');
  for (const id of ['#selbar', '#hud', '#side', '#bbar']) $(id).style.display = 'none';
  paused = false;
  document.body.classList.remove('paused');
  $('#pausetag').style.display = 'none';
  if (viewMode !== 'normal') setView('normal');
  showOverlay('menu');
  history.replaceState(null, '', '/');
  $('#menumsg').textContent = msg || '';
  refreshRooms();
}
/* ---------- entrada ---------- */
const hitCtx = document.createElement('canvas').getContext('2d');
function regionAt(e) {
  let fx = (e.clientX - cam.x) / cam.k;
  fx = ((fx % W) + W) % W;
  let fy = (e.clientY - cam.y) / cam.k;
  fy = ((fy % H) + H) % H;
  const x = Math.floor(fx),
    y = Math.floor(fy);
  if (x < 0 || y < 0 || x >= W || y >= H) return null;
  const own = reg[y * W + x];
  if (style === 'pixels') {
    const u = Math.floor(fx * S),
      v = Math.floor(fy * S);
    if (fReg && u >= 0 && v >= 0 && u < FW && v < FH) {
      const rr = fReg[v * FW + u];
      if (rr >= 0) return regions[rr];
    }
    return own >= 0 ? regions[own] : null;
  }
  if (!landPath) return own >= 0 ? regions[own] : null;
  // testa a própria forma desenhada (suavizada), pois ela pode diferir da grade nos cantos
  const cand = [];
  if (own >= 0) cand.push(own);
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx,
        yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      const r = reg[yy * W + xx];
      if (r >= 0 && !cand.includes(r)) cand.push(r);
    }
  for (const id of cand) if (hitCtx.isPointInPath(regions[id].fill, fx, fy, 'evenodd')) return regions[id];
  if (own >= 0) return regions[own];
  // ponto fora de qualquer forma: pega a mais próxima se estiver bem na borda da terra
  let best = null,
    bd = 0.9;
  for (const id of cand) {
    const r = regions[id];
    const d = Math.hypot(r.cx - fx, r.cy - fy);
    if (!best || d < bd) {
      best = r;
      bd = d;
    }
  }
  return cand.length && hitCtx.isPointInPath(landPath, fx, fy, 'evenodd') ? regions[cand[0]] : null;
}
const mini = $('#mini'),
  mg = mini.getContext('2d'),
  miniBase = document.createElement('canvas');
miniBase.width = 360;
miniBase.height = 174;
let miniT = -9999,
  mdrag = false;
function drawMini(now) {
  if (phase === 'menu' || !worldReady) {
    mini.style.display = 'none';
    return;
  }
  mini.style.display = 'block';
  if (now - miniT > 1200) {
    miniT = now;
    const bg = miniBase.getContext('2d'),
      im = bg.createImageData(360, 174),
      p = new Uint32Array(im.data.buffer);
    for (let y = 0; y < 174; y++)
      for (let x = 0; x < 360; x++) {
        const cl = y * 2 * W + x * 2;
        if (LAND[cl]) {
          const d = disp[cl];
          p[y * 360 + x] = d && natRGB[d] ? natRGB[d] : 0xff5a4a3a;
        }
      }
    bg.putImageData(im, 0, 0);
  }
  mg.clearRect(0, 0, 360, 174);
  mg.fillStyle = light ? '#cfe6f8' : '#0a1a2c';
  mg.fillRect(0, 0, 360, 174);
  mg.drawImage(miniBase, 0, 0);
  const x0 = (-cam.x / cam.k / W) * 360,
    y0 = (-cam.y / cam.k / H) * 174,
    w = (cw / cam.k / W) * 360,
    h = (ch / cam.k / H) * 174;
  for (const sx of [0, -360, 360])
    for (const sy of [0, -174, 174]) {
      mg.strokeStyle = '#fff';
      mg.lineWidth = 2;
      mg.strokeRect(x0 + sx, y0 + sy, w, h);
      mg.strokeStyle = 'rgba(0,0,0,.6)';
      mg.lineWidth = 1;
      mg.strokeRect(x0 + sx - 1.5, y0 + sy - 1.5, w + 3, h + 3);
    }
}
const miniGo = (e) => {
  const r = mini.getBoundingClientRect(),
    wx = ((e.clientX - r.left) / r.width) * W,
    wy = ((e.clientY - r.top) / r.height) * H;
  cam.x = cw / 2 - wx * cam.k;
  cam.y = ch / 2 - wy * cam.k;
  clampCam();
  camT = performance.now();
};
mini.addEventListener('pointerdown', (e) => {
  try {
    mini.setPointerCapture(e.pointerId);
  } catch {}
  mdrag = true;
  miniGo(e);
  e.stopPropagation();
});
mini.addEventListener('pointermove', (e) => {
  if (mdrag) miniGo(e);
});
mini.addEventListener('pointerup', () => {
  mdrag = false;
});
mini.addEventListener('pointercancel', () => {
  mdrag = false;
});
let ord = null; // ordem por arrasto: {src,x,y} (botão esquerdo, arrastar de um setor seu até outro)
let marqEl = null;
function marqHide() {
  if (marqEl) marqEl.style.display = 'none';
}
function marqUpd(q, x, y) {
  if (!marqEl) {
    marqEl = document.createElement('div');
    marqEl.id = 'marq';
    document.body.appendChild(marqEl);
  }
  const x0 = Math.min(q.x, x),
    y0 = Math.min(q.y, y),
    x1 = Math.max(q.x, x),
    y1 = Math.max(q.y, y);
  Object.assign(marqEl.style, {display: 'block', left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px'});
  const rc = cv.getBoundingClientRect(),
    set = new Set(q.base);
  let last = null;
  // o mapa se repete na tela (mundo contínuo): com zoom afastado o setor pode estar numa cópia do mundo, então testa todas as cópias visíveis
  const P = W * cam.k,
    Q = H * cam.k,
    cxs = copyIdx().map((i) => i * P),
    cys = copyIdy().map((j) => j * Q);
  for (const r of regions) {
    if (r.nat !== humanNat) continue;
    const bx = rc.left + r.cx * cam.k + cam.x,
      by = rc.top + r.cy * cam.k + cam.y;
    if (cxs.some((ox) => bx + ox >= x0 && bx + ox <= x1) && cys.some((oy) => by + oy >= y0 && by + oy <= y1)) {
      set.add(r.id);
      last = r;
    }
  }
  const sig = set.size + ':' + (last ? last.id : -1);
  if (sig === q.n) return;
  q.n = sig;
  multi = set;
  selReg = last || (set.size ? regions[[...set].pop()] : null);
  inspectReg = selReg;
  updSector();
}
let pointerLast = {t: 0, x: 0, y: 0};
let drag = null;
const ptrs = new Map();
let pinch = null,
  lp = 0;
const frontOf = (r) => regions.filter((x) => x.nat === humanNat && x !== r && x.adj.includes(r.id) && x.armies >= 2); // Alt+arrastar: todos os setores seus que fazem fronteira com o alvo
function zoomAt(f, x, y) {
  const k0 = cam.k;
  cam.k = Math.max(minK(), Math.min(45, cam.k * f));
  const s = cam.k / k0;
  cam.x = x - (x - cam.x) * s;
  cam.y = y - (y - cam.y) * s;
  clampCam();
  camT = performance.now();
}
cv.addEventListener('pointerdown', (e) => {
  hideMenu();
  try {
    cv.setPointerCapture(e.pointerId);
  } catch {}
  ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY});
  if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()];
    pinch = {d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2};
    drag = null;
    ord = null;
    clearTimeout(lp);
    return;
  }
  drag = {x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false, btn: e.button, order: null};
  if (e.button === 0 && (e.ctrlKey || e.shiftKey) && e.pointerType === 'mouse' && phase === 'play' && humanNat && !spectOnly) {
    // Ctrl/Shift+arrastar = quadrado de seleção (Ctrl substitui, Shift soma); Shift+clique = marca/desmarca um setor
    const base = new Set(e.shiftKey ? (multi.size ? multi : selReg && selReg.nat === humanNat ? [selReg.id] : []) : []);
    drag.marq = {x: e.clientX, y: e.clientY, base, sh: e.shiftKey, n: -1};
    return;
  }
  if (e.button === 0 && phase === 'play' && humanNat && !spectOnly && e.pointerType === 'mouse' && !TOUCH && !MV.on) {
    const r0 = regionAt(e);
    if (r0 && r0.nat === humanNat && (e.pointerType === 'mouse' || selReg === r0)) {
      drag.order = r0;
      drag.front = e.altKey;
    }
  } // no toque: arrastar a partir do setor já selecionado = ordem; fora dele = mover o mapa
  if (e.pointerType === 'touch') {
    const t = performance.now();
    if (pointerLast.t && t - pointerLast.t < 300 && Math.hypot(e.clientX - pointerLast.x, e.clientY - pointerLast.y) < 30) {
      zoomAt(1.8, e.clientX, e.clientY);
      drag = null;
      pointerLast.t = 0;
      return;
    }
    pointerLast = {t, x: e.clientX, y: e.clientY};
  } // toque duplo = aproxima
  if (e.pointerType === 'touch' && phase === 'play') {
    clearTimeout(lp);
    const px = e.clientX,
      py = e.clientY; // toque longo = menu da nação (equivale ao botão direito)
    lp = setTimeout(() => {
      if (drag && !drag.moved) {
        drag.moved = true;
        const r = regionAt({clientX: px, clientY: py});
        if (r) {
          selReg = null;
          showNatMenu(r.nat, px, py);
        }
      }
    }, 520);
  }
});
cv.addEventListener('pointercancel', (e) => {
  ord = null;
  clearTimeout(lp);
  ptrs.delete(e.pointerId);
  pinch = null;
  drag = null;
});
cv.addEventListener('pointermove', (e) => {
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY});
  if (pinch && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()],
      d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    const mx = (a.x + b.x) / 2,
      my = (a.y + b.y) / 2;
    cam.x += mx - pinch.cx;
    cam.y += my - pinch.cy;
    zoomAt(d / pinch.d, mx, my);
    pinch.d = d;
    pinch.cx = mx;
    pinch.cy = my;
    return;
  }
  if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4) clearTimeout(lp);
  if (drag && drag.marq) {
    const q = drag.marq;
    if (!drag.moved && Math.hypot(e.clientX - q.x, e.clientY - q.y) <= 5) return;
    drag.moved = true;
    marqUpd(q, e.clientX, e.clientY);
    return;
  }
  if (drag && drag.order) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) {
      drag.moved = true;
      ord = {src: drag.order, x: e.clientX, y: e.clientY, front: drag.front};
      const t0 = $('#tip');
      t0.style.display = 'none';
    }
    return;
  }
  if (drag) {
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    if (drag.moved) {
      cam.x = drag.cx + dx;
      cam.y = drag.cy + dy;
      clampCam();
      camT = performance.now();
      return;
    }
  }
  const r = regionAt(e),
    t = $('#tip');
  hoverReg = r ? r.id : -1;
  if (r && phase !== 'menu' && natCard.style.display !== 'block') {
    t.style.display = 'block';
    t.style.left = e.clientX + 14 + 'px';
    t.style.top = e.clientY + 14 + 'px';
    t.innerHTML = picking()
      ? `<b>${nations[r.nat].name}</b>${nations[r.nat].pl ? ' · 👤 ' + nations[r.nat].pl : ''}${r.cap ? ' · ★ ' + (r.capName || 'capital') : ''}`
      : `<b>${nations[r.nat].name}</b> · ${rn(r)}${r.cap ? ' ★' : ''} · ${r.armies < 0 ? '?' : Math.floor(r.armies)} tropas`;
  } else t.style.display = 'none';
});
cv.addEventListener('pointerup', (e) => {
  clearTimeout(lp);
  ptrs.delete(e.pointerId);
  if (pinch) {
    if (ptrs.size < 2) pinch = null;
    drag = null;
    return;
  }
  const d = drag;
  drag = null;
  const od = ord;
  ord = null;
  if (d && d.marq) {
    marqHide();
    if (d.moved) {
      updSector();
      if (multi.size > 1) toast('✔ ' + multi.size + ' setores selecionados — arraste de um deles até o destino, recrute ou construa (Esc limpa)');
      return;
    }
    if (!d.marq.sh) {
      const r = regionAt(e);
      if (r && r.nat === humanNat) {
        multi.clear();
        selReg = r;
        inspectReg = r;
        updSector();
      }
      return;
    }
  } // Ctrl+clique = seleciona só esse setor
  if (d && d.order && d.moved && d.front) {
    const r = regionAt(e);
    if (r) {
      hideMenu();
      const L = frontOf(r);
      let n = 0;
      for (const x of L) {
        sendTroops(x, r, pct);
        n++;
      }
      if (n) toast('⚔ Frente: ' + n + ' setor(es) da fronteira enviaram tropas para ' + rn(r));
      else toast('Nenhum setor seu faz fronteira com ' + rn(r));
      selReg = null;
      inspectReg = r;
      updSector();
    }
    return;
  }
  if (d && d.order && d.moved) {
    const r = regionAt(e);
    if (r && r !== d.order) {
      hideMenu();
      const L = multi.size > 1 && multi.has(d.order.id) ? selAll() : [d.order];
      let n = 0;
      for (const x of L)
        if (x !== r && (L.length === 1 || linkOk(x, r))) {
          sendTroops(x, r, pct);
          n++;
        }
      if (!n) toast('Nenhum dos setores selecionados alcança esse destino');
      selReg = multi.size > 1 ? selReg : null;
      inspectReg = r;
      updSector();
    }
    return;
  }
  if (!d || d.moved) return;
  if (d.btn === 2) {
    selReg = null;
    multi.clear();
    inspectReg = null;
    updSector();
    const r = phase === 'play' ? regionAt(e) : null;
    if (r) showNatMenu(r.nat, e.clientX, e.clientY);
    return;
  }
  if (d.btn !== 0) return;
  hideMenu();
  const r = regionAt(e);
  if (!r) return;
  if (tradePick) {
    const s = r.nat === humanNat ? tradePick.give : r.nat === tradePick.other ? tradePick.get : null;
    if (!s) toast('Escolha setores seus ou de ' + (nations[tradePick.other] || {}).name);
    else {
      s.has(r.id) ? s.delete(r.id) : s.add(r.id);
      tradeBar();
      mapDirty = true;
    }
    return;
  }
  if (picking()) {
    if (!nations[r.nat].pl || (nations[r.nat].pl && players.find((p) => p.id === me.id && p.nat === r.nat))) send({t: 'pick', nat: r.nat});
    return;
  }
  if (phase !== 'play') return;
  if (!humanNat) {
    inspectReg = r;
    updSector();
    return;
  } // espectador: só inspeciona
  if (SBT.tool && cfg.sandbox && isHost) {
    if (SBT.tool === 1) sbSend({k: 'own', r: r.id, nat: +$('#sbnat').value});
    else sbSend({k: 'arm', r: r.id, n: +$('#sbn').value || 1});
    return;
  } // sandbox: ferramenta de mapa
  if (MV.on) {
    if (r === MV.from) return;
    MV.to = r;
    inspectReg = r;
    selReg = MV.from;
    updSector();
    updMv();
    return;
  } // celular: com "Mover" ativo, o toque escolhe o destino (aí aparece a barra de % e o Confirmar)
  const impasse = (x) => x && x.nat !== humanNat && x.att > 0 && x.siege && !x.siege.conq && x.siege.own === humanNat;
  if (selReg && impasse(selReg) && r.nat === humanNat) {
    send({t: 'retreat', r: selReg.id, d: r.id});
    toast('↩ Tropas recuando de ' + rn(selReg) + ' para ' + rn(r));
    selReg = null;
    inspectReg = r;
    updSector();
    return;
  } // recuar: selecione o setor em impasse e depois um setor seu
  if (e.shiftKey && r.nat === humanNat) {
    multiSet(r, !multi.has(r.id));
    if (multi.size === 1) {
      selReg = regions[[...multi][0]];
    }
    inspectReg = r;
    updSector();
    if (multi.size > 1) toast(multi.size + ' setores selecionados — arraste de um deles até o destino para enviar tropas');
    return;
  }
  if (multi.size > 1) {
    if (r.nat === humanNat) {
      multi.clear();
      selReg = r;
    }
    inspectReg = r;
    updSector();
    return;
  }
  const again = inspectReg === r;
  inspectReg = r;
  if ((!selReg || again) && impasse(r)) {
    selReg = r;
    toast('Setor em impasse selecionado: clique num setor seu para recuar as tropas para lá');
    updSector();
    return;
  }
  // PC: tropas só saem ARRASTANDO (de um setor seu até o destino); clicar em outro setor apenas o inspeciona. Celular: botão Mover.
  if (r.nat === humanNat) {
    selReg = r;
    multi.clear();
  }
  updSector();
});
// o menu do navegador nunca aparece no jogo (o botão direito é do menu da nação); só campos de texto mantêm colar/copiar
document.addEventListener('contextmenu', (e) => {
  if (!['INPUT', 'TEXTAREA'].includes(e.target.tagName)) e.preventDefault();
});
cv.addEventListener('mouseleave', () => {
  hoverReg = -1;
  $('#tip').style.display = 'none';
});
cv.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch' || !worldReady) return;
  const r = regionAt(e);
  themedCursor(r);
  if (!GOV.card || phase === 'menu' || picking() || drag || ord) {
    hideNatCard();
    return;
  }
  const nid = r ? r.nat : 0;
  if (!nid) {
    hideNatCard();
    return;
  }
  if (nid !== ncN) {
    hideNatCard();
    ncN = nid;
    ncT = setTimeout(() => showNatCard(nid, e.clientX, e.clientY), 380);
  } else if (natCard.style.display === 'block') showNatCard(nid, e.clientX, e.clientY);
});
cv.addEventListener('pointerdown', hideNatCard);
cv.addEventListener('pointerleave', hideNatCard);
cv.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const f = Math.exp(-e.deltaY * 0.0016),
      k0 = cam.k;
    cam.k *= f;
    cam.k = Math.max(minK(), Math.min(45, cam.k));
    const s = cam.k / k0;
    cam.x = e.clientX - (e.clientX - cam.x) * s;
    cam.y = e.clientY - (e.clientY - cam.y) * s;
    clampCam();
    camT = performance.now();
  },
  {passive: false},
);
addEventListener('resize', () => {
  resize();
});
addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase(),
    play = phase === 'play';
  if (k === ' ') {
    // Espaço recruta tropas no setor selecionado (como o botão Recrutar). Sem repetição ao segurar, para não gastar o ouro sem querer.
    e.preventDefault(); // não rola a página nem aperta o botão que está com foco
    if (e.target.tagName === 'BUTTON') e.target.blur();
    if (!e.repeat && play && humanNat && selReg && selReg.nat === humanNat) recruit(selReg);
    return;
  }
  if (k === 'enter' && phase !== 'menu') {
    chOpen(true);
    e.preventDefault();
    return;
  }
  if (k === 'escape') {
    if (focusNat || focusCont >= 0) setFocus(0);
    mvReset();
    selReg = null;
    multi.clear();
    inspectReg = null;
    updSector();
    hideMenu();
    tdlg.style.display = 'none';
    $('#helpov').style.display = 'none';
    $('#resov').style.display = 'none';
    $('#plov').style.display = 'none';
    $('#dipov').style.display = 'none';
    gearShow(false);
  } else if (k === 'h' || k === '?') {
    toggleHelp();
  } else if (k === 't') {
    setTheme(!light);
  } else if (k === 'v' && phase !== 'menu') {
    toggleHud();
  } else if (k === 'l' && phase !== 'menu') {
    togglePlayers();
  } else if (k === 'q' && play && humanNat && !BAN.has('tech')) {
    $('#bres').click();
  } else if (k === 'g' && play && humanNat) {
    toggleDip();
  } else if (k === 'm' && phase !== 'menu') {
    cycleView();
  } else if (play && /^[0-9]$/.test(k)) {
    pct = k === '0' ? 1 : +k / 10;
    syncPct();
  } // 1=10% … 9=90%, 0=100%
  else if (k === '+' || k === '=') {
    zoomAt(1.3, cw / 2, ch / 2);
  } else if (k === '-' || k === '_') {
    zoomAt(1 / 1.3, cw / 2, ch / 2);
  } else if (['arrowleft', 'a'].includes(k)) {
    cam.x += 70;
    clampCam();
    camT = performance.now();
  } else if (['arrowright', 'd'].includes(k)) {
    cam.x -= 70;
    clampCam();
    camT = performance.now();
  } else if (['arrowup', 'w'].includes(k)) {
    cam.y += 70;
    clampCam();
    camT = performance.now();
  } else if (['arrowdown', 's'].includes(k)) {
    cam.y -= 70;
    clampCam();
    camT = performance.now();
  } else if (play && k === 'c' && humanNat && nations[humanNat].secs.length) {
    focusCore(humanNat);
  } else if (play && humanNat && selReg && selReg.nat === humanNat && ['r', 'f', 'p'].includes(k)) {
    build(selReg, {r: 'rail', f: 'fort', p: 'port'}[k]);
  } else return;
  if (k.startsWith('arrow') || k === '+' || k === '-') e.preventDefault();
});
// garante que a lista de propostas nunca fique sob o painel do setor (altura varia com o texto/tela)
setInterval(() => {
  const p = document.getElementById('props'),
    h = document.getElementById('secinfo');
  if (!p || !h || !document.body.classList.contains('playing')) return;
  p.style.top = '';
  if (p.offsetParent === null || h.offsetParent === null) return;
  const hb = h.getBoundingClientRect().bottom,
    cs = getComputedStyle(p),
    pb = p.getBoundingClientRect();
  if (pb.top < hb + 6 && pb.right > h.getBoundingClientRect().left && pb.left < h.getBoundingClientRect().right) p.style.top = parseFloat(cs.top) + (hb + 6 - pb.top) + 'px';
}, 400);
function syncPct() {
  document.querySelectorAll('#pcts button').forEach((b) => b.classList.toggle('on', +b.dataset.p / 100 === pct));
  if (sendMode === 'qty' && selReg && selReg.nat === humanNat) sendQty = Math.max(1, Math.floor((selReg.armies - 1) * pct)); // teclas 1-7 também ajustam a barra de quantidade
  updSendN();
}
{
  const sr = $('#sendr');
  sr.oninput = () => {
    sendQty = +sr.value;
    updSendN();
  };
  const mxOf = () => (selReg && selReg.nat === humanNat ? Math.max(1, Math.floor(selReg.armies - 1)) : 1);
  $('#qmin').onclick = () => {
    sendQty = 1;
    updSendN();
  };
  $('#qhalf').onclick = () => {
    sendQty = Math.max(1, Math.floor(mxOf() / 2));
    updSendN();
  };
  $('#qmax').onclick = () => {
    sendQty = mxOf();
    updSendN();
  };
  document.querySelectorAll('#smode button').forEach((b) => (b.onclick = () => setSendMode(b.dataset.sm)));
  setSendMode(sendMode);
  document.querySelectorAll('.wavesck').forEach((c) => {
    c.checked = GOV.waves;
    c.onchange = () => setGO('waves', c.checked);
  });
}
function updSendN() {
  const e = $('#sendn');
  if (!e) return;
  const r = selReg && humanNat && selReg.nat === humanNat ? selReg : null;
  let t;
  if (multi.size > 1 && selAll().length > 1)
    t = `<b style="color:#fff">${selAll().length}</b> setores · ${sendMode === 'qty' ? 'quantidade fixa' : Math.round(pct * 100) + '% de cada'}`;
  else if (!r) t = TOUCH ? 'Selecione um setor seu' : 'Selecione um setor seu (Ctrl+arrastar ou Shift+clique = vários)';
  else if (sendMode === 'qty') {
    const mx = Math.floor(r.armies - 1),
      sl = $('#sendr');
    if (sendSel !== r.id) {
      sendSel = r.id;
      sendQty = Math.max(1, Math.floor(mx / 2));
    }
    if (sendQty > mx) sendQty = Math.max(1, mx);
    sl.max = Math.max(1, mx);
    if (+sl.value !== sendQty) sl.value = sendQty;
    sl.disabled = mx < 1;
    t = mx >= 1 ? `Enviará <b style="color:#fff">${sendQty}</b> de ${Math.floor(r.armies)} tropas` : 'Tropas insuficientes';
  } else {
    const n = Math.floor((r.armies - 1) * pct);
    t = n >= 1 ? `Enviará <b style="color:#fff">${n}</b> de ${Math.floor(r.armies)} tropas` : `Tropas insuficientes para ${Math.round(pct * 100)}%`;
  }
  if (e._t !== t) {
    e._t = t;
    e.innerHTML = t;
  }
  document.body.classList.toggle('selown', !!humanNat && phase === 'play');
}
setInterval(updSendN, 250);
document.querySelectorAll('#pcts button').forEach(
  (b) =>
    (b.onclick = () => {
      pct = +b.dataset.p / 100;
      syncPct();
    }),
);
document.querySelectorAll('#contSeg button').forEach((b) => (b.onclick = () => document.querySelectorAll('#contSeg button').forEach((x) => x.classList.toggle('on', x === b))));
document.querySelectorAll('#fogSeg button').forEach((b) => (b.onclick = () => document.querySelectorAll('#fogSeg button').forEach((x) => x.classList.toggle('on', x === b))));
document.querySelectorAll('#hbSeg button').forEach((b) => (b.onclick = () => document.querySelectorAll('#hbSeg button').forEach((x) => x.classList.toggle('on', x === b))));
document.querySelectorAll('#extSeg button').forEach((b) => (b.onclick = () => document.querySelectorAll('#extSeg button').forEach((x) => x.classList.toggle('on', x === b))));
document.querySelectorAll('#evSeg button').forEach((b) => (b.onclick = () => document.querySelectorAll('#evSeg button').forEach((x) => x.classList.toggle('on', x === b))));
document.querySelectorAll('#hbSeg button').forEach((b) => {
  const f = b.onclick;
  b.onclick = () => {
    f();
    halDesc();
  };
});
// alianças históricas: explica quem é aliado de quem no cenário escolhido
function halDesc() {
  const el = $('#halDesc'),
    s = SCN[$('#scSel').value];
  if (!el) return;
  const on = document.querySelector('#hbSeg .on').dataset.f === '1';
  el.innerHTML =
    s && s.blocs && on
      ? s.blocs.map(([n, ks]) => `<div style="margin-top:3px"><b>🤝 ${n}:</b> ${ks.map((k) => (s.nat[k] && s.nat[k].name) || k).join(', ')}</div>`).join('') +
        '<div style="margin-top:3px">Os membros começam aliados e a meta de vitória sobe para o bloco maior não vencer de cara.</div>'
      : '';
}
document.querySelectorAll('#diffSeg button').forEach((b) => (b.onclick = () => document.querySelectorAll('#diffSeg button').forEach((x) => x.classList.toggle('on', x === b))));
document.querySelectorAll('#modeSeg button').forEach(
  (b) =>
    (b.onclick = () => {
      document.querySelectorAll('#modeSeg button').forEach((x) => x.classList.toggle('on', x === b));
      const bo = b.dataset.m === '1';
      $('#goal').disabled = bo;
      if (bo) {
        $('#goal').value = 80;
        $('#goalv').textContent = '100';
      } else $('#goalv').textContent = $('#goal').value;
    }),
);
document.querySelectorAll('#botSeg button').forEach(
  (b) =>
    (b.onclick = () => {
      document.querySelectorAll('#botSeg button').forEach((x) => x.classList.toggle('on', x === b));
    }),
);
$('#goal').oninput = () => ($('#goalv').textContent = $('#goal').value);
{
  const ss = $('#scSel');
  ss.innerHTML = SCN_LIST.map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
  const sd = () => {
    const s = SCN[ss.value];
    $('#scDesc').textContent = s
      ? '📜 ' +
        s.date +
        '. ' +
        s.desc +
        ' Dados históricos aproximados.' +
        (s.neutral
          ? s.neutral.length > 1
            ? ' Terras que ainda não eram de ninguém (partes da África, Oceania e Antártica) ficam sem dono: qualquer país pode ocupá-las.'
            : ' A Antártica fica sem dono: qualquer país pode ocupá-la.'
          : '')
      : '';
    halDesc();
  };
  ss.onchange = () => {
    sd();
    advSum();
    const s = SCN[ss.value];
    if (s && s.goal && +$('#goal').value < s.goal) {
      $('#goal').value = s.goal;
      $('#goal').dispatchEvent(new Event('input'));
    }
  };
  sd();
}
// resumo das opções avançadas, visível mesmo com o bloco recolhido
const advSum = () => {
  const on = (s) => $(s + ' .on');
  $('#madvsum').textContent = [
    on('#fogSeg').dataset.f === '1' ? 'Névoa ligada' : 'Sem névoa',
    ...(on('#extSeg').dataset.f === '1' ? ['Recompensa de extinção'] : []),
    ...(on('#contSeg').dataset.f === '1' ? ['Recompensa por continente'] : []),
    on('#evSeg').dataset.f === '1' ? 'Com eventos' : 'Sem eventos',
    ...($('#scSel').value && on('#hbSeg').dataset.f === '1' ? ['Alianças históricas'] : []),
    on('#botSeg').dataset.b === '1' ? 'Com bots' : 'Nações neutras',
    'Bots: ' + on('#diffSeg').textContent,
    $('#scSel').selectedOptions[0]?.textContent || '',
  ].join(' · ');
};
for (const ev of ['click', 'change']) $('#madv').addEventListener(ev, advSum);
advSum();
$('#create').onclick = () => createRoom();
$('#selgo').onclick = () => send({t: 'start'});
$('#selskip').onclick = () => send({t: 'skip'});
$('#lostspec').onclick = () => {
  $('#lost').style.display = 'none';
  toast('Você está espectando a partida.');
};
$('#lostrep').onclick = () => {
  const s = $('#loststats');
  s.style.display = s.style.display === 'none' ? 'flex' : 'none';
  $('#lostrep').textContent = s.style.display === 'none' ? '📊 Ver relatório' : '📊 Ocultar relatório';
};
$('#lostleave').onclick = () => {
  $('#lost').style.display = 'none';
  toMenu();
};
$('#menu').onclick = () => toMenu();
$('#leave').onclick = () => toMenu();
$('#again').onclick = () => send({t: 'again'});
$('#joincode').onclick = () => join($('#code').value);
{
  const rf = () => {
    const n = (v) => (v === '' ? null : Math.max(0, +v));
    RF.q = $('#rq').value.trim().toLowerCase();
    RF.min = n($('#rmin').value);
    RF.max = n($('#rmax').value);
    RF.diff = $('#rdiff').value;
    RF.bots = $('#rbots').value;
    RF.fog = $('#rfog').value;
    renderRooms();
  };
  for (const id of ['rq', 'rmin', 'rmax']) $('#' + id).oninput = rf;
  for (const id of ['rdiff', 'rbots', 'rfog']) $('#' + id).onchange = rf;
  $('#rclear').onclick = () => {
    for (const id of ['rq', 'rmin', 'rmax', 'rdiff', 'rbots', 'rfog']) $('#' + id).value = '';
    rf();
  };
} // filtros da lista de salas
$('#showrooms').onclick = () => {
  showOverlay('roomsov');
  refreshRooms();
  clearInterval(roomTimer);
  roomTimer = setInterval(() => {
    if ($('#roomsov').style.display !== 'flex') {
      clearInterval(roomTimer);
      return;
    }
    refreshRooms();
  }, 4000);
};
$('#closerooms').onclick = () => showOverlay('menu');
$('#specbtn').onclick = () => {
  spectOnly = !spectOnly;
  send({t: 'spec', v: spectOnly ? 1 : 0});
  updHud();
  updSector();
};
document.querySelectorAll('.gfxseg button').forEach((b) => (b.onclick = () => applyGfx(b.dataset.g, true)));
$('#copy').onclick = () => copyText($('#link').textContent);
{
  const bb = $('#batbtn'),
    upd = () => {
      bb.textContent = BAT ? '🔋 Economia ligada' : '🔋 Economia desligada';
      bb.classList.toggle('on', BAT);
    };
  upd();
  bb.onclick = () => {
    BAT = !BAT;
    try {
      localStorage.setItem('war_bat', BAT ? '1' : '0');
    } catch {}
    upd();
    applyGfx(gfx, false);
    toast(BAT ? 'Economia de bateria <b>ligada</b>: 30 quadros/s e sem ondas, fumaça e efeitos.' : 'Economia de bateria desligada.');
  };
  try {
    if (navigator.getBattery && !sessionStorage.getItem('war_batask'))
      navigator.getBattery().then((b) => {
        if (!BAT && !b.charging && b.level < 0.2) {
          try {
            sessionStorage.setItem('war_batask', '1');
          } catch {}
          setTimeout(() => toast('🔋 Bateria baixa. Ative a <b>Economia de bateria</b> em ⚙ para jogar por mais tempo.'), 4000);
        }
      });
  } catch {}
}
// convite: cartão de imagem + compartilhar (WhatsApp, etc.)
$('#invite').onclick = async () => {
  const link = $('#link').textContent,
    sc = SCN[cfg.sc],
    names = players
      .map((p) => p.name)
      .filter(Boolean)
      .slice(0, 6);
  const cv = document.createElement('canvas');
  cv.width = 1080;
  cv.height = 566;
  const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 1080, 566);
  gr.addColorStop(0, '#0b1d3a');
  gr.addColorStop(1, '#16365f');
  g.fillStyle = gr;
  g.fillRect(0, 0, 1080, 566);
  g.strokeStyle = 'rgba(255,216,74,.55)';
  g.lineWidth = 4;
  g.strokeRect(18, 18, 1044, 530);
  try {
    const im = new Image();
    im.src = 'icon-192.png';
    await im.decode();
    g.drawImage(im, 60, 60, 120, 120);
  } catch {}
  g.fillStyle = '#ffd84a';
  g.font = '700 64px Georgia,serif';
  g.fillText('WAR', 210, 125);
  g.fillStyle = '#9db4cd';
  g.font = '28px system-ui,sans-serif';
  g.fillText('conquista de territórios em tempo real', 212, 170);
  g.fillStyle = '#fff';
  g.font = '700 56px system-ui,sans-serif';
  g.fillText('Você foi convidado!', 60, 280);
  g.fillStyle = '#ffd84a';
  g.font = '700 46px system-ui,sans-serif';
  g.fillText((cfg.name || 'Sala de guerra').slice(0, 28), 60, 345);
  g.fillStyle = '#cfe0f2';
  g.font = '28px system-ui,sans-serif';
  g.fillText((sc ? sc.short + ' · ' : '') + 'meta ' + (cfg.goal | 0) + '%' + (cfg.bots ? ' · com bots' : '') + (cfg.fog ? ' · névoa' : ''), 60, 392);
  if (names.length) g.fillText(names.join(', ').slice(0, 60), 60, 436);
  g.fillStyle = '#7fb8ee';
  g.font = '700 30px system-ui,sans-serif';
  g.fillText(link.replace(/^https?:\/\//, '').slice(0, 50), 60, 505);
  const text = `Vem jogar WAR comigo! Sala "${cfg.name || ''}"${sc ? ' (' + sc.short + ')' : ''}.`;
  try {
    const blob = await new Promise((r) => cv.toBlob(r, 'image/png')),
      file = new File([blob], 'convite-war.png', {type: 'image/png'});
    if (navigator.canShare && navigator.canShare({files: [file]})) {
      await navigator.share({files: [file], text: text + ' ' + link});
      return;
    }
    if (navigator.share) {
      await navigator.share({text, url: link});
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  window.open('https://wa.me/?text=' + encodeURIComponent(text + ' ' + link), '_blank', 'noopener');
};
/* ---------- tema, tela cheia, ajuda, ranking ---------- */
let mapTheme = 'classico';
try {
  const v = localStorage.getItem('war_mtheme');
  mapTheme = v === 'atlas' ? v : 'classico';
} catch {}
let layout = 'padrao',
  uiTheme = 'azul';
try {
  layout = localStorage.getItem('war_layout') || 'padrao';
  uiTheme = localStorage.getItem('war_ui') || 'azul';
} catch {}
function setLayout(v) {
  if (!['padrao', 'compacto', 'esp', 'foco'].includes(v)) v = 'padrao';
  layout = v;
  for (const k of ['compacto', 'esp', 'foco']) document.body.classList.toggle('lay-' + k, v === k);
  document.querySelectorAll('.laysel button').forEach((b) => b.classList.toggle('on', b.dataset.lay === v));
  try {
    localStorage.setItem('war_layout', v);
  } catch {}
  try {
    resize();
  } catch {}
}
function setUiTheme(v) {
  if (!['azul', 'mil', 'car'].includes(v)) v = 'azul';
  uiTheme = v;
  for (const k of ['mil', 'car']) document.body.classList.toggle('ui-' + k, v === k);
  document.querySelectorAll('.uisel button').forEach((b) => b.classList.toggle('on', b.dataset.ui === v));
  try {
    localStorage.setItem('war_ui', v);
  } catch {}
}
function uiLock() {
  const on = mapTheme === 'atlas';
  document.querySelectorAll('.uisel').forEach((e) => {
    e.classList.toggle('lock', on);
    e.title = on ? 'O mapa histórico tem visual próprio: o tema da interface não faz diferença nele.' : '';
    e.querySelectorAll('button').forEach((b) => (b.disabled = on));
  });
}
document.querySelectorAll('.laysel button').forEach((b) => (b.onclick = () => setLayout(b.dataset.lay)));
document.querySelectorAll('.uisel button').forEach((b) => (b.onclick = () => setUiTheme(b.dataset.ui)));
setLayout(layout);
setUiTheme(uiTheme);
function setMapTheme(t) {
  mapTheme = t === 'atlas' || t === 'terreno' ? t : 'classico';
  document.body.classList.toggle('tt-atlas', mapTheme === 'atlas');
  document.body.classList.toggle('tt-terreno', mapTheme === 'terreno');
  document.querySelectorAll('#mtheme button,.mtsel button').forEach((b) => b.classList.toggle('on', b.dataset.mt === mapTheme));
  try {
    if (mapTheme !== 'terreno') localStorage.setItem('war_mtheme', mapTheme);
  } catch {}
  try {
    updLegend();
  } catch {}
  uiLock();
  if (worldReady) {
    buildOcean();
    if (natRGB && natRGB.length) {
      natRGB = nations.map((n) => (n ? packColor(n.color) : 0));
      if (fDisp) {
        buildTerShade();
        pixRow = 0;
      }
    }
  }
  mapDirty = true;
}
document.querySelectorAll('#mtheme button,.mtsel button').forEach(
  (b) =>
    (b.onclick = () => {
      if (viewMode === 'terrain') setView('normal');
      setMapTheme(b.dataset.mt);
    }),
);
document.querySelectorAll('#terlay button').forEach((b) => {
  b.classList.toggle('on', (b.dataset.tl === '1') === terOn);
  b.onclick = () => setTerOn(b.dataset.tl === '1');
});
document.body.classList.toggle('tt-atlas', mapTheme === 'atlas');
document.body.classList.toggle('tt-terreno', mapTheme === 'terreno');
document.querySelectorAll('#mtheme button,.mtsel button').forEach((b) => b.classList.toggle('on', b.dataset.mt === mapTheme));
uiLock();
function setTheme(l) {
  light = !!l;
  document.body.classList.toggle('light', light);
  if (worldReady) buildOcean();
  try {
    localStorage.setItem('war_theme', light ? 'light' : 'dark');
  } catch {}
  $('#btheme').innerHTML = li(light ? 'moon' : 'sun', 18);
  mapDirty = true;
}
function toggleHelp() {
  const el = $('#helpov');
  {
    const e = $('#helpera'),
      s = SCN[cfg && cfg.sc];
    if (e) {
      e.style.display = s ? 'block' : 'none';
      if (s) {
        const no = [
          BAN.has('rail') && 'ferrovias',
          BAN.has('silo') && 'silos e mísseis',
          BAN.has('air') && 'aviões e aeroportos',
          BAN.has('para') && 'paraquedistas',
          BAN.has('aa') && 'antiaéreo',
          BAN.has('radar') && 'radar',
          BAN.has('tech') && 'pesquisa e universidades',
          !BAN.has('tech') && BAN.has('tech:m') && 'mísseis',
        ].filter(Boolean);
        e.innerHTML =
          '📜 <b>' +
          s.name +
          '</b> · ' +
          s.date +
          '.<br>Nesta época <b>não existem</b>: ' +
          (no.join(', ') || 'nada proibido') +
          '. Os trechos abaixo sobre isso não valem neste cenário.';
      }
    }
  }
  el.style.display = el.style.display === 'flex' ? 'none' : 'flex';
}
function toggleFull() {
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else {
      const p = document.documentElement.requestFullscreen();
      p && p.catch && p.catch(() => {});
    }
  } catch {}
}
async function showRanking() {
  showOverlay('rankov');
  $('#rankbox').textContent = 'Carregando…';
  try {
    const l = await (await fetch('/api/ranking')).json();
    $('#rankbox').innerHTML = l.length
      ? '<table class="stt"><tr><th>#</th><th>Jogador</th><th>Vitórias</th><th>Partidas</th><th>Setores conquistados</th></tr>' +
        l.map((r, i) => `<tr><td>${i + 1}</td><td>${r.n}</td><td>${r.w}</td><td>${r.g}</td><td>${r.c}</td></tr>`).join('') +
        '</table>'
      : '<div class="muted">Ninguém no ranking ainda. Só contam partidas com 2 ou mais jogadores.</div>';
  } catch {
    $('#rankbox').textContent = 'Não foi possível carregar o ranking.';
  }
}
function syncAudioBtns() {
  $('#bsfx').textContent = AU.sfx ? '🔊 Efeitos' : '🔇 Efeitos';
  $('#bmus').style.opacity = 1;
  $('#bmus').textContent = AU.mus ? '🎵 Música' : '🎵 Música (off)';
}
$('#selq').oninput = () => updRoomBar();
const GTABS = [
  ['gfx', 'monitor', 'Gráficos'],
  ['aud', 'volume', 'Áudio'],
  ['play', 'gamepad', 'Jogabilidade'],
  ['ui', 'layout', 'Interface'],
];
let gtab = 'gfx';
function gearTab(t) {
  gtab = t;
  document.querySelectorAll('#gtabs .gtb').forEach((b) => {
    const on = b.dataset.t === t;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on);
  });
  document.querySelectorAll('#gearbox .gtab').forEach((p) => p.classList.toggle('on', p.dataset.tab === t));
  const gb = document.querySelector('#gearbox .gbody');
  if (gb) gb.scrollTop = 0;
}
$('#gtabs').innerHTML = GTABS.map(([k, ic, n]) => `<button class="gtb alt" role="tab" data-t="${k}">${li(ic, 20)}<span>${n}</span></button>`).join('');
$('#gtabs')
  .querySelectorAll('.gtb')
  .forEach((b) => (b.onclick = () => gearTab(b.dataset.t)));
gearTab('gfx');
function gearShow(on) {
  $('#gearbox').style.display = on ? 'flex' : 'none';
  $('#gearbk').style.display = on ? 'block' : 'none';
  if (on) $('#chatbox').style.display = 'none';
}
$('#bgear').onclick = () => gearShow($('#gearbox').style.display === 'none');
$('#gearx').onclick = $('#gearbk').onclick = () => gearShow(false);
/* ---------- chat ---------- */
const chat = {tab: 'all', unread: 0, log: [], open: false};
const QUICK = ['Aliança?', 'Ajuda!', 'Obrigado', 'Vou atacar ', 'Cuidado com ', 'GG'];
function chEsc(s) {
  return String(s).replace(/[&<>]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'})[c]);
}
function chRender() {
  const el = $('#chlog');
  if (!el) return;
  const me0 = me.id;
  el.innerHTML =
    chat.log
      .filter((m) => m.c === chat.tab && (chat.tab !== 'pm' || !$('#chto').value || m.from == +$('#chto').value || m.to == +$('#chto').value))
      .map((m) => {
        const nm = m.nat && nations[m.nat] ? ` <small style="color:${nations[m.nat].color}">●</small>` : '';
        const who = m.c === 'pm' ? (m.from === me0 ? 'você → ' + chEsc(m.toName || '?') : chEsc(m.name)) : chEsc(m.name);
        return `<div class="m ${m.c === 'ally' ? 'al' : m.c === 'pm' ? 'pm' : ''}"><b>${who}</b>${nm}: ${chEsc(m.x)}</div>`;
      })
      .join('') || '<div class="m sys">Sem mensagens.</div>';
  el.scrollTop = el.scrollHeight;
}
function chBadge() {
  const b = $('#chatbadge');
  b.style.display = chat.unread ? '' : 'none';
  b.textContent = chat.unread > 9 ? '9+' : chat.unread;
}
function chPlayers() {
  const s = $('#chto'),
    v = s.value;
  s.innerHTML = players
    .filter((p) => p.id !== me.id)
    .map((p) => `<option value="${p.id}">${chEsc(p.name)}</option>`)
    .join('');
  if (v) s.value = v;
}
function chOpen(on) {
  chat.open = on;
  document.body.classList.toggle('chatopen', !!on);
  $('#chatbox').style.display = on ? 'flex' : 'none';
  if (on) {
    gearShow(false);
    chat.unread = 0;
    chBadge();
    chPlayers();
    chRender();
    setTimeout(() => $('#chin').focus(), 50);
  }
}
function chSend() {
  const i = $('#chin'),
    x = i.value.trim();
  if (!x) return;
  const o = {t: 'chat', x, c: chat.tab};
  if (chat.tab === 'pm') {
    o.to = +$('#chto').value;
    if (!o.to) return;
  }
  send(o);
  i.value = '';
}
function chAdd(m, hist) {
  chat.log.push(m);
  if (chat.log.length > 200) chat.log.shift();
  if (chat.open) {
    if (m.c === chat.tab) chRender();
    else {
      chat.unread++;
      chBadge();
    }
  } else if (!hist && m.from !== me.id) {
    chat.unread++;
    chBadge();
    sfx('notify');
  }
}
$('#bchat').onclick = () => chOpen(!chat.open);
$('#chx').onclick = () => chOpen(false);
$('#chsend').onclick = chSend;
$('#chin').onkeydown = (e) => {
  if (e.key === 'Enter') chSend();
  else if (e.key === 'Escape') chOpen(false);
  e.stopPropagation();
};
$('#chtabs')
  .querySelectorAll('button')
  .forEach(
    (b) =>
      (b.onclick = () => {
        chat.tab = b.dataset.c;
        $('#chtabs')
          .querySelectorAll('button')
          .forEach((x) => x.classList.toggle('on', x === b));
        $('#chto').style.display = chat.tab === 'pm' ? '' : 'none';
        chPlayers();
        chRender();
      }),
  );
$('#chto').onchange = chRender;
$('#chquick').innerHTML = QUICK.map((q) => `<button class="alt">${q}</button>`).join('');
$('#chquick')
  .querySelectorAll('button')
  .forEach(
    (b) =>
      (b.onclick = () => {
        const i = $('#chin');
        i.value += b.textContent;
        i.focus();
        if (!b.textContent.endsWith(' ')) chSend();
      }),
  );
function syncMini() {
  const off = localStorage.getItem('war_mini') === '0';
  document.body.classList.toggle('nomini', off);
  $('#bmini').textContent = off ? '🗺 Minimapa: desligado' : '🗺 Minimapa: ligado';
}
$('#bmini').onclick = () => {
  try {
    localStorage.setItem('war_mini', localStorage.getItem('war_mini') === '0' ? '1' : '0');
  } catch {}
  syncMini();
};
syncMini();
$('#hnat').onclick = () => {
  if (humanNat && nations[humanNat] && nations[humanNat].secs.length) focusCore(humanNat);
};
$('#bsfx').onclick = () => {
  AU.sfx = !AU.sfx;
  try {
    localStorage.setItem('war_sfx', AU.sfx ? '1' : '0');
  } catch {}
  if (AU.sfx) sfx('notify');
  syncAudioBtns();
};
$('#bmus').onclick = () => {
  AU.mus = !AU.mus;
  try {
    localStorage.setItem('war_mus', AU.mus ? '1' : '0');
  } catch {}
  if (AU.mus) auCtx();
  syncAudioBtns();
};
syncAudioBtns();
$('#btheme').onclick = () => setTheme(!light);
$('#bmt').onclick = () => {
  const L = ['classico', 'atlas'],
    N = {classico: 'Clássico', atlas: 'Histórico'},
    nx = L[(L.indexOf(mapTheme) + 1) % 2];
  if (viewMode === 'terrain') setView('normal');
  setMapTheme(nx);
  toast('🎨 Mapa ' + N[nx]);
};
$('#bfull').onclick = toggleFull;
$('#bhelp').onclick = toggleHelp;
$('#closehelp').onclick = toggleHelp;
$('#bzin').onclick = () => zoomAt(1.4, cw / 2, ch / 2);
$('#bzout').onclick = () => zoomAt(1 / 1.4, cw / 2, ch / 2);
$('#sidebtn').onclick = () => document.body.classList.toggle('sideopen');
cv.addEventListener('pointerdown', () => document.body.classList.remove('sideopen'));

$('#showrank').onclick = showRanking;
$('#closerank').onclick = () => showOverlay('menu');
$('#showhelp').onclick = toggleHelp;
try {
  setTheme(localStorage.getItem('war_theme') === 'light');
} catch {}
try {
  $('#pname').value = localStorage.getItem('war_name') || '';
} catch {}
const qr = new URLSearchParams(location.search).get('r');
resize();
requestAnimationFrame((t) => {
  last = t;
  requestAnimationFrame(draw);
});
/* ---------- tutorial guiado (sala solo, nações neutras) ---------- */
let TUT = null;
const TUTS = [
  [
    'Este é o <b>seu país</b> (a cor mais destacada). Os números nos setores são as <b>tropas</b>. Clique num setor <b>seu</b> para selecioná-lo.',
    () => selReg && selReg.nat === humanNat,
  ],
  ['Agora <b>recrute</b> tropas: use o botão de recrutar na barra de baixo (custa ouro 💰). Quanto mais tropas, mais fundo você invade.', () => TUT.did.recruit],
  ['Hora de <b>atacar</b>: com seu setor selecionado, clique num setor <b>vizinho de outra cor</b>. Dica: 1 a 9 e 0 escolhem a porcentagem de tropas enviada.', () => TUT.did.send],
  ['Setores rendem ouro. <b>Construa</b>: selecione um setor seu e clique em <b>Fábrica</b> (mais ouro) ou <b>Fortaleza</b> (defesa) na barra de baixo.', () => TUT.did.build],
  [
    'Tecnologia: aperte <b>Q</b> (ou o botão <b>Pesquisa</b>) para ver mísseis, radar e antiaéreo. Pontos vêm de <b>universidades</b>.',
    () => $('#resov').style.display === 'flex' || TUT.did.res,
  ],
  ['Aperte <b>M</b> para trocar o modo do mapa (terrenos, construções, crescimento das tropas). Ele ajuda a decidir onde atacar.', () => viewMode !== 'normal' || TUT.did.view],
  ['Pronto! 🎉 Você vence ao dominar <b>40% do mundo</b>. <b>G</b> abre os acordos (alianças e trégua), <b>H</b> a ajuda completa. Boa sorte, comandante!', () => false],
];
function tutStart() {
  TUT = {auto: 1, step: 0, did: {}};
  createRoom({name: 'Tutorial', bots: false, goal: 40, fog: false, diff: 'easy'});
}
function tutSeen(o) {
  if (!TUT || TUT.auto) return;
  const t = o && o.t;
  if (t === 'recruit') TUT.did.recruit = 1;
  else if (t === 'send') TUT.did.send = 1;
  else if (t === 'build') TUT.did.build = 1;
}
function tutShow(i) {
  if (!TUT) return;
  TUT.step = i;
  const el = $('#tut');
  el.style.display = 'block';
  el.classList.remove('ok');
  $('#tuttxt').innerHTML = TUTS[i][0];
  $('#tutstep').textContent = 'Passo ' + (i + 1) + ' de ' + TUTS.length;
  $('#tutskip').textContent = i === TUTS.length - 1 ? 'Terminar' : 'Pular tutorial';
}
function tutEnd() {
  TUT = null;
  $('#tut').style.display = 'none';
}
setInterval(() => {
  if (!TUT || TUT.auto || phase !== 'play') return;
  const i = TUT.step;
  if (i >= TUTS.length - 1 || TUT.wait) return;
  let ok = false;
  try {
    ok = TUTS[i][1]();
  } catch {}
  if (ok) {
    TUT.wait = 1;
    $('#tut').classList.add('ok');
    $('#tuttxt').innerHTML = '✔ Muito bem!';
    setTimeout(() => {
      if (TUT) {
        TUT.wait = 0;
        tutShow(i + 1);
      }
    }, 1100);
  }
}, 400);
// ---------- instalar como app (PWA): atalho na tela inicial sem barra do navegador ----------
{
  const standalone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let defer = null;
  const btn = $('#showinst');
  const show = () => {
    if (!standalone && TOUCH) btn.style.display = '';
  }; // só no celular/tablet; no PC o botão é o de baixar o .exe
  if (!TOUCH) {
    const pc = $('#showpc');
    fetch('/api/serverinfo')
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((j) => {
        if (!(j && j.local)) pc.style.display = '';
      });
    pc.onclick = () => {
      window.open('https://github.com/GabrielBandeiraJunior/war-territorios/releases/latest/download/WAR-Instalador.exe', '_blank', 'noopener');
      toast('⬇ Baixando o instalador do WAR para Windows. Depois de instalar, abra o WAR para hospedar salas.');
    };
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('/sw.js').catch(() => {});
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    defer = e;
    show();
  });
  addEventListener('appinstalled', () => {
    btn.style.display = 'none';
    defer = null;
  });
  if (TOUCH) show(); // no celular o botão aparece sempre (no iOS não há evento de instalação: mostramos o passo a passo)
  btn.onclick = async () => {
    if (defer) {
      defer.prompt();
      try {
        await defer.userChoice;
      } catch {}
      defer = null;
      return;
    }
    $('#insttxt').innerHTML = ios
      ? 'No <b>iPhone/iPad</b> (use o <b>Safari</b>):<br>1. Toque no botão <b>Compartilhar</b> (quadrado com seta para cima, na barra de baixo).<br>2. Role e toque em <b>Adicionar à Tela de Início</b>.<br>3. Toque em <b>Adicionar</b>.<br><br>Depois é só abrir o ícone <b>WAR</b>: o jogo abre em tela cheia, sem barra do navegador.'
      : 'No <b>Android</b> (Chrome):<br>1. Toque nos <b>três pontinhos ⋮</b> no canto do navegador.<br>2. Toque em <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>).<br>3. Confirme.<br><br>Depois é só abrir o ícone <b>WAR</b>: o jogo abre em tela cheia, sem barra do navegador.';
    $('#instov').style.display = 'flex';
  };
  $('#instclose').onclick = () => {
    $('#instov').style.display = 'none';
  };
}
$('#showtut').onclick = tutStart;
$('#tutskip').onclick = tutEnd;
/* servidor hospedado num PC (WAR-Servidor.exe): mostra IP e porta para os amigos conectarem, por exemplo pelo Radmin VPN */
/* servidor hospedado num PC (WAR-Servidor.exe): endereços, status, reiniciar/encerrar/atualizar com aviso -> host.js */
function copyText(t) {
  const done = (ok) => toast(ok ? 'Copiado: ' + t : 'Copie manualmente: ' + t);
  const old = () => {
    let ok = false;
    const a = document.createElement('textarea');
    a.value = t;
    a.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(a);
    a.select();
    try {
      ok = document.execCommand('copy');
    } catch {}
    a.remove();
    return ok;
  };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(
        () => done(true),
        () => done(old()),
      );
      return;
    }
  } catch {}
  done(old());
}
initHost({$, toast, copyText, getCfg: () => cfg, getPhase: () => phase, VER});
// pesquisa: árvore de tecnologia (universidades geram pontos)
const RDATA = {
  m: {
    ico: '🚀',
    nome: 'Mísseis',
    desc: 'Mísseis destroem as construções do setor-alvo e causam dano à produção. Cada silo lança um por vez. Pesquisar aumenta o alcance e reduz a recarga.',
    lv: [
      ['60', '25 s'],
      ['72', '21 s'],
      ['86', '17 s'],
      ['100', '13 s'],
    ],
    val: (l) => 'alcance ' + l[0] + ' · recarga ' + l[1],
    unl: null,
  },
  r: {
    ico: '📻',
    nome: 'Radar',
    desc: 'O radar revela os setores (e as tropas) dentro do alcance, mesmo com a névoa de guerra. O nível 1 libera a construção Radar (80 de ouro); os próximos aumentam o raio.',
    lv: [['35'], ['45'], ['58'], ['72']],
    val: (l) => 'raio de visão ' + l[0],
    unl: 'Libera a construção Radar',
  },
  a: {
    ico: '📡',
    nome: 'Antiaéreo',
    desc: 'O antiaéreo derruba mísseis que chegam em setores seus ou de aliados dentro do alcance. O nível 1 libera a construção Antiaéreo (100 de ouro); os próximos aumentam o alcance e a chance de abate.',
    lv: [
      ['30', '+0%'],
      ['38', '+5%'],
      ['46', '+10%'],
      ['55', '+15%'],
    ],
    val: (l) => 'alcance ' + l[0] + ' · abate ' + l[1],
    unl: 'Libera a construção Antiaéreo',
  },
};
let resSel = null;
const resTip = (() => {
  let t = document.getElementById('rtip');
  if (!t) {
    t = document.createElement('div');
    t.id = 'rtip';
    document.body.appendChild(t);
  }
  return t;
})();
function resDetail(k, l) {
  const d = RDATA[k],
    lv = l | 0,
    cur = myTk[k] | 0,
    cost = lv > 0 ? TECH[k].cost[lv - 1] : 0;
  const st =
    lv === 0
      ? 'Nível inicial (todo país já começa com isso).'
      : lv <= cur
        ? '✔ Já pesquisado.'
        : lv === cur + 1
          ? myRp >= cost
            ? 'Disponível: você tem pontos suficientes.'
            : 'Faltam ' + Math.ceil(cost - myRp) + ' ponto(s) de pesquisa.'
          : 'Bloqueado: pesquise o nível ' + (lv - 1) + ' antes.';
  return (
    '<b>' +
    d.ico +
    ' ' +
    d.nome +
    ' · ' +
    (lv ? 'nível ' + lv : 'base') +
    '</b><br>' +
    d.val(d.lv[lv]) +
    (lv === 1 && d.unl ? ' · <i>' + d.unl + '</i>' : '') +
    '<br><span class="rst">' +
    st +
    '</span>'
  );
}
function renderRes() {
  const nU = humanNat ? nations[humanNat].secs.filter((s) => s.uni).length : 0,
    inc = Math.min(4, nU) * 0.6;
  const node = (k, l) => {
    const d = RDATA[k],
      cur = myTk[k] | 0,
      cost = l ? TECH[k].cost[l - 1] : 0;
    const cls = l === 0 || l <= cur ? 'done' : l === cur + 1 ? (myRp >= cost ? 'next ok' : 'next') : 'lock',
      sel = resSel && resSel.k === k && resSel.l === l ? ' sel' : '';
    const pct = l === cur + 1 && cost ? Math.min(100, (myRp / cost) * 100) : 0;
    return (
      '<button class="rn ' +
      cls +
      sel +
      '" data-k="' +
      k +
      '" data-l="' +
      l +
      '" style="--p:' +
      pct +
      '%"><span class="rl">' +
      (l ? 'Nv ' + l : 'Base') +
      '</span><b>' +
      d.lv[l][0] +
      (k === 'm' || k === 'a' ? '' : '') +
      '</b><span class="rc">' +
      (l === 0 || l <= cur ? '✔' : cost + ' pts') +
      '</span></button>'
    );
  };
  const line = (k, l) => '<i class="rline' + ((myTk[k] | 0) >= l ? ' on' : '') + '"></i>';
  const sel = resSel && !techBan(resSel.k) ? resSel : {k: ['m', 'r', 'a'].find((k) => !techBan(k)) || 'm', l: 0};
  $('#resbody').innerHTML =
    '<div class="rtop"><div class="rpts"><span>Pontos de pesquisa</span><b>' +
    Math.floor(myRp) +
    '</b></div><div class="rhow">' +
    (nU
      ? '🎓 ' + nU + ' universidade' + (nU > 1 ? 's' : '') + ' geram <b>+' + inc.toFixed(1) + '/s</b>' + (nU > 4 ? ' (só 4 contam)' : '')
      : '🎓 Construa <b>universidades</b> (150 de ouro, no painel do setor) para gerar pontos. Cada uma dá +0,6/s, até 4.') +
    '</div></div>' +
    '<div class="rtree"><div class="rcol0"><div class="rroot" data-tip="Os pontos vêm das universidades. Gaste-os nos três ramos abaixo, sempre do nível mais baixo para o mais alto.">🎓<br><small>Pesquisa</small></div></div><div class="rbranches">' +
    ['m', 'r', 'a']
      .filter((k) => !techBan(k))
      .map(
        (k) =>
          '<div class="rbr"><div class="rbn" data-tip="' +
          RDATA[k].desc.replace(/"/g, '&quot;') +
          '"><span>' +
          RDATA[k].ico +
          '</span><b>' +
          RDATA[k].nome +
          '</b></div><i class="rline on"></i>' +
          [0, 1, 2, 3].map((l) => (l ? line(k, l) : '') + node(k, l)).join('') +
          '</div>',
      )
      .join('') +
    '</div></div>' +
    '<div class="rdet"><div id="rdtxt">' +
    resDetail(sel.k, sel.l) +
    '</div><button id="rbuy" class="rbuy">Pesquisar</button></div>' +
    '<div class="rleg"><span class="lg d"></span>pesquisado <span class="lg n"></span>disponível <span class="lg l"></span>bloqueado — passe o mouse nos itens para ver o que cada um faz; clique para selecionar e pesquisar.</div>';
  const rb = $('#rbuy'),
    cur = myTk[sel.k] | 0,
    cost = sel.l ? TECH[sel.k].cost[sel.l - 1] : 0,
    can = sel.l === cur + 1 && myRp >= cost;
  rb.style.display = sel.l === cur + 1 ? '' : 'none';
  rb.disabled = !can;
  rb.textContent = can ? 'Pesquisar ' + RDATA[sel.k].nome + ' nível ' + sel.l + ' · ' + cost + ' pontos' : 'Faltam ' + Math.max(0, Math.ceil(cost - myRp)) + ' pontos';
  rb.onclick = () => {
    if (can) {
      send({t: 'tech', k: sel.k});
      sfx('tech');
    }
  };
  $('#resbody')
    .querySelectorAll('.rn')
    .forEach((n) => {
      const k = n.dataset.k,
        l = +n.dataset.l;
      n.onclick = () => {
        resSel = {k, l};
        renderRes();
      };
      n.onmouseenter = (e) => {
        resTip.innerHTML = resDetail(k, l);
        resTip.style.display = 'block';
      };
      n.onmousemove = (e) => {
        resTip.style.left = Math.min(innerWidth - 250, e.clientX + 14) + 'px';
        resTip.style.top = e.clientY + 16 + 'px';
      };
      n.onmouseleave = () => {
        resTip.style.display = 'none';
      };
    });
  $('#resbody')
    .querySelectorAll('[data-tip]')
    .forEach((n) => {
      n.onmouseenter = () => {
        resTip.textContent = n.dataset.tip;
        resTip.style.display = 'block';
      };
      n.onmousemove = (e) => {
        resTip.style.left = Math.min(innerWidth - 250, e.clientX + 14) + 'px';
        resTip.style.top = e.clientY + 16 + 'px';
      };
      n.onmouseleave = () => {
        resTip.style.display = 'none';
      };
    });
}
function renderPlayers() {
  if ($('#plov').style.display !== 'flex') return;
  const rows = players.slice().sort((a, b) => !!b.nat - !!a.nat || (b.nat ? nations[b.nat].cells : 0) - (a.nat ? nations[a.nat].cells : 0) || a.name.localeCompare(b.name));
  $('#plbody').innerHTML = rows.length
    ? rows
        .map((p) => {
          const n = p.nat ? nations[p.nat] : null,
            pc = n && totalLand ? ((n.cells / totalLand) * 100).toFixed(1) + '%' : '';
          return `<div class="pr ${p.id === me.id ? 'me' : ''} ${p.on === false ? 'off' : ''}" data-n="${p.nat || 0}"><i style="background:${n ? n.color : '#6b7f95'}"></i><div><b>${chEsc(p.name)}</b>${p.host ? ' ★' : ''}<small><span class="on ${p.on === false ? 'x' : ''}"></span>${p.on === false ? 'desconectado' : 'online'} · ${p.spec ? 'espectador' : n ? (n.alive && n.secs.length ? 'comanda ' + n.name : n.name + ' (eliminado)') : 'escolhendo país'}</small></div><span class="pct">${pc}</span></div>`;
        })
        .join('')
    : '<div class="muted">Sem jogadores.</div>';
  $('#plbody')
    .querySelectorAll('.pr')
    .forEach(
      (el) =>
        (el.onclick = () => {
          const id = +el.dataset.n;
          if (id && natBox[id] && nations[id].secs.length) {
            focusCore(id);
            $('#plov').style.display = 'none';
          }
        }),
    );
}
const fmtT = (l) => {
  l = Math.max(0, Math.ceil(l));
  return Math.floor(l / 60) + ':' + String(l % 60).padStart(2, '0');
};
function renderDip() {
  const el = $('#dipbody');
  if (!el || !humanNat) return;
  const me0 = humanNat,
    other = (a, b) => (a === me0 ? b : a);
  const sec = (title, arr) => `<div><h4>${title}</h4>${arr.length ? arr.join('') : '<div class="dn">Nenhum</div>'}</div>`;
  const row = (nid, txt, tag) => {
    const n = nations[nid];
    return `<div class="dr" data-n="${nid}"><i style="background:${n.color}"></i><b>${n.name}${n.pl ? ' · 👤 ' + chEsc(n.pl) : ''}</b><small>${txt}</small><button class="alt" data-m="${nid}" title="Abrir diplomacia">⚙</button></div>`;
  };
  const mine = (m) => [...m].filter(([k]) => k.split(',').map(Number).includes(me0));
  const al = [...nations[me0].allies].map((id) => row(id, '⏳ ' + fmtT((allyExp.get(akey(id, me0)) || 0) - gt)));
  const pc = mine(pacts).map(([k, e]) => {
    const [a, b] = k.split(',').map(Number);
    return row(other(a, b), '⏳ ' + fmtT(e - gt));
  });
  const tc = mine(truces)
    .filter(([k, e]) => e > gt)
    .map(([k, e]) => {
      const [a, b] = k.split(',').map(Number);
      return row(other(a, b), '⏳ ' + fmtT(e - gt));
    });
  const eo = [],
    ei = [];
  for (const [k, e] of embs) {
    const [f, t] = k.split('>').map(Number);
    if (e <= gt) continue;
    if (f === me0) eo.push(row(t, '⏳ ' + fmtT(e - gt)));
    else if (t === me0) ei.push(row(f, '⏳ ' + fmtT(e - gt)));
  }
  el.innerHTML = sec('🤝 ALIANÇAS', al) + sec('🎁 PRESENTES ATIVOS', pc) + sec('🕊 CESSAR-FOGO', tc) + sec('🚫 EMBARGOS QUE VOCÊ IMPÔS', eo) + sec('⛔ EMBARGOS CONTRA VOCÊ', ei);
  el.querySelectorAll('.dr').forEach(
    (d) =>
      (d.onclick = (e) => {
        const id = +d.dataset.n;
        if (e.target.closest('button')) {
          const b = e.target.closest('button').getBoundingClientRect();
          $('#dipov').style.display = 'none';
          showNatMenu(id, b.left, b.bottom);
          return;
        }
        if (nations[id].secs.length) {
          focusCore(id);
          $('#dipov').style.display = 'none';
        }
      }),
  );
}
const toggleDip = () => {
  const o = $('#dipov');
  if (o.style.display === 'flex') {
    o.style.display = 'none';
    return;
  }
  if (!humanNat) return;
  renderDip();
  o.style.display = 'flex';
};
$('#bdip').onclick = toggleDip;
$('#dipclose').onclick = () => {
  $('#dipov').style.display = 'none';
};
setInterval(() => {
  if ($('#dipov').style.display === 'flex') renderDip();
}, 1000);
const togglePlayers = () => {
  const o = $('#plov');
  if (o.style.display === 'flex') {
    o.style.display = 'none';
    return;
  }
  o.style.display = 'flex';
  renderPlayers();
};
$('#bplay').onclick = togglePlayers;
$('#plclose').onclick = () => {
  $('#plov').style.display = 'none';
};
$('#bres').onclick = () => {
  const o = $('#resov');
  if (o.style.display === 'flex') {
    o.style.display = 'none';
    return;
  }
  renderRes();
  o.style.display = 'flex';
};
$('#resclose').onclick = () => {
  $('#resov').style.display = 'none';
};
// só um painel por vez: abrir ajuda/pesquisa/jogadores/diplomacia/engrenagem/ações fecha os outros (evita janelas empilhadas)
{
  const OV = ['helpov', 'resov', 'plov', 'dipov', 'gearbox'];
  const ob = new MutationObserver((ms) => {
    for (const m of ms) {
      const e = m.target;
      if (e.style.display !== 'flex') continue;
      for (const id of OV)
        if (id !== e.id) {
          const o = document.getElementById(id);
          if (o && o.style.display === 'flex') {
            if (id === 'gearbox') gearShow(false);
            else o.style.display = 'none';
          }
        }
      if (e.id === 'gearbox' || e.id === 'helpov' || e.id === 'resov' || e.id === 'plov' || e.id === 'dipov') document.getElementById('actdrawer').classList.remove('on');
    }
  });
  for (const id of OV) {
    const o = document.getElementById(id);
    o && ob.observe(o, {attributes: true, attributeFilter: ['style']});
  }
  const ad = document.getElementById('actbtn');
  ad &&
    ad.addEventListener('click', () => {
      if (document.getElementById('actdrawer').classList.contains('on')) {
        for (const id of OV) {
          const o = document.getElementById(id);
          if (o && o.style.display === 'flex') {
            if (id === 'gearbox') gearShow(false);
            else o.style.display = 'none';
          }
        }
      }
    });
}

const showNews = (force) => showNewsImpl(VER, force); // novidades (news.js)
setTimeout(showNews, 900);
if (qr) {
  $('#menumsg').innerHTML = `Convite para a sala <b>${qr}</b>`;
  $('#code').value = qr;
}
{
  const Q2 = new URLSearchParams(location.search);
  if (qr && Q2.get('go') === '1') {
    const nm = (Q2.get('nm') || '').slice(0, 16);
    if (nm && !$('#pname').value) $('#pname').value = nm;
    history.replaceState(null, '', location.pathname + '?r=' + encodeURIComponent(qr));
    setTimeout(() => join(qr, Q2.get('spec') === '1'), 50);
  }
} // entrada direta vinda da lista de salas de outro PC da rede
window.__dbg = {
  get pix() {
    return {fReg, fDisp, fLand, fNat, LAND, disp, reg, FW, FH, S, W, H, pixFix};
  },
  showNews,
  get multi() {
    return multi;
  },
  GOV,
  setGO,
  goAll,
  send,
  setTerOn,
  setView,
  get viewMode() {
    return viewMode;
  },
  handle,
  markFight,
  rec,
  podium,
  replayInit,
  showNatCard,
  alertScan,
  setPaused,
  get paused() {
    return paused;
  },
  toMenu,
  boom,
  goldPop,
  showStats,
  setMapTheme,
  get hist() {
    return hist;
  },
  get nations() {
    return nations;
  },
  get regions() {
    return regions;
  },
  get cam() {
    return cam;
  },
  get phase() {
    return phase;
  },
  get humanNat() {
    return humanNat;
  },
  get marches() {
    return marches;
  },
  get selReg() {
    return selReg;
  },
  set selReg(v) {
    selReg = v;
  },
  get gold() {
    return myGold;
  },
  get players() {
    return players;
  },
};
