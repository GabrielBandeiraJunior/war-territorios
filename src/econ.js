// Economia avançada (opção de sala "eco"): reserva militar por setor, civis, ocupação/integração, recursos (alimentos, ferro, carvão, madeira),
// fazendas e minas, filas de recrutamento/construção e clima por setor. Os métodos entram na classe Game (mixin, ver game.js).
// Tudo roda dentro de stepEcon (a cada 0,5 s) e só toca nos setores/nações; nada é recalculado por pixel nem por quadro.
import {climate, foodK, moveK, tempAt, depOf, riverSectors, lakeSectors, BUILD_RES} from '../public/climate.js';
import {W, H, pfOf} from '../public/world.js';
import {wdx} from '../public/world.js';
import {recSplit} from '../public/recruit.js';
import {durK} from '../public/obras.js';

export const ECO = {
  res: {perPf: 60, regen: 1 / 240, civ: 1.5, civRegen: 1 / 600, occVol: 0.4}, // reserva proporcional à população (ver ecoResK); enche em 4 min; civis 1,5 x a reserva, 10 min
  rec: {res: [1.5, 0.03], civ: [3, 0.08], civGold: 2.2, occGold: 1.5, occTime: 1.5, food: 0.2, max: 4, railTime: 0.7, pop: 0.001, popBack: 1800, underFire: 0.5}, // tempo = a + b*tropas (s); civis custam 2,2x e demoram mais; ocupado: +50%
  // pop: milhões de habitantes que cada tropa tira do setor; popBack: segundos em que essa perda vai sendo reposta; underFire: ritmo do treino sob ataque ou cerco
  food: {warn: 0.2, prod: 0.05, cons: 0.0006, farm: 0.4, start: 140, ref: 260, att: 0.0012, floor: 12},
  integ: {cost: 60, iron: 5, cut: 0.25, maxRev: 0.5, occT: 240, minAge: 0.9}, // pagar a integração encerra a ocupação
  res0: {iron: 40, coal: 30, wood: 50, oil: 20, per: 3}, // estoque inicial: base + 3 por setor
  mineRate: 0.2,
  oilEv: 0.25, // petróleo extra por segundo de cada setor com jorro (evento Petróleo)
  wood: {forest: 0.03, base: 0.004, mill: 0.08}, // mill: madeira extra da serraria (só em floresta)
  base: {iron: 0.03, coal: 0.03, oil: 0.02}, // comércio mínimo: ninguém trava por falta total de depósitos
  // construção: segundos e recursos extras (além do ouro de COST)
  B: {
    rail: {t: 12, r: BUILD_RES.rail},
    fort: {t: 15, r: BUILD_RES.fort},
    port: {t: 15, r: BUILD_RES.port},
    silo: {t: 25, r: BUILD_RES.silo},
    aa: {t: 18, r: BUILD_RES.aa},
    radar: {t: 15, r: BUILD_RES.radar},
    air: {t: 25, r: BUILD_RES.air},
    fab: {t: 25, r: BUILD_RES.fab},
    uni: {t: 30, r: BUILD_RES.uni},
    farm: {t: 15, r: BUILD_RES.farm},
    mfe: {t: 20, r: BUILD_RES.mfe}, // mina de ferro
    mca: {t: 20, r: BUILD_RES.mca}, // mina de carvão
    poc: {t: 22, r: BUILD_RES.poc}, // poço de petróleo
    ser: {t: 15, r: BUILD_RES.ser}, // serraria
  },
  refund: 0.7,
  wx: {every: [45, 90], dur: 100},
};
export const ECO_COST = {farm: 60, mfe: 90, mca: 90, poc: 100, ser: 70};
// extração: cada recurso tem a sua construção (antes era uma "mina" só). r.mine continua existindo como "tem alguma extração".
export const MINES = {mfe: 'iron', mca: 'coal', poc: 'oil', ser: 'wood'};
export const MINE_BIT = {mfe: 2, mca: 8, poc: 16, ser: 32};
export const mineOk = (r, type) => (type === 'ser' ? r.ter === 1 : depOf(r)[MINES[type]] > 0);
const mineSync = (r) => (r.mine = !!(r.mfe || r.mca || r.poc || r.ser));
const mineBits = (r) => Object.entries(MINE_BIT).reduce((a, [k, b]) => a | (r[k] ? b : 0), 0);
// pedido antigo de "mina": vira a extração que o setor comporta e ainda não tem (petróleo > ferro > carvão)
const mineOf = (r) => ['poc', 'mfe', 'mca'].find((k) => mineOk(r, k) && !r[k] && !r.q.some((x) => x.b === k)) || 'mfe';
export const BUILD_NAMES = {
  farm: 'Fazenda',
  mfe: 'Mina de ferro',
  mca: 'Mina de carvão',
  poc: 'Poço de petróleo',
  ser: 'Serraria',
  rail: 'Ferrovia',
  fort: 'Fortaleza',
  port: 'Porto',
  silo: 'Silo',
  aa: 'Antiaéreo',
  radar: 'Radar',
  air: 'Base aérea',
  fab: 'Fábrica',
  uni: 'Universidade',
};
export const climOf = (r) => r.clim || (r.clim = climate(r));
const RK = ['iron', 'coal', 'wood', 'oil'];

