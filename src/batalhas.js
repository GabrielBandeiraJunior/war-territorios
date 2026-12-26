// Registro das batalhas: uma linha por batalha (ou míssil, bombardeio, navio), de todos os países, para conferir se o combate funciona como deveria.
// Só observa: não sorteia nada nem muda tropas. Os métodos entram na classe Game. A luta em curso fica em b.rg (vai junto no salvamento).
import {TER} from '../public/world.js';
export const BTL_MAX = 30000; // batalhas guardadas na memória; acima disso saem as mais antigas, primeiro as de bot contra bot
const COLS =
  'nº|início|fim|segundos|tipo|atacante|quem ataca|defensor|quem defende|setor|id|terreno|fortaleza|capital|saiu de|caminho|tropas atacante|reforço atacante|tropas defensor|reforço defensor|perdas atacante|perdas defensor|outras baixas do defensor|sobrou atacante|sobrou defensor|rodadas|duelos ganhos atacante|duelos ganhos defensor|empates p/ atacante|empates p/ defensor|perdas poupadas|vantagem no dado|ouro ganho|resultado|conta'.split(
    '|',
  );
const I = Object.fromEntries(COLS.map((c, i) => [c, i]));
const hms = (s) => [s / 3600, (s / 60) % 60, s % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':');
const n1 = (x) => +(x || 0).toFixed(1);
const limpo = (s) => String(s ?? '').replace(/[\t\r\n]+/g, ' ');
const pct = (a, b) => (b ? ((100 * a) / b).toFixed(1) + '%' : '-');

