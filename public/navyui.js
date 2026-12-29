// Interface da marinha (branch futuro): navios e tiros no mapa, painel "Frota" e escolha do setor que o navio vai guardar.
// O estado vem do servidor ({t:'sh', l:[[id,nat,hp,x,y,tx,ty,navegando,setor ou -1]]} e {t:'sf'} para cada salva); as regras ficam em src/navy.js.
import {vel} from './vel.js';
import {NAVY, NAVYC, navyKey} from './navydata.js';
import {W, wdx} from './world.js';
const escN = (s) => String(s).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
import {sample} from './audio.js';
import {layoutPlace} from './layout.js';

let ships = [];
let shots = [];
let pickId = 0;
let H = null; // ligações com o client.js: {send, toast, sfx, spark, ring, sc, human, nations, regions, phase}
const IMG = {};
let loaded = false;
let panelSig = '';
// área exata de tiro: raios a partir do ponto (x, y) até o alcance R ou a primeira terra (como seaLos em src/navy.js: a terra colada no alvo, 1,5 célula, é ignorada)
const covC = new Map();
function coverage(x, y, R) {
  const LAND = H && H.land && H.land();
  if (!LAND) return null;
  const key = Math.round(x * 2) + ',' + Math.round(y * 2) + ',' + R,
    hit = covC.get(key);
  if (hit) return hit;
  const Hh = LAND.length / W,
    pts = [],
    N = 240;
  for (let a = 0; a < N; a++) {
    const ang = (a / N) * Math.PI * 2,
      cx = Math.cos(ang),
      cy = Math.sin(ang);
    let d = 0;
    for (let t = 0.5; t <= R; t += 0.5) {
      const gx = ((Math.floor(x + cx * t) % W) + W) % W,
        gy = Math.floor(y + cy * t);
      if (gy < 0 || gy >= Hh || LAND[gy * W + gx]) {
        d = Math.min(R, t - 0.5 + 1.5);
        break;
      }
      d = t;
    }
    pts.push([cx * d, cy * d]);
  }
  if (covC.size > 200) covC.clear();
  covC.set(key, pts);
  return pts;
}
function covPath(ctx, x, y, R, k, pts) {
  ctx.beginPath();
  if (!pts) return ctx.arc(x, y, R * k, 0, 7);
  pts.forEach((p, i) => (i ? ctx.lineTo(x + p[0] * k, y + p[1] * k) : ctx.moveTo(x + p[0] * k, y + p[1] * k)));
  ctx.closePath();
}
let hoverPt = null; // ponto do mar sob o mouse durante a escolha do posto (coordenadas do mundo)

