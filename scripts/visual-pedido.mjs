// Teste visual (janela aberta) dos passos manuais: barra de construção, porto/navio, recursos, troca, diplomacia e trilho.
//   node scripts/visual-pedido.mjs [porta]   (servidor já rodando: node local/live.mjs --port=8801 --no-open)
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {chromium} = require('playwright-core');
const PORT = process.argv[2] || 8801,
  OUT = new URL('./ui-out/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
fs.mkdirSync(OUT, {recursive: true});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0,
  bad = 0,
  pg;
const t = async (n, c, x = '') => {
  c ? ok++ : bad++;
  console.log(c ? '  ✔' : '  ✘ FALHOU:', n, x);
  if (!c) await pg.screenshot({path: `${OUT}FALHA-${n.replace(/[^a-z0-9]+/gi, '-').slice(0, 50)}.png`}).catch(() => {});
};
let browser;
for (const o of [{channel: 'msedge'}, {channel: 'chrome'}]) {
  try {
    browser = await chromium.launch({headless: false, slowMo: 250, args: ['--window-size=1400,900'], ...o});
    break;
  } catch {}
}
if (!browser) throw new Error('sem Edge/Chrome');
const ctx = await browser.newContext({viewport: {width: 1400, height: 860}});
pg = await ctx.newPage();
const errs = [];
pg.on('pageerror', (e) => errs.push(String(e.message || e).slice(0, 200)));
try {
  console.log('\n== 3. sala Sandbox ==');
  await pg.goto('http://localhost:' + PORT + '/');
  await pg.waitForSelector('#create', {timeout: 15000});
  await pg.fill('#pname', 'Teste');
  await pg.selectOption('#scSel', '');
  await pg.click('#modeSeg [data-m="2"]');
  await pg.click('#create');
  await pg.waitForFunction(() => window.__dbg && ['lobby', 'select', 'room'].includes(window.__dbg.phase), null, {timeout: 20000}).catch(() => {});
  await pg.waitForFunction(() => window.__dbg.regions.some((r) => r.nat > 0 && r.coastal), null, {timeout: 20000});
  const nat = await pg.evaluate(() => window.__dbg.regions.find((r) => r.nat > 0 && r.coastal).nat);
  await pg.evaluate((nat) => window.__dbg.send({t: 'pick', nat}), nat);
  await pg.waitForFunction((n) => window.__dbg.humanNat === n, nat, {timeout: 10000}).catch(() => {});
  await pg.evaluate(() => window.__dbg.send({t: 'start'}));
  await pg.waitForFunction(() => window.__dbg.phase === 'play', null, {timeout: 30000});
  await sleep(1500);
  await pg.evaluate(() => {
    const s = window.__dbg.send;
    s({t: 'sb', k: 'god', v: 0});
    s({t: 'sb', k: 'def', v: 1});
    s({t: 'sb', k: 'inf', v: 1});
  });
  await sleep(2500);
  await t('controlando um país', (await pg.evaluate(() => window.__dbg.humanNat)) === nat);

  // clica de verdade num setor litorâneo seu (centra a câmera antes)
  const clickReg = async (id, k = 6) => {
    await pg.evaluate(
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
    await sleep(500);
    await pg.mouse.click(700, 400);
    await sleep(500);
    return pg.evaluate(() => window.__dbg.selReg?.id);
  };
  const mineCoast = await pg.evaluate(() => {
    const d = window.__dbg;
    return d.regions.filter((r) => r.nat === d.humanNat && r.coastal && !r.rebel).map((r) => r.id);
  });
  let S0 = await clickReg(mineCoast[0]);
  console.log('  setor selecionado:', S0, 'esperado', mineCoast[0]);
  if (S0 === undefined) S0 = mineCoast[0];
  await t(
    'setor seu selecionado (barra de baixo)',
    await pg
      .locator('#bbuild [data-cat]')
      .count()
      .then((n) => n >= 3),
    'categorias: ' + (await pg.locator('#bbuild [data-cat]').count()),
  );
  await pg.screenshot({path: OUT + 'vp-1-barra.png'});

  console.log('\n== 4. categorias ==');
  const bb = await pg.locator('#bbuild').boundingBox();
  const cats = await pg.$$eval('#bbuild [data-cat]', (b) => b.map((x) => x.dataset.cat));
  console.log('  categorias:', cats.join(','));
  for (const c of cats) {
    await pg.click(`#bbuild [data-cat="${c}"]`);
    await sleep(500);
    const info = await pg.evaluate(() => {
      const p = document.querySelector('#bpop'),
        b = document.querySelector('#bbuild');
      if (!p.classList.contains('on')) return {on: false};
      const pr = p.getBoundingClientRect(),
        br = b.getBoundingClientRect();
      return {
        on: true,
        popBottom: pr.bottom,
        barTop: document.querySelector('#bbuild [data-cat].on').getBoundingClientRect().top,
        barH: br.height,
        n: p.querySelectorAll('[data-b]').length,
      };
    });
    await pg.screenshot({path: `${OUT}vp-2-cat-${c}.png`});
    await t(`categoria ${c}: lista aberta acima do botão da categoria`, info.on && info.popBottom <= info.barTop + 2, JSON.stringify(info));
    await t(`categoria ${c}: card não cresceu`, info.on && Math.abs(info.barH - bb.height) < 3, `antes ${bb.height} depois ${info.barH}`);
  }
  // Esc
  await pg.click('#bbuild [data-cat="inf"]');
  await sleep(300);
  console.log('  antes Esc: insp', await pg.evaluate(() => window.__dbg.inspectReg?.id), 'sel', await pg.evaluate(() => window.__dbg.selReg?.id));
  await pg.keyboard.press('Escape');
  await sleep(400);
  console.log('  depois Esc: insp', await pg.evaluate(() => window.__dbg.inspectReg?.id), 'sel', await pg.evaluate(() => window.__dbg.selReg?.id));
  await t('Esc fecha a lista', !(await pg.evaluate(() => document.querySelector('#bpop').classList.contains('on'))));
  console.log(
    '  bbuild após Esc:',
    (await pg.evaluate(() => document.querySelector('#bbuild').innerText)).slice(0, 200),
    '| sel:',
    await pg.evaluate(() => window.__dbg.selReg?.id),
  );
  await t('Esc fecha a lista SEM desmarcar o setor', (await pg.evaluate(() => window.__dbg.selReg?.id)) !== undefined);
  await clickReg(S0);
  // clique fora
  await pg.click('#bbuild [data-cat="def"]');
  await sleep(300);
  await pg.mouse.click(700, 150);
  await sleep(500);
  const afterOut = await pg.evaluate(() => document.querySelector('#bpop').classList.contains('on'));
  await t('clique fora fecha a lista', !afterOut);
  // escolher item fecha + constrói
  await clickReg(S0);
  await pg.click('#bbuild [data-cat="inf"]');
  await sleep(400);
  const hadFab = await pg.evaluate((id) => !!window.__dbg.regions[id].fab, S0);
  if (!hadFab) {
    await pg.click('#bpop [data-b="fab"]');
    await sleep(800);
    await t('escolher item fecha a lista', !(await pg.evaluate(() => document.querySelector('#bpop').classList.contains('on'))));
    await pg.waitForFunction((id) => window.__dbg.regions[id].fab, S0, {timeout: 15000}).catch(() => {});
    await t('construir Fábrica funciona', await pg.evaluate((id) => !!window.__dbg.regions[id].fab, S0));
  }

  console.log('\n== 5. porto + navio ==');
  await clickReg(S0);
  await pg.click('#bbuild [data-cat="atk"]');
  await sleep(400);
  if (!(await pg.evaluate((id) => !!window.__dbg.regions[id].port, S0))) {
    await pg.click('#bbuild [data-cat="inf"]');
    await sleep(300);
    await pg.click('#bpop [data-b="port"]');
    await pg.waitForFunction((id) => window.__dbg.regions[id].port, S0, {timeout: 20000}).catch(() => {});
  }
  await t('porto construído', await pg.evaluate((id) => !!window.__dbg.regions[id].port, S0));
  await clickReg(S0);
  await pg.click('#bbuild [data-cat="atk"]');
  await sleep(500);
  await pg.screenshot({path: OUT + 'vp-3-ataque.png'});
  const shipSel = await pg.$$eval('#bpop [data-b]', (b) => b.map((x) => x.dataset.b + (x.disabled ? '(off)' : '')));
  console.log('  itens de Ataque:', shipSel.join(', '));
  const shipBtn = pg.locator('#bpop [data-b^="ship"], #bpop [data-ship], #bpop button:has-text("Navio")').first();
  if (await shipBtn.count()) {
    await shipBtn.click();
    await sleep(1500);
  } else await pg.evaluate((r) => window.__dbg.send({t: 'shipb', r}), S0);
  await pg.waitForFunction(() => window.__dbg.navyDbg().ships.some((s) => s.nat === window.__dbg.humanNat), null, {timeout: 20000}).catch(() => {});
  await t('navio construído', await pg.evaluate(() => window.__dbg.navyDbg().ships.some((s) => s.nat === window.__dbg.humanNat)));
  await sleep(800);
  await pg.screenshot({path: OUT + 'vp-4-frota.png'});
  const ov = await pg.evaluate(() => {
    const f = document.querySelector('#fleet');
    if (!f || getComputedStyle(f).display === 'none') return {fleet: false};
    const fr = f.getBoundingClientRect(),
      out = {fleet: true, rect: [fr.left, fr.top, fr.right, fr.bottom].map(Math.round)};
    for (const id of ['mini', 'bmini', 'tools']) {
      const e = document.getElementById(id);
      if (!e || getComputedStyle(e).display === 'none') continue;
      const r = e.getBoundingClientRect();
      out[id] = !(fr.right <= r.left || fr.left >= r.right || fr.bottom <= r.top || fr.top >= r.bottom);
    }
    return out;
  });
  console.log('  cartão da frota:', JSON.stringify(ov));
  await t('cartão da frota não cobre minimapa/ferramentas', !ov.mini && !ov.bmini && !ov.tools, JSON.stringify(ov));

  console.log('\n== 6. recursos ==');
  const rr = await pg.evaluate(() => {
    const d = window.__dbg;
    return d.regions.filter((r) => r.nat === d.humanNat).map((r) => ({id: r.id, f: r.ebf, mfe: r.mfe}));
  });
  await clickReg(S0);
  const hasRec = await pg.locator('#bbuild [data-cat="rec"]').count();
  await t('categoria Recursos existe (economia ligada)', hasRec > 0);
  if (hasRec) {
    // percorre vários setores seus e compara habilitação com depósito
    const ids = await pg.evaluate(() => {
      const d = window.__dbg;
      return d.regions
        .filter((r) => r.nat === d.humanNat && !r.rebel)
        .map((r) => r.id)
        .slice(0, 14);
    });
    let seenOff = false,
      seenOn = false,
      bad6 = [];
    for (const id of ids) {
      await clickReg(id, 5);
      await pg.click('#bbuild [data-cat="rec"]').catch(() => {});
      await sleep(350);
      const st = await pg.evaluate(() => {
        const o = {};
        document.querySelectorAll('#bpop [data-b]').forEach((b) => (o[b.dataset.b] = b.style.opacity === '0.45' ? 'sem-dep' : 'ok'));
        return o;
      });
      const reg = await pg.evaluate((id) => {
        const r = window.__dbg.regions[id];
        return {
          depFe: r.dFe ?? null,
          ebf: r.ebf,
          keys: Object.keys(r)
            .filter((k) => /^(d|dep|res|ore|fe|ca|oil|for)/i.test(k))
            .slice(0, 12),
        };
      }, id);
      console.log('  setor', id, JSON.stringify(st), JSON.stringify(reg));
      if (Object.values(st).includes('sem-dep')) seenOff = true;
      if (st.mfe === 'ok' || st.mca === 'ok' || st.poc === 'ok' || st.ser === 'ok') seenOn = true;
      await pg.keyboard.press('Escape');
    }
    await pg.screenshot({path: OUT + 'vp-5-recursos.png'});
    await t('há setores com minas desabilitadas (sem depósito)', seenOff);
    console.log('  (habilitadas em algum setor:', seenOn, ')');
  }

  await pg.screenshot({path: OUT + 'vp-6-fim-parte1.png'});
  console.log('\nerros de página:', errs.length ? errs.join(' | ') : 'nenhum');
  console.log(`\nPARTE 1: ${ok} ok, ${bad} falhas`);
  globalThis.__state = {nat};
  if (process.env.KEEP) await sleep(600000);
} catch (e) {
  console.log('ERRO no script:', e.message);
  await pg.screenshot({path: OUT + 'FALHA-script.png'}).catch(() => {});
}
await browser.close();
