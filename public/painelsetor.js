// separado do client.js
import {clk, real, realTxt, vel} from './vel.js';
import {$} from './dom.js';
import {getHostBase} from './host.js';
import {hudEco} from './ecoui.js';
import {TER, CONTS} from './world.js';
import {navyCfg} from './navyui.js';
import {BUILD_RES} from './climate.js';
import {LAND_UNITS} from './landdata.js';
import {BOMB_TER} from './combate.js';
import {setFocusCont} from './diplomacia.js';
import {renderPlayers} from './panelsui.js';
import {specUpd} from './worldfx.js';
import {REAIS} from './scenarios.js';
import {
  BAN,
  COST,
  ECOS,
  MINE_RES,
  akey,
  allied,
  allyExp,
  bMenu,
  build,
  buildFit,
  equipar,
  cfg,
  ctState,
  curSc,
  ecoModalOpen,
  ecoOn,
  eraText,
  flagImg,
  focusCont,
  focusCore,
  friendlyC,
  vassalsOf,
  lords,
  gt,
  humanNat,
  isHist,
  isReal,
  isHost,
  mineOkC,
  myGold,
  myInc,
  nations,
  phase,
  players,
  refreshEcoModal,
  regions,
  rn,
  sampleHist,
  selAll,
  selT,
  send,
  setFocus,
  techLinha,
  toast,
  toggleEcoModal,
  totalLand,
  updGone,
  updSector,
  wars,
} from './client.js';

