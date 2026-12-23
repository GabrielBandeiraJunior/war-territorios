// divisão de um recrutamento entre os setores: a MESMA conta no servidor (src/econ.js) e no botão (ecoui.js)
// items = [{r: reservistas possíveis, c: civis possíveis, u: ouro por reservista}]
// primeiro os reservistas (mais baratos), depois os civis; se o ouro ou a comida não cobrem, cada setor leva a mesma fração
export function recSplit(items, gold, food, civGold, foodPer) {
  const out = items.map(() => ({fr: 0, fc: 0}));
  for (const [cap, got, mul] of [
    ['r', 'fr', 1],
    ['c', 'fc', civGold],
  ]) {
    const need = items.reduce((a, x) => a + x[cap] * x.u * mul, 0),
      troops = items.reduce((a, x) => a + x[cap], 0);
    if (!troops) continue;
    const f = Math.max(0, Math.min(1, gold / Math.max(1e-9, need), food / Math.max(1e-9, troops * foodPer)));
    const take = (i, k) => {
      out[i][got] += k;
      gold -= k * items[i].u * mul;
      food -= k * foodPer;
    };
    items.forEach((x, i) => take(i, Math.floor(x[cap] * f + 1e-9)));
    // sobras do arredondamento: uma tropa por vez, em rodízio
    for (let more = true; more;) {
      more = false;
      items.forEach((x, i) => {
        if (out[i][got] < x[cap] && gold + 1e-9 >= x.u * mul && food + 1e-9 >= foodPer) {
          take(i, 1);
          more = true;
        }
      });
    }
  }
  return out;
}
