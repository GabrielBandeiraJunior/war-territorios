import {t as tx} from './i18n.js';
import {regAviso, regFalha} from './registro.js';
import {clk, realTxt, setVel, vel} from './vel.js';
import {climate, tempAt, foodK, depOf, BUILD_RES} from './climate.js';
import {holdPress, $, cv} from './dom.js';
import {initA11y} from './a11y.js';
import {initDica} from './dica.js';
import {initModal} from './modal.js';
import {makeWaterLayer} from './waterlayer.js';
import {cardOuro, cardRec, cardTropas, initMot, motAlvo, motDe, motLimpa, motMapa, motMsg, motSai, pedeMot} from './motivos.js';
import {sectorEco, queueCards, hudEco, ecoModal, WX_ICON, recQuote, recPlan, recTip, recLine, integTxt, integWait} from './ecoui.js';
import {BUILD, VER} from './build.js';
import {contaQ, contaSair} from './conta.js';
import {pergunta} from './dialogo.js';
import {claimsShow, saveBtnUpd, btlMsg} from './partidas.js';
import {SINFO, getSRV, getHostBase, initHost} from './host.js';
import {showNews as showNewsImpl} from './news.js';
import {AU, auCtx, SFX, sfx, sfxEspada, bindAudio} from './audio.js';
import './musica.js';
import './rolagem.js';
import {terrainGrid} from './terrain.js';
import {drawIcon, iconImg, li} from './icons.js';
import {watchEmojis, drawEmoji, arteSvg, drawArte, recIc} from './emoji.js';
import {drawInfantaria} from './arte.js';
import {EVS} from './events.js';
import {eventsUI} from './evui.js';
import {navyInit, navyLoad, navySet, navyShot, navyDraw, navyPanel, navyPicking, navyPickAt, navyHover, navySound, navyCancel, navyCfg, navyDbg} from './navyui.js';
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
    bgear: 'gear',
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

import {SCN, SCN_LIST, REAIS, VAS_REAIS, scBan} from './scenarios.js';
import {TECH, TECH_KEYS, noTech, startTech, techName, techTxt, unpackTech} from './techs.js';
import {LAND_UNITS, landName} from './landdata.js';
import {W, H, HIST_END, CONTS, genWorld, fbm, fineNations, linkOk as _linkOk, alliedRoute, seaLink, seaPath, seaPos, reach as _reach, wdx, pfOf, TER, fixPieces} from './world.js';
import {blurWin, buildChains, contour, labelPath, upWin} from './mapgeom.js';
import {cercaInfo, cercaLimpa, drawCerca} from './cerca.js';
import {divisas, divisasInfo} from './divisas.js';
import {folhaInfo, folhaLimpa, folhaPede, folhaPoe, folhaTem} from './folha.js';
import {guardaVins, vassalDica} from './vassaldica.js';
import {aliancaDica} from './aliancadica.js';
import {ligaPreset} from './preset.js';
import {initKeys, keyOf} from './keys.js';
import {initLayout, layoutEdit, layoutResetAll} from './layout.js';
import {copyText, renderPlayers, renderRes, showNews, toggleDip, togglePlayers, initPanelsui} from './panelsui.js';
import {MV, SBT, bbTipRefresh, mvReset, sbRender, sbSend, toggleHud, updMv, initBuildbar} from './buildbar.js';
import {initBuildfab} from './buildfab.js';
import {DUR, avarias, durCusto, durOf} from './obras.js';
import {alvoOn, alvoStart, alvoToca, initAlvos} from './alvos.js';
import {OBRA_EXPL, AVARIA_EXPL, LUTA_EXPL, ART_DEF} from './combate.js';
import {drawCancel, drawEnd, drawMove, drawOn, drawPan, drawStart, initDesenho} from './desenho.js';
import {initConforto, vibra, notifica} from './conforto.js';
import {initOrdens, ordensAtivo, ordensClick, ordensMarca} from './ordens.js';
import {initPerfil, perfilAmostra, perfilFim} from './perfil.js';
import {chAdd, chEsc, chOpen, chRender, chat, gearShow, qr, toggleHelp, initChatui} from './chatui.js';
import {DIPC, REL, cycleView, dipGroups, drawBuildIcons, flagAnchors, popMax, popTxt, popgrScale, rateFill, stripSprite, troopSample, viewFill} from './viewfill.js';
import {drawAlerts, drawWorld2, spec, specTick, specUpd} from './worldfx.js';
import {RF, VOTE, createRoom, csVoteCast, csVoteShow, pauseBtnUpd, refreshRooms, renderRooms, saveDrop, saveMark, semNome, toolsNaBarra, vmSync} from './salas.js';
import {
  addProp,
  anexDlg,
  applyColOv,
  avisoVassalo,
  fanProp,
  indDlg,
  cmenu,
  dropProp,
  hideMenu,
  openTrade,
  openUlt,
  peaceQuote,
  ultQuote,
  showUlt,
  propBox,
  props,
  renderProps,
  setFocusCont,
  showNatMenu,
  showPeace,
  showTrade,
  showWar,
  resumoDeal,
  tdlg,
  tickProps,
  tpbar,
  tradeBar,
  tradePick,
} from './diplomacia.js';
import {
  artMq,
  bMenuGet,
  bPopPlace,
  buildFrom,
  goldPop,
  keepClicks,
  ntfPlace,
  phoneMq,
  scBox,
  sheetMq,
  shipBtn,
  shipClick,
  terTxt,
  updHud,
  updRank,
  updRoomBar,
} from './painelsetor.js';
import {
  integList,
  integAll,
  MINE_NM,
  MINE_RES,
  SHIPIMG,
  TOUCH,
  _cc,
  build,
  buildFit,
  sendMany,
  levar,
  cdRem,
  cdTxt,
  cssRGB,
  drawShip,
  drawWaters,
  ecoModalOpen,
  ecoOn,
  eraText,
  godOn,
  lateUpd,
  loadSprites,
  mineOkC,
  perf,
  reconAll,
  recruit,
  scApplyUI,
  send,
  sendTroopsMany,
  showOverlay,
  showStats,
  techBan,
  toggleEcoModal,
  updKeys,
  verCheck,
} from './rede.js';
import {
  NTF,
  akey,
  allied,
  allyExp,
  buildSiege,
  finishSiege,
  bloco,
  friendlyC,
  lordK,
  lords,
  vassalsOf,
  isHist,
  isReal,
  linkOk,
  log,
  naps,
  ntfHold,
  ntfRender,
  pacts,
  passes,
  peaceC,
  picking,
  reach,
  recG,
  revertSiege,
  rn,
  setOwner,
  stepSieges,
  takenNats,
  tkR,
  toast,
  truces,
  wars,
} from './estado.js';
import {
  _flagU,
  alertC,
  alertScan,
  fightAt,
  flagImg,
  flagURL,
  loadHF,
  markFight,
  natCard,
  podium,
  rec,
  recFlip,
  recReset,
  renameNat,
  replayInit,
  replayPara,
  rpl,
  rplFrame,
  rplSeek,
  scars,
  showNatCard,
  stepFx2,
  themedCursor,
  underAtk,
} from './extras.js';
import {
  buildNat,
  clampCam,
  copyIdx,
  copyIdy,
  ctx,
  dirtyNat,
  focusCore,
  mapC,
  markNat,
  mctx,
  measureCached,
  minK,
  provLines,
  relC,
  relUpdate,
  selAll,
  terPat,
  terPatterns,
  txtSpr,
  visible,
} from './camera.js';
import {GL_F1, GL_F2, GL_VS, glHlAdd, glPackRect, glTexMk, grayCss, hiDirty, hiPaint, hiWant, regPaths} from './mapagpu.js';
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
    g.strokeStyle = 'rgba(11,15,10,.9)';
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
// artilharia: a granada voa em arco do setor que atira até o alvo e levanta fumaça rápida onde cai
const tiros = [],
  TIRO_MS = 650;
function impacto(r) {
  noMapa.impactos++;
  spark(r.cx, r.cy, '#ffb03a', 14, 2.8, 0.7);
  fxSpr(r.cx, r.cy, 3, 4, 0.3, 0, 0, 2);
  fxSpr(r.cx, r.cy, 0, 3.6, 0.55, 0, 0, 3);
  // fumaça cinza, visível sobre qualquer cor do mapa (o tipo 1 só escurece e quase some)
  for (let i = 0; i < 5; i++)
    fxSpr(r.cx + Math.random() * 3 - 1.5, r.cy + Math.random() * 2 - 1, 1, 3.4, 0.8 + Math.random() * 0.6, Math.random() - 0.5, -0.7 - Math.random() * 0.5, 3);
}
function tirosDraw(k, now) {
  for (let i = tiros.length - 1; i >= 0; i--) {
    const s = tiros[i],
      a = regions[s.f],
      b = regions[s.to],
      f = (now - s.t0) / TIRO_MS;
    if (!a || !b || f >= 1) {
      tiros.splice(i, 1);
      if (b && visible(b)) impacto(b);
      continue;
    }
    const ax = a.cx * k + cam.x,
      ay = a.cy * k + cam.y,
      dx = wdx(a.cx, b.cx) * k,
      dy = (b.cy - a.cy) * k,
      alt = Math.min(70, Math.hypot(dx, dy) * 0.35) + 12,
      x = ax + dx * f,
      y = ay + dy * f - alt * 4 * f * (1 - f),
      ang = Math.atan2(dy - alt * 4 * (1 - 2 * f), dx);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(1.4, 1.4);
    ctx.strokeStyle = 'rgba(255,200,90,.6)'; // rastro
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(-6, 0);
    ctx.stroke();
    ctx.beginPath(); // granada: corpo de latão com ogiva
    ctx.moveTo(-6, -3.5);
    ctx.lineTo(2, -3.5);
    ctx.quadraticCurveTo(7, -3, 9, 0);
    ctx.quadraticCurveTo(7, 3, 2, 3.5);
    ctx.lineTo(-6, 3.5);
    ctx.closePath();
    ctx.fillStyle = '#d9a640';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#1d1a12';
    ctx.stroke();
    ctx.restore();
  }
}
// disparo automático: depois do clique, a bateria repete a cada recarga até mandar parar ou o alvo deixar de valer
const autoTiro = new Map(); // setor alvo -> hora do último pedido
function tiroAuto(id) {
  if (autoTiro.delete(id)) return;
  autoTiro.set(id, performance.now());
  send({t: 'bomb', r: id});
}
setInterval(() => {
  for (const [id, t] of autoTiro) {
    const r = regions[id],
      semFerro = ecoOn() && ECOS && ECOS.f && ECOS.f[1] < LAND_UNITS.ammo;
    if (phase !== 'play' || !humanNat || !r || bloco(r.nat, humanNat) || peaceC(r.nat, humanNat) || cdRem('g', r) === Infinity || semFerro) {
      autoTiro.delete(id);
      if (inspectReg === r) updSector();
    } else if (cdRem('g', r) <= 0 && performance.now() - t > 1500) {
      autoTiro.set(id, performance.now());
      send({t: 'bomb', r: id});
    }
  }
}, 400);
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const COST = {rail: 40, fort: 90, port: 70, silo: 120, aa: 100, radar: 80, air: 110, fab: 130, uni: 150},
  AIR = {R: 55, cost: {b: 60, s: 25}, max: 6},
  MISS = {cost: 40, max: 4}, // o alcance depende da pesquisa: tkR(humanNat, 'm')
  missiles = [],
  RECRUIT = {n: 10, gold: 3, opts: [10, 50, 100, 500, 1000, 2000]},
  SZ = 30,
  recN0 = (r) => Math.max(2, Math.round(RECRUIT.n * Math.min(1.5, Math.max(0.2, r.pf))));
let recSel = 0,
  bCat = null; // categoria de construção aberta (lista flutuante acima do botão)
try {
  recSel = +localStorage.getItem('war_recn') || 0;
  if (!RECRUIT.opts.includes(recSel)) recSel = 0;
} catch (err) {
  regAviso('guardar war_recn', err);
}
// custo real de recrutar neste setor (economia avançada: reserva, civis, ocupação e comida escassa)
const recQ = (r, w) => (ecoOn() && ECOS && r.eres !== undefined ? recQuote(r, w, recG(), ECOS.sc) : null),
  // o que o botão Recrutar vai entregar: total de tropas (reservistas + civis) e preço, somando os setores selecionados
  recGet = (r) => {
    const S = selAll(),
      L = (S.length > 1 ? S : [r]).filter((x) => !x.rebel),
      want = (x) => recSel || recN0(x),
      gold = Math.floor(myGold);
    if (ecoOn() && ECOS && L.every((x) => x.eres !== undefined)) return recPlan(L, want, recG(), ECOS.sc, gold, ECOS.f ? ECOS.f[0] : 0);
    const w = L.reduce((a, x) => a + want(x), 0),
      av = Math.floor(gold / recG()),
      f = w > av ? av / w : 1,
      n = L.length > 1 ? L.reduce((a, x) => a + Math.floor(want(x) * f), 0) : Math.min(w, av);
    return {w, n, fr: n, fc: 0, cost: n * recG(), why: n < w ? 'falta ouro' : ''};
  };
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
  // PC muito fraco: desenha com 65% da resolução, 15 quadros por segundo e atualiza painéis e mapa bem menos
  minimo: {S: 2, dpr: 1, esc: 0.65, fps: 15, calmo: 6, rr: 900, parado: 1200, minZ: 2.2, rel: false, fx: 0, idle: true},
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
} catch (err) {
  regAviso('guardar war_bat', err);
} // economia de bateria: 30 fps e sem efeitos pesados
let gfx = 'alto',
  gfxAuto = true,
  waves = true;
