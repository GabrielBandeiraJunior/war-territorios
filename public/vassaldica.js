// Explica a vassalagem (quem pode se rebelar, e por quê) conforme a situação do jogador; usado nas dicas ao passar o mouse.
import {lords, lordK, friendlyC} from './estado.js';
import {realTxt} from './vel.js';

// vassalo -> dados do servidor ({l, frac, crise, apoio, wait, tem, quer, bot, em})
export const vins = new Map();
export function guardaVins(lista, gt) {
  vins.clear();
  for (const x of lista) vins.set(x.v, {...x, em: gt});
}

const pc = (x) => Math.round(x * 100) + '%';
const marca = (ok) => (ok ? '✔ ' : '✘ ');
function dados(v, gt) {
  const d = vins.get(v);
  if (!d || d.l !== lords.get(v)) return null;
  const falta = Math.max(0, d.wait - (gt - d.em));
  return {...d, falta, pode: !falta && d.tem >= d.quer};
}
const descontos = (d, suserano) =>
  [
    d.crise > 0.005 ? `Crise ${suserano} (terra natal perdida): exigência ${pc(d.crise)} menor` : '',
    d.apoio > 0.005 ? `Ouro de rivais: exigência ${pc(d.apoio)} menor (vai sumindo)` : '',
  ].filter(Boolean);

// linhas sobre o país `nid` para quem joga com `eu` (vazio = nada a explicar)
export function vassalDica(nid, {nations, eu, gt}) {
  const nome = (id) => nations[id].name,
    meu = lords.get(eu);
  // eu sou o vassalo: passando o mouse em mim ou no suserano
  if (meu && (nid === eu || nid === meu)) {
    const d = dados(eu, gt);
    if (!d) return [];
    return [
      `⛓ Você é vassalo: ${nome(meu)} fica com 20% do que você ganha`,
      d.pode ? '🔥 Você já pode se rebelar (menu do suserano)' : 'Para se rebelar falta:',
      marca(!d.falta) + (d.falta ? `esperar ${realTxt(d.falta)}` : 'tempo mínimo cumprido'),
      marca(d.tem >= d.quer) + `tropas: você tem ${d.tem} de ${d.quer} (${pc(d.frac)} das de ${nome(meu)})`,
      ...descontos(d, 'do suserano'),
      'Ao se rebelar, a guerra começa na hora.',
      ...(lordK.get(eu) ? [] : ['Se ficar maior em território, você se liberta sem guerra.']),
    ];
  }
  const l = lords.get(nid);
  if (l && l === eu) {
    const d = dados(nid, gt);
    if (!d) return [];
    const risco = d.pode ? '⚠ pode se rebelar agora' : d.tem >= d.quer * 0.75 ? 'quase com tropas para se rebelar' : 'rebelião improvável por enquanto';
    return [
      `⛓ Seu vassalo: ${risco}`,
      marca(!d.falta) + (d.falta ? `ainda preso por ${realTxt(d.falta)}` : 'tempo mínimo já passou'),
      marca(d.tem >= d.quer) + `tropas dele: ${d.tem} de ${d.quer} que precisa (${pc(d.frac)} das suas)`,
      ...descontos(d, 'sua'),
      ...(d.bot ? ['É um bot: se puder, se rebela quase na hora.'] : []),
      lordK.get(nid) ? 'Não se solta por ficar maior que você.' : 'Se ficar maior que você em território, ele se liberta.',
    ];
  }
  if (l) {
    const d = dados(nid, gt);
    if (!d) return [];
    return [
      `⛓ Vassalo de ${nome(l)}`,
      `Para se rebelar precisa de ${pc(d.frac)} das tropas de ${nome(l)}` + (d.falta ? ` e esperar ${realTxt(d.falta)}` : ''),
      ...descontos(d, 'do suserano'),
      ...(eu && !meu && !friendlyC(l, eu) ? ['💰 Financiar a independência baixa a exigência (menu do país).'] : []),
    ];
  }
  // eu sou o suserano olhando meu próprio país: um resumo por vassalo
  if (nid !== eu || !eu) return [];
  return [...lords]
    .filter(([v, s]) => s === eu && nations[v].secs.length)
    .map(([v]) => {
      const d = dados(v, gt);
      return d && `⛓ ${nome(v)}: ` + (d.pode ? '⚠ pode se rebelar' : `${d.tem} de ${d.quer} tropas` + (d.falta ? `, preso por ${realTxt(d.falta)}` : ''));
    })
    .filter(Boolean);
}