/* ---------- interface ---------- */
function scBox() {
  // caixa (células) dos setores do cenário, para enquadrar a câmera
  if (!curSc || !regions.length) return null;
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1,
    y1 = -1;
  for (const r of regions) {
    x0 = Math.min(x0, r.box[0]);
    y0 = Math.min(y0, r.box[1]);
    x1 = Math.max(x1, r.box[2]);
    y1 = Math.max(y1, r.box[3]);
  }
  return [x0, y0, x1, y1];
}
function updRoomBar() {
  if (phase !== 'room' && phase !== 'select') {
    $('#selbar').style.display = 'none';
    return;
  }
  $('#selbar').style.display = 'flex';
  const n = humanNat ? nations[humanNat] : null;
  $('#selkick').textContent = `${cfg.name || 'Sala'} · ${players.length} jogador${players.length === 1 ? '' : 'es'}`;
  {
    let h = '';
    if (cfg.botsOnly) h = '';
    else if (n) {
      const sum = (k) => n.secs.reduce((a, r) => a + k(r), 0),
        p = sum((r) => r.pop);
      h = `<div class="seltop">${flagImg(humanNat)}<div><small>Sua nação</small><b>${n.name}</b></div></div><div class="seltiles"><div><small>Setores</small><b>${n.secs.length}</b></div><div><small>Tropas</small><b>${sum((r) => Math.floor(r.armies))}</b></div><div><small>População</small><b>${p >= 1 ? p.toFixed(p < 10 ? 1 : 0) + ' mi' : Math.round(p * 1000) + ' mil'}</b></div></div>${cfg.mil ? `<div class="selpesq">🎓 ${techLinha(humanNat) || 'Começa sem pesquisas prontas'}</div>` : ''}`;
    } else h = '<div class="seltop"><div><small>Sua nação</small><b>Nenhuma ainda</b></div></div>';
    if ($('#selnat')._h !== h) {
      $('#selnat')._h = h;
      $('#selnat').innerHTML = h;
    }
  }
  $('#selmsg').textContent = phase === 'select' ? `Escolha sua nação · ${Math.max(0, Math.ceil(selT))}s` : cfg.botsOnly ? 'Modo só bots' : 'Escolha sua nação';
  const list = players
    .map((p) => `<span style="color:${p.nat ? '#ffd84a' : '#a9aca4'}">${p.name}${p.nat ? ' → ' + nations[p.nat].name : ''}${p.host ? ' ★' : ''}</span>`)
    .join(' · ');
  $('#selsub').innerHTML =
    (cfg.botsOnly
      ? '<b style="color:#ffd84a">Modo só bots:</b> os bots jogam sozinhos até um dominar 100% do mundo. Você assiste. '
      : n
        ? ''
        : 'Clique num país no mapa ou busque pelo nome. ') + `<div style="margin-top:4px">${list}</div>`;
  $('#selgo').style.display = isHost && phase === 'room' ? '' : 'none';
  {
    const bo = !!cfg.botsOnly;
    $('#selpickbox').style.display = bo ? 'none' : '';
    if (!bo) {
      const q = ($('#selq').value || '').toLowerCase();
      const lh =
        nations
          .filter((n) => n && n.alive && !n.neutral && n.secs.length >= 2 && !n.pl && n.name.toLowerCase().includes(q))
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((n) => `<div data-pk="${n.id}"><span class="dot" style="background:${n.color}"></span> ${n.name} <small>${n.secs.length} setores</small></div>`)
          .join('') || '<div style="cursor:default">Nenhum país livre</div>';
      if ($('#sellist')._h !== lh) {
        $('#sellist')._h = lh;
        $('#sellist').innerHTML = lh;
      }
      $('#sellist')
        .querySelectorAll('[data-pk]')
        .forEach(
          (d) =>
            (d.onclick = () => {
              send({t: 'pick', nat: +d.dataset.pk});
              const n = nations[+d.dataset.pk];
              if (n && n.secs.length) focusCore(n.id);
              d.blur();
              $('#sellist').blur();
              $('#selq').blur();
            }),
        );
    }
  }
  $('#selskip').style.display = isHost && phase === 'select' ? '' : 'none';
  $('#selhint').textContent =
    phase === 'room'
      ? isHost
        ? cfg.botsOnly
          ? 'Você é o anfitrião: inicie quando quiser (todos assistem).'
          : 'Você é o anfitrião: inicie quando todos entrarem.'
        : 'Aguardando o anfitrião iniciar.'
      : 'Quem não escolher recebe uma nação aleatória; o resto fica com bots.';
  $('#link').textContent = (getHostBase() || location.origin) + '/?r=' + cfg.id;
}
function goldPop(n) {
  const g = $('#hgold');
  if (!g) return;
  const b = g.getBoundingClientRect(),
    d = document.createElement('div');
  d.className = 'goldpop';
  d.textContent = '+' + n + ' 💰';
  d.style.left = b.left - 4 + 'px';
  d.style.top = b.top - 6 + 'px';
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1800);
  g.classList.add('flash');
  setTimeout(() => g.classList.remove('flash'), 700);
}
// no gráfico Mínimo os painéis não são refeitos a cada atualização do servidor: no máximo uma vez por intervalo
const espera = {};
function segura(k, ms, f) {
  if (!document.body.classList.contains('minfx')) return false;
  const e = (espera[k] ||= {t: 0, q: 0}),
    w = e.t + ms - performance.now();
  if (w <= 0) {
    e.t = performance.now();
    return false;
  }
  e.q ||= setTimeout(() => {
    e.q = 0;
    f();
  }, w + 5);
  return true;
}
function updHud() {
  if (segura('hud', 1000, updHud)) return;
  const n = humanNat ? nations[humanNat] : null;
  if (n) {
    $('#hnat').innerHTML = `${flagImg(humanNat)}<b>${n.name}</b>`;
    $('#hgold').textContent = Math.floor(myGold);
    if (ecoOn() && ECOS) {
      let he = $('#heco');
      if (!he) {
        he = document.createElement('span');
        he.id = 'heco';
        he.className = 'st';
        he.style.cssText = 'display:inline-flex;gap:10px;align-items:center';
        $('#htime').closest('.st').after(he);
        const eb = document.createElement('button');
        eb.id = 'ecobtn';
        eb.className = 'alt';
        eb.title = 'Economia do país: recursos, reservas, filas de construção e recrutamento';
        eb.innerHTML = '🏛 <span class="el">Economia</span>';
        eb.onclick = () => toggleEcoModal();
        he.after(eb);
      }
      const html = hudEco(ECOS);
      if (he._h !== html) {
        he._h = html;
        he.innerHTML = html;
      }
      if (ecoModalOpen()) refreshEcoModal();
    }
    $('#hinc').textContent = `(+${(myInc * vel()).toFixed(1)}/s)`;
    $('#htroops').textContent = n.secs.reduce((s, r) => s + Math.floor(r.armies), 0);
    const s = [n.id, ...vassalsOf(n.id)].reduce((t, i) => t + nations[i].cells, 0) / totalLand;
    $('#hshare').textContent = (s * 100).toFixed(1) + '%' + (vassalsOf(n.id).length ? ' (com vassalos)' : lords.has(n.id) ? ' (vassalo)' : '');
    $('#hmeta i').style.width = Math.min(100, (s * 10000) / cfg.goal) + '%';
  } else {
    $('#hnat').innerHTML = '<b>Espectador</b>';
    $('#hgold').textContent = '–';
    $('#hinc').textContent = '';
    $('#htroops').textContent = '–';
    $('#hshare').textContent = '–';
    $('#hmeta i').style.width = '0';
  }
  $('#hgoal').textContent = 'meta ' + cfg.goal + '%';
  $('#specbtn').style.display = 'none'; // sem "voltar a jogar": não se entra numa partida já iniciada
  const t = Math.floor(cfg.tl ? Math.max(0, cfg.tl * 60 - real(gt)) : real(gt)); // com limite de tempo, mostra o que falta
  $('#htime').previousElementSibling.textContent = cfg.tl ? 'Resta ' : 'Tempo ';
  $('#htime').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  updSector();
  updRank();
}
const terTxt = (r) => {
  const t = TER[r.ter],
    p = [];
  if (t.def > 1) p.push('defesa +' + Math.round((t.def - 1) * 100) + '%');
  if (t.mv < 1) p.push('velocidade das tropas −' + Math.round((1 - t.mv) * 100) + '%');
  if (t.eco < 1) p.push('ouro −' + Math.round((1 - t.eco) * 100) + '%');
  if (BOMB_TER[r.ter] !== 1) p.push('bombardeio ' + (BOMB_TER[r.ter] > 1 ? '+' : '−') + Math.round(Math.abs(BOMB_TER[r.ter] - 1) * 100) + '%');
  if (r.ter === 3) p.push('tanques +25%');
  if (r.ter === 4) p.push('quem ataca perde +20%');
  return t.ic + ' ' + t.n + (p.length ? ' · ' + p.join(' · ') : ' · sem efeitos');
};
// o sino fica logo acima da barra de baixo (a altura dela muda com o tamanho da tela e as opções), sem cobrir nada
function ntfPlace() {
  if (!document.body.classList.contains('playing')) return;
  let top = innerHeight;
  for (const id of ['bbar', 'sendp', 'mvbar']) {
    const e = document.getElementById(id);
    if (e && e.offsetWidth) top = Math.min(top, e.getBoundingClientRect().top);
  }
  const b = Math.round(innerHeight - top + 8),
    n = $('#ntf');
  if (n.dataset.b !== String(b)) {
    n.dataset.b = b;
    n.style.bottom = b + 'px';
    $('#ntfp').style.bottom = b + 42 + 'px';
  }
  // o sino sai da frente do painel de construção, do botão Construir e das propostas
  const r = n.getBoundingClientRect(),
    ax = parseFloat(getComputedStyle(n).translate) || 0,
    y0 = innerHeight - b - r.height;
  let dx = 0;
  if (r.width)
    for (let volta = 0; volta < 2; volta++)
      for (const id of ['bbuild', 'props', 'bfab']) {
        const e = document.getElementById(id),
          q = e && e.getBoundingClientRect(),
          x = r.left - ax + dx;
        if (q && q.width && x < q.right + 4 && x + r.width > q.left - 4 && y0 < q.bottom && y0 + r.height > q.top) dx = Math.round(q.left - 8 - r.width - (r.left - ax));
      }
  const tr = dx ? dx + 'px' : '';
  if (n.dataset.x !== tr) {
    n.dataset.x = tr;
    n.style.translate = tr;
  }
}
const phoneMq = matchMedia('(max-height:520px) and (pointer:coarse)'),
  sheetMq = matchMedia('(max-width:760px) and (min-height:521px)'),
  artMq = matchMedia('(min-width:1100px) and (min-height:600px), (pointer:coarse) and (orientation:landscape)');
