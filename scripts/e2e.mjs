// Testes de navegador SEM janela (Edge/Chrome headless), tudo automático: node scripts/e2e.mjs [layout|navio|petroleo]
// Imprime só as falhas e um resumo. Prints de falha em scripts/ui-out/.
import fs from 'node:fs';
import {startServer, launchBrowser} from './srv.mjs';
const OUT = new URL('./ui-out/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
fs.mkdirSync(OUT, {recursive: true});
const only = process.argv[2];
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
  if (o.sandbox) await pg.evaluate(() => document.querySelector('#modeSeg [data-m="2"]').click());
  await pg.evaluate(() => document.querySelector('#create').click());
  await pg.waitForFunction(() => window.__dbg && ['lobby', 'select', 'room'].includes(window.__dbg.phase), null, {timeout: 20000}).catch(() => {});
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
  await pg.evaluate(() => window.__dbg.send({t: 'start'}));
  if (o.sandbox) await pg.waitForFunction(() => window.__dbg.phase === 'play', null, {timeout: 30000});
  else {
    await sleep(700);
    await pg.evaluate(() => window.__dbg.send({t: 'skip'}));
    await pg.waitForFunction(() => window.__dbg.phase === 'play' && window.__dbg.humanNat > 0, null, {timeout: 30000});
  }
  await sleep(1500);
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

/* ---------- 1) layout: nada se sobrepõe, sem rolagem lateral, sem erros ---------- */
async function layout() {
  const sizes = [
      [1440, 860, 0],
      [1280, 720, 0],
      [1100, 640, 0],
      [936, 428, 1],
      [412, 860, 1],
    ],
    PAIRS = [
      ['bbar', 'sendp'],
      ['bbar', 'bhud'],
      ['sendp', 'bhud'],
      ['bbar', 'mvbar'],
      ['sendp', 'mvbar'],
      ['fleet', 'bbar'],
      ['fleet', 'sendp'],
      ['fleet', 'bhud'],
      ['fleet', 'mini'],
      ['mini', 'bbar'],
      ['mini', 'bhud'],
      ['hud', 'secinfo'],
      ['ntf', 'bbar'],
      ['ntf', 'sendp'],
      ['ntf', 'bhud'],
      ['ntf', 'mvbar'],
      ['ntf', 'fleet'],
      ['ntf', 'mini'],
      ['ntf', 'hud'],
      ['ntf', 'secinfo'],
    ];
  for (const th of ['', 'light', 'tt-atlas'])
    for (const eco of [true, false])
      for (const [w, h, m] of sizes) {
        if (th && (!eco || w === 1280 || w === 1100)) continue; // temas: só 3 tamanhos, com economia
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
            const off = ['bbar', 'sendp', 'bhud'].filter((i) => {
              const A = box(i);
              return A && (A[2] > innerWidth + 2 || A[0] < -2 || A[3] > innerHeight + 2);
            });
            return {ov, off, scroll: document.documentElement.scrollWidth > innerWidth + 1};
          }, PAIRS);
          t('layout', `${tag} sem sobreposição`, !r.ov.length, r.ov.join(','));
          t('layout', `${tag} cabe na tela`, !r.off.length && !r.scroll, r.off.join(','));
          t('layout', `${tag} sem erros JS`, !errs.length, errs[0]);
          if (r.ov.length || r.off.length) await pg.screenshot({path: `${OUT}FALHA-${tag.replace(/[ =×]/g, '_')}.png`});
        } catch (e) {
          t('layout', tag, false, e.message.slice(0, 100));
        }
        await ctx.close();
      }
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
        const m = /🛢\s*([\d.]+)/.exec(document.body.innerText);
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
      ['Alimentos', 'Ferro', 'Carvão', 'Petróleo', 'Madeira'].map((k) => {
        const e = [...document.querySelectorAll('[title^="' + k + ':"]')].find((x) => x.offsetWidth > 0);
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
    const tm = await pg.evaluate(() => {
      const r = document.getElementById('tmore').getBoundingClientRect();
      return r.width > 0 && r.top < 74 && r.bottom <= 74;
    });
    t(G, 'botão ☰ fixo na barra de cima', tm);
    await pg.evaluate(() => document.getElementById('tmore').click());
    await sleep(300);
    const um = await pg.evaluate(() => {
      const m = document.getElementById('tmore').getBoundingClientRect(),
        tl = document.getElementById('tools'),
        r = tl.getBoundingClientRect();
      return tl.classList.contains('open') && r.top >= m.bottom - 1 && r.top < m.bottom + 40 && r.right <= innerWidth && r.right >= m.right - 4 && r.left > innerWidth / 3;
    });
    t(G, 'opções do ☰ abrem logo abaixo do botão', um);
    await pg.evaluate(() => document.getElementById('tmore').click());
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

const SCS = ['nap', 'ww1', 'ww2', ''];
try {
  if (!only || only === 'layout') await layout();
  if (!only || only === 'avisos') await avisos();
  if (!only || only === 'livre') await livre();
  if (!only || only === 'tardio') await tardio();
  if (!only || only === 'navio') await Promise.all(SCS.map(navio));
  if (!only || only === 'petroleo') await Promise.all(SCS.map(petroleo));
} finally {
  await br.close().catch(() => {});
  srv.stop();
}
console.log(`${fails.length ? '✘' : '✔'} e2e: ${ok} verificações ok, ${fails.length} falhas`);
for (const f of fails) console.log('  ✘', f);
process.exit(fails.length ? 1 : 0);
