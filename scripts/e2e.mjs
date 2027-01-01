// Testes de navegador SEM janela (Edge/Chrome headless), tudo automático: node scripts/e2e.mjs [layout|teclas|barra|celular|construir|janelas|claro|navio|petroleo]
// Imprime só as falhas e um resumo. Prints de falha em scripts/ui-out/.
import fs from 'node:fs';
import os from 'node:os';
import {startServer, launchBrowser} from './srv.mjs';
const OUT = new URL('./ui-out/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
fs.mkdirSync(OUT, {recursive: true});
const only = process.argv[2],
  [PT, NP] = (process.argv[3] || '1/1').split('/').map(Number); // 'layout 2/3': só a 2ª de 3 partes
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0;
const fails = [];
const t = (grupo, n, c, x = '') => {
  if (c) ok++;
  else fails.push(`${grupo}: ${n} ${x}`);
};
const srv = await startServer(),
  br = await launchBrowser();
const pageErrors = (pg, bag) => pg.on('pageerror', (e) => bag.push(String(e.message || e).slice(0, 140)));
// cria sala e começa a partida; opts: sc, eco (bool), sandbox (bool), nat
async function boot(ctx, o = {}) {
  const pg = await ctx.newPage(),
    errs = [];
  pageErrors(pg, errs);
  await pg.goto(srv.url);
  await pg.waitForSelector('#create', {timeout: 15000});
  await pg.fill('#pname', 'Teste');
  if (o.sc) await pg.selectOption('#scSel', o.sc);
  if (o.eco === false) await pg.evaluate(() => document.querySelector('#ecoSeg [data-f="0"]').click());
  if (o.nevoa) await pg.evaluate(() => document.querySelector('#fogSeg [data-f="1"]').click());
  if (o.vel) await pg.evaluate((v) => document.querySelector(`#velSeg [data-v="${v}"]`).click(), o.vel);
  if (o.sandbox) await pg.evaluate(() => document.querySelector('#modeSeg [data-m="2"]').click());
  await pg.evaluate(() => document.querySelector('#create').click());
  await pg.waitForFunction(() => window.__dbg && ['lobby', 'select', 'room'].includes(window.__dbg.phase), null, {timeout: 60000}).catch(() => {}); // com o PC ocupado a sala demora
  if (o.nat === 'oil') {
    const best = await pg.evaluate(async () => {
      const {depOf} = await import('./climate.js'),
        d = window.__dbg,
        cnt = {};
      for (const r of d.regions) if (r.nat > 0 && depOf(r).oil) cnt[r.nat] = (cnt[r.nat] || 0) + 1;
      const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
      return top ? +top[0] : 0;
    });
    if (best) await pg.evaluate((n) => window.__dbg.send({t: 'pick', nat: n}), best);
    await sleep(400);
  }
  if (o.longo) {
    await pg.evaluate(() => {
      const d = window.__dbg,
        n = d.nations.filter((x) => x && x.id && x.secs.length).sort((a, b) => b.name.length - a.name.length)[0];
      d.send({t: 'pick', nat: n.id});
    });
    await sleep(500);
  }
  await pg.evaluate(() => window.__dbg.send({t: 'start'}));
  if (o.sandbox) await pg.waitForFunction(() => window.__dbg.phase === 'play', null, {timeout: 30000});
  else {
    await sleep(700);
    await pg.evaluate(() => window.__dbg.send({t: 'skip'}));
    await pg.waitForFunction(() => window.__dbg.phase === 'play' && window.__dbg.humanNat > 0, null, {timeout: 30000});
  }
  if (o.eco !== false) await pg.waitForFunction(() => document.querySelector('#heco')?.offsetWidth > 0, null, {timeout: 15000}).catch(() => {}); // a barra de recursos só existe depois do 1º pacote de economia (~1,5 s, mais com o PC ocupado)
  await sleep(1500);
  await pg.evaluate(() => document.querySelector('#askov [data-sim]')?.click()); // país sorteado que começa vassalo: fecha o aviso
  if (o.sandbox) {
    const nat = await pg.evaluate(() => window.__dbg.regions.find((r) => r.nat > 0 && r.coastal && r.armies > 0).nat);
    await pg.evaluate((nat) => {
      const s = window.__dbg.send;
      s({t: 'sb', k: 'god', v: 0});
      s({t: 'sb', k: 'def', v: 0});
      s({t: 'sb', k: 'ctl', nat});
      s({t: 'sb', k: 'gold', nat, n: 9999999});
    }, nat);
    await pg.waitForFunction((n) => window.__dbg.humanNat === n, nat, {timeout: 10000}).catch(() => {});
    await sleep(800);
  }
  return {pg, errs};
}
const focus = (pg, id, k = 6) =>
  pg.evaluate(
    ([id, k]) => {
      const d = window.__dbg,
        r = d.regions[id],
        c = d.cam;
      c.k = k;
      c.x = innerWidth / 2 - r.cx * k;
      c.y = innerHeight / 2 - r.cy * k;
    },
    [id, k],
  );

/* ---------- fila de ordens, avisos no mapa, notificação de ataque e perfil ---------- */
async function ordens() {
  const G = 'ordens',
    ctx = await br.newContext({viewport: {width: 1366, height: 768}});
  try {
    await ctx.addInitScript(() => {
      window.__notas = [];
      window.Notification = class {
        static permission = 'granted';
        static requestPermission = async () => 'granted';
        constructor(t, o) {
          window.__notas.push(t + ' | ' + o.body);
        }
      };
    });
    const {pg, errs} = await boot(ctx, {sandbox: true});
    // origem e dois destinos em linha, todos do meu país
    const l = await pg.evaluate(() => {
      const d = window.__dbg,
        R = d.regions;
      for (const a of R.filter((r) => r.nat === d.humanNat))
        for (const b of a.adj.map((i) => R[i])) if (b.nat === a.nat) for (const c of b.adj.map((i) => R[i])) if (c.nat === a.nat && c !== a) return [a.id, b.id, c.id];
      return null;
    });
    const clica = async (id) => {
      await focus(pg, id, 14);
      await sleep(350);
      await pg.mouse.click(683, 384);
      await sleep(350);
    };
    await pg.keyboard.press('o');
    t(G, 'tecla O abre a fila', await pg.isVisible('#ordbar'));
    if (l) {
      for (const id of l) await clica(id);
      t(G, 'mostra o caminho escolhido', (await pg.textContent('#ordbar')).includes('→'), await pg.textContent('#ordbar'));
      await pg.click('#ordok');
      t(G, 'enviar fecha a barra', !(await pg.isVisible('#ordbar')));
    }
    await pg.keyboard.press('z');
    await clica(l ? l[0] : 0);
    t(G, 'tecla Z oferece os 4 avisos', (await pg.$$('#ordbar [id^=marca]')).length === 4);
    await pg.click('#marca0');
    await pg.waitForSelector('.marca', {timeout: 5000}).catch(() => {});
    t(G, 'o aviso aparece no mapa', ((await pg.textContent('#marcas')) || '').includes('Ataque aqui'));
    // os mesmos modos pelos botões: Fila (barra de envio, com o setor já como origem) e Avisar no mapa (chat)
    if (l) {
      await pg.evaluate((id) => {
        const d = window.__dbg;
        d.selReg = d.inspectReg = d.regions[id];
      }, l[0]);
      await sleep(400);
      await pg.click('#bfila');
      t(G, 'botão Fila começa no setor selecionado', (await pg.textContent('#ordbar')).includes('destinos'), await pg.textContent('#ordbar'));
      await pg.click('#ordfechar');
    }
    await pg.click('#bchat');
    await pg.click('#bmarca');
    t(G, 'botão Avisar no mapa abre o aviso', await pg.isVisible('#ordbar'));
    await pg.click('#ordfechar');
    // notificação: desligada por padrão; ligada em ⚙, só avisa com a aba escondida
    const n = await pg.evaluate(async () => {
      const {notifica} = await import('./conforto.js'),
        desligada = notifica('a', 'b');
      document.querySelector('[data-conf=avisa]').click();
      await new Promise((r) => setTimeout(r, 100));
      const visivel = notifica('a', 'b');
      Object.defineProperty(document, 'hidden', {configurable: true, get: () => true});
      return {desligada, visivel, escondida: notifica('a', 'b'), notas: window.__notas.length};
    });
    t(G, 'notifica só se ligada e com a aba escondida', !n.desligada && !n.visivel && n.escondida && n.notas === 1, JSON.stringify(n));
    t(G, 'sem erros', !errs.length, errs.join(' | '));
    const pm = await ctx.newPage();
    await pm.goto(srv.url);
    await pm.evaluate(() =>
      localStorage.setItem('war_perfil', JSON.stringify({jogos: 2, vitorias: 1, maior: 0.41, maiorPais: 'Brasil', conq: 12, baixas: 105, paises: {Brasil: 2}, feitas: []})),
    );
    await pm.click('#showperfil');
    const box = await pm.textContent('#perfilbox');
    t(G, 'perfil mostra as estatísticas', box.includes('41.0% do mundo') && box.includes('Brasil') && box.includes('50%'), box);
    await pm.click('#closeperfil');
    t(G, 'perfil fecha', !(await pm.isVisible('#perfilov')));
  } finally {
    await ctx.close();
  }
}

/* ---------- inglês e espanhol ---------- */
async function idiomas() {
  const G = 'idiomas';
  for (const [loc, criar, jogar] of [
    ['en-US', 'Create room', 'Language'],
    ['es-ES', 'Crear sala', 'Idioma'],
  ]) {
    const ctx = await br.newContext({viewport: {width: 1366, height: 768}, locale: loc});
    try {
      const pg = await ctx.newPage(),
        errs = [];
      pageErrors(pg, errs);
      await pg.goto(srv.url);
      await pg.waitForFunction((x) => document.querySelector('#create')?.textContent.includes(x), criar, {timeout: 20000}).catch(() => {});
      t(G, loc + ': menu traduzido', (await pg.textContent('#create')).includes(criar), await pg.textContent('#create'));
      // sobras em português no menu
      const sobra = await pg.evaluate(() =>
        [...document.querySelectorAll('#menuov *')]
          .flatMap((e) => (e.getClientRects().length && !e.closest('[data-noi18n]') ? [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue.trim()) : []))
          .filter((s) => /ção|ções|ã|õ|\b(você|sala|partida|jogar|não)\b/i.test(s) && (document.documentElement.lang === 'en' || /ção|ções|ã|õ|você|não|jogar/i.test(s))),
      );
      t(G, loc + ': menu sem sobras em português', !sobra.length, JSON.stringify(sobra.slice(0, 12)));
      await pg.screenshot({path: OUT + 'idioma-' + loc + '.png'});
      await pg.fill('#pname', 'Teste');
      await pg.evaluate(() => document.querySelector('#create').click());
      await pg.waitForFunction(() => window.__dbg && ['lobby', 'select', 'room'].includes(window.__dbg.phase), null, {timeout: 60000});
      await sleep(700);
      await pg.evaluate(() => window.__dbg.send({t: 'start'}));
      await sleep(700);
      await pg.evaluate(() => window.__dbg.send({t: 'skip'}));
      await pg.waitForFunction(() => window.__dbg.phase === 'play', null, {timeout: 30000});
      await sleep(2000);
      await pg.screenshot({path: OUT + 'idioma-jogo-' + loc + '.png'});
      await pg.evaluate(() => document.querySelector('#bgear').click());
      t(G, loc + ': engrenagem traduzida', ((await pg.textContent('#gearbox')) || '').includes(jogar));
      // trocar para português pela engrenagem volta tudo ao original
      await pg.evaluate(() => document.querySelector('#langsel [data-lang=pt]').click());
      await pg.waitForFunction(() => document.documentElement.lang === 'pt-BR', null, {timeout: 20000}).catch(() => {});
      t(G, loc + ': volta para português', (await pg.evaluate(() => localStorage.getItem('war_lang') + ' ' + document.documentElement.lang)) === 'pt pt-BR');
      t(G, loc + ': sem erros', !errs.length, errs.join(' | '));
    } finally {
      await ctx.close();
    }
  }
}

// preset da sala: salvar, recarregar a página e aplicar tudo com um clique
async function preset() {
  const ctx = await br.newContext({viewport: {width: 1280, height: 720}}),
    pg = await ctx.newPage(),
    errs = [];
  pageErrors(pg, errs);
  await pg.goto(srv.url);
  await pg.waitForSelector('#create', {timeout: 15000});
  const estado = () =>
    pg.evaluate(() => [
      document.querySelector('#scSel').value,
      document.querySelector('#roomName').value,
      document.querySelector('#goal').value,
      ...[...document.querySelectorAll('#mcreate .seg[id]')].map((s) => JSON.stringify({...s.querySelector('.on').dataset})),
    ]);
  const inicio = await estado();
  t('preset', 'sem preset não mostra o botão de usar', !(await pg.isVisible('#presetUsar')));
  await pg.selectOption('#scSel', {index: 1}, {force: true});
  await pg.evaluate(() => {
    for (const s of ['#fogSeg [data-f="1"]', '#velSeg [data-v="2"]', '#ecoSeg [data-f="0"]', '#hbSeg [data-f="0"]']) document.querySelector(s).click();
    const g = document.querySelector('#goal');
    g.value = 55;
    g.dispatchEvent(new Event('input'));
    document.querySelector('#roomName').value = 'Sexta';
  });
  const meu = await estado();
  await pg.click('#presetSalvar');
  await pg.reload();
  await pg.waitForSelector('#presetUsar:not([hidden])', {timeout: 15000});
  t('preset', 'menu reabre no padrão', JSON.stringify(await estado()) === JSON.stringify(inicio));
  await pg.click('#presetUsar');
  t('preset', 'um clique volta todas as opções', JSON.stringify(await estado()) === JSON.stringify(meu), JSON.stringify([meu, await estado()]));
  t('preset', 'sem erros', !errs.length, errs.join(' | '));
  await ctx.close();
}

/* ---------- 1) layout: nada se sobrepõe, sem rolagem lateral, sem erros ---------- */
async function layout() {
  let vez = 0;
  const sizes = [
      [1440, 860, 0],
      [1280, 720, 0],
      [1100, 640, 0],
      [936, 428, 1],
      [412, 860, 1],
    ],
    PAIRS = [
      ['bbar', 'sendp'],
      ['bbar', 'tools'],
      ['sendp', 'tools'],
      ['bbar', 'mvbar'],
      ['sendp', 'mvbar'],
      ['fleet', 'bbar'],
      ['fleet', 'sendp'],
      ['fleet', 'tools'],
      ['fleet', 'mini'],
      ['mini', 'bbar'],
      ['mini', 'tools'],
      ['hud', 'secinfo'],
      ['ntf', 'bbar'],
      ['ntf', 'sendp'],
      ['ntf', 'tools'],
      ['ntf', 'mvbar'],
      ['ntf', 'fleet'],
      ['ntf', 'mini'],
      ['ntf', 'hud'],
      ['ntf', 'secinfo'],
      ['side', 'bbar'],
      ['side', 'ntf'],
      ['tools', 'vmodes'],
      ['fleet', 'secinfo'],
    ];
  for (const th of ['', 'light', 'tt-atlas'])
    for (const eco of [true, false])
      for (const [w, h, m] of sizes) {
        if (th && (!eco || w === 1280 || w === 1100)) continue; // temas: só 3 tamanhos, com economia
        if (vez++ % NP !== PT - 1) continue;
        const ctx = await br.newContext({viewport: {width: w, height: h}, hasTouch: !!m, isMobile: !!m}),
          tag = `layout ${th || 'escuro'} eco=${+eco} ${w}x${h}`;
        try {
          const {pg, errs} = await boot(ctx, {sc: 'ww2', eco});
          if (th) await pg.evaluate((th) => document.body.classList.add(th), th);
          // seleciona um setor nosso para mostrar painel do setor e barra de construção
          await pg.evaluate(() => {
            const d = window.__dbg,
              r = d.regions.find((r) => r.nat === d.humanNat && r.coastal) || d.regions.find((r) => r.nat === d.humanNat),
              c = d.cam;
            c.k = 5;
            c.x = innerWidth / 2 - r.cx * 5;
            c.y = innerHeight / 3 - r.cy * 5;
          });
          await sleep(500);
          const pt = await pg.evaluate(() => {
            const d = window.__dbg,
              r = d.regions.find((r) => r.nat === d.humanNat && r.coastal) || d.regions.find((r) => r.nat === d.humanNat),
              c = d.cam;
            return [r.cx * c.k + c.x, r.cy * c.k + c.y];
          });
          m ? await pg.touchscreen.tap(pt[0], pt[1]) : await pg.mouse.click(pt[0], pt[1]);
          await sleep(1000);
          const r = await pg.evaluate((P) => {
            const box = (i) => {
              const e = document.getElementById(i);
              if (!e) return null;
              const s = getComputedStyle(e);
              if (s.display === 'none' || s.visibility === 'hidden' || !e.offsetWidth) return null;
              const b = e.getBoundingClientRect();
              return [b.left, b.top, b.right, b.bottom];
            };
            const ov = [];
            for (const [a, b] of P) {
              const A = box(a),
                B = box(b);
              if (!A || !B) continue;
              const ww = Math.min(A[2], B[2]) - Math.max(A[0], B[0]),
                hh = Math.min(A[3], B[3]) - Math.max(A[1], B[1]);
              if (ww > 4 && hh > 4) ov.push(`${a}×${b}`);
            }
            const off = ['bbar', 'sendp', 'tools'].filter((i) => {
              const A = box(i);
              return A && (A[2] > innerWidth + 2 || A[0] < -2 || A[3] > innerHeight + 2);
            });
            // nenhum texto visível da interface abaixo de 12px
            const mini = new Set(),
              tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            while (tw.nextNode()) {
              const e = tw.currentNode.parentElement;
              if (!tw.currentNode.nodeValue.trim() || /^(SCRIPT|STYLE)$/.test(e.tagName) || !e.offsetWidth) continue;
              const px = parseFloat(getComputedStyle(e).fontSize);
              // 0 = botão que virou só ícone (o nome continua para o leitor de tela)
              if (px > 0 && px < 12) mini.add((e.closest('[id]') || e).id + ':' + tw.currentNode.nodeValue.trim().slice(0, 15));
            }
            const custo = [...document.querySelectorAll('#bbuild div')].some((e) => /Custo por tropa/.test(e.textContent) && e.offsetWidth);
            return {mini: [...mini], custo, ov, off, scroll: document.documentElement.scrollWidth > innerWidth + 1};
          }, PAIRS);
          t('layout', `${tag} sem sobreposição`, !r.ov.length, r.ov.join(','));
          t('layout', `${tag} letras de 12px ou mais`, !r.mini.length, r.mini.slice(0, 5).join(','));
          if (eco && !m) t('layout', `${tag} mostra o custo por tropa`, r.custo);
          t('layout', `${tag} cabe na tela`, !r.off.length && !r.scroll, r.off.join(','));
          t('layout', `${tag} sem erros JS`, !errs.length, errs[0]);
          if (r.ov.length || r.off.length) await pg.screenshot({path: `${OUT}FALHA-${tag.replace(/[ =×]/g, '_')}.png`});
        } catch (e) {
          t('layout', tag, false, e.message.slice(0, 100));
        }
        await ctx.close();
      }
}

/* ---------- textos: nenhum texto da interface por cima de outro, coberto por outro painel ou cortado ---------- */
// roda dentro da página: olha cada pedaço de texto visível (já recortado pelos painéis que rolam)
const achaTextos = (sel) => {
  const L = [],
    ruim = new Set(),
    tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT),
    raiz = (e) => {
      let r = e;
      for (let x = e; x && x !== document.body; x = x.parentElement) if (x.id) r = x;
      return r.id || r.className || r.tagName;
    },
    preso = (e) => {
      for (let x = e; x; x = x.parentElement) if (getComputedStyle(x).position === 'sticky') return x; // rodapé fixo da janela: o resto rola por trás dele
      return null;
    },
    dono = (e) => (e.closest('[id]') || e).id || e.className || e.tagName;
  while (tw.nextNode()) {
    const n = tw.currentNode,
      tx = n.nodeValue.trim(),
      e = n.parentElement;
    if (!tx || /^(SCRIPT|STYLE|OPTION|SELECT|TITLE|TEXTAREA)$/.test(e.tagName) || e.closest('svg') || (sel && !e.closest(sel))) continue;
    const st = getComputedStyle(e);
    if (st.visibility === 'hidden' || !parseFloat(st.fontSize) || !e.checkVisibility({opacityProperty: true})) continue;
    const g = document.createRange();
    g.selectNodeContents(n);
    let corte = '';
    const nome = `${dono(e)}"${tx.slice(0, 22)}"`;
    for (const q of g.getClientRects()) {
      let [x0, y0, x1, y1] = [q.left, q.top, q.right, q.bottom];
      if (x1 - x0 < 2) continue;
      const folga = (y1 - y0) * 0.18; // a caixa da letra é maior que a letra
      y0 += folga;
      y1 -= folga;
      let fora = false;
      for (let a = e; a && a !== document.documentElement; a = a.parentElement) {
        const s = getComputedStyle(a);
        if (s.overflowX === 'visible' && s.overflowY === 'visible') {
          if (s.position === 'fixed') break;
          continue;
        }
        const b = a.getBoundingClientRect(),
          rolaX = /auto|scroll/.test(s.overflowX),
          rolaY = /auto|scroll/.test(s.overflowY);
        if (x0 >= b.right - 1 || x1 <= b.left + 1 || y0 >= b.bottom - 1 || y1 <= b.top + 1) fora = true;
        if (!fora && !rolaX && s.textOverflow !== 'ellipsis' && (x1 > b.right + 3 || x0 < b.left - 3)) corte = 'cortado na lateral';
        if (!fora && !rolaY && (y1 > b.bottom + 3 || y0 < b.top - 3)) corte = 'cortado na altura';
        x0 = Math.max(x0, b.left);
        x1 = Math.min(x1, b.right);
        y0 = Math.max(y0, b.top);
        y1 = Math.min(y1, b.bottom);
        if (s.position === 'fixed') break;
      }
      if (fora || x1 - x0 < 2 || y1 - y0 < 2) continue;
      if (x1 > innerWidth + 2 || x0 < -2 || y1 > innerHeight + 2 || y0 < -2) corte = 'fora da tela';
      // texto que sai do próprio botão
      const bt = e.closest('button');
      if (bt) {
        const b = bt.getBoundingClientRect();
        if (x1 > b.right + 1 || x0 < b.left - 1 || y1 > b.bottom + 1 || y0 < b.top - 1) corte = 'sai do botão';
      }
      L.push({e, r: raiz(e), nome, b: [x0, y0, x1, y1], p: preso(e)});
      // coberto por outro painel
      for (const f of [0.1, 0.5, 0.9]) {
        const p = document.elementFromPoint(x0 + (x1 - x0) * f, (y0 + y1) / 2);
        if (p && p !== e && !e.contains(p) && !p.contains(e) && raiz(p) !== raiz(e) && !(p.closest('#bpop') && e.closest('#sendp,#mvbar,#ntf')))
          ruim.add(`${nome} coberto por ${dono(p)}`);
      }
    }
    if (corte) ruim.add(nome + ' ' + corte);
  }
  for (let i = 0; i < L.length; i++)
    for (let j = i + 1; j < L.length; j++) {
      const a = L[i],
        b = L[j];
      if (a.e === b.e || a.p !== b.p) continue;
      if ([a.e, b.e].some((x) => x.closest('#bpop')) && [a.e, b.e].some((x) => x.closest('#sendp,#mvbar,#ntf'))) continue;
      if (Math.min(a.b[2], b.b[2]) - Math.max(a.b[0], b.b[0]) > 2 && Math.min(a.b[3], b.b[3]) - Math.max(a.b[1], b.b[1]) > 2) ruim.add(`${a.nome} sobre ${b.nome}`);
    }
  // no computador as propostas ficam do lado direito
  const pp = document.getElementById('props');
  if (!sel && pp?.offsetWidth && innerWidth > 760 && innerHeight > 520 && pp.getBoundingClientRect().left < innerWidth / 3) ruim.add('propostas do lado esquerdo');
  // painéis inteiros um por cima do outro
  if (!sel) {
    const P = ['hud', 'evbar', 'secinfo', 'props', 'toasts', 'side', 'tools', 'vmodes', 'mini', 'sendp', 'mvbar', 'bbar', 'bpop', 'ntf', 'fleet', 'bfab', 'chatbox']
      .map((i) => document.getElementById(i))
      .filter((e) => e && e.offsetWidth && e.offsetHeight && getComputedStyle(e).visibility !== 'hidden' && e.checkVisibility({opacityProperty: true}))
      .map((e) => [e.id, e.id === 'side' ? document.getElementById('rank').getBoundingClientRect() : e.getBoundingClientRect(), e]);
    for (const [a, A, ea] of P)
      for (const [b, B, eb] of P)
        if (
          a < b &&
          !ea.contains(eb) &&
          !eb.contains(ea) &&
          !(a === 'hud' && b === 'vmodes') &&
          !(a === 'bpop' && /^(sendp|mvbar|ntf)$/.test(b)) &&
          Math.min(A.right, B.right) - Math.max(A.left, B.left) > 3 &&
          Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 3
        )
          ruim.add(`painel ${a} sobre ${b}`);
  }
  return [...ruim];
};
async function textos() {
  const sizes = [
    [1920, 1080],
    [1600, 900],
    [1366, 768],
    [1280, 720],
    [1100, 640],
    [1000, 700],
    [936, 428, 1],
    [740, 360, 1],
    [412, 860, 1],
    [360, 740, 1],
  ];
  const um = async ([w, h, m]) => {
    const ctx = await br.newContext({viewport: {width: w, height: h}, hasTouch: !!m, isMobile: !!m}),
      G = `textos ${w}x${h}`;
    try {
      const {pg, errs} = await boot(ctx, {eco: true, longo: true}),
        ve = async (nome, sel) => {
          const r = await pg.evaluate(achaTextos, sel);
          t(G, nome, !r.length, '\n      ' + r.slice(0, 30).join('\n      '));
          if (r.length || process.env.FOTO) await pg.screenshot({path: `${OUT}${r.length ? 'FALHA-' : ''}textos_${w}x${h}_${nome.replace(/ /g, '-')}.png`});
        };
      await pg.evaluate(() => document.body.classList.add('rotok')); // celular em pé: 'Jogar assim mesmo'
      await ve('sem setor');
      await pg.evaluate(() => {
        const d = window.__dbg;
        d.selReg = d.inspectReg = d.regions[d.nations[d.humanNat].secs[0].id];
      });
      await focus(pg, await pg.evaluate(() => window.__dbg.nations[window.__dbg.humanNat].secs[0].id), 6);
      await sleep(1200);
      await ve('setor meu');
      // faixa de evento e propostas abertas ao mesmo tempo
      await pg.addStyleTag({content: '#evbar.tst{display:flex!important}#props.tst{display:flex!important}'});
      await pg.evaluate(() => {
        const e = document.querySelector('#evbar'),
          p = document.querySelector('#props');
        e.querySelector('.evtx').innerHTML = '<b>Inverno rigoroso</b> · −25% de tropas · Europa e Ásia · <b>1:39</b> restantes';
        p.innerHTML =
          '<div class="ph">PROPOSTAS (1)</div><div class="pi"><div class="pn"><i style="background:#f0f"></i><span>São Vicente e Granadinas propõe um tratado de não agressão (30 min)</span><span class="pt">21s</span></div><div class="pb"><button>Aceitar</button><button class="alt">Recusar</button></div></div>';
        e.classList.add('tst');
        p.classList.add('tst');
      });
      await sleep(1000);
      await ve('evento e proposta');
      await pg.evaluate(() => document.querySelectorAll('.tst').forEach((e) => e.classList.remove('tst')));
      for (const c of ['inf', 'atk', 'rec']) {
        const tem = await pg.evaluate((c) => {
          const b = document.querySelector(`#bbuild [data-cat="${c}"]`);
          if (!b?.offsetWidth) return false;
          b.click();
          return true;
        }, c);
        if (!tem) continue;
        await sleep(600);
        await ve('categoria ' + c);
        await pg.evaluate((c) => document.querySelector(`#bbuild [data-cat="${c}"].on`)?.click(), c);
      }
      // setor de outro país
      await pg.evaluate(() => {
        const d = window.__dbg;
        d.selReg = null;
        d.inspectReg = d.regions.find((r) => r.nat > 0 && r.nat !== d.humanNat);
      });
      await sleep(900);
      await ve('setor alheio');
      // janelas: só o texto de dentro delas
      for (const [nome, abre, sel] of [
        ['pesquisa', '#bres', '#resov'],
        ['diplomacia', '#bdip2', '#dipov'],
        ['economia', '#ecobtn', '.card'],
        ['modos', '#vmtog', '#vmodes'],
      ]) {
        const abriu = await pg.evaluate((q) => {
          const b = document.querySelector(q);
          if (!b?.offsetWidth) return false;
          b.click();
          return true;
        }, abre);
        if (!abriu) continue;
        await sleep(500);
        await ve(nome, sel);
        await pg.evaluate(
          ([q, sel]) => (sel === '#vmodes' || sel === '.card' ? document.querySelector(q).click() : (document.querySelector(sel).style.display = 'none')),
          [abre, sel],
        );
        await sleep(200);
      }
      t(G, 'sem erros JS', !errs.length, errs[0]);
    } catch (e) {
      t(G, 'fluxo', false, e.message.slice(0, 160));
    }
    await ctx.close();
  };
  // de três em três: rápido sem afogar o computador
  const fila = sizes.filter((_, i) => i % NP === PT - 1);
  await Promise.all(
    [0, 1, 2].map(async () => {
      while (fila.length) await um(fila.shift());
    }),
  );
}

