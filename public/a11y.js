// Acessibilidade: nomes para leitores de tela, papéis dos painéis e avisos falados.
// Roda sobre o HTML que já existe (e sobre o que o jogo cria depois), sem mudar o visual.
const DIALOGS = {
  menuov: 'Menu inicial',
  updov: 'Atualização',
  plov: 'Jogadores',
  dipov: 'Diplomacia',
  resov: 'Pesquisa',
  roomsov: 'Salas',
  rankov: 'Ranking',
  perfilov: 'Meu perfil',
  contov: 'Continuar partida salva',
  helpov: 'Ajuda',
  instov: 'Instalar o servidor',
  chatbox: 'Chat',
  gearbox: 'Configurações',
  ecomodal: 'Economia do país',
};
const FIELDS = {roomName: 'Nome da sala', goal: 'Meta de território para vencer, em porcentagem'};
const nameOf = (e) => (e.getAttribute('aria-label') || e.textContent || '').trim();
// botão só com ícone: o texto da dica (title) vira o nome; campo sem rótulo: usa o placeholder ou a dica
export function labelAll(root = document) {
  for (const e of root.querySelectorAll('button,[role=button],input:not([type=hidden]),select,textarea')) {
    if (nameOf(e) || e.labels?.length) continue;
    const t = FIELDS[e.id] || e.title || e.placeholder;
    if (t) e.setAttribute('aria-label', t);
  }
  for (const [id, nm] of Object.entries(DIALOGS)) {
    const e = document.getElementById(id);
    if (e && !e.getAttribute('role')) {
      e.setAttribute('role', 'dialog');
      e.setAttribute('aria-label', nm);
    }
  }
}
export function initA11y() {
  labelAll();
  // avisos e notificações são lidos sem tirar o foco
  for (const id of ['toasts', 'ntf']) {
    const e = document.getElementById(id);
    if (e) {
      e.setAttribute('aria-live', 'polite');
      e.setAttribute('role', 'status');
    }
  }
  const main = document.getElementById('c');
  if (main && !main.getAttribute('role')) {
    main.setAttribute('role', 'img');
    main.setAttribute('aria-label', 'Mapa do jogo. Use o mouse ou o toque para selecionar setores; H abre a ajuda com os atalhos.');
  }
  let q = 0;
  new MutationObserver(() => {
    if (q) return;
    q = setTimeout(() => {
      q = 0;
      labelAll();
    }, 500);
  }).observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['title']});
}
