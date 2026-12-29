// Cerca de arame farpado nas fronteiras de terra com os países em guerra com você (só no Mundo atual).
// A linha sai da mesma grade que pinta o mapa (pixels finos, ou células nos outros estilos), então segue o contorno exato.
const IMG = typeof Image === 'undefined' ? null : Object.assign(new Image(), {src: '/cerca.png'});

// divisa entre os setores de `mine` e os de países inimigos -> linhas quebradas [[x, y], ...] em unidades da grade
export function tracar({grid, w, h, mine, regions, inimigo, caixa, eps = 2.5}) {
  const V = w + 1,
    nos = new Map(),
    arestas = [];
  const liga = (a, b) => {
    const e = {a, b, usada: false};
    arestas.push(e);
    for (const v of [a, b]) {
      const L = nos.get(v);
      if (L) L.push(e);
      else nos.set(v, [e]);
    }
  };
  for (const r of mine) {
    const c = caixa(r);
    if (!c) continue;
    for (let y = c[1]; y <= c[3]; y++)
      for (let x = c[0]; x <= c[2]; x++) {
        if (grid[y * w + x] !== r.id) continue;
        // o mar e os lagos ficam com -1: só há cerca entre duas terras
        const viz = (nx, ny) => {
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) return false;
          const o = grid[ny * w + nx];
          return o >= 0 && o !== r.id && inimigo(regions[o]);
        };
        if (viz(x - 1, y)) liga(y * V + x, (y + 1) * V + x);
        if (viz(x + 1, y)) liga(y * V + x + 1, (y + 1) * V + x + 1);
        if (viz(x, y - 1)) liga(y * V + x, y * V + x + 1);
        if (viz(x, y + 1)) liga((y + 1) * V + x, (y + 1) * V + x + 1);
      }
  }
  const linhas = [];
  const anda = (v) => {
    const pts = [v];
    for (;;) {
      const e = nos.get(v).find((q) => !q.usada);
      if (!e) break;
      e.usada = true;
      v = e.a === v ? e.b : e.a;
      pts.push(v);
    }
    if (pts.length > 1)
      linhas.push(
        simplifica(
          pts.map((p) => [p % V, Math.floor(p / V)]),
          eps,
        ),
      );
  };
  // primeiro as pontas soltas, para as linhas saírem inteiras; o que sobra são voltas fechadas
  for (const [v, L] of nos) if (L.length === 1 && !L[0].usada) anda(v);
  for (const e of arestas) if (!e.usada) anda(e.a);
  return linhas;
}

// Douglas-Peucker: tira o serrilhado dos pixels
function simplifica(P, eps) {
  if (P.length < 3) return P;
  const [ax, ay] = P[0],
    [bx, by] = P[P.length - 1],
    dx = bx - ax,
    dy = by - ay,
    l2 = dx * dx + dy * dy;
  let longe = -1,
    max = eps * eps;
  for (let i = 1; i < P.length - 1; i++) {
    const t = l2 ? Math.max(0, Math.min(1, ((P[i][0] - ax) * dx + (P[i][1] - ay) * dy) / l2)) : 0,
      d = (P[i][0] - ax - t * dx) ** 2 + (P[i][1] - ay - t * dy) ** 2;
    if (d > max) {
      max = d;
      longe = i;
    }
  }
  if (longe < 0) return [P[0], P[P.length - 1]];
  return [...simplifica(P.slice(0, longe + 1), eps).slice(0, -1), ...simplifica(P.slice(longe), eps)];
}

let linhas = [],
  chave = '',
  grade = null,
  visto = 0,
  versao = 0; // muda quando a divisa é retraçada

