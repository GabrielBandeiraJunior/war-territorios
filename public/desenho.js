// Desenhar no mapa, em linha livre, para selecionar setores: vale o setor cujo centro (onde fica o número de tropas) está dentro do desenho.
// PC: botão ✏ (ou a tecla E) e arraste; vale para um traço, Shift soma à seleção. Celular: modo "Vários", um dedo desenha e dois movem o mapa.
// O resultado é a seleção múltipla comum: recrutar, construir, mover, integrar e reconstruir usam a mesma.
import {$} from './dom.js';
import {H, W} from './world.js';
import {MV} from './buildbar.js';
import {alvoOn, alvoPoe, inimigo} from './alvos.js';
import {TOUCH, cam, humanNat, multi, phase, regions, selReg, setSel, spectOnly, toast, updMv} from './client.js';

let on = false, // PC: próximo arrasto desenha
  svg = null;
const pode = () => phase === 'play' && humanNat && !spectOnly;
export const drawOn = () => on && pode();
export function drawMode(v) {
  on = !!v && !!pode();
  document.body.classList.toggle('drawing', on);
  const b = $('#bdraw');
  b.classList.toggle('on', on);
  b.setAttribute('aria-pressed', on);
  if (on) toast('✏ Desenhe livremente em volta dos seus setores (Shift soma, Esc cancela)', null, 'desenho');
}
const selIds = () => (multi.size ? multi : selReg && selReg.nat === humanNat ? [selReg.id] : []);
// o traço é guardado em coordenadas do mapa: se o mapa andar ou der zoom no meio do desenho, a linha acompanha
const mapa = (e, ant) => {
  let x = (e.clientX - cam.x) / cam.k,
    y = (e.clientY - cam.y) / cam.k;
  if (ant) {
    // mundo contínuo: a câmera dá a volta e a coordenada pula uma largura inteira
    x -= Math.round((x - ant[0]) / W) * W;
    y -= Math.round((y - ant[1]) / H) * H;
  }
  return [x, y];
};
// soma: true = junta à seleção que já existe
// alvo: marca setores que dá para atacar (alvos.js), sempre somando aos já marcados
export const drawStart = (e, soma, alvo) => ({
  alvo,
  p: [mapa(e)],
  x: e.clientX,
  y: e.clientY,
  n: null,
  base: new Set(alvo ? MV.alv : soma ? selIds() : []),
  alv: MV.alv,
  old: [new Set(multi), selReg],
});

// o ponto está dentro do desenho? O fim é ligado ao começo; laços que se cruzam contam todos como dentro (igual ao preenchimento na tela)
export function inside(p, x, y) {
  let v = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i],
      [xj, yj] = p[j],
      lado = (xi - xj) * (y - yj) - (x - xj) * (yi - yj);
    if (yj <= y) {
      if (yi > y && lado > 0) v++;
    } else if (yi <= y && lado < 0) v--;
  }
  return v !== 0;
}
// setores do jogador (ou alvos) com o CENTRO (onde fica o número de tropas) dentro do desenho
function dentro(p, vale) {
  const xs = p.map((a) => a[0]),
    ys = p.map((a) => a[1]),
    x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys),
    out = [];
  for (const r of regions) {
    if (!vale(r)) continue;
    let ok = false;
    // o mapa se repete: testa as cópias do setor que caem na área do desenho
    for (let x = r.cx + Math.ceil((x0 - r.cx) / W) * W; x <= x1 && !ok; x += W) for (let y = r.cy + Math.ceil((y0 - r.cy) / H) * H; y <= y1 && !ok; y += H) ok = inside(p, x, y);
    if (ok) out.push(r.id);
  }
  return out;
}
// o mapa andou pela borda da tela: o traço fica preso ao mapa e segue até o mouse
export function drawPan(q, dx, dy) {
  q.x += dx;
  q.y += dy;
  drawMove(q, q.e);
}
export function drawMove(q, e) {
  q.e = {clientX: e.clientX, clientY: e.clientY};
  if (Math.hypot(e.clientX - q.x, e.clientY - q.y) >= 3) {
    q.p.push(mapa(e, q.p[q.p.length - 1]));
    q.x = e.clientX;
    q.y = e.clientY;
  }
  linha(q);
  const ids = new Set([...q.base, ...dentro(q.p, q.alvo ? inimigo : (r) => r.nat === humanNat)]),
    sig = [...ids].join();
  if (sig === q.n) return;
  q.n = sig;
  if (q.alvo) alvoOn() && alvoPoe(ids);
  else setSel(ids);
}
function linha(q) {
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'traco';
    svg.setAttribute('aria-hidden', 'true');
    // área preenchida + linha livre + ligação tracejada do fim ao começo
    for (const c of ['area', 'lig', 'livre']) {
      const e = document.createElementNS(svg.namespaceURI, 'path');
      e.setAttribute('class', c);
      svg.append(e);
    }
    document.body.append(svg);
  }
  svg.style.display = 'block';
  const u = q.p[q.p.length - 1],
    pt = (a) => ((a[0] - u[0]) * cam.k + q.x).toFixed(1) + ' ' + ((a[1] - u[1]) * cam.k + q.y).toFixed(1),
    d = 'M' + q.p.map(pt).join('L');
  svg.children[0].setAttribute('d', d + 'Z');
  svg.children[1].setAttribute('d', 'M' + pt(u) + 'L' + pt(q.p[0]));
  svg.children[2].setAttribute('d', d);
}
export function drawEnd(q) {
  if (svg) svg.style.display = 'none';
  if (q.alvo) {
    if (MV.alv.size === q.alv.size && !q.alv.size)
      toast(
        dentro(q.p, (r) => r.nat !== humanNat).length
          ? 'Você não está em guerra com ninguém dentro do desenho: declare guerra antes de atacar'
          : 'Contorne o centro (número) dos setores que quer atacar',
        null,
        'alvos',
      );
    return updMv();
  }
  drawMode(false);
  updMv();
  const n = multi.size;
  if (!q.n) toast('Contorne o centro (número) dos seus setores', null, 'desenho');
  else if (!TOUCH && !MV.rd)
    toast('✔ ' + (n > 1 ? n + ' setores selecionados' : '1 setor selecionado') + ' — recrute, construa ou arraste até o destino (Esc limpa)', null, 'desenho');
}
// segundo dedo na tela ou gesto interrompido: desfaz o traço
export function drawCancel(q) {
  if (svg) svg.style.display = 'none';
  if (q.alvo) return void (alvoOn() && alvoPoe(q.alv));
  setSel(q.old[0], q.old[1]);
  updMv();
}
export function initDesenho() {
  $('#bdraw').onclick = (e) => {
    e.currentTarget.blur();
    if (TOUCH && MV.rd) toast('Desenhe com um dedo em volta dos setores; dois dedos movem o mapa', null, 'desenho');
    else if (TOUCH) $(document.body.classList.contains('mvsel') ? '#mvx' : '#mvsel').click();
    else drawMode(!on);
  };
  addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || !on) return;
      e.stopImmediatePropagation(); // Esc sai do desenho sem limpar a seleção
      drawMode(false);
    },
    true,
  );
}
