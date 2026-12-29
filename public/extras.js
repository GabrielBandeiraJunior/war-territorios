// separado do client.js
import {regFalha} from './registro.js';
import {updRank, updHud} from './painelsetor.js';
import {bloco, lordK, lords, friendlyC, wars, akey, rn, linkOk, peaceC} from './estado.js';
import {chEsc} from './chatui.js';
import {vassalDica} from './vassaldica.js';
import {aliancaDica} from './aliancadica.js';
import {$, cv} from './dom.js';
import {W, H} from './world.js';
import {cssRGB} from './rede.js';
import {
  FL,
  GOV,
  LAND,
  _cfl,
  cam,
  ch,
  curSc,
  cw,
  disp,
  endWin,
  focusNat,
  fxSpr,
  gt,
  hoverReg,
  humanNat,
  marches,
  nations,
  ord,
  phase,
  regions,
  ring,
  selReg,
  smoke,
  spark,
  totalLand,
  visible,
} from './client.js';

/* ===== extras (futuro): bandeiras, frentes, rotas, explosões, alertas, cartão de nação, espectador, replay ===== */
const fightAt = new Map(),
  scars = [],
  _flagC = new Map(),
  _flagU = new Map();
const markFight = (id) => fightAt.set(id, performance.now());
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
    D = '#1d211b',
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
let HF = null, // bandeiras da época de cada cenário (hflags.js: {cenário: {nome da nação: webp}})
  hfAsked = false;
// só baixa quando a sala é de um cenário histórico
function loadHF() {
  if (hfAsked) return;
  hfAsked = true;
  import('./hflags.js')
    .then((m) => {
      HF = m.HFLAGS;
      _flagU.clear();
      try {
        updRank();
        updHud();
      } catch (err) {
        regFalha('ranking', err);
      }
    })
    .catch(() => (hfAsked = false));
}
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
function showNatCard(nid, x, y) {
  const n = nations[nid];
  if (!n || !n.secs.length || phase !== 'play') {
    natCard.style.display = 'none';
    return;
  }
  const rel =
    !humanNat || nid === humanNat
      ? ''
      : lords.get(nid) === humanNat
        ? '⛓ seu vassalo'
        : lords.get(humanNat) === nid
          ? '⛓ seu suserano'
          : bloco(nid, humanNat)
            ? '🤝 aliado'
            : friendlyC(nid, humanNat)
              ? '🕊 em paz (tratado)'
              : wars.has(akey(nid, humanNat))
                ? '⚔ em guerra'
                : 'sem guerra';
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
  const hr = hoverReg >= 0 ? regions[hoverReg] : null,
    secLine =
      hr && hr.nat === nid && !nt
        ? `<div class="ncl" style="border-bottom:1px solid #4a4e46;padding-bottom:4px;margin-bottom:4px"><span>${rn(hr)}${hr.cap ? ' ★' : ''}</span>${hr.armies < 0 ? '' : `<b>${Math.floor(hr.armies)} tropas</b>`}</div>`
        : '';
  natCard.innerHTML =
    secLine +
    `<div class="nch">${nt ? '' : flagImg(nid)}<div><b>${n.name}</b>${nt ? '<br><small>ninguém governa: é só ocupar</small>' : n.pl ? `<br><small>👤 ${chEsc(n.pl)}</small>` : n.bot ? '<br><small>🤖 bot</small>' : ''}</div></div><div class="ncl"><span>Mundo</span><b>${((n.cells / totalLand) * 100).toFixed(1)}%</b></div><div class="ncl"><span>Setores</span><b>${n.secs.length}</b></div>${vis ? `<div class="ncl"><span>Tropas${vis < n.secs.length ? ' (visíveis)' : ''}</span><b>${tr}</b></div>` : ''}${al && !nt ? `<div class="ncl"><span>Aliados</span><b>${chEsc(al)}</b></div>` : ''}${lords.get(nid) ? `<div class="ncl"><span>${lordK.get(nid) === 2 ? 'Fantoche de' : 'Vassalo de'}</span><b>${chEsc(nations[lords.get(nid)].name)}</b></div>` : ''}${rel && !nt ? `<div class="ncl"><b>${rel}</b></div>` : ''}`;
  const vas = vassalDica(nid, {nations, eu: humanNat, gt});
  if (vas.length)
    natCard.insertAdjacentHTML(
      'beforeend',
      `<div style="border-top:1px solid #4a4e46;margin-top:4px;padding-top:4px;max-width:260px;font-size:var(--fs1)">${vas.join('<br>')}</div>`,
    );
  const ali = aliancaDica(nid, {nations, eu: humanNat, gt});
  if (ali.length)
    natCard.insertAdjacentHTML(
      'beforeend',
      `<div style="border-top:1px solid #4a4e46;margin-top:4px;padding-top:4px;max-width:260px;font-size:var(--fs1)">${ali.join('<br>')}</div>`,
    );
  $('#tip').style.display = 'none';
  natCard.style.display = 'block';
  const w = natCard.offsetWidth,
    h = natCard.offsetHeight;
  natCard.style.left = Math.max(6, Math.min(innerWidth - w - 6, x + 18)) + 'px';
  natCard.style.top = Math.max(6, Math.min(innerHeight - h - 6, y + 18)) + 'px';
}
// cursor temático
const CUR_ATK =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'><circle cx='16' cy='16' r='9' fill='none' stroke='%23ff4b3a' stroke-width='2.5'/><path d='M16 2v9M16 21v9M2 16h9M21 16h9' stroke='%23ff4b3a' stroke-width='2.5'/></svg>\") 16 16,crosshair";
const CUR_REI = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'><circle cx='16' cy='16' r='11' fill='none' stroke='%2366e59a' stroke-width='2.5'/><path d='M9 16h12M17 11l5 5-5 5' fill='none' stroke='%2366e59a' stroke-width='2.5'/></svg>") 16 16,alias`;
function themedCursor(r) {
  let c = '';
  if (GOV.cursor && phase === 'play' && humanNat) {
    if (ord) c = r && r !== ord.src ? (r.nat === humanNat ? CUR_REI : CUR_ATK) : CUR_ATK;
    else if (selReg && selReg.nat === humanNat && r && r !== selReg && linkOk(selReg, r)) c = r.nat === humanNat ? CUR_REI : peaceC(r.nat, humanNat) ? 'not-allowed' : CUR_ATK;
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
      if (b && b.nat === humanNat && m.nat !== humanNat && !bloco(m.nat, humanNat) && !l.includes(b)) l.push(b);
    }
  }
  alertC.l = l;
  underAtk = l.length;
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
const replayPara = () => (rpl.play = false);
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

export {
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
};
