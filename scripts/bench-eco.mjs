// Mede o custo do servidor por tick (economia avançada x clássica). Uso: node scripts/bench-eco.mjs [minutos]
import {Game} from '../src/game.js';
const mins = +process.argv[2] || 10;
for (const eco of [false, true]) {
  const g = new Game(7, {bots: true, goal: 40, eco}, {emit() {}, elim() {}});
  g.start();
  let worst = 0,
    sum = 0,
    n = 0;
  const T0 = performance.now();
  for (let i = 0; i < mins * 600; i++) {
    const t = performance.now();
    g.step(0.1);
    const d = performance.now() - t;
    sum += d;
    n++;
    if (d > worst) worst = d;
  }
  console.log(
    (eco ? 'eco     ' : 'classico') +
      ' média ' +
      (sum / n).toFixed(2) +
      ' ms/tick · pior ' +
      worst.toFixed(1) +
      ' ms · total ' +
      ((performance.now() - T0) / 1000).toFixed(1) +
      ' s para ' +
      mins +
      ' min de jogo',
  );
}
