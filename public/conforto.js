// Conforto do aparelho: vibração, tela sempre ligada durante a partida e mapa que anda com o mouse na borda.
// São opções pessoais (ficam só neste dispositivo), em ⚙ Jogabilidade.
import {regAviso} from './registro.js';
import {$} from './dom.js';

const LS = 'war_conforto';
const opt = {vibra: true, tela: true, canto: true, avisa: false}; // canto: nome novo para quem já tinha o antigo (desligado) salvo
try {
  const s = JSON.parse(localStorage.getItem(LS) || '{}') || {};
  for (const k in opt) if (typeof s[k] === 'boolean') opt[k] = s[k];
} catch (err) {
  regAviso('guardar partida', err);
}

export function vibra(ms) {
  if (!opt.vibra) return;
  try {
    navigator.vibrate && navigator.vibrate(ms); // o iPhone não tem: por isso o destaque é sempre visual também
  } catch {}
}

// notificação do navegador quando atacam você com a aba em segundo plano (ligada em ⚙ Jogabilidade)
export function notifica(titulo, corpo) {
  if (!opt.avisa || !document.hidden || !window.Notification || Notification.permission !== 'granted') return false;
  const o = {body: corpo, icon: '/icon-192.png', tag: 'war-ataque', renotify: true};
  try {
    const n = new Notification(titulo, o);
    n.onclick = () => (window.focus(), n.close());
  } catch {
    // no Android só o service worker pode notificar
    navigator.serviceWorker?.ready.then((r) => r.showNotification(titulo, o)).catch((err) => regAviso('notificar', err));
  }
  return true;
}

const EDGE = 8, // px da borda da janela
  SPEED = 900; // px de tela por segundo

/* playing(): há partida na tela; pan(dx, dy): move o mapa (devolve nada) */
export function initConforto({playing, pan}) {
  let lock = null,
    asking = false;
  const wake = async () => {
    const want = opt.tela && playing() && !document.hidden;
    if (!want) {
      if (lock) lock.release().catch(() => {});
      lock = null;
      return;
    }
    if (lock || asking || !navigator.wakeLock) return;
    asking = true;
    try {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => (lock = null));
    } catch {} // recusado (bateria fraca, navegador antigo): o jogo segue normal
    asking = false;
  };
  setInterval(wake, 3000);
  document.addEventListener('visibilitychange', wake);

  let dx = 0,
    dy = 0,
    raf = 0,
    last = 0;
  const step = (t) => {
    if (!(dx || dy) || !playing()) {
      raf = 0;
      return;
    }
    const s = (SPEED * Math.min(50, t - last)) / 1000;
    last = t;
    pan(dx * s, dy * s);
    raf = requestAnimationFrame(step);
  };
  const stop = () => (dx = dy = 0);
  addEventListener('pointermove', (e) => {
    // com o botão apertado só vale se o gesto começou no mapa (ordem, quadrado de seleção); minimapa e controles da tela ficam de fora
    if (!opt.canto || e.pointerType !== 'mouse' || (e.buttons && e.target.id !== 'c')) return stop();
    dx = e.clientX <= EDGE ? 1 : e.clientX >= innerWidth - 1 - EDGE ? -1 : 0;
    dy = e.clientY <= EDGE ? 1 : e.clientY >= innerHeight - 1 - EDGE ? -1 : 0;
    if ((dx || dy) && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(step);
    }
  });
  document.addEventListener('mouseout', (e) => !e.relatedTarget && stop()); // o mouse saiu da janela
  addEventListener('blur', stop);
  // soltou o botão fora da janela (arrastando): não chega mais movimento para parar o mapa
  addEventListener('pointerup', (e) => (e.clientX < 0 || e.clientY < 0 || e.clientX >= innerWidth || e.clientY >= innerHeight) && stop());

  for (const c of document.querySelectorAll('[data-conf]')) {
    const k = c.dataset.conf;
    c.checked = opt[k];
    c.onchange = async () => {
      if (k === 'avisa' && c.checked && (await Notification.requestPermission()) !== 'granted') {
        c.checked = false;
        $('#avisaerr').hidden = false;
      }
      opt[k] = c.checked;
      try {
        localStorage.setItem(LS, JSON.stringify(opt));
      } catch (err) {
        regAviso('guardar partida', err);
      }
      if (k === 'tela') wake();
    };
  }
  // opções que não fazem sentido neste aparelho ficam escondidas
  const touch = matchMedia('(pointer:coarse)').matches;
  $('#confVibra').style.display = navigator.vibrate && touch ? '' : 'none';
  $('#confTela').style.display = navigator.wakeLock ? '' : 'none';
  $('#confBorda').style.display = touch ? 'none' : '';
  $('#confAvisa').style.display = window.Notification ? '' : 'none';
}
