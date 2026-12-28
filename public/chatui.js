// Módulo extraído de client.js (ajuda, ranking, engrenagem e chat). Usa o estado do client.js por importação circular (ligações vivas).
import {regAviso} from './registro.js';
import {$, cv} from './dom.js';
import {SCN} from './scenarios.js';
import {AU, sample, auCtx, setMusicVol, setSfxVol} from './audio.js';
import {initSons, syncSons} from './sons.js';
import {li} from './icons.js';
import {CREDITS} from './credits.js';
import {initVersoes} from './versoes.js';
import {VER} from './build.js';
import {
  BAN,
  cfg,
  ch,
  cw,
  focusCore,
  hist,
  humanNat,
  light,
  mapTheme,
  me,
  nations,
  players,
  resize,
  send,
  setMapTheme,
  setTheme,
  setView,
  showOverlay,
  toast,
  updRoomBar,
  viewMode,
  zoomAt,
} from './client.js';

function toggleHelp() {
  const el = $('#helpov');
  {
    const e = $('#helpera'),
      s = SCN[cfg && cfg.sc];
    if (e) {
      e.style.display = s ? 'block' : 'none';
      if (s) {
        const no = [
          BAN.has('rail') && 'ferrovias',
          BAN.has('silo') && 'silos e mísseis',
          BAN.has('air') && 'aviões e aeroportos',
          BAN.has('para') && 'paraquedistas',
          BAN.has('aa') && 'antiaéreo',
          BAN.has('radar') && 'radar',
          BAN.has('tech') && 'pesquisa e universidades',
          !BAN.has('tech') && BAN.has('tech:m') && 'mísseis',
        ].filter(Boolean);
        e.innerHTML =
          '📜 <b>' +
          s.name +
          '</b> · ' +
          s.date +
          '.<br>Nesta época <b>não existem</b>: ' +
          (no.join(', ') || 'nada proibido') +
          '. Os trechos abaixo sobre isso não valem neste cenário.';
      }
    }
  }
  el.style.display = el.style.display === 'flex' ? 'none' : 'flex';
}

function toggleFull() {
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else {
      const p = document.documentElement.requestFullscreen();
      p && p.catch && p.catch(() => {});
    }
  } catch {}
}

async function showRanking() {
  showOverlay('rankov');
  $('#rankbox').textContent = 'Carregando…';
  try {
    const l = await (await fetch('/api/ranking')).json();
    $('#rankbox').innerHTML = l.length
      ? '<table class="stt"><tr><th>#</th><th>Jogador</th><th>Vitórias</th><th>Partidas</th><th>Setores conquistados</th></tr>' +
        l.map((r, i) => `<tr><td>${i + 1}</td><td>${chEsc(r.n)}</td><td>${r.w}</td><td>${r.g}</td><td>${r.c}</td></tr>`).join('') +
        '</table>'
      : '<div class="muted">Ninguém no ranking ainda. Só contam partidas com 2 ou mais jogadores.</div>';
  } catch {
    $('#rankbox').textContent = 'Não foi possível carregar o ranking.';
  }
}

function syncAudioBtns() {
  $('#bsfx').textContent = AU.sfx ? '🔊 Efeitos' : '🔇 Efeitos';
  $('#bmus').style.opacity = 1;
  $('#bmus').textContent = AU.mus ? '🎵 Música' : '🎵 Música (off)';
  $('#bmusm').textContent = AU.musMenu ? '🎵 Trilha do menu' : '🎵 Trilha do menu (off)';
  $('#sfxvol').value = Math.round(AU.sfxVol * 100);
  $('#sfxvolv').textContent = Math.round(AU.sfxVol * 100) + '%';
  $('#musvol').value = Math.round(AU.vol * 100);
  $('#musvolv').textContent = Math.round(AU.vol * 100) + '%';
  syncSons();
}

