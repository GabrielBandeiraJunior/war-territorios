// atalhos de uma tecla: podem ser desligados ou trocados em ⚙ Jogabilidade.
// O jogo só conhece a tecla PADRÃO de cada ação; keyOf() traduz a tecla apertada para ela.
import {regAviso} from './registro.js';
import {$} from './dom.js';

const ACTS = [
  ['q', 'Pesquisa'],
  ['g', 'Acordos'],
  ['m', 'Tipo de mapa'],
  ['l', 'Jogadores'],
  ['c', 'Ir para o meu país'],
  [' ', 'Recrutar no setor'],
  ['r', 'Redistribuir tropas'],
  ['x', 'Atacar vários alvos'],
  ['f', 'Construir fortaleza'],
  ['p', 'Construir porto'],
  ['e', 'Desenhar para selecionar setores'],
  ['o', 'Fila de ordens'],
  ['z', 'Aviso no mapa para aliados'],
  ['v', 'Esconder painéis'],
  ['h', 'Ajuda'],
  ['t', 'Tema claro/escuro'],
  ['w', 'Mapa: cima'],
  ['a', 'Mapa: esquerda'],
  ['s', 'Mapa: baixo'],
  ['d', 'Mapa: direita'],
  ['y', 'Votar sim'],
  ['n', 'Votar não'],
];
const DEFS = new Set(ACTS.map((a) => a[0]));
const LS = 'war_keys';
let off = false,
  map = {}; // tecla padrão -> tecla escolhida ('' = sem atalho); só guarda o que mudou
try {
  const s = JSON.parse(localStorage.getItem(LS) || '{}') || {};
  off = !!s.off;
  for (const [d, k] of Object.entries(s.map || {})) if (DEFS.has(d) && typeof k === 'string' && k.length <= 1) map[d] = k;
} catch (err) {
  regAviso('guardar partida', err);
}

const bound = (d) => map[d] ?? d;
const nome = (k) => (k === ' ' ? 'Espaço' : k.toUpperCase());

// tecla apertada (minúscula) -> tecla padrão da ação; '' = não faz nada. Setas, Enter e Esc valem sempre
export function keyOf(k) {
  if (k.length > 1) return k;
  if (off) return '';
  const a = ACTS.find(([d]) => bound(d) === k);
  if (a) return a[0];
  return DEFS.has(k) ? '' : k;
}

function save() {
  try {
    localStorage.setItem(LS, JSON.stringify({off, map}));
  } catch (err) {
    regAviso('guardar partida', err);
  }
  texts();
  render();
}

// textos que citam atalhos (dicas dos botões, Ajuda e legenda) acompanham a escolha
const orig = new WeakMap();
const troca = (t) =>
  t
    .replace(/ ?Atalho: (Enter|.)( alterna)?\./g, (m, k, alt = '') => {
      if (k === 'Enter') return m;
      const d = k.toLowerCase(),
        n = off ? '' : DEFS.has(d) ? bound(d) : d;
      return n ? ` Atalho: ${nome(n)}${alt}.` : '';
    })
    .replace(/ ?Tecla \d\./g, (m) => (off ? '' : m));
function texts() {
  for (const at of ['title', 'data-tip'])
    document.querySelectorAll(`[${at}*="Atalho: "],[${at}*="Tecla "],[data-key-${at}]`).forEach((e) => {
      const cur = e.getAttribute(at);
      if (cur === null) return;
      const o = orig.get(e) || {};
      // texto novo (o jogo trocou a dica): vira o original
      if (o.last !== cur) o.src = cur;
      o.last = troca(o.src);
      orig.set(e, o);
      e.setAttribute('data-key-' + at, '');
      if (o.last !== cur) e.setAttribute(at, o.last);
    });
  document.querySelectorAll('#helpov kbd').forEach((e) => {
    if (!orig.has(e)) orig.set(e, e.textContent);
    const s = orig.get(e),
      ds = s === 'WASD' ? ['w', 'a', 's', 'd'] : [s === 'Espaço' ? ' ' : s.toLowerCase()];
    if (ds.every((d) => DEFS.has(d))) e.textContent = off ? 'desligado' : ds.map((d) => (bound(d) ? nome(bound(d)) : '—')).join('');
    else if (/^[\d+−]$/.test(s)) e.textContent = off ? 'desligado' : s;
  });
  document.querySelectorAll('#keyhint b').forEach((e) => {
    if (!orig.has(e)) orig.set(e, e.textContent);
    const s = orig.get(e);
    if (s === 'Enter') return;
    e.textContent = off
      ? '—'
      : s
          .split(' ')
          .map((x) => (DEFS.has(x.toLowerCase()) ? (bound(x.toLowerCase()) ? nome(bound(x.toLowerCase())) : '—') : x))
          .join(' ');
  });
}