/* ---------- barras: Modos não cobre nada, construir fica numa linha, Sair sempre na tela (país de nome comprido) ---------- */
async function barra() {
  const um = async (w, h) => {
    const G = `barra ${w}x${h}`,
      ctx = await br.newContext({viewport: {width: w, height: h}});
    try {
      const {pg, errs} = await boot(ctx, {eco: true, longo: true});
      await pg.evaluate(() => {
        const d = window.__dbg,
          q = d.nations[d.humanNat].secs[0];
        Object.assign(d.cam, {k: 6, x: innerWidth / 2 - q.cx * 6, y: innerHeight / 2 - q.cy * 6});
      });
      await sleep(400);
      // a cada quadro, desde o clique: o card não pode nem piscar por cima do minimapa
      await pg.evaluate(() => {
        window.__pisca = 0;
        window.__viu = 0;
        const f = () => {
          const a = document.querySelector('#secinfo'),
            b = document.querySelector('#mini');
          if (a.offsetHeight > 0 && b.offsetHeight > 0) {
            const x = a.getBoundingClientRect(),
              y = b.getBoundingClientRect();
            window.__viu++;
            if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) window.__pisca++;
          }
          requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
      });
      await pg.mouse.click(w / 2, h / 2);
      await pg.waitForFunction(() => document.querySelector('#rcsel')?.offsetWidth > 0, null, {timeout: 8000});
      await sleep(500);
      const pis = await pg.evaluate(() => [window.__pisca, window.__viu]);
      t(G, 'cartão do setor não pisca sobre o minimapa', pis[0] === 0 && pis[1] > 0, JSON.stringify(pis));
      const r = await pg.evaluate(() => {
        const g = (e) => e.getBoundingClientRect(),
          q = (s) => document.querySelector(s),
          cruza = (a, b) => {
            if (!q(a)?.offsetWidth || !q(b)?.offsetWidth) return false;
            const x = g(q(a)),
              y = g(q(b));
            return Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1;
          },
          meios = [...document.querySelectorAll('#bbar button,#bbar select')].filter((e) => e.offsetWidth).map((e) => (g(e).top + g(e).bottom) / 2);
        return {
          art: document.body.classList.contains('art'),
          cobre: ['#ecobtn', '#heco', '#pausebtn', '#menu'].filter((s) => cruza('#vmodes', s)),
          caixa: !q('#vmodes').offsetWidth || g(q('#vmodes')).height <= g(q('#vmtog')).height + 2,
          linha: Math.max(...meios) - Math.min(...meios),
          sair: g(q('#menu')).right <= g(q('#hud')).right + 1,
          envio: [...document.querySelectorAll('#pcts button')].every((e) => g(e).right <= g(q('#sendp')).right + 1),
          mini: cruza('#secinfo', '#mini'),
        };
      });
      t(G, 'Modos não cobre outros botões', !r.cobre.length, r.cobre.join(','));
      t(G, 'Modos sem caixa vazia', r.caixa);
      if (r.art) t(G, 'barra de construir numa linha', r.linha < 4, String(r.linha));
      t(G, 'Sair dentro da barra de cima', r.sair);
      t(G, 'botões de % dentro do painel', r.envio);
      t(G, 'cartão do setor não cobre o minimapa', !r.mini);
      t(G, 'sem erros JS', !errs.length, errs[0]);
      if (r.cobre.length || !r.caixa || !r.sair || r.mini) await pg.screenshot({path: `${OUT}FALHA-barra_${w}x${h}.png`});
    } catch (e) {
      t(G, 'fluxo', false, e.message.slice(0, 100));
    }
    await ctx.close();
  };
  await Promise.all([um(1000, 700), um(1100, 640), um(1280, 720), um(1440, 860)]);
}

/* ---------- celular: janelas fecham, alvos de 44px, nada por cima de Sair/propostas ---------- */
async function celular() {
  const um = async (w, h) => {
    const G = `celular ${w}x${h}`,
      deitado = w > h,
      ctx = await br.newContext({viewport: {width: w, height: h}, hasTouch: true, isMobile: true});
    try {
      await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => document.body.classList.add('rotok')));
      const {pg, errs} = await boot(ctx, {eco: true});
      for (const [ov, abre, fecha] of [
        ['resov', '#bres', '#resclose'],
        ['dipov', '#bdip', '#dipclose'],
        ['plov', '#bplay', '#plclose'],
      ]) {
        await pg.evaluate((s) => document.querySelector(s).click(), abre);
        await sleep(400);
        const cabe = await pg.evaluate(
          ([o, f]) =>
            [document.querySelector('#' + o + ' h2'), document.querySelector(f)].every(
              (e) => e.getBoundingClientRect().top >= 0 && e.getBoundingClientRect().bottom <= innerHeight,
            ),
          [ov, fecha],
        );
        t(G, `${ov}: título e Fechar visíveis`, cabe);
        await pg.tap(fecha, {timeout: 3000}).catch(() => {});
        t(G, `${ov}: Fechar funciona no toque`, await pg.evaluate((o) => getComputedStyle(document.getElementById(o)).display === 'none', ov));
      }
      await pg.evaluate(() => {
        const d = window.__dbg,
          o = d.nations.find((n) => n && n.id && n.id !== d.humanNat && n.secs.length);
        d.handle({t: 'prop', from: o.id});
      });
      await sleep(600);
      const r = await pg.evaluate(() => {
        const b = (i) => document.getElementById(i).getBoundingClientRect(),
          cruza = (x, y) => Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1,
          tl = ['bchat', 'bzout', 'bzin', 'bgear', 'sidebtn'].map(b);
        return {
          alvo: tl.every((x) => x.width >= 43.5 && x.height >= 43.5),
          livre: !tl.some((x) => cruza(x, b('menu')) || cruza(x, b('props'))),
          sair: b('menu').right <= innerWidth && b('menu').width > 0,
          hud: !cruza(b('hnat'), b('htime')) && !cruza(b('heco'), b('htime')),
          dica: /Mover/.test(document.getElementById('arthint').textContent),
        };
      });
      t(G, 'ferramentas com 44px', r.alvo);
      t(G, 'ferramentas não cobrem Sair nem propostas', r.livre);
      t(G, 'Sair dentro da tela', r.sair);
      t(G, 'bandeira e recursos não cobrem o tempo', r.hud);
      t(G, 'dica fala do botão Mover', r.dica);
      if (!deitado) {
        await pg.tap('#bgear');
        t(G, 'abas das configurações com nome', await pg.evaluate(() => [...document.querySelectorAll('#gtabs .gtb span')].every((e) => e.offsetWidth > 0)));
      }
      t(G, 'sem erros JS', !errs.length, errs[0]);
    } catch (e) {
      t(G, 'fluxo', false, e.message.slice(0, 100));
    }
    await ctx.close();
  };
  await Promise.all([um(844, 390), um(667, 375), um(390, 844), um(360, 640)]);
}

/* ---------- celular: botão Construir (segurar, arrastar até a categoria e a construção, soltar) ---------- */
// card "por que cresce": ouro, tropas, recursos, painel do setor e número no mapa, nos dois modos e nos temas
async function motivos() {
  for (const [eco, tema] of [
    [true, ''],
    [false, 'light'],
  ]) {
    const G = `motivos ${eco ? 'eco' : 'simples'}${tema}`,
      ctx = await br.newContext({viewport: {width: 1400, height: 860}});
    try {
      const {pg, errs} = await boot(ctx, {eco}),
        txt = () => pg.evaluate(() => (document.querySelector('#motcard').style.display === 'block' ? document.querySelector('#motcard').innerText : '')),
        em = async (s) => {
          const p = await pg.evaluate((s) => {
            const b = document.querySelector(s).getBoundingClientRect();
            return [b.left + b.width / 2, b.top + b.height / 2];
          }, s);
          await pg.mouse.move(p[0], p[1]);
          await sleep(700);
          return txt();
        },
        print = (n) => pg.screenshot({path: OUT + `motivos-${eco ? 'eco' : 'simples'}-${n}.png`});
      if (tema) await pg.evaluate((c) => document.body.classList.add(c), tema);
      const id = await pg.evaluate(() => {
        const d = window.__dbg,
          r = d.regions.filter((r) => r.nat === d.humanNat).sort((a, b) => b.cells.length - a.cells.length)[0];
        d.selReg = d.inspectReg = r;
        return r.id;
      });
      await focus(pg, id, await pg.evaluate((id) => Math.max(9, 9 / (0.32 * Math.sqrt(window.__dbg.regions[id].cells.length))), id)); // país minúsculo: aproxima até o número aparecer
      await sleep(300);
      const ouro = await em('#hinc');
      await print('ouro');
      t(G, 'card do ouro', /^Ouro/.test(ouro) && /setor/.test(ouro), ouro);
      const iguais = await pg.evaluate(() => {
        const n = (s) => parseFloat(s.replace(',', '.').replace(/[^\d.]/g, ''));
        return Math.abs(n(document.querySelector('#motcard .mh2 b').textContent) - n(document.querySelector('#hinc').textContent)) < 0.35;
      });
      t(G, 'ouro do card = ouro da barra', iguais);
      t(
        G,
        'card não cobre a barra',
        await pg.evaluate(() => document.querySelector('#motcard').getBoundingClientRect().bottom <= document.querySelector('#bbar').getBoundingClientRect().top),
      );
      const tp = await em('#htroops');
      t(G, 'card das tropas do país', /^Tropas/.test(tp) && /Crescendo em/.test(tp), tp);
      if (eco)
        for (const [k, n] of Object.entries({food: 'Alimentos', iron: 'Ferro', coal: 'Carvão', oil: 'Petróleo', wood: 'Madeira'})) {
          const x = await em(`#heco [data-mot="${k}"]`);
          if (k === 'food') await print('comida');
          t(G, 'card de ' + n, x.startsWith(n) && /Estoque/.test(x), x);
        }
      if (eco) {
        await em('#heco [data-mot="food"]');
        const x = await pg.evaluate(() => {
          const l = [
            ['cons', -1.4, 1],
            ['longe', -0.01, 1],
          ];
          window.__dbg.handle({t: 'mot', r: -1, ev: '', g: {t: 1, l: []}, a: {t: 0, l: [], secs: 1}, e: {food: {t: 6, l, have: 900}}});
          return document.querySelector('#motcard').innerText;
        });
        await print('longe');
        t(G, 'card de Alimentos explica tropas longe de transporte', /Tropas longe de transporte/.test(x) && /40\+ tropas/.test(x) && /\+30%/.test(x) && /\+15%/.test(x), x);
      }
      // número no mapa: só depois de um instante, e some ao sair
      const c = await pg.evaluate((id) => {
        const d = window.__dbg,
          r = d.regions[id];
        return [d.cam.x + r.cx * d.cam.k, d.cam.y + r.cy * d.cam.k];
      }, id);
      await pg.mouse.move(c[0] + 1, c[1] + 1);
      await sleep(120);
      t(G, 'mapa: espera um pouco antes de abrir', !(await txt()));
      await sleep(900);
      const mp = await txt();
      await print('mapa');
      t(G, 'mapa: card das tropas do setor', /tropas/.test(mp) && /(Cresce sozinho até|limite)/.test(mp), mp);
      await pg.mouse.move(c[0] + 70, c[1] + 50);
      await sleep(80);
      t(G, 'mapa: some ao sair do número', !(await txt()));
      // painel do setor
      await pg.mouse.click(c[0], c[1]);
      await sleep(900);
      const tem = await pg.evaluate(() => !!document.querySelector('[data-mot="s-ouro"]')?.offsetWidth);
      t(G, 'painel do setor tem o bloco Ouro', tem);
      if (tem) {
        const so = await em('[data-mot="s-ouro"]');
        await print('setor');
        t(G, 'card do ouro do setor', /^Ouro do setor/.test(so), so);
        const st = await em('[data-mot="s-tropas"]');
        t(G, 'card das tropas do setor', /^Tropas/.test(st), st);
        // no limite: o painel e o card avisam
        await pg.evaluate((id) => window.__dbg.handle({t: 'mot', r: id, ev: '', g: {t: 0.4, l: [['tam', 0.4, 1]]}, a: {t: 0, l: [], lim: 22, cheio: 1}, occ: 0}), id);
        t(G, 'card avisa o limite', /limite/.test(await txt()), await txt());
      }
      await pg.mouse.move(700, 300);
      t(G, 'sem erros de JavaScript', !errs.length, errs.join(' | '));
    } catch (e) {
      t(G, 'executou', false, String(e.message).slice(0, 200));
    }
    await ctx.close();
  }
}
async function construir() {
  const um = async (w, h) => {
    const G = `construir ${w}x${h}`,
      ctx = await br.newContext({viewport: {width: w, height: h}, hasTouch: true, isMobile: true});
    try {
      await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => document.body.classList.add('rotok')));
      const {pg, errs} = await boot(ctx, {eco: true, sandbox: true}),
        cdp = await ctx.newCDPSession(pg),
        toque = (type, p) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: p ? [{x: p[0], y: p[1]}] : []}),
        meio = (s) =>
          pg.evaluate((s) => {
            const b = document.querySelector(s).getBoundingClientRect();
            return [b.left + b.width / 2, b.top + b.height / 2];
          }, s),
        anda = async (a, b) => {
          for (let i = 1; i <= 8; i++) await toque('touchMove', [a[0] + ((b[0] - a[0]) * i) / 8, a[1] + ((b[1] - a[1]) * i) / 8]);
        },
        aberto = () => pg.evaluate(() => document.querySelector('#bflayer').classList.contains('on')),
        aviso = () => pg.evaluate(() => document.querySelector('#bfpill').textContent);
      // no sandbox o servidor não manda o ouro e os recursos do país controlado: informa ao navegador (a obra é feita pelo servidor de verdade)
      await pg.evaluate(() => {
        const d = window.__dbg;
        d.handle({t: 'd', gt: 10, g: 9000000, inc: 0});
        d.handle({t: 'eco', f: Array(24).fill(500), r: [], wx: []});
      });
      // conta as ordens de construção que saem para o servidor
      await pg.evaluate(() => {
        window.__ord = [];
        const s = WebSocket.prototype.send;
        WebSocket.prototype.send = function (d) {
          if (typeof d === 'string' && d.includes('"build"')) window.__ord.push(JSON.parse(d));
          return s.call(this, d);
        };
      });
      let fab = await meio('#bfab');
      await toque('touchStart', fab);
      await toque('touchEnd');
      t(G, 'sem setor escolhido, avisa', !(await aberto()) && /setor seu/.test(await aviso()), await aviso());
      // escolhe um setor nosso, sem trilho nem fortaleza
      const id = await pg.evaluate(() => {
        const d = window.__dbg,
          r = d.regions.find((r) => r.nat === d.humanNat && !r.fort && !r.rail && !r.rebel);
        Object.assign(d.cam, {k: 8, x: innerWidth / 2 - r.cx * 8, y: innerHeight * 0.35 - r.cy * 8});
        return r.id;
      });
      for (let k = 0; k < 4; k++) {
        await sleep(500);
        const pt = await pg.evaluate((id) => {
          const {regions, cam: c} = window.__dbg,
            r = regions[id];
          return [r.cx * c.k + c.x, r.cy * c.k + c.y];
        }, id);
        await pg.touchscreen.tap(pt[0], pt[1]);
        await sleep(700);
        if (await pg.evaluate(() => !document.querySelector('#bfab').classList.contains('off'))) break;
      }
      await sleep(400);
      fab = await meio('#bfab');
      const livre = await pg.evaluate(() => {
        const q = (s) => document.querySelector(s),
          a = q('#bfab').getBoundingClientRect(),
          cruza = (e) => {
            if (!e || !e.offsetWidth) return false;
            const b = e.getBoundingClientRect();
            return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
          };
        return {
          cobre: ['#ntf', '#bbar', '#mvbar', '#secinfo', '#mini', '#hud', '#bzin', '#bgear', '#bchat', '#sidebtn'].filter((s) => cruza(q(s))),
          borda: Math.min(a.left, innerWidth - a.right, innerHeight - a.bottom),
        };
      });
      t(G, 'botão não cobre nada', !livre.cobre.length, livre.cobre.join(','));
      t(G, 'botão longe das bordas', livre.borda >= 20, String(livre.borda));
      // todas as categorias e construções dentro da tela, sem se cobrir
      await toque('touchStart', fab);
      const nc = await pg.evaluate(() => document.querySelectorAll('.bfc').length);
      t(G, 'quatro categorias', nc === 4, String(nc));
      let de = fab;
      for (let i = 1; i <= nc; i++) {
        const c = await meio(`.bfc:nth-of-type(${i})`);
        await anda(de, c);
        de = c;
        const r = await pg.evaluate(() => {
          const L = [...document.querySelectorAll('#bflayer button')].map((e) => [e.textContent, e.getBoundingClientRect()]),
            ruim = L.filter(([, b]) => b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight).map((x) => x[0]);
          for (let i = 0; i < L.length; i++)
            for (let j = 0; j < i; j++) {
              const a = L[i][1],
                b = L[j][1];
              const redondos = a.width === a.height && b.width === b.height;
              if (
                redondos
                  ? Math.hypot(a.left - b.left, a.top - b.top) < a.width
                  : Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
              )
                ruim.push(L[i][0] + '×' + L[j][0]);
            }
          const p = document.querySelector('#bfpill').getBoundingClientRect();
          for (const [n, b] of L) if (Math.min(p.right, b.right) > Math.max(p.left, b.left) && Math.min(p.bottom, b.bottom) > Math.max(p.top, b.top)) ruim.push('faixa×' + n);
          const corta = [...document.querySelectorAll('#bflayer .bfi')]
            .filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)
            .map((e) => e.textContent);
          return {n: document.querySelectorAll('.bfi').length, ruim, corta};
        });
        t(G, `categoria ${i}: construções visíveis e separadas`, r.n > 0 && !r.ruim.length, r.n + ' ' + r.ruim.join(','));
        t(G, `categoria ${i}: texto cabe no botão`, !r.corta.length, r.corta.join(','));
        await pg.screenshot({path: `${OUT}construir_${w}_${i}.png`});
      }
      // volta ao botão e solta: cancela
      await anda(de, fab);
      await toque('touchEnd');
      t(G, 'soltar no botão cancela', !(await aberto()) && !(await pg.evaluate(() => window.__ord.length)));
      // solta em cima da categoria (sem construção): cancela
      await toque('touchStart', fab);
      await anda(fab, await meio('.bfc:nth-of-type(2)'));
      await toque('touchEnd');
      t(G, 'soltar na categoria cancela', !(await aberto()) && !(await pg.evaluate(() => window.__ord.length)));
      // toque interrompido pelo sistema: cancela
      await toque('touchStart', fab);
      let c = await meio('.bfc:nth-of-type(2)');
      await anda(fab, c);
      await anda(c, await meio('.bfi[data-k="fort"]'));
      await toque('touchCancel');
      t(G, 'toque interrompido não constrói', !(await aberto()) && !(await pg.evaluate(() => window.__ord.length)));
      // o gesto completo
      await toque('touchStart', fab);
      c = await meio('.bfc:nth-of-type(2)');
      await anda(fab, c);
      const f = await meio('.bfi[data-k="fort"]');
      await anda(c, f);
      await pg.screenshot({path: `${OUT}construir_${w}_alvo.png`});
      await toque('touchEnd');
      let o = await pg.evaluate(() => window.__ord);
      t(G, 'arrastar e soltar constrói a fortaleza no setor', o.length === 1 && o[0].b === 'fort' && !(await aberto()), JSON.stringify(o));
      t(G, 'mostra que a ordem foi enviada', /Fortaleza.*ordem enviada/.test(await aviso()), await aviso());
      // só com toques
      await toque('touchStart', fab);
      await toque('touchEnd');
      t(G, 'toque simples deixa o menu aberto', await aberto());
      await pg.tap('.bfc:nth-of-type(1)', {timeout: 3000});
      await pg.tap('.bfi[data-k="rail"]', {timeout: 3000});
      o = await pg.evaluate(() => window.__ord);
      t(G, 'por toques também constrói', o.length === 2 && o[1].b === 'rail' && !(await aberto()), JSON.stringify(o));
      const feito = await pg
        .waitForFunction((r) => window.__dbg.regions[r].fort, o[0] ? o[0].r : id, {timeout: 40000})
        .then(() => true)
        .catch(() => false);
      t(G, 'fortaleza fica pronta no jogo', feito);
      t(G, 'sem erros JS', !errs.length, errs[0]);
    } catch (e) {
      t(G, 'fluxo', false, e.message.slice(0, 160));
    }
    await ctx.close();
  };
  await Promise.all([um(844, 390), um(667, 375), um(390, 844), um(360, 640)]);
}

