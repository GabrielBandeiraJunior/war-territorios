// Tanques e artilharia. Ficam no setor (r.tk, r.art) e viajam junto das tropas (marcha.tk, batalha.tk...). Os métodos entram na classe Game.
import {LAND_UNITS as U, landName} from '../public/landdata.js';
import {wdx} from '../public/world.js';

export const landMethods = {
  // tira de um setor a parte dos tanques e canhões que acompanha n soldados de um total de base
  // esc: {tk, art} = quantidade que o jogador escolheu levar (0 = fica tudo); sem escolha, vai a parte proporcional
  landTake(a, n, base, air, esc) {
    if (air) return {}; // tanque e canhão não vão de avião
    const o = this.landQty(a, n, base, esc);
    for (const k in o) a[k] -= o[k];
    return o;
  },
  // quantos iriam junto, sem tirar do setor
  landQty(a, n, base, esc) {
    const o = {},
      f = Math.min(1, n / Math.max(1, base));
    for (const k of ['tk', 'art']) {
      const q = Number.isInteger(esc?.[k]) ? Math.min(esc[k], a[k] || 0) : Math.round((a[k] || 0) * f);
      if (q > 0) o[k] = q;
    }
    return o;
  },
  // avisa o jogador que o equipamento pesado não voa
  landNoAir(a, o, porTerra) {
    if (!this.nations[a.nat].human) return;
    const nm = Object.keys(o)
      .map((k) => landName(k, this.settings.sc).toLowerCase())
      .join(' e ');
    this.emit([a.nat], {
      t: 'lg',
      b: 'rota',
      x:
        '✈️ Avião não leva ' +
        nm +
        (porTerra ? ': o grupo foi por terra. Para as tropas voarem, deixe o equipamento no setor' : ': o equipamento ficou em ' + (a.name || 'setor ' + a.idx)),
    });
  },
  landGive(to, o) {
    for (const k of ['tk', 'art']) if (o[k] > 0) to[k] = (to[k] || 0) + o[k];
  },
  landSpeed(o) {
    return o.art ? U.slow : o.tk ? U.fast : 1;
  },
  // 0..1: quanto os tanques desta batalha ajudam o ataque
  landEdge(b, r) {
    const n = this.nations[b.nat];
    if (!b.tk || n.dry || b.n < 1) return 0;
    return Math.min(1, (b.tk * U.cover) / b.n) * U.ter[r.ter] * (this.fortUp(r) ? 0.5 : 1);
  },
  fortUp(r) {
    return !!r.fort && !((r.supr || 0) > this.gt);
  },
  // tanques e canhões se perdem na mesma proporção dos soldados
  landLosses(b, dead) {
    if (!(dead > 0)) return;
    for (const k of ['tk', 'art']) if (b[k]) b[k] -= Math.min(b[k], Math.floor((b[k] * dead) / (b.n + dead) + this.rnd()));
  },
  landWhy(r, k) {
    const n = this.nations[r.nat];
    if (!n || !n.alive || n.neutral) return 'setor sem dono';
    if (r.rebel) return 'setor em revolta';
    if ((r[k] || 0) >= U.max) return 'limite de ' + U.max + ' por setor';
    if (n.gold < this.wcost(n, U[k].gold)) return 'ouro insuficiente';
    if (this.settings.eco && n.iron < U[k].iron) return 'ferro insuficiente';
    return null;
  },
  buyUnit(nat, rid, k) {
    const r = Number.isInteger(rid) ? this.regions[rid] : null;
    if (!r || r.nat !== nat || (k !== 'tk' && k !== 'art') || this.landWhy(r, k)) return false;
    const n = this.nations[nat];
    n.gold -= this.wcost(n, U[k].gold);
    if (this.settings.eco) n.iron -= U[k].iron;
    r[k] = (r[k] || 0) + 1;
    return true;
  },
  // o setor vizinho do alvo com mais canhões prontos
  landBattery(nat, to) {
    let best = null;
    for (const i of to.adj) {
      const a = this.regions[i];
      if (a.nat !== nat || a.rebel || !a.art || (a.gcd || 0) > this.gt) continue;
      if (!best || a.art > best.art) best = a;
    }
    return best;
  },
  bombard(nat, toId) {
    const to = Number.isInteger(toId) ? this.regions[toId] : null,
      n = this.nations[nat];
    if (!to || !n || !n.alive || to.nat === nat || this.friendly(nat, to.nat)) return false;
    const a = this.landBattery(nat, to);
    if (!a) return false;
    if (this.peace(to.nat, nat)) return (this.denyAttack(nat, to.nat), false);
    let guns = a.art;
    if (this.settings.eco) {
      guns = Math.min(guns, Math.floor(n.iron / U.ammo));
      if (guns < 1) {
        this.emit([nat], {t: 'lg', b: 1, x: '💥 Sem ferro para a munição da ' + landName('art').toLowerCase()});
        return false;
      }
      n.iron -= guns * U.ammo;
    }
    const def = to.nat,
      antes = to.armies,
      loss = Math.max(0, Math.min(Math.floor(to.armies - 1), Math.round(guns * Math.max(U.min, to.armies * U.kill))));
    this.breakPact(nat, def);
    a.gcd = this.gt + U.cd;
    to.armies -= loss;
    if (to.fort) to.supr = this.gt + U.supr;
    if (!this.nations[def].neutral && this.atWar(nat, def)) this.fightAt.set(this.allyKey(nat, def), this.gt);
    this.btlAto('artilharia', nat, def, to, 'acertou', {'tropas defensor': antes, 'perdas defensor': antes - to.armies, 'sobrou defensor': to.armies});
    this.emit([nat, def], {
      t: 'lg',
      x: '💥 Artilharia de ' + n.name + ' matou ' + loss + ' tropas de ' + this.nations[def].name + (to.fort ? ' e calou a fortaleza' : ''),
    });
    this.emit([nat, def], {t: 'arty', f: a.id, to: to.id, nat, mortos: loss});
    return true;
  },
  // manutenção (economia avançada): tanques gastam petróleo (1803: a cavalaria come); sem estoque, param de ajudar
  landUpkeep(dt) {
    if (!this.settings.eco) return;
    const cav = this.settings.sc === 'nap',
      tot = new Map(),
      add = (nat, q) => q && tot.set(nat, (tot.get(nat) || 0) + q);
    for (const r of this.regions) add(r.nat, r.tk);
    for (const m of this.marches) add(m.nat, m.tk);
    for (const b of this.battles) add(b.nat, b.tk);
    for (const n of this.nations) {
      if (!n) continue;
      const q = tot.get(n.id) || 0,
        k = cav ? 'food' : 'oil',
        dry = q > 0 && !(n[k] > 0);
      if (q) n[k] = Math.max(0, n[k] - q * (cav ? U.feed : U.oil) * dt);
      // a produção pinga no estoque e ele zera de novo a cada passo: só avisa se ficou um minuto sem faltar
      const avisa = dry && !(this.gt - n.dryGt < 60);
      if (dry) n.dryGt = this.gt;
      if (avisa && n.human) this.emit([n.id], {t: 'lg', b: 1, x: cav ? '🐎 Sem comida: a cavalaria parou de ajudar' : '🛢 Sem petróleo: os tanques pararam de ajudar'});
      n.dry = dry;
    }
  },
  // [id, tanques, canhões, recarga que falta] dos setores com alguma unidade (v: névoa)
  landRows(v) {
    const out = [];
    for (const r of this.regions) if ((r.tk || r.art) && (!v || v[r.id])) out.push([r.id, r.tk || 0, r.art || 0, Math.max(0, Math.ceil((r.gcd || 0) - this.gt))]);
    return out;
  },
  // bots: compram para a fronteira mais forte e atiram antes de atacar
  aiLand(n) {
    const R = this.regions,
      front = n.secs.filter((s) => !s.rebel && s.adj.some((i) => R[i].nat !== n.id && !this.friendly(R[i].nat, n.id)));
    for (const a of front) {
      if (!a.art || (a.gcd || 0) > this.gt) continue;
      const alvo = a.adj.map((i) => R[i]).find((d) => d.nat !== n.id && d.armies >= 12 && this.atWar(n.id, d.nat));
      if (alvo && this.bombard(n.id, alvo.id)) return true;
    }
    if (n.gold < 300 || this.rnd() > 0.15) return false;
    const s = front.sort((x, y) => y.armies - x.armies || wdx(x.cx, y.cx))[0];
    if (!s || s.armies < 25) return false;
    return this.buyUnit(n.id, s.id, (s.tk || 0) <= (s.art || 0) * 2 ? 'tk' : 'art');
  },
};
