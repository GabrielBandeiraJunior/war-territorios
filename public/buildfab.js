// Botão Construir do celular: segurar e arrastar até a categoria, depois até a construção, e soltar. Também funciona só com toques.
import {vibra} from './conforto.js';
import {bMenuGet, buildFrom, phase, spectOnly} from './client.js';

const R1 = 107, // distância das categorias
  R2 = 200, // distância das construções
  DEAD = 42, // raio do botão: soltar aqui cancela
  EDGE = 150, // daqui para fora, o dedo escolhe a construção
  FAR = R2 + 62; // mais longe que isso não escolhe nada
const mk = (tag, cls, html = '') => {
  const e = document.createElement(tag);
  e.className = cls;
  e.innerHTML = html;
  return e;
};
let fab,
  layer,
  pill,
  open = false, // menu aberto
  menu = null, // dados do menu (setor + categorias) no momento em que abriu
  cat = -1,
  hot = null, // construção sob o dedo
  drag = null, // {id, moved} enquanto o dedo segura o botão
  cx = 0,
  cy = 0,
  pillT = 0;

const say = (html, ms = 0, cls = '') => {
  pill.innerHTML = html;
  pill.className = 'on ' + cls;
  clearTimeout(pillT);
  if (ms) pillT = setTimeout(() => (pill.className = ''), ms);
};
// ângulos: 0 = para a esquerda, 90 = para cima
const pos = (e, ang, r) => {
  const a = (ang * Math.PI) / 180;
  e.style.left = cx - Math.cos(a) * r + 'px';
  e.style.top = cy - Math.sin(a) * r + 'px';
};
const catAng = (i) => (menu.cats.length > 1 ? (90 * i) / (menu.cats.length - 1) : 45);
const itemAng = (i, n, c) => {
  const st = 22.5,
    span = st * (n - 1),
    a0 = Math.max(0, Math.min(90 - span, catAng(c) - span / 2));
  return a0 + st * i;
};
const itemTxt = (it) => (it.done ? '✔' : it.why ? it.short : it.qty ? 'constrói ' + it.qty : it.cost + ' ouro');