const GTABS = [
  ['map', 'map', 'Mapa'],
  ['gfx', 'monitor', 'Gráficos'],
  ['aud', 'volume', 'Áudio'],
  ['play', 'gamepad', 'Jogabilidade'],
  ['ui', 'layout', 'Interface'],
  ['ver', 'scroll', 'Versões'],
  ['cred', 'help', 'Créditos'],
];

let gtab = 'map';
let showVersions;

function gearTab(t) {
  gtab = t;
  if (t === 'ver') showVersions?.();
  document.querySelectorAll('#gtabs .gtb').forEach((b) => {
    const on = b.dataset.t === t;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on);
  });
  document.querySelectorAll('#gearbox .gtab').forEach((p) => p.classList.toggle('on', p.dataset.tab === t));
  const gb = document.querySelector('#gearbox .gbody');
  if (gb) gb.scrollTop = 0;
}

function gearShow(on) {
  $('#gearbox').style.display = on ? 'flex' : 'none';
  $('#gearbk').style.display = on ? 'block' : 'none';
  if (on) $('#chatbox').style.display = 'none';
}

/* ---------- chat ---------- */
const chat = {tab: 'all', unread: 0, log: [], open: false};

const QUICK = ['Aliança?', 'Ajuda!', 'Obrigado', 'Vou atacar ', 'Cuidado com ', 'GG'];

