import {BIG_LAKE} from './world.js';
// Camada de rios e lagos reais: desenhada uma vez numa imagem (6 px por célula); o mapa só a reaproveita a cada quadro.
import {LAKES, RIVERS} from './waters.js';
const polyArea = (a) => {
  let s = 0;
  const n = a.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    s += a[2 * i] * a[2 * j + 1] - a[2 * j] * a[2 * i + 1];
  }
  return Math.abs(s) / 2;
};
export function makeWaterLayer(W, H, Z = 6, skipBig = false) {
  const cv = document.createElement('canvas');
  cv.width = W * Z;
  cv.height = H * Z;
  const g = cv.getContext('2d');
  g.scale(Z / 4, Z / 4);
  g.fillStyle = 'rgba(70,140,225,.7)';
  g.strokeStyle = 'rgba(100,170,240,.85)';
  g.lineWidth = 0.8;
  g.lineJoin = 'round';
  for (const a of LAKES) {
    if (skipBig && polyArea(a) >= BIG_LAKE) continue; // layout 4: lagos grandes já são água de verdade no mapa
    g.beginPath();
    g.moveTo(a[0], a[1]);
    for (let i = 2; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]);
    g.closePath();
    g.fill();
  }
  for (const a of RIVERS) {
    g.beginPath();
    g.moveTo(a[0], a[1]);
    for (let i = 2; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]);
    g.stroke();
  }
  return cv;
}
