// Economia avançada (opção de sala "eco"): reserva militar por setor, civis, ocupação/integração, recursos (alimentos, ferro, carvão, madeira),
// fazendas e minas, filas de recrutamento/construção e clima por setor. Os métodos entram na classe Game (mixin, ver game.js).
// Tudo roda dentro de stepEcon (a cada 0,5 s) e só toca nos setores/nações; nada é recalculado por pixel nem por quadro.
import {climate, foodK, moveK, tempAt} from '../public/climate.js';
import {wdx} from '../public/world.js';

export const ECO = {
  res: {perPf: 60, regen: 1 / 240, civPerPf: 90, civRegen: 1 / 600, occVol: 0.4}, // reserva por setor (tropas) = 60 x fator de mobilização; enche em 4 min; civis 90 x fator, 10 min
  rec: {res: [1.5, 0.03], civ: [3, 0.08], civGold: 2.2, occGold: 1.5, occTime: 1.5, food: 0.2, max: 4, railTime: 0.7}, // tempo = a + b*tropas (s); civis custam 2,2x e demoram mais; ocupado: +50%
  food: {prod: 0.05, cons: 0.0006, farm: 0.4, start: 140, cap: 260, att: 0.0012, floor: 12},
  integ: {cost: 60, cut: 0.25}, // pagar a integração reduz a ocupação a 25%
  res0: {iron: 40, coal: 30, wood: 50, per: 3}, // estoque inicial: base + 3 por setor
  cap: {iron: 2500, coal: 2500, wood: 2500},
  mineRate: 0.2,
  wood: {forest: 0.03, base: 0.004},
  base: {iron: 0.03, coal: 0.03}, // comércio mínimo: ninguém trava por falta total de depósitos
  // construção: segundos e recursos extras (além do ouro de COST)
  B: {
    rail: {t: 12, r: {iron: 5, wood: 3}},
    fort: {t: 15, r: {iron: 10}},
    port: {t: 15, r: {wood: 6}},
    silo: {t: 25, r: {iron: 12, coal: 6}},
    aa: {t: 18, r: {iron: 8}},
    radar: {t: 15, r: {iron: 6}},
    air: {t: 25, r: {iron: 12, coal: 6}},
    fab: {t: 25, r: {iron: 10, coal: 8}},
    uni: {t: 30, r: {wood: 6}},
    farm: {t: 15, r: {wood: 6}},
    mine: {t: 20, r: {wood: 8}},
  },
  refund: 0.7,
  wx: {every: [45, 90], dur: 100},
};
export const ECO_COST = {farm: 60, mine: 90};
// bacias reais de ferro (i) e carvão (c): [lat, lon, raio em graus]. Estimativa por região, não por jazida.
const DEP = [
  ['i', 49, 6, 2.2],
  ['i', 67.8, 20.2, 2],
  ['i', 47.9, 33.4, 2],
  ['i', 55, 60, 3],
  ['i', 47.5, -92.7, 2.5],
  ['i', -20, -44, 3],
  ['i', -22.5, 118, 3.5],
  ['i', 41, 123, 2.5],
  ['i', 23.5, 86, 3],
  ['i', -27.7, 23, 2.5],
  ['i', 60, 15, 2.5],
  ['i', 43.3, -3, 1.5],
  ['i', 53, -67, 3],
  ['i', 7.5, -63, 3],
  ['i', 40.5, -78, 2.5],
  ['i', 54, 59, 2],
  ['i', 35, 135, 3],
  ['i', -27, -70, 2.5],
  ['i', 30, 108, 3],
  ['i', 58, -100, 2],
  ['c', 51.4, 7, 2],
  ['c', 50.2, 19, 2],
  ['c', 48, 38, 2.5],
  ['c', 54, 87, 3],
  ['c', 38, -81, 3],
  ['c', 51.7, -3.4, 1.5],
  ['c', 55, -1.6, 1.8],
  ['c', 53.5, -1.4, 1.5],
  ['c', -23, 148, 3.5],
  ['c', -32.9, 150.5, 2],
  ['c', 37.5, 112.5, 3.5],
  ['c', 39, 118, 2.5],
  ['c', 23.5, 86, 3],
  ['c', -26, 29, 2.5],
  ['c', 49.8, 73, 3],
  ['c', 50.4, 3.5, 2],
  ['c', 50.9, 13, 2],
  ['c', 41.9, 124, 2.5],
  ['c', 33.5, 130.7, 2],
  ['c', -1, 116, 3.5],
  ['c', 53, -117, 3],
  ['c', 11, -72.5, 2.5],
  ['c', 40.5, -108, 3.5],
  ['c', 38.5, 112, 3],
  ['c', 43, 90, 3],
  ['c', 63, 62, 3],
  ['c', 70, 120, 4],
  ['c', 46, 30, 1.5],
];
const lat = (r) => 84 - r.cy * 0.5,
  lon = (r) => r.cx * 0.5 - 180;
