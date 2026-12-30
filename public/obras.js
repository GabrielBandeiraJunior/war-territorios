// Durabilidade das construções. Usado pelo servidor (src/obras.js) e pela tela.
// r.dur guarda só as avariadas: {fort: 60} = fortaleza com 60%. Sem registro, a construção está inteira.
export const OBRAS = ['rail', 'fort', 'port', 'silo', 'aa', 'radar', 'air', 'fab', 'uni'];
export const OBRA_NOME = {
  rail: 'trilho',
  fort: 'fortaleza',
  port: 'porto',
  silo: 'silo',
  aa: 'antiaéreo',
  radar: 'radar',
  air: 'aeroporto',
  fab: 'fábrica estatal',
  uni: 'universidade',
};
export const DUR = {max: 100, missile: 100 / 3, bomb: 100 / 3, conq: 100 / 3, rep: 0.5}; // perda por míssil, bombardeio e conquista (3 mísseis destroem); rep: reparar custa metade do preço da parte perdida
export const durOf = (r, k) => (r[k] ? (r.dur?.[k] ?? DUR.max) : 0);
// 0..1: quanto a construção rende (0 se não existe)
export const durK = (r, k) => durOf(r, k) / DUR.max;
// só trilho inteiro transporta na hora: avariado, fica cortado até o reparo
export const trilhoOk = (r) => !!r.rail && durOf(r, 'rail') >= DUR.max;
export const avarias = (r) => (r.dur ? OBRAS.filter((k) => durOf(r, k) > 0 && durOf(r, k) < DUR.max) : []);
// ouro para deixar inteiras as construções do setor (COST: preço de cada uma)
export const durCusto = (r, COST) => avarias(r).reduce((s, k) => s + Math.ceil((COST[k] * DUR.rep * (DUR.max - durOf(r, k))) / DUR.max), 0);
