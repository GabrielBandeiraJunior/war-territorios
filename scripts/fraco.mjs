// Mede o jogo num "PC fraco": Brave (ou Edge/Chrome) sem placa de vídeo, processador N vezes mais lento e a partida "Guerra total".
//   node scripts/fraco.mjs [baixo,minimo] [lentidão=4]     PERFIL=1 lista o que mais pesou; VER=0 roda escondido; SEM=ui|obs desliga uma parte para ver quanto ela pesa
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {startServer, launchBrowser} from './srv.mjs';
import {ARQ} from './guerra.mjs';

const OUT = path.join(import.meta.dirname, 'ui-out') + path.sep;
fs.mkdirSync(OUT, {recursive: true});
const NIVEIS = (process.argv[2] || 'baixo,minimo').split(','),
  LENTO = +process.argv[3] || 4,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BRAVE = [process.env.PROGRAMFILES, process.env.LOCALAPPDATA]
  .map((d) => path.join(d || '', 'BraveSoftware/Brave-Browser/Application/brave.exe'))
  .find((f) => fs.existsSync(f));
const opcoes = {
  headless: process.env.VER === '0',
  args: [
    '--mute-audio',
    '--disable-gpu',
    '--disable-accelerated-2d-canvas',
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    // VERPOS=1930,10 abre a janela nesse ponto da área de trabalho (segundo monitor)
    ...(process.env.VERPOS ? [`--window-position=${process.env.VERPOS}`, '--window-size=1500,900'] : []),
  ],
};

