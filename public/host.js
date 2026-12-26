// Servidor hospedado num PC (WAR-Servidor.exe): endereços para os amigos, status, reiniciar/encerrar/atualizar com aviso
// aos jogadores, e o aviso que os jogadores veem. No site online (Cloudflare) nada disso aparece (/api/serverinfo dá 404).
import {regAviso} from './registro.js';
import {pergunta} from './dialogo.js';

let hostBaseUrl = '';
let SRV = null;
export const getHostBase = () => hostBaseUrl;
export const getSRV = () => SRV;
// uma única consulta (404 no site online = não é servidor local). Falha de rede ou erro 5xx (servidor ocupado, F5 no meio de uma troca)
// tenta de novo (sem limite), para o painel do servidor e o botão de atualizar não sumirem por um tropeço.
async function loadInfo() {
  if (location.hostname.endsWith('.workers.dev')) return null; // site oficial: nem pergunta (cada pedido conta na cota)
  // servidor local reiniciando/atualizando (F5 no meio): continua tentando até ele voltar, em vez de concluir que é o site online
  for (let i = 0; ; i++) {
    try {
      const r = await fetch('/api/serverinfo', {cache: 'no-store'});
      if (r.ok) {
        const j = await r.json();
        // servidor em espera ("Encerrado"/trocando de processo) ou antigo cedendo a porta: ainda não é o servidor de verdade (não tem endereços); espera ele voltar
        if (j && (j.standby || (j.local && !j.addrs) || (j.old && i < 25))) {
          await new Promise((ok) => setTimeout(ok, 700));
          continue;
        }
        return j;
      }
      if (r.status >= 400 && r.status < 500) return null;
    } catch (err) {
      regAviso('dados do servidor', err);
    }
    await new Promise((ok) => setTimeout(ok, Math.min(3000, 400 + i * 400)));
  }
}
export const SINFO = loadInfo();
window.__SINFO = SINFO;
// servidor neste PC: esta conexão aberta diz que a janela existe; fechou a última, o servidor encerra
SINFO.then((j) => {
  if (j && j.local && ['localhost', '127.0.0.1'].includes(location.hostname)) new EventSource('/api/presence');
});
SINFO.then((j) => {
  SRV = j;
});

const jget = (p) =>
  fetch(p, {cache: 'no-store'})
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
const jpost = (p) =>
  fetch(p, {method: 'POST', headers: {'x-war': '1'}})
    .then((r) => r.json().catch(() => ({})))
    .catch(() => null);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NOTICE_DELAY_S = 30; // com outros jogadores conectados, a ação espera esse tempo depois do aviso

const ACTIONS = {
  quit: {url: '/api/quit', title: 'Encerrando o servidor…', verb: 'encerra', warn: 'As partidas ficam salvas em "Continuar partida salva".'},
  restart: {url: '/api/restart', title: 'Reiniciando o servidor…', verb: 'reinicia', warn: 'As salas abertas continuam funcionando, sem queda.'},
  update: {url: '/api/update/apply', title: 'Atualizando o WAR…', verb: 'atualiza', warn: 'As salas abertas continuam funcionando, sem queda.'},
};

const fmtUp = (s) => (s >= 3600 ? Math.floor(s / 3600) + ' h ' + Math.floor((s % 3600) / 60) + ' min' : s >= 60 ? Math.floor(s / 60) + ' min' : s + ' s');
const PHASE = {lobby: 'lobby', play: 'jogando', end: 'terminada'};

