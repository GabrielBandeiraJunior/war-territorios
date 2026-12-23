// separado do client.js
import {labelPath} from './mapgeom.js';
import {wdx, W, H} from './world.js';
import {cv} from './dom.js';
import {allied, peaceC} from './estado.js';
import {GFX, cam, ch, cw, disp, dpr, fitK, focusBox, gfx, humanNat, landPath, multi, natBox, nations, phase, provPath, regions, selReg, style} from './client.js';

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

/* ---------- câmera / canvas ---------- */
const ctx = cv.getContext('2d'),
  mapC = document.createElement('canvas'),
  mctx = mapC.getContext('2d');
const minK = () => fitK * GFX[gfx].minZ;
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
const selAll = () => {
  if (multi.size > 1) return [...multi].map((i) => regions[i]).filter((r) => r && r.nat === humanNat);
  return selReg && selReg.nat === humanNat ? [selReg] : [];
};
const relC = {t: -1e9, al: [], en: [], dm: []};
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

export {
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
  numSprite,
  provLines,
  relC,
  relUpdate,
  selAll,
  terPat,
  terPatterns,
  txtSpr,
  visible,
};
