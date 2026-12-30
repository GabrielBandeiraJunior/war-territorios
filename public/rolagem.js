// rolagem suave: a rodinha do mouse anda aos saltos (e o Windows sem animações tira a suavidade do navegador),
// então o passo dela é feito aqui, deslizando. Toque e touchpad (passos pequenos) continuam como no navegador.
const alvos = new WeakMap(); // caixa -> {alvo, pos}

function caixaDe(el, dy) {
  for (; el && el !== document.body; el = el.parentElement) {
    const max = el.scrollHeight - el.clientHeight;
    if (max <= 1 || !/(auto|scroll)/.test(getComputedStyle(el).overflowY)) continue;
    const a = alvos.get(el),
      y = a ? a.alvo : el.scrollTop;
    if (dy > 0 ? y < max - 1 : y > 0) return el;
  }
  return null;
}

function anda(el, a, antes) {
  requestAnimationFrame((agora) => {
    // arrastou a barra ou outro código mexeu na posição: solta
    if (!el.isConnected || Math.abs(el.scrollTop - a.pos) > 2) return alvos.delete(el);
    const falta = a.alvo - a.pos,
      passo = falta * (1 - Math.exp(-Math.min(50, Math.max(0, agora - antes)) / 70));
    a.pos = Math.abs(falta) < 1 ? a.alvo : a.pos + passo;
    el.scrollTop = a.pos;
    if (a.pos === a.alvo) return alvos.delete(el);
    anda(el, a, agora);
  });
}

addEventListener(
  'wheel',
  (e) => {
    const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    if (e.defaultPrevented || e.ctrlKey || e.shiftKey || Math.abs(dy) < 50 || Math.abs(dy) <= Math.abs(e.deltaX)) return;
    const el = caixaDe(e.target, dy);
    if (!el) return;
    e.preventDefault();
    let a = alvos.get(el);
    const novo = !a;
    if (novo) alvos.set(el, (a = {alvo: el.scrollTop, pos: el.scrollTop}));
    a.alvo = Math.max(0, Math.min(el.scrollHeight - el.clientHeight, a.alvo + dy));
    if (novo) anda(el, a, performance.now());
  },
  {passive: false},
);