export function initHost({$, toast, copyText, getCfg, getPhase, VER}) {
  const isMenuOrLobby = () => getPhase() === 'menu' || getPhase() === 'lobby';

  /* ---------- tela de espera (reaproveita a janela de "Atualizando") ---------- */
  const ov = () => $('#updov');
  const showOv = (title, sub, cancel) => {
    ov().style.display = 'flex';
    $('#updtxt').textContent = title;
    $('#updsub').textContent = sub;
    let b = $('#updcancel');
    if (!b) {
      b = document.createElement('button');
      b.id = 'updcancel';
      b.className = 'alt';
      b.style.cssText = 'margin-top:12px;padding:8px 20px;font-size:14px';
      b.textContent = 'Cancelar';
      $('#updsub').parentNode.appendChild(b);
    }
    b.style.display = cancel ? '' : 'none';
    b.onclick = cancel || null;
  };
  const hideOv = () => {
    ov().style.display = 'none';
  };

  /* ---------- ação com aviso: encerrar / reiniciar / atualizar ---------- */
  let busy = false;
  async function runAction(kind) {
    if (busy) return;
    const A = ACTIONS[kind];
    const [st, before] = await Promise.all([jget('/api/status'), jget('/api/serverinfo')]);
    const me = getPhase() !== 'menu' ? 1 : 0; // quem está jogando aqui conta como um dos conectados
    const others = st ? Math.max(0, st.players - me) : 0;
    const delay = others > 0 ? NOTICE_DELAY_S : 0;
    const rooms = st ? st.rooms.filter((r) => r.players > 0) : [];
    let msg = A.warn;
    if (others > 0) msg += `\n\n${others} outro(s) jogador(es) conectado(s) em ${rooms.length} sala(s). Eles recebem um aviso e a ação acontece em ${delay} s (dá para cancelar).`;
    if (kind === 'quit' || others > 0) {
      busy = true; // dois cliques não abrem duas perguntas
      const ok = await pergunta({
        titulo: kind === 'quit' ? 'Encerrar o servidor?' : kind === 'restart' ? 'Reiniciar o servidor?' : 'Atualizar o servidor agora?',
        texto: msg,
        sim: kind === 'quit' ? 'Encerrar' : kind === 'restart' ? 'Reiniciar' : 'Atualizar',
        perigo: kind === 'quit',
      });
      busy = false;
      if (!ok) return;
    }
    busy = true;
    const v0 = (before && before.version) || '';
    const pid0 = before && before.pid;
    showOv(A.title, delay ? 'Avisando os jogadores…' : 'Aguarde…');
    if (kind === 'update') $('#updsub').textContent = delay ? 'Avisando os jogadores…' : 'Baixando a nova versão. O jogo reinicia sozinho em instantes.';
    const r = await jpost(A.url + (delay ? '?delay=' + delay : ''));
    if (!r || r.ok === false) {
      busy = false;
      hideOv();
      toast('Não foi possível: ' + ((r && r.error) || 'o servidor não respondeu'));
      return;
    }
    // contagem regressiva (com cancelamento) enquanto os jogadores são avisados
    if (delay) {
      let cancelled = false;
      showOv(A.title, 'Os jogadores foram avisados.', async () => {
        cancelled = true;
        await jpost('/api/notice/cancel');
      });
      for (;;) {
        await sleep(1000);
        if (cancelled) {
          busy = false;
          hideOv();
          return void toast('Cancelado.');
        }
        const j = await jget('/api/serverinfo');
        if (!j || j.standby || j.pid !== pid0) break; // a ação já está acontecendo (ou o servidor novo já respondeu)
        if (!j.notice) {
          // o aviso sumiu sem a ação acontecer: foi cancelado em outro lugar ou falhou
          busy = false;
          hideOv();
          return void (j.err && toast('Não foi possível: ' + j.err));
        }
        const left = Math.max(0, Math.ceil((j.notice.eta - Date.now()) / 1000));
        $('#updsub').textContent = left ? `Os jogadores foram avisados. O servidor ${A.verb} em ${left} s.` : 'Executando…';
        if (!left && $('#updcancel')) $('#updcancel').style.display = 'none';
      }
    }
    showOv(A.title, kind === 'quit' ? 'Encerrando…' : 'Reiniciando o servidor…');
    const t0 = Date.now();
    for (;;) {
      await sleep(700);
      const j = await jget('/api/serverinfo');
      if (j && j.err && !j.standby) {
        busy = false;
        hideOv();
        toast('Não foi possível: ' + j.err);
        return;
      }
      if (kind === 'quit' && j && j.standby) return void location.replace('/');
      if (kind !== 'quit' && j && !j.standby && !j.old && (j.pid !== pid0 || (kind === 'update' && j.version !== v0))) {
        busy = false;
        if (isMenuOrLobby()) return void location.reload();
        hideOv();
        toast('Servidor ' + (kind === 'update' ? 'atualizado para v' + j.version : 'reiniciado') + '. Sua partida continua; recarregue a página (F5) quando quiser o visual novo.');
        return void checkUpdate();
      }
      if (Date.now() - t0 > 90000) {
        $('#updtxt').textContent = 'Demorou mais que o normal';
        $('#updsub').textContent = kind === 'quit' ? 'Servidor encerrado. Pode fechar esta janela.' : 'Feche e abra o WAR de novo.';
        return;
      }
    }
  }

  /* ---------- painel de status ---------- */
  async function openStatus() {
    const o = document.createElement('div');
    o.style.cssText = 'position:fixed;inset:0;z-index:300;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55)';
    const c = document.createElement('div');
    c.style.cssText =
      'max-width:600px;width:94%;max-height:84vh;overflow:auto;background:#151913;color:#d0d4ca;border:1px solid #4a4e46;border-radius:12px;padding:18px 20px;font:14px/1.5 system-ui;box-shadow:0 10px 40px rgba(0,0,0,.6)';
    o.appendChild(c);
    document.body.appendChild(o);
    const close = () => o.remove();
    o.addEventListener('pointerdown', (e) => {
      if (e.target === o) close();
    });
    const render = async () => {
      const s = await jget('/api/status');
      if (!o.isConnected) return; // fechou antes de a resposta chegar
      if (!s)
        return void (
          (c.innerHTML = '<p>Não consegui consultar o servidor.</p><div style="text-align:right"><button id="stx">Fechar</button></div>'),
          (c.querySelector('#stx').onclick = close)
        );
      const rooms = s.rooms.length
        ? s.rooms
            .map(
              (r) =>
                `<tr><td><b>${esc(r.id)}</b></td><td>${esc(r.name || '')}</td><td>${r.players}/${r.max}</td><td>${esc(PHASE[r.phase] || r.phase || '')}${r.legacy ? ' <span style="color:#ffd84a">· versão anterior</span>' : ''}</td></tr>`,
            )
            .join('')
        : '<tr><td colspan="4" style="opacity:.6">Nenhuma sala aberta.</td></tr>';
      c.innerHTML =
        '<h3 style="margin:0 0 10px;font-size:18px">📊 Status do servidor</h3>' +
        `<div>Versão <b>v${esc(s.version)}</b> · PID ${s.pid} · porta ${s.port} · ligado há ${fmtUp(s.uptime)} · ${s.memMB} MB</div>` +
        `<div style="margin-top:6px">Jogadores conectados: <b>${s.players}</b> · salas: <b>${s.rooms.length}</b></div>` +
        `<table style="width:100%;margin-top:8px;border-collapse:collapse;font-size:13px"><tr style="opacity:.6;text-align:left"><th>Sala</th><th>Nome</th><th>Jogadores</th><th>Fase</th></tr>${rooms}</table>` +
        (s.legacyRooms
          ? `<div style="margin-top:8px;color:#ffd84a">⚠ ${s.legacyRooms} sala(s) ainda rodam na versão anterior. Esse processo antigo se encerra sozinho quando elas acabarem.</div>`
          : '') +
        (s.notice ? `<div style="margin-top:8px;color:#ffd84a">Aviso ativo: ${esc(s.notice.kind)} em ${Math.max(0, Math.ceil((s.notice.eta - Date.now()) / 1000))} s</div>` : '') +
        (s.lastError ? `<div style="margin-top:8px;color:#ff8a8a">Último erro: ${esc(s.lastError)}</div>` : '') +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:14px">' +
        '<button class="alt" id="stlog">Copiar log</button><button class="alt" id="strf">Atualizar</button><button id="stx">Fechar</button></div>';
      c.querySelector('#stx').onclick = close;
      c.querySelector('#strf').onclick = render;
      c.querySelector('#stlog').onclick = async () => {
        const t = await fetch('/api/log?n=200')
          .then((r) => r.text())
          .catch(() => '');
        copyText(t || '(log vazio)');
      };
    };
    render();
  }

  /* ---------- painel "Servidor hospedado neste PC" ---------- */
  SINFO.then((j) => {
    if (!j || !j.local) return;
    const addrs = j.addrs || [];
    const rad = addrs.filter((a) => a.kind === 'radmin');
    const oth = addrs.filter((a) => a.kind !== 'radmin');
    const main = rad[0] || oth[0];
    if (main) hostBaseUrl = 'http://' + main.ip + ':' + j.port;
    {
      // um botão de copiar link por endereço (Radmin / rede local), já com o IP certo
      const cb = $('#copy');
      const lw = cb.parentNode;
      cb.style.display = 'none';
      for (const a of [...rad, ...oth]) {
        const b = document.createElement('button');
        b.className = 'alt';
        b.style.cssText = 'padding:2px 8px;font-size:var(--fs1)';
        b.textContent = 'Copiar link (' + (a.kind === 'radmin' ? 'Radmin' : a.name) + ')';
        b.title = 'http://' + a.ip + ':' + j.port;
        b.onclick = () => copyText('http://' + a.ip + ':' + j.port + '/?r=' + getCfg().id);
        lw.appendChild(b);
      }
    }
    const row = (a) =>
      '<div><b>IP</b> <span class="big">' +
      a.ip +
      '</span> &nbsp; <b>Porta</b> <span class="big">' +
      j.port +
      '</span> <button class="alt" data-cp="http://' +
      a.ip +
      ':' +
      j.port +
      '" style="padding:2px 8px;font-size:var(--fs1)">Copiar link</button></div>';
    const host = $('#hostinfo');
    host.innerHTML =
      '<details><summary style="cursor:pointer;font-weight:700"><b>🖥 Servidor hospedado neste PC</b> <span style="font-weight:400;opacity:.7">· endereços para convidar amigos (clique)</span></summary><div style="margin-top:6px"></div>' +
      (rad.length
        ? '<div><small>Amigos no <b>Radmin VPN</b> conectam por (navegador: http://IP:PORTA):</small></div>' + rad.map(row).join('')
        : '<div style="color:#ffd84a">Radmin VPN não detectado. Abra o Radmin, entre na rede e reinicie o servidor.</div>') +
      (oth.length ? '<div style="margin-top:6px"><small>Mesma rede local / outras redes:</small></div>' + oth.map(row).join('') : '') +
      '</details>';
    const btn = (id, label) => `<button class="alt" id="${id}" style="padding:3px 10px;font-size:var(--fs1)">${label}</button> `;
    host.insertAdjacentHTML(
      'beforeend',
      '<div>' +
        btn('srvon', '● Servidor ligado') +
        btn('srvstatus', '📊 Status') +
        (j.version && j.version !== 'dev' ? btn('srvrestart', '↻ Reiniciar servidor') + btn('quitsrv', '⏻ Encerrar servidor') : '') +
        '</div>',
    );
    host.style.display = 'block';
    $('#srvstatus').onclick = openStatus;
    {
      // botão fixo de ligar: com o servidor no ar fica verde e apagado; se ele cair, vira "Ligar servidor" e tenta subir de novo
      const on = $('#srvon');
      let up = true;
      const paintOn = () => {
        on.textContent = up ? '● Servidor ligado' : '⏻ Ligar servidor';
        on.style.cssText += ';' + (up ? 'opacity:.7;cursor:default;color:#7dffb0' : 'opacity:1;cursor:pointer;color:#05230f;background:#2fd66f');
        on.disabled = up;
        on.setAttribute('aria-label', up ? 'Servidor ligado' : 'Ligar servidor');
      };
      paintOn();
      on.onclick = async () => {
        if (up) return;
        on.disabled = true;
        on.textContent = 'Ligando…';
        await jpost('/api/start');
        await sleep(2500);
        const i = await jget('/api/serverinfo');
        if (i && !i.standby) return void location.reload();
        if (i && i.standby) return void location.replace('/');
        toast('Não consegui ligar. Abra o WAR-Servidor de novo.');
        paintOn();
      };
      setInterval(async () => {
        const i = await jget('/api/serverinfo');
        const nu = !!(i && !i.standby);
        if (nu !== up) {
          up = nu;
          paintOn();
        }
      }, 5000);
    }
    if ($('#srvrestart')) $('#srvrestart').onclick = () => runAction('restart');
    if ($('#quitsrv')) $('#quitsrv').onclick = () => runAction('quit');
    host.querySelectorAll('[data-cp]').forEach((b) => (b.onclick = () => copyText(b.dataset.cp)));
  }).catch(() => {});

  /* ---------- aviso aos jogadores (quem joga neste servidor, no PC do anfitrião ou de outro lugar) ---------- */
  {
    let eta = 0;
    let kind = '';
    let bar = null;
    const TXT = {
      quit: (s) => `⚠ O servidor vai ENCERRAR em ${s} s. A partida acaba.`,
      restart: (s) => `🔄 O servidor vai reiniciar em ${s} s. Sua partida continua.`,
      update: (s) => `⬇ O servidor vai atualizar em ${s} s. Sua partida continua.`,
    };
    const paint = () => {
      const hide = !eta || ov().style.display === 'flex'; // quem pediu a ação já vê a contagem na tela de espera
      if (hide) {
        if (bar) bar.style.display = 'none';
        return;
      }
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'srvnotice';
        bar.style.cssText =
          'position:fixed;top:0;left:0;right:0;z-index:250;padding:8px 14px;text-align:center;font:700 14px system-ui;color:#2b1d00;background:#ffd84a;box-shadow:0 2px 12px rgba(0,0,0,.4)';
        document.body.appendChild(bar);
      }
      bar.style.display = '';
      bar.textContent = (TXT[kind] || TXT.restart)(Math.max(0, Math.ceil((eta - Date.now()) / 1000)));
    };
    SINFO.then((j) => {
      if (!j || !j.local) return;
      setInterval(paint, 1000);
      const poll = async () => {
        const s = await jget('/api/serverinfo');
        if (s && s.notice) {
          eta = s.notice.eta;
          kind = s.notice.kind;
        } else eta = 0;
        paint();
      };
      setInterval(poll, 4000);
    });
  }

  /* ---------- atualização automática (só no servidor local/executável): botão chamativo quando há versão nova ---------- */
  const btn = $('#updbtn');
  let told = '';
  // versão atual: título da janela, ao lado do nome no menu e botão de verificar. Sempre visível; vem de /api/serverinfo, então não depende do GitHub.
  const showVersion = (cur, newer, latest) => {
    if (!cur || cur === 'dev') return;
    const v = $('#vtag');
    if (v && !v.dataset.busy) v.textContent = 'v' + cur;
    document.title = 'WAR v' + cur;
    const ck = $('#updchk');
    if (ck && !ck.dataset.busy) {
      ck.classList.add('on');
      ck.classList.toggle('new', !!newer);
      ck.textContent = newer ? '⬇ Atualizar para v' + latest : 'v' + cur + ' · verificar atualizações';
    }
  };
  const checkUpdate = (force) =>
    fetch('/api/update/check' + (force === true ? '?force=1' : ''))
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j || busy) return; // falha de rede: mantém o que já está na tela
        if (j.err && !j.newer) return window.__updInfo ? void 0 : (window.__updInfo = j); // GitHub não respondeu: não apaga o aviso que já estava na tela
        btn.dataset.cur = j.cur || '';
        if (j.newer && j.latest !== told) {
          told = j.latest;
          toast('⬇ Nova versão <b>v' + j.latest + '</b> disponível! Use o botão verde de atualizar.'); // avisa uma vez por versão
        }
        if (j.newer && j.canApply) {
          btn.textContent = '⬇ Nova versão v' + j.latest + ' disponível — Atualizar agora';
          btn.dataset.page = '';
          btn.style.display = 'block';
        } else if (j.newer) {
          btn.textContent = '⬇ Nova versão v' + j.latest + ' — baixar';
          btn.dataset.page = j.page;
          btn.style.display = 'block';
        } else if (!j.err) btn.style.display = 'none'; // se o GitHub não respondeu, não esconde um aviso que já apareceu
        showVersion(j.cur, j.newer, j.latest);
        window.__updInfo = j;
      })
      .catch(() => {});
  window.__updRefresh = () => checkUpdate(true); // o client chama ao voltar ao menu (depois de sair de uma partida)
  btn.onclick = () => {
    if (btn.dataset.page) return void window.open(btn.dataset.page, '_blank');
    runAction('update');
  };
  const ck = $('#updchk');
  if (ck) {
    ck.onclick = async () => {
      if (ck.dataset.busy) return;
      ck.dataset.busy = '1';
      const old = ck.textContent;
      ck.textContent = 'verificando…';
      try {
        const u = await (await fetch('/api/update/check?force=1')).json();
        window.__updInfo = u;
        delete ck.dataset.busy;
        await checkUpdate();
        if (u.err) toast('⚠ Não consegui consultar o GitHub (' + u.err + '). Baixe a versão nova em: ' + u.page);
        else if (u.newer) {
          if (u.canApply) {
            btn.dataset.page = '';
            btn.click();
          } else {
            toast('⬇ Versão v' + u.latest + ' disponível, mas esta cópia não se atualiza sozinha: abrindo a página de download.');
            window.open(u.page, '_blank');
          }
        } else toast('✔ Você está na versão mais recente (v' + u.cur + ')');
      } catch (e) {
        delete ck.dataset.busy;
        ck.textContent = old;
        toast('⚠ Falha ao verificar: ' + e.message);
      }
    };
  }
  SINFO.then((j) => {
    if (!j || !j.local) return;
    showVersion(j.version);
    checkUpdate(true);
    setInterval(checkUpdate, 60000);
    addEventListener('focus', checkUpdate);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) checkUpdate();
    });
    const j0 = j.version,
      v = $('#vtag');
    if (!v) return;
    v.style.cssText = 'opacity:.8;cursor:pointer;text-decoration:underline dotted';
    v.title = 'Clique para verificar atualizações';
    v.onclick = async () => {
      v.dataset.busy = '1';
      v.textContent = 'verificando…';
      try {
        const u = await (await fetch('/api/update/check?force=1')).json();
        window.__updInfo = u;
        await checkUpdate();
        if (u.newer) {
          btn.style.display = 'block';
          const k = $('#updchk');
          if (k) {
            k.classList.add('on', 'new');
            k.textContent = '⬇ Atualizar para v' + u.latest;
          }
        }
        toast(
          u.err
            ? '⚠ Não consegui consultar o GitHub (' + u.err + '). Baixe a versão nova em: ' + u.page
            : u.newer
              ? '⬇ Versão v' + u.latest + ' disponível — use o botão verde no topo'
              : '✔ Você está na versão mais recente (v' + u.cur + ')',
        );
      } catch (e) {
        toast('⚠ Falha ao verificar: ' + e.message);
      }
      setTimeout(() => {
        delete v.dataset.busy;
        v.textContent = 'v' + ((window.__updInfo && window.__updInfo.cur) || j0 || '');
      }, 300);
    };
  });
  // durante a partida a versão fica no rodapé da engrenagem (solta no canto da tela, cobria botões e painéis); no menu, ao lado do nome
  const verNaEngrenagem = (x) => {
    const sv = document.createElement('div');
    sv.id = 'sitever';
    sv.textContent = 'WAR v' + x;
    $('#gearbox').appendChild(sv);
  };
  if (VER) {
    const v = $('#vtag');
    if (v && !v.textContent) v.textContent = 'v' + VER;
    verNaEngrenagem(VER);
  }
  SINFO.then((j) => {
    if (!j || !j.local || !j.version || j.version === 'dev' || $('#sitever')) return;
    verNaEngrenagem(j.version);
  }).catch(() => {});
}
