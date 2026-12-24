// Velocidade da partida (opção da sala). O servidor conta tudo em "tempo de jogo" (gt), que corre VEL vezes mais rápido que o relógio;
// para mostrar ao jogador quanto falta de verdade, divide-se pela velocidade.
export const VELS = [1, 1.5, 2, 3];
export const velOk = (v) => (VELS.includes(+v) ? +v : 1);
export const velTxt = (v) => String(v || 1).replace('.', ',') + 'x';
// duração por extenso: 600 -> "10 min", 200 -> "3 min 20 s", 45 -> "45 s"
export function durTxt(s) {
  s = Math.max(0, Math.round(s));
  if (s < 60) return s + ' s';
  const m = Math.floor(s / 60),
    r = s % 60;
  return m + ' min' + (r ? ' ' + r + ' s' : '');
}
// ---- navegador: velocidade da partida em que se está ----
let V = 1;
export const setVel = (v) => (V = velOk(v));
export const vel = () => V;
export const real = (s) => s / V; // tempo de jogo -> segundos de relógio
export const realTxt = (s) => durTxt(s / V);
export const clk = (s) => {
  const t = Math.max(0, Math.ceil(s / V));
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
};
