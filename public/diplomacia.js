// separado do client.js
import {vassalDica} from './vassaldica.js';
import {regAviso} from './registro.js';
import {aviso, pergunta} from './dialogo.js';
import {custoApoio} from './scenarios.js';
import {clk, realTxt} from './vel.js';
import {sfx, sfxGuerra} from './audio.js';
import {wdx, W} from './world.js';
import {holdPress, $} from './dom.js';
import {
  ECOS,
  akey,
  allied,
  allyExp,
  cfg,
  colOv,
  cssRGB,
  ecoOn,
  focusBox,
  focusNat,
  friendlyC,
  lordK,
  lords,
  gt,
  humanNat,
  isHist,
  isReal,
  myGold,
  naps,
  nations,
  newbies,
  pacts,
  BAN,
  phase,
  redesenhar,
  refreshColors,
  regions,
  rn,
  send,
  setFocus,
  techLinha,
  toast,
  truces,
  vassalsOf,
  wars,
} from './client.js';

/* ---------- menu de nação (botão direito) e trocas ---------- */
const cmenu = document.createElement('div');
/* ---------- lista de propostas recebidas (lado esquerdo) ---------- */
const props = new Map(),
  propBox = document.createElement('div');
function addProp(key, from, text, ttl, acts) {
  props.set(key, {key, from, text, exp: performance.now() + ttl * 1000, acts});
  sfx('notify');
  renderProps();
}
function dropProp(key) {
  if (!props.delete(key)) return;
  shutDeal(key);
  renderProps();
}
// a proposta aberta no painel saiu da lista (venceu, foi respondida ou a guerra acabou): fecha o painel junto
function shutDeal(key) {
  if (!tradePick || tradePick.view !== key) return false;
  tdlg.style.display = 'none';
  closeView();
  return true;
}
function renderProps() {
  // trocas e paz têm o card grande (abre sozinho); a listinha fica só para o que não tem outro lugar para responder
  const lista = [...props.values()].filter((p) => !temCard(p));
  if (phase === 'menu' || !lista.length) {
    propBox.style.display = 'none';
    propBox.innerHTML = '';
    if (phase !== 'menu') tickProps();
    return;
  }
  propBox.style.display = 'flex';
  propBox.innerHTML = '<div class="ph">PROPOSTAS (' + lista.length + ')</div>';
  for (const p of lista) {
    const d = document.createElement('div');
    d.className = 'pi';
    d.innerHTML =
      '<div class="pn"><i style="background:' +
      (nations[p.from] ? nations[p.from].color : '#888') +
      '"></i><span style="flex:1;min-width:0">' +
      p.text +
      '</span>' +
      ' <span class="pt" data-k="' +
      p.key +
      '"></span></div><div class="pb"></div>';
    const pb = d.querySelector('.pb');
    for (const [t, f, keep] of p.acts) {
      const b = document.createElement('button');
      b.textContent = t;
      b.className = t === 'Aceitar' ? '' : t === 'Recusar' ? 'alt nao' : 'alt';
      b.onclick = () => {
        f();
        if (!keep) dropProp(p.key);
      };
      pb.appendChild(b);
    }
    propBox.appendChild(d);
  }
  tickProps();
}
function tickProps() {
  const n = performance.now();
  let ch = false;
  for (const [k, p] of props)
    if (p.exp <= n) {
      props.delete(k);
      if (shutDeal(k)) toast('A proposta venceu');
      ch = true;
    }
  if (ch) {
    renderProps();
    return;
  }
  abrirCard();
  document.querySelectorAll('#props .pt,#tradeov .pt').forEach((e) => {
    const p = props.get(e.dataset.k);
    if (p) e.textContent = Math.max(0, Math.ceil((p.exp - n) / 1000)) + 's';
  });
}
const temCard = (p) => p.acts.some((a) => a[0] === 'Ver');
let abrindo = false; // card que abre sozinho não mexe na câmera
// abre o card da proposta mais antiga ainda não vista, sem passar por cima de uma janela de troca ou paz aberta
function abrirCard() {
  if (phase !== 'play') return;
  const p = [...props.values()].find((x) => temCard(x) && !x.visto);
  if (!p || (tdlg.style.display === 'flex' && tradePick?.view !== p.key)) return;
  p.visto = true;
  abrindo = true;
  p.acts.find((a) => a[0] === 'Ver')[1]();
  abrindo = false;
}
const tdlg = document.createElement('div');
function focusSecs(L, pad) {
  if (!L.length) return;
  const mx = L.map((r) => r.cx).sort((x, y) => x - y)[L.length >> 1];
  let bx = null;
  for (const r of L) {
    if (Math.abs(wdx(mx, r.cx)) > W * 0.3) continue; // ignora o pedaço que dá a volta no mapa (Tchukotka, Aleutas)
    const q = r.box;
    bx = bx ? [Math.min(bx[0], q[0]), Math.min(bx[1], q[1]), Math.max(bx[2], q[2]), Math.max(bx[3], q[3])] : q.slice();
  }
  if (!bx) return;
  if (pad) bx[3] += bx[3] - bx[1]; // tela estreita: o painel fica embaixo, então o destaque sobe
  focusBox(bx);
}
function setFocusCont(c) {
  setFocus(0, c);
  focusSecs(regions.filter((r) => r.cont === c && !r.tiny));
}
function hideMenu() {
  cmenu.style.display = 'none';
}
const WAR_HOLD = 1000; // ms segurando o botão para declarar guerra
// vínculos de vassalagem: o que aparece no lugar da diplomacia normal (null = diplomacia normal)
function vassalMenu(nid) {
  const mine = lords.get(humanNat),
    theirs = lords.get(nid);
  if (mine === nid)
    return (
      '<div class="ci">⛓ Seu suserano · você paga 20% de tributo</div>' +
      '<button data-o="ind" title="Mostra o que falta para você se rebelar">🔥 Lutar pela independência…</button>'
    );
  if (mine) return '<div class="ci">⛓ Como vassalo, quem negocia é o seu suserano</div>';
  if (theirs === humanNat)
    return (
      '<div class="ci">⛓ ' +
      (lordK.get(nid) === 2 ? 'Seu governo fantoche' : 'Seu vassalo') +
      ' · paga 20% de tributo</div><button data-o="anq" title="Os setores dele passam a ser seus. Ele pode resistir e entrar em guerra.">👑 Anexar…</button><button data-o="free">Libertar vassalo</button>'
    );
  if (!theirs) return null;
  const war = wars.has(akey(nid, humanNat)),
    custo = custoApoio(nations[nid].secs.length);
  return (
    '<div class="ci">⛓ ' +
    (lordK.get(nid) === 2 ? 'Governo fantoche de ' : 'Vassalo de ') +
    nations[theirs].name +
    ': trate com o suserano</div>' +
    (war || friendlyC(nid, humanNat) || cfg?.tutorial
      ? ''
      : `<button data-o="fund" ${myGold < custo ? 'disabled' : ''} title="O ouro vai para ${nations[nid].name}, que passa a precisar de menos tropas para se rebelar. ${nations[theirs].name} pode descobrir.">💰 Financiar a independência (${custo} de ouro)</button>`) +
    (war || friendlyC(nid, humanNat) || cfg?.tutorial || gt < 600
      ? ''
      : '<div class="cwsep"></div><button data-o="war" title="Segure por 1 segundo para declarar guerra (inclui o suserano)">⚔ Declarar guerra <small>(segure 1 s)</small></button>' +
        avisoDefesa(theirs, nid))
  );
}
const emGuerra = () =>
  [...wars].some((k) => {
    const p = k.split(',').map(Number);
    return p.includes(humanNat) && p.every((i) => nations[i]?.alive);
  });
