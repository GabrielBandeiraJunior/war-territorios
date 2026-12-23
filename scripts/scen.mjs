// Teste de desfecho em todos os cenários: roda partidas SÓ BOTS (meta 100%) em cada mapa e aponta travas
// (partida que não termina, ilha inalcançável, nação eliminada sem vencedor etc.).
//   node scripts/scen.mjs [partidasPorMapa=1] [limiteMinutosDeJogo=300]        (npm run scen)
import {fileURLToPath} from 'node:url';
import {Game} from '../src/game.js';
import {emPartes} from './par.mjs';
// sem --mapa=N os mapas rodam ao mesmo tempo, cada um no seu processo
const MAPA = process.argv.find((a) => a.startsWith('--mapa='));
const N = +process.argv[2] || 1,
  LIM = (+process.argv[3] || 300) * 4 * 60;
const MAPS = [
  ['Mundo atual (lagos de verdade, layout 4)', '', 4],
  ['Mundo (layout 3)', '', 3],
  ['Mundo sem divisão por água (layout 2)', '', 2],
  ['Mundo antigo (layout 1)', '', 1],
  ['1803', 'nap', 4],
  ['1914', 'ww1', 4],
  ['1938', 'ww2', 4],
];
if (!MAPA)
  await emPartes(
    fileURLToPath(import.meta.url),
    MAPS.map((_, i) => [String(N), String(+process.argv[3] || 300), '--mapa=' + i]),
  );
let bad = 0,
  ok = 0;
for (const [nome, sc, wl] of [MAPS[+MAPA.slice(7)]]) {
  for (let k = 0; k < N; k++) {
    const g = new Game(7 + k * 13, {wl, sc, bots: true, botsOnly: true, goal: 100, eco: wl === 4}, {emit() {}, elim() {}});
    g.start();
    const t0 = Date.now();
    let w = null,
      i = 0,
      err = null;
    try {
      for (; i < LIM && !w; i++) w = g.step(0.25);
    } catch (e) {
      err = e;
    }
    g.shares();
    const alive = g.nations.filter((n) => n && n.alive).sort((a, b) => b.share - a.share);
    const min = (i / 240).toFixed(0),
      real = ((Date.now() - t0) / 1000).toFixed(0) + 's';
    if (err) {
      bad++;
      console.log('✘', nome, 'EXCEÇÃO:', String(err.stack).split('\n').slice(0, 2).join(' | '));
      continue;
    }
    if (!w) {
      bad++;
      const lead = alive[0],
        rest = g.regions.filter((r) => r.nat !== lead.id);
      console.log(
        '✘',
        nome,
        'sem vencedor em',
        min,
        'min de jogo | líder',
        lead.name,
        (lead.share * 100).toFixed(2) + '% | restam',
        rest.length,
        'setores:',
        rest
          .slice(0, 6)
          .map((r) => r.name + ' (' + g.nations[r.nat].name + ', ' + Math.round(r.armies) + ' tropas' + (r.coastal ? '' : ', interior') + ')')
          .join('; '),
      );
      continue;
    }
    ok++;
    const por999 = w.pct < 0.99999;
    console.log(
      '✔',
      nome.padEnd(24),
      'vencedor',
      g.nations[w.lead].name.padEnd(18),
      (w.pct * 100).toFixed(2) + '%',
      'em',
      min,
      'min de jogo (' + real + ' reais)' + (por999 ? '  [pela regra dos 99,9%: restavam ilhas inalcançáveis]' : ''),
    );
  }
}
console.log(`\n${bad ? '✘ ' + bad + ' trava(s)/erro(s), ' : ''}${ok} partida(s) terminaram`);
process.exit(bad ? 1 : 0);
