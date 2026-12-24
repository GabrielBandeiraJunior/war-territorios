// Perguntas e avisos com o visual do jogo, no lugar do alert/confirm do navegador (que não devem ser usados: o check recusa).
//   if (!(await pergunta({titulo: 'Apagar?', texto: '…', sim: 'Apagar', perigo: true}))) return;
//   await aviso({titulo: '…', texto: '…'});
let el = null,
  fim = null; // resolve a pergunta aberta
function monta() {
  el = document.createElement('div');
  el.id = 'askov';
  el.className = 'overlay';
  el.innerHTML = '<div class="card"><h2 id="askt"></h2><div id="askx"></div><div class="askb"><button class="alt" data-nao></button><button data-sim></button></div></div>';
  el.setAttribute('role', 'alertdialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'askt');
  el.setAttribute('aria-describedby', 'askx');
  el.onclick = (e) => {
    if (e.target === el || e.target.closest('[data-nao]')) fecha(false);
    else if (e.target.closest('[data-sim]')) fecha(true);
  };
  document.body.appendChild(el);
}
function fecha(v) {
  const f = fim;
  fim = null;
  el.style.display = 'none';
  if (f) f(v);
}
export function pergunta({titulo, texto = '', sim = 'Sim', nao = 'Cancelar', perigo = false}) {
  if (!el) monta();
  if (fim) fecha(false); // só uma por vez
  const s = el.querySelector('[data-sim]'),
    n = el.querySelector('[data-nao]');
  el.querySelector('#askt').textContent = titulo;
  el.querySelector('#askx').textContent = texto;
  el.querySelector('#askx').hidden = !texto;
  s.textContent = sim;
  s.className = perigo ? 'perigo' : '';
  n.textContent = nao || '';
  n.hidden = !nao;
  el.style.display = 'flex';
  (nao && perigo ? n : s).focus({preventScroll: true}); // Enter sem querer não apaga nada
  return new Promise((ok) => (fim = ok));
}
export const aviso = (o) => pergunta({sim: 'Entendi', nao: '', ...o});
