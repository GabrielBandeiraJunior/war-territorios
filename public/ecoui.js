import {clk, real, vel} from './vel.js';
import {recSplit} from './recruit.js';
// Interface da economia avançada: funções puras que montam o HTML (a barra de recursos, o painel do setor e o painel do país).
// O client.js só liga os eventos; assim o código da economia fica fora do client.js e pode ser testado sem navegador.
export const ECO_ST = ['Nacional', 'Ocupado', 'Integrado', 'Em disputa'];
export const ECO_STC = ['#8fe3a0', '#ffb86b', '#9fd0ff', '#ff7a6a'];
export const ECO_BN = {
  farm: ['🌾 Construindo Fazenda', 'Aumenta bastante a produção de alimentos do setor.'],
  mine: ['⛏ Construindo Mina', 'Extrai o recurso do depósito do setor.'],
  mfe: ['⛏ Construindo Mina de ferro', 'Extrai ferro do depósito do setor.'],
  mca: ['⛏ Construindo Mina de carvão', 'Extrai carvão do depósito do setor.'],
  poc: ['🛢 Construindo Poço de petróleo', 'Extrai petróleo do depósito do setor.'],
  ser: ['🪵 Construindo Serraria', 'Corta madeira da floresta do setor.'],
  rail: ['🚆 Construindo Ferrovia', '+50% de tropas, envio instantâneo entre setores ligados e abastecimento.'],
  fort: ['🛡 Construindo Fortaleza', 'Defesa +1 e mais tropas no setor.'],
  port: ['⚓ Construindo Porto', 'Mais ouro, alcance marítimo e abastecimento.'],
  silo: ['🚀 Construindo Silo', 'Permite lançar mísseis que destroem construções.'],
  aa: ['📡 Construindo Antiaéreo', 'Abate bombardeiros e mísseis inimigos na região.'],
  radar: ['📻 Construindo Radar', 'Mostra o que acontece num raio maior.'],
  air: ['🛫 Construindo Base aérea', 'Permite bombardear e lançar paraquedistas.'],
  fab: ['🏭 Construindo Fábrica', 'Reduz o custo de recrutar e de mísseis/aviões.'],
  uni: ['🎓 Construindo Universidade', 'Gera pesquisa para melhorar as tecnologias.'],
};
export const fmtQ = (t, s = Math.ceil(real(t))) => (s >= 60 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : s + 's');
const sg = (v) => (v >= 0 ? '+' : '') + v.toFixed(v % 1 ? 1 : 0);
// [nome, explicação] de um item da fila: ['b', tipo] construção · ['r', n] reserva · ['c', n] civis
export const queueName = (x) =>
  x[0] === 'b'
    ? ECO_BN[x[1]] || [x[1], '']
    : x[0] === 'r'
      ? ['🪖 Recrutando ' + x[1] + ' tropas', 'Reservistas do setor: rápido e barato. Chegam como tropas ao terminar.']
      : ['👷 Recrutando ' + x[1] + ' tropas de civis', 'Civis mobilizados: mais caro e demorado. Chegam como tropas ao terminar.'];
const bar = (pct) =>
  `<div style="height:4px;background:#363a34;border-radius:2px;margin-top:3px"><div style="height:4px;width:${pct}%;background:#7fd6a0;border-radius:2px"></div></div>`;
