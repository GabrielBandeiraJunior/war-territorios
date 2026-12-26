// Mesma semente = mesma partida, inclusive depois de salvar e abrir; e a renda da tela vem do servidor. node scripts/semente.mjs
import fs from 'node:fs';
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {Game} from '../src/game.js';
let bad = 0;
const t = (n, c) => {
  console.log((c ? '✔ ' : '✘ ') + n);
  if (!c) bad++;
};
const cfg = () => ({wl: 4, bots: true, goal: 100, diff: 'med', eco: true, warRule: true, ev: true});
const novo = (seed, sorteio) => new Game(seed, cfg(), {emit() {}, elim() {}}, sorteio);
const anda = (g, s) => {
  for (let i = 0; i < s * 4; i++) g.step(0.25);
  return g;
};
const foto = (g) => JSON.stringify([g.rs, g.regions.map((r) => [r.nat, r.armies, r.acc]), g.nations.map((n) => n && n.gold)]);
const jogo = (seed, sorteio) => {
  const g = novo(seed, sorteio);
  g.start();
  return anda(g, 780); // passa dos 10 min de trégua, para haver guerra
};
if (process.argv[2] === 'jogo') {
  // processo filho: joga uma partida e devolve o resumo dela
  console.log(
    createHash('sha1')
      .update(foto(jogo(11, process.argv[3] ? +process.argv[3] : undefined)))
      .digest('hex'),
  );
  process.exit(0);
}
const filho = (...x) => new Promise((ok, erro) => execFile(process.execPath, [process.argv[1], 'jogo', ...x], (e, out) => (e ? erro(e) : ok(out.trim()))));
const [a, b, c] = await Promise.all([filho(), filho(), filho('12345')]);
t('mesma semente: partidas idênticas', a.length === 40 && a === b);
t('sorteio secreto diferente: partidas diferentes no mesmo mapa', a !== c);
{
  const g = novo(11, 777);
  g.start();
  anda(g, 60);
  const d = JSON.parse(JSON.stringify(g.dump())),
    h = novo(11, 1);
  h.load(d);
  t('salvar guarda o sorteio', h.rs === g.rs && h.rnd() === g.rnd());
  delete d.rs;
  const v = novo(11, 5);
  v.load(d);
  t('salvo antigo, sem o sorteio, ainda abre', Number.isFinite(v.rs) && v.rnd() >= 0 && v.gt === g.gt);
}
for (const f of ['game', 'econ', 'bots', 'navy', 'peace'])
  t('src/' + f + '.js não usa Math.random()', !fs.readFileSync(new URL('../src/' + f + '.js', import.meta.url), 'utf8').includes('Math.random()'));
t('a tela mostra a renda enviada pelo servidor', /#hinc'\)\.textContent = `\(\+\$\{\(myInc/.test(fs.readFileSync(new URL('../public/painelsetor.js', import.meta.url), 'utf8')));
console.log(bad ? bad + ' falha(s)' : '✔ semente ok');
process.exit(bad ? 1 : 0);
