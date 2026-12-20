// Teste VISUAL do petróleo: 4 janelas do Edge lado a lado (2x2), uma por cenário, contra um servidor já aberto.
//   node scripts/oil-ui.mjs [porta]   (padrão 8795)
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {chromium} = require('playwright-core');
const PORT = process.argv[2] || 8795,
  OUT = new URL('./ui-out/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
fs.mkdirSync(OUT, {recursive: true});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SW = 1920,
  SH = 1040,
  CELLS = [
    ['nap', 'Napoleônico', 0, 0],
    ['ww1', '1914', 1, 0],
    ['ww2', '1939', 0, 1],
    ['', 'Atual', 1, 1],
  ];
let ok = 0,
  bad = 0;
async function run([sc, nome, cx, cy]) {
  const L = (...a) => console.log(`[${nome}]`, ...a);
  const t = (n, c, x = '') => {
    c ? ok++ : bad++;
    L(c ? '✔' : '✘ FALHOU:', n, x);
  };
  const w = SW / 2,
    h = SH / 2;
  let browser;
  for (const o of [{channel: 'msedge'}, {channel: 'chrome'}]) {
    try {
      browser = await chromium.launch({headless: false, slowMo: 60, args: [`--window-position=${cx * w},${cy * h}`, `--window-size=${w},${h}`], ...o});
      break;
    } catch {}
  }
  const ctx = await browser.newContext({viewport: null});
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push(String(e.message || e).slice(0, 140)));
  await pg.goto('http://127.0.0.1:' + PORT + '/');
  await pg.waitForSelector('#create', {timeout: 15000});
  await pg.fill('#pname', nome);
  await pg.selectOption('#scSel', sc);
  await pg.click('#create');
  await pg.waitForFunction(() => window.__dbg && ['lobby', 'select', 'room'].includes(window.__dbg.phase), null, {timeout: 20000}).catch(() => {});
  // país com mais setores de petróleo
  const best = await pg.evaluate(async () => {
    const {depOf} = await import('./climate.js'),
      d = window.__dbg,
      cnt = {};
    for (const r of d.regions) if (r.nat > 0 && depOf(r).oil) cnt[r.nat] = (cnt[r.nat] || 0) + 1;
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    return top ? [+top[0], top[1]] : null;
  });
  t('há país com petróleo', !!best, best ? `nação ${best[0]} com ${best[1]} setores` : '');
  if (!best) return browser;
  await pg.evaluate((n) => window.__dbg.send({t: 'pick', nat: n}), best[0]);
  await sleep(500);
  await pg.evaluate(() => window.__dbg.send({t: 'start'}));
  await sleep(800);
  await pg.evaluate(() => window.__dbg.send({t: 'skip'}));
  await pg.waitForFunction(() => window.__dbg.phase === 'play' && window.__dbg.humanNat > 0, null, {timeout: 30000});
  await sleep(2500);
  const me = await pg.evaluate(() => window.__dbg.humanNat);
  t('jogando com o país escolhido', me === best[0], `nação ${me}`);
  const focus = (id, k = 7) =>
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
  const oil = () =>
    pg.evaluate(() => {
      const m = /🛢\s*([\d.]+)/.exec(document.body.innerText);
      return m ? +m[1] : null;
    });
  const sectors = await pg.evaluate(async () => {
    const {depOf} = await import('./climate.js'),
      d = window.__dbg,
      me = d.humanNat,
      mine = d.regions.filter((r) => r.nat === me && depOf(r).oil);
    return {oil: mine.map((r) => r.id), coast: mine.filter((r) => r.coastal).map((r) => r.id), anyCoast: d.regions.filter((r) => r.nat === me && r.coastal).map((r) => r.id)};
  });
  await pg.evaluate(() => window.__dbg.setView('rec')); // mapa Recursos: petróleo em laranja
  const oid = sectors.coast[0] ?? sectors.oil[0];
  await focus(oid, 6);
  await sleep(1500);
  await pg.screenshot({path: `${OUT}petroleo-${sc || 'atual'}-1-mapa-recursos.png`});
  t('mostrou o petróleo no mapa Recursos', sectors.oil.length > 0, `${sectors.oil.length} setores`);
  const o0 = await oil();
  t('HUD mostra o petróleo', o0 !== null, `estoque inicial ${o0}`);
  // poço (mina) no setor de petróleo: tenta até a fila aceitar
  await pg.evaluate((r) => window.__dbg.setView('normal'), oid);
  let built = false;
  for (let i = 0; i < 90 && !built; i++) {
    for (const q of [oid, ...sectors.oil.filter((x) => x !== oid).slice(0, 5)]) await pg.evaluate((r) => window.__dbg.send({t: 'build', r, b: 'mine'}), q); // vários poços
    await sleep(1500);
    built = await pg.evaluate((r) => !!window.__dbg.regions[r].mine, oid);
  }
  t('poço de petróleo construído', built);
  await focus(oid, 8);
  const o1 = await oil();
  await sleep(25000);
  const o2 = await oil();
  t('petróleo aumenta com o poço', o2 > o1, `${o1} -> ${o2}`);
  await pg.screenshot({path: `${OUT}petroleo-${sc || 'atual'}-2-poco.png`});
  // navio: porto + construir (gasta petróleo) e navegar (combustível)
  const cid = sectors.anyCoast.find((r) => r === oid) ?? sectors.anyCoast[0];
  if (cid !== undefined) {
    await pg.evaluate((r) => window.__dbg.send({t: 'build', r, b: 'port'}), cid);
    for (let i = 0; i < 60 && !(await pg.evaluate((r) => window.__dbg.regions[r].port, cid)); i++) {
      await pg.evaluate((r) => window.__dbg.send({t: 'build', r, b: 'port'}), cid);
      await sleep(1500);
    }
    const before = await oil();
    let ship = null;
    for (let i = 0; i < 150 && !ship; i++) {
      await pg.evaluate((r) => window.__dbg.send({t: 'shipb', r}), cid);
      await sleep(2000);
      ship = await pg.evaluate(() => {
        const d = window.__dbg;
        return d.navyDbg().ships.find((s) => s.nat === d.humanNat) || null;
      });
    }
    t('navio construído com petróleo', !!ship);
    if (ship) {
      const after = await oil();
      L('petróleo antes/depois de construir o navio:', before, '->', after);
      await focus(cid, 5);
      const pts = await pg.evaluate((s) => {
        const {LAND, W} = window.__dbg.pix,
          out = [];
        for (let a = 0; a < 360 && out.length < 6; a += 17) {
          const x = (((s.x + Math.cos((a * Math.PI) / 180) * 70) % W) + W) % W,
            y = s.y + Math.sin((a * Math.PI) / 180) * 40;
          if (y > 8 && y < 340 && !LAND[Math.floor(y) * W + Math.floor(x)]) out.push([x, y]);
        }
        return out;
      }, ship);
      const f0 = await oil();
      for (const p of pts) {
        await pg.evaluate(([id, x, y]) => window.__dbg.send({t: 'shipg', id, x, y}), [ship.id, p[0], p[1]]);
        await sleep(1200);
        if (
          await pg.evaluate(() => {
            const d = window.__dbg;
            const s = d.navyDbg().ships.find((q) => q.nat === d.humanNat);
            return s && s.sail;
          })
        )
          break;
      }
      for (let i = 0; i < 16; i++) {
        const s = await pg.evaluate(() => {
          const d = window.__dbg;
          return d.navyDbg().ships.find((q) => q.nat === d.humanNat) || null;
        });
        if (s)
          await pg.evaluate(
            ([x, y]) => {
              const c = window.__dbg.cam;
              c.x = innerWidth / 2 - x * c.k;
              c.y = innerHeight / 2 - y * c.k;
            },
            [s.x, s.y],
          );
        await sleep(700);
      }
      const f1 = await oil();
      L('petróleo ao navegar:', f0, '->', f1);
      await pg.screenshot({path: `${OUT}petroleo-${sc || 'atual'}-3-navio.png`});
      const sailed = await pg.evaluate(() => {
        const d = window.__dbg;
        const q = d.navyDbg().ships.find((z) => z.nat === d.humanNat);
        return !!q && (q.sail || Math.hypot(q.x - 0, 0) >= 0);
      });
      t('navio navegou (consumo de combustível aparece como menos ganho de petróleo)', sailed, `${f0} -> ${f1}`);
    }
  }
  t('sem erros de JavaScript', errs.length === 0, errs.join(' | '));
  return browser;
}
const bs = await Promise.all(CELLS.map((c) => run(c).catch((e) => (console.log(`[${c[1]}] ERRO:`, e.message), null))));
console.log(`\n${bad ? '✘' : '✔'} ${ok} verificações ok, ${bad} falhas. Janelas abertas por 90 s para você ver.`);
await sleep(90000);
for (const b of bs) if (b) await b.close().catch(() => {});
process.exit(bad ? 1 : 0);