try {
  waves = localStorage.getItem('war_waves') !== '0';
} catch (err) {
  regAviso('guardar war_waves', err);
}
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
const leve = () => gfx === 'baixo' || gfx === 'minimo';
const GO_MIN = new Set(['prov', 'labels', 'flags', 'alerts']); // o que o Mínimo mantém ligado
function goRecalc() {
  const li = GLV[gfx] ?? 2;
  for (const [k, , , d] of GOL) {
    const o = GOO[k];
    GOV[k] = typeof o === 'boolean' ? o : gfx === 'minimo' ? GO_MIN.has(k) : !!d[li];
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
  } catch (err) {
    regAviso('guardar war_gopt', err);
  }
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
document.body.classList.toggle('lowfx', leve());
document.body.classList.toggle('minfx', gfx === 'minimo');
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
const noMapa = {nomes: new Set(), band: new Set(), num: new Set(), marcha: new Set(), impactos: 0}; // países com nome, bandeira e número de tropas desenhados no último quadro (testes)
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
// ruído e ondas do oceano: só dependem do tamanho do mapa, então são calculados uma vez (trocar de tema refaz só as cores; antes travava ~0,5 s)
let ondC = null;
function ondas() {
  if (ondC && ondC.W === W && ondC.H === H) return ondC;
  const OW = W * 2,
    OH = H * 2,
    N = new Float32Array(OW * OH),
    O = new Float32Array(OW * OH);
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
  for (let oy = 0; oy < OH; oy++)
    for (let ox = 0; ox < OW; ox++) {
      const x = ox / 2,
        y = oy / 2,
        n = pn(x, y) - 0.5;
      N[oy * OW + ox] = n;
      O[oy * OW + ox] = Math.sin(x * KX + y * KY + n * 14) * 0.5 + 0.5;
    }
  return (ondC = {W, H, N, O});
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
  const ond = waves ? ondas() : null;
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
        k = ond ? (ond.N[oy * OW + ox] * 12 + ond.O[oy * OW + ox] * 2.2) * (light ? 0.6 : 1) : 0;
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
  vd = 0,
  vc = -1; // célula que decidiu o voto quando ele veio de longe (-1: das vizinhas)
// pixels finos que dependem de uma célula afastada (muitos na Antártica): célula -> pixels. Quando a célula troca de dono, eles são repintados junto
const pixLonge = new Map();
const pixFix = new Map(); // pixel fino -> setor, onde o voto cairia no pedaço do outro lado da água (setores partidos, ver fixPieces)
function votePix(u, v) {
  vc = -1;
  if (pixFix.size) {
    const s = pixFix.get(v * FW + u);
    if (s !== undefined) {
      vr = s;
      vc = regions[s].cells[0];
      vd = disp[vc];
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
          vc = cc;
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
  pixLonge.clear();
  const H2 = Math.ceil(S / 2);
  const longe = (p, c) => {
    const u = p % FW,
      v = (p / FW) | 0,
      x = (c % W) * S,
      y = ((c / W) | 0) * S;
    if (u >= x - H2 && u < x + S + H2 && v >= y - H2 && v < y + S + H2) return; // já entra na repintura normal da célula
    const L = pixLonge.get(c);
    if (L) L.push(p);
    else pixLonge.set(c, [p]);
  };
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
        if (vc >= 0) longe(p, vc);
      }
    }
  for (const [p, s] of fixPieces(fReg, FW, regions)) {
    pixFix.set(p, s);
    fReg[p] = s;
    fDisp[p] = disp[regions[s].cells[0]];
    longe(p, regions[s].cells[0]);
  }
  // caixa de cada setor no raster fino: o desenho passa da caixa das células
  for (const r of regions) r.fb = null;
  for (let v = 0, p = 0; v < FH; v++)
    for (let u = 0; u < FW; u++, p++) {
      if (fReg[p] < 0) continue;
      const r = regions[fReg[p]],
        b = r.fb || (r.fb = [u, v, u, v]);
      if (u < b[0]) b[0] = u;
      if (u > b[2]) b[2] = u;
      if (v > b[3]) b[3] = v;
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
  if (!document.hidden) {
    folhaLimpa();
    cercaLimpa();
  }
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
      m = Math.ceil(S / 2), // o voto alcança meia célula para cada lado
      u0 = x * S - m,
      v0 = y * S - m,
      u1 = x * S + S - 1 + m,
      v1 = y * S + S - 1 + m;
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
    const L = pixLonge.get(c);
    if (L) {
      let a0 = FW,
        b0 = FH,
        a1 = -1,
        b1 = -1;
      for (const p of L) {
        const u = p % FW,
          v = (p / FW) | 0;
        votePix(u, v);
        fDisp[p] = vd;
        if (u < a0) a0 = u;
        if (u > a1) a1 = u;
        if (v < b0) b0 = v;
        if (v > b1) b1 = v;
        if (hiOk || hiRow >= 0) hiDirty.add(((v / S) | 0) * W + ((u / S) | 0));
      }
      glCell(a0 - 1, b0 - 1, a1 + 1, b1 + 1);
      paintPix(a0 - 2, b0 - 2, a1 + 2, b1 + 2);
    }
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
        if (++n >= 60 || performance.now() - t0 > 8) break; // antes: 6 células por quadro (setor de centenas de células levava segundos)
      }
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
} catch (err) {
  regAviso('guardar war_lite', err);
} // modo leve automático: reduz a resolução quando nem o gráfico Baixo roda bem
function resize() {
  cw = innerWidth;
  ch = innerHeight;
  dpr = (GOV.hires ? Math.max(1, Math.min(GFX[gfx].dpr, devicePixelRatio || 1, GFX[gfx].px ? Math.sqrt(GFX[gfx].px / (cw * ch)) : 9)) : 1) * lite * (GFX[gfx].esc || 1); // Médio: até 2x (celular fica nítido), mas limitado a ~3,6 milhões de pixels para telas grandes não pesarem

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
    g.fillStyle = '#1d211b';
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
    g.strokeStyle = '#0b0f0a';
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
// laço da tela: o próximo quadro é sempre pedido, mesmo se este falhar (antes, um erro no desenho congelava o jogo até recarregar)
function draw(now) {
  try {
    pinta(now);
  } catch (err) {
    ctx.reset?.(); // solta recortes e estados que ficaram abertos no meio do desenho
    regFalha('desenho', err);
  }
  requestAnimationFrame(draw);
}
function pinta(now) {
  if (document.hidden) {
    return;
  }
  // no Mínimo, sem ninguém mexendo, desenha menos vezes: sobra processador para o clique responder
  const topo = GFX[gfx].calmo && now - inputT > 600 ? GFX[gfx].calmo : GFX[gfx].fps,
    lim = phase === 'menu' ? 30 : BAT ? Math.min(30, topo || 30) : topo;
  if (lim && now - lastDrawT < 1000 / lim - 3) {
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
      (viewMode === 'dip' ? [...wars, ...lords].join() + nations[humanNat]?.allies.size : '') + // guerra, vassalo ou aliança nova repinta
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
    if (!busy && sg === lastSig && now - lastFull < (GFX[gfx].parado || 450)) {
      frame(now);
      return;
    }
    lastSig = sg;
    lastFull = now;
  }
  drawMini(now);
  // células que trocaram de dono: drena a fila a cada quadro (antes só dentro do renderMap, que roda a cada 90-300 ms com 10 ms de orçamento,
  // e um setor grande conquistado ficava com um pedaço na cor antiga por segundos); ao esvaziar, força um renderMap para mostrar
  if (!glOn && style === 'pixels' && pixDirty.size && fineC) {
    pixUpdate();
    if (!pixDirty.size) lastRender = 0;
  }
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
    if (!snap || (mapDirty && t - lastRender > GFX[gfx].rr) || (moving && (style === 'pixels' || t - camT > 140) && t - lastRender > GFX[gfx].rr * 0.7) || dirtyNat.size > 40)
      renderMap();
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const gr = ctx.createRadialGradient(cw / 2, ch / 2, 0, cw / 2, ch / 2, Math.max(cw, ch) * 0.7);
  if (mapTheme === 'atlas') {
    gr.addColorStop(0, '#c6d3cc');
    gr.addColorStop(1, '#a9bcb7');
  } else if (mapTheme === 'terreno') {
    gr.addColorStop(0, '#d0d4ca');
    gr.addColorStop(1, '#a5c3d8');
  } else {
    gr.addColorStop(0, light ? '#bee0f2' : '#272b25');
    gr.addColorStop(1, light ? '#96c2e4' : '#0b0f0a');
  }
  // no Mínimo o fundo é uma cor só: degradê na tela inteira custa caro sem placa de vídeo
  ctx.fillStyle = gfx === 'minimo' ? (mapTheme === 'atlas' || mapTheme === 'terreno' ? '#b9cbc9' : light ? '#abd3ec' : '#181c16') : gr;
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
        try {
          drawWorld(now);
        } catch (err) {
          // o resto do quadro (relógio, painéis) continua
          ctx.reset?.();
          regFalha('desenho do mapa', err);
        }
      }
    cam.x = cx0;
    cam.y = cy0;
    hlRec = false;
    glHlCur = glHl;
  }
  frame(now);
}
function stripeUpdate(now) {
  if (now - (stripeUpdate.t || 0) < 350 || !fImg) return;
  stripeUpdate.t = now;
  for (const r of regions) {
    const want = !!(GOV.stripes && r.siege && !r.siege.conq && r.att > 0 && r.siege.idx > 0 && r.siege.idx < r.siege.order.length);
    if (want !== !!r.stripe) {
      r.stripe = want;
      if (hiOk)
        for (const c of r.cells) {
          hiDirty.add(c);
          for (const p of pixLonge.get(c) || []) hiDirty.add(((((p / FW) | 0) / S) | 0) * W + (((p % FW) / S) | 0));
        }
      const b = r.fb || [r.box[0] * S, r.box[1] * S, r.box[2] * S + S, r.box[3] * S + S];
      paintPix(b[0] - 2, b[1] - 2, b[2] + 2, b[3] + 2);
      mapDirty = true;
    }
  }
}
let terOn = false;
try {
  terOn = localStorage.getItem('war_ter') === '1';
} catch (err) {
  regAviso('guardar war_ter', err);
}
function setTerOn(v) {
  terOn = !!v;
  try {
    localStorage.setItem('war_ter', terOn ? '1' : '0');
  } catch (err) {
    regAviso('guardar war_ter', err);
  }
  document.querySelectorAll('#terlay button').forEach((b) => b.classList.toggle('on', (b.dataset.tl === '1') === terOn));
  mapDirty = true;
}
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
let FL = null; // bandeiras reais (arquivo à parte, carregado depois do jogo para não atrasar a abertura)
import('./flags.js')
  .then((m) => {
    FL = m;
    _flagU.clear();
    try {
      updRank();
      updHud();
    } catch (err) {
      regFalha('ranking ao carregar bandeiras', err);
    }
  })
  .catch(() => {});
natCard.id = 'natcard';
natCard.className = 'panel';
document.body.appendChild(natCard);
let ncN = 0,
  ncT = 0;
function hideNatCard() {
  clearTimeout(ncT);
  ncN = 0;
  natCard.style.display = 'none';
}
// pódio animado na tela final
let endWin = [];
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
    dip: 'Diplomático: aliados e inimigos',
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
  ['farm', '🏡', 'Fazenda'],
  ['mfe', '⛏', 'Mina de ferro'],
  ['mca', '⛏', 'Mina de carvão'],
  ['poc', '🛢', 'Poço de petróleo'],
  ['ser', '🪵', 'Serraria'],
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
        return `<span class="tli"><span><b>${t.n}</b><small>${ef}</small></span><i style="background:rgb(${TERC[i].join(',')})"></i></span>`;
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
    return (
      '<span class="tlh"><b>Recursos do setor</b> <small>⛏/🌾 = mina(poço)/fazenda</small></span>' +
      [
        ['Terra boa para comida', 'rgb(60,200,90)'],
        ['Ferro', 'rgb(190,195,205)'],
        ['Carvão', 'rgb(150,100,60)'],
        ['Ferro e carvão', 'rgb(90,150,255)'],
        ['Petróleo', 'rgb(255,170,30)'],
      ]
        .map(([n, c]) => `<span class="tli"><b>${n}</b><i style="background:${c}"></i></span>`)
        .join('')
    );
  if (viewMode === 'popgr')
    return '<span class="tlh" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span>população caindo</span><span class="grad"></span><span>crescendo mais</span><span class="muted">· % ao minuto: as estações, o clima, eventos e a guerra mudam o ritmo. Cor forte = melhor lugar para recrutar mais tropas.</span></span>';
  if (viewMode === 'pop')
    return '<span class="tlh" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span>poucos habitantes</span><span class="grad" style="background:linear-gradient(90deg,rgba(255,150,30,.1),rgba(255,150,30,.9))"></span><span>muito populoso</span><span class="muted">· população atual de cada setor (a cor não depende do crescimento)</span></span>';
  if (viewMode === 'dip' && humanNat)
    return (
      '<span class="tlh"><b>🤝 Diplomático</b></span>' +
      Object.values(REL)
        .map(([c, n]) => `<span class="tli"><i style="background:rgb(${c.join(',')})"></i><b>${n}</b></span>`)
        .join('')
    );
  if (viewMode === 'dip') {
    const st = dipGroups(),
      nm = (L) =>
        L.slice(0, 4)
          .map((n) => n.name)
          .join(' + ') + (L.length > 4 ? ' +' + (L.length - 4) : '');
    return (
      '<span class="tlh"><b>🤝 Diplomático:</b> países aliados têm a mesma cor; sem aliança, o setor fica escuro</span>' +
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
  document.querySelectorAll('#vmodes button[data-vm]').forEach((b) => b.classList.toggle('on', b.dataset.vm === viewMode));
  $('#bvm').innerHTML = li({normal: 'map', terrain: 'mountain', build: 'build', troops: 'chart', war: 'chart', dip: 'users', popgr: 'chart', pop: 'users'}[viewMode], 18);
  $('#bvm').title = 'Tipo de mapa: ' + VNM[viewMode] + ' (M)';
  updLegend();
  mapDirty = true;
}

// tropa do setor: capacete com fuzil e o número numa plaquinha embaixo (a borda diz de quem é); t = tamanho
function desenhaTropa(g, x, y, t, txt, fundo, borda, cor, grossa) {
  g.font = `700 ${t * 1.05}px system-ui`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const ph = t * 1.05,
    pw = Math.max(t * 1.45, Math.ceil(measureCached(g.font, txt)) + 6),
    py = y + t * 0.55;
  drawInfantaria(g, x, y - t * 0.45, t * 2.7);
  g.beginPath();
  g.roundRect(x - pw / 2, py - ph / 2, pw, ph, ph * 0.3);
  g.fillStyle = fundo;
  g.fill();
  g.lineWidth = grossa ? 2 : 1.4;
  g.strokeStyle = borda;
  g.stroke();
  g.fillStyle = cor;
  g.fillText(txt, x, py + 0.5);
}
// a mesma tropa, pronta na folha: parada no tamanho exato; durante o zoom, em poucos tamanhos (de 2 em 2 px) esticados
const TAM_TROPA = [6, 8, 10, 12, 14, 7, 9, 11, 13, 5];
function poeTropa(x, y, t, txt, fundo, borda, cor, grossa, now) {
  const parado = now - camT > 200,
    base = 't|' + txt + '|' + fundo + '|' + borda + '|' + cor + '|' + (grossa ? 1 : 0) + '|';
  let z = parado ? Math.round(t) : Math.ceil(t / 2) * 2;
  const z0 = z;
  let e = folhaPede(
    base + z,
    () => {
      ctx.font = `700 ${z0 * 1.05}px system-ui`;
      const w = Math.ceil(Math.max(z0 * 2.7, measureCached(ctx.font, txt) + 7)) + 6,
        h = Math.ceil(z0 * 4.4) + 6;
      return {w, h, des: (g) => desenhaTropa(g, w / 2, h / 2, z0, txt, fundo, borda, cor, grossa)};
    },
    dpr,
    now,
  );
  if (!e)
    for (const q of TAM_TROPA)
      if ((e = folhaTem(base + q))) {
        z = q;
        break;
      }
  if (!e) return desenhaTropa(ctx, x, y, t, txt, fundo, borda, cor, grossa);
  if (parado && z === z0) return folhaPoe(ctx, e, Math.round(x - e.w / 2), Math.round(y - e.h / 2)); // em pixel inteiro: nítido
  const f = t / z;
  folhaPoe(ctx, e, x - (e.w * f) / 2, y - (e.h * f) / 2, f);
}
// pano da bandeira com sombra e borda (canto em x, y)
function desenhaPano(g, img, x, y, w, h) {
  g.save();
  g.shadowColor = 'rgba(0,0,0,.6)';
  g.shadowBlur = 5;
  g.drawImage(img, x, y, w, h);
  g.shadowBlur = 0;
  g.strokeStyle = 'rgba(255,255,255,.7)';
  g.lineWidth = 1;
  g.strokeRect(x, y, w, h);
  g.restore();
}
function poePano(id, img, x, y, w, h, now) {
  const W1 = Math.ceil(w / 4) * 4,
    H1 = W1 * 0.66,
    m = 8, // espaço para a sombra
    e = folhaPede('b|' + id + '|' + img.src.length + '|' + W1, () => ({w: W1 + 2 * m, h: Math.ceil(H1) + 2 * m, des: (g) => desenhaPano(g, img, m, m, W1, H1)}), dpr, now),
    f = w / W1;
  if (e) folhaPoe(ctx, e, x - m * f, y - m * f, f);
  else desenhaPano(ctx, img, x, y, w, h);
}
function drawWorld(now) {
  const atl = mapTheme === 'atlas' || mapTheme === 'terreno',
    CF = atl ? 'rgba(242,232,206,.93)' : 'rgba(11,15,10,.82)',
    CF2 = atl ? 'rgba(242,232,206,.95)' : 'rgba(11,15,10,.88)',
    CT = atl ? '#3a2a1e' : '#fff'; // desenha uma cópia do mundo (cam.x já deslocado para a cópia)
  // visões que cobrem a cor dos países: precisam de contorno e nome de cada um
  const coberta = (viewMode === 'dip' || viewMode === 'popgr' || viewMode === 'pop' || viewMode === 'clim' || viewMode === 'rec') && (phase === 'play' || phase === 'over');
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
    if (tradePick && tradePick.prev) {
      // mapa do acordo: os setores já pintados com a cor do novo dono
      for (const id of tradePick.give) hl(regions[id], nations[tradePick.outro].color, '#ff5a5a', 2.5);
      for (const id of tradePick.get) hl(regions[id], nations[humanNat].color, '#4dff8a', 2.5);
    } else if (tradePick && tradePick.prev === undefined) {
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
    for (const i of MV.alv) hl(regions[i], `rgba(255,60,60,${0.22 + 0.16 * pulse})`, '#ff5a3c', 4);
    if (selReg) {
      hl(selReg, 'rgba(255,255,255,.2)', '#fff', 4);
      if (alvoOn()) {
        // os alvos já aparecem marcados: sem o realce de alcance por cima
      } else if (selReg.nat !== humanNat) {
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
  if (coberta) {
    const st = viewMode === 'dip' ? dipGroups() : viewMode === 'pop' ? {max: popMax()} : {sc: popgrScale()};
    for (const r of regions) {
      if (!visible(r) || r.armies < 0) continue;
      hl(r, '#0b0f16'); // fundo escuro: as cores dos países não se misturam com as da legenda
      const fc = viewFill(r, st);
      if (fc) hl(r, fc);
    }
  }
  // rios e lagos reais (camada só visual; as divisas dos setores não mudam)
  if (phase === 'play' || phase === 'over' || phase === 'select') drawWaters();
  if (coberta) {
    const fino = style === 'pixels' && fReg,
      linhas = divisas({grid: fino ? fReg : reg, w: fino ? FW : W, h: fino ? FH : H, escala: fino ? S : 1, regions, nations, NN, now, cam, cw, ch});
    ctx.lineJoin = 'bevel';
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = px * 3.2;
    for (const l of linhas) ctx.stroke(l);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = px * 1.4;
    for (const l of linhas) ctx.stroke(l);
    ctx.lineJoin = ctx.lineCap = 'round';
  }
  // textos / marcadores em tela
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // em guerra, no Mundo atual: arame farpado nas divisas de terra com o inimigo
  if ((phase === 'play' || phase === 'over') && !cfg.sc && humanNat && !picking())
    drawCerca(ctx, {
      now,
      grid: style === 'pixels' && fReg ? fReg : reg,
      w: style === 'pixels' && fReg ? FW : W,
      h: style === 'pixels' && fReg ? FH : H,
      escala: style === 'pixels' && fReg ? S : 1,
      regions,
      eu: humanNat,
      guerra: (n) => wars.has(akey(humanNat, n)),
      cam,
      cw,
      ch,
    });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const k = cam.k;
  const numeros = [], // desenhados no fim do quadro
    placas = [], // tropas em marcha, depois dos números
    marcas = []; // [x, y, meia largura, meia altura] de números, bandeiras e ícones: os nomes desviam deles
  if (phase !== 'select' || true) {
    // marchas
    // no mapa de recursos não aparecem tropas
    noMapa.marcha.clear();
    for (const m of viewMode === 'rec' ? [] : marches) {
      if (focusNat && m.nat !== focusNat && regions[m.to].nat !== focusNat) continue; // país em foco: só as tropas dele e as que vão contra ele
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
        const fim = m.sd !== undefined && m.sd !== m.to && !(m.rest && m.rest.includes(m.sd)) ? regions[m.sd] : null; // ainda vai embarcar num porto
        if ((m.rest || fim) && m.nat === humanNat) {
          // marcha por etapas: pontilhado dos setores que ainda faltam, até o destino (com um anel nele)
          let X = bx,
            Y = by,
            o = b;
          ctx.beginPath();
          ctx.moveTo(X, Y);
          for (const i of m.rest || []) {
            const q = regions[i];
            X += wdx(o.cx, q.cx) * k;
            Y = q.cy * k + cam.y;
            ctx.lineTo(X, Y);
            o = q;
          }
          if (fim) {
            // trecho pela água, do porto até o destino
            const s2 = seaPath(regions, o, fim);
            if (s2) {
              const so = Math.round((o.cx - s2.p[0]) / W) * W - o.cx;
              for (let i = 0; i < s2.p.length; i += 2) ctx.lineTo(X + (s2.p[i] + so) * k, s2.p[i + 1] * k + cam.y);
            }
            X += wdx(o.cx, fim.cx) * k;
            Y = fim.cy * k + cam.y;
            ctx.lineTo(X, Y);
          }
          ctx.strokeStyle = 'rgba(255,216,74,.75)';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([6, 5]);
          ctx.lineDashOffset = -now / 45;
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.lineDashOffset = 0;
          ctx.beginPath();
          ctx.arc(X, Y, 16, 0, 7);
          ctx.stroke();
        }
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
        const placa = rr >= 6; // de muito longe, só a bandeira
        if (!sp || !placa) marchaBandeira(m.nat, x, y, rr, mine); // no mar o navio já marca a posição
        if (para) {
          ctx.save();
          ctx.shadowColor = 'rgba(255,255,255,.9)';
          ctx.shadowBlur = 10;
          drawIcon(ctx, 'para', x, y - rr - 14, Math.max(48, rr * 4.4), ang);
          ctx.restore();
          ctx.fillStyle = '#fff';
          drawEmoji(ctx, '🪂', x + rr + 10, y - rr - 2, Math.max(14, rr * 1.5));
        } // paraquedistas: avião de transporte bem visível acima da tropa
        if (placa) placas.push(() => marchaPlaca(m, x, y + (para ? rr + 17 : sp ? -Math.max(16, rr * 1.4) - 6 : -rr - 16), rr, mine)); // por cima de tudo no mapa
      }
    }
    tirosDraw(k, now);
    navyDraw(ctx, {k, cam, now, cw, ch, hoverReg});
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
        ctx.beginPath();
        ctx.rect(0, cam.y, cw, H * k); // o alcance não passa do polo: corta na borda desta cópia do mundo
        ctx.clip();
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
          const ty = Math.max(cam.y + 12, cy0 - R0 * k - 4);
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
        f = ((tnow - q.t0) / 1000 / q.dur) * vel();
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
      const rw = Math.max(1.5, Math.min(4, k * 0.22)); // discreto: fino e translúcido para não poluir o mapa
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
      ctx.strokeStyle = 'rgba(20,14,10,.32)';
      ctx.lineWidth = rw;
      ctx.stroke();
      ctx.setLineDash([rw * 0.5, rw * 0.9]);
      ctx.strokeStyle = 'rgba(225,210,180,.3)';
      ctx.lineWidth = rw * 0.5;
      ctx.stroke();
      ctx.restore();
    }
    noMapa.band.clear();
    noMapa.num.clear();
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
      const outro = focusNat && r.nat !== focusNat; // país em foco: sem bandeira nem estrela dos outros
      let star = !outro && GOV.stars && r.cap && k >= 1.5 ? Math.max(10, Math.min(20, k * 1.7)) : 0; // tamanho da estrela da capital (0 = não desenha)
      if (!outro && GOV.flags && anch.has(r.id) && k >= 3.5 && nations[r.nat] && !nations[r.nat].neutral && viewMode !== 'dip') {
        const fi = capFlag(r.nat);
        if (fi && fi.complete && fi.naturalWidth) {
          // o pé do mastro fica preso no centro do setor em qualquer zoom; o pano sobe o bastante para o número de tropas não cobri-lo
          const fw = Math.max(22, Math.min(46, k * 3.4)),
            fh = fw * 0.66,
            pe = r.cy * k + cam.y,
            x = r.cx * k + cam.x + fw / 2,
            y = pe - Math.min(14, k * Math.sqrt(r.cells.length) * 0.32) - fh * 0.5 - 2;
          if (!flagR.some((o) => Math.abs(o[0] - x) < (o[2] + fw) / 2 + 2 && Math.abs(o[1] - y) < (o[3] + fh) / 2 + 2)) {
            flagR.push([x, y, fw, fh]);
            marcas.push([x, y, fw / 2, fh / 2]);
            noMapa.band.add(r.nat);
            ctx.save();
            ctx.strokeStyle = '#e8e2d0';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x - fw / 2, pe);
            ctx.lineTo(x - fw / 2, y - fh * 0.5);
            ctx.stroke();
            ctx.restore();
            poePano(r.nat, fi, x - fw / 2, y - fh * 0.5, fw, fh, now);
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
      if (outro) continue; // país em foco: sem tropas nem construções dos outros
      if (r.armies < 0) continue;
      if (viewMode === 'build') {
        drawBuildIcons(r, k, CF);
        continue;
      }
      if (viewMode === 'terrain' || viewMode === 'dip') continue; // visão de terrenos: sem números, para ver o mapa limpo
      if (viewMode === 'rec') {
        // só as minas (poços) e fazendas, sem tropas
        const ks = BLD.filter((b) => (b[0] === 'mine' || b[0] === 'farm') && r[b[0]]),
          isz = Math.max(13, Math.min(20, k * Math.sqrt(r.cells.length) * 0.32));
        if (ks.length && k * Math.sqrt(r.cells.length) >= 14) {
          const o = stripSprite([], ks, isz, outF(r)),
            sk = isz / o.S;
          ctx.drawImage(o.c, r.cx * k + cam.x - (o.n * isz) / 2 - o.P * sk, r.cy * k + cam.y - isz / 2 - o.P * sk, (o.n * o.S + 2 * o.P) * sk, (o.S + 2 * o.P) * sk);
        }
        continue;
      }
      const rr = Math.min(14, k * Math.sqrt(r.cells.length) * 0.32);
      if (rr < (leve() ? 8 : 6) || ((gfx === 'alto' || gfx === 'ultra') && k < fitK * 1.3)) continue; // no Alto, com a visão mais ampla (zoom mínimo) as quantidades de tropas somem e voltam com um pouco mais de zoom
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
      noMapa.num.add(r.nat);
      const icones = temIcones(r, rr);
      {
        const x = r.cx * k + cam.x,
          y = r.cy * k + cam.y;
        marcas.push([x, y, rr + 1, rr + 1]);
        if (icones || r.tk || r.art) marcas.push([x, y + rr + 7, 22, 9 + (icones && (r.tk || r.art) ? 16 : 0)]);
      }
      numeros.push(() => {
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
              ctx.fillStyle = 'rgba(11,15,10,.85)';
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
              ctx.fillStyle = 'rgba(11,15,10,.85)';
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
                drawEmoji(ctx, ic, X, Y - r2 - 4, r2 * 0.9, CT);
              }
            }
            return;
          }
        }
        const hot = r.nat === humanNat || r === selReg || multi.has(r.id) || fightAt.has(r.id),
          rb = hot ? rr : rr * 0.8;
        ctx.globalAlpha = hot ? 1 : 0.8;
        poeTropa(x, y, rb, String(Math.floor(r.armies)), CF, outF(r) ? '#a9aca4' : r.nat === humanNat ? (atl ? '#b8860b' : '#ffd84a') : nations[r.nat].color, CT, hot, now);
        if ((r.tk || r.art) && rr >= 7) {
          const s = Math.max(19, rr * 1.2),
            un = ['tk', 'art'].filter((k) => r[k]);
          ctx.font = `700 ${Math.max(9, rr * 0.65)}px system-ui`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(0,0,0,.75)';
          ctx.fillStyle = '#fff';
          const larg = un.map((k) => s + ctx.measureText(String(r[k])).width + 4),
            yy = y + rb + s / 2 + 1 + (icones ? Math.max(rr * 0.95, 13) + 5 : 0), // abaixo da fileira de construções
            tot = larg.reduce((a, b) => a + b, 0);
          let xx = x - tot / 2;
          // fundo escuro para o ícone aparecer sobre qualquer país
          ctx.fillStyle = 'rgba(20,23,15,.85)';
          ctx.beginPath();
          ctx.roundRect(xx - 4, yy - s / 2, tot + 6, s, 4);
          ctx.fill();
          ctx.fillStyle = '#fff';
          un.forEach((k, i) => {
            drawArte(ctx, landIc(k), xx + s / 2, yy, s);
            ctx.strokeText(String(r[k]), xx + s + 1, yy);
            ctx.fillText(String(r[k]), xx + s + 1, yy);
            xx += larg[i];
          });
          ctx.textAlign = 'center';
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
        if (icones) {
          const ks = BLD.filter((b) => r[b[0]]),
            isz = Math.max(rr * 0.95, 13),
            fl = [r.cerco ? '⛓' : '', r.rebel ? '🔥' : r.reva ? '❗' : r.revw ? '⚠' : '', r.occ ? '🏴' : '', r.dam ? '💥' : '', r.wxk ? WX_ICON[r.wxk] : ''].filter(Boolean),
            gf = outF(r);
          // a fileira inteira de ícones (estados + construções) é uma imagem pronta, reaproveitada por todos os setores com o mesmo conjunto
          const o = stripSprite(fl, ks, isz, gf),
            sk = isz / o.S;
          // fundo escuro atrás da fileira: os ícones ficam legíveis mesmo sobre cores fortes ou marcadores vizinhos
          ctx.fillStyle = 'rgba(11,15,10,.62)';
          ctx.beginPath();
          ctx.roundRect(x - (o.n * isz) / 2 - 2, y + rr + 7 - isz / 2 - 2, o.n * isz + 4, isz + 4, 4);
          ctx.fill();
          ctx.drawImage(o.c, x - (o.n * isz) / 2 - o.P * sk, y + rr + 7 - isz / 2 - o.P * sk, (o.n * o.S + 2 * o.P) * sk, (o.S + 2 * o.P) * sk);
        }
      });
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
  if (GOV.geo) drawGeo(k, marcas);
  noMapa.nomes.clear();
  const nomes = () => {
    if (!(k < 10 && GOV.labels)) return;
    // só os maiores países aparecem com o mapa afastado; quanto mais zoom, mais nomes. Rótulos que colidem são omitidos.
    // nas visões cobertas o nome vai por cima dos números, em todo país que couber
    const minSz = coberta ? 9 : k < 2 ? 15 : k < 3 ? 12 : k < 5 ? 10 : 9,
      placed = [],
      list = [];
    _lfBudget = 3;
    _lpBudget = 4;
    for (let id = 1; id <= NN; id++) {
      const n = nations[id];
      if (!n.secs.length || (focusNat && id !== focusNat)) continue; // país em foco: só o nome dele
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
    for (const [n, sz0, x0, y0, lf] of list) {
      const lu = !coberta && marcas.length ? lugarNome(n, lf, sz0, minSz, x0, y0, k, marcas) : {dx: 0, dy: 0, sz: sz0};
      if (!lu) continue; // só caberia por cima dos números
      const sz = lu.sz,
        x = x0 + lu.dx,
        y = y0 + lu.dy,
        alt = lf.lines.length * 1.05 * sz;
      ctx.font = mapTheme === 'atlas' ? `700 ${sz}px Georgia,'Times New Roman',serif` : `700 ${sz}px system-ui`;
      if (mapTheme === 'atlas') ctx.letterSpacing = Math.max(1, sz * 0.12) * 0.5 + 'px';
      let mw = 0;
      for (const ln of lf.lines) mw = Math.max(mw, measureCached(ctx.font + ctx.letterSpacing, ln));
      const w = mw / 2 + 2,
        h = alt / 2;
      if (placed.some((r) => Math.abs(r[0] - x) < r[2] + w && Math.abs(r[1] - y) < r[3] + h)) {
        if (mapTheme === 'atlas') ctx.letterSpacing = '0px';
        continue;
      }
      placed.push([x, y, w, h]);
      noMapa.nomes.add(n.id);
      const top = y - alt / 2,
        lh = 1.05 * sz;
      lf.lines.forEach((ln, i) => {
        const yy = top + (i + 0.5) * lh,
          so = GOV.lblo && now - camT > 200,
          sp = txtSpr(ln, ctx.font, atl ? '#3a2a1e' : '#fff', so ? (atl ? 'rgba(244,236,214,.9)' : 'rgba(11,15,10,.85)') : null, 3, mapTheme === 'atlas' ? ctx.letterSpacing : '');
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
  };
  // números de tropas por último: bandeiras, estrelas e nomes de países nunca os cobrem
  if (!coberta) nomes();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const numero of numeros) numero();
  if (coberta) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    nomes();
  }
  for (const placa of placas) placa();
}
// tropa em marcha, do jeito que o servidor manda (mkFim em src/game.js)
const marchaDe = ([id, from, to, n, nat, dur, k, rest, sd, tk, art]) => ({id, from, to, n, nat, t: 0, dur, k, rest, sd: sd ?? undefined, tk: tk || 0, art: art || 0});
// a tropa em marcha é a bandeira do país (borda dourada = sua); enquanto a imagem não carrega, um ponto na cor dele
function marchaBandeira(nat, x, y, rr, mine) {
  const w = rr * (mine ? 2.5 : 2.3),
    h = w * 0.66,
    img = capFlag(nat);
  noMapa.marcha.add(nat);
  ctx.save();
  if (img.complete && img.naturalWidth) {
    desenhaPano(ctx, img, x - w / 2, y - h / 2, w, h);
    if (mine) {
      ctx.strokeStyle = '#ffd84a';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - w / 2 - 1, y - h / 2 - 1, w + 2, h + 2);
    }
  } else {
    ctx.beginPath();
    ctx.arc(x, y, rr * 0.7, 0, 7);
    ctx.fillStyle = nations[nat].color;
    ctx.fill();
  }
  ctx.restore();
}
// plaquinha da tropa em marcha: ícone e quantidade de infantaria, tanques e artilharia (a borda diz de quem é)
function marchaPlaca(m, x, y, rr, mine) {
  const s = Math.max(mine ? 24 : 18, rr * 2),
    un = [
      ['inf', m.n],
      ['tk', m.tk],
      ['art', m.art],
    ].filter((u) => u[0] === 'inf' || u[1]);
  ctx.save();
  ctx.font = `700 ${Math.max(mine ? 13 : 11, rr * 1.1)}px system-ui`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const larg = un.map((u) => s + ctx.measureText(String(u[1])).width + 5),
    tot = larg.reduce((a, b) => a + b, 0);
  let X = x - tot / 2;
  ctx.beginPath();
  ctx.roundRect(X - 3, y - s / 2 - 1, tot + 4, s + 2, 4);
  ctx.fillStyle = 'rgba(20,23,15,.88)';
  ctx.fill();
  ctx.lineWidth = mine ? 2 : 1.5;
  ctx.strokeStyle = mine ? '#ffd84a' : nations[m.nat].color;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  un.forEach(([k, q], i) => {
    if (k === 'inf') drawInfantaria(ctx, X + s / 2, y, s);
    else drawArte(ctx, landIc(k), X + s / 2, y, s);
    ctx.fillText(String(q), X + s + 1, y + 0.5);
    X += larg[i];
  });
  ctx.restore();
}
// setor com fileira de ícones (estados e construções) embaixo do número
const temIcones = (r, rr) =>
  GOV.bicons &&
  rr >= 9 &&
  (r.wxk || r.farm || r.mine || r.rail || r.fort || r.port || r.silo || r.aa || r.radar || r.air || r.fab || r.uni || r.dam || r.occ || r.rebel || r.revw || r.cerco);
// lugar do nome do país que não encosta em números, bandeiras e ícones: o mais perto do centro, sem sair do território; se preciso, letra menor
function lugarNome(n, lf, sz, minSz, x, y, k, marcas) {
  const c = n._lp;
  if (c && c.lf === lf && now0() - c.t < 1500 && c.k === k) return c.v;
  if (c && now0() - camT < 200) return c.v; // durante o zoom fica como estava; recalcula ao parar
  if (_lpBudget <= 0) return c ? c.v : null;
  _lpBudget--; // poucos cálculos por quadro
  let v = null;
  const perto = marcas.filter((m) => Math.abs(m[0] - x) < 260 && Math.abs(m[1] - y) < 200),
    dentro = (px, py) => {
      const cx = (((Math.floor((px - cam.x) / k) % W) + W) % W) | 0,
        cy = Math.floor((py - cam.y) / k);
      return cy >= 0 && cy < H && disp[cy * W + cx] === n.id;
    };
  for (const f of [1, 0.8, 0.62]) {
    const s = f === 1 ? sz : Math.round(sz * f * 2) / 2;
    if (s < Math.min(minSz, 10)) break;
    let mw = 0;
    const ft = mapTheme === 'atlas' ? `700 ${s}px Georgia,'Times New Roman',serif` : `700 ${s}px system-ui`;
    ctx.font = ft;
    for (const ln of lf.lines) mw = Math.max(mw, measureCached(ft, ln));
    if (mapTheme === 'atlas') mw *= 1.12;
    const hw = mw / 2 + 1,
      jog = n.pl && s >= 10 ? s * 0.75 : 0,
      hh = (lf.lines.length * s * 1.05) / 2,
      livre = (dx, dy) => {
        const X = x + dx,
          Y = y + dy;
        if (dx || dy || f < 1) for (const a of [-0.95, 0, 0.95]) for (const b of [-0.7, 0.7]) if (!dentro(X + a * hw, Y + b * hh)) return false;
        return !perto.some((m) => Math.abs(m[0] - X) < m[2] + hw && m[1] + m[3] > Y - hh * 0.8 && m[1] - m[3] < Y + hh * 0.8 + jog);
      };
    let best = 1e9;
    for (let dy = -120; dy <= 120; dy += 6)
      for (let dx = -160; dx <= 160; dx += 10) {
        const d = Math.abs(dx) + Math.abs(dy) * 1.4;
        if (d < best && livre(dx, dy)) {
          best = d;
          v = {dx, dy, sz: s};
        }
      }
    if (v) break;
  }
  n._lp = {k, lf, t: now0(), v};
  return v;
}
const now0 = () => performance.now();
/* ---------- rótulos dos países: o maior texto que cabe DENTRO do território (1 ou 2 linhas) ---------- */
let _lfS = null;
let _lfBudget = 3;
let _lpBudget = 4;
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
function drawGeo(k, marcas = []) {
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
          'rgba(11,15,10,.45)',
          2,
          (t === 's' ? sz * 0.18 : sz * 0.08) + 'px',
        );
      const co = Math.abs(Math.cos((an * Math.PI) / 180)),
        se = Math.abs(Math.sin((an * Math.PI) / 180)),
        gw = (sp.w * co + sp.h * se) / 2 - 3,
        gh = (sp.w * se + sp.h * co) / 2 - 3;
      if (marcas.some((m) => Math.abs(m[0] - x) < m[2] + gw && Math.abs(m[1] - y) < m[3] + gh)) continue; // por cima dos números não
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
    } catch (err) {
      regAviso('guardar war_lite', err);
    }
    gfxAuto = false;
    GOO = {};
    goSave();
    try {
      localStorage.setItem('war_gfx', level);
    } catch (err) {
      regAviso('guardar war_gfx', err);
    }
  }
  goRecalc();
  goRender();
  document.body.classList.toggle('lowfx', leve());
  document.body.classList.toggle('minfx', gfx === 'minimo');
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
  godNat = 0, // país em foco no modo sandbox "todos os países"
  realNat = 0, // nação do próprio jogador (humanNat muda quando o anfitrião controla outro país no sandbox)
  botSet = new Set();
let ntfU = 0;
// nome do país com a bolinha da cor dele, para os avisos
const pais = (id) => `<i style="display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px;background:${nations[id].color}"></i><b>${nations[id].name}</b>`;
function ntfAdd(m, key, rid) {
  const t = clk(Math.floor(gt));
  if (key && NTF[0] && NTF[0].key === key && NTF[0].r === rid) {
    const n = ++NTF[0].n;
    Object.assign(NTF[0], {t, m: m + ` <b>×${n}</b>`});
  } else {
    NTF.unshift({t, m, key, n: 1, r: rid});
    if (NTF.length > 60) NTF.pop();
    if (!$('#ntfp').classList.contains('on')) ntfU++;
  }
  ntfRender();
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
// tanques e artilharia: [id, tanques, canhões, recarga que falta]; a lista vem inteira
function landSet(L) {
  for (const r of regions) r.tk = r.art = r.gcd = 0;
  for (const [id, tk, art, cd] of L)
    if (regions[id]) {
      regions[id].tk = tk;
      regions[id].art = art;
      regions[id].gcd = cd ? gt + cd : 0;
    }
}
// construções avariadas: [id, {construção: %}]; a lista vem inteira
function obraSet(L) {
  for (const r of regions) r.dur = null;
  for (const [id, dur] of L) if (regions[id]) regions[id].dur = dur;
}
const avariado = (r) => !!(r.dam || avarias(r).length);
// nome da construção no painel do setor, com a explicação ao passar o mouse
const obraChip = (r, k, nome) => {
  const d = Math.round(durOf(r, k)),
    agora = d >= DUR.max ? '' : k === 'rail' ? ` Agora com ${d}%: envio instantâneo parado.` : ` Agora com ${d}%: rende essa parte do normal.`;
  return `<span title="${nome}: ${OBRA_EXPL[k]}${agora} ${AVARIA_EXPL}">${iconImg(k, 14)} ${nome} ${durTag(r, k)}</span>`;
};
// durabilidade ao lado do nome, só quando avariada
const durTag = (r, k) => (durOf(r, k) < DUR.max ? `<b style="color:${durOf(r, k) <= 40 ? '#ff8a7a' : '#ffb86b'}">${Math.round(durOf(r, k))}%</b> ` : '');
// liga os botões de tanques/artilharia (compra no setor seu, bombardeio no inimigo aberto)
// com vários setores selecionados, compra em todos (até onde o ouro e o ferro derem)
function equipar(rb, k) {
  const L = selAll();
  if (L.length > 1)
    sendMany(
      'equip',
      L.map((x) => x.id),
      {k},
    );
  else send({t: 'equip', r: rb.id, k});
}
function ligaTerra(box, rb) {
  box.querySelectorAll('[data-equip]').forEach((b) => (b.onclick = () => equipar(rb, b.dataset.equip)));
}
// ícone de cada unidade: nos cenários antigos viram cavalaria e canhões
const landIc = (k) => (/^Cav|^Can/.test(landName(k, curSc)) ? (k === 'tk' ? 'cavalry' : 'cannon') : k === 'tk' ? 'tank' : 'howitzer');
// card do mouse de cada unidade: itens curtos com os números das regras
function landDica(k) {
  const U = LAND_UNITS,
    pc = (v) => Math.round(v * 100) + '%',
    nap = curSc === 'nap',
    eco = ecoOn(),
    apoio = (v) => `suas baixas −${pc(U.save * v)}, inimigas +${pc(U.hit * v)}`,
    outra = landName('art', curSc).toLowerCase(),
    L =
      k === 'art'
        ? [
            `Dano: ${pc(U.kill)} do setor vizinho por peça (mín. ${U.min})`,
            `Fortaleza: anulada por ${U.supr} s`,
            `Recarga: ${U.cd} s`,
            eco && `Tiro: ${U.ammo} de ferro por peça`,
            `Marcha: −${pc(1 - U.slow)}`,
            `Na defesa: −${pc(ART_DEF.peca)} nos tanques inimigos (máx. ${pc(ART_DEF.max)})`,
          ]
        : [
            `Apoio: 1 para cada ${U.cover} soldados no ataque`,
            `Planície: ${apoio(U.ter[0])}`,
            `Deserto: ${apoio(U.ter[3])}`,
            `Floresta e tundra: ${apoio(U.ter[1])}`,
            `Montanha: ${apoio(U.ter[2])}`,
            'Fortaleza: metade do efeito',
            `Marcha: +${pc(U.fast - 1)} (sem ${outra})`,
            eco && `Gasto: ${((nap ? U.feed : U.oil) * 60).toLocaleString('pt-BR')} de ${nap ? 'comida' : 'petróleo'}/min`,
          ];
  L.push('Mover: escolha quantos na barra de envio', `Custo: ${U[k].gold} de ouro${eco ? ' ' + U[k].iron + ' de ferro' : ''} (máx. ${U.max} por setor)`);
  return (
    landName(k, curSc) +
    ': ' +
    L.filter(Boolean)
      .map((x) => '• ' + x)
      .join('\n')
  );
}
// botões de comprar (setor seu) e de bombardear (vizinho inimigo): ficam na categoria Ataque da barra de baixo
function landBtns(r, mine) {
  if (!humanNat || spectOnly) return [];
  if (mine) {
    return ['tk', 'art'].map((k) => {
      const nm = landName(k, curSc);
      const cheio = selAll().length < 2 && (r[k] || 0) >= LAND_UNITS.max;
      return `<button data-equip="${k}" ${r.rebel || cheio || Math.floor(myGold) < LAND_UNITS[k].gold ? 'disabled' : ''} title="${landDica(k)}">${arteSvg(landIc(k), 15)}<span class="n"> ${nm}</span>${r[k] ? ` <small>×${r[k]}</small>` : ''}${cheio ? '<span class="bdone">✔ Máximo no setor</span>' : `<span class="bmats" data-mk="${k}"></span>`}</button>`;
    });
  }
  return [];
}
// setor inimigo vizinho de artilharia sua: botão de disparar no painel do próprio setor
function bombRow(r) {
  if (!humanNat || spectOnly || bloco(r.nat, humanNat)) return '';
  const falta = cdRem('g', r);
  if (falta === Infinity) return '';
  const nm = landName('art', curSc).toLowerCase(),
    U = LAND_UNITS,
    dica = [
      `Mata ${Math.round(U.kill * 100)}% das tropas por peça (mín. ${U.min})`,
      `Fortaleza: anulada por ${U.supr} s`,
      `Recarga: ${U.cd} s`,
      ecoOn() && `Tiro: ${U.ammo} de ferro por peça`,
    ];
  const auto = autoTiro.has(r.id);
  if (!auto) dica.push('Depois do clique, repete sozinha a cada recarga');
  return `<div class="row"><button data-bomb ${falta > 0 && !auto ? 'disabled' : ''} aria-pressed="${auto}" title="${dica
    .filter(Boolean)
    .map((x) => '• ' + x)
    .join(
      '\n',
    )}">${arteSvg(landIc('art'), 18)} ${auto ? 'Parar ' + nm : 'Disparar ' + nm}</button></div><div class="muted cdline" data-cd="g" style="font-size:var(--fs1)">${cdTxt('g', r)}</div>`;
}
function landRow(r, mine) {
  if (!humanNat || spectOnly || !(r.tk || r.art)) return '';
  const item = (k) => (r[k] ? `${arteSvg(landIc(k), 18)} ${landName(k, curSc)}: <b>${r[k]}</b> ` : '');
  return `<div class="muted" style="font-size:var(--fs2)">${item('tk')}${item('art')}</div>`;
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
      toast(msg, null, oldNat === humanNat ? 'perdeu' : 'capturou', r.id);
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
let myGold = 0,
  myInc = 0,
  lastProp = 0,
  myRp = 0,
  myTk = noTech(),
  techs = [];
// pesquisas de um país: na partida, as atuais; na escolha do país, as que ele vai ter ao começar
const techOf = (nid) => {
  if (nid === humanNat && phase === 'play') return myTk;
  if (phase === 'play' && techs[nid]) return unpackTech(techs[nid]);
  const t = cfg && cfg.mil && nations[nid] ? startTech(nations[nid].name, cfg.sc) : noTech();
  for (const k of TECH_KEYS) if (BAN.has('tech') || BAN.has('tech:' + k)) t[k] = 0;
  return t;
};
const techLinha = (nid) => techTxt(techOf(nid), cfg && cfg.sc);
function godFocus(n) {
  if (!n || n === humanNat) return;
  humanNat = godNat = n;
  myGold = myInc = 0; // o ouro do novo país chega em seguida
  send({t: 'foc', nat: n});
  selReg = null;
  inspectReg = null;
  multi.clear();
  mapDirty = true;
  updSector();
}
let sendMode = 'pct',
  sendQty = 0,
  sendSel = -1;
try {
  sendMode = localStorage.getItem('war_smode') === 'qty' ? 'qty' : 'pct';
} catch (err) {
  regAviso('guardar war_smode', err);
}
function setSendMode(m) {
  sendMode = m === 'qty' ? 'qty' : 'pct';
  try {
    localStorage.setItem('war_smode', sendMode);
  } catch (err) {
    regAviso('guardar war_smode', err);
  }
  document.body.classList.toggle('sm-qty', sendMode === 'qty');
  document.querySelectorAll('#smode button').forEach((b) => b.classList.toggle('on', b.dataset.sm === sendMode));
  sendSel = -1;
  updSendN();
}
let ECOS = null;
function refreshEcoModal() {
  const m = document.getElementById('ecomodal');
  if (!m || !ECOS) return;
  const html = ecoModal(ECOS, (id) => regions[id]);
  if (m._h === html) return;
  m._h = html;
  const sc = m.querySelector('.ecob').scrollTop;
  m.querySelector('.ecob').innerHTML = html;
  m.querySelector('.ecob').scrollTop = sc;
  m.querySelectorAll('[data-qc2]').forEach(
    (b) =>
      (b.onclick = () => {
        const [id, i] = b.dataset.qc2.split(':');
        send({t: 'ecoc', r: +id, i: +i});
      }),
  );
  m.querySelectorAll('[data-go]').forEach(
    (tr) =>
      (tr.onclick = () => {
        const r = regions[+tr.dataset.go];
        if (r) {
          selReg = r;
          toast('Setor selecionado: ' + (r.name || ''));
        }
      }),
  );
}
let curWl = 0,
  curSc = '',
  BAN = new Set();
bindAudio({sc: () => curSc, atk: () => underAtk}); // audio.js
// marinha: ligações do navyui.js com o estado do jogo
navyInit({
  send: (m) => send(m),
  toast: (x) => toast(x),
  ring: (x, y, c, n) => ring(x, y, c, n),
  sc: () => curSc,
  human: () => humanNat,
  nations: () => nations,
  regions: () => regions,
  phase: () => phase,
  view: () => ({cam, cw, ch}),
  dirty: () => (mapDirty = true),
  flag: (id) => capFlag(id),
  flagImg: (id) => flagImg(id),
  land: () => LAND,
});
setInterval(navyPanel, 400);
setInterval(() => {
  const el = document.querySelectorAll('.cdline');
  if (!el.length || !inspectReg) return;
  let again = false;
  el.forEach((e) => {
    const t = cdTxt(e.dataset.cd, inspectReg),
      was = e.dataset.rdy === '1',
      now = cdRem(e.dataset.cd, inspectReg) <= 0;
    if (e.innerHTML !== t) e.innerHTML = t;
    e.dataset.rdy = now ? '1' : '0';
    if (e.dataset.rdy === '1' && e.dataset.init === '1' && !was) again = true;
    e.dataset.init = '1';
  });
  if (again) updSector(); // ficou pronto: reabilita o botão
}, 400);
for (const k of ['sail', 'modern', 'steamer', 'freighter']) SHIPIMG[k] = new Image();
let vasIni = new Map(); // vassalo -> suserano no início da partida (para avisar na escolha do país)
async function loadWorld(seed, cs, wl, sc) {
  curWl = wl;
  curSc = sc || '';
  if (curSc) loadHF();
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
  vasIni = new Map(cfg?.hb ? w.vas : []);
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
async function onInit(m) {
  verCheck(m.ver);
  cfg = m.cfg;
  setVel(cfg.vel);
  document.body.classList.toggle('eco', !!(cfg && cfg.eco));
  recReset();
  paused = false;
  style = 'pixels';
  fogOn = !!cfg.fog;
  truces.clear();
  lords.clear();
  lordK.clear();
  me.id = m.you;
  if (m.tok) {
    me.tok = m.tok;
    try {
      localStorage.setItem('war_tok_' + cfg.id, m.tok);
    } catch (err) {
      regAviso('guardar war_tok_', err);
    }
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
  // chega antes do mapa (quem pede ainda não entrou): não pode esperar na fila
  if (m.t === 'claimok') {
    try {
      localStorage.setItem('war_tok_' + claimId, m.tok);
    } catch (err) {
      regAviso('guardar war_tok_', err);
    }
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
      const hadNat = realNat;
      realNat = mine ? mine.nat : 0;
      lateOk = !!mine && !mine.nat && !mine.spec && !mine.played && !cfg.botsOnly && !cfg.tutorial;
      humanNat = cfg.sandbox && isHost && cfg.sb && cfg.sb.ctl ? cfg.sb.ctl : realNat;
      if (cfg.sandbox && isHost && cfg.sb && cfg.sb.god && m.phase === 'play') {
        // todos os países: segue no país em foco (o primeiro, se ainda não há)
        humanNat = godNat || (godNat = (nations.filter((n) => n && n.alive && !n.neutral).sort((a, b) => b.cells - a.cells)[0] || {}).id || 0);
        send({t: 'foc', nat: humanNat});
      }
      if (mine) spectOnly = !!mine.spec && !(cfg.sandbox && isHost && cfg.sb && cfg.sb.god);
      if (mine) aquiMarca(!!mine.spec);
      if (picking()) {
        if (humanNat && humanNat !== selNat && vasIni.has(humanNat))
          toast(`⛓ <b>${nations[humanNat].name}</b> começa como vassalo de <b>${nations[vasIni.get(humanNat)].name}</b>`);
        selNat = humanNat;
      }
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
      if (phase === 'play' && np === 'play' && !hadNat && realNat && nations[realNat].secs.length) {
        // entrou com a partida em andamento
        focusCore(humanNat);
        inspectReg = nations[humanNat].secs[0];
        log(`Você comanda ${nations[humanNat].name}. Por ${realTxt(600)} você não declara guerra nem pode ser atacado.`);
      }
      lateUpd();
      if (phase === 'play') {
        updHud();
        pauseBtnUpd();
        saveBtnUpd();
        saveMark();
      }
      break;
    }
    case 'claims':
      claimsShow(m.l);
      break;
    case 'go':
      startPlayUI();
      break;
    case 'snap': {
      motLimpa();
      ctState = null;
      if (m.ct) m.ct.forEach((e, k) => ctApply(k, e, true));
      for (const [i, nm] of m.nn || []) renameNat(i, nm);
      gt = m.gt;
      for (const e of m.regs) applyReg(e, true);
      landSet(m.lu || []);
      obraSet(m.du || []);
      navySet(m.sh);
      for (const n of nations) if (n) n.allies.clear();
      allyExp.clear();
      for (const [a, b, e] of m.al) {
        nations[a].allies.add(b);
        nations[b].allies.add(a);
        allyExp.set(akey(a, b), e);
      }
      marches = m.mk.map(marchaDe);
      wars.clear();
      podeCriar.clear();
      for (const [a, b] of m.wr || []) wars.add(akey(a, b));
      newbies = new Map(m.nb || []);
      truces.clear();
      naps.clear();
      lords.clear();
      lordK.clear();
      for (const [v, l, k] of m.vs || []) {
        lords.set(v, l);
        lordK.set(v, k || 0);
      }
      for (const [a, b, e, np] of m.tc || []) {
        truces.set(akey(a, b), e);
        if (np) naps.add(akey(a, b));
      }
      myGold = m.g;
      myInc = m.inc;
      myRp = m.rp | 0;
      if (m.tk) myTk = m.tk;
      if (m.techs) techs = m.techs;
      pacts.clear();
      for (const [a, b, e] of m.tr || []) pacts.set(akey(a, b), e);
      passes.clear();
      for (const [a, b, e] of m.ps || []) passes.set(a + '>' + b, e);
      EVUI.set(m.ev || null, true);
      if (m.pp)
        m.pp.forEach((v, i) => {
          regions[i].pop = v / 100;
          regions[i].pf = pfOf(regions[i].pop);
          regions[i].pg = ((m.pg && m.pg[i]) || 0) / 10000;
        });
      if (phase !== 'play' && phase !== 'over') startPlayUI();
      updHud();
      avisoVassalo();
      break;
    }
    case 'nb': {
      newbies.set(m.a, m.e);
      break;
    }
    case 'd': {
      gt = m.gt;
      lateUpd();
      if (m.r) for (const e of m.r) applyReg(e, false);
      if (m.lu) landSet(m.lu);
      if (m.du) obraSet(m.du);
      if (m.mk)
        for (const e of m.mk) {
          const [, , to, n, nat, , k] = e;
          marches.push(marchaDe(e));
          if (k === 'p' && humanNat && (nat === humanNat || (regions[to] && regions[to].nat === humanNat))) sfx('para');
          if (humanNat && nat !== humanNat && regions[to] && regions[to].nat === humanNat && !bloco(nat, humanNat)) {
            const t = performance.now();
            if (t - (chat.at || 0) > 4000) {
              chat.at = t;
              sfx('alarm');
            }
            toast(
              k === 'p'
                ? `🪂 Paraquedistas de ${pais(nat)} descendo em <b>${rn(regions[to])}</b> (${n} tropas)!`
                : `⚠ ${pais(nat)} está atacando <b>${rn(regions[to])}</b> (${n} tropas)!`,
              null,
              'ataque',
              to,
            );
          }
        }
      if (m.ar) {
        const s = new Set(m.ar);
        for (const x of marches)
          if (s.has(x.id)) {
            const b = regions[x.to];
            if (b && x.nat !== b.nat && !bloco(x.nat, b.nat)) markFight(b.id);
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
    case 'mot':
      motMsg(m);
      break;
    case 'eco': {
      ECOS = m;
      for (const r of regions) r.wxk = 0;
      for (const [id, k] of m.wx || []) if (regions[id]) regions[id].wxk = k;
      for (const e of m.r) {
        const r = regions[e[0]];
        if (r) {
          [, r.eres, r.eresMax, r.eciv, r.ecivMax, r.est, r.ebf, r.eq, r.ewait, r.eoc, r.eagit] = e;
          r.eocAt = gt;
          r.farm = !!(r.ebf & 1);
          r.mfe = !!(r.ebf & 2);
          r.mca = !!(r.ebf & 8);
          r.poc = !!(r.ebf & 16);
          r.ser = !!(r.ebf & 32);
          r.mine = !!(r.ebf & 58);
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
    case 'pz': {
      if (m.id === undefined) {
        setPaused(m.v); // pausa da sala
        break;
      }
      const f = nations[m.from];
      addProp('pz' + m.from, m.from, `${f.name} ${m.counter ? 'fez uma contraproposta de paz' : 'exige paz com condições'}${resumoDeal(m.get, m.give, m.tmin)}`, 90, [
        ['Ver', () => showPeace(m), true],
        ['Recusar', () => send({t: 'pzn', id: m.id})],
      ]);
      break;
    }
    case 'nn':
      renameNat(m.id, m.name);
      break;
    case 'ev':
      EVUI.set(m.e, false);
      break;
    case 'sb': {
      const was = humanNat;
      cfg.sb = m.sb;
      if (isHost && cfg.sandbox && phase === 'play') {
        humanNat = cfg.sb.god ? godNat || humanNat : cfg.sb.ctl || realNat;
        if (cfg.sb.god) {
          spectOnly = false;
          send({t: 'foc', nat: humanNat});
        }
      }
      if (humanNat !== was) {
        selReg = null;
        inspectReg = null;
        multi.clear();
        mapDirty = true;
        updSector();
        toast(humanNat === realNat ? '🧪 Você voltou ao seu país' : '🧪 Agora você controla <b>' + nations[humanNat].name + '</b>');
      }
      sbRender();
      break;
    }
    case 'chat':
      chAdd(m);
      break;
    case 'btl':
      btlMsg(m);
      break;
    case 'chathist':
      chat.log = chat.log.filter((x) => x.c !== 'all');
      for (const x of m.h) chat.log.unshift(x);
      chat.log.sort((a, b) => a.ts - b.ts);
      if (chat.open) chRender();
      break;
    case 'sh':
      navySet(m.l);
      break;
    case 'sf':
      navyShot(m);
      navySound(m);
      if (m.k !== 2 && m.n === humanNat) sfx('flak');
      break;
    case 'arty': {
      const a = regions[m.f],
        b = regions[m.to];
      if (a && b && (a.nat === humanNat || b.nat === humanNat)) sfx('launch');
      if (a && a.nat === humanNat) a.gcd = gt + LAND_UNITS.cd;
      if (a && b && (visible(a) || visible(b))) {
        if (visible(a)) fxSpr(a.cx, a.cy, 1, 2.2, 0.5, 0, -0.5, 1); // fumaça da boca do canhão
        tiros.push({f: m.f, to: m.to, t0: performance.now()});
      }
      if (b && b.nat === humanNat && m.nat !== humanNat) toast(`💥 Artilharia de ${pais(m.nat)} atingiu <b>${rn(b)}</b> (−${m.mortos} tropas)`, null, 'artilharia', m.to);
      break;
    }
    case 'ms': {
      if (regions[m.f] && regions[m.f].nat === humanNat) sfx('launch');
      if (regions[m.to] && regions[m.to].nat === humanNat && m.nat !== humanNat && m.k !== 's') {
        sfx('alarm');
        toast(`${m.k === 'b' ? '✈ Bombardeiro' : '🚀 Míssil'} de ${pais(m.nat)} a caminho de <b>${rn(regions[m.to])}</b>!`, null, 'missil', m.to);
      }
      missiles.push({k: m.k || 'm', f: m.f, to: m.to, nat: m.nat, dur: m.dur, hit: m.hit, t0: performance.now()});
      if (m.nat === humanNat) {
        if (!m.k) regions[m.f].cd = gt + (m.cd || 25);
        else regions[m.f].acd = gt + (m.cd || 12);
      }
      if (m.nat === humanNat) sfx('conquer');
      break;
    }
    case 'tr': {
      const f = nations[m.from];
      addProp('tr' + m.id, m.from, `${f.name} propõe uma troca${resumoDeal(m.get, m.give)}`, 40, [
        ['Ver', () => showTrade(m), true],
        ['Recusar', () => send({t: 'trn', id: m.id})],
      ]);
      break;
    }
    case 'pzx': // minha contraproposta foi aceita pelo servidor: a proposta original não vale mais
      dropProp('pz' + m.from);
      break;
    case 'pzq':
      peaceQuote(m);
      break;
    case 'ultq':
      ultQuote(m);
      break;
    case 'ult':
      addProp('ult' + m.from, m.from, `${nations[m.from].name} enviou um ultimato`, m.s, [['Ver', () => showUlt(m), true]]);
      break;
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
      if (/^⚓ (Sem rota|Posto inválido)/.test(m.x) || (m.x.startsWith('⚓') && /exige|custa/.test(m.x))) toast(m.x);
      if (m.al !== undefined && m.v === humanNat) toast(m.x, null, 'acerto', m.al); // resultado de um ataque contra mim: vai para o sino
      if (m.b) toast(m.x, null, m.b === 1 ? undefined : m.b); // resultado da construção, ou por que a ordem de ataque não tem caminho
      if (m.d) toast(m.x, null, 'diplo'); // resposta/andamento de proposta (aliança, tratado de paz, ajuda, troca): aparece no topo e no sino
      log(m.x);
      if (m.x.startsWith('🪂') && m.x.includes('Antiaéreo')) sfx('flak');
      if (m.x.startsWith('★') && humanNat && m.x.includes(nations[humanNat].name)) sfx('capital');
      if (humanNat && m.x.startsWith('⚔ ' + nations[humanNat].name + ' declarou guerra a ')) sfxEspada(); // fui eu que declarei
      break;
    case 'rv': {
      const r = regions[m.r];
      if (r) {
        toast(`🔥 <b>Revolta</b> em ${rn(r)}! Suas tropas lutam contra os rebeldes: mande reforços ou retire-as.`, null, 'revolta', r.id);
        ring(r.cx, r.cy, '#ff5a4a', 7);
        sfx('revolt');
      }
      break;
    }
    case 'ct':
      ctApply(m.c, m);
      break;
    case 'vin': // situação dos vassalos, para as dicas
      guardaVins(m.l, gt);
      break;
    case 'vin': // situação dos vassalos, para as dicas
      guardaVins(m.l, gt);
      break;
    case 'rst': // países eliminados cuja terra é toda sua
      podeCriar.clear();
      for (const [v, ids] of m.l) for (const id of ids) podeCriar.set(id, v);
      break;
    case 'vs': {
      if (m.b) lords.set(m.a, m.b);
      else lords.delete(m.a);
      lordK.set(m.a, (m.b && m.k) || 0);
      updRank();
      break;
    }
    case 'ind':
      indDlg(m);
      break;
    case 'anq':
      anexDlg(m);
      break;
    case 'fan':
      fanProp(m);
      break;
    case 'wr': {
      if (m.v) wars.add(akey(m.a, m.b));
      else wars.delete(akey(m.a, m.b));
      updRank();
      break;
    }
    case 'tc': {
      if (m.v) {
        dropProp('pz' + m.a);
        dropProp('pz' + m.b);
        dropProp('truce' + m.a);
        dropProp('truce' + m.b);
        dropProp('nap' + m.a);
        dropProp('nap' + m.b);
      }
      if (m.v) truces.set(akey(m.a, m.b), m.e);
      else truces.delete(akey(m.a, m.b));
      if (m.v && m.nap) naps.add(akey(m.a, m.b));
      else naps.delete(akey(m.a, m.b));
      updRank();
      break;
    }
    case 'ps': {
      if (m.e) passes.set(m.a + '>' + m.b, m.e);
      else passes.delete(m.a + '>' + m.b);
      if (m.e && m.a === humanNat) toast(`🚶 Passagem liberada: suas tropas atravessam ${nations[m.b].name} e usam os portos`, null, 'diplo');
      break;
    }
    case 'guerra':
      showWar(m);
      break;
    case 'pc': {
      if (m.v) pacts.set(akey(m.a, m.b), m.e);
      else pacts.delete(akey(m.a, m.b));
      break;
    }
    case 'dprop': {
      const f = nations[m.from];
      addProp(
        m.k + m.from,
        m.from,
        m.k === 'aid'
          ? `${f.name} pede ajuda militar`
          : m.k === 'vas'
            ? `${f.name} quer ser seu vassalo (paga 20% de tributo e você o defende)`
            : m.k === 'pact'
              ? `${f.name} enviou um presente (+10% de ouro, ${realTxt(360)})`
              : m.k === 'nap'
                ? `${f.name} propõe um tratado de não agressão (${realTxt(1800)})`
                : `${f.name} propõe um tratado de paz (${realTxt(600)} sem guerra)`,
        30,
        [
          ['Aceitar', () => send({t: 'dpa', k: m.k, from: m.from})],
          ['Recusar', () => send({t: 'dpd', k: m.k, from: m.from})],
        ],
      );
      break;
    }
    case 'prop': {
      const f = nations[m.from];
      addProp('al' + m.from, m.from, `${f.name} propõe aliança de ${realTxt(1800)}`, 30, [
        ['Aceitar', () => send({t: 'acc', from: m.from})],
        ['Recusar', () => send({t: 'pdn', from: m.from})],
      ]);
      break;
    }
    case 'mark':
      ordensMarca(m);
      break;
    case 'atk':
      if (regions[m.r] && nations[m.by]) notifica(tx('⚠ Você está sendo atacado'), tx(nations[m.by].name + ' está atacando ' + rn(regions[m.r]) + ' (' + m.n + ' tropas)'));
      break;
    case 'elim': {
      sfx('lose');
      contaPartida(m.stats, false, 'elim');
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
    case 'cont': // a partida segue depois da vitória
      if (phase !== 'over') break;
      phase = 'play';
      replayPara();
      showOverlay('');
      updKeys();
      saveMark();
      aquiMarca(spectOnly);
      mapDirty = true;
      updSector();
      toast('▶ A partida continua: agora ninguém mais vence');
      break;
    case 'end': {
      phase = 'over';
      updKeys();
      saveDrop(cfg.id);
      setPaused(false);
      const mine = humanNat && m.win.includes(humanNat);
      if (humanNat) sfx(mine ? 'win' : 'lose');
      contaPartida(m.stats, !!mine, Math.round(gt));
      $('#endmsg').textContent = humanNat ? (mine ? 'VITÓRIA' : 'DERROTA') : 'FIM DE JOGO';
      endWin = m.win.length > 1 ? m.win : [];
      const fimTempo = m.tempo ? '⏱ Tempo esgotado. ' : '';
      if (m.win.length > 1) {
        // quem chegou à meta e os aliados (de alianças feitas na partida) que vencem junto; as porcentagens não se somam
        const sh = m.shares || m.win.map((i) => nations[i].cells / totalLand);
        $('#endsub').innerHTML =
          fimTempo +
          `${chEsc(m.names[0])} dominou <b>${(m.pct * 100).toFixed(1)}%</b> do mundo.<br><b>🤝 Aliados que vencem junto:</b> ` +
          m.win
            .slice(1)
            .map((i, k) => `${chEsc(m.names[k + 1])} <b>${(sh[k + 1] * 100).toFixed(1)}%</b>`)
            .join(', ');
      } else $('#endsub').textContent = `${fimTempo}${m.names[0]} dominou ${(m.pct * 100).toFixed(0)}% do mundo.`;
      showStats(m.stats || []);
      podium();
      replayInit();
      $('#again').style.display = isHost ? '' : 'none';
      $('#endcont').style.display = isHost && !cfg.tutorial ? '' : 'none';
      $('#waithost').style.display = isHost ? 'none' : '';
      showOverlay('end');
      break;
    }
  }
}
let hist = [],
  histT = -99;
_cc.width = _cc.height = 1;
// soma a partida no perfil deste aparelho (tutorial, sandbox e espectador não contam)
function contaPartida(stats, venceu, marca) {
  if (!humanNat || !cfg || cfg.tutorial || cfg.sandbox) return;
  const eu = (stats || []).find((x) => x.id === humanNat) || {};
  perfilFim({
    id: [cfg.id, marca, humanNat, eu.conq, eu.lost].join('|'),
    pais: nations[humanNat].name,
    venceu,
    fatia: Math.max(eu.peak || 0, nations[humanNat].cells / totalLand),
    conq: eu.conq || 0,
    baixas: eu.kills || 0,
  });
}
function sampleHist() {
  if (!totalLand || gt - histT < 10) return;
  histT = gt;
  if (humanNat) perfilAmostra(nations[humanNat].cells / totalLand);
  hist.push([gt, nations.map((n) => (n ? +(n.cells / totalLand).toFixed(4) : 0))]);
  if (hist.length > 1500) hist.splice(1, 1);
}
let newbies = new Map(),
  lateOk = false;
function startPlayUI() {
  loadSprites();
  phase = 'play';
  updKeys();
  if (cfg && SCN[cfg.sc]) toast('📜 ' + SCN[cfg.sc].name + ' — ' + SCN[cfg.sc].date);
  if (TUT && TUT.auto) {
    TUT.auto = 0;
    tutShow(TUT.step);
  }
  setPaused(paused);
  document.body.classList.add('playing');
  document.body.classList.toggle('botsonly', !!cfg.botsOnly); // só bots: sem barra de ouro/tropas/diplomacia (não há o que fazer)
  $('#bbar').style.display = 'flex';
  $('#selbar').style.display = 'none';
  $('#hud').style.display = 'flex';
  $('#side').style.display = 'flex';
  if (humanNat && nations[humanNat].secs.length) focusCore(humanNat);
  inspectReg = humanNat ? nations[humanNat].secs[0] : null;
  selReg = null;
  mapDirty = true;
  updHud();
  log(
    humanNat ? `Você comanda ${nations[humanNat].name}. Bom jogo!` : lateOk ? 'A partida já começou: clique num país de bot para entrar nela.' : 'Você é espectador desta partida.',
  );
}
$('#arthint').textContent = TOUCH ? 'Toque num setor seu e use Mover' : 'Arraste de um setor seu até o destino';
if (TOUCH) $('#secbody').textContent = 'Toque num setor para ver detalhes. Para enviar tropas, toque num setor seu e use o botão Mover.';
addEventListener('resize', updKeys);
document.addEventListener('click', (e) => {
  if (e.target && e.target.id === 'keyx') setGO('keys', false);
});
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
          } catch (err) {
            regAviso('guardar war_lite', err);
          }
          resize();
          if (worldReady) {
            clampCam();
            camT = performance.now();
            mapDirty = true;
          }
          perf.t0 = performance.now() + 2500;
          toast(
            `Seu ${TOUCH ? 'celular' : 'PC'} estava a ${fps.toFixed(0)} fps: ativei o <b>modo leve</b> (menos resolução). Para voltar ao normal, escolha outra qualidade em ⚙.`,
          );
        } else if (fps < (gfxAuto ? 20 : 22) && gfx !== 'baixo' && gfx !== 'minimo') {
          if (gfxAuto) {
            applyGfx(nx, false);
            perf.t0 = performance.now() + 2500;
            toast(`Seu ${TOUCH ? 'celular' : 'PC'} estava a ${fps.toFixed(0)} fps: ajustei os gráficos para ${nm}. Mude em ⚙ se quiser.`);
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
  gt += rdt * vel();
  for (const m of marches) m.t += rdt * vel();
  marches = marches.filter((m) => m.t < m.dur + 3);
  stepSieges(rdt);
  stepFx(rdt);
  uiAcc += rdt;
  if (uiAcc > 0.25) {
    uiAcc = 0;
    updHud();
  }
}
// ----- celular: Mover -> toque no destino -> escolhe % -> Confirmar -----
$('#ntf').onclick = () => {
  const p = $('#ntfp');
  p.classList.toggle('on');
  if (p.classList.contains('on')) ntfU = 0;
  ntfRender(true);
};
setInterval(ntfPlace, 500);
addEventListener('resize', ntfPlace);
function focusReg(r) {
  if (!r) return;
  cam.k = Math.max(cam.k, 4);
  cam.x = cw / 2 - r.cx * cam.k;
  cam.y = ch / 2 - r.cy * cam.k;
  clampCam();
  camT = performance.now();
  inspectReg = r;
  if (r.nat === humanNat) selReg = r;
  mapDirty = true;
  updSector();
  ring(r.cx, r.cy, '#ffd84a', 9);
}
$('#ntfl').onclick = (e) => {
  const it = e.target.closest('.ntfgo');
  if (!it) return;
  focusReg(regions[+it.dataset.r]);
  if (document.body.classList.contains('tmv')) $('#ntfp').classList.remove('on');
};
$('#ntfhold').onclick = () => {
  $('#ntfl').scrollTop = 0;
  ntfRender(true);
};
$('#ntfp').addEventListener('mouseleave', () => ntfHold && ntfRender());
$('#ntfx').onclick = () => {
  $('#ntfp').classList.remove('on');
};
$('#ntfclr').onclick = () => {
  NTF.length = 0;
  ntfU = 0;
  ntfRender(true);
};
initBuildbar();
initBuildfab();
initDesenho();
initAlvos();
$('#secinfo').addEventListener('click', (e) => {
  if (e.target.closest('.secx')) {
    inspectReg = null;
    updSector();
  }
});
function artLayout() {
  const B = document.body,
    play = B.classList.contains('playing');
  if (MV.rd === 'alvo') updMv(); // tropas por alvo em dia
  B.classList.toggle('inmenu', phase === 'menu'); // menu inicial: sem chat nem zoom
  B.classList.toggle('picking', $('#selbar').style.display === 'flex');
  if (B.classList.contains('eco')) vmSync();
  // modos de mapa: se a faixa completa colidir com o HUD (nome, mundo, tempo, recursos), vira o menu "Modo ▾" (mesmo do eco)
  {
    const vm = $('#vmodes');
    if (play && !B.classList.contains('eco') && getComputedStyle(vm).display !== 'none') {
      if (!B.classList.contains('vmc') && vm.offsetWidth) vmFullW = vm.offsetWidth;
      if (vmFullW) {
        const cs = getComputedStyle(vm),
          vr = vm.getBoundingClientRect(),
          right = innerWidth - parseFloat(cs.right || 0),
          px = {l: right - vmFullW - 12, r: right + 12, t: vr.top, b: vr.top + Math.max(vr.height, 40)},
          hit = [...$('#hud').children, $('#tools')].some((e) => {
            const r = e.getBoundingClientRect();
            return r.width && r.height && r.left < px.r && r.right > px.l && r.top < px.b && r.bottom > px.t;
          });
        if (hit !== B.classList.contains('vmc')) B.classList.toggle('vmc', hit);
      }
      vmSync();
    } else if (B.classList.contains('vmc')) B.classList.remove('vmc');
  }
  if (!play) B.classList.remove('nohud');
  B.classList.toggle('art', play && artMq.matches && layout === 'padrao');
  {
    const bb = $('#bbuild'),
      dentro = bb.parentElement.id === 'bbar',
      art = B.classList.contains('art');
    toolsNaBarra(art && play && !B.classList.contains('picking') && !phoneMq.matches); // celular deitado: coluna à direita, com alvos de 44px
    if (art && !dentro) $('#bbar').insertBefore(bb, $('#bdip2'));
    else if (!art && dentro) $('#botstack').after(bb);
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
$('#mvint').onclick = integAll;
// redistribuir: toque curto escolhe origens e depois destinos; segurar 1 s executa
const meus = () => selAll().filter((x) => x.nat === humanNat);
function rdSend(fm, to) {
  if (!fm) return send({t: 'redist'});
  for (let i = 0; i < fm.length; i += 150) send({t: 'redist', fm: fm.slice(i, i + 150), more: 1});
  for (let i = 0; i < to.length; i += 150) send({t: 'redist', to: to.slice(i, i + 150), more: 1});
  send({t: 'redist', sel: 1});
}
function rdEnd() {
  multi.clear();
  mvReset();
  updSector();
  updMv();
}
function rdTap() {
  if (MV.rd === 'from') return rdNext();
  if (MV.rd === 'to') return toast('Segure por 1 segundo para redistribuir');
  mvReset();
  MV.rd = 'from';
  MV.sel = true;
  for (const x of meus()) multi.add(x.id);
  updSector();
  updMv();
  toast('Marque de onde tirar e toque em Próximo. Para o país todo, segure o botão por 1 segundo.');
}
function rdNext() {
  if (!meus().length) return toast('Marque pelo menos um setor de onde tirar as tropas');
  MV.src = meus().map((x) => x.id);
  MV.rd = 'to'; // destino começa sem nada marcado
  multi.clear();
  selReg = inspectReg = null;
  updSector();
  updMv();
}
function rdRun() {
  if (MV.rd === 'to') {
    const to = meus().map((x) => x.id);
    if (!to.length) return toast('Marque pelo menos um setor de destino');
    rdSend(MV.src, to);
    return rdEnd();
  }
  if (MV.rd === 'from') return toast('Primeiro toque em Próximo e marque o destino');
  const L = meus().map((x) => x.id);
  if (L.length > 1) rdSend(L, L);
  else rdSend();
}
const rdBtn = holdPress($('#redist'), rdRun, 1000, rdTap),
  rdGo = holdPress($('#rdgo'), rdRun, 1000, () => toast('Segure por 1 segundo para redistribuir'));
$('#rdnext').onclick = rdNext;
addEventListener('keyup', (e) => {
  if (keyOf((e.key || '').toLowerCase()) !== 'r') return;
  rdBtn.solta({type: 'keyup'});
  rdGo.solta({type: 'keyup'});
});
addEventListener('blur', () => (rdBtn.solta(), rdGo.solta()));
$('#mvsel').onclick = () => {
  MV.sel = true;
  if (selReg && selReg.nat === humanNat) multi.add(selReg.id);
  updSector();
  updMv();
};
$('#mvx').onclick = $('#mvx2').onclick = () => {
  if (MV.sel) {
    multi.clear();
    updSector();
  }
  mvReset();
  updMv();
};
$('#mvok').onclick = () => {
  if (MV.from && MV.to) {
    const L = selAll().length > 1 ? selAll() : [MV.from];
    const vao = L.filter((x) => x !== MV.to && (L.length === 1 || linkOk(x, MV.to)));
    if (vao.length) sendTroopsMany(vao, MV.to, pct, L.filter((x) => x !== MV.to).length - vao.length);
    else toast('Nenhum dos setores selecionados alcança esse destino');
  }
  const f = MV.from;
  if (MV.sel) multi.clear();
  mvReset();
  selReg = f;
  updSector();
  updMv();
};
keepClicks($('#bbuild'));
keepClicks($('#secbody'));
// custo aproximado para reconstruir (o servidor sabe o dano exato; aqui só há dois níveis)
const reconEst = (L) =>
  L.reduce((a, x) => a + (x.dam ? Math.ceil(60 * (x.dam > 1 ? 0.7 : 0.3) * Math.max(0.6, Math.min(1.8, Math.sqrt(x.cells.length / SZ)))) : 0) + durCusto(x, COST), 0);
// atalho: marca todos os setores seus com dano
const damAll = () => (humanNat ? regions.filter((x) => x.nat === humanNat && avariado(x)) : []);
function selDamaged() {
  const L = damAll();
  if (!L.length) return;
  multi = new Set(L.map((x) => x.id));
  selReg = inspectReg = L[L.length - 1];
  updSector();
  updMv();
}
const seldmBtn = () => {
  const L = damAll(),
    S = selAll();
  return !L.length || spectOnly || (S.length === L.length && S.every(avariado))
    ? ''
    : `<button class="alt" data-seldm title="Marca todos os seus setores danificados de uma vez">⛶ Selecionar danificados (${L.length})</button>`;
};
document.addEventListener('click', (e) => e.target.closest?.('[data-seldm]') && selDamaged());
$('#mvrec').onclick = () => reconAll(selReg);
// ouro do setor e aviso de limite: chegam do servidor junto com os motivos (motivos.js)
const ouroTile = (r) => {
  const m = motDe(r.id);
  pedeMot(r.id);
  return `<div data-mot="s-ouro"><small>Ouro</small><b>${m ? '+' + (m.g.t * vel()).toFixed(2).replace('.', ',') + '/s' : '…'}</b></div>`;
};
const noLimite = (r) => !!motDe(r.id)?.a.cheio;
initMot({
  send,
  on: () => phase === 'play' && !!humanNat && !drag && !ord,
  reg: (id) => (regions[id] && regions[id].nat === humanNat ? regions[id] : null),
  sel: () => (inspectReg && inspectReg.nat === humanNat ? inspectReg : null),
  html: (k, m, id) => {
    const r = id >= 0 ? regions[id] : null,
      livre = (x) => x.coastal && !x.port && !x.rebel;
    if (k === 'ouro') return cardOuro(m, {eco: ecoOn(), porto: !BAN.has('port') && (r ? livre(r) : nations[humanNat].secs.some(livre))});
    if (k === 'tropas') return cardTropas(m, r ? {nome: motMapa() ? rn(r) : '', rail: r.rail, fort: r.fort} : {});
    return cardRec(m, k);
  },
});
// o mouse está em cima do número de tropas de um setor do jogador?
function noNumero(r, e) {
  if (!r || r.nat !== humanNat || r.armies < 0 || spectOnly || ['build', 'terrain', 'dip'].includes(viewMode)) return false;
  const raio = Math.min(14, cam.k * Math.sqrt(r.cells.length) * 0.32),
    vol = W * cam.k,
    dx = (((e.clientX - r.cx * cam.k - cam.x) % vol) + vol * 1.5) % vol;
  return raio >= 6 && Math.hypot(dx - vol / 2, e.clientY - r.cy * cam.k - cam.y) <= raio + 3;
}
let secCol = false; // cartão "Terreno & Mão de Obra" recolhido
const podeCriar = new Map(); // setor -> país que dá para recriar como vassalo
function updSector() {
  if (document.activeElement && document.activeElement.id === 'rcsel') return; // não recria a barra com a lista aberta
  const r = inspectReg,
    el = $('#secbody');
  $('#secinfo').classList.toggle('empty', !r);
  queueMicrotask(ajustaCards); // antes de aparecer na tela: esperar a volta de 400 ms deixava o card sobre o minimapa por um instante
  bMenu = null;
  if (!r) {
    el._h = null;
    $('#bbuild')._h = null;
    el.innerHTML = '<div class="muted">Nenhum setor selecionado. Clique num setor para ver os detalhes.</div>';
    $('#bbuild').innerHTML = '<span class="hint">Selecione um setor seu para construir ou recrutar</span>' + seldmBtn();
    return;
  }
  let bh = '';
  const n = nations[r.nat],
    mine = r.nat === humanNat;
  let h = `<button class="alt secx" aria-label="Fechar painel do setor" title="Fechar">✕</button><div class="scard sc1"><div class="t">${
    mine && !r.rebel && r.revp > 0
      ? (() => {
          const rk = r.revp * 5,
            c = rk >= 80 ? '#ff5a4a' : rk >= 50 ? '#ffb03a' : rk >= 25 ? '#ffe27a' : '#8fe3a0';
          return `<span class="stb" title="Estabilidade do setor (100% = sem agitação; em 0% o setor se revolta)" style="color:${c};border-color:${c}">🕊${100 - rk}%</span>`;
        })()
      : ''
  }<span class="dot" style="background:${n.color}"></span>${n.name} · ${rn(r)}${n.pl ? ` · 👤 ${n.pl}` : n.bot ? ' · 🤖' : ''}${(newbies.get(r.nat) || 0) > gt ? ' · 🛡' : ''}</div>
  ${lateOk && phase === 'play' && !n.pl && !n.neutral ? `<button data-take="${r.nat}">Entrar na partida com ${n.name}</button>` : ''}
  ${r.fg ? '' : `<div class="sectiles${mine ? ' t3' : ''}"><div${mine ? ' data-mot="s-tropas"' : ''}><small>Tropas${mine && noLimite(r) ? ' <em class="lim">no limite</em>' : ''}</small><b>${Math.floor(r.armies)}</b></div><div><small>População</small><b>${r.pop >= 1 ? r.pop.toFixed(r.pop < 10 ? 1 : 0) + ' mi' : r.pop >= 0.01 ? Math.round(r.pop * 1000) + ' mil' : '~0'}</b></div>${mine ? ouroTile(r) : ''}</div>`}
  ${r.cap ? `<div style="color:#ffd84a">★ Capital${r.capName ? ' · ' + r.capName : ''} <small class="muted">(+ouro, +tropas; perdê-la custa 25% das tropas e metade do ouro)</small></div>` : ''}
  </div><div class="scard sc2${secCol ? ' col' : ''}"><div class="sch"><span>Terreno &amp; Mão de Obra</span><button class="alt sct" aria-label="Recolher ou expandir" title="Recolher ou expandir">${secCol ? '▸' : '▾'}</button></div><div class="scb"><div>${r.fg ? '🌫 fora de visão' : `<span class="poptxt">👥 ~${r.pop >= 1 ? r.pop.toFixed(r.pop < 10 ? 1 : 0) : r.pop >= 0.01 ? Math.round(r.pop * 1000) + ' mil' : 'quase desabitado'}${r.pop >= 1 ? ' mi' : ''} · </span>mobilização ${r.pf < 0.3 ? 'muito lenta' : r.pf < 0.7 ? 'lenta' : r.pf < 1.3 ? 'normal' : 'rápida'}${r.pg ? ` · população ${r.pg > 0 ? '+' : '−'}${Math.abs(r.pg * vel() * 100).toFixed(1)}%/min` : ''}`}${r.lake ? ' · margem de lago' : r.coastal ? ' · litoral' : ''}</div>
  ${
    mine && !r.rebel && r.revp > 0
      ? (() => {
          const rk = r.revp * 5,
            st = 100 - rk,
            col = rk >= 80 ? '#ff5a4a' : rk >= 50 ? '#ffb03a' : rk >= 25 ? '#ffe27a' : '#8fe3a0';
          return `<div style="font-size:var(--fs2)" title="A agitação sobe em setores conquistados e cai com o tempo, guarnição, fortaleza e pacificação. Em 100% o setor entra em revolta.">🕊 Estabilidade <b style="color:${col}">${st}%</b> · risco de revolta <b style="color:${col}">~${rk}%</b> <span style="display:inline-block;width:60px;height:6px;background:#363a34;border-radius:3px;vertical-align:middle"><i style="display:block;height:6px;width:${rk}%;background:${col};border-radius:3px"></i></span></div>`;
        })()
      : ''
  }
  <div class="muted" style="font-size:var(--fs2)">${r.rail ? obraChip(r, 'rail', 'Trilho') : ''}${r.fort ? obraChip(r, 'fort', 'Fortaleza') : ''}${r.port ? obraChip(r, 'port', 'Porto') : ''}${r.silo ? obraChip(r, 'silo', 'Silo') : ''}${r.aa ? obraChip(r, 'aa', 'Antiaéreo') : ''}${r.radar ? obraChip(r, 'radar', 'Radar') : ''}${r.air ? obraChip(r, 'air', 'Aeroporto') : ''}${r.fab ? obraChip(r, 'fab', 'Fábrica estatal') : ''}${r.uni ? obraChip(r, 'uni', 'Universidade') : ''}${r.farm ? iconImg('farm', 14) + ' Fazenda ' : ''}${['mfe', 'mca', 'poc', 'ser'].map((k) => (r[k] ? iconImg(k, 14) + ' ' + MINE_NM[k] + ' ' : '')).join('')}${!r.fg && !r.farm && !r.mine && !r.rail && !r.fort && !r.port && !r.silo && !r.aa && !r.radar && !r.air && !r.fab && !r.uni ? 'Sem construções' : ''}</div>
  <div class="muted" style="font-size:var(--fs2);cursor:help" title="Como funciona a luta: \n${LUTA_EXPL.map((x) => '• ' + x).join('\n')}">⚔ Como funciona a luta (passe o mouse)</div>
  <div class="muted" style="font-size:var(--fs2)">${terTxt(r)}</div>
  ${EVUI.sectorLine(r)}
  ${landRow(r, mine)}
  ${mine && !spectOnly && podeCriar.has(r.id) ? `<div class="row"><button class="alt" data-crv="${podeCriar.get(r.id)}" title="Devolve o território a ${nations[podeCriar.get(r.id)].name} como seu vassalo, que paga 20% de tributo">⛓ Criar vassalo: ${nations[podeCriar.get(r.id)].name}</button></div>` : ''}
  ${r.cerco ? `<div style="font-size:var(--fs2);color:#ffb03a">⛓ <b>Cercado</b>: este setor e os ligados a ele não têm saída (mar, aeroporto ou vizinho sem guerra) — rende metade e as tropas se esgotam aos poucos.</div>` : ''}
  ${r.rebel ? (r.rarm > 0 ? `<div style="font-size:var(--fs2);color:#ff6a5a">🔥 <b>Em revolta</b>: ${r.rarm} rebeldes lutam contra as suas ${Math.floor(r.armies)} tropas. Você pode retirá-las ou mandar reforços; sem sufocar a revolta a tempo, o setor vira país independente.</div>` : '<div style="font-size:var(--fs2);color:#ff6a5a">🔥 <b>Em revolta</b>: os rebeldes dominam o setor. Ataque com tropas vizinhas para retomar; se durar demais vira país independente.</div>') : r.revw ? `<div style="font-size:var(--fs2);color:#ffc24a">⚠ Agitação ${r.reva ? 'alta' : 'crescente'}: o povo resiste ao domínio estrangeiro. Guarnição, fortaleza e ouro (pacificar) seguram a revolta${mine ? ` · <button class="alt" data-pac style="padding:2px 8px;font-size:var(--fs1)" ${myGold < Math.ceil(50 * Math.max(0.6, Math.min(1.8, Math.sqrt(r.cells.length / SZ)))) ? 'disabled' : ''} title="Gasta ouro para acalmar o setor por ${realTxt(90)}">☮ Pacificar</button>` : ''}</div>` : ''}
  ${mine && !spectOnly && r.silo ? `<div class="muted cdline" data-cd="sm" style="font-size:var(--fs2)">${cdTxt('sm', r)}</div>` : ''}${mine && !spectOnly && r.air ? `<div class="muted cdline" data-cd="sa" style="font-size:var(--fs2)">${cdTxt('sa', r)}</div>` : ''}
  ${r.occ ? '<div style="font-size:var(--fs2);color:#ffb86b">🏴 Setor ocupado: rende pouco até a ocupação acabar</div>' : ''}${sectorEco(r, mine, ecoOn(), gt, true, selAll().length > 1)}${avariado(r) ? `<div style="font-size:var(--fs2);color:#ff8a7a">💥 ${r.dam ? `Setor ${r.dam > 1 ? 'muito ' : ''}danificado: produção reduzida` : 'Construções avariadas'}${mine ? ` · <button class="alt" data-recon style="padding:2px 8px;font-size:var(--fs1)" ${myGold < reconEst([r]) ? 'disabled' : ''} title="Recupera a produção e deixa as construções com 100%: cerca de ${reconEst([r])} de ouro">🛠 Reconstruir</button>` : ''}</div>` : ''}`;
  if (!mine && humanNat && !spectOnly) {
    const bs = nations[humanNat].secs.filter((s) => s.air);
    if (bs.length) {
      const dm = Math.min(...bs.map((s) => Math.hypot(wdx(s.cx, r.cx), s.cy - r.cy))),
        ok = dm <= AIR.R,
        g2 = Math.floor(myGold),
        ally = bloco(r.nat, humanNat),
        rdA = bs.some((s) => (s.acd || 0) <= gt && Math.hypot(wdx(s.cx, r.cx), s.cy - r.cy) <= AIR.R);
      h += `<div class="row"><button data-air="b" ${!ok || !rdA || ally || g2 < AIR.cost.b ? 'disabled' : ''} title="Mata 20% das tropas (floresta 12%, montanha 10%, deserto 25%) e avaria ferrovia e fortaleza; às vezes fábrica e universidade. Antiaéreo pode abater.">${iconImg('bomber', 15)} Bombardear ${AIR.cost.b}</button><button data-air="s" ${!ok || !rdA || g2 < AIR.cost.s ? 'disabled' : ''} title="Revela os setores ao redor por ${realTxt(25)}">${iconImg('spy', 15)} Espionar ${AIR.cost.s}</button></div>${ok ? `<div class="muted cdline" data-cd="a" data-x="${r.cx}" data-y="${r.cy}" style="font-size:var(--fs1)">${cdTxt('a', r)}</div>` : `<div class="muted" style="font-size:var(--fs1)">Fora do alcance do aeroporto (${Math.round(dm)} > ${AIR.R}).</div>`}`;
    }
  }
  if (!mine && humanNat && !spectOnly && !bloco(r.nat, humanNat)) {
    const sil = nations[humanNat].secs.filter((s) => s.silo);
    if (sil.length) {
      const dm = Math.min(...sil.map((s) => Math.hypot(wdx(s.cx, r.cx), s.cy - r.cy)));
      const alc = tkR(humanNat, 'm'),
        ok = dm <= alc,
        rd = sil.some((s) => (s.cd || 0) <= gt && Math.hypot(wdx(s.cx, r.cx), s.cy - r.cy) <= alc);
      h += `<div class="row"><button data-ms ${!ok || !rd || Math.floor(myGold) < MISS.cost ? 'disabled' : ''} title="Mata de 10% a 15% das tropas e avaria em um terço cada construção do setor (3 mísseis destroem). Antiaéreo inimigo pode abater. Alcance ${alc}.">${iconImg('missile', 15)} Lançar míssil ${MISS.cost}</button></div><div class="muted" style="font-size:var(--fs1)">${ok ? `<span class="cdline" data-cd="m" data-x="${r.cx}" data-y="${r.cy}">${cdTxt('m', r)}</span>` : 'Fora do alcance do seu silo mais próximo (' + Math.round(dm) + ' > ' + alc + ').'}</div>`;
    }
  }
  h += '</div></div>' + queueCards(r, mine, ecoOn());
  {
    // um botão integra de uma vez os setores ocupados que já podem: os da seleção, ou do país todo se só um setor está aberto
    const {oc, ok} = integList(),
      multiSel = selAll().length > 1,
      many = multiSel && oc.length > 0,
      todos = !multiSel && mine && oc.length > 1,
      txt = `🏛 Integrar ${ok.length} de ${oc.length}`,
      mb = $('#mvint');
    if (many || todos)
      h = h.replace(
        '<div class="scard sc2',
        `<div class="row"><button class="alt" data-integall ${ok.length ? '' : 'disabled'} title="60 de ouro e 5 de ferro por setor. Ficam de fora os agitados e os conquistados há pouco.">${txt} ${todos ? 'ocupados no país' : 'setores ocupados'}</button></div><div class="scard sc2`,
      );
    if (mb) {
      mb.style.display = many ? '' : 'none';
      mb.textContent = txt;
      mb.disabled = !ok.length;
    }
  }
  {
    // celular (sem a barra de construção): reconstruir os danificados da seleção
    const S = selAll(),
      dm = S.filter(avariado),
      b = $('#mvrec');
    b.style.display = S.length > 1 && dm.length && !spectOnly ? '' : 'none';
    b.textContent = `🛠 Reconstruir ${dm.length} de ${S.length}`;
  }
  if (!mine) h = h.replace('</div><div class="scard sc2', bombRow(r) + '</div><div class="scard sc2'); // no 1º card, fora da parte que recolhe
  if (seldmBtn()) h = h.replace('<div class="scard sc2', `<div class="row">${seldmBtn()}</div><div class="scard sc2`);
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
    const g = Math.floor(myGold),
      RP = recGet(rb),
      RQ0 = recQ(rb, 0),
      RQ = RQ0 && {...RQ0, w: RP.w, fr: RP.fr, fc: RP.fc, cost: RP.cost};
    bh =
      `<span class="st" class="muted" style="font-size:var(--fs2)">${li('pin', 14)} ${rn(rb)}</span><div class="row"><select id="rcsel" title="Quantas tropas recrutar por clique"><option value="0">Auto</option>${RECRUIT.opts.map((o) => `<option value="${o}" ${o === recSel ? 'selected' : ''}>+${o}</option>`).join('')}</select><button data-rc ${RP.n ? '' : 'disabled'} title="Recrutar ${RP.n} tropas: ${Math.ceil(RP.cost)} de ouro${RP.n < RP.w ? ` (pedido: ${RP.w}; ${RP.why})` : ''}&#10;• ${RQ ? recTip(RQ) : RECRUIT.gold + ' de ouro cada, sem limite por setor'}&#10;• Combate: até 3 dados por lado a cada 0,6 s&#10;• Terreno: decide os empates&#10;• Fortaleza: +1 no dado do defensor&#10;• Ataque acima de 3 para 1: menos baixas&#10;• Auto: conforme a população do setor">${li('swords', 15)}<span class="n"> Recrutar</span> +${RP.n} · ${EVUI.recMul() < 1 ? `<b style="color:#6ee787" title="Corrida armamentista">${Math.ceil(RP.cost)} ▼30%</b>` : Math.ceil(RP.cost)} ${li('coin', 14)}</button></div>${RQ ? recLine(RQ) : ''}${(() => {
        const dm = (mOn ? mSel : [rb]).filter(avariado),
          qt = mOn ? ` ${dm.length} danificado${dm.length > 1 ? 's' : ''}` : '',
          de = mOn && dm.length < mSel.length ? `(de ${mSel.length}) · ` : '';
        return dm.length
          ? `<div class="row"><button class="alt" data-recall style="white-space:nowrap" title="${mOn ? `${dm.length} de ${mSel.length} setores selecionados estão danificados. ` : ''}Reconstrói só os setores danificados; os inteiros são ignorados e não custam nada. O custo é aproximado.">🛠 Reconstruir${qt}<br>${de}~${reconEst(dm)} ${li('coin', 14)}</button></div>`
          : '';
      })()}` +
      (() => {
        const B = (k, tip, dis, c, lbl, ic = iconImg(k, 15)) =>
          `<button data-b="${k}" ${dis ? 'disabled' : ''} title="${tip}">${ic}<span class="n"> ${lbl}</span>${has(k) ? `<span class="bdone">✔ ${durOf(rb, k) && durOf(rb, k) < DUR.max ? Math.round(durOf(rb, k)) + '%' : 'Construído'}</span>` : `<span class="bmats" data-mk="${k}"></span>`}</button>`;
        const dep = (k, c, x, d) => B(k, `${MINE_NM[k]} ${c} de ouro + ${x}: ${d}`, has(k) || g < c, c, MINE_NM[k]);
        // categorias da barra de baixo: clicar numa mostra só as construções dela
        const CATS = [
          [
            'inf',
            '🏗',
            'Infraestrutura',
            [
              B(
                'rail',
                `Trilho ${COST.rail}: +50% de tropas e envio instantâneo entre setores ligados (avariado, o envio para até o reparo)`,
                has('rail') || g < COST.rail,
                COST.rail,
                'Trilho',
              ),
              B('port', `Porto ${COST.port}: ${OBRA_EXPL.port}`, noPort || g < COST.port, COST.port, 'Porto'),
              B(
                'fab',
                `Fábrica estatal ${COST.fab}: -15% no custo de recrutar e -12% nos mísseis/aviões (até 3 fábricas). Avariada, barateia menos. Alvo prioritário de bombas!`,
                has('fab') || g < COST.fab,
                COST.fab,
                'Fábrica',
              ),
              B(
                'uni',
                `Universidade ${COST.uni}: gera pontos de pesquisa para a árvore de tecnologia (🎓 no canto). Avariada, gera menos`,
                has('uni') || g < COST.uni,
                COST.uni,
                'Universidade',
              ),
            ],
          ],
          [
            'def',
            '🛡',
            'Defesa',
            [
              B('fort', `Fortaleza ${COST.fort}: ${OBRA_EXPL.fort}`, has('fort') || g < COST.fort, COST.fort, 'Fortaleza'),
              myTk.a > 0 || rb.aa
                ? B(
                    'aa',
                    `Antiaéreo ${COST.aa}. Abate mísseis contra setores seus e aliados num raio de ${tkR(humanNat, 'a')}. Também abate bombardeiros e paraquedistas. Avariado, abate menos`,
                    has('aa') || g < COST.aa,
                    COST.aa,
                    'Antiaéreo',
                  )
                : '',
              myTk.r > 0 || rb.radar
                ? B(
                    'radar',
                    `Radar ${COST.radar}. Revela setores inimigos num raio de ${tkR(humanNat, 'r')} (útil com névoa de guerra). Avariado, o raio encolhe`,
                    has('radar') || g < COST.radar,
                    COST.radar,
                    'Radar',
                  )
                : '',
            ],
          ],
          [
            'atk',
            '⚔',
            'Ataque',
            [
              B(
                'silo',
                `Silo ${COST.silo}. Lança mísseis que tiram um terço da durabilidade das construções e matam de 10% a 15% das tropas (alcance ${tkR(humanNat, 'm')}). Avariado, recarrega mais devagar`,
                has('silo') || g < COST.silo,
                COST.silo,
                'Silo',
              ),
              B(
                'air',
                `Aeroporto ${COST.air}. Lança bombardeiros e aviões espiões (alcance ${AIR.R}). Avariado, recarrega mais devagar`,
                has('air') || g < COST.air,
                COST.air,
                'Aeroporto',
              ),
              shipBtn(rb, g),
              ...landBtns(rb, true),
            ],
          ],
        ];
        if (ecoOn())
          CATS.push([
            'rec',
            '⛏',
            'Recursos',
            [
              B('farm', 'Fazenda 60 de ouro + 6 madeira: produz bastante alimento e faz a população do setor crescer 1,5x mais rápido', has('farm') || g < 60, 60, 'Fazenda'),
              dep('mfe', 90, '8 madeira', 'extrai ferro (precisa de depósito de ferro)'),
              dep('mca', 90, '8 madeira', 'extrai carvão (precisa de depósito de carvão)'),
              dep('poc', 100, '6 ferro', 'extrai petróleo (precisa de depósito de petróleo)'),
              dep('ser', 70, '3 ferro', 'corta madeira (só em setor de floresta)'),
            ],
          ]);
        bMenu = {rb, cats: CATS};
        if (!CATS.some((c) => c[0] === bCat)) bCat = null;
        const cur = CATS.find((c) => c[0] === bCat);
        bPopHtml = cur ? `<div class="row">${cur[3].join('')}</div>` : '';
        return `<div class="row bcats">${CATS.map(([k, ic, nm]) => `<button class="alt${k === bCat ? ' on' : ''}" data-cat="${k}">${ic}<span class="n"> ${nm}</span></button>`).join('')}</div>`;
      })() +
      `<div style="font-size:var(--fs1);color:#a9aca4;margin-top:6px">Trilho: +50% tropas e envio instantâneo entre setores ligados. Fortaleza: defesa +1 e mais tropas. Construção avariada rende menos. Porto: ouro e alcance marítimo.</div>`;
  }
  // só refaz o DOM quando algo mudou: recriar os botões a cada 0,25 s fazia o toque/clique se perder (no celular era preciso tocar várias vezes)
  const bbHtml = bh
      ? selAll().length > 1
        ? `<span class="hint" style="color:#9fd0ff">⛶ ${selAll().length} setores · </span>` + bh
        : bh
      : '<span class="hint">Selecione um setor seu para construir ou recrutar</span>',
    sigS = r.id + '|' + h.replace(/(class="[^"]*\bcdline\b[^"]*"[^>]*>)[^<]*(<b>[^<]*<\/b>[^<]*)*<\/div>/g, '$1</div>'), // o texto das contagens regressivas muda sozinho (400 ms) e não deve refazer os botões
    sigB = rb.id + '|' + bbHtml + '|' + bPopHtml + '|' + BAN.size + '|' + curSc + '|' + bCat,
    bb = $('#bbuild');
  if (!el._del) {
    // Integrar e cancelar fila: agem já no apertar (pointerdown) e valem para o setor aberto agora; o painel é refeito a cada poucos segundos e o clique (apertar+soltar) se perdia
    el._del = 1;
    const act = (b) => {
      if (!b || b.disabled || !inspectReg) return;
      if (b.hasAttribute('data-integall')) integAll();
      else if (b.hasAttribute('data-integ')) send({t: 'ecoi', r: inspectReg.id});
      else send({t: 'ecoc', r: inspectReg.id, i: +b.dataset.qc});
    };
    el.addEventListener('pointerdown', (e) => {
      const b = e.button === 0 && e.target.closest && e.target.closest('[data-integ],[data-integall],[data-qc]');
      if (!b) return;
      e.preventDefault();
      el._pdT = performance.now();
      act(b);
    });
    el.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('[data-integ],[data-integall],[data-qc]');
      if (b && !(el._pdT && performance.now() - el._pdT < 800)) act(b); // teclado / toque sem pointerdown
    });
  }
  if (el._h !== sigS) {
    el._h = sigS;
    el.innerHTML = h;
    el.querySelectorAll('.sct').forEach(
      (b) =>
        (b.onclick = () => {
          secCol = !secCol;
          el._h = null;
          updSector();
        }),
    );
    el.querySelectorAll('[data-pac]').forEach((b) => (b.onclick = () => send({t: 'pacify', r: r.id})));
    el.querySelectorAll('[data-crv]').forEach(
      (b) =>
        (b.onclick = async () => {
          const v = +b.dataset.crv;
          if (
            await pergunta({
              titulo: 'Criar o vassalo ' + nations[v].name + '?',
              texto: 'O território natal dele volta a existir como seu vassalo, pagando 20% de tributo. Cada setor fica com até 5 tropas; o resto continua seu.',
              sim: 'Criar vassalo',
            })
          )
            send({t: 'dip', k: 'crv', to: v});
        }),
    );
    el.querySelectorAll('[data-recon]').forEach((b) => (b.onclick = () => reconAll(r)));
    el.querySelectorAll('[data-bomb]').forEach(
      (b) =>
        (b.onclick = () => {
          tiroAuto(r.id);
          updSector();
        }),
    );
    el.querySelectorAll('[data-ms]').forEach((b) => (b.onclick = () => send({t: 'missile', r: r.id})));
    el.querySelectorAll('[data-air]').forEach((b) => (b.onclick = () => send({t: 'air', r: r.id, k: b.dataset.air})));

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
    bb.querySelectorAll('[data-cat]').forEach(
      (b) =>
        (b.onclick = () => {
          bCat = bCat === b.dataset.cat ? null : b.dataset.cat;
          bb._h = null;
          updSector();
        }),
    );
    bb.querySelectorAll('[data-rc]').forEach((b) => (b.onclick = () => recruit(rb)));
    ligaTerra(bb, rb);
    bb.querySelectorAll('[data-recall]').forEach((b) => (b.onclick = () => reconAll(rb)));
    const rs = bb.querySelector('#rcsel');
    if (rs)
      rs.onchange = () => {
        recSel = +rs.value;
        try {
          localStorage.setItem('war_recn', recSel);
        } catch (err) {
          regAviso('guardar war_recn', err);
        }
        rs.blur();
        updSector();
      };
  }
  {
    const pop = $('#bpop'),
      show = !!(mineB && bCat && bPopHtml);
    if (!show) pop.classList.remove('on');
    const pk = show ? rb.id + '|' + bPopHtml + '|' + BAN.size : '';
    if (show && pop._h !== pk) {
      pop._h = pk;
      pop.innerHTML = bPopHtml;
      ligaTerra(pop, rb);
      pop.querySelectorAll('[data-equip]').forEach((b) => (b.dataset.t0 = b.title || ''));
      if (BAN.size) {
        pop.querySelectorAll('[data-b]').forEach((b) => {
          if (BAN.has(b.dataset.b)) b.remove();
        });
        eraText(pop);
      }
      pop.querySelectorAll('[data-b]').forEach((b) => {
        b.dataset.t0 = b.title || '';
        b.onclick = () => {
          const k = b.dataset.b;
          bPopClose();
          build(rb, k);
          updSector();
        };
      });
      pop.querySelectorAll('[data-ship]').forEach((b) => (b.onclick = () => (bPopClose(), shipClick(rb), updSector())));
    }
    if (show) {
      pop.classList.add('on');
      bPopPlace();
    }
  }
  if (mineB) {
    const gg = Math.floor(myGold),
      fitTxt = (k) => {
        // seleção múltipla: quantos setores os recursos pagam, dos que podem receber
        if (!mOn || !k || k === 'ship') return '';
        const F = buildFit(mSel, k);
        return F.ok.length
          ? [
              `Constrói <b>${F.can} de ${mSel.length}</b> selecionados`,
              [F.ok.length < mSel.length ? 'só ' + F.ok.length + ' podem receber' : '', F.lim.length ? 'falta ' + F.lim.join(' e ') : ''].filter(Boolean).join('; '),
              F.can,
            ]
          : ['Nenhum setor pode receber', '', 0];
      };
    // custo de cada material, quanto você tem e quanto falta (só mexe no texto quando muda, sem refazer os botões)
    document.querySelectorAll('#bpop .bmats').forEach((sp) => {
      const k = sp.dataset.mk,
        ship = k === 'ship',
        un = k === 'tk' || k === 'art' ? LAND_UNITS[k] : null,
        gold = ship ? navyCfg().cost : un ? un.gold : COST[k] || {farm: 60, mfe: 90, mca: 90, poc: 100, ser: 70}[k] || 0,
        res = ecoOn() ? (ship ? navyCfg().eco : un ? {iron: un.iron} : BUILD_RES[k]) || {} : {},
        have = ECOS && ECOS.f ? {iron: ECOS.f[1], coal: ECOS.f[2], wood: ECOS.f[3], oil: ECOS.f[12] ?? 0} : {iron: 0, coal: 0, wood: 0, oil: 0},
        nm = {gold: 'ouro', iron: 'ferro', coal: 'carvão', wood: 'madeira', oil: 'petróleo'}, // vira ícone
        it = [['gold', gold, gg], ...Object.entries(res).map(([m, v]) => [m, v, have[m]])];
      const ft = fitTxt(k),
        html =
          (ft ? `<span class="bqt${ft[2] ? '' : ' no'}">${ft[0]}</span>` : '') +
          it.map(([m, v, h]) => `<span class="bm${h < v ? ' bad' : ''}">${recIc(nm[m])} ${h}/${v}${h < v ? ` <b>falta ${v - h}</b>` : ''}</span>`).join('');
      if (sp._h !== html) {
        sp._h = html;
        sp.innerHTML = html;
      }
    });
    document.querySelectorAll('#bbuild [data-b],#bbuild [data-rc],#bpop [data-b],#bpop [data-equip]').forEach((b) => {
      const c = b.dataset.equip
          ? LAND_UNITS[b.dataset.equip].gold
          : b.dataset.b
            ? COST[b.dataset.b] || {farm: 60, mfe: 90, mca: 90, poc: 100, ser: 70}[b.dataset.b] || 0
            : Math.ceil(recQ(rb, 0)?.u || recG()),
        poor = b.disabled && gg < c;
      b.classList.toggle('poor', poor);
      // seleção múltipla: vale a seleção inteira, não só o setor de referência (basta um poder receber)
      const noDep = ecoOn() && MINE_RES[b.dataset.b] && (mOn ? mSel : [rb]).every((x) => !mineOkC(x, b.dataset.b)),
        ft = b.querySelector('.bdone') ? '' : fitTxt(b.dataset.b || b.dataset.equip);
      if (b.dataset.equip && ft) b.disabled = !ft[2]; // vale a seleção inteira, não só o setor de referência
      b.classList.toggle('can', !!ft && ft[2] > 0);
      b.style.opacity = noDep || (ft && ft[0].startsWith('Nenhum')) ? 0.75 : '';
      if (poor) {
        b.style.setProperty('--p', Math.max(0, Math.min(100, (gg / c) * 100)) + '%');
        b.title = (b.dataset.t0 || '') + ` — faltam ${c - gg} de ouro`;
      } else {
        b.style.removeProperty('--p');
        b.title = b.dataset.t0 || '';
      }
      if (noDep) b.title = b.dataset.b === 'ser' ? 'Serraria só em setor de floresta' : 'Sem depósito deste recurso no setor (veja o modo de mapa Recursos)';
      if (ft) b.title += ` — ${ft[0].replace(/<\/?b>/g, '')}${ft[1] ? ' (' + ft[1] + ')' : ''}`;
    });
  }
  bbTipRefresh();
}
// menu Construir do celular (buildfab.js): as mesmas categorias e regras dos botões do computador, já com o motivo quando não dá para construir
let bMenu = null;
// lista flutuante de construções (acima do botão da categoria, fora do card)
let bPopHtml = '';
function bPopClose() {
  bCat = null;
  const p = $('#bpop');
  p.classList.remove('on');
  p._h = null;
  const bb = $('#bbuild');
  bb._h = null;
}
addEventListener('pointerdown', (e) => {
  if (bCat && !e.target.closest('#bpop,#bbuild [data-cat]')) {
    bPopClose();
    updSector();
  }
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && bCat) {
    e.stopImmediatePropagation(); // só fecha a lista: o setor continua selecionado
    bPopClose();
    updSector();
  }
});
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
cmenu.id = 'ctxmenu';
document.body.appendChild(cmenu);
propBox.id = 'props';
document.body.appendChild(propBox);
let propT = 0;
tdlg.id = 'tradeov';
tdlg.className = 'overlay';
document.body.appendChild(tdlg);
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
/* ---------- cor própria das nações (só neste navegador, ninguém mais vê) ---------- */
let colOv = {};
try {
  colOv = JSON.parse(localStorage.getItem('war_colov') || '{}') || {};
} catch (err) {
  regAviso('guardar war_colov', err);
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
  } catch (err) {
    regFalha('ranking', err);
  }
}
tdlg.addEventListener('pointerdown', (e) => {
  if (e.target === tdlg) tdlg.style.display = 'none';
});
tpbar.id = 'tpbar';
document.body.appendChild(tpbar);
/* ---------- menu / salas ---------- */
let roomTimer = null;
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
let claimId = ''; // sala em que se espera o anfitrião confirmar "sou eu, em outro aparelho"
function openSock(id, spec, first, claim) {
  const name = ($('#pname').value || 'Jogador').trim().slice(0, 16);
  let tok = '';
  try {
    tok = localStorage.getItem('war_tok_' + id) || '';
  } catch (err) {
    regAviso('guardar war_tok_', err);
  }
  const url =
    (location.protocol === 'https:' ? 'wss://' : 'ws://') +
    location.host +
    '/ws/' +
    id +
    '?name=' +
    encodeURIComponent(name) +
    (tok ? '&tok=' + encodeURIComponent(tok) : '') +
    (spec ? '&spec=1' : '') +
    (claim ? '&claim=1' : '') +
    contaQ();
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
    if (ev.code === 4002) return openSock(id, spec, true); // o anfitrião confirmou: entra com o código novo
    if (ev.code === 4003 || (claim && phase === 'menu')) {
      toMenu(ev.code === 4003 ? 'O anfitrião não confirmou que é você. Entre com outro nome.' : 'O pedido não foi enviado. Tente de novo.');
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
          const r = await fetch('/api/check/' + id + '?name=' + encodeURIComponent(name) + '&tok=' + encodeURIComponent(tok) + contaQ(), {signal: AbortSignal.timeout(6000)}); // sem prazo, um deploy no meio deixava a tela em "reconectando" para sempre
          if (r.status === 404) {
            toMenu('A sala não existe mais.');
            return;
          }
        } catch (err) {
          regAviso('reconectar', err);
        }
        if (ws === sock) openSock(id, spec, false);
      },
      Math.min(4000, 600 * rcN),
    );
  };
}
document.querySelectorAll('#vmodes button[data-vm]').forEach((b) => (b.onclick = () => setView(b.dataset.vm)));
document.querySelectorAll('#vmodes button[data-vm]').forEach((b) =>
  b.addEventListener('click', () => {
    $('#vmodes').classList.remove('open');
    $('#vmtog').setAttribute('aria-expanded', 'false');
  }),
);
$('#vmtog').onclick = () => {
  const o = $('#vmodes').classList.toggle('open');
  $('#vmtog').setAttribute('aria-expanded', o);
};
$('#secbody').addEventListener('click', (e) => {
  if (e.target.closest('.t') && matchMedia('(max-height:520px)').matches) document.body.classList.toggle('secfull');
});
// altura real da coluna inferior (send/build/ouro): tools, minimapa e avisos sobem junto, sem offsets fixos
new ResizeObserver(() => {
  document.body.style.setProperty('--bh', $('#botstack').offsetHeight + 'px');
  ajustaCards(); // o minimapa subiu ou desceu: o painel do setor acompanha no mesmo quadro
}).observe($('#botstack'));
// altura só da barra de baixo: o painel de nações termina acima dela (ela quebra em duas linhas em telas estreitas)
new ResizeObserver(() => $('#bbar').offsetHeight && document.body.style.setProperty('--bbh', $('#bbar').offsetHeight + 'px')).observe($('#bbar'));

let vmFullW = 0;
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
addEventListener('keydown', (e) => {
  if (!VOTE.el || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName)) return;
  const k = keyOf((e.key || '').toLowerCase());
  if (k !== 'y' && k !== 'n') return;
  e.preventDefault();
  csVoteCast(k === 'y' ? 1 : 0);
});
$('#pausebtn').onclick = () => {
  if (paused && !isHost) return toast('Só o anfitrião pode retomar a partida.');
  send({t: 'pause', v: !paused});
};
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
  } catch (err) {
    regAviso('guardar war_name', err);
  }
  let tok = '';
  try {
    tok = localStorage.getItem('war_tok_' + id) || '';
  } catch (err) {
    regAviso('guardar war_tok_', err);
  }
  let claim = false;
  $('#loadcancel').style.display = 'none';
  $('#loadtxt').textContent = 'ENTRANDO NA SALA…';
  showOverlay('loading');
  try {
    const r = await fetch('/api/check/' + id + '?name=' + encodeURIComponent(name) + '&tok=' + encodeURIComponent(tok) + contaQ());
    if (r.status === 404) {
      saveDrop(id);
      toMenu('Sala inexistente (ou já apagada pelo servidor).');
      return;
    }
    const j = await r.json();
    if (j.sair) {
      contaSair();
      toast('Sua conta saiu deste aparelho (a senha mudou ou o prazo venceu). Entre de novo pelo menu.');
    }
    if (
      j.reason === 'dono' &&
      !spec &&
      (await pergunta({titulo: 'É você?', texto: `"${name}" já joga nesta partida com ${j.nat} e está fora agora.`, sim: 'Sim, sou eu', nao: 'Não'}))
    ) {
      claim = true;
      claimId = id;
      $('#loadtxt').textContent = 'ESPERANDO O ANFITRIÃO CONFIRMAR QUE É VOCÊ…';
      $('#loadcancel').style.display = '';
    } else if (!j.ok) {
      const why =
        j.reason === 'pais'
          ? `"${name}" é nome de um país do jogo`
          : j.reason === 'em uso' || j.reason === 'dono'
            ? `Já existe um jogador chamado "${name}" nessa sala`
            : 'Digite um nome';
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
  openSock(id, spec, true, claim);
  history.replaceState(null, '', '/?r=' + id);
}
// sala aberta nesta aba: recarregar a página (F5) volta direto para ela; sair para o menu esquece
const AQUI = 'war_aqui';
function aquiMarca(spec) {
  try {
    if (phase === 'over') return sessionStorage.removeItem(AQUI); // partida acabou: F5 leva ao menu
    sessionStorage.setItem(AQUI, JSON.stringify({id: cfg.id, spec, nm: $('#pname').value, tut: TUT ? TUT.step : -1}));
  } catch (err) {
    regAviso('guardar partida', err);
  }
}
function aquiVolta(id) {
  let a = null;
  try {
    a = JSON.parse(sessionStorage.getItem(AQUI) || 'null');
  } catch (err) {
    regAviso('guardar partida', err);
  }
  // só ao recarregar: aba duplicada copia a marca e tiraria a original da sala
  const nav = performance.getEntriesByType('navigation')[0];
  if (!a || a.id !== id || !((nav && nav.type === 'reload') || document.wasDiscarded)) return false;
  if (a.nm) $('#pname').value = a.nm;
  if (a.tut >= 0) TUT = {auto: 1, step: a.tut, did: {}};
  join(id, a.spec);
  return true;
}
function toMenu(msg) {
  try {
    sessionStorage.removeItem(AQUI);
  } catch (err) {
    regAviso('guardar partida', err);
  }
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
  claimsShow([]);
  saveBtnUpd();
  updKeys();
  if (TUT) tutEnd();
  props.clear();
  renderProps();
  worldReady = false;
  queue = [];
  players = [];
  humanNat = 0;
  snap = null;
  document.body.classList.remove('playing', 'botsonly');
  for (const id of ['#selbar', '#hud', '#side', '#bbar']) $(id).style.display = 'none';
  paused = false;
  document.body.classList.remove('paused');
  $('#pausetag').style.display = 'none';
  if (viewMode !== 'normal') setView('normal');
  hideMenu();
  for (const id of ['#resov', '#plov', '#dipov', '#helpov', '#rtip']) if ($(id)) $(id).style.display = 'none'; // janelas da partida não ficam por cima do menu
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
  mg.fillStyle = light ? '#aad2ec' : '#11140f';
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
    // cópias do mundo que o quadrado cobre, mesmo a parte que já saiu da tela com o mapa andando pela borda
    copias = (a, b, c, p) => {
      const o = [];
      for (let i = Math.floor((a - c) / p) - 1; i <= Math.ceil((b - c) / p); i++) o.push(i * p);
      return o;
    },
    cxs = copias(x0, x1, rc.left + cam.x, P),
    cys = copias(y0, y1, rc.top + cam.y, Q);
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
  setSel(set, last);
}
// troca a seleção de setores (quadrado, desenho)
function setSel(set, last) {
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
    if (drag && drag.draw && drag.moved) drawCancel(drag.draw);
    drag = null;
    ord = null;
    clearTimeout(lp);
    return;
  }
  if (e.button === 0 && phase === 'play' && alvoOn()) {
    drag = {x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false, btn: 0, order: null, draw: drawStart(e, true, true)};
    return;
  }
  if (e.button === 0 && phase === 'play' && humanNat && !spectOnly && (drawOn() || (MV.sel && !MV.on && e.pointerType !== 'mouse'))) {
    // desenhar para selecionar (desenho.js); toque sem arrastar continua marcando um setor
    drag = {x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false, btn: 0, order: null, draw: drawStart(e, MV.sel || e.shiftKey)};
    return;
  }
  // com Mover ligado (celular) ou navio à espera do destino, o toque é o alvo: não troca de país
  if (e.button === 0 && godOn() && !MV.on && !navyPicking()) {
    const g0 = regionAt(e);
    if (g0 && g0.nat > 0 && !(nations[g0.nat] && nations[g0.nat].neutral)) godFocus(g0.nat);
  }
  drag = {x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false, btn: e.button, order: null};
  if (e.button === 0 && (e.ctrlKey || e.shiftKey) && e.pointerType === 'mouse' && phase === 'play' && humanNat && !spectOnly) {
    // Ctrl/Shift+arrastar = quadrado de seleção (Ctrl substitui, Shift soma); Shift+clique = marca/desmarca um setor
    const base = new Set(e.shiftKey ? (multi.size ? multi : selReg && selReg.nat === humanNat ? [selReg.id] : []) : []);
    drag.marq = {x: e.clientX, y: e.clientY, base, sh: e.shiftKey, n: -1};
    return;
  }
  if (e.button === 0 && phase === 'play' && humanNat && !spectOnly && e.pointerType === 'mouse' && !TOUCH && !MV.on && !MV.rd && !ordensAtivo()) {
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
  if (drag && drag.draw && drag.moved) drawCancel(drag.draw);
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
  if (drag && drag.draw) {
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) <= 6) return;
    drag.moved = true;
    $('#tip').style.display = 'none';
    drawMove(drag.draw, e);
    return;
  }
  if (drag && drag.marq) {
    const q = drag.marq;
    q.px = e.clientX;
    q.py = e.clientY;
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
  if (r && phase !== 'menu' && natCard.style.display !== 'block' && !(GOV.card && !picking() && phase === 'play')) {
    t.style.display = 'block';
    t.style.left = e.clientX + 14 + 'px';
    t.style.top = e.clientY + 14 + 'px';
    t.innerHTML = picking()
      ? `<b>${nations[r.nat].name}</b>${nations[r.nat].pl ? ' · 👤 ' + nations[r.nat].pl : ''}${r.cap ? ' · ★ ' + (r.capName || 'capital') : ''}${cfg?.mil && !nations[r.nat].neutral ? '<br>🎓 ' + (techLinha(r.nat) || 'começa sem pesquisas') : ''}${vasIni.has(r.nat) ? '<br>⛓ começa como vassalo de ' + nations[vasIni.get(r.nat)].name : ''}`
      : `<b>${nations[r.nat].name}</b> · ${rn(r)}${r.cap ? ' ★' : ''}${r.armies < 0 ? '' : ` · ${Math.floor(r.armies)} tropas`}${vassalDica(r.nat, {nations, eu: humanNat, gt})
          .map((x) => '<br>' + x)
          .join('')}${aliancaDica(r.nat, {nations, eu: humanNat, gt})
          .map((x, i) => (i ? '<br>' : '<br><br>') + x)
          .join('')}`;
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
  if (d && d.draw && d.moved) return drawEnd(d.draw);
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
      const n = sendTroopsMany(L, r, pct);
      if (n) toast('⚔ Frente: ' + n + ' setor(es) da fronteira enviaram tropas para ' + rn(r));
      else if (!L.length) toast('Nenhum setor seu faz fronteira com ' + rn(r));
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
      const vao = L.filter((x) => x !== r && (L.length === 1 || linkOk(x, r)));
      if (vao.length) sendTroopsMany(vao, r, pct, L.filter((x) => x !== r).length - vao.length);
      else toast('Nenhum dos setores selecionados alcança esse destino');
      selReg = multi.size > 1 ? selReg : null;
      inspectReg = r;
      updSector();
    }
    return;
  }
  if (!d || d.moved) return;
  if (d.btn === 2) {
    if (alvoOn()) return;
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
  if (alvoOn()) return void (r && alvoToca(r));
  if (navyPicking()) {
    navyPickAt(e, cam, r);
    return;
  }
  if (!r) return;
  if (tradePick && tradePick.toca && tradePick.toca(r.id)) return;
  if (tradePick && !tradePick.view) {
    const mine = tradePick.side === 'give';
    const s = r.nat !== (mine ? humanNat : tradePick.other) ? null : mine ? tradePick.give : tradePick.get;
    if (!s) toast('Agora marque só setores ' + (mine ? 'seus' : 'de ' + (nations[tradePick.other] || {}).name));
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
  if (ordensClick(r)) return; // fila de ordens ou aviso no mapa
  if (SBT.tool && cfg.sandbox && isHost) {
    if (SBT.tool === 1) sbSend({k: 'own', r: r.id, nat: +$('#sbnat').value});
    else sbSend({k: 'arm', r: r.id, n: +$('#sbn').value || 1});
    return;
  } // sandbox: ferramenta de mapa
  if (MV.sel && !MV.on) {
    if (r.nat !== humanNat) return toast(MV.rd ? 'Marque só setores seus' : 'Marque só setores seus; depois toque em ➜ Mover');
    multiSet(r, !(multi.size ? multi.has(r.id) : selReg === r));
    if (!multi.size && selReg === r && !selAll().length) selReg = null;
    inspectReg = selReg;
    updSector();
    updMv();
    return;
  } // toque: modo de seleção múltipla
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
  navyHover(e, cam);
  const r = regionAt(e);
  themedCursor(r);
  if (phase === 'play' && !picking() && !drag && !ord && noNumero(r, e)) {
    hideNatCard();
    $('#tip').style.display = 'none';
    motAlvo('tropas', r.id, e.clientX, e.clientY, 350, 0, true);
    return;
  }
  if (motMapa()) motSai();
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
    ncT = setTimeout(() => showNatCard(nid, e.clientX, e.clientY), GOV.card ? 120 : 380);
  } else if (natCard.style.display === 'block') showNatCard(nid, e.clientX, e.clientY);
});
// celular: soltar o dedo em movimento contava como "arremesso" da página, e o navegador engolia o próximo toque em qualquer botão por ~1 s
cv.addEventListener('touchmove', (e) => e.cancelable && e.preventDefault(), {passive: false});
cv.addEventListener('pointerdown', hideNatCard);
cv.addEventListener('pointerleave', () => {
  hideNatCard();
  if (motMapa()) motSai();
});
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
// quem navega com Tab usa Enter/Espaço para apertar o botão em foco; os atalhos do jogo só valem para quem usa o mouse
let kbNav = false;
window.__ver = VER; // vai junto no registro de erros
initKeys();
initModal(); // depois das teclas personalizadas (que podem usar o Esc) e antes dos atalhos do jogo
initPerfil();
initOrdens({
  send,
  toast,
  esc: (s) => chEsc(s),
  avisa: (x, rid) => toast(x, null, 'aviso', rid),
  regiao: (id) => regions[id],
  tela: (r) => {
    // posição na tela da cópia do mapa (ele dá a volta) mais perto do meio
    const volta = (v, p, meio) => ((((v - meio + p / 2) % p) + p) % p) - p / 2 + meio;
    return [volta(cam.x + r.cx * cam.k, W * cam.k, cw / 2), volta(cam.y + r.cy * cam.k, H * cam.k, ch / 2)];
  },
  pct: () => pct,
  eu: () => humanNat,
  sel: () => selReg,
  pode: () => phase === 'play' && humanNat > 0 && !spectOnly,
});
initConforto({
  playing: () => phase === 'play' || phase === 'over',
  pan: (dx, dy) => {
    if (drag && !drag.order && !drag.marq && !drag.draw) {
      if (drag.moved) return; // já está arrastando o próprio mapa: a borda brigaria com a mão
      drag.cx += dx;
      drag.cy += dy;
    }
    cam.x += dx;
    cam.y += dy;
    clampCam();
    camT = performance.now();
    if (drag && drag.draw && drag.moved) drawPan(drag.draw, dx, dy);
    const q = drag && drag.marq;
    if (q && q.px !== undefined) {
      // o canto inicial do quadrado de seleção fica preso ao mapa
      q.x += dx;
      q.y += dy;
      if (drag.moved) marqUpd(q, q.px, q.py);
    }
  },
});
addEventListener('keydown', (e) => e.key === 'Tab' && (kbNav = true), true);
addEventListener('pointerdown', () => (kbNav = false), true);
addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (kbNav && (e.key === 'Enter' || e.key === ' ') && ['BUTTON', 'A'].includes(e.target.tagName)) return;
  const k = keyOf((e.key || '').toLowerCase()),
    play = phase === 'play';
  if (!k) return; // atalho desligado ou trocado (⚙ Jogabilidade)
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
    // card lateral aberto: Esc fecha só ele
    if (tdlg.style.display === 'flex' && tdlg.classList.contains('ver')) return void (tdlg.style.display = 'none');
    if (navyCancel()) return;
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
  } else if (k === 'e' && play && humanNat) {
    $('#bdraw').click();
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
  } else if (play && humanNat && !spectOnly && k === 'x') {
    if (!e.repeat) alvoStart();
  } else if (play && humanNat && !spectOnly && k === 'r') {
    if (!e.repeat) (MV.rd === 'to' ? rdGo : rdBtn).segura(); // segurar R = segurar o botão
  } else if (play && humanNat && selReg && selReg.nat === humanNat && ['f', 'p'].includes(k)) {
    build(selReg, {f: 'fort', p: 'port'}[k]);
  } else return;
  if (k.startsWith('arrow') || k === '+' || k === '-') e.preventDefault();
});
// garante que a lista de propostas não cubra a faixa do evento nem o painel do setor (o tamanho dos dois varia com o texto/tela).
// A conta parte do lugar sem o desvio: desfazer e medir de novo fazia o card pular quando o sistema reduz animações (a medida vinha atrasada)
let propDx = 0,
  propDy = 0,
  propFim = 0;
