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
      await sleep(1500);
      const txt = await pg.evaluate(() => [document.querySelector('#mvint').style.display, document.querySelector('#mvint').textContent]);
      t('integrar: botão para os marcados', txt[0] !== 'none' && txt[1].includes('2 de 2'), txt);
      await pg.screenshot({path: process.env.FOTO || 'scripts/ui-out/integrar.png'}).catch(() => {});
      await pg.evaluate(() => document.querySelector('#mvint').click());
      await sleep(300);
      const env = pg.sent.filter((x) => x.includes('"ecoi"'));
      t('integrar: uma ordem com os dois setores', env.length === 1 && JSON.parse(env[0]).rs.length === 2, env);
      await pg.evaluate(() => clearInterval(window.__occ));
    }
    await pg.evaluate(() => document.querySelector('#mvx').click());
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
    await pg.mouse.move(3, 384);
    await sleep(500);
    t('borda: desligada por padrão', Math.abs((await pg.evaluate(() => window.__dbg.cam.x)) - x0) < 1);
    await pg.evaluate(() => document.querySelector('[data-conf="borda"]').click());
    await pg.mouse.move(600, 384);
    await pg.mouse.move(1363, 384);
    await sleep(500);
    const x1 = await pg.evaluate(() => window.__dbg.cam.x);
    await pg.mouse.move(600, 384);
    t('borda: ligada, o mapa anda', Math.abs(x1 - x0) > 50, [x0, x1]);
    t('PC: nenhum erro na página', !errs.length, errs.slice(0, 4));
    await ctx.close();
  }
} finally {
  await br.close();
  srv.stop();
}
console.log(`${bad ? '✘' : '✔'} itens na tela: ${ok} ok, ${bad} falhas`);
process.exit(bad ? 1 : 0);
