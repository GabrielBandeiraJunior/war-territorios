// Partida salva: o que está "em andamento" e não entra no estado básico de dump()/load() (game.js), e a volta de quem ficou de fora.
// Os métodos entram na classe Game. Campo novo que muda durante a partida precisa entrar aqui ou em dump(), senão se perde ao continuar.
const NAT = ['warT', 'mq', 'bq', 'pers', 'aiT', 'ctGoal', 'apo', 'apoT'], // memória de cada país: recargas, personalidade e objetivo do bot
  GERAL = ['champ', 'champTh', 'champTh2', 'leadId', 'leadBonus', 'leadT', 'nearId', 'nearT', 'cercoT', 'ctT', 'wxT'];
export const partidaMethods = {
  extraDump() {
    const o = {
      ms: this.missiles.map((m) => ({...m})),
      pz: [...this.peaces],
      pd: [...this.pend],
      ul: [...this.ults],
      tr: [...this.trades],
      ps: [...this.passes],
      fa: [...this.fant],
      sp: (this.spy || []).filter((s) => s.exp > this.gt),
      sg: this.regions.filter((r) => r.sg).map((r) => [r.id, {...r.sg}]), // cerco em curso
      cd: this.regions.filter((r) => (r.cd || 0) > this.gt || (r.acd || 0) > this.gt).map((r) => [r.id, r.cd || 0, r.acd || 0]), // silos e aeroportos recarregando
      n: this.nations.map((n) => (n ? NAT.map((k) => n[k] ?? null) : 0)),
      fi: this.fila.map((f) => [...f]), // envios em grupo que ainda não saíram
      g: {},
      lu: this.regions.filter((r) => r.tk || r.art).map((r) => [r.id, r.tk || 0, r.art || 0, r.gcd || 0, r.supr || 0]), // tanques e artilharia
      du: this.regions.filter((r) => r.dur).map((r) => [r.id, {...r.dur}]), // construções avariadas
    };
    for (const k of GERAL) if (this[k] !== undefined) o.g[k] = this[k];
    return o;
  },
  extraLoad(d) {
    this.missiles = [];
    this.spy = [];
    this.fant = new Map((d && d.fa) || []);
    this.fila = (d && d.fi) || [];
    if (!d) return; // salvo de antes deste campo
    this.missiles = d.ms || [];
    for (const r of this.regions) r.tk = r.art = r.gcd = r.supr = 0;
    for (const [id, tk, art, gcd, supr] of d.lu || []) if (this.regions[id]) Object.assign(this.regions[id], {tk, art, gcd, supr});
    for (const r of this.regions) r.dur = null;
    for (const [id, dur] of d.du || []) if (this.regions[id]) this.regions[id].dur = {...dur};
    this.peaces = new Map(d.pz || []);
    this.pend = new Map(d.pd || []);
    this.ults = new Map(d.ul || []);
    this.trades = new Map(d.tr || []);
    this.passes = new Map(d.ps || []);
    this.spy = d.sp || [];
    for (const [id, sg] of d.sg || []) if (this.regions[id]) this.regions[id].sg = sg;
    for (const [id, cd, acd] of d.cd || [])
      if (this.regions[id]) {
        this.regions[id].cd = cd;
        this.regions[id].acd = acd;
      }
    this.nations.forEach((n, i) => {
      const v = n && d.n && d.n[i];
      if (v) NAT.forEach((k, j) => (n[k] = v[j] ?? undefined));
    });
    Object.assign(this, d.g || {});
  },
  // quem reconecta recebe de novo as propostas que ainda esperam resposta dele
  reenviar(id, manda) {
    for (const o of this.peaces.values())
      if (o.to === id && o.exp > this.gt) manda({t: 'pz', id: o.id, from: o.from, get: o.get, give: o.give, dur: o.dur, tmin: o.tmin, counter: 0});
    for (const [v, o] of this.fant) if (o.by === id && o.exp > this.gt) manda(this.fantMsg(v, o));
    for (const o of this.trades.values()) if (o.to === id && o.exp > this.gt) manda({t: 'tr', id: o.id, from: o.from, give: o.give, get: o.get});
    for (const [k, e] of this.pend) {
      const m = /^(?:(\w+):)?(\d+)>(\d+)$/.exec(k);
      if (!m || +m[3] !== id || e <= this.gt) continue;
      if (m[1] === 'ult') manda(this.ultMsg(this.ults.get(m[2] + '>' + m[3]) || this.ultClean(+m[2], id), e));
      else manda(m[1] ? {t: 'dprop', k: m[1], from: +m[2]} : {t: 'prop', from: +m[2]});
    }
  },
};