function close(keepPill) {
  open = false;
  drag = menu = hot = null;
  cat = -1;
  layer.className = '';
  layer.replaceChildren();
  fab.classList.remove('on');
  fab.setAttribute('aria-expanded', 'false');
  if (!keepPill) pill.className = '';
}
function hint() {
  say(`<b>${menu.name}</b> ${drag ? 'arraste até a categoria' : 'escolha a categoria'}`);
}
function setHot(it) {
  if (hot === it) return;
  hot = it;
  layer.querySelectorAll('.bfi').forEach((e) => e.classList.toggle('hot', !!it && e.dataset.k === it.k));
  if (it) {
    vibra(8);
    say(`<b>${it.name}</b> ${it.done ? 'já construído' : it.why || it.price + (it.qty ? ', constrói ' + it.qty + ' selecionados' : '')}`, 0, it.done || it.why ? 'no' : 'ok');
  } else if (cat >= 0) say(`<b>${menu.cats[cat].name}</b> ${drag ? 'solte aqui para cancelar' : 'escolha a construção'}`);
}
function setCat(i) {
  if (cat === i) return;
  cat = i;
  hot = null;
  layer.querySelectorAll('.bfi').forEach((e) => e.remove());
  layer.querySelectorAll('.bfc').forEach((e, j) => {
    e.classList.toggle('hot', j === i);
    e.setAttribute('aria-expanded', String(j === i));
  });
  if (i < 0) return hint();
  vibra(8);
  const L = menu.cats[i].items;
  L.forEach((it, j) => {
    const e = mk('button', 'bfi', `${it.icon}<b>${it.name}</b><small></small>`);
    e.dataset.k = it.k;
    pos(e, itemAng(j, L.length, i), R2);
    e.onclick = () => pick(it.k);
    layer.appendChild(e);
  });
  paint();
  say(`<b>${menu.cats[i].name}</b> ${L.length ? (drag ? 'arraste até a construção' : 'escolha a construção') : 'nada disponível aqui'}`);
}
// atualiza preço/faltas sem recriar os botões (recriar perderia o toque)
function paint() {
  if (cat < 0) return;
  for (const it of menu.cats[cat].items) {
    const e = layer.querySelector(`.bfi[data-k="${it.k}"]`);
    if (!e) continue;
    e.classList.toggle('done', it.done);
    e.classList.toggle('no', !!it.why && !it.done);
    e.querySelector('small').textContent = itemTxt(it);
    e.setAttribute('aria-label', `${it.name}: ${it.done ? 'já construído' : it.why || it.price + (it.qty ? ', constrói ' + it.qty + ' selecionados' : '')}`);
  }
}
function pick(k) {
  const it = cat >= 0 && menu.cats[cat].items.find((x) => x.k === k),
    now = bMenuGet();
  if (!it) return close();
  if (!now || now.id !== menu.id) {
    close(true);
    return say('O setor mudou: nada foi construído', 1800, 'no');
  }
  if (it.done || it.why) {
    vibra(30);
    const m = `<b>${it.name}</b> ${it.done ? 'já construído' : it.why}`;
    if (drag) close(true); // no toque simples o menu continua aberto para escolher outra
    return say(m, 1800, 'no');
  }
  const nm = menu.name;
  buildFrom(k);
  vibra(15);
  close(true);
  say(`<b>${it.name}</b> ordem enviada · ${nm}`, 1600, 'ok');
}
function abre() {
  menu = bMenuGet();
  if (!menu) {
    say('Toque primeiro num setor seu', 1800, 'no');
    return false;
  }
  const b = fab.getBoundingClientRect();
  cx = b.left + b.width / 2;
  cy = b.top + b.height / 2;
  // deitado, a faixa de texto fica à esquerda do leque, para não cobrir as opções
  const land = innerWidth > innerHeight;
  pill.style.margin = land ? '0 0 0 10px' : '';
  pill.style.maxWidth = land ? cx - R2 - 60 + 'px' : '';
  open = true;
  cat = -1;
  hot = null;
  layer.replaceChildren();
  menu.cats.forEach((c, i) => {
    const e = mk('button', 'bfc', `<span>${c.icon}</span><b>${c.short}</b>`);
    e.setAttribute('aria-label', c.name);
    e.setAttribute('aria-expanded', 'false');
    pos(e, catAng(i), R1);
    e.onclick = () => setCat(i);
    layer.appendChild(e);
  });
  layer.className = 'on';
  fab.classList.add('on');
  fab.setAttribute('aria-expanded', 'true');
  clearTimeout(pillT);
  hint();
  return true;
}
function mira(x, y) {
  const dx = cx - x,
    dy = cy - y,
    d = Math.hypot(dx, dy);
  if (d > 14) drag.moved = true;
  if (d < DEAD) return setCat(-1);
  if (d < EDGE) {
    // perto do botão o ângulo escolhe a categoria (fora do leque não troca)
    const a = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (a < -30 || a > 120) return setCat(-1);
    const n = menu.cats.length,
      i = n > 1 ? Math.max(0, Math.min(n - 1, Math.round((a / 90) * (n - 1)))) : 0;
    setCat(i);
    return setHot(null);
  }
  if (cat < 0) return;
  let best = null,
    bd = 46;
  layer.querySelectorAll('.bfi').forEach((e) => {
    const q = Math.hypot(parseFloat(e.style.left) - x, parseFloat(e.style.top) - y);
    if (q < bd) {
      bd = q;
      best = e.dataset.k;
    }
  });
  setHot(best && d < FAR ? menu.cats[cat].items.find((i) => i.k === best) : null);
}
// perto do sininho, longe das bordas (o gesto de voltar do navegador começa na borda)
function place() {
  // some enquanto se escolhe quantas tropas mover (a barra de envio usa este canto)
  const show = document.body.classList.contains('tmv') && !document.body.classList.contains('tmvc') && phase === 'play' && !spectOnly;
  fab.classList.toggle('vis', show);
  if (!show) return open && close();
  const now = bMenuGet();
  fab.classList.toggle('off', !now);
  if (open) {
    if (!now || now.id !== menu.id) {
      close(true);
      return say('O setor mudou: nada foi construído', 1800, 'no');
    }
    menu = now;
    if (hot) hot = menu.cats[cat].items.find((i) => i.k === hot.k) || null;
    return paint();
  }
  const n = document.querySelector('#ntf').getBoundingClientRect();
  if (!n.width) return;
  const land = innerWidth > innerHeight;
  fab.style.right = (land ? innerWidth - n.left + 12 : Math.max(20, innerWidth - n.right + 8)) + 'px';
  fab.style.bottom = (land ? innerHeight - document.querySelector('#bbar').getBoundingClientRect().top + 12 : innerHeight - n.top + 10) + 'px';
}
export function initBuildfab() {
  fab = mk('button', '', '<span aria-hidden="true">🏗</span><b>Construir</b>');
  fab.id = 'bfab';
  fab.setAttribute('aria-haspopup', 'true');
  fab.setAttribute('aria-expanded', 'false');
  layer = mk('div', '');
  layer.id = 'bflayer';
  pill = mk('div', '');
  pill.id = 'bfpill';
  pill.setAttribute('role', 'status');
  document.body.append(layer, fab, pill);

  fab.addEventListener('pointerdown', (e) => {
    if (drag || e.button) return;
    e.preventDefault();
    if (open) return close(); // segundo toque no botão fecha
    drag = {id: e.pointerId, moved: false};
    if (!abre()) return (drag = null);
    fab.setPointerCapture(e.pointerId);
  });
  fab.addEventListener('pointermove', (e) => {
    if (drag && open && e.pointerId === drag.id) mira(e.clientX, e.clientY);
  });
  fab.addEventListener('pointerup', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!open) return (drag = null);
    mira(e.clientX, e.clientY);
    if (hot) return pick(hot.k);
    if (drag.moved) return close(); // arrastou e soltou fora de uma construção: cancela
    drag = null; // só tocou: o menu fica aberto e a escolha é por toques
    hint();
  });
  // ligação, notificação ou gesto do sistema no meio do arrasto: cancela sem construir
  fab.addEventListener('pointercancel', () => drag && close());
  fab.addEventListener('click', (e) => {
    if (e.detail === 0) open ? close() : abre(); // teclado e leitor de tela
  });
  layer.addEventListener('pointerdown', (e) => e.target === layer && close());
  addEventListener('keydown', (e) => e.key === 'Escape' && open && close());
  addEventListener('resize', () => open && close());
  addEventListener('blur', () => open && close());
  setInterval(place, 250);
}
