// Soldado de infantaria (1938) desenhado uma única vez numa imagem própria, visto de lado, marchando para a direita.
let _c = null;

export function soldado() {
  if (_c) return _c;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.scale(2, 2); // desenho em 64x64
  g.lineJoin = g.lineCap = 'round';
  const forma = (cor, pts) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fillStyle = cor;
    g.strokeStyle = '#1c2016';
    g.lineWidth = 2.4;
    g.stroke();
    g.fill();
  };
  const linha = (cor, larg, pts) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.strokeStyle = cor;
    g.lineWidth = larg;
    g.stroke();
  };
  const bola = (cor, x, y, r) => {
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fillStyle = cor;
    g.fill();
  };
  // perna de trás (mais escura) e bota
  forma('#4a5034', [
    [28, 38],
    [34, 38],
    [27, 49],
    [20, 56],
    [16, 52],
    [23, 45],
  ]);
  forma('#2e2419', [
    [16, 51],
    [21, 56],
    [18, 60],
    [12, 55],
  ]);
  // mochila com manta enrolada
  forma('#5d5436', [
    [16, 23],
    [25, 21],
    [27, 36],
    [18, 37],
  ]);
  forma('#7a6d47', [
    [15, 19],
    [26, 17],
    [27, 22],
    [16, 24],
  ]);
  linha('#3d3722', 1.2, [
    [17, 29],
    [26, 28],
  ]);
  // perna da frente e bota
  forma('#646b45', [
    [30, 38],
    [37, 37],
    [44, 46],
    [44, 56],
    [38, 56],
    [38, 49],
    [30, 44],
  ]);
  forma('#3a2d1f', [
    [37, 55],
    [45, 55],
    [50, 59],
    [49, 61],
    [37, 61],
  ]);
  // túnica, cinto, cartucheira e cantil
  forma('#717a4e', [
    [24, 22],
    [36, 20],
    [40, 28],
    [38, 40],
    [27, 41],
    [23, 30],
  ]);
  linha('#3b2e1d', 3, [
    [26, 37],
    [38, 36],
  ]);
  linha('#4a4128', 1.8, [
    [27, 23],
    [35, 36],
  ]);
  forma('#6b5a36', [
    [33, 34],
    [38, 34],
    [38, 39],
    [33, 39],
  ]);
  bola('#8a8f7a', 26, 40, 2.6);
  // pescoço, rosto e nariz
  forma('#d9a577', [
    [30, 16],
    [37, 14],
    [39, 18],
    [37, 22],
    [31, 22],
  ]);
  bola('#2b2118', 36, 17, 0.9);
  // capacete com aba e brilho
  forma('#56603c', [
    [23, 15],
    [25, 8],
    [31, 5],
    [37, 7],
    [40, 13],
    [43, 15],
    [38, 15],
    [30, 16],
  ]);
  linha('#8b9566', 1.4, [
    [28, 9],
    [33, 7.5],
  ]);
  linha('#2f3420', 1, [
    [31, 15],
    [33, 21],
  ]); // jugular
  // fuzil atravessado ao peito: coronha de madeira, cano de aço e baioneta
  linha('#1c2016', 6, [
    [20, 39],
    [46, 23],
  ]);
  linha('#8a5a32', 3.6, [
    [20, 39],
    [39, 27.5],
  ]);
  linha('#3f464c', 2.4, [
    [37, 28.5],
    [52, 19],
  ]);
  linha('#d5dde2', 1.3, [
    [52, 19],
    [58, 15.5],
  ]);
  // braço e mãos
  linha('#1c2016', 8, [
    [29, 25],
    [28, 33],
    [36, 31],
  ]);
  linha('#7e8857', 5.4, [
    [29, 25],
    [28, 33],
    [36, 31],
  ]);
  bola('#d9a577', 37.5, 30, 2.8);
  bola('#d9a577', 25, 36.5, 2.4);
  return (_c = c);
}
