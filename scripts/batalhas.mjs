// Registro de batalhas (src/batalhas.js): as contas fecham, o empate segue o terreno, sobrevive ao salvamento e cobre os ataques sem tropas. node scripts/batalhas.mjs
import {gzipSync} from 'node:zlib';
import {Game} from '../src/game.js';
let bad = 0;
const t = (n, c, x = '') => {
  console.log((c ? '✔ ' : '✘ FALHOU: ') + n, c ? '' : x);
  if (!c) bad++;
};
const h = {emit() {}, elim() {}},
  novo = () => new Game(11, {wl: 4, bots: true, goal: 100, diff: 'hard', eco: true, ev: true}, h);
const g = novo();
g.start();
for (let i = 0; i < 240 * 4; i++) g.step(0.25);
const linhas = (txt) => {
  const l = txt.replace(/\r/g, '').split('\n'),
    i = l.findIndex((x) => x.startsWith('nº\t')),
    c = l[i].split('\t');
  return l
    .slice(i + 1)
    .filter(Boolean)
    .map((x) => Object.fromEntries(x.split('\t').map((v, j) => [c[j], v])));
};
const L = linhas(g.btlArquivo('teste')),
  B = L.filter((x) => x.tipo === 'batalha');
t('registrou batalhas de vários países', B.length > 200 && new Set(B.map((x) => x.atacante)).size > 10, B.length);
t('as contas de todas fecham', !B.some((x) => x.conta !== 'ok'), JSON.stringify(B.filter((x) => x.conta !== 'ok').slice(0, 3)));
t('terreno, setor e resultado em todas', !B.some((x) => !x.terreno || !x.setor || !x.resultado || !x.defensor));
const conq = B.filter((x) => /^conquistou|sufocou/.test(x.resultado)).length,
  st = g.st.reduce((s, x) => s + ((x && x.conq) || 0), 0);
t('conquistas batem com as estatísticas', B.filter((x) => x.resultado.startsWith('conquistou')).length === st, conq + ' x ' + st);
for (const [T, p] of [
  ['Planície', 0.5],
  ['Floresta', 0.65],
  ['Montanha', 0.875],
]) {
  const l = B.filter((x) => x.terreno === T),
    d = l.reduce((s, x) => s + +x['empates p/ defensor'], 0),
    n = d + l.reduce((s, x) => s + +x['empates p/ atacante'], 0),
    m = 4 * Math.sqrt((p * (1 - p)) / Math.max(1, n));
  t(`empates em ${T}: ${((100 * d) / n).toFixed(1)}% para o defensor (esperado ${p * 100}%, ${n} empates)`, n > 50 && Math.abs(d / n - p) < m);
}
// salvar e abrir: o registro e a luta em curso continuam
{
  const foto = JSON.parse(JSON.stringify(g.dump())),
    g2 = novo();
  g2.start();
  g2.load(foto);
  t('volta igual depois de salvar', g2.btlN === g.btlN && g2.btl.join() === g.btlCorta(600).join() && JSON.stringify(g2.battles) === JSON.stringify(foto.battles));
  const cheio = {...foto, btl: [600, Array.from({length: 600}, (_, i) => g.btl[i % g.btl.length])]};
  const kb = gzipSync(JSON.stringify(cheio)).length / 1024;
  t(`salvamento cheio cabe no limite de 128 KB do site (${kb.toFixed(0)} KB)`, kb < 100);
  delete foto.btl;
  g2.load(foto);
  t('salvo antigo, sem registro, abre vazio', g2.btl.length === 0 && g2.btlN === 0);
}
// lotado: as batalhas de jogadores ficam
{
  const g3 = novo();
  g3.btl = Array.from({length: 50}, (_, i) => i + 1 + (i % 10 ? '\tbot\t' : '\tjogador\t'));
  const c = g3.btlCorta(8);
  t('sem espaço, saem primeiro as de bots', c.length === 8 && c.filter((x) => x.includes('jogador')).length === 5 && parseInt(c[0]) === 1, c.join());
  t(
    'só jogadores quando não cabe mais nada',
    g3.btlCorta(5).every((x) => x.includes('jogador')),
  );
}
// ataques sem tropas, recuo e paz
{
  const [A, D] = g.nations.filter((n) => n && n.alive && !n.neutral && n.secs.length > 2),
    r = D.secs.find((x) => !x.rebel),
    ult = () =>
      linhas(g.btlArquivo())
        .filter((x) => x['nº'] !== '-')
        .at(-1);
  g.peace = () => false;
  g.missileLand({k: 'b', to: r.id, nat: A.id, def: D.id, hit: true});
  t('bombardeio', ult().tipo === 'bombardeio' && ult().defensor === D.name);
  g.missileLand({to: r.id, nat: A.id, def: D.id, hit: false});
  t('míssil abatido', ult().tipo === 'míssil' && /abatido/.test(ult().resultado));
  g.battles = [{from: A.secs[0].id, to: r.id, n: 20, nat: A.id, timer: 0}];
  g.retreat(A.id, r.id);
  t('recuo', ult().resultado === 'recuou' && ult()['sobrou atacante'] === '20' && ult().conta === 'ok');
  g.battles = [{from: A.secs[0].id, to: r.id, n: 20, nat: A.id, timer: 0}];
  g.stopFights(A.id, D.id);
  t('paz no meio da luta', /paz/.test(ult().resultado));
  r.armies = 50;
  for (const [n, re] of [
    [30, /^repelido/],
    [90, /^conquistou/],
  ]) {
    g.battles = [{from: A.secs[0].id, to: r.id, n, nat: A.id, timer: 0}];
    r.sg = {own: A.id, D0: 50, t0: 0};
    g.settleSiege(r);
    t('cerco decidido pelo número: ' + n, re.test(ult().resultado) && ult().conta === 'ok', JSON.stringify(ult()));
  }
}
process.exit(bad ? 1 : 0);
