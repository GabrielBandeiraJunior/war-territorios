// Dica do jogo: no lugar da caixinha do navegador (atributo title), mostra um card com o visual dos painéis.
// O código continua usando title normalmente; enquanto o mouse está em cima, o texto fica guardado aqui
// (senão o navegador mostraria a dele) e volta ao elemento quando o mouse sai.
const WAIT = 350, // espera antes de mostrar (ms)
  AGAIN = 400; // quem acabou de ver uma dica vê a próxima sem esperar
const box = document.createElement('div');
const held = new Map(); // elemento -> texto guardado
let cur = null, // elemento da dica atual
  timer = 0,
  hidAt = -1e9,
  mx = 0,
  my = 0;

const shown = () => box.style.display === 'block';
function hide() {
  clearTimeout(timer);
  if (shown()) hidAt = performance.now();
  box.style.display = 'none';
}
function fill(t) {
  const m = t.match(/^([^:.\n]{2,32}):\s+([^]+)$/);
  box.textContent = '';
  if (m) {
    const b = document.createElement('b');
    b.textContent = m[1];
    box.append(b, m[2]);
  } else box.textContent = t;
}
function place() {
  const r = cur.getBoundingClientRect(),
    side = cur.closest('#side'),
    w = box.offsetWidth,
    h = box.offsetHeight;
  let x, y;
  if (side && r.left - w - 10 >= 8) {
    // cards da lateral: a dica fica ao lado, sem cobrir a lista
    x = side.getBoundingClientRect().left - w - 8;
    y = Math.min(my, r.bottom) - h / 2;
  } else if (r.height > 90) {
    x = mx + 14;
    y = my + 18;
    if (y + h > innerHeight - 8) y = my - h - 12;
  } else {
    x = r.left + r.width / 2 - w / 2;
    y = r.bottom + 8;
    if (y + h > innerHeight - 8) y = r.top - h - 8;
  }
  box.style.left = Math.round(Math.max(8, Math.min(innerWidth - w - 8, x))) + 'px';
  box.style.top = Math.round(Math.max(8, Math.min(innerHeight - h - 8, y))) + 'px';
}
function show() {
  const t = cur && cur.isConnected ? held.get(cur) : '';
  if (!t) return hide();
  fill(t);
  box.style.display = 'block';
  place();
}
// o jogo pode trocar o texto (ex.: "faltam 20 de ouro") com o mouse em cima
const mo = new MutationObserver((L) => {
  for (const {target: e} of L) {
    if (!held.has(e) || !e.hasAttribute('title')) continue;
    held.set(e, e.getAttribute('title'));
    e.removeAttribute('title');
    if (e === cur && shown()) show();
  }
});
function over(target) {
  const path = [];
  for (let e = target; e && e.nodeType === 1; e = e.parentElement) path.push(e);
  let sync = false;
  for (const [e, t] of held)
    if (!path.includes(e)) {
      held.delete(e);
      if (!e.hasAttribute('title')) e.setAttribute('title', t);
      sync = true;
    }
  for (const e of path)
    if (e.hasAttribute('title')) {
      held.set(e, e.getAttribute('title'));
      e.removeAttribute('title');
      sync = true;
    }
  if (sync) {
    mo.disconnect();
    for (const e of held.keys()) mo.observe(e, {attributes: true, attributeFilter: ['title']});
  }
  const next = path.find((e) => held.has(e)) || null;
  if (next === cur) return;
  hide();
  cur = next;
  if (cur) timer = setTimeout(show, performance.now() - hidAt < AGAIN ? 0 : WAIT);
}
export function initDica() {
  box.id = 'dica';
  box.className = 'panel';
  box.setAttribute('role', 'tooltip');
  document.body.appendChild(box);
  addEventListener(
    'pointerover',
    (ev) => {
      if (ev.pointerType !== 'mouse') return;
      mx = ev.clientX;
      my = ev.clientY;
      // os botões de construir têm a própria dica (#bbtip)
      over(ev.target.closest?.('#bbuild [data-b],#bbuild [data-rc],#bpop [data-b]') ? null : ev.target);
    },
    true,
  );
  addEventListener(
    'pointermove',
    (ev) => {
      mx = ev.clientX;
      my = ev.clientY;
      if (shown() && !cur.isConnected) hide();
    },
    true,
  );
  document.documentElement.addEventListener('pointerleave', () => over(null));
  addEventListener('blur', () => over(null));
  for (const k of ['pointerdown', 'keydown', 'wheel']) addEventListener(k, hide, {capture: true, passive: true});
}