function vassalOffer(nid) {
  const me2 = nations[humanNat],
    ot = nations[nid];
  if (!me2 || lords.get(humanNat) || lords.get(nid) || cfg?.tutorial || emGuerra() || me2.cells >= ot.cells * 0.5) return '';
  return '<button data-o="vas" title="Você paga 20% do que ganhar, sem prazo, e não faz guerra nem acordos por conta própria. Em troca, ele o defende.">⛓ Oferecer-me como vassalo</button>';
}
// avisa, antes de declarar guerra, quais aliados reais do país entrariam para defendê-lo (mesma conta de `defensores` no game.js)
// e os vassalos dele, que entram sempre (`alvo` = o próprio país atacado, quando é vassalo)
function avisoDefesa(nid, alvo) {
  const ds = [...nations[nid].allies]
    .filter((m) => m !== humanNat && nations[m].secs.length && isReal(allyExp.get(akey(nid, m))) && !friendlyC(m, humanNat) && !wars.has(akey(m, humanNat)))
    .concat(vassalsOf(nid).filter((v) => v !== alvo && nations[v].secs.length))
    .sort((a, b) => nations[b].cells - nations[a].cells);
  if (!ds.length) return '';
  const nomes = ds.map((m) => nations[m].name);
  return `<div class="defm" title="${nomes.join(', ')}">🛡 ${ds.length > 1 ? ds.length + ' aliados entram' : '1 aliado entra'} na guerra: ${nomes.slice(0, 3).join(', ')}${ds.length > 3 ? '…' : ''}</div>`;
}
function showNatMenu(nid, x, y) {
  const n = nations[nid];
  if (!n || !n.alive) return hideMenu();
  const mine = nid === humanNat,
    al = humanNat && allied(nid, humanNat) && !mine,
    can = humanNat && !mine;
  const left = al ? Math.max(0, Math.ceil((allyExp.get(akey(nid, humanNat)) || 0) - gt)) : 0;
  cmenu.innerHTML =
    `<div class="ct"><span class="dot" style="background:${n.color}"></span>${n.name}${n.pl ? ' · 👤 ' + n.pl : n.bot ? ' · 🤖' : ''}</div>` +
    (cfg?.mil || techLinha(nid) ? `<div class="ci cpesq">🎓 ${techLinha(nid) || 'Sem pesquisas'}</div>` : '') +
    `<button data-o="focus">${focusNat === nid ? '✖ Tirar foco' : '🎯 Focar nesta nação'}</button><button data-o="color">🎨 Alterar cor</button>` +
    (mine
      ? '<div class="ci">Sua nação</div>'
      : !humanNat
        ? '<div class="ci">Entre numa nação para negociar</div>'
        : (vassalMenu(nid) ??
          `<button data-o="ally" ${al || wars.has(akey(nid, humanNat)) ? 'disabled' : ''}>${al ? (isHist(allyExp.get(akey(nid, humanNat))) ? 'Aliados históricos ★ · acabam em ' + clk(left) : isReal(allyExp.get(akey(nid, humanNat))) ? 'Aliança militar ★ · acaba em ' + clk(left) : 'Aliados · restam ' + clk(left)) : '🤝 Propor aliança (' + realTxt(1800) + ')'}</button><button data-o="trade" >⇄ Propor troca…</button><button data-o="pact" ${(pacts.get(akey(nid, humanNat)) || 0) > gt || !friendlyC(nid, humanNat) ? 'disabled' : ''} title="Presente: +10% de ouro para os dois por ${realTxt(360)}, na hora (sem precisar aceitar). Só com aliados ou tratado. Até 3 ao mesmo tempo.">${(pacts.get(akey(nid, humanNat)) || 0) > gt ? '🎁 Presente ativo' : '🎁 Presente (+10% ouro)'}</button>` +
            (al
              ? '<button data-o="aid">🛡 Pedir ajuda militar</button>' + vassalOffer(nid)
              : (() => {
                  const tl = Math.ceil((truces.get(akey(nid, humanNat)) || 0) - gt);
                  const np = naps.has(akey(nid, humanNat)),
                    ts = clk(tl);
                  const war = wars.has(akey(nid, humanNat)),
                    wait = Math.max(0, Math.ceil(600 - gt));
                  const main =
                    tl > 0
                      ? `<button disabled>${(np ? '📜 Não agressão · restam ' : '🕊 Tratado de paz · restam ') + ts}</button>`
                      : war
                        ? '<button data-o="truce">🕊 Enviar tratado de paz</button>'
                        : cfg?.tutorial
                          ? ''
                          : `<button data-o="ult" title="Exigir ouro, recursos, setores, ajuda militar, guerra a outro país, vassalagem… Se recusar, começa a guerra." ${wait > 0 ? 'disabled' : ''}>📜 Enviar ultimato…</button><div class="cwsep"></div><button data-o="war" title="Segure por 1 segundo para declarar guerra" ${wait > 0 ? 'disabled' : ''}>⚔ Declarar guerra${wait > 0 ? '' : ' <small>(segure 1 s)</small>'}${wait > 0 ? ' · libera em ' + clk(wait) : ''}</button>${avisoDefesa(nid)}`;
                  // a guerra fica por último, separada das opções pacíficas, e só vale segurando o botão
                  return `${tl > 0 || war ? '' : '<button data-o="nap" title="Tratado de não agressão: nenhum dos dois pode atacar o outro por ' + realTxt(1800) + '. Não dá passagem de tropas nem visão (isso é da aliança).">📜 Propor não agressão (' + realTxt(1800) + ')</button>'}${vassalOffer(nid)}${main}`;
                })())));
  const vas = vassalDica(nid, {nations, eu: humanNat, gt});
  if (vas.length) for (const e of cmenu.querySelectorAll('.ci')) if (e.textContent.includes('⛓')) e.title = vas.join('\n');
  cmenu.style.display = 'block';
  const w = cmenu.offsetWidth,
    h = cmenu.offsetHeight;
  cmenu.style.left = Math.min(x, innerWidth - w - 8) + 'px';
  cmenu.style.top = Math.min(y, innerHeight - h - 8) + 'px';
  cmenu.querySelector('[data-o=ally]')?.addEventListener('click', () => {
    send({t: 'prop', to: nid});
    hideMenu();
  });
  cmenu.querySelector('[data-o=ult]')?.addEventListener('click', () => {
    hideMenu();
    openUlt(nid);
  });
  for (const k of ['free', 'ind', 'anq', 'fund', 'vas'])
    cmenu.querySelector('[data-o=' + k + ']')?.addEventListener('click', async () => {
      hideMenu();
      if (k === 'vas') {
        const na = nations[humanNat].allies.size;
        if (
          !(await pergunta({
            titulo: 'Virar vassalo de ' + nations[nid].name + '?',
            texto:
              'Você paga 20% do que ganhar e não declara guerra nem faz acordos.' +
              (na ? ` ${na > 1 ? 'Suas ' + na + ' alianças acabam' : 'Sua aliança acaba'} na hora.` : '') +
              ' Seus tratados também acabam, e para sair será preciso se rebelar.',
            sim: 'Oferecer-me',
            perigo: true,
          }))
        )
          return;
      }
      send({t: 'dip', k, to: nid});
    });
  cmenu.querySelector('[data-o=truce]')?.addEventListener('click', () => peaceChoice(nid));
  for (const k of ['aid', 'nap', 'pact'])
    cmenu.querySelector('[data-o=' + k + ']')?.addEventListener('click', () => {
      send({t: 'dip', k, to: nid});
      hideMenu();
    });
  const wb = cmenu.querySelector('[data-o=war]');
  if (wb)
    holdPress(
      wb,
      () => {
        if (!wb.isConnected || cmenu.style.display === 'none') return;
        send({t: 'dip', k: 'war', to: nid});
        hideMenu();
      },
      WAR_HOLD,
    );
  cmenu.querySelector('[data-o=color]')?.addEventListener('click', () => {
    hideMenu();
    openColorPick(nid);
  });
  cmenu.querySelector('[data-o=focus]')?.addEventListener('click', () => {
    setFocus(focusNat === nid ? 0 : nid);
    hideMenu();
  });
  cmenu.querySelector('[data-o=trade]')?.addEventListener('click', () => {
    hideMenu();
    openTrade(nid);
  });
}
const pc = (x) => Math.round(x * 100) + '%';
// quanto falta para a independência, e o botão para se rebelar
async function indDlg(m) {
  const l = nations[m.l].name,
    ajuda = [m.crise > 0.005 ? `a crise de ${l} já reduziu a exigência em ${pc(m.crise)}` : '', m.apoio > 0.005 ? `o ouro de rivais reduziu em ${pc(m.apoio)}` : '']
      .filter(Boolean)
      .join(' e ');
  const texto =
    `Você tem ${m.tem} tropas e precisa de ${m.quer} (${pc(m.frac)} das tropas de ${l}). ` +
    (ajuda ? ajuda[0].toUpperCase() + ajuda.slice(1) + '. ' : `A exigência cai quando ${l} perde território natal ou quando um rival dele financia você. `) +
    (m.why ? m.why + '.' : `Rebelar-se acaba com o tributo e começa uma guerra contra ${l}.`);
  if (m.why) return void aviso({titulo: 'Independência de ' + l, texto});
  if (await pergunta({titulo: 'Rebelar-se contra ' + l + '?', texto, sim: 'Rebelar-se', perigo: true})) send({t: 'dip', k: 'rebel', to: m.l});
}
async function anexDlg(m) {
  const v = nations[m.v].name;
  if (m.why) return void aviso({titulo: 'Anexar ' + v, texto: m.why + '.'});
  const texto =
    (m.hu
      ? `${v} é comandado por um jogador, que sempre resiste: em vez de anexar, você entra em guerra com ele.`
      : `Chance de ${v} resistir e entrar em guerra com você: ${pc(m.p)}. Se aceitar, os setores e o ouro dele passam a ser seus.`) +
    ' O povo dos setores anexados pode se revoltar depois.';
  if (await pergunta({titulo: 'Anexar ' + v + '?', texto, sim: 'Anexar', perigo: true})) send({t: 'dip', k: 'anx', to: m.v});
}
// você tomou o último setor de um país: card grande para anexar tudo (o padrão) ou ficar com parte e fazer do resto um vassalo
function fanProp(m) {
  addProp('fan' + m.v, m.v, `Você dominou ${nations[m.v].name}`, m.s, [['Ver', () => showFan(m), 1]]);
}
function showFan(m) {
  const ot = nations[m.v],
    key = 'fan' + m.v;
  if (!humanNat || !ot) return;
  const fica = new Set(),
    done = () => {
      dropProp(key);
      tdlg.style.display = 'none';
      closeView();
    };
  tdlg.classList.remove('previa');
  tdlg.innerHTML = `<div class="card tcard"><h2>Você dominou ${esc(ot.name)} <small class="muted pt" data-k="${key}"></small></h2>
  <div class="tdeal"><div class="muted">Marque os setores que ficam com você (aqui ou no mapa). O resto vira ${esc(ot.name)}, seu vassalo: paga 20% de tributo e luta ao seu lado.</div>
  <div class="tl">${m.r.map((id) => `<label style="display:block"><input type="checkbox" data-fica="${id}"> ${rn(regions[id])}${regions[id].cap ? ' ★' : ''}</label>`).join('')}</div></div>
  <div class="tbtn" style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap"><button id="tok"></button><button id="tanx" class="alt">Anexar tudo</button><button id="tfechar" class="alt" title="Sem resposta, tudo fica com você">Fechar</button></div></div>`;
  const draft = tradePick && (tradePick.view ? tradePick.draft : tradePick);
  const upd = () => {
    tradePick.give = new Set(m.r.filter((id) => !fica.has(id)));
    tradePick.get = fica;
    for (const c of tdlg.querySelectorAll('[data-fica]')) c.checked = fica.has(+c.dataset.fica);
    const n = tradePick.give.size;
    $('#tok').textContent = n ? `Criar vassalo (${n} ${n > 1 ? 'setores' : 'setor'})` : 'Criar vassalo';
    $('#tok').disabled = !n;
    mapa();
  };
  const toca = (id) => {
    if (!m.r.includes(id)) return false;
    fica.has(id) ? fica.delete(id) : fica.add(id);
    upd();
    return true;
  };
  tradePick = {view: key, outro: m.v, draft, give: new Set(m.r), get: fica, toca};
  const mapa = () => {
    tradeBar();
    redesenhar();
  };
  for (const c of tdlg.querySelectorAll('[data-fica]')) c.onchange = () => toca(+c.dataset.fica);
  $('#tok').onclick = () => {
    send({t: 'dip', k: 'fan', to: m.v, r: [...tradePick.give]});
    done();
  };
  $('#tanx').onclick = () => {
    send({t: 'dip', k: 'fanx', to: m.v});
    done();
  };
  $('#tfechar').onclick = () => {
    tdlg.style.display = 'none';
    closeView();
  };
  upd();
  tdlg.classList.add('ver');
  tdlg.style.display = 'flex';
  if (!abrindo)
    focusSecs(
      m.r.map((id) => regions[id]),
      matchMedia('(max-width:760px)').matches,
    );
}
// quem começa (ou entra) num país vassalo fica sabendo, uma vez por partida
let vasAv = '';
function avisoVassalo() {
  const l = lords.get(humanNat),
    k = cfg?.id + ':' + humanNat;
  if (!l || !lordK.get(humanNat) || vasAv === k) return;
  vasAv = k;
  if (gt > 60 && !((newbies.get(humanNat) || 0) > gt)) return; // recarregou a página no meio da partida: já sabe
  aviso({
    titulo: 'Você é vassalo de ' + nations[l].name,
    texto:
      'Você paga 20% do que ganhar, segue as guerras e as alianças dele e não faz diplomacia própria. Para mudar isso, clique com o botão direito (ou toque longo) em ' +
      nations[l].name +
      ' e escolha "Lutar pela independência". Fica mais fácil quando ele perde território ou quando um rival financia você.',
  });
}
let tradePick = null; // escolha de setores da troca direto no mapa: {other, give:Set, get:Set, gg, gr}
function applyColOv() {
  for (const n of nations) {
    if (!n) continue;
    if (n.color0 === undefined) n.color0 = n.color;
    n.color = colOv[n.name] || n.color0;
  }
}
function openColorPick(nid) {
  const n = nations[nid];
  if (!n) return;
  const toHex = (css) => {
    const [r, g, b] = cssRGB(css);
    return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  };
  const ini = toHex(n.color);
  let dlg = $('#colordlg');
  if (!dlg) {
    dlg = document.createElement('div');
    dlg.id = 'colordlg';
    dlg.style.cssText = 'position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.55)';
    document.body.appendChild(dlg);
  }
  const ch = (k, v) =>
    `<label style="display:flex;align-items:center;gap:8px;margin:6px 0"><b style="width:14px">${k}</b><input type="range" min="0" max="255" value="${v}" data-c="${k}" style="flex:1"><input type="number" min="0" max="255" value="${v}" data-n="${k}" class="tx" style="width:64px"></label>`;
  const v0 = [1, 3, 5].map((i) => parseInt(ini.substr(i, 2), 16));
  dlg.innerHTML = `<div class="card" style="min-width:280px;max-width:92vw"><h2>Cor de ${n.name}</h2><p style="opacity:.7;margin:0 0 8px">Só você vê essa cor.</p>
  <div style="display:flex;gap:10px;align-items:center"><input type="color" id="cpk" value="${ini}" style="width:64px;height:48px;padding:0;border:0;background:none"><div id="cpv" style="flex:1;height:48px;border-radius:8px;background:${ini}"></div></div>
  ${ch('R', v0[0])}${ch('G', v0[1])}${ch('B', v0[2])}
  <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button id="cpr" class="alt">Restaurar</button><button id="cpc" class="alt">Cancelar</button><button id="cpo">OK</button></div></div>`;
  dlg.style.display = 'flex';
  const val = () => [...dlg.querySelectorAll('[data-c]')].map((i) => +i.value);
  const hex = () =>
    '#' +
    val()
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('');
  const upd = () => {
    $('#cpv').style.background = hex();
    $('#cpk').value = hex();
  };
  dlg.querySelectorAll('[data-c]').forEach((i) =>
    i.addEventListener('input', () => {
      dlg.querySelector('[data-n=' + i.dataset.c + ']').value = i.value;
      upd();
    }),
  );
  dlg.querySelectorAll('[data-n]').forEach((i) =>
    i.addEventListener('input', () => {
      const v = Math.max(0, Math.min(255, +i.value || 0));
      dlg.querySelector('[data-c=' + i.dataset.n + ']').value = v;
      upd();
    }),
  );
  $('#cpk').addEventListener('input', (e) => {
    const h = e.target.value;
    ['R', 'G', 'B'].forEach((k, j) => {
      const v = parseInt(h.substr(1 + j * 2, 2), 16);
      dlg.querySelector('[data-c=' + k + ']').value = v;
      dlg.querySelector('[data-n=' + k + ']').value = v;
    });
    upd();
  });
  const close = () => (dlg.style.display = 'none');
  $('#cpc').onclick = close;
  dlg.onclick = (e) => {
    if (e.target === dlg) close();
  };
  $('#cpr').onclick = () => {
    delete colOv[n.name];
    try {
      localStorage.setItem('war_colov', JSON.stringify(colOv));
    } catch (err) {
      regAviso('guardar war_colov', err);
    }
    refreshColors();
    close();
  };
  $('#cpo').onclick = () => {
    colOv[n.name] = hex();
    try {
      localStorage.setItem('war_colov', JSON.stringify(colOv));
    } catch (err) {
      regAviso('guardar war_colov', err);
    }
    refreshColors();
    close();
  };
}
const TRK = [
  ['food', '🌾 Alimentos', 0],
  ['iron', '🔩 Ferro', 1],
  ['coal', '⚫ Carvão', 2],
  ['wood', '🪵 Madeira', 3],
  ['oil', '🛢 Petróleo', 12],
];
/* ---------- paz: como está, ou com exigências ---------- */
const PTR = TRK.map(([k, nm]) => [k, nm]);
let peaceRef = null; // janela de exigências aberta: {other}
function peaceChoice(nid) {
  const b = cmenu.querySelector('[data-o=truce]');
  if (!b) return;
  b.outerHTML =
    '<button data-p="asis" title="Cada um fica com os setores que ocupa agora; ' +
    realTxt(600) +
    ' sem guerra">🕊 Paz como está</button><button data-p="dem" title="Escolher setores, ouro, recursos, tributo e duração">📜 Impor exigências</button>';
  cmenu.querySelector('[data-p=asis]').addEventListener('click', () => {
    send({t: 'dip', k: 'truce', to: nid});
    hideMenu();
  });
  cmenu.querySelector('[data-p=dem]').addEventListener('click', () => {
    hideMenu();
    openPeace(nid);
  });
  const h = cmenu.offsetHeight;
  cmenu.style.top = Math.min(parseFloat(cmenu.style.top) || 0, innerHeight - h - 8) + 'px';
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
function peaceSide(pre, n, v, pode) {
  const sel = v.r || [];
  return (
    (pode
      ? `<label><input type="checkbox" id="p${pre}v" ${v.v ? 'checked' : ''}> ⛓ ${pre === 'e' ? 'Exigir que vire meu vassalo' : 'Virar vassalo dele (acaba com suas alianças)'}</label>`
      : '') +
    `<label>Ouro <small class="muted" data-has="${pre}g">${pre === 'v' ? '(tem ' + Math.floor(myGold) + ')' : ''}</small><input class="tx" id="p${pre}g" type="number" min="0" value="${v.g || 0}"></label>` +
    (ecoOn()
      ? `<div class="tres" style="display:grid;grid-template-columns:1fr 1fr;gap:2px 8px;margin:4px 0">${PTR.map(
          ([k, nm], j) =>
            `<label style="font-size:var(--fs2)">${nm} <small class="muted" data-has="${pre}${k}">${pre === 'v' && ECOS ? '(tem ' + ECOS.f[TRK[j][2]] + ')' : ''}</small><input class="tx" data-p${pre}="${k}" type="number" min="0" value="${(v.x && v.x[k]) || 0}"></label>`,
        ).join('')}</div>`
      : '') +
    `<label>Tributo (ouro${ecoOn() ? ' e recursos' : ''} que entrarem)<select class="tx" id="p${pre}t">${[0, 10, 20, 30].map((p) => `<option value="${p}" ${v.pct === p ? 'selected' : ''}>${p ? p + '%' : 'nenhum'}</option>`).join('')}</select></label>` +
    `<input class="tx ts" type="search" placeholder="Buscar setor"><div class="tl">${n.secs
      .slice()
      .sort((a, b) => a.idx - b.idx)
      .map(
        (r) =>
          `<label><input type="checkbox" data-s${pre}="${r.id}" ${sel.includes(r.id) ? 'checked' : ''}> ${rn(r)}${r.cap ? ' ★' : ''}${r.armies < 0 ? '' : ` · ${Math.floor(r.armies)} tropas`}</label>`,
      )
      .join('')}</div>`
  );
}
const ladoPaz = (pre) => {
  const x = {};
  tdlg.querySelectorAll('[data-p' + pre + ']').forEach((i) => {
    const v = Math.max(0, Math.floor(+i.value || 0));
    if (v) x[i.dataset['p' + pre]] = v;
  });
  return {
    g: Math.max(0, Math.floor(+$('#p' + pre + 'g').value || 0)),
    x,
    pct: +$('#p' + pre + 't').value,
    v: $('#p' + pre + 'v')?.checked ? 1 : 0,
    r: [...tdlg.querySelectorAll('[data-s' + pre + ']:checked')].map((i) => +i.getAttribute('data-s' + pre)),
  };
};
function peaceRead() {
  // e = exijo (get), v = ofereço (give)
  return {get: ladoPaz('e'), give: ladoPaz('v'), dur: +$('#pdur').value, tmin: +$('#ptmin').value, cid: peaceRef && peaceRef.cid};
}
let quoteT = 0;
function peaceAsk() {
  clearTimeout(quoteT);
  quoteT = setTimeout(() => {
    if (peaceRef && $('#pchance') && tdlg.style.display !== 'none') send({t: 'pzq', to: peaceRef.other, ...peaceRead()});
  }, 250);
}
// resposta do servidor: chance estimada, limite de setores e o que o outro tem
function peaceQuote(m) {
  if (!peaceRef || peaceRef.other !== m.to || !$('#pchance')) return;
  $('#pchance').innerHTML = m.c ? 'Chance de aceitar: <b>' + m.c + '</b>' : 'Um jogador decide: ele pode aceitar, recusar ou fazer contraproposta';
  $('#pmax').textContent = 'Setores exigidos: no máximo ' + m.max + (m.v ? ' (o vassalo fica com pelo menos um)' : ' (metade; com vassalagem, todos menos um)');
  tdlg.querySelectorAll('[data-has^=e]').forEach((e) => {
    const k = e.dataset.has.slice(1);
    e.textContent = '(tem ' + m.has[k === 'g' ? 'gold' : k] + ')';
  });
}
function openPeace(other, draft) {
  const me2 = nations[humanNat],
    ot = nations[other];
  if (!humanNat || !ot || !ot.alive) return;
  closeView(true);
  const d = draft || {get: {}, give: {}, dur: 10, tmin: 5};
  peaceRef = {other, cid: d.cid};
  const opt = (list, v) => list.map((n) => `<option value="${n}" ${v === n ? 'selected' : ''}>${realTxt(n * 60)}</option>`).join('');
  tdlg.innerHTML = `<div class="card tcard"><h2>${d.cid ? 'Contraproposta para ' : 'Exigências de paz a '}${esc(ot.name)}</h2>
  <div class="tcols"><div><h4>EU EXIJO</h4>${mapBtn('tmapr', 'Marcar no mapa o que ' + esc(ot.name) + ' cede')}${peaceSide('e', ot, d.get, true)}</div><div><h4>EU OFEREÇO</h4>${mapBtn('tmapg', 'Marcar no mapa o que eu cedo')}${peaceSide('v', me2, d.give, me2.cells < ot.cells)}</div></div>
  <div style="display:flex;gap:12px;flex-wrap:wrap"><label>Sem guerra por <select class="tx" id="pdur">${opt([10, 20, 30], d.dur)}</select></label><label>Tributo por <select class="tx" id="ptmin">${opt([5, 10], d.tmin)}</select></label></div>
  <small class="muted" id="pmax"></small><div id="pchance" class="muted"></div>
  <div class="tbtn" style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap"><button id="tno" class="alt">Cancelar</button><button id="tok">Enviar exigências</button></div></div>`;
  tdlg.style.display = 'flex';
  tdlg.querySelectorAll('.ts').forEach((i) => {
    i.oninput = () => {
      const q = i.value.trim().toLowerCase();
      i.nextElementSibling.querySelectorAll('label').forEach((l) => (l.style.display = !q || l.textContent.toLowerCase().includes(q) ? '' : 'none'));
    };
  });
  tdlg.querySelector('.tcard').addEventListener('input', (e) => {
    if (!e.target.classList.contains('ts')) peaceAsk();
  });
  for (const [id, side] of [
    ['#tmapg', 'give'],
    ['#tmapr', 'get'],
  ])
    $(id).onclick = () => {
      const v = peaceRead();
      pickOnMap({other, side, peace: v, give: new Set(v.give.r), get: new Set(v.get.r)});
    };
  $('#tok').onclick = () => {
    send({t: 'pz', to: other, ...peaceRead()});
    tdlg.style.display = 'none';
  };
  $('#tno').onclick = () => (tdlg.style.display = 'none');
  peaceAsk();
}
// proposta recebida: só o que foi preenchido, num painel ao lado do mapa com os setores destacados
function dealItems(side, tmin) {
  const troops = (side.t || []).filter((e) => e[1] > 0);
  return [
    side.v ? '⛓ Vassalagem (tributo de 20%, sem prazo)' : '',
    ...(side.w || []).map((i) => '⚔ Declarar guerra a ' + esc(nations[i] ? nations[i].name : '?')),
    side.p ? '🚶 Passagem de tropas e portos (30 min)' : '',
    side.aj ? '🛡 Ajuda militar (envio de tropas)' : '',
    side.al ? '🤝 Aliança (' + realTxt(1800) + ')' : '',
    side.na ? '📜 Não agressão (' + realTxt(1800) + ')' : '',
    ...(side.w || []).map((i) => '⚔ Declarar guerra a ' + esc(nations[i].name)),
    ...side.r.map((id) => '📍 ' + rn(regions[id])),
    side.g ? '💰 ' + side.g + ' de ouro' : '',
    ...PTR.filter(([k]) => side.x && side.x[k]).map(([k, nm]) => nm + ': ' + side.x[k]),
    troops.length ? '🪖 ' + troops.reduce((t, e) => t + e[1], 0) + ' tropas (de ' + troops.map((e) => rn(regions[e[0]])).join(', ') + ')' : '',
    side.pct ? '⏳ Tributo de ' + side.pct + '% por ' + realTxt(tmin * 60) : '',
  ].filter(Boolean);
}
// as duas colunas da proposta, já no cartão da lista
function resumoDeal(cede, recebe, tmin) {
  const l = (s) => dealItems(s, tmin).join(' · ') || 'nada';
  return `<br><small><b style="color:#ff6a6a">Você cede:</b> ${l(cede)}<br><b style="color:#4dff8a">Você recebe:</b> ${l(recebe)}</small>`;
}
// aviso de tela cheia: declararam guerra a mim
const warBox = document.createElement('div');
warBox.id = 'guerra';
document.body.appendChild(warBox);
let warT = 0;
function showWar(m) {
  const f = nations[m.f];
  if (!f) return;
  const nomes = (ids) => ids.map((i) => esc(nations[i].name)).join(', ');
  warBox.innerHTML = `<div class="card"><div class="gi">⚔</div><h2>GUERRA!</h2><p><i style="background:${f.color}"></i><b>${esc(f.name)}</b> declarou guerra a você</p>${
    m.com.length ? `<p class="muted">Junto com ele: ${nomes(m.com)}</p>` : ''
  }${m.meu.length ? `<p class="muted">Do seu lado: ${nomes(m.meu)}</p>` : ''}<div class="gb"><button id="gver">Ver no mapa</button><button id="gok" class="alt">Entendi</button></div></div>`;
  warBox.style.display = 'flex';
  clearTimeout(warT);
  warT = setTimeout(() => (warBox.style.display = 'none'), 6000); // some sozinho; outra declaração antes disso reaparece com o novo país e conta de novo
  warBox.firstElementChild.animate(
    [
      {opacity: 0, transform: 'translateY(-8px)'},
      {opacity: 1, transform: 'none'},
    ],
    220,
  );
  sfxGuerra();
  $('#gok').onclick = () => (warBox.style.display = 'none');
  $('#gver').onclick = () => {
    warBox.style.display = 'none';
    focusSecs(f.secs);
  };
}
// `solta`: vai abrir outra janela de proposta, então o rascunho guardado não volta
function closeView(solta) {
  tdlg.classList.remove('ver', 'previa');
  if (!tradePick || !tradePick.view) return;
  tradePick = (!solta && phase === 'play' && tradePick.draft) || null; // volta para o que eu estava marcando no mapa
  tradeBar();
}
// fechado por fora (Esc, fim da partida): tira o destaque do mapa
new MutationObserver(() => tdlg.style.display === 'none' && closeView()).observe(tdlg, {attributes: true, attributeFilter: ['style']});
function showDeal(key, title, cede, recebe, extra, buttons, outro) {
  const temMapa = cede.side.r.length || recebe.side.r.length;
  tdlg.classList.remove('previa');
  const col = (nome, cor, L) => (L.length ? `<div><h4><i style="background:${cor}"></i>${nome}</h4>${L.map((t) => `<div>${t}</div>`).join('')}</div>` : '');
  tdlg.innerHTML = `<div class="card tcard"><h2>${title} <small class="muted pt" data-k="${key}"></small></h2>
  <div class="tdeal">${col('VOCÊ CEDE', '#ff6a6a', dealItems(cede.side, cede.tmin))}${col('VOCÊ RECEBE', '#4dff8a', dealItems(recebe.side, recebe.tmin))}${extra}</div>
  <div class="tbtn" style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">${buttons}${temMapa ? '<button id="tprev" class="alt">🗺 Ver mapa do acordo</button>' : ''}<button id="tfechar" class="alt" title="A proposta continua na lista">Fechar</button></div></div>`;
  const draft = tradePick && (tradePick.view ? tradePick.draft : tradePick);
  tradePick = {view: key, outro, draft, give: new Set(cede.side.r), get: new Set(recebe.side.r)};
  if (temMapa)
    $('#tprev').onclick = () => {
      tradePick.prev = true;
      tdlg.classList.add('previa');
      tradeBar();
    };
  tradeBar();
  tdlg.classList.add('ver');
  tdlg.style.display = 'flex';
  if (!abrindo)
    focusSecs(
      [...cede.side.r, ...recebe.side.r, ...(recebe.side.t || []).map((e) => e[0])].map((id) => regions[id]),
      matchMedia('(max-width:760px)').matches,
    );
  $('#tfechar').onclick = () => {
    tdlg.style.display = 'none';
    closeView();
  };
}
/* ----- ultimato: exigir qualquer coisa sem estar em guerra; recusar é guerra (regras em src/ultimato.js) ----- */
let ultRef = 0, // país da janela aberta
  ultT = 0;
function ultRead() {
  const on = (id) => ($(id)?.checked ? 1 : 0),
    ac = $('#uac').value;
  return {
    get: {
      ...ladoPaz('e'),
      p: on('#upa'),
      aj: on('#uaj'),
      al: ac === 'al' ? 1 : 0,
      na: ac === 'na' ? 1 : 0,
      w: [...tdlg.querySelectorAll('[data-uw]:checked')].map((i) => +i.dataset.uw),
    },
    tmin: +$('#utm').value,
  };
}
function ultAsk() {
  // o vassalo já segue as guerras e a paz do suserano: essas opções não se somam
  const v = $('#pev').checked;
  for (const e of tdlg.querySelectorAll('.semv')) e.style.display = v ? 'none' : '';
  $('#pet').closest('label').style.display = v ? 'none' : '';
  clearTimeout(ultT);
  ultT = setTimeout(() => {
    if (ultRef && $('#uchance') && tdlg.style.display !== 'none') send({t: 'ultq', to: ultRef, ...ultRead()});
  }, 250);
}
// resposta do servidor: o que impede o envio, chance estimada e o que o outro tem
function ultQuote(m) {
  if (ultRef !== m.to || !$('#uchance')) return;
  $('#tok').disabled = !!m.e;
  $('#uchance').innerHTML = m.e ? '⚠ ' + esc(m.e) : m.c ? 'Chance de ceder: <b>' + m.c + '</b>' : 'Um jogador decide, em até 1 minuto';
  $('#umax').textContent = 'Setores exigidos: no máximo ' + m.max;
  tdlg.querySelectorAll('[data-has^=e]').forEach((e) => {
    const k = e.dataset.has.slice(1);
    e.textContent = '(tem ' + m.has[k === 'g' ? 'gold' : k] + ')';
  });
}
function openUlt(other, draft, tmin = 5) {
  const ot = nations[other];
  if (!humanNat || !ot || !ot.alive) return;
  closeView(true);
  peaceRef = null;
  ultRef = other;
  const d = draft || {},
    ck = (id, v, txt) => `<label class="semv"><input type="checkbox" id="${id}" ${v ? 'checked' : ''}> ${txt}</label>`,
    alvos = nations
      .filter((n) => n && n.alive && !n.neutral && n.id !== other && n.id !== humanNat && !friendlyC(other, n.id) && !friendlyC(humanNat, n.id) && !wars.has(akey(other, n.id)))
      .sort((a, b) => wars.has(akey(b.id, humanNat)) - wars.has(akey(a.id, humanNat)) || b.cells - a.cells),
    w = d.w || [];
  tdlg.innerHTML = `<div class="card tcard"><h2>Ultimato a ${esc(ot.name)}</h2>
  <div class="tcols"><div><h4>EU EXIJO</h4>
  <label><input type="checkbox" id="uaj" ${d.aj ? 'checked' : ''}> 🛡 Ajuda militar (envia tropas agora)</label>
  ${BAN.has('allypass') ? '' : ck('upa', d.p, '🚶 Passagem de tropas e portos (30 min)')}
  <label class="semv">Acordo<select class="tx" id="uac"><option value="">nenhum</option><option value="na" ${d.na ? 'selected' : ''}>📜 Não agressão (${realTxt(1800)})</option><option value="al" ${d.al ? 'selected' : ''}>🤝 Aliança (${realTxt(1800)})</option></select></label>
  <div class="semv"><h4 style="margin-top:10px">⚔ DECLARAR GUERRA A</h4><input class="tx ts" type="search" placeholder="Buscar país"><div class="tl">${alvos.map((n) => `<label><input type="checkbox" data-uw="${n.id}" ${w.includes(n.id) ? 'checked' : ''}> ${esc(n.name)}${wars.has(akey(n.id, humanNat)) ? ' · seu inimigo' : ''}</label>`).join('')}</div></div></div>
  <div><h4>BENS E SETORES</h4>${mapBtn('tmapr', 'Marcar no mapa o que ' + esc(ot.name) + ' cede')}${peaceSide('e', ot, d, true)}
  <label class="semv">Tributo por <select class="tx" id="utm">${[5, 10].map((n) => `<option value="${n}" ${n === tmin ? 'selected' : ''}>${realTxt(n * 60)}</option>`).join('')}</select></label></div></div>
  <small class="muted" id="umax"></small><div id="uchance" class="muted"></div>
  <div class="defm">⚔ Se recusar ou não responder, a guerra começa na hora.</div>${avisoDefesa(other)}
  <div class="tbtn" style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap"><button id="tno" class="alt">Cancelar</button><button id="tok" disabled>Enviar ultimato</button></div></div>`;
  tdlg.style.display = 'flex';
  tdlg.querySelectorAll('.ts').forEach((i) => {
    i.oninput = () => {
      const q = i.value.trim().toLowerCase();
      i.nextElementSibling.querySelectorAll('label').forEach((l) => (l.style.display = !q || l.textContent.toLowerCase().includes(q) ? '' : 'none'));
    };
  });
  tdlg.querySelector('.tcard').addEventListener('input', (e) => {
    if (!e.target.classList.contains('ts')) ultAsk();
  });
  $('#tmapr').onclick = () => {
    const u = ultRead();
    pickOnMap({other, side: 'get', ult: u.get, tmin: u.tmin, give: new Set(), get: new Set(u.get.r)});
  };
  $('#tok').onclick = () => {
    send({t: 'dip', k: 'ult', to: other, ...ultRead()});
    tdlg.style.display = 'none';
  };
  $('#tno').onclick = () => (tdlg.style.display = 'none');
  ultAsk();
}
// ultimato recebido
function showUlt(m) {
  const key = 'ult' + m.from,
    fim = (t) => () => {
      send({t, k: 'ult', from: m.from});
      dropProp(key);
      tdlg.style.display = 'none';
      closeView();
    };
  showDeal(
    key,
    'Ultimato de ' + esc(nations[m.from].name),
    {side: m.get, tmin: m.tmin},
    {side: {g: 0, r: [], x: {}}, tmin: m.tmin},
    '<div class="muted">⚔ Recusar ou não responder é guerra.</div>',
    '<button id="tok">Ceder</button><button id="tno" class="alt">Recusar (guerra)</button>',
    m.from,
  );
  $('#tok').onclick = fim('dpa');
  $('#tno').onclick = fim('dpd');
}
// exigências recebidas: m.get é o que o outro quer de mim, m.give o que ele oferece
function showPeace(m) {
  const ot = nations[m.from];
  if (!humanNat || !ot || !ot.alive) return;
  peaceRef = null;
  const done = () => {
    dropProp('pz' + m.from);
    tdlg.style.display = 'none';
    closeView();
  };
  showDeal(
    'pz' + m.from,
    (m.counter ? 'Contraproposta de ' : 'Exigências de paz de ') + esc(ot.name),
    {side: m.get, tmin: m.tmin},
    {side: m.give, tmin: m.tmin},
    `<div class="muted">Sem guerra por ${realTxt(m.dur * 60)}</div>`,
    '<button id="tok">Aceitar</button><button id="tcounter" class="alt">Contraproposta</button><button id="tno" class="alt">Recusar</button>',
    m.from,
  );
  $('#tok').onclick = () => {
    send({t: 'pza', id: m.id});
    done();
  };
  $('#tno').onclick = () => {
    send({t: 'pzn', id: m.id});
    done();
  };
  $('#tcounter').onclick = () => {
    closeView(true);
    openPeace(m.from, {get: m.give, give: m.get, dur: m.dur, tmin: m.tmin, cid: m.id});
  };
}
// troca recebida: lados invertidos (o que ele dá é o que eu recebo)
function showTrade(m) {
  const ot = nations[m.from];
  if (!humanNat || !ot || !ot.alive) return;
  const vem = (m.give.t || []).some((e) => e[1] > 0);
  const destino = vem
    ? `<details><summary>🪖 Escolher para onde vão as tropas</summary><small class="muted">Sem marcar, vão para a sua fronteira.</small><div class="tl">${nations[humanNat].secs
        .slice()
        .sort((a, b) => a.idx - b.idx)
        .map((r) => `<label><input type="checkbox" data-dst="${r.id}"> ${rn(r)}${r.cap ? ' ★' : ''} · ${Math.floor(r.armies)} tropas</label>`)
        .join('')}</div></details>`
    : '';
  const done = () => {
    dropProp('tr' + m.id);
    tdlg.style.display = 'none';
    closeView();
  };
  showDeal(
    'tr' + m.id,
    'Troca proposta por ' + esc(ot.name),
    {side: m.get},
    {side: m.give},
    destino,
    `<button id="tok">${(m.get.w || []).length ? 'Aceitar e declarar guerra' : 'Aceitar'}</button><button id="tno" class="alt">Recusar</button>`,
    m.from,
  );
  $('#tok').onclick = () => {
    send({t: 'tra', id: m.id, dst: [...tdlg.querySelectorAll('[data-dst]:checked')].map((i) => +i.dataset.dst)});
    done();
  };
  $('#tno').onclick = () => {
    send({t: 'trn', id: m.id});
    done();
  };
}
// escolher no mapa um lado de cada vez: só os setores daquele país podem ser marcados
function pickOnMap(pick) {
  tradePick = pick;
  tdlg.style.display = 'none';
  tradeBar();
  const n = nations[pick.side === 'give' ? humanNat : pick.other];
  focusSecs(n.secs);
}
const mapBtn = (id, txt) => `<button type="button" id="${id}" class="alt tmapb">📍 ${txt}</button>`;
function openTrade(other, keep) {
  if (!humanNat) return;
  closeView(true);
  const me2 = nations[humanNat],
    ot = nations[other];
  if (!ot || !ot.alive) return;
  const regList = (n, pre, sel, troops) =>
    n.secs
      .slice()
      .sort((a, b) => a.idx - b.idx)
      .map(
        (r) =>
          `<label><input type="checkbox" data-${pre}="${r.id}" ${sel.includes(r.id) ? 'checked' : ''}> ${rn(r)}${r.cap ? ' ★' : ''}${r.armies < 0 ? '' : ` · ${Math.floor(r.armies)} tropas`}${r.fort ? ' 🛡' : ''}${r.port ? ' ⚓' : ''}${r.rail ? ' 🚆' : ''}${
            troops
              ? ` <input class="tx" type="number" min="0" max="${Math.max(0, Math.floor(r.armies - 1))}" data-tt="${r.id}" value="${troops[r.id] || ''}" placeholder="dar" title="Tropas que saem deste setor para ${ot.name} (fica pelo menos 1)" style="width:74px;margin-left:4px">`
              : ''
          }</label>`,
      )
      .join('');
  // recursos (só com a Economia avançada): quantidade de cada um que você dá e que recebe
  const resRow = (pre, vals, own) =>
    ecoOn()
      ? `<div class="tres" style="display:grid;grid-template-columns:1fr 1fr;gap:2px 8px;margin:4px 0">${TRK.map(
          ([k, nm, i]) =>
            `<label style="font-size:var(--fs2)">${nm}${own && ECOS ? ` <small class="muted">(tem ${ECOS.f[i]})</small>` : ''}<input class="tx" data-x${pre}="${k}" type="number" min="0" value="${(vals && vals[k]) || 0}" style="width:100%"></label>`,
        ).join('')}</div>`
      : '';
  const tKeep = keep && keep.t ? keep.t : {};
  const passRow = (id, txt, v) =>
    BAN.has('allypass')
      ? ''
      : allied(humanNat, other)
        ? '<small class="muted">✔ Passagem e portos já liberados (aliados)</small>'
        : `<label><input type="checkbox" id="${id}" ${v ? 'checked' : ''}> 🚶 ${txt} (30 min)</label>`;
  // cláusula de guerra: países a quem `quem` pode declarar guerra (o servidor confere tudo de novo)
  const warRow = (pre, quem, outro, sel, txt) => {
    if (lords.has(quem)) return ''; // vassalo não declara guerra
    const L = nations
      .filter((n) => n && n.alive && !n.neutral && n.id !== quem && n.id !== outro && !friendlyC(quem, n.id) && !friendlyC(outro, n.id) && !wars.has(akey(quem, n.id)))
      .sort((a, b) => b.cells - a.cells);
    return !L.length
      ? ''
      : `<details class="tguerra" ${sel && sel.length ? 'open' : ''}><summary>⚔ ${txt}</summary><input class="tx ts" data-ts="${pre}" placeholder="Buscar país…"><div class="tl">${L.map(
          (n) => `<label><input type="checkbox" data-${pre}="${n.id}" ${sel && sel.includes(n.id) ? 'checked' : ''}> ${esc(n.name)}</label>`,
        ).join('')}</div></details>`;
  };
  const mineSel = keep ? keep.g : [],
    theirSel = keep ? keep.r : [];
  tdlg.innerHTML = `<div class="card tcard"><h2>Troca com ${ot.name}</h2>
  <div class="tcols"><div><h4>VOCÊ DÁ</h4>${mapBtn('tmapg', 'Marcar no mapa o que eu cedo')}<label>Ouro (você tem ${Math.floor(myGold)})<input id="tgg" class="tx" type="number" min="0" value="${keep ? keep.gg : 0}"></label>${resRow('g', keep && keep.xg, true)}${passRow('tpg', 'Dar passagem pelo meu país', keep && keep.pg)}${warRow('wg', humanNat, other, keep && keep.wg, 'Eu declaro guerra a…')}<input class="tx ts" data-ts="g" placeholder="Buscar setor…"><div class="tl">${regList(me2, 'g', mineSel, tKeep)}</div><small class="muted">🪖 Tropas: digite quantas saem de cada setor seu; quem recebe escolhe para quais setores dele elas vão.</small></div>
  <div><h4>VOCÊ RECEBE</h4>${mapBtn('tmapr', 'Marcar no mapa o que ' + ot.name + ' cede')}<label>Ouro<input id="tgr" class="tx" type="number" min="0" value="${keep ? keep.gr : 0}"></label>${resRow('r', keep && keep.xr, false)}${passRow('tpr', 'Pedir passagem e portos', keep && keep.pr)}${warRow('wr', other, humanNat, keep && keep.wr, ot.name + ' declara guerra a…')}<input class="tx ts" data-ts="r" placeholder="Buscar setor…"><div class="tl">${regList(ot, 'r', theirSel)}</div></div></div>
  <div class="tbtn" style="display:flex;gap:8px;justify-content:flex-end"><button id="tok">Enviar proposta</button><button id="tno" class="alt">Cancelar</button></div></div>`;
  tdlg.style.display = 'flex';
  tdlg.querySelectorAll('.ts').forEach((i) => {
    i.oninput = () => {
      const q = i.value.trim().toLowerCase();
      i.nextElementSibling.querySelectorAll('label').forEach((l) => (l.style.display = !q || l.textContent.toLowerCase().includes(q) ? '' : 'none'));
    };
  });
  const resOf = (pre) => {
    const x = {};
    tdlg.querySelectorAll('[data-x' + pre + ']').forEach((i) => {
      const v = Math.max(0, Math.floor(+i.value || 0));
      if (v) x[i.dataset['x' + pre]] = v;
    });
    return x;
  };
  const troopsOf = () => {
    const t = [];
    tdlg.querySelectorAll('[data-tt]').forEach((i) => {
      const v = Math.max(0, Math.floor(+i.value || 0));
      if (v) t.push([+i.dataset.tt, v]);
    });
    return t;
  };
  const draft = (side) => {
    const pick = (k) => [...tdlg.querySelectorAll('[data-' + k + ']:checked')].map((i) => +i.dataset[k]);
    pickOnMap({
      other,
      side,
      give: new Set(pick('g')),
      get: new Set(pick('r')),
      gg: Math.max(0, Math.floor(+$('#tgg').value || 0)),
      gr: Math.max(0, Math.floor(+$('#tgr').value || 0)),
      xg: resOf('g'),
      xr: resOf('r'),
      t: Object.fromEntries(troopsOf()),
      pg: $('#tpg')?.checked,
      pr: $('#tpr')?.checked,
      wg: pick('wg'),
      wr: pick('wr'),
    });
  };
  $('#tmapg').onclick = () => draft('give');
  $('#tmapr').onclick = () => draft('get');
  $('#tok').onclick = () => {
    const pick = (k) => [...tdlg.querySelectorAll('[data-' + k + ']:checked')].map((i) => +i.dataset[k]);
    const give = {g: Math.max(0, Math.floor(+$('#tgg').value || 0)), r: pick('g'), x: resOf('g'), t: troopsOf(), p: $('#tpg')?.checked ? 1 : 0, w: pick('wg')},
      get = {g: Math.max(0, Math.floor(+$('#tgr').value || 0)), r: pick('r'), x: resOf('r'), p: $('#tpr')?.checked ? 1 : 0, w: pick('wr')};
    send({t: 'trade', to: other, give, get});
    tdlg.style.display = 'none';
  };
  $('#tno').onclick = () => {
    tdlg.style.display = 'none';
  };
}
const tpbar = document.createElement('div');
function tradeBar() {
  if (!tradePick) {
    tpbar.style.display = 'none';
    return;
  }
  if (tradePick.view) {
    if (tradePick.prev === undefined) {
      tpbar.style.display = 'none'; // a legenda das cores está no próprio painel da proposta
      return;
    }
    tpbar.style.display = 'flex';
    tpbar.innerHTML = `<span>🗺 <b>${tradePick.prev ? 'Mapa se você aceitar' : 'Mapa como está hoje'}</b></span><button id="tpver">${tradePick.prev ? 'Como está hoje' : 'Se aceitar'}</button><button id="tpno" class="alt">Voltar à proposta</button>`;
    $('#tpver').onclick = () => {
      tradePick.prev = !tradePick.prev;
      tradeBar();
    };
    $('#tpno').onclick = () => {
      delete tradePick.prev;
      tdlg.classList.remove('previa');
      tradeBar();
    };
    return;
  }
  const o = nations[tradePick.other],
    nome = o ? o.name : 'outro país',
    mine = tradePick.side === 'give';
  tpbar.style.display = 'flex';
  tpbar.innerHTML = `<span>📍 Toque nos setores <b style="color:${mine ? '#ff8a8a">que VOCÊ cede' : '#7dffa0">que ' + nome + ' cede'}</b> (${(mine ? tradePick.give : tradePick.get).size} marcados)</span><button id="tpok">Pronto</button><button id="tpno" class="alt">Cancelar</button>`;
  $('#tpok').onclick = () => {
    const t = tradePick;
    tradePick = null;
    tradeBar();
    if (t.ult) return openUlt(t.other, {...t.ult, r: [...t.get]}, t.tmin);
    if (t.peace) return openPeace(t.other, {...t.peace, get: {...t.peace.get, r: [...t.get]}, give: {...t.peace.give, r: [...t.give]}});
    openTrade(t.other, {g: [...t.give], r: [...t.get], gg: t.gg, gr: t.gr, xg: t.xg, xr: t.xr, t: t.t, pg: t.pg, pr: t.pr, wg: t.wg, wr: t.wr});
  };
  $('#tpno').onclick = () => {
    tradePick = null;
    tradeBar();
  };
}

export {
  addProp,
  anexDlg,
  avisoVassalo,
  fanProp,
  indDlg,
  applyColOv,
  cmenu,
  dropProp,
  hideMenu,
  openPeace,
  openUlt,
  ultQuote,
  showUlt,
  openTrade,
  peaceQuote,
  showPeace,
  showTrade,
  showWar,
  resumoDeal,
  propBox,
  props,
  renderProps,
  setFocusCont,
  showNatMenu,
  tdlg,
  tickProps,
  tpbar,
  tradeBar,
  tradePick,
};
