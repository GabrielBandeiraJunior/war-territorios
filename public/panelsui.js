// Módulo extraído de client.js (pesquisa, jogadores e diplomacia). Usa o estado do client.js por importação circular (ligações vivas).
import {vassalDica} from './vassaldica.js';
import {regFalha} from './registro.js';
import {clk, realTxt, vel} from './vel.js';
import {$} from './dom.js';
import {initHost, SINFO} from './host.js';
import {initGpu} from './gpu.js';
import {VER} from './build.js';
import {sfx} from './audio.js';
import {showNews as showNewsImpl} from './news.js';
import {
  TECH,
  TOUCH,
  TUT,
  TUTS,
  akey,
  allyExp,
  aquiVolta,
  cfg,
  focusCore,
  gt,
  humanNat,
  join,
  me,
  myRp,
  myTk,
  natBox,
  nations,
  pacts,
  pct,
  phase,
  players,
  send,
  showNatMenu,
  techBan,
  techName,
  toast,
  totalLand,
  truces,
  wars,
  isReal,
  lordK,
  lords,
  vassalsOf,
  naps,
  tutEnd,
  tutShow,
  tutStart,
} from './client.js';
import {semNome} from './salas.js';
import {TECH_KEYS} from './techs.js';
import {chEsc, gearShow, qr} from './chatui.js';

/* servidor hospedado num PC (WAR-Servidor.exe): mostra IP e porta para os amigos conectarem, por exemplo pelo Radmin VPN */
/* servidor hospedado num PC (WAR-Servidor.exe): endereços, status, reiniciar/encerrar/atualizar com aviso -> host.js */
function copyText(t) {
  const done = (ok) => toast(ok ? 'Copiado: ' + t : 'Copie manualmente: ' + t);
  const old = () => {
    let ok = false;
    const a = document.createElement('textarea');
    a.value = t;
    a.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(a);
    a.select();
    try {
      ok = document.execCommand('copy');
    } catch {}
    a.remove();
    return ok;
  };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(
        () => done(true),
        () => done(old()),
      );
      return;
    }
  } catch {}
  done(old());
}

// pesquisa: árvore de tecnologia (universidades geram pontos)
// os números saem de techs.js, os mesmos que o servidor usa
const pctN = (v) => (Math.round(v * 1000) / 10).toString().replace('.', ',') + '%',
  passo = (k, s) => [0, 1, 2, 3].map((l) => [s + pctN(TECH[k].k * l)]);
const RDATA = {
  i: {
    ico: '🪖',
    desc: 'Tropas mais bem treinadas: você perde menos soldados em toda batalha, atacando ou defendendo.',
    lv: passo('i', '−'),
    val: (l) => l[0] + ' de baixas, no ataque e na defesa',
  },
  b: {
    ico: '💥',
    desc: 'Força de ataque: você perde menos soldados quando ataca. Soma com a Infantaria.',
    lv: passo('b', '−'),
    val: (l) => l[0] + ' de baixas ao atacar',
  },
  d: {
    ico: '🛡',
    desc: 'Posições preparadas: você perde menos soldados quando defende. Soma com a Infantaria e com a fortaleza.',
    lv: passo('d', '−'),
    val: (l) => l[0] + ' de baixas ao defender',
  },
  l: {
    ico: '🚚',
    desc: 'Transporte e suprimentos: suas tropas marcham mais rápido, por terra e por mar. Não muda paraquedistas.',
    lv: passo('l', '+'),
    val: (l) => l[0] + ' de velocidade das tropas',
  },
  f: {
    ico: '🏭',
    desc: 'Produção de guerra: recrutar custa menos ouro. Soma com as fábricas.',
    lv: passo('f', '−'),
    val: (l) => l[0] + ' no ouro para recrutar',
  },
  m: {
    ico: '🚀',
    desc: 'Cada míssil mata de 10% a 15% das tropas e tira um terço da durabilidade das construções do setor-alvo (3 mísseis destroem). Cada silo lança um por vez. Pesquisar aumenta o alcance e reduz a recarga.',
    lv: TECH.m.R.map((R, i) => [R, TECH.m.cd[i]]),
    val: (l) => 'alcance ' + l[0] + ' · recarga ' + realTxt(l[1]),
  },
  r: {
    ico: '📻',
    desc: 'O radar revela os setores (e as tropas) dentro do alcance, mesmo com a névoa de guerra. O nível 1 libera a construção Radar (80 de ouro); os próximos aumentam o raio.',
    lv: TECH.r.R.map((R) => [R]),
    val: (l) => 'raio de visão ' + l[0],
    unl: 'Libera a construção Radar',
  },
  a: {
    ico: '📡',
    desc: 'O antiaéreo derruba mísseis que chegam em setores seus ou de aliados dentro do alcance. O nível 1 libera a construção Antiaéreo (100 de ouro); os próximos aumentam o alcance e a chance de abate.',
    lv: TECH.a.R.map((R, i) => [R, '+' + pctN(TECH.a.chance[i])]),
    val: (l) => 'alcance ' + l[0] + ' · abate ' + l[1],
    unl: 'Libera a construção Antiaéreo',
  },
};
const rNome = (k) => techName(k, cfg?.sc),
  rIco = (k) => (cfg?.sc === 'nap' ? {b: '🐎', l: '🛒'}[k] : cfg?.sc === 'ww1' ? {b: '💣', l: '🚂'}[k] : null) || RDATA[k].ico;

