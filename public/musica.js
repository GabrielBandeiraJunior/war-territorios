// Trilha sonora em arquivos (public/*.mp3). O menu já tem a sua.
// Para pôr música na partida: copie o MP3 para public/ e liste em FAIXAS.partida (várias tocam em sequência).
// Enquanto a lista estiver vazia, a partida usa a música sintetizada por época (audio.js).
import {AU, auCtx, bindAudio} from './audio.js';

export const FAIXAS = {
  menu: ['musica-menu.mp3'],
  partida: ['musica-partida.mp3'], // trilha gerada na ElevenLabs
};
const ligada = {menu: () => AU.musMenu, partida: () => AU.mus};
const FADE = 0.6; // segundos para entrar e sair
const tocadores = {};
const momento = () => (document.body.classList.contains('playing') ? 'partida' : 'menu');

function criar(nome) {
  const el = new Audio(),
    fade = AU.ctx.createGain(),
    p = {el, fade, i: 0, saindo: 0};
  const carregar = () => {
    el.src = '/' + FAIXAS[nome][p.i];
    el.loop = FAIXAS[nome].length === 1;
  };
  el.addEventListener('ended', () => {
    p.i = (p.i + 1) % FAIXAS[nome].length;
    carregar();
    el.play().catch(() => {});
  });
  carregar();
  fade.gain.value = 0;
  AU.ctx.createMediaElementSource(el).connect(fade);
  fade.connect(AU.music);
  return p;
}
function rampa(p, v) {
  const t = AU.ctx.currentTime;
  p.fade.gain.cancelScheduledValues(t);
  p.fade.gain.setValueAtTime(p.fade.gain.value, t);
  p.fade.gain.linearRampToValueAtTime(v, t + FADE);
}
export function syncMusica() {
  if (!AU.ctx) return; // o navegador só libera som depois do primeiro clique ou tecla
  for (const nome in FAIXAS) {
    const toca = nome === momento() && FAIXAS[nome].length > 0 && ligada[nome]() && AU.vol > 0 && !document.hidden;
    if (toca) {
      const p = (tocadores[nome] ||= criar(nome));
      if (p.el.paused || p.saindo) {
        clearTimeout(p.saindo);
        p.saindo = 0;
        rampa(p, 1);
        if (p.el.paused) p.el.play().catch(() => {});
      }
    } else {
      const p = tocadores[nome];
      if (!p || p.el.paused || p.saindo) continue;
      rampa(p, 0);
      p.saindo = setTimeout(() => {
        p.saindo = 0;
        p.el.pause();
      }, FADE * 1000);
    }
  }
}
// a música sintetizada só toca na partida e quando não há arquivo para ela
bindAudio({synth: () => momento() === 'partida' && !FAIXAS.partida.length});
for (const ev of ['pointerup', 'click', 'keydown'])
  addEventListener(ev, () => {
    if (AU.musMenu || AU.mus) auCtx();
    syncMusica();
  });
document.addEventListener('visibilitychange', syncMusica);
setInterval(syncMusica, 250);
