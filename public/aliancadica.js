// Explica, ao passar o mouse num país, o que ele faz numa guerra conforme a sua situação com ele.
import {akey, allied, allyExp, friendlyC, isReal, lordOf, passes, wars} from './estado.js';
import {clk, realTxt} from './vel.js';

const real = (a, b) => isReal(allyExp.get(akey(a, b)));
const lista = (ids, nations) =>
  ids
    .slice(0, 3)
    .map((i) => nations[i].name)
    .join(', ') + (ids.length > 3 ? ' e mais ' + (ids.length - 3) : '');

// linhas sobre o país `nid` para quem joga com `eu` (vazio = nada a explicar)
export function aliancaDica(nid, {nations, eu, gt}) {
  const n = nations[nid];
  if (!eu || !n || nid === eu || n.neutral || lordOf(nid) === eu || lordOf(eu) === nid) return [];
  const o = [],
    x = lordOf(nid),
    meu = lordOf(eu),
    passe = (passes.get(meu + '>' + x) || 0) - gt,
    vivo = (id) => nations[id] && nations[id].secs.length;
  if (x !== meu && allied(meu, x)) {
    const k = akey(meu, x),
      resta = (allyExp.get(k) || 0) - gt,
      mais = resta > 0 ? ` (mais ${realTxt(resta)})` : '';
    if (real(meu, x)) o.push(`★ É seu aliado militar${mais}`, '✔ Se atacarem você, entra na guerra para te defender', '✘ Se você atacar alguém, não vai junto');
    else o.push(`🤝 É seu aliado${mais}`, '✘ Se atacarem você, não ajuda sozinho (peça ajuda militar)', '✔ Não pode te atacar');
    o.push('✔ Suas tropas passam por ele e usam os portos dele');
    const outros = [...nations[x].allies].filter((a) => a !== meu && vivo(a) && !friendlyC(a, meu));
    if (outros.length) o.push(`⚠ Também é aliado de ${lista(outros, nations)}: se atacarem você, ele não ajuda`);
    return o;
  }
  if (passe > 0) o.push(`🚶 Passagem de tropas e portos liberados (mais ${clk(passe)})`);
  if (friendlyC(eu, nid) || wars.has(akey(eu, nid))) return o;
  const def = [...nations[x].allies].filter((a) => a !== meu && vivo(a) && real(x, a) && !friendlyC(a, meu) && !wars.has(akey(a, meu)));
  if (def.length) o.push('★ Tem aliados que o defendem', `⚔ Se você atacar ${n.name}, também entram contra você: ${lista(def, nations)}`);
  return o;
}
