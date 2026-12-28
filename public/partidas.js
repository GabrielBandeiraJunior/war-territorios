// Partidas salvas neste PC, versão do jogo e pedidos "sou eu, em outro aparelho". Salvar e versão só existem no jogo instalado.
import {$} from './dom.js';
import {pergunta} from './dialogo.js';
import {chEsc} from './chatui.js';
import {VER} from './build.js';
import {SINFO, getSRV} from './host.js';
import {cfg, nations, phase, send, toast, showOverlay} from './client.js';

const aqui = () => !!(getSRV() && getSRV().local) && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const post = (p) =>
  fetch(p, {method: 'POST', headers: {'x-war': '1'}})
    .then((r) => r.json())
    .catch(() => null);
const get = (p) =>
  fetch(p, {cache: 'no-store'})
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hora = (s) => (s >= 3600 ? Math.floor(s / 3600) + 'h' + String(Math.floor((s % 3600) / 60)).padStart(2, '0') : Math.floor(s / 60) + ' min');
let vs = null; // resposta de /api/versions

/* ---------- salvar ---------- */
export function saveBtnUpd() {
  $('#savebtn').style.display = aqui() && phase === 'play' && cfg && !cfg.tutorial ? '' : 'none';
}
$('#savebtn').onclick = async () => {
  $('#savebtn').disabled = true;
  const j = await post('/api/saves/new?id=' + encodeURIComponent(cfg.id));
  $('#savebtn').disabled = false;
  toast(j && j.ok ? '💾 Partida salva neste PC. Continue quando quiser em "Continuar partida salva".' : 'Não consegui salvar a partida. Confira o espaço no disco.');
};

/* ---------- registro de batalhas ---------- */
let btlP = [];
export function btlMsg(m) {
  if (m.no) return toast('⚔ Com outras pessoas na sala, o registro de batalhas só pode ser baixado no fim da partida.');
  if (!m.i) btlP = [];
  btlP.push(m.x);
  if (m.i + 1 < m.k) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + btlP.join('')], {type: 'text/plain;charset=utf-8'}));
  a.download = 'batalhas-WAR-' + new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.txt';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  btlP = [];
  toast('⚔ Registro de batalhas baixado');
}
$('#bbtl').onclick = $('#endbtl').onclick = () => send({t: 'btl'});

// o botão de modos do mapa flutua antes de Pausar/Sair: abre espaço para o Salvar
new ResizeObserver(() => {
  const w = $('#savebtn').offsetWidth;
  document.documentElement.style.setProperty('--svw', (w ? w + 4 : 0) + 'px');
}).observe($('#savebtn'));

/* ---------- versão do jogo ---------- */
const nomeVer = (x) => 'v' + x.v + (x.here ? '' : ` (baixar${x.mb ? ' ' + x.mb + ' MB' : ''})`);
async function versoes() {
  vs = await get('/api/versions');
  const on = !!(vs && vs.can && (vs.l.length || vs.cur !== vs.base));
  $('#verbox').style.display = on ? '' : 'none';
  if (on) $('#versel').innerHTML = opcoes(vs.cur);
}
const opcoes = (sel) =>
  [{v: vs.base, here: true, base: true}, ...vs.l]
    .map((x) => `<option value="${chEsc(x.v)}"${x.v === sel ? ' selected' : ''}>${chEsc(nomeVer(x))}${x.base ? ' · instalada' : ''}</option>`)
    .join('');
// troca e espera; devolve '' ou o motivo de não ter dado
async function trocar(v, diz) {
  const r = await post('/api/versions/pick?v=' + encodeURIComponent(v));
  if (!r || !r.ok) return (r && r.error) || 'o servidor não respondeu';
  for (;;) {
    await sleep(700);
    const j = await get('/api/versions');
    if (!j || !j.job) continue;
    if (j.job.err) return j.job.err;
    if (j.job.done) return '';
    diz(j.job.pct < 100 ? `Baixando a versão ${v}… ${j.job.pct}%` : `Abrindo a versão ${v}…`);
  }
}
$('#versel').onchange = async () => {
  const v = $('#versel').value;
  $('#versel').disabled = true;
  const e = await trocar(v, (t) => ($('#vermsg').textContent = t));
  $('#versel').disabled = false;
  if (!e) return void location.replace('/');
  $('#vermsg').textContent = 'Não deu para trocar de versão: ' + e;
  versoes();
};

