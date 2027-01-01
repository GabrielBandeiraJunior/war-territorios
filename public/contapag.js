// Página segura da conta (conta.html), só no site: a senha nunca passa pela página do servidor de casa (http).
import './i18n.js';
const $ = (s) => document.querySelector(s),
  q = new URLSearchParams(location.search),
  aud = q.get('aud') || location.host,
  f = $('#f').elements;
const ABAS = {
  entrar: ['', 'Entrar', 'Senha', ''],
  criar: ['Escolha um usuário e uma senha de pelo menos 8 caracteres. Não pedimos e-mail.', 'Criar conta', 'Senha', ''],
  recuperar: ['Use o código secreto que você guardou quando criou a conta. Você escolhe uma senha nova e recebe um código novo.', 'Trocar a senha', '', 'Senha nova'],
  trocar: ['Os outros aparelhos em que você entrou vão pedir a senha nova.', 'Trocar a senha', 'Senha atual', 'Senha nova'],
};
let aba = '',
  pronto = null,
  credencial = ''; // token do Google enquanto a pessoa escolhe o usuário
function abrir(a) {
  if (credencial) {
    credencial = '';
    $('#gexp').hidden = true;
  }
  aba = ABAS[a] ? a : 'entrar';
  const [exp, ok, sen, nov] = ABAS[aba];
  document.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.aba === aba));
  $('#exp').textContent = exp;
  $('#exp').hidden = !exp;
  $('#ok').textContent = ok;
  $('#tsen').textContent = sen;
  $('#tnov').textContent = nov;
  $('#lcod').hidden = aba !== 'recuperar';
  $('#lsen').hidden = !sen;
  $('#lnov').hidden = !nov;
  $('#lrep').hidden = aba === 'entrar';
  f.senha.autocomplete = aba === 'criar' ? 'new-password' : 'current-password';
  $('#erro').textContent = '';
}
document.querySelectorAll('nav button').forEach((b) => (b.onclick = () => abrir(b.dataset.aba)));
const erro = (t) => ($('#erro').textContent = t);
async function pede(op, b) {
  try {
    return await (await fetch('/api/conta/' + op, {method: 'POST', body: JSON.stringify(b)})).json();
  } catch {
    return null;
  }
}
const SEM = 'Sem resposta. Confira a internet e tente de novo.';
// primeira entrada pelo Google: falta só o nome de usuário (a senha é só para ligar uma conta que já existe)
function escolher() {
  document.querySelector('nav').hidden = true;
  $('#gbtn').hidden = true;
  $('#gbox').lastElementChild.hidden = true;
  $('#gexp').hidden = false;
  $('#gexp').textContent = 'Primeira vez com o Google: escolha seu nome de usuário. Se você já tem uma conta do WAR, digite o usuário e a senha dela para ligar as duas.';
  $('#exp').hidden = true;
  $('#ok').textContent = 'Continuar';
  $('#tsen').textContent = 'Senha (só se a conta já existe)';
  $('#lsen').hidden = false;
  $('#lcod').hidden = $('#lnov').hidden = $('#lrep').hidden = true;
  f.senha.autocomplete = 'current-password';
  f.user.focus();
}
async function google(r) {
  erro('');
  const j = await pede('google', {credencial: r.credential, aud});
  if (j && j.falta === 'usuario') {
    credencial = r.credential;
    return escolher();
  }
  if (!j || !j.ok) return erro((j && j.erro) || SEM);
  entrou(j, 'entrar');
}
async function botaoGoogle() {
  const c = await pede('config', {});
  if (!c || !c.google) return;
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client';
  s.onload = () => {
    window.google.accounts.id.initialize({client_id: c.google, callback: google});
    $('#gbox').hidden = false;
    window.google.accounts.id.renderButton($('#gbtn'), {theme: 'filled_black', size: 'large', text: 'continue_with', locale: 'pt-BR', width: 320});
  };
  document.head.append(s);
}
$('#f').onsubmit = async (e) => {
  e.preventDefault();
  erro('');
  if (!credencial && aba !== 'entrar' && (aba === 'criar' ? f.senha : f.nova).value !== f.rep.value) return erro('As duas senhas não são iguais.');
  $('#ok').disabled = true;
  const b = {user: f.user.value, aud};
  if (credencial || aba !== 'recuperar') b.senha = f.senha.value;
  if (credencial) b.credencial = credencial;
  else {
    if (aba === 'recuperar') b.codigo = f.codigo.value;
    if (ABAS[aba][3]) b.nova = f.nova.value;
  }
  const j = await pede(credencial ? 'google' : aba, b);
  $('#ok').disabled = false;
  if (!j || !j.ok) return erro((j && j.erro) || SEM);
  entrou(j, credencial ? 'entrar' : aba);
};
function entrou(j, como) {
  pronto = j;
  $('#f').reset();
  // o jogo já recebe a entrada; a janela só fica aberta para mostrar o código
  try {
    if (opener) opener.postMessage({war: 'conta', n: q.get('n'), user: j.user, passe: j.passe}, j.volta);
  } catch {}
  if (!j.codigo && opener) return close();
  $('#dados').hidden = true;
  $('#fim').hidden = false;
  $('#msg').textContent = como === 'criar' ? `Conta criada, ${j.user}.` : como === 'entrar' ? `Você entrou, ${j.user}.` : `Senha trocada, ${j.user}.`;
  $('#cbox').hidden = !j.codigo;
  $('#cod').textContent = j.codigo || '';
  if (!opener) $('#volta').textContent = 'Fechar esta página';
}
$('#copia').onclick = async () => {
  try {
    await navigator.clipboard.writeText(pronto.codigo);
    $('#copia').textContent = 'Copiado';
  } catch {
    getSelection().selectAllChildren($('#cod'));
  }
};
$('#baixa').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`WAR\r\nUsuário: ${pronto.user}\r\nCódigo secreto: ${pronto.codigo}\r\n`], {type: 'text/plain'}));
  a.download = 'codigo-secreto-WAR.txt';
  a.click();
};
$('#volta').onclick = () => close();
if (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
  $('#dados').hidden = false;
  abrir(q.get('aba') || 'entrar');
  if ((q.get('aba') || 'entrar') !== 'trocar') botaoGoogle();
} else {
  $('#fora').hidden = false;
  $('#fora').textContent = 'Por segurança, abra esta página pelo botão "Entrar ou criar conta" do jogo.';
}
