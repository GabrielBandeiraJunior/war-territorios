// Card "por que cresce nesta velocidade": aparece junto ao mouse sobre o ouro, as tropas e os recursos.
// O servidor manda as parcelas (src/motivos.js); aqui ficam os textos, as dicas e a posição do card.
import {clk, vel} from './vel.js';
import {evInfo} from './events.js';

const num = (v, d) => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(d).replace('.', ','),
  pl = (c, um, muitos) => c + ' ' + (c === 1 ? um : muitos);
const NOME = {
  tam: (c, um) => (um ? 'Tamanho do setor' : pl(c, 'setor', 'setores')),
  port: (c, um) => (um ? 'Porto' : pl(c, 'porto', 'portos')),
  cap: () => 'Capital',
  ter: () => 'Terreno difícil',
  reb: (c, um) => (um ? 'Em revolta' : pl(c, 'setor em revolta', 'setores em revolta')),
  cerco: (c, um) => (um ? 'Cercado: rende metade' : pl(c, 'setor cercado', 'setores cercados')),
  occ: (c, um) => (um ? 'Ocupado há pouco' : pl(c, 'setor ocupado', 'setores ocupados')),
  enc: (c, um) => (um ? 'Isolado da capital' : pl(c, 'setor isolado da capital', 'setores isolados da capital')),
  dam: (c, um) => (um ? 'Danificado' : pl(c, 'setor danificado', 'setores danificados')),
  oil: () => 'Jorro de petróleo',
  pact: (c) => `Presentes ativos (+${c}%)`,
  pop: () => 'População do setor',
  rail: () => 'Ferrovia (+50%)',
  sede: (c, um) => (um ? 'Perdas pelo cerco' : 'Perdas em ' + pl(c, 'setor cercado', 'setores cercados')),
  fome: () => 'Fome',
  nasce: (c) => 'Crescendo em ' + pl(c, 'setor', 'setores'),
  base: () => 'Comércio básico',
  colh: () => 'Colheita dos setores',
  farm: (c) => pl(c, 'fazenda', 'fazendas'),
  clima: () => 'Clima ruim',
  cons: () => 'Consumo das tropas',
  longe: () => 'Tropas longe de transporte',
  flor: (c) => pl(c, 'setor de floresta', 'setores de floresta'),
  resto: () => 'Demais setores',
  mfe: (c) => pl(c, 'mina de ferro', 'minas de ferro'),
  mca: (c) => pl(c, 'mina de carvão', 'minas de carvão'),
  poc: (c) => pl(c, 'poço de petróleo', 'poços de petróleo'),
  ser: (c) => pl(c, 'serraria', 'serrarias'),
  jorro: () => 'Jorro de petróleo',
};
const REC = {
  food: ['Alimentos', ''],
  iron: ['Ferro', 'Construa minas de ferro em setores com depósito.', 'mfe'],
  coal: ['Carvão', 'Construa minas de carvão em setores com depósito.', 'mca'],
  oil: ['Petróleo', 'Construa poços em setores com petróleo.', 'poc'],
  wood: ['Madeira', 'Serrarias em setores de floresta aumentam a produção.', 'ser'],
};
// linhas com valor visível: primeiro os ganhos, depois as perdas, sempre do maior para o menor
export function linhas(m, mul, d, um, ev) {
  const min = 0.5 / 10 ** d;
  return m.l
    .map(([k, v, c]) => [k === 'ev' ? evInfo(ev)?.n || 'Evento' : NOME[k](c, um), v * mul])
    .filter((x) => Math.abs(x[1]) >= min)
    .sort((a, b) => (b[1] > 0) - (a[1] > 0) || Math.abs(b[1]) - Math.abs(a[1]))
    .map(([n, v]) => `<div class="ml"><span>${n}</span><b class="${v < 0 ? 'mr' : 'mg'}">${num(v, d)}</b></div>`)
    .join('');
}
const card = (tit, val, corpo, dica, ruim) =>
  `<div class="mh2${ruim ? ' mruim' : ''}"><span>${tit}</span><b>${val}</b></div>${corpo}${dica ? `<div class="mf">${dica}</div>` : ''}`;
