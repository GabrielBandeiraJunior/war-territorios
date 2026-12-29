// Pesquisa: árvore de tecnologia e o que cada país já traz pesquisado ("Preparo militar real"). Usado pelo servidor (src/game.js) e pela tela.
// 3 níveis por ramo; cost = pontos de pesquisa de cada nível. m/r/a: alcance (R), recarga (cd) e abate (chance) por nível, a partir do 0.
// i/b/d/l/f: k = efeito de CADA nível.
export const TECH = {
  i: {name: 'Infantaria', cost: [60, 140, 260], k: 0.06}, // menos baixas, atacando ou defendendo
  b: {name: 'Blindados', cost: [60, 140, 260], k: 0.05}, // menos baixas ao atacar
  d: {name: 'Defesa', cost: [60, 140, 260], k: 0.05}, // menos baixas ao defender
  l: {name: 'Logística', cost: [60, 140, 260], k: 0.08}, // marcha mais rápida (por terra e por mar)
  f: {name: 'Indústria militar', cost: [60, 140, 260], k: 0.05}, // recrutar custa menos ouro
  m: {name: 'Mísseis', cost: [60, 140, 260], R: [60, 72, 86, 100], cd: [25, 21, 17, 13]},
  r: {name: 'Radar', cost: [60, 140, 260], R: [35, 45, 58, 72]},
  a: {name: 'Antiaéreo', cost: [60, 140, 260], R: [14, 18, 22, 28], chance: [0, 0.075, 0.15, 0.225]}, // +50% (v1.19); alcance em células de 0,5° (~55 km): defesa regional, não continental
};
export const TECH_KEYS = Object.keys(TECH);

// nomes da época: em 1803 não há blindados
const ERA = {
  nap: {b: 'Cavalaria', l: 'Intendência', f: 'Manufaturas'},
  ww1: {b: 'Artilharia'},
};
export const techName = (k, sc) => (ERA[sc] && ERA[sc][k]) || TECH[k].name;