/* ---------- janelas: o teclado entra, não sai com Tab, Esc fecha só ela e o foco volta ao botão ---------- */
// construir com vários setores selecionados: o aviso traz o resultado real do servidor, não a quantidade pedida
async function lote() {
  const G = 'construir em lote',
    ctx = await br.newContext({viewport: {width: 1400, height: 850}});
  try {
    const {pg, errs} = await boot(ctx, {eco: true, longo: false, nat: 'oil'});
    const ids = await pg.evaluate(() => {
      const d = window.__dbg;
      return d.regions
        .filter((r) => r.nat === d.humanNat && !r.rail && !r.rebel)
        .map((r) => r.id)
        .slice(0, 12);
    });
    t(G, 'país com vários setores', ids.length >= 4, ids.length);
    await focus(pg, ids[0], 5);
    await sleep(600);
    await pg.addStyleTag({content: ':has(> .pi), :has(> .pi) *{pointer-events:none!important}'}); // proposta de um bot não pode cobrir o começo do arraste
    await pg.keyboard.down('Control');
    await pg.mouse.move(420, 180);
    await pg.mouse.down();
    await pg.mouse.move(700, 400, {steps: 4});
    await pg.mouse.move(1040, 660, {steps: 4});
    await pg.mouse.up();
    await pg.keyboard.up('Control');
    await sleep(500);
    const sel = await pg.evaluate(() => window.__dbg.multi.size);
    t(G, 'Ctrl+arrastar seleciona vários setores', sel > 1, sel);
    // a mesma obra duas vezes: na segunda, os que já começaram ficam "na fila" e os outros esbarram em ouro ou material
    const clica = async () => {
      await pg.evaluate(() => {
        document.querySelectorAll('#toasts .toast').forEach((x) => x.remove());
        if (!document.querySelector('#bpop.on [data-b="rail"]')) document.querySelector('#bbuild [data-cat="inf"]').click();
      });
      await sleep(300);
      await pg.evaluate(() => {
        const b = document.querySelector('#bpop [data-b="rail"]');
        b.disabled = false;
        b.click();
      });
      await sleep(1500);
      return pg.evaluate(() => [...document.querySelectorAll('#toasts .toast')].map((x) => x.textContent).find((x) => x.includes('Ferrovia:')) || '');
    };
    const x = await clica(),
      m = /Ferrovia: (?:construindo em (\d+)|nenhum) de (\d+) setores/.exec(x);
    t(G, 'aviso com quantos começaram', !!m && +m[2] === sel, x);
    t(G, 'aviso diz por que os outros ficaram de fora', !!m && (+m[1] === +m[2] || /Ficou de fora: .+\(\d+ setor/.test(x)), x);
    const y = await clica();
    t(G, 'repetir a obra avisa que já está na fila', !m || !m[1] || /já está na fila|já construído/.test(y), y);
    console.log('   aviso: ' + x + '\n   repetindo: ' + y);
    // borda verde: todo botão que ainda constrói em algum setor selecionado, inclusive tanques e artilharia, mesmo depois de já ter construído
    const bordas = [];
    for (const cat of ['inf', 'atk', 'rec']) {
      await pg.evaluate((c) => {
        const b = document.querySelector(`#bbuild [data-cat="${c}"]`);
        if (b.classList.contains('on')) b.click();
        document.querySelector(`#bbuild [data-cat="${c}"]`).click();
      }, cat);
      await sleep(700);
      await pg.evaluate(() => Promise.all([...document.querySelectorAll('#bpop button')].flatMap((b) => b.getAnimations().map((a) => a.finished.catch(() => {}))))); // a cor da borda muda aos poucos
      bordas.push(
        ...(await pg.evaluate(() =>
          [...document.querySelectorAll('#bpop button')]
            .filter((b) => b.querySelector('.bqt:not(.no)'))
            .map((b) => ({k: b.dataset.b || b.dataset.equip, can: b.classList.contains('can'), cor: getComputedStyle(b).borderTopColor})),
        )),
      );
    }
    const sem = bordas.filter((b) => !b.can || b.cor !== 'rgb(79, 212, 122)');
    t(G, 'borda verde em todos os que constroem em lote', bordas.length > 1 && !sem.length, JSON.stringify(sem.length ? sem : bordas.length));
    // comprar tanque com vários setores selecionados compra em todos que o ouro e o ferro pagam
    const conta = () => pg.evaluate(() => [...window.__dbg.multi].filter((i) => window.__dbg.regions[i].tk > 0).length);
    await pg.evaluate(() => {
      const b = document.querySelector('#bbuild [data-cat="atk"]');
      if (!b.classList.contains('on')) b.click();
    });
    await sleep(500);
    await pg.click('#bpop [data-equip="tk"]');
    await sleep(1500);
    const comTanque = await conta();
    t(G, 'tanques comprados em vários setores', comTanque > 1, comTanque);
    await pg.click('#bbuild [data-cat="atk"]');
    await sleep(700);
    await pg.evaluate(() => Promise.all([...document.querySelectorAll('#bpop button')].flatMap((b) => b.getAnimations().map((a) => a.finished.catch(() => {}))))); // a cor da borda muda aos poucos
    const depois = await pg.evaluate(() =>
      [...document.querySelectorAll('#bpop button')]
        .filter((b) => b.querySelector('.bqt:not(.no)'))
        .map((b) => ({k: b.dataset.b || b.dataset.equip, cor: getComputedStyle(b).borderTopColor})),
    );
    t(G, 'borda verde continua depois de construir', depois.length > 0 && depois.every((b) => b.cor === 'rgb(79, 212, 122)'), JSON.stringify(depois));
    await pg.screenshot({path: OUT + 'lote.png'});
    // tropa em marcha: a tela sabe quantos tanques vão junto e desenha a plaquinha
    const saiu = await pg.evaluate(() => {
      const d = window.__dbg,
        a = d.regions.find((r) => r.nat === d.humanNat && r.tk > 0 && r.armies > 3 && r.adj.some((i) => d.regions[i].nat === d.humanNat)),
        b = a && a.adj.find((i) => d.regions[i].nat === d.humanNat);
      if (a) d.send({t: 'send', from: a.id, to: b, p: 1});
      return !!a;
    });
    const leva = await pg
      .waitForFunction(() => window.__dbg.marches.some((m) => m.nat === window.__dbg.humanNat && m.tk > 0), null, {timeout: 5000, polling: 50})
      .then(
        () => true,
        () => false,
      );
    await pg.screenshot({path: OUT + 'marcha.png'});
    t(G, 'a marcha mostra os tanques que leva', saiu && leva, `${saiu} ${leva}`);
    // ataque sem caminho: o motivo aparece na tela, e recusas repetidas viram um aviso só com contador
    await pg.evaluate(() => {
      document.querySelectorAll('#toasts .toast').forEach((x) => x.remove());
      const d = window.__dbg,
        a = d.regions.find((r) => r.nat === d.humanNat && !r.port && !r.air && !r.rebel && r.armies > 3),
        b = d.regions.find((r) => r.nat > 0 && r.nat !== d.humanNat && r.coastal && Math.abs(r.cx - a.cx) > 150);
      for (let i = 0; i < 2; i++) d.send({t: 'send', from: a.id, to: b.id, p: 0.5});
    });
    await sleep(1500);
    const rota = await pg.evaluate(() => [...document.querySelectorAll('#toasts .toast')].map((x) => x.textContent).filter((x) => /porto/.test(x)));
    t(G, 'ataque sem caminho mostra o motivo na tela, uma vez só', rota.length === 1 && /×2/.test(rota[0]), JSON.stringify(rota));
    t(G, 'sem erro de script', !errs.length, errs[0] || '');
  } finally {
    await ctx.close();
  }
}
// a trilha da partida toca em loop (arquivo em public/)
async function musica() {
  const G = 'música da partida',
    ctx = await br.newContext({viewport: {width: 1280, height: 720}});
  try {
    const {pg, errs} = await boot(ctx, {eco: true, nat: 'oil'});
    await pg.mouse.click(640, 360);
    await sleep(2500);
    const n = await pg.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.name.endsWith('/musica-partida.mp3')).length);
    t(G, 'a faixa é carregada ao jogar', n > 0, n);
    t(G, 'sem erro de script', !errs.length, errs[0] || '');
  } finally {
    await ctx.close();
  }
}
// desenhar no mapa para selecionar: risco por cima, contorno em volta, tecla, Esc, Shift; no celular, um dedo desenha e dois movem
async function desenho() {
  const um = async (nome, vp, toque) => {
    const G = 'desenho ' + nome,
      ctx = await br.newContext({viewport: vp, ...(toque ? {hasTouch: true, isMobile: true} : {})});
    try {
      await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => document.body.classList.add('rotok')));
      const {pg, errs} = await boot(ctx, {eco: true, nat: 'oil'}),
        cdp = await ctx.newCDPSession(pg),
        tq = (type, ps) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: ps.map(([x, y], id) => ({x, y, id}))}),
        sel = () => pg.evaluate(() => [...window.__dbg.multi]),
        cam = () => pg.evaluate(() => [window.__dbg.cam.x, window.__dbg.cam.y].map(Math.round).join()),
        risca = async (pts) => {
          if (toque) {
            await tq('touchStart', [pts[0]]);
            for (const p of pts.slice(1)) await tq('touchMove', [p]);
            await tq('touchEnd', []);
          } else {
            await pg.mouse.move(...pts[0]);
            await pg.mouse.down();
            for (const p of pts.slice(1)) await pg.mouse.move(...p, {steps: 3});
            await pg.mouse.up();
          }
          await sleep(250);
        },
        modo = () => pg.evaluate(() => ['mvsel', 'drawing'].some((c) => document.body.classList.contains(c))),
        // a barra do modo empurra os botões (refeito a cada 200 ms): só toca quando o botão parou de se mover
        toca = async (ligado) => {
          let ant = '',
            igual = 0;
          for (let i = 0; i < 40 && igual < 3; i++) {
            const r = await pg.evaluate(() => JSON.stringify(document.querySelector('#bdraw').getBoundingClientRect()));
            igual = r === ant ? igual + 1 : 0;
            ant = r;
            await sleep(150);
          }
          if (toque) {
            // toque com duração de dedo: no de 0 ms do pg.tap o navegador às vezes não gera o clique
            const q = JSON.parse(ant);
            await tq('touchStart', [[q.x + q.width / 2, q.y + q.height / 2]]);
            await sleep(80);
            await tq('touchEnd', []);
          } else await pg.keyboard.press('e');
          for (let i = 0; i < 30 && (await modo()) !== ligado; i++) await sleep(100);
          return (await modo()) === ligado;
        },
        liga = async () => t(G, 'modo de desenho ligado', await toca(true)); // toque logo depois de arrastar o mapa: já foi engolido pelo navegador (fling)
      // centro do país bem no meio da tela, com vários setores à vista
      const cx = vp.width / 2,
        cy = toque ? vp.height * 0.42 : vp.height / 2,
        raio = toque ? 95 : 150;
      const id = await pg.evaluate(() => {
        const d = window.__dbg,
          m = d.regions.filter((r) => r.nat === d.humanNat);
        return m.map((r) => [r.id, m.filter((q) => Math.hypot(q.cx - r.cx, q.cy - r.cy) < 14).length]).sort((a, b) => b[1] - a[1])[0][0];
      });
      await pg.evaluate(
        ([id, cx, cy, k]) => {
          const d = window.__dbg,
            r = d.regions[id];
          d.cam.k = k;
          d.cam.x = cx - r.cx * k;
          d.cam.y = cy - r.cy * k;
        },
        [id, cx, cy, toque ? 8 : 12],
      );
      await sleep(700);
      t(G, 'botão de desenhar aparece na partida', await pg.isVisible('#bdraw'));
      if (!toque) await pg.mouse.move(cx, cy); // longe da borda, que faz o mapa andar
      await liga();
      await sleep(200);
      const c0 = await cam();
      // risco reto por cima: não contorna centro nenhum, então não marca nada
      await risca([
        [cx - raio, cy + 1],
        [cx, cy + 1],
        [cx + raio, cy + 1],
      ]);
      t(
        G,
        'risco reto não marca setor',
        (await sel()).length <= 1 && (await pg.evaluate(() => [...document.querySelectorAll('#toasts .toast')].some((x) => /Contorne o centro/.test(x.textContent)))),
      );
      t(G, 'desenhar não move o mapa', (await cam()) === c0);
      if (toque) {
        t(G, 'botão de novo cancela e limpa', (await toca(false)) && !(await sel()).length);
      }
      // linha livre torta e sem fechar (falta um pedaço): vale quem tem o centro dentro, e só
      const volta = [...Array(22)].map((_, i) => [
        cx + raio * (1 + 0.18 * Math.sin(i * 1.7)) * Math.cos((i * Math.PI) / 12),
        cy + raio * (1 + 0.18 * Math.sin(i * 1.7)) * Math.sin((i * Math.PI) / 12),
      ]);
      await liga();
      await sleep(150);
      if (!toque) {
        await pg.mouse.move(...volta[0]);
        await pg.mouse.down();
        for (const p of volta.slice(1)) await pg.mouse.move(...p, {steps: 2});
        t(G, 'área do desenho aparece preenchida', await pg.evaluate(() => document.querySelector('#traco .area').getBBox().width > 200));
        await pg.screenshot({path: `${OUT}desenho_${nome}_traco.png`});
        await pg.mouse.up();
        await sleep(250);
      } else {
        await tq('touchStart', [volta[0]]);
        for (const p of volta.slice(1)) await tq('touchMove', [p]);
        await pg.screenshot({path: `${OUT}desenho_${nome}_traco.png`});
        await tq('touchEnd', []);
        await sleep(250);
      }
      const b = await sel(),
        certo = await pg.evaluate((v) => {
          // confere com o próprio navegador (isPointInFill), sem usar a conta do jogo
          const d = window.__dbg,
            svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
            p = document.createElementNS(svg.namespaceURI, 'path');
          p.setAttribute('d', 'M' + v.map((a) => a.join(' ')).join('L') + 'Z');
          svg.append(p);
          document.body.append(svg);
          const r = d.regions.filter((r) => r.nat === d.humanNat && p.isPointInFill(new DOMPoint(r.cx * d.cam.k + d.cam.x, r.cy * d.cam.k + d.cam.y))).map((r) => r.id);
          svg.remove();
          return r;
        }, volta);
      t(G, 'marca exatamente os setores com o centro dentro', b.length > 2 && [...b].sort().join() === certo.sort().join(), b.length + ' x ' + certo.length);
      t(G, 'a linha some ao soltar', await pg.evaluate(() => getComputedStyle(document.querySelector('#traco')).display === 'none'));
      await pg.screenshot({path: `${OUT}desenho_${nome}_fim.png`});
      if (!toque) {
        t(G, 'vale para um traço: depois o mapa volta ao normal', !(await pg.evaluate(() => document.body.classList.contains('drawing'))));
        await pg.keyboard.press('e');
        await pg.keyboard.press('Escape');
        t(G, 'Esc sai do desenho sem limpar a seleção', (await sel()).length === b.length && !(await pg.evaluate(() => document.body.classList.contains('drawing'))));
        // a seleção vale para as ações: recrutar manda todos os setores numa ordem só
        const ordem = await pg.evaluate(() => {
          const o = [],
            s = WebSocket.prototype.send;
          WebSocket.prototype.send = function (m) {
            o.push(m);
            return s.call(this, m);
          };
          document.querySelector('#bbuild [data-rc]').click();
          WebSocket.prototype.send = s;
          return o.map((x) => JSON.parse(x)).find((x) => x.t === 'recruit');
        });
        t(G, 'recrutar vale para os setores desenhados', !!ordem && Array.isArray(ordem.rs) && ordem.rs.length > 1, JSON.stringify(ordem || 0).slice(0, 80));
      } else {
        // dois dedos movem o mapa sem mexer na seleção
        const c1 = await cam();
        await tq('touchStart', [[cx - 40, cy]]);
        await tq('touchStart', [
          [cx - 40, cy],
          [cx + 40, cy],
        ]);
        for (let i = 1; i < 6; i++)
          await tq('touchMove', [
            [cx - 40, cy + i * 8],
            [cx + 40, cy + i * 8],
          ]);
        await tq('touchEnd', []);
        await sleep(200);
        t(G, 'dois dedos movem o mapa e a seleção continua', (await cam()) !== c1 && (await sel()).length === b.length, (await sel()).length);
      }
      // redistribuir: origens e destinos também podem ser desenhados
      await pg.evaluate(() => (window.__dbg.multi.clear(), document.querySelector('#mvx').click()));
      await pg.keyboard.press('r');
      await sleep(600);
      if (!toque) {
        const c2 = await cam();
        await risca([
          [cx, cy],
          [cx + 60, cy + 40],
        ]);
        t(G, 'redistribuir: sem o lápis, arrastar o mouse move o mapa', (await cam()) !== c2);
        await pg.keyboard.press('e');
      }
      await risca(volta);
      const org = (await sel()).length;
      t(G, 'redistribuir: origens desenhadas', org > 2 && (await pg.isVisible('#rdnext')), org);
      await pg.evaluate(() => document.querySelector('#rdnext').click());
      await sleep(300);
      t(G, 'redistribuir: segue para o destino', await pg.isVisible('#rdgo'));
      t(G, 'redistribuir: o destino começa sem nada marcado', !(await sel()).length, (await sel()).length);
      if (!toque) {
        // desenhando até a borda, o mapa anda e o traço continua preso a ele
        const c3 = await cam();
        await pg.keyboard.press('e');
        await pg.mouse.move(cx, cy);
        await pg.mouse.down();
        await pg.mouse.move(cx + 80, cy - 90, {steps: 3});
        await pg.mouse.move(vp.width - 2, cy - 90, {steps: 4});
        await sleep(900);
        const larg = await pg.evaluate(() => document.querySelector('#traco .area').getBBox().width);
        await pg.mouse.move(cx + 80, cy + 60, {steps: 4});
        await pg.mouse.up();
        t(G, 'desenho acompanha o mapa andando pela borda', (await cam()) !== c3 && larg > vp.width / 2 + 20 && (await sel()).length > 0, Math.round(larg) + 'px');
      }
      t(G, 'sem erro de script', !errs.length, errs[0] || '');
    } finally {
      await ctx.close();
    }
  };
  await Promise.all([um('pc', {width: 1400, height: 850}, false), um('celular', {width: 390, height: 844}, true), um('deitado', {width: 844, height: 390}, true)]);
}
async function janelas() {
  const G = 'janelas',
    ctx = await br.newContext({viewport: {width: 1440, height: 860}});
  try {
    const pg0 = await ctx.newPage();
    await pg0.goto(srv.url);
    await pg0.waitForSelector('#create');
    const testa = async (pg, id, abre, nome = id) => {
      const aberta = () => pg.evaluate((id) => !!document.getElementById(id)?.getClientRects().length, id),
        dentro = () => pg.evaluate((id) => !!document.getElementById(id)?.contains(document.activeElement), id);
      await pg.focus(abre);
      await pg.keyboard.press('Enter');
      await sleep(300);
      t(G, nome + ' abre pelo teclado', await aberta());
      t(G, nome + ': foco entra na janela', await dentro());
      let saiu = 0;
      for (let i = 0; i < 30; i++) {
        await pg.keyboard.press(i % 7 === 6 ? 'Shift+Tab' : 'Tab');
        if (!(await dentro())) saiu++;
      }
      t(G, nome + ': Tab não sai da janela', !saiu, String(saiu));
      await pg.keyboard.press('Escape');
      await sleep(250);
      t(G, nome + ': Esc fecha', !(await aberta()));
      t(
        G,
        nome + ': foco volta ao botão',
        await pg.evaluate((s) => document.activeElement === document.querySelector(s), abre),
        await pg.evaluate(() => document.activeElement.id || document.activeElement.tagName),
      );
    };
    await testa(pg0, 'roomsov', '#showrooms', 'Salas');
    await testa(pg0, 'rankov', '#showrank', 'Ranking');
    await testa(pg0, 'gearbox', '#bgear', 'Configurações no menu');
    await pg0.close();
    const {pg, errs} = await boot(ctx, {eco: true});
    await pg.keyboard.press('Tab'); // quem navega com Tab usa Enter para apertar botões (sem isso, Enter abre o chat)
    await testa(pg, 'resov', '#bres', 'Pesquisa');
    await testa(pg, 'dipov', '#bdip2', 'Acordos');
    await testa(pg, 'ecomodal', '#ecobtn', 'Economia');
    await testa(pg, 'gearbox', '#bgear', 'Configurações');
    // uma janela aberta de dentro da engrenagem: ao fechar, volta para a engrenagem
    await pg.click('#bgear');
    await pg.evaluate(() => document.querySelector('#gtabs .gtb').click());
    await pg.focus('#bhelp');
    await pg.keyboard.press('Enter');
    await sleep(300);
    await pg.keyboard.press('Escape');
    await sleep(250);
    t(
      G,
      'Ajuda aberta pela engrenagem: Esc fecha e volta para ⚙',
      await pg.evaluate(() => !document.getElementById('helpov').getClientRects().length && document.activeElement.id === 'bgear'),
      await pg.evaluate(() => document.activeElement.id),
    );
    // Esc na janela mantém o setor escolhido; Espaço não recruta por trás dela
    await pg.evaluate(() => {
      const d = window.__dbg,
        q = d.nations[d.humanNat].secs[0];
      Object.assign(d.cam, {k: 6, x: innerWidth / 2 - q.cx * 6, y: innerHeight / 2 - q.cy * 6});
      window.__ord = [];
      const s = WebSocket.prototype.send;
      WebSocket.prototype.send = function (m) {
        if (typeof m === 'string') window.__ord.push(m);
        return s.call(this, m);
      };
    });
    await sleep(400);
    await pg.mouse.click(720, 430);
    await pg.waitForFunction(() => document.querySelector('#rcsel')?.offsetWidth > 0, null, {timeout: 8000});
    await pg.click('#bres');
    await pg.keyboard.press('Space');
    await pg.keyboard.press('Escape');
    await sleep(400);
    t(G, 'Esc na janela não tira a seleção do setor', await pg.evaluate(() => document.querySelector('#rcsel')?.offsetWidth > 0));
    t(G, 'Espaço com janela aberta não recruta', !(await pg.evaluate(() => window.__ord.some((m) => /"t":"rec/.test(m)))));
    t(G, 'sem erros JS', !errs.length, errs[0]);
  } catch (e) {
    t(G, 'fluxo', false, e.message.slice(0, 160));
  }
  await ctx.close();
}

/* ---------- tema claro: todo texto com contraste suficiente (4,5:1; 3:1 para letra grande) e opção marcada visível ---------- */
const semContraste = () => {
  const P = (c) => {
      const m = c.match(/[\d.]+/g).map(Number);
      return [m[0], m[1], m[2], m[3] === undefined ? 1 : m[3]];
    },
    L = (c) => {
      const f = (v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
    };
  const mix = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const bgOf = (e) => {
    const st = [];
    for (let x = e; x; x = x.parentElement) {
      const cs = getComputedStyle(x);
      let b = P(cs.backgroundColor);
      const g = cs.backgroundImage;
      if (g.includes('pergaminho')) b = [224, 208, 182, 1]; // o ponto mais escuro das manchas do papel
      if (g.includes('gradient')) {
        const m = g.match(/rgba?\([^)]*\)/g);
        if (m && b[3] < 1) {
          const q = P(m[m.length >> 1]);
          if (q[3] > 0.02) b = b[3] ? mix(q, b.slice(0, 3).concat(1)) : q;
        }
      }
      st.push(b);
      if (b[3] >= 0.99) break;
      if (x.id === 'menuov' || x === document.body) break;
    }
    let c = document.body.classList.contains('light') ? [200, 220, 235, 1] : [20, 30, 40, 1];
    for (const b of st.reverse()) if (b[3]) c = mix(b, c);
    return c;
  };
  const seen = new Map(),
    w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const t = w.currentNode.nodeValue.trim(),
      e = w.currentNode.parentElement;
    if (!t || !/[\p{L}\d]/u.test(t) || /^(SCRIPT|STYLE|OPTION)$/.test(e.tagName)) continue;
    const r = e.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
    const cs = getComputedStyle(e);
    if (cs.visibility === 'hidden' || parseFloat(cs.fontSize) < 1) continue;
    let op = 1;
    for (let x = e; x; x = x.parentElement) op *= +getComputedStyle(x).opacity;
    if (op < 0.05) continue;
    const off = !!e.closest('[disabled]'); // botão desligado: pode ser mais fraco, mas tem de dar para ler
    const top = document.elementFromPoint(Math.min(innerWidth - 2, Math.max(1, r.left + r.width / 2)), Math.min(innerHeight - 2, Math.max(1, r.top + r.height / 2)));
    if (!top || !(top === e || e.contains(top) || top.contains(e))) continue;
    const bg = bgOf(e),
      fg = mix(
        P(cs.color)
          .slice(0, 3)
          .concat(P(cs.color)[3] * op),
        bg,
      ),
      a = L(fg),
      b = L(bg),
      c = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const big = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.6 && +cs.fontWeight >= 700);
    if (c < (big || off ? 3 : 4.5)) {
      const path = [];
      for (let x = e; x && path.length < 4; x = x.parentElement) {
        path.unshift(x.id ? '#' + x.id : x.tagName.toLowerCase() + (x.className && typeof x.className === 'string' ? '.' + x.className.trim().split(/\s+/).join('.') : ''));
        if (x.id) break;
      }
      const k = path.join('>');
      if (!seen.has(k)) seen.set(k, c.toFixed(1) + ' ' + k + ' "' + t.slice(0, 22) + '" ' + fg.slice(0, 3).map((v) => v | 0) + ' / ' + bg.slice(0, 3).map((v) => v | 0));
    }
  }
  return [...seen.values()];
};
async function claro() {
  const um = async (w, h, m) => {
    const G = `claro ${w}x${h}`,
      ctx = await br.newContext({viewport: {width: w, height: h}, hasTouch: m, isMobile: m});
    try {
      await ctx.addInitScript(() => {
        localStorage.setItem('war_theme', 'light');
        addEventListener('DOMContentLoaded', () => document.body.classList.add('rotok'));
      });
      const ve = async (pg, nome) => {
          await sleep(450);
          const r = await pg.evaluate(semContraste);
          t(G, nome + ' legível', !r.length, r.slice(0, 4).join(' | '));
        },
        p0 = await ctx.newPage();
      await p0.goto(srv.url);
      await p0.waitForSelector('#create');
      await sleep(500);
      await ve(p0, 'menu inicial');
      const marca = await p0.evaluate(() => {
        const c = (s) => getComputedStyle(document.querySelector(s)).backgroundColor;
        return [c('#modeSeg button.on'), c('#modeSeg button:not(.on)'), c('#menuov')];
      });
      t(G, 'opção marcada em marrom (pergaminho)', marca[0] === 'rgb(90, 63, 34)' && marca[1] !== marca[0], marca.join(' '));
      t(G, 'menu inicial claro', marca[2] === 'rgb(239, 230, 208)', marca[2]);
      await p0.close();
      // escolha do país: o pergaminho fica só nos cartões e o mapa aparece
      const p1 = await ctx.newPage();
      await p1.goto(srv.url);
      await p1.waitForSelector('#create');
      await p1.fill('#pname', 'Teste');
      await p1.evaluate(() => document.querySelector('#create').click());
      await p1.waitForFunction(() => ['room', 'select'].includes(window.__dbg.phase), null, {timeout: 60000});
      await sleep(500);
      const fundo = await p1.evaluate(() => {
        const c = getComputedStyle(document.querySelector('#selbar'));
        return [c.display !== 'none', c.backgroundImage, c.backgroundColor].join(' ');
      });
      t(G, 'escolha do país mostra o mapa', fundo === 'true none rgba(0, 0, 0, 0)', fundo);
      await p1.close();
      const {pg, errs} = await boot(ctx, {eco: true});
      t(
        G,
        'mapa sem textura por cima (setores com a cor cheia)',
        await pg.evaluate(() => ['none', 'normal'].includes(getComputedStyle(document.querySelector('#stage'), '::after').content)),
      );
      await ve(pg, 'partida');
      for (const [nome, abre, fecha] of [
        ['Pesquisa', '#bres', '#resclose'],
        ['Acordos', '#bdip', '#dipclose'],
        ['Jogadores', '#bplay', '#plclose'],
        ['Ajuda', '#bhelp', '#closehelp'],
        ['Economia', '#ecobtn', '#ecomodal button'],
        ['Avisos', '#ntf', '#ntfx'],
        ['Conversa', '#bchat', '#chx'],
      ]) {
        await pg.evaluate((s) => document.querySelector(s).click(), abre);
        await ve(pg, nome);
        await pg.evaluate((s) => document.querySelector(s).click(), fecha);
      }
      t(
        G,
        'área de construir sem faixa por cima da barra',
        await pg.evaluate(() => {
          const b = getComputedStyle(document.querySelector('#bbuild'));
          return document.querySelector('#bbar #bbuild') ? b.backgroundImage === 'none' && b.backgroundColor === 'rgba(0, 0, 0, 0)' : true;
        }),
      );
      await pg.evaluate(() => {
        const d = window.__dbg;
        d.showNatMenu(d.nations.find((n) => n && n.alive && !n.neutral && n.id !== d.humanNat).id, 200, 100);
      });
      await ve(pg, 'menu do país');
      await pg.keyboard.press('Escape');
      await pg.evaluate(() => document.querySelector('#bgear').click());
      const n = await pg.evaluate(() => document.querySelectorAll('#gtabs .gtb').length);
      for (let i = 0; i < n; i++) {
        await pg.evaluate((i) => document.querySelectorAll('#gtabs .gtb')[i].click(), i);
        await ve(pg, 'configurações, aba ' + (i + 1));
      }
      t(G, 'sem erros JS', !errs.length, errs[0]);
    } catch (e) {
      t(G, 'fluxo', false, e.message.slice(0, 160));
    }
    await ctx.close();
  };
  await Promise.all([um(1440, 860, false), um(390, 844, true), um(844, 390, true)]);
}

// setor fora de visão: mostra só o que se sabe (sem "?"); menu de construir legível nos temas claro e escuro
async function nevoa() {
  const um = async (tema) => {
    const G = 'névoa ' + tema,
      ctx = await br.newContext({viewport: {width: 1440, height: 860}});
    try {
      await ctx.addInitScript((v) => localStorage.setItem('war_theme', v), tema);
      const {pg, errs} = await boot(ctx, {eco: true, nevoa: true});
      const id = await pg.evaluate(() => {
        const d = window.__dbg,
          L = d.regions.filter((r) => r.fg && r.nat > 0 && r.nat !== d.humanNat).sort((a, b) => b.cells.length - a.cells.length);
        return L.length ? L[0].id : -1;
      });
      t(G, 'há setor fora de visão', id >= 0);
      await focus(pg, id);
      await sleep(400);
      await pg.mouse.move(700, 420);
      await pg.mouse.click(720, 430);
      await sleep(600);
      const p = await pg.evaluate(() => ({
        s: document.querySelector('#secbody').textContent,
        dica: document.querySelector('#tip').textContent,
        tiles: document.querySelector('#secbody .sectiles')?.textContent || '',
      }));
      t(G, 'painel abriu num setor oculto', /fora de visão/.test(p.s), p.s.slice(0, 90));
      t(G, 'painel sem interrogação', !p.s.includes('?'), p.s.slice(0, 90));
      t(G, 'tropas desconhecidas não aparecem', !/Tropas/.test(p.tiles), p.tiles);
      t(G, 'população desconhecida não aparece como zero', !/População|desabitado|mobilização/.test(p.s), p.s.slice(0, 160));
      t(G, 'não afirma que falta construção', !/Sem construções/.test(p.s));
      t(G, 'dica do mouse sem interrogação', !p.dica.includes('?'), p.dica);
      // vários setores seus selecionados e a lista Recursos aberta
      const menu = await pg.evaluate(async () => {
        const d = window.__dbg,
          eu = d.nations[d.humanNat].secs;
        d.multi.clear();
        eu.slice(0, 6).forEach((r) => d.multi.add(r.id));
        const c = d.cam,
          r = eu[0];
        c.k = 6;
        c.x = innerWidth / 2 - r.cx * 6;
        c.y = innerHeight / 2 - r.cy * 6;
        await new Promise((f) => setTimeout(f, 700));
        return !!document.querySelector('#bbuild [data-cat="rec"]');
      });
      if (!menu) {
        await pg.keyboard.press('Escape');
        await pg.mouse.click(720, 430);
        await sleep(500);
      }
      await pg.evaluate(() => document.querySelector('#bbuild [data-cat="rec"]').click());
      await sleep(600);
      t(G, 'lista Recursos aberta', await pg.evaluate(() => document.querySelectorAll('#bpop.on [data-b]').length === 5));
      const ruins = await pg.evaluate(semContraste);
      t(G, 'lista Recursos legível', !ruins.length, ruins.slice(0, 5).join(' | '));
      // os mesmos botões como ficam quando há ouro (disponíveis)
      const livres = await pg.evaluate((fn) => {
        for (const b of document.querySelectorAll('#bpop [data-b]')) {
          b.disabled = false;
          b.classList.remove('poor');
          b.classList.add('can');
          b.style.transition = 'none';
          b.style.opacity = '';
          b.querySelectorAll('.bqt').forEach((x) => x.classList.remove('no'));
        }
        return new Function('return (' + fn + ')()')();
      }, semContraste.toString());
      t(G, 'construções disponíveis legíveis', !livres.length, livres.slice(0, 5).join(' | '));
      if (process.env.FOTO) await pg.screenshot({path: process.env.FOTO + '/nevoa-' + tema + '.png'});
      t(G, 'sem erros JS', !errs.length, errs[0]);
    } catch (e) {
      t(G, 'fluxo', false, e.message.slice(0, 160));
    }
    await ctx.close();
  };
  for (const tema of ['light', 'dark']) await um(tema); // um por vez: com o PC cheio, dois mapas juntos passam do prazo
}

/* ---------- 2) marinha: por cenário, sandbox controlando um país ---------- */
async function navio(sc) {
  const G = 'navio ' + (sc || 'atual'),
    ctx = await br.newContext({viewport: {width: 1300, height: 800}});
  try {
    const {pg, errs} = await boot(ctx, {sc, sandbox: true, eco: false}); // clássico: só ouro (os recursos têm teste próprio em petróleo)
    const rid = await pg.evaluate(() => {
      const d = window.__dbg,
        {LAND, W} = d.pix,
        me = d.humanNat,
        mine = d.regions.filter((r) => r.nat === me && r.coastal);
      const wat = (r) => {
        let n = 0;
        for (let y = Math.max(0, Math.floor(r.cy) - 40); y < Math.min(348, Math.floor(r.cy) + 40); y += 2)
          for (let x = Math.floor(r.cx) - 60; x < Math.floor(r.cx) + 60; x += 2) if (!LAND[y * W + ((x + W) % W)]) n++;
        return n - Math.abs(r.cy - 170);
      };
      const p = mine.slice().sort((a, b) => wat(b) - wat(a))[0];
      if (!p.port) d.send({t: 'build', r: p.id, b: 'port'});
      return p.id;
    });
    await pg.waitForFunction((r) => window.__dbg.regions[r].port, rid, {timeout: 20000}).catch(() => {});
    await pg.evaluate((r) => window.__dbg.send({t: 'shipb', r}), rid);
    const mineShip = () =>
      pg.evaluate(() => {
        const d = window.__dbg;
        return d.navyDbg().ships.find((s) => s.nat === d.humanNat) || null;
      });
    await pg
      .waitForFunction(
        () => {
          const d = window.__dbg;
          return d.navyDbg().ships.some((s) => s.nat === d.humanNat);
        },
        null,
        {timeout: 15000},
      )
      .catch(() => {});
    let sh = await mineShip();
    t(G, 'navio construído', !!sh);
    if (!sh) return;
    await focus(pg, rid, 5);
    const pts = await pg.evaluate((s) => {
      const {LAND, W} = window.__dbg.pix,
        out = [];
      for (let a = 0; a < 360 && out.length < 12; a += 13)
        for (const r of [90, 60, 40]) {
          const x = (((s.x + Math.cos((a * Math.PI) / 180) * r) % W) + W) % W,
            y = s.y + Math.sin((a * Math.PI) / 180) * r * 0.6;
          if (y > 8 && y < 340 && !LAND[Math.floor(y) * W + Math.floor(x)]) {
            out.push([x, y]);
            break;
          }
        }
      return out;
    }, sh);
    const order = async (x, y) => {
      await pg.evaluate(([id, x, y]) => window.__dbg.send({t: 'shipg', id, x, y}), [sh.id, x, y]);
      await sleep(700);
      const a = await mineShip();
      return !!a && (a.sail || Math.hypot(Math.min(Math.abs(a.x - x), 720 - Math.abs(a.x - x)), a.y - y) < 2.5);
    };
    let first = null;
    for (const p of pts)
      if (await order(p[0], p[1])) {
        first = p;
        break;
      }
    t(G, '1ª ordem de posto aceita', !!first);
    let onLand = 0,
      second = false;
    for (let i = 0; i < 80; i++) {
      const s = await mineShip();
      if (!s) break;
      if (
        await pg.evaluate((s) => {
          const {LAND, W} = window.__dbg.pix;
          return !!LAND[Math.floor(s.y) * W + (Math.floor(s.x) % W)];
        }, s)
      )
        onLand++;
      if (i === 1 && !second) {
        for (const p of pts.slice().reverse())
          if (await order(p[0], p[1])) {
            second = true;
            break;
          }
      }
      if (!s.sail && second) break;
      await sleep(400);
    }
    t(G, '2ª ordem no meio da viagem aceita', second);
    t(G, 'só navega pela água', onLand === 0, `${onLand} amostras sobre terra`);
    for (let i = 0; i < 40; i++) {
      const s = await mineShip();
      if (!s || !s.sail) break;
      await sleep(400);
    }
    sh = await mineShip();
    t(G, 'chega e fica parado', !!sh && !sh.sail);
    t(G, '3ª ordem depois de parado aceita', await order(pts[1 % pts.length][0], pts[1 % pts.length][1]));
    for (let i = 0; i < 40; i++) {
      const s = await mineShip();
      if (!s || !s.sail) break;
      await sleep(400);
    }
    // card ao passar o mouse
    let card = '';
    for (let k = 0; k < 7 && !card; k++) {
      const q = await mineShip();
      await focus(pg, rid, 5);
      await pg.evaluate((q) => {
        const c = window.__dbg.cam;
        c.x = innerWidth / 2 - q.x * c.k;
        c.y = innerHeight / 2 - q.y * c.k;
      }, q);
      await sleep(1200);
      const c = await pg.evaluate((s) => {
        const c = window.__dbg.cam;
        return [s.x * c.k + c.x, s.y * c.k + c.y];
      }, q);
      await pg.mouse.move(c[0] - 40, c[1] - 40);
      await pg.mouse.move(c[0], c[1], {steps: 8});
      await pg.mouse.move(c[0] + 2, c[1] + 1, {steps: 2});
      await sleep(600);
      card = await pg.evaluate(() => {
        const e = document.getElementById('shipcard');
        return e && e.style.display !== 'none' && e.offsetParent !== null ? e.innerText.replace(/\s+/g, ' ') : '';
      });
    }
    t(G, 'card com país ao passar o mouse', card.length > 5, card);
    await pg.mouse.move(5, 300, {steps: 6});
    await sleep(500);
    t(
      G,
      'card some ao tirar o mouse',
      !(await pg.evaluate(() => {
        const e = document.getElementById('shipcard');
        return e && e.style.display !== 'none' && e.offsetParent !== null;
      })),
    );
    t(G, 'sem erros JS', !errs.length, errs[0]);
  } catch (e) {
    t(G, 'execução', false, e.message.slice(0, 120));
  }
  await ctx.close();
}

/* ---------- 3) petróleo: poço produz, navio gasta (modo normal, economia ligada) ---------- */
async function petroleo(sc) {
  const G = 'petróleo ' + (sc || 'atual'),
    ctx = await br.newContext({viewport: {width: 1300, height: 800}});
  try {
    const {pg, errs} = await boot(ctx, {sc, nat: 'oil'});
    const oil = () =>
      pg.evaluate(() => {
        // pelo item da barra, não pelo emoji: ele é trocado por um ícone na tela
        const m = /([\d.]+)/.exec([...document.querySelectorAll('#heco [data-mot="oil"]')].find((x) => x.offsetWidth > 0)?.innerText || '');
        return m ? +m[1] : null;
      });
    const S = await pg.evaluate(async () => {
      const {depOf} = await import('./climate.js'),
        d = window.__dbg,
        me = d.humanNat;
      const o = d.regions.filter((r) => r.nat === me && depOf(r).oil);
      return {oil: o.map((r) => r.id), coast: o.filter((r) => r.coastal).map((r) => r.id), anyCoast: d.regions.filter((r) => r.nat === me && r.coastal).map((r) => r.id)};
    });
    t(G, 'país com setores de petróleo', S.oil.length > 0);
    const o0 = await oil();
    t(G, 'HUD mostra petróleo', o0 !== null, String(o0));
    const hud = await pg.evaluate(() =>
      ['food', 'iron', 'coal', 'oil', 'wood'].map((k) => {
        const e = [...document.querySelectorAll('#heco [data-mot="' + k + '"]')].find((x) => x.offsetWidth > 0);
        return e ? 1 : 0;
      }),
    );
    t(G, 'HUD mostra alimentos, ferro, carvão, petróleo e madeira', hud.every(Boolean), JSON.stringify(hud));
    const oid = S.coast[0] ?? S.oil[0];
    let built = false;
    for (let i = 0; i < 90 && !built; i++) {
      for (const q of [oid, ...S.oil.filter((x) => x !== oid).slice(0, 5)]) await pg.evaluate((r) => window.__dbg.send({t: 'build', r, b: 'mine'}), q);
      await sleep(1000);
      built = await pg.evaluate((r) => !!window.__dbg.regions[r].mine, oid);
    }
    t(G, 'poço construído', built);
    const o1 = await oil();
    await sleep(20000);
    const o2 = await oil();
    t(G, 'petróleo aumenta', o2 > o1, `${o1} -> ${o2}`);
    const cid = S.anyCoast.includes(oid) ? oid : S.anyCoast[0];
    if (cid !== undefined) {
      for (let i = 0; i < 60 && !(await pg.evaluate((r) => window.__dbg.regions[r].port, cid)); i++) {
        await pg.evaluate((r) => window.__dbg.send({t: 'build', r, b: 'port'}), cid);
        await sleep(1000);
      }
      let ship = null,
        pre = 0;
      for (let i = 0; i < 150 && !ship; i++) {
        pre = await oil();
        await pg.evaluate((r) => window.__dbg.send({t: 'shipb', r}), cid);
        await sleep(1500);
        ship = await pg.evaluate(() => {
          const d = window.__dbg;
          return d.navyDbg().ships.find((s) => s.nat === d.humanNat) || null;
        });
      }
      t(G, 'navio construído com petróleo', !!ship);
      if (ship && sc !== 'nap') {
        await sleep(2600); // o HUD de recursos atualiza a cada 2 s
        const post = await oil();
        t(G, 'construir o navio gastou petróleo', post <= pre - 10, `${pre} -> ${post}`);
      }
      if (!ship && sc !== 'nap') {
        // botão avisa o que falta (toast) em vez de não fazer nada
        await focus(pg, cid, 5);
      }
    }
    t(G, 'sem erros JS', !errs.length, errs[0]);
  } catch (e) {
    t(G, 'execução', false, e.message.slice(0, 120));
  }
  await ctx.close();
}

/* ---------- 4) avisos: sino 🔔 clicável que mostra o setor do aviso ---------- */
async function livre() {
  const G = 'layout livre',
    ctx = await br.newContext({viewport: {width: 1400, height: 850}});
  try {
    const {pg, errs} = await boot(ctx, {sc: '', eco: true});
    // em 1400 px os botões descem para baixo da barra quando os números do país não deixam espaço (de propósito): confere numa tela larga
    await pg.setViewportSize({width: 1800, height: 850});
    const tm = await pg
      .waitForFunction(
        () =>
          ['bchat', 'bfull', 'bzout', 'bzin', 'bgear'].every((id) => {
            const r = document.getElementById(id).getBoundingClientRect();
            return r.width > 0 && r.top < 74 && r.bottom <= 74;
          }),
        null,
        {timeout: 5000},
      )
      .then(() => true)
      .catch(() => false);
    t(G, 'chat, tela cheia, zoom e engrenagem na barra de cima', tm);
    await pg.setViewportSize({width: 1400, height: 850});
    await sleep(600);
    const cfg = await pg.evaluate(() => {
      document.getElementById('bgear').click();
      const ok = ['bvm', 'bmt', 'btheme', 'bhud', 'bplay', 'bdip', 'bhelp'].every((id) => document.getElementById(id).offsetWidth > 0);
      document.getElementById('gearx').click();
      return ok;
    });
    t(G, 'engrenagem mostra os botões do mapa e da partida', cfg);
    const ok = await pg.evaluate(async () => (await import('./layout.js')).layoutEdit(true));
    t(G, 'modo de edição abre no layout padrão', ok === true);
    await sleep(300);
    const r0 = await pg.evaluate(() => {
      const r = document.querySelector('.lov[data-id="side"]').getBoundingClientRect();
      return [r.left, r.top, r.width, r.height];
    });
    await pg.mouse.move(r0[0] + r0[2] / 2, r0[1] + 50);
    await pg.mouse.down();
    await pg.mouse.move(r0[0] + r0[2] / 2 - 400, r0[1] + 200, {steps: 6});
    await pg.mouse.up();
    const r1 = await pg.evaluate(() => {
      const r = document.getElementById('side').getBoundingClientRect();
      return [r.left, r.top];
    });
    t(G, 'arrastar muda a posição do painel', Math.abs(r1[0] - (r0[0] - 400)) < 3 && Math.abs(r1[1] - (r0[1] + 150)) < 3, JSON.stringify([r0, r1]));
    await pg.evaluate(() => document.querySelector('.lov[data-id="side"] [data-a="m"]').click());
    const w1 = await pg.evaluate(() => document.getElementById('side').getBoundingClientRect().width);
    t(G, 'botão − diminui o painel junto com o conteúdo', w1 < r0[2] - 5, String(w1));
    const sv = await pg.evaluate(() => JSON.parse(localStorage.getItem('war.layout.v1') || '{}').side);
    t(G, 'posição é salva', !!(sv && sv.s < 1));
    await pg.evaluate(() => document.getElementById('layedrst').click());
    const r2 = await pg.evaluate(() => {
      const r = document.getElementById('side').getBoundingClientRect();
      return [r.left, r.top, r.width];
    });
    t(G, 'restaurar volta ao lugar padrão', Math.abs(r2[0] - r0[0]) < 3 && Math.abs(r2[2] - r0[2]) < 3, JSON.stringify(r2));
    await pg.evaluate(async () => (await import('./layout.js')).layoutEdit(false));
    t(G, 'sem erros JS', !errs.length, errs[0]);
  } catch (e) {
    t(G, 'execução', false, e.message.slice(0, 120));
  }
  await ctx.close();
}

/* ---------- 5) cards: frota sem cobrir nada; minimizar, redimensionar, arrastar e salvar ---------- */
async function cards() {
  const G = 'cards',
    ctx = await br.newContext({viewport: {width: 1440, height: 860}});
  try {
    const {pg, errs} = await boot(ctx, {sc: '', sandbox: true, eco: false});
    const rid = await pg.evaluate(() => {
      const d = window.__dbg,
        m = d.regions.filter((r) => r.nat === d.humanNat && r.coastal).slice(0, 4);
      for (const r of m) d.send({t: 'build', r: r.id, b: 'port'});
      return m.map((r) => r.id);
    });
    await pg.waitForFunction((r) => r.every((i) => window.__dbg.regions[i].port), rid, {timeout: 20000});
    for (let i = 0; i < 6; i++) {
      await pg.evaluate((r) => window.__dbg.send({t: 'shipb', r}), rid[i % rid.length]);
      await sleep(150);
    }
    await pg.waitForFunction(() => document.getElementById('fleet')?.offsetWidth > 0, null, {timeout: 15000});
    await pg.evaluate((r) => {
      const d = window.__dbg,
        q = d.regions[r];
      Object.assign(d.cam, {k: 5, x: innerWidth / 2 - q.cx * 5, y: innerHeight / 2 - q.cy * 5});
    }, rid[0]);
    await sleep(500);
    await pg.mouse.click(720, 430);
    const rect = (id) =>
      pg.evaluate((id) => {
        const r = document.getElementById(id).getBoundingClientRect();
        return {x: r.left, y: r.top, w: r.width, h: r.height};
      }, id);
    const seen = (id) => pg.evaluate((id) => getComputedStyle(document.getElementById(id)).visibility !== 'hidden', id);

    for (const [w, h] of [
      [1920, 1075],
      [1440, 860],
      [1280, 720],
      [1100, 640],
    ]) {
      await pg.setViewportSize({width: w, height: h});
      await sleep(1200);
      const ov = await pg.evaluate(() => {
        const ids = ['secinfo', 'fleet', 'mini', 'tools', 'vmodes', 'side', 'sendp', 'mvbar', 'bbar', 'ntf'];
        const R = ids
          .map((i) => [i, document.getElementById(i)])
          .filter(([, e]) => e && e.offsetWidth)
          .map(([i, e]) => [i, e.getBoundingClientRect()]);
        const out = [];
        R.forEach(([a, A], n) =>
          R.slice(n + 1).forEach(([b, B]) => {
            if (Math.min(A.right, B.right) - Math.max(A.left, B.left) > 4 && Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 4) out.push(a + '×' + b);
          }),
        );
        return out;
      });
      t(G, `posições padrão com frota sem sobreposição ${w}x${h}`, !ov.length, ov.join(','));
      if (ov.length) await pg.screenshot({path: `${OUT}FALHA-cards_${w}x${h}.png`});
    }
    await pg.setViewportSize({width: 1440, height: 860});
    await sleep(800);

    // a frota não muda de tamanho quando o card do setor e as barras aparecem ou somem
    const tam = [];
    for (let i = 0; i < 6; i++) {
      if (i % 2) await pg.keyboard.press('Escape');
      else await pg.mouse.click(720, 430);
      await sleep(900);
      const q = await rect('fleet');
      tam.push([q.x, q.y, q.w, q.h].map(Math.round).join());
      if (i < 2) await pg.screenshot({path: `${OUT}frota-${i}.png`});
    }
    t(G, 'frota fica do mesmo tamanho com e sem o setor aberto', new Set(tam).size === 1, tam.join(' | '));

    // botão fixo do título: minimiza para uma linha e volta
    const alto = (await rect('fleet')).h;
    await pg.click('#fleetmin');
    await sleep(600);
    const curto = (await rect('fleet')).h;
    await pg.screenshot({path: `${OUT}frota-min.png`});
    await pg.click('#fleetmin');
    t(G, 'botão do título minimiza e maximiza a frota', curto < 60 && (await rect('fleet')).h === alto, `${alto} → ${curto}`);

    // minimizar pelo botão do canto e maximizar pelo nome
    const f = await rect('fleet');
    await pg.mouse.move(f.x + f.w / 2, f.y + 10);
    await pg.click('#lminbtn');
    t(G, 'botão do canto minimiza a frota', !(await seen('fleet')) && (await pg.isVisible('.lchip[data-id="fleet"]')));
    await sleep(700);
    t(G, 'frota continua minimizada com o jogo rodando', !(await seen('fleet')));
    await pg.click('.lchip[data-id="fleet"]');
    t(G, 'clicar no nome maximiza', (await seen('fleet')) && !(await pg.isVisible('.lchip[data-id="fleet"]')));

    // modo de edição: arrastar, altura, largura e minimizar
    await pg.evaluate(async () => (await import('./layout.js')).layoutEdit(true));
    await sleep(300);
    const drag = async (sel, dx, dy, at) => {
      const b = await pg.locator(sel).boundingBox(),
        x = b.x + b.width / 2,
        y = b.y + (at ?? b.height / 2);
      await pg.mouse.move(x, y);
      await pg.mouse.down();
      await pg.mouse.move(x + dx, y + dy, {steps: 5});
      await pg.mouse.up();
      await sleep(100);
    };
    const a = await rect('fleet');
    await drag('.lov[data-id="fleet"]', 400, -100, 40);
    const b = await rect('fleet');
    t(G, 'frota pode ser arrastada', Math.abs(b.x - a.x - 400) < 3 && Math.abs(b.y - a.y + 100) < 3, JSON.stringify([a, b]));
    await drag('.lov[data-id="fleet"] .lht', 0, 90);
    await drag('.lov[data-id="fleet"] .lwh', 60, 0);
    const c = await rect('fleet');
    t(G, 'frota muda de altura e largura', Math.abs(c.h - b.h - 90) < 4 && Math.abs(c.w - b.w - 60) < 4, JSON.stringify([b, c]));
    await pg.click('.lov[data-id="side"] [data-a="n"]');
    await pg.evaluate(async () => (await import('./layout.js')).layoutEdit(false));
    await sleep(800);
    const d = await rect('fleet');
    t(G, 'o jogo não desfaz a posição escolhida', Math.abs(d.x - c.x) < 3 && Math.abs(d.y - c.y) < 3 && Math.abs(d.h - c.h) < 3, JSON.stringify([c, d]));
    t(G, 'minimizar no modo de edição vale fora dele', !(await seen('side')) && (await pg.isVisible('.lchip[data-id="side"]')));

    // a escolha é salva: outra partida no mesmo navegador abre igual
    const sv = await pg.evaluate(() => JSON.parse(localStorage.getItem('war.layout.v1') || '{}'));
    t(G, 'escolha é salva', !!(sv.fleet?.h && sv.fleet?.w && sv.side?.min), JSON.stringify(sv));
    const two = await boot(ctx, {sc: '', eco: false});
    t(G, 'partida nova mantém o card minimizado', await two.pg.isVisible('.lchip[data-id="side"]'));
    await two.pg.evaluate(async () => (await import('./layout.js')).layoutResetAll());
    t(G, 'restaurar tudo maximiza', (await two.pg.evaluate(() => getComputedStyle(document.getElementById('side')).visibility)) === 'visible');
    t(G, 'sem erros JS', !errs.length && !two.errs.length, errs[0] || two.errs[0]);
  } catch (e) {
    t(G, 'execução', false, e.message.slice(0, 200));
  }
  await ctx.close();
}

async function avisos() {
  const G = 'avisos',
    ctx = await br.newContext({viewport: {width: 1300, height: 800}});
  try {
    const {pg, errs} = await boot(ctx, {sc: '', eco: true});
    const vis = await pg.evaluate(() => {
      const e = document.getElementById('ntf'),
        b = e.getBoundingClientRect();
      return e.offsetWidth > 0 && b.right <= innerWidth && b.bottom <= innerHeight;
    });
    t(G, 'sino visível no canto, dentro da tela', vis);
    // aviso do servidor citando um setor de outro país longe da câmera
    const alvo = await pg.evaluate(() => {
      const d = window.__dbg,
        r = d.regions.filter((r) => r.nat !== d.humanNat && r.name && r.name.length >= 5).sort((a, b) => b.name.length - a.name.length)[0];
      d.handle({t: 'lg', x: 'Terceiros: ' + d.nations[r.nat].name + ' capturou algo em ' + r.name}); // mensagem do log: não vai para o sino
      d.handle({t: 'rv', r: r.id}); // aviso de evento (como os do topo da tela): vai para o sino, com o setor
      return r.id;
    });
    await pg.click('#ntf');
    await sleep(300);
    const itens = await pg.evaluate(() => document.querySelectorAll('#ntfl > div').length);
    t(G, 'mensagens do log não entram no sino (só avisos de eventos)', itens === 1, String(itens));
    const item = await pg.evaluate(() => [...document.querySelectorAll('#ntfl .ntfgo')].map((e) => e.dataset.r));
    t(G, 'aviso com setor aparece clicável na lista', item.includes(String(alvo)), item.join(','));
    await pg.click('#ntfl .ntfgo');
    await sleep(500);
    const ins = await pg.evaluate(() => (window.__dbg.inspectReg || {}).id);
    t(G, 'clicar no aviso mostra o setor', ins === alvo, ins + ' vs ' + alvo);
    const ov = await pg.evaluate(() => {
      const a = document.getElementById('ntfp').getBoundingClientRect(),
        out = [];
      for (const i of ['bbar', 'sendp']) {
        const e = document.getElementById(i);
        if (!e || !e.offsetWidth) continue;
        const b = e.getBoundingClientRect();
        if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) out.push(i);
      }
      return out;
    });
    t(G, 'lista aberta não cobre a barra de baixo', !ov.length, ov.join(','));
    // a lista não se mexe enquanto o jogador rola: avisos novos esperam
    await pg.mouse.move(5, 400);
    await sleep(200);
    await pg.evaluate(() => {
      const d = window.__dbg,
        nm = d.nations[d.humanNat].name;
      for (let i = 0; i < 25; i++) d.handle({t: 'rv', r: 100 + i});
    });
    await sleep(300);
    await pg.mouse.move(5, 400);
    await sleep(300);
    const antes = await pg.evaluate(() => {
      const l = document.getElementById('ntfl');
      l.scrollTop = 120;
      return [l.scrollTop, l.firstElementChild.textContent];
    });
    await pg.evaluate(() => {
      const d = window.__dbg;
      d.handle({t: 'rv', r: 300});
    });
    await sleep(300);
    const depois = await pg.evaluate(() => {
      const l = document.getElementById('ntfl');
      return [l.scrollTop, l.firstElementChild.textContent, getComputedStyle(document.getElementById('ntfhold')).display];
    });
    t(G, 'lista não mexe ao rolar (aviso novo espera)', antes[0] > 0 && depois[0] === antes[0] && depois[1] === antes[1] && depois[2] !== 'none', JSON.stringify([antes, depois]));
    // troca com outro país: a janela tem campos de recursos (economia avançada)
    const tr = await pg.evaluate(async () => {
      const d = window.__dbg,
        o = d.regions.find((r) => r.nat > 0 && r.nat !== d.humanNat).nat;
      d.openTrade(o);
      await new Promise((r) => setTimeout(r, 200));
      return document.querySelectorAll('#tradeov [data-xg], #tradeov [data-xr]').length;
    });
    t(G, 'janela de troca mostra campos de recursos (eco ligada)', tr === 10, String(tr));
    // escolher no mapa: um botão para cada lado
    const lado = await pg.evaluate(async () => {
      const q = (s) => document.querySelector(s);
      q('#tmapr').click();
      await new Promise((r) => setTimeout(r, 200));
      const barra = q('#tpbar').textContent;
      q('#tpok').click();
      return [!!q('#tmapg'), barra];
    });
    t(G, 'troca: marcar no mapa um lado de cada vez', lado[0] && /cede/.test(lado[1]) && !/VOCÊ cede/.test(lado[1]), JSON.stringify(lado));
    // proposta recebida: só o que foi preenchido, com o mapa visível
    const rec = await pg.evaluate(async () => {
      const d = window.__dbg,
        o = d.regions.find((r) => r.nat > 0 && r.nat !== d.humanNat).nat,
        meu = d.regions.find((r) => r.nat === d.humanNat).id;
      document.querySelector('#tno').click();
      d.handle({t: 'tr', id: 999, from: o, give: {g: 50, r: [], x: {}}, get: {g: 0, r: [meu], x: {}}});
      await new Promise((r) => setTimeout(r, 600)); // o card grande abre sozinho
      const v = document.querySelector('#tradeov'),
        out = [v.classList.contains('ver'), v.querySelectorAll('input, select').length, v.querySelector('.tdeal').textContent];
      document.querySelector('#tfechar').click();
      return out;
    });
    // exigência de paz recebida ('pz' também é a mensagem de pausa), painel ao lado sem escurecer o mapa, rascunho e vencimento
    const paz = await pg.evaluate(async () => {
      const d = window.__dbg,
        q = (s) => document.querySelector(s),
        espera = (ms) => new Promise((r) => setTimeout(r, ms)),
        ver = () => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Ver')?.click(),
        o = d.regions.find((r) => r.nat > 0 && r.nat !== d.humanNat).nat,
        meu = d.regions.find((r) => r.nat === d.humanNat).id,
        lado = (g, r) => ({g, r, x: {}, pct: 0}),
        S = {};
      [...document.querySelectorAll('.pi button')].filter((b) => b.textContent === 'Recusar').forEach((b) => b.click());
      d.openTrade(o);
      q('#tgg').value = 7;
      q('#tmapg').click();
      d.handle({t: 'pz', id: 998, from: o, get: lado(60, [meu]), give: lado(0, []), dur: 10, tmin: 5, counter: 0});
      S.pausou = d.paused;
      ver();
      await espera(400);
      const v = q('#tradeov'),
        c = v.querySelector('.tcard')?.getBoundingClientRect();
      S.aberta = v.classList.contains('ver') && /(^|\D)60(\D|$)/.test(v.textContent) && !!v.querySelector('.cst');
      S.fundo = getComputedStyle(v).backgroundColor;
      S.lado = !!c && (innerWidth <= 760 || c.left > innerWidth / 2);
      d.handle({t: 'pzx', from: o});
      await espera(100);
      S.fechou = getComputedStyle(v).display === 'none' && !document.querySelector('.pi');
      S.rascunho = getComputedStyle(q('#tpbar')).display !== 'none';
      q('#tpok').click();
      S.ouro = q('#tgg').value;
      q('#tno').click();
      // cláusula de guerra: escolhe um país, volta do mapa com ele marcado e o envio leva a exigência
      {
        const send0 = WebSocket.prototype.send,
          saiu = [];
        d.openTrade(o);
        const cx = q('#tradeov [data-wr]');
        if (cx) {
          const alvo = +cx.dataset.wr;
          cx.checked = true;
          q('#tmapg').click();
          q('#tpok').click();
          S.guerraVolta = !!q(`#tradeov [data-wr="${alvo}"]`)?.checked && q('#tradeov .tguerra[open]') !== null;
          WebSocket.prototype.send = function (x) {
            saiu.push(String(x));
          };
          q('#tok').click();
          WebSocket.prototype.send = send0;
          S.guerraVai = saiu.some((x) => x.includes('"t":"trade"') && x.includes(`"w":[${alvo}]`));
          d.handle({t: 'tr', id: 996, from: o, give: {g: 50, r: [], x: {}}, get: {g: 0, r: [], x: {}, w: [alvo]}});
          ver();
          S.guerraVem = q('#tradeov').textContent.includes('Declarar guerra a ' + d.nations[alvo].name) && /declarar guerra/.test(q('#tok').textContent);
          q('#tno').click();
        }
      }
      d.handle({t: 'tr', id: 997, from: o, give: {g: 50, r: [], x: {}}, get: {g: 0, r: [meu], x: {}}});
      ver();
      const p = performance.now.bind(performance);
      performance.now = () => p() + 60000;
      await espera(1500);
      performance.now = p;
      S.venceu = getComputedStyle(v).display === 'none';
      return S;
    });
    t(G, 'exigência de paz recebida abre no painel (e não vira pausa)', paz.aberta && !paz.pausou, JSON.stringify(paz));
    t(G, 'painel da proposta fica ao lado e não escurece o mapa', paz.lado && paz.fundo === 'rgba(0, 0, 0, 0)', JSON.stringify(paz));
    t(G, 'proposta respondida some e o rascunho no mapa volta', paz.fechou && paz.rascunho && paz.ouro === '7', JSON.stringify(paz));
    t(G, 'troca com exigência de guerra: escolhe, envia e aparece para quem recebe', paz.guerraVolta && paz.guerraVai && paz.guerraVem, JSON.stringify(paz));
    t(G, 'proposta vencida fecha o painel', paz.venceu, JSON.stringify(paz));
    t(G, 'proposta recebida mostra só o pedido, sem campos vazios', rec[0] && rec[1] === 0 && /(^|\D)50(\D|$)/.test(rec[2]) && !/Alimentos/.test(rec[2]), JSON.stringify(rec));
    t(G, 'sem erros JS', !errs.length, errs[0]);
  } catch (e) {
    t(G, 'execução', false, e.message.slice(0, 120));
  }
  await ctx.close();
}

/* ---------- entrada com a partida em andamento ---------- */
async function tardio() {
  const G = 'entrada tardia',
    ctxA = await br.newContext(),
    ctxB = await br.newContext();
  try {
    const host = await boot(ctxA);
    let url = '';
    host.pg.on('websocket', () => {});
    url = await host.pg.evaluate(async () => {
      const l = await (await fetch('/api/rooms')).json();
      return location.origin + '/?r=' + (l.rooms || l).find((r) => r.id === new URL(location.href).searchParams.get('r')).id + '&go=1&nm=Atrasado';
    });
    const pg = await ctxB.newPage(),
      errs = [];
    pageErrors(pg, errs);
    await pg.goto(url);
    await pg.waitForSelector('#latebtn', {state: 'visible', timeout: 20000});
    await pg.click('#latebtn');
    await pg.waitForFunction(() => window.__dbg.humanNat > 0 && document.querySelector('#latetxt').textContent.includes('Proteção'), null, {timeout: 15000});
    t(G, 'quem chega depois assume um país e vê a proteção', true);
    t(G, 'sem erros na página', !errs.length, errs.join(' | '));
  } catch (e) {
    t(G, 'execução', false, e.message.slice(0, 160));
  }
  await ctxA.close();
  await ctxB.close();
}

/* ---------- velocidade da partida: escolha na criação, lista de salas e relógio ---------- */
async function velocidade() {
  const G = 'velocidade',
    ctx = await br.newContext({viewport: {width: 1366, height: 768}});
  try {
    const {pg, errs} = await boot(ctx, {eco: true, vel: 3}),
      ler = () => pg.evaluate(() => ({gt: window.__dbg.gt, t: performance.now(), hud: document.querySelector('#htime').textContent})),
      a = await ler();
    await sleep(6000);
    const b = await ler(),
      ritmo = (b.gt - a.gt) / ((b.t - a.t) / 1000),
      [m, s] = b.hud.split(':').map(Number);
    t(G, 'o tempo de jogo anda 3x', ritmo > 2.6 && ritmo < 3.4, ritmo.toFixed(2));
    t(G, 'o relógio mostra o tempo real', Math.abs(m * 60 + s - b.gt / 3) < 2.5, b.hud + ' · gt ' + b.gt.toFixed(1));
    const l = await pg.evaluate(async () => (await fetch('/api/rooms')).json());
    t(
      G,
      'a lista de salas traz a velocidade',
      l.some((r) => r.vel === 3),
      JSON.stringify(l).slice(0, 200),
    );
    const p2 = await ctx.newPage();
    await p2.goto(srv.url);
    await p2.waitForSelector('#create', {timeout: 15000});
    const menu = await p2.evaluate(() => {
      document.querySelector('#madv').open = true;
      document.querySelector('#velSeg [data-v="1.5"]').click();
      document.querySelector('#diffSeg [data-d="hard"]').click();
      const r = document.querySelector('#velSeg').getBoundingClientRect();
      return {tx: document.querySelector('#madvsum').textContent, larg: r.width, on: document.querySelectorAll('#velSeg .on').length};
    });
    t(
      G,
      'menu: resumo com velocidade e agressividade',
      /Velocidade 1,5x/.test(menu.tx) && /agressividade alta/.test(menu.tx) && menu.on === 1 && menu.larg > 100,
      JSON.stringify(menu),
    );
    await p2.locator('#velSeg').scrollIntoViewIfNeeded();
    await p2.screenshot({path: OUT + 'velocidade-menu.png'});
    t(G, 'sem erros JS', !errs.length, errs[0]);
  } catch (e) {
    t(G, 'fluxo', false, e.message.slice(0, 200));
  }
  await ctx.close();
}

/* ---------- salvar, sair, continuar pelo menu, voltar em outro aparelho ---------- */
async function salvar() {
  const G = 'salvar',
    ctxA = await br.newContext({viewport: {width: 1366, height: 768}}),
    ctxB = await br.newContext(),
    ctxC = await br.newContext();
  try {
    const {pg, errs} = await boot(ctxA, {eco: true});
    await pg.click('#savebtn');
    await pg.waitForFunction(() => document.querySelector('#toasts').textContent.includes('Partida salva'), null, {timeout: 8000});
    const nat = await pg.evaluate(() => window.__dbg.humanNat),
      id = await pg.evaluate(() => new URL(location.href).searchParams.get('r'));
    // registro de batalhas: baixa sozinho na sala
    await pg.click('#bgear');
    const [dl] = await Promise.all([pg.waitForEvent('download', {timeout: 10000}), pg.click('#bbtl')]);
    const reg = fs.readFileSync(await dl.path(), 'utf8');
    t(G, 'baixa o registro de batalhas', /^batalhas-WAR-.*\.txt$/.test(dl.suggestedFilename()) && /REGISTRO DE BATALHAS/.test(reg) && /\tterreno\t/.test(reg), reg.slice(0, 200));
    // amigo entra, sai, e volta "em outro aparelho" (navegador sem o código)
    const url = srv.url + '?r=' + id + '&go=1&nm=Amigo',
      b = await ctxB.newPage();
    await b.goto(url);
    await b.waitForSelector('#latebtn', {state: 'visible', timeout: 20000});
    await b.click('#latebtn');
    await b.waitForFunction(() => window.__dbg.humanNat > 0, null, {timeout: 15000});
    const natB = await b.evaluate(() => window.__dbg.humanNat);
    await pg.click('#bgear');
    await pg.click('#bbtl');
    await pg.waitForFunction(() => /só pode ser baixado no fim/.test(document.querySelector('#toasts').textContent), null, {timeout: 8000});
    t(G, 'com amigo na sala, o registro só sai no fim', true);
    await b.close();
    await sleep(500);
    const c = await ctxC.newPage();
    let pergunta = '';
    await c.goto(url);
    await c.waitForSelector('#askov [data-sim]', {state: 'visible', timeout: 20000});
    pergunta = await c.evaluate(() => document.querySelector('#askov').innerText);
    await c.screenshot({path: OUT + 'pergunta-voce.png'});
    await c.click('#askov [data-sim]');
    await c.waitForFunction(() => window.__dbg && window.__dbg.humanNat > 0, null, {timeout: 20000});
    t(G, 'volta ao mesmo país sem o código do navegador', (await c.evaluate(() => window.__dbg.humanNat)) === natB && /É você/.test(pergunta), pergunta);
    await c.close();
    await sleep(500);
    // de outro PC (pelo endereço da rede): espera o anfitrião, que recusa e depois aceita
    const ip = Object.values(os.networkInterfaces())
      .flat()
      .find((x) => x.family === 'IPv4' && !x.internal);
    if (ip) {
      const url2 = url.replace('127.0.0.1', ip.address),
        ctxD = await br.newContext(),
        d = await ctxD.newPage(),
        pede = async () => {
          await d.goto(url2);
          await d.waitForSelector('#askov [data-sim]', {state: 'visible', timeout: 20000});
          await d.click('#askov [data-sim]');
          await pg.waitForSelector('#claimbox button', {state: 'visible', timeout: 15000});
        };
      await pede();
      await pg.screenshot({path: OUT + 'salvar-pedido.png'});
      await pg.click('#claimbox button[data-v="0"]');
      await d.waitForSelector('#menuov', {state: 'visible', timeout: 10000});
      t(G, 'outro PC: recusado volta ao menu com o motivo', /não confirmou/.test(await d.textContent('#menumsg')));
      await pede();
      await pg.click('#claimbox button[data-v="1"]');
      await d.waitForFunction(() => window.__dbg && window.__dbg.humanNat > 0, null, {timeout: 20000}).catch(() => {});
      t(G, 'outro PC: aceito entra no mesmo país', (await d.evaluate(() => window.__dbg.humanNat)) === natB);
      t(G, 'outro PC: sem Salvar nem Continuar', !(await d.isVisible('#savebtn')));
      await ctxD.close();
      await sleep(500);
    }
    await pg.click('#menu').catch(() => {});
    await pg.click('#askov [data-sim]', {timeout: 3000}).catch(() => {});
    await sleep(400);
    await pg.goto(srv.url);
    await pg.waitForSelector('#contbtn', {state: 'visible', timeout: 15000});
    await pg.screenshot({path: OUT + 'salvar-menu.png'});
    await pg.click('#contbtn');
    await pg.waitForSelector('#contlist [data-go]', {timeout: 8000});
    await pg.screenshot({path: OUT + 'salvar-lista.png'});
    t(G, 'lista cabe na janela', await pg.evaluate(() => document.querySelector('#contov .card').scrollWidth <= document.querySelector('#contov .card').clientWidth + 1));
    // apagar: janela do jogo (nunca a do navegador), Esc cancela, foco no botão seguro
    let nativo = 0;
    pg.on('dialog', (d) => (nativo++, d.dismiss()));
    const nSalvos = await pg.evaluate(() => document.querySelectorAll('#contlist [data-go]').length);
    await pg.locator('#contlist [data-del]').last().click();
    await pg.waitForSelector('#askov [data-sim]', {state: 'visible'});
    await sleep(350);
    await pg.screenshot({path: OUT + 'pergunta-apagar.png'});
    t(G, 'pergunta: foco no Cancelar', await pg.evaluate(() => document.activeElement.matches('#askov [data-nao]')));
    await pg.keyboard.press('Escape');
    t(
      G,
      'pergunta: Esc fecha só ela e não apaga',
      await pg.evaluate(
        (n) =>
          getComputedStyle(document.querySelector('#askov')).display === 'none' &&
          document.querySelector('#contov').offsetWidth > 0 &&
          document.querySelectorAll('#contlist [data-go]').length === n,
        nSalvos,
      ),
    );
    await pg.locator('#contlist [data-del]').last().click();
    await pg.click('#askov [data-sim]');
    await pg.waitForFunction((n) => document.querySelectorAll('#contlist [data-go]').length === n - 1, nSalvos, {timeout: 5000});
    t(G, 'pergunta: confirmar apaga, sem janela do navegador', !nativo);
    await pg.waitForFunction(async () => !(await (await fetch('/api/status')).json()).players, null, {timeout: 8000});
    await pg.click('#contlist [data-go]');
    await pg.waitForFunction(() => window.__dbg && window.__dbg.phase === 'play' && window.__dbg.humanNat > 0, null, {timeout: 25000});
    t(G, 'continua com o mesmo país', (await pg.evaluate(() => window.__dbg.humanNat)) === nat);
    t(G, 'sem erros na página', !errs.length, errs.join(' | '));
    // celular: o menu e a janela cabem
    const m = await (await br.newContext({viewport: {width: 844, height: 390}, hasTouch: true, isMobile: true})).newPage();
    await m.goto(srv.url);
    await m.waitForSelector('#contbtn', {timeout: 15000});
    await m.evaluate(() => document.querySelector('#contbtn').click());
    await m.waitForSelector('#contlist [data-go]', {timeout: 8000});
    await m.screenshot({path: OUT + 'salvar-celular.png'});
    await m.evaluate(() => document.querySelector('#contlist [data-del]').click());
    await sleep(350);
    await m.screenshot({path: OUT + 'pergunta-celular.png'});
    t(
      G,
      'celular: a pergunta cabe',
      await m.evaluate(() => ((r) => r.width > 0 && r.bottom <= innerHeight && r.right <= innerWidth)(document.querySelector('#askov [data-sim]').getBoundingClientRect())),
    );
    await m.evaluate(() => document.querySelector('#askov [data-nao]').click());
    t(
      G,
      'celular: botão Voltar alcançável',
      await m.evaluate(() => (document.querySelector('#contclose').scrollIntoView(), document.querySelector('#contclose').getBoundingClientRect().bottom <= innerHeight + 1)),
    );
    await m.context().close();
    // página da conta
    const k = await ctxB.newPage(),
      ek = [];
    pageErrors(k, ek);
    await k.setViewportSize({width: 460, height: 680});
    await k.goto(srv.url + 'conta.html?aba=criar');
    await k.screenshot({path: OUT + 'conta-criar.png'});
    t(G, 'página da conta', (await k.isVisible('input[name=rep]')) && !(await k.isVisible('input[name=codigo]')) && !ek.length, ek.join());
  } catch (e) {
    t(G, 'execução', false, e.message.slice(0, 200));
  }
  for (const x of [ctxA, ctxB, ctxC]) await x.close();
}

/* ---------- mapa diplomático visto pelo jogador: uma cor para cada relação ---------- */
async function mapadip() {
  const G = 'mapadip',
    ctx = await br.newContext({viewport: {width: 1400, height: 860}});
  try {
    const {pg, errs} = await boot(ctx, {eco: true});
    const r = await pg.evaluate(async () => {
      const {viewFill} = await import('./viewfill.js'),
        {lords, wars, akey} = await import('./estado.js'),
        d = window.__dbg,
        me = d.humanNat,
        [al, vas, ini, iniv, neu] = d.nations.filter((n) => n && n.id && n.id !== me && !n.neutral && n.secs.length).map((n) => n.id);
      lords.clear();
      wars.clear();
      for (const n of d.nations) n?.allies.clear();
      d.nations[me].allies.add(al);
      d.nations[al].allies.add(me);
      lords.set(vas, me);
      lords.set(iniv, ini);
      wars.add(akey(me, ini));
      d.setView('dip');
      const cor = (nat) => viewFill({nat}, {});
      return {cores: [me, al, vas, ini, iniv, neu].map(cor), legenda: document.querySelector('#terleg').innerText};
    });
    t(G, 'seis relações, seis cores', new Set(r.cores).size === 6, r.cores.join(' '));
    t(G, 'legenda explica as cores', /Você[^]*Aliados[^]*Seus vassalos[^]*Inimigos[^]*Vassalos de inimigo[^]*Sem guerra/.test(r.legenda), r.legenda);
    await sleep(800);
    await pg.screenshot({path: OUT + 'mapadip.png'});
    t(G, 'sem erros na tela', !errs.length, errs.join(' | '));
  } finally {
    await ctx.close();
  }
}

/* ---------- login com o Google na página da conta (o Google e o serviço de contas são imitados) ---------- */
async function google() {
  const G = 'google',
    ctx = await br.newContext({viewport: {width: 460, height: 680}});
  try {
    const pg = await ctx.newPage(),
      errs = [],
      pedidos = [];
    pageErrors(pg, errs);
    await pg.route('https://accounts.google.com/**', (r) =>
      r.fulfill({
        contentType: 'text/javascript',
        body: 'window.google={accounts:{id:{initialize:(o)=>(window.__cb=o.callback),renderButton:(el)=>{const b=document.createElement("button");b.id="gfalso";b.type="button";b.textContent="Continuar com o Google";b.onclick=()=>window.__cb({credential:"tok"});el.append(b)}}}}',
      }),
    );
    await pg.route('**/api/conta/**', (r) => {
      const op = r.request().url().split('/').pop(),
        b = JSON.parse(r.request().postData() || '{}');
      if (op === 'config') return r.fulfill({json: {google: 'cli'}});
      pedidos.push(b);
      r.fulfill({json: b.user ? {ok: true, user: b.user, passe: 'p', volta: 'http://localhost'} : {ok: false, falta: 'usuario'}});
    });
    await pg.goto(srv.url + 'conta.html');
    await pg.click('#gfalso', {timeout: 8000});
    await pg.waitForSelector('#gexp:not([hidden])', {timeout: 5000});
    t(G, 'primeira vez: pede só o usuário', await pg.evaluate(() => document.querySelector('nav').hidden && document.querySelector('#lrep').hidden));
    await pg.screenshot({path: OUT + 'google.png'});
    await pg.fill('[name=user]', 'googlero');
    await pg.click('#ok');
    await pg.waitForSelector('#fim:not([hidden])', {timeout: 5000});
    t(G, 'entra com o usuário escolhido', (await pg.textContent('#msg')).includes('googlero') && pedidos.at(-1).credencial === 'tok', JSON.stringify(pedidos));
    t(G, 'sem erros', !errs.length, errs.join(' | '));
  } finally {
    await ctx.close();
  }
}

/* ---------- gráfico Mínimo (PC muito fraco): imagem menor, painéis continuam atualizando e a lista de avisos abre ---------- */
async function minimo() {
  const G = 'minimo',
    ctx = await br.newContext({viewport: {width: 1366, height: 768}});
  try {
    const {pg, errs} = await boot(ctx, {eco: true});
    await pg.evaluate(() => document.querySelector('.gfxseg button[data-g="minimo"]').click());
    await pg.waitForTimeout(1500);
    const r = await pg.evaluate(() => ({w: document.querySelector('canvas#cv').width, cls: document.body.className, t: document.querySelector('#htime').textContent}));
    t(G, 'imagem com 65% da resolução', r.w === Math.round(1366 * 0.65), r.w);
    t(G, 'marca o modo leve', /\bminfx\b/.test(r.cls) && /\blowfx\b/.test(r.cls), r.cls);
    await pg.waitForTimeout(3000);
    t(G, 'o tempo do painel continua andando', (await pg.textContent('#htime')) !== r.t, r.t);
    await pg.click('#ntf');
    await pg.waitForTimeout(500);
    t(G, 'lista de avisos aparece ao abrir', await pg.evaluate(() => !!document.querySelector('#ntfl > div')));
    await pg.screenshot({path: OUT + 'minimo.png'});
    await pg.evaluate(() => document.querySelector('.gfxseg button[data-g="alto"]').click());
    t(G, 'voltar para o Alto desfaz', await pg.evaluate(() => !/\bminfx\b/.test(document.body.className)));
    t(G, 'sem erros', !errs.length, errs.join(' | '));
  } finally {
    await ctx.close();
  }
}

/* ---------- rolagem dos cards: desliza até o destino e a barra usa a cor do tema ---------- */
async function rolagem() {
  const G = 'rolagem',
    ctx = await br.newContext({viewport: {width: 1400, height: 860}});
  try {
    const {pg, errs} = await boot(ctx, {eco: true});
    await pg.evaluate(() => {
      const d = document.createElement('div');
      d.id = 'rolat';
      d.style.cssText = 'position:fixed;left:500px;top:200px;width:200px;height:200px;overflow:auto;z-index:99999';
      d.innerHTML = '<div style="height:2000px"></div>';
      document.body.append(d);
      window.__passos = [];
      d.onscroll = () => window.__passos.push(d.scrollTop);
    });
    await pg.mouse.move(600, 300);
    await pg.mouse.wheel(0, 300);
    await sleep(1200);
    const r = await pg.evaluate(() => ({
      passos: window.__passos,
      fim: document.querySelector('#rolat').scrollTop,
      barras: ['', 'light', 'tt-atlas', 'ui-mil', 'ui-car'].map((c) => {
        if (c) document.body.classList.add(c);
        const cor = getComputedStyle(document.querySelector('#rolat')).scrollbarColor;
        if (c) document.body.classList.remove(c);
        return cor;
      }),
    }));
    t(G, 'a rodinha desliza em vários passos até o destino', r.passos.length > 4 && Math.abs(r.fim - 300) <= 1, r.passos.join(' '));
    t(
      G,
      'barra colorida e com trilho transparente em todos os temas',
      r.barras.every((c) => /rgba\(0, 0, 0, 0\)$/.test(c)),
      r.barras.join(' | '),
    );
    t(G, 'sem erros na tela', !errs.length, errs.join(' | '));
  } finally {
    await ctx.close();
  }
}

/* ---------- fim de partida: Voltar ao menu à vista, no PC e no celular, para o anfitrião e para quem só entrou ---------- */
async function fim() {
  const G = 'fim';
  for (const [nome, vp] of [
    ['pc', {width: 1366, height: 768}],
    ['celular deitado', {width: 844, height: 390}],
    ['celular em pé', {width: 390, height: 844}],
  ]) {
    const ctx = await br.newContext({viewport: vp});
    try {
      await ctx.addInitScript(() => {
        const W = window.WebSocket;
        window.WebSocket = class extends W {
          constructor(...a) {
            super(...a);
            window.__ws = this;
          }
        };
      });
      const {pg, errs} = await boot(ctx, {eco: true});
      const acaba = () =>
        pg.evaluate(() => {
          const d = window.__dbg,
            st = d.nations.filter((n) => n && n.id).slice(0, 12);
          window.__ws.onmessage({
            data: JSON.stringify({
              t: 'end',
              win: [d.humanNat],
              lead: d.humanNat,
              pct: 0.41,
              names: ['Teste'],
              shares: [0.41],
              stats: st.map((n) => ({id: n.id, name: n.name, share: 0.1, peak: 0.1, conq: 3, lost: 1, kills: 9, dead: 2, gold: 50, alive: true, pl: 0})),
            }),
          });
        });
      const vis = (id) =>
        pg.evaluate((i) => {
          const e = document.getElementById(i),
            r = e.getBoundingClientRect();
          return (
            r.width > 0 &&
            r.top >= 0 &&
            r.bottom <= innerHeight &&
            r.left >= 0 &&
            r.right <= innerWidth &&
            e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          );
        }, id);
      await acaba();
      await sleep(2800); // o pódio termina de subir
      await pg.screenshot({path: OUT + 'fim-' + vp.width + '.png'});
      t(G, nome + ': Voltar ao menu à vista sem rolar', await vis('endmenu'));
      t(G, nome + ': Nova partida à vista sem rolar', await vis('again'));
      t(
        G,
        nome + ': barras da partida somem',
        await pg.evaluate(() => ['bbar', 'bbuild', 'hud', 'side', 'mini', 'actdrawer'].every((i) => getComputedStyle(document.getElementById(i)).visibility === 'hidden')),
      );
      // rolando até o fim, a última linha da tabela não fica tapada
      t(
        G,
        nome + ': dá para rolar até o fim da tabela',
        await pg.evaluate(() => {
          const e = document.getElementById('end');
          e.scrollTop = 1e6;
          const r = [...document.querySelectorAll('#endstats .stt tr')].pop().getBoundingClientRect();
          e.scrollTop = 0;
          return r.bottom <= innerHeight + 1;
        }),
      );
      t(G, nome + ': Continuar jogando à vista sem rolar', await vis('endcont'));
      const pede = await pg.evaluate(() => {
        const env = window.__ws.send,
          M = [];
        window.__ws.send = (x) => M.push(JSON.parse(x).t);
        document.querySelector('#endcont').click();
        window.__ws.send = env;
        window.__ws.onmessage({data: JSON.stringify({t: 'cont'})});
        return M.includes('cont');
      });
      await sleep(700);
      t(
        G,
        nome + ': continuar volta para a partida',
        pede &&
          (await pg.evaluate(
            () => window.__dbg.phase === 'play' && !document.body.classList.contains('fim') && getComputedStyle(document.getElementById('bbar')).visibility === 'visible',
          )) &&
          !(await pg.isVisible('#end')),
      );
      await pg.screenshot({path: OUT + 'continua-' + vp.width + '.png'});
      await acaba();
      await sleep(400);
      await pg.click('#endmenu');
      await sleep(400);
      t(G, nome + ': volta ao menu', (await pg.isVisible('#create')) && !(await pg.isVisible('#end')) && (await pg.evaluate(() => window.__dbg.phase)) === 'menu');
      t(G, nome + ': as barras voltam na próxima partida', await pg.evaluate(() => !document.body.classList.contains('fim')));
      t(G, nome + ': sem erros na página', !errs.length, errs.join(' | '));
    } catch (e) {
      t(G, nome + ' execução', false, e.message.slice(0, 200));
    }
    await ctx.close();
  }
}

/* ---------- F5: volta sozinho para a sala; sair, link novo e aba nova continuam no menu ---------- */
// tropas, bandeiras e cerca saem de imagens prontas: com o mapa parado quase nada é redesenhado, e o que muda aparece
async function desempenho() {
  const G = 'desenho leve do mapa',
    ctx = await br.newContext({viewport: {width: 1366, height: 768}});
  try {
    const pg = await ctx.newPage(),
      errs = [];
    pageErrors(pg, errs);
    await pg.addInitScript(() => {
      localStorage.setItem('war_gfx', 'alto');
      window.__n = {placa: 0, sombra: 0, cerca: 0};
      const q = CanvasRenderingContext2D.prototype,
        rr = q.roundRect,
        di = q.drawImage;
      q.roundRect = function (...a) {
        __n.placa++;
        return rr.apply(this, a);
      };
      q.drawImage = function (i, ...a) {
        if (this.shadowBlur) __n.sombra++;
        if (i.src && i.src.endsWith('/cerca.png')) __n.cerca++;
        return di.call(this, i, ...a);
      };
    });
    await pg.goto(srv.url);
    await pg.waitForSelector('#create', {timeout: 15000});
    await pg.fill('#pname', 'Teste');
    await pg.click('#create');
    await pg.waitForFunction(() => window.__dbg.phase === 'room', null, {timeout: 30000});
    await pg.evaluate(() => window.__dbg.send({t: 'start'}));
    await pg.waitForFunction(() => window.__dbg.nations.some((n) => n && n.name === 'Rússia'), null, {timeout: 30000});
    await sleep(1000);
    await pg.evaluate(() => (window.__dbg.send({t: 'pick', nat: window.__dbg.nations.find((n) => n && n.name === 'Rússia').id}), window.__dbg.send({t: 'skip'})));
    await pg.waitForFunction(() => window.__dbg.phase === 'play' && window.__dbg.humanNat > 0, null, {timeout: 30000});
    const vai = (k) =>
        pg.evaluate((k) => {
          const d = window.__dbg,
            r = d.nations.find((n) => n && n.name === 'Ucrânia').secs[0];
          Object.assign(d.cam, {k, x: innerWidth / 2 - r.cx * k, y: innerHeight / 2 - r.cy * k});
        }, k),
      // quantos desenhos por quadro, em média, durante 40 quadros
      mede = () =>
        pg.evaluate(
          () =>
            new Promise((ok) => {
              Object.assign(__n, {placa: 0, sombra: 0, cerca: 0});
              let i = 0;
              const f = () => (++i < 40 ? requestAnimationFrame(f) : ok({placa: __n.placa / 40, sombra: __n.sombra / 40, cerca: __n.cerca / 40}));
              requestAnimationFrame(f);
            }),
        ),
      guerra = (on) =>
        pg.evaluate(async (on) => {
          const {wars} = await import('./estado.js'),
            d = window.__dbg,
            eu = d.humanNat;
          clearInterval(window.__g);
          const viz = new Set(
              d.regions
                .filter((r) => r.nat === eu)
                .flatMap((r) => r.adj.map((i) => d.regions[i].nat))
                .filter((n) => n && n !== eu),
            ),
            f = () => viz.forEach((n) => wars[on ? 'add' : 'delete'](eu < n ? eu + ',' + n : n + ',' + eu));
          f();
          window.__g = setInterval(f, 50);
        }, on);
    await vai(6);
    await sleep(2500);
    const a = await mede(),
      f = await pg.evaluate(() => window.__dbg.folhaInfo());
    t(G, 'tropas e bandeiras vão para as folhas', f.figuras > 60 && f.folhas >= 1 && f.folhas <= 8, JSON.stringify(f));
    t(G, 'parado: sem redesenhar placas nem sombras', a.placa < 60 && a.sombra < 5, JSON.stringify(a));
    t(G, 'sem guerra não há cerca', (await pg.evaluate(() => window.__dbg.cercaInfo().trechos)) === 0);
    await guerra(true);
    await pg.waitForFunction(() => window.__dbg.cercaInfo().trechos > 0 && window.__n.cerca > 0, null, {timeout: 8000});
    await sleep(600);
    const b = await mede();
    t(G, 'em guerra e parado: a cerca não é redesenhada', b.cerca < 5, JSON.stringify(b));
    // zoom total para fora e para dentro
    await pg.mouse.move(683, 384);
    for (const d of [120, -120, 120, -120]) for (let i = 0; i < 20; i++) await pg.mouse.wheel(0, d);
    await vai(9);
    await pg.waitForFunction(() => window.__n.cerca > 0, null, {timeout: 5000});
    await sleep(900);
    const c = await mede();
    t(G, 'depois do zoom volta a ficar leve', c.placa < 60 && c.cerca < 5, JSON.stringify(c));
    // número novo aparece: a figura dele entra na folha
    const antes = await pg.evaluate(() => {
      const d = window.__dbg;
      d.regions.filter((r) => r.nat === d.humanNat).forEach((r, i) => (r.armies = 54321 + i));
      return d.folhaInfo().figuras;
    });
    await pg.waitForFunction((n) => window.__dbg.folhaInfo().figuras > n, antes, {timeout: 5000}).catch(() => {});
    t(G, 'tropa que muda de número ganha figura nova', (await pg.evaluate(() => window.__dbg.folhaInfo().figuras)) > antes);
    // setor da fronteira conquistado: a cerca acompanha a divisa nova
    const v0 = await pg.evaluate(() => {
      const d = window.__dbg,
        v = d.cercaInfo().versao,
        r = d.regions.find((r) => r.nat === d.humanNat && r.adj.some((i) => d.regions[i].nat && d.regions[i].nat !== d.humanNat));
      r.nat = d.regions[r.adj.find((i) => d.regions[i].nat && d.regions[i].nat !== d.humanNat)].nat;
      return v;
    });
    t(
      G,
      'setor conquistado: a cerca é refeita',
      await pg
        .waitForFunction((v) => window.__dbg.cercaInfo().versao > v, v0, {timeout: 3000})
        .then(
          () => true,
          () => false,
        ),
    );
    // visão que pinta os setores: cada país ganha contorno e nome
    await pg.evaluate(() => window.__dbg.setView('rec'));
    await vai(3);
    await sleep(2500);
    const v = await pg.evaluate(() => ({c: window.__dbg.divisasInfo().paises, n: window.__dbg.noMapa.nomes.size}));
    t(G, 'visão de recursos: contorno dos países', v.c > 100, JSON.stringify(v));
    t(G, 'visão de recursos: nome em cima dos países', v.n > 8, JSON.stringify(v));
    t(G, 'visão de recursos: sem tropas no mapa', await pg.evaluate(() => window.__dbg.noMapa.num.size === 0));
    await pg.screenshot({path: OUT + 'visao-recursos.png'});
    await pg.evaluate(() => window.__dbg.setView('normal'));
    await guerra(false);
    await sleep(1000);
    // tiro de navio que chega depois do início do quadro (PC engasgado): já congelou o jogo
    const quadros = () =>
      pg.evaluate(async () => {
        const n = window.__q;
        await new Promise((ok) => setTimeout(ok, 700));
        return window.__q - n;
      });
    await pg.evaluate(async () => {
      const q = CanvasRenderingContext2D.prototype,
        g = q.createRadialGradient;
      window.__q = 0;
      window.__falha = 0;
      q.createRadialGradient = function (...a) {
        window.__q++;
        if (window.__falha > 0) {
          window.__falha--;
          throw new Error('falha de teste no desenho');
        }
        return g.apply(this, a);
      };
      const {navyShot, navySet} = await import('./navyui.js'),
        real = performance.now;
      navySet([[999999, window.__dbg.humanNat, 100, 100, 100, 100, 100, 0, 0]]); // sem navio no mapa os tiros não são desenhados
      performance.now = () => real.call(performance) + 400;
      for (const k of [0, 2]) navyShot({a: [100, 100], b: [110, 100], k});
      performance.now = real;
    });
    t(G, 'tiro de navio atrasado não dá erro nem congela', (await quadros()) > 5 && !errs.length, errs[0]);
    await pg.evaluate(() => (window.__falha = 3));
    t(G, 'erro num quadro não congela o jogo', (await quadros()) > 5 && (await pg.evaluate(() => window.__falha)) === 0);
    // trocar o tema não refaz o ruído do oceano
    const temas = await pg.evaluate(async () => {
      const r = [];
      for (let i = 0; i < 4; i++) {
        const a = performance.now();
        dispatchEvent(new KeyboardEvent('keydown', {key: 't'}));
        r.push(Math.round(performance.now() - a));
        await new Promise((ok) => setTimeout(ok, 300));
      }
      return r;
    });
    t(G, 'tecla T troca o tema sem travar', Math.min(...temas) < 200, JSON.stringify(temas));
    t(G, 'fim da guerra: a cerca some', await pg.evaluate(() => ((i) => i.trechos === 0 && i.copias === 0)(window.__dbg.cercaInfo())));
    t(G, 'sem erros na página', errs.length === 0, errs.slice(0, 2).join(' | '));
  } catch (e) {
    t(G, 'fluxo', false, e.message.slice(0, 200));
  }
  await ctx.close();
}
async function aliancas() {
  const G = 'alianças reais',
    ctx = await br.newContext({viewport: {width: 1366, height: 768}});
  try {
    const pg = await ctx.newPage(),
      errs = [];
    pageErrors(pg, errs);
    await pg.goto(srv.url);
    await pg.waitForSelector('#create', {timeout: 15000});
    await pg.fill('#pname', 'Teste');
    t(G, 'criar sala: lista os blocos do mundo atual', /OTAN.*Bélgica.*OTSC.*Rússia/s.test(await pg.evaluate(() => document.querySelector('#halDesc').textContent)));
    await pg.click('#create');
    await pg.waitForFunction(() => window.__dbg.phase === 'room', null, {timeout: 30000});
    await pg.evaluate(() => window.__dbg.send({t: 'start'}));
    await pg.waitForFunction(() => window.__dbg.nations.some((n) => n && n.name === 'Turquia'), null, {timeout: 30000});
    await sleep(1000);
    await pg.evaluate(() => (window.__dbg.send({t: 'pick', nat: window.__dbg.nations.find((n) => n && n.name === 'Turquia').id}), window.__dbg.send({t: 'skip'})));
    await pg.waitForFunction(() => window.__dbg.phase === 'play' && /OTAN/.test(document.querySelector('#allybody').textContent), null, {timeout: 30000});
    t(G, 'painel: uma linha por bloco', (await pg.locator('#allybody .rk').count()) === 3);
    // cards da lateral minimizam, e a dica usa o visual do jogo (sem a caixinha do navegador)
    await pg.addStyleTag({content: '#conts{display:block!important}'}); // sala sem recompensa por continente esconde o card
    for (const id of ['allies', 'conts']) {
      const alt = () => pg.evaluate((i) => document.getElementById(i).offsetHeight, id);
      const h0 = await alt();
      await pg.click('#' + id + 'min');
      const h1 = await alt();
      t(G, id + ': minimiza e guarda a escolha', h1 < h0 && (await pg.evaluate((i) => localStorage.getItem('war.' + i + 'col'), id)) === '1', h0 + ' -> ' + h1);
      await pg.click('#' + id + 'min');
      t(G, id + ': volta ao tamanho', (await alt()) >= h0 - 2);
    }
    await pg.mouse.move(600, 400);
    await pg.hover('#contsmin');
    await sleep(600);
    const dica = await pg.evaluate(() => {
      const d = document.getElementById('dica'),
        r = d.getBoundingClientRect();
      return {t: d.textContent, on: d.style.display === 'block', in: r.left >= 0 && r.right <= innerWidth, nat: document.querySelectorAll('#contsmin[title],#conts[title]').length};
    });
    t(G, 'dica do jogo no lugar da do navegador', dica.on && dica.in && dica.t === 'Minimizar' && !dica.nat, JSON.stringify(dica));
    await pg.hover('#conts h3', {position: {x: 5, y: 8}});
    await sleep(600);
    if (process.env.FOTO) await pg.screenshot({path: process.env.FOTO});
    t(
      G,
      'dica do card fica ao lado, sem cobrir',
      await pg.evaluate(() => document.getElementById('dica').getBoundingClientRect().right <= document.getElementById('conts').getBoundingClientRect().left),
    );
    await pg.mouse.move(600, 400);
    await sleep(100);
    t(G, 'dica some e o texto volta ao elemento', await pg.evaluate(() => document.getElementById('dica').style.display === 'none' && !!document.getElementById('conts').title));
    t(G, 'barra de cima: só a terra do próprio país', !/aliados/.test(await pg.textContent('#hshare')));
    await pg.evaluate(() => window.__dbg.showNatMenu(window.__dbg.nations.find((n) => n && n.name === 'Rússia').id, 500, 150));
    t(G, 'menu de guerra avisa quem defende o país', /5 aliados entram na guerra/.test(await pg.textContent('.defm')));
    t(G, 'sem erros', !errs.length, errs.join());
  } finally {
    await ctx.close();
  }
}
// vassalagem na tela, janelas ao sair, dica da pesquisa, ferro no tema claro e nome do registro de batalhas
// foco num país (só o nome e a bandeira dele) e pontilhado até o destino de uma marcha por etapas
async function foco() {
  const G = 'foco e caminho',
    ctx = await br.newContext({viewport: {width: 1366, height: 768}});
  try {
    await ctx.addInitScript(() => {
      const W = window.WebSocket;
      window.WebSocket = class extends W {
        constructor(...a) {
          super(...a);
          window.__ws = this;
        }
      };
    });
    const {pg, errs} = await boot(ctx, {nat: 'oil'});
    const eu = await pg.evaluate(() => window.__dbg.humanNat);
    const ver = () => pg.evaluate(() => ({nomes: [...window.__dbg.noMapa.nomes], band: [...window.__dbg.noMapa.band], num: [...window.__dbg.noMapa.num]}));
    await pg.mouse.move(600, 380);
    for (let i = 0; i < 12 && (await ver()).band.length < 3; i++) {
      await pg.mouse.wheel(0, i % 2 ? -100 : -200);
      await sleep(400);
    }
    const antes = await ver();
    t(G, 'sem foco: nomes ou bandeiras de vários países', antes.nomes.length > 1 && antes.band.length > 1, JSON.stringify(antes));
    await pg.evaluate(
      (n) => window.__dbg.showNatMenu(n, 420, 150),
      antes.band.find((n) => n !== eu),
    );
    await pg.click('[data-o=focus]');
    await sleep(600);
    const dep = await ver(),
      alvo = antes.band.find((n) => n !== eu);
    t(G, 'com foco: só o país escolhido', [...dep.nomes, ...dep.band, ...dep.num].every((n) => n === alvo) && dep.band.length === 1 && antes.num.length > 1, JSON.stringify(dep));
    await pg.keyboard.press('Escape');
    await sleep(500);
    t(G, 'sem foco de novo: os outros voltam', (await ver()).band.length > 1);
    // proposta de aliança recebida: diz quanto tempo ela dura
    await pg.evaluate((n) => window.__ws.onmessage({data: JSON.stringify({t: 'prop', from: n})}), alvo);
    await sleep(300);
    t(G, 'proposta de aliança mostra a duração', /propõe aliança de 30 ?min/.test(await pg.evaluate(() => document.body.innerText)));
    // manda tropas para um setor a 3 ou mais passos, só por terra própria
    const ok = await pg.evaluate(() => {
      const d = window.__dbg,
        R = d.regions;
      for (const a of R.filter((r) => r.nat === d.humanNat && r.armies > 3)) {
        const dist = new Map([[a.id, 0]]),
          q = [a.id];
        for (const i of q) for (const j of R[i].adj) if (!dist.has(j) && R[j].nat === d.humanNat) (dist.set(j, dist.get(i) + 1), q.push(j));
        const b = q.find((i) => dist.get(i) === 3);
        if (b !== undefined) return (d.send({t: 'send', from: a.id, to: b, p: 0.5}), b);
      }
      return -1;
    });
    await pg.waitForFunction((b) => window.__dbg.marches.some((m) => m.rest && m.rest.at(-1) === b), ok, {timeout: 8000}).catch(() => {});
    t(G, 'a marcha conhece o caminho inteiro até o destino', await pg.evaluate((b) => window.__dbg.marches.some((m) => m.rest && m.rest.at(-1) === b), ok), 'destino ' + ok);
    if (process.env.PRINT) {
      await pg.evaluate((b) => (window.__dbg.cam.x = 683 - window.__dbg.regions[b].cx * window.__dbg.cam.k), ok);
      await pg.evaluate((b) => (window.__dbg.cam.y = 384 - window.__dbg.regions[b].cy * window.__dbg.cam.k), ok);
      await sleep(300);
      await pg.screenshot({path: process.env.PRINT});
    }
    t(G, 'sem erros no navegador', !errs.length, errs.slice(0, 2).join(' | '));
  } finally {
    await ctx.close();
  }
}
async function vassaloInicio() {
  const G = 'começar vassalo',
    ctx = await br.newContext({viewport: {width: 1366, height: 768}});
  try {
    const pg = await ctx.newPage(),
      errs = [];
    pageErrors(pg, errs);
    await pg.goto(srv.url);
    await pg.waitForSelector('#create', {timeout: 15000});
    await pg.fill('#pname', 'Teste');
    await pg.selectOption('#scSel', 'ww2');
    t(G, 'a sala lista os vassalos do cenário', /Japão:.*Manchukuo/s.test(await pg.textContent('#halDesc')));
    await pg.click('#create');
    await pg.waitForFunction(() => window.__dbg.nations?.some((n) => n && n.name.startsWith('Manchukuo')), null, {timeout: 30000});
    await sleep(1000);
    await pg.evaluate(() => (window.__dbg.send({t: 'pick', nat: window.__dbg.nations.find((n) => n && n.name.startsWith('Manchukuo')).id}), window.__dbg.send({t: 'start'})));
    await sleep(700);
    await pg.evaluate(() => window.__dbg.send({t: 'skip'}));
    await pg.waitForFunction(() => /Você é vassalo de Japão/.test(document.querySelector('#askov')?.textContent || ''), null, {timeout: 30000}).catch(() => {});
    t(G, 'aviso na tela ao começar', /Você é vassalo de Japão/.test((await pg.textContent('#askov').catch(() => '')) || ''));
    await pg.click('#askov [data-sim]');
    await pg.evaluate(() => window.__dbg.showNatMenu(window.__dbg.nations.find((n) => n && n.name === 'Japão').id, 420, 150));
    await pg.click('[data-o=ind]');
    await pg.waitForFunction(() => /Independência de Japão/.test(document.querySelector('#askov').textContent), null, {timeout: 8000}).catch(() => {});
    t(G, 'o servidor diz quanto falta para a independência', /tropas e precisa de \d+.*Só dá para se rebelar/s.test(await pg.textContent('#askov')));
    t(G, 'sem erros no navegador', !errs.length, errs.slice(0, 2).join(' | '));
  } finally {
    await ctx.close();
  }
}
async function vassalo() {
  const G = 'vassalagem',
    ctx = await br.newContext({viewport: {width: 1366, height: 768}, acceptDownloads: true, timezoneId: 'America/Sao_Paulo'});
  try {
    const {pg, errs} = await boot(ctx, {nat: 'oil'});
    const vis = (s) => pg.evaluate((s) => getComputedStyle(document.querySelector(s)).display !== 'none', s);
    const eu = await pg.evaluate(() => {
      const d = window.__dbg,
        g = d.nations.filter((n) => n && n.alive && n.id !== d.humanNat).sort((a, b) => b.cells - a.cells);
      return {eu: d.humanNat, l: g[0].id, v: g[3].id, o: g[1].id, nome: g[0].name};
    });
    await pg.evaluate((e) => ((window.__dbg.nations[e.eu].cells = 1), window.__dbg.showNatMenu(e.l, 420, 150)), eu);
    await pg.click('[data-o=vas]');
    await sleep(300);
    t(G, 'pede confirmação e explica', /paga 20%.*rebelar/s.test(await pg.evaluate(() => document.body.innerText)));
    await pg.keyboard.press('Escape');
    await sleep(200);
    await pg.evaluate((e) => (window.__dbg.handle({t: 'wr', a: e.eu, b: e.o, v: 1}), window.__dbg.showNatMenu(e.l, 420, 150)), eu);
    t(G, 'em guerra não aparece a oferta', !(await pg.locator('[data-o=vas]').count()));
    await pg.evaluate((e) => (window.__dbg.handle({t: 'wr', a: e.eu, b: e.o, v: 0}), window.__dbg.handle({t: 'vs', a: e.eu, b: e.l})), eu);
    await sleep(700);
    const rk = await pg.textContent('#rankbody');
    t(G, 'vassalo não vê "Aliar" e vê o suserano', !/Aliar/.test(rk) && /Suserano/.test(rk), rk.slice(0, 200));
    await pg.keyboard.press('g');
    await sleep(500);
    t(G, 'acordos mostra o suserano', new RegExp('VASSALAGEM[^]*' + eu.nome + '[^]*seu suserano').test(await pg.textContent('#dipov')));
    await pg.keyboard.press('Escape');
    await pg.evaluate((e) => (window.__dbg.handle({t: 'vs', a: e.eu, b: 0}), window.__dbg.handle({t: 'vs', a: e.v, b: e.eu})), eu);
    await sleep(700);
    // independência, anexação, financiamento e governo fantoche
    const texto = () => pg.evaluate(() => document.body.innerText);
    const h = (m) => pg.evaluate((m) => window.__dbg.handle(m), m);
    await pg.evaluate((e) => window.__dbg.showNatMenu(e.v, 420, 150), eu);
    t(G, 'suserano pode anexar', (await pg.locator('[data-o=anq]').count()) === 1);
    await h({t: 'anq', v: eu.v, p: 0.35, hu: 0, why: ''});
    await sleep(200);
    t(G, 'anexar mostra o risco', /resistir[^]*35%/.test(await texto()));
    await pg.keyboard.press('Escape');
    await h({t: 'ind', l: eu.l, tem: 40, quer: 120, frac: 0.3, crise: 0.2, apoio: 0.2, why: ''});
    await sleep(200);
    t(G, 'independência mostra o que falta e o apoio', /40 tropas e precisa de 120[^]*crise[^]*20%[^]*rivais/.test(await texto()));
    await pg.keyboard.press('Escape');
    await pg.evaluate(() => (document.querySelector('#ctxmenu').style.display = 'none'));
    await h({t: 'fan', v: eu.o, r: await pg.evaluate((o) => window.__dbg.nations[o].secs.slice(0, 3).map((r) => r.id), eu.o), s: 60});
    await sleep(200);
    t(G, 'escolha entre fantoche e anexar', /Criar vassalo[^]*Anexar tudo/.test(await pg.textContent('#tradeov')));
    await pg.locator('button', {hasText: 'Anexar tudo'}).click();
    await h({t: 'vs', a: eu.v, b: eu.l, k: 2});
    await pg.evaluate((e) => window.__dbg.showNatMenu(e.v, 420, 150), eu);
    t(G, 'rival vê o fantoche e pode financiar', /Governo fantoche de/.test(await pg.textContent('#ctxmenu')) && (await pg.locator('[data-o=fund]').count()) === 1);
    await pg.keyboard.press('Escape');
    await h({t: 'vs', a: eu.v, b: eu.eu});
    await sleep(700);
    t(G, 'suserano vê o vassalo marcado', /Vassalo/.test(await pg.textContent('#rankbody')) && /Aliar/.test(await pg.textContent('#rankbody')));
    const [dl] = await Promise.all([pg.waitForEvent('download', {timeout: 10000}), pg.evaluate(() => document.querySelector('#bbtl').click())]);
    const hora = await pg.evaluate(() => String(new Date().getHours()).padStart(2, '0'));
    t(G, 'registro de batalhas com a hora do jogador', dl.suggestedFilename().split('-')[5] === hora, dl.suggestedFilename());
    await pg.evaluate(() => window.__dbg.handle({t: 'lg', d: 1, x: 'Aviso comprido para conferir se o texto fica atrás dos botões do mapa ou se cabe inteiro na tela'}));
    await sleep(400);
    const ov = await pg.evaluate(() => {
      const a = document.querySelector('#toasts').getBoundingClientRect(),
        b = document.querySelector('#bchat').getBoundingClientRect();
      return a.width && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    });
    t(G, 'aviso não fica atrás dos botões', !ov);
    await pg.mouse.move(500, 300);
    await pg.keyboard.press('q');
    await sleep(600);
    const tip = await pg.evaluate(() => {
      const r = document.querySelector('#rtip').getBoundingClientRect();
      return [r.width, r.left, r.top];
    });
    t(G, 'dica da pesquisa ao lado do mouse', !tip[0] || (tip[1] > 300 && tip[2] > 150), tip.join());
    t(G, 'pesquisa aberta', await vis('#resov'));
    await pg.evaluate(() => window.__dbg.toMenu());
    await sleep(300);
    t(G, 'ao sair, a pesquisa e a dica fecham', !(await vis('#resov')) && !(await vis('#rtip')));
    t(G, 'sem erros', !errs.length, errs.join());
  } finally {
    await ctx.close();
  }
}
async function pausa() {
  const G = 'pausa e Status',
    ctx = await br.newContext({viewport: {width: 1366, height: 768}});
  try {
    const pg = await ctx.newPage(),
      errs = [];
    pageErrors(pg, errs);
    await pg.route('**/api/status', async (r) => (await sleep(500), r.continue()));
    await pg.goto(srv.url);
    await pg.waitForSelector('#create', {timeout: 15000});
    await pg.fill('#pname', 'Teste');
    // Status fechado antes de a resposta chegar
    const st = pg.locator('button:visible', {hasText: 'Status'}).first();
    await st.click();
    await pg.mouse.click(5, 400);
    await sleep(1200);
    t(G, 'abrir Status e fechar logo não dá erro', !errs.length, errs.join());
    await st.click();
    await pg.waitForSelector('#stx');
    await pg.click('#stx');
    t(G, 'Status abre e fecha', !(await pg.$('#stx')));
    // sandbox com o controle de todos os países: o botão pausa e retoma
    await pg.evaluate(() => document.querySelector('#modeSeg [data-m="2"]').click());
    await pg.click('#create');
    await pg.waitForFunction(() => window.__dbg.phase === 'room', null, {timeout: 20000});
    await pg.evaluate(() => window.__dbg.send({t: 'start'}));
    await pg.waitForFunction(() => window.__dbg.phase === 'play', null, {timeout: 20000});
    const tag = (state) =>
      pg
        .waitForSelector('#pausetag', {state, timeout: 5000})
        .then(() => true)
        .catch(() => false);
    await pg.click('#pausebtn');
    t(G, 'sandbox: Pausar pausa', await tag('visible'));
    await pg.click('#pausebtn');
    t(G, 'sandbox: Pausar de novo retoma', await tag('hidden'));
    t(G, 'sem erros', !errs.length, errs.join());
  } finally {
    await ctx.close();
  }
}
// um arrasto só, do interior até o outro lado do mar: as tropas vão ao porto e embarcam sozinhas
async function porto() {
  const G = 'porto',
    ctx = await br.newContext({viewport: {width: 1366, height: 768}});
  try {
    const {pg, errs} = await boot(ctx, {sandbox: true, eco: false});
    const c = await pg.evaluate(async () => {
      const {seaAccess} = await import('./world.js'),
        d = window.__dbg,
        R = d.regions,
        n = d.nations.find((x) => x && x.name === 'Brasil'),
        s = (o) => d.send({t: 'sb', ...o}),
        longe = d.nations.find((x) => x && x.name === 'Angola').secs.find((r) => r.coastal),
        perto = R[n.id && n.secs.find((r) => r.coastal && seaAccess(R, r, longe)).id];
      s({k: 'ctl', nat: n.id});
      s({k: 'gold', nat: n.id, n: 9999999});
      s({k: 'own', r: longe.id, nat: n.id});
      const a = n.secs
        .filter((r) => !r.coastal && !r.adj.includes(perto.id))
        .sort((x, y) => Math.hypot(x.cx - perto.cx, x.cy - perto.cy) - Math.hypot(y.cx - perto.cx, y.cy - perto.cy))[0];
      s({k: 'arm', r: a.id, n: 100});
      return {a: a.id, p: perto.id, b: longe.id, nat: n.id};
    });
    await pg.waitForFunction((c) => window.__dbg.humanNat === c.nat && window.__dbg.regions[c.b].nat === c.nat && window.__dbg.regions[c.a].armies > 90, c, {timeout: 15000});
    await pg.evaluate((c) => {
      const d = window.__dbg,
        [a, b] = [d.regions[c.a], d.regions[c.b]],
        k = 7;
      window.__av = [];
      d.send({t: 'build', r: c.p, b: 'port'});
      Object.assign(d.cam, {k, x: innerWidth / 2 - ((a.cx + b.cx) / 2) * k, y: innerHeight / 2 - ((a.cy + b.cy) / 2) * k});
    }, c);
    await pg.waitForFunction((c) => window.__dbg.regions[c.p].port, c, {timeout: 15000});
    await sleep(800);
    const pos = (id) => pg.evaluate((id) => (({cam, regions}) => [regions[id].cx * cam.k + cam.x, regions[id].cy * cam.k + cam.y])(window.__dbg), id),
      A = await pos(c.a),
      B = await pos(c.b);
    await pg.mouse.move(...A);
    await pg.mouse.down();
    await pg.mouse.move((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, {steps: 5});
    await pg.mouse.move(...B, {steps: 5});
    await pg.mouse.up();
    const viu = (f) =>
      pg
        .waitForFunction(f, c, {timeout: 60000, polling: 100})
        .then(() => true)
        .catch(() => false);
    t(G, 'um arrasto do interior põe as tropas a caminho do porto', await viu((c) => window.__dbg.marches.some((m) => m.sd === c.b)));
    await sleep(300);
    await pg.screenshot({path: OUT + 'porto.png'});
    t(G, 'embarcam no porto sem nova ordem', await viu((c) => window.__dbg.marches.some((m) => m.from === c.p && m.to === c.b)));
    t(G, 'sem erros JS', !errs.length, errs[0]);
  } catch (e) {
    t(G, 'fluxo', false, e.message.slice(0, 160));
  }
  await ctx.close();
}
async function recarrega() {
  const G = 'recarrega',
    ctx = await br.newContext({viewport: {width: 1366, height: 768}}),
    ctxB = await br.newContext();
  const play = (p) => p.waitForFunction(() => window.__dbg && window.__dbg.phase === 'play', null, {timeout: 20000}),
    noMenu = async (p) => (await p.waitForSelector('#create', {timeout: 15000}), await sleep(1500), p.evaluate(() => window.__dbg.phase === 'menu'));
  try {
    const {pg, errs} = await boot(ctx, {eco: true}),
      nat = await pg.evaluate(() => window.__dbg.humanNat),
      url = pg.url();
    for (let i = 0; i < 3; i++) {
      await pg.reload();
      await play(pg);
      await pg.waitForFunction(() => window.__dbg.humanNat > 0, null, {timeout: 15000});
    }
    t(G, 'F5 três vezes: mesma sala, país e anfitrião', (await pg.evaluate(() => window.__dbg.humanNat)) === nat && pg.url() === url && (await pg.isVisible('#savebtn')));
    const b = await ctxB.newPage();
    await b.goto(url + '&go=1&spec=1&nm=Plateia');
    await play(b);
    await b.reload();
    await play(b);
    await sleep(500);
    t(G, 'espectador volta como espectador', (await b.evaluate(() => window.__dbg.humanNat)) === 0 && !(await b.isVisible('#latebtn')));
    // aba nova com o mesmo link: só o convite, sem derrubar a aba que está jogando
    const c = await ctx.newPage();
    await c.goto(url);
    t(G, 'aba nova fica no menu', await noMenu(c));
    t(G, 'a aba que joga não cai', await pg.evaluate(() => window.__dbg.phase === 'play'));
    await c.close();
    await pg.evaluate(() => document.querySelector('#menu').click());
    await pg.click('#askov [data-nao]');
    t(G, 'Sair pergunta antes: cancelar continua na partida', await pg.evaluate(() => window.__dbg.phase === 'play' && window.__dbg.humanNat > 0));
    await pg.evaluate(() => document.querySelector('#menu').click());
    await pg.click('#askov [data-sim]');
    t(G, 'confirmar sai para o menu', await pg.evaluate(() => window.__dbg.phase === 'menu'));
    await pg.reload();
    t(G, 'depois de sair, F5 fica no menu', await noMenu(pg));
    // tutorial: volta no mesmo passo
    await pg.evaluate(() => document.querySelector('#showtut').click());
    await play(pg);
    await pg.waitForSelector('#tut', {state: 'visible'});
    await pg.evaluate(() => document.querySelector('#tutnext').click());
    const passo = await pg.textContent('#tutstep');
    await pg.reload();
    await play(pg);
    await pg.waitForSelector('#tut', {state: 'visible', timeout: 8000}).catch(() => {});
    t(G, 'tutorial volta no mesmo passo', /^Passo [2-9]/.test(passo) && (await pg.textContent('#tutstep')) === passo && (await pg.isVisible('#tut')), passo);
    // sala que não existe mais: menu com o motivo, sem ficar preso
    await pg.evaluate(() => {
      const a = JSON.parse(sessionStorage.war_aqui);
      sessionStorage.war_aqui = JSON.stringify({...a, id: 'zzzz9'});
      history.replaceState(null, '', '/?r=zzzz9');
      addEventListener('pagehide', () => (sessionStorage.war_aqui = JSON.stringify({...a, id: 'zzzz9'})));
    });
    await pg.reload();
    await pg.waitForFunction(() => /inexistente/.test(document.querySelector('#menumsg').textContent), null, {timeout: 15000});
    t(G, 'sala apagada: menu com o motivo', await pg.isVisible('#menuov'));
    t(G, 'sem erros na página', !errs.length, errs.join(' | '));
  } catch (e) {
    t(G, 'execução', false, e.message.slice(0, 200));
  }
  await ctx.close();
  await ctxB.close();
}

/* ---------- menu sem chat/zoom, cores da Pesquisa iguais à legenda, atalhos trocáveis ---------- */
// ⚙ › Áudio: volume, mudo e ouvir de cada efeito; fica guardado e vale de verdade no som
async function sons() {
  const um = async (w, h, toque) => {
    const G = `sons ${w}x${h}`,
      ctx = await br.newContext({viewport: {width: w, height: h}, hasTouch: !!toque, isMobile: !!toque});
    try {
      const pg = await ctx.newPage(),
        errs = [];
      pg.on('pageerror', (e) => errs.push(e.message));
      const abre = async () => {
        await pg.goto(srv.url);
        await pg.waitForSelector('#create', {timeout: 15000});
        await sleep(500);
        await pg.evaluate(() => {
          document.querySelector('#bgear').click();
          document.querySelector('#gtabs [data-t="aud"]').click();
        });
        await sleep(300);
      };
      const au = (f, a) => pg.evaluate(`import('/audio.js').then((m) => (${f})(m, ${JSON.stringify(a ?? null)}))`),
        linha = (id) => pg.locator(`.som[data-som="${id}"]`);
      await abre();
      const falta = await au((m) => Object.keys(m.SFX).filter((k) => k !== 'drum' && !m.EFEITOS[k]));
      t(G, 'todo efeito do jogo está na lista', !falta.length && (await pg.locator('.som').count()) >= 23, falta.join());
      const vaza = await pg.evaluate(() => {
        const L = document.querySelector('#sonlist').getBoundingClientRect();
        return [...document.querySelectorAll('.som *')]
          .filter((e) => e.getBoundingClientRect().right > L.right + 1 || e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.outerHTML.slice(0, 80));
      });
      t(G, 'nada sai da lista', !vaza.length, vaza.slice(0, 3).join(' | '));
      await linha('send').locator('[data-mudo]').click();
      await linha('boom').locator('input').fill('40');
      t(G, 'mudo e volume aparecem na linha', (await linha('send').locator('output').textContent()) === 'mudo' && (await linha('boom').locator('output').textContent()) === '40%');
      const toca = () =>
        au((m) => {
          m.AU.t = {};
          m.sfx('send');
          m.sfx('boom');
          return [!!m.AU.t.send, !!m.AU.t.boom];
        });
      t(G, 'mudo cala só aquele efeito', (await toca()).join() === 'false,true');
      await linha('guerra.mp3').locator('[data-ouvir]').click();
      t(G, 'botão de ouvir toca o som', await au((m) => !!m.AU.t['guerra.mp3']));
      await pg.screenshot({path: OUT + `sons_${w}.png`});
      await abre();
      t(G, 'fica guardado ao recarregar', (await linha('send').locator('output').textContent()) === 'mudo' && (await linha('boom').locator('input').inputValue()) === '40');
      await linha('send').locator('[data-mudo]').click();
      t(G, 'mudo de novo religa no volume de antes', (await linha('send').locator('output').textContent()) === '100%');
      await pg.click('#sonrst');
      t(G, 'tudo em 100% de novo', (await linha('boom').locator('output').textContent()) === '100%');
      t(G, 'sem erros JS', !errs.length, errs[0]);
    } finally {
      await ctx.close();
    }
  };
  await Promise.all([um(1366, 768), um(390, 800, 1)]);
}
async function teclas() {
  const G = 'teclas',
    ctx = await br.newContext({viewport: {width: 1440, height: 860}});
  try {
    const m = await ctx.newPage();
    await m.goto(srv.url);
    await m.waitForSelector('#create', {timeout: 15000});
    await sleep(500);
    const ve = (pg, ids) => pg.evaluate((l) => l.map((i) => document.getElementById(i).offsetWidth > 0), ids);
    t(G, 'menu inicial sem chat nem zoom', !(await ve(m, ['bchat', 'bzout', 'bzin'])).includes(true));
    t(G, 'menu inicial mantém a engrenagem', (await ve(m, ['bgear']))[0]);
    await m.close();

    const {pg, errs} = await boot(ctx, {eco: true});
    t(G, 'na partida, chat e zoom aparecem', !(await ve(pg, ['bchat', 'bzout', 'bzin'])).includes(false));
    await pg.keyboard.press('q');
    await sleep(300);
    const aberta = () => pg.evaluate(() => getComputedStyle(document.getElementById('resov')).display !== 'none');
    t(G, 'Q abre a Pesquisa', await aberta());
    const cor = await pg.evaluate(() => {
      const B = document.body,
        antes = B.className,
        ruim = [],
        n = document.querySelector('#resbody .rn'),
        cl = n.className,
        bc = (e) => getComputedStyle(e).borderTopColor;
      n.style.transition = 'none'; // sem isso a cor lida é a do meio da animação
      for (const tema of ['', 'light', 'tt-atlas', 'ui-mil', 'ui-car']) {
        B.className = antes + ' ' + tema;
        const cores = [
          ['done', '.lg.d'],
          ['next', '.lg.n'],
          ['next ok', '.lg.n'],
          ['lock', '.lg.l'],
        ].map(([c, l]) => {
          n.className = 'rn ' + c;
          const a = bc(n);
          if (a !== bc(document.querySelector('#resbody ' + l))) ruim.push((tema || 'padrão') + ':' + c);
          return a;
        });
        if (new Set(cores).size !== 3) ruim.push((tema || 'padrão') + ':cores repetidas');
      }
      n.style.transition = '';
      n.className = cl;
      B.className = antes;
      return ruim;
    });
    t(G, 'cores da Pesquisa iguais à legenda nos 5 temas', !cor.length, cor.join(','));
    await pg.keyboard.press('Escape');

    // trocar: Pesquisa passa para K e Q deixa de funcionar
    const abre = async () => {
      if (!(await ve(pg, ['gearbox']))[0]) await pg.click('#bgear');
      await pg.click('#gtabs [data-t="play"]');
    };
    const usa = async (k) => {
      await pg.keyboard.press('Escape');
      await pg.keyboard.press(k);
      await sleep(250);
      const r = await aberta();
      await pg.keyboard.press('Escape');
      return r;
    };
    await abre();
    await pg.click('#keylist [data-key="q"]');
    await pg.keyboard.press('k');
    t(G, 'tecla nova vale', await usa('k'));
    t(G, 'tecla antiga não vale mais', !(await usa('q')));
    t(G, 'dica do botão mostra a tecla nova', await pg.evaluate(() => /Atalho: K\./.test(document.getElementById('bres').title || document.getElementById('bres').dataset.tip)));
    // conflito: Acordos recebe K, então Pesquisa fica com G
    await abre();
    await pg.click('#keylist [data-key="g"]');
    await pg.keyboard.press('k');
    t(G, 'tecla repetida troca entre as duas ações', await usa('g'));
    // desligar tudo; Esc continua
    await abre();
    await pg.click('#keysw [data-k="0"]');
    t(G, 'desligados: nenhuma letra age', !(await usa('g')) && !(await usa('q')));
    const pc = () => pg.evaluate(() => document.querySelector('#pcts .on')?.dataset.p);
    const p0 = await pc();
    await pg.keyboard.press('9');
    t(G, 'desligados: números não mudam a %', p0 === (await pc()));
    const two = await boot(ctx, {eco: true});
    await two.pg.keyboard.press('g');
    await sleep(250);
    t(G, 'a escolha fica salva', await two.pg.evaluate(() => getComputedStyle(document.getElementById('resov')).display === 'none' && JSON.parse(localStorage.war_keys).off));
    t(G, 'sem erros JS', !errs.length && !two.errs.length, errs[0] || two.errs[0]);
  } catch (e) {
    t(G, 'fluxo', false, e.message.slice(0, 200));
  }
  await ctx.close();
}

// tutorial: monta a partida sozinho, todos os passos cabem na tela e as ações novas são reconhecidas
async function tutorial() {
  for (const [nome, vp, toque] of [
    ['pc', {width: 1300, height: 800}, false],
    ['celular', {width: 390, height: 844}, true],
  ]) {
    const G = 'tutorial ' + nome,
      ctx = await br.newContext({viewport: vp, ...(toque ? {hasTouch: true, isMobile: true} : {})});
    try {
      const pg = await ctx.newPage(),
        errs = [];
      pageErrors(pg, errs);
      await pg.goto(srv.url);
      await pg.waitForSelector('#create', {timeout: 15000});
      await pg.evaluate(() => document.querySelector('#showtut').click());
      await pg.waitForFunction(() => window.__dbg?.phase === 'play' && document.querySelector('#tut').style.display === 'block', null, {timeout: 30000});
      const passo = () => pg.evaluate(() => document.querySelector('#tutstep').textContent),
        clica = (id) => pg.evaluate((i) => document.querySelector(i).click(), id),
        total = +(await passo()).split(' ').pop(),
        vistos = [];
      for (let i = 1; i <= total; i++) {
        const c = await pg.evaluate(() => {
          const e = document.querySelector('#tut'),
            b = e.getBoundingClientRect();
          return {
            x: document.querySelector('#tuttxt').textContent,
            fit: b.top >= 0 && b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight * 0.75,
            r: [b.top, b.bottom].map(Math.round).join('-'),
          };
        });
        vistos.push(c.x);
        t(G, 'passo ' + i + ' cabe na tela', c.fit, c.r);
        if (i < total) await clica('#tutnext');
      }
      t(G, 'chega ao último passo', (await passo()) === `Passo ${total} de ${total}`, await passo());
      for (const p of ['Redistribuir', 'desenhe', 'Impor exigências', 'segure 1 segundo', 'limite de tempo', 'Versões'])
        t(
          G,
          'explica: ' + p,
          vistos.some((x) => x.toLowerCase().includes(p.toLowerCase())),
        );
      // ações reconhecidas: volta ao passo, age e espera avançar sozinho
      const ir = async (txt) => {
          // sem o emoji do começo: ele pode virar ícone na tela
          const n = vistos.findIndex((x) => x.replace(/^[^\p{L}]+/u, '').startsWith(txt));
          if (n < 0) throw new Error('passo não encontrado: ' + txt); // senão voltaria para sempre no passo 1
          while (+(await passo()).split(' ')[1] > n + 1) await clica('#tutprev');
          return n + 1;
        },
        avanca = (n) =>
          pg
            .waitForFunction((k) => document.querySelector('#tutstep').textContent.startsWith('Passo ' + k + ' '), n + 1, {timeout: 6000})
            .then(
              () => true,
              () => false,
            );
      let n = await ir('Fazenda');
      await pg.evaluate(() => {
        const d = window.__dbg,
          r = d.regions.find((x) => x.nat === d.humanNat);
        d.send({t: 'build', r: r.id, b: 'fort'});
      });
      await sleep(1800);
      t(G, 'fortaleza não pula o passo da fazenda', (await passo()).startsWith('Passo ' + n + ' '), await passo());
      await pg.evaluate(() => {
        const d = window.__dbg,
          r = d.regions.find((x) => x.nat === d.humanNat);
        d.send({t: 'build', r: r.id, b: 'farm'});
      });
      t(G, 'fazenda conclui o passo', await avanca(n), await passo());
      n = await ir('Construir');
      await sleep(2200);
      t(G, 'voltar a um passo já cumprido não avança sozinho', (await passo()).startsWith('Passo ' + n + ' '), await passo());
      n = await ir('Redistribuir');
      await pg.evaluate(() => window.__dbg.send({t: 'redist'}));
      t(G, 'redistribuir conclui o passo', await avanca(n), await passo());
      n = await ir('Vários setores');
      if (!toque) {
        await pg.keyboard.press('Escape');
        await pg.evaluate(() => {
          const d = window.__dbg;
          for (const r of d.regions.filter((x) => x.nat === d.humanNat).slice(0, 3)) d.multi.add(r.id);
        });
        t(G, 'selecionar vários conclui o passo', await avanca(n), await passo());
      }
      t(G, 'sem erros JS', !errs.length, errs[0]);
    } catch (e) {
      t(G, 'fluxo', false, e.message.slice(0, 200));
    }
    await ctx.close();
  }
}

// o site oficial (endereço .workers.dev atendido pelo servidor de teste): versão no menu, consultas inúteis e recusa de sala
async function site() {
  const G = 'site',
    base = 'https://teste.workers.dev/';
  for (const [nome, width, height] of [
    ['pc', 1366, 768],
    ['celular', 375, 812],
    ['celular deitado', 812, 375],
  ]) {
    const ctx = await br.newContext({viewport: {width, height}, serviceWorkers: 'block'}),
      pedidos = [];
    try {
      await ctx.route(base + '**', async (r) => {
        const q = r.request(),
          p = q.url().slice(base.length);
        pedidos.push(p);
        if (p === 'api/rooms' && q.method() === 'POST') return r.fulfill({status: 429, contentType: 'application/json', body: '{"err":"Muitas salas criadas em pouco tempo."}'});
        const x = await fetch(srv.url + p);
        await r.fulfill({status: x.status, contentType: x.headers.get('content-type') || 'text/plain', body: Buffer.from(await x.arrayBuffer())});
      });
      const pg = await ctx.newPage();
      await pg.goto(base);
      await pg.waitForSelector('#create', {timeout: 15000});
      await sleep(1500);
      const m = await pg.evaluate(() => ({
        v: document.querySelector('#vtag').textContent,
        solta: [...document.querySelectorAll('#sitever')].some((e) => e.checkVisibility()),
        linhas: Math.round(
          document.querySelector('#madv summary>span').getBoundingClientRect().height / parseFloat(getComputedStyle(document.querySelector('#madv summary>span')).fontSize),
        ),
        lateral: document.documentElement.scrollWidth > innerWidth,
      }));
      t(G, nome + ': versão ao lado do nome do jogo', /^v\d+\.\d+\.\d+/.test(m.v), m.v);
      t(G, nome + ': versão não fica solta sobre a tela', !m.solta);
      t(G, nome + ': título das opções avançadas numa linha só', m.linhas <= 1, m.linhas);
      t(G, nome + ': sem rolagem lateral', !m.lateral);
      t(G, nome + ': não consulta o servidor de casa', !pedidos.some((p) => p.startsWith('api/serverinfo')));
      await pg.evaluate(() => {
        document.querySelector('#pname').value = 'Teste';
        document.querySelector('#create').click();
      });
      await sleep(1200);
      const c = await pg.evaluate(() => ({trava: document.querySelector('#create').disabled, msg: document.body.innerText.includes('Muitas salas')}));
      t(G, nome + ': sala recusada mostra o motivo e libera o botão', !c.trava && c.msg, JSON.stringify(c));
      await pg.evaluate(() => (document.querySelector('#gearbox').style.display = 'flex'));
      const g = await pg.evaluate(() => {
        const a = document.querySelector('#sitever').getBoundingClientRect(),
          b = document.querySelector('#gearbox').getBoundingClientRect();
        return a.height > 0 && a.bottom <= b.bottom + 1 && a.top >= b.top;
      });
      t(G, nome + ': versão aparece no rodapé da engrenagem', g);
      if (process.env.FOTO) await pg.screenshot({path: process.env.FOTO + '/site-' + nome.replace(/ /g, '-') + '.png'});
    } catch (e) {
      t(G, nome, false, e.message.slice(0, 160));
    }
    await ctx.close();
  }
}

/* ---------- ícones coloridos no lugar dos emojis (cores.js) ---------- */
// vários alvos: marca por clique e por desenho, divide as tropas numa ordem só
async function alvos() {
  const um = async (nome, vp, toque) => {
    const G = 'alvos ' + nome,
      ctx = await br.newContext({viewport: vp, ...(toque ? {hasTouch: true, isMobile: true} : {})});
    try {
      await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => document.body.classList.add('rotok')));
      const {pg, errs} = await boot(ctx, {nat: 'oil'}),
        cdp = await ctx.newCDPSession(pg),
        tq = (type, ps) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: ps.map(([x, y], id) => ({x, y, id}))}),
        n = () => pg.evaluate(() => window.__dbg.MV.alv.size),
        cx = vp.width / 2,
        cy = vp.height * 0.4,
        raio = toque ? 100 : 170,
        toca = async (x, y) => {
          if (toque) {
            await tq('touchStart', [[x, y]]);
            await sleep(80);
            await tq('touchEnd', []);
          } else await pg.mouse.click(x, y);
          await sleep(400);
        },
        aperta = async (s) => {
          const b = await (await pg.waitForSelector(s, {state: 'visible', timeout: 5000})).boundingBox();
          await toca(b.x + b.width / 2, b.y + b.height / 2);
        };
      // fronteira: um setor seu com vizinho estrangeiro no meio da tela
      const [id, al] = await pg.evaluate(() => {
        const d = window.__dbg,
          china = d.nations.findIndex((n) => n && n.name === 'China'),
          vale = (r) => r.nat === china,
          a = d.regions.filter((r) => r.nat === d.humanNat && r.adj.some((i) => vale(d.regions[i]))).sort((x, y) => y.cells.length - x.cells.length)[0],
          b = d.regions[a.adj.find((i) => vale(d.regions[i]))];
        d.handle({t: 'wr', a: d.humanNat, b: b.nat, v: 1}); // só na tela: a trégua inicial não deixa declarar guerra
        return [a.id, b.id];
      });
      const centra = async (i) => {
        await pg.evaluate(
          ([i, cx, cy]) => {
            const d = window.__dbg,
              r = d.regions[i];
            d.cam.k = 9;
            d.cam.x = cx - r.cx * 9;
            d.cam.y = cy - r.cy * 9;
          },
          [i, cx, cy],
        );
        await sleep(600);
      };
      await centra(id);
      await toca(cx, cy);
      await centra(al);
      await aperta('#mvalvo');
      t(G, 'botão abre a escolha dos alvos', await pg.evaluate(() => document.body.classList.contains('alvos')));
      await toca(cx, cy);
      t(G, 'toque marca o alvo', (await pg.evaluate(() => [...window.__dbg.MV.alv].join())) === String(al));
      await toca(cx, cy);
      t(G, 'outro toque desmarca', (await n()) === 0);
      const roda = Array.from({length: 17}, (_, i) => [cx + raio * Math.cos((i * Math.PI) / 8), cy + raio * Math.sin((i * Math.PI) / 8)]);
      if (toque) {
        await tq('touchStart', [roda[0]]);
        for (const q of roda.slice(1)) await tq('touchMove', [q]);
        await tq('touchEnd', []);
      } else {
        await pg.mouse.move(...roda[0]);
        await pg.mouse.down();
        for (const q of roda.slice(1)) await pg.mouse.move(...q, {steps: 3});
        await pg.mouse.up();
      }
      await sleep(400);
      const q = await pg.evaluate(() => {
        const d = window.__dbg;
        return {n: d.MV.alv.size, meus: [...d.MV.alv].filter((i) => d.regions[i].nat === d.humanNat).length, tx: document.querySelector('#mvtxt').textContent};
      });
      t(G, 'desenho marca vários alvos, nenhum seu', q.n > 1 && !q.meus && q.tx.includes(q.n + ' alvos'), JSON.stringify(q));
      const fora = await pg.evaluate(() =>
        ['#mvbar', '#alvgo', '#mvx', '#sendp'].filter((s) => {
          const r = document.querySelector(s).getBoundingClientRect();
          return !r.width || r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1;
        }),
      );
      t(G, 'barra e porcentagem visíveis e dentro da tela', !fora.length, fora.join());
      await pg.screenshot({path: 'scripts/ui-out/alvos-' + nome + '.png'});
      await pg.evaluate(() => {
        const W = WebSocket.prototype,
          o = W.send;
        window.__env = [];
        W.send = function (x) {
          window.__env.push(x);
          return o.call(this, x);
        };
      });
      await aperta('#alvgo');
      const env = (await pg.evaluate(() => window.__env)).map((x) => JSON.parse(x)).filter((m) => m.t === 'grupo');
      t(
        G,
        'uma ordem só com todos os alvos',
        env.filter((m) => !m.more).length === 1 && env.flatMap((m) => m.to || []).length === q.n && env.flatMap((m) => m.fm || []).includes(id),
        JSON.stringify(env).slice(0, 200),
      );
      t(G, 'modo encerra depois de enviar', await pg.evaluate(() => !document.body.classList.contains('alvos')));
      if (!toque) {
        await pg.keyboard.press('x');
        await sleep(200);
        const on = await pg.evaluate(() => document.body.classList.contains('alvos'));
        await pg.keyboard.press('Escape');
        await sleep(200);
        t(G, 'X abre e Esc fecha sem perder a seleção', on && (await pg.evaluate(() => !document.body.classList.contains('alvos') && !!window.__dbg.selReg)));
      }
      t(G, 'sem erros', !errs.length, errs.slice(0, 2).join(' | '));
    } finally {
      await ctx.close();
    }
  };
  await Promise.all([um('pc', {width: 1300, height: 800}), um('celular', {width: 390, height: 844}, true)]);
}
async function icones() {
  const G = 'icones';
  await Promise.all(
    [
      ['', ['caminhao']],
      ['ww1', ['canhao', 'trem']],
      ['nap', ['cavalaria', 'carroca']],
    ].map(async ([sc, quer]) => {
      const ctx = await br.newContext({viewport: {width: 1300, height: 800}}),
        nm = sc || 'atual';
      try {
        const {pg, errs} = await boot(ctx, {sc, eco: true});
        await pg.keyboard.press('q');
        await sleep(500);
        const r = await pg.evaluate(() => {
          const usos = [...document.querySelectorAll('svg.em use')].filter((u) => u.getBoundingClientRect().width > 8);
          return {
            tem: usos.map((u) => u.getAttribute('href').slice(5)),
            soltos: usos.filter((u) => !document.querySelector(u.getAttribute('href'))).length,
          };
        });
        t(G, nm + ': pesquisa com os ícones coloridos', quer.every((k) => r.tem.includes(k)) && !r.soltos, JSON.stringify(r));
        const av = await pg.evaluate(async () => {
          const d = document.createElement('div');
          d.textContent = '🚶👑🚚🚂🛒💣🐎';
          document.body.append(d);
          await new Promise((k) => setTimeout(k, 60));
          const o = [d.textContent, d.querySelectorAll('svg.em').length];
          d.remove();
          return o;
        });
        t(G, nm + ': os 7 emojis viram ícone', av[0] === '' && av[1] === 7, JSON.stringify(av));
        const emo = await pg.evaluate(() => {
          const o = [],
            w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          while (w.nextNode())
            if (!w.currentNode.parentElement.closest('script,style,#chlog') && /[\u{1F300}-\u{1FAFF}]/u.test(w.currentNode.nodeValue))
              o.push(w.currentNode.nodeValue.trim().slice(0, 40));
          return o;
        });
        t(G, nm + ': nenhum emoji sobrando na tela', !emo.length, emo.join(' | '));
        if (!sc) {
          await pg.setViewportSize({width: 844, height: 390});
          const p = await pg.evaluate(() => {
            const e = document.getElementById('pausetag');
            e.style.display = 'block';
            const b = e.querySelector('svg')?.getBoundingClientRect();
            return [b?.width, b?.height, getComputedStyle(e, '::before').content];
          });
          t(G, 'pausa no celular deitado usa o ícone', p[0] === 15 && p[1] === 15 && p[2] === 'none', JSON.stringify(p));
        }
        t(G, nm + ': sem erros', !errs.length, errs.join(' | '));
      } catch (e) {
        t(G, nm + ': fluxo', false, String(e).slice(0, 200));
      } finally {
        await ctx.close();
      }
    }),
  );
}

