// Ultimato: exigir, sem estar em guerra, qualquer coisa que se negocia no jogo. Recusar ou não responder é guerra.
// Misturado na classe Game (game.js). Exigência: o que a paz também aceita (g, x, r, pct, v) mais
// p (passagem), aj (ajuda militar), al (aliança), na (não agressão) e w (países a quem declarar guerra).
import {OCC, TRADE_RES, WAR_GRACE} from './game.js';

export const ULT = {
  terra: 0.5, // por vassalagem, o bot cede com menos território e tropas que estas frações de quem exige;
  tropas: 1 / 3, // quanto menor a exigência, mais perto de 1 ficam as duas
  ttl: 60, // segundos de relógio para o jogador responder
  guerras: 5, // países, no máximo, na exigência de guerra
};

export const ultimatoMethods = {
  // por que `from` não pode mandar ultimato a `to` ('' = pode)
  ultWhy(from, to) {
    const F = this.nations[from],
      T = this.nations[to];
    if (!this.settings.warRule) return 'Ultimato só existe com a regra de guerra ligada';
    if (F.lord) return 'Um vassalo não faz exigências';
    if (T.neutral) return T.name + ' é uma nação neutra';
    if (T.lord) return T.name + ' é vassalo: o ultimato não vale';
    if (this.atWar(from, to)) return 'Em guerra, faça as exigências pelo tratado de paz';
    if (this.gt < WAR_GRACE) return 'Ultimato só depois que as guerras forem liberadas (faltam ' + this.tx(WAR_GRACE - this.gt) + ')';
    if (this.friendly(from, to)) return 'Há aliança ou tratado com ' + T.name;
    if (this.shield(from) || this.shield(to)) return 'Quem acabou de entrar na partida ainda está protegido';
    return '';
  },
  // sem exigência nenhuma vale a de sempre: vassalagem
  ultClean(from, to, m) {
    const s = (m && m.get) || {v: 1},
      o = this.peaceClean(from, to, {get: s, tmin: m && m.tmin}),
      g = o.get;
    if (!g.v) {
      g.p = s.p && !this.ban.has('allypass') ? 1 : 0;
      g.al = s.al ? 1 : 0;
      g.na = s.na && !g.al ? 1 : 0;
      g.w = [...new Set(Array.isArray(s.w) ? s.w.slice(0, 50).map((x) => x | 0) : [])].filter((i) => this.nations[i]).slice(0, ULT.guerras);
    } else g.w = []; // o vassalo já segue as guerras, dá passagem e fica em paz com o suserano
    g.aj = s.aj ? 1 : 0;
    return {from, to, get: g, tmin: o.tmin};
  },
  // por que `to` não pode declarar guerra a `alvo` a mando de `from` ('' = pode)
  ultGuerraErro(from, to, alvo) {
    const T = this.nations[to],
      A = this.nations[alvo];
    if (!A.alive || A.neutral) return A.name + ' não pode ser alvo de guerra';
    if (alvo === from || this.bloco(from, alvo) || this.defensores(to, alvo).includes(from)) return A.name + ' está do seu lado';
    if (alvo === to || this.bloco(to, alvo)) return A.name + ' está do lado de ' + T.name;
    if (this.atWar(to, alvo)) return T.name + ' já está em guerra com ' + A.name;
    if (this.friendly(to, alvo)) return T.name + ' tem um tratado com ' + A.name;
    if (this.shield(alvo) || this.shield(this.lordOf(alvo))) return A.name + ' acabou de entrar e está protegido';
    return '';
  },
  ultSetorErro(to, id) {
    const r = this.regions[id];
    if (r.nat !== to) return 'um dos setores já mudou de dono';
    return r.sg || this.battles.some((b) => b.to === id) ? 'há um setor em combate' : '';
  },
  ultErro(o) {
    const g = o.get,
      max = this.peaceMax(o.to, g.v);
    for (const id of g.r) {
      const e = this.ultSetorErro(o.to, id);
      if (e) return e;
    }
    if (g.r.length > max) return 'no máximo ' + max + ' setores de ' + this.nations[o.to].name + (g.v ? '' : ' (metade)');
    for (const a of g.w) {
      const e = this.ultGuerraErro(o.from, o.to, a);
      if (e) return e;
    }
    return this.ultVazio(g) ? 'escolha ao menos uma exigência' : '';
  },
  ultVazio: (g) => !(g.v || g.g || g.pct || g.p || g.aj || g.al || g.na || g.r.length || (g.w || []).length || Object.keys(g.x).length),
  // tamanho da exigência para quem cede: 0 = nada, 1 = a independência
  ultPeso(o) {
    const T = this.nations[o.to],
      g = o.get,
      terra = T.secs.reduce((s, r) => s + this.regValue(r), 0),
      setores = g.r.reduce((s, id) => s + this.regValue(this.regions[id]), 0);
    if (g.v) return 1 + (0.5 * setores) / Math.max(1, terra);
    const bens = this.peaceValue({...g, r: [], pct: 0}, o.to, 0) + setores,
      eu = Math.max(1, this.armyOf(o.to));
    let p = (2 * bens) / Math.max(1, terra + T.gold) + g.pct / 200 + (g.p ? 0.05 : 0) + (g.aj ? 0.15 : 0) + (g.al ? 0.2 : 0);
    for (const a of g.w) p += 0.15 + 0.35 * Math.min(2, [...new Set([...this.group(a), ...this.defensores(o.to, a)])].reduce((s, i) => s + this.armyOf(i), 0) / eu);
    return p;
  },
  // quanto falta de força a quem exige: até 1 o bot cede. Conta as tropas de quem defenderia o ameaçado
  ultRisco(o) {
    const peso = this.ultPeso(o),
      tropas = [o.to, ...this.defensores(o.from, o.to)].reduce((s, id) => s + this.armyOf(id), 0),
      lt = Math.max(0.01, 1 - (1 - ULT.tropas) * peso),
      lc = 1 - (1 - ULT.terra) * Math.min(1, peso);
    return Math.max(tropas / Math.max(1, this.armyOf(o.from) * lt), this.nations[o.to].cells / Math.max(1, this.nations[o.from].cells * lc));
  },
  // prévia para a janela: chance (só contra bot), estoque e limite de setores
  ultQuote(from, to, m) {
    const T = this.nations[to];
    if (!this.nations[from] || !T || !T.alive || from === to || T.neutral) return;
    const o = this.ultClean(from, to, m),
      k = this.ultRisco(o);
    this.emit([from], {
      t: 'ultq',
      to,
      e: this.ultWhy(from, to) || this.ultErro(o),
      c: T.human ? '' : k <= 0.8 ? 'alta' : k <= 1.2 ? 'média' : 'baixa',
      max: this.peaceMax(to, o.get.v),
      has: Object.fromEntries(['gold', ...TRADE_RES].map((r) => [r, Math.max(0, Math.floor(T[r] || 0))])),
    });
  },
  ultMsg(o, e) {
    return {t: 'ult', from: o.from, get: o.get, tmin: o.tmin, s: Math.max(1, Math.ceil((e - this.gt) / this.vel))};
  },
  ultimato(from, to, m) {
    const F = this.nations[from],
      T = this.nations[to];
    if (!F || !T || from === to || !F.alive || !T.alive) return;
    const say = (x) => F.human && this.emit([from], {t: 'lg', d: 1, x}),
      why = this.ultWhy(from, to);
    if (why) return void say('📜 ' + why);
    const o = this.ultClean(from, to, m),
      err = this.ultErro(o);
    if (err) return void say('❌ Ultimato inválido: ' + err);
    if (this.propWait('ult', from, to)) return;
    if (T.human) {
      const e = this.gt + this.rt(ULT.ttl);
      say('✉ Ultimato enviado para ' + T.name + '. Se recusar ou não responder, é guerra.');
      this.pend.set('ult:' + from + '>' + to, e);
      this.ults.set(from + '>' + to, o);
      this.emit([to], this.ultMsg(o, e));
      return;
    }
    if (this.ultRisco(o) <= 1) return void this.ultCumpre(o);
    say('❌ ' + T.name + ' rejeitou o ultimato');
    this.ultRecusado(from, to);
  },
  ultRecusado(from, to) {
    this.ults.delete(from + '>' + to);
    this.refused('ult', from, to);
    this.declareWar(from, to);
  },
  // o jogador cedeu: o que deixou de ser possível desde o envio sai da lista
  ultAceito(from, to) {
    const k = from + '>' + to,
      o = this.ultClean(from, to, this.ults.get(k));
    this.ults.delete(k);
    const g = o.get;
    g.r = g.r.filter((id) => !this.ultSetorErro(to, id)).slice(0, this.peaceMax(to, g.v));
    g.w = g.w.filter((a) => !this.ultGuerraErro(from, to, a));
    const why = this.ultWhy(from, to) || (this.ultVazio(g) && 'não sobrou nada a cumprir');
    if (why) return void this.emit([from, to], {t: 'lg', d: 1, x: '📜 Ultimato cancelado: ' + why});
    this.ultCumpre(o);
  },
  ultCumpre(o) {
    const {from, to, get: g} = o,
      F = this.nations[from],
      T = this.nations[to],
      nada = {g: 0, r: [], x: {}, t: []};
    this.executeTrade({from, to, give: nada, get: {...g, w: []}}, null, true);
    for (const id of g.r) {
      const r = this.regions[id];
      r.sg = null;
      r.occ = r.home === r.nat ? 0 : OCC.t; // setor cedido entra como ocupado
      r.integ = r.home === r.nat;
    }
    if (g.pct) this.tribs.push({from: to, to: from, pct: g.pct, e: +(this.gt + o.tmin * 60).toFixed(1)});
    for (const a of g.w) if (this.declareWar(to, a)) T.warT = this.gt;
    if (g.v) this.vassalize(to, from, T.cells > F.cells ? 3 : 0);
    else if (g.al) this.ally(from, to);
    else this.truce(from, to, !!g.na); // quem cede ganha pelo menos a trégua de um tratado de paz
    if (g.aj) this.aidSend(to, from);
    const x = [
      g.v ? 'vira vassalo' : '',
      g.r.length ? 'cede ' + g.r.length + (g.r.length > 1 ? ' setores' : ' setor') : '',
      g.g ? 'paga ' + g.g + ' de ouro' : '',
      Object.keys(g.x).length ? 'entrega recursos' : '',
      g.pct ? 'paga ' + g.pct + '% de tributo por ' + this.tx(o.tmin * 60) : '',
      g.p ? 'dá passagem de tropas' : '',
      g.aj ? 'envia ajuda militar' : '',
      g.al ? 'entra em aliança' : '',
      g.na ? 'assina a não agressão' : '',
      g.w.length ? 'declara guerra a ' + g.w.map((i) => this.nations[i].name).join(', ') : '',
    ].filter(Boolean);
    this.emit([from, to], {t: 'lg', d: 1, x: '📜 ' + T.name + ' cedeu ao ultimato de ' + F.name + ': ' + x.join(', ')});
  },
};
