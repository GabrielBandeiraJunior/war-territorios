import {LAND_UNITS} from './landdata.js';
// separado do client.js
import {clk, real} from './vel.js';
import {sfx} from './audio.js';
import {makeWaterLayer} from './waterlayer.js';
import {W, H, wdx} from './world.js';
import {$} from './dom.js';
import {depOf, BUILD_RES} from './climate.js';
import {integWait, integTxt} from './ecoui.js';
import {navyLoad} from './navyui.js';
import {drawIcon} from './icons.js';
import {BUILD} from './build.js';
import {avarias} from './obras.js';
import {tkR} from './estado.js';
import {
  AIR,
  BAN,
  COST,
  ECOS,
  FXI,
  GOV,
  LAND,
  TUT,
  cfg,
  ctx,
  curSc,
  curWl,
  disp,
  gt,
  hist,
  humanNat,
  isHost,
  myGold,
  lateOk,
  nations,
  newbies,
  phase,
  players,
  realNat,
  recSel,
  refreshEcoModal,
  reg,
  regions,
  rn,
  selAll,
  sendMode,
  sendQty,
  toast,
  tutSeen,
  ws,
} from './client.js';

/* ---------- rede ---------- */
// sandbox "todos os países": o anfitrião dá ordens por qualquer país; humanNat é o país em foco (muda ao tocar num setor de outro país)
const godOn = () => !!(cfg && cfg.sandbox && isHost && cfg.sb && cfg.sb.god && phase === 'play');
const send = (o) => {
  if (godOn() && humanNat && o.t !== 'sb' && o.t !== 'chat') o.as = humanNat;
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(o));
  if (TUT) tutSeen(o);
};
// tanques e artilharia no envio: null = proporcional às tropas, 0 = não vão, n = até n por setor
const levar = {tk: null, art: null};
const escolhaLevar = () => Object.fromEntries(Object.entries(levar).filter(([, v]) => v !== null));
const sendTroops = (a, b, p) => {
  if (sendMode === 'qty') {
    const mx = Math.floor(a.armies - 1);
    if (mx < 1) {
      toast('Poucas tropas em ' + rn(a) + ' para enviar');
      return false;
    }
    const n = Math.max(1, Math.min(sendQty || Math.floor(mx / 2) || 1, mx));
    sfx('send');
    return send({t: 'send', from: a.id, to: b.id, n, ...escolhaLevar()});
  }
  if (Math.floor((a.armies - 1) * p) < 1) {
    toast('Poucas tropas em ' + rn(a) + ' para enviar ' + Math.round(p * 100) + '% — escolha uma porcentagem maior');
    return false;
  }
  sfx('send');
  return send({t: 'send', from: a.id, to: b.id, p, ...escolhaLevar()});
};
// seleção múltipla: uma mensagem por lote de setores (o servidor aceita só 40 mensagens/s e 1500 caracteres por mensagem)
const sendMany = (t, ids, extra) => {
  for (let i = 0; i < ids.length; i += 150) send({t, rs: ids.slice(i, i + 150), ...extra});
};
// vários setores -> um destino: lotes, para o limite de mensagens do servidor não descartar parte do envio. Devolve quantos setores enviaram
const sendTroopsMany = (L, b, p, sem = 0) => {
  // sem: selecionados que não alcançam o destino
  if (L.length < 2 && !sem) return L.length && sendTroops(L[0], b, p) !== false ? 1 : 0;
  const mx = (a) => Math.floor(a.armies - 1),
    qty = sendMode === 'qty',
    vao = L.filter((a) => (qty ? mx(a) >= 1 : Math.floor((a.armies - 1) * p) >= 1)),
    ids = (l) => l.map((a) => a.id),
    lote = (l, x) => sendMany('send', ids(l), {to: b.id, ...x, ...escolhaLevar()});
  if (qty && sendQty) lote(vao, {n: sendQty});
  else if (qty) {
    // sem quantidade escolhida: metade de cada setor, no mínimo 1
    lote(
      vao.filter((a) => mx(a) >= 2),
      {p: 0.5},
    );
    lote(
      vao.filter((a) => mx(a) < 2),
      {n: 1},
    );
  } else lote(vao, {p});
  if (vao.length) sfx('send');
  const fora = L.length - vao.length;
  if (fora || sem) toast('Não enviaram: ' + [fora && fora + ' com poucas tropas', sem && sem + ' sem caminho até lá'].filter(Boolean).join(' · '));
  return vao.length;
};
// rios e lagos: desenhados uma vez numa imagem (6 px por célula) e só reaproveitados a cada quadro (desenhar os polígonos todo quadro custava caro em PC fraco)
let _wp = null,
  _wpWl = 0;
