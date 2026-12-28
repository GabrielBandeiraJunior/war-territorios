// Folhas de figuras: tropas e bandeiras do mapa ficam prontas em poucos canvas grandes. Copiar tudo da mesma folha sai muito mais barato
// para a placa de vídeo do que trocar de imagem a cada setor. As figuras novas só entram na folha no começo do quadro seguinte
// (escrever numa folha que já foi usada no quadro obriga a placa a duplicá-la); até lá, quem pediu desenha direto ou usa outro tamanho.
const LARG = 2048,
  ALT = 1024,
  MAX = 8, // folhas (8 MB cada); cheias, recomeça do zero
  POR_QUADRO = 80;
let prontas = new Map(),
  folhas = [],
  fila = new Map(),
  px = 0,
  py = 0,
  linha = 0,
  quadro = -1,
  escala = 0;

export function folhaLimpa() {
  prontas = new Map();
  fila = new Map();
  folhas = [];
  px = py = linha = 0;
}
function novaFolha() {
  const c = document.createElement('canvas');
  c.width = LARG;
  c.height = ALT;
  folhas.push(c.getContext('2d'));
  px = py = linha = 0;
}
function grava(chave, {w, h, des}) {
  const a = Math.ceil(w * escala) + 2,
    b = Math.ceil(h * escala) + 2; // 1 px livre em volta: a vizinha não vaza quando a figura é ampliada
  if (!folhas.length) novaFolha();
  if (px + a > LARG) {
    px = 0;
    py += linha;
    linha = 0;
  }
  if (py + b > ALT) {
    if (folhas.length >= MAX) {
      prontas = new Map();
      folhas = [];
    }
    novaFolha();
  }
  const g = folhas[folhas.length - 1];
  g.save();
  g.setTransform(escala, 0, 0, escala, px + 1, py + 1);
  g.lineJoin = g.lineCap = 'round';
  des(g);
  g.restore();
  prontas.set(chave, {c: g.canvas, x: px + 1, y: py + 1, w, h});
  px += a;
  linha = Math.max(linha, b);
}
// figura pronta ou undefined (fica na fila); faz() devolve {w, h, des(g)} em pixels de tela; `now` identifica o quadro
export function folhaPede(chave, faz, dpr, now) {
  if (dpr !== escala) {
    folhaLimpa();
    escala = dpr;
  }
  if (now !== quadro) {
    quadro = now;
    for (const [k, f] of fila) grava(k, f());
    fila.clear();
  }
  const e = prontas.get(chave);
  if (!e && fila.size < POR_QUADRO) fila.set(chave, faz);
  return e;
}
export const folhaTem = (chave) => prontas.get(chave);
// desenha com o canto em (x, y), no tamanho original vezes f
export const folhaPoe = (ctx, e, x, y, f = 1) => ctx.drawImage(e.c, e.x, e.y, e.w * escala, e.h * escala, x, y, e.w * f, e.h * f);
export const folhaInfo = () => ({figuras: prontas.size, folhas: folhas.length});
