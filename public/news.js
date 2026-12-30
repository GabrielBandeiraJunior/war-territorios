// Novidades: na primeira abertura depois de atualizar, lista o que mudou desde a última versão que o jogador viu (1ª visita: só registra).
import {regAviso} from './registro.js';
import {LOG} from './changelog.js';
import {parts} from './versoes.js';

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'})[c]);
const verNum = (v) =>
  v
    .split('.')
    .map(Number)
    .reduce((a, x) => a * 1000 + x, 0);

export function showNews(VER, force) {
  try {
    const cur = VER;
    if (!cur && !force) return;
    const KEY = 'war_seen_ver';
    const seen = localStorage.getItem(KEY);
    if (!force) {
      if (seen === cur) return;
      localStorage.setItem(KEY, cur);
      if (!seen) return;
    }
    const list = LOG.filter((e) => (force ? true : verNum(e.v) > verNum(seen) && verNum(e.v) <= verNum(cur))).slice(0, force ? 12 : 8);
    if (!list.length) return;
    const overlay = document.createElement('div');
    overlay.id = 'newsov';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:300;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55)';
    const card = document.createElement('div');
    card.style.cssText =
      'max-width:560px;width:92%;max-height:80vh;overflow:auto;background:#151913;color:#d0d4ca;border:1px solid #4a4e46;border-radius:12px;padding:18px 20px;font:14px/1.45 system-ui;box-shadow:0 10px 40px rgba(0,0,0,.6)';
    card.innerHTML =
      '<h3 style="margin:0 0 10px;font-size:18px">📰 O que há de novo</h3>' +
      list
        .map((e) => {
          const {title, items} = parts(e);
          return (
            '<div style="margin:0 0 9px"><b style="color:#7dffb0">v' +
            esc(e.v) +
            '</b> <span style="opacity:.55;font-size:var(--fs2)">' +
            esc(e.d) +
            '</span><br>' +
            esc(title) +
            (items.length ? '<ul style="margin:4px 0 0;padding-left:18px">' + items.map((i) => '<li>' + esc(i) + '</li>').join('') + '</ul>' : '') +
            '</div>'
          );
        })
        .join('') +
      '<div style="text-align:right;margin-top:12px"><button id="newsx" style="padding:8px 18px;font-size:14px">Entendi</button></div>';
    overlay.appendChild(card);
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    document.getElementById('newsx').onclick = close;
    overlay.addEventListener('pointerdown', (e) => {
      if (e.target === overlay) close();
    });
  } catch (err) {
    regAviso('guardar war_seen_ver', err);
  }
}