function drawWaters() {
  if (!_wp || _wpWl !== curWl) {
    _wp = makeWaterLayer(W, H, 6, curWl === 4);
    _wpWl = curWl;
  }
  ctx.drawImage(_wp, 0, 0, W, H);
}
const ecoModalOpen = () => !!document.getElementById('ecomodal');
function toggleEcoModal() {
  let m = document.getElementById('ecomodal');
  if (m) return m.remove();
  m = document.createElement('div');
  m.id = 'ecomodal';
  m.className = 'panel';
  m.setAttribute('role', 'dialog');
  m.setAttribute('aria-label', 'Economia do país');
  m.style.cssText =
    'position:fixed;left:50%;top:80px;transform:translateX(-50%);width:min(620px,94vw);max-height:70vh;z-index:30;display:flex;flex-direction:column;padding:12px 14px';
  m.innerHTML = '<button class="alt" style="position:absolute;right:8px;top:8px" aria-label="Fechar">✕</button><div class="ecob" style="overflow:auto"></div>';
  const close = () => {
    m.remove(); // Esc e volta do foco: modal.js
  };
  m.querySelector('button').onclick = close;
  document.body.appendChild(m);
  refreshEcoModal();
}
const ecoOn = () => !!(cfg && cfg.eco);
const EXTRA_COST = {farm: 60, mfe: 90, mca: 90, poc: 100, ser: 70},
  RES_NM = {iron: 'ferro', coal: 'carvão', wood: 'madeira', oil: 'petróleo'};
// de uma lista de setores: ok = os que podem receber a construção, can = quantos os recursos pagam agora, lim = o que está faltando para os demais
const buildFit = (L, type) => {
  const eco = ecoOn(),
    un = type === 'tk' || type === 'art' ? LAND_UNITS[type] : null, // tanques e artilharia: várias unidades por setor, sem fila
    ok = L.filter((x) => {
      if (un) return !x.rebel && (x[type] || 0) < LAND_UNITS.max;
      const q = (eco && x.eq ? x.eq : []).filter((i) => i[0] === 'b');
      return !x.rebel && !x[type] && !(type === 'port' && !x.coastal) && !(MINE_RES[type] && eco && !mineOkC(x, type)) && q.length < 6 && !q.some((i) => i[1] === type);
    }),
    f = ECOS && ECOS.f,
    have = f ? {iron: f[1], coal: f[2], wood: f[3], oil: f[12] ?? 0} : {iron: 0, coal: 0, wood: 0, oil: 0},
    need = [
      ['ouro', un ? un.gold : COST[type] || EXTRA_COST[type] || 0, Math.floor(myGold)],
      ...Object.entries((eco && (un ? {iron: un.iron} : BUILD_RES[type])) || {}).map(([m, v]) => [RES_NM[m], v, have[m]]),
    ]
      .filter((x) => x[1] > 0)
      .map(([nm, v, h]) => [nm, Math.max(0, Math.floor(h / v))]),
    can = Math.min(ok.length, ...need.map((x) => x[1]));
  return {ok, can, lim: need.filter((x) => x[1] === can && can < ok.length).map((x) => x[0])};
};
const build = (r, type) => {
  const L = selAll();
  if (L.length > 1) {
    // vai a seleção inteira: o servidor constrói onde dá e responde com o resultado real (aviso no topo)
    sendMany(
      'build',
      L.map((x) => x.id),
      {b: type},
    );
  } else if (MINE_RES[type] && ecoOn() && !mineOkC(r, type)) {
    toast(
      type === 'ser'
        ? 'Serraria só em setor de floresta (veja o modo de mapa Terreno).'
        : 'Sem depósito de ' +
            {iron: 'ferro', coal: 'carvão', oil: 'petróleo'}[MINE_RES[type]] +
            ' em ' +
            rn(r) +
            '. Veja o modo de mapa Recursos (cinza = ferro, marrom = carvão, azul = ambos, laranja = petróleo).',
    );
  } else send({t: 'build', r: r.id, b: type});
};
const hasDeposit = (r) => {
  const d = depOf(r);
  return d.iron + d.coal + d.oil > 0;
};
// cada extração só onde há o recurso (serraria: floresta)
const MINE_RES = {mfe: 'iron', mca: 'coal', poc: 'oil', ser: 'wood'},
  MINE_NM = {mfe: 'Mina de ferro', mca: 'Mina de carvão', poc: 'Poço de petróleo', ser: 'Serraria'},
  mineOkC = (r, t) => (t === 'ser' ? r.ter === 1 : depOf(r)[MINE_RES[t]] > 0);
