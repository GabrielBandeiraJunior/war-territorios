// O que os bots fazem além de lutar e construir: as mesmas ações de diplomacia e gestão que um jogador tem, iguais em qualquer agressividade.
import {wdx} from '../public/world.js';
import {AIR, TRADE_RES, TRADE_RES_VAL} from './game.js';

const ASK_GAP = 60; // s de relógio entre propostas de bots ao mesmo jogador (somando todos os bots)
const pickOne = (l) => l[(Math.random() * l.length) | 0];

export const botMethods = {
  // pode incomodar este jogador com mais uma proposta? (bots: sempre)
  askOk(T) {
    if (!T.human) return true;
    if (this.gt - (T.lastProp || -99) < this.rt(ASK_GAP)) return false;
    T.lastProp = this.gt;
    return true;
  },
  // países vizinhos por terra
  botNear(n) {
    const o = new Set();
    for (const a of n.secs)
      for (const i of a.adj) {
        const t = this.nations[this.regions[i].nat];
        if (t.id !== n.id && t.alive && !t.neutral) o.add(t);
      }
    return [...o];
  },
  // uma ação por decisão, em ordem de urgência; devolve true se fez algo
  aiGestao(n) {
    if (this.settings.botsOnly) return false;
    const foes = this.foes(n.id);
    return (
      this.botRecua(n) || this.botIntegra(n) || (foes.length > 0 && (this.botAjuda(n) || this.botEmbargo(n, foes) || this.botEspia(n, foes))) || this.botTroca(n) || this.botNap(n)
    );
  },
  // batalha perdida: traz de volta o que sobrou
  botRecua(n) {
    const b = this.battles.find((x) => x.nat === n.id && x.n >= 4 && this.regions[x.to].nat !== n.id && x.n < this.regions[x.to].armies * 0.35);
    return !!b && Math.random() < 0.6 && this.retreat(n.id, b.to);
  },
  // setor ocupado que já dá para integrar
  botIntegra(n) {
    if (!this.settings.eco || Math.random() > 0.35 || n.gold < 200) return false;
    const r = n.secs.find((x) => x.occ > 0 && !x.rebel && !this.ecoIntegWhy(n, x));
    return !!r && this.ecoIntegrate(n.id, r, true);
  },
  // sob ataque: pede tropas a um aliado
  botAjuda(n) {
    if (!n.allies.size || (this.aidCd.get(n.id) || 0) > this.gt || Math.random() > 0.4) return false;
    if (!this.battles.some((b) => b.nat !== n.id && this.regions[b.to].nat === n.id)) return false;
    const T = this.nations[pickOne([...n.allies])];
    if (!T || !T.alive || !this.askOk(T)) return false;
    this.dip('aid', n.id, T.id);
    return true;
  },
  botEmbargo(n, foes) {
    if (n.gold < 300 || Math.random() > 0.05) return false;
    const T = foes.map((i) => this.nations[i]).sort((a, b) => b.cells - a.cells)[0];
    if (!T || !T.alive || this.embargoed(n.id, T.id)) return false;
    this.embargo(n.id, T.id);
    return true;
  },
  botEspia(n, foes) {
    if (Math.random() > 0.05 || n.gold < this.wcost(n, AIR.cost.s) + 150) return false;
    const a = n.secs.find((x) => x.air && !x.rebel && (x.acd || 0) <= this.gt);
    if (!a) return false;
    const c = this.regions.filter((r) => foes.includes(r.nat) && Math.hypot(wdx(a.cx, r.cx), a.cy - r.cy) <= AIR.R);
    return c.length > 0 && this.launchAir(n.id, pickOne(c).id, 's');
  },
  // compra o recurso que falta com ouro, ou vende o que sobra quando falta ouro
  botTroca(n) {
    if (!this.settings.eco || this.gt < 120 || Math.random() > 0.12) return false;
    const parc = (ok) =>
        this.nations.filter((t) => t && t.id !== n.id && t.alive && !t.neutral && (t.human || t.ai) && !this.atWar(n.id, t.id) && !this.embargoed(n.id, t.id) && ok(t)),
      falta = TRADE_RES.filter((k) => (n[k] || 0) < 25)[0],
      Q = 40;
    let give, get, T;
    if (falta && n.gold > 200) {
      T = pickOne(parc((t) => (t[falta] || 0) > Q * 4));
      give = {g: Math.ceil(Q * TRADE_RES_VAL[falta] * 1.2), r: [], x: {}};
      get = {g: 0, r: [], x: {[falta]: Q}};
    } else if (n.gold < 80) {
      const sobra = TRADE_RES.filter((k) => (n[k] || 0) > 200).sort((a, b) => n[b] * TRADE_RES_VAL[b] - n[a] * TRADE_RES_VAL[a])[0];
      if (!sobra) return false;
      const g = Math.floor((Q * TRADE_RES_VAL[sobra]) / 1.2);
      T = pickOne(parc((t) => t.gold > g * 3));
      give = {g: 0, r: [], x: {[sobra]: Q}};
      get = {g, r: [], x: {}};
    }
    if (!T || !this.askOk(T)) return false;
    this.proposeTrade(n.id, T.id, give, get);
    return true;
  },
  // vizinho mais forte, sem guerra: tenta garantir a fronteira (um tratado por vez)
  botNap(n) {
    if (Math.random() > 0.03) return false;
    for (const k of this.naps) if (Math.floor(k / 1000) === n.id || k % 1000 === n.id) return false;
    const T = pickOne(
      this.botNear(n).filter(
        (t) => t.cells > n.cells * 1.3 && !this.friendly(n.id, t.id) && !this.atWar(n.id, t.id) && (this.propCd.get('nap:' + n.id + '>' + t.id) || 0) <= this.gt,
      ),
    );
    if (!T || !this.askOk(T)) return false;
    this.dip('nap', n.id, T.id);
    return true;
  },
};
