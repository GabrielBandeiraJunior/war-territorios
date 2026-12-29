// Vassalagem: o vassalo paga tributo, segue as guerras e a paz do suserano e não faz diplomacia própria.
// Misturado na classe Game (game.js).
import {custoApoio} from '../public/scenarios.js';
import {OCC, WAR_GRACE} from './game.js';
// n.vk: tipo do vínculo. 1 = histórico (começou a partida vassalo), 2 = governo fantoche, 3 = imposto na paz a um país maior; nenhum deles se solta por ser maior que o suserano.
export const VAS = {
  pct: 20, // tributo: % do ouro e dos recursos que entrarem, sem prazo
  ult: {terra: 0.5, tropas: 1 / 3}, // o bot aceita o ultimato com menos território e tropas que estas frações de quem exige
  offer: 0.5, // para se oferecer: ter menos desta fração dos territórios do suserano
  rebel: 0.5, // para se rebelar: ter esta fração das tropas do suserano
  min: 300, // e ser vassalo há pelo menos 5 min de jogo
  forever: 1e12,
  crise: 0.5, // quanto a derrota do suserano facilita a independência, no máximo
  apoio: 0.1, // cada financiamento de um rival
  apoioMax: 0.4,
  apoioDur: 180, // segundos para um financiamento perder o efeito
  fundCd: 60, // espera do mesmo país para financiar de novo
  flagra: 0.3, // chance de o suserano descobrir quem financiou
  anx: 600, // só se anexa quem já é vassalo há este tempo
  agita: 0.25, // agitação inicial dos setores anexados
  fanT: 60, // segundos de relógio para escolher entre anexar e governo fantoche
  fanBot: 0.3, // chance de um bot preferir o fantoche
};
const pct = (x) => Math.round(x * 100) + '%';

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
    return this.nations.filter((n) => n && n.alive && n.lord).map((n) => [n.id, n.lord, n.vk || 0]);
  },
  // vassalos históricos (cenário ou mundo atual) já no início, sem avisos: vão no primeiro estado enviado aos jogadores
  histVassals() {
    if (!this.settings.hb) return;
    for (const [v, l] of this.w.vas || []) {
      const V = this.nations[v];
      V.lord = l;
      V.vk = 1;
      this.tribs.push({from: v, to: l, pct: VAS.pct, e: VAS.forever, v: 1});
    }
  },
  // passagem livre pelo território: aliados, suserano e vassalos do mesmo grupo, e os aliados do suserano
  passa(a, b) {
    return this.bloco(a, b) || (this.passes.get(this.lordOf(a) + '>' + this.lordOf(b)) || 0) > this.gt;
  },
  // liberta sem guerra: começa um tratado de paz, para o suserano (ou o vassalo) não atacar no mesmo instante
  libertar(v, why) {
    const lord = this.nations[v].lord;
    if (!this.freeVassal(v, why)) return false;
    this.truce(v, lord);
    return true;
  },
  // vassalo comum que passou o suserano em território fica livre (os históricos e os fantoches não: a Gronelândia é maior que a Dinamarca)
  vassalCheck() {
    for (const [v, l, k] of this.vassalList())
      if (!k && this.nations[v].cells > this.nations[l].cells)
        this.libertar(v, '⛓ ' + this.nations[v].name + ' ficou maior que ' + this.nations[l].name + ' e deixou de ser vassalo');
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
        for (const [p, q] of [
          [x, y],
          [y, x],
        ])
          if (this.passes.delete(p + '>' + q)) this.emit(null, {t: 'ps', a: p, b: q, e: 0});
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
    V.lord = V.vk = V.apo = 0;
    this.tribs = this.tribs.filter((t) => !(t.v && t.from === v));
    this.emit(null, {t: 'vs', a: v, b: 0});
    if (why !== '') this.emit(null, {t: 'lg', x: why || '⛓ ' + V.name + ' deixou de ser vassalo de ' + this.nations[lord].name});
    return true;
  },
  // o país sai de qualquer vínculo (eliminado, ou a caminho de virar vassalo)
  freeAll(id) {
    this.freeVassal(id);
    for (const v of this.vassals(id)) this.freeVassal(v);
  },
  vassalize(v, lord, tipo = 0) {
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
    V.vk = tipo;
    V.apo = 0;
    this.tribs = this.tribs.filter((t) => !((t.from === v && t.to === lord) || (t.from === lord && t.to === v)));
    this.tribs.push({from: v, to: lord, pct: VAS.pct, e: VAS.forever, v: 1});
    for (const f of foes) {
      this.wars.add(this.allyKey(v, f));
      this.fightAt.set(this.allyKey(v, f), this.gt);
      this.emit(null, {t: 'wr', a: v, b: f, v: 1});
    }
    this.emit(null, {t: 'vs', a: v, b: lord, k: tipo});
    this.emit(null, {t: 'lg', x: '⛓ ' + V.name + (tipo === 2 ? ' agora é um governo fantoche de ' : ' agora é vassalo de ') + L.name});
    return true;
  },
  /* ----- ultimato: exigir a vassalagem sem estar em guerra; recusar é guerra ----- */
  ultWhy(from, to) {
    const F = this.nations[from],
      T = this.nations[to];
    if (!this.settings.warRule) return 'Vassalagem só existe com a regra de guerra ligada';
    if (F.lord) return 'Um vassalo não faz exigências';
    if (T.neutral) return T.name + ' é uma nação neutra';
    if (T.lord) return T.name + ' é vassalo: o ultimato não vale';
    if (this.atWar(from, to)) return 'Em guerra, exija a vassalagem pelo tratado de paz';
    if (this.gt < WAR_GRACE) return 'Ultimato só depois que as guerras forem liberadas (faltam ' + this.tx(WAR_GRACE - this.gt) + ')';
    if (this.friendly(from, to)) return 'Há aliança ou tratado com ' + T.name;
    if (this.shield(from) || this.shield(to)) return 'Quem acabou de entrar na partida ainda está protegido';
    return '';
  },
  // o bot cede quando tem menos da metade do território e, somando quem o defenderia, no máximo um terço das tropas
  ultAceita(to, from) {
    const tropas = [to, ...this.defensores(from, to)].reduce((s, id) => s + this.armyOf(id), 0);
    return this.nations[to].cells < this.nations[from].cells * VAS.ult.terra && tropas <= this.armyOf(from) * VAS.ult.tropas;
  },
  ultimato(from, to) {
    const F = this.nations[from],
      T = this.nations[to],
      say = (x) => F.human && this.emit([from], {t: 'lg', d: 1, x}),
      why = this.ultWhy(from, to);
    if (why) return void say('⛓ ' + why);
    if (this.propWait('ult', from, to)) return;
    if (T.human) {
      say('✉ Ultimato enviado para ' + T.name + '. Se recusar ou não responder, é guerra.');
      this.pend.set('ult:' + from + '>' + to, this.gt + this.rt(30));
      this.emit([to], {t: 'dprop', k: 'ult', from});
      return;
    }
    if (this.ultAceita(to, from)) return void this.vassalize(to, from);
    say('❌ ' + T.name + ' rejeitou o ultimato');
    this.ultRecusado(from, to);
  },
  ultRecusado(from, to) {
    this.refused('ult', from, to);
    this.declareWar(from, to);
  },
  /* ----- criar vassalo: quem domina toda a terra natal de um país eliminado pode recriá-lo quando quiser ----- */
  // [[país, [setores]]] que `by` pode recriar agora
  criaveis(by) {
    const B = this.nations[by];
    if (!this.settings.warRule || this.settings.botsOnly || !B.alive || B.lord || B.neutral) return [];
    const terra = new Map(); // país eliminado -> setores natais, ou null se algum não é de `by`
    for (const r of this.regions) {
      const V = this.nations[r.home];
      if (!V || V.alive || V.neutral || terra.get(r.home) === null) continue;
      if (r.nat !== by || r.rebel) terra.set(r.home, null);
      else if (terra.has(r.home)) terra.get(r.home).push(r.id);
      else terra.set(r.home, [r.id]);
    }
    return [...terra].filter(([, ids]) => ids && ids.length < B.secs.length);
  },
  criarVassalo(by, v) {
    if (!this.criaveis(by).some(([id]) => id === v) || !this.fantoche(v, by)) {
      this.emit([by], {t: 'lg', d: 1, x: '⛓ Para criar um vassalo é preciso dominar todo o território do país'});
      return;
    }
    this.fant.delete(v);
    this.criaveisStep(true);
  },
  // situação de cada vassalo, para as dicas na tela; tropas só vão para o próprio vassalo e o suserano
  vinStep() {
    if (this.gt < (this.vinT || 0)) return;
    this.vinT = this.gt + 2;
    const L = this.vassalList();
    if (!L.length) return;
    for (const h of this.nations) {
      if (!h || !h.human || !h.alive) continue;
      const l = L.map(([v, s]) => {
        const x = {
          v,
          l: s,
          frac: this.rebelFrac(v),
          crise: this.crise(s),
          apoio: this.apoioDe(v),
          wait: Math.max(0, VAS.min - (this.gt - (this.nations[v].vasT || 0)), WAR_GRACE - this.gt),
        };
        if (h.id !== v && h.id !== s) return x;
        return {...x, tem: Math.floor(this.armyOf(v)), quer: Math.ceil(this.armyOf(s) * x.frac), bot: !this.nations[v].human};
      });
      this.emit([h.id], {t: 'vin', l});
    }
  },
  criaveisStep(ja) {
    if (!ja && this.gt < (this.crvT || 0)) return;
    this.crvT = this.gt + 2;
    for (const n of this.nations) {
      if (!n || !n.human || !n.alive) continue;
      const l = this.criaveis(n.id);
      // repete enquanto houver o que criar: quem reconecta recebe a lista
      if (l.length || n.crvN) this.emit([n.id], {t: 'rst', l});
      n.crvN = l.length;
    }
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
    const wait = Math.max(VAS.min - (this.gt - (V.vasT || 0)), WAR_GRACE - this.gt); // e ninguém entra em guerra nos primeiros 10 min
    if (wait > 0) return 'Só dá para se rebelar daqui a ' + this.tx(wait);
    const need = this.rebelFrac(v);
    if (this.armyOf(v) < this.armyOf(V.lord) * need) return 'Para se rebelar é preciso ter pelo menos ' + pct(need) + ' das tropas de ' + this.nations[V.lord].name;
    return '';
  },
  /* ----- independência: fica mais fácil quando o suserano perde guerras ou um rival financia o vassalo ----- */
  // 0 a VAS.crise: parte da terra natal que o país perdeu para estranhos; perder a capital pesa mais
  crise(l) {
    let casa = 0,
      fora = 0,
      cap = 0;
    for (const r of this.regions) {
      if (r.home !== l) continue;
      casa++;
      if (this.lordOf(r.nat) === l) continue;
      fora++;
      if (r.cap) cap = 0.15;
    }
    return casa ? Math.min(VAS.crise, fora / casa + cap) : 0;
  },
  apoioDe(v) {
    const V = this.nations[v];
    return V.apo ? Math.max(0, V.apo - (VAS.apoio * (this.gt - V.apoT)) / VAS.apoioDur) : 0;
  },
  // fração das tropas do suserano que o vassalo precisa ter: de 50% (suserano firme, sem apoio) até 5%
  rebelFrac(v) {
    return VAS.rebel * (1 - this.crise(this.nations[v].lord) - this.apoioDe(v));
  },
  indInfo(v) {
    const l = this.nations[v].lord;
    this.emit([v], {
      t: 'ind',
      l,
      tem: Math.floor(this.armyOf(v)),
      quer: Math.ceil(this.armyOf(l) * this.rebelFrac(v)),
      frac: this.rebelFrac(v),
      crise: this.crise(l),
      apoio: this.apoioDe(v),
      why: this.rebelWhy(v),
    });
  },
  // por que `from` não pode financiar a independência de `v` ('' = pode)
  fundWhy(from, v) {
    const F = this.nations[from],
      V = this.nations[v];
    if (!V.lord) return V.name + ' não é vassalo';
    if (F.lord) return 'Como vassalo, quem faz a diplomacia é o seu suserano';
    if (this.atWar(from, v)) return 'Não dá para financiar a independência de quem está em guerra com você';
    if (this.friendly(from, V.lord)) return 'Só um rival de ' + this.nations[V.lord].name + ' financia a independência: vocês têm vínculo, aliança ou tratado';
    const cd = (this.propCd.get('fund:' + from + '>' + v) || 0) - this.gt;
    if (cd > 0) return 'Espere ' + this.tx(cd) + ' para financiar ' + V.name + ' de novo';
    if (this.apoioDe(v) > VAS.apoioMax - VAS.apoio / 2) return V.name + ' já recebeu todo o apoio possível por enquanto';
    const c = custoApoio(V.secs.length);
    if (F.gold < c) return 'Financiar ' + V.name + ' custa ' + c + ' de ouro';
    return '';
  },
  financiar(from, v) {
    const F = this.nations[from],
      V = this.nations[v],
      why = this.fundWhy(from, v);
    if (why) {
      if (F.human) this.emit([from], {t: 'lg', d: 1, x: '💰 ' + why});
      return false;
    }
    const c = custoApoio(V.secs.length),
      L = this.nations[V.lord];
    F.gold -= c;
    V.gold += c;
    V.apo = Math.min(VAS.apoioMax, this.apoioDe(v) + VAS.apoio);
    V.apoT = this.gt;
    this.propCd.set('fund:' + from + '>' + v, this.gt + VAS.fundCd);
    this.emit([from], {
      t: 'lg',
      d: 1,
      x: '💰 Você enviou ' + c + ' de ouro para a independência de ' + V.name + '. Agora ele precisa de ' + pct(this.rebelFrac(v)) + ' das tropas de ' + L.name,
    });
    this.emit([v], {t: 'lg', d: 1, x: '💰 ' + F.name + ' enviou ' + c + ' de ouro para a sua independência de ' + L.name});
    if (this.rnd() < VAS.flagra) this.emit([L.id], {t: 'lg', d: 1, x: '🕵 ' + F.name + ' está financiando a independência de ' + V.name + ', seu vassalo'});
    return true;
  },
  /* ----- anexação: o suserano absorve o vassalo, que pode resistir ----- */
  anexWhy(lord, v) {
    const V = this.nations[v];
    if (V.lord !== lord) return V.name + ' não é seu vassalo';
    const wait = VAS.anx - (this.gt - (V.vasT || 0));
    return wait > 0 ? 'Só dá para anexar ' + V.name + ' daqui a ' + this.tx(wait) : '';
  },
  // chance de o vassalo se rebelar em vez de aceitar; um jogador sempre resiste
  anexRisco(lord, v) {
    if (this.nations[v].human) return 1;
    const f = this.armyOf(v) / Math.max(1, this.armyOf(lord));
    return Math.min(0.95, 0.1 + Math.min(0.5, f) + this.crise(lord) + this.apoioDe(v));
  },
  anexInfo(lord, v) {
    this.emit([lord], {t: 'anq', v, p: this.anexRisco(lord, v), hu: this.nations[v].human ? 1 : 0, why: this.anexWhy(lord, v)});
  },
  anexar(lord, v) {
    const L = this.nations[lord],
      V = this.nations[v],
      why = this.anexWhy(lord, v);
    if (why) {
      if (L.human) this.emit([lord], {t: 'lg', d: 1, x: '⛓ ' + why});
      return false;
    }
    if (this.rnd() < this.anexRisco(lord, v)) {
      this.freeVassal(v, '🔥 ' + V.name + ' resistiu à anexação e se rebelou contra ' + L.name);
      this.startWar(v, lord);
      this.avisoGuerra(v, lord);
      return false;
    }
    // tropas a caminho, em combate e navios passam para o suserano
    for (const m of this.marches) if (m.nat === v) m.nat = lord;
    for (const m of this.missiles) if (m.nat === v) m.nat = lord;
    for (const s of this.ships) if (s.nat === v) s.nat = lord;
    this.navyDirty = true;
    for (const b of this.battles.filter((x) => x.nat === v)) {
      const t = this.regions[b.to],
        o = this.battles.find((x) => x.to === b.to && x.nat === lord);
      if (o) {
        this.btlFim(b, t, 'juntou-se às tropas de ' + L.name);
        o.n += b.n;
        this.battles.splice(this.battles.indexOf(b), 1);
      } else b.nat = lord;
      if (t.sg && t.sg.own === v) t.sg.own = lord;
    }
    L.gold += V.gold;
    V.gold = 0;
    const n = V.secs.length;
    this.freeVassal(v, ''); // sem aviso de libertação
    this.emit(null, {t: 'lg', x: '👑 ' + L.name + ' anexou ' + V.name});
    for (const r of [...V.secs]) {
      const aff = this.affOf(r, lord);
      this.setOwner(r, lord);
      r.aff = aff;
      r.rev = aff < 2 ? VAS.agita : 0;
      r.cAge = r.calm = r.warned = 0;
      r.prev = v;
      r.temper = 0.6 + this.rnd();
      r.occ = OCC.t;
      r.integ = aff === 2;
      this.trocaDono(r);
    }
    this.emit([lord], {t: 'lg', d: 1, x: '👑 Você anexou ' + V.name + ' (' + n + (n > 1 ? ' setores' : ' setor') + '). O povo pode se revoltar: mantenha guarnições'});
    this.shares();
    return true;
  },
  // o setor mudou de dono sem combate: acerta as lutas em curso nele
  trocaDono(r) {
    for (const b of this.battles) if (b.to === r.id && b.rg && b.rg.dn !== r.nat) this.btlTroca(b, r);
    this.battles = this.battles.filter((b) => b.to !== r.id || b.nat !== r.nat);
  },
  /* ----- governo fantoche: quem toma o último setor de um país pode devolvê-lo como vassalo em vez de anexar tudo ----- */
  // setores da terra natal do derrotado nas mãos do vencedor
  fantSecs(v, by) {
    return this.nations[by].secs.filter((r) => r.home === v && !r.rebel);
  },
  fantMsg(v, o) {
    const r = this.fantSecs(v, o.by).map((x) => x.id);
    return {t: 'fan', v, r, s: Math.ceil((o.exp - this.gt) / this.vel)};
  },
  fantOferta(v, by) {
    const B = this.nations[by],
      n = this.fantSecs(v, by).length;
    if (!this.settings.warRule || this.settings.botsOnly || B.lord || B.neutral || !n || n >= B.secs.length) return;
    // o bot decide agora e o fantoche nasce no passo seguinte: criar aqui mexeria nas lutas no meio da rodada
    if (!B.human) return void (n > 1 && this.rnd() < VAS.fanBot && this.fant.set(v, {by, exp: this.gt}));
    const o = {by, exp: this.gt + this.rt(VAS.fanT)};
    this.fant.set(v, o);
    this.emit([by], this.fantMsg(v, o));
  },
  // `ids`: setores que vão para o vassalo (sem a lista, a terra natal toda); o resto fica com o vencedor
  fantResposta(by, v, sim, ids) {
    const o = this.fant.get(v);
    if (!o || o.by !== by) return;
    this.fant.delete(v);
    if (sim && o.exp >= this.gt && !this.fantoche(v, by, ids))
      this.emit([by], {t: 'lg', d: 1, x: '⛓ Não dá mais para criar o governo fantoche: você perdeu os setores ou virou vassalo'});
  },
  fantoche(v, by, ids) {
    const V = this.nations[v],
      B = this.nations[by],
      quer = Array.isArray(ids) ? new Set(ids) : null,
      L = this.fantSecs(v, by).filter((r) => !quer || quer.has(r.id));
    if (V.alive || !B.alive || B.lord || !L.length || L.length >= B.secs.length) return false;
    V.alive = true;
    V.human = 0;
    V.gold = 40;
    V.lastProp = -99;
    V.aiT = 2 + this.rnd() * 4;
    this.gone.delete(v);
    for (const r of L) {
      const volta = Math.max(0, Math.floor(r.armies) - 5); // fica uma guarnição; o resto volta para quem conquistou
      r.armies -= volta;
      this.setOwner(r, v);
      r.aff = 2;
      r.rev = r.cAge = r.calm = r.warned = r.prev = r.occ = 0;
      r.integ = true;
      r.sg = null;
      this.trocaDono(r);
      this.sendHome(by, volta, null, r);
    }
    this.refreshAI();
    this.shares();
    return this.vassalize(v, by, 2);
  },
  // bot suserano ou rival: raramente (e só vínculo com 20 min) anexa um vassalo fraco ou financia a revolta do vassalo de um inimigo
  aiVassal(n) {
    for (const v of this.vassals(n.id))
      if (this.rnd() < 0.005 && this.gt - (this.nations[v].vasT || 0) > 2 * VAS.anx && !this.nations[v].human && this.anexRisco(n.id, v) < 0.25 && !this.anexWhy(n.id, v))
        return (this.anexar(n.id, v), true);
    for (const f of this.foes(n.id))
      if (this.nations[f].lord && this.rnd() < 0.1 && n.gold > 2 * custoApoio(this.nations[f].secs.length) && !this.fundWhy(n.id, f)) return this.financiar(n.id, f);
    return false;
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
    this.avisoGuerra(v, lord);
    return true;
  },
};
