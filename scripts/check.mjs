// Verificação automática em UM comando, com saída mínima (só o resumo e o que falhou).
//   npm run check        rápido: formato, sintaxe, semmar, lógica, guerra, marinha, ordens, regras, ciclo de vida
//   npm run check:ui     + navegador sem janela: layout, marinha, petróleo e todos os botões
//   npm run check:full   + npm test, cenários, erros de jogador, fuzz, modos, partida longa e multiplayer
//   npm run check:auto   só o que as mudanças desde a última publicação afetam (escolha.mjs); nomes extras forçam grupos: npm run check:auto -- foco
// Etapa que já passou com os mesmos arquivos é pulada e contada no resumo (memoria.mjs); TUDO=1 roda todas.
// As etapas rodam ao mesmo tempo (limite em par.mjs). SERIE=1 volta a rodar uma de cada vez.
import fs from 'node:fs';
import {exec, node, pool, MAXP} from './par.mjs';
import {escolhe} from './escolha.mjs';
import {anota, chave, jaPassou} from './memoria.mjs';
const lvl = process.argv[2] || 'fast';
const files = [
  'public/client.js',
  'public/world.js',
  'public/data.js',
  'src/index.js',
  'src/game.js',
  'src/econ.js',
  'src/navy.js',
  'src/land.js',
  ...fs
    .readdirSync('public')
    .filter((f) => f.endsWith('.js'))
    .map((f) => 'public/' + f),
  ...fs
    .readdirSync('local')
    .filter((f) => f.endsWith('.mjs'))
    .map((f) => 'local/' + f),
];
const syntax = async () => {
  for (const f of new Set(files)) {
    if (!fs.existsSync(f)) continue;
    const r = await node('--check', f);
    if (r.status) return {status: 1, out: f + '\n' + r.out};
    // janelas do navegador não têm o visual do jogo: use pergunta()/aviso() de public/dialogo.js
    const n =
      f.startsWith('public/') && f !== 'public/changelog.js'
        ? fs
            .readFileSync(f, 'utf8')
            .split('\n')
            .findIndex((l) => /(^|[^.\w'"`])(window\.)?(alert|confirm|prompt)\(/.test(l))
        : -1;
    if (n >= 0) return {status: 1, out: `erro: ${f}:${n + 1} usa alert/confirm do navegador`};
  }
  return {status: 0, out: ''};
};
const s = (nome, args, tipo = 'cpu') => ({nome, tipo, args, fn: () => node(...args.map((a, i) => (i ? a : 'scripts/' + a + '.mjs')))});
// grupos lidos do próprio e2e.mjs: grupo novo entra sozinho
const e2e = [...new Set([...fs.readFileSync('scripts/e2e.mjs', 'utf8').matchAll(/only === '(\w+)'/g)].map((m) => m[1]))].filter((g) => g !== 'layout');
// tipos: tela = navegador, rede = servidor com tempos curtos (poucos de cada vez, senão a lentidão vira falha falsa), cpu = o resto
const S = [];
if (lvl === 'full' || lvl === 'auto')
  S.push(
    // as mais longas primeiro, para não sobrar uma sozinha no fim
    ...[99, 7, 21, 'comum', 'sandbox'].map((x) => s('modos de sala: ' + x, ['modes', '3', '--parte=' + x])),
    ...[0, 1, 2, 3, 4, 5, 6].map((x) => s('cenário só-bots ' + (x + 1), ['scen', '1', '300', '--mapa=' + x])),
    s('simulação longa 1', ['test', '--longa=1']),
    s('simulação longa 2', ['test', '--longa=2']),
    ...['mp', 'mp2', 'mp3', 'rules-net', 'ux_ws'].map((x) => s('multiplayer pela rede: ' + x, ['rede', x], 'rede')),
    s('partida longa com guerra', ['longa']),
    s('ordens aleatórias e hostis', ['fuzz', '3', '12']),
    s('salas extremas 1', ['extremo', '300', '3', '8']),
    s('salas extremas 2', ['extremo', '310', '3', '8']),
    s('salas extremas 3', ['extremo', '320', '3', '8']),
    s('ações de jogadores (erros comuns)', ['ux']),
  );
if (lvl !== 'fast')
  S.push(
    ...[1, 2, 3, 4].map((x) => s('tela: layout ' + x, ['e2e', 'layout', x + '/4'], 'tela')),
    ...e2e.map((g) => s('tela: ' + g, ['e2e', g], 'tela')),
    s('todos os botões (PC e celular)', ['botoes'], 'tela'),
    s('recursos novos na tela', ['itens-ui'], 'tela'),
    s('mouse, teclado e toque', ['ui'], 'tela'),
  );
S.push(
  s('testes rápidos', ['test', '--quick']),
  {nome: 'formatação', tipo: 'cpu', fn: () => exec('npx prettier --check "public/*.js" "local/*.mjs" "src/*.js" "scripts/*.mjs"', [], true)},
  {nome: 'sintaxe', tipo: 'cpu', fn: syntax},
  s('países sem mar', ['semmar']),
  s('lógica', ['logic']),
  s('mesma semente, mesma partida', ['semente']),
  s('pesquisa e preparo militar', ['preparo']),
  s('guerra', ['war']),
  s('fila de ordens e perfil', ['fila']),
  s('batalhas até 10 s', ['battle']),
  s('registro de batalhas', ['batalhas']),
  s('velocidade e bots', ['velocidade']),
  s('marinha e petróleo', ['navy']),
  s('tanques e artilharia', ['land']),
  s('passagem e avisos de guerra', ['passagem']),
  s('movimento de tropas', ['move']),
  s('travessia automática por porto', ['porto']),
  s('ordens do servidor e rotas', ['orders'], 'rede'),
  s('regras do jogo', ['rules']),
  s('névoa, limite de tempo e erros', ['itens']),
  s('ciclo de vida do servidor', ['lifecycle'], 'rede'),
  s('salvar e continuar partida', ['salvar'], 'rede'),
  s('contas', ['contas']),
  s('salvamentos difíceis', ['salvar2'], 'rede'),
);
if (lvl === 'auto') {
  const {quer, motivo} = escolhe(process.argv.slice(3));
  console.log(motivo);
  S.splice(0, S.length, ...S.filter((j) => quer(j)));
}
const total = S.length;
for (const j of S) j.k = chave(j);
S.splice(0, S.length, ...S.filter((j) => !jaPassou(j.k)));
if (S.length < total) console.log(`${total - S.length} de ${total} etapas já passaram com estes mesmos arquivos: puladas`);
let bad = 0;
const t0 = Date.now();
const denovo = [];
const mostra = (j, r, seg) => {
  const {nome} = j;
  if (r.status === 0) {
    anota(j, j.k);
    return console.log(`✔ ${nome} (${seg}s)`);
  }
  if (j.tipo === 'tela' || j.tipo === 'rede') denovo.push({...j, nome: nome + ' [2ª vez, sozinha]', tipo: 'de novo'});
  bad++;
  const all = r.out.trim().split('\n'),
    txt = all.filter((l) => /✘|FALHOU|Error|erro|warn|falh|×/.test(l));
  console.log(`✘ ${nome} (${seg}s)`);
  console.log(
    (txt.length ? txt : all.slice(-15))
      .slice(0, 25)
      .map((l) => '    ' + l)
      .join('\n'),
  );
};
await pool(S, mostra, {max: process.env.SERIE ? 1 : MAXP, lim: {tela: +process.env.TELA || 4, rede: +process.env.REDE || 3}});
// telas e etapas de rede que falharam repetem uma por vez: com o PC lotado o navegador passa dos prazos; se falhar de novo, é defeito
for (const j of denovo.splice(0)) await pool([j], (k, r, seg) => (r.status === 0 && bad--, mostra(k, r, seg), r.status !== 0 && bad--), {max: 1});
// sozinho no fim: enche o servidor de propósito e mede se ele continua respondendo
if (lvl === 'full') {
  const A = [s('servidor sob abuso', ['abuso'], 'rede')].filter((j) => !jaPassou((j.k = chave(j))));
  S.push(...A);
  await pool(A, mostra, {max: 1, lim: {}});
}
console.log(`\n${bad ? '✘ ' + bad + ' etapa(s) com falha' : '✔ tudo certo'} — ${S.length} etapas rodadas em ${Math.round((Date.now() - t0) / 1000)}s`);
process.exit(bad ? 1 : 0);
