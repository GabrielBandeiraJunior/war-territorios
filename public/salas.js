// separado do client.js
import {regAviso} from './registro.js';
import {velTxt} from './vel.js';
import {VER} from './build.js';
import {pergunta} from './dialogo.js';
import {chEsc} from './chatui.js';
import {$} from './dom.js';
import {getSRV} from './host.js';
import {SCN} from './scenarios.js';
import {sfx} from './audio.js';
import {cfg, humanNat, isHost, join, me, nations, phase, send, spectOnly, toMenu, toast} from './client.js';

const mm = (v) =>
  String(v || '')
    .split('.')
    .slice(0, 2)
    .join('.');
function verTag(r) {
  if (!r.ver) return '';
  const diff = VER && mm(r.ver) !== mm(VER);
  return ` · <span title="${diff ? (r.url ? 'Servidor de outro PC em versão diferente da sua: o jogo carrega a versão dele.' : 'Sala criada numa versão diferente da sua: pode haver diferenças.') : 'Versão da sala'}" style="${diff ? 'color:#ffd84a' : ''}">${diff ? '⚠ ' : ''}v${chEsc(r.ver)}</span>`;
}
const DIFFN = {easy: 'Baixa', med: 'Média', hard: 'Alta'}; // agressividade dos bots;
let ROOMS = [];
const RF = {q: '', min: null, max: null, diff: '', bots: '', fog: ''}; // filtros da lista de salas (só no navegador)
function roomMatch(r) {
  const bots = !!(r.bots || r.botsOnly);
  if (RF.q) {
    const t = (r.name + ' ' + r.id + ' ' + (r.host || (r.url ? 'rede local' : 'servidor online'))).toLowerCase();
    if (!t.includes(RF.q)) return false;
  }
  if (RF.min != null && r.players < RF.min) return false;
  if (RF.max != null && r.players > RF.max) return false;
  if (RF.diff && !(bots && (r.diff || 'med') === RF.diff)) return false;
  if (RF.bots && (RF.bots === '1') !== bots) return false;
  if (RF.fog && (RF.fog === '1') !== !!r.fog) return false;
  return true;
}
async function refreshRooms() {
  try {
    ROOMS = await (await fetch('/api/rooms')).json();
    renderRooms();
  } catch (err) {
    regAviso('lista de salas', err);
  }
}
function renderRooms() {
  try {
    const all = ROOMS,
      l = all.filter(roomMatch);
    const here = all.filter((r) => !r.url).length,
      lan = all.length - here;
    $('#roomsnote').textContent = (lan ? `· ${here} neste servidor, ${lan} na sua rede` : '') + (l.length !== all.length ? ` · mostrando ${l.length} de ${all.length}` : '');
    const canClose = !!(getSRV() && getSRV().local) && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    const row = (r) => {
      const ph = r.phase === 'play' ? 'em jogo' : r.phase === 'over' ? 'terminou' : 'aguardando',
        bots = r.botsOnly ? 'só bots' : r.bots ? 'sim' : 'não',
        df = r.bots || r.botsOnly ? DIFFN[r.diff] || 'Média' : '—';
      const host = r.url ? chEsc(r.host || 'rede local') : r.host ? chEsc(r.host) + ' (este PC)' : 'Servidor online';
      return `<div class="room"><div class="tt"><b>${chEsc(r.name)}</b><small>${chEsc(r.id)} · ${ph} · meta ${r.goal | 0}% · velocidade ${velTxt(r.vel)}${r.sc && SCN[r.sc] ? ' · 📜 ' + chEsc(SCN[r.sc].short) : ''}${verTag(r)}</small></div><div data-l="Jogadores">${r.players}/${r.max}</div><div data-l="Agressividade">${df}</div><div data-l="Bots">${bots}</div><div data-l="Névoa">${r.fog ? 'ligada' : 'desligada'}</div><div data-l="Dispositivo" class="${r.url ? 'lan' : ''}" title="${host}">${r.url ? '🖥 ' : '☁ '}${host}</div><div class="rb">${(canClose || r.players === 0) && !r.url ? `<button class="alt" data-x="${chEsc(r.id)}" title="${r.players === 0 ? 'Encerrar de vez esta sala vazia' : 'Fechar esta sala (desconecta todos)'}">${r.players === 0 ? 'Encerrar' : 'Fechar'}</button>` : ''}<button data-j="${chEsc(r.id)}"${r.url ? ` data-u="${chEsc(r.url)}"` : ''}>Entrar</button><button class="alt" data-s="${chEsc(r.id)}"${r.url ? ` data-u="${chEsc(r.url)}"` : ''} title="Assistir sem jogar">Espectar</button></div></div>`;
    };
    $('#rooms').innerHTML = l.length
      ? '<div class="rhead"><div>Sala</div><div>Jogadores</div><div title="Agressividade dos bots: o quanto eles atacam">Agressiv.</div><div>Bots</div><div>Névoa</div><div>Dispositivo</div><div></div></div>' +
        l.map(row).join('')
      : `<div class="muted" style="font-size:13px">${all.length ? 'Nenhuma sala com esses filtros.' : 'Nenhuma sala aberta. Crie a primeira!'}</div>`;
    // partidas em que este aparelho jogou e que não estão na lista (ex.: o servidor reiniciou): botão para voltar direto pelo código
    const mine = savesGet().filter((x) => Date.now() - x.at < 7 * 864e5 && !all.some((r) => r.id === x.id));
    if (mine.length)
      $('#rooms').insertAdjacentHTML(
        'beforeend',
        '<div class="muted" style="font-size:var(--fs2);margin:10px 0 4px">Suas partidas neste aparelho que não estão na lista (o servidor pode ter reiniciado):</div>' +
          mine
            .map(
              (x) =>
                '<div class="room"><div class="tt"><b>' +
                chEsc(x.name || 'Sala') +
                '</b><small>' +
                chEsc(x.id) +
                ' · ' +
                chEsc(x.nat || '') +
                ' · meta ' +
                (x.goal | 0) +
                '%</small></div><div></div><div></div><div></div><div></div><div></div><div><button class="alt" data-sx="' +
                chEsc(x.id) +
                '" title="Esquecer esta partida neste aparelho">Remover</button> <button data-sv="' +
                chEsc(x.id) +
                '">Voltar</button></div></div>',
            )
            .join(''),
      );
    const go = (id, u, spec) => {
      if (semNome(() => go(id, u, spec))) return;
      if (u && /^http:\/\/\d{1,3}(\.\d{1,3}){3}:\d{2,5}$/.test(u)) {
        let nm = '';
        try {
          nm = ($('#pname').value || '').trim().slice(0, 16);
        } catch {}
        location.href = u + '/?r=' + encodeURIComponent(id) + '&go=1' + (spec ? '&spec=1' : '') + (nm ? '&nm=' + encodeURIComponent(nm) : '');
      } else join(id, spec);
    };
    $('#rooms')
      .querySelectorAll('[data-x]')
      .forEach(
        (b) =>
          (b.onclick = async () => {
            if (
              !(await pergunta({
                titulo: 'Encerrar esta sala?',
                texto: 'Quem estiver nela será desconectado.' + (canClose ? ' A partida em andamento fica em "Continuar partida salva".' : ' A partida se perde.'),
                sim: 'Encerrar',
                perigo: true,
              }))
            )
              return;
            let ok = false,
              why = '';
            try {
              const tok = localStorage.getItem('war_tok_' + b.dataset.x) || '',
                rs = await fetch('/api/room/close?id=' + encodeURIComponent(b.dataset.x) + '&tok=' + encodeURIComponent(tok), {method: 'POST', headers: {'x-war': '1'}});
              ok = rs.ok;
              if (!ok) why = (await rs.json()).reason;
            } catch {}
            if (why === 'recente' || why === 'ocupada') {
              toast(
                why === 'ocupada'
                  ? 'Há jogadores nesta sala.'
                  : 'Os jogadores saíram há pouco e podem voltar. Só o anfitrião pode encerrar agora; os outros, depois de 10 minutos.',
              );
              return void refreshRooms();
            }
            if (!ok) toast('Não foi possível fechar esta sala (talvez ela rode em uma versão antiga do servidor: reinicie o WAR-Servidor).');
            saveDrop(b.dataset.x);
            refreshRooms();
          }),
      );
    $('#rooms')
      .querySelectorAll('[data-sx]')
      .forEach(
        (b) =>
          (b.onclick = () => {
            saveDrop(b.dataset.sx);
            refreshRooms();
          }),
      );
    $('#rooms')
      .querySelectorAll('[data-sv]')
      .forEach(
        (b) =>
          (b.onclick = async () => {
            const id = b.dataset.sv;
            if (semNome(() => b.click())) return;
            try {
              const nm = ($('#pname').value || 'Jogador').trim().slice(0, 16);
              if ((await fetch('/api/check/' + id + '?name=' + encodeURIComponent(nm), {signal: AbortSignal.timeout(6000)})).status === 404) {
                saveDrop(id);
                toast('Essa sala não existe mais.');
                return void renderRooms();
              }
            } catch (err) {
              regAviso('entrar na sala', err);
            }
            join(id, false);
          }),
      );
    $('#rooms')
      .querySelectorAll('[data-j]')
      .forEach((b) => (b.onclick = () => go(b.dataset.j, b.dataset.u, false)));
    $('#rooms')
      .querySelectorAll('[data-s]')
      .forEach((b) => (b.onclick = () => go(b.dataset.s, b.dataset.u, true)));
  } catch (err) {
    regAviso('entrar na sala', err);
  }
}
// chat, tela cheia, zoom e engrenagem: no layout Padrão entram no espaço livre da barra de cima, antes de pausar/sair
function toolsNaBarra(on) {
  const tl = $('#tools'),
    hud = $('#hud'),
    dentro = tl.parentElement === hud,
    fim = [...hud.children].filter((e) => e !== tl).pop();
  let cabe = false,
    folga = 0;
  if (on && hud.clientWidth) {
    const vm = $('#vmodes').getBoundingClientRect(),
      cs = getComputedStyle(hud),
      gap = parseFloat(cs.columnGap) || 0,
      itens = [...hud.children].filter((e) => e !== tl && e.offsetWidth),
      usado = itens.reduce((s, e) => s + e.offsetWidth + gap, parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight));
    // o botão de modos de mapa flutua sobre a barra: a engrenagem para antes dele
    folga = vm.width ? Math.max(0, Math.round(fim.getBoundingClientRect().left - vm.left)) : 0;
    cabe = usado + folga + (tl.offsetWidth || 180) <= hud.clientWidth;
  }
  if (cabe) {
    if (!dentro) hud.insertBefore(tl, fim);
    tl.style.marginRight = folga + 'px';
  } else if (dentro) {
    tl.style.marginRight = '';
    document.body.insertBefore(tl, $('#vmodes'));
  }
}
function vmSync() {
  const on = document.querySelector('#vmodes button[data-vm].on');
  $('#vmtog').textContent = (on ? on.textContent.trim() : 'Modos') + ' ▾';
}
/* ===== votação de pausa (visual estilo CS2): precisa de 51% dos jogadores a favor ===== */
const VOTE = {el: null, mine: 0, hide: 0};
function csVoteShow(m) {
  let e = VOTE.el;
  if (!e) {
    e = VOTE.el = document.createElement('div');
    e.id = 'csvote';
    e.innerHTML = `<div class="h"><svg viewBox="0 0 24 24"><circle cx="8" cy="7" r="3.6"/><path d="M1.5 20c0-4.2 2.9-7 6.5-7s6.5 2.8 6.5 7z"/><path d="M14 4.5l7-3v8.5l-7-2.5zM16 11.2l1.5.5-.8 3.2-1.6-.5z"/></svg><span class="by"></span></div><div class="m"><div class="q">Pausar a partida?</div><div class="v"><div class="b y" data-k="1"><i>✔</i><em class="n1">0</em></div><div class="b n" data-k="0"><i>✖</i><em class="n2">0</em></div></div></div><div class="f"></div>`;
    e.querySelectorAll('.b').forEach((b) => (b.onclick = () => csVoteCast(+b.dataset.k)));
    document.body.appendChild(e);
    VOTE.mine = -1;
    sfx('vote');
    requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add('in')));
  }
  clearTimeout(VOTE.hide);
  e.querySelector('.by').textContent = 'Votação de: ' + m.by;
  e.querySelector('.n1').textContent = m.yes;
  e.querySelector('.n2').textContent = m.no;
  if (m.voted) {
    const id = me && me.id;
    VOTE.mine = m.voted.y.includes(id) ? 1 : m.voted.n.includes(id) ? 0 : -1;
  }
  const f = e.querySelector('.f');
  if (m.done) {
    VOTE.hide = setTimeout(() => {
      e.classList.remove('in');
      setTimeout(() => e.remove(), 400);
      if (VOTE.el === e) VOTE.el = null;
    }, 2500);
    f.innerHTML = m.pass ? '<b class="g">Votação aprovada</b>' : '<b class="r">Votação reprovada</b>';
    if (m.pass) sfx('votepass');
  } else if (VOTE.mine >= 0) f.innerHTML = 'Você votou: <b class="' + (VOTE.mine ? 'g' : 'r') + '">' + (VOTE.mine ? 'SIM' : 'NÃO') + '</b>';
  else f.innerHTML = humanNat ? '<b class="g">Y</b> SIM · <b class="r">N</b> NÃO' : 'Só jogadores votam';
}
function csVoteCast(k) {
  if (!VOTE.el || !humanNat || spectOnly) return;
  send({t: 'pvote', v: k});
}
function pauseBtnUpd() {
  const b = $('#pausebtn');
  if (b) b.style.display = (isHost || (humanNat && !spectOnly)) && phase === 'play' && !cfg.botsOnly ? '' : 'none';
}
const SAVEK = 'war_saved';
function savesGet() {
  try {
    return JSON.parse(localStorage.getItem(SAVEK) || '[]').filter((x) => x && x.id);
  } catch {
    return [];
  }
}
function savesPut(l) {
  try {
    localStorage.setItem(SAVEK, JSON.stringify(l.slice(0, 8)));
  } catch (err) {
    regAviso('guardar partida', err);
  }
}
function saveMark() {
  if (!cfg || !cfg.id || phase !== 'play') return;
  const l = savesGet().filter((x) => x.id !== cfg.id);
  l.unshift({id: cfg.id, name: cfg.name, at: Date.now(), nat: humanNat ? nations[humanNat].name : 'espectador', goal: cfg.goal});
  savesPut(l);
}
function saveDrop(id) {
  savesPut(savesGet().filter((x) => x.id !== id));
}
// nome obrigatório para jogar: sem ele, nada começa; mostra o erro no campo e continua a ação quando a pessoa digitar e apertar Enter
let aposNome = null;
function semNome(seguir) {
  const i = $('#pname');
  if (i.value.trim()) {
    aposNome = null;
    return false;
  }
  aposNome = seguir;
  $('#roomsov').style.display = 'none';
  i.classList.add('erro');
  $('#pnameerr').hidden = false;
  i.focus();
  i.scrollIntoView({block: 'center'});
  return true;
}
$('#pname').addEventListener('input', () => {
  if (!$('#pname').value.trim()) return;
  $('#pname').classList.remove('erro');
  $('#pnameerr').hidden = true;
});
$('#pname').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !aposNome || !$('#pname').value.trim()) return;
  const f = aposNome;
  aposNome = null;
  f();
});

