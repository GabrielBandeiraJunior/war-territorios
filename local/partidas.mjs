// Partidas salvas neste PC (pasta "partidas"): salvamento automático, botão Salvar e "Continuar partida".
// Arquivo .war = uma linha JSON com o resumo (para a lista) + o estado da sala comprimido (gzip).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {HOME, VERSION} from './config.mjs';
import {S} from './state.mjs';

export const DIR = path.join(HOME, 'partidas');
const KEEP = 5; // de cada partida: os 5 últimos manuais e os 5 últimos automáticos
const AUTO_MS = +process.env.WAR_AUTO_MS || 5 * 60000; // o automático mais novo é atualizado no lugar por 5 min; depois nasce outro
const FILE = /^([a-z0-9]{3,12})-([am])-(\d{13})\.war$/;
const MAX_STATE = 64 * 1048576;

const files = (id) => {
  try {
    return fs
      .readdirSync(DIR)
      .map((f) => FILE.exec(f))
      .filter((m) => m && (!id || m[1] === id))
      .map((m) => ({f: m[0], id: m[1], kind: m[2], at: +m[3]}))
      .sort((a, b) => b.at - a.at);
  } catch {
    return [];
  }
};
const rm = (f) => {
  try {
    fs.rmSync(path.join(DIR, f), {force: true});
  } catch {}
};
// uma partida continuada em que ninguém entrou não regrava nada (senão todos virariam "ausentes" e ganhariam proteção na próxima)
const canSave = (o) => !!(o && o.cfg && !o.cfg.tutorial && o.phase === 'play' && o.game && o.game.started && [...o.players.values()].some((p) => p.on || p.leftGt !== undefined));

// automático em uso de cada sala. Só se escreve por cima do que ESTA sessão criou: continuar um salvo antigo não apaga o mais novo
const atual = new Map();
export const retomada = (id) => atual.delete(id);

// grava o estado já comprimido; escreve ao lado e troca de nome, para uma queda de energia não estragar o salvo anterior
function write(o, kind, gz) {
  const id = o.cfg.id,
    now = Date.now(),
    last = kind === 'a' && atual.get(id),
    f = last && now - last.at < AUTO_MS ? last.f : `${id}-${kind}-${now}.war`,
    N = o.game.nations;
  const head = {
    v: 1,
    id,
    at: now,
    ver: VERSION,
    name: o.cfg.name,
    sc: o.cfg.sc,
    gt: Math.round(o.game.gt / (o.cfg.vel || 1)) /* tempo de relógio */,
    pl: [...o.players.values()].filter((p) => p.played || p.nat).map((p) => [p.name, p.nat && N[p.nat] ? N[p.nat].name : '']),
  };
  fs.mkdirSync(DIR, {recursive: true});
  const tmp = path.join(DIR, f + '.tmp'),
    fd = fs.openSync(tmp, 'w');
  try {
    fs.writeSync(fd, JSON.stringify(head) + '\n');
    fs.writeSync(fd, gz);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmp, path.join(DIR, f));
  if (kind === 'a' && f !== (last && last.f)) atual.set(id, {f, at: now});
  for (const x of files(id)
    .filter((y) => y.kind === kind)
    .slice(KEEP))
    rm(x.f);
  return f;
}

// a sala gravou o estado dela (a cada 30 s e em cada entrada/saída): vira o salvamento automático
export function autoSave(o, z) {
  try {
    if (canSave(o)) write(o, 'a', Buffer.from(z));
    else if (o && o.cfg && o.phase === 'over') for (const x of files(o.cfg.id)) if (x.kind === 'a') rm(x.f); // a partida terminou
  } catch (e) {
    console.error('salvamento automático falhou:', e);
  }
}
// na hora, sem esperar nada (botão Salvar e servidor fechando)
export function saveNow(o, kind = 'a') {
  if (!canSave(o)) return null;
  return write(o, kind, zlib.gzipSync(JSON.stringify(o.foto())));
}
// salva só se há algo novo: sala vazia já foi gravada quando o último saiu (um processo antigo parado não pode gravar por cima do progresso novo)
export const guarda = (o) => (o.connected() > 0 || [...o.players.values()].some((p) => p.leftGt !== undefined && Date.now() - p.leftAt < 5000) ? saveNow(o) : null);
export function flushAll() {
  for (const id of S.env.ROOM ? S.env.ROOM.ids() : []) {
    try {
      guarda(S.env.ROOM.raw(id));
    } catch (e) {
      console.error('não salvei a sala ' + id + ':', e);
    }
  }
}

const split = (f) => {
  if (!FILE.test(f)) throw new Error('arquivo inválido');
  const b = fs.readFileSync(path.join(DIR, f)),
    i = b.indexOf(10);
  return {head: JSON.parse(b.toString('utf8', 0, i)), gz: b.subarray(i + 1)};
};
export function list() {
  const out = [];
  for (const x of files()) {
    try {
      const {head} = split(x.f);
      out.push({...head, f: x.f, auto: x.kind === 'a'});
    } catch {} // arquivo estragado: fica fora da lista
  }
  return out.sort((a, b) => b.at - a.at);
}
export function read(f) {
  const {head, gz} = split(f);
  return {head, state: JSON.parse(zlib.gunzipSync(gz, {maxOutputLength: MAX_STATE}).toString('utf8'))};
}
export const remove = (f) => FILE.test(f) && (rm(f), true);
