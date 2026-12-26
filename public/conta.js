// Conta do jogador (opcional). O login é feito na página segura do site (conta.html); aqui só fica o passe que ela devolve, preso a este endereço.
import {regAviso} from './registro.js';
import {$} from './dom.js';
import {aviso} from './dialogo.js';
import {chEsc} from './chatui.js';
import {SINFO, getSRV} from './host.js';

const K = 'war_conta';
let c = null;
try {
  c = JSON.parse(localStorage.getItem(K) || 'null');
} catch (err) {
  regAviso('guardar partida', err);
}
const guarda = (v) => {
  c = v;
  try {
    if (v) localStorage.setItem(K, JSON.stringify(v));
    else localStorage.removeItem(K);
  } catch (err) {
    regAviso('guardar partida', err);
  }
  mostra();
};
export const contaQ = () => (c && c.passe ? '&pa=' + encodeURIComponent(c.passe) : '');
export const contaSair = () => guarda(null);
const site = () => ((getSRV() && getSRV().conta) || location.origin).replace(/\/$/, '');

function abre(aba) {
  const n = crypto.getRandomValues(new Uint32Array(3)).join('');
  try {
    sessionStorage.setItem(K + '_n', n);
  } catch (err) {
    regAviso('guardar partida', err);
  }
  const w = open(`${site()}/conta.html?aud=${encodeURIComponent(location.host)}&n=${n}&aba=${aba}`, 'warconta', 'width=460,height=680');
  if (!w) aviso({titulo: 'Janela de login bloqueada', texto: 'O navegador não deixou a janela abrir. Permita janelas deste endereço e tente de novo.'});
}
function recebe(d) {
  let n = '';
  try {
    n = sessionStorage.getItem(K + '_n') || '';
  } catch (err) {
    regAviso('guardar partida', err);
  }
  if (!d || d.war !== 'conta' || !n || d.n !== n || !/^[a-z0-9_.-]{3,16}$/.test(d.user) || typeof d.passe !== 'string') return;
  guarda({user: d.user, passe: d.passe});
  if (!$('#pname').value.trim()) $('#pname').value = d.user;
}
addEventListener('message', (e) => {
  if (e.origin === new URL(site()).origin) recebe(e.data);
});
function mostra() {
  $('#contabox').innerHTML = c
    ? `<span class="muted">Conta: <b>${chEsc(c.user)}</b></span> <button class="alt" data-a="trocar">Trocar senha</button> <button class="alt" data-a="sair">Sair da conta</button>`
    : '<span class="muted">Com uma conta, o jogo reconhece você em qualquer aparelho. É opcional.</span> <button class="alt" data-a="entrar">Entrar ou criar conta</button>';
  $('#contabox')
    .querySelectorAll('button')
    .forEach((b) => (b.onclick = () => (b.dataset.a === 'sair' ? guarda(null) : abre(b.dataset.a))));
}
SINFO.then(() => {
  if (typeof crypto.getRandomValues === 'function') mostra();
});