const neutra = (n, v) => `<div class="ml"><span>${n}</span><b>${v}</b></div>`;
const tem = (m, k) => m.l.some((x) => x[0] === k);

export function cardOuro(m, x = {}) {
  const um = m.r >= 0,
    g = m.g,
    d = um ? 2 : 1;
  let dica = '';
  if (tem(g, 'reb')) dica = um ? 'Retome o setor para voltar a receber.' : 'Retome os setores em revolta.';
  else if (tem(g, 'cerco')) dica = 'Abra caminho até o setor cercado ou construa um aeroporto nele.';
  else if (tem(g, 'dam')) dica = um ? 'Reconstrua o setor para recuperar a produção.' : 'Reconstrua os setores danificados.';
  else if (tem(g, 'occ')) dica = um ? `Volta ao normal em ${clk(m.occ)}${x.eco ? ', ou ao integrar' : ''}.` : 'A ocupação acaba com o tempo' + (x.eco ? ' ou ao integrar.' : '.');
  else if (tem(g, 'enc')) dica = 'Conquiste o caminho por terra até a capital.';
  else if (x.porto) dica = `Um porto ${um ? 'aqui ' : ''}rende até ${num(0.9 * vel(), 1)}/s.`;
  return card(um ? 'Ouro do setor' : 'Ouro', num(g.t * vel(), d) + '/s', linhas(g, vel(), d, um, m.ev), dica);
}
const ritmo = (v) => {
  const s = 1 / Math.abs(v);
  return v < 0 ? num(v * 60, 1) + '/min' : s >= 1.5 ? '+1 a cada ' + Math.round(s) + ' s' : num(v, 1) + '/s';
};
export function cardTropas(m, x = {}) {
  const a = m.a,
    v = a.t * vel(),
    rows = linhas(a, vel() * 60, 1, m.r >= 0, m.ev).replace(/<\/b>/g, '/min</b>');
  if (m.r < 0) {
    const c = a.cheios;
    return card(
      'Tropas do país',
      num(v * 60, 0) + '/min',
      rows + (c ? neutra('Setores com tropas no limite', c + ' de ' + a.secs) : ''),
      c ? 'Um setor no limite só ganha tropas recrutando.' : 'Ferrovia faz as tropas crescerem 50% mais rápido.',
      v < 0,
    );
  }
  const tit = x.nome ? x.nome + ': tropas' : 'Tropas';
  if (tem(a, 'reb')) return card(tit, 'parado', rows, 'O setor em revolta não gera tropas.', true);
  if (tem(a, 'sede')) return card(tit, ritmo(v), rows, 'Abra caminho ou construa um aeroporto.', v < 0);
  if (tem(a, 'fome')) return card(tit, ritmo(v), rows, 'Falta comida: construa fazendas ou reduza o exército.', v < 0);
  if (a.cheio)
    return card(
      tit,
      'parado',
      neutra('Limite natural do setor', a.lim),
      'O setor chegou ao limite: agora só recrutando.' + (x.fort ? '' : ' Uma fortaleza aumenta o limite em 30.'),
    );
  return card(tit, ritmo(v), rows, `Cresce sozinho até ${a.lim}. Depois, só recrutando.${x.rail ? '' : ' Ferrovia: +50%.'}`);
}
// regra em ecoSupply (src/econ.js)
const LONGE = ['40+ tropas sem transporte perto: +30% de comida', 'Perto de rio ou lago: +15%', 'Ferrovia, porto ou aeroporto no setor ou ao lado: sem gasto extra']
  .map((t) => `<div>• ${t}</div>`)
  .join('');
export function cardRec(m, k) {
  const e = m.e && m.e[k];
  if (!e) return '';
  const mul = vel() * 60,
    cheio = e.have >= e.max - 1;
  let dica = REC[k][1];
  if (cheio) dica = 'Estoque cheio: o que passar disso se perde.';
  else if (k === 'food') dica = (e.t < 0 ? '<div>Construa fazendas ou reduza o exército.</div>' : '') + (tem(e, 'longe') ? LONGE : '') || 'Fazendas aumentam a colheita.';
  else if (tem(e, 'occ')) dica = 'Setor ocupado rende metade até ser integrado.';
  return card(REC[k][0], num(e.t * mul, 1) + '/min', linhas(e, mul, 1, false, m.ev) + neutra('Estoque', e.have + ' de ' + e.max), dica, e.t < 0);
}

