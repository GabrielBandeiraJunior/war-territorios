// Testes extremos no navegador: 25 s de cliques, atalhos, arrastos e janelas sem pausa, e no fim o jogo tem de continuar inteiro.
//   node scripts/caos.mjs <1..8> [guerra] [semente]     guerra = dentro da partida salva "Guerra total" (scripts/guerra.mjs)
//   VER=1 abre a janela (VERPOS=1930,10 escolhe o monitor). Sem isso roda escondido.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {startServer, launchBrowser} from './srv.mjs';
import {ARQ} from './guerra.mjs';
const OUT = path.join(import.meta.dirname, 'ui-out') + path.sep;
fs.mkdirSync(OUT, {recursive: true});
const GUERRA = process.argv[3] === 'guerra',
  VER = !!process.env.VER;
const N = +process.argv[2],
  SEED = +process.argv[GUERRA ? 4 : 3] || 7;
let s0 = SEED * 7919 + N;
const rnd = () => ((s0 = (s0 * 1103515245 + 12345) & 0x7fffffff), s0 / 0x7fffffff),
  pick = (a) => a[(rnd() * a.length) | 0],
  sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NOMES = {
  1: 'metralhadora de cliques no mapa',
  2: 'todos os atalhos ao mesmo tempo',
  3: 'cliques + atalhos + zoom juntos',
  4: 'clique repetido em cada botão',
  5: 'janelas abrindo e fechando sem parar',
  6: 'arrastar tropas e trocar de alvo no meio',
  7: 'minimizar, redimensionar e temas em rajada',
  8: 'recarregar e perder a conexão no meio da ação',
};
const casa = GUERRA ? fs.mkdtempSync(path.join(os.tmpdir(), 'war-guerra-')) : '';
if (GUERRA) {
  fs.mkdirSync(path.join(casa, 'partidas'));
  fs.copyFileSync(ARQ, path.join(casa, 'partidas', path.basename(ARQ)));
}
const srv = await startServer(GUERRA ? {WAR_HOME: casa} : {}),
  br = await launchBrowser({
    headless: !VER,
    args: [
      '--mute-audio',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      ...(VER ? ['--window-position=' + (process.env.VERPOS || '1930,10'), '--window-size=1880,1030'] : []),
    ],
  });
let ok = 0;
const fails = [];
const t = (n, c, x = '') => (c ? ok++ : fails.push(n + ' ' + String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 600)));
const ctx = await br.newContext({viewport: {width: 1366, height: 768}}),
  pg = await ctx.newPage(),
  errs = [],
  rede = [],
  relogio = []; // [hora real, hora do jogo] de cada atualização do servidor