const SCS = ['nap', 'ww1', 'ww2', ''];
// tanques e artilharia: botões no painel do setor, compra e marca no mapa
async function tropas() {
  const G = 'tropas',
    ctx = await br.newContext({viewport: {width: 1300, height: 800}});
  try {
    const {pg, errs} = await boot(ctx, {sc: 'ww2', sandbox: true});
    const id = await pg.evaluate(() => {
      const d = window.__dbg,
        r = d.regions.filter((r) => r.nat === d.humanNat).sort((a, b) => b.cells.length - a.cells.length)[0];
      return r.id;
    });
    await focus(pg, id, 9);
    await sleep(500);
    await pg.mouse.click(650, 400); // o painel abre com um clique no setor
    await sleep(500);
    await pg.waitForSelector('[data-cat="atk"]', {timeout: 15000, state: 'attached'});
    await pg.evaluate(() => document.querySelector('[data-cat="atk"]').click());
    for (const k of ['tk', 'art']) {
      const sel = `[data-equip="${k}"]`;
      await pg.waitForSelector(sel, {timeout: 15000, state: 'attached'});
      const dica = await pg.evaluate((s) => {
        const e = document.querySelector(s);
        return e.title || e.dataset.t0 || e.dataset.tip || '';
      }, sel);
      t(G, 'card do mouse mostra dano e custo: ' + k, /baixas −|Dano: \d+%/.test(dica) && /Custo: \d+ de ouro/.test(dica) && dica.split('\n').every((l) => l.length < 70), dica);
      await pg.waitForSelector(sel, {timeout: 15000, state: 'attached'});
      await pg.evaluate((s) => document.querySelector(s).click(), sel);
      await pg.waitForFunction(([i, k]) => window.__dbg.regions[i][k] >= 1, [id, k], {timeout: 15000}).catch(() => {});
      t(G, 'compra pela categoria Ataque: ' + k, (await pg.evaluate(([i, k]) => window.__dbg.regions[i][k], [id, k])) >= 1);
    }
    await sleep(600);
    await pg.screenshot({path: OUT + 'tropas.png'});
    for (const k of ['tk', 'art']) {
      await pg.hover(`#bpop [data-equip="${k}"]`, {force: true});
      await sleep(500);
      await pg.screenshot({path: OUT + `dica-${k}.png`});
      const c = await pg.evaluate(() => [
        document.querySelectorAll('#bbtip .cst').length,
        /de (ouro|ferro)/.test(document.querySelector('#bbtip').textContent),
        document.querySelectorAll('#bpop .bm svg').length,
      ]);
      t(G, 'custos com ícone no card e nos botões: ' + k, c[0] > 0 && !c[1] && c[2] > 0, c.join());
    }
    // dicas do navegador com custo viram card do jogo, e o title volta ao sair
    await pg.evaluate(() => {
      const b = document.createElement('button');
      b.id = 'tstc';
      b.title = 'Integrar: 60 de ouro + 5 de ferro';
      b.style.cssText = 'position:fixed;left:600px;top:300px;width:80px;height:40px;z-index:99';
      document.body.appendChild(b);
    });
    await pg.mouse.move(640, 320);
    await sleep(600);
    const card = () =>
      pg.evaluate(() => [document.querySelector('#dica').offsetWidth > 0, document.querySelectorAll('#dica .cst').length, document.querySelector('#tstc').title.length > 0].join());
    const dentro = await card();
    await pg.mouse.move(650, 200);
    await sleep(200);
    const fora = await card();
    t(G, 'dica com custo vira card com ícones', dentro === 'true,2,false' && fora.startsWith('false') && fora.endsWith('true'), dentro + ' / ' + fora);
    await pg.evaluate(() => document.querySelector('#tstc').remove());
    await pg.hover('#bbuild [data-rc]', {force: true}).catch(() => {});
    await sleep(400);
    await pg.screenshot({path: OUT + 'dica-rec.png'});
    await pg.mouse.move(650, 200);
    // barra de envio: desligar e escolher a quantidade
    const lv = () => pg.evaluate(() => [...document.querySelectorAll('#levar .lv')].map((e) => e.querySelector('b').textContent + (e.classList.contains('off') ? ' off' : '')));
    const clica = async (k, a) => {
      await pg.evaluate(([k, a]) => document.querySelector(`#levar [data-lv="${k}"][data-a="${a}"]`).click(), [k, a]);
      await sleep(400);
    };
    await sleep(400);
    t(G, 'barra de envio mostra tanques e artilharia', (await lv()).length === 2, (await lv()).join(' | '));
    await clica('tk', 'liga');
    await clica('art', '1');
    const v = await lv();
    t(G, 'desligar o tanque e levar a artilharia', v[0] === '0/1 off' && v[1] === '1/1', v.join(' | '));
    await pg.screenshot({path: OUT + 'levar.png'});
    // construção avariada: durabilidade no painel e botão de reparar
    await pg.evaluate((i) => Object.assign(window.__dbg.regions[i], {fort: true, dur: {fort: 60}}), id);
    await sleep(1500);
    const av = await pg.evaluate(() => ({x: document.querySelector('#secbody, #sector')?.innerText || document.body.innerText, b: !!document.querySelector('[data-recon]')}));
    t(G, 'painel mostra a durabilidade da construção avariada e o reparo', /Fortaleza\s+60%/i.test(av.x) && av.b, av.x.slice(0, 200));
    await pg.screenshot({path: OUT + 'avaria.png'});
    // o card de propostas fica parado ao lado do painel, mesmo com o sistema reduzindo animações
    await pg.emulateMedia({reducedMotion: 'reduce'});
    await pg.addStyleTag({content: '#props{display:flex!important}'});
    await pg.evaluate(() => (document.querySelector('#props').innerHTML = '<div class="pi">Lituânia propõe um tratado de não agressão (30 min)</div>'));
    await sleep(900);
    const pos = [];
    for (let i = 0; i < 20; i++) {
      pos.push(
        await pg.evaluate(() => {
          const a = document.querySelector('#props').getBoundingClientRect(),
            b = document.querySelector('#secinfo').getBoundingClientRect();
          return [Math.round(a.left), Math.round(a.top), a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top];
        }),
      );
      await sleep(130);
    }
    const lugares = [...new Set(pos.map((v) => v.join()))];
    t(G, 'card de propostas não pula nem cobre o painel', lugares.length === 1 && !pos[0][2], lugares.join(' / '));
    // com a faixa do evento aberta: nem em cima dela, nem em cima do painel
    await pg.addStyleTag({content: '#evbar{display:flex!important}'});
    await pg.evaluate(
      () => (document.querySelector('#evbar').innerHTML = '<b>Inverno rigoroso</b> · tropas -25% · Europa e Ásia · <b>1:39</b> restantes <button class="alt">Ver no mapa</button>'),
    );
    await sleep(900);
    const cob = await pg.evaluate(() => {
      const a = document.querySelector('#props').getBoundingClientRect();
      return ['#evbar', '#secinfo', '#hud'].filter((q) => {
        const b = document.querySelector(q).getBoundingClientRect();
        return b.height && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      });
    });
    t(G, 'card de propostas não cobre a faixa do evento', !cob.length, cob.join(' '));
    await pg.screenshot({path: OUT + 'propostas-pos.png'});
    // muitos setores selecionados: uma mensagem leva todos (antes, passando de 40, o servidor descartava o resto)
    const lote = await pg.evaluate(async () => {
      const {sendTroopsMany} = await import('./rede.js'),
        d = window.__dbg,
        L = d.nations[d.humanNat].secs.filter((r) => r.armies > 2).slice(0, 60),
        env = WebSocket.prototype.send,
        M = [];
      WebSocket.prototype.send = function (x) {
        M.push(JSON.parse(x));
      };
      const n = sendTroopsMany(L.slice(1), L[0], 1);
      WebSocket.prototype.send = env;
      const s = M.filter((m) => m.t === 'send');
      return [L.length - 1, n, s.length, s[0] && s[0].rs.length];
    });
    t(G, 'envio de muitos setores vai numa mensagem só', lote[0] > 10 && lote[1] === lote[0] && lote[2] === 1 && lote[3] === lote[0], lote.join());
    // clicar no setor inimigo vizinho da artilharia mostra o botão de disparar, e o tiro sai
    const alvo = await pg.evaluate((id) => {
      const d = window.__dbg,
        v = d.regions[id].adj[0],
        o = d.nations.find((n) => n && n.id !== d.humanNat && n.alive !== false && !n.neutral && n.secs.length > 3 && !d.allied(n.id, d.humanNat)).id;
      d.send({t: 'sb', k: 'own', r: v, nat: o});
      d.send({t: 'sb', k: 'arm', r: v, n: 200});
      return {v, o};
    }, id);
    await pg.waitForFunction((a) => window.__dbg.regions[a.v].nat === a.o && window.__dbg.regions[a.v].armies > 150, alvo, {timeout: 15000});
    await focus(pg, alvo.v, 9);
    await sleep(500);
    await pg.mouse.click(650, 400);
    const bt = await pg.waitForSelector('#secinfo [data-bomb]', {timeout: 8000}).catch(() => null);
    t(G, 'setor inimigo vizinho mostra Disparar artilharia', !!bt && (await bt.isEnabled()));
    await pg.screenshot({path: OUT + 'disparar.png'});
    if (bt) {
      // no começo ninguém pode atacar: confere o pedido enviado e simula a resposta do servidor (a regra é testada em land.mjs)
      await pg.evaluate(() => {
        const env = WebSocket.prototype.send;
        WebSocket.prototype.send = function (x) {
          if (/"bomb"/.test(x)) {
            window.__tiro = x;
            window.__tiros = (window.__tiros || 0) + 1;
          }
          return env.call(this, x);
        };
      });
      await pg.evaluate((o) => window.__dbg.handle({t: 'wr', a: window.__dbg.humanNat, b: o, v: 1}), alvo.o); // só na tela: há trégua no começo
      await pg.click('#secinfo [data-bomb]');
      await sleep(300);
      t(G, 'o clique pede o tiro no setor certo', await pg.evaluate((v) => JSON.parse(window.__tiro || '{}').r === v, alvo.v));
      await pg.evaluate(([f, to]) => window.__dbg.handle({t: 'arty', f, to, nat: window.__dbg.humanNat, mortos: 10}), [id, alvo.v]);
      await sleep(900);
      t(
        G,
        'depois do tiro mostra a recarga e o botão de parar',
        await pg.evaluate(() => /Parar/.test(document.querySelector('#secinfo [data-bomb]')?.textContent) && /Recarregando/.test(document.querySelector('#secinfo').innerText)),
      );
      await pg.screenshot({path: OUT + 'disparar2.png'});
      await sleep(600);
      t(G, 'a granada cai no alvo com impacto', (await pg.evaluate(() => window.__dbg.noMapa.impactos)) > 0);
      const antes = await pg.evaluate(() => window.__tiros);
      await pg.evaluate((i) => (window.__dbg.regions[i].gcd = 0), id);
      await sleep(2500);
      t(G, 'recarregou: dispara de novo sozinha', (await pg.evaluate(() => window.__tiros)) > antes);
      await pg.click('#secinfo [data-bomb]');
      const parou = await pg.evaluate(() => window.__tiros);
      await pg.evaluate((i) => (window.__dbg.regions[i].gcd = 0), id);
      await sleep(2500);
      t(G, 'Parar encerra o disparo automático', (await pg.evaluate(() => window.__tiros)) === parou);
    }
    // tropas em movimento: bandeira do país no mapa, número com os ícones em cima
    const eu = await pg.evaluate(() => {
      const d = window.__dbg;
      for (const a of d.regions.filter((r) => r.nat === d.humanNat && r.armies >= 3)) {
        const j = a.adj.find((i) => d.regions[i].nat === d.humanNat);
        if (j === undefined) continue;
        d.cam.k = 9;
        d.cam.x = innerWidth / 2 - a.cx * 9;
        d.cam.y = innerHeight / 2 - a.cy * 9;
        d.send({t: 'send', from: a.id, to: j, p: 0.9});
        return d.humanNat;
      }
      return 0;
    });
    await pg.waitForFunction((n) => window.__dbg.noMapa.marcha.has(n), eu, {timeout: 8000}).catch(() => {});
    t(G, 'tropa em movimento mostra a bandeira', eu > 0 && (await pg.evaluate((n) => window.__dbg.noMapa.marcha.has(n), eu)), String(eu));
    await pg.screenshot({path: OUT + 'marcha-bandeira.png'});
    t(G, 'sem erros na página', !errs.length, errs.join(' | '));
  } finally {
    await ctx.close();
  }
}
// passagem de tropas, proposta com mapa do acordo, aviso de guerra, ataques no sino e card de aliança
async function acordos() {
  const G = 'acordos',
    ctx = await br.newContext({viewport: {width: 1300, height: 800}});
  try {
    const {pg, errs} = await boot(ctx);
    const i = await pg.evaluate(() => {
      const d = window.__dbg,
        eu = d.humanNat,
        N = d.nations,
        meus = d.regions.filter((r) => r.nat === eu),
        cx = meus[0],
        perto = d.regions
          .filter((r) => r.nat > 0 && r.nat !== eu && N[r.nat].secs.length > 2 && !N[eu].allies.has(r.nat))
          .sort((a, b) => Math.hypot(a.cx - cx.cx, a.cy - cx.cy) - Math.hypot(b.cx - cx.cx, b.cy - cx.cy));
      return {eu, outro: perto[0].nat, dele: perto[0].id, meu: meus[0].id};
    });
    await focus(pg, i.meu, 5);
    await pg.evaluate((o) => window.__dbg.openTrade(o), i.outro);
    await sleep(400);
    t(G, 'troca tem pedir passagem', !!(await pg.$('#tpr')) && !!(await pg.$('#tpg')));
    await pg.check('#tpr');
    await pg.screenshot({path: OUT + 'acordo-troca.png'});
    await pg.click('#tno');
    await pg.evaluate((i) => window.__dbg.handle({t: 'tr', id: 1, from: i.outro, give: {g: 0, r: [i.dele], x: {}, t: [], p: 1}, get: {g: 200, r: [i.meu], x: {}, t: []}}), i);
    await sleep(900);
    t(G, 'proposta de troca abre só o card grande', !(await pg.isVisible('#props .pi')) && (await pg.isVisible('#tradeov .tcard')));
    t(G, 'proposta mostra o que cedo e recebo', /VOCÊ CEDE[^]*VOCÊ RECEBE[^]*Passagem/.test(await pg.textContent('.tdeal')));
    await pg.screenshot({path: OUT + 'acordo-proposta.png'});
    // o card lateral não prende o teclado: Espaço continua recrutando no setor selecionado
    await focus(pg, i.meu, 5);
    await pg.mouse.click(650, 400);
    await sleep(300);
    const ouroDe = () => pg.evaluate(async () => (await import('/client.js')).myGold),
      ouro = await ouroDe();
    await pg.keyboard.press('Space');
    await sleep(700);
    t(G, 'com o card aberto, Espaço recruta', (await ouroDe()) < ouro);
    await pg.click('#tprev');
    await sleep(600);
    t(G, 'mapa do acordo', !(await pg.isVisible('.tdeal')) && !!(await pg.$('#tpver')));
    await pg.screenshot({path: OUT + 'acordo-mapa.png'});
    await pg.click('#tpno');
    t(G, 'volta para a proposta', await pg.isVisible('.tdeal'));
    await pg.click('#tfechar');
    await pg.evaluate((i) => window.__dbg.handle({t: 'guerra', f: i.outro, com: [], meu: []}), i);
    await sleep(300);
    t(G, 'aviso de guerra na tela', await pg.isVisible('#guerra'));
    await pg.screenshot({path: OUT + 'acordo-guerra.png'});
    const cartao = await pg.locator('#guerra .card').boundingBox();
    await pg.evaluate((i) => window.__dbg.handle({t: 'fan', v: i.outro, r: window.__dbg.nations[i.outro].secs.slice(0, 3).map((r) => r.id), s: 60}), i);
    await sleep(900);
    t(G, 'país dominado abre o card grande', (await pg.isVisible('#tradeov [data-fica]')) && !/dominou/.test(await pg.textContent('#props')));
    await pg.check('#tradeov [data-fica] >> nth=0');
    t(G, 'marcar um setor deixa os outros para o vassalo', /2 setores/.test(await pg.textContent('#tok')));
    await pg.screenshot({path: OUT + 'acordo-dominio.png'});
    await pg.click('#tfechar');
    t(G, 'aviso de guerra pequeno e no alto', cartao.width <= 240 && cartao.height <= 210 && cartao.y < 140, JSON.stringify(cartao));
    // segunda declaração logo em seguida: o som não repete
    await pg.evaluate(async (i) => {
      window.__dbg.handle({t: 'guerra', f: i.outro, com: [], meu: []});
      await new Promise((r) => setTimeout(r, 300));
    }, i);
    t(G, 'corneta toca uma vez só em declarações seguidas', (await pg.evaluate(async () => (await import('./audio.js')).AU.cornetas)) === 1);
    const toque = () => pg.evaluate(async () => (await import('./audio.js')).AU.t['telegrafo.mp3'] || 0);
    const chega = () => pg.evaluate((i) => window.__dbg.handle({t: 'chat', id: 9, from: 'outro', name: 'Outro', nat: i.outro, c: 'all', x: 'oi', ts: 1}), i);
    await chega();
    const t1 = await toque();
    t(G, 'mensagem com o chat fechado toca o telégrafo', t1 > 0);
    await pg.evaluate(() => document.querySelector('#bchat').click());
    await sleep(300);
    await chega();
    t(G, 'com o chat aberto não toca', (await toque()) === t1);
    await pg.evaluate(() => document.querySelector('#bchat').click());
    await pg.waitForSelector('#guerra', {state: 'hidden', timeout: 9000});
    t(G, 'aviso de guerra some sozinho', true);
    // ultimato: a janela aceita qualquer exigência e o recebido abre o card grande
    await pg.evaluate((o) => window.__dbg.openUlt(o), i.outro);
    await sleep(700);
    t(G, 'ultimato lista as exigências', /Ajuda militar[^]*DECLARAR GUERRA A[^]*Ouro/.test(await pg.textContent('#tradeov')));
    await pg.screenshot({path: OUT + 'ultimato.png'});
    await pg.check('#pev');
    t(G, 'com vassalagem somem as opções que não se somam', !(await pg.isVisible('#uac')) && (await pg.isVisible('#uaj')));
    await pg.click('#tno');
    await pg.evaluate((i) => window.__dbg.handle({t: 'ult', from: i.outro, get: {g: 30, r: [], x: {}, aj: 1, w: [i.eu === 1 ? 2 : 1]}, tmin: 5, s: 60}), i);
    await sleep(900);
    t(
      G,
      'ultimato recebido abre o card grande',
      /VOCÊ CEDE(?=[^]*Ajuda militar)(?=[^]*Declarar guerra a)[^]*30/.test(await pg.textContent('.tdeal')) && (await pg.isVisible('#tradeov.ver #tno')),
    );
    await pg.screenshot({path: OUT + 'ultimato-recebido.png'});
    await pg.click('#tfechar');
    await pg.evaluate(async (i) => {
      const d = window.__dbg;
      d.handle({t: 'lg', x: '⚔ ' + d.nations[i.outro].name + ' declarou guerra a ' + d.nations[i.eu].name});
      d.handle({t: 'lg', x: '⚔ ' + d.nations[i.eu].name + ' declarou guerra a ' + d.nations[i.outro].name});
      await new Promise((r) => setTimeout(r, 800));
    }, i);
    t(G, 'espada toca quando sou eu que declaro', (await pg.evaluate(async () => (await import('./audio.js')).AU.espadas)) === 1);
    await pg.evaluate((i) => {
      const d = window.__dbg;
      d.handle({t: 'ms', f: i.dele, to: i.meu, nat: i.outro, dur: 30, hit: 1});
      d.handle({t: 'arty', f: i.dele, to: i.meu, nat: i.outro, mortos: 24});
      d.handle({t: 'lg', v: i.eu, al: i.meu, x: '✈ Bombardeio de ' + d.nations[i.outro].name + ' matou 120 tropas de ' + d.nations[i.eu].name});
    }, i);
    await sleep(300);
    await pg.click('#ntf');
    await sleep(400);
    const sino = await pg.textContent('#ntfp');
    const nome = await pg.evaluate((n) => window.__dbg.nations[n].name, i.outro);
    t(G, 'sino diz quem atacou', sino.includes('Míssil de ' + nome) && sino.includes('Artilharia de ' + nome) && sino.includes('Bombardeio de ' + nome), sino);
    await pg.screenshot({path: OUT + 'acordo-sino.png'});
    await pg.click('#ntf');
    // card ao passar o mouse: um país protegido por uma aliança militar real
    const alvo = await pg.evaluate(() => {
      const d = window.__dbg,
        N = d.nations,
        eu = N[d.humanNat],
        n = N.find((n) => n && n.id && n !== eu && n.secs.length && n.allies.size > 1 && !n.allies.has(eu.id) && !eu.allies.has(n.id));
      return n && n.secs.slice().sort((a, b) => b.cells.length - a.cells.length)[0].id;
    });
    if (alvo !== undefined && alvo !== null) {
      await focus(pg, alvo, 7);
      await sleep(500);
      await pg.mouse.move(650, 400);
      await pg.mouse.move(652, 402);
      await sleep(900);
      t(G, 'card mostra quem defende', /entram contra você/.test(await pg.textContent('#natcard')), await pg.textContent('#natcard'));
      await pg.screenshot({path: OUT + 'acordo-card.png'});
    } else t(G, 'há um país de bloco para testar o card', false);
    t(G, 'sem erros na página', !errs.length, errs.join(' | '));
  } finally {
    await ctx.close();
  }
}
try {
  if (!only || only === 'layout') await layout();
  if (!only || only === 'acordos') await acordos();
  if (!only || (only === 'layout' && NP === 1) || only === 'cards') await cards();
  if (!only || only === 'barra') await barra();
  if (!only || only === 'celular') await celular();
  if (!only || only === 'motivos') await motivos();
  if (!only || only === 'construir') await construir();
  if (!only || only === 'lote') await lote();
  if (!only || only === 'musica') await musica();
  if (!only || only === 'desenho') await desenho();
  if (!only || only === 'alvos') await alvos();
  if (!only || only === 'janelas') await janelas();
  if (!only || only === 'claro') await claro();
  if (!only || only === 'nevoa') await nevoa();
  if (!only || only === 'teclas') await teclas();
  if (!only || only === 'sons') await sons();
  if (!only || only === 'avisos') await avisos();
  if (!only || only === 'tutorial') await tutorial();
  if (!only || only === 'livre') await livre();
  if (!only || only === 'pausa') await pausa();
  if (!only || only === 'aliancas') await aliancas();
  if (!only || only === 'desempenho') await desempenho();
  if (!only || only === 'vassalo') {
    await vassalo();
    await vassaloInicio();
  }
  if (!only || only === 'foco') await foco();
  if (!only || only === 'ordens') await ordens();
  if (!only || only === 'idiomas') await idiomas();
  if (!only || only === 'preset') await preset();
  if (!only || only === 'tardio') await tardio();
  if (!only || only === 'salvar') await salvar();
  if (!only || only === 'velocidade') await velocidade();
  if (!only || only === 'recarrega') await recarrega();
  if (!only || only === 'porto') await porto();
  if (!only || only === 'tropas') await tropas();
  if (!only || only === 'icones') await icones();
  if (!only || only === 'textos') await textos();
  if (!only || only === 'fim') await fim();
  if (!only || only === 'mapadip') await mapadip();
  if (!only || only === 'rolagem') await rolagem();
  if (!only || only === 'minimo') await minimo();
  if (!only || only === 'site') await site();
  if (!only || only === 'google') await google();
  if (!only || only === 'navio') await Promise.all(SCS.map(navio));
  if (!only || only === 'petroleo') await Promise.all(SCS.map(petroleo));
} finally {
  await br.close().catch(() => {});
  srv.stop();
}
console.log(`${fails.length ? '✘' : '✔'} e2e: ${ok} verificações ok, ${fails.length} falhas`);
for (const f of fails) console.log('  ✘', f);
process.exit(fails.length ? 1 : 0);