let resSel = null;

const resTip = (() => {
  let t = document.getElementById('rtip');
  if (!t) {
    t = document.createElement('div');
    t.id = 'rtip';
    document.body.appendChild(t);
  }
  return t;
})();

// ao lado do mouse, já ao aparecer: com a janela aberta pelo teclado o mouse pode nem se mexer
const resTipPos = (e) => {
  resTip.style.left = Math.min(innerWidth - 250, e.clientX + 14) + 'px';
  resTip.style.top = e.clientY + 16 + 'px';
};
function resDetail(k, l) {
  const d = RDATA[k],
    lv = l | 0,
    cur = myTk[k] | 0,
    cost = lv > 0 ? TECH[k].cost[lv - 1] : 0;
  const st =
    lv === 0
      ? 'Nível inicial (todo país já começa com isso).'
      : lv <= cur
        ? '✔ Já pesquisado.'
        : lv === cur + 1
          ? myRp >= cost
            ? 'Disponível: você tem pontos suficientes.'
            : 'Faltam ' + Math.ceil(cost - myRp) + ' ponto(s) de pesquisa.'
          : 'Bloqueado: pesquise o nível ' + (lv - 1) + ' antes.';
  return (
    '<b>' +
    rIco(k) +
    ' ' +
    rNome(k) +
    ' · ' +
    (lv ? 'nível ' + lv : 'base') +
    '</b><br>' +
    d.val(d.lv[lv]) +
    (lv === 1 && d.unl ? ' · <i>' + d.unl + '</i>' : '') +
    '<br><span class="rst">' +
    st +
    '</span>'
  );
}

