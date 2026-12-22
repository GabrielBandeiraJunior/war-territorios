// Layout livre: o jogador escolhe onde fica cada painel (arrastar), o tamanho (escala) e a largura (o conteúdo se reorganiza).
// Só no layout Padrão em telas largas (body.art). A barra de cima e o botão ☰ ficam sempre fixos.
const KEY = 'war.layout.v1';
// id, nome, display usado quando o painel está oculto e precisa aparecer durante a edição, se pode mudar a largura
const PANELS = [
  ['side', 'Nações', 'flex', true],
  ['secinfo', 'Setor', 'block', true],
  ['bbar', 'Barra de baixo', 'flex', true],
  ['sendp', 'Enviar tropas', 'flex', true],
  ['mvbar', 'Mover (toque)', 'flex', true],
  ['mini', 'Minimapa', 'block', false],
  ['tools', 'Ferramentas', 'flex', true],
  ['vmodes', 'Modos de mapa', 'flex', false],
  ['ntf', 'Avisos', 'flex', false],
  ['chatbox', 'Chat', 'flex', true],
  ['props', 'Legenda', 'block', true],
];
const SMIN = 0.5,
  SMAX = 1.6,
  WMIN = 120;
const B = document.body;
let st = {}; // id -> {fx, fy, w, s}  (fx/fy: fração da tela, w: largura em px sem escala, s: escala)
let editing = false;
let ovs = {};
try {
  st = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
} catch {
  st = {};
}
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(st));
  } catch {}
};
const el = (id) => document.getElementById(id);
const usable = () => B.classList.contains('playing') && B.classList.contains('art') && !B.classList.contains('sheet');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const has = (id) => !!(st[id] && Number.isFinite(st[id].fx));

function clear(e) {
  if (!e.classList.contains('lfree')) return; // só limpa o que este módulo mexeu (outros scripts também usam estilo inline)
  for (const p of ['position', 'left', 'top', 'right', 'bottom', 'width', 'max-width', 'max-height', 'overflow-y', 'margin', 'transform', 'transform-origin', 'inset', 'z-index'])
    e.style.removeProperty(p);
  e.classList.remove('lfree');
}
function place(id) {
  const e = el(id);
  if (!e) return;
  if (!usable() || !has(id)) return clear(e);
  const o = st[id],
    iw = innerWidth,
    ih = innerHeight,
    s = clamp(o.s || 1, SMIN, SMAX),
    S = (k, v) => e.style.setProperty(k, v, 'important');
  const sw = (o.w || e.offsetWidth || 200) * s;
  let x = clamp(o.fx * iw, 8 - sw + 60, iw - 60),
    y = clamp(o.fy * ih, 0, ih - 30);
  e.classList.add('lfree');
  S('position', 'fixed');
  S('left', Math.round(x) + 'px');
  S('top', Math.round(y) + 'px');
  S('right', 'auto');
  S('bottom', 'auto');
  S('inset', Math.round(y) + 'px auto auto ' + Math.round(x) + 'px');
  S('margin', '0');
  S('max-width', 'none');
  S('transform-origin', '0 0');
  S('transform', 's' in o && s !== 1 ? 'scale(' + s + ')' : 'none');
  if (o.w && PANELS.find((p) => p[0] === id)[3]) S('width', Math.round(o.w) + 'px');
  S('max-height', Math.max(80, Math.round((ih - y - 8) / s)) + 'px');
  S('overflow-y', 'auto');
}
function moreBtn() {
  // o botão ☰ vai para a barra de cima (fixo); fora do layout Padrão volta para as ferramentas
  const m = el('tmore'),
    t = el('tools');
  if (!m || !t) return;
  if (usable()) {
    if (m.parentElement !== B) B.appendChild(m);
  } else if (m.parentElement === B) t.insertBefore(m, t.firstChild);
}
// as opções do ☰ abrem logo abaixo do botão (ele fica na barra de cima), não no canto de baixo
function toolsUnderMore() {
  const m = el('tmore'),
    t = el('tools');
  if (!m || !t) return;
  const on = usable() && m.parentElement === B && t.classList.contains('open') && !has('tools');
  if (!on) {
    if (t.classList.contains('lmore')) {
      t.classList.remove('lmore');
      for (const k of ['position', 'top', 'right', 'left', 'bottom', 'flex-wrap', 'justify-content', 'z-index']) t.style.removeProperty(k);
    }
    return;
  }
  const r = m.getBoundingClientRect();
  if (!t.classList.contains('lmore')) t.classList.add('lmore'); // só se faltar: mexer na classe dispara o observador de novo (laço infinito)
  const S = (k, v) => t.style.setProperty(k, v, 'important');
  S('position', 'fixed');
  S('top', Math.round(r.bottom + 8) + 'px');
  S('right', Math.max(8, Math.round(innerWidth - r.right)) + 'px');
  S('left', 'auto');
  S('bottom', 'auto');
  S('flex-wrap', 'wrap');
  S('justify-content', 'flex-end');
  S('z-index', '9');
}
const placeAll = () => {
  B.classList.toggle('lbot', usable() && ['bbar', 'sendp', 'mvbar'].some(has)); // a barra de baixo solta não faz os outros painéis descerem
  moreBtn();
  PANELS.forEach((p) => place(p[0]));
  toolsUnderMore();
};