pg.on('pageerror', (e) => errs.push((e.stack || e.message || String(e)).slice(0, 400)));
pg.on(
  'console',
  (m) => m.type() === 'error' && !/serverinfo|404|ServiceWorker|fetching the script|WebSocket|ERR_INTERNET|Failed to load/i.test(m.text()) && errs.push(m.text().slice(0, 300)),
);
pg.on('dialog', (d) => d.dismiss().catch(() => {}));
pg.on('popup', (p) => p.close().catch(() => {}));
pg.on('websocket', (w) => {
  w.on('framesent', () => rede.push(Date.now()));
  w.on('framereceived', (f) => {
    const m = /^\{"t":"d".*?"gt":([\d.]+)/.exec(String(f.payload).slice(0, 400));
    if (m) relogio.push([Date.now(), +m[1]]);
  });
});
await ctx.addInitScript(
  (txt) => {
    const poe = () => {
      if (document.getElementById('faixa-teste') || !document.documentElement) return;
      const d = document.createElement('div');
      d.id = 'faixa-teste';
      d.textContent = txt;
      d.style.cssText =
        'position:fixed;left:50%;top:0;transform:translateX(-50%);z-index:2147483647;background:#ff7a4a;color:#000;font:700 13px sans-serif;padding:2px 12px;border-radius:0 0 8px 8px;pointer-events:none;opacity:.9';
      document.documentElement.appendChild(d);
    };
    addEventListener('DOMContentLoaded', poe);
    setInterval(poe, 1000);
    // travadas: tarefas longas e o maior intervalo entre quadros
    window.__lt = [];
    try {
      new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(Math.round(e.duration)))).observe({entryTypes: ['longtask']});
    } catch {}
  },
  `${GUERRA ? 'GUERRA TOTAL · ' : ''}Extremo ${N} de 8: ${NOMES[N]}`,
);
if (GUERRA) {
  const c = await (await fetch(srv.url + 'api/saves/load?f=' + path.basename(ARQ), {method: 'POST', headers: {'x-war': '1'}})).json();
  if (!c.ok) {
    console.log('✘ a partida "Guerra total" não abriu (mapa ou formato mudou? rode node scripts/guerra.mjs):', JSON.stringify(c));
    await br.close();
    srv.stop();
    process.exit(1);
  }
  await ctx.addInitScript(() => localStorage.setItem('war_tok_gue1', 'guerratotal0001'));
  await pg.goto(srv.url + '?r=gue1&go=1&nm=Guerra');
  await pg.waitForFunction(() => window.__dbg?.phase === 'play' && window.__dbg.humanNat > 0, null, {timeout: 60000});
} else {
  await pg.goto(srv.url);
  await pg.waitForSelector('#create');
  await pg.fill('#pname', 'Caos');
  await pg.evaluate(() => document.querySelector('#create').click());
  await pg.waitForFunction(() => window.__dbg && ['lobby', 'select', 'room'].includes(window.__dbg.phase), null, {timeout: 60000});
  await pg.evaluate(() => {
    const d = window.__dbg,
      n = d.nations.find((x) => x && x.name === 'Brasil');
    d.send({t: 'pick', nat: n.id});
  });
  await sleep(400);
  await pg.evaluate(() => window.__dbg.send({t: 'start'}));
  await sleep(700);
  await pg.evaluate(() => window.__dbg.send({t: 'skip'}));
  await pg.waitForFunction(() => window.__dbg.phase === 'play' && window.__dbg.humanNat > 0, null, {timeout: 30000});
}
await sleep(1500);
const centra = (k = 9) =>
  pg.evaluate((k) => {
    const d = window.__dbg,
      r = d.nations[d.humanNat].secs[0] || d.regions[0];
    Object.assign(d.cam, {k, x: innerWidth / 2 - r.cx * k, y: innerHeight / 2 - r.cy * k});
  }, k);
