// Fila de ordens e perfil do jogador. Uso: node scripts/fila.mjs
import {Game} from '../src/game.js';
import {filaNova, filaCancela, filaPasso, ataqueContra, FILA} from '../src/fila.js';
import {somaPartida} from '../public/perfil.js';
let bad = 0;
const t = (n, c, x = '') => {
  if (!c) {
    bad++;
    console.log('✘', n, x);
  } else console.log('✔', n);
};
const ev = [];
const mk = () => {
  const g = new Game(3, {bots: false, goal: 60, eco: true, warRule: false}, {emit: (to, m) => ev.push([to, m]), elim() {}});
  g.start();
  g.gt = 700;
  return g;
};
// um setor do país com dois vizinhos em linha, também dele
const linha = (g, n) => {
  for (const a of n.secs)
    for (const b of a.adj.map((i) => g.regions[i]))
      if (b.nat === n.id) for (const c of b.adj.map((i) => g.regions[i])) if (c.nat === n.id && c !== a && !a.adj.includes(c.id)) return [a, b, c];
  return null;
};
const roda = (g, s) => {
  for (let i = 0; i < s * 4; i++) g.step(0.25);
};
const achar = (g) => {
  for (const n of g.nations)
    if (n && n.id && n.alive && !n.neutral && n.secs.length > 6) {
      const l = linha(g, n);
      if (l) return [n, l];
    }
};
{
  const g = mk(),
    [n, [a, b, c]] = achar(g);
  n.human = 1;
  a.armies = 100;
  const antes = c.armies;
  t('inicia a fila', filaNova(g, n.id, [a.id, b.id, c.id], 0.5), JSON.stringify(ev.at(-1)));
  t('primeiro envio sai na hora', a.armies < 100);
  const s = JSON.parse(JSON.stringify(g.dump())),
    g2 = mk();
  g2.load(s);
  t('fila é salva com a partida', g2.rotas.length === 1);
  roda(g, 90);
  t('ao chegar, segue para o próximo', c.armies > antes && !g.rotas.length, [antes, c.armies, g.rotas.length].join(' '));
}
{
  const g = mk(),
    [n, [a, b, c]] = achar(g);
  n.human = 1;
  a.armies = 100;
  t('recusa origem alheia', !filaNova(g, n.id + 1, [a.id, b.id, c.id], 0.5));
  t('recusa fila curta', !filaNova(g, n.id, [a.id, b.id], 0.5));
  t('recusa fila longa demais', !filaNova(g, n.id, [a.id, ...Array.from({length: FILA.passos + 1}, (_, i) => (i % 2 ? a.id : b.id))], 0.5));
  t('recusa porcentagem inválida', !filaNova(g, n.id, [a.id, b.id, c.id], 0.33));
  t('recusa setor que não existe', !filaNova(g, n.id, [a.id, b.id, 999999], 0.5));
  filaNova(g, n.id, [a.id, b.id, c.id], 0.5);
  filaCancela(g, n.id);
  t('cancela', !g.rotas.length);
  filaNova(g, n.id, [a.id, b.id, c.id], 0.5);
  g.marches = [];
  b.nat = n.id + 1;
  g.rotaT = 0;
  filaPasso(g);
  t('interrompe se o destino não foi conquistado', !g.rotas.length);
}
{
  const g = mk(),
    [n, [a]] = achar(g),
    o = g.nations.find((x) => x && x.id && x !== n && x.alive && !x.neutral && !g.bloco(x.id, n.id));
  g.marches = [{nat: o.id, to: a.id, from: o.secs[0].id, n: 10}];
  t('percebe o ataque contra mim', ataqueContra(g, n.id) === g.marches[0]);
  t('não avisa quem ataca', !ataqueContra(g, o.id));
}
{
  const p = {jogos: 0, vitorias: 0, maior: 0, maiorPais: '', conq: 0, baixas: 0, paises: {}, feitas: []};
  somaPartida(p, {id: 'a', pais: 'Brasil', venceu: true, fatia: 0.41, conq: 10, baixas: 100});
  somaPartida(p, {id: 'a', pais: 'Brasil', venceu: true, fatia: 0.41, conq: 10, baixas: 100});
  somaPartida(p, {id: 'b', pais: 'Chile', venceu: false, fatia: 0.1, conq: 2, baixas: 5});
  t('perfil soma cada partida uma vez', p.jogos === 2 && p.vitorias === 1 && p.conq === 12 && p.baixas === 105);
  t('perfil guarda o maior império', p.maior === 0.41 && p.maiorPais === 'Brasil');
  t('perfil conta os países', p.paises.Brasil === 1 && p.paises.Chile === 1);
}
{
  const {tradutor, escolheIdioma, paises} = await import('../public/i18n.js');
  for (const l of ['en', 'es']) {
    const dic = (await import('../public/lang-' + l + '.js')).default,
      tr = tradutor({...paises(l), ...dic});
    t(l + ': dicionário completo o bastante', Object.keys(dic).length > 2200, Object.keys(dic).length);
    t(l + ': traduz texto exato com espaços', tr('  Criar sala ') === (l === 'en' ? '  Create room ' : '  Crear sala '), tr('  Criar sala '));
    t(
      l + ': traduz frase montada',
      tr('⚠ Alemanha está atacando Bavaria (12 tropas)!') === (l === 'en' ? '⚠ Germany is attacking Bavaria (12 troops)!' : '⚠ Alemania está atacando Bavaria (12 tropas)!'),
      tr('⚠ Alemanha está atacando Bavaria (12 tropas)!'),
    );
    t(l + ': não mexe em nome de gente', tr('Gabriel') === 'Gabriel' && tr('Mariana') === 'Mariana');
  }
  t('idioma salvo vale mais que o do navegador', escolheIdioma('es', 'en-US') === 'es' && escolheIdioma(null, 'pt-PT') === 'pt' && escolheIdioma(null, 'fr-FR') === 'en');
}
process.exit(bad ? 1 : 0);
