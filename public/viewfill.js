// Módulo extraído de client.js (modos do mapa, bandeiras e ícones de construção). Usa o estado do client.js por importação circular (ligações vivas).
import {akey, bloco, lordOf, lords, wars} from './estado.js';
import {tempAt, depOf, foodK, climate} from './climate.js';
import {drawEmoji} from './emoji.js';
import {drawIcon} from './icons.js';
import {BLD, ECOS, S, VMS, VNM, allyExp, cam, ctx, humanNat, nations, regions, setView, toast, updLegend, viewMode, visible} from './client.js';

const climOfR = (r) => r._cl || (r._cl = climate(r));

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

// com um país escolhido, o mapa diplomático é visto por você: [cor, legenda]
const REL = {
  eu: [[21, 110, 50], 'Você'],
  al: [[52, 190, 90], 'Aliados'],
  vas: [[167, 235, 160], 'Seus vassalos'],
  ini: [[196, 34, 34], 'Inimigos'],
  iniv: [[242, 134, 122], 'Vassalos de inimigo'],
  neu: [[112, 122, 140], 'Sem guerra com você'],
};

function relDe(id) {
  const me = humanNat;
  if (id === me) return 'eu';
  if (lordOf(id) === me) return 'vas';
  if (bloco(me, id)) return 'al'; // aliados, seu suserano e os vassalos de todos eles
  if (wars.has(akey(me, id)) || wars.has(akey(lordOf(me), lordOf(id)))) return lords.has(id) ? 'iniv' : 'ini';
  return 'neu';
}

// grupos de aliados (componentes das alianças atuais); cada grupo recebe uma cor, a mesma para todos os membros
function dipGroups() {
  const key = humanNat + '|' + [...allyExp.keys()].sort().join(',') + '|' + nations.filter((n) => n && n.secs.length).length;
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
    if (humanNat) return `rgba(${REL[relDe(r.nat)][0].join(',')},.94)`;
    const d = st.of.get(r.nat);
    return d ? `rgba(${d.c.join(',')},.94)` : null; // sem aliança: fica no fundo escuro (a cor própria do país não entra, para não confundir com a legenda)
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
    return `rgba(${cc.join(',')},.9)`;
  }
  if (viewMode === 'rec') {
    const d = depOf(r),
      fk = foodK(climOfR(r), ECOS ? ECOS.sea : 0);
    if (d.oil) return 'rgba(255,170,30,.95)'; // petróleo
    if (d.iron && d.coal) return 'rgba(90,150,255,.95)';
    if (d.iron) return 'rgba(190,195,205,.95)';
    if (d.coal) return 'rgba(150,100,60,.95)';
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

export {DIPC, REL, cycleView, dipGroups, drawBuildIcons, flagAnchors, popMax, popTxt, popgrScale, rateFill, stripSprite, troopSample, viewFill};
