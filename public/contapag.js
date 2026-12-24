// Página segura da conta (conta.html), só no site: a senha nunca passa pela página do servidor de casa (http).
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
  pronto = null;
function abrir(a) {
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
$('#f').onsubmit = async (e) => {
  e.preventDefault();
  const erro = (t) => ($('#erro').textContent = t);
  erro('');
  if (aba !== 'entrar' && (aba === 'criar' ? f.senha : f.nova).value !== f.rep.value) return erro('As duas senhas não são iguais.');
  $('#ok').disabled = true;
  let j = null;
  try {
    const b = {user: f.user.value, aud};
    if (aba !== 'recuperar') b.senha = f.senha.value;
    if (aba === 'recuperar') b.codigo = f.codigo.value;
    if (ABAS[aba][3]) b.nova = f.nova.value;
    j = await (await fetch('/api/conta/' + aba, {method: 'POST', body: JSON.stringify(b)})).json();
  } catch {}
  $('#ok').disabled = false;
  if (!j || !j.ok) return erro((j && j.erro) || 'Sem resposta. Confira a internet e tente de novo.');
  pronto = j;
  $('#f').reset();
  // o jogo já recebe a entrada; a janela só fica aberta para mostrar o código
  try {
    if (opener) opener.postMessage({war: 'conta', n: q.get('n'), user: j.user, passe: j.passe}, j.volta);
  } catch {}
  if (!j.codigo && opener) return close();
  $('#dados').hidden = true;
  $('#fim').hidden = false;
  $('#msg').textContent = aba === 'criar' ? `Conta criada, ${j.user}.` : aba === 'entrar' ? `Você entrou, ${j.user}.` : `Senha trocada, ${j.user}.`;
  $('#cbox').hidden = !j.codigo;
  $('#cod').textContent = j.codigo || '';
  if (!opener) $('#volta').textContent = 'Fechar esta página';
};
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
} else {
  $('#fora').hidden = false;
  $('#fora').textContent = 'Por segurança, abra esta página pelo botão "Entrar ou criar conta" do jogo.';
}