const eta = (x) => (x[2] > 0 ? 'faltam ' + fmtQ(x[3]) : 'na fila (' + fmtQ(x[3]) + ')');
// item da fila com barra e botão de cancelar; attr = atributo do botão (ex.: data-qc="0")
export function queueRow(x, attr) {
  const pct = Math.round(x[2] * 100),
    nm = queueName(x);
  return `<div class="row" style="font-size:var(--fs2);gap:6px;align-items:flex-start" title="${nm[1]}"><div style="flex:1"><div><b>${nm[0]}</b> · ${pct}% · ${eta(x)}</div><div class="muted" style="font-size:var(--fs1)">${nm[1]}</div>${bar(pct)}</div><button class="alt" ${attr} title="Cancelar e recuperar parte do custo">✕</button></div>`;
}
const mmss = clk;
// tempo que falta para integrar um setor conquistado (segundos), contado a partir do último pacote do servidor
export const integWait = (r, gt) => Math.max(0, (r.ewait || 0) - (gt - (r.eocAt || 0)));
export function integTxt(r, gt) {
  const w = integWait(r, gt),
    oc = Math.max(0, (r.eoc || 0) - (gt - (r.eocAt || 0)));
  if (w > 0) return `⏳ Integração liberada em <b>${mmss(w)}</b> · a ocupação termina em ${mmss(oc)}`;
  if (r.eagit) return `⚠ Agitado demais para integrar: estabilize o setor (guarnição, fortaleza). Ocupação termina em ${mmss(oc)}`;
  return `✔ Pode integrar agora · a ocupação termina em ${mmss(oc)}`;
}
// bloco de economia no painel de um setor (só do dono)
export function sectorEco(r, mine, on, gt = 0, noQ = false, many = false) {
  if (!on || !mine || r.eres === undefined) return '';
  const st = r.est | 0,
    q = (r.eq || []).map((x, i) => queueRow(x, `data-qc="${i}"`)).join('');
  return `<div style="font-size:var(--fs2);margin-top:4px"><span style="color:${ECO_STC[st]}">● ${ECO_ST[st]}</span> · <span title="Reservistas voluntários do setor: recrutar usa estes primeiro (barato e rápido). Não reduz a população.">🪖 Reserva <b>${r.eres}</b>/${r.eresMax}</span> · <span title="Civis mobilizáveis: custam mais e demoram mais">👷 Civis <b>${r.eciv}</b>/${r.ecivMax}</span>${r.ebf & 1 ? ' · 🌾 Fazenda' : ''}${r.ebf & 2 ? ' · ⛏ Mina' : ''}</div>${!many && st === 1 && r.occ > 0 ? `<div class="muted cdline" data-cd="oc" style="font-size:var(--fs2);margin-top:3px">${integTxt(r, gt)}</div><div class="row"><button class="alt" data-integ ${integWait(r, gt) > 0 ? 'disabled' : ''} title="Custa 60 de ouro e 5 de ferro. Exige o setor estável (pouca agitação) e algum tempo de controle. Encerra a ocupação de uma vez.">🏛 Integrar (60 + 5 ferro)</button></div>` : ''}${noQ ? '' : q}`;
}
// fila do setor como cards separados (construção em âmbar, recrutamento em verde), cada um com barra e ✕
export function queueCards(r, mine, on) {
  if (!on || !mine || r.eres === undefined) return '';
  return (r.eq || [])
    .map((x, i) => {
      const pct = Math.round(x[2] * 100),
        nm = queueName(x);
      return `<div class="scard sq ${x[0] === 'b' ? 'qb' : 'qr'}" title="${nm[1]}"><div class="sqh"><b>${nm[0]}</b><span>${pct}% · ${eta(x)}</span></div><div class="sqb"><span>${nm[1]}</span><button class="alt" data-qc="${i}" title="Cancelar e recuperar parte do custo" aria-label="Cancelar">✕</button></div><div class="sqbar"><i style="width:${pct}%"></i></div></div>`;
    })
    .join('');
}
// recursos na barra de cima: estoque e produção por minuto
const RATES = [4, 7, 8, 9, 10, 11, 13]; // produção por minuto de jogo -> por minuto de relógio
const rates = (f) => (vel() === 1 ? f : f.map((x, i) => (RATES.includes(i) ? Math.round(x * vel() * 1000) / 1000 : x)));
export function hudEco(E) {
  const f = rates(E.f),
    item = (ic, st, rate, tip, bad) => `<span title="${tip}" style="white-space:nowrap;${bad ? 'color:#ff6a5a' : ''}">${ic} <b>${st}</b> <small>${rate}/min</small></span>`;
  return (
    item(
      '🌾',
      f[0],
      sg(f[4] * 60),
      `Alimentos: estoque ${f[0]} de ${f[5]}. Produção ${f[10]}/min (setores e fazendas) − consumo das tropas ${f[11]}/min = saldo ${sg(f[4] * 60)}/min. Sem estoque as tropas passam fome.`,
      f[6],
    ) +
    item(
      '🔩',
      f[1],
      sg(f[7]),
      `Ferro: estoque ${f[1]}, produção ${sg(f[7])}/min. Vem de minas em setores com depósito; usado em fortes, silos, bases aéreas, fábricas e na integração de setores.`,
    ) +
    item('⚫', f[2], sg(f[8]), `Carvão: estoque ${f[2]}, produção ${sg(f[8])}/min. Vem de minas em setores com depósito; usado em silos, bases aéreas e fábricas.`) +
    (f[12] === undefined
      ? ''
      : item(
          '🛢',
          f[12],
          sg(f[13]),
          `Petróleo: estoque ${f[12]}, produção ${sg(f[13])}/min. Vem de minas/poços em setores com petróleo (modo de mapa Recursos, laranja) e de jorros do evento Petróleo. Gasto: navios (construção e combustível ao navegar), mísseis, silos e bases aéreas. Sem petróleo os navios andam à metade da velocidade.`,
        )) +
    item('🪵', f[3], sg(f[9]), `Madeira: estoque ${f[3]}, produção ${sg(f[9])}/min. Vem das florestas; usada em ferrovia, porto, universidade, fazenda e mina.`)
  );
}
// painel do país: totais, setores e todas as filas (regionOf(id) -> região do cliente, para nome e clique)
export function ecoModal(E, regionOf) {
  const f = rates(E.f),
    c = E.ct || [0, 0, 0, 0, 0, 0, 0, 0],
    rows = E.r || [],
    sec = rows
      .slice()
      .sort((a, b) => b[7].length - a[7].length || a[1] - b[1])
      .slice(0, 80)
      .map((e) => {
        const r = regionOf(e[0]) || {};
        return `<tr data-go="${e[0]}" style="cursor:pointer"><td>${r.name || '#' + e[0]}</td><td style="color:${ECO_STC[e[5] | 0]}">${ECO_ST[e[5] | 0]}</td><td>${e[1]}/${e[2]}</td><td>${e[3]}/${e[4]}</td><td>${e[6] & 1 ? '🌾' : ''}${e[6] & 2 ? '⛏' : ''}</td><td>${e[7].length || ''}</td></tr>`;
      })
      .join(''),
    qs = rows
      .flatMap((e) => e[7].map((x, i) => [e[0], i, x]))
      .map(([id, i, x]) => `<div style="margin:2px 0"><small class="muted">${(regionOf(id) || {}).name || '#' + id}</small>${queueRow(x, `data-qc2="${id}:${i}"`)}</div>`)
      .join('');
  return `<div style="font-size:13px"><h3 style="margin:0 0 6px">🏛 Economia do país</h3>
<div class="muted" style="font-size:var(--fs2);line-height:1.5">🌾 Alimentos <b>${f[0]}</b>/${f[5]} (${sg(f[4] * 60)}/min${c[7] ? ' · <span style="color:#ff6a5a">estoque baixo: recrutar custa +50%</span>' : ''}) · 🔩 Ferro <b>${f[1]}</b> (${sg(f[7])}/min) · ⚫ Carvão <b>${f[2]}</b> (${sg(f[8])}/min) · 🪵 Madeira <b>${f[3]}</b> (${sg(f[9])}/min)<br>🪖 Reserva <b>${c[0]}</b>/${c[1]} · 👷 Civis <b>${c[2]}</b>/${c[3]} · 🌾 ${c[4]} fazendas · ⛏ ${c[5]} minas · ${c[6]} itens na fila</div>
<h4 style="margin:10px 0 4px">Filas (construção e recrutamento)</h4>${qs || '<div class="muted" style="font-size:var(--fs2)">Nada na fila.</div>'}
<h4 style="margin:10px 0 4px">Setores <small class="muted">(clique para ir ao setor)</small></h4>
<table style="width:100%;font-size:var(--fs2);border-collapse:collapse"><tr class="muted"><th align="left">Setor</th><th align="left">Estado</th><th align="left">Reserva</th><th align="left">Civis</th><th></th><th>Fila</th></tr>${sec}</table></div>`;
}
// aviso de clima no setor: 1 frio intenso, 2 seca
export const WX_ICON = {1: '🥶', 2: '🌵'};

