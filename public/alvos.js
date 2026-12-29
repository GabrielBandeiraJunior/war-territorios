// Vários alvos: as tropas dos setores selecionados são divididas entre muitos setores numa ordem só (feito para ilhas espalhadas).
// Selecione de onde tirar, toque em 🎯 Vários alvos (ou X) e clique ou desenhe em volta dos alvos. O servidor faz a divisão (sendGroup, src/game.js).
import {$} from './dom.js';
import {peaceC} from './estado.js';
import {sfx} from './audio.js';
import {TOUCH, humanNat, nations, pct, regions, rn, selAll, sendMode, sendQty, send, toast, updSector} from './client.js';
import {MV, mvReset, updMv} from './buildbar.js';
import {escolhaLevar} from './rede.js';

const MAX = 300; // igual a GRUPO.max do servidor
export const alvoOn = () => MV.rd === 'alvo';
// setor que pode ser marcado ao desenhar: de país em guerra com você (ou terra sem dono)
export const inimigo = (r) => r.nat !== humanNat && !peaceC(r.nat, humanNat);

export function alvoStart() {
  if (alvoOn()) return alvoEnd();
  const de = selAll();
  if (!de.length) return toast('Primeiro selecione os setores seus de onde as tropas vão sair', null, 'alvos');
  mvReset();
  MV.rd = 'alvo';
  updMv();
  toast(
    '🎯 ' + (TOUCH ? 'Toque nos alvos ou contorne-os com o dedo · 2 dedos movem o mapa' : 'Clique nos alvos ou arraste para contorná-los · botão direito move o mapa'),
    null,
    'alvos',
  );
}
export function alvoEnd() {
  mvReset();
  updMv();
}
export function alvoToca(r) {
  if (MV.alv.has(r.id)) MV.alv.delete(r.id);
  else if (r.nat === humanNat && selAll().includes(r)) return toast('As tropas saem de ' + rn(r) + ': escolha outro alvo', null, 'alvos');
  else if (r.nat !== humanNat && !inimigo(r)) return toast('Você não está em guerra com ' + nations[r.nat].name + ': declare guerra antes de atacar', null, 'alvos');
  else if (MV.alv.size >= MAX) return toast('Limite de ' + MAX + ' alvos por ordem', null, 'alvos');
  else MV.alv.add(r.id);
  updMv();
}
export function alvoPoe(ids) {
  MV.alv = new Set([...ids].slice(0, MAX));
  updMv();
}
const daqui = () => selAll().filter((r) => !MV.alv.has(r.id));
// quanto cada setor manda, pela porcentagem ou quantidade escolhida (sem quantidade: metade)
const manda = (r) => {
  const mx = Math.floor(r.armies - 1);
  return Math.max(0, sendMode === 'qty' ? (sendQty ? Math.min(sendQty, mx) : Math.floor(mx / 2)) : Math.floor((r.armies - 1) * pct));
};
export function alvoTexto() {
  // alvo que mudou de dono ou entrou em paz sai da lista
  for (const i of MV.alv) if (regions[i].nat !== humanNat && !inimigo(regions[i])) MV.alv.delete(i);
  const n = MV.alv.size;
  if (!n) return '🎯 ' + (TOUCH ? 'Toque nos alvos ou contorne-os' : 'Clique nos alvos ou contorne-os');
  const tot = daqui().reduce((s, r) => s + manda(r), 0),
    p = new Set([...MV.alv].map((i) => regions[i].nat).filter((x) => x !== humanNat)).size,
    q = Math.floor(tot / n);
  return (
    '🎯 ' +
    n +
    (n > 1 ? ' alvos' : ' alvo') +
    ' · ' +
    (q ? '~' + q + (q > 1 ? ' tropas' : ' tropa') + ' cada' : 'só ' + tot + (tot === 1 ? ' tropa' : ' tropas')) +
    (p > 1 ? ' · ' + p + ' países' : '')
  );
}
export function alvoEnvia() {
  const fm = daqui().map((r) => r.id),
    to = [...MV.alv];
  if (!to.length) return toast('Marque pelo menos um alvo', null, 'alvos');
  if (!daqui().some((r) => manda(r) >= 1)) return toast('Poucas tropas nos setores de origem', null, 'alvos');
  for (let i = 0; i < fm.length; i += 150) send({t: 'grupo', fm: fm.slice(i, i + 150), more: 1});
  for (let i = 0; i < to.length; i += 150) send({t: 'grupo', to: to.slice(i, i + 150), more: 1});
  send({t: 'grupo', ...(sendMode === 'qty' && sendQty ? {n: sendQty} : {p: sendMode === 'qty' ? 0.5 : pct}), ...escolhaLevar()});
  sfx('send');
  alvoEnd();
  updSector();
}
export function initAlvos() {
  $('#mvalvo').onclick = (e) => {
    e.currentTarget.blur();
    alvoStart();
  };
  $('#alvgo').onclick = alvoEnvia;
  addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || !alvoOn()) return;
      e.stopImmediatePropagation(); // Esc sai dos alvos sem limpar a seleção
      alvoEnd();
    },
    true,
  );
}