// o painel é recriado quando ouro/tropas mudam: se isso acontece entre apertar e soltar o botão, o clique se perdia (precisava clicar 2x). Aqui o soltar aciona o botão equivalente do painel novo.
function keepClicks(box) {
  let pd = null;
  const key = (b) =>
    [...b.attributes]
      .filter((a) => a.name.startsWith('data-'))
      .map((a) => a.name + '=' + a.value)
      .join(',');
  box.addEventListener('pointerdown', (e) => {
    const b = e.target.closest && e.target.closest('button');
    pd = b ? {b, k: key(b)} : null;
  });
  box.addEventListener('pointerup', (e) => {
    const p = pd;
    pd = null;
    if (!p || p.b.isConnected) return;
    const nb = document.elementFromPoint(e.clientX, e.clientY)?.closest('button');
    if (nb && box.contains(nb) && !nb.disabled && key(nb) === p.k) nb.click();
  });
}
const allyWarn = new Set();
function shipClick(rb) {
  const c = navyCfg();
  if (ecoOn() && ECOS && ECOS.f) {
    // recursos que faltam (economia avançada): avisa na hora, em vez de não fazer nada
    const have = {iron: ECOS.f[1], coal: ECOS.f[2], wood: ECOS.f[3], oil: ECOS.f[12] ?? 0},
      nm = {iron: 'ferro', coal: 'carvão', wood: 'madeira', oil: 'petróleo'},
      lack = Object.entries(c.eco || {}).filter(([k, v]) => have[k] < v);
    if (lack.length)
      return toast(
        '⚓ ' +
          c.name +
          ' exige ' +
          Object.entries(c.eco)
            .map(([k, v]) => `${v} de ${nm[k]} (você tem ${have[k]})`)
            .join(', ') +
          '. Faltam: ' +
          lack.map(([k, v]) => `${v - have[k]} de ${nm[k]}`).join(', ') +
          '. Petróleo vem de poços de petróleo em setores laranja (modo de mapa Recursos).',
      );
  }
  send({t: 'shipb', r: rb.id});
}
const EXTRA_COST = {farm: 60, mfe: 90, mca: 90, poc: 100, ser: 70},
  CAT_SHORT = {inf: 'Infra', def: 'Defesa', atk: 'Ataque', rec: 'Recursos'};
