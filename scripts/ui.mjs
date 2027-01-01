// Teste de interface no navegador real (Edge/Chrome sem janela): sobe o servidor local, cria uma sala e confere os controles do PC.
//   node scripts/ui.mjs            (precisa do Edge ou Chrome instalado; prints em scripts/ui-out/)
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {chromium} = require('playwright-core');
const PORT = 8791,
  OUT = new URL('./ui-out/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
fs.mkdirSync(OUT, {recursive: true});
let ok = 0,
  bad = 0;
const t = (n, c, x = '') => {
  if (c) {
    ok++;
    console.log('  ✔', n, x);
  } else {
    bad++;
    console.log('  ✘ FALHOU:', n, x);
  }
};
const here = new URL('../local/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, ''),
  bundle = OUT + 'servidor.cjs';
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
try {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch('http://127.0.0.1:' + PORT + '/');
      if (r.ok) break;
    } catch {}
    await sleep(250);
  }
  let launch = null;
  for (const o of [{channel: 'msedge'}, {channel: 'chrome'}]) {
    try {
      browser = await chromium.launch({headless: true, ...o});
      launch = o.channel;
      break;
    } catch {}
  }
  if (!browser) throw new Error('nenhum Edge/Chrome encontrado');
  console.log('navegador:', launch);
  const ctx = await browser.newContext({viewport: {width: 1400, height: 860}, hasTouch: false, locale: 'pt-BR'});
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push(String(e.message || e).slice(0, 160)));
  const ordens = []; // o que o navegador mandou: nos 10 min iniciais o servidor recusa ataques, então conferimos a ordem e não a tropa
  pg.on('websocket', (w) => w.on('framesent', (f) => typeof f.payload === 'string' && ordens.push(JSON.parse(f.payload))));
  const boot = async (pg) => {
    await pg.goto('http://127.0.0.1:' + PORT + '/');
    await pg.waitForSelector('#create', {timeout: 15000});
    await pg.fill('#pname', 'Teste');
    await pg.evaluate(() => document.querySelector('#modeSeg [data-m="2"]').click()); // modo livre: ataca sem declarar guerra nem esperar os 10 min de proteção
    await pg.click('#create');
    await pg.waitForFunction(() => window.__dbg && ['lobby', 'select', 'room'].includes(window.__dbg.phase), null, {timeout: 20000}).catch(() => {});
    await pg.evaluate(() => {
      const d = window.__dbg;
      d.send({t: 'start'});
    });
    await sleep(800);
    await pg.evaluate(() => {
      window.__dbg.send({t: 'skip'});
    });
    await pg.waitForFunction(() => window.__dbg.phase === 'play' && window.__dbg.humanNat > 0, null, {timeout: 30000});
    await sleep(3000);
  }; // a câmera inicial termina de se acomodar
  await boot(pg);
  console.log('\n== Partida iniciada no navegador ==');
  t('sem erros de JavaScript ao entrar', errs.length === 0, errs.join(' | '));
  // escolhe um setor nosso com vizinho inimigo e centra a câmera nele
  const info = await pg.evaluate(() => {
    const d = window.__dbg,
      R = d.regions,
      me = d.humanNat;
    let best = null;
    for (const a of R) {
      if (a.nat !== me || a.armies < 8) continue;
      const e = a.adj.map((i) => R[i]).filter((x) => x.nat !== me && x.nat);
      if (e.length) {
        best = {a: a.id, b: e[0].id};
        break;
      }
    }
    if (!best)
      for (const a of R) {
        if (a.nat !== me) continue;
        const e = a.adj.map((i) => R[i]).filter((x) => x.nat !== me && x.nat);
        if (e.length) {
          best = {a: a.id, b: e[0].id};
          break;
        }
      }
    return best && {...best, me};
  });
  t('há um setor nosso com vizinho inimigo', !!info);
  if (!info) throw new Error('sem cenário');
  const place = async (id) =>
    pg.evaluate((id) => {
      const d = window.__dbg,
        r = d.regions[id],
        c = d.cam,
        k = 9;
      c.k = k;
      c.x = innerWidth / 2 - r.cx * k;
      c.y = innerHeight / 2 - r.cy * k;
      return true;
    }, id);
  const mid = async (a, b, k) => {
    await pg.evaluate(
      ([a, b, k]) => {
        const d = window.__dbg,
          A = d.regions[a],
          B = d.regions[b],
          c = d.cam,
          dx = B.cx - A.cx;
        c.k = k;
        c.x = innerWidth / 2 - (A.cx + dx / 2) * k;
        c.y = innerHeight / 2 - (A.cy + (B.cy - A.cy) / 2) * k;
      },
      [a, b, k],
    );
    await sleep(500);
  };
  await mid(info.a, info.b, 9);
  const pos = async (id) =>
    pg.evaluate((id) => {
      const d = window.__dbg,
        r = d.regions[id],
        c = d.cam,
        rc = document.querySelector('canvas').getBoundingClientRect();
      return {x: rc.left + r.cx * c.k + c.x, y: rc.top + r.cy * c.k + c.y};
    }, id);
  const arm = async (id) => pg.evaluate((id) => window.__dbg.regions[id].armies, id);
  const own = async (id) => pg.evaluate((id) => window.__dbg.regions[id].nat, id);
  let pa = await pos(info.a),
    pb = await pos(info.b);
  // topo: o setor destino precisa estar visível; se cair fora da tela, aproxima da metade
  console.log('\n== Mover tropas no PC ==');
  // 0) seleção múltipla (Shift+clique): botão de reconstruir vários setores danificados de uma vez
  {
    const ids = await pg.evaluate(() => {
      const d = window.__dbg,
        me = d.humanNat;
      return d.regions
        .filter((x) => x.nat === me)
        .slice(0, 3)
        .map((x) => x.id);
    });
    await pg.evaluate((ids) => {
      for (const i of ids) window.__dbg.regions[i].dam = 0.5;
    }, ids);
    for (const i of ids) {
      await mid(i, i, 6);
      const p = await pos(i);
      await pg.keyboard.down('Shift');
      await pg.mouse.click(p.x, p.y);
      await pg.keyboard.up('Shift');
      await sleep(250);
    }
    const n = await pg.evaluate(() => window.__dbg.multi.size);
    const txt = await pg.evaluate(() => (document.querySelector('[data-recall]') || {}).textContent || '');
    t('Shift+clique seleciona vários setores e oferece reconstruir todos', n >= 2 && /Reconstruir \d+ danificados/.test(txt), 'selecionados ' + n + ' botão: ' + txt);
    await pg.keyboard.press('Escape');
    await sleep(200);
  }
  // 1) clique em A e clique em B NÃO envia
  await pg.mouse.click(pa.x, pa.y);
  await sleep(200);
  const a0 = await arm(info.a);
  await pg.mouse.click(pb.x, pb.y);
  await sleep(900);
  const a1 = await arm(info.a);
  const mk = await pg.evaluate(() => window.__dbg.marches.filter((m) => m.nat === window.__dbg.humanNat).length);
  t('clicar num setor e depois em outro NÃO envia tropas', a1 >= a0 - 0.5 && mk === 0, `tropas ${a0.toFixed(1)} -> ${a1.toFixed(1)}, marchas ${mk}`);
  // 2) arrastar de A até B envia
  await mid(info.a, info.b, 9);
  pa = await pos(info.a);
  pb = await pos(info.b);
  await pg.mouse.move(pa.x, pa.y);
  await pg.mouse.down();
  await pg.mouse.move((pa.x + pb.x) / 2, (pa.y + pb.y) / 2, {steps: 6});
  await pg.mouse.move(pb.x, pb.y, {steps: 6});
  await pg.screenshot({path: OUT + 'arrastando.png'});
  await pg.mouse.up();
  await sleep(900);
  const a2 = await arm(info.a);
  t(
    'arrastar de um setor seu até o vizinho ENVIA as tropas',
    ordens.some((o) => o.t === 'send' && o.from === info.a && o.to === info.b),
    `tropas ${a1.toFixed(1)} -> ${a2.toFixed(1)}`,
  );
  await pg.screenshot({path: OUT + 'depois-do-arrasto.png'});
  // 2b) Espaço recruta tropas no setor selecionado (e não aperta o botão que está com foco)
  await mid(info.a, info.b, 9);
  await pg.keyboard.press('Escape'); // limpa a seleção que o arrasto deixou (clicar de novo no mesmo setor desmarcaria)
  await sleep(200);
  const pa0 = await pos(info.a);
  await pg.mouse.click(pa0.x, pa0.y);
  await sleep(300);
  const r0 = await arm(info.a);
  await pg.keyboard.press('Space');
  await sleep(900);
  const r1 = await arm(info.a);
  t(
    'Espaço recruta tropas no setor selecionado',
    ordens.some((o) => o.t === 'recruit' && (o.r === info.a || o.rs?.includes(info.a))),
    `tropas ${r0.toFixed(1)} -> ${r1.toFixed(1)}`,
  );
  // 2c) Esc com a lista de construções aberta fecha só a lista; o segundo Esc desmarca o setor
  {
    const st = () => pg.evaluate(() => [window.__dbg.selReg?.id ?? -1, document.querySelector('#bpop').classList.contains('on')]);
    await pg.click('#bbuild [data-cat="inf"]');
    await sleep(300);
    const aberta = await st();
    await pg.keyboard.press('Escape');
    await sleep(300);
    const e1 = await st();
    await pg.keyboard.press('Escape');
    await sleep(300);
    const e2 = await st();
    t('Esc fecha a lista de construções sem desmarcar o setor', aberta[1] && !e1[1] && e1[0] === info.a && e2[0] === -1, JSON.stringify([aberta, e1, e2]));
  }
  // 3) Alt+arrastar: frente (todos os setores nossos que fazem fronteira com o alvo)
  const fr = await pg.evaluate(() => {
    const d = window.__dbg,
      R = d.regions,
      me = d.humanNat;
    for (const b of R) {
      if (b.nat === me || !b.nat) continue;
      const own = R.filter((x) => x.nat === me && x.adj.includes(b.id) && x.armies >= 4);
      if (own.length >= 2) return {b: b.id, own: own.map((x) => x.id)};
    }
    return null;
  });
  if (fr) {
    await pg.evaluate((id) => {
      const d = window.__dbg,
        r = d.regions[id],
        c = d.cam,
        k = 5;
      c.k = k;
      c.x = innerWidth / 2 - r.cx * k;
      c.y = innerHeight / 2 - r.cy * k;
    }, fr.b);
    await sleep(600);
    await mid(fr.own[0], fr.b, 6);
    const pt = await pos(fr.b),
      p0 = await pos(fr.own[0]);
    const before = await Promise.all(fr.own.map(arm));
    await pg.keyboard.down('Alt');
    await pg.mouse.move(p0.x, p0.y);
    await pg.mouse.down();
    await pg.mouse.move((p0.x + pt.x) / 2, (p0.y + pt.y) / 2, {steps: 6});
    await pg.mouse.move(pt.x, pt.y, {steps: 6});
    await pg.screenshot({path: OUT + 'frente.png'});
    await pg.mouse.up();
    await pg.keyboard.up('Alt');
    await sleep(900);
    const after = await Promise.all(fr.own.map(arm));
    const sent = fr.own.filter((id) => ordens.some((o) => o.t === 'send' && (o.from === id || o.rs?.includes(id)) && o.to === fr.b)).length;
    t(
      'Alt+arrastar envia de TODOS os setores da fronteira (' + fr.own.length + ' elegíveis)',
      sent === fr.own.length,
      `antes [${before.map((x) => x.toFixed(0))}] depois [${after.map((x) => x.toFixed(0))}]`,
    );
  } else console.log('  (sem alvo com 2+ setores nossos na fronteira nesta partida: frente não testada)');
  // 4) alcance das construções
  await pg.evaluate(() => {
    const d = window.__dbg,
      me = d.humanNat,
      r = d.regions.find((x) => x.nat === me);
    r.aa = true;
    r.radar = true;
    d.selReg = r;
    const c = d.cam,
      k = 3;
    c.k = k;
    c.x = innerWidth / 2 - r.cx * k;
    c.y = innerHeight / 2 - r.cy * k;
  });
  await sleep(700);
  await pg.screenshot({path: OUT + 'alcances.png'});
  console.log('  📷 alcances.png (antiaéreo + radar do mesmo setor com círculos e rótulos)');
  // 5) fumaça: explosão no mapa não esconde as fronteiras (só confere que desenha sem erro)
  await pg.evaluate(() => {
    const d = window.__dbg,
      r = d.regions.find((x) => x.nat !== d.humanNat && x.nat);
    d.boom(r, true);
    const c = d.cam,
      k = 9;
    c.k = k;
    c.x = innerWidth / 2 - r.cx * k;
    c.y = innerHeight / 2 - r.cy * k;
  });
  await sleep(1800);
  await pg.screenshot({path: OUT + 'fumaca.png'});
  t('explosão desenhada sem erros de JavaScript', errs.length === 0, errs.join(' | '));
  console.log('  📷 fumaca.png');
  // 6) modo Guerra: desenha setas das marchas (marcha simulada, pois ataque a vizinho começa na hora e não tem marcha)
  await pg.evaluate(() => {
    const d = window.__dbg,
      me = d.humanNat,
      a = d.regions.find((x) => x.nat === me),
      b = d.regions.find((x) => x.nat !== me && x.nat && !a.adj.includes(x.id));
    d.marches.push({id: 99999, from: a.id, to: b.id, n: 40, nat: me, t: 0, dur: 60, k: 0});
    d.setView('war');
    const c = d.cam,
      k = 2;
    c.k = k;
    c.x = innerWidth / 2 - (a.cx + (b.cx - a.cx) / 2) * k;
    c.y = innerHeight / 2 - (a.cy + (b.cy - a.cy) / 2) * k;
  });
  await sleep(900);
  await pg.screenshot({path: OUT + 'guerra.png'});
  t('modo Guerra desenha sem erros de JavaScript', errs.length === 0, errs.join(' | '));
  console.log('  📷 guerra.png');
  await pg.evaluate(() => window.__dbg.setView('normal'));
  // 7) painel de novidades
  await pg.evaluate(() => window.__dbg.showNews(true));
  await sleep(300);
  t('painel "O que há de novo" abre', (await pg.locator('#newsov').count()) === 1);
  await pg.screenshot({path: OUT + 'novidades.png'});
  await pg.click('#newsx');
  t('painel de novidades fecha', (await pg.locator('#newsov').count()) === 0);
  // ===== CELULAR: toque, botão Mover (tocar origem, Mover, tocar destino, Confirmar) =====
  console.log('\n== Celular (toque, 860x412) ==');
  const mctx = await browser.newContext({locale: 'pt-BR', viewport: {width: 860, height: 412}, hasTouch: true, isMobile: true, deviceScaleFactor: 2});
  const mp = await mctx.newPage();
  const merrs = [];
  mp.on('pageerror', (e) => merrs.push(String(e.message || e).slice(0, 160)));
  mp.on('websocket', (w) => w.on('framesent', (f) => typeof f.payload === 'string' && ordens.push(JSON.parse(f.payload))));
  await boot(mp);
  t('o navegador de teste é tratado como toque (pointer:coarse)', await mp.evaluate(() => matchMedia('(pointer:coarse)').matches));
  const mi = await mp.evaluate(() => {
    const d = window.__dbg,
      R = d.regions,
      me = d.humanNat;
    for (const a of R) {
      if (a.nat !== me || a.armies < 4) continue;
      const e = a.adj.map((i) => R[i]).filter((x) => x.nat !== me && x.nat);
      if (e.length) return {a: a.id, b: e[0].id};
    }
    return null;
  });
  t('celular: há um setor nosso com vizinho inimigo', !!mi);
  if (mi) {
    const mmid = async (k) => {
      await mp.evaluate(
        ([a, b, k]) => {
          const d = window.__dbg,
            A = d.regions[a],
            B = d.regions[b],
            c = d.cam;
          c.k = k;
          c.x = innerWidth / 2 - (A.cx + (B.cx - A.cx) / 2) * k;
          c.y = innerHeight / 2 - (A.cy + (B.cy - A.cy) / 2) * k;
        },
        [mi.a, mi.b, k],
      );
      await sleep(500);
    };
    const mpos = async (id) =>
      mp.evaluate((id) => {
        const d = window.__dbg,
          r = d.regions[id],
          c = d.cam,
          rc = document.querySelector('canvas').getBoundingClientRect();
        return {x: rc.left + r.cx * c.k + c.x, y: rc.top + r.cy * c.k + c.y};
      }, id);
    const marm = async (id) => mp.evaluate((id) => window.__dbg.regions[id].armies, id);
    await mmid(9);
    let qa = await mpos(mi.a),
      qb = await mpos(mi.b);
    const m0 = await marm(mi.a);
    ordens.length = 0;
    await mp.touchscreen.tap(qa.x, qa.y);
    await sleep(400);
    await mp.touchscreen.tap(qb.x, qb.y);
    await sleep(900);
    t('celular: tocar em dois setores NÃO envia tropas', (await marm(mi.a)) >= m0 - 0.5);
    await mp.touchscreen.tap(qa.x, qa.y);
    await sleep(400);
    t('celular: o botão Mover aparece ao selecionar um setor seu', await mp.locator('#mvgo').isVisible());
    await mp.click('#mvgo');
    await sleep(300);
    await mp.touchscreen.tap(qb.x, qb.y);
    await sleep(500);
    t('celular: após escolher o destino aparece Confirmar', await mp.locator('#mvok').isVisible());
    await mp.screenshot({path: OUT + 'celular-mover.png'});
    await mp.click('#mvok');
    await sleep(900);
    const m1 = await marm(mi.a);
    t(
      'celular: Mover → destino → Confirmar ENVIA as tropas',
      ordens.some((o) => o.t === 'send' && o.from === mi.a && o.to === mi.b),
      'tropas ' + m0.toFixed(1) + ' -> ' + m1.toFixed(1),
    );
    console.log('  📷 celular-mover.png');
  }
  t('celular: sem erros de JavaScript', merrs.length === 0, merrs.join(' | '));
} catch (e) {
  bad++;
  console.log('  ✘ ERRO:', e.message);
} finally {
  try {
    await browser?.close();
  } catch {}
  srv.kill();
}
console.log(`\n${bad ? '✘ ' + bad + ' falha(s), ' : ''}${ok} ok  (prints em ${OUT})`);
process.exit(bad ? 1 : 0);