async function createRoom(pre) {
  if (!pre && semNome(() => createRoom())) return;
  const body = pre
    ? {style: 'pixels', ...pre}
    : {
        sc: $('#scSel').value,
        name: $('#roomName').value,
        style: 'pixels',
        bots: document.querySelector('#botSeg .on').dataset.b === '1',
        goal: +$('#goal').value,
        fog: document.querySelector('#fogSeg .on').dataset.f === '1',
        tl: +document.querySelector('#tlSeg .on').dataset.t,
        vel: +document.querySelector('#velSeg .on').dataset.v,
        ext: document.querySelector('#extSeg .on').dataset.f === '1',
        cont: document.querySelector('#contSeg .on').dataset.f === '1',
        ev: document.querySelector('#evSeg .on').dataset.f === '1',
        mil: document.querySelector('#milSeg .on').dataset.f === '1',
        eco: document.querySelector('#ecoSeg .on').dataset.f === '1',
        hb: document.querySelector('#hbSeg .on').dataset.f === '1',
        botsOnly: document.querySelector('#modeSeg .on').dataset.m === '1',
        sandbox: document.querySelector('#modeSeg .on').dataset.m === '2',
        diff: document.querySelector('#diffSeg .on').dataset.d,
      };
  $('#create').disabled = true;
  try {
    const rs = await fetch('/api/rooms', {method: 'POST', body: JSON.stringify(body)});
    const r = await rs.json();
    if (!rs.ok || !r.id) {
      toMenu(r.err || 'Falha ao criar sala.');
      return;
    }
    join(r.id);
  } catch {
    toMenu('Falha ao criar sala.');
  } finally {
    $('#create').disabled = false;
  }
}

export {RF, VOTE, createRoom, csVoteCast, csVoteShow, pauseBtnUpd, refreshRooms, renderRooms, saveDrop, saveMark, semNome, toolsNaBarra, vmSync};
