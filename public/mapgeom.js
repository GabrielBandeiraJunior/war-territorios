// Módulo extraído de client.js (geometria do contorno do mapa). Usa o estado do client.js por importação circular (ligações vivas).
import {W, H} from './world.js';
import {BI, BLW, FA, FH, FLB, FR, FW, IND, S, bL, bL1, fLand, nb1, nb2, reg, tA, tB, vis, warpX, warpY} from './client.js';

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

export {blurWin, buildChains, contour, labelPath, upWin};
