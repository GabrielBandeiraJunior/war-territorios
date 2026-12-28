// Card de dica para botões cujo texto fala de custo: a dica do navegador não mostra ícones, então o texto sai do title enquanto o mouse está em cima.
import {temCusto} from './emoji.js';

const card = document.createElement('div');
card.id = 'cstip';
card.className = 'panel';
document.body.appendChild(card);
let alvo = null,
  texto = '';

function solta() {
  if (alvo && !alvo.title) alvo.title = texto;
  alvo = null;
  card.style.display = 'none';
}
document.addEventListener('mousemove', (e) => {
  if (alvo && (!alvo.isConnected || !alvo.contains(e.target))) solta();
  const el = e.target.closest?.('[title]');
  // os botões de construir já têm o próprio card (buildbar.js)
  if (el && el.title && temCusto(el.title) && !el.closest('#bpop') && !el.matches('#bbuild [data-b],#bbuild [data-rc]')) {
    if (alvo !== el) solta();
    alvo = el;
    texto = el.title;
    el.removeAttribute('title');
    card.textContent = texto; // os custos viram ícones em emoji.js
    card.style.display = 'block';
  }
  if (!alvo) return;
  const r = card.getBoundingClientRect();
  card.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, e.clientX + 14)) + 'px';
  card.style.top = (e.clientY + 18 + r.height > innerHeight ? Math.max(8, e.clientY - r.height - 12) : e.clientY + 18) + 'px';
});
document.addEventListener('mousedown', solta);
document.documentElement.addEventListener('mouseleave', solta);