// Preparo inicial por cenário: 'letra + nível'. País fora da lista começa do zero.
// São ESTIMATIVAS de jogo (não há tabela oficial): seguem a fama e o material de cada exército. Cada país tem perfil próprio:
// a Suíça, por exemplo, só tem defesa. Os nomes são os dos países no jogo (conferidos em scripts/rules.mjs).
const T = {
  '': {
    'Estados Unidos': 'i2 b2 l3 m2 r2 a2 f1',
    Rússia: 'm3 a2 b2 d2 r1 f1',
    China: 'f3 m2 r2 i1 b1 a1',
    Israel: 'a3 r2 i2 d1',
    'Coreia do Norte': 'm2 d1',
    Brasil: 'i1 l1 f1',
    Suíça: 'd3',
    'Reino Unido': 'i2 l2 r2 b1 d1 m1 a1',
    França: 'i2 l2 m2 b1 r1 a1 f1',
    Alemanha: 'b2 a2 f2 i1 d1 r1',
    Japão: 'd2 r2 a2 i1 l1 f1',
    'Coreia do Sul': 'b2 f2 i1 m1 r1 a1',
    Índia: 'm2 i1 b1 d1 r1 a1',
    Turquia: 'i2 b1 d1 r1 f1',
    Itália: 'i1 b1 l1 r1 a1 f1',
    Ucrânia: 'd3 i2 a1',
    Irã: 'm2 d2 f1',
    Taiwan: 'd2 a2 r1',
    Paquistão: 'm2 i1 d1',
    Polônia: 'b2 i1 d1',
    Finlândia: 'd3 i1',
    Suécia: 'd2 r1 f1',
    Singapura: 'i1 d1 r1 a1',
    Canadá: 'l2 i1',
    Austrália: 'i1 l1 r1',
    Espanha: 'i1 l1 r1',
    'Países Baixos': 'l1 r1 a1',
    Egito: 'i1 b1 a1',
    'Arábia Saudita': 'm1 r1 a1',
    'Emirados Árabes Unidos': 'i1 r1 a1',
    Vietnã: 'd2 i1',
    Noruega: 'd1 r1',
    Grécia: 'b1 d1',
    Argélia: 'b1 a1',
    Bielorrússia: 'b1 a1',
    'África do Sul': 'i1 f1',
    Afeganistão: 'd2',
    Áustria: 'd1',
    Cuba: 'd1',
    Romênia: 'd1',
    Bulgária: 'd1',
    Estônia: 'd1',
    Letônia: 'd1',
    Lituânia: 'd1',
    Armênia: 'd1',
    Geórgia: 'd1',
    Síria: 'd1',
    Iêmen: 'd1',
    Líbano: 'd1',
    Eritreia: 'd1',
    Dinamarca: 'i1',
    Portugal: 'i1',
    Indonésia: 'i1',
    Tailândia: 'i1',
    Filipinas: 'i1',
    Malásia: 'i1',
    Mianmar: 'i1',
    Bangladesh: 'i1',
    'Sri Lanka': 'i1',
    Nepal: 'i1',
    Iraque: 'i1',
    Jordânia: 'i1',
    Azerbaijão: 'i1',
    Uzbequistão: 'i1',
    Etiópia: 'i1',
    Nigéria: 'i1',
    Angola: 'i1',
    Sudão: 'i1',
    'RD Congo': 'i1',
    México: 'i1',
    Colômbia: 'i1',
    Peru: 'i1',
    Chile: 'i1',
    Argentina: 'i1',
    Marrocos: 'b1',
    Hungria: 'b1',
    Tchéquia: 'f1',
    Bélgica: 'l1',
    Cazaquistão: 'l1',
    'Nova Zelândia': 'l1',
    Sérvia: 'a1',
    Venezuela: 'a1',
    Kuwait: 'a1',
    Catar: 'a1',
  },
  // 1938: tanques, radar e antiaéreo existem; mísseis não
  ww2: {
    'Alemanha (Terceiro Reich)': 'b3 i2 f2 l1 r1 a1',
    'Reino Unido': 'l2 r2 a2 i1 f1',
    'União Soviética': 'b2 d2 f2 i1',
    'Estados Unidos': 'f3 l2 r1',
    Japão: 'i2 l2 b1 f1',
    França: 'd3 i1 b1',
    Itália: 'i1 b1 l1',
    Suíça: 'd3',
    Finlândia: 'd3',
    Tchecoslováquia: 'd2 f2',
    Bélgica: 'd2',
    Grécia: 'd2',
    Espanha: 'i2',
    Polônia: 'i1 b1',
    China: 'i1 d1',
    Suécia: 'd1 f1',
    Canadá: 'l1 f1',
    Austrália: 'i1 l1',
    'Países Baixos': 'l1 r1',
    Iugoslávia: 'd1',
    Turquia: 'd1',
    Hungria: 'b1',
    Romênia: 'i1',
    Bulgária: 'i1',
    Brasil: 'i1',
    Argentina: 'i1',
    México: 'i1',
    'Nova Zelândia': 'i1',
    'África do Sul': 'i1',
    Noruega: 'l1',
    'Manchukuo (Estado fantoche japonês)': 'f1',
  },
  // 1914: b = artilharia
  ww1: {
    'Império Alemão': 'b3 i2 l2 f2 d1',
    França: 'i2 b2 d2 l1 f1',
    'Reino Unido': 'l3 i2 f2 b1',
    'Áustria-Hungria': 'b2 i1 l1',
    Japão: 'i2 b1 l1',
    'Estados Unidos': 'f3 l1',
    Sérvia: 'i2 d2',
    'Império Russo': 'i1 b1 d1',
    'Império Otomano': 'd2 i1',
    Suíça: 'd3',
    Bélgica: 'd2',
    Etiópia: 'd2',
    Bulgária: 'i2',
    Itália: 'b1 d1',
    'Países Baixos': 'd1 l1',
    Suécia: 'd1 f1',
    Montenegro: 'd1',
    Dinamarca: 'd1',
    Noruega: 'l1',
    Espanha: 'i1',
    Romênia: 'i1',
    Grécia: 'i1',
    Portugal: 'i1',
    China: 'i1',
    Brasil: 'i1',
    Argentina: 'i1',
    Chile: 'i1',
    México: 'i1',
    Austrália: 'i1',
    Canadá: 'i1 l1',
    'Nova Zelândia': 'i1',
    'África do Sul': 'i1',
  },
  // 1803: b = cavalaria
  nap: {
    França: 'i3 b2 l2 f1',
    'Reino Unido': 'l3 f3 i1 d1',
    Prússia: 'i2 b2 l1',
    'Império Russo': 'b2 d2 i1',
    'Monarquia Habsburgo': 'i2 b1 d1',
    'Confederação Suíça': 'd3',
    Espanha: 'i1 d1 l1',
    'Japão (Xogunato Tokugawa)': 'd2',
    'Confederação Maratha': 'b2',
    'China (Dinastia Qing)': 'd1 f1',
    'Império Otomano': 'b1 d1',
    'Confederação Sikh': 'i1 b1',
    'Sacro Império (estados alemães)': 'i1 d1',
    Suécia: 'i1 d1',
    'Dinamarca-Noruega': 'd1 l1',
    Portugal: 'd1 l1',
    'República Batava': 'l1 f1',
    'Estados Unidos': 'l1 f1',
    'Eleitorado da Baviera': 'i1',
    'Reino de Nápoles': 'i1',
    'República Italiana': 'i1',
    'Sultanato de Mysore': 'i1',
    Mianmar: 'i1',
    Tailândia: 'i1',
    'Pérsia (Qajar)': 'b1',
    'Império Durrani': 'b1',
    'Canatos da Ásia Central': 'b1',
    'Primeiro Emirado Saudita': 'b1',
    Marrocos: 'b1',
    'Coreia (Joseon)': 'd1',
    Vietnã: 'd1',
    Etiópia: 'd1',
    Nepal: 'd1',
    'Piemonte-Sardenha': 'd1',
  },
};
export const TECH_INI = T;
export const noTech = () => Object.fromEntries(TECH_KEYS.map((k) => [k, 0]));
// o que o país já traz pesquisado no cenário
export function startTech(name, sc) {
  const t = noTech(),
    L = T[sc || ''] || {};
  if (Object.hasOwn(L, name)) for (const x of L[name].split(' ')) t[x[0]] = +x[1];
  return t;
}
// na rede vai só a lista de níveis, na ordem de TECH_KEYS
export const packTech = (t) => TECH_KEYS.map((k) => t[k] | 0);
export const unpackTech = (a) => Object.fromEntries(TECH_KEYS.map((k, i) => [k, (a && a[i]) | 0]));
// fração das baixas que o país evita, atacando ou defendendo
export const saveK = (t, atk) => (t ? (t.i | 0) * TECH.i.k + (atk ? (t.b | 0) * TECH.b.k : (t.d | 0) * TECH.d.k) : 0);
export const recK = (t) => 1 - (t ? t.f | 0 : 0) * TECH.f.k; // custo de recrutar
export const marchK = (t) => 1 + (t ? t.l | 0 : 0) * TECH.l.k; // velocidade das tropas
export const techTxt = (t, sc) =>
  TECH_KEYS.filter((k) => t[k] > 0)
    .sort((x, y) => t[y] - t[x])
    .map((k) => techName(k, sc) + ' ' + t[k])
    .join(' · ');
