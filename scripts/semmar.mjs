// Confere a lista de países sem mar (public/semmar.js) contra os dados do mapa. Uso: node scripts/semmar.mjs
import {SEM_MAR, CASPIO} from '../public/semmar.js';
import {NAMES} from '../public/data.js';
import {genWorld, seaPath} from '../public/world.js';
let bad = 0;
const fail = (m) => {
  bad++;
  console.log('✘', m);
};
const dup = SEM_MAR.filter((n, i) => SEM_MAR.indexOf(n) !== i);
if (dup.length) fail('nomes repetidos: ' + dup.join(', '));
for (const n of [...SEM_MAR, ...CASPIO]) if (!NAMES.includes(n)) fail('nome que não existe em NAMES (data.js): ' + n);
for (const n of CASPIO) if (SEM_MAR.includes(n)) fail(n + ' está em SEM_MAR e em CASPIO');

const {regions: R} = genWorld(3, 3, '');
const coastal = (name) => R.filter((r) => r.mod === NAMES.indexOf(name) + 1).some((r) => r.coastal && !r.lake); // margem de lago (só cruza o próprio lago) não é mar
for (const n of SEM_MAR) if (NAMES.includes(n) && coastal(n)) fail(n + ' está em SEM_MAR mas ainda tem setor litorâneo');
// país sem nenhuma célula de costa nos dados e que não está na lista: pode ser esquecimento
const forgotten = NAMES.filter((nm) => {
  const rs = R.filter((r) => r.mod === NAMES.indexOf(nm) + 1);
  return rs.length && rs.every((r) => r.coast.length === 0) && !SEM_MAR.includes(nm);
});
if (forgotten.length) console.log('ℹ sem costa nos dados e fora da lista (confirme se realmente têm mar): ' + forgotten.join(', '));
// têm mar na vida real, por um litoral estreito (SAIDA_MAR em world.js): porto e navio até o oceano, nos dois layouts
for (const wl of [3, 4]) {
  const {regions: L} = genWorld(3, wl, ''),
    de = (nm) => L.filter((r) => r.mod === NAMES.indexOf(nm) + 1 && r.coastal && !r.lake),
    longe = de('Brasil');
  for (const nm of ['Iraque', 'Saara Ocidental', 'Jordânia', 'Eslovênia', 'Gâmbia', 'Palestina'])
    if (!de(nm).some((a) => longe.some((b) => seaPath(L, a, b)))) fail(nm + ' deveria ter setor com saída para o oceano (layout ' + wl + ')');
}
// água isolada que só toca setores vizinhos não é litoral; mar e lago que leva mais longe continuam sendo
const setor = (n, pais) => R.find((r) => r.name === n && r.mod === NAMES.indexOf(pais) + 1);
for (const [n, pais, quer] of [
  ['Northern Areas', 'Paquistão', false],
  ['K.P.', 'Paquistão', false],
  ['Sind (Sul)', 'Paquistão', true],
  ['Malta', 'Malta', true],
  ['Semnan', 'Irã', true],
]) {
  const r = setor(n, pais);
  if (!r) fail('setor não encontrado: ' + n);
  else if (!!r.coastal !== quer) fail(n + (quer ? ' deveria' : ' não deveria') + ' ser litoral');
}
console.log(bad ? `\n${bad} problema(s)` : '✔ lista de países sem mar ok (' + SEM_MAR.length + ' países)');
process.exit(bad ? 1 : 0);
