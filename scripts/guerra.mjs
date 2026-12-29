// Guerra total: gera a partida salva de teste scripts/cenarios/guerra-total.war (modo livre, você no Brasil).
// Todas as construções possíveis em todos os setores, todos os países em guerra com todos, pesquisas no máximo, cofres cheios,
// navios em todo litoral e mísseis, bombardeiros, artilharia e tropas já a caminho. É o pior caso para testar tela e servidor.
//   node scripts/guerra.mjs          gera o arquivo (refaça quando o mapa ou o formato das partidas salvas mudar)
//   node scripts/guerra.mjs medir    só mede: quantos ataques por minuto e quanto pesa cada passo do servidor
// Para jogar: copie o arquivo para a pasta "partidas" do servidor e use Continuar partida. Testes: node scripts/caos.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {Game, COST} from '../src/game.js';
import {mineOk, MINES} from '../src/econ.js';
import {TECH} from '../public/techs.js';

export const ARQ = path.join(import.meta.dirname, 'cenarios', 'gue1-m-1000000000000.war'),
  SALA = 'gue1',
  TOK = 'guerratotal0001';
const SEED = 77,
  CFG = {
    id: SALA,
    name: 'Guerra total',
    bots: true,
    sandbox: true,
    sb: {def: 1, ov: {}, inf: 1, spd: 1, god: 0},
    goal: 80,
    sc: '',
    style: 'pixels',
    fog: false,
    tl: 0,
    ext: true,
    cont: true,
    hb: false,
    mil: true,
    eco: true,
    ev: true,
    botsOnly: false,
    tutorial: false,
    diff: 'hard',
    vel: 1,
    wl: 4,
  };
export function monta() {
  const conta = {},
    g = new Game(SEED, {...CFG, sb: {...CFG.sb, ov: {}}, warRule: true}, {emit: (_, m) => (conta[m.t] = (conta[m.t] || 0) + 1), elim() {}});
  g.start();
  const eu = g.nations.find((n) => n && n.name === 'Brasil'),
    vivos = g.nations.filter((n) => n && n.alive && !n.neutral);
  eu.human = 1;
  eu.born = true;
  g.gt = 1200; // passou a trégua inicial e o prazo dos bots para mísseis e aviões
  for (const n of vivos) {
    n.lord = n.vasT = 0;
    n.allies.clear();
    n.gold = 5e5;
    for (const k of ['food', 'iron', 'coal', 'wood', 'oil']) n[k] = 5e4;
    for (const k in n.tech) n.tech[k] = TECH[k] ? TECH[k].cost.length : n.tech[k];
  }
  for (const m of [g.allyExp, g.allyAt, g.truces, g.newbies, g.naps, g.pacts]) m.clear();
  for (const r of g.regions) {
    if (g.nations[r.nat].neutral) continue;
    for (const k of [...Object.keys(COST), 'farm']) if (k !== 'port' || r.coastal) r[k] = true;
    for (const k of Object.keys(MINES)) r[k] = mineOk(r, k);
    r.mine = Object.keys(MINES).some((k) => r[k]);
    r.armies = r.nat === eu.id ? 500 : 60 + (r.id % 90);
    r.tk = r.art = 6;
  }
  for (const a of vivos) for (const b of vivos) if (a.id < b.id) g.startWar(a.id, b.id);
  g.refreshAI();
  for (const n of vivos) {
    n.warT = g.gt;
    const portos = n.secs.filter((r) => r.port && !r.lake);
    for (let i = 0; i < Math.min(4, portos.length); i++) g.buildShip(n.id, portos[(i * 7) % portos.length].id);
  }
  salva(g, vivos);
  return {g, eu, vivos, conta};
}
// uma rajada: cada país lança o que puder contra inimigos ao alcance
export function salva(g, vivos) {
  const alvo = (a, R) => {
    const c = g.regions.filter((d) => d.nat !== a.nat && d.nat > 0 && Math.hypot(d.cx - a.cx, d.cy - a.cy) < R);
    return c.length ? c[(g.rnd() * c.length) | 0] : null;
  };
  for (const n of vivos) {
    if (!n.alive) continue;
    for (let i = 0; i < 4; i++) {
      const a = n.secs[(g.rnd() * n.secs.length) | 0],
        m = a && alvo(a, 80),
        b = a && alvo(a, 45);
      if (m) g.launchMissile(n.id, m.id);
      if (b) g.launchAir(n.id, b.id, 'b');
    }
    for (const a of n.secs) {
      const d = a.adj.map((i) => g.regions[i]).find((x) => x.nat !== n.id && x.nat > 0);
      if (!d) continue;
      g.sendTroops(a, d, 0.5);
      g.bombard(n.id, d.id);
    }
  }
}
const direto = process.argv[1] && path.basename(process.argv[1]) === 'guerra.mjs';
if (direto && process.argv[2] === 'medir') {
  const {g, conta} = monta();
  console.log('no ar ao abrir:', {misseis: g.missiles.length, marchas: g.marches.length, batalhas: g.battles.length, navios: g.ships.length, guerras: g.wars.size});
  for (let m = 1; m <= 5; m++) {
    for (const k in conta) delete conta[k];
    const T = [];
    let pico = 0;
    for (let i = 0; i < 240; i++) {
      const t = performance.now();
      g.step(0.25);
      T.push(performance.now() - t);
      pico = Math.max(pico, g.missiles.length);
    }
    T.sort((a, b) => a - b);
    console.log(
      `min ${m}: passo médio ${(T.reduce((a, b) => a + b) / 240).toFixed(1)} ms, p95 ${T[228].toFixed(1)}, pior ${T[239].toFixed(0)}; países ${g.nations.filter((n) => n && n.alive).length}, no ar até ${pico}, marchas ${g.marches.length}, batalhas ${g.battles.length}, avisos ${conta.lg}, ms ${conta.ms}, ar ${conta.air || 0}, arty ${conta.arty || 0}`,
    );
  }
} else if (direto) {
  const {g, eu} = monta(),
    p = {id: 1, tok: TOK, name: 'Guerra', nat: eu.id, host: true, spec: false, played: true, here: 1},
    estado = {vz: 0, res: 0, cfg: CFG, seed: SEED, phase: 'play', selT: 0, nextId: 2, cr: 1, paused: false, players: [p], game: g.dump()},
    ver = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../package.json'), 'utf8')).version,
    head = {v: 1, id: SALA, at: 1e12, ver, name: CFG.name, sc: '', gt: Math.round(g.gt), pl: [['Guerra', eu.name]]};
  fs.mkdirSync(path.dirname(ARQ), {recursive: true});
  fs.writeFileSync(ARQ, Buffer.concat([Buffer.from(JSON.stringify(head) + '\n'), zlib.gzipSync(JSON.stringify(estado))]));
  console.log(`✔ ${path.relative(process.cwd(), ARQ)} (${(fs.statSync(ARQ).size / 1024).toFixed(0)} KB)`);
}
