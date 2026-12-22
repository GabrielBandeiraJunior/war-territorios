// Teste VISUAL das novidades (janela aberta, em primeiro plano): avisos clicáveis, movimento setor por setor, ponte aérea,
// tempo para integrar setor conquistado, recarga do míssil, mapas escuros e troca de recursos. Contra um servidor já aberto.
//   node scripts/novidades-ui.mjs [porta]   (padrão 8795)
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {chromium} = require('playwright-core');
const PORT = process.argv[2] || 8795,
  OUT = new URL('./ui-out/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
fs.mkdirSync(OUT, {recursive: true});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0,
  bad = 0;
const t = (n, c, x = '') => {
  c ? ok++ : bad++;
  console.log(c ? '  ✔' : '  ✘ FALHOU:', n, x);
};
let browser;
for (const o of [{channel: 'msedge'}, {channel: 'chrome'}]) {
  try {
    browser = await chromium.launch({headless: false, slowMo: 90, args: ['--window-position=0,0', '--window-size=1500,920'], ...o});
    break;
  } catch {}
}
const ctx = await browser.newContext({viewport: null});
const pg = await ctx.newPage();
const errs = [];
pg.on('pageerror', (e) => errs.push(String(e.message || e).slice(0, 140)));
const E = (f, a) => pg.evaluate(f, a);
// faixa no topo da página dizendo o que está sendo testado
const say = async (txt) => {
  console.log('\n▶', txt);
  await E((x) => {
    let b = document.getElementById('__say');
    if (!b) {
      b = document.createElement('div');
      b.id = '__say';
      b.style.cssText =
        'position:fixed;left:50%;top:78px;transform:translateX(-50%);z-index:99999;background:#ffd84aee;color:#111;font:700 15px system-ui;padding:6px 16px;border-radius:8px;pointer-events:none';
      document.body.appendChild(b);
    }
    b.textContent = x;
  }, txt);
};
const focus = (id, k = 6) =>
  E(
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
const scr = (r) =>
  E((id) => {
    const d = window.__dbg,
      x = d.regions[id];
    return [x.cx * d.cam.k + d.cam.x, x.cy * d.cam.k + d.cam.y];
  }, r);
// arrasta com o mouse de um setor até outro (os dois precisam caber na tela)
async function drag(a, b) {
  const pa = await scr(a),
    pb = await scr(b);
  await pg.mouse.move(pa[0], pa[1]);
  await pg.mouse.down();
  await pg.mouse.move((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, {steps: 8});
  await pg.mouse.move(pb[0], pb[1], {steps: 8});
  await pg.mouse.up();
}
const fitTwo = (a, b) =>
  E(
    ([a, b]) => {
      const d = window.__dbg,
        A = d.regions[a],
        B = d.regions[b],
        c = d.cam,
        dx = Math.abs(A.cx - B.cx) + 30,
        dy = Math.abs(A.cy - B.cy) + 30;
      c.k = Math.max(2, Math.min(9, Math.min((innerWidth * 0.6) / dx, (innerHeight * 0.55) / dy)));
      c.x = innerWidth / 2 - ((A.cx + B.cx) / 2) * c.k;
      c.y = innerHeight / 2 - ((A.cy + B.cy) / 2) * c.k;
    },
    [a, b],
  );

/* ---------- partida: sandbox com economia avançada, controlando um país grande ---------- */
await pg.goto('http://127.0.0.1:' + PORT + '/');
await pg.waitForSelector('#create', {timeout: 15000});
await pg.fill('#pname', 'Teste');
await pg.evaluate(() => document.querySelector('#modeSeg [data-m="2"]').click());
await pg.evaluate(() => document.querySelector('#create').click());
await pg.waitForFunction(() => window.__dbg && ['lobby', 'select', 'room'].includes(window.__dbg.phase), null, {timeout: 20000}).catch(() => {});
// país com dois setores NÃO vizinhos a até 50 de distância (para a ponte aérea) e vários setores
const nat = await E(() => {
  const d = window.__dbg;
  let best = null;
  for (const n of d.nations) {
    if (!n || n.neutral || n.secs.length < 8) continue;
    for (const a of n.secs)
      for (const b of n.secs)
        if (a.id < b.id && !a.adj.includes(b.id) && Math.hypot(a.cx - b.cx, a.cy - b.cy) <= 50) {
          if (!best || n.secs.length > best[1]) best = [n.id, n.secs.length];
        }
  }
  return best ? best[0] : 0;
});
await E((n) => window.__dbg.send({t: 'pick', nat: n}), nat);
await sleep(500);
await E(() => window.__dbg.send({t: 'start'}));
await sleep(800);
await E(() => window.__dbg.send({t: 'skip'}));
await pg.waitForFunction(() => window.__dbg.phase === 'play' && window.__dbg.humanNat > 0, null, {timeout: 30000});
await sleep(1500);
await E((nat) => {
  const s = window.__dbg.send;
  s({t: 'sb', k: 'god', v: 0});
  s({t: 'sb', k: 'def', v: 0});
  s({t: 'sb', k: 'gold', nat, n: 9999999});
}, nat);
await sleep(1200);
await say('Partida de teste: sandbox com economia avançada');
console.log('país controlado:', await E(() => window.__dbg.nations[window.__dbg.humanNat].name));

/* ---------- 1) avisos clicáveis ---------- */
await say('1) Avisos: sino no canto, clique abre a lista e clicar num aviso mostra o setor');
const alvo = await E(() => {
  const d = window.__dbg,
    r = d.regions.filter((r) => r.nat !== d.humanNat && r.nat > 0 && r.name && r.name.length >= 5)[40];
  d.handle({t: 'rv', r: r.id});
  return r.id;
});
await sleep(800);
await pg.screenshot({path: OUT + 'novo-1-sino.png'});
await pg.click('#ntf');
await sleep(900);
await pg.screenshot({path: OUT + 'novo-1b-lista.png'});
await pg.click('#ntfl .ntfgo');
await sleep(1800);
t('clicar no aviso levou ao setor citado', (await E(() => (window.__dbg.inspectReg || {}).id)) === alvo);
await pg.screenshot({path: OUT + 'novo-1c-setor.png'});
await pg.click('#ntf'); // fecha

/* ---------- 2) movimento setor por setor ---------- */
await say('2) Mover tropas entre setores seus distantes: andam setor por setor sozinhas');
const par = await E(() => {
  const d = window.__dbg,
    me = d.humanNat;
  for (const a of d.regions.filter((r) => r.nat === me && !r.rail)) {
    const dist = new Map([[a.id, 0]]),
      q = [a];
    for (let i = 0; i < q.length; i++)
      for (const j of q[i].adj) {
        const r = d.regions[j];
        if (r.nat !== me || dist.has(j)) continue;
        dist.set(j, dist.get(q[i].id) + 1);
        q.push(r);
      }
    const b = [...dist].find(([id, k]) => k >= 3 && k <= 5 && !d.regions[id].rail);
    if (b) return [a.id, b[0], b[1]];
  }
  return null;
});
t('há dois setores seus distantes', !!par, par ? 'a ' + par[2] + ' setores' : '');
if (par) {
  await E(([a]) => window.__dbg.send({t: 'sb', k: 'arm', r: a, n: 400}), par);
  await sleep(500);
  await fitTwo(par[0], par[1]);
  await sleep(700);
  const b0 = await E((b) => window.__dbg.regions[b].armies, par[1]);
  await drag(par[0], par[1]);
  await sleep(1500);
  const em = await E(() => window.__dbg.marches.filter((m) => m.nat === window.__dbg.humanNat).length);
  t('tropas em marcha após o arrasto', em > 0, em + ' marcha(s)');
  await pg.screenshot({path: OUT + 'novo-2-marcha.png'});
  let chegou = false;
  for (let i = 0; i < 120 && !chegou; i++) {
    await sleep(1000);
    chegou = (await E(() => window.__dbg.marches.filter((m) => m.nat === window.__dbg.humanNat).length)) === 0;
  }
  const b1 = await E((b) => window.__dbg.regions[b].armies, par[1]);
  t('tropas chegaram ao destino distante', chegou && b1 > b0 + 50, `${Math.floor(b0)} -> ${Math.floor(b1)}`);
}

/* ---------- 3) ponte aérea ---------- */
await say('3) Base aérea: tropas voam direto para outro setor seu');
if (par) {
  const [a] = par;
  // destino: outro setor SEU, não vizinho, que fica CERCADO por setores inimigos (só dá para chegar de avião)
  const b = await E((a) => {
    const d = window.__dbg,
      A = d.regions[a];
    const c = d.regions.find(
      (r) => r.nat === A.nat && r.id !== a && !A.adj.includes(r.id) && r.adj.length >= 2 && Math.hypot(A.cx - r.cx, A.cy - r.cy) <= 50 && !r.adj.includes(a),
    );
    return c ? c.id : null;
  }, a);
  t('há outro setor seu ao alcance da base', b !== null);
  if (b !== null) {
    const foe = await E(() => {
      const d = window.__dbg;
      return d.regions.find((r) => r.nat > 0 && r.nat !== d.humanNat && !d.nations[r.nat].neutral).nat;
    });
    await E(
      ([b, foe]) => {
        const d = window.__dbg;
        for (const j of d.regions[b].adj) if (d.regions[j].nat !== foe) d.send({t: 'sb', k: 'own', r: j, nat: foe});
      },
      [b, foe],
    );
    await sleep(1500);
    const cercado = await E((b) => {
      const d = window.__dbg;
      return d.regions[b].adj.every((j) => d.regions[j].nat !== d.humanNat);
    }, b);
    t('setor de destino está cercado só por setores inimigos', cercado);
    await E(([a]) => window.__dbg.send({t: 'sb', k: 'arm', r: a, n: 300}), par);
    await sleep(400);
    await fitTwo(a, b);
    await sleep(600);
    await say('3a) Sem aeroporto: NÃO dá para chegar lá (inimigos no meio)');
    await drag(a, b);
    await sleep(1200);
    const sem = await E(() => window.__dbg.marches.filter((m) => m.nat === window.__dbg.humanNat).length);
    t('sem aeroporto as tropas não vão para o setor cercado', sem === 0, sem + ' marcha(s)');
    await pg.screenshot({path: OUT + 'novo-3a-sem-aeroporto.png'});
  }
  await say('3b) Com aeroporto: as tropas voam por cima dos setores inimigos');
  let built = false;
  for (let i = 0; i < 60 && !built; i++) {
    await E((a) => window.__dbg.send({t: 'build', r: a, b: 'air'}), a);
    await sleep(1500);
    built = await E((a) => !!window.__dbg.regions[a].air, a);
  }
  t('base aérea construída', built);
  if (built) {
    if (b === null) t('setor seu ao alcance da base', false);
    else {
      await E(([a]) => window.__dbg.send({t: 'sb', k: 'arm', r: a, n: 300}), par);
      await sleep(400);
      const dist = await E(([a, b]) => Math.hypot(window.__dbg.regions[a].cx - window.__dbg.regions[b].cx, window.__dbg.regions[a].cy - window.__dbg.regions[b].cy), [a, b]);
      t('destino ao alcance da base (≤55)', dist <= 55, dist.toFixed(1));
      await fitTwo(a, b);
      await sleep(600);
      await drag(a, b);
      await sleep(700);
      const kinds = await E(() => window.__dbg.marches.filter((m) => m.nat === window.__dbg.humanNat).map((m) => m.k || ''));
      t('as tropas voam (paraquedistas, marcha direta)', kinds.includes('p'), JSON.stringify(kinds));
      await pg.screenshot({path: OUT + 'novo-3-ponte-aerea.png'});
      const b0 = await E((b) => window.__dbg.regions[b].armies, b);
      let fim = false;
      for (let i = 0; i < 60 && !fim; i++) {
        await sleep(1000);
        fim = (await E(() => window.__dbg.marches.filter((m) => m.nat === window.__dbg.humanNat).length)) === 0;
      }
      const b1 = await E((b) => window.__dbg.regions[b].armies, b);
      t('as tropas chegaram ao setor cercado', fim && b1 > b0 + 50, Math.floor(b0) + ' -> ' + Math.floor(b1));
      await pg.screenshot({path: OUT + 'novo-3c-chegaram.png'});
    }
  }
}

/* ---------- 4) conquistar um setor e ver o tempo para integrar ---------- */
await say('4) Setor conquistado: mostra quanto falta para integrar');
const viz = await E(() => {
  const d = window.__dbg,
    me = d.humanNat;
  for (const a of d.regions.filter((r) => r.nat === me)) for (const j of a.adj) if (d.regions[j].nat !== me && d.regions[j].nat > 0) return [a.id, j];
  return null;
});
t('há setor vizinho para conquistar', !!viz);
if (viz) {
  await E(([a]) => window.__dbg.send({t: 'sb', k: 'arm', r: a, n: 3000}), viz);
  await sleep(500);
  await fitTwo(viz[0], viz[1]);
  await sleep(500);
  await drag(viz[0], viz[1]);
  let tomou = false;
  for (let i = 0; i < 90 && !tomou; i++) {
    await sleep(1000);
    tomou = await E((r) => window.__dbg.regions[r].nat === window.__dbg.humanNat, viz[1]);
  }
  t('setor conquistado', tomou);
  if (tomou) {
    await sleep(2500); // o pacote de economia chega a cada poucos segundos
    await focus(viz[1], 7);
    await pg.mouse.click(...(await scr(viz[1])));
    await sleep(2200);
    let txt = '';
    for (let i = 0; i < 20 && !/Integração|integrar/i.test(txt); i++) {
      txt = await E(() => [...document.querySelectorAll('.cdline[data-cd="oc"]')].map((e) => e.textContent).join(' | '));
      if (!txt) await sleep(1000);
    }
    t('painel mostra o tempo para integrar', /Integração|integrar/i.test(txt), txt);
    const t1 = await E(() => document.querySelector('.cdline[data-cd="oc"]')?.textContent || '');
    await sleep(4000);
    const t2 = await E(() => document.querySelector('.cdline[data-cd="oc"]')?.textContent || '');
    t('contagem regressiva anda sozinha', t1 !== t2, `"${t1}" -> "${t2}"`);
    await pg.screenshot({path: OUT + 'novo-4-integracao.png'});
  }
}

/* ---------- 5) míssil: tempo de recarga ---------- */
await say('5) Míssil: quando poderá lançar outro');
const mis = await E(() => {
  const d = window.__dbg,
    me = d.humanNat;
  let best = null;
  for (const a of d.regions.filter((r) => r.nat === me))
    for (const e of d.regions.filter((r) => r.nat !== me && r.nat > 0)) {
      const dd = Math.hypot(a.cx - e.cx, a.cy - e.cy);
      if (dd < 45 && (!best || dd < best[2])) best = [a.id, e.id, dd];
    }
  return best;
});
t('há setor inimigo ao alcance de um silo', !!mis);
if (mis) {
  let built = false;
  for (let i = 0; i < 60 && !built; i++) {
    await E((a) => window.__dbg.send({t: 'build', r: a, b: 'silo'}), mis[0]);
    await sleep(1500);
    built = await E((a) => !!window.__dbg.regions[a].silo, mis[0]);
  }
  t('silo construído', built);
  if (built) {
    await fitTwo(mis[0], mis[1]);
    await sleep(500);
    await pg.mouse.click(...(await scr(mis[1])));
    await sleep(1500);
    const pronto = await E(() => document.querySelector('.cdline[data-cd="m"]')?.textContent || '');
    t('painel do alvo mostra míssil pronto', /pronto/i.test(pronto), pronto);
    await E((r) => window.__dbg.send({t: 'missile', r}), mis[1]);
    await sleep(2200);
    const rec = await E(() => document.querySelector('.cdline[data-cd="m"]')?.textContent || '');
    t('depois do lançamento mostra o tempo até o próximo', /Próximo míssil em/i.test(rec), rec);
    await pg.screenshot({path: OUT + 'novo-5-missil.png'});
    await sleep(3500);
    const rec2 = await E(() => document.querySelector('.cdline[data-cd="m"]')?.textContent || '');
    t('contagem diminui', rec !== rec2, `"${rec}" -> "${rec2}"`);
  }
}

/* ---------- 6) mapas Recursos e Diplomático escuros ---------- */
await say('6) Mapas Recursos e Diplomático: fundo escuro, só as cores da legenda');
await E(() => {
  const c = window.__dbg.cam;
  c.k = 2.6;
});
for (const v of ['rec', 'dip', 'normal']) {
  await E((v) => window.__dbg.setView(v), v);
  await sleep(2200);
  await pg.screenshot({path: OUT + 'novo-6-' + v + '.png'});
}
t('mapas trocaram sem erros', !errs.length, errs[0]);

/* ---------- 7) troca de recursos ---------- */
await say('7) Troca de recursos com outro país');
const bot = await E(() => {
  const d = window.__dbg;
  return d.regions.find((r) => r.nat > 0 && r.nat !== d.humanNat && !d.nations[r.nat].neutral).nat;
});
await E((b) => window.__dbg.send({t: 'sb', k: 'ai', nat: b, v: 1}), bot); // este país passa a ser controlado pelo servidor (aceita ou recusa sozinho)
await sleep(800);
await E((b) => window.__dbg.openTrade(b), bot);
await sleep(1200);
const campos = await E(() => document.querySelectorAll('#tradeov [data-xg], #tradeov [data-xr]').length);
t('janela de troca tem campos de recursos', campos === 10, String(campos));
await pg.fill('#tradeov [data-xg="iron"]', '200');
await pg.fill('#tradeov [data-xr="oil"]', '5');
await sleep(1000);
await pg.screenshot({path: OUT + 'novo-7-troca.png'});
const ferro0 = await E(() => +(document.querySelector('[title^="Ferro:"] b')?.textContent || 0));
await pg.click('#tok');
await sleep(3500);
const ferro1 = await E(() => +(document.querySelector('[title^="Ferro:"] b')?.textContent || 0));
const bots = await E((b) => window.__dbg.nations[b].human, bot);
console.log('  (ferro', ferro0, '->', ferro1, bots ? '| o outro país é humano: aguardaria resposta' : '| país controlado pelo servidor)');
const lg = (await E(() => document.querySelector('#log')?.innerText || '')) + (await E(() => document.body.innerText));
t('troca concluída com o outro país (200 de ferro por 5 de petróleo)', /Troca concluída/.test(lg), lg.split('\n').slice(0, 3).join(' / '));
await pg.screenshot({path: OUT + 'novo-7b-resultado.png'});
t('proposta enviada sem erro', !errs.length, errs[0]);

/* ---------- 8) sino só com avisos do meu país ---------- */
await say('8) Sino: só avisos de eventos do SEU país (capturas de capital do mundo todo ficam fora)');
await E(() => document.querySelector('#ntf')?.click()); // abre
await sleep(600);
const n0 = await E(() => document.querySelectorAll('#ntfl .ntfi, #ntfl > *').length);
await E(() => {
  const d = window.__dbg;
  for (const [i, n] of d.nations
    .filter((n) => n && !n.neutral && n.id !== d.humanNat)
    .slice(0, 3)
    .entries())
    d.handle({t: 'lg', x: '★ ' + n.name + ' capturou a capital de Fulano ' + i + '! Tropas de Fulano -25% e metade do ouro saqueado'});
});
await sleep(1000);
const n1 = await E(() => document.querySelectorAll('#ntfl .ntfi, #ntfl > *').length);
t('capturas de capital de outros países NÃO entram no sino', n1 === n0, n0 + ' -> ' + n1);
await E(() => {
  const d = window.__dbg;
  d.handle({t: 'rv', r: d.regions.find((r) => r.nat === d.humanNat).id});
});
await sleep(1000);
const n2 = await E(() => document.querySelectorAll('#ntfl .ntfi, #ntfl > *').length);
t('aviso de evento do meu país entra no sino', n2 === n1 + 1, n1 + ' -> ' + n2);
await pg.screenshot({path: OUT + 'novo-8-sino.png'});
await E(() => document.querySelector('#ntf')?.click()); // fecha
await sleep(500);

/* ---------- 9) avisos de diplomacia ---------- */
await say('9) Diplomacia: aliança, cessar-fogo e ajuda militar mostram resposta na tela');
const botD = await E(() => {
  const d = window.__dbg;
  return d.regions.find((r) => r.nat > 0 && r.nat !== d.humanNat && !d.nations[r.nat].neutral && !d.nations[r.nat].human).nat;
});
await E((b) => window.__dbg.send({t: 'sb', k: 'ai', nat: b, v: 1}), botD);
await sleep(800);
const toasts = () => E(() => document.querySelector('#toasts')?.innerText || '');
const seen = async (re, ms = 4000) => {
  const t0 = Date.now();
  let all = '';
  while (Date.now() - t0 < ms) {
    all += '\n' + (await toasts()) + '\n' + (await E(() => document.querySelector('#ntfl')?.innerText || ''));
    if (re.test(all)) return all;
    await sleep(300);
  }
  return all;
};
await E((b) => window.__dbg.send({t: 'prop', to: b}), botD);
let tx = await seen(/recusou a aliança|Aliança formada/);
t('pedido de aliança a um bot: aparece a resposta', /recusou a aliança|Aliança formada/.test(tx), tx.slice(-120));
await pg.screenshot({path: OUT + 'novo-9a-alianca.png'});
await sleep(1500);
await E((b) => window.__dbg.send({t: 'dip', k: 'nap', to: b}), botD);
tx = await seen(/recusou o tratado de não agressão|Tratado de não agressão/);
t('pedido de não agressão a um bot: aparece a resposta', /recusou o tratado de não agressão|Tratado de não agressão/.test(tx), tx.slice(-120));
await pg.screenshot({path: OUT + 'novo-9b-cessar.png'});
await sleep(1500);
await E((b) => window.__dbg.send({t: 'dip', k: 'aid', to: b}), botD);
tx = await seen(/só dá para pedir ajuda|Aguarde|recusou ajudar|já são aliados/i);
t('pedido de ajuda: aparece resposta', /só dá para pedir ajuda|Aguarde|recusou ajudar/i.test(tx), tx.slice(-120));
await pg.screenshot({path: OUT + 'novo-9c-ajuda.png'});

/* ---------- 10) cerco ---------- */
await say('10) Cerco: nenhum setor litorâneo ou com aeroporto aparece cercado');
const cerc = await E(() => {
  const d = window.__dbg;
  const c = d.regions.filter((r) => r.cerco);
  return {n: c.length, ruins: c.filter((r) => r.coastal || r.air).length};
});
t('setores cercados no mundo: nenhum com litoral ou aeroporto', cerc.ruins === 0, JSON.stringify(cerc));

console.log(`\n${bad ? '✘' : '✔'} ${ok} verificações ok, ${bad} falhas. A janela fica aberta por 60 s para você olhar.`);
await sleep(60000);
await browser.close();
