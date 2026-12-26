// Eventos mundiais no navegador: faixa do topo, avisos, véu no mapa, ícone do petróleo e linha no painel do setor.
import {regAviso} from './registro.js';
import {real} from './vel.js';
import {EVT, evInfo, evClock} from './events.js';
import {wdx} from './world.js';

// dep: {toast, regions(), regPaths(r), center(x, y), gt()}
export function eventsUI(dep) {
  const bar = document.querySelector('#evbar');
  bar.innerHTML =
    '<span class="evic"></span><span class="evtx"></span><span class="evpg"><i></i></span><button class="alt evgo">Ver no mapa</button><button class="alt evmin" title="Recolher">–</button>';
  const $ = (s) => bar.querySelector(s);
  let cur = null, // evento anunciado ou em andamento
    layer = null, // caminhos do mapa do evento atual
    old = null, // camada do evento que acabou (some em 1 s)
    oldAt = 0,
    onAt = 0,
    min = false;
  try {
    min = localStorage.getItem('war_evmin') === '1';
  } catch (err) {
    regAviso('guardar war_evmin', err);
  }
  const setMin = (v) => {
    min = v;
    try {
      localStorage.setItem('war_evmin', v ? '1' : '0');
    } catch (err) {
      regAviso('guardar war_evmin', err);
    }
    update(true);
  };
  $('.evmin').onclick = (e) => {
    e.stopPropagation();
    setMin(true);
  };
  bar.onclick = () => {
    if (min) setMin(false);
  };
  $('.evgo').onclick = () => {
    if (!cur || !cur.ids || !cur.ids.length) return;
    const R = dep.regions(),
      a = R[cur.ids[0]];
    let x = 0,
      y = 0;
    for (const i of cur.ids) {
      x += wdx(a.cx, R[i].cx);
      y += R[i].cy;
    }
    dep.center(a.cx + x / cur.ids.length, y / cur.ids.length);
  };

  const started = () => cur && dep.gt() >= cur.t0;
  let last = '';
  function update(force) {
    const on = !!cur && document.body.classList.contains('playing');
    bar.style.display = on ? 'flex' : 'none';
    if (!on) return;
    const i = evInfo(cur.k),
      run = started(),
      left = (run ? cur.t1 : cur.t0) - dep.gt(),
      clock = evClock(real(left)),
      sig = cur.k + run + clock + min;
    if (sig === last && !force) return;
    last = sig;
    bar.classList.toggle('min', min);
    bar.classList.toggle('warn', !run);
    bar.style.borderColor = i.col;
    bar.title = min ? i.n + ' · ' + i.fx + ' (clique para abrir)' : '';
    $('.evic').textContent = i.ic;
    $('.evtx').innerHTML = min
      ? `<b>${clock}</b>`
      : run
        ? `<b>${i.n}</b> · ${i.fx} · ${cur.a} · <b>${clock}</b> restantes`
        : `<b>${i.n}</b> chega em <b>${clock}</b> · ${cur.a} · ${i.fx}`;
    $('.evpg').style.display = run && !min ? '' : 'none';
    const p = $('.evpg i');
    p.style.width = Math.max(0, Math.min(100, (left / (cur.t1 - cur.t0)) * 100)) + '%';
    p.style.background = i.col;
    $('.evgo').style.display = !min && cur.ids ? '' : 'none';
    $('.evmin').style.display = min ? 'none' : '';
  }

  // silent: estado recebido ao entrar/reconectar (sem avisos)
  function set(e, silent) {
    if (cur && (!e || e.t0 !== cur.t0 || e.k !== cur.k)) {
      old = layer;
      oldAt = performance.now();
      if (!e && !silent) dep.toast(evInfo(cur.k).ic + ' ' + evInfo(cur.k).end, null, 'evento');
    }
    const isNew = e && (!cur || e.t0 !== cur.t0 || e.k !== cur.k);
    cur = e || null;
    if (isNew) {
      layer = null;
      onAt = 0;
      if (!silent) {
        const i = evInfo(cur.k),
          left = cur.t0 - dep.gt();
        // com a faixa aberta o aviso já está nela; o aviso curto só aparece com a faixa recolhida
        if (min && left > 1) dep.toast(`⚠ ${i.ic} <b>${i.n}</b> chega em ${evClock(real(left))} · ${cur.a} · ${i.fx}`, null, 'evento');
        bar.classList.remove('blink');
        void bar.offsetWidth; // reinicia a animação
        bar.classList.add('blink');
      }
    } else if (!cur) layer = null;
    update(true);
  }
  function reset() {
    cur = layer = old = null;
    update(true);
  }

  // um caminho só para a área inteira (montado uma vez por evento): preencher 600 setores um a um a cada quadro pesaria
  function build() {
    const R = dep.regions(),
      inSet = new Set(cur.ids),
      fill = new Path2D(),
      edge = new Path2D();
    for (const id of cur.ids) {
      const r = R[id];
      if (!r.fill) dep.regPaths(r);
      fill.addPath(r.fill);
      // contorno só nos setores da borda da área (no petróleo, em todos)
      if (cur.k === 'oil' || r.adj.some((j) => !inSet.has(j))) edge.addPath(r.line);
    }
    return {k: cur.k, ids: cur.ids, fill, edge};
  }
  // pontilhado fixo por cima do véu, para o efeito aparecer também sobre países de cor forte (o mesmo tamanho na tela em qualquer zoom)
  const pats = {};
  function dots(ctx, k, px) {
    if (!pats[k]) {
      const c = document.createElement('canvas');
      c.width = c.height = 16;
      const g = c.getContext('2d');
      g.fillStyle = k === 'winter' ? '#fff' : '#5a3208';
      for (const [x, y] of [
        [4, 4],
        [12, 12],
      ]) {
        g.beginPath();
        g.arc(x, y, 2.1, 0, 7);
        g.fill();
      }
      pats[k] = ctx.createPattern(c, 'repeat');
    }
    pats[k].setTransform(new DOMMatrix([px, 0, 0, px, 0, 0]));
    return pats[k];
  }
  function paint(ctx, l, a, px) {
    const i = evInfo(l.k);
    ctx.fillStyle = l.k === 'oil' ? `rgba(255,216,74,${0.22 * a})` : `rgba(${i.veil},${(l.k === 'winter' ? 0.45 : 0.48) * a})`;
    ctx.fill(l.fill);
    if (l.k !== 'oil') {
      ctx.globalAlpha = a * 0.75;
      ctx.fillStyle = dots(ctx, l.k, px);
      ctx.fill(l.fill);
    }
    ctx.globalAlpha = a;
    ctx.strokeStyle = i.col;
    ctx.lineWidth = px * (l.k === 'oil' ? 2.6 : 2);
    ctx.stroke(l.edge);
    ctx.globalAlpha = 1;
  }
  // mapa (coordenadas do mundo). px = 1 pixel da tela em unidades do mapa
  function draw(ctx, px, now) {
    if (old) {
      const a = 1 - (now - oldAt) / 1000;
      if (a <= 0) old = null;
      else paint(ctx, old, a, px);
    }
    if (!cur || !cur.ids) return;
    if (!layer) layer = build();
    if (started()) {
      if (!onAt) onAt = now;
      paint(ctx, layer, Math.min(1, (now - onAt) / 1000), px);
    } else {
      // aviso: só o contorno, piscando
      ctx.globalAlpha = 0.3 + 0.6 * (0.5 + 0.5 * Math.sin(now / 180));
      ctx.strokeStyle = evInfo(cur.k).col;
      ctx.lineWidth = px * 2.4;
      ctx.stroke(layer.edge);
      ctx.globalAlpha = 1;
    }
  }
  // ícone nos setores com petróleo (coordenadas da tela)
  function icons(ctx, cam, cw, ch) {
    if (!cur || cur.k !== 'oil') return;
    const R = dep.regions(),
      s = Math.max(14, Math.min(30, cam.k * 3.2));
    ctx.font = `${s}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
    for (const id of cur.ids) {
      const r = R[id],
        x = r.cx * cam.k + cam.x,
        y = r.cy * cam.k + cam.y - s;
      if (x < -s || y < -s || x > cw + s || y > ch + s) continue;
      ctx.beginPath();
      ctx.arc(x, y, s * 0.78, 0, 7);
      ctx.fillStyle = 'rgba(12,14,20,.85)';
      ctx.fill();
      ctx.strokeStyle = '#ffd84a';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.fillText('🛢', x, y + 1);
    }
  }
  // linha do painel do setor
  function sectorLine(r) {
    if (!cur || !started()) return '';
    const i = evInfo(cur.k);
    if (cur.ids && !cur.ids.includes(r.id)) return '';
    return `<div style="font-size:var(--fs2);color:${i.col}">${i.ic} <b>${i.n}</b>: ${i.fx}</div>`;
  }
  const recMul = () => (cur && cur.k === 'arms' && started() ? EVT.arms : 1);
  setInterval(update, 200);
  return {set, reset, draw, icons, sectorLine, recMul, update};
}