let wait = null; // ação esperando a nova tecla
const say = (t) => ($('#keymsg').textContent = t);
function render() {
  document.querySelectorAll('#keysw button').forEach((b) => {
    const on = (b.dataset.k === '0') === off;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  });
  const L = $('#keylist');
  L.classList.toggle('off', off);
  L.querySelectorAll('button').forEach((b) => {
    const d = b.dataset.key,
      k = bound(d);
    b.disabled = off;
    b.classList.toggle('on', wait === d);
    b.textContent = wait === d ? 'Aperte…' : k ? nome(k) : 'sem tecla';
    b.setAttribute('aria-label', `${ACTS.find((a) => a[0] === d)[1]}: ${k ? nome(k) : 'sem tecla'}. Trocar`);
  });
  $('#keyrst').disabled = off || !Object.keys(map).length;
}
function stop() {
  if (wait === null) return;
  wait = null;
  render();
}
function set(d, k) {
  if (k === d) delete map[d];
  else map[d] = k;
}
function take(e) {
  if (wait === null) return;
  if (e.key === 'Tab') return stop();
  e.preventDefault();
  e.stopImmediatePropagation();
  if (['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock'].includes(e.key)) return;
  const d = wait,
    lab = ACTS.find((a) => a[0] === d)[1],
    k = (e.key || '').toLowerCase();
  if (k === 'escape') {
    say('Nada mudou.');
    return stop();
  }
  if (k === 'backspace' || k === 'delete') {
    set(d, '');
    say(`${lab}: sem tecla.`);
  } else if (k.length !== 1 || /[\d+\-=_?]/.test(k) || e.ctrlKey || e.metaKey || e.altKey) {
    return say('Essa tecla não pode ser usada. Escolha uma letra, um sinal ou Espaço.');
  } else {
    // tecla já usada por outra ação: as duas trocam entre si
    const old = bound(d),
      dono = ACTS.find((a) => a[0] !== d && bound(a[0]) === k);
    if (dono) set(dono[0], old);
    set(d, k);
    say(`${lab}: ${nome(k)}.` + (dono ? ` ${dono[1]} ficou ${old ? 'com ' + nome(old) : 'sem tecla'}.` : ''));
  }
  wait = null;
  save();
}

export function initKeys() {
  $('#keylist').innerHTML = ACTS.map(([d, n]) => `<div class="kr"><span>${n}</span><button class="alt" data-key="${d}"></button></div>`).join('');
  $('#keylist').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    wait = wait === b.dataset.key ? null : b.dataset.key;
    say(wait === null ? '' : 'Aperte a nova tecla. Backspace deixa sem atalho; Esc cancela.');
    render();
  };
  document.querySelectorAll('#keysw button').forEach(
    (b) =>
      (b.onclick = () => {
        off = b.dataset.k === '0';
        wait = null;
        say('');
        save();
      }),
  );
  $('#keyrst').onclick = () => {
    map = {};
    wait = null;
    say('Atalhos de volta ao padrão.');
    save();
  };
  addEventListener('keydown', take, true); // antes dos atalhos do jogo
  addEventListener('pointerdown', (e) => !e.target.closest('#keylist') && stop(), true);
  texts();
  render();
}
