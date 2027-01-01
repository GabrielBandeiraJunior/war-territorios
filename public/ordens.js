// Fila de ordens (tecla O) e avisos prontos no mapa para aliados (tecla Z): os dois são "modos de clique" no mapa.
import {$} from './dom.js';
import {keyOf} from './keys.js';
import {MARCAS} from './marcas.js';

const MAX = 8; // destinos por fila (o servidor confere)
const DURA = 8000; // ms que um aviso fica no mapa
let ctx = null,
  modo = '', // '' | 'fila' | 'mark'
  rota = [], // setores da fila: origem e destinos
  alvo = null; // setor do aviso que está sendo escolhido
const marcas = [];

export const ordensAtivo = () => !!modo;

const nomeReg = (r) => r.name || 'setor ' + r.idx;
const el = (tag, id, html) => {
  const e = document.createElement(tag);
  e.id = id;
  e.innerHTML = html || '';
  document.body.appendChild(e);
  return e;
};

const CSS = `
#ordbar{position:fixed;left:50%;bottom:max(150px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:30;display:none;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;width:max-content;max-width:min(94vw,560px);padding:10px 12px;background:#171b15f2;color:#e0e4da;border:1px solid #f7be1d;border-radius:6px;font-size:14px}
#ordbar span{overflow-wrap:anywhere}
#ordbar button{min-height:36px;padding:6px 12px}
#marcas{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:2}
.marca{position:absolute;left:0;top:0;white-space:nowrap;padding:3px 9px;background:#171b15ee;color:#ffdf9a;border:1px solid #f7be1d;border-radius:14px;font:600 13px/1.3 system-ui,sans-serif}
`;

const para = () => {
  modo = '';
  rota = [];
  alvo = null;
  pinta();
};

function pinta() {
  const b = $('#ordbar');
  b.style.display = modo ? 'flex' : 'none';
  $('#bfila').setAttribute('aria-pressed', modo === 'fila');
  $('#bmarca').setAttribute('aria-pressed', modo === 'mark');
  if (!modo) return;
  b.textContent = '';
  const txt = document.createElement('span');
  b.appendChild(txt);
  const bot = (rotulo, fn, id, sec) => {
    const x = document.createElement('button');
    x.type = 'button';
    x.id = id;
    x.textContent = rotulo;
    if (sec) x.className = 'alt';
    x.onclick = fn;
    b.appendChild(x);
  };
  if (modo === 'fila') {
    txt.textContent = !rota.length
      ? 'Fila de ordens: clique no seu setor de origem'
      : rota.length === 1
        ? 'Origem: ' + nomeReg(rota[0]) + '. Clique nos destinos, em ordem'
        : rota.map(nomeReg).join(' → ');
    if (rota.length > 2) bot('Enviar fila', envia, 'ordok');
    bot('Cancelar filas em andamento', () => (ctx.send({t: 'filax'}), para()), 'ordx', true);
  } else {
    txt.textContent = alvo ? 'Aviso em ' + nomeReg(alvo) + ':' : 'Aviso para aliados: clique num setor';
    if (alvo) MARCAS.forEach(([i, n], k) => bot(i + ' ' + n, () => (ctx.send({t: 'mark', r: alvo.id, k}), para()), 'marca' + k, true));
  }
  bot('Fechar', para, 'ordfechar', true);
}

function envia() {
  ctx.send({t: 'fila', path: rota.map((r) => r.id), p: ctx.pct()});
  para();
}

// o jogo chama aqui a cada clique no mapa; true = o clique foi usado pelo modo
export function ordensClick(r) {
  if (!modo) return false;
  if (!ctx.pode()) return (para(), false);
  if (modo === 'mark') alvo = r;
  else if (!rota.length) {
    if (r.nat !== ctx.eu()) return (ctx.toast('A fila começa num setor seu'), true);
    rota = [r];
  } else if (rota.at(-1) !== r) {
    if (rota.length > MAX) return (ctx.toast('No máximo ' + MAX + ' destinos por fila'), true);
    rota.push(r);
  }
  pinta();
  return true;
}

function alterna(m) {
  if (modo === m || !ctx.pode()) return para();
  modo = m;
  // já com um setor seu selecionado, ele é a origem
  const s = m === 'fila' && ctx.sel();
  rota = s && s.nat === ctx.eu() ? [s] : [];
  alvo = null;
  pinta();
}

// posiciona os avisos em cima do setor, acompanhando o mapa
function desenha() {
  const t = performance.now();
  for (let i = marcas.length - 1; i >= 0; i--) {
    const m = marcas[i];
    if (t > m.fim) {
      m.e.remove();
      marcas.splice(i, 1);
      continue;
    }
    const [x, y] = ctx.tela(m.r);
    m.e.style.transform = `translate(${x}px,${y}px) translate(-50%,-130%)`;
  }
  if (marcas.length) requestAnimationFrame(desenha);
}

export function ordensMarca(m) {
  const r = ctx.regiao(m.r);
  if (!r || !MARCAS[m.k]) return;
  const [i, n] = MARCAS[m.k],
    e = document.createElement('div');
  e.className = 'marca';
  e.textContent = i + ' ' + n + ' · ' + m.name;
  $('#marcas').appendChild(e);
  marcas.push({r, e, fim: performance.now() + DURA});
  if (marcas.length === 1) requestAnimationFrame(desenha);
  ctx.avisa(i + ' ' + ctx.esc(m.name) + ': ' + n + ' em <b>' + ctx.esc(nomeReg(r)) + '</b>', r.id);
}

// c: {send, toast, avisa, esc, regiao(id), tela(r), pct(), eu(), sel(), pode()}
export function initOrdens(c) {
  ctx = c;
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);
  el('div', 'ordbar').setAttribute('role', 'status');
  el('div', 'marcas');
  $('#bfila').onclick = () => alterna('fila');
  $('#bmarca').onclick = () => alterna('mark');
  addEventListener(
    'keydown',
    (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (e.key === 'Escape' && modo) return para();
      if (e.key === 'Enter' && modo === 'fila' && rota.length > 2) return (e.preventDefault(), e.stopPropagation(), envia());
      const k = keyOf(e.key.toLowerCase());
      if (k === 'o') alterna('fila');
      else if (k === 'z') alterna('mark');
    },
    true,
  );
  setInterval(() => modo && !ctx.pode() && para(), 500); // a partida acabou ou o país caiu
  return {para};
}