function atualiza({now, grid, w, h, escala, regions, eu, guerra}) {
  if (grid !== grade || now - visto > 400) {
    visto = now;
    let s = eu + ':';
    const meus = [];
    for (const r of regions) {
      if (r.nat === eu) {
        meus.push(r);
        s += r.id + ',';
      } else if (r.nat && guerra(r.nat)) s += r.id + 'x' + r.nat + ',';
    }
    if (grid !== grade || s !== chave) {
      grade = grid;
      chave = s;
      versao++;
      const fino = escala > 1;
      linhas = tracar({
        grid,
        w,
        h,
        regions,
        mine: meus,
        inimigo: (r) => r.nat !== eu && r.nat > 0 && guerra(r.nat),
        caixa: (r) => (fino ? r.fb : caixaCelulas(r, w)),
        eps: fino ? 0.75 : 0.8, // menos de 1 pixel fino: a cerca não corta os degraus da divisa
      });
    }
  }
}
function desenha(ctx, {escala, cam, cw, ch}) {
  const alt = Math.max(7.5, Math.min(17, cam.k * 1.5)), // altura da cerca na tela
    z = alt / IMG.naturalHeight,
    passo = IMG.naturalWidth,
    k = cam.k / escala;
  // faixa escura por baixo: a cerca aparece mesmo sobre países claros ou muito vivos
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.strokeStyle = 'rgba(28,18,6,.55)';
  ctx.lineWidth = alt * 0.4;
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.beginPath();
  for (const L of linhas) L.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x * k + cam.x, y * k + cam.y));
  ctx.stroke();
  for (const L of linhas) {
    let andado = 0; // posição na imagem: continua de um trecho para o outro
    for (let i = 1; i < L.length; i++) {
      let ax = L[i - 1][0] * k + cam.x,
        ay = L[i - 1][1] * k + cam.y,
        bx = L[i][0] * k + cam.x,
        by = L[i][1] * k + cam.y;
      const comp = Math.hypot(bx - ax, by - ay);
      if (Math.max(ax, bx) < -alt || Math.min(ax, bx) > cw + alt || Math.max(ay, by) < -alt || Math.min(ay, by) > ch + alt) {
        andado += comp / z;
        continue;
      }
      // da esquerda para a direita, para os postes não ficarem de cabeça para baixo
      if (bx < ax) [ax, ay, bx, by] = [bx, by, ax, ay];
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(Math.atan2(by - ay, bx - ax));
      for (let x = 0; x < comp - 0.5;) {
        const de = andado % passo,
          larg = Math.min(passo - de, (comp - x) / z);
        ctx.drawImage(IMG, de, 0, larg, IMG.naturalHeight, x, -alt / 2, larg * z, alt);
        x += larg * z;
        andado += larg;
        if (larg < 0.01) break;
      }
      ctx.restore();
    }
  }
  ctx.restore();
}

// A cerca inteira fica pronta numa imagem por cópia do mundo, um pouco maior que a tela. Ela só é refeita quando a divisa muda,
// a câmera anda mais que a margem ou o zoom muda (durante o zoom, no máximo a cada 120 ms; nesse meio-tempo a imagem é esticada).
const MARGEM = 120,
  copias = new Map();
const alguma = ({escala, cam, cw, ch}) => {
  const k = cam.k / escala,
    m = 20; // mais que a altura da cerca
  for (const L of linhas)
    for (let i = 1; i < L.length; i++) {
      const [ax, ay] = L[i - 1],
        [bx, by] = L[i];
      if (Math.max(ax, bx) * k + cam.x > -m && Math.min(ax, bx) * k + cam.x < cw + m && Math.max(ay, by) * k + cam.y > -m && Math.min(ay, by) * k + cam.y < ch + m) return true;
    }
  return false;
};
// ctx já em coordenadas de tela; `escala` = pixels da grade por unidade do mundo
export function drawCerca(ctx, o) {
  if (!IMG?.complete || !IMG.naturalWidth || !o.grid) return;
  atualiza(o);
  if (!linhas.length) return void copias.clear();
  const {now, w, h, escala, cam, cw, ch} = o,
    d = ctx.getTransform().a,
    id = Math.floor(cam.x / ((w / escala) * cam.k) + 1e-6) + ',' + Math.floor(cam.y / ((h / escala) * cam.k) + 1e-6);
  let e = copias.get(id);
  if (!e) copias.set(id, (e = {v: -1, uso: 0}));
  e.uso = now;
  for (const [i, q] of copias) if (now - q.uso > 3000) copias.delete(i); // cópia do mundo que saiu da tela: devolve a memória
  const mesma = e.v === versao && e.cw === cw && e.ch === ch && e.d === d,
    s = mesma ? cam.k / e.k : 1,
    dx = cam.x - e.x * s,
    dy = cam.y - e.y * s;
  if (!mesma || (s === 1 ? Math.abs(dx) > MARGEM || Math.abs(dy) > MARGEM : now - e.t > 120)) {
    const L = cw + 2 * MARGEM,
      A = ch + 2 * MARGEM,
      vista = {escala, cam: {k: cam.k, x: cam.x + MARGEM, y: cam.y + MARGEM}, cw: L, ch: A};
    Object.assign(e, {v: versao, cw, ch, d, k: cam.k, x: cam.x, y: cam.y, t: now, tem: alguma(vista)});
    if (!e.tem) return void (e.c = null);
    if (!e.c) e.c = document.createElement('canvas');
    e.c.width = Math.round(L * d); // também apaga o desenho anterior
    e.c.height = Math.round(A * d);
    const g = e.c.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    desenha(g, vista);
    ctx.drawImage(e.c, -MARGEM, -MARGEM, L, A);
  } else if (e.tem) ctx.drawImage(e.c, dx - MARGEM * s, dy - MARGEM * s, (cw + 2 * MARGEM) * s, (ch + 2 * MARGEM) * s);
}
export const cercaInfo = () => ({versao, trechos: linhas.length, copias: copias.size});
// a placa de vídeo pode descartar as imagens com a janela escondida: refaz ao voltar
export const cercaLimpa = () => copias.clear();

export function caixaCelulas(r, w) {
  if (!r.cxa) {
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -1,
      y1 = -1;
    for (const i of r.cells) {
      const x = i % w,
        y = Math.floor(i / w);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    r.cxa = [x0, y0, x1, y1];
  }
  return r.cxa;
}