function chEsc(s) {
  return String(s).replace(/[&<>]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'})[c]);
}

function chRender() {
  const el = $('#chlog');
  if (!el) return;
  const me0 = me.id;
  el.innerHTML =
    chat.log
      .filter((m) => m.c === chat.tab && (chat.tab !== 'pm' || !$('#chto').value || m.from == +$('#chto').value || m.to == +$('#chto').value))
      .map((m) => {
        const nm = m.nat && nations[m.nat] ? ` <small style="color:${nations[m.nat].color}">●</small>` : '';
        const who = m.c === 'pm' ? (m.from === me0 ? 'você → ' + chEsc(m.toName || '?') : chEsc(m.name)) : chEsc(m.name);
        return `<div class="m ${m.c === 'ally' ? 'al' : m.c === 'pm' ? 'pm' : ''}"><b>${who}</b>${nm}: ${chEsc(m.x)}</div>`;
      })
      .join('') || '<div class="m sys">Sem mensagens.</div>';
  el.scrollTop = el.scrollHeight;
}

function chBadge() {
  const b = $('#chatbadge');
  b.style.display = chat.unread ? '' : 'none';
  b.textContent = chat.unread > 9 ? '9+' : chat.unread;
}

function chPlayers() {
  const s = $('#chto'),
    v = s.value;
  s.innerHTML = players
    .filter((p) => p.id !== me.id)
    .map((p) => `<option value="${p.id}">${chEsc(p.name)}</option>`)
    .join('');
  if (v) s.value = v;
}

function chOpen(on) {
  chat.open = on;
  document.body.classList.toggle('chatopen', !!on);
  $('#chatbox').style.display = on ? 'flex' : 'none';
  if (on) {
    gearShow(false);
    chat.unread = 0;
    chBadge();
    chPlayers();
    chRender();
    setTimeout(() => $('#chin').focus(), 50);
  }
}

function chSend() {
  const i = $('#chin'),
    x = i.value.trim();
  if (!x) return;
  const o = {t: 'chat', x, c: chat.tab};
  if (chat.tab === 'pm') {
    o.to = +$('#chto').value;
    if (!o.to) return;
  }
  send(o);
  i.value = '';
}

function chAdd(m, hist) {
  chat.log.push(m);
  if (chat.log.length > 200) chat.log.shift();
  if (chat.open) {
    if (m.c === chat.tab) chRender();
    else {
      chat.unread++;
      chBadge();
    }
  } else if (!hist && m.from !== me.id) {
    chat.unread++;
    chBadge();
    sample('telegrafo.mp3', 0.8); // chat fechado: toque de telégrafo
  }
}

function syncMini() {
  const off = localStorage.getItem('war_mini') === '0';
  document.body.classList.toggle('nomini', off);
  $('#bmini').textContent = off ? '🗺 Minimapa: desligado' : '🗺 Minimapa: ligado';
}

const qr = new URLSearchParams(location.search).get('r');

export function initChatui() {
  $('#selq').oninput = () => updRoomBar();

  $('#gtabs').innerHTML = GTABS.map(([k, ic, n]) => `<button class="gtb alt" role="tab" data-t="${k}">${li(ic, 20)}<span>${n}</span></button>`).join('');

  $('#gtabs')
    .querySelectorAll('.gtb')
    .forEach((b) => (b.onclick = () => gearTab(b.dataset.t)));

  {
    const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
    const row = (t, au, lic, u) =>
      `<div class="gs" style="display:block"><a style="color:#8ec5ff" href="${esc(u)}" target="_blank" rel="noopener noreferrer"><b>${esc(t)}</b></a><br><small>${esc(au)}${lic ? ' · ' + (CREDITS.lic[lic] ? `<a style="color:#8ec5ff" href="${CREDITS.lic[lic]}" target="_blank" rel="noopener noreferrer">${esc(lic)}</a>` : esc(lic)) : ''}</small></div>`;
    $('#credlist').innerHTML =
      CREDITS.groups.map(([g, items]) => `<div class="gl" style="margin-top:10px">${esc(g)}</div>` + items.map(([t, au, lic, u]) => row(t, au, lic, u)).join('')).join('') +
      '<div class="gs"><small>Obrigado aos artistas.</small></div>';
  }
  showVersions = initVersoes(() => VER);
  gearTab('map');

  // os botões que abrem outra tela (ou mudam o mapa todo) fecham as configurações
  document.querySelector('#gearbox .gtab[data-tab=map]').addEventListener('click', (e) => {
    if (e.target.closest('#bvm,#bhud,#bplay,#bbtl,#bdip,#bhelp,#sbbtn')) gearShow(false);
  });

  $('#bgear').onclick = () => gearShow($('#gearbox').style.display === 'none');

  $('#gearx').onclick = $('#gearbk').onclick = () => gearShow(false);

  $('#bchat').onclick = () => chOpen(!chat.open);

  $('#chx').onclick = () => chOpen(false);

  $('#chsend').onclick = chSend;

  $('#chin').onkeydown = (e) => {
    if (e.key === 'Enter') chSend();
    else if (e.key === 'Escape') chOpen(false);
    e.stopPropagation();
  };

  $('#chtabs')
    .querySelectorAll('button')
    .forEach(
      (b) =>
        (b.onclick = () => {
          chat.tab = b.dataset.c;
          $('#chtabs')
            .querySelectorAll('button')
            .forEach((x) => x.classList.toggle('on', x === b));
          $('#chto').style.display = chat.tab === 'pm' ? '' : 'none';
          chPlayers();
          chRender();
        }),
    );

  $('#chto').onchange = chRender;

  $('#chquick').innerHTML = QUICK.map((q) => `<button class="alt">${q}</button>`).join('');

  $('#chquick')
    .querySelectorAll('button')
    .forEach(
      (b) =>
        (b.onclick = () => {
          const i = $('#chin');
          i.value += b.textContent;
          i.focus();
          if (!b.textContent.endsWith(' ')) chSend();
        }),
    );

  $('#bmini').onclick = () => {
    try {
      localStorage.setItem('war_mini', localStorage.getItem('war_mini') === '0' ? '1' : '0');
    } catch (err) {
      regAviso('guardar war_mini', err);
    }
    syncMini();
  };

  syncMini();

  $('#hnat').onclick = () => {
    if (humanNat && nations[humanNat] && nations[humanNat].secs.length) focusCore(humanNat);
  };

  $('#bsfx').onclick = () => {
    AU.sfx = !AU.sfx;
    try {
      localStorage.setItem('war_sfx', AU.sfx ? '1' : '0');
    } catch (err) {
      regAviso('guardar war_sfx', err);
    }
    if (AU.sfx) sfx('notify');
    syncAudioBtns();
  };

  $('#bmus').onclick = () => {
    AU.mus = !AU.mus;
    try {
      localStorage.setItem('war_mus', AU.mus ? '1' : '0');
    } catch (err) {
      regAviso('guardar war_mus', err);
    }
    if (AU.mus) auCtx();
    syncAudioBtns();
  };

  $('#bmusm').onclick = () => {
    AU.musMenu = !AU.musMenu;
    try {
      localStorage.setItem('war_musmenu', AU.musMenu ? '1' : '0');
    } catch (err) {
      regAviso('guardar war_musmenu', err);
    }
    if (AU.musMenu) auCtx();
    syncAudioBtns();
  };

  $('#sfxvol').oninput = () => {
    setSfxVol($('#sfxvol').value / 100);
    try {
      localStorage.setItem('war_sfxvol', AU.sfxVol);
    } catch (err) {
      regAviso('guardar war_sfxvol', err);
    }
    syncAudioBtns();
  };
  // ao soltar o controle, toca um som para ouvir o volume escolhido
  $('#sfxvol').onchange = () => sfx('notify');

  $('#musvol').oninput = () => {
    setMusicVol($('#musvol').value / 100);
    try {
      localStorage.setItem('war_musvol', AU.vol);
    } catch (err) {
      regAviso('guardar war_musvol', err);
    }
    syncAudioBtns();
  };

  initSons();
  syncAudioBtns();

  $('#btheme').onclick = () => setTheme(!light);

  $('#bmt').onclick = () => {
    const L = ['classico', 'atlas'],
      N = {classico: 'Clássico', atlas: 'Histórico'},
      nx = L[(L.indexOf(mapTheme) + 1) % 2];
    if (viewMode === 'terrain') setView('normal');
    setMapTheme(nx);
    toast('🎨 Mapa ' + N[nx]);
  };

  $('#bfull').onclick = toggleFull;

  $('#bhelp').onclick = toggleHelp;

  $('#closehelp').onclick = toggleHelp;

  $('#bzin').onclick = () => zoomAt(1.4, cw / 2, ch / 2);

  $('#bzout').onclick = () => zoomAt(1 / 1.4, cw / 2, ch / 2);

  $('#sidebtn').onclick = () => document.body.classList.toggle('sideopen');
  // cards da lateral: o botão do título minimiza, e a escolha fica guardada
  for (const id of ['rank', 'allies', 'conts']) {
    const e = $('#' + id),
      b = $('#' + id + 'min'),
      key = 'war.' + id + 'col';
    const col = (on) => {
      e.classList.toggle('col', on);
      b.textContent = on ? '+' : '–';
      b.title = on ? 'Maximizar' : 'Minimizar';
      b.setAttribute('aria-expanded', !on);
      localStorage.setItem(key, on ? '1' : '');
    };
    col(!!localStorage.getItem(key));
    b.onclick = () => col(!e.classList.contains('col'));
  }

  cv.addEventListener('pointerdown', () => document.body.classList.remove('sideopen'));

  $('#showrank').onclick = showRanking;

  $('#closerank').onclick = () => showOverlay('menu');

  $('#showhelp').onclick = toggleHelp;

  try {
    setTheme(localStorage.getItem('war_theme') === 'light');
  } catch (err) {
    regAviso('guardar war_theme', err);
  }

  try {
    $('#pname').value = localStorage.getItem('war_name') || '';
  } catch (err) {
    regAviso('guardar war_name', err);
  }

  resize();
}

export {chAdd, chEsc, chOpen, chRender, chat, gearShow, qr, toggleHelp};
