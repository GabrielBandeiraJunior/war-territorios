// Durabilidade das construções: mísseis e bombas tiram uma parte; em 0% a construção é destruída e precisa ser feita de novo.
// Avariada, funciona normalmente e pode ser reparada com o setor (reconstruct). Os métodos entram na classe Game.
import {OBRAS, OBRA_NOME, durOf} from '../public/obras.js';

export const obraMethods = {
  // tira d de durabilidade das construções indicadas; devolve as destruídas e as que restaram avariadas
  obraDano(r, d, quais = OBRAS) {
    const fim = [],
      resta = [];
    for (const k of quais) {
      if (!r[k]) continue;
      const v = durOf(r, k) - d;
      if (v > 0) {
        (r.dur ||= {})[k] = v;
        resta.push(k);
      } else {
        r[k] = false;
        this.obraNova(r, k);
        fim.push(k);
      }
    }
    return {fim, resta};
  },
  // construção nova (ou perdida): esquece a avaria antiga
  obraNova(r, k) {
    if (!r.dur) return;
    delete r.dur[k];
    if (!Object.keys(r.dur).length) r.dur = null;
  },
  // depois de uma conquista: some a avaria do que não existe mais
  obraLimpa(r) {
    for (const k of OBRAS) if (!r[k]) this.obraNova(r, k);
  },
  obraTxt(r, {fim, resta}) {
    const l = (a) => a.map((k) => OBRA_NOME[k]).join(', '),
      p = [];
    if (fim.length) p.push('destruiu ' + l(fim));
    if (resta.length) p.push('avariou ' + resta.map((k) => OBRA_NOME[k] + ' (' + durOf(r, k) + '%)').join(', '));
    return p.join(' e ');
  },
  // [id, {construção: %}] dos setores com avaria (v: névoa)
  obraRows(v) {
    const out = [];
    for (const r of this.regions) if (r.dur && (!v || v[r.id])) out.push([r.id, r.dur]);
    return out;
  },
};