setInterval(() => {
  const p = document.getElementById('props');
  if (!p || p.offsetParent === null || !document.body.classList.contains('playing')) return;
  const rk = document.getElementById('rank').getBoundingClientRect(),
    pr = rk.width && rk.left > innerWidth / 2 ? Math.round(innerWidth - rk.left + 10) : 10;
  p.style.setProperty('--pr', pr + 'px');
  const r = p.getBoundingClientRect(),
    [ax = 0, ay = 0] = getComputedStyle(p)
      .translate.split(' ')
      .map((v) => parseFloat(v) || 0),
    base = {left: r.left - ax, top: r.top - ay, w: r.width, h: r.height};
  let dx = 0,
    dy = 0;
  const bate = (id) => {
    const o = document.getElementById(id);
    if (!o) return null;
    const q = o.getBoundingClientRect(),
      x = base.left + dx,
      y = base.top + dy;
    return q.height && x < q.right + 6 && x + base.w > q.left && y < q.bottom + 6 && y + base.h > q.top ? q : null;
  };
  // abaixo da faixa do evento e à direita do painel do setor; duas voltas porque desviar de um pode cair no outro
  for (let volta = 0; volta < 2; volta++) {
    for (const id of ['evbar', 'tools']) {
      const e = bate(id);
      if (e) dy = e.bottom + 8 - base.top;
    }
    const h = bate('secinfo');
    if (h) {
      const d = h.right + 12 - base.left;
      if (base.left + d + base.w < innerWidth - 300) dx = d;
      else dy = h.bottom + 8 - base.top;
    }
    const m = bate('mini');
    if (m) dx = m.right + 12 - base.left;
  }
  propFim = base.top + dy + base.h;
  if (Math.abs(dx - propDx) < 1 && Math.abs(dy - propDy) < 1) return;
  propDx = dx;
  propDy = dy;
  p.style.translate = dx + 'px ' + dy + 'px';
}, 400);
// avisos do centro abaixo do card de propostas, e painel do setor terminando antes do minimapa
function ajustaCards() {
  const B = document.body,
    larga = B.classList.contains('playing') && B.classList.contains('art') && !B.classList.contains('tmv') && !B.classList.contains('sheet'),
    p = $('#props'),
    c = $('#toasts'),
    si = $('#secinfo'),
    mi = $('#mini');
  const top =
    larga && p.offsetParent !== null && p.getBoundingClientRect().right > innerWidth / 2 - 190 && p.getBoundingClientRect().left < innerWidth / 2 + 190
      ? Math.round(propFim + 10) + 'px'
      : '';
  if (c._top !== top) {
    c._top = top;
    if (top) c.style.setProperty('top', top, 'important');
    else c.style.removeProperty('top');
  }
  const max = larga && si.offsetParent !== null && mi.offsetHeight ? Math.max(90, Math.round(mi.getBoundingClientRect().top - si.getBoundingClientRect().top - 10)) + 'px' : '';
  if (si._max !== max) {
    si._max = max;
    if (max) si.style.setProperty('max-height', max, 'important');
    else si.style.removeProperty('max-height');
  }
}
setInterval(ajustaCards, 400);
addEventListener('resize', ajustaCards);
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
  const art = document.body.classList.contains('art'); // barra no estilo novo: só o número de tropas, ao lado do ENVIAR
  if (multi.size > 1 && selAll().length > 1)
    t = `<b style="color:#fff">${selAll().length}</b> setores · ${sendMode === 'qty' ? 'quantidade fixa' : Math.round(pct * 100) + '% de cada'}`;
  else if (!r) t = art ? 'selecione um setor' : TOUCH ? 'Selecione um setor seu' : 'Selecione um setor seu (Ctrl+arrastar ou Shift+clique = vários)';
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
    t = mx >= 1 ? (art ? `<b>${sendQty}</b> tropas` : `Enviará <b style="color:#fff">${sendQty}</b> de ${Math.floor(r.armies)} tropas`) : 'Tropas insuficientes';
  } else {
    const n = Math.floor((r.armies - 1) * pct);
    t =
      n >= 1
        ? art
          ? `<b>${n}</b> tropas`
          : `Enviará <b style="color:#fff">${n}</b> de ${Math.floor(r.armies)} tropas`
        : art
          ? 'sem tropas'
          : `Tropas insuficientes para ${Math.round(pct * 100)}%`;
  }
  if (e._t !== t) {
    e._t = t;
    e.innerHTML = t;
  }
  document.body.classList.toggle('selown', !!humanNat && phase === 'play');
}
setInterval(updSendN, 250);
// barra de envio: tanques e artilharia vão junto? quantos?
const levarBox = document.createElement('div');
levarBox.id = 'levar';
$('#sendp').appendChild(levarBox);
function levarInfo(k) {
  // quantos há (no setor com mais) e quantos iriam no envio atual
  const S = multi.size > 1 ? selAll() : selReg ? [selReg] : [],
    meus = S.filter((r) => humanNat && r.nat === humanNat && r[k]);
  if (!meus.length) return null;
  const r = meus.reduce((a, b) => (b[k] > a[k] ? b : a)),
    f = sendMode === 'qty' ? Math.min(1, sendQty / Math.max(1, r.armies - 1)) : pct;
  return {tem: r[k], vao: levar[k] === null ? Math.round(r[k] * f) : Math.min(levar[k], r[k])};
}
function updLevar() {
  const h = ['tk', 'art']
    .map((k) => {
      const i = levarInfo(k);
      if (!i) return '';
      const nm = landName(k, curSc),
        off = levar[k] === 0;
      return `<span class="lv${off ? ' off' : ''}"><button class="alt" data-lv="${k}" data-a="liga" aria-pressed="${!off}" title="${nm}: ${off ? 'não vão junto (clique para levar)' : 'vão junto, por terra ou mar; não vão de avião (clique para deixar no setor)'}">${arteSvg(landIc(k), 18)}</button><button class="alt" data-lv="${k}" data-a="-1" title="Levar menos" aria-label="Levar menos ${nm}">−</button><b title="Quantos vão${multi.size > 1 ? ', por setor' : ''} / quantos há">${i.vao}/${i.tem}</b><button class="alt" data-lv="${k}" data-a="1" title="Levar mais" aria-label="Levar mais ${nm}">+</button></span>`;
    })
    .join('');
  if (levarBox._h !== h) levarBox.innerHTML = levarBox._h = h;
}
levarBox.addEventListener('click', (e) => {
  const b = e.target.closest('button'),
    k = b?.dataset.lv,
    i = k && levarInfo(k);
  if (!i) return;
  if (b.dataset.a === 'liga') levar[k] = levar[k] === 0 ? null : 0;
  else levar[k] = Math.max(0, Math.min(i.tem, i.vao + +b.dataset.a));
  updLevar();
});
setInterval(updLevar, 250);
document.querySelectorAll('#pcts button').forEach(
  (b) =>
    (b.onclick = () => {
      pct = +b.dataset.p / 100;
      syncPct();
    }),
);
document.querySelectorAll('#contSeg button').forEach((b) => (b.onclick = () => document.querySelectorAll('#contSeg button').forEach((x) => x.classList.toggle('on', x === b))));
document.querySelectorAll('#fogSeg button').forEach((b) => (b.onclick = () => document.querySelectorAll('#fogSeg button').forEach((x) => x.classList.toggle('on', x === b))));
document.querySelectorAll('#milSeg button').forEach((b) => (b.onclick = () => document.querySelectorAll('#milSeg button').forEach((x) => x.classList.toggle('on', x === b))));
document.querySelectorAll('#hbSeg button').forEach((b) => (b.onclick = () => document.querySelectorAll('#hbSeg button').forEach((x) => x.classList.toggle('on', x === b))));
document.querySelectorAll('#extSeg button').forEach((b) => (b.onclick = () => document.querySelectorAll('#extSeg button').forEach((x) => x.classList.toggle('on', x === b))));
document.querySelectorAll('#ecoSeg button').forEach((b) => (b.onclick = () => document.querySelectorAll('#ecoSeg button').forEach((x) => x.classList.toggle('on', x === b))));
document.querySelectorAll('#evSeg button').forEach((b) => (b.onclick = () => document.querySelectorAll('#evSeg button').forEach((x) => x.classList.toggle('on', x === b))));
document.querySelectorAll('#hbSeg button').forEach((b) => {
  const f = b.onclick;
  b.onclick = () => {
    f();
    halDesc();
  };
});
// alianças e vassalos, históricos ou do mundo atual: explica quem é aliado ou vassalo de quem
function halDesc() {
  const el = $('#halDesc'),
    s = SCN[$('#scSel').value];
  if (!el) return;
  const on = document.querySelector('#hbSeg .on').dataset.f === '1',
    nome = (k) => (s && s.nat[k] && s.nat[k].name) || k;
  el.innerHTML =
    on && (!s || s.blocs)
      ? `<div style="margin-top:3px">${s ? 'Os membros começam aliados. As alianças acabam aos 10 min.' : 'Os membros começam aliados por 30 min. <b>Defesa mútua:</b> quem declara guerra a um país entra em guerra com todos os aliados dele nesta lista.'}</div>` +
        (s ? s.blocs : REAIS).map(([n, ks]) => `<div style="margin-top:3px"><b>🤝 ${n}:</b> ${ks.map(nome).join(', ')}</div>`).join('') +
        '<div style="margin-top:6px">Os vassalos começam pagando 20% ao suserano e seguindo as guerras dele. Podem lutar pela independência.</div>' +
        ((s ? s.vas : VAS_REAIS) || []).map(([l, vs]) => `<div style="margin-top:3px"><b>⛓ ${nome(l)}:</b> ${vs.map(nome).join(', ')}</div>`).join('')
      : '';
}
document.querySelectorAll('#tlSeg button').forEach((b) => (b.onclick = () => document.querySelectorAll('#tlSeg button').forEach((x) => x.classList.toggle('on', x === b))));
document.querySelectorAll('#velSeg button').forEach((b) => (b.onclick = () => document.querySelectorAll('#velSeg button').forEach((x) => x.classList.toggle('on', x === b))));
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
    const th = $('#mtheater'),
      opt = ss.options[ss.selectedIndex],
      yr = ((opt && opt.textContent.match(/\b(1[5-9]\d\d|20\d\d)\b/)) || [''])[0];
    if (th) th.innerHTML = `<div class="th"><span>Teatro de operações</span><span>${yr}</span></div>` + (s ? s.desc : 'Mundo atual: fronteiras e setores de hoje.');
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
  // cartões de cenário (o select continua existindo, escondido, e manda em tudo)
  const cards = $('#sccards'),
    drawCards = () => {
      cards.innerHTML = [...ss.options]
        .map((o) => {
          const y = (o.textContent.match(/\b(1[5-9]\d\d|20\d\d)\b/) || [''])[0],
            nm = o.textContent.replace(/\s*[(—–-].*$/, '').trim() || o.textContent;
          return `<button type="button" class="sccard${o.value === ss.value ? ' on' : ''}" data-v="${o.value}" title="${o.textContent}"><span class="y">${y || 'Hoje'}</span><span class="t">${nm}</span></button>`;
        })
        .join('');
      cards.querySelectorAll('.sccard').forEach(
        (b) =>
          (b.onclick = () => {
            ss.value = b.dataset.v;
            ss.onchange();
          }),
      );
    },
    oc = ss.onchange;
  ss.onchange = () => {
    oc();
    drawCards();
  };
  drawCards();
}
// resumo das opções avançadas, visível mesmo com o bloco recolhido
const advSum = () => {
  const on = (s) => $(s + ' .on');
  $('#madvsum').textContent = [
    'Velocidade ' + on('#velSeg').textContent,
    on('#fogSeg').dataset.f === '1' ? 'Névoa ligada' : 'Sem névoa',
    ...(on('#tlSeg').dataset.t !== '0' ? ['Limite de ' + on('#tlSeg').textContent] : []),
    ...(on('#extSeg').dataset.f === '1' ? ['Recompensa de extinção'] : []),
    ...(on('#contSeg').dataset.f === '1' ? ['Recompensa por continente'] : []),
    on('#milSeg').dataset.f === '1' ? 'Preparo militar real' : 'Todos começam sem pesquisa',
    on('#evSeg').dataset.f === '1' ? 'Com eventos' : 'Sem eventos',
    on('#ecoSeg').dataset.f === '1' ? 'Economia avançada' : 'Economia clássica',
    ...(on('#hbSeg').dataset.f !== '1' ? [] : !$('#scSel').value ? ['Alianças e vassalos reais'] : SCN[$('#scSel').value].blocs ? ['Alianças e vassalos históricos'] : []),
    on('#botSeg').dataset.b === '1' ? 'Com bots' : 'Nações neutras',
    'Bots: agressividade ' + on('#diffSeg').textContent.toLowerCase(),
    $('#scSel').selectedOptions[0]?.textContent || '',
  ].join(' · ');
};
for (const ev of ['click', 'change']) $('#madv').addEventListener(ev, advSum);
advSum();
ligaPreset();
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
// sair no meio da partida pede confirmação; quem só assiste não perde nada e sai direto
$('#menu').onclick = async () => {
  if (
    phase === 'play' &&
    !spectOnly &&
    !(await pergunta({
      titulo: 'Sair da partida?',
      texto: 'Seu país fica sem o seu comando. Enquanto a sala existir, dá para voltar por "Entrar em sala já existente".',
      sim: 'Sair',
      nao: 'Continuar jogando',
      perigo: true,
    }))
  )
    return;
  if (phase === 'play' || phase === 'over') toMenu();
};
$('#leave').onclick = () => toMenu();
$('#endmenu').onclick = () => toMenu();
$('#again').onclick = () => send({t: 'again'});
$('#endcont').onclick = () => send({t: 'cont'});
$('#joincode').onclick = () => {
  if (!semNome(() => $('#joincode').click())) join($('#code').value);
};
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
$('#loadcancel').onclick = () => toMenu('');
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
    } catch (err) {
      regAviso('guardar war_bat', err);
    }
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
          } catch (err) {
            regAviso('guardar war_batask', err);
          }
          setTimeout(() => toast('🔋 Bateria baixa. Ative a <b>Economia de bateria</b> em ⚙ para jogar por mais tempo.'), 4000);
        }
      });
  } catch (err) {
    regAviso('guardar war_batask', err);
  }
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
  gr.addColorStop(0, '#191d17');
  gr.addColorStop(1, '#363a34');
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
  } catch (err) {
    regAviso('imagem do resultado', err);
  }
  g.fillStyle = '#ffd84a';
  g.font = '700 64px Georgia,serif';
  g.fillText('WAR', 210, 125);
  g.fillStyle = '#a9aca4';
  g.font = '28px system-ui,sans-serif';
  g.fillText('conquista de territórios em tempo real', 212, 170);
  g.fillStyle = '#fff';
  g.font = '700 56px system-ui,sans-serif';
  g.fillText('Você foi convidado!', 60, 280);
  g.fillStyle = '#ffd84a';
  g.font = '700 46px system-ui,sans-serif';
  g.fillText((cfg.name || 'Sala de guerra').slice(0, 28), 60, 345);
  g.fillStyle = '#d0d4ca';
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
} catch (err) {
  regAviso('guardar war_mtheme', err);
}
let layout = 'padrao',
  uiTheme = 'azul';
