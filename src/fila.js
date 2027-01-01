// Fila de ordens: "quando chegar, ataque o próximo". Cada fila é um caminho de setores; o primeiro envio sai na hora
// e, cada vez que um destino passa a ser seu e a batalha termina, as tropas seguem para o seguinte.
export const FILA = {passos: 8, porPais: 5, espera: 180}; // no máx. 8 destinos por fila, 5 filas por país, 3 min de jogo por trecho
const PCTS = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.45, 0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1];

const aviso = (g, nat, x) => g.emit([nat], {t: 'lg', d: 1, x});
const nome = (g, id) => g.regions[id].name || 'setor ' + g.regions[id].idx;
const aCaminho = (g, nat, id) => g.marches.some((m) => m.nat === nat && (m.to === id || m.sd === id || (m.rest && m.rest.includes(id))));
const lutando = (g, nat, r) => r.att > 0 && r.siege && r.siege.own === nat;

// path = [origem, destino1, destino2, ...]
export function filaNova(g, nat, path, p) {
  const n = g.nations[nat];
  if (!n || !n.alive || !Array.isArray(path) || path.length < 3 || path.length > FILA.passos + 1 || !PCTS.includes(p)) return false;
  if (path.some((id, i) => !Number.isInteger(id) || !g.regions[id] || id === path[i - 1])) return false;
  const a = g.regions[path[0]];
  if (a.nat !== nat) return false;
  g.rotas = (g.rotas || []).filter((q) => !(q.nat === nat && q.path[0] === path[0]));
  if (g.rotas.filter((q) => q.nat === nat).length >= FILA.porPais) {
    aviso(g, nat, '📋 Você já tem ' + FILA.porPais + ' filas de ordens em andamento');
    return false;
  }
  if (!g.sendTroops(a, g.regions[path[1]], p)) {
    aviso(g, nat, '📋 Fila cancelada: não foi possível enviar para ' + nome(g, path[1]));
    return false;
  }
  g.rotas.push({nat, path, p, i: 1, t: g.gt});
  aviso(g, nat, '📋 Fila de ordens iniciada: ' + (path.length - 1) + ' destinos');
  return true;
}

export function filaCancela(g, nat) {
  const antes = (g.rotas || []).length;
  g.rotas = (g.rotas || []).filter((q) => q.nat !== nat);
  if (antes !== g.rotas.length) aviso(g, nat, '📋 Filas de ordens canceladas');
}

export function filaPasso(g) {
  if (!g.rotas || !g.rotas.length || g.gt < (g.rotaT || 0)) return;
  g.rotaT = g.gt + 0.5;
  g.rotas = g.rotas.filter((q) => {
    const n = g.nations[q.nat];
    if (!n || !n.alive) return false;
    const r = g.regions[q.path[q.i]];
    if (aCaminho(g, q.nat, r.id) || lutando(g, q.nat, r)) return g.gt - q.t < FILA.espera;
    if (r.nat !== q.nat || r.rebel) {
      aviso(g, q.nat, '📋 Fila interrompida: ' + nome(g, r.id) + ' não foi conquistado');
      return false;
    }
    if (g.battles.some((b) => b.to === r.id)) return g.gt - q.t < FILA.espera;
    const prox = g.regions[q.path[q.i + 1]];
    if (!g.sendTroops(r, prox, q.p)) {
      aviso(g, q.nat, '📋 Fila interrompida em ' + nome(g, r.id) + ': sem tropas ou sem caminho para ' + nome(g, prox.id));
      return false;
    }
    q.i++;
    q.t = g.gt;
    if (q.i < q.path.length - 1) return true;
    aviso(g, q.nat, '📋 Fila concluída: último ataque a caminho de ' + nome(g, prox.id));
    return false;
  });
}

// tropas de fora do seu lado a caminho de um setor seu (para a notificação com a aba escondida)
export const ataqueContra = (g, eu) => g.marches.find((m) => m.nat !== eu && g.regions[m.to] && g.regions[m.to].nat === eu && !g.bloco(m.nat, eu));