export const batalhaMethods = {
  btlQuem(id) {
    const n = this.nations[id];
    return !n || n.neutral ? 'sem dono' : n.human > 0 ? 'jogador' : 'bot';
  },
  btlLinha(o) {
    this.btlN++;
    this.btl.push([this.btlN, ...o].map(limpo).join('\t'));
    if (this.btl.length > BTL_MAX) this.btl = this.btlCorta(BTL_MAX - 3000);
  },
  // as n mais novas, com preferência para as que têm jogador
  btlCorta(n) {
    if (this.btl.length <= n) return this.btl.slice();
    const gente = this.btl.filter((x) => x.includes('\tjogador\t')).slice(-n),
      bots = this.btl.filter((x) => !x.includes('\tjogador\t'));
    return [...bots.slice(bots.length - (n - gente.length)), ...gente].sort((a, b) => parseInt(a) - parseInt(b));
  },
  // começa a anotar a luta (na primeira rodada)
  btlAbre(b, r) {
    const reb = r.rebel && r.nat === b.nat;
    return (b.rg = {
      t: this.gt,
      t0: b.re ? this.gt : 0,
      a: this.nations[b.nat].name,
      qa: this.btlQuem(b.nat),
      dn: r.nat,
      d: reb ? 'rebeldes' : this.nations[r.nat].name,
      qd: reb ? 'rebeldes' : this.btlQuem(r.nat),
      fort: r.fort ? 1 : 0,
      a0: b.n,
      d0: r.armies,
      pa: b.n, // tropas de cada lado no fim da última rodada: a diferença até a próxima é reforço ou baixa por outra causa
      pd: r.armies,
      ra: 0,
      rd: 0,
      la: 0,
      ld: 0,
      od: 0,
      n: 0,
      va: 0,
      vd: 0,
      ea: 0,
      ed: 0,
      sup: 0,
      bon: 0,
    });
  },
  // o que mudou desde a última rodada
  btlSinc(b, r) {
    const g = b.rg || this.btlAbre(b, r);
    g.ra += b.n - g.pa;
    if (r.armies > g.pd) g.rd += r.armies - g.pd;
    else g.od += g.pd - r.armies;
    g.pa = b.n;
    g.pd = r.armies;
    return g;
  },
  btlTexto(b, r, res, a1, d1, ouro) {
    const g = b.rg,
      o = this.regions[b.from],
      certo = Math.abs(g.a0 + g.ra - g.la - a1) < 0.01 && Math.abs(g.d0 + g.rd - g.ld - g.od - d1) < 0.01;
    return [
      hms(g.t),
      hms(this.gt),
      n1(this.gt - (b.t0 === undefined ? g.t : Math.max(b.t0, g.t0 || 0))),
      'batalha',
      g.a,
      g.qa,
      g.d,
      g.qd,
      r.name || 'setor ' + r.idx,
      r.id,
      TER[r.ter].n,
      g.fort ? 'sim' : 'não',
      r.cap ? 'sim' : 'não',
      o ? o.name || 'setor ' + o.idx : '',
      b.via || 'terra',
      n1(g.a0),
      n1(g.ra),
      n1(g.d0),
      n1(g.rd),
      n1(g.la),
      n1(g.ld),
      n1(g.od),
      n1(a1),
      n1(d1),
      g.n,
      g.va,
      g.vd,
      g.ea,
      g.ed,
      g.sup,
      g.bon,
      n1(ouro),
      res,
      certo ? 'ok' : 'NÃO FECHA',
    ];
  },
  // a luta acabou (ou mudou de defensor): grava a linha. a1 e d1: tropas que sobraram
  btlFim(b, r, res) {
    if (b.rg && b.rg.dn !== r.nat) return this.btlTroca(b, r);
    const g = this.btlSinc(b, r);
    this.btlLinha(this.btlTexto(b, r, res, g.pa, g.pd, 0));
    b.rg = undefined;
  },
  // o setor passou a outro país no meio da luta: fecha com os números da última rodada; se a luta continuar, abre outra linha
  btlTroca(b, r) {
    this.btlLinha(this.btlTexto(b, r, 'o setor passou a ' + this.nations[r.nat].name + ' durante a luta', b.rg.pa, b.rg.pd, 0));
    b.rg = undefined;
    b.re = 1;
  },
  // perdas da rodada: o que mudou desde btlSinc
  btlRodada(b, r) {
    const g = b.rg;
    g.la += g.pa - b.n;
    g.ld += g.pd - r.armies;
    g.pa = b.n;
    g.pd = r.armies;
  },
  // toma o setor (conquer) e grava a linha com o ouro ganho
  btlConquista(b, r, res) {
    const A = this.nations[b.nat],
      D = this.nations[r.nat],
      ouro = A.gold,
      vivo = D.alive,
      reb = r.rebel && r.nat === b.nat,
      l = this.btlTexto(b, r, reb ? 'sufocou a revolta' : res, b.rg.pa, b.rg.pd, 0);
    b.rg = undefined;
    this.conquer(b, r);
    l[I['ouro ganho'] - 1] = n1(A.gold - ouro);
    if (vivo && !D.alive) l[I.resultado - 1] += ' e eliminou o país';
    this.btlLinha(l);
  },
  // ataque que não é batalha de tropas: míssil, bombardeio, antiaéreo contra paraquedistas, navios
  btlAto(tipo, att, def, r, res, o = {}) {
    const l = Array(COLS.length - 1).fill('');
    const p = (c, v) => (l[I[c] - 1] = v);
    p('início', hms(this.gt));
    p('fim', hms(this.gt));
    p('tipo', tipo);
    p('atacante', this.nations[att].name);
    p('quem ataca', this.btlQuem(att));
    p('defensor', this.nations[def].name);
    p('quem defende', this.btlQuem(def));
    if (r) {
      p('setor', r.name || 'setor ' + r.idx);
      p('id', r.id);
      p('terreno', TER[r.ter].n);
      p('fortaleza', r.fort ? 'sim' : 'não');
      p('capital', r.cap ? 'sim' : 'não');
    } else p('terreno', 'Mar');
    for (const k in o) p(k, typeof o[k] === 'number' ? n1(o[k]) : o[k]);
    p('resultado', res);
    this.btlLinha(l);
  },
  // o arquivo inteiro: opções da partida, resumo por terreno e uma linha por batalha (colunas separadas por tabulação)
  btlArquivo(ver = '') {
    const S = this.settings,
      curso = this.battles.filter((b) => b.rg).map((b) => ['-', ...this.btlTexto(b, this.regions[b.to], 'em andamento', b.rg.pa, b.rg.pd, 0)].map(limpo).join('\t')),
      ls = this.btl.map((x) => x.split('\t')),
      bs = ls.filter((x) => x[I.tipo] === 'batalha' && +x[I.rodadas] > 0),
      soma = (l, c) => l.reduce((s, x) => s + (+x[I[c]] || 0), 0),
      out = [
        'REGISTRO DE BATALHAS — WAR ' + ver,
        `Tempo de jogo ${hms(this.gt)} · velocidade ${this.vel}x · cenário ${S.sc || 'mundo atual'} · bots ${S.diff || '-'} · economia avançada ${S.eco ? 'sim' : 'não'} · só bots ${S.botsOnly ? 'sim' : 'não'} · modo livre ${S.sandbox ? 'sim' : 'não'} · mapa ${this.seed}`,
        `${this.btlN} registros${this.btlN > this.btl.length ? ` (${this.btlN - this.btl.length} antigos não foram guardados; os que têm jogador são os últimos a sair)` : ''} · ${curso.length} batalhas em andamento`,
        '',
        'REGRAS: cada lado rola até 3 dados por rodada, o maior contra o maior; quem perde o duelo perde tropa. Fortaleza soma 1 ao dado do defensor.',
        'No empate, a chance do defensor é a do terreno ("esperado" abaixo). Acima de 3 atacantes por defensor, parte das perdas do atacante é poupada.',
        'Conta: "NÃO FECHA" quando início + reforços - perdas não dá o que sobrou.',
        '',
        ['terreno', 'fortaleza', 'batalhas', 'conquistas', 'perdas atacante', 'perdas defensor', 'empates', 'empates p/ defensor', 'esperado'].join('\t'),
      ];
    for (const T of TER)
      for (const f of ['não', 'sim']) {
        const l = bs.filter((x) => x[I.terreno] === T.n && x[I.fortaleza] === f);
        if (!l.length) continue;
        const ed = soma(l, 'empates p/ defensor'),
          e = ed + soma(l, 'empates p/ atacante');
        out.push(
          [
            T.n,
            f,
            l.length,
            pct(l.filter((x) => x[I.resultado].startsWith('conquistou')).length, l.length),
            n1(soma(l, 'perdas atacante')),
            n1(soma(l, 'perdas defensor')),
            e,
            pct(ed, e),
            pct(0.5 + (T.def - 1) * 1.5, 1),
          ].join('\t'),
        );
      }
    out.push('', COLS.join('\t'), ...this.btl, ...curso);
    return out.join('\r\n') + '\r\n';
  },
};