try {
  layout = localStorage.getItem('war_layout') || 'padrao';
  uiTheme = localStorage.getItem('war_ui') || 'azul';
} catch (err) {
  regAviso('guardar war_layout', err);
}
function setLayout(v) {
  if (!['padrao', 'compacto', 'esp', 'foco'].includes(v)) v = 'padrao';
  layout = v;
  for (const k of ['compacto', 'esp', 'foco']) document.body.classList.toggle('lay-' + k, v === k);
  document.querySelectorAll('.laysel button').forEach((b) => b.classList.toggle('on', b.dataset.lay === v));
  try {
    localStorage.setItem('war_layout', v);
  } catch (err) {
    regAviso('guardar war_layout', err);
  }
  try {
    resize();
  } catch (err) {
    regFalha('redimensionar', err);
  }
}
function setUiTheme(v) {
  if (!['azul', 'mil', 'car'].includes(v)) v = 'azul';
  uiTheme = v;
  for (const k of ['mil', 'car']) document.body.classList.toggle('ui-' + k, v === k);
  document.querySelectorAll('.uisel button').forEach((b) => b.classList.toggle('on', b.dataset.ui === v));
  try {
    localStorage.setItem('war_ui', v);
  } catch (err) {
    regAviso('guardar war_ui', err);
  }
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
  } catch (err) {
    regAviso('guardar war_mtheme', err);
  }
  try {
    updLegend();
  } catch (err) {
    regFalha('legenda', err);
  }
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
  } catch (err) {
    regAviso('guardar war_theme', err);
  }
  $('#btheme').innerHTML = li(light ? 'moon' : 'sun', 18);
  mapDirty = true;
}
initChatui();
requestAnimationFrame((t) => {
  last = t;
  requestAnimationFrame(draw);
});
/* ---------- tutorial guiado (sala solo, nações neutras) ---------- */
let TUT = null;
const TUTS = [
  [
    '<b>Bem-vindo!</b> Este é o <b>seu país</b> (a cor mais destacada). Os números nos setores são as <b>tropas</b>. Arraste o fundo ou leve o mouse até a <b>borda da tela</b> para andar pelo mapa; a roda (ou a pinça) dá zoom. Clique num setor <b>seu</b> para selecioná-lo: o painel mostra terreno, mão de obra e o que há nele. Use <b>Próximo ▸</b> para pular um passo.',
    () => selReg && selReg.nat === humanNat,
  ],
  [
    'Agora <b>recrute</b>: o botão na barra de baixo mostra o <b>total de tropas</b> e o <b>preço real</b> em ouro 💰. Primeiro vão os <b>reservistas</b> (🪖, baratos e rápidos), depois os <b>civis</b> (👷, mais caros e demorados). Os recrutas saem da <b>população</b> do setor, entram numa <b>fila</b> (✕ cancela) e treinam mais devagar <b>sob ataque</b>.',
    () => TUT.did.recruit,
  ],
  [
    'Hora de <b>atacar</b>: <b>arraste</b> do seu setor até um setor <b>vizinho de outra cor</b> (no celular: <b>➜ Mover</b>, toque no destino e confirme). A barra <b>Enviar</b> escolhe a porcentagem (teclas 1 a 9 e 0) e mostra quantas tropas vão. <b>Alt+arrastar</b> ataca com toda a fronteira. Cada batalha dura no máximo <b>10 segundos</b>; se não houver caminho, o motivo aparece na tela.',
    () => TUT.did.send,
  ],
  [
    '<b>Reforçar</b>: arraste de um setor seu até outro <b>seu</b>, mesmo longe. As tropas andam <b>setor por setor</b> (chegam na hora com <b>trilho</b> nos dois). Com <b>aeroporto</b> na origem elas voam direto para qualquer setor seu. Por mar, saem de um <b>porto</b>; alguns <b>estreitos</b> e lagos dá para atravessar sem ele.',
    () => TUT.did.move || !(humanNat && nations[humanNat].secs.length > 2),
  ],
  [
    '<b>Vários setores de uma vez</b>: aperte <b>E</b> (ou o botão ✏) e <b>desenhe</b> uma linha em volta dos seus setores. Também dá com <b>Ctrl+arrastar</b> (quadrado) e <b>Shift+clique</b> (marca um a um). No celular, toque em <b>✏</b> ou <b>⛶ Vários</b>: um dedo desenha, dois movem o mapa. Depois recrute, construa, mova ou integre todos juntos. <b>Esc</b> limpa.',
    () => multi.size > 1,
  ],
  [
    '<b>⚖ Redistribuir</b> (tecla <b>R</b>): <b>segure 1 segundo</b> para dividir as tropas por igual no país todo, ou só entre os setores selecionados. Com um <b>toque curto</b> você escolhe: marque <b>de onde tirar</b>, toque em <b>Próximo</b>, marque <b>para onde enviar</b> e segure o botão.',
    () => TUT.did.redist,
  ],
  [
    '<b>Construir</b>: com um setor seu selecionado, escolha na barra de baixo: <b>Trilho</b> (+50% tropas e envio instantâneo), <b>Fortaleza</b> (defesa), <b>Porto</b> (ouro e mar), <b>Fábrica estatal</b> (recrutar e armas mais baratos) ou <b>Universidade</b> (pesquisa). Com vários setores, o botão diz <b>em quantos</b> dá para construir. No celular: segure <b>Construir</b>, arraste até a obra e solte. <b>🛠 Reconstruir</b> conserta só os danificados.',
    () => TUT.did.build,
  ],
  [
    'Tropas <b>comem</b>: veja 🌾 <b>alimentos</b> na barra de cima (e 🔩 ferro, ⚫ carvão, 🪵 madeira, 🛢 petróleo). <b>🏛 Economia</b> mostra reservas, recursos e todas as filas. <a href="/economia.html" target="_blank" rel="noopener" style="color:#f0bf5c">Ver o diagrama de como tudo funciona</a>.',
    () => ecoModalOpen() || !ecoOn(),
  ],
  [
    '<b>Fazenda</b> 🌾 produz comida e faz a população crescer mais rápido. <b>Minas/poços</b> ⛏ dão ferro, carvão e petróleo só onde há <b>depósito</b> (modo de mapa <b>Recursos</b>); a <b>serraria</b> só em floresta. Se faltar comida as tropas definham. Construa uma delas.',
    () => !ecoOn() || TUT.did.farm,
  ],
  [
    '<b>Setor conquistado</b> fica <b>ocupado</b>: rende pouco, pode revoltar e só libera recrutas <b>aos poucos</b>. Quando estiver estável, clique em <b>🏛 Integrar</b> (60 de ouro + 5 de ferro) e a ocupação acaba; com vários selecionados, um botão integra <b>todos os que já podem</b>. Contra revoltas: <b>guarnição</b>, <b>fortaleza</b> ou <b>Pacificar</b>. Ícones ⚠ ❗ 🔥 avisam o risco.',
    () => TUT.did.integ,
  ],
  [
    'Setor com <b>porto</b>? Construa um <b>navio de guerra</b> ⚓ e escolha o <b>posto</b> dele no mar ou num setor litorâneo. Passe o mouse no navio: a área marcada é exatamente onde ele atira. Ele afunda navios e tropas que <b>cruzam o mar</b>, nunca setores em terra, e gasta petróleo ao navegar.',
    () => TUT.did.ship || !(humanNat && nations[humanNat].secs.some((r) => r.port && r.coastal && !r.lake)),
  ],
  [
    '<b>Armas de longo alcance</b>: o <b>silo</b> lança <b>mísseis</b> e o <b>aeroporto</b> faz <b>bombardeio</b>, <b>espionagem</b> e <b>paraquedistas</b>, sempre em setores dentro do alcance. Selecione o alvo e lance; o painel mostra o ⏳ tempo até o próximo. O <b>antiaéreo</b> derruba parte do que chega e o <b>radar</b> revela setores inimigos.',
    () => false,
  ],
  [
    '<b>Pesquisa</b>: aperte <b>Q</b> (ou o botão <b>Pesquisa</b>). São 8 ramos com níveis 1 a 3, pagos com <b>pontos</b> das universidades (até 4 contam): <b>Infantaria, Blindados e Defesa</b> reduzem suas baixas, <b>Logística</b> acelera as tropas e <b>Indústria</b> barateia o recrutamento. O nível 1 de Radar e Antiaéreo libera essas construções.',
    () => $('#resov').style.display === 'flex' || TUT.did.res,
  ],
  [
    '<b>Modos de mapa</b> (<b>M</b> ou menu <b>Modos</b>): Terrenos, Construções, Tropas, Guerra, Diplomático, Crescimento, População, Clima e Recursos. Cada modo tem sua <b>legenda</b> no canto. Experimente trocar o modo agora.',
    () => viewMode !== 'normal' || TUT.did.view,
  ],
  [
    '<b>Diplomacia</b>: <b>botão direito</b> numa nação (toque longo no celular) ou o painel <b>Nações</b>. Há <b>aliança</b> e <b>não agressão</b> (30 min cada, com quantos países quiser), <b>ajuda militar</b> e <b>troca</b> de setores e ouro. <b>G</b> lista seus acordos e quanto falta para cada um acabar.',
    () => false,
  ],
  [
    '<b>Guerra</b>: aqui no treino você ataca à vontade, mas nas partidas normais só se invade um país depois de <b>declarar guerra</b>: <b>segure 1 segundo</b> o botão no menu da nação. Nos primeiros <b>10 min</b> ninguém pode declarar.',
    () => false,
  ],
  [
    '<b>Paz</b>: no menu do país em guerra, <b>🕊 Enviar tratado de paz</b>. Escolha <b>Paz como está</b> ou <b>📜 Impor exigências</b>: setores (no máximo metade), ouro, recursos, <b>tributo</b> por alguns minutos e 10, 20 ou 30 min sem guerra. A janela mostra a <b>chance</b> de um bot aceitar; um jogador pode aceitar, recusar ou fazer <b>contraproposta</b>.',
    () => false,
  ],
  [
    '<b>Capital</b> ★ rende mais ouro e tropas; perdê-la custa 25% das tropas e metade do ouro. <b>Eventos mundiais</b> (guerra, crise, desastres) aparecem numa faixa no topo e afetam o mapa. Observe também o 🔔 <b>sino</b>: guarda os avisos recentes.',
    () => false,
  ],
  [
    '<b>Jogar com amigos</b>: quem cria a sala pode pôr <b>limite de tempo</b> (30 min, 1 h ou 2 h); no fim vence quem tiver a maior parte do mundo. Dá para <b>entrar com a partida em andamento</b>: você assume um país de bot e fica <b>10 min protegido</b>. O <b>chat</b> tem <b>Sala</b>, <b>Aliados</b> e <b>Privado</b>.',
    () => false,
  ],
  [
    '<b>Seu jeito de jogar</b>: na engrenagem ⚙ você <b>troca ou desliga os atalhos</b>, ajusta o volume, o tamanho das letras, o tema, os gráficos e o <b>lugar dos painéis</b>, e desliga o mapa que anda pela borda. A aba <b>Versões</b> conta o que mudou em cada atualização. <b>V</b> esconde os painéis, <b>H</b> abre a ajuda completa e <b>Esc</b> fecha qualquer janela.',
    () => false,
  ],
  ['Pronto! 🎉 Você vence ao dominar <b>40% do mundo</b> (a terra dos aliados não soma). Boa sorte, comandante!', () => false],
];
function tutStart() {
  TUT = {auto: 1, step: 0, did: {}};
  createRoom({name: 'Tutorial', tutorial: true, bots: false, goal: 40, fog: false, diff: 'easy'});
}
function tutSeen(o) {
  if (!TUT || TUT.auto) return;
  const t = o && o.t;
  if (t === 'recruit') TUT.did.recruit = 1;
  else if (t === 'send') {
    const d = regions[o.to];
    if (d && d.nat === humanNat) TUT.did.move = 1;
    else TUT.did.send = 1;
  } else if (t === 'build') {
    TUT.did.build = 1;
    if (['farm', 'mfe', 'mca', 'poc', 'ser'].includes(o.b)) TUT.did.farm = 1;
  } else if (t === 'redist') TUT.did.redist = 1;
  else if (t === 'ecoi') TUT.did.integ = 1;
  else if (t === 'shipb') TUT.did.ship = 1;
}
function tutShow(i) {
  if (!TUT) return;
  TUT.step = i;
  aquiMarca(spectOnly);
  const el = $('#tut');
  el.style.display = 'block';
  el.classList.remove('ok');
  $('#tuttxt').innerHTML = TUTS[i][0];
  $('#tutstep').textContent = 'Passo ' + (i + 1) + ' de ' + TUTS.length;
  $('#tutskip').textContent = i === TUTS.length - 1 ? 'Terminar' : 'Pular tutorial';
  $('#tutnext').style.display = i === TUTS.length - 1 ? 'none' : '';
  $('#tutprev').style.display = i === 0 ? 'none' : '';
}
function tutEnd() {
  TUT = null;
  if (phase !== 'menu') aquiMarca(spectOnly);
  $('#tut').style.display = 'none';
}
initLayout();
$('#layedit').onclick = () => {
  if (!document.body.classList.contains('playing')) return toast('Entre numa partida para personalizar as posições.', null, 'warn');
  if (!layoutEdit(true)) return toast('Disponível no layout Padrão, em telas largas.', null, 'warn');
  $('#gearx').click();
};
$('#layrst').onclick = layoutResetAll;
initPanelsui(); // entrada direta vinda da lista de salas de outro PC da rede
window.__dbg = {
  MV,
  folhaInfo,
  divisasInfo,
  setView,
  noMapa,
  cercaInfo,
  showNatMenu,
  allied,
  setGt: (v) => (gt = v), // só para os testes de tela
  navyDbg,
  flip,
  regPaths,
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
  openTrade,
  openUlt,
  alertScan,
  setPaused,
  get inspectReg() {
    return inspectReg;
  },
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
  get gt() {
    return gt;
  },
  get marches() {
    return marches;
  },
  noMapa,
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

// ligações usadas pelos módulos extraídos (importação circular)
export {
  aquiVolta,
  glOK,
  fReg,
  glG,
  glTex,
  fDisp,
  glHl,
  hi32,
  natRGB,
  C_LAND,
  TERC,
  grayc,
  fogOn,
  fogLit,
  pixProv,
  C_COAST,
  C_FOC,
  C_FOCB,
  C_WHITE,
  darken,
  putRect,
  hiC,
  style,
  fitK,
  GFX,
  gfx,
  provPath,
  landPath,
  multi,
  dpr,
  _cfl,
  FL,
  hoverReg,
  ord,
  endWin,
  smoke,
  spark,
  ring,
  fxSpr,
  logs,
  ntfU,
  ntfAdd,
  markNat,
  flip,
  repaintReg,
  SZ,
  techs,
  RECRUIT,
  EVUI,
  ws,
  tutSeen,
  sendMode,
  sendQty,
  curWl,
  recSel,
  MISS,
  AIR,
  FXI,
  LAND,
  disp,
  newbies,
  lateOk,
  curSc,
  selT,
  toggleEcoModal,
  ecoModalOpen,
  refreshEcoModal,
  updSector,
  bMenu,
  eraText,
  COST,
  MINE_RES,
  mineOkC,
  build,
  buildFit,
  equipar,
  ctState,
  focusCont,
  sampleHist,
  updGone,
  setFocus,
  allied,
  isHist,
  isReal,
  friendlyC,
  lordK,
  lords,
  vassalsOf,
  colOv,
  cssRGB,
  refreshColors,
  ecoOn,
  myGold,
  myInc,
  toMenu,
  selAll,
  BAN,
  bMenuGet,
  buildFrom,
  realNat,
  BI,
  BLD,
  BLW,
  ECOS,
  FA,
  FH,
  FLB,
  FR,
  FW,
  GOV,
  IND,
  S,
  TECH,
  techLinha,
  techName,
  TOUCH,
  TUT,
  TUTS,
  VMS,
  VNM,
  akey,
  alertC,
  allyExp,
  bL,
  bL1,
  cam,
  cfg,
  ch,
  ctx,
  cw,
  fLand,
  fightAt,
  flagImg,
  focusBox,
  focusCore,
  focusNat,
  gt,
  hist,
  humanNat,
  inspectReg,
  isHost,
  join,
  light,
  mapTheme,
  marches,
  me,
  myRp,
  myTk,
  natBox,
  nations,
  nb1,
  nb2,
  pacts,
  passes,
  pct,
  phase,
  players,
  reg,
  regions,
  resize,
  rn,
  scars,
  selReg,
  send,
  setMapTheme,
  setTheme,
  setView,
  showNatMenu,
  showOverlay,
  spectOnly,
  tA,
  tB,
  techBan,
  toast,
  totalLand,
  truces,
  wars,
  setSel,
  updMv,
  copyIdy,
  naps,
  tutEnd,
  tutShow,
  tutStart,
  updLegend,
  updRoomBar,
  viewMode,
  vis,
  visible,
  warpX,
  warpY,
  zoomAt,
};

initA11y();
initDica();

export function redesenhar() {
  mapDirty = true;
}
