// Clica em tudo o que é clicável (menu, sala, partida, engrenagem, janelas) e aperta todas as teclas,
// no PC e no celular, em partida normal e sandbox. Falha se a página soltar erro ou travar. node scripts/botoes.mjs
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
    console.log('✘ FALHOU: ' + name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 400));
  }
};
// sair da partida, instalar, baixar, recarregar e telas do servidor local ficam de fora
const FORA = /sair|fechar sala|encerrar|reiniciar|atualizar|baixar|instalar|tela cheia|compartilhar|tutorial|voltar ao (menu|início)|deixar a/i;
const SEL = 'button, [role="button"], [role="tab"], summary, input[type="checkbox"], input[type="radio"], .chip, [data-tab]';

async function crawl(pg, where, clicked, rounds = 4) {
  for (let round = 0; round < rounds; round++) {
    const list = await pg.evaluate(
      ([sel, fora]) => {
        const re = new RegExp(fora, 'i'),
          out = [];
        let i = 0;
        for (const e of document.querySelectorAll(sel)) {
          const r = e.getBoundingClientRect(),
            label = (e.textContent + ' ' + (e.title || '') + ' ' + (e.getAttribute('aria-label') || '')).trim().replace(/\s+/g, ' ').slice(0, 40),
            key = e.id || e.className + '|' + label;
          if (!r.width || !r.height || e.disabled || getComputedStyle(e).visibility === 'hidden' || re.test(label) || e.closest('a[href], #askov [data-sim]')) continue; // nas perguntas, só o Cancelar
          e.dataset.crawl = ++i;
          out.push({i, key});
        }
        return out;
      },
      [SEL, FORA.source],
    );
    let fez = 0;
    for (const {i, key} of list) {
      if (clicked.has(key)) continue;
      clicked.add(key);
      fez++;
      // clique pelo DOM: botões cobertos por outra janela também são exercitados
      await pg.evaluate((n) => document.querySelector(`[data-crawl="${n}"]`)?.click(), i).catch(() => {});
      await sleep(25);
    }
    if (!fez) break;
  }
}

async function run(name, device, sandbox) {
  const ctx = await br.newContext(device),
    pg = await ctx.newPage(),
    errs = [];
  pg.on('pageerror', (e) => errs.push(String(e.message || e).slice(0, 140)));
  pg.on('console', (m) => m.type() === 'error' && !/serverinfo|404|ServiceWorker|fetching the script/i.test(m.text()) && errs.push(m.text().slice(0, 140)));
  pg.on('dialog', (d) => d.dismiss().catch(() => {}));
  pg.on('popup', (p) => p.close().catch(() => {}));
  await pg.goto(srv.url);
  await pg.waitForSelector('#create', {timeout: 15000});
  await pg.fill('#pname', 'Botoes');
  const clicked = new Set();
  if (!sandbox) {
    await crawl(pg, 'menu', clicked, 3);
    await pg.goto(srv.url);
    await pg.waitForSelector('#create', {timeout: 15000});
    await pg.fill('#pname', 'Botoes');
  } else await pg.evaluate(() => document.querySelector('#modeSeg [data-m="2"]').click());
  await pg.evaluate(() => document.querySelector('#create').click());
  await pg.waitForFunction(() => window.__dbg && ['lobby', 'select', 'room'].includes(window.__dbg.phase), null, {timeout: 20000});
  await pg.evaluate(() => window.__dbg.send({t: 'start'}));
  if (!sandbox) {
    await sleep(700);
    await pg.evaluate(() => window.__dbg.send({t: 'skip'}));
  }
  await pg.waitForFunction(() => window.__dbg.phase === 'play', null, {timeout: 30000});
  await sleep(1500);
  // clica num setor meu para abrir o painel do setor e as ações dele
  const setor = () =>
    pg.evaluate(async () => {
      const d = window.__dbg,
        r = d.regions.find((x) => x.nat === d.humanNat) || d.regions.find((x) => x.nat > 0);
      return !!r;
    });
  await setor();
  await crawl(pg, 'partida', clicked, 5);
  const box = pg.viewportSize();
  for (const [fx, fy] of [
    [0.5, 0.5],
    [0.35, 0.4],
    [0.65, 0.6],
    [0.3, 0.55],
  ]) {
    await pg.mouse.click(box.width * fx, box.height * fy).catch(() => {});
    await sleep(150);
    await crawl(pg, 'setor', clicked, 2);
    await pg.mouse.click(box.width * fx, box.height * fy, {button: 'right'}).catch(() => {});
  }
  for (const k of 'abcdefghijklmnopqrstuvwxyz0123456789'.split('').concat(['Escape', 'Tab', 'Space', 'Enter', 'ArrowUp', 'ArrowLeft', '+', '-', '?'])) {
    await pg.keyboard.press(k).catch(() => {});
    await sleep(15);
  }
  await pg.mouse.move(box.width / 2, box.height / 2);
  await pg.mouse.wheel(0, -600).catch(() => {});
  await pg.mouse.wheel(0, 900).catch(() => {});
  await pg.mouse.down();
  await pg.mouse.move(box.width / 2 + 200, box.height / 2 + 100, {steps: 6});
  await pg.mouse.up();
  await sleep(800);
  const vivo = await Promise.race([pg.evaluate(() => 1), sleep(5000).then(() => 0)]);
  t(name + ': a página continua respondendo', vivo === 1);
  t(name + ': clicou em controles', clicked.size > (name.startsWith('PC') ? 40 : 15), clicked.size);
  t(name + ': nenhum erro na página', !errs.length, [...new Set(errs)].slice(0, 5));
  console.log(`  ${name}: ${clicked.size} controles`);
  await ctx.close();
}

try {
  const pc = {viewport: {width: 1366, height: 768}},
    cel = {viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true};
  for (const [n, d, sb] of [
    ['PC normal', pc, false],
    ['PC sandbox', pc, true],
    ['celular normal', cel, false],
    ['celular sandbox', cel, true],
  ])
    await run(n, d, sb).catch((e) => t(n + ': o roteiro terminou', false, e.message.slice(0, 200)));
} finally {
  await br.close();
  srv.stop();
}
console.log(`\n${bad ? '✘' : '✔'} botões: ${ok} ok, ${bad} falhas`);
process.exit(bad ? 1 : 0);
