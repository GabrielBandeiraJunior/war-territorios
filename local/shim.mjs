// Faz o código da Cloudflare (src/index.js) rodar em Node: 'cloudflare:workers', WebSocketPair e Response 101.
import {EventEmitter} from 'node:events';

export class DurableObject {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }
}

// Response aceita status 101 + webSocket (o Node não permite 101 no construtor)
const R = globalThis.Response;
globalThis.Response = class extends R {
  constructor(body, init) {
    if (init && init.status === 101) {
      super(null, {status: 200});
      Object.defineProperty(this, 'status', {value: 101});
      this.webSocket = init.webSocket;
    } else super(body, init);
  }
};

// Par de WebSockets em memória: [client, server]. O lado "server" é usado pelo jogo; o "client" é ligado ao socket real (ws).
class Side {
  constructor() {
    this.l = {message: [], close: [], error: []};
    this.real = null;
    this.q = [];
    this.closed = false;
  }
  accept() {}
  addEventListener(t, f) {
    (this.l[t] || (this.l[t] = [])).push(f);
  }
  send(d) {
    if (this.closed) return;
    if (this.real) {
      if (this.real.readyState === 1) this.real.send(d);
    } else this.q.push(d);
  }
  close(code, reason) {
    this.closed = true;
    if (this.real) {
      try {
        this.real.close(code >= 3000 || code === 1000 ? code : 1000, reason);
      } catch {}
    }
  }
  emit(t, e) {
    for (const f of this.l[t] || []) f(e);
  }
  attach(ws) {
    this.real = ws;
    for (const d of this.q) ws.send(d);
    this.q = [];
    ws.on('message', (d, bin) => {
      if (!bin) this.emit('message', {data: d.toString()});
    });
    ws.on('close', () => {
      this.closed = true;
      this.emit('close', {});
    });
    ws.on('error', () => {
      this.closed = true;
      this.emit('error', {});
    });
  }
}
globalThis.WebSocketPair = class {
  constructor() {
    const c = new Side(),
      s = new Side();
    this[0] = c;
    this[1] = s;
    c._srv = s;
  }
};