/* ---------- continuar ---------- */
async function lista() {
  const l = (await get('/api/saves')) || [],
    cur = vs ? vs.cur : VER;
  $('#contlist').innerHTML = l.length
    ? l
        .map((s, i) => {
          const tem = vs && vs.can && (s.ver === vs.base || vs.l.some((x) => x.v === s.ver)),
            quem = s.pl.map((p) => chEsc(p[0]) + (p[1] ? ' (' + chEsc(p[1]) + ')' : '')).join(', ');
          const falta =
            vs && vs.can && !tem && s.ver !== cur
              ? `<small style="display:block;white-space:normal;color:#f0bf5c">Salva na v${chEsc(s.ver)}, que não está disponível agora${vs.err ? ' (' + chEsc(vs.err) + ')' : ''}. Dá para tentar na v${chEsc(cur)}.</small>`
              : '';
          return `<div class="room" data-i="${i}" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px"><div class="tt" style="flex:1 1 240px;text-align:left"><b>${chEsc(s.name)}</b><small style="display:block">${new Date(s.at).toLocaleString('pt-BR', {dateStyle: 'short', timeStyle: 'short'})} · ${hora(s.gt)} de jogo · ${s.auto ? 'automático' : 'salva por você'} · v${chEsc(s.ver)}</small><small style="display:block;white-space:normal">${quem}</small>${falta}</div>${
            vs && vs.can && (vs.l.length || vs.cur !== vs.base)
              ? `<select class="tx" data-ver aria-label="Versão do jogo" title="Versão em que a partida vai abrir" style="width:auto">${opcoes(tem ? s.ver : cur)}</select>`
              : ''
          }<button class="alt" data-del title="Apagar esta partida salva">Apagar</button><button data-go>Continuar</button></div>`;
        })
        .join('')
    : '<div class="muted">Nenhuma partida salva ainda. O jogo salva sozinho durante a partida.</div>';
  $('#contlist')
    .querySelectorAll('[data-i]')
    .forEach((d) => {
      const s = l[+d.dataset.i];
      d.querySelector('[data-del]').onclick = async () => {
        if (!(await pergunta({titulo: 'Apagar esta partida salva?', texto: 'Não dá para desfazer.', sim: 'Apagar', perigo: true}))) return;
        await post('/api/saves/del?f=' + encodeURIComponent(s.f));
        lista();
      };
      d.querySelector('[data-go]').onclick = () => continuar(s, d);
    });
}
async function continuar(s, d) {
  const sel = d.querySelector('[data-ver]'),
    v = sel ? sel.value : '',
    todos = $('#contlist').querySelectorAll('button,select');
  todos.forEach((b) => (b.disabled = true));
  const small = d.querySelector('small'),
    erro = (t) => {
      small.textContent = '⚠ ' + t;
      small.style.color = '#ffb3a6';
      todos.forEach((b) => (b.disabled = false));
    };
  if (v && vs && v !== vs.cur) {
    const e = await trocar(v, (t) => (small.textContent = t));
    if (e) return erro('Não deu para abrir a versão ' + v + ': ' + e);
    vs.cur = v;
  }
  small.textContent = 'Abrindo a partida…';
  const r = await post('/api/saves/load?f=' + encodeURIComponent(s.f));
  if (!r || (!r.ok && r.reason !== 'ocupada'))
    return erro(
      r && r.reason === 'versao'
        ? 'Esta partida não abre nesta versão. Escolha a versão v' + s.ver + '.'
        : r && r.reason === 'arquivo'
          ? 'O arquivo está estragado. Tente outro salvamento.'
          : 'O servidor não respondeu.',
    );
  if (r.reason === 'ocupada' && !(await pergunta({titulo: 'Esta partida já está aberta', texto: 'Há jogadores nela. Você entra no ponto em que ela está agora.', sim: 'Entrar'})))
    return erro('A partida já está aberta.');
  location.href = '/?r=' + encodeURIComponent(s.id) + '&go=1&nm=' + encodeURIComponent(($('#pname').value || 'Jogador').trim().slice(0, 16)); // recarrega: a página precisa ser da versão escolhida
}
$('#contbtn').onclick = async () => {
  showOverlay('contov');
  $('#contlist').textContent = 'Procurando partidas…';
  await versoes();
  lista();
};
$('#contclose').onclick = () => showOverlay('menu');
SINFO.then(() => {
  if (!aqui()) return;
  $('#contbtn').style.display = '';
  versoes();
});

/* ---------- anfitrião confirma quem voltou em outro aparelho ---------- */
export function claimsShow(l) {
  const b = $('#claimbox');
  b.style.display = l.length ? 'flex' : 'none';
  b.innerHTML = l
    .map(
      (c) =>
        `<div style="display:flex;flex-direction:column;gap:8px"><span><b>${chEsc(c.name)}</b> quer voltar para ${chEsc((nations[c.nat] || {}).name || 'o país')} em outro aparelho. É a mesma pessoa?</span><span style="display:flex;gap:8px"><button data-id="${c.id | 0}" data-v="1">Sim, deixar entrar</button><button class="alt" data-id="${c.id | 0}" data-v="0">Não</button></span></div>`,
    )
    .join('');
  b.querySelectorAll('button').forEach((x) => (x.onclick = () => send({t: 'claimr', id: +x.dataset.id, v: +x.dataset.v})));
}