function bMenuGet() {
  if (!bMenu || bMenu.rb.nat !== humanNat || bMenu.rb.rebel) return null;
  const {rb, cats} = bMenu,
    L = selAll(),
    many = L.length > 1,
    gg = Math.floor(myGold),
    f = ECOS && ECOS.f,
    have = f ? {iron: f[1], coal: f[2], wood: f[3], oil: f[12] ?? 0} : {iron: 0, coal: 0, wood: 0, oil: 0},
    nm = {iron: 'ferro', coal: 'carvão', wood: 'madeira', oil: 'petróleo'};
  const out = cats.map(([id, icon, name, html]) => {
    const box = document.createElement('div');
    box.innerHTML = html.join('');
    eraText(box);
    const items = [...box.querySelectorAll('[data-b],[data-ship],[data-equip]')]
      .filter((b) => !BAN.has(b.dataset.b))
      .map((b) => {
        const k = b.dataset.equip || b.dataset.b || 'ship',
          ship = k === 'ship',
          un = b.dataset.equip ? LAND_UNITS[k] : null,
          cost = ship ? navyCfg().cost : un ? un.gold : COST[k] || EXTRA_COST[k],
          res = Object.entries((ecoOn() && (ship ? navyCfg().eco : un ? {iron: un.iron} : BUILD_RES[k])) || {}),
          lack = res.filter(([m, v]) => have[m] < v).map(([m, v]) => `${v - have[m]} de ${nm[m]}`),
          ouro = gg < cost ? cost - gg : 0,
          S = many ? L : [rb];
        if (ouro) lack.unshift(ouro + ' de ouro');
        let why = '',
          short = '';
        if (k === 'port' && S.every((x) => !x.coastal)) [why, short] = ['só em setor no litoral', 'sem mar'];
        else if (MINE_RES[k] && ecoOn() && S.every((x) => !mineOkC(x, k)))
          [why, short] = k === 'ser' ? ['só em setor de floresta', 'sem floresta'] : ['sem depósito neste setor', 'sem depósito'];
        else if (lack.length) [why, short] = ['faltam ' + lack.join(', '), ouro ? 'faltam ' + ouro : 'falta material'];
        const fit = many && !ship ? buildFit(L, k) : null;
        if (fit && !why && !fit.ok.length) [why, short] = ['nenhum setor selecionado pode receber', 'nenhum'];
        const ic = b.querySelector('.bi,img,svg');
        return {
          k,
          name: ship ? navyCfg().name : (b.querySelector('.n') || b).textContent.trim(),
          icon: ic ? ic.outerHTML : `<span class="em">${b.firstChild && b.firstChild.nodeType === 3 ? b.firstChild.textContent.trim() : ''}</span>`,
          cost,
          price: [cost + ' de ouro', ...res.map(([m, v]) => v + ' de ' + nm[m])].join(', '),
          done: !!b.querySelector('.bdone'),
          qty: fit && fit.ok.length ? fit.can + ' de ' + L.length : '',
          why,
          short,
        };
      });
    return {id, icon, name, short: CAT_SHORT[id], items};
  });
  return {id: rb.id, name: many ? L.length + ' setores' : rn(rb), cats: out.filter((c) => c.items.length)};
}
function buildFrom(k) {
  if (!bMenu) return;
  if (k === 'ship') shipClick(bMenu.rb);
  else if (LAND_UNITS[k]?.gold) equipar(bMenu.rb, k);
  else build(bMenu.rb, k);
}
function bPopPlace() {
  const p = $('#bpop'),
    b = $('#bbuild [data-cat].on');
  if (!b || !p.classList.contains('on')) return;
  const r = b.getBoundingClientRect(),
    w = p.offsetWidth,
    rk = $('#rank').getBoundingClientRect(),
    col = b.closest('#bbar') ? null : $('#bbuild').getBoundingClientRect(), // janela estreita: as categorias ficam numa coluna à direita
    base = Math.min(r.top, $('#bbar').getBoundingClientRect().top); // acima da barra inteira, mesmo em duas linhas
  let x = Math.min(innerWidth - w - 8, r.left);
  if (col && col.left > w + 16) x = Math.min(x, col.left - w - 8);
  if (rk.width && rk.bottom > base - 6 - p.scrollHeight) x = Math.min(x, rk.left - w - 8); // não cobre a lista de nações
  x = Math.max(8, x);
  let teto = 8;
  for (const id of ['hud', 'evbar', 'secinfo', 'tools', 'props']) {
    const q = document.getElementById(id).getBoundingClientRect();
    if (q.width && x < q.right && x + w > q.left && q.bottom < base - 130) teto = Math.max(teto, q.bottom);
  }
  p.style.maxHeight = base - teto - 14 + 'px';
  p.style.left = x + 'px';
  p.style.bottom = innerHeight - base + 6 + 'px';
}
// navio de guerra da era (marinha, branch futuro): construído em setor com porto; depois o jogador escolhe o setor que ele guarda (painel Frota)
function shipBtn(rb, g) {
  if (BAN.has('navy') || !rb.port || !rb.coastal || rb.lake) return '';
  const c = navyCfg(),
    ex = ecoOn()
      ? ' + ' +
        Object.entries(c.eco)
          .map(([a, b]) => b + ' ' + {iron: 'ferro', coal: 'carvão', wood: 'madeira', oil: 'petróleo'}[a])
          .join(' + ')
      : '';
  return `<div class="row"><button data-ship ${g < c.cost ? 'disabled' : ''} title="${c.name} (${c.ship}) ${c.cost} de ouro${ex}. Guarda um setor litorâneo à sua escolha: afunda navios inimigos e tropas que cruzam o mar dentro do alcance (${c.R}); não ataca terra firme.">⚓<span class="n"> ${c.name}</span><span class="bmats" data-mk="ship"></span></button></div>`;
}
function updConts() {
  const box = $('#conts');
  if (!cfg || !cfg.cont || !ctState) {
    box.style.display = 'none';
    return;
  }
  box.style.display = '';
  const html = CONTS.map((nm, k) => {
    const req = regions.filter((r) => r.cont === k && !r.tiny),
      e = ctState[k],
      my = humanNat ? req.filter((r) => r.nat === humanNat).length : 0,
      who = e.own.length ? e.own.map((n) => flagImg(n)).join('') : '',
      left = e.own.length ? Math.max(0, Math.ceil(e.next - (performance.now() - e.at) / 1000)) : 0,
      st = e.own.length
        ? e.own.includes(humanNat)
          ? 'bônus em ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')
          : ''
        : humanNat
          ? Math.round((my / Math.max(1, req.length)) * 100) + '%'
          : '';
    return `<div class="rk ct ${focusCont === k ? 'me' : ''}" data-c="${k}">${who}<span>${nm}</span><small>${st}</small><b title="Prêmio de domínio">${req.length * 30}</b></div>`;
  }).join('');
  const b = $('#contbody');
  if (b._h !== html) {
    b._h = html;
    b.innerHTML = html;
    b.querySelectorAll('.rk').forEach((d) => (d.onclick = () => (focusCont === +d.dataset.c ? setFocus(0) : setFocusCont(+d.dataset.c))));
  }
}
// alianças militares reais do jogador: uma linha por bloco (a OTAN sozinha encheria o painel com 26)
function blocosReais(L) {
  if (!L.length) return [];
  const eu = nations[humanNat].name,
    left = Math.max(0, Math.ceil(allyExp.get(akey(L[0].id, humanNat)) - gt)),
    nomes = new Set(L.map((n) => n.name));
  if (real(left) < 60 && !allyWarn.has('reais')) {
    allyWarn.add('reais');
    toast('⏳ As alianças militares do mundo atual terminam em menos de 1 minuto');
  } else if (real(left) >= 60) allyWarn.delete('reais');
  return REAIS.filter(([, ks]) => ks.includes(eu))
    .map(([n, ks]) => [n, ks.filter((k) => nomes.has(k))])
    .filter(([, ks]) => ks.length)
    .map(
      ([n, ks]) =>
        `<div class="rk al ${real(left) < 60 ? 'low' : ''}" title="Aliança militar real. Defesa mútua: quem ataca um membro entra em guerra com todos. Aliados: ${ks.join(', ')}"><span>★ ${n}</span><b>${ks.length} ${ks.length > 1 ? 'aliados' : 'aliado'}</b><small>${clk(left)}</small><u style="width:${Math.min(100, (left / 1800) * 100)}%"></u></div>`,
    );
}
function updRank() {
  if (segura('rank', 2500, updRank)) return;
  sampleHist();
  updConts();
  updGone();
  renderPlayers();
  specUpd();
  {
    const me = humanNat ? nations[humanNat] : null,
      todos = me ? nations.filter((n) => n && n.id !== humanNat && allied(n.id, humanNat) && n.secs.length).sort((x, y) => y.cells - x.cells) : [],
      real1 = (n) => isReal(allyExp.get(akey(n.id, humanNat))),
      al = todos.filter((n) => !real1(n));
    $('#allies').style.display = todos.length ? '' : 'none';
    const alH = al
      .map((n) => {
        const left = Math.max(0, Math.ceil((allyExp.get(akey(n.id, humanNat)) || 0) - gt));
        const hist = isHist(allyExp.get(akey(n.id, humanNat))),
          pc = Math.min(100, (left / 600) * 100),
          low = real(left) < 60;
        if (low && !allyWarn.has(n.id)) {
          allyWarn.add(n.id);
          toast(`⏳ Aliança ${hist ? 'histórica ' : ''}com <b>${n.name}</b> termina em menos de 1 minuto`);
        }
        if (!low) allyWarn.delete(n.id);
        return `<div class="rk al ${low ? 'low' : ''}" data-n="${n.id}"><i style="background:${n.color}"></i><span>${n.name}${n.pl ? ` 👤${n.pl}` : ''} 🤝</span><b>${((n.cells / totalLand) * 100).toFixed(1)}%</b><small>${hist ? '★ ' : ''}${clk(left)}</small><u style="width:${pc}%"></u></div>`;
      })
      .concat(blocosReais(todos.filter(real1)))
      .join('');
    const alB = $('#allybody');
    if (alB._h !== alH) {
      alB._h = alH;
      alB.innerHTML = alH;
      alB.querySelectorAll('.rk[data-n]').forEach(
        (d) =>
          (d.onclick = () => {
            const n = nations[+d.dataset.n];
            if (n.secs.length) focusCore(n.id);
          }),
      );
    }
  }
  const list = nations.filter((n) => n && n.secs.length && !n.neutral).sort((a, b) => b.cells - a.cells);
  const top = list.slice(0, 9);
  const me2 = humanNat ? nations[humanNat] : null;
  if (me2 && me2.secs.length && !top.includes(me2)) top.push(me2);
  const rkH = top
      .map((n) => {
        const al = humanNat && allied(n.id, humanNat) && n.id !== humanNat;
        const left = al ? Math.max(0, Math.ceil((allyExp.get(akey(n.id, humanNat)) || 0) - gt)) : 0,
          hh = al && (isHist(allyExp.get(akey(n.id, humanNat))) || isReal(allyExp.get(akey(n.id, humanNat)))),
          mmss = clk(left);
        const sus = lords.get(n.id),
          eu = humanNat && lords.get(humanNat);
        const btn =
          humanNat && n.id !== humanNat
            ? sus || eu === n.id
              ? `<button class="alt" disabled title="${sus ? 'Vassalo de ' + nations[sus].name : 'Você é vassalo deste país e paga 20% de tributo'}">⛓ ${sus ? 'Vassalo' : 'Suserano'}</button>`
              : eu
                ? '' // vassalo não faz alianças
                : al
                  ? `<button class="alt" disabled title="Aliança não pode ser rompida">${(hh ? '★ ' : '') + mmss}</button>`
                  : `<button class="alt" data-a="${n.id}" title="Propor aliança a ${n.name}: aliados não se atacam e podem pedir ajuda militar. Dura ${realTxt(1800)} e não pode ser rompida. Bots podem recusar; jogadores recebem a proposta e decidem.">Aliar</button>`
            : '';
        return `<div class="rk ${n.id === humanNat ? 'me' : ''}" data-n="${n.id}">${flagImg(n.id)}<span>${n.name}${n.pl ? ` 👤${n.pl}` : ''}${al ? ' 🤝' : humanNat && n.id !== humanNat && friendlyC(n.id, humanNat) ? ' 🕊' : humanNat && wars.has(akey(n.id, humanNat)) ? ' ⚔' : ''}</span><b>${((n.cells / totalLand) * 100).toFixed(1)}%</b>${btn}</div>`;
      })
      .join(''),
    rkB = $('#rankbody');
  if (rkB._h !== rkH) {
    rkB._h = rkH;
    rkB.innerHTML = rkH; // sem recriar a cada 0,25 s (o toque no botão Aliar se perdia)
    rkB.querySelectorAll('.rk').forEach(
      (d) =>
        (d.onclick = (e) => {
          if (e.target.dataset.a) return;
          const n = nations[+d.dataset.n];
          if (n.secs.length) focusCore(n.id);
        }),
    );
    rkB.querySelectorAll('[data-a]').forEach(
      (b) =>
        (b.onclick = () => {
          const id = +b.dataset.a;
          if (!allied(id, humanNat)) send({t: 'prop', to: id});
        }),
    );
  }
}

export {artMq, bMenuGet, bPopPlace, buildFrom, goldPop, keepClicks, ntfPlace, phoneMq, scBox, sheetMq, shipBtn, shipClick, terTxt, updHud, updRank, updRoomBar};
