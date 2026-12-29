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
export const DUR = {max: 100, missile: 40, bomb: 40, rep: 0.5}; // perda por míssil e por bombardeio; rep: reparar custa metade do preço da parte perdida
export const durOf = (r, k) => (r[k] ? (r.dur?.[k] ?? DUR.max) : 0);
export const avarias = (r) => (r.dur ? OBRAS.filter((k) => durOf(r, k) > 0 && durOf(r, k) < DUR.max) : []);
// ouro para deixar inteiras as construções do setor (COST: preço de cada uma)
export const durCusto = (r, COST) => avarias(r).reduce((s, k) => s + Math.ceil((COST[k] * DUR.rep * (DUR.max - durOf(r, k))) / DUR.max), 0);