function pin(id) {
  // fixa o painel onde ele está agora (para começar a mexer nele)
  if (has(id)) return st[id];
  const e = el(id),
    r = e.getBoundingClientRect();
  st[id] = {fx: r.left / innerWidth, fy: r.top / innerHeight, w: Math.round(r.width), s: 1};
  return st[id];
}

/* ---------- edição ---------- */
function mkOv(p) {
  const [id, nome] = p,
    d = document.createElement('div');
  d.className = 'lov';
  d.dataset.id = id;
  d.innerHTML = `<span class="lnm">${nome}</span><span class="lbt"><button data-a="m" title="Menor">−</button><button data-a="p" title="Maior">+</button><button data-a="r" title="Voltar ao lugar padrão">↺</button></span><i class="lwh" title="Arraste para mudar a largura"></i><i class="lsc" title="Arraste para mudar o tamanho"></i>`;
  document.body.appendChild(d);
  const rect = () => el(id).getBoundingClientRect();
  d.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    const t = ev.target;
    if (t.closest('.lbt')) return;
    ev.preventDefault();
    d.setPointerCapture(ev.pointerId);
    const o = pin(id),
      r0 = rect(),
      sx = ev.clientX,
      sy = ev.clientY,
      mode = t.classList.contains('lsc') ? 'sc' : t.classList.contains('lwh') ? 'wh' : 'mv',
      x0 = r0.left,
      y0 = r0.top,
      s0 = o.s || 1,
      w0 = o.w || r0.width / s0;
    const mv = (e) => {
      if (mode === 'mv') {
        o.fx = clamp(x0 + e.clientX - sx, 8 - r0.width + 60, innerWidth - 60) / innerWidth;
        o.fy = clamp(y0 + e.clientY - sy, 0, innerHeight - 30) / innerHeight;
      } else if (mode === 'sc') {
        o.s = clamp(s0 * ((r0.width + e.clientX - sx) / r0.width), SMIN, SMAX);
      } else {
        o.w = clamp(w0 + (e.clientX - sx) / s0, WMIN, 2400);
      }
      place(id);
      sync();
    };
    const up = () => {
      d.removeEventListener('pointermove', mv);
      d.removeEventListener('pointerup', up);
      d.removeEventListener('pointercancel', up);
      save();
    };
    d.addEventListener('pointermove', mv);
    d.addEventListener('pointerup', up);
    d.addEventListener('pointercancel', up);
  });
  d.querySelector('.lbt').addEventListener('click', (ev) => {
    const a = ev.target.dataset.a;
    if (!a) return;
    if (a === 'r') {
      delete st[id];
      clear(el(id));
    } else {
      const o = pin(id);
      o.s = clamp((o.s || 1) * (a === 'p' ? 1.1 : 1 / 1.1), SMIN, SMAX);
      place(id);
    }
    save();
    sync();
  });
  return d;
}
function sync() {
  if (!editing) return;
  for (const p of PANELS) {
    const e = el(p[0]),
      o = ovs[p[0]];
    if (!e || !o) continue;
    const r = e.getBoundingClientRect();
    const vis = r.width > 4 && r.height > 4;
    o.style.display = vis ? 'block' : 'none';
    if (!vis) continue;
    o.style.left = r.left + 'px';
    o.style.top = r.top + 'px';
    o.style.width = r.width + 'px';
    o.style.height = r.height + 'px';
    o.classList.toggle('now', !p[3]);
    o.classList.toggle('set', has(p[0]));
  }
}
let raf = 0;
const loop = () => {
  sync();
  raf = editing ? requestAnimationFrame(loop) : 0;
};
export function layoutEdit(on) {
  if (on === editing) return;
  if (on && !usable()) return false;
  editing = on;
  B.classList.toggle('layedit', on);
  const bar = el('layedbar');
  if (bar) bar.style.display = on ? 'flex' : 'none';
  if (on) {
    for (const p of PANELS) if (el(p[0])) ovs[p[0]] = mkOv(p);
    placeAll();
    raf = requestAnimationFrame(loop);
  } else {
    for (const k in ovs) ovs[k].remove();
    ovs = {};
    placeAll();
  }
  return true;
}
export function layoutIsEditing() {
  return editing;
}
export function layoutResetAll() {
  st = {};
  save();
  placeAll();
  sync();
}
export function initLayout() {
  placeAll();
  addEventListener('resize', () => {
    placeAll();
    if (editing && !usable()) layoutEdit(false);
  });
  const tl = el('tools');
  if (tl) new MutationObserver(toolsUnderMore).observe(tl, {attributes: true, attributeFilter: ['class']});
  new MutationObserver(() => {
    if (editing && !usable()) layoutEdit(false);
    placeAll();
  }).observe(B, {attributes: true, attributeFilter: ['class']});
  addEventListener(
    'keydown',
    (e) => {
      if (editing && e.key === 'Escape') {
        e.stopPropagation();
        layoutEdit(false);
      }
    },
    true,
  );
  const done = el('layeddone'),
    rst = el('layedrst');
  if (done) done.onclick = () => layoutEdit(false);
  if (rst) rst.onclick = layoutResetAll;
}