function renderRes() {
  const nU = humanNat ? nations[humanNat].secs.filter((s) => s.uni).length : 0,
    inc = Math.min(4, nU) * 0.6;
  const node = (k, l) => {
    const d = RDATA[k],
      cur = myTk[k] | 0,
      cost = l ? TECH[k].cost[l - 1] : 0;
    const cls = l === 0 || l <= cur ? 'done' : l === cur + 1 ? (myRp >= cost ? 'next ok' : 'next') : 'lock',
      sel = resSel && resSel.k === k && resSel.l === l ? ' sel' : '';
    const pct = l === cur + 1 && cost ? Math.min(100, (myRp / cost) * 100) : 0;
    return (
      '<button class="rn ' +
      cls +
      sel +
      '" data-k="' +
      k +
      '" data-l="' +
      l +
      '" style="--p:' +
      pct +
      '%"><span class="rl">' +
      (l ? 'Nv ' + l : 'Base') +
      '</span><b>' +
      d.lv[l][0] +
      (k === 'm' || k === 'a' ? '' : '') +
      '</b><span class="rc">' +
      (l === 0 || l <= cur ? '✔' : cost + ' pts') +
      '</span></button>'
    );
  };
  const line = (k, l) => '<i class="rline' + ((myTk[k] | 0) >= l ? ' on' : '') + '"></i>';
  const livre = TECH_KEYS.filter((k) => !techBan(k)),
    prox = livre.find((k) => (myTk[k] | 0) < 3) || livre[0] || 'i', // abre na primeira pesquisa que ainda dá para fazer
    sel = resSel && !techBan(resSel.k) ? resSel : {k: prox, l: Math.min(3, (myTk[prox] | 0) + 1)};
  $('#resbody').innerHTML =
    '<div class="rtop"><div class="rpts"><span>Pontos de pesquisa</span><b>' +
    Math.floor(myRp) +
    '</b></div><div class="rhow">' +
    (nU
      ? '🎓 ' + nU + ' universidade' + (nU > 1 ? 's' : '') + ' geram <b>+' + (inc * vel()).toFixed(1) + '/s</b>' + (nU > 4 ? ' (só 4 contam)' : '')
      : '🎓 Construa <b>universidades</b> (150 de ouro, no painel do setor) para gerar pontos. Cada uma dá +' + (0.6 * vel()).toFixed(1).replace('.', ',') + '/s, até 4.') +
    '</div></div>' +
    '<div class="rtree"><div class="rcol0"><div class="rroot" data-tip="Os pontos vêm das universidades. Gaste-os nos ramos ao lado, sempre do nível mais baixo para o mais alto.">🎓<br><small>Pesquisa</small></div></div><div class="rbranches">' +
    TECH_KEYS.filter((k) => !techBan(k))
      .map(
        (k) =>
          '<div class="rbr"><div class="rbn" data-tip="' +
          RDATA[k].desc.replace(/"/g, '&quot;') +
          '"><span>' +
          rIco(k) +
          '</span><b>' +
          rNome(k) +
          '</b></div><i class="rline on"></i>' +
          [1, 2, 3].map((l) => (l > 1 ? line(k, l) : '') + node(k, l)).join('') +
          '</div>',
      )
      .join('') +
    '</div></div>' +
    '<div class="rdet"><div id="rdtxt">' +
    resDetail(sel.k, sel.l) +
    '</div><button id="rbuy" class="rbuy">Pesquisar</button></div>' +
    '<div class="rleg"><span class="lg d"></span>pesquisado <span class="lg n"></span>disponível <span class="lg l"></span>bloqueado — selecione um item para ver o que ele faz e pesquisar.</div>';
  const rb = $('#rbuy'),
    cur = myTk[sel.k] | 0,
    cost = sel.l ? TECH[sel.k].cost[sel.l - 1] : 0,
    can = sel.l === cur + 1 && myRp >= cost;
  rb.style.display = sel.l === cur + 1 ? '' : 'none';
  rb.disabled = !can;
  rb.textContent = can ? 'Pesquisar ' + rNome(sel.k) + ' nível ' + sel.l + ' · ' + cost + ' pontos' : 'Faltam ' + Math.max(0, Math.ceil(cost - myRp)) + ' pontos';
  rb.onclick = () => {
    if (can) {
      send({t: 'tech', k: sel.k});
      sfx('tech');
    }
  };
  $('#resbody')
    .querySelectorAll('.rn')
    .forEach((n) => {
      const k = n.dataset.k,
        l = +n.dataset.l;
      n.onclick = () => {
        resSel = {k, l};
        renderRes();
      };
      n.onmouseenter = (e) => {
        resTip.innerHTML = resDetail(k, l);
        resTip.style.display = 'block';
        resTipPos(e);
      };
      n.onmousemove = resTipPos;
      n.onmouseleave = () => {
        resTip.style.display = 'none';
      };
    });
  $('#resbody')
    .querySelectorAll('[data-tip]')
    .forEach((n) => {
      n.onmouseenter = (e) => {
        resTip.textContent = n.dataset.tip;
        resTip.style.display = 'block';
        resTipPos(e);
      };
      n.onmousemove = resTipPos;
      n.onmouseleave = () => {
        resTip.style.display = 'none';
      };
    });
}

function renderPlayers() {
  if ($('#plov').style.display !== 'flex') return;
  const rows = players.slice().sort((a, b) => !!b.nat - !!a.nat || (b.nat ? nations[b.nat].cells : 0) - (a.nat ? nations[a.nat].cells : 0) || a.name.localeCompare(b.name));
  $('#plbody').innerHTML = rows.length
    ? rows
        .map((p) => {
          const n = p.nat ? nations[p.nat] : null,
            pc = n && totalLand ? ((n.cells / totalLand) * 100).toFixed(1) + '%' : '';
          return `<div class="pr ${p.id === me.id ? 'me' : ''} ${p.on === false ? 'off' : ''}" data-n="${p.nat || 0}"><i style="background:${n ? n.color : '#8a8e86'}"></i><div><b>${chEsc(p.name)}</b>${p.host ? ' ★' : ''}<small><span class="on ${p.on === false ? 'x' : ''}"></span>${p.on === false ? 'desconectado' : 'online'} · ${p.spec ? 'espectador' : n ? (n.alive && n.secs.length ? 'comanda ' + n.name : n.name + ' (eliminado)') : 'escolhendo país'}</small></div><span class="pct">${pc}</span></div>`;
        })
        .join('')
    : '<div class="muted">Sem jogadores.</div>';
  $('#plbody')
    .querySelectorAll('.pr')
    .forEach(
      (el) =>
        (el.onclick = () => {
          const id = +el.dataset.n;
          if (id && natBox[id] && nations[id].secs.length) {
            focusCore(id);
            $('#plov').style.display = 'none';
          }
        }),
    );
}

const fmtT = clk;

function renderDip() {
  const el = $('#dipbody');
  if (!el || !humanNat) return;
  const me0 = humanNat,
    other = (a, b) => (a === me0 ? b : a);
  const sec = (title, arr) => `<div><h4>${title}</h4>${arr.length ? arr.join('') : '<div class="dn">Nenhum</div>'}</div>`;
  const row = (nid, txt, tag, dica) => {
    const n = nations[nid];
    return `<div class="dr" data-n="${nid}" title="${(dica || []).join('&#10;')}"><i style="background:${n.color}"></i><b>${n.name}${n.pl ? ' · 👤 ' + chEsc(n.pl) : ''}</b><small>${txt}</small><button class="alt" data-m="${nid}" title="Abrir diplomacia">⚙</button></div>`;
  };
  const mine = (m) => [...m].filter(([k]) => k.split(',').map(Number).includes(me0));
  const real1 = (id) => isReal(allyExp.get(akey(id, me0))),
    ali = (l) => l.map((id) => row(id, '⏳ ' + fmtT((allyExp.get(akey(id, me0)) || 0) - gt))),
    al = ali([...nations[me0].allies].filter((id) => !real1(id))),
    // as dos blocos reais (OTAN etc.) vão no fim: podem passar de 30 linhas
    alR = ali([...nations[me0].allies].filter(real1).sort((a, b) => nations[b].cells - nations[a].cells));
  const pc = mine(pacts).map(([k, e]) => {
    const [a, b] = k.split(',').map(Number);
    return row(other(a, b), '⏳ ' + fmtT(e - gt));
  });
  const tc = mine(truces)
    .filter(([k, e]) => e > gt && !naps.has(k))
    .map(([k, e]) => {
      const [a, b] = k.split(',').map(Number);
      return row(other(a, b), '⏳ ' + fmtT(e - gt));
    });
  const np = mine(truces)
    .filter(([k, e]) => e > gt && naps.has(k))
    .map(([k, e]) => {
      const [a, b] = k.split(',').map(Number);
      return row(other(a, b), '⏳ ' + fmtT(e - gt));
    });
  const gw = [...wars]
    .map((k) => k.split(',').map(Number))
    .filter((p) => p.includes(me0) && nations[other(...p)].alive)
    .map((p) => row(other(...p), 'sem prazo'));
  const dica = (id) => vassalDica(id, {nations, eu: me0, gt});
  const sus = lords.get(me0),
    vs = [
      ...(sus ? [row(sus, 'seu suserano · você paga 20%', '', dica(sus))] : []),
      ...vassalsOf(me0).map((id) => row(id, (lordK.get(id) === 2 ? 'seu governo fantoche' : 'seu vassalo') + ' · paga 20%', '', dica(id))),
    ];
  const html =
      (vs.length ? sec('⛓ VASSALAGEM', vs) : '') +
      sec('⚔ GUERRAS', gw) +
      sec('🤝 ALIANÇAS', al) +
      sec('🎁 PRESENTES ATIVOS', pc) +
      sec('🕊 TRATADOS DE PAZ', tc) +
      sec('📜 NÃO AGRESSÃO', np) +
      (alR.length ? sec('★ ALIANÇAS MILITARES REAIS (' + alR.length + ')', alR) : ''),
    sig = html.replace(/⏳ [^<]*/g, '⏳');
  if (el._sig === sig) {
    // só os cronômetros mudaram: atualiza o texto no lugar, sem recriar os botões (recriar a cada segundo perdia cliques e foco)
    const t = document.createElement('div');
    t.innerHTML = html;
    const a = el.querySelectorAll('.dr small'),
      b = t.querySelectorAll('.dr small');
    a.forEach((x, i) => {
      if (b[i] && x.textContent !== b[i].textContent) x.textContent = b[i].textContent;
    });
    return;
  }
  el._sig = sig;
  el.innerHTML = html;
  el.querySelectorAll('.dr').forEach(
    (d) =>
      (d.onclick = (e) => {
        const id = +d.dataset.n;
        if (e.target.closest('button')) {
          const b = e.target.closest('button').getBoundingClientRect();
          $('#dipov').style.display = 'none';
          showNatMenu(id, b.left, b.bottom);
          return;
        }
        if (nations[id].secs.length) {
          focusCore(id);
          $('#dipov').style.display = 'none';
        }
      }),
  );
}

const toggleDip = () => {
  const o = $('#dipov');
  if (o.style.display === 'flex') {
    o.style.display = 'none';
    return;
  }
  if (!humanNat) return;
  renderDip();
  o.style.display = 'flex';
};

const togglePlayers = () => {
  const o = $('#plov');
  if (o.style.display === 'flex') {
    o.style.display = 'none';
    return;
  }
  o.style.display = 'flex';
  renderPlayers();
};

const showNews = (force) => showNewsImpl(VER, force);

export function initPanelsui() {
  setInterval(() => {
    if (!TUT || TUT.auto || phase !== 'play') return;
    const i = TUT.step;
    if (i >= TUTS.length - 1 || TUT.wait || TUT.relendo === i) return;
    let ok = false;
    try {
      ok = TUTS[i][1]();
    } catch (err) {
      regFalha('tutorial', err);
    }
    if (ok) {
      TUT.wait = 1;
      $('#tut').classList.add('ok');
      $('#tuttxt').innerHTML = '✔ Muito bem!';
      const T = TUT;
      setTimeout(() => {
        // quem clicou em Anterior/Próximo nesse meio-tempo fica onde está
        if (TUT !== T || !T.wait) return;
        T.wait = 0;
        tutShow(i + 1);
      }, 1100);
    }
  }, 400);

  // ---------- instalar como app (PWA): atalho na tela inicial sem barra do navegador ----------
  {
    const standalone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    let defer = null;
    const btn = $('#showinst');
    const show = () => {
      if (!standalone && TOUCH) btn.style.display = '';
    }; // só no celular/tablet; no PC o botão é o de baixar o .exe
    if (!TOUCH) {
      const pc = $('#showpc');
      (window.__SINFO || fetch('/api/serverinfo').then((r) => (r.ok ? r.json() : null)))
        .catch(() => null)
        .then((j) => {
          if (!(j && j.local)) pc.style.display = '';
        });
      pc.onclick = () => {
        window.open('https://github.com/GabrielBandeiraJunior/war-territorios/releases/latest/download/WAR-Instalador.exe', '_blank', 'noopener');
        toast('⬇ Baixando o instalador do WAR para Windows. Depois de instalar, abra o WAR para hospedar salas.');
      };
    }
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('/sw.js').catch(() => {});
    addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      defer = e;
      show();
    });
    addEventListener('appinstalled', () => {
      btn.style.display = 'none';
      defer = null;
    });
    if (TOUCH) show(); // no celular o botão aparece sempre (no iOS não há evento de instalação: mostramos o passo a passo)
    btn.onclick = async () => {
      if (defer) {
        defer.prompt();
        try {
          await defer.userChoice;
        } catch {}
        defer = null;
        return;
      }
      $('#insttxt').innerHTML = ios
        ? 'No <b>iPhone/iPad</b> (use o <b>Safari</b>):<br>1. Toque no botão <b>Compartilhar</b> (quadrado com seta para cima, na barra de baixo).<br>2. Role e toque em <b>Adicionar à Tela de Início</b>.<br>3. Toque em <b>Adicionar</b>.<br><br>Depois é só abrir o ícone <b>WAR</b>: o jogo abre em tela cheia, sem barra do navegador.'
        : 'No <b>Android</b> (Chrome):<br>1. Toque nos <b>três pontinhos ⋮</b> no canto do navegador.<br>2. Toque em <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>).<br>3. Confirme.<br><br>Depois é só abrir o ícone <b>WAR</b>: o jogo abre em tela cheia, sem barra do navegador.';
      $('#instov').style.display = 'flex';
    };
    $('#instclose').onclick = () => {
      $('#instov').style.display = 'none';
    };
  }

  $('#showtut').onclick = tutStart;

  $('#tutskip').onclick = tutEnd;
  $('#tutnext').onclick = () => {
    if (!TUT || TUT.step >= TUTS.length - 1) return;
    TUT.wait = 0;
    tutShow(TUT.step + 1);
  };
  $('#tutprev').onclick = () => {
    if (!TUT || TUT.step <= 0) return;
    TUT.wait = 0;
    const i = TUT.step - 1;
    TUT.relendo = TUTS[i][1]() ? i : -1; // passo já cumprido: fica na tela para reler, sem avançar sozinho
    tutShow(i);
  };

  initHost({$, toast, copyText, getCfg: () => cfg, getPhase: () => phase, VER});
  initGpu({$, toast, SINFO});

  $('#bdip').onclick = toggleDip;

  $('#dipclose').onclick = () => {
    $('#dipov').style.display = 'none';
  };

  setInterval(() => {
    if ($('#dipov').style.display === 'flex') renderDip();
  }, 1000);

  $('#bplay').onclick = togglePlayers;

  $('#plclose').onclick = () => {
    $('#plov').style.display = 'none';
  };

  $('#bres').onclick = () => {
    const o = $('#resov');
    if (o.style.display === 'flex') {
      o.style.display = 'none';
      return;
    }
    renderRes();
    o.style.display = 'flex';
  };

  // ✕ no topo de todas as janelas, como na engrenagem: faz o mesmo que o botão do rodapé
  for (const b of document.querySelectorAll('#plclose,#dipclose,#resclose,#closerooms,#contclose,#closerank,#instclose,#closehelp')) {
    const h = b.closest('.card')?.querySelector('h2');
    if (!h) continue;
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'alt ovx';
    x.title = 'Fechar (Esc)';
    x.textContent = '✕';
    x.onclick = () => b.click();
    h.classList.add('temx');
    h.append(x);
  }
  $('#resclose').onclick = () => {
    $('#resov').style.display = 'none';
  };

  // só um painel por vez: abrir ajuda/pesquisa/jogadores/diplomacia/engrenagem/ações fecha os outros (evita janelas empilhadas)
  {
    const OV = ['helpov', 'resov', 'plov', 'dipov', 'gearbox'];
    const ob = new MutationObserver((ms) => {
      for (const m of ms) {
        const e = m.target;
        if (e.style.display !== 'flex') continue;
        for (const id of OV)
          if (id !== e.id) {
            const o = document.getElementById(id);
            if (o && o.style.display === 'flex') {
              if (id === 'gearbox') gearShow(false);
              else o.style.display = 'none';
            }
          }
        if (e.id === 'gearbox' || e.id === 'helpov' || e.id === 'resov' || e.id === 'plov' || e.id === 'dipov') document.getElementById('actdrawer').classList.remove('on');
      }
    });
    for (const id of OV) {
      const o = document.getElementById(id);
      o && ob.observe(o, {attributes: true, attributeFilter: ['style']});
    }
    const ad = document.getElementById('actbtn');
    ad &&
      ad.addEventListener('click', () => {
        if (document.getElementById('actdrawer').classList.contains('on')) {
          for (const id of OV) {
            const o = document.getElementById(id);
            if (o && o.style.display === 'flex') {
              if (id === 'gearbox') gearShow(false);
              else o.style.display = 'none';
            }
          }
        }
      });
  }
  // novidades (news.js)
  setTimeout(showNews, 900);

  if (qr) {
    $('#menumsg').innerHTML = `Convite para a sala <b>${qr}</b>`;
    $('#code').value = qr;
  }

  {
    const Q2 = new URLSearchParams(location.search);
    if (qr && Q2.get('go') === '1') {
      const nm = (Q2.get('nm') || '').slice(0, 16);
      if (nm && !$('#pname').value) $('#pname').value = nm;
      history.replaceState(null, '', location.pathname + '?r=' + encodeURIComponent(qr));
      const entra = () => join(qr, Q2.get('spec') === '1');
      setTimeout(() => semNome(entra) || entra(), 50);
    } else if (qr) setTimeout(() => aquiVolta(qr), 50);
  }
}

export {copyText, renderPlayers, renderRes, showNews, toggleDip, togglePlayers};