export const ecoMethods = {
  ecoOn() {
    return !!this.settings.eco;
  },
  ecoInit() {
    this.wx = [];
    this.wxT = 30 + this.rnd() * 30;
    this.ecoMsgT = 0;
    for (const n of this.nations) {
      if (!n) continue;
      const k = n.secs.length;
      n.food = ECO.food.start * k;
      n.iron = ECO.res0.iron + ECO.res0.per * k;
      n.coal = ECO.res0.coal + ECO.res0.per * k;
      n.wood = ECO.res0.wood + ECO.res0.per * k;
      n.oil = ECO.res0.oil;
      n.fnet = 0;
    }
    for (const r of this.regions) {
      r.res = this.ecoResMax(r);
      r.civ = this.ecoCivMax(r);
      r.q = [];
      r.draft = 0;
      r.farm = false;
      r.mine = r.mfe = r.mca = r.poc = r.ser = false;
      r.integ = r.home === r.nat;
    }
  },
  // setor ocupado (recém-conquistado e ainda não integrado): voluntários, custo e tempo pioram
  ecoOcc(r) {
    return r.occ > 0 || (r.home !== r.nat && !r.integ);
  },
  // sandbox com recursos infinitos: mantém os estoques e as reservas cheios para quem joga
  sbEco(n) {
    n.food = Math.max(n.food, ECO.food.ref * Math.max(1, n.secs.length) * 0.9);
    for (const k of RK) if (n[k] < 5000) n[k] = 5000;
    for (const r of n.secs) {
      r.res = Math.max(r.res, this.ecoResMax(r));
      r.civ = Math.max(r.civ, this.ecoCivMax(r));
    }
  },
  ecoStatus(r) {
    // 0 nacional · 1 ocupado · 2 integrado · 3 em disputa
    if (r.rebel || r.sg || this.battles.some((b) => b.to === r.id)) return 3;
    if (r.home === r.nat) return 0;
    return this.ecoOcc(r) ? 1 : 2;
  },
  // tropas de reserva por milhão de habitantes: o total do mundo é o de sempre (60 x soma dos fatores), repartido pela população
  ecoResK() {
    if (!this._resK) {
      let pf = 0,
        pop = 0;
      for (const r of this.regions) {
        if (this.nations[r.nat] && this.nations[r.nat].neutral) continue;
        pf += pfOf(r.pop0);
        pop += r.pop0;
      }
      this._resK = pop > 0 ? (pf * ECO.res.perPf) / pop : 0;
    }
    return this._resK;
  },
  // setor ocupado: começa sem voluntários e vai liberando (até 40%) com o tempo de ocupação e a estabilidade
  ecoOccF(r) {
    const age = 1 - Math.min(1, Math.max(0, r.occ || 0) / ECO.integ.occT),
      calm = 1 - Math.min(1, Math.max(0, r.rev || 0));
    return ECO.res.occVol * age * calm;
  },
  ecoResMax(r) {
    const v = r.pop * this.ecoResK();
    return this.ecoOcc(r) ? Math.round(v * this.ecoOccF(r)) : Math.max(2, Math.round(v));
  },
  ecoCivMax(r) {
    const v = r.pop * this.ecoResK() * ECO.res.civ;
    return this.ecoOcc(r) ? Math.round(v * this.ecoOccF(r)) : Math.max(4, Math.round(v));
  },
  // velocidade das tropas pelo clima do destino (só com eco)
  ecoMove(b) {
    const c = climOf(b);
    let k = moveK(c, this.popSea);
    const w = this.wxOf(b);
    if (w && w.k === 'frio') k *= 0.85;
    if (!b.rail && !b.port && this.isLake(b)) k *= 0.9; // beira de lago grande: terreno alagadiço, ponte/porto resolvem
    if (!b.rail && this.isRiver(b)) k *= 0.85; // rio principal a atravessar: ferrovia (ponte) anula
    return k;
  },
  isLake(r) {
    return lakeSectors(this.regions.wg.reg, W, H).has(r.id);
  },
  // abastecimento: tropas grandes longe de ferrovia/porto/aeroporto (do próprio país ou vizinho) comem mais; lago/rio ajudam (água)
  ecoSupply(r) {
    if (r.armies < 40 || r.rail || r.port || r.air) return 1;
    for (const i of r.adj) {
      const q = this.regions[i];
      if (q.nat === r.nat && (q.rail || q.port || q.air)) return 1;
    }
    return this.isLake(r) || this.isRiver(r) ? 1.15 : 1.3;
  },
  isRiver(r) {
    return riverSectors(this.regions.wg.reg, W, H).has(r.id);
  },
  wxOf(r) {
    if (!this.wx || !this.wx.length) return null;
    for (const w of this.wx) if (w.id === r.id && w.until > this.gt) return w;
    return null;
  },
  ecoWeather() {
    this.wx = this.wx.filter((w) => w.until > this.gt);
    if (this.gt < this.wxT) return;
    this.wxT = this.gt + ECO.wx.every[0] + this.rnd() * (ECO.wx.every[1] - ECO.wx.every[0]);
    for (let tries = 0; tries < 25; tries++) {
      const r = this.regions[(this.rnd() * this.regions.length) | 0],
        n = this.nations[r.nat];
      if (!n || n.neutral || this.wxOf(r)) continue;
      const c = climOf(r),
        sea = this.popSea * (c.north ? 1 : -1), // +1 = verão local
        cold = sea < -0.3 && c.tm < 14 && c.cls !== 7,
        dry = sea > 0.2 && c.wet < 1.3 && c.cls !== 7 && c.tm > 8;
      let k = null;
      if (cold && (!dry || this.rnd() < 0.5)) k = 'frio';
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
    for (const n of N) if (n) n._f = {prod: 0, cons: 0, iron: ECO.base.iron, coal: ECO.base.coal, wood: 0, oil: ECO.base.oil};
    const hot = new Set(this.battles.map((b) => b.to));
    for (const r of this.regions) {
      const n = N[r.nat];
      if (!n || n.neutral) continue;
      const f = n._f,
        c = climOf(r),
        w = this.wxOf(r);
      if (r.occ > 0) r.integ = false;
      else if (!r.integ && r.home !== r.nat && !(r.rev >= 0.3) && !r.rebel) r.integ = true; // tempo de controle + estabilidade
      let fk = foodK(c, sea) * (this.isRiver(r) || this.isLake(r) ? 1.1 : 1);
      if (w) fk *= w.k === 'seca' ? 0.35 : 0.6;
      if (ev && this.evHas(ev, r)) fk *= ev.k === 'drought' ? 0.4 : ev.k === 'winter' ? 0.6 : 1;
      const oc = this.ecoOcc(r) ? 0.5 : 1;
      if (!r.rebel) {
        f.prod += (ECO.food.prod * r.pf * fk + (r.farm ? ECO.food.farm * (0.6 + 0.4 * r.pf) * fk : 0)) * oc;
        f.wood += (r.ter === 1 ? ECO.wood.forest : ECO.wood.base) * r.pf;
        if (r.mine) {
          const d = depOf(r);
          if (r.mfe) f.iron += ECO.mineRate * d.iron * oc;
          if (r.mca) f.coal += ECO.mineRate * d.coal * oc;
          if (r.poc) f.oil += ECO.mineRate * d.oil * oc;
          if (r.ser) f.wood += ECO.wood.mill * Math.max(0.5, r.pf) * oc;
        }
        if (this.evOil(r) > 0) f.oil += ECO.oilEv * oc; // jorro do evento: também rende petróleo
      }
      f.cons += r.armies * ECO.food.cons * this.ecoSupply(r);
      // reserva e civis: voltam aos poucos (frio forte atrasa)
      const mx = this.ecoResMax(r),
        cm = this.ecoCivMax(r),
        cold = tempAt(c, sea) < -10 ? 0.7 : 1;
      r.res = r.res > mx ? mx : Math.min(mx, r.res + mx * ECO.res.regen * dt * cold);
      r.civ = r.civ > cm ? cm : Math.min(cm, r.civ + cm * ECO.res.civRegen * dt * cold);
      if (r.q.length) this.ecoQueue(r, n, dt, !!r.sg || hot.has(r.id));
    }
    for (const n of N) {
      if (!n || n.neutral || !n._f) continue;
      const f = n._f,
        k = n.secs.length,
        net = f.prod - f.cons;
      n.fnet = net;
      n.food = Math.max(0, n.food + net * dt); // os estoques não têm limite
      n.iron += f.iron * dt;
      n.coal += f.coal * dt;
      n.wood += f.wood * dt;
      n.oil += f.oil * dt;
      // fome: sem estoque, as tropas grandes se desgastam (menos onde há ferrovia, porto ou aeroporto)
      const capN = ECO.food.ref * Math.max(1, k); // reserva de referência (260 por setor): só define quando a comida está acabando
      n.scarce = net < 0 && n.food < capN * ECO.food.warn; // estoque baixo e caindo: recrutar custa mais
      n.starve = n.food <= 0.01 && net < 0;
      if (n.starve)
        for (const r of n.secs) if (r.armies > ECO.food.floor) r.armies = Math.max(ECO.food.floor, r.armies - r.armies * ECO.food.att * dt * (r.rail || r.port || r.air ? 0.5 : 1));
      if (n.human) {
        if (n.scarce && !n.starve && !n.lowW) {
          n.lowW = 1;
          this.emit([n.id], {
            t: 'lg',
            x: '⚠ Alimentos acabando (menos de ' + ECO.food.ref * ECO.food.warn + ' por setor e caindo): recrutar custa +50%. Construa fazendas ou reduza o exército',
          });
        } else if (!n.scarce && n.food > capN * ECO.food.warn * 1.5) n.lowW = 0;
        if (n.starve && !n.starveW) {
          n.starveW = 1;
          this.emit([n.id], {t: 'lg', x: '🍞 Sem alimentos! As tropas passam fome e o recrutamento está bloqueado: construa fazendas ou reduza o exército'});
        } else if (!n.starve && n.food > 20) n.starveW = 0;
      } else if (n.ai) this.ecoBot(n, dt);
    }
    this.ecoWeather();
    this.ecoAlerts(dt);
    this.ecoMsgT -= dt;
    if (this.ecoMsgT <= 0) {
      this.ecoMsgT = 2;
      this.ecoSend();
    }
  },
  // duas filas independentes por setor (obras e treino): o primeiro item de cada uma anda; ao terminar, entrega
  ecoQueue(r, n, dt = 0, underFire = false) {
    for (const it of [r.q.find((x) => x.k === 'b'), r.q.find((x) => x.k !== 'b')]) {
      if (!it) continue;
      if (it.t0 === undefined) it.t0 = this.gt;
      else if (underFire && it.k !== 'b') it.t0 = Math.min(this.gt, it.t0 + dt * (1 - ECO.rec.underFire)); // sob ataque o treino rende menos
      if (this.gt - it.t0 < it.d) continue;
      r.q.splice(r.q.indexOf(it), 1);
      if (it.k === 'b') {
        if (!r[it.b]) {
          r[it.b] = true;
          this.obraNova(r, it.b);
        }
        if (MINES[it.b]) mineSync(r);
        if (n.human) this.emit([n.id], {t: 'lg', x: '✅ ' + (BUILD_NAMES[it.b] || it.b) + ' concluído' + (r.name ? ' em ' + r.name : '')});
      } else {
        r.armies += it.n;
        if (n.human && it.n >= 100) this.emit([n.id], {t: 'lg', x: '🪖 ' + it.n + ' tropas prontas' + (r.name ? ' em ' + r.name : '')});
      }
    }
  },
  ecoCan(n, cost, rs) {
    if (n.gold < cost) return false;
    for (const k of RK) if (rs && rs[k] && n[k] < rs[k]) return false;
    return true;
  },
  // recrutar com reserva (barato e rápido), depois civis (caro e lento); gasta ouro e comida; entra na fila do setor
  ecoRecruit(r, want) {
    return this.ecoRecruitList([r], want) > 0;
  },
  // vários setores do mesmo país de uma vez: ouro e comida são divididos entre eles (ver recSplit); devolve quantos receberam
  ecoRecruitList(regs, want) {
    const n = regs[0] && this.nations[regs[0].nat];
    if (!n || !n.alive || n.neutral) return 0;
    if (this.settings.botsOnly && this.champ && n.id !== this.champ) return 0;
    const base = this.recGold(n) * (n.scarce ? 1.5 : 1),
      items = [];
    for (const r of regs) {
      if (r.rebel || r.q.filter((x) => x.k !== 'b').length >= ECO.rec.max) continue;
      const w = [10, 50, 100, 500, 1000, 2000].includes(want) ? want : this.recruitN(r),
        occ = this.ecoOcc(r),
        fr = Math.min(w, Math.floor(r.res));
      items.push({reg: r, occ, r: fr, c: Math.min(w - fr, Math.floor(r.civ)), u: base * (occ ? ECO.rec.occGold : 1)});
    }
    const got = recSplit(items, n.gold, n.food, ECO.rec.civGold, ECO.rec.food);
    let done = 0;
    items.forEach(({reg: r, occ, u}, i) => {
      const {fr, fc} = got[i];
      if (fr + fc < 1) return;
      n.gold -= (fr + fc * ECO.rec.civGold) * u;
      n.food -= (fr + fc) * ECO.rec.food;
      r.res -= fr;
      r.civ -= fc;
      this.ecoDraft(r, fr + fc);
      const rk = 1 - (1 - ECO.rec.railTime) * durK(r, 'rail'),
        oc = occ ? ECO.rec.occTime : 1;
      if (fr) r.q.push({k: 'r', n: fr, d: (ECO.rec.res[0] + ECO.rec.res[1] * fr) * oc * rk, g: fr * u, f: fr * ECO.rec.food});
      if (fc) r.q.push({k: 'c', n: fc, d: (ECO.rec.civ[0] + ECO.rec.civ[1] * fc) * oc * rk, g: fc * u * ECO.rec.civGold, f: fc * ECO.rec.food});
      done++;
    });
    return done;
  },
  // quem vira soldado sai da população do setor (k < 0 devolve, ao cancelar)
  ecoDraft(r, k) {
    const antes = r.pop,
      p = k > 0 ? k * ECO.rec.pop : -Math.min(-k * ECO.rec.pop, r.draft || 0);
    this.setPop(r, r.pop - p);
    r.draft = Math.max(0, (r.draft || 0) + antes - r.pop); // só conta quem saiu de verdade (há um piso de habitantes)
  },
  // motivo de uma construção ser recusada (null = pode); usado para avisar o jogador em vez de falhar em silêncio
  ecoWhy(r, type) {
    if (type === 'mine') type = mineOf(r);
    const n = this.nations[r.nat],
      B = ECO.B[type],
      cost = ECO_COST[type] || {rail: 40, fort: 90, port: 70, silo: 120, aa: 100, radar: 80, air: 110, fab: 130, uni: 150}[type];
    if (!B || !n) return 'construção inválida';
    if (r.rebel) return 'setor em revolta';
    if (n.neutral) return 'setor sem dono';
    if (this.ban.has(type)) return 'construção banida nesta sala';
    if (r[type]) return 'já construído';
    if (r.q.some((x) => x.k === 'b' && x.b === type)) return 'já está na fila';
    if (r.q.filter((x) => x.k === 'b').length >= 6) return 'fila de construção cheia (6)';
    if (MINES[type] && !mineOk(r, type))
      return type === 'ser' ? 'serraria só em setor de floresta' : 'sem depósito de ' + {iron: 'ferro', coal: 'carvão', oil: 'petróleo'}[MINES[type]] + ' neste setor';
    if (n.gold < cost) return 'faltam ' + Math.ceil(cost - n.gold) + ' de ouro';
    const nm = {iron: 'ferro', coal: 'carvão', wood: 'madeira', oil: 'petróleo'};
    for (const k of RK) if (B.r[k] && n[k] < B.r[k]) return 'faltam ' + Math.ceil(B.r[k] - n[k]) + ' de ' + nm[k];
    return null;
  },
  ecoBuild(r, type, COST) {
    if (type === 'mine') type = mineOf(r);
    const n = this.nations[r.nat],
      B = ECO.B[type],
      cost = COST[type] || ECO_COST[type];
    if (!B || !cost || !n || r.rebel || n.neutral || this.ban.has(type) || r[type]) return false;
    if (r.q.some((x) => x.k === 'b' && x.b === type) || r.q.filter((x) => x.k === 'b').length >= 6) return false;
    if ((type === 'radar' && !this.tl(n, 'r')) || (type === 'aa' && !this.tl(n, 'a')) || (type === 'port' && !r.coastal)) return false;
    if (MINES[type] && !mineOk(r, type)) return false; // sem depósito do recurso, sem extração
    if (!this.ecoCan(n, cost, B.r)) return false;
    n.gold -= cost;
    for (const k of RK) if (B.r[k]) n[k] -= B.r[k];
    r.q.push({k: 'b', b: type, d: B.t * (1 - 0.15 * durK(r, 'rail')), g: cost, rs: B.r});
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
      this.ecoDraft(r, -it.n);
      if (it.k === 'r') r.res = Math.min(this.ecoResMax(r), r.res + it.n);
      else r.civ = Math.min(this.ecoCivMax(r), r.civ + it.n);
    }
    return true;
  },
  // integrar um setor ocupado: precisa de estabilidade (agitação baixa), de algum tempo de controle e custa ouro + ferro
  // motivo que impede integrar o setor ('' = pode)
  ecoIntegWhy(n, r) {
    if ((r.rev || 0) > ECO.integ.maxRev) return 'o setor está agitado demais (estabilize antes: guarnição, fortaleza ou pacificação)';
    if (r.occ > ECO.integ.occT * ECO.integ.minAge) return 'o setor foi conquistado há pouco tempo, aguarde mais um pouco';
    if (n.gold < ECO.integ.cost || n.iron < ECO.integ.iron) return 'custa ' + ECO.integ.cost + ' de ouro e ' + ECO.integ.iron + ' de ferro';
    return '';
  },
  ecoIntegrate(nat, r, quiet = false) {
    const n = this.nations[nat];
    if (!r || r.nat !== nat || !(r.occ > 0)) return false;
    const why = this.ecoIntegWhy(n, r);
    if (why) {
      if (!quiet && n.human) this.emit([nat], {t: 'lg', x: '🏛 Integração negada: ' + why});
      return false;
    }
    n.gold -= ECO.integ.cost;
    n.iron -= ECO.integ.iron;
    r.occ = 0; // integra de uma vez (antes só cortava a 25% e era preciso pagar de novo)
    r.rev = Math.max(0, (r.rev || 0) - 0.1);
    return true;
  },
  // vários setores de uma vez: integra os que puder (mesmo custo por setor) e resume o resto num aviso só
  ecoIntegrateMany(nat, regs) {
    const n = this.nations[nat],
      todo = regs.filter((r) => r.occ > 0),
      why = {};
    let done = 0;
    for (const r of todo) {
      const w = this.ecoIntegWhy(n, r);
      if (w) why[w] = (why[w] || 0) + 1;
      else if (this.ecoIntegrate(nat, r, true)) done++;
    }
    const recusados = Object.entries(why)
      .map(([w, k]) => k + '× ' + w)
      .join('; ');
    if (n.human) this.emit([nat], {t: 'lg', x: '🏛 ' + done + ' de ' + todo.length + ' setores integrados' + (recusados ? ' (ficaram de fora: ' + recusados + ')' : '')});
    return done;
  },
  // avisos agregados (no máximo um por tipo a cada 45 s por nação humana)
  ecoAlerts(dt) {
    for (const n of this.nations) {
      if (!n || !n.human || !n.alive) continue;
      n._aw = Math.max(0, (n._aw || 0) - dt);
      if (n._aw > 0) continue;
      const empty = n.secs.filter((r) => r.res < 1 && !r.rebel && this.ecoResMax(r) > 5).length;
      if (empty >= 3 || (empty && empty === n.secs.length)) {
        n._aw = 45;
        this.emit([n.id], {t: 'lg', x: '🪖 ' + empty + ' setores sem reserva militar: recrutar vai usar civis (mais caro e lento)'});
      }
    }
  },
  // bots: constroem fazenda quando a comida está acabando e mina quando falta ferro
  ecoBot(n, dt) {
    n._bt = (n._bt || 0) - dt;
    if (n._bt > 0) return;
    n._bt = 8 + this.rnd() * 6;
    const low = n.fnet < 0 && n.food < ECO.food.ref * n.secs.length * 0.4;
    if (low && n.gold > 90) {
      const c = n.secs.filter((r) => !r.farm && !r.rebel && !r.q.some((x) => x.b === 'farm')).sort((a, b) => b.pf - a.pf)[0];
      if (c) this.ecoBuild(c, 'farm', ECO_COST);
    }
    // bots gastam: recrutam a reserva dos setores cheios e constroem defesa/ferrovia quando sobra ouro
    if (n.gold > 400) {
      let k = 0;
      for (const r of n.secs) {
        if (k >= 10) break;
        if (r.rebel || r.res < 20 || r.q.length > 1 || n.food < 30) continue;
        if (this.ecoRecruit(r, 100)) k++;
      }
    }
    // construções extras (economia avançada): cada bot mantém uma proporção de fazendas, minas, portos, fábricas, universidades e defesas
    const ALL = {...ECO_COST, rail: 40, fort: 90, port: 70, silo: 120, aa: 100, radar: 80, air: 110, fab: 130, uni: 150};
    const mine = n.secs.filter((r) => !r.rebel);
    const cnt = (k) => mine.filter((r) => r[k] || r.q.some((x) => x.b === k)).length,
      ns = mine.length,
      free = (f) => mine.filter((r) => r.q.length < 2 && !r[f] && !r.q.some((x) => x.b === f));
    const pick = (list) => list.sort(() => this.rnd() - 0.5)[0];
    const want = [
      ['farm', Math.ceil(ns / 7), 150, () => free('farm').sort((x, y) => y.pf - x.pf)],
      ['mfe', Math.ceil(ns / 12), 220, () => free('mfe').filter((r) => mineOk(r, 'mfe'))],
      ['mca', Math.ceil(ns / 14), 240, () => free('mca').filter((r) => mineOk(r, 'mca'))],
      ['ser', Math.ceil(ns / 14), 200, () => free('ser').filter((r) => mineOk(r, 'ser'))],
      ['port', Math.ceil(ns / 12), 260, () => free('port').filter((r) => r.coastal)],
      ['rail', Math.ceil(ns / 4), 300, () => free('rail')],
      ['fab', Math.ceil(ns / 14), 420, () => free('fab')],
      ['uni', Math.ceil(ns / 16), 520, () => free('uni')],
      ['fort', Math.ceil(ns / 5), 600, () => free('fort')],
      ['radar', Math.ceil(ns / 20), 800, () => free('radar')],
      ['aa', ns, 900, () => [this.aaSite(n)].filter((r) => r && r.q.length < 2)],
      ['air', Math.ceil(ns / 30), 1200, () => free('air')],
      ['silo', Math.ceil(ns / 30), 1500, () => free('silo')],
    ];
    for (const [k, max, minGold, cand] of want) {
      if (n.gold < minGold || cnt(k) >= max) continue;
      const c = pick(cand().slice(0, 12));
      if (c && this.ecoBuild(c, k, ALL)) break; // uma construção por rodada
    }
    if (n.oil < 40 && n.gold > 200) {
      const c = n.secs.find((r) => !r.poc && !r.rebel && mineOk(r, 'poc') && !r.q.some((x) => x.b === 'poc')); // bots também perfuram: navios e mísseis precisam de petróleo
      if (c) this.ecoBuild(c, 'poc', ECO_COST);
    }
    if (n.iron < 25 && n.gold > 200) {
      const c = n.secs.find((r) => !r.mfe && !r.rebel && mineOk(r, 'mfe') && !r.q.some((x) => x.b === 'mfe'));
      if (c) this.ecoBuild(c, 'mfe', ECO_COST);
    }
  },
  // totais do país para o painel de economia
  ecoCtl(n) {
    let res = 0,
      rmax = 0,
      civ = 0,
      cmax = 0,
      farms = 0,
      mines = 0,
      q = 0;
    for (const r of n.secs) {
      res += r.res;
      rmax += this.ecoResMax(r);
      civ += r.civ;
      cmax += this.ecoCivMax(r);
      farms += r.farm ? 1 : 0;
      mines += r.mine ? 1 : 0;
      q += r.q.length;
    }
    return [Math.floor(res), rmax, Math.floor(civ), cmax, farms, mines, q, n.scarce ? 1 : 0];
  },
  ecoSend() {
    for (const n of this.nations) {
      if (!n || !n.alive || (!n.human && n.id !== this.foco)) continue; // foco: país que o anfitrião controla no modo livre
      const rs = [];
      for (const r of n.secs)
        rs.push([
          r.id,
          Math.floor(r.res),
          this.ecoResMax(r),
          Math.floor(r.civ),
          this.ecoCivMax(r),
          this.ecoStatus(r),
          (r.farm ? 1 : 0) | mineBits(r),
          r.q.map((q) => [
            q.k,
            q.k === 'b' ? q.b : q.n,
            q.t0 === undefined ? 0 : +Math.min(1, (this.gt - q.t0) / q.d).toFixed(2),
            Math.max(0, Math.ceil(q.t0 === undefined ? q.d : q.d - (this.gt - q.t0))),
          ]),
          Math.ceil(Math.max(0, r.occ - ECO.integ.occT * ECO.integ.minAge)), // [8] segundos até poder integrar
          Math.ceil(r.occ || 0), // [9] segundos até a ocupação acabar
          (r.rev || 0) > ECO.integ.maxRev ? 1 : 0, // [10] agitado demais para integrar
        ]);
      this.emit([n.id], {
        t: 'eco',
        f: [
          Math.floor(n.food),
          Math.floor(n.iron),
          Math.floor(n.coal),
          Math.floor(n.wood),
          +n.fnet.toFixed(2),
          0, // [5] sem uso (era o limite de alimentos)
          n.starve ? 1 : 0,
          ...['iron', 'coal', 'wood'].map((k) => +((n._f ? n._f[k] : 0) * 60).toFixed(1)),
          +((n._f ? n._f.prod : 0) * 60).toFixed(1),
          +((n._f ? n._f.cons : 0) * 60).toFixed(1),
          Math.floor(n.oil), // [12] estoque de petróleo
          +((n._f ? n._f.oil : 0) * 60).toFixed(1), // [13] produção/min
        ],
        sea: +this.popSea.toFixed(2),
        sc: n.scarce ? 1 : 0,
        wx: (this.wx || []).filter((w) => w.until > this.gt).map((w) => [w.id, w.k === 'frio' ? 1 : 2]),
        ct: this.ecoCtl(n),
        r: rs,
      });
    }
  },
  ecoDump() {
    return {
      mv: 1, // minas já separadas por tipo (sem isto, o bit 2 é a mina única das partidas antigas)
      r: this.regions.map((r) => [Math.round(r.res * 10) / 10, Math.round(r.civ * 10) / 10, (r.farm ? 1 : 0) | mineBits(r) | (r.integ ? 4 : 0), r.q, r.draft || 0]),
      n: this.nations.map((n) => (n ? [Math.round(n.food), Math.round(n.iron), Math.round(n.coal), Math.round(n.wood), Math.round(n.oil)] : 0)),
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
      const fb = e[2] || 0;
      for (const [k, b] of Object.entries(MINE_BIT)) r[k] = !!(fb & b);
      // partida salva antes das minas separadas: bit 2 sem os novos bits = mina antiga; vira as extrações que o setor comporta
      if (!d.mv && fb & 2 && !(fb & 56)) for (const k of ['mca', 'poc']) r[k] = mineOk(r, k);
      if (r.mfe && !mineOk(r, 'mfe')) r.mfe = false;
      mineSync(r);
      r.integ = !!((e[2] || 0) & 4);
      r.q = e[3] || [];
      r.draft = e[4] || 0;
    });
    this.nations.forEach((n, i) => {
      if (!n) return;
      const s = d.n[i] || [0, 0, 0, 0];
      [n.food, n.iron, n.coal, n.wood] = s;
      n.oil = s[4] ?? ECO.res0.oil;
      n.fnet = 0;
    });
  },
};
export const ecoDistance = (a, b) => Math.hypot(wdx(a.cx, b.cx), a.cy - b.cy);