await centra();
await sleep(400);
await pg.evaluate(() => (window.__lt.length = 0));
const ponto = () => [300 + rnd() * 750, 110 + rnd() * 460];
const TECLAS = 'qgmlc rfpevhtwasdyn1234567'
  .split('')
  .map((k) => (k === ' ' ? 'Space' : k))
  .concat(['Escape', 'Enter', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', '+', '-']);
const fim = Date.now() + 25000,
  vai = () => Date.now() < fim;
let acoes = 0;
const cdp = process.env.PERFIL ? await ctx.newCDPSession(pg) : null; // PERFIL=1 lista as funções que mais pesaram
if (cdp) await cdp.send('Profiler.enable').then(() => cdp.send('Profiler.start'));
const F = '#menu,#bfull,#pausebtn,[href]';
const botoes = () =>
  pg.evaluate((F) => {
    let i = 0;
    const o = [];
    for (const e of document.querySelectorAll('button')) {
      const r = e.getBoundingClientRect();
      if (
        !r.width ||
        e.disabled ||
        e.matches(F) ||
        /sair|fechar sala|encerrar|reiniciar|baixar|instalar|tela cheia|deixar a|render|voltar ao/i.test(e.textContent + e.title + (e.getAttribute('aria-label') || ''))
      )
        continue;
      e.dataset.caos = ++i;
      o.push(i);
    }
    return o;
  }, F);
const martela = (i, n) =>
  pg.evaluate(
    ([i, n]) => {
      const e = document.querySelector(`[data-caos="${i}"]`);
      for (let k = 0; k < n && e?.isConnected; k++) e.click();
    },
    [i, n],
  );
if (N === 1) {
  while (vai()) {
    const p = ponto(),
      b = rnd() < 0.2 ? 'right' : 'left';
    await pg.mouse.click(...p, {button: b, clickCount: 1 + ((rnd() * 3) | 0)});
    acoes++;
  }
} else if (N === 2) {
  while (vai()) {
    const ks = Array.from({length: 5}, () => pick(TECLAS));
    await Promise.all(ks.map((k) => pg.keyboard.down(k)));
    await Promise.all(ks.map((k) => pg.keyboard.up(k)));
    acoes += 5;
  }
} else if (N === 3) {
  const tec = (async () => {
    while (vai()) {
      const mod = rnd() < 0.25 ? pick(['Shift', 'Control']) : null,
        k = pick(TECLAS);
      if (mod && !/^(w|t|n|r|p|h|s|f|g|e|l|q|m|d|a|c|v|y|\+|-|Tab|\d)$/.test(k)) await pg.keyboard.press(mod + '+' + k);
      else await pg.keyboard.press(k);
      acoes++;
    }
  })();
  const cli = (async () => {
    while (vai()) {
      await pg.mouse.click(...ponto(), {button: rnd() < 0.15 ? 'right' : 'left'});
      acoes++;
    }
  })();
  const zoo = (async () => {
    while (vai()) {
      await pg.mouse.wheel(0, pick([-900, 900, -300, 300]));
      acoes++;
      await sleep(30);
    }
  })();
  await Promise.all([tec, cli, zoo]);
} else if (N === 4) {
  while (vai()) {
    await pg.mouse.click(...ponto());
    for (const i of await botoes()) {
      if (!vai()) break;
      await martela(i, 12);
      acoes += 12;
    }
  }
} else if (N === 5) {
  while (vai()) {
    for (const k of ['q', 'Escape', 'g', 'q', 'h', 'l', 'Escape', 'g', 'h', 'q', 'l', 'Escape', 'Escape']) {
      pg.keyboard.press(k).catch(() => {});
      acoes++;
    }
    await pg.evaluate(() => {
      const d = window.__dbg,
        o = d.nations.filter((n) => n && n.id !== d.humanNat && n.secs.length);
      for (let i = 0; i < 6; i++) d.openUlt(o[(Math.random() * o.length) | 0].id);
      for (const s of ['#tok', '#tno', '#tok']) document.querySelector(s)?.click();
      for (let i = 0; i < 4; i++) d.handle({t: 'ult', from: o[i % o.length].id, get: {g: 30, r: [], x: {}, w: []}, tmin: 5, s: 60});
      document.querySelector('#gear,#gearbtn,#bgear')?.click();
    });
    acoes += 14;
    await sleep(40);
  }
} else if (N === 6) {
  while (vai()) {
    const de = await pg.evaluate(() => {
      const d = window.__dbg,
        S = d.nations[d.humanNat].secs;
      if (!S.length) return null;
      const r = S[(Math.random() * S.length) | 0];
      return [r.cx * d.cam.k + d.cam.x, r.cy * d.cam.k + d.cam.y];
    });
    if (!de) break;
    await pg.mouse.move(...de);
    await pg.mouse.down();
    for (let i = 0; i < 4; i++) {
      await pg.mouse.move(...ponto());
      if (rnd() < 0.4) await pg.keyboard.press(pick(['1', '3', '7', 'Escape', 'Space', 'r', 'e']));
      if (rnd() < 0.2) await pg.mouse.wheel(0, pick([-600, 600]));
    }
    if (rnd() < 0.2) await pg.mouse.click(...ponto(), {button: 'right'});
    await pg.mouse.up();
    acoes += 6;
    if (rnd() < 0.1) await centra();
  }
} else if (N === 7) {
  while (vai()) {
    await pg.setViewportSize(
      pick([
        {width: 1366, height: 768},
        {width: 900, height: 600},
        {width: 390, height: 780},
        {width: 1800, height: 900},
        {width: 700, height: 360},
      ]),
    );
    await pg.evaluate(() => {
      for (const s of ['#rankmin', '#alliesmin', '#contsmin', '#fleetmin']) for (let i = 0; i < 5; i++) document.querySelector(s)?.click();
    });
    for (const k of ['t', 'm', 'v', 't', 'v', 'm']) await pg.keyboard.press(k);
    await pg.mouse.click(200 + rnd() * 100, 200 + rnd() * 100);
    acoes += 28;
  }
  await pg.setViewportSize({width: 1366, height: 768});
} else if (N === 8) {
  while (vai()) {
    for (let i = 0; i < 15; i++) {
      pg.keyboard.press(pick(TECLAS)).catch(() => {});
      await pg.mouse.click(...ponto()).catch(() => {});
      acoes += 2;
    }
    if (rnd() < 0.5) {
      await ctx.setOffline(true);
      await sleep(700);
      await ctx.setOffline(false);
    } else await pg.reload().catch(() => {});
    await pg.waitForFunction(() => window.__dbg?.phase === 'play', null, {timeout: 20000}).catch(() => {});
    acoes++;
  }
}
if (cdp) {
  const {profile: q} = await cdp.send('Profiler.stop'),
    no = new Map(q.nodes.map((x) => [x.id, x.callFrame])),
    pai = new Map(q.nodes.flatMap((x) => (x.children || []).map((c) => [c, x.id]))),
    soma = new Map();
  q.samples.forEach((id, i) => {
    const vistos = new Set();
    for (let x = id; x; x = pai.get(x)) {
      const f = no.get(x),
        k = `${f.functionName || '?'} ${f.url.split('/').pop()}:${f.lineNumber + 1}`;
      if (!vistos.has(k)) soma.set(k, (soma.get(k) || 0) + q.timeDeltas[i] / 1000);
      vistos.add(k);
    }
  });
  console.log(
    [...soma]
      .filter(([k]) => /\.js/.test(k))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 22)
      .map(([k, v]) => `  ${v.toFixed(0)} ms ${k}`)
      .join('\n'),
  );
}
// depois do caos: solta tudo e confere se o jogo continua inteiro
await sleep(1500);
for (let i = 0; i < 6; i++) await pg.keyboard.press('Escape').catch(() => {});
await sleep(800);
await pg.screenshot({path: `${OUT}caos${GUERRA ? '-guerra' : ''}${N}.png`});
const estado = () =>
  Promise.race([
    pg.evaluate(() => {
      const d = window.__dbg,
        R = d.regions,
        H = d.nations[d.humanNat],
        v = (s) => {
          const e = document.querySelector(s);
          return !!e && e.offsetWidth > 0 && getComputedStyle(e).visibility !== 'hidden';
        };
      return {
        phase: d.phase,
        nat: d.humanNat,
        secs: H?.secs.length,
        ouro: document.querySelector('#hud')?.innerText.slice(0, 160).replace(/\n/g, ' '),
        nan: /NaN|undefined|\[object/.test(document.body.innerText) ? (document.body.innerText.match(/.{0,40}(NaN|undefined|\[object).{0,40}/) || [])[0] : '',
        regioes: R.filter((r) => !Number.isFinite(r.armies)).length,
        cam: [d.cam.k, d.cam.x, d.cam.y].every(Number.isFinite),
        pausa: d.paused,
        hud: v('#hud'),
        toasts: document.querySelectorAll('#toasts>*').length,
        ovs: [...document.querySelectorAll('[id$="ov"]')].filter((e) => e.offsetWidth && getComputedStyle(e).display !== 'none').map((e) => e.id),
        nos: document.querySelectorAll('*').length,
        lt: window.__lt
          .slice()
          .sort((a, b) => b - a)
          .slice(0, 5),
        ltn: window.__lt.length,
        tempo: (document.querySelector('#hud')?.innerText.match(/\d+:\d\d/) || [])[0],
      };
    }),
    sleep(8000).then(() => null),
  ]).catch((e) => ({erro: String(e)}));
const a = await estado();
t('a página responde', a && !a.erro, a?.erro || 'travou');
if (a && !a.erro) {
  // reconectar ou reabrir pode levar alguns segundos: espera até 20 s o relógio voltar a andar
  let b = a;
  const t0 = Date.now();
  while (b && !b.erro && b.tempo === a.tempo && Date.now() - t0 < 20000) {
    await sleep(1200);
    b = await estado();
  }
  if (Date.now() - t0 > 4000) console.log(`  ! o relógio levou ${((Date.now() - t0) / 1000).toFixed(0)} s para andar`);
  t('continua em jogo', ['play', 'over', 'end'].includes(a.phase), a.phase);
  t('continua no comando do país', a.nat > 0, a.nat);
  t('sem NaN/undefined na tela', !a.nan, a.nan);
  t('tropas válidas', !a.regioes, a.regioes);
  t('câmera válida', a.cam);
  t('relógio anda', a.phase !== 'play' || a.pausa || !a.hud || a.tempo !== b?.tempo, [a.tempo, b?.tempo, a.pausa]);
  t('avisos não se acumulam', a.toasts <= 8, a.toasts);
  t('página não incha', a.nos < 12000, a.nos);
  t('sem travada acima de 1 s', !(a.lt[0] > 1000), a.lt);
  // um comando normal ainda funciona: selecionar um setor meu
  if (a.phase === 'play' && a.secs) {
    const presa = await pg.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((e) => e.offsetWidth && e.textContent.trim() === 'Cancelar');
      b?.click();
      return !!b;
    });
    if (presa) console.log('  ! modo de marcar setores ficou aberto depois de 6 Esc');
    await centra();
    if (!(await pg.isVisible('#hud'))) await pg.keyboard.press('v');
    await sleep(500);
    await pg.mouse.click(683, 384);
    await sleep(900);
    const sel = await pg.evaluate(() => ({
      s: document.querySelector('#secinfo')?.offsetWidth > 0,
      x: document.querySelector('#secinfo')?.innerText.slice(0, 80),
      top: document.elementFromPoint(683, 384)?.id || document.elementFromPoint(683, 384)?.tagName,
    }));
    t('clicar num setor ainda abre o painel', sel.s, sel);
    await pg.screenshot({path: `${OUT}caos${GUERRA ? '-guerra' : ''}${N}-depois.png`});
  }
  console.log(JSON.stringify(a));
}
t('nenhum erro na página', !errs.length, [...new Set(errs)].slice(0, 4).join(' || '));
const rl = relogio.filter((x) => x[0] < fim),
  ritmo = rl.length > 9 ? (rl.at(-1)[1] - rl[0][1]) / ((rl.at(-1)[0] - rl[0][0]) / 1000) : 0;
let pico = 0;
for (let i = 0, j = 0; i < rede.length; i++) {
  while (rede[i] - rede[j] > 1000) j++;
  pico = Math.max(pico, i - j + 1);
}
await br.close().catch(() => {});
srv.stop();
if (casa) fs.rmSync(casa, {recursive: true, force: true, maxRetries: 3});
console.log(
  `${fails.length ? '✘' : '✔'} ${GUERRA ? 'Guerra · ' : ''}Extremo ${N} (${NOMES[N]}): ${acoes} ações em 25 s, ${rede.length} mensagens (pico ${pico}/s), ritmo do relógio ${ritmo.toFixed(2)}, ${ok} ok, ${fails.length} falhas`,
);
for (const f of fails) console.log('  ✘', f);
process.exit(fails.length ? 1 : 0);
