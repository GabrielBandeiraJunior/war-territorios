// Contornos entre países, para as visões que pintam os setores com dados (recursos, clima, população...) e cobrem a cor dos países.
// As linhas de cada país ficam guardadas e só são retraçadas quando os setores dele mudam, poucos países por quadro.
// Um traçado por país (e não um só para o mundo): um traçado gigante deixa a placa de vídeo quase parada.
import {caixaCelulas, tracar} from './cerca.js';

const paises = new Map(); // país -> {chave, caminho, caixa: [x0, y0, x1, y1] em unidades do mundo}
let grade = null,
  quadro = -1;

function monta(chave, linhas, escala) {
  const caminho = new Path2D(),
    caixa = [Infinity, Infinity, -Infinity, -Infinity];
  for (const L of linhas)
    L.forEach(([x, y], i) => {
      const u = x / escala,
        v = y / escala;
      caminho[i ? 'lineTo' : 'moveTo'](u, v);
      caixa[0] = Math.min(caixa[0], u);
      caixa[1] = Math.min(caixa[1], v);
      caixa[2] = Math.max(caixa[2], u);
      caixa[3] = Math.max(caixa[3], v);
    });
  return {chave, caminho: linhas.length ? caminho : null, caixa};
}
// devolve os traçados dos países que aparecem na tela
export function divisas({grid, w, h, escala, regions, nations, NN, now, cam, cw, ch}) {
  if (!grid) return [];
  if (grid !== grade) {
    grade = grid;
    paises.clear();
  }
  if (now !== quadro) {
    quadro = now; // as cópias do mundo na tela usam o mesmo cálculo
    const fim = performance.now() + 6;
    for (let id = 1; id <= NN; id++) {
      const secs = nations[id]?.secs || [];
      let chave = secs.length + ':';
      for (const r of secs) chave += r.id + ',';
      const e = paises.get(id);
      if (e ? e.chave === chave : !secs.length) continue;
      if (performance.now() > fim) break; // o resto fica para os próximos quadros
      const linhas = tracar({grid, w, h, regions, mine: secs, inimigo: (r) => r.nat !== id, caixa: (r) => (escala > 1 ? r.fb : caixaCelulas(r, w)), eps: 1});
      paises.set(id, monta(chave, linhas, escala));
    }
  }
  const out = [];
  for (const {caminho, caixa: c} of paises.values())
    if (caminho && c[2] * cam.k + cam.x > 0 && c[0] * cam.k + cam.x < cw && c[3] * cam.k + cam.y > 0 && c[1] * cam.k + cam.y < ch) out.push(caminho);
  return out;
}
export const divisasInfo = () => ({paises: [...paises.values()].filter((p) => p.caminho).length});