export function navyInit(h) {
  H = h;
}
export function navyLoad() {
  if (loaded) return;
  loaded = true;
  for (const k in NAVY) {
    IMG[k] = new Image();
    IMG[k].src = 'navio-' + k + '.webp';
  }
}
export const navyCfg = () => NAVY[navyKey(H ? H.sc() : '')];
export function navySet(l) {
  const t0 = performance.now(),
    old = new Map(ships.map((s) => [s.id, s]));
  ships = (l || []).map(([id, nat, hp, x, y, tx, ty, sail, at]) => {
    const o = old.get(id);
    return {id, nat, hp, x, y, tx, ty, sail: !!sail, at, t0, ang: o ? o.ang : 0};
  });
  if (pickId && !ships.some((s) => s.id === pickId)) pickId = 0;
}
// esquece navios, tiros e escolha de posto (ao sair da partida)
export function navyReset() {
  shipCard(null);
  ships = [];
  shots = [];
  pickId = 0;
  hoverPt = null;
  panelSig = '';
}
export const navyCount = (nat) => ships.filter((s) => s.nat === nat).length;
export const navyDbg = () => ({ships, nshots}); // só para testes no navegador
let nshots = 0;
export function navyShot(m) {
  nshots++;
  shots.push({a: m.a, b: m.b, k: m.k, t0: performance.now()});
  if (shots.length > 40) shots.shift();
  if (H && m.k === 2) H.ring(m.a[0], m.a[1], '#ff5a3a', 5);
}
export const navyPicking = () => pickId > 0;
export function navyCancel() {
  if (!pickId) return false;
  pickId = 0;
  panelSig = '';
  return true;
}
const worldPt = (e, cam) => [((((e.clientX - cam.x) / cam.k) % W) + W) % W, (e.clientY - cam.y) / cam.k];
let mouse = null; // posição do mouse na tela (para mostrar o círculo só ao passar sobre o navio)
let lastNear = false;
// card com a nação dona do navio ao passar o mouse (fixo acima da barra de envio, sobre o mapa: não cobre nenhum painel)
function shipCard(s) {
  let el = document.getElementById('shipcard');
  if (!s) {
    if (el) el.style.display = 'none';
    return;
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'shipcard';
    el.className = 'panel';
    el.style.cssText =
      'position:absolute;left:50%;transform:translateX(-50%);bottom:150px;z-index:8;padding:8px 12px;font-size:13px;display:none;pointer-events:none;align-items:center;gap:10px;white-space:nowrap';
    document.body.appendChild(el);
  }
  const n = H.nations()[s.nat],
    cfg = navyCfg();
  el.innerHTML = `${H.flagImg(s.nat)}<div><b>${n ? escN(n.name) : '?'}</b><br><small>${cfg.name} · ${cfg.ship}<br>Vida ${Math.round(s.hp)}/${cfg.hp}</small></div>`;
  el.style.display = 'flex';
}
let panelHover = 0; // navio sob o mouse no painel Frota
export function navyHover(e, cam) {
  mouse = [e.clientX, e.clientY];
  panelHover = 0; // o mouse está no mapa, não no painel (evita círculo preso quando o painel é redesenhado sob o mouse)
  if (ships.length) {
    // pede redesenho só quando o mouse entra/sai de um navio
    const k = cam.k,
      len = Math.max(24, Math.min(70, k * 5)),
      hs = ships.find((s) => {
        const [wx, wy] = pos(s, performance.now()),
          dx = ((((wx * k + cam.x - e.clientX) % (W * k)) + W * k * 1.5) % (W * k)) - W * k * 0.5;
        return Math.hypot(dx, wy * k + cam.y - e.clientY) <= Math.max(14, len * 0.6);
      }),
      near = !!hs;
    shipCard(hs);
    if (near !== lastNear) {
      lastNear = near;
      if (H) H.dirty();
    }
  }
  hoverPt = pickId ? worldPt(e, cam) : null;
}
// clique no mapa durante a escolha do posto: qualquer ponto do mar, ou um setor litorâneo (r = setor sob o clique, se houver)
export function navyPickAt(e, cam, r) {
  if (r && !r.coastal) {
    H.toast('⚓ Esse setor é interior: escolha um ponto do mar ou um setor litorâneo');
    return;
  }
  const [x, y] = worldPt(e, cam);
  H.send(r ? {t: 'shipg', id: pickId, r: r.id} : {t: 'shipg', id: pickId, x: +x.toFixed(2), y: +y.toFixed(2)});
  pickId = 0;
  panelHover = 0;
  hoverPt = null;
  panelSig = '';
  H.toast('⚓ Navio a caminho do posto: ele protege a área do círculo');
}
// canhão (só nas Guerras Napoleônicas): disparo no navio e impacto no alvo, só o que está na tela; mais alto se é do jogador
export function navySound(m) {
  if (!H || m.k === 2 || H.sc() !== 'nap') return;
  const v = H.view(),
    Wk = W * v.cam.k,
    vis = (p) => {
      let sx = (((p[0] * v.cam.k + v.cam.x) % Wk) + Wk) % Wk;
      if (sx > v.cw + 60) sx -= Wk;
      const sy = p[1] * v.cam.k + v.cam.y;
      return sx > -60 && sx < v.cw + 60 && sy > -60 && sy < v.ch + 60;
    },
    mine = m.n === H.human();
  if (vis(m.a)) sample('navio-canhao.ogg', mine ? 0.75 : 0.4);
  if (m.k < 2 && vis(m.b)) sample('navio-impacto.ogg', mine ? 0.6 : 0.3, 0.45);
}
const pos = (s, now) => {
  if (!s.sail) return [s.x, s.y];
  const dx = wdx(s.x, s.tx),
    dy = s.ty - s.y,
    d = Math.hypot(dx, dy) || 1,
    st = Math.min(d, (navyCfg().spd * vel() * Math.max(0, now - s.t0)) / 1000);
  return [s.x + (dx / d) * st, s.y + (dy / d) * st];
};

