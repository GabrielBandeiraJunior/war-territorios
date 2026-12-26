import {regAviso} from './registro.js';
// Layout livre: o jogador escolhe onde fica cada painel (arrastar), o tamanho (escala), a largura e a altura, e pode minimizá-lo.
// Só no layout Padrão em telas largas (body.art). A barra de cima (com chat, tela cheia, zoom e engrenagem) fica sempre fixa.
const KEY = 'war.layout.v1';
// id, nome, display usado quando o painel está oculto e precisa aparecer durante a edição, se pode mudar largura/altura,
// se ganha o botão "minimizar" ao passar o mouse (os cards grandes; todos podem ser minimizados no modo de edição)
const PANELS = [
  ['side', 'Nações', 'flex', true, false], // o card Nações já tem o botão fixo no título
  ['secinfo', 'Setor', 'block', true, true],
  ['fleet', 'Frota', 'block', true, true],
  ['bbar', 'Barra de baixo', 'flex', true, true],
  ['sendp', 'Enviar tropas', 'flex', true, true],
  ['mvbar', 'Mover (toque)', 'flex', true, true],
  ['mini', 'Minimapa', 'block', false, true],
  ['vmodes', 'Modos de mapa', 'flex', false],
  ['ntf', 'Avisos', 'flex', false],
  ['chatbox', 'Chat', 'flex', true, true],
  ['props', 'Legenda', 'block', true, true],
];
const SMIN = 0.5,
  SMAX = 1.6,
  WMIN = 120,
  HMIN = 60;
const B = document.body;
let st = {}; // id -> {fx, fy, w, h, s, min, mx, my}  (fx/fy/mx/my: fração da tela; w/h: px sem escala; s: escala)
const chips = {};
let tick = 0;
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
  } catch (err) {
    regAviso('guardar partida', err);
  }
};
const el = (id) => document.getElementById(id);
const usable = () => B.classList.contains('playing') && B.classList.contains('art') && !B.classList.contains('sheet');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const has = (id) => !!(st[id] && Number.isFinite(st[id].fx));
const isMin = (id) => !!(st[id] && st[id].min);
const panel = (id) => PANELS.find((p) => p[0] === id);
// o painel está na tela agora? (um minimizado continua ocupando a caixa, só fica invisível)
const onScreen = (e) => !!e && e.offsetWidth > 4 && e.offsetHeight > 4;

function clear(e) {
  if (!e.classList.contains('lfree')) return; // só limpa o que este módulo mexeu (outros scripts também usam estilo inline)
  for (const p of [
    'position',
    'left',
    'top',
    'right',
    'bottom',
    'width',
    'height',
    'max-width',
    'max-height',
    'overflow-y',
    'margin',
    'transform',
    'transform-origin',
    'inset',
    'z-index',
  ])
    e.style.removeProperty(p);
  e.classList.remove('lfree');
}
function place(id) {
  const e = el(id);
  if (!e) return;
  e.classList.toggle('lmin', usable() && isMin(id));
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
  const free = panel(id)[3];
  if (o.w && free) S('width', Math.round(o.w) + 'px');
  if (o.h && free) S('height', Math.round(o.h) + 'px');
  S('max-height', (o.h && free ? Math.round(o.h) : Math.max(80, Math.round((ih - y - 8) / s))) + 'px');
  S('overflow-y', 'auto');
}
const placeAll = () => {
  B.classList.toggle('lbot', usable() && ['bbar', 'sendp', 'mvbar'].some(has)); // a barra de baixo solta não faz os outros painéis descerem
  PANELS.forEach((p) => place(p[0]));
  syncChips();
};

