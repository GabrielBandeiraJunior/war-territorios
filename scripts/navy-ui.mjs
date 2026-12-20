// Teste VISUAL da marinha no navegador (janela aberta): 4 cenários x (com bots / sem bots).
//   node scripts/navy-ui.mjs [nap|ww1|ww2|atual]   (precisa do Edge ou Chrome; prints em scripts/ui-out/)
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {chromium} = require('playwright-core');
const PORT = 8796,
  OUT = new URL('./ui-out/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
fs.mkdirSync(OUT, {recursive: true});
let ok = 0,
  bad = 0;
const t = (n, c, x = '') => {
  c ? ok++ : bad++;
  console.log(c ? '  ✔' : '  ✘ FALHOU:', n, x);
};
const here = new URL('../local/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, ''),
  bundle = OUT + 'servidor-navios.cjs';
const {build} = createRequire(here + '/package.json')('esbuild');
await build({
  entryPoints: [here + '/server.mjs'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  outfile: bundle,
  logLevel: 'error',
  alias: {'cloudflare:workers': here + '/shim.mjs'},
  external: ['bufferutil', 'utf-8-validate'],
  define: {'import.meta.dirname': JSON.stringify(here), 'import.meta.url': JSON.stringify('file:///' + here.replace(/\\/g, '/') + '/server.mjs')},
});
const srv = spawn(process.execPath, [bundle, '--port=' + PORT], {stdio: 'ignore', cwd: here, env: {...process.env, WAR_NO_OPEN: '1'}});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let browser;
const SC = [
  ['nap', 'Guerras Napoleônicas'],
  ['ww1', '1ª Guerra (1914)'],
  ['ww2', '2ª Guerra (1939)'],
  ['', 'Atual'],
];
const only = process.argv[2];
try {
  for (let i = 0; i < 40; i++) {
    try {
      if ((await fetch('http://127.0.0.1:' + PORT + '/')).ok) break;
    } catch {}
    await sleep(250);
  }
  for (const o of [{channel: 'msedge'}, {channel: 'chrome'}]) {
    try {
      browser = await chromium.launch({headless: false, slowMo: 120, args: ['--window-size=1400,900'], ...o});
      break;
    } catch {}
  }
  if (!browser) throw new Error('nenhum Edge/Chrome encontrado');
  for (const [sc, nome] of SC) {
    if (only && only !== (sc || 'atual')) continue;
    for (const bots of [0, 1]) {
      console.log(`\n=== ${nome} — ${bots ? 'COM bots' : 'SEM bots'} ===`);
      const ctx = await browser.newContext({viewport: {width: 1400, height: 860}});
      const pg = await ctx.newPage();
      const errs = [];
      pg.on('pageerror', (e) => errs.push(String(e.message || e).slice(0, 160)));
      await pg.goto('http://127.0.0.1:' + PORT + '/');
      await pg.waitForSelector('#create', {timeout: 15000});
      await pg.fill('#pname', 'Teste');
      await pg.selectOption('#scSel', sc);
      await pg.click('#modeSeg [data-m="2"]'); // sandbox: ouro infinito e controle total (bots ligados/desligados por mensagem do anfitrião)
      await pg.click('#create');
      await pg.waitForFunction(() => window.__dbg && ['lobby', 'select', 'room'].includes(window.__dbg.phase), null, {timeout: 20000}).catch(() => {});
      await pg.evaluate(() => window.__dbg.send({t: 'start'}));
      await pg.waitForFunction(() => window.__dbg.phase === 'play', null, {timeout: 30000});
      await sleep(1500);
      // controla UM país (o primeiro com costa), bots ligados ou não, jogo acelerado se houver bots
      const nat = await pg.evaluate(() => {
        const d = window.__dbg,
          r = d.regions.find((r) => r.nat > 0 && r.coastal && r.armies > 0);
        return r.nat;
      });
      await pg.evaluate(
        ([nat, bots]) => {
          const s = window.__dbg.send;
          s({t: 'sb', k: 'god', v: 0});
          s({t: 'sb', k: 'def', v: bots});
          s({t: 'sb', k: 'ctl', nat});
          s({t: 'sb', k: 'gold', nat, n: 99999});
          if (bots) s({t: 'sb', k: 'spd', v: 4});
        },
        [nat, bots],
      );
      await pg.waitForFunction((n) => window.__dbg.humanNat === n, nat, {timeout: 10000}).catch(() => {});
      await sleep(1500);
      const info = await pg.evaluate(() => {
        const d = window.__dbg,
          me = d.humanNat;
        const mine = d.regions.filter((r) => r.nat === me && r.coastal);
        return {me, n: mine.length, sc: d.sc ?? null};
      });
      t('tem setor litorâneo para o porto', info.n > 0, `nação ${info.me}, ${info.n} setores`);
      // porto + navio
      const rid = await pg.evaluate(() => {
        const d = window.__dbg,
          me = d.humanNat,
          mine = d.regions.filter((r) => r.nat === me && r.coastal);
        // prefere o setor com mais água em volta (mar aberto, não mar fechado nem Ártico)
        const {LAND, W} = d.pix,
          wat = (r) => {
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
      t('navio construído e aparece na tela', !!sh);
      if (!sh) {
        await ctx.close();
        continue;
      }
      const focus = (x, y, k) =>
        pg.evaluate(
          ([x, y, k]) => {
            const c = window.__dbg.cam;
            c.k = k;
            c.x = innerWidth / 2 - x * k;
            c.y = innerHeight / 2 - y * k;
            window.__dbg.setView && 0;
          },
          [x, y, k],
        );
      await focus(sh.x, sh.y, 5);
      await sleep(600);
      await pg.screenshot({path: `${OUT}navio-${sc || 'atual'}-${bots}-1-pronto.png`});
      // ponto de mar longe (>=70 células), na água do mesmo mar: tenta alguns candidatos até o servidor aceitar
      const seaPts = await pg.evaluate((s) => {
        const d = window.__dbg,
          {LAND, W} = d.pix,
          out = [];
        for (let a = 0; a < 360 && out.length < 12; a += 13) {
          for (const r of [90, 60, 40]) {
            const x = (((s.x + Math.cos((a * Math.PI) / 180) * r) % W) + W) % W,
              y = s.y + Math.sin((a * Math.PI) / 180) * r * 0.6;
            if (y > 8 && y < 340 && !LAND[Math.floor(y) * W + Math.floor(x)]) {
              out.push([x, y]);
              break;
            }
          }
        }
        return out;
      }, sh);
      const order = async (x, y) => {
        await pg.evaluate(([id, x, y]) => window.__dbg.send({t: 'shipg', id, x, y}), [sh.id, x, y]);
        await sleep(900);
        const a = await mineShip();
        const W = 720;
        return !!a && (a.sail || Math.hypot(Math.min(Math.abs(a.x - x), W - Math.abs(a.x - x)), a.y - y) < 2.5);
      };
      let first = null;
      for (const p of seaPts)
        if (await order(p[0], p[1])) {
          first = p;
          break;
        }
      t('1ª ordem de posto aceita (navio navegando)', !!first);
      // acompanha a viagem: nunca sobre a terra
      let onLand = 0,
        samples = 0,
        shot = false;
      const land = (s) =>
        pg.evaluate((s) => {
          const {LAND, W} = window.__dbg.pix;
          return !!LAND[Math.floor(s.y) * W + (Math.floor(s.x) % W)];
        }, s);
      let second = null;
      for (let i = 0; i < 70; i++) {
        const s = await mineShip();
        if (!s) break;
        samples++;
        if (await land(s)) onLand++;
        await focus(s.x, s.y, 5);
        if (i === 2 && !second) {
          // 2ª ordem NO MEIO da viagem: precisa aceitar de novo
          for (const p of seaPts.slice().reverse())
            if (await order(p[0], p[1])) {
              second = p;
              break;
            }
          t('2ª ordem de posto (no meio da viagem) aceita', !!second);
        }
        if (!s.sail) break;
        await sleep(500);
      }
      t('navio só passou pela água', onLand === 0, `${samples} amostras, ${onLand} sobre terra`);
      for (let i = 0; i < 60; i++) {
        const q = await mineShip();
        if (!q || !q.sail) break;
        await focus(q.x, q.y, 5);
        await sleep(500);
      }
      sh = await mineShip();
      t('chegou ao posto e ficou parado', !!sh && !sh.sail, sh ? `sail=${sh.sail}` : '');
      // 3ª ordem depois de chegar
      const third = seaPts.length ? await order(seaPts[1 % seaPts.length][0], seaPts[1 % seaPts.length][1]) : false;
      t('3ª ordem (depois de parado) aceita', !!third);
      for (let i = 0; i < 30; i++) {
        const s = await mineShip();
        if (!s || !s.sail) break;
        await focus(s.x, s.y, 5);
        await sleep(500);
      }
      // passa o mouse sobre o navio: círculo + card com país e bandeira
      sh = await mineShip();
      await focus(sh.x, sh.y, 5);
      await sleep(500);
      const sp = await pg.evaluate((s) => {
        const c = window.__dbg.cam;
        return [s.x * c.k + c.x, s.y * c.k + c.y];
      }, sh);
      let card = '';
      for (let k = 0; k < 4 && !card; k++) {
        const q = await mineShip();
        await focus(q.x, q.y, 5);
        await sleep(1500);
        const c = await pg.evaluate((s) => {
          const c = window.__dbg.cam;
          return [s.x * c.k + c.x, s.y * c.k + c.y];
        }, q);
        await pg.mouse.move(c[0] - 40, c[1] - 40);
        await pg.mouse.move(c[0], c[1], {steps: 8});
        await pg.mouse.move(c[0] + 2, c[1] + 1, {steps: 2});
        await sleep(700);
        card = await pg.evaluate(() => {
          const e = document.getElementById('shipcard');
          return e && e.style.display !== 'none' && e.offsetParent !== null ? e.innerText.replace(/\s+/g, ' ') : '';
        });
      }
      t('card do navio ao passar o mouse', card.length > 5, card);
      await pg.screenshot({path: `${OUT}navio-${sc || 'atual'}-${bots}-2-hover.png`});
      await pg.mouse.move(sp[0] + 300, sp[1] + 200, {steps: 6});
      await sleep(500);
      const card2 = await pg.evaluate(() => {
        const e = document.getElementById('shipcard');
        return e && e.style.display !== 'none' && e.offsetParent !== null;
      });
      t('card some ao tirar o mouse (círculo some junto)', !card2);
      if (bots) {
        // espera os bots construírem navios e manda o nosso ao encontro do mais próximo
        let foe = null;
        for (let i = 0; i < 90 && !foe; i++) {
          foe = await pg.evaluate(() => {
            const d = window.__dbg,
              l = d.navyDbg().ships;
            return l.find((s) => s.nat !== d.humanNat) || null;
          });
          if (!foe) await sleep(1000);
        }
        t('bots construíram navios', !!foe, foe ? `nação ${foe.nat}` : 'nenhum em 90 s');
        if (foe) {
          const sh0 = await mineShip(),
            n0 = await pg.evaluate(() => window.__dbg.navyDbg().nshots);
          await pg.evaluate(([id, x, y]) => window.__dbg.send({t: 'shipg', id, x, y}), [sh0.id, foe.x, foe.y]);
          for (let i = 0; i < 50; i++) {
            const s = await mineShip(),
              f = await pg.evaluate((id) => window.__dbg.navyDbg().ships.find((q) => q.id === id), foe.id);
            if (s) await focus((s.x + (f ? f.x : s.x)) / 2, (s.y + (f ? f.y : s.y)) / 2, 5);
            await sleep(700);
            if (!f) break;
          }
          const n1 = await pg.evaluate(() => window.__dbg.navyDbg().nshots);
          shot = n1 > n0;
          t('houve disparos entre navios (vistos na tela)', shot, `${n1 - n0} salvas`);
          await pg.screenshot({path: `${OUT}navio-${sc || 'atual'}-${bots}-3-combate.png`});
        }
      }
      t('sem erros de JavaScript', errs.length === 0, errs.join(' | '));
      await pg.evaluate(() => document.querySelector('#leave') && document.querySelector('#leave').click());
      await sleep(800);
      await ctx.close();
    }
  }
} catch (e) {
  bad++;
  console.log('  ✘ ERRO:', e.message);
} finally {
  if (browser) await browser.close().catch(() => {});
  srv.kill();
}
console.log(`\n${bad ? '✘' : '✔'} ${ok} verificações ok, ${bad} falhas`);
process.exit(bad ? 1 : 0);
