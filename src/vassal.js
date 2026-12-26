// Vassalagem: o vassalo paga tributo, segue as guerras e a paz do suserano e não faz diplomacia própria.
// Misturado na classe Game (game.js).
export const VAS = {
  pct: 20, // tributo: % do ouro e dos recursos que entrarem, sem prazo
  offer: 0.5, // para se oferecer: ter menos desta fração dos territórios do suserano
  rebel: 0.5, // para se rebelar: ter esta fração das tropas do suserano
  min: 300, // e ser vassalo há pelo menos 5 min de jogo
  forever: 1e12,
};

export const vassalMethods = {
  lordOf(id) {
    return this.nations[id].lord || id;
  },
  vassals(id) {
    const o = [];
    for (const n of this.nations) if (n && n.alive && n.lord === id) o.push(n.id);
    return o;
  },
  // o suserano e os vassalos dele (ou só o próprio país)
  group(id) {
    const root = this.lordOf(id);
    return [root, ...this.vassals(root)];
  },
  // parte do mundo que conta para a meta: a própria mais a dos vassalos
  ownShare(id) {
    return this.vassals(id).reduce((s, v) => s + this.nations[v].share, this.nations[id].share);
  },
  armyOf(id) {
    return this.nations[id].secs.reduce((s, r) => s + r.armies, 0);
  },
  vassalList() {
    return this.nations.filter((n) => n && n.alive && n.lord).map((n) => [n.id, n.lord]);
  },
  // passagem livre pelo território: aliados, ou suserano e vassalos do mesmo grupo
  passa(a, b) {
    return this.allied(a, b) || this.lordOf(a) === this.lordOf(b);
  },
  // liberta sem guerra: começa um tratado de paz, para o suserano (ou o vassalo) não atacar no mesmo instante
  libertar(v, why) {
    const lord = this.nations[v].lord;
    if (!this.freeVassal(v, why)) return false;
    this.truce(v, lord);
    return true;
  },
  // vassalo que passou o suserano em território fica livre
  vassalCheck() {
    for (const [v, l] of this.vassalList())
      if (this.nations[v].cells > this.nations[l].cells) this.libertar(v, '⛓ ' + this.nations[v].name + ' ficou maior que ' + this.nations[l].name + ' e deixou de ser vassalo');
  },
  // guerra entre os dois grupos
  startWar(a, b) {
    for (const x of this.group(a))
      for (const y of this.group(b)) {
        const k = this.allyKey(x, y);
        if (this.wars.has(k)) continue;
        this.wars.add(k);
        this.fightAt.set(k, this.gt);
        this.breakPact(x, y);
        this.emit(null, {t: 'wr', a: x, b: y, v: 1});
      }
  },
  oneEndWar(a, b) {
    this.fightAt.delete(this.allyKey(a, b));
    if (this.wars.delete(this.allyKey(a, b))) this.emit(null, {t: 'wr', a, b, v: 0});
  },
  // propostas pendentes de um país (ou com ele) deixam de valer
  clearAsks(id) {
    for (const [k, p] of this.peaces) if (p.from === id || p.to === id) this.peaces.delete(k);
    for (const m of [this.pend, this.propCd])
      for (const k of [...m.keys()]) {
        const p = /(\d+)>(\d+)$/.exec(k);
        if (p && (+p[1] === id || +p[2] === id)) m.delete(k);
      }
  },
  freeVassal(v, why) {
    const V = this.nations[v],
      lord = V && V.lord;
    if (!lord) return false;
    V.lord = 0;
    this.tribs = this.tribs.filter((t) => !(t.v && t.from === v));
    this.emit(null, {t: 'vs', a: v, b: 0});
    if (why !== '') this.emit(null, {t: 'lg', x: why || '⛓ ' + V.name + ' deixou de ser vassalo de ' + this.nations[lord].name});
    return true;
  },
  // o país sai de qualquer vínculo (eliminado, ou assumido por um jogador que acabou de entrar)
  freeAll(id) {
    this.freeVassal(id);
    for (const v of this.vassals(id)) this.freeVassal(v);
  },
  vassalize(v, lord) {
    const V = this.nations[v],
      L = this.nations[lord];
    if (v === lord || !V.alive || !L.alive || V.neutral || L.neutral || L.lord || V.lord === lord) return false;
    this.freeAll(v); // não há vassalo de vassalo
    for (const a of [...V.allies]) this.breakAlly(v, a, true);
    for (const k of [...this.truces.keys()]) {
      const a = Math.floor(k / 1000),
        b = k % 1000;
      if (a !== v && b !== v) continue;
      this.truces.delete(k);
      this.naps.delete(k);
      this.emit(null, {t: 'tc', a, b, v: 0});
    }
    const ex = this.foes(v);
    for (const f of ex) this.oneEndWar(v, f);
    for (const x of this.group(lord)) {
      this.oneEndWar(v, x);
      this.stopFights(v, x);
    }
    const foes = this.foes(lord);
    for (const f of ex) if (!foes.includes(f)) this.stopFights(v, f);
    this.clearAsks(v);
    V.lord = lord;
    V.vasT = +this.gt.toFixed(1);
    this.tribs = this.tribs.filter((t) => !((t.from === v && t.to === lord) || (t.from === lord && t.to === v)));
    this.tribs.push({from: v, to: lord, pct: VAS.pct, e: VAS.forever, v: 1});
    for (const f of foes) {
      this.wars.add(this.allyKey(v, f));
      this.fightAt.set(this.allyKey(v, f), this.gt);
      this.emit(null, {t: 'wr', a: v, b: f, v: 1});
    }
    this.emit(null, {t: 'vs', a: v, b: lord});
    this.emit(null, {t: 'lg', x: '⛓ ' + V.name + ' agora é vassalo de ' + L.name});
    return true;
  },
  // por que `v` não pode se oferecer como vassalo de `lord` ('' = pode)
  offerWhy(v, lord) {
    const V = this.nations[v],
      L = this.nations[lord];
    if (!this.settings.warRule) return 'Vassalagem só existe com a regra de guerra ligada';
    if (V.lord) return 'Você já é vassalo de ' + this.nations[V.lord].name;
    if (L.lord) return L.name + ' é vassalo de outro país';
    if (this.atWar(v, lord)) return 'Em guerra, ofereça a vassalagem pelo tratado de paz';
    if (this.foes(v).some((f) => this.nations[f].alive)) return 'Em guerra não dá para se oferecer como vassalo: faça a paz antes';
    if (V.cells >= L.cells * VAS.offer) return 'Só um país com menos da metade do território de ' + L.name + ' pode se oferecer';
    return '';
  },
  // por que o vassalo ainda não pode se rebelar ('' = pode)
  rebelWhy(v) {
    const V = this.nations[v];
    if (!V.lord) return 'Você não é vassalo';
    const wait = VAS.min - (this.gt - (V.vasT || 0));
    if (wait > 0) return 'Só dá para se rebelar daqui a ' + this.tx(wait);
    if (this.armyOf(v) < this.armyOf(V.lord) * VAS.rebel) return 'Para se rebelar é preciso ter pelo menos metade das tropas de ' + this.nations[V.lord].name;
    return '';
  },
  rebel(v) {
    const why = this.rebelWhy(v),
      V = this.nations[v];
    if (why) {
      if (V.human) this.emit([v], {t: 'lg', d: 1, x: '⛓ ' + why});
      return false;
    }
    const lord = V.lord;
    this.freeVassal(v, '🔥 ' + V.name + ' se rebelou contra ' + this.nations[lord].name);
    this.startWar(v, lord);
    return true;
  },
};
