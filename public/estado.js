// separado do client.js
import {$} from './dom.js';
import {vibra} from './conforto.js';
import {recK, unpackTech} from './techs.js';
import {wdx, seaAccess, linkOk as _linkOk, alliedRoute, reach as _reach, W, H, HIST_END, REAL_END} from './world.js';
import {
  AIR,
  BAN,
  EVUI,
  RECRUIT,
  TECH,
  cfg,
  disp,
  flip,
  gt,
  humanNat,
  logs,
  markNat,
  me,
  myTk,
  natBox,
  nations,
  ntfAdd,
  ntfU,
  phase,
  players,
  reg,
  regions,
  repaintReg,
  techs,
} from './client.js';

/* ---------- estado de jogo (cliente) ---------- */
const NAT_ME = () => nations[humanNat];
const picking = () => phase === 'room' || phase === 'select';
const takenNats = () => players.filter((p) => p.nat && p.id !== me.id).map((p) => p.nat);
const allied = (a, b) => a === b || nations[a].allies.has(b);
// do mesmo lado: aliados, ou suserano e vassalos, contando as alianças do suserano (mesma conta de `bloco` no game.js)
const bloco = (a, b) => allied(a, b) || allied(lordOf(a), lordOf(b));
function log(t) {
  logs.push(t);
  if (logs.length > 6) logs.shift();
  const el = $('#log');
  if (el) el.innerHTML = logs.map((l) => `<div>${l}</div>`).join('');
}
const NTF = [];
const NTF_KEYS = new Set(['perdeu', 'capturou', 'ataque', 'missil', 'artilharia', 'acerto', 'revolta', 'extincao', 'continente', 'diplo']);
let ntfHold = 0; // avisos novos que chegaram enquanto o jogador rolava/apontava a lista (a lista não se mexe até ele soltar)
let ntfQ = 0; // lista marcada para refazer
function ntfRender(force) {
  const l = $('#ntfl');
  if (!l) return;
  const open = $('#ntfp').classList.contains('on');
  const b = $('#ntf');
  $('#ntfn').textContent = ntfU ? ntfU : '';
  b.classList.toggle('new', ntfU > 0);
  // numa guerra chegam centenas de avisos por segundo: com o painel fechado a lista não é refeita (abrir refaz)
  if (!force && !open) return;
  if (!force && open && (l.scrollTop > 2 || $('#ntfp').matches(':hover'))) {
    ntfHold++;
    $('#ntfhold').textContent = '↑ ' + ntfHold + ' novo(s) — clique para ver';
    $('#ntfhold').style.display = 'block';
    return;
  }
  ntfHold = 0;
  $('#ntfhold').style.display = 'none';
  if (force) ntfLista(l);
  else
    ntfQ ||= setTimeout(() => {
      ntfQ = 0;
      ntfLista(l);
    }, 300);
}
function ntfLista(l) {
  l.innerHTML = NTF.length
    ? NTF.map((n) =>
        n.r !== undefined
          ? `<div class="ntfgo" data-r="${n.r}" title="Clique para ver o setor no mapa"><small>${n.t}</small>${n.m} <span class="ntfpin">📍</span></div>`
          : `<div><small>${n.t}</small>${n.m}</div>`,
      ).join('')
    : '<div class="muted">Sem avisos.</div>';
}
// setor citado numa mensagem de texto (log do servidor): procura o nome de um setor no texto; o mais longo vence
let _nmIdx = null;
function regOfText(x) {
  if (!_nmIdx || _nmIdx.n !== regions.length) {
    _nmIdx = {n: regions.length, L: regions.filter((r) => r.name && r.name.length >= 4).map((r) => [r.name, r.id, r.nat])};
    _nmIdx.L.sort((a, b) => b[0].length - a[0].length);
  }
  const txt = String(x).replace(/<[^>]*>/g, '');
  let best = -1;
  for (const [nm, id, nat] of _nmIdx.L) {
    if (!txt.includes(nm)) continue;
    if (best < 0) best = id;
    if (nat === humanNat) {
      best = id;
      break;
    }
  }
  return best < 0 ? undefined : best;
}
// Avisos do mesmo tipo (key: ataque, míssil, revolta...) viram um só, com contador; e no máximo TOAST_MAX avisos simples ficam na tela
// (antes uma chuva de mísseis ou capturas empilhava até cobrir o mapa). Os que têm botões (pedem resposta) não entram no limite.
const TOAST_MAX = 3;
function toast(msg, btns, key, rid) {
  // o sino 🔔 guarda só os avisos de eventos do SEU país (os que aparecem no topo: setor capturado, ataque, míssil, revolta...); clicáveis quando citam um setor
  const ev = !btns && NTF_KEYS.has(key) && !(key === 'continente' && !/Você/.test(msg));
  if (ev) ntfAdd(msg, key, rid);
  if (ev && (key === 'ataque' || key === 'missil' || key === 'artilharia' || key === 'revolta')) vibra(key === 'missil' ? [60, 40, 60] : 45);
  if (ev && document.body.classList.contains('tmv')) return; // celular: avisos simples vão para a caixinha 🔔 (os que pedem resposta continuam na tela)
  const box = $('#toasts'),
    old = key && key !== 'diplo' && box.querySelector(`.toast[data-k="${key}"]`),
    d = document.createElement('div'),
    n = old ? +old.dataset.n + 1 : 1;
  if (old) old.remove();
  d.className = 'toast';
  if (key) d.dataset.k = key;
  if (btns) d.dataset.ask = 1;
  d.dataset.n = n;
  d.innerHTML = `<span>${msg}${n > 1 ? ` <b>×${n}</b>` : ''}</span>`;
  for (const [t, f] of btns || []) {
    const b = document.createElement('button');
    b.textContent = t;
    b.onclick = () => {
      f();
      d.remove();
    };
    d.appendChild(b);
  }
  box.appendChild(d);
  const simple = box.querySelectorAll('.toast:not([data-ask])');
  for (let i = 0; i < simple.length - TOAST_MAX; i++) simple[i].remove(); // saem os mais antigos
  setTimeout(() => d.remove(), btns ? 30000 : 4500);
}
const paraOk = (a, b) => !!(a.air && !BAN.has('para') && b.nat !== a.nat && !a.adj.includes(b.id) && Math.hypot(wdx(a.cx, b.cx), a.cy - b.cy) <= AIR.R); // paraquedistas: do aeroporto a setor INTERIOR inimigo ao alcance
// setores do mesmo país: ponte aérea (base aérea ao alcance) ou marcha setor por setor pelo território (sem ferrovia nem aeroporto)
const _ownC = new Map();
const ligados = (a) => {
  let c = _ownC.get(a.id);
  if (!c || performance.now() - c.t > 700) {
    const seen = new Set([a.id]),
      q = [a];
    for (let i = 0; i < q.length; i++)
      for (const n of q[i].adj) {
        const r = regions[n];
        if (r.nat === a.nat && !seen.has(n) && !(r.rebel && !(r.rarm > 0))) {
          seen.add(n);
          q.push(r);
        }
      }
    if (_ownC.size > 400) _ownC.clear();
    _ownC.set(a.id, (c = {t: performance.now(), s: seen}));
  }
  return c.s;
};
const ownChain = (a, b) => ligados(a).has(b.id);
// setores por onde se chega a um porto: os do país e, por terra, os de quem dá passagem
const idaAoPorto = (a) => {
  const seen = new Set(ligados(a));
  if (BAN.has('allypass')) return seen;
  for (const i of seen)
    for (const j of regions[i].adj) {
      const r = regions[j];
      if (!seen.has(j) && !r.rebel && (r.nat === a.nat || passaC(a.nat, r.nat))) seen.add(j);
    }
  return seen;
};
// pelo mar, de um porto do país ligado por terra a "a": o servidor leva as tropas até o porto e embarca sozinho
const portoOk = (a, b) => {
  if (a.nat !== humanNat || a === b) return false;
  const fim = b.coastal ? [b] : a.nat === b.nat ? [...ligados(b)].map((i) => regions[i]).filter((r) => r.coastal) : [];
  if (!fim.length) return false;
  for (const i of idaAoPorto(a)) {
    const p = regions[i];
    if (p.port && p.coastal && fim.some((r) => r !== p && seaAccess(regions, p, r))) return true;
  }
  return false;
};
const ownOk = (a, b) => a.nat === b.nat && a !== b && ((a.air && !BAN.has('para')) || ownChain(a, b));
const linkOk = (a, b) =>
    _linkOk(regions, a, b) || paraOk(a, b) || ownOk(a, b) || portoOk(a, b) || ((!allied(a.nat, b.nat) || a.nat === b.nat) && alliedRoute(regions, a, b, passaC)),
  reach = (a) => {
    const l = [..._reach(regions, a)]; // cópia: a lista original é guardada e não pode mudar
    if (a.air) for (const b of regions) if (paraOk(a, b)) l.push(b.id);
    return l;
  };