async function mede(nivel) {
  const casa = fs.mkdtempSync(path.join(os.tmpdir(), 'war-fraco-'));
  fs.mkdirSync(path.join(casa, 'partidas'));
  fs.copyFileSync(ARQ, path.join(casa, 'partidas', path.basename(ARQ)));
  const srv = await startServer({WAR_HOME: casa}),
    br = BRAVE ? await chromium.launch({...opcoes, executablePath: BRAVE}) : await launchBrowser(opcoes);
  try {
    const ctx = await br.newContext({viewport: {width: 1366, height: 768}}),
      pg = await ctx.newPage(),
      errs = [];
    pg.on('pageerror', (e) => errs.push(String(e.message || e).slice(0, 200)));
    const c = await (await fetch(srv.url + 'api/saves/load?f=' + path.basename(ARQ), {method: 'POST', headers: {'x-war': '1'}})).json();
    if (!c.ok) throw new Error('a partida "Guerra total" não abriu: rode node scripts/guerra.mjs');
    await ctx.addInitScript((n) => {
      localStorage.setItem('war_tok_gue1', 'guerratotal0001');
      localStorage.setItem('war_gfx', n);
    }, nivel);
    // experiência: quanto pesa cada parte (só para medir, o jogo fica quebrado)
    const SEM = process.env.SEM || '';
    if (SEM.includes('obs'))
      await ctx.addInitScript(
        () =>
          (window.MutationObserver = class {
            observe() {}
            disconnect() {}
            takeRecords() {
              return [];
            }
          }),
      );
    await pg.goto(srv.url + '?r=gue1&go=1&nm=Fraco');
    await pg.waitForFunction(() => window.__dbg?.phase === 'play' && window.__dbg.humanNat > 0, null, {timeout: 60000});
    const cdp = await ctx.newCDPSession(pg);
    await cdp.send('Emulation.setCPUThrottlingRate', {rate: LENTO});
    await cdp.send('Performance.enable');
    await pg.evaluate(() => {
      const d = window.__dbg,
        r = d.nations[d.humanNat].secs[0] || d.regions[0],
        k = d.cam.k * 2;
      Object.assign(d.cam, {k, x: innerWidth / 2 - r.cx * k, y: innerHeight / 2 - r.cy * k});
    });
    if (SEM.includes('ui')) await pg.addStyleTag({content: 'body>*:not(canvas){display:none!important}'});
    await sleep(4000); // o mapa termina de montar
    const metr = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
    const fase = async (ms, acao) => {
      await pg.evaluate(() => {
        window.__q = [];
        let a = performance.now();
        const f = (t) => {
          window.__q.push(t - a);
          a = t;
          window.__raf = requestAnimationFrame(f);
        };
        window.__raf = requestAnimationFrame(f);
      });
      const a = await metr(),
        fim = Date.now() + ms;
      let i = 0;
      while (Date.now() < fim) await acao(i++);
      const b = await metr(),
        q = await pg.evaluate(() => {
          cancelAnimationFrame(window.__raf);
          return window.__q.slice(1).sort((x, y) => x - y);
        }),
        seg = b.Timestamp - a.Timestamp;
      return {
        qps: +(q.length / seg).toFixed(1),
        p95: Math.round(q[(q.length * 0.95) | 0] || 0),
        ocupado: Math.round(((b.TaskDuration - a.TaskDuration) / seg) * 100),
        mb: Math.round(b.JSHeapUsedSize / 1e6),
      };
    };
    if (process.env.SONDA)
      console.log(
        await pg.evaluate(async () => {
          const n = {},
            nome = (e) => (e.nodeType === 3 ? e.parentElement : e)?.closest('[id]')?.id || '?';
          const o = new MutationObserver((l) =>
            l.forEach(
              (m) =>
                (n[nome(m.target) + ' ' + m.type + (m.attributeName ? ':' + m.attributeName : '')] =
                  (n[nome(m.target) + ' ' + m.type + (m.attributeName ? ':' + m.attributeName : '')] || 0) + 1),
            ),
          );
          o.observe(document.body, {subtree: true, childList: true, attributes: true, characterData: true});
          await new Promise((r) => setTimeout(r, 10000));
          o.disconnect();
          return JSON.stringify({
            mudancas: Object.entries(n)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 12),
            animacoes: document
              .getAnimations()
              .map((a) => (a.animationName || a.transitionProperty) + ' ' + (a.effect?.target?.id || a.effect?.target?.className))
              .slice(0, 12),
          });
        }),
      );
    if (process.env.PERFIL) await cdp.send('Profiler.enable').then(() => cdp.send('Profiler.start'));
    const parado = await fase(8000, () => sleep(500));
    const mexendo = await fase(12000, async (i) => {
      await pg.mouse.move(683, 384);
      const k = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'][i % 4];
      await pg.keyboard.down(k);
      await sleep(700);
      await pg.keyboard.up(k);
      await pg.mouse.wheel(0, i % 4 < 2 ? -200 : 200);
      await sleep(300);
    });
    if (process.env.PERFIL) {
      const {profile} = await cdp.send('Profiler.stop'),
        self = new Map(),
        por = new Map(profile.nodes.map((n) => [n.id, n]));
      profile.samples.forEach((id, i) => {
        const f = por.get(id).callFrame,
          k = `${f.functionName || '(anônima)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}`;
        self.set(k, (self.get(k) || 0) + (profile.timeDeltas[i] || 0));
      });
      console.log(
        [...self]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 18)
          .map(([k, v]) => `${(v / 1000).toFixed(0)}ms ${k}`)
          .join('\n'),
      );
    }
    await pg.screenshot({path: OUT + `fraco-${nivel}.png`});
    return {nivel, parado, mexendo, errs};
  } finally {
    await br.close();
    srv.stop();
  }
}

console.log(`navegador: ${BRAVE ? 'Brave' : 'Edge/Chrome'}; processador ${LENTO}x mais lento; sem placa de vídeo`);
for (const n of NIVEIS) {
  const r = await mede(n);
  for (const f of ['parado', 'mexendo'])
    console.log(`${n.padEnd(7)} ${f.padEnd(8)} ${r[f].qps} quadros/s · 95% dos quadros em até ${r[f].p95} ms · processador ocupado ${r[f].ocupado}% · memória JS ${r[f].mb} MB`);
  if (r.errs.length) console.log('erros:', r.errs.slice(0, 3));
}
process.exit(0);
