// Paz com exigências: setores, ouro, recursos, tributo e duração. Misturado na classe Game (game.js).
import {TRADE_RES, TRADE_RES_VAL, OCC} from './game.js';

export const PEACE = {
  ttl: 90, // prazo para o jogador responder
  cd: 60, // depois de uma recusa, espera para mandar novas exigências
  botCd: 180, // intervalo mínimo entre exigências de um bot ao mesmo jogador
  durs: [10, 20, 30], // min sem guerra
  pcts: [10, 20, 30], // tributo: % do ouro e dos recursos que entrarem
  tmins: [5, 10], // min de tributo
};
const keys = () => ['gold', ...TRADE_RES]; // função: game.js e peace.js se importam um ao outro

export const peaceMethods = {
  // metade dos setores (arredondada para baixo); quem vira vassalo pode ceder todos menos um. Ninguém é eliminado por um tratado
  peaceMax(nat, vassalo) {
    const n = this.nations[nat].secs.length;
    return vassalo ? Math.max(0, n - 1) : Math.floor(n / 2);
  },
  peaceClean(from, to, m) {
    const side = (s, who) => {
      const c = this.cleanSide({g: s && s.g, x: s && s.x, r: s && s.r}, 2000),
        n = this.nations[who];
      // nunca mais do que o dono tem em estoque
      c.g = Math.min(c.g, Math.max(0, Math.floor(n.gold)));
      for (const k of Object.keys(c.x)) {
        c.x[k] = Math.min(c.x[k], Math.max(0, Math.floor(n[k] || 0)));
        if (!c.x[k]) delete c.x[k];
      }
      c.pct = PEACE.pcts.includes(s && s.pct) ? s.pct : 0;
      c.v = s && s.v ? 1 : 0; // get.v: o outro vira meu vassalo; give.v: eu viro vassalo dele
      return c;
    };
    // get: o que quem propõe exige (sai do outro); give: o que oferece
    const o = {
      from,
      to,
      get: side(m && m.get, to),
      give: side(m && m.give, from),
      dur: PEACE.durs.includes(m && m.dur) ? m.dur : PEACE.durs[0],
      tmin: PEACE.tmins.includes(m && m.tmin) ? m.tmin : PEACE.tmins[0],
    };
    if (o.get.v) o.give.v = o.get.pct = 0; // a vassalagem já traz o tributo
    if (o.give.v) o.give.pct = 0;
    if (o.get.pct && o.give.pct) o.give.pct = 0;
    return o;
  },
  peaceError(o) {
    const F = this.nations[o.from],
      T = this.nations[o.to];
    if (!F || !T || o.from === o.to || !F.alive || !T.alive || T.neutral) return 'nação inválida';
    if (!this.atWar(o.from, o.to)) return 'exigências só durante uma guerra';
    if (F.lord || T.lord) return 'vassalos não negociam: trate com o suserano';
    if (o.give.v && F.cells >= T.cells) return 'só dá para virar vassalo de um país maior que o seu';
    for (const [sd, who, vas] of [
      [o.give, o.from, o.give.v],
      [o.get, o.to, o.get.v],
    ]) {
      if (sd.r.some((id) => this.regions[id].nat !== who)) return 'um dos setores já mudou de dono';
      const max = this.peaceMax(who, vas);
      if (sd.r.length > max)
        return (
          (vas ? 'o vassalo precisa ficar com um setor: no máximo ' + max + ' de ' : 'no máximo metade dos setores de ') + this.nations[who].name + (vas ? '' : ' (' + max + ')')
        );
    }
    const has = (s) => s.r.length || s.g || s.pct || s.v || Object.keys(s.x).length;
    if (!has(o.get) && !has(o.give)) return 'escolha ao menos uma exigência ou oferta';
    return null;
  },
  peaceValue(side, payer, tmin) {
    let v = side.g;
    for (const k of TRADE_RES) v += (side.x[k] || 0) * TRADE_RES_VAL[k];
    for (const id of side.r) v += this.regValue(this.regions[id]);
    v += (side.pct / 100) * tmin * 40 * this.nations[payer].secs.length;
    if (side.v) v += 0.6 * this.nations[payer].secs.reduce((s, r) => s + this.regValue(r), 0);
    return v;
  },
  // vantagem de `a` sobre `b` na guerra (-0,1 a 0,6): força militar e terras natais tomadas
  peaceEdge(a, b) {
    const pow = (id) => this.nations[id].secs.reduce((s, r) => s + r.armies, 0) + this.nations[id].gold / 3;
    let dom = 0;
    for (const r of this.regions) {
      if (r.home === b && r.nat === a) dom++;
      else if (r.home === a && r.nat === b) dom--;
    }
    const e = (pow(a) / Math.max(1, pow(b)) - 1) * 0.25 + (dom / Math.max(1, this.nations[b].secs.length)) * 0.8;
    return Math.max(-0.1, Math.min(0.6, e));
  },
  // chance de o bot `o.to` aceitar
  peaceChance(o) {
    const T = this.nations[o.to],
      worth = T.secs.reduce((s, r) => s + this.regValue(r), 0) + T.gold,
      net = this.peaceValue(o.get, o.to, o.tmin) - this.peaceValue(o.give, o.from, o.tmin),
      will = worth * this.peaceEdge(o.from, o.to);
    return Math.max(0.02, Math.min(0.95, 0.5 + (will - net) / Math.max(1, worth * 0.25)));
  },
  // prévia para a janela: chance (só contra bot) e quanto o outro tem para pagar
  peaceQuote(from, to, m) {
    const T = this.nations[to];
    if (!this.nations[from] || !T || !T.alive) return;
    const o = this.peaceClean(from, to, m),
      p = T.human ? -1 : this.peaceChance(o);
    this.emit([from], {
      t: 'pzq',
      to,
      c: p < 0 ? '' : p < 0.3 ? 'baixa' : p < 0.65 ? 'média' : 'alta',
      max: this.peaceMax(to, o.get.v),
      v: o.get.v,
      has: Object.fromEntries(keys().map((k) => [k, Math.max(0, Math.floor(T[k] || 0))])),
    });
  },
  proposePeace(from, to, m) {
    const F = this.nations[from],
      T = this.nations[to];
    if (!F || !T) return;
    const say = (x) => {
      if (F.human) this.emit([from], {t: 'lg', d: 1, x});
    };
    const o = this.peaceClean(from, to, m),
      err = this.peaceError(o);
    if (err) return say('❌ Exigências inválidas: ' + err);
    // contraproposta: responde a uma proposta recebida deste mesmo país (sem espera)
    const counter = this.peaces.get(m && m.cid),
      isCounter = !!counter && counter.from === to && counter.to === from;
    if (isCounter) {
      this.peaces.delete(counter.id);
      this.emit([from], {t: 'pzx', from: to}); // tira a proposta respondida da lista de quem contrapropôs
    } else {
      const cd = (this.propCd.get('peace:' + from + '>' + to) || 0) - this.gt;
      if (cd > 0) return say('⏳ Aguarde ' + this.tx(cd) + ' para mandar novas exigências a ' + T.name);
      if ([...this.peaces.values()].some((p) => p.from === from && p.to === to)) return say('✉ ' + T.name + ' ainda não respondeu');
    }
    if (T.human) {
      o.id = this.tid++;
      o.exp = this.gt + this.rt(PEACE.ttl);
      this.peaces.set(o.id, o);
      this.emit([to], {t: 'pz', id: o.id, from, get: o.get, give: o.give, dur: o.dur, tmin: o.tmin, counter: isCounter ? 1 : 0});
      say('✉ Exigências de paz enviadas para ' + T.name + '. Aguardando resposta.');
      return;
    }
    if (this.rnd() < this.peaceChance(o)) this.peaceExecute(o);
    else {
      this.propCd.set('peace:' + from + '>' + to, this.gt + PEACE.cd);
      say('❌ ' + T.name + ' recusou as exigências de paz');
    }
  },
  answerPeace(id, to, ok) {
    const o = this.peaces.get(id);
    if (!o || o.to !== to) return;
    this.peaces.delete(id);
    const F = this.nations[o.from],
      T = this.nations[o.to];
    if (!ok || o.exp < this.gt) {
      this.propCd.set('peace:' + o.from + '>' + o.to, this.gt + PEACE.cd);
      if (F && F.human) this.emit([o.from], {t: 'lg', d: 1, x: '❌ ' + T.name + ' recusou as exigências de paz'});
      return;
    }
    // o estoque pode ter caído desde o envio; setores e guerra precisam continuar valendo
    const now = this.peaceClean(o.from, o.to, o),
      err = this.peaceError(now);
    if (err) return void this.emit([o.from, o.to], {t: 'lg', d: 1, x: '❌ Acordo de paz cancelado: ' + err});
    this.peaceExecute(now);
  },
  peaceExecute(o) {
    const F = this.nations[o.from],
      T = this.nations[o.to];
    this.truce(o.from, o.to, false, o.dur * 60); // primeiro a paz: os combates param e as tropas voltam
    // pela troca: o que se oferece sai de quem propôs; o exigido sai do outro
    this.executeTrade({from: o.from, to: o.to, give: o.give, get: o.get}, null, true);
    for (const id of [...o.give.r, ...o.get.r]) {
      const r = this.regions[id];
      r.sg = null;
      r.occ = r.home === r.nat ? 0 : OCC.t; // setor cedido entra como ocupado
      r.integ = r.home === r.nat;
    }
    const pay = (pct, payer, taker) => {
      if (pct) this.tribs.push({from: payer, to: taker, pct, e: +(this.gt + o.tmin * 60).toFixed(1)});
    };
    pay(o.get.pct, o.to, o.from);
    pay(o.give.pct, o.from, o.to);
    // imposto a um país maior (tipo 3): não se solta só por ser maior
    if (o.get.v) this.vassalize(o.to, o.from, this.nations[o.to].cells > this.nations[o.from].cells ? 3 : 0);
    else if (o.give.v) this.vassalize(o.from, o.to);
    const desc = (s) =>
      [
        s.v ? 'vassalagem' : '',
        s.r.length ? s.r.length + ' setor(es)' : '',
        s.g ? s.g + ' de ouro' : '',
        Object.keys(s.x).length ? 'recursos' : '',
        s.pct ? 'tributo de ' + s.pct + '% por ' + this.tx(o.tmin * 60) : '',
      ]
        .filter(Boolean)
        .join(' + ') || 'nada';
    this.emit([o.from, o.to], {t: 'lg', d: 1, x: '📜 Acordo de paz: ' + T.name + ' cede ' + desc(o.get) + '; ' + F.name + ' cede ' + desc(o.give)});
  },
  // tributo: parte do que ENTROU no estoque do pagador durante o passo da economia
  // estoque de cada pagador, guardado pelo próprio tributo: a lista pode encolher no meio do passo (país eliminado por revolta)
  tribSnap() {
    return new Map(this.tribs.map((t) => [t, keys().map((k) => this.nations[t.from][k] || 0)]));
  },
  tribPay(before) {
    const after = this.tribSnap();
    this.tribs.forEach((t) => {
      const b0 = before.get(t),
        a0 = after.get(t);
      if (!b0) return; // tributo criado durante o passo: começa no próximo
      const A = this.nations[t.from],
        B = this.nations[t.to];
      keys().forEach((k, j) => {
        const v = (Math.max(0, a0[j] - b0[j]) * t.pct) / 100;
        if (v) {
          A[k] -= v;
          B[k] = (B[k] || 0) + v;
        }
      });
    });
    this.tribs = this.tribs.filter((t) => {
      if (t.e > this.gt) return true;
      this.emit([t.from, t.to], {t: 'lg', d: 1, x: 'O tributo de ' + this.nations[t.from].name + ' a ' + this.nations[t.to].name + ' terminou'});
      return false;
    });
  },
  peaceExpire() {
    for (const [id, o] of this.peaces)
      if (o.exp < this.gt) {
        this.peaces.delete(id);
        this.propCd.set('peace:' + o.from + '>' + o.to, this.gt + PEACE.cd);
        const F = this.nations[o.from];
        if (F && F.human) this.emit([o.from], {t: 'lg', d: 1, x: '⏳ ' + this.nations[o.to].name + ' não respondeu às exigências de paz'});
      }
  },
  // bot com clara vantagem manda exigências a um jogador
  aiPeace(n, foe) {
    const H = this.nations[foe],
      key = 'peace:' + n.id + '>' + foe;
    if (!H.human || (this.propCd.get(key) || 0) > this.gt || this.rnd() > 0.3) return false;
    if (this.peaceEdge(n.id, foe) < 0.3) return false;
    const R = this.regions,
      border = H.secs.filter((r) => r.adj.some((i) => R[i].nat === n.id)).sort((a, b) => a.armies - b.armies),
      r = border.slice(0, Math.min(2, this.peaceMax(foe))).map((s) => s.id),
      g = Math.floor(H.gold * 0.3);
    const v = this.peaceEdge(n.id, foe) >= 0.45 && H.cells < n.cells * 0.5; // muito mais forte: exige vassalagem
    if ((!r.length && !g && !v) || !this.askOk(H)) return false;
    this.propCd.set(key, this.gt + PEACE.botCd);
    this.proposePeaceBot(n.id, foe, {get: v ? {v: 1, g} : {r, g}});
    return true;
  },
  proposePeaceBot(from, to, m) {
    const o = this.peaceClean(from, to, m);
    if (this.peaceError(o)) return;
    o.id = this.tid++;
    o.exp = this.gt + this.rt(PEACE.ttl);
    this.peaces.set(o.id, o);
    this.emit([to], {t: 'pz', id: o.id, from, get: o.get, give: o.give, dur: o.dur, tmin: o.tmin, counter: 0});
  },
};
