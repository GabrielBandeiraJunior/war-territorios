// Roda vários scripts de teste ao mesmo tempo, sem lotar o computador. Usado por check.mjs, scen.mjs e modes.mjs.
import {spawn} from 'node:child_process';
import os from 'node:os';
// um processo por núcleo real (16 lógicos = 8): com mais, cada etapa só fica mais lenta (medido); PAR=n muda o limite
export const MAXP = Math.max(1, +process.env.PAR || Math.max(2, Math.floor(os.cpus().length / 2)));
export const exec = (cmd, args, shell = false) =>
  new Promise((ok) => {
    let out = '';
    const p = spawn(cmd, args, {shell, windowsHide: true});
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('error', (e) => ok({status: 1, out: out + '\n' + e}));
    p.on('close', (c) => ok({status: c === null ? 1 : c, out}));
  });
export const node = (...args) => exec(process.execPath, args);
// jobs: {fn, tipo}. Começam na ordem da lista; lim limita quantos do mesmo tipo rodam juntos (ex.: navegador)
export function pool(jobs, done = () => {}, {max = MAXP, lim = {}} = {}) {
  return new Promise((ok) => {
    const fila = [...jobs],
      vivos = {};
    let n = 0;
    const next = () => {
      if (!fila.length && !n) return ok();
      while (n < max) {
        const i = fila.findIndex((j) => (vivos[j.tipo] || 0) < (lim[j.tipo] ?? Infinity));
        if (i < 0) return;
        const j = fila.splice(i, 1)[0],
          t0 = Date.now();
        n++;
        vivos[j.tipo] = (vivos[j.tipo] || 0) + 1;
        Promise.resolve()
          .then(j.fn)
          .catch((e) => ({status: 1, out: String((e && e.stack) || e)}))
          .then((r) => {
            n--;
            vivos[j.tipo]--;
            done(j, r, Math.round((Date.now() - t0) / 1000));
            next();
          });
      }
    };
    next();
  });
}
// o próprio script em partes simultâneas: junta as saídas na ordem e soma as falhas
export async function emPartes(arquivo, partes) {
  const res = [];
  await pool(
    partes.map((args, i) => ({i, fn: () => node(arquivo, ...args)})),
    (j, r) => (res[j.i] = r),
  );
  for (const r of res) console.log(r.out.trim());
  const bad = res.filter((r) => r.status).length;
  console.log(`\n${bad ? '✘ ' + bad + ' parte(s) com falha' : '✔ ' + res.length + ' partes sem falha'}`);
  process.exit(bad ? 1 : 0);
}
