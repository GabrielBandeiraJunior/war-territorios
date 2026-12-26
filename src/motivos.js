// Por que o ouro, as tropas e os recursos crescem na velocidade atual: a mesma conta da economia (game.js e econ.js) aberta em parcelas.
// Só lê o estado, nunca muda nada. A soma das parcelas é igual ao que o jogo paga (conferido em scripts/rules.mjs).
// Parcela: [chave, valor, quantos setores/obras]. Os textos e as dicas ficam em public/motivos.js.
import {TER} from '../public/world.js';
import {depOf, foodK} from '../public/climate.js';
import {CAP_GOLD, DAMG, ENC, OCC, SIEGE, sizeF} from './game.js';
import {ECO, climOf} from './econ.js';

// acumulador de parcelas: soma os valores e conta quantas vezes cada chave apareceu
const soma = () => {
  const m = new Map();
  return {
    add(k, v, c = 1) {
      if (!v) return;
      const e = m.get(k) || [k, 0, 0];
      e[1] += v;
      e[2] += c;
      m.set(k, e);
    },
    out() {
      let t = 0;
      const rows = [...m.values()].map(([k, v, c]) => ((t += v), [k, +v.toFixed(6), c]));
      return {t: +t.toFixed(6), l: rows};
    },
  };
};
// o que cada problema do setor tira de uma produção v (mesmos fatores de prodMul); devolve o que sobra
function perdas(r, v, s) {
  if (r.rebel) {
    s.add('reb', -v);
    return 0;
  }
  for (const [k, f] of [
    ['cerco', r.cerco ? SIEGE.mul : 1],
    ['occ', r.occ > 0 ? OCC.mul + (1 - OCC.mul) * (1 - r.occ / OCC.t) : 1],
    ['enc', r.enc ? ENC.mul : 1],
    ['dam', 1 - DAMG.mul * (r.dam || 0)],
  ]) {
    s.add(k, v * (f - 1));
    v *= f;
  }
  return v;
}

export const motivoMethods = {
  // ouro por segundo de uma lista de setores do mesmo país
  motOuro(secs) {
    const s = soma(),
      mul = secs.length ? this.incMul()[secs[0].nat] : 1;
    let tot = 0;
    for (const r of secs) {
      const a = 0.28 * sizeF(r),
        b = r.port ? 0.9 : 0,
        c = r.cap ? CAP_GOLD : 0,
        te = TER[r.ter].eco;
      s.add('tam', a);
      s.add('port', b);
      s.add('cap', c);
      s.add('ter', (a + b + c) * (te - 1));
      let v = perdas(r, (a + b + c) * te, s);
      const ev = this.evMul(r, 'gold');
      s.add('ev', v * (ev - 1));
      v *= ev;
      tot += v;
      s.add('oil', this.evOil(r) * this.prodMul(r));
    }
    if (tot) s.add('pact', tot * (mul - 1), Math.round((mul - 1) * 100));
    return s.out();
  },
  // tropas por segundo que nascem sozinhas num setor; lim = limite natural
  motTropas(r) {
    const s = soma(),
      lim = this.capOf(r),
      cheio = r.armies >= lim;
    if (!cheio) {
      let v = r.pf / 6;
      s.add('pop', v);
      if (r.rail) {
        s.add('rail', v * 0.5);
        v *= 1.5;
      }
      if (r.cap) {
        s.add('cap', v * 0.5);
        v *= 1.5;
      }
      v = perdas(r, v, s);
      s.add('ev', v * (this.evMul(r, 'army') - 1));
    }
    if (r.cerco && r.armies > SIEGE.min) s.add('sede', -r.armies * SIEGE.drain);
    const n = this.nations[r.nat];
    if (this.settings.eco && n.starve && r.armies > ECO.food.floor) s.add('fome', -r.armies * ECO.food.att * (r.rail || r.port || r.air ? 0.5 : 1));
    return {...s.out(), lim, cheio: cheio ? 1 : 0};
  },
  // país: soma dos setores, juntando o crescimento numa parcela só
  motTropasPais(n) {
    const s = soma();
    let cheios = 0;
    for (const r of n.secs) {
      const m = this.motTropas(r);
      if (m.cheio) cheios++;
      let g = 0;
      for (const [k, v] of m.l)
        if (k === 'sede' || k === 'fome') s.add(k, v);
        else g += v;
      s.add('nasce', g);
    }
    return {...s.out(), cheios, secs: n.secs.length};
  },
  // recursos do país (por segundo de jogo), com a mesma conta de ecoStep
  motRec(n) {
    const S = {food: soma(), iron: soma(), coal: soma(), oil: soma(), wood: soma()},
      sea = this.popSea,
      ev = this.popEv;
    for (const k of ['iron', 'coal', 'oil']) S[k].add('base', ECO.base[k]);
    for (const r of n.secs) {
      const perto = this.isRiver(r) || this.isLake(r) ? 1.1 : 1,
        fk = foodK(climOf(r), sea) * perto,
        w = this.wxOf(r),
        oc = this.ecoOcc(r) ? 0.5 : 1;
      let k = w ? (w.k === 'seca' ? 0.35 : 0.6) : 1;
      if (ev && this.evHas(ev, r)) k *= ev.k === 'drought' ? 0.4 : ev.k === 'winter' ? 0.6 : 1;
      if (!r.rebel) {
        const a = ECO.food.prod * r.pf * fk,
          b = r.farm ? ECO.food.farm * (0.6 + 0.4 * r.pf) * fk : 0;
        S.food.add('colh', a);
        S.food.add('farm', b);
        S.food.add('clima', (a + b) * (k - 1));
        S.food.add('occ', (a + b) * k * (oc - 1));
        S.wood.add(r.ter === 1 ? 'flor' : 'resto', (r.ter === 1 ? ECO.wood.forest : ECO.wood.base) * r.pf);
        const d = r.mine ? depOf(r) : null,
          mina = (rec, key, v) => {
            S[rec].add(key, v);
            S[rec].add('occ', v * (oc - 1));
          };
        if (r.mfe) mina('iron', 'mfe', ECO.mineRate * d.iron);
        if (r.mca) mina('coal', 'mca', ECO.mineRate * d.coal);
        if (r.poc) mina('oil', 'poc', ECO.mineRate * d.oil);
        if (r.ser) mina('wood', 'ser', ECO.wood.mill * Math.max(0.5, r.pf));
        if (this.evOil(r) > 0) mina('oil', 'jorro', ECO.oilEv);
      }
      const c = r.armies * ECO.food.cons;
      S.food.add('cons', -c);
      S.food.add('longe', -c * (this.ecoSupply(r) - 1));
    }
    const o = {};
    for (const k in S) o[k] = {...S[k].out(), have: Math.floor(n[k]), max: k === 'food' ? ECO.food.cap * Math.max(1, n.secs.length) : ECO.cap[k]};
    return o;
  },
  // resposta ao navegador: id >= 0 = um setor do próprio país; -1 = o país inteiro
  motivos(nat, id) {
    const n = this.nations[nat];
    if (!n || !n.alive || n.neutral) return null;
    const e = this.evOn(),
      base = {t: 'mot', r: id, ev: e ? e.k : ''};
    if (id < 0) return {...base, g: this.motOuro(n.secs), a: this.motTropasPais(n), ...(this.settings.eco ? {e: this.motRec(n)} : {})};
    const r = this.regions[id];
    if (!r || r.nat !== nat) return null;
    return {...base, g: this.motOuro([r]), a: this.motTropas(r), occ: Math.ceil(r.occ || 0)};
  },
};