export function depOf(r) {
  if (r.dep) return r.dep;
  const la = lat(r),
    lo = lon(r),
    d = {iron: 0, coal: 0};
  for (const [k, a, b, rad] of DEP) {
    const dl = Math.abs(((lo - b + 540) % 360) - 180); // diferença de longitude com volta ao mundo
    if (Math.hypot(la - a, dl * Math.cos((la * Math.PI) / 180)) <= rad) {
      const key = k === 'i' ? 'iron' : 'coal';
      d[key] = Math.min(2, d[key] + 1);
    }
  }
  return (r.dep = d);
}
export const climOf = (r) => r.clim || (r.clim = climate(r));
const RK = ['iron', 'coal', 'wood'];

export const ecoMethods = {
  ecoOn() {
    return !!this.settings.eco;
  },
  ecoInit() {
    this.wx = [];
    this.wxT = 30 + Math.random() * 30;
    this.ecoMsgT = 0;
    for (const n of this.nations) {
      if (!n) continue;
      const k = n.secs.length;
      n.food = Math.min(ECO.food.cap * k, ECO.food.start * k);
      n.iron = ECO.res0.iron + ECO.res0.per * k;
      n.coal = ECO.res0.coal + ECO.res0.per * k;
      n.wood = ECO.res0.wood + ECO.res0.per * k;
      n.fnet = 0;
    }
    for (const r of this.regions) {
      r.res = this.ecoResMax(r);
      r.civ = this.ecoCivMax(r);
      r.q = [];
      r.farm = false;
      r.mine = false;
      r.integ = r.home === r.nat;
    }
  },
  // setor ocupado (recém-conquistado e ainda não integrado): voluntários, custo e tempo pioram
  ecoOcc(r) {
    return r.occ > 0 || (r.home !== r.nat && !r.integ);
  },
  ecoStatus(r) {
    // 0 nacional · 1 ocupado · 2 integrado · 3 em disputa
    if (r.rebel || r.sg || this.battles.some((b) => b.to === r.id)) return 3;
    if (r.home === r.nat) return 0;
    return this.ecoOcc(r) ? 1 : 2;
  },
  ecoResMax(r) {
    return Math.max(2, Math.round(r.pf * ECO.res.perPf * (this.ecoOcc(r) ? ECO.res.occVol : 1)));
  },
  ecoCivMax(r) {
    return Math.max(4, Math.round(r.pf * ECO.res.civPerPf * (this.ecoOcc(r) ? ECO.res.occVol : 1)));
  },
  // velocidade das tropas pelo clima do destino (só com eco)
  ecoMove(b) {
    const c = climOf(b);
    let k = moveK(c, this.popSea);
    const w = this.wxOf(b);
    if (w && w.k === 'frio') k *= 0.85;
    return k;
  },
  wxOf(r) {
    if (!this.wx || !this.wx.length) return null;
    for (const w of this.wx) if (w.id === r.id && w.until > this.gt) return w;
    return null;
  },
  ecoWeather() {
    this.wx = this.wx.filter((w) => w.until > this.gt);
    if (this.gt < this.wxT) return;
    this.wxT = this.gt + ECO.wx.every[0] + Math.random() * (ECO.wx.every[1] - ECO.wx.every[0]);
    for (let tries = 0; tries < 25; tries++) {
      const r = this.regions[(Math.random() * this.regions.length) | 0],
        n = this.nations[r.nat];
      if (!n || n.neutral || this.wxOf(r)) continue;
      const c = climOf(r),
        sea = this.popSea * (c.north ? 1 : -1), // +1 = verão local
        cold = sea < -0.3 && c.tm < 14 && c.cls !== 7,
        dry = sea > 0.2 && c.wet < 1.3 && c.cls !== 7 && c.tm > 8;
      let k = null;
      if (cold && (!dry || Math.random() < 0.5)) k = 'frio';
      else if (dry) k = 'seca';
      if (!k) continue;
      this.wx.push({id: r.id, k, until: this.gt + ECO.wx.dur});
      if (n.human)
        this.emit([n.id], {
          t: 'lg',
          x:
            (k === 'frio' ? '🥶 Frio intenso em ' : '🌵 Seca em ') +
            (r.name || 'um setor seu') +
            ': ' +
            (k === 'frio' ? 'tropas mais lentas e menos comida' : 'colheitas muito reduzidas'),
        });
      return;
    }
  },
  ecoStep(dt) {
    const sea = this.popSea,
      N = this.nations,
      ev = this.popEv;
    for (const n of N) if (n) n._f = {prod: 0, cons: 0, iron: ECO.base.iron, coal: ECO.base.coal, wood: 0};
    for (const r of this.regions) {
      const n = N[r.nat];
      if (!n || n.neutral) continue;
      const f = n._f,
        c = climOf(r),
        w = this.wxOf(r);
      if (r.occ > 0) r.integ = false;
      else if (!r.integ && r.home !== r.nat && !(r.rev >= 0.3) && !r.rebel) r.integ = true; // tempo de controle + estabilidade
      let fk = foodK(c, sea);
      if (w) fk *= w.k === 'seca' ? 0.35 : 0.6;
      if (ev && this.evHas(ev, r)) fk *= ev.k === 'drought' ? 0.4 : ev.k === 'winter' ? 0.6 : 1;
      const oc = this.ecoOcc(r) ? 0.5 : 1;
      if (!r.rebel) {
        f.prod += (ECO.food.prod * r.pf * fk + (r.farm ? ECO.food.farm * (0.6 + 0.4 * r.pf) * fk : 0)) * oc;
        f.wood += (r.ter === 1 ? ECO.wood.forest : ECO.wood.base) * r.pf;
        if (r.mine) {
          const d = depOf(r);
          f.iron += ECO.mineRate * d.iron * oc;
          f.coal += ECO.mineRate * d.coal * oc;
        }
      }
      f.cons += r.armies * ECO.food.cons;
      // reserva e civis: voltam aos poucos (frio forte atrasa)
      const mx = this.ecoResMax(r),
        cm = this.ecoCivMax(r),
        cold = tempAt(c, sea) < -10 ? 0.7 : 1;
      r.res = r.res > mx ? mx : Math.min(mx, r.res + mx * ECO.res.regen * dt * cold);
      r.civ = r.civ > cm ? cm : Math.min(cm, r.civ + cm * ECO.res.civRegen * dt * cold);
      if (r.q.length) this.ecoQueue(r, n);
    }
    for (const n of N) {
      if (!n || n.neutral || !n._f) continue;
      const f = n._f,
        k = n.secs.length,
        net = f.prod - f.cons;
      n.fnet = net;
      n.food = Math.max(0, Math.min(ECO.food.cap * Math.max(1, k), n.food + net * dt));
      n.iron = Math.min(ECO.cap.iron, n.iron + f.iron * dt);
      n.coal = Math.min(ECO.cap.coal, n.coal + f.coal * dt);
      n.wood = Math.min(ECO.cap.wood, n.wood + f.wood * dt);
      // fome: sem estoque, as tropas grandes se desgastam (menos onde há ferrovia, porto ou aeroporto)
      n.starve = n.food <= 0.01 && net < 0;
      if (n.starve)
        for (const r of n.secs) if (r.armies > ECO.food.floor) r.armies = Math.max(ECO.food.floor, r.armies - r.armies * ECO.food.att * dt * (r.rail || r.port || r.air ? 0.5 : 1));
      if (n.human) {
        if (n.starve && !n.starveW) {
          n.starveW = 1;
          this.emit([n.id], {t: 'lg', x: '🍞 Sem alimentos! As tropas passam fome e o recrutamento está bloqueado: construa fazendas ou reduza o exército'});
        } else if (!n.starve && n.food > 20) n.starveW = 0;
      } else if (n.ai) this.ecoBot(n, dt);
    }
    this.ecoWeather();
    this.ecoMsgT -= dt;
    if (this.ecoMsgT <= 0) {
      this.ecoMsgT = 2;
      this.ecoSend();
    }
  },
  // item da fila: o primeiro de cada setor anda; ao terminar, entrega
  ecoQueue(r, n) {
    const it = r.q[0];
    if (it.t0 === undefined) it.t0 = this.gt;
    if (this.gt - it.t0 < it.d) return;
    r.q.shift();
    if (it.k === 'b') {
      if (!r[it.b]) r[it.b] = true;
    } else r.armies += it.n;
  },
  ecoCan(n, cost, rs) {
    if (n.gold < cost) return false;
    for (const k of RK) if (rs && rs[k] && n[k] < rs[k]) return false;
    return true;
  },
  // recrutar com reserva (barato e rápido), depois civis (caro e lento); gasta ouro e comida; entra na fila do setor
  ecoRecruit(r, want) {
    const n = this.nations[r.nat];
    if (!n || !n.alive || r.rebel || n.neutral) return false;
    if (this.settings.botsOnly && this.champ && r.nat !== this.champ) return false;
    if (r.q.filter((x) => x.k !== 'b').length >= ECO.rec.max) return false;
    const w = [10, 50, 100, 500, 1000, 2000].includes(want) ? want : this.recruitN(r),
      occ = this.ecoOcc(r),
      u = this.recGold(n) * (occ ? ECO.rec.occGold : 1);
    let fr = Math.min(w, Math.floor(r.res)),
      fc = Math.min(w - fr, Math.floor(r.civ));
    if (fr + fc < 1) return false;
    const cost = () => fr * u + fc * u * ECO.rec.civGold,
      food = () => (fr + fc) * ECO.rec.food;
    const s = Math.min(1, n.gold / Math.max(1e-9, cost()), n.food / Math.max(1e-9, food()));
    if (s < 1) {
      fr = Math.floor(fr * s);
      fc = Math.floor(fc * s);
    }
    if (fr + fc < 1 || n.food < food()) return false;
    n.gold -= cost();
    n.food -= food();
    r.res -= fr;
    r.civ -= fc;
    const rk = r.rail ? ECO.rec.railTime : 1,
      oc = occ ? ECO.rec.occTime : 1;
    if (fr) r.q.push({k: 'r', n: fr, d: (ECO.rec.res[0] + ECO.rec.res[1] * fr) * oc * rk, g: fr * u, f: fr * ECO.rec.food});
    if (fc) r.q.push({k: 'c', n: fc, d: (ECO.rec.civ[0] + ECO.rec.civ[1] * fc) * oc * rk, g: fc * u * ECO.rec.civGold, f: fc * ECO.rec.food});
    return true;
  },
  ecoBuild(r, type, COST) {
    const n = this.nations[r.nat],
      B = ECO.B[type],
      cost = COST[type] || ECO_COST[type];
    if (!B || !cost || !n || r.rebel || n.neutral || this.ban.has(type) || r[type]) return false;
    if (r.q.some((x) => x.k === 'b' && x.b === type) || r.q.filter((x) => x.k === 'b').length >= 6) return false;
    if ((type === 'radar' && !this.tl(n, 'r')) || (type === 'aa' && !this.tl(n, 'a')) || (type === 'port' && !r.coastal)) return false;
    if (type === 'mine' && !(depOf(r).iron + depOf(r).coal)) return false; // sem depósito, sem mina
    if (!this.ecoCan(n, cost, B.r)) return false;
    n.gold -= cost;
    for (const k of RK) if (B.r[k]) n[k] -= B.r[k];
    r.q.push({k: 'b', b: type, d: B.t * (r.rail ? 0.85 : 1), g: cost, rs: B.r});
    return true;
  },
  ecoCancel(nat, r, i) {
    if (!r || r.nat !== nat) return false;
    const it = r.q[i | 0];
    if (!it) return false;
    const n = this.nations[nat],
      k = it.t0 !== undefined ? ECO.refund * 0.7 : ECO.refund; // já em andamento devolve menos
    r.q.splice(i | 0, 1);
    n.gold += it.g * k;
    if (it.k === 'b') {
      for (const x of RK) if (it.rs && it.rs[x]) n[x] += it.rs[x] * k;
    } else {
      n.food += it.f;
      if (it.k === 'r') r.res = Math.min(this.ecoResMax(r), r.res + it.n);
      else r.civ = Math.min(this.ecoCivMax(r), r.civ + it.n);
    }
    return true;
  },
  // pagar para integrar um setor ocupado: reduz o tempo de ocupação
  ecoIntegrate(nat, r) {
    const n = this.nations[nat];
    if (!r || r.nat !== nat || !(r.occ > 0) || n.gold < ECO.integ.cost) return false;
    n.gold -= ECO.integ.cost;
    r.occ *= ECO.integ.cut;
    r.rev = Math.max(0, (r.rev || 0) - 0.1);
    return true;
  },
  // bots: constroem fazenda quando a comida está acabando e mina quando falta ferro
  ecoBot(n, dt) {
    n._bt = (n._bt || 0) - dt;
    if (n._bt > 0) return;
    n._bt = 8 + Math.random() * 6;
    const low = n.fnet < 0 && n.food < ECO.food.cap * n.secs.length * 0.4;
    if (low && n.gold > 90) {
      const c = n.secs.filter((r) => !r.farm && !r.rebel && !r.q.some((x) => x.b === 'farm')).sort((a, b) => b.pf - a.pf)[0];
      if (c) this.ecoBuild(c, 'farm', ECO_COST);
    }
    if (n.iron < 25 && n.gold > 200) {
      const c = n.secs.find((r) => !r.mine && !r.rebel && depOf(r).iron + depOf(r).coal > 0 && !r.q.some((x) => x.b === 'mine'));
      if (c) this.ecoBuild(c, 'mine', ECO_COST);
    }
  },
  ecoSend() {
    for (const n of this.nations) {
      if (!n || !n.human || !n.alive) continue;
      const rs = [];
      for (const r of n.secs)
        rs.push([
          r.id,
          Math.floor(r.res),
          this.ecoResMax(r),
          Math.floor(r.civ),
          this.ecoCivMax(r),
          this.ecoStatus(r),
          (r.farm ? 1 : 0) | (r.mine ? 2 : 0),
          r.q.map((q) => [
            q.k,
            q.k === 'b' ? q.b : q.n,
            q.t0 === undefined ? 0 : +Math.min(1, (this.gt - q.t0) / q.d).toFixed(2),
            Math.max(0, Math.ceil(q.t0 === undefined ? q.d : q.d - (this.gt - q.t0))),
          ]),
        ]);
      this.emit([n.id], {
        t: 'eco',
        f: [Math.floor(n.food), Math.floor(n.iron), Math.floor(n.coal), Math.floor(n.wood), +n.fnet.toFixed(2), ECO.food.cap * Math.max(1, n.secs.length), n.starve ? 1 : 0],
        sea: +this.popSea.toFixed(2),
        r: rs,
      });
    }
  },
  ecoDump() {
    return {
      r: this.regions.map((r) => [Math.round(r.res * 10) / 10, Math.round(r.civ * 10) / 10, (r.farm ? 1 : 0) | (r.mine ? 2 : 0) | (r.integ ? 4 : 0), r.q]),
      n: this.nations.map((n) => (n ? [Math.round(n.food), Math.round(n.iron), Math.round(n.coal), Math.round(n.wood)] : 0)),
      wx: this.wx,
    };
  },
  ecoLoad(d) {
    this.wx = d.wx || [];
    this.wxT = this.gt + 40;
    this.ecoMsgT = 0;
    this.regions.forEach((r, i) => {
      const e = d.r[i] || [];
      r.res = e[0] ?? this.ecoResMax(r);
      r.civ = e[1] ?? this.ecoCivMax(r);
      r.farm = !!((e[2] || 0) & 1);
      r.mine = !!((e[2] || 0) & 2);
      r.integ = !!((e[2] || 0) & 4);
      r.q = e[3] || [];
    });
    this.nations.forEach((n, i) => {
      if (!n) return;
      const s = d.n[i] || [0, 0, 0, 0];
      [n.food, n.iron, n.coal, n.wood] = s;
      n.fnet = 0;
    });
  },
};
export const ecoDistance = (a, b) => Math.hypot(wdx(a.cx, b.cx), a.cy - b.cy);