/* ---------- controle: pede as parcelas ao servidor e mostra o card junto ao mouse ---------- */
// ctx: {send, on() -> pode mostrar, reg(id) -> setor do jogador ou null, sel() -> setor aberto no painel, html(chave, dados, id) -> conteúdo}
let C = null,
  alvo = null, // {k: chave, id: setor ou -1, x, y, t: quando o mouse chegou, wait: atraso, mapa: veio do mapa}
  timer = 0;
const dados = new Map(), // id do setor (ou -1) -> última resposta
  pedido = new Map(),
  el = document.createElement('div');
export const motDe = (id) => dados.get(id);
// repete o pedido no máximo a cada 1 s
export function pedeMot(id) {
  const t = performance.now();
  if (!C || t - (pedido.get(id) || -1e9) < 1000) return;
  pedido.set(id, t);
  C.send({t: 'mot', r: id});
}
export function motMsg(m) {
  dados.set(m.r, m);
  mostra();
}
export function motLimpa() {
  dados.clear();
  pedido.clear();
  motSai();
}
export function motSai() {
  alvo = null;
  clearTimeout(timer);
  el.style.display = 'none';
}
export const motMapa = () => !!(alvo && alvo.mapa);
function mostra() {
  if (!alvo) return;
  if (!C.on()) return motSai();
  if (performance.now() - alvo.t < alvo.wait - 5) return;
  const m = dados.get(alvo.id),
    h = m ? C.html(alvo.k, m, alvo.id) : '';
  if (!h) {
    el.style.display = 'none';
    return;
  }
  if (el._h !== h) el.innerHTML = el._h = h;
  el.style.display = 'block';
  const w = el.offsetWidth,
    a = el.offsetHeight;
  let l = alvo.x + 16,
    t = alvo.y + 18;
  if (l + w > innerWidth - 8) l = alvo.x - w - 10;
  if (t + a > innerHeight - 8) t = Math.min(alvo.y - 10, alvo.topo || 1e9) - a; // não cobre a barra de baixo
  el.style.left = Math.max(6, l) + 'px';
  el.style.top = Math.max(6, t) + 'px';
}
export function motAlvo(k, id, x, y, wait, topo = 0, mapa = false) {
  if (!alvo || alvo.k !== k || alvo.id !== id || alvo.mapa !== mapa) {
    motSai();
    alvo = {k, id, t: performance.now(), wait, mapa};
    timer = setTimeout(mostra, wait);
    pedeMot(id);
  }
  Object.assign(alvo, {x, y, topo});
  if (el.style.display === 'block') mostra();
}
export function initMot(ctx) {
  C = ctx;
  el.id = 'motcard';
  el.className = 'panel';
  el.setAttribute('role', 'tooltip');
  document.body.appendChild(el);
  const acha = (n) => n && n.closest && n.closest('[data-mot]'),
    de = (b) => (b.dataset.mot.startsWith('s-') ? (C.sel() ? C.sel().id : -2) : -1);
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const b = acha(e.target);
    if (!b || !C.on()) {
      if (alvo && !alvo.mapa) motSai();
      return;
    }
    const barra = b.closest('#bbar'),
      id = de(b);
    if (id < -1) return;
    motAlvo(b.dataset.mot.replace('s-', ''), id, e.clientX, e.clientY, 150, barra ? barra.getBoundingClientRect().top - 8 : 0);
  });
  for (const ev of ['pointerdown', 'wheel', 'keydown', 'blur']) addEventListener(ev, motSai, {capture: true, passive: true});
  document.documentElement.addEventListener('pointerleave', motSai);
  // com o card aberto, os números acompanham o jogo; se o alvo sumiu de baixo do mouse, o card some
  setInterval(() => {
    if (!alvo) return;
    if (!C.on() || (alvo.id >= 0 && !C.reg(alvo.id))) return motSai();
    if (!alvo.mapa) {
      const b = acha(document.elementFromPoint(alvo.x, alvo.y));
      if (!b || de(b) !== alvo.id) return motSai();
    }
    pedeMot(alvo.id);
  }, 500);
}