// ---- custo de recrutar (precisa bater com ECO.rec em src/econ.js; há um teste que confere) ----
export const REC = {occGold: 1.5, civGold: 2.2, scarce: 1.5, food: 0.2, max: 4};
const f1 = (x) => (Math.round(x * 10) / 10).toString().replace('.', ',');
// w tropas pedidas num setor: primeiro a reserva (preço normal), o resto com civis (mais caros); setor ocupado e comida escassa encarecem tudo
export function recQuote(r, w, base, scarce) {
  const occ = r.est === 1 || !!r.occ,
    u = base * (occ ? REC.occGold : 1) * (scarce ? REC.scarce : 1),
    fr = Math.min(w, r.eres | 0),
    fc = Math.min(w - fr, r.eciv | 0);
  return {w, fr, fc, u, uc: u * REC.civGold, occ, scarce: !!scarce, cost: fr * u + fc * u * REC.civGold};
}
// quantas tropas saem de verdade e quanto custam nos setores selecionados (mesma conta do servidor: recSplit). want(r) = tropas pedidas no setor
export function recPlan(L, want, base, scarce, gold, food) {
  const P = {w: 0, n: 0, fr: 0, fc: 0, cost: 0, why: ''},
    lim = new Set(),
    items = [];
  for (const r of L) {
    const w = want(r);
    P.w += w;
    if ((r.eq || []).filter((x) => x[0] !== 'b').length >= REC.max) {
      lim.add('fila de recrutamento cheia (' + REC.max + ')');
      continue;
    }
    const q = recQuote(r, w, base, scarce);
    if (q.fr + q.fc < w) lim.add('acabaram os reservistas e civis disponíveis');
    items.push({r: q.fr, c: q.fc, u: q.u});
  }
  recSplit(items, gold, food, REC.civGold, REC.food).forEach(({fr, fc}, i) => {
    P.fr += fr;
    P.fc += fc;
    P.cost += (fr + fc * REC.civGold) * items[i].u;
  });
  if (P.fr + P.fc < items.reduce((a, x) => a + x.r + x.c, 0)) {
    const need = items.reduce((a, x) => a + (x.r + x.c * REC.civGold) * x.u, 0),
      troops = items.reduce((a, x) => a + x.r + x.c, 0);
    lim.add(gold / need <= food / (troops * REC.food) ? 'falta ouro' : 'falta comida');
  }
  P.n = P.fr + P.fc;
  P.why = [...lim].join('; ');
  return P;
}
// explicação do preço (dica do botão Recrutar e linha no painel do setor)
export function recTip(q) {
  const why = [q.occ ? 'setor ocupado ×' + f1(REC.occGold) : '', q.scarce ? 'comida escassa ×' + f1(REC.scarce) : ''].filter(Boolean).join(', ');
  return (
    '🪖 Reservistas: ' +
    f1(q.u) +
    ' de ouro cada' +
    ' · 👷 Civis: ' +
    f1(q.uc) +
    ' cada (×' +
    f1(REC.civGold) +
    ')' +
    (why ? ' · ' + why : '') +
    (q.w ? ' — este pedido: ' + q.fr + ' reservistas + ' + q.fc + ' civis = ' + Math.ceil(q.cost) + ' de ouro' : '')
  );
}
export function recLine(q) {
  const col = q.occ ? '#ffb86b' : '#a9aca4';
  return `<div class="rcost" style="font-size:var(--fs2);margin:2px 0 4px;color:${col}" title="${recTip(q)}"><b>Custo por tropa:</b> 🪖 ${f1(q.u)} <span style="opacity:.8">(reserva)</span> · 👷 ${f1(q.uc)} <span style="opacity:.8">(civil)</span>${q.occ ? ' · 🏴 ocupado: +50%' : ''}${q.scarce ? ' · 🌾 comida escassa: +50%' : ''}</div>`;
}