function setOwner(r, nid) {
  const old = nations[r.nat];
  old.secs.splice(old.secs.indexOf(r), 1);
  old.cells -= r.wc;
  r.nat = nid;
  const n = nations[nid];
  n.secs.push(r);
  n.cells += r.wc;
  n.alive = true;
  if (!old.secs.length) old.alive = false;
  const b = natBox[nid];
  for (const c of [
    [r.box[0], r.box[1]],
    [r.box[2], r.box[3]],
  ]) {
    b[0] = Math.min(b[0], c[0]);
    b[1] = Math.min(b[1], c[1]);
    b[2] = Math.max(b[2], c[0]);
    b[3] = Math.max(b[3], c[1]);
  }
  markNat(old.id);
  markNat(nid);
}
/* frente de conquista (só visual) */
const TD = new Int16Array(W * H);
function buildSiege(r, own) {
  const q = [];
  for (const c of r.cells) TD[c] = -1;
  for (const c of r.cells) {
    const x = c % W;
    const nb = [x > 0 ? c - 1 : -1, x < W - 1 ? c + 1 : -1, c >= W ? c - W : -1, c < W * H - W ? c + W : -1];
    for (const n of nb)
      if (n >= 0 && reg[n] !== r.id && disp[n] === own) {
        TD[c] = 0;
        q.push(c);
        break;
      }
  }
  if (!q.length) {
    TD[r.cells[0]] = 0;
    q.push(r.cells[0]);
  }
  for (let k = 0; k < q.length; k++) {
    const c = q[k],
      x = c % W;
    for (const n of [x > 0 ? c - 1 : -1, x < W - 1 ? c + 1 : -1, c >= W ? c - W : -1, c < W * H - W ? c + W : -1])
      if (n >= 0 && reg[n] === r.id && TD[n] < 0) {
        TD[n] = TD[c] + 1;
        q.push(n);
      }
  }
  const order = r.cells
    .map((c) => [(TD[c] < 0 ? 999 : TD[c]) + Math.random() * 2.4, c])
    .sort((a, b) => a[0] - b[0])
    .map((o) => o[1]);
  return {own, order, idx: 0, target: 0, conq: false};
}
function revertSiege(r) {
  const s = r.siege;
  if (!s) return;
  for (let i = 0; i < s.idx; i++) flip(s.order[i], r.nat);
  r.siege = null;
}
function finishSiege(r) {
  const s = r.siege;
  if (!s) return;
  for (let i = s.idx; i < s.order.length; i++) flip(s.order[i], s.own);
  r.siege = null;
}
let sweepI = 0;
// rede de segurança: setor sem cerco ativo nunca fica com pixels da cor do dono antigo (varre alguns setores por quadro)
function sweepColors() {
  for (let k = 0; k < 6; k++) {
    const r = regions[sweepI++ % regions.length];
    if (!r || r.siege) continue;
    for (const c of r.cells)
      if (disp[c] !== r.nat) {
        repaintReg(r);
        break;
      }
  }
}
function stepSieges(dt) {
  sweepColors();
  for (const r of regions) {
    const s = r.siege;
    if (!s) continue;
    const rate = s.conq ? Math.max(90, Math.abs(s.target - s.idx) * 8) * dt : Math.max(10, Math.abs(s.target - s.idx) * 3) * dt;
    let mv = Math.max(1, Math.round(rate));
    if (s.idx < s.target) {
      while (mv-- > 0 && s.idx < s.target) flip(s.order[s.idx++], s.own);
    } else if (s.idx > s.target) {
      while (mv-- > 0 && s.idx > s.target) flip(s.order[--s.idx], r.nat);
    }
    if (s.conq && s.idx >= s.order.length) {
      r.siege = null;
      repaintReg(r);
    } else if (!s.conq && s.idx === 0 && s.target === 0) r.siege = null;
  }
}
const pacts = new Map();
const tkR = (nat, k) => {
  const t = nat === humanNat ? myTk : unpackTech(techs[nat]);
  return TECH[k].R[t[k] | 0];
};
const fabK = () => (humanNat ? Math.min(3, nations[humanNat].secs.filter((s) => s.fab).length) : 0),
  recG = () => RECRUIT.gold * (1 - 0.15 * fabK()) * recK(myTk) * EVUI.recMul();
