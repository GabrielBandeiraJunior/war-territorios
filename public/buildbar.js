// Módulo extraído de client.js (barra de construção e velocidade). Usa o estado do client.js por importação circular (ligações vivas).
import {$} from './dom.js';
import {li} from './icons.js';
import {EVS} from './events.js';
import {alvoTexto} from './alvos.js';
import {S, TOUCH, cfg, flagImg, humanNat, inspectReg, isHost, nations, phase, realNat, rn, selAll, selReg, send, spectOnly} from './client.js';
const escN = (s) => String(s).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);

// gaveta de ações (celular): lista rolável de recrutar/construir, montada a partir dos botões do setor
function actFill() {
  const dr = $('#actdrawer');
  if (!dr.classList.contains('on')) return;
  if (document.activeElement && document.activeElement.closest && document.activeElement.closest('#actlist')) return;
  const L0 = $('#actlist'),
    L = document.createElement('div'),
    bb = $('#bbuild'),
    st0 = L0.scrollTop,
    fin = () => {
      const sg = (inspectReg ? inspectReg.id : '') + '|' + (bb.querySelector('#rcsel') || {}).value + '|' + L.innerHTML;
      if (L0._h === sg) return;
      L0._h = sg;
      L0.replaceChildren(...L.childNodes);
      requestAnimationFrame(() => {
        L0.scrollTop = st0;
      });
    }; // só troca a lista se mudou (recriar a cada 0,5 s perdia o toque)
  const rc = bb.querySelector('[data-rc]'),
    bs = [...bb.querySelectorAll('[data-b],[data-equip]')];
  if (!rc && !bs.length) {
    L.innerHTML = '<div class="muted" style="font-size:var(--fs2)">' + (bb.textContent.trim() || 'Selecione um setor seu para construir ou recrutar') + '</div>';
    fin();
    return;
  }
  const hd = bb.querySelector('.st');
  if (hd) {
    const h = document.createElement('div');
    h.className = 'muted';
    h.style.fontSize = 'var(--fs2)';
    h.textContent = hd.textContent;
    L.appendChild(h);
  }
  if (rc) {
    const row = document.createElement('div');
    row.className = 'rcrow';
    const sel = document.createElement('select'),
      o = bb.querySelector('#rcsel');
    if (o) {
      sel.innerHTML = o.innerHTML;
      sel.value = o.value;
      sel.onchange = () => {
        o.value = sel.value;
        o.onchange && o.onchange();
      };
    }
    const b = document.createElement('button');
    b.className = 'actit';
    b.disabled = rc.disabled;
    b.innerHTML =
      '<b>' +
      li('swords', 15) +
      ' Recrutar</b><small>' +
      (rc.title || '')
        .replace(/ — faltam.*/, '')
        .split(/[;(\n]/)[0]
        .trim() +
      (rc.classList.contains('poor') ? ' — ' + (rc.title.match(/faltam.*/) || [''])[0] : '') +
      '</small>';
    b.onclick = () => rc.click();
    row.appendChild(sel);
    row.appendChild(b);
    L.appendChild(row);
  }
  for (const x of bs) {
    const b = document.createElement('button');
    b.className = 'actit alt' + (x.classList.contains('poor') ? ' poor' : '');
    b.disabled = x.disabled;
    const nm = x.textContent.replace(/\s+/g, ' ').trim(),
      tt = (x.title || '').replace(/^[^:.—]*[:.]\s*/, ''),
      fa = (x.title.match(/faltam \d+ de ouro/) || [''])[0];
    b.innerHTML =
      '<b>' + (x.querySelector('.bi') ? x.querySelector('.bi').outerHTML + ' ' : '') + nm + '</b><small>' + tt.replace(/ — faltam.*/, '') + (fa ? ' · ' + fa : '') + '</small>';
    b.onclick = () => {
      x.click();
      $('#actdrawer').classList.remove('on');
    };
    L.appendChild(b);
  }
  fin();
}

/* dica (hover) dos botões de construir: nome + preço + o que faz; funciona também nos botões desabilitados (sem ouro) */
const bbTip = $('#bbtip');

let bbCur = '';

function bbBtns() {
  return [...document.querySelectorAll('#bbuild [data-b],#bbuild [data-rc],#bpop [data-b],#bpop [data-equip]')];
}

function bbKey(b) {
  return b.dataset.b || b.dataset.equip || 'rc';
}

function bbShow(b) {
  if (!b || document.body.classList.contains('tmv')) {
    bbTip.style.display = 'none';
    bbCur = '';
    return;
  }
  if (b.title) {
    b.dataset.tip = b.title;
    b.removeAttribute('title');
  }
  const t = b.dataset.tip || '',
    m = t.match(/^([^]*?)( — faltam [^]*)?$/),
    main = m ? m[1] : t,
    need = m && m[2] ? m[2].replace(/^ — /, '') : '',
    h = main.match(/^([^:.]*?)[:.]\s+([^]*)$/),
    nm = h ? h[1] : '',
    ds = h ? h[2] : main;
  bbTip.innerHTML = (nm ? '<b>' + nm + '</b>' : '') + ds + (need ? '<span class="need">' + need + '</span>' : '');
  bbCur = bbKey(b);
  bbTip.style.display = 'block';
  const r = b.getBoundingClientRect(),
    inPop = !!b.closest('#bpop'),
    pr = (inPop ? $('#bpop') : $('#bbuild')).getBoundingClientRect(),
    th = bbTip.offsetHeight;
  bbTip.style.top = Math.max(8, Math.min(innerHeight - th - 8, r.top + r.height / 2 - th / 2)) + 'px';
  if (inPop) {
    bbTip.style.right = 'auto';
    bbTip.style.left = (pr.right + 8 + bbTip.offsetWidth > innerWidth ? Math.max(8, pr.left - bbTip.offsetWidth - 8) : pr.right + 8) + 'px';
  } else if ($('#bbuild').parentElement.id === 'bbar') {
    bbTip.style.right = 'auto';
    bbTip.style.left = Math.max(8, Math.min(innerWidth - bbTip.offsetWidth - 8, r.left + r.width / 2 - bbTip.offsetWidth / 2)) + 'px';
    bbTip.style.top = Math.max(8, r.top - th - 10) + 'px';
  } // na barra: dica acima do botão
  else if (pr.left > innerWidth / 2) {
    bbTip.style.left = 'auto';
    bbTip.style.right = innerWidth - pr.left + 8 + 'px';
  } else {
    bbTip.style.right = 'auto';
    bbTip.style.left = pr.right + 8 + 'px';
  }
}

function bbTipRefresh() {
  // a lista é refeita a cada atualização: tira o title nativo dos novos botões e atualiza a dica aberta
  if (document.body.classList.contains('tmv')) return;
  const L = bbBtns();
  for (const b of L)
    if (b.title) {
      b.dataset.tip = b.title;
      b.removeAttribute('title');
    }
  if (bbCur && bbTip.style.display === 'block') {
    const b = L.find((x) => bbKey(x) === bbCur);
    b ? bbShow(b) : bbShow(null);
  }
}

/* ===== sandbox (modo de teste): só o anfitrião controla ===== */
const SBT = {tool: 0};

function sbSend(o) {
  send({t: 'sb', ...o});
}

function sbRender() {
  const on = !!(cfg && cfg.sandbox);
  document.body.classList.toggle('sbx', on && isHost);
  if (!on || !cfg.sb) return;
  const sb = cfg.sb,
    P = $('#sbp');
  if (!P) return;
  const tg = (b, v, a, c) => {
    b.textContent = v ? a : c;
    b.className = 'alt ' + (v ? 'on' : 'off');
  };
  tg($('#sbdef'), sb.def, '🟢 sim', '⛔ não');
  tg($('#sbgod'), sb.god, '🟢 sim', '⛔ não');
  tg($('#sbinf'), sb.inf, '🟢 ligado', '⛔ desligado');
  $('#sbevw').style.display = cfg.ev ? '' : 'none';
  $('#sbev').innerHTML = EVS.map((x) => `<button class="alt" data-k="${x.k}" title="${x.n}: ${x.fx}">${x.ic}</button>`).join('');
  [...$('#sbev').children].forEach((b) => (b.onclick = () => sbSend({k: 'ev', v0: b.dataset.k})));
  $('#sbspd').innerHTML = [1, 2, 4, 8].map((v) => `<button class="alt ${sb.spd === v ? 'on' : ''}" data-v="${v}">${v}×</button>`).join('');
  [...$('#sbspd').children].forEach((b) => (b.onclick = () => sbSend({k: 'spd', v: +b.dataset.v})));
  const L = $('#sbl');
  if (!L.contains(document.activeElement)) {
    L.innerHTML = nations
      .filter((n) => n && n.alive && !n.neutral && !n.pl && n.id !== humanNat && !n.human)
      .sort((a, b) => b.cells - a.cells)
      .map((n) => {
        const v = sb.ov[n.id] !== undefined ? sb.ov[n.id] : sb.def;
        return `<div class="sr" data-n="${n.id}"><span style="display:flex;align-items:center;gap:5px;min-width:0">${flagImg(n.id)}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escN(n.name)}</span></span><button class="alt ${v ? 'on' : 'off'}">${v ? 'ataca' : 'parado'}</button></div>`;
      })
      .join('');
    L.querySelectorAll('.sr').forEach(
      (r) =>
        (r.querySelector('button').onclick = () => {
          const id = +r.dataset.n,
            v = sb.ov[id] !== undefined ? sb.ov[id] : sb.def;
          sbSend({k: 'ai', nat: id, v: v ? 0 : 1});
        }),
    );
  }
  const C = $('#sbctl');
  if (C && !C.contains(document.activeElement)) {
    const sig = nations.length + ':' + nations.filter((n) => n && n.alive).length;
    if (C.dataset.f !== sig) {
      C.dataset.f = sig;
      C.innerHTML =
        '<option value="0">Meu país</option>' +
        nations
          .filter((n) => n && n.alive && !n.neutral && !n.human && n.id !== realNat)
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((n) => `<option value="${n.id}">${escN(n.name)}</option>`)
          .join('');
    }
    C.value = String(sb.ctl || 0);
  }
  const S = $('#sbnat');
  if (!S.dataset.f || S.dataset.f !== String(nations.length)) {
    S.dataset.f = nations.length;
    S.innerHTML = nations
      .filter((n) => n && n.alive)
      .map((n) => `<option value="${n.id}">${escN(n.name)}</option>`)
      .join('');
  }
  [0, 1, 2].forEach((i) => $('#sbt' + i).classList.toggle('on', SBT.tool === i));
  document.body.classList.toggle('sbt', SBT.tool > 0);
  $('#sbnat').style.display = SBT.tool === 1 ? '' : 'none';
  $('#sbn').style.display = SBT.tool === 2 ? '' : 'none';
}

const MV = {on: false, sel: false, from: null, to: null, rd: null, src: [], alv: new Set()}; // sel: marcando vários setores; rd: redistribuindo ('from' | 'to') ou escolhendo vários alvos ('alvo', em alv)

function mvReset() {
  MV.on = false;
  MV.sel = false;
  MV.from = null;
  MV.to = null;
  MV.rd = null;
  MV.src = [];
  MV.alv = new Set();
}

function updMv() {
  const t = phase === 'play' && humanNat && !spectOnly; // Mover vale no celular e no PC (PC: classe pcmv, sem o resto do layout de celular)
  if (!t || (MV.on && (!MV.from || MV.from.nat !== humanNat)) || (MV.rd === 'alvo' && !selAll().length)) mvReset();
  const alvo = MV.rd === 'alvo';
  document.body.classList.toggle('alvos', alvo);
  document.body.classList.toggle('tmv', !!t && TOUCH);
  document.body.classList.toggle('pcmv', !!t && !TOUCH);
  document.body.classList.toggle('tmvc', !!(t && MV.on && MV.to));
  document.body.classList.toggle('mvsel', !!t && TOUCH && MV.sel && !MV.on);
  $('#bdraw').classList.toggle('on', document.body.classList.contains('mvsel') || document.body.classList.contains('drawing'));
  const bar = $('#mvbar');
  if (!bar) return;
  const own = t && selReg && selReg.nat === humanNat;
  // PC: o botão Mover fica dentro do card Enviar, à esquerda do texto; a barra solta só aparece para escolher o destino
  const go = $('#mvgo'),
    casa = TOUCH ? bar : $('#sendp');
  const va = $('#mvalvo');
  if (go.parentElement !== casa) {
    TOUCH ? bar.insertBefore(go, $('#mvx')) : casa.prepend(go);
    go.after(va);
  }
  if (!TOUCH) go.style.display = va.style.display = own && !MV.on && !alvo ? '' : 'none';
  const show = t && !MV.to && (MV.on || MV.sel || alvo || (own && TOUCH));
  bar.classList.toggle('on', !!show);
  bar.classList.toggle('rd', !!MV.rd);
  bar.classList.toggle('idle', !MV.on && !MV.sel && !MV.rd); // nada em andamento: em tela baixa o nome do setor sai da barra
  $('#rdnext').style.display = MV.rd === 'from' ? '' : 'none';
  $('#rdgo').style.display = MV.rd === 'to' ? '' : 'none';
  $('#alvgo').style.display = alvo && MV.alv.size ? '' : 'none';
  if (show) {
    const n = selAll().length;
    if (TOUCH) go.style.display = va.style.display = MV.on || MV.rd || !n ? 'none' : '';
    $('#mvsel').style.display = TOUCH && !MV.on && !MV.sel && !alvo ? '' : 'none';
    $('#mvx').style.display = MV.on || MV.sel || alvo ? '' : 'none';
    const de = n > 1 ? n + ' setores' : MV.on ? rn(MV.from) : '';
    if (alvo) {
      $('#mvtxt').textContent = alvoTexto();
      return;
    }
    if (MV.rd) {
      $('#mvtxt').textContent = (MV.rd === 'from' ? '1/2 · Marque DE ONDE tirar' : '2/2 · Marque PARA ONDE enviar') + ' (' + n + ')';
      return;
    }
    $('#mvtxt').textContent = MV.on
      ? (TOUCH ? 'Toque' : 'Clique') + ' no setor de destino (' + de + ' →) — arraste e dê zoom no mapa à vontade'
      : MV.sel
        ? '(' + n + ') Toque nos setores ou contorne-os · 2 dedos movem o mapa'
        : rn(selReg);
  }
}

let orLock = false;

// esconder o HUD para ver o mapa inteiro (tecla V ou botão do olho); vale só até o fim da partida
function toggleHud() {
  document.body.classList.toggle('nohud');
}

export function initBuildbar() {
  $('#secinfo').onclick = (e) => {
    if (document.body.classList.contains('tmv') && !e.target.closest('button,select')) $('#secinfo').classList.toggle('open');
  };

  $('#bbuild').addEventListener('mousemove', (e) => {
    const b = bbBtns().find((x) => {
      const r = x.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    });
    bbShow(b || null);
  });

  $('#bbuild').addEventListener('mouseleave', () => bbShow(null));
  $('#bpop').addEventListener('mousemove', (e) => {
    const b = bbBtns().find((x) => {
      const r = x.getBoundingClientRect();
      return x.closest('#bpop') && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    });
    bbShow(b || null);
  });
  $('#bpop').addEventListener('mouseleave', () => bbShow(null));

  $('#actbtn').onclick = () => {
    $('#actdrawer').classList.toggle('on');
    actFill();
  };

  $('#actx').onclick = () => $('#actdrawer').classList.remove('on');

  setInterval(actFill, 500);

  {
    const P = $('#sbp');
    $('#sbbtn').onclick = () => {
      P.classList.toggle('on');
      sbRender();
    };
    $('#sbx').onclick = () => {
      P.classList.remove('on');
      SBT.tool = 0;
      sbRender();
    };
    $('#sbdef').onclick = () => sbSend({k: 'def', v: cfg.sb && cfg.sb.def ? 0 : 1});
    $('#sbgod').onclick = () => sbSend({k: 'god', v: cfg.sb && cfg.sb.god ? 0 : 1});
    $('#sbctl').onchange = (e) => sbSend({k: 'ctl', nat: +e.target.value});
    $('#sbinf').onclick = () => sbSend({k: 'inf', v: cfg.sb && cfg.sb.inf ? 0 : 1});
    [0, 1, 2].forEach(
      (i) =>
        ($('#sbt' + i).onclick = () => {
          SBT.tool = i;
          if (i === 1 && humanNat) $('#sbnat').value = humanNat;
          sbRender();
        }),
    );
    $('#sbgo').onclick = () => {
      if (humanNat) sbSend({k: 'gold', nat: humanNat, n: +$('#sbg').value || 0});
    };
    setInterval(() => {
      if (P.classList.contains('on')) sbRender();
    }, 1500);
  }

  setInterval(() => {
    updMv();
    if (!orLock && TOUCH && phase === 'play') {
      orLock = true;
      try {
        screen.orientation.lock('landscape').catch(() => {});
      } catch {}
    } // trava na horizontal quando o navegador deixa (senão aparece o aviso para girar)
  }, 200);

  /* ===== disposição dos painéis: cartão do setor + barras (computador) e folha inferior (celular) ===== */
  $('#bdip2').onclick = () => $('#bdip').click();

  $('#bhud').onclick = $('#showhud').onclick = toggleHud;
}

export {MV, SBT, bbTipRefresh, mvReset, sbRender, sbSend, toggleHud, updMv};
