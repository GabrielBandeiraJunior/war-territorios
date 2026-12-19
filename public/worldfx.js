// Módulo extraído de client.js (alertas, combate e espectador). Usa o estado do client.js por importação circular (ligações vivas).
import {W, wdx} from './world.js';
import {drawEmoji} from './emoji.js';
import {$} from './dom.js';
import {GOV, alertC, cam, ch, ctx, cw, fightAt, focusBox, focusCore, focusNat, humanNat, marches, nations, phase, regions, scars, totalLand, viewMode, visible} from './client.js';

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

export {drawAlerts, drawWorld2, spec, specTick, specUpd};
