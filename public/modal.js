// Janelas: o teclado entra nelas ao abrir e não sai com Tab, Esc fecha só a de cima e o foco volta ao botão que abriu.
// Vale para todas de uma vez: observa o que aparece na tela, sem depender de quem abriu.
const CLOSE = {
  helpov: '#closehelp',
  resov: '#resclose',
  plov: '#plclose',
  dipov: '#dipclose',
  roomsov: '#closerooms',
  rankov: '#closerank',
  perfilov: '#closeperfil',
  contov: '#contclose',
  instov: '#instclose',
  gearbox: '#gearx',
  newsov: 'button',
  tradeov: null, // sem botão fixo: só esconde
  ecomodal: 'button[aria-label="Fechar"]',
  askov: '[data-nao]',
};
const IDS = Object.keys(CLOSE);
const seen = (e) => !!e && e.isConnected && e.getClientRects().length > 0;
const get = (id) => document.getElementById(id);
const focusables = (d) =>
  [...d.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,summary,[tabindex]:not([tabindex="-1"])')].filter(
    (e) => !e.disabled && seen(e) && getComputedStyle(e).visibility !== 'hidden',
  );
let stack = [], // janelas abertas, a de cima por último: {id, from, last}
  lastBtn = null,
  lastBtnT = 0;

// o card lateral de proposta (.ver) não prende o teclado: o mapa e os atalhos continuam valendo
const isOpen = (id) => seen(get(id)) && !(id === 'tradeov' && get(id).classList.contains('ver'));
function sync() {
  const was = stack.length ? stack[stack.length - 1] : null,
    gone = stack.filter((s) => !isOpen(s.id));
  stack = stack.filter((s) => isOpen(s.id));
  // a janela que abriu esta fechou logo depois (⚙ → Ajuda): quem recebe o foco de volta é o botão da primeira
  for (const g of gone) for (const s of stack) if (s.from && get(g.id) && get(g.id).contains(s.from)) s.from = g.from;
  for (const id of IDS) {
    if (stack.some((s) => s.id === id) || !isOpen(id)) continue;
    const a = document.activeElement;
    let from = a && a !== document.body && a !== document.documentElement && !get(id).contains(a) ? a : performance.now() - lastBtnT < 1500 ? lastBtn : null;
    // aberta de dentro de outra janela que fechou junto (ex.: ⚙ → Ajuda): volta para quem abriu a primeira
    const dono = gone.find((g) => !from || (get(g.id) && get(g.id).contains(from)));
    if (dono) from = dono.from;
    stack.push({id, from, last: null});
    const d = get(id);
    if (!d.contains(a)) {
      d.tabIndex = -1;
      d.focus({preventScroll: true});
    }
  }
  const top = stack[stack.length - 1];
  if (!was || top === was || stack.includes(was)) return;
  // a janela de cima fechou: devolve o foco (só se a pessoa não foi para outro lugar)
  const a = document.activeElement,
    solto = !a || a === document.body || !seen(a) || (get(was.id) && get(was.id).contains(a));
  if (!solto) return;
  if (seen(was.from)) was.from.focus({preventScroll: true});
  else if (top) get(top.id).focus({preventScroll: true});
  else if (a && a !== document.body) a.blur();
}
function key(e) {
  if (e.defaultPrevented) return;
  sync();
  const s = stack[stack.length - 1];
  if (!s) return;
  const d = get(s.id);
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopImmediatePropagation(); // só fecha a janela: não tira a seleção do mapa
    const b = CLOSE[s.id] && d.querySelector(CLOSE[s.id]);
    if (b) b.click();
    else d.style.display = 'none';
    return sync();
  }
  if (e.key === 'Tab') {
    const L = focusables(d);
    if (!L.length) return e.preventDefault();
    const i = L.indexOf(document.activeElement);
    let n = i + (e.shiftKey ? -1 : 1);
    if (i < 0) {
      // a lista foi refeita pelo jogo e o foco se perdeu: continua de onde estava
      const p = s.last === null ? -1 : Math.min(s.last, L.length - 1);
      n = p < 0 ? (e.shiftKey ? L.length - 1 : 0) : p;
    } else if (n > 0 && n < L.length) return; // no meio da janela o navegador já faz o certo
    e.preventDefault();
    L[(n + L.length) % L.length].focus();
    return;
  }
  // com uma janela aberta, Espaço não recruta, setas não movem o mapa e Enter não abre o chat (os botões da janela continuam respondendo)
  if (e.key === ' ' || e.key === 'Enter' || e.key?.startsWith('Arrow')) e.stopImmediatePropagation();
}
export function initModal() {
  addEventListener('keydown', key, true);
  addEventListener(
    'click',
    (e) => {
      const b = e.target.closest && e.target.closest('button,a,[tabindex]');
      if (!b || IDS.includes(b.id)) return;
      lastBtn = b;
      lastBtnT = performance.now();
    },
    true,
  );
  document.addEventListener('focusin', (e) => {
    const s = stack[stack.length - 1],
      d = s && get(s.id);
    if (d && e.target !== d && d.contains(e.target)) s.last = focusables(d).indexOf(e.target);
  });
  const ob = new MutationObserver(sync);
  const watch = () => {
    for (const id of IDS) {
      const e = get(id);
      if (e && !e._modal) {
        e._modal = 1;
        ob.observe(e, {attributes: true, attributeFilter: ['style', 'class']});
      }
    }
  };
  watch();
  new MutationObserver(() => {
    watch();
    sync();
  }).observe(document.body, {childList: true}); // janelas criadas na hora (Economia, novidades)
}
