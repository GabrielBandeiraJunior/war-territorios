// Surpresas escondidas. Só desenham numa camada própria por cima da tela (não mexem no mapa nem nas regras).
export function eggs({cam, regionAt}) {
  let cv = null,
    g = null,
    act = 0,
    last = 0;
  const jobs = new Set();
  const layer = () => {
    if (cv) return;
    cv = document.createElement('canvas');
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9000';
    document.body.appendChild(cv);
    g = cv.getContext('2d');
  };
  const fit = () => {
    const d = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(innerWidth * d) || cv.height !== Math.round(innerHeight * d)) {
      cv.width = Math.round(innerWidth * d);
      cv.height = Math.round(innerHeight * d);
    }
    g.setTransform(d, 0, 0, d, 0, 0);
  };
  const frame = (now) => {
    act = 0;
    if (!jobs.size) {
      if (cv) cv.remove();
      cv = g = null;
      return;
    }
    fit();
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (const j of [...jobs]) {
      if (!j.t0) j.t0 = now;
      if (j.draw((now - j.t0) / 1000) === false) jobs.delete(j);
    }
    act = requestAnimationFrame(frame);
  };
  const run = (draw) => {
    layer();
    jobs.add({t0: 0, draw});
    if (!act) act = requestAnimationFrame(frame);
  };
  const busy = () => jobs.size > 0;
  const ease = (x) => x * x * (3 - 2 * x);

  /* 1 · um blindado atravessa a tela e acerta o título */
  const tank = (ox, oy) => {
    const T = 5.2;
    const sparks = [];
    let shot = false;
    run((t) => {
      if (t > T) return false;
      const W = innerWidth,
        H = innerHeight,
        y = H - 46;
      const stop = 0.42 * W,
        tIn = 2.2;
      const x = t < tIn ? -90 + (stop + 90) * ease(t / tIn) : t < 3.5 ? stop : stop + (t - 3.5) * 260;
      g.save();
      g.translate(x, y);
      const bob = t < tIn || t > 3.5 ? Math.sin(t * 22) * 0.8 : 0;
      g.translate(0, bob);
      g.fillStyle = '#2a3b2a';
      g.strokeStyle = '#0b130b';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(-34, -4, 68, 16, 8);
      g.fill();
      g.stroke();
      g.fillStyle = '#4c6a45';
      g.beginPath();
      g.roundRect(-24, -17, 44, 15, 4);
      g.fill();
      g.stroke();
      g.fillStyle = '#3a5236';
      g.fillRect(-9, -26, 20, 10);
      g.strokeRect(-9, -26, 20, 10);
      const rec = t > 3.1 && t < 3.6 ? (1 - (t - 3.1) / 0.5) * 7 : 0;
      g.fillStyle = '#26361f';
      g.save();
      g.translate(11, -21);
      g.rotate(-0.55);
      g.fillRect(-rec, -2.5, 34, 5);
      g.restore();
      g.fillStyle = '#c9a227';
      g.beginPath();
      g.moveTo(-3, -34);
      g.lineTo(-3, -26);
      g.stroke();
      for (let i = -26; i <= 26; i += 13) {
        g.fillStyle = '#16221a';
        g.beginPath();
        g.arc(i, 4, 5, 0, 7);
        g.fill();
      }
      g.restore();
      if (t > 3.1 && !shot) {
        shot = true;
        for (let i = 0; i < 26; i++)
          sparks.push({x: ox, y: oy, vx: (Math.random() - 0.5) * 340, vy: -Math.random() * 260 - 40, c: i % 3 ? '#ffd24a' : '#ff6a3a', life: 0.7 + Math.random() * 0.6});
      }
      if (t > 3.1 && t < 3.5) {
        // o tiro sobe da boca do canhão até o título
        const p = (t - 3.1) / 0.4,
          sx = stop + 38,
          sy = y - 36;
        g.fillStyle = '#fff6c8';
        g.beginPath();
        g.arc(sx + (ox - sx) * p, sy + (oy - sy) * p, 3.5, 0, 7);
        g.fill();
      }
      for (const s of sparks) {
        const a = t - 3.5;
        if (a < 0) continue;
        const l = a / s.life;
        if (l > 1) continue;
        g.globalAlpha = 1 - l;
        g.fillStyle = s.c;
        g.fillRect(s.x + s.vx * a, s.y + s.vy * a + 420 * a * a, 3, 3);
      }
      g.globalAlpha = 1;
      if (t < tIn)
        for (let i = 0; i < 3; i++) {
          g.globalAlpha = 0.22 * (1 - i / 3);
          g.fillStyle = '#9aa';
          g.beginPath();
          g.arc(x - 40 - i * 14, y + 8 - i * 3 - ((t * 5 + i * 2) % 6), 4 + i * 2, 0, 7);
          g.fill();
        }
      g.globalAlpha = 1;
    });
  };
  const hook = () => {
    const h = document.querySelector('#menuwrap h1, .card h1');
    if (!h || h.querySelector('i[data-e]')) return;
    h.innerHTML = 'W<i data-e style="font-style:normal">A</i>R';
    let n = 0,
      t0 = 0;
    h.querySelector('i').addEventListener('click', (e) => {
      const now = Date.now();
      if (now - t0 > 1400) n = 0;
      t0 = now;
      if (++n >= 3 && !busy()) {
        n = 0;
        const b = e.target.getBoundingClientRect();
        tank(b.left + b.width / 2, b.top + b.height / 2);
      }
    });
  };

  /* 2 · algo lá embaixo, no oceano, quando se fica olhando de bem perto */
  let still = {x: -9, y: -9, t: 0, ev: null},
    cool = 0;
  const kraken = (x, y) => {
    const D = 7;
    run((t) => {
      if (t > D) return false;
      const rise = t < 1.2 ? ease(t / 1.2) : t > D - 1.4 ? ease((D - t) / 1.4) : 1;
      for (let r = 0; r < 3; r++) {
        // ondas no ponto
        const q = (t * 0.45 + r / 3) % 1;
        g.strokeStyle = 'rgba(200,235,255,' + 0.35 * (1 - q) * Math.min(1, rise + 0.2) + ')';
        g.lineWidth = 1.5;
        g.beginPath();
        g.ellipse(x, y, 10 + q * 46, 3 + q * 12, 0, 0, 7);
        g.stroke();
      }
      const tent = (dx, h, ph, w) => {
        const seg = 16,
          hh = h * rise;
        g.beginPath();
        const pts = [];
        for (let i = 0; i <= seg; i++) {
          const u = i / seg;
          pts.push([x + dx + Math.sin(t * 2.2 + ph + u * 4) * 11 * u + Math.sin(t * 1.1 + ph) * 6 * u * u, y - hh * u]);
        }
        g.strokeStyle = '#6b2f7a';
        g.lineCap = 'round';
        for (let i = 1; i <= seg; i++) {
          g.lineWidth = Math.max(1.5, w * (1 - i / (seg + 1)));
          g.beginPath();
          g.moveTo(pts[i - 1][0], pts[i - 1][1]);
          g.lineTo(pts[i][0], pts[i][1]);
          g.stroke();
        }
        g.fillStyle = '#d9a3e6';
        for (let i = 3; i < seg; i += 2) {
          g.beginPath();
          g.arc(pts[i][0] + 1, pts[i][1], Math.max(0.7, w * 0.09), 0, 7);
          g.fill();
        }
      };
      tent(-16, 70, 0, 9);
      tent(2, 96, 1.7, 11);
      tent(20, 58, 3.1, 8);
    });
  };
  const watch = (e) => {
    still.ev = e;
    if (Math.hypot(e.clientX - still.x, e.clientY - still.y) > 3) {
      still.x = e.clientX;
      still.y = e.clientY;
      still.t = performance.now();
    }
  };
  addEventListener('pointermove', watch, {passive: true});
  setInterval(() => {
    if (busy() || cam.k < 30 || !still.ev || document.hidden) return;
    const now = performance.now();
    if (now - still.t < 8000 || now < cool) return;
    if (document.elementFromPoint(still.x, still.y) !== document.getElementById('c')) return; // só se estiver sobre o mapa, sem painéis
    if (regionAt(still.ev)) return; // só em mar aberto
    cool = now + 120000;
    kraken(still.x, still.y);
  }, 1000);

  /* 3 · um visitante de passagem, chamado digitando um código */
  const CODE = 'area51';
  let typed = '';
  const ufo = () => {
    const D = 8,
      cowX = innerWidth * (0.3 + Math.random() * 0.4);
    run((t) => {
      if (t > D) return false;
      const W = innerWidth,
        H = innerHeight;
      const p = t / D;
      const x = -80 + (W + 160) * p,
        y = 70 + Math.sin(t * 1.7) * 9;
      if (x > cowX - 90 && x < cowX + 150) {
        const bx = x;
        const gr = g.createLinearGradient(0, y + 10, 0, H - 40);
        gr.addColorStop(0, 'rgba(190,255,200,.5)');
        gr.addColorStop(1, 'rgba(190,255,200,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(bx - 14, y + 10);
        g.lineTo(bx + 14, y + 10);
        g.lineTo(bx + 54, H - 40);
        g.lineTo(bx - 54, H - 40);
        g.closePath();
        g.fill();
      }
      const cp = Math.max(0, Math.min(1, (x - (cowX - 60)) / 150));
      g.font = '30px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
      g.textAlign = 'center';
      if (cp < 1) {
        const cy = H - 46 - (H - 46 - y - 14) * ease(cp);
        g.save();
        g.translate(cowX + (x - cowX) * ease(cp) * (cp > 0 ? 1 : 0), cy);
        g.rotate(Math.sin(t * 6) * 0.15 * cp);
        g.scale(1 - 0.5 * cp, 1 - 0.5 * cp);
        g.fillText('🐄', 0, 0);
        g.restore();
      }
      g.fillStyle = '#9fb4c8';
      g.beginPath();
      g.ellipse(x, y, 34, 9, 0, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(160,230,255,.85)';
      g.beginPath();
      g.ellipse(x, y - 6, 15, 11, 0, Math.PI, 0);
      g.fill();
      for (let i = -2; i <= 2; i++) {
        g.fillStyle = Math.floor(t * 6 + i) % 2 ? '#ffd24a' : '#ff5a8a';
        g.beginPath();
        g.arc(x + i * 11, y + 2, 2, 0, 7);
        g.fill();
      }
    });
  };
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName)) return;
    typed = (typed + e.key.toLowerCase()).slice(-CODE.length);
    if (typed === CODE && !busy()) {
      typed = '';
      ufo();
    }
  });

  hook();
  return {hook};
}