// reconstrói só os setores danificados da seleção (ou o indicado, sem seleção múltipla); os inteiros são ignorados. Se o ouro não dá para todos, o servidor avisa
const reconAll = (r) => {
  const S = selAll(),
    many = S.length > 1,
    dm = (many ? S : [r]).filter((x) => x && (x.dam || avarias(x).length));
  if (!dm.length) return toast('Nenhum setor selecionado precisa de reconstrução');
  sendMany(
    'recon',
    dm.map((x) => x.id),
  );
  if (many) toast('Reconstruindo os danificados: ' + dm.length + ' de ' + S.length + ' setores selecionados');
};
// setores ocupados da seleção (sem seleção múltipla: do país todo) e, deles, os que já podem ser integrados
const integList = () => {
  const sel = selAll(),
    base = sel.length > 1 ? sel : regions.filter((x) => humanNat && x.nat === humanNat),
    oc = ecoOn() ? base.filter((x) => x.occ && !x.rebel) : [];
  return {oc, ok: oc.filter((x) => !x.eagit && integWait(x, gt) <= 0)};
};
const integAll = () => {
  const {ok} = integList();
  if (ok.length)
    sendMany(
      'ecoi',
      ok.map((x) => x.id),
    );
};
const recruit = (r) => {
  const L = selAll();
  if (L.length > 1) {
    const ok = L.filter((y) => !y.rebel);
    sendMany(
      'recruit',
      ok.map((x) => x.id),
      {n: recSel},
    );
    toast('Recrutando em ' + ok.length + ' setores selecionados');
  } else send({t: 'recruit', r: r.id, n: recSel});
  sfx('notify');
};
function showOverlay(id) {
  document.body.classList.toggle('inmenu', id === 'menu');
  document.body.classList.toggle('fim', id === 'end'); // tela final: esconde as barras da partida, que ficariam por cima dela
  if (id === 'menu') {
    setTimeout(staleReload, 0);
    if (window.__updRefresh) window.__updRefresh(); // volta ao menu: reconfere se há versão nova (o botão de atualizar não pode sumir)
  }
  for (const o of ['menuov', 'roomsov', 'rankov', 'contov', 'loading', 'end', 'lost']) $('#' + o).style.display = o === id || (id === 'menu' && o === 'menuov') ? 'flex' : 'none';
}
// recarga de silos (míssil) e aeroportos (bombardeiro/espião): tempo que falta até poder lançar de novo
function cdRem(kind, r) {
  if (kind === 'oc') return integWait(r, gt);
  if (kind === 'sm' || kind === 'sa') return Math.max(0, (r[kind === 'sm' ? 'cd' : 'acd'] || 0) - gt); // o próprio setor
  if (kind === 'g') return Math.min(...r.adj.map((i) => regions[i]).map((s) => (humanNat && s.nat === humanNat && s.art && !s.rebel ? Math.max(0, (s.gcd || 0) - gt) : Infinity))); // artilharia vizinha
  const L = humanNat ? nations[humanNat].secs.filter((s) => (kind === 'm' ? s.silo : s.air)) : [],
    R = kind === 'm' ? tkR(humanNat, 'm') : AIR.R,
    k = kind === 'm' ? 'cd' : 'acd';
  let best = Infinity;
  for (const s of L) if (Math.hypot(wdx(s.cx, r.cx), s.cy - r.cy) <= R) best = Math.min(best, Math.max(0, (s[k] || 0) - gt));
  return best;
}
function cdTxt(kind, r) {
  if (kind === 'oc') return integTxt(r, gt);
  const t = cdRem(kind, r);
  if (t === Infinity) return '';
  if (kind === 'sm' || kind === 'sa')
    return t > 0
      ? `⏳ ${kind === 'sm' ? 'Silo' : 'Aeroporto'} recarregando: <b>${Math.ceil(real(t))} s</b> para o próximo ${kind === 'sm' ? 'míssil' : 'avião'}`
      : `✔ ${kind === 'sm' ? 'Silo' : 'Aeroporto'} pronto para lançar`;
  if (kind === 'g') return t > 0 ? `⏳ Recarregando: <b>${Math.ceil(real(t))} s</b>` : '✔ Pronta para disparar';
  const w = kind === 'm' ? 'míssil' : 'avião';
  return t > 0 ? `⏳ Próximo ${w} em <b>${Math.ceil(real(t))} s</b> (recarga)` : `✔ ${kind === 'm' ? 'Míssil' : 'Aeroporto'} pronto — alvo dentro do alcance`;
}
const SHIPIMG = {};
// imagens do jogo (WebP) só são baixadas ao entrar numa partida: o menu abre mais leve
let _sprL = false;
function loadSprites() {
  if (_sprL) return;
  _sprL = true;
  FXI.src = 'fx.webp';
  navyLoad();
  for (const k in SHIPIMG) SHIPIMG[k].src = 'ship-' + k + '.webp';
} // navios (Kenney, CC0): veleiro (1799), vapor (1914), cargueiro de guerra (1938), moderno no resto
function drawShip(x, y, px, ang) {
  const im = SHIPIMG[{nap: 'sail', ww1: 'steamer', ww2: 'freighter'}[curSc] || 'modern'];
  if (!im || !im.complete || !im.naturalWidth) {
    drawIcon(ctx, 'ship', x, y, px, ang);
    return;
  }
  const o = shipSprite(im),
    k = (px * 1.25) / o.w;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.drawImage(o.c, -(o.w / 2 + o.pad) * k, -(o.h / 2 + o.pad) * k, (o.w + 2 * o.pad) * k, (o.h + 2 * o.pad) * k);
  ctx.restore();
}
// navio já com a sombra desenhada, uma vez só (o desfoque de sombra a cada quadro pesava com várias marchas)
const _shipSh = new Map();
function shipSprite(im) {
  let o = _shipSh.get(im);
  if (o) return o;
  const w = 128,
    h = Math.max(1, Math.round((w * im.naturalHeight) / im.naturalWidth)),
    pad = 14,
    c = document.createElement('canvas');
  c.width = w + pad * 2;
  c.height = h + pad * 2;
  const g = c.getContext('2d');
  g.shadowColor = 'rgba(0,0,0,.55)';
  g.shadowBlur = 12;
  g.drawImage(im, pad, pad, w, h);
  o = {c, w, h, pad};
  _shipSh.set(im, o);
  return o;
}
const techBan = (k) => BAN.has('tech') || BAN.has('tech:' + k);
// nomes e dicas de construção de acordo com a época (sem mísseis em 1799, sem 'aeroporto' em 1914 etc.)
const ERA_BLD = {
  nap: {fab: ['Manufatura', 'Manufatura 130: -15% no custo de recrutar (até 3). Alvo prioritário do inimigo!']},
  ww1: {
    air: ['Campo de aviação', 'Campo de aviação 110. Lança bombardeiros e aviões de reconhecimento (alcance 55)'],
    fab: ['Fábrica', 'Fábrica estatal 130: -15% no custo de recrutar e -12% nos aviões (até 3 fábricas). Alvo prioritário de bombas!'],
  },
  ww2: {
    air: ['Aeródromo', 'Aeródromo 110. Lança bombardeiros e aviões de reconhecimento; permite paraquedistas (alcance 55)'],
    fab: ['Fábrica', 'Fábrica estatal 130: -15% no custo de recrutar e -12% nos aviões (até 3 fábricas). Alvo prioritário de bombas!'],
  },
};
function eraText(root) {
  const E = ERA_BLD[curSc] || {};
  for (const [k, [n, t]] of Object.entries(E)) {
    const b = root.querySelector('[data-b="' + k + '"]');
    if (!b) continue;
    const sp = b.querySelector('.n');
    if (sp) sp.textContent = ' ' + n;
    b.title = t.replace(/(\d+)/, '$1');
  }
  const h = [...root.querySelectorAll('div')].find((d) => d.textContent.startsWith('Trilho:') && !d.children.length);
  if (h) {
    const x = [];
    if (!BAN.has('rail')) x.push('Trilho: +50% tropas e envio instantâneo entre setores ligados.');
    x.push('Fortaleza: defesa +1 e mais tropas.', 'Porto: ouro e alcance marítimo.');
    h.textContent = x.join(' ');
  }
}
function scApplyUI() {
  const b = document.getElementById('bres');
  if (b) b.style.display = BAN.has('tech') ? 'none' : '';
}
// versão nova no servidor: sem aviso nem botão (quem joga pelo site só precisa recarregar); recarrega sozinho ao voltar ao menu, uma vez por versão
function verCheck(v) {
  if (v && v !== BUILD && parseInt(v, 36) > parseInt(BUILD, 36)) window.__stale = v;
} // só recarrega se o servidor da sala for MAIS NOVO (sala antiga, de versão anterior, continua jogando normalmente)
function staleReload() {
  const v = window.__stale;
  if (!v) return;
  try {
    if (sessionStorage.getItem('war_rl') === v) return;
    sessionStorage.setItem('war_rl', v);
  } catch {
    return;
  }
  location.reload();
}
const _cc = document.createElement('canvas');
const _cx = _cc.getContext('2d', {willReadFrequently: true});
function cssRGB(css) {
  _cx.clearRect(0, 0, 1, 1);
  _cx.fillStyle = css;
  _cx.fillRect(0, 0, 1, 1);
  const d = _cx.getImageData(0, 0, 1, 1).data;
  return [d[0], d[1], d[2]];
}
function drawEndViz(root) {
  const mc = root.querySelector('.endmap'),
    lc = root.querySelector('.endchart');
  if (mc) {
    mc.width = W;
    mc.height = H;
    const g = mc.getContext('2d'),
      img = g.createImageData(W, H),
      px = new Uint32Array(img.data.buffer),
      cols = nations.map((n) => {
        if (!n) return 0;
        const [r, gg, b] = cssRGB(n.color);
        return (0xff000000 | (b << 16) | (gg << 8) | r) >>> 0;
      });
    for (let i = 0; i < W * H; i++) {
      const rg = reg[i],
        rr = rg >= 0 ? regions[rg] : null;
      px[i] = LAND[i] ? cols[rr ? rr.nat : disp[i]] || 0xff3a3a3a : 0xff1a1208;
    }
    g.putImageData(img, 0, 0);
  } // mapa final pelo dono real do setor (o dono 'exibido' pode estar defasado no fim)
  if (lc && hist.length > 1) {
    const w = (lc.width = 640),
      h = (lc.height = 200),
      g = lc.getContext('2d'),
      last = hist[hist.length - 1][1],
      ids = [];
    const top = nations
      .filter((n) => n)
      .sort((a, b) => (last[b.id] || 0) - (last[a.id] || 0))
      .slice(0, 5)
      .map((n) => n.id);
    if (humanNat && !top.includes(humanNat)) top.push(humanNat);
    let mx = 0.05;
    for (const [, v] of hist) for (const id of top) mx = Math.max(mx, v[id] || 0);
    mx = Math.ceil(mx * 20) / 20;
    const t0 = hist[0][0],
      t1 = hist[hist.length - 1][0] || 1,
      X = (t) => 34 + ((t - t0) / Math.max(1, t1 - t0)) * (w - 44),
      Y = (v) => h - 22 - (v / mx) * (h - 34);
    g.fillStyle = 'rgba(255,255,255,.04)';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.12)';
    g.fillStyle = '#a9aca4';
    g.font = '11px system-ui';
    g.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const v = (mx * i) / 4,
        y = Y(v);
      g.beginPath();
      g.moveTo(34, y);
      g.lineTo(w - 8, y);
      g.stroke();
      g.fillText((v * 100).toFixed(0) + '%', 2, y + 4);
    }
    const tm = Math.max(1, Math.round((t1 - t0) / 60));
    g.fillText('0', 34, h - 6);
    g.fillText(tm + ' min', w - 48, h - 6);
    for (const id of top) {
      const n = nations[id];
      g.beginPath();
      hist.forEach(([t, v], i) => {
        const x = X(t),
          y = Y(v[id] || 0);
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      });
      g.strokeStyle = n.color;
      g.lineWidth = id === humanNat ? 3.2 : 2;
      g.stroke();
    }
  }
}
function showStats(st, target) {
  const el = $('#' + (target || 'endstats'));
  if (!st.length) {
    el.innerHTML = '';
    return;
  }
  const best = (k) => st.slice().sort((a, b) => b[k] - a[k])[0];
  const aw = [
    ['🏆 Maior pico de território', best('peak'), (r) => (r.peak * 100).toFixed(1) + '%'],
    ['⚔ Mais conquistas', best('conq'), (r) => r.conq + ' setores'],
    ['💀 Mais baixas causadas', best('kills'), (r) => r.kills + ' tropas'],
    ['💰 Mais ouro acumulado', best('gold'), (r) => r.gold],
  ];
  const nm = (r) => r.name + (r.pl ? ' (👤 ' + (players.find((p) => p.nat === r.id)?.name || 'jogador') + ')' : '');
  el.innerHTML = `<div class="endviz"><div><small>Mapa final</small><canvas class="endmap"></canvas></div><div><small>Território ao longo da partida</small><canvas class="endchart"></canvas><div class="lgd">${
    hist.length > 1
      ? [
          ...new Set(
            [
              ...nations
                .filter((n) => n)
                .sort((a, b) => b.cells - a.cells)
                .slice(0, 5)
                .map((n) => n.id),
              humanNat,
            ].filter(Boolean),
          ),
        ]
          .map((id) => `<span><i style="background:${nations[id].color}"></i>${nations[id].name}</span>`)
          .join('')
      : ''
  }</div></div></div><div class="awards">${aw.map(([t, r, f]) => `<div><small>${t}</small><b>${r.name}</b><span>${f(r)}</span></div>`).join('')}</div>
  <table class="stt"><tr><th>Nação</th><th>Final</th><th>Pico</th><th>Conquistas</th><th>Perdas</th><th>Baixas causadas</th><th>Ouro</th></tr>${st.map((r) => `<tr class="${r.id === humanNat ? 'me' : ''}"><td>${nm(r)}</td><td>${(r.share * 100).toFixed(1)}%</td><td>${(r.peak * 100).toFixed(1)}%</td><td>${r.conq}</td><td>${r.lost}</td><td>${r.kills}</td><td>${r.gold}</td></tr>`).join('')}</table>`;
  drawEndViz(el);
}
// faixa do topo: convite para quem chegou depois do início e, para quem entrou, o tempo de proteção que falta
function lateUpd() {
  const el = $('#latebar'),
    left = phase === 'play' && realNat ? Math.ceil((newbies.get(realNat) || 0) - gt) : 0,
    join = phase === 'play' && lateOk;
  el.style.display = join || left > 0 ? 'flex' : 'none';
  if (!join && left <= 0) return;
  $('#latetxt').textContent = join ? 'Partida em andamento: clique num país de bot para assumir, ou' : `🛡 Proteção de recém-chegado: ${clk(left)} (sem guerra, ninguém te ataca)`;
  $('#latebtn').style.display = join ? '' : 'none';
  $('#latebtn').onclick = () => send({t: 'pick', nat: 0});
}
const TOUCH = matchMedia('(pointer:coarse)').matches; // celular/tablet: sem dicas de teclado/mouse
function updKeys() {
  const e = document.getElementById('keyhint');
  if (e) e.style.display = !TOUCH && GOV.keys && phase === 'play' && innerWidth >= 1150 ? 'flex' : 'none';
} // legenda de atalhos: só no PC, só em jogo
const perf = {t0: 0, n: 0, done: false};

export {
  escolhaLevar,
  integList,
  integAll,
  MINE_NM,
  MINE_RES,
  SHIPIMG,
  TOUCH,
  _cc,
  build,
  buildFit,
  cdRem,
  cdTxt,
  cssRGB,
  drawShip,
  drawWaters,
  ecoModalOpen,
  ecoOn,
  eraText,
  godOn,
  lateUpd,
  loadSprites,
  mineOkC,
  perf,
  reconAll,
  recruit,
  scApplyUI,
  send,
  sendTroopsMany,
  showOverlay,
  showStats,
  techBan,
  toggleEcoModal,
  updKeys,
  verCheck,
  sendMany,
  levar,
};
