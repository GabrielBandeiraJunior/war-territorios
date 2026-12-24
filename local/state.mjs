// Estado compartilhado entre os módulos do servidor (objetos que só existem depois que o servidor sobe).
export const S = {
  env: {}, // "Durable Objects" em memória (ROOM, LOBBY...)
  server: null, // http.Server público
  wss: null, // WebSocketServer
  handler: null, // atendente HTTP (usado também pela porta interna ao se aposentar)
  onUpgrade: null,
  legacy: null, // {port, ids}: servidor da versão anterior que ainda tem salas abertas
  front: null, // versão antiga em uso (versoes.mjs): {v, port, ch}
  retired: false, // true: esta instância deixou a porta pública e só atende as salas antigas
  pipes: 0, // conexões WebSocket repassadas ao servidor antigo
  updating: false,
  notice: null, // {kind:'update'|'restart'|'quit', at, eta}: aviso aos jogadores antes de reiniciar/encerrar
  pending: null, // temporizador da ação avisada (dá para cancelar)
  lastError: '',
  startedAt: Date.now(),
};
