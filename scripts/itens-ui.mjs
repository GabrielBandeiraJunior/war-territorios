// Recursos novos no navegador (seleção múltipla no toque, opções de conforto, limite de tempo): node scripts/itens-ui.mjs
import {startServer, launchBrowser} from './srv.mjs';

const srv = await startServer(),
  br = await launchBrowser();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0,
  bad = 0;
const t = (name, cond, extra) => {
  if (cond) ok++;
  else {
    bad++;
    console.log('✘ FALHOU: ' + name, extra === undefined ? '' : JSON.stringify(extra));
  }
};

async function play(device, errs, menu) {
  const ctx = await br.newContext(device),
    pg = await ctx.newPage();
  pg.sent = [];
  pg.on('websocket', (w) => w.on('framesent', (f) => pg.sent.push(String(f.payload))));
  pg.on('pageerror', (e) => errs.push(String(e.message || e).slice(0, 160)));
  await pg.goto(srv.url);
  await pg.waitForSelector('#create', {timeout: 15000});
  await pg.fill('#pname', 'Itens');
  if (menu) await menu(pg);
  await pg.evaluate(() => document.querySelector('#create').click());
  await pg.waitForFunction(() => window.__dbg && ['lobby', 'select', 'room'].includes(window.__dbg.phase), null, {timeout: 20000});
  await pg.evaluate(() => window.__dbg.send({t: 'start'}));
  await sleep(700);
  await pg.evaluate(() => window.__dbg.send({t: 'skip'}));
  await pg.waitForFunction(() => window.__dbg.phase === 'play', null, {timeout: 30000});
  await sleep(1500);
  return {ctx, pg};
}
const shown = (pg, sel) => pg.evaluate((s) => !!document.querySelector(s) && getComputedStyle(document.querySelector(s)).display !== 'none', sel);
// toca no meio de um setor meu (centraliza a câmera nele antes, para não cair embaixo de um painel)
async function tapOwn(pg, i) {
  const p = await pg.evaluate((n) => {
    const d = window.__dbg,
      r = d.regions.filter((x) => x.nat === d.humanNat)[n];
    if (!r) return null;
    d.cam.k = 14;
    d.cam.x = innerWidth / 2 - r.cx * d.cam.k;
    d.cam.y = innerHeight * 0.45 - r.cy * d.cam.k;
    return {x: innerWidth / 2, y: innerHeight * 0.45};
  }, i);
  if (!p) return false;
  await sleep(450); // passa a janela do toque duplo
  await pg.touchscreen.tap(p.x, p.y);
  await sleep(200);
  return true;
}