// desenho no mapa (chamado uma vez por cópia do mundo; coordenadas de tela já com cam)
export function navyDraw(ctx, o) {
  if (!ships.length) return;
  if (!['play', 'over'].includes(H.phase())) return navyReset(); // sala nova/menu: nada de navio da partida anterior
  const {k, cam, now, cw, ch} = o,
    cfg = navyCfg(),
    im = IMG[navyKey(H.sc())];
  for (const s of ships) {
    const [wx, wy] = pos(s, now),
      x = wx * k + cam.x,
      y = wy * k + cam.y;
    let ang = s.ang;
    if (s.sail) ang = Math.atan2(s.ty - s.y, wdx(s.x, s.tx));
    s.ang = ang;
    const len = Math.max(24, Math.min(70, k * 5)),
      RR = cfg.R * k;
    if (x < -RR || y < -RR || x > cw + RR || y > ch + RR) continue;
    const mine = s.nat === H.human(),
      col = H.nations()[s.nat].color;
    // círculo da área protegida (tudo o que for inimigo dentro dele leva tiro): só ao passar o mouse sobre o navio (ou no painel) ou ao escolher o posto
    const over = mouse && Math.hypot(mouse[0] - x, mouse[1] - y) <= Math.max(14, len * 0.6);
    if (over || pickId === s.id || panelHover === s.id) {
      ctx.save();
      covPath(ctx, x, y, cfg.R, k, coverage(wx, wy, cfg.R));
      ctx.fillStyle = mine ? 'rgba(120,220,255,.07)' : 'rgba(255,90,70,.06)';
      ctx.fill();
      ctx.setLineDash([9, 7]);
      ctx.lineWidth = pickId === s.id ? 3 : 1.8;
      ctx.strokeStyle = mine ? 'rgba(120,220,255,.85)' : 'rgba(255,100,80,.7)';
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(x, y);
    if (s.sail) {
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.lineWidth = Math.max(2, len * 0.12);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-Math.cos(ang) * len * 0.5, -Math.sin(ang) * len * 0.5);
      ctx.lineTo(-Math.cos(ang) * len * 1.3, -Math.sin(ang) * len * 1.3);
      ctx.stroke();
    }
    ctx.rotate(ang);
    const flip = Math.cos(ang) < 0;
    if (im && im.complete && im.naturalWidth) {
      const h = (len * im.naturalHeight) / im.naturalWidth;
      ctx.shadowColor = 'rgba(255,255,255,.75)';
      ctx.shadowBlur = 5;
      ctx.drawImage(im, -len / 2, -h / 2, len, h);
      ctx.shadowBlur = 0;
    } else {
      ctx.fillStyle = col;
      ctx.fillRect(-len / 2, -len * 0.1, len, len * 0.2);
    }
    ctx.restore();
    // bandeira da nação + barra de vida
    const by = y - Math.max(12, len * 0.5),
      fc = H.flag(s.nat),
      fw = 20,
      fh = 13;
    if (fc.complete && fc.naturalWidth) ctx.drawImage(fc, x - len * 0.42 - fw - 2, by - fh / 2, fw, fh);
    ctx.lineWidth = mine ? 2 : 1;
    ctx.strokeStyle = mine ? '#ffd84a' : 'rgba(255,255,255,.8)';
    ctx.strokeRect(x - len * 0.42 - fw - 2, by - fh / 2, fw, fh);
    const f = Math.max(0, Math.min(1, s.hp / cfg.hp)),
      bw = len * 0.8;
    ctx.fillStyle = 'rgba(11,15,10,.85)';
    ctx.fillRect(x - len * 0.3 - 1, by - 3, bw * 0.75 + 2, 7);
    ctx.fillStyle = f > 0.5 ? '#6ee787' : f > 0.25 ? '#ffd84a' : '#ff6a5a';
    ctx.fillRect(x - len * 0.3, by - 2, bw * 0.75 * f, 5);
    void flip;
  }
  if (pickId && hoverPt) {
    const sh = ships.find((q) => q.id === pickId);
    if (sh) {
      const [wx, wy] = pos(sh, now),
        hx = (wx + wdx(wx, hoverPt[0])) * k + cam.x,
        hy = hoverPt[1] * k + cam.y;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(wx * k + cam.x, wy * k + cam.y);
      ctx.lineTo(hx, hy);
      ctx.setLineDash([10, 7]);
      ctx.strokeStyle = 'rgba(120,220,255,.7)';
      ctx.lineWidth = 2;
      ctx.stroke();
      covPath(ctx, hx, hy, cfg.R, k, coverage(wx + wdx(wx, hoverPt[0]), hoverPt[1], cfg.R));
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = 'rgba(120,220,255,.1)';
      ctx.fill();
      ctx.restore();
    }
  }
  // salvas
  shots = shots.filter((q) => now - q.t0 < 700);
  for (const q of shots) {
    const t = Math.max(0, now - q.t0) / 700; // o tiro pode chegar depois do início deste quadro: sem isto o raio ficava negativo
    if (q.k === 2) {
      ctx.beginPath();
      ctx.arc(q.a[0] * k + cam.x, q.a[1] * k + cam.y, (6 + t * 26) * 1, 0, 7);
      ctx.strokeStyle = `rgba(255,120,60,${1 - t})`;
      ctx.lineWidth = 3;
      ctx.stroke();
      continue;
    }
    const ax = q.a[0] * k + cam.x,
      ay = q.a[1] * k + cam.y,
      bx = (q.a[0] + wdx(q.a[0], q.b[0])) * k + cam.x,
      by2 = q.b[1] * k + cam.y,
      p = Math.min(1, t * 2.2);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax + (bx - ax) * p, ay + (by2 - ay) * p);
    ctx.strokeStyle = `rgba(255,${(200 - 80 * t) | 0},90,${1 - t})`;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    if (p >= 1) {
      ctx.beginPath();
      ctx.arc(bx, by2, 4 + t * 14, 0, 7);
      ctx.fillStyle = `rgba(255,140,40,${0.7 * (1 - t)})`;
      ctx.fill();
    }
  }
}