const passes = new Map(); // 'quem>dono' -> fim da passagem negociada
// pode cruzar o território: mesmo lado ou passagem negociada (mesma conta de `passa` no vassal.js)
const passaC = (a, b) => bloco(a, b) || (passes.get(lordOf(a) + '>' + lordOf(b)) || 0) > gt;
const truces = new Map(),
  wars = new Set(), // pares "a,b" em guerra
  naps = new Set(), // chaves de truces que são tratados de não agressão (30 min)
  rn = (r) => r.name || 'setor ' + r.idx,
  lords = new Map(), // vassalo -> suserano
  lordK = new Map(), // vassalo -> tipo do vínculo (1 = histórico, 2 = governo fantoche)
  lordOf = (id) => lords.get(id) || id,
  vassalsOf = (id) => [...lords].filter(([, l]) => l === id).map(([v]) => v),
  friendlyC = (a, b) => {
    const x = lordOf(a),
      y = lordOf(b); // o vassalo segue os acordos do suserano
    return x === y || allied(x, y) || (truces.get(akey(x, y)) || 0) > gt;
  },
  peaceC = (a, b) => friendlyC(a, b) || (!cfg?.tutorial && !nations[a]?.neutral && !nations[b]?.neutral && !wars.has(akey(a, b)));
const isHist = (e) => e === HIST_END; // aliança histórica do cenário: acaba sozinha aos 10 min (world.js)
const isReal = (e) => e === REAL_END; // aliança militar real do mundo atual: acaba sozinha aos 30 min
const allyExp = new Map(); // par "a,b" -> tempo de jogo em que a aliança expira
const akey = (a, b) => (a < b ? a + ',' + b : b + ',' + a);

export {
  NTF,
  akey,
  allied,
  allyExp,
  bloco,
  buildSiege,
  finishSiege,
  friendlyC,
  isHist,
  isReal,
  linkOk,
  log,
  lordOf,
  lordK,
  lords,
  naps,
  ntfHold,
  ntfRender,
  pacts,
  passes,
  peaceC,
  picking,
  reach,
  recG,
  revertSiege,
  rn,
  setOwner,
  stepSieges,
  takenNats,
  tkR,
  toast,
  truces,
  vassalsOf,
  wars,
};