try {
  {
    const errs = [];
    const {ctx, pg} = await play({viewport: {width: 844, height: 390}, hasTouch: true, isMobile: true}, errs, (pg) =>
      pg.evaluate(() => document.querySelector('#tlSeg [data-t="30"]').click()),
    );
    t(
      'limite de tempo: o relógio mostra o que falta',
      /^Resta/.test(await pg.evaluate(() => document.querySelector('#htime').parentElement.textContent)),
      await pg.evaluate(() => document.querySelector('#htime').parentElement.textContent),
    );
    await tapOwn(pg, 0);
    t('toque: botão ⛶ Vários aparece', await shown(pg, '#mvsel'));
    await pg.evaluate(() => document.querySelector('#mvsel').click());
    const marcado = await tapOwn(pg, 1);
    if (marcado)
      t(
        'toque: dois setores marcados',
        (await pg.evaluate(() => window.__dbg.multi.size)) === 2,
        await pg.evaluate(() => [window.__dbg.multi.size, document.querySelector('#mvtxt').textContent]),
      );
    if (marcado) {
      // setores marcados e ocupados (o cliente é quem decide mostrar o botão; o servidor é testado em itens.mjs)
      await pg.evaluate(() => (window.__occ = setInterval(() => window.__dbg.multi.forEach((i) => (window.__dbg.regions[i].occ = true)), 30)));
      // setor recém-tomado só pode ser integrado depois de um tempo de partida: num PC lento o relógio do jogo demora mais
      await pg.waitForFunction(() => document.querySelector('#mvint').textContent.includes('2 de 2'), null, {timeout: 40000}).catch(() => {});
      const txt = await pg.evaluate(() => [document.querySelector('#mvint').style.display, document.querySelector('#mvint').textContent]);
      t('integrar: botão para os marcados', txt[0] !== 'none' && txt[1].includes('2 de 2'), txt);
      await pg.screenshot({path: process.env.FOTO || 'scripts/ui-out/integrar.png'}).catch(() => {});
      await pg.evaluate(() => document.querySelector('#mvint').click());
      await sleep(300);
      const env = pg.sent.filter((x) => x.includes('"ecoi"'));
      t('integrar: uma ordem com os dois setores', env.length === 1 && JSON.parse(env[0]).rs.length === 2, env);
      await pg.evaluate(() => {
        clearInterval(window.__occ);
        window.__dam = setInterval(() => [...window.__dbg.multi].forEach((i, n) => (window.__dbg.regions[i].dam = n ? 0 : 1)), 20);
      });
      await sleep(1200);
      t('celular: reconstruir na seleção misturada', (await shown(pg, '#mvrec')) && /1 de 2/.test(await pg.evaluate(() => document.querySelector('#mvrec').textContent)));
      await pg.screenshot({path: 'scripts/ui-out/reconstruir-cel.png'}).catch(() => {});
      await pg.evaluate(() => clearInterval(window.__dam));
    }
    await pg.evaluate(() => document.querySelector('#mvx').click());
    {
      const n = () => pg.sent.filter((x) => x.includes('"redist"')).length;
      const bx = await pg.locator('#redist').boundingBox();
      t('redistribuir: botão na tela', !!bx && bx.width > 0, bx);
      await pg.locator('#redist').dispatchEvent('pointerdown', {button: 0});
      await sleep(300);
      await pg.locator('#redist').dispatchEvent('pointerup', {button: 0});
      await sleep(1000);
      t('redistribuir: toque curto não envia', n() === 0, n());
      const barra = () => pg.evaluate(() => (document.querySelector('#mvbar.on.rd') ? document.querySelector('#mvtxt').textContent : ''));
      t('redistribuir: toque curto pede a origem', /DE ONDE/.test(await barra()), await barra());
      await pg.evaluate(() => document.querySelector('#rdnext').click());
      await sleep(200);
      t('redistribuir: depois pede o destino', /PARA ONDE/.test(await barra()), await barra());
      t('redistribuir: o destino começa sem marcação', (await pg.evaluate(() => window.__dbg.multi.size)) === 0);
      await pg.evaluate(() => {
        const d = window.__dbg;
        d.regions
          .filter((r) => r.nat === d.humanNat)
          .slice(0, 2)
          .forEach((r) => d.multi.add(r.id));
      });
      await pg.locator('#rdgo').dispatchEvent('pointerdown', {button: 0});
      await sleep(1300);
      await pg.locator('#rdgo').dispatchEvent('pointerup', {button: 0});
      t(
        'redistribuir: envia origem e destino',
        n() === 3 && !(await barra()),
        pg.sent.filter((x) => x.includes('"redist"')),
      );
      pg.sent.length = 0;
      await pg.locator('#redist').dispatchEvent('pointerdown', {button: 0});
      await sleep(1300);
      await pg.locator('#redist').dispatchEvent('pointerup', {button: 0});
      t('redistribuir: segurar 1 s envia uma vez', n() === 1, n());
      pg.sent.length = 0;
      await pg.evaluate(() => document.activeElement?.blur());
      await pg.keyboard.down('r');
      await sleep(1300);
      await pg.keyboard.up('r');
      t('redistribuir: segurar R envia uma vez', n() === 1 && !(await barra()), n());
      await pg.screenshot({path: process.env.FOTO || 'scripts/ui-out/redist.png'}).catch(() => {});
    }
    t('toque: ✕ limpa a marcação', (await pg.evaluate(() => window.__dbg.multi.size)) === 0);
    t('conforto: sem opção de borda no toque', !(await pg.evaluate(() => document.querySelector('#confBorda').style.display !== 'none')));
    t('celular: nenhum erro na página', !errs.length, errs.slice(0, 4));
    await ctx.close();
  }
  {
    const errs = [];
    const {ctx, pg} = await play({viewport: {width: 1366, height: 768}}, errs);
    t('PC: relógio normal sem limite', /^Tempo/.test(await pg.evaluate(() => document.querySelector('#htime').parentElement.textContent)));
    const x0 = await pg.evaluate(() => window.__dbg.cam.x);
    await pg.mouse.move(600, 384);
    await pg.mouse.move(1363, 384);
    await sleep(500);
    const x1 = await pg.evaluate(() => window.__dbg.cam.x);
    await pg.mouse.move(600, 384);
    t('borda: ligada por padrão, o mapa anda', Math.abs(x1 - x0) > 50, [x0, x1]);
    // com o botão apertado (arrastando ordem ou quadrado de seleção) o mapa também anda
    await pg.keyboard.down('Control');
    await pg.mouse.down();
    const x2 = await pg.evaluate(() => window.__dbg.cam.x);
    await pg.mouse.move(1363, 390, {steps: 4});
    await sleep(500);
    const x3 = await pg.evaluate(() => window.__dbg.cam.x);
    await pg.mouse.move(600, 384);
    await pg.mouse.up();
    await pg.keyboard.up('Control');
    await pg.keyboard.press('Escape');
    t('borda: anda com o botão apertado', Math.abs(x3 - x2) > 50, [x2, x3]);
    // vários setores: quantidade nos botões, reconstruir só os danificados e guerra com confirmação
    // o centro de um setor pequeno ou recortado pode cair fora dele: tenta os próximos
    for (let n = 0; n < 6 && !(await shown(pg, '#mvgo')); n++) {
      const p = await pg.evaluate((n) => {
        const d = window.__dbg,
          M = d.regions.filter((x) => x.nat === d.humanNat),
          r = M[n % M.length];
        d.cam.k = 14;
        d.cam.x = innerWidth / 2 - r.cx * d.cam.k;
        d.cam.y = innerHeight * 0.45 - r.cy * d.cam.k;
        return {x: innerWidth / 2, y: innerHeight * 0.45};
      }, n);
      await sleep(400);
      await pg.mouse.click(p.x, p.y);
      await sleep(400);
    }
    const mv = await pg.evaluate(() => {
      const g = document.querySelector('#mvgo').getBoundingClientRect(),
        n = document.querySelector('#sendn').getBoundingClientRect(),
        c = document.querySelector('#sendp').getBoundingClientRect();
      return {
        w: g.width,
        dentro: g.left >= c.left && g.right <= c.right && g.top >= c.top && g.bottom <= c.bottom,
        antes: g.right <= n.left,
        barra: getComputedStyle(document.querySelector('#mvbar')).display,
      };
    });
    t('PC: Mover dentro do card Enviar, à esquerda do texto', mv.w > 0 && mv.dentro && mv.antes && mv.barra === 'none', mv);
    await pg.screenshot({path: 'scripts/ui-out/mover-enviar.png'}).catch(() => {});
    await pg.evaluate(() => document.querySelector('#mvgo').click());
    t('PC: Mover pede o destino e pode cancelar', (await shown(pg, '#mvbar')) && !(await shown(pg, '#mvgo')) && (await shown(pg, '#mvx')));
    await pg.evaluate(() => document.querySelector('#mvx').click());
    t('PC: cancelar traz o Mover de volta', (await shown(pg, '#mvgo')) && !(await shown(pg, '#mvbar')));
    await pg.waitForSelector('#rcsel', {timeout: 5000});
    // recrutar: pede 2000, mostra o que dá de verdade
    await pg.evaluate(() => {
      const s = document.querySelector('#rcsel');
      s.value = '2000';
      s.onchange();
    });
    await sleep(500);
    const rq = await pg.evaluate(() => {
      const b = document.querySelector('#bbuild [data-rc]'),
        e = document.querySelector('#rcsel'),
        s = e.getBoundingClientRect(),
        q = b.getBoundingClientRect(),
        cs = getComputedStyle(e),
        g = document.createElement('canvas').getContext('2d');
      g.font = cs.font;
      // maior opção + margens + a seta da lista (~20 px)
      const txtw = Math.max(...[...e.options].map((o) => g.measureText(o.text).width)) + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 20,
        livre = [s.left + 3, s.right - 3].every((x) => document.elementFromPoint(x, s.top + s.height / 2) === e) && s.right <= q.left + 1;
      return {txt: b.textContent, tip: b.dataset.t0, w: s.width, txtw, livre, h: s.height, bh: q.height};
    });
    t('recrutar: não promete 2000 sem ter', !rq.txt.includes('+2000') && /pedido: 2000/.test(rq.tip), rq);
    t('recrutar: a maior quantidade cabe na caixa, sem nada por cima e na altura do botão', rq.w >= rq.txtw && rq.livre && Math.abs(rq.h - rq.bh) <= 1, rq);
    await pg.screenshot({path: 'scripts/ui-out/recrutar.png'}).catch(() => {});
    const dano = (n, sel) =>
      pg.evaluate(
        ([n, sel]) => {
          const d = window.__dbg,
            M = d.regions.filter((x) => x.nat === d.humanNat);
          clearInterval(window.__dam);
          d.multi.clear();
          if (sel > 1) M.slice(0, sel).forEach((x) => d.multi.add(x.id));
          const f = () => M.forEach((x, i) => (x.dam = i < n ? 1 : 0));
          f();
          window.__dam = setInterval(f, 20);
        },
        [n, sel],
      );
    const txt = (s) => pg.evaluate((s) => document.querySelector(s)?.textContent || '', s);
    await dano(1, 1);
    await sleep(1200);
    t('reconstruir: aparece com um só setor danificado', /Reconstruir/.test(await txt('#bbuild [data-recall]')), await txt('#bbuild'));
    await dano(1, 3);
    const nSel = await pg.evaluate(() => window.__dbg.multi.size); // o país sorteado pode ter só 2 setores
    await sleep(1200);
    t('reconstruir: seleção misturada mostra só os danificados', (await txt('#bbuild [data-recall]')).includes(`1 danificado(de ${nSel})`), await txt('#bbuild'));
    const caixa = await pg.evaluate(() => {
      const a = document.querySelector('#bbuild').getBoundingClientRect();
      return [a.left, a.right, innerWidth, document.querySelector('#bbuild').scrollWidth - document.querySelector('#bbuild').clientWidth];
    });
    t('reconstruir: a barra de construção cabe na tela', caixa[3] <= 2 && caixa[1] <= caixa[2], caixa);
    // país rico em tela menor: números grandes também precisam caber
    const tam = pg.viewportSize();
    for (const [larg, n, sel] of [
      [1100, 1, 3],
      [1280, 1, 3],
      [1366, 1, 3],
      [1100, 0, 1],
      [1366, 0, 1],
    ]) {
      await dano(n, sel);
      await pg.setViewportSize({width: larg, height: 700});
      await sleep(900);
      const sobra = await pg.evaluate(() => {
        const b = document.querySelector('#bbuild'),
          tx = [...b.querySelector('[data-rc]').childNodes].find((x) => x.nodeType === 3);
        if (tx) tx.textContent = ' +2000 · 10000 ';
        const q = b.getBoundingClientRect();
        const sobra = [...b.querySelectorAll('button,select')]
          .filter((e) => e.offsetWidth)
          .reduce((m, e) => Math.max(m, q.left - e.getBoundingClientRect().left, e.getBoundingClientRect().right - q.right), 0);
        return {sobra, alt: Math.max(...[...b.querySelectorAll('[data-rc],[data-recall]')].map((e) => e.offsetHeight))};
      });
      t(`barra de construção: cabe em ${larg} com números grandes${n ? ' e dano' : ''}`, sobra.sobra <= 2 && sobra.alt <= 60, sobra);
    }
    await dano(1, 3);
    await pg.setViewportSize(tam);
    await sleep(900);
    pg.sent.length = 0;
    await pg.evaluate(() => document.querySelector('#bbuild [data-recall]').click());
    await sleep(200);
    const rec = pg.sent.filter((x) => x.includes('"recon"'));
    t('reconstruir: a ordem leva só o danificado', rec.length === 1 && JSON.parse(rec[0]).rs.length === 1, rec);
    await pg.evaluate(() => document.querySelector('#bbuild [data-cat="inf"]').click());
    await sleep(700);
    t('construir: mostra quantos dá para fazer', new RegExp(`Constrói \\d+ de ${nSel} selecionados`).test(await txt('#bpop .bmats[data-mk="rail"]')), await txt('#bpop'));
    t(
      'enviar: botões de % dentro do card com vários setores',
      await pg.evaluate(() =>
        [...document.querySelectorAll('#pcts button')].every((e) => e.getBoundingClientRect().right <= document.querySelector('#sendp').getBoundingClientRect().right + 1),
      ),
    );
    const alt = await pg.evaluate(() => ['#rcsel', '#bbuild [data-rc]'].map((s) => document.querySelector(s).getBoundingClientRect().height));
    t('recrutar: mesma altura com vários setores', Math.abs(alt[0] - alt[1]) <= 1, alt);
    await pg.screenshot({path: 'scripts/ui-out/quantidade.png'}).catch(() => {});
    await dano(2, 1);
    await sleep(1200);
    await pg.evaluate(() => document.querySelector('#secbody [data-seldm]').click());
    t('selecionar danificados marca só eles', (await pg.evaluate(() => window.__dbg.multi.size)) === 2);
    await pg.evaluate(() => clearInterval(window.__dam));
    const abre = () =>
      pg.evaluate(() => {
        const d = window.__dbg;
        d.setGt(700);
        d.showNatMenu(d.regions.find((x) => x.nat && x.nat !== d.humanNat && !d.allied(x.nat, d.humanNat)).nat, 500, 200);
        return [...document.querySelectorAll('#ctxmenu button')].map((b) => b.dataset.o);
      });
    const ordem = await abre();
    t('guerra: último botão do menu', ordem.includes('nap') && ordem[ordem.length - 1] === 'war', ordem);
    await pg.screenshot({path: 'scripts/ui-out/menu-guerra.png'}).catch(() => {});
    pg.sent.length = 0;
    const war = () => pg.sent.filter((x) => x.includes('"war"')).length,
      b = await pg.evaluate(() => {
        const q = document.querySelector('#ctxmenu [data-o=war]').getBoundingClientRect();
        return {x: q.left + q.width / 2, y: q.top + q.height / 2};
      });
    await pg.mouse.dblclick(b.x, b.y);
    await sleep(1200);
    t('guerra: cliques rápidos não declaram', war() === 0 && (await shown(pg, '#ctxmenu')));
    await pg.mouse.down();
    await sleep(600);
    await pg.mouse.up();
    await sleep(700);
    t('guerra: soltar antes de 1 s cancela', war() === 0);
    await pg.mouse.down();
    await sleep(1250);
    await pg.mouse.up();
    t('guerra: segurar 1 s declara uma vez', war() === 1 && !(await shown(pg, '#ctxmenu')), pg.sent.slice(-4));
    t('PC: nenhum erro na página', !errs.length, errs.slice(0, 4));
    await ctx.close();
  }
  // QA de design: nome obrigatório, ✕ nas janelas e nada cortado no celular
  {
    const errs = [],
      ctx = await br.newContext({viewport: {width: 1366, height: 768}}),
      pg = await ctx.newPage();
    pg.on('pageerror', (e) => errs.push(String(e.message || e).slice(0, 160)));
    await pg.goto(srv.url);
    await pg.waitForSelector('#create', {timeout: 15000});
    await sleep(800);
    const estado = () => pg.evaluate(() => ({fase: window.__dbg.phase, foco: document.activeElement.id, erro: !document.querySelector('#pnameerr').hidden}));
    await pg.click('#create');
    await sleep(500);
    let e = await estado();
    t('nome: vazio não cria sala, mostra o erro e foca o campo', e.fase === 'menu' && e.foco === 'pname' && e.erro, e);
    await pg.keyboard.type('Itens');
    e = await estado();
    t('nome: o erro some ao digitar', !e.erro, e);
    await pg.keyboard.press('Enter');
    t(
      'nome: Enter continua e cria a sala',
      await pg
        .waitForFunction(() => window.__dbg.phase !== 'menu', null, {timeout: 15000})
        .then(() => true)
        .catch(() => false),
    );
    const semX = await pg.evaluate(() =>
      ['plov', 'dipov', 'resov', 'roomsov', 'contov', 'rankov', 'helpov', 'instov'].filter((id) => !document.querySelector('#' + id + ' h2 .ovx')),
    );
    t('janelas: todas têm ✕ no topo', !semX.length, semX);
    t('nome: nenhum erro na página', !errs.length, errs.slice(0, 4));
    await ctx.close();
  }
  // destaque e conquista cobrem o setor inteiro (na Antártica sobrava uma faixa da cor antiga)
  {
    const errs = [],
      ctx = await br.newContext({viewport: {width: 1366, height: 768}}),
      pg = await ctx.newPage();
    pg.on('pageerror', (e) => errs.push(String(e.message || e).slice(0, 160)));
    await pg.goto(srv.url);
    await pg.waitForSelector('#create', {timeout: 15000});
    await pg.fill('#pname', 'Itens');
    await pg.evaluate(() => document.querySelector('#create').click());
    await pg.waitForFunction(() => window.__dbg?.phase === 'room' && window.__dbg.pix.fReg, null, {timeout: 20000});
    await sleep(1500);
    const m = await pg.evaluate(async () => {
      const d = window.__dbg,
        {fReg, FW, S} = d.pix,
        g = document.createElement('canvas').getContext('2d'),
        R = d.regions,
        fora = {};
      // só as linhas de contorno do setor já bastam: confere os extremos de cada linha
      for (const r of R) d.regPaths(r);
      for (let p = 0; p < fReg.length; p++) {
        const r = fReg[p];
        if (r < 0 || (fReg[p - 1] === r && fReg[p + 1] === r)) continue;
        const y = ((p / FW) | 0) / S;
        if (y < 300 && p % 7) continue; // Antártica inteira e uma amostra do resto
        if (!g.isPointInPath(R[r].fill, ((p % FW) + 0.5) / S, y + 0.5 / S)) fora[r] = (fora[r] || 0) + 1;
      }
      const ant = R.filter((r) => r.cy > 300),
        novo = d.nations.find((n) => n && n.name === 'Brasil').id;
      for (const r of ant) {
        r.nat = novo; // senão a varredura de cores devolve ao dono antigo
        for (const c of r.cells) d.flip(c, novo);
      }
      const ids = new Set(ant.map((r) => r.id));
      let velha = -1;
      const t0 = performance.now();
      do {
        await new Promise((f) => setTimeout(f, 100));
        velha = 0;
        const D = d.pix.fDisp;
        for (let p = 0; p < fReg.length; p++) if (ids.has(fReg[p]) && D[p] !== novo) velha++;
      } while (velha > 0 && performance.now() - t0 < 15000);
      return {
        setores: ant.length,
        fora: Object.entries(fora)
          .map(([i, n]) => [R[i].name, n])
          .slice(0, 8),
        velha,
        ms: Math.round(performance.now() - t0),
      };
    });
    t('mapa: o destaque cobre o setor inteiro', m.setores > 20 && !m.fora.length, m);
    t('mapa: Antártica conquistada não guarda a cor antiga', m.velha === 0, m);
    if (process.env.FOTOS) console.log(JSON.stringify(m));
    t('mapa: nenhum erro na página', !errs.length, errs.slice(0, 4));
    await ctx.close();
  }
  // pesquisa com 8 ramos e preparo militar real: escolha do país, árvore no PC e no celular, opção desligada
  for (const [w, h, cel] of [
    [1366, 768, false],
    [390, 844, true],
    [844, 390, true],
  ]) {
    const errs = [],
      ctx = await br.newContext({viewport: {width: w, height: h}, hasTouch: cel, isMobile: cel}),
      pg = await ctx.newPage(),
      nome = `pesquisa ${w}x${h}: `;
    pg.on('pageerror', (e) => errs.push(String(e.message || e).slice(0, 160)));
    await pg.goto(srv.url);
    await pg.waitForSelector('#create', {timeout: 15000});
    await pg.fill('#pname', 'Itens');
    await pg.evaluate(() => document.querySelector('#create').click());
    await pg.waitForFunction(() => window.__dbg?.phase === 'room', null, {timeout: 20000});
    const escolhe = async (n) => {
      await pg.evaluate((x) => window.__dbg.send({t: 'pick', nat: window.__dbg.nations.find((k) => k && k.name === x).id}), n);
      await pg.waitForFunction((x) => document.querySelector('#selnat').innerText.includes(x), n, {timeout: 8000});
      return pg.evaluate(() => document.querySelector('.selpesq')?.innerText || '');
    };
    const su = await escolhe('Suíça'),
      eua = await escolhe('Estados Unidos');
    t(nome + 'a escolha mostra o preparo do país', /Defesa 3/.test(su) && !/Infantaria/.test(su) && /Infantaria 2/.test(eua) && /Logística 3/.test(eua), [su, eua]);
    await pg.evaluate(() => window.__dbg.send({t: 'start'}));
    await sleep(700);
    await pg.evaluate(() => window.__dbg.send({t: 'skip'}));
    await pg.waitForFunction(() => window.__dbg.phase === 'play', null, {timeout: 30000});
    await sleep(1200);
    await pg.evaluate(() => [...document.querySelectorAll('button')].find((b) => /assim mesmo/i.test(b.innerText) && b.checkVisibility())?.click());
    await pg.evaluate(() => document.querySelector('#bres').click());
    await sleep(300);
    const m = await pg.evaluate(() => {
      const body = document.querySelector('#resbody'),
        tree = document.querySelector('.rtree'),
        det = document.querySelector('.rdet').getBoundingClientRect(),
        card = document.querySelector('#resov .card').getBoundingClientRect();
      return {
        ramos: document.querySelectorAll('.rbr').length,
        feitas: document.querySelectorAll('.rn.done').length,
        lado: Math.max(body.scrollWidth - body.clientWidth, tree.scrollWidth - tree.clientWidth),
        detalhe: det.top >= card.top && det.bottom <= card.bottom + 1,
        cortados: [...document.querySelectorAll('.rbn b')]
          .filter((b) => b.scrollWidth > b.clientWidth + 1 || b.getBoundingClientRect().right > b.parentElement.getBoundingClientRect().right + 1)
          .map((b) => b.innerText),
      };
    });
    t(nome + '8 ramos e as 14 pesquisas dos EUA prontas', m.ramos === 8 && m.feitas === 14, m);
    t(nome + 'cabe sem rolar para o lado, detalhe à vista e nomes inteiros', m.lado <= 1 && m.detalhe && !m.cortados.length, m);
    if (process.env.FOTOS) await pg.screenshot({path: `${process.env.FOTOS}/pesquisa-${w}.png`});
    t(nome + 'nenhum erro na página', !errs.length, errs.slice(0, 4));
    await ctx.close();
  }
  {
    const errs = [],
      {ctx, pg} = await play({viewport: {width: 1366, height: 768}}, errs, (pg) => pg.evaluate(() => document.querySelector('#milSeg [data-f="0"]').click()));
    t(
      'preparo desligado: ninguém começa com pesquisa',
      await pg.evaluate(() => {
        document.querySelector('#bres').click();
        return !document.querySelector('.rn.done');
      }),
    );
    await ctx.close();
  }
  for (const [w, h] of [
    [390, 844],
    [360, 740],
    [844, 390],
    [667, 375],
  ]) {
    const errs = [],
      {ctx, pg} = await play({viewport: {width: w, height: h}, hasTouch: true, isMobile: true}, errs);
    await pg.evaluate(() => [...document.querySelectorAll('button')].find((b) => /assim mesmo/i.test(b.innerText) && b.checkVisibility())?.click());
    await sleep(500);
    const m = await pg.evaluate(() => {
      const q = (s) => document.querySelector(s),
        n = q('#secbody .t');
      for (const x of n.childNodes) if (x.nodeType === 3 && x.data.includes('·')) x.data = 'Papua Nova Guiné · Kavieng (ilhas) · ';
      const cx = q('.secx').getBoundingClientRect(),
        r = n.getBoundingClientRect(),
        cs = getComputedStyle(n);
      return {barra: q('#bbar').scrollWidth - q('#bbar').clientWidth, nome: r.right - parseFloat(cs.paddingRight), x: cx.width ? cx.left : 9999, corta: cs.textOverflow};
    });
    t(`celular ${w}x${h}: a barra de baixo cabe na tela`, m.barra <= 0, m);
    if (w > h) {
      const topo = await pg.evaluate(() => {
        document.querySelector('#hnat b').textContent = 'Papua Nova Guiné';
        document.querySelectorAll('#heco b').forEach((b, i) => (b.textContent = ['13080', '1106', '1096', '1020', '1113'][i]));
        const h = document.querySelector('#hud'),
          r = document.querySelector('#heco');
        return {
          recursos: r.scrollWidth - r.clientWidth,
          barra: h.scrollWidth - h.clientWidth,
          sair: Math.round(innerWidth - document.querySelector('#menu').getBoundingClientRect().right),
        };
      });
      t(`celular ${w}x${h}: recursos e botão Sair inteiros no topo`, topo.recursos <= 0 && topo.barra <= 0 && topo.sair >= 0, topo);
    }
    if (w > h) t(`celular ${w}x${h}: nome longo do setor não passa por baixo do ✕`, m.nome <= m.x + 1 && m.corta === 'ellipsis', m);
    await ctx.close();
  }
} finally {
  await br.close();
  srv.stop();
}
console.log(`${bad ? '✘' : '✔'} itens na tela: ${ok} ok, ${bad} falhas`);
process.exit(bad ? 1 : 0);