// lugar padrão: o maior vão livre de uma coluna (à esquerda; se não couber, ao lado do card do setor), sem cobrir nenhum card
const AROUND = ['#hud', '#evbar', '#secinfo', '#props', '#mini', '#tools', '#chatbox', '#gearbox', '#mvbar', '#sendp', '#bbar', '#ntf', '#side', '.lchip'];
function maiorVao(boxes, cols, w) {
  let best = null;
  for (const x of cols) {
    if (x + w > innerWidth - 8) continue;
    let y = 0;
    const gap = (end) => {
      const h = end - y - 16;
      if (!best || (best.h < 180 && h > best.h)) best = {x, end: end - 8, h};
    };
    for (const b of boxes.filter((b) => b.left < x + w && b.right > x).sort((a, b) => a.top - b.top)) {
      if (b.top > y) gap(b.top);
      y = Math.max(y, b.bottom);
    }
    if (innerHeight > y) gap(innerHeight);
  }
  return best;
}
// cards que aparecem e somem: o lugar deles fica sempre reservado (o maior tamanho já visto), senão a frota mudaria de tamanho a cada clique
const VAIVEM = ['secinfo', 'mvbar', 'sendp', 'bbar'];
let reserva = new Map(),
  reservaTela = '';
function reservar() {
  const tela = innerWidth + 'x' + innerHeight;
  if (tela !== reservaTela) reserva = new Map();
  reservaTela = tela;
  for (const id of VAIVEM) {
    const o = document.getElementById(id);
    if (!o || !o.offsetWidth || !o.offsetHeight || getComputedStyle(o).visibility === 'hidden') continue;
    const b = o.getBoundingClientRect(),
      a = reserva.get(id);
    reserva.set(
      id,
      a && !a.palpite
        ? {left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom)}
        : {left: b.left, top: b.top, right: b.right, bottom: b.bottom},
    );
  }
  // ainda não apareceram nesta tela: vale o tamanho comum deles
  const hud = document.getElementById('hud')?.getBoundingClientRect(),
    barra = reserva.get('bbar');
  if (!reserva.has('secinfo')) {
    const top = hud && hud.height ? hud.bottom + 10 : 10;
    reserva.set('secinfo', {left: 10, top, right: 358, bottom: top + 272, palpite: 1});
  }
  if (!reserva.has('mvbar') && barra) reserva.set('mvbar', {left: 0, top: barra.top - 50, right: 330, bottom: barra.top, palpite: 1});
  return [...reserva.values()];
}
function autoPlace(el) {
  const boxes = [...document.querySelectorAll(AROUND.join())]
      .filter((o) => o.offsetWidth && o.offsetHeight && getComputedStyle(o).visibility !== 'hidden')
      .map((o) => o.getBoundingClientRect()),
    w = Math.min(250, innerWidth - 20),
    props = document.getElementById('props'),
    direita = props && props.offsetWidth ? [Math.round(props.getBoundingClientRect().right) + 8] : [],
    sec = document.getElementById('secinfo'),
    grande = innerWidth > 760 && innerHeight > 520 && !document.body.classList.contains('sheet'),
    fixos = grande ? reservar() : [];
  let best = grande ? maiorVao([...boxes, ...fixos], [10, Math.round(reserva.get('secinfo').right) + 8, ...direita], w) : null;
  // tela pequena demais para reservar: usa só o que está à vista
  if (!best || best.h < 150) best = maiorVao(boxes, [10, ...(sec && sec.offsetWidth ? [Math.round(sec.getBoundingClientRect().right) + 8] : []), ...direita], w);
  if (!best) return;
  el.classList.toggle('tight', best.h < 90); // sem espaço: fica só o título
  el.style.left = best.x + 'px';
  el.style.bottom = Math.round(innerHeight - best.end) + 'px';
  el.style.maxHeight = Math.max(30, Math.round(best.h)) + 'px';
}

