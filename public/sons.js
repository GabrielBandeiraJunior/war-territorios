// ⚙ › Áudio › "Volume de cada efeito": um controle, um mudo e um botão de ouvir para cada som do jogo.
import {AU, EFEITOS, ouvir, setEfeito} from './audio.js';

const nivel = (id) => AU.cada[id] || {v: 1, m: false};

export function syncSons() {
  const box = document.querySelector('#sonlist');
  if (!box) return;
  box.classList.toggle('off', !AU.sfx);
  document.querySelector('#sonoff').style.display = AU.sfx ? 'none' : '';
  for (const l of box.children) {
    const {v, m} = nivel(l.dataset.som),
      nome = EFEITOS[l.dataset.som],
      b = l.querySelector('[data-mudo]'),
      pc = Math.round(v * 100) + '%',
      calado = m || v === 0;
    l.classList.toggle('mudo', calado);
    l.querySelector('input').value = Math.round(v * 100);
    l.querySelector('output').textContent = calado ? 'mudo' : pc;
    b.textContent = calado ? '🔇' : '🔊';
    b.title = (calado ? 'Ligar: ' : 'Silenciar: ') + nome;
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', calado);
  }
}

export function initSons() {
  const box = document.querySelector('#sonlist');
  box.innerHTML = Object.entries(EFEITOS)
    .map(
      ([id, nome]) =>
        `<div class="som" data-som="${id}"><span class="sn">${nome}</span><button class="alt" data-ouvir title="Ouvir: ${nome}" aria-label="Ouvir: ${nome}">▶</button><button class="alt" data-mudo></button><input type="range" min="0" max="150" step="5" aria-label="Volume: ${nome}"><output></output></div>`,
    )
    .join('');
  const id = (e) => e.target.closest('[data-som]')?.dataset.som;
  box.addEventListener('input', (e) => {
    const v = e.target.value / 100;
    setEfeito(id(e), {v, m: false}); // mexer no volume religa o som
    syncSons();
  });
  // ao soltar o controle, toca o próprio som para ouvir o volume escolhido
  box.addEventListener('change', (e) => ouvir(id(e)));
  box.addEventListener('click', (e) => {
    const s = id(e);
    if (e.target.closest('[data-ouvir]')) ouvir(s);
    else if (e.target.closest('[data-mudo]')) {
      const {v, m} = nivel(s);
      setEfeito(s, m || v === 0 ? {v: v || 1, m: false} : {v, m: true});
      syncSons();
      ouvir(s);
    }
  });
  document.querySelector('#sonrst').onclick = () => {
    for (const s in EFEITOS) setEfeito(s, null);
    syncSons();
  };
  syncSons();
}