/* ---------- minimizar ---------- */
export function layoutMin(id, on = !isMin(id)) {
  const e = el(id);
  if (!e) return;
  const o = {...st[id]};
  if (on) {
    const r = e.getBoundingClientRect();
    o.min = 1;
    o.mx = r.left / innerWidth;
    o.my = r.top / innerHeight;
  } else {
    delete o.min;
    delete o.mx;
    delete o.my;
  }
  if (Object.keys(o).length) st[id] = o;
  else delete st[id];
  save();
  place(id);
  syncChips();
  sync();
  dispatchEvent(new Event('war:layout'));
}
// cada painel minimizado vira um botão com o nome, no lugar dele; clicar maximiza
function syncChips() {
  let any = false;
  for (const [id, nome] of PANELS) {
    const show = usable() && isMin(id) && !editing;
    any = any || (usable() && isMin(id));
    let c = chips[id];
    if (!show || !onScreen(el(id))) {
      if (c) c.style.display = 'none';
      continue;
    }
    if (!c) {
      c = chips[id] = document.createElement('button');
      c.className = 'lchip';
      c.dataset.id = id;
      c.textContent = '▢ ' + nome;
      c.title = 'Maximizar ' + nome;
      c.onclick = () => layoutMin(id, false);
      B.appendChild(c);
    }
    const o = st[id],
      fx = has(id) ? o.fx : o.mx || 0,
      fy = has(id) ? o.fy : o.my || 0;
    c.style.display = 'block';
    c.style.left = Math.round(clamp(fx * innerWidth, 4, innerWidth - c.offsetWidth - 4)) + 'px';
    c.style.top = Math.round(clamp(fy * innerHeight, 4, innerHeight - c.offsetHeight - 4)) + 'px';
  }
  // o jogo mostra e esconde painéis sem avisar: enquanto houver algum minimizado, confere de tempos em tempos
  if (any && !tick) tick = setInterval(placeMinimized, 300);
  else if (!any && tick) {
    clearInterval(tick);
    tick = 0;
  }
}
function placeMinimized() {
  for (const p of PANELS) if (isMin(p[0])) el(p[0])?.classList.toggle('lmin', usable());
  syncChips();
}
// botão "–" que aparece no canto do card sob o mouse
function hoverButton() {
  const b = document.createElement('button');
  let id = '',
    off = 0;
  b.id = 'lminbtn';
  b.textContent = '–';
  b.style.display = 'none';
  b.onclick = () => {
    b.style.display = 'none';
    layoutMin(id, true);
  };
  B.appendChild(b);
  addEventListener('pointerover', (ev) => {
    if (ev.target === b) return clearTimeout(off);
    const e = usable() && !editing && ev.pointerType === 'mouse' && ev.target.closest?.(PANELS.filter((p) => p[4]).map((p) => '#' + p[0]));
    clearTimeout(off);
    if (!e) {
      off = setTimeout(() => (b.style.display = 'none'), 250);
      return;
    }
    id = e.id;
    const r = e.getBoundingClientRect();
    b.title = 'Minimizar ' + panel(id)[1];
    b.style.display = 'block';
    b.style.left = Math.round(clamp(r.right - 14, 0, innerWidth - 34)) + 'px';
    b.style.top = Math.round(clamp(r.top - 8, 0, innerHeight - 34)) + 'px';
  });
}

function pin(id) {
  // fixa o painel onde ele está agora (para começar a mexer nele)
  if (has(id)) return st[id];
  const e = el(id),
    r = e.getBoundingClientRect();
  st[id] = {...st[id], fx: r.left / innerWidth, fy: r.top / innerHeight, w: Math.round(r.width), s: 1};
  return st[id];
}

/* ---------- edição ---------- */
function mkOv(p) {
  const [id, nome] = p,
    d = document.createElement('div');
  d.className = 'lov';
  d.dataset.id = id;
  d.innerHTML = `<span class="lnm">${nome}</span><span class="lbt"><button data-a="n" title="Minimizar / maximizar">▁</button><button data-a="m" title="Menor">−</button><button data-a="p" title="Maior">+</button><button data-a="r" title="Voltar ao lugar padrão">↺</button></span><i class="lwh" title="Arraste para mudar a largura"></i><i class="lht" title="Arraste para mudar a altura"></i><i class="lsc" title="Arraste para mudar o tamanho"></i>`;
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
      mode = t.classList.contains('lsc') ? 'sc' : t.classList.contains('lwh') ? 'wh' : t.classList.contains('lht') ? 'ht' : 'mv',
      x0 = r0.left,
      y0 = r0.top,
      s0 = o.s || 1,
      w0 = o.w || r0.width / s0,
      h0 = o.h || r0.height / s0;
    const mv = (e) => {
      if (mode === 'mv') {
        o.fx = clamp(x0 + e.clientX - sx, 8 - r0.width + 60, innerWidth - 60) / innerWidth;
        o.fy = clamp(y0 + e.clientY - sy, 0, innerHeight - 30) / innerHeight;
      } else if (mode === 'sc') {
        o.s = clamp(s0 * ((r0.width + e.clientX - sx) / r0.width), SMIN, SMAX);
      } else if (mode === 'wh') {
        o.w = clamp(w0 + (e.clientX - sx) / s0, WMIN, 2400);
      } else {
        o.h = clamp(h0 + (e.clientY - sy) / s0, HMIN, 2400);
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
    if (!a || !el(id)) return;
    if (a === 'n') return layoutMin(id);
    if (a === 'r') {
      delete st[id];
      clear(el(id));
      el(id).classList.remove('lmin');
      dispatchEvent(new Event('war:layout'));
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
    o.classList.toggle('min', isMin(p[0]));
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
    dispatchEvent(new Event('war:layout')); // a frota aparece mesmo sem navios, para poder ser posicionada
    for (const p of PANELS) ovs[p[0]] = mkOv(p);
    const mb = el('lminbtn');
    if (mb) mb.style.display = 'none';
    placeAll();
    raf = requestAnimationFrame(loop);
  } else {
    for (const k in ovs) ovs[k].remove();
    ovs = {};
    placeAll();
    dispatchEvent(new Event('war:layout'));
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
  dispatchEvent(new Event('war:layout'));
}
// chamado por quem cria um painel depois (a frota): aplica o que o jogador salvou para ele
export function layoutPlace(id) {
  place(id);
  syncChips();
}
export function initLayout() {
  hoverButton();
  placeAll();
  addEventListener('resize', () => {
    placeAll();
    if (editing && !usable()) layoutEdit(false);
  });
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
