// Durabilidade das construções: mísseis e bombas tiram uma parte; em 0% a construção é destruída e precisa ser feita de novo.
// Avariada, rende menos e pode ser reparada com o setor (reconstruct). Os métodos entram na classe Game.
import {OBRAS, OBRA_NOME, DUR, durOf} from '../public/obras.js';

export const obraMethods = {
  // tira d de durabilidade das construções indicadas; devolve as destruídas e as que restaram avariadas
  obraDano(r, d, quais = OBRAS) {
    const fim = [],
      resta = [];
    for (const k of quais) {
      if (!r[k]) continue;
      const v = Math.round((durOf(r, k) - d) * 100) / 100;
      if (v >= 1) {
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
  // conquista: tudo passa ao novo dono, avariado em um terço (nunca abaixo de um terço: conquistar não destrói)
  obraConquista(r) {
    for (const k of OBRAS) {
      if (!r[k]) this.obraNova(r, k);
      else (r.dur ||= {})[k] = Math.round(Math.max(DUR.max - 2 * DUR.conq, durOf(r, k) - DUR.conq) * 100) / 100;
    }
  },
  obraTxt(r, {fim, resta}) {
    const l = (a) => a.map((k) => OBRA_NOME[k]).join(', '),
      p = [];
    if (fim.length) p.push('destruiu ' + l(fim));
    if (resta.length) p.push('avariou ' + resta.map((k) => OBRA_NOME[k] + ' (' + Math.round(durOf(r, k)) + '%)').join(', '));
    return p.join(' e ');
  },
  // [id, {construção: %}] dos setores com avaria (v: névoa)
  obraRows(v) {
    const out = [];
    for (const r of this.regions) if (r.dur && (!v || v[r.id])) out.push([r.id, r.dur]);
    return out;
  },
};