// o modo de personalizar layout (e restaurar/minimizar) pede para redesenhar o painel
addEventListener('war:layout', () => {
  reserva = new Map(); // os cards mudaram de lugar
  panelSig = '';
  if (H) navyPanel();
});

// painel "Frota" (só mostra quando o jogador tem navio, está escolhendo o posto ou personalizando o layout)
const frotaMin = () => !!localStorage.getItem('war.fleetcol'); // minimizada pelo botão do título: a escolha fica guardada
export function navyPanel() {
  if (H && !['play', 'over'].includes(H.phase())) navyReset();
  let el = document.getElementById('fleet');
  const mine = H && H.phase() === 'play' && H.human() ? ships.filter((s) => s.nat === H.human()) : [];
  const editing = document.body.classList.contains('layedit');
  if (!mine.length && !editing) {
    if (el) el.style.display = 'none';
    return;
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'fleet';
    el.className = 'panel';
    document.body.appendChild(el);
    layoutPlace('fleet');
  }
  const cfg = navyCfg(),
    sig = mine.map((s) => [s.id, Math.round((s.hp / cfg.hp) * 20), s.sail ? 1 : 0, s.at].join()).join('|') + '#' + pickId;
  el.style.display = 'block';
  if (!el.classList.contains('lfree')) autoPlace(el); // posição escolhida pelo jogador (layout.js) tem prioridade
  if (sig === panelSig) return;
  panelSig = sig;
  const key = navyKey(H.sc());
  el.innerHTML =
    `<div class="fh"><span>⚓ Frota <small style="opacity:.7">${mine.length}</small></span><button id="fleetmin" class="alt" aria-label="Minimizar ou maximizar a frota" aria-expanded="${!frotaMin()}" title="${frotaMin() ? 'Maximizar' : 'Minimizar'}">${frotaMin() ? '+' : '–'}</button></div>` +
    mine
      .map((s) => {
        const st = s.sail ? '⛵ a caminho do posto' : '🛡 protegendo a área do círculo',
          f = Math.round((s.hp / cfg.hp) * 100);
        return (
          `<div class="gs" style="display:block;margin-bottom:6px"><div style="display:flex;gap:8px"><img src="navio-ficha-${key}.webp" width="86" height="56" style="object-fit:cover;border-radius:6px" alt="" title="${cfg.ship} — foto: Wikimedia Commons (domínio público)"><div style="flex:1"><b>${cfg.name}</b><br><small>${cfg.ship}</small><br><small>${st}</small></div></div>` +
          `<div style="height:6px;background:#0b0f0a;border-radius:3px;margin:5px 0"><div style="height:6px;width:${f}%;border-radius:3px;background:${f > 50 ? '#6ee787' : f > 25 ? '#ffd84a' : '#ff6a5a'}"></div></div>` +
          `<small style="opacity:.8">Vida ${Math.round(s.hp)}/${cfg.hp} · alcance ${cfg.R} · tropas −${NAVYC.troops} por salva a cada ${cfg.cd}s</small>` +
          `<div class="row" style="margin-top:4px"><button class="alt" data-go="${s.id}">${pickId === s.id ? '✖ Cancelar' : '📍 Mudar posto'}</button><button class="alt" data-x="${s.id}" title="Dispensa o navio (não devolve o ouro)">Dispensar</button></div></div>`
        );
      })
      .join('') +
    (mine.length ? '' : '<div style="opacity:.7">Seus navios aparecem aqui.</div>') +
    (pickId
      ? '<div style="color:#8ec5ff">Clique em qualquer ponto do mar (ou num setor litorâneo): o navio protege o círculo ao redor e atira em tropas e navios inimigos que entrarem. Esc cancela.</div>'
      : '');
  el.classList.toggle('col', frotaMin());
  el.querySelector('#fleetmin').onclick = () => {
    localStorage.setItem('war.fleetcol', frotaMin() ? '' : '1');
    panelSig = '';
    panelHover = 0;
    H.dirty();
    navyPanel();
  };
  el.querySelectorAll('.gs').forEach((c, i) => {
    c.onmouseenter = () => {
      panelHover = mine[i].id;
      H.dirty();
    };
    c.onmouseleave = () => {
      panelHover = 0;
      H.dirty();
    };
  });
  el.querySelectorAll('[data-go]').forEach(
    (b) =>
      (b.onclick = () => {
        const id = +b.dataset.go;
        pickId = pickId === id ? 0 : id;
        panelSig = '';
        panelHover = 0;
        if (pickId) H.toast('⚓ Clique no mar (ou num setor litorâneo): o navio protege o círculo. Esc cancela.');
        navyPanel();
      }),
  );
  el.querySelectorAll('[data-x]').forEach(
    (b) =>
      (b.onclick = () => {
        H.send({t: 'shipx', id: +b.dataset.x});
      }),
  );
}
