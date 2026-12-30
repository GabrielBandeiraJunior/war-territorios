// Aba "Versões" das configurações: o que foi resolvido em cada versão (changelog.js), com busca por versão, data ou texto.
import {LOG} from './changelog.js';

const PAGE = 20;
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'})[c]);
const norm = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const dayBR = (d) => d.split('-').reverse().join('/');
// título = primeiro assunto da versão; pendências = os demais assuntos (separados por ";") e os commits extras
export const parts = (e) => {
  const [title, ...rest] = e.t.split(/;\s+/);
  return {title, items: [...rest, ...(e.x || [])]};
};

// Número de versão ("v1.5", "1.50.1") procura pelo começo da versão; data e texto procuram em qualquer parte.
export function searchLog(query, log = LOG) {
  const q = norm(query).trim();
  if (!q) return log;
  const ver = /^v?(\d+(\.\d+){0,2}\.?)$/.exec(q);
  if (ver && (q[0] === 'v' || q.includes('.'))) return log.filter((e) => (e.v + '.').startsWith(ver[1].endsWith('.') ? ver[1] : ver[1] + '.'));
  const words = q.split(/\s+/);
  return log.filter((e) => {
    const hay = norm(['v' + e.v, dayBR(e.d), e.d, e.t, ...(e.x || [])].join(' '));
    return words.every((w) => hay.includes(w));
  });
}

const card = (e, cur) => {
  const {title, items} = parts(e);
  return (
    '<article class="verit"><div class="verhd"><b>v' +
    esc(e.v) +
    '</b>' +
    (e.v === cur ? '<em>atual</em>' : '') +
    '<time datetime="' +
    esc(e.d) +
    '">' +
    esc(dayBR(e.d)) +
    '</time></div><h4>' +
    esc(title) +
    '</h4>' +
    (items.length ? '<ul>' + items.map((i) => '<li>' + esc(i) + '</li>').join('') + '</ul>' : '') +
    '</article>'
  );
};

const CSS = `
#gearbox .gtab[data-tab=ver] input{width:100%;box-sizing:border-box;font-size:15px;padding:10px 12px;position:sticky;top:-16px;z-index:1}
.vercount{font-size:var(--fs2)}
.verit{background:rgba(127,140,110,.12);border:1px solid rgba(150,180,215,.14);border-radius:12px;padding:11px 14px;overflow-wrap:anywhere}
.verhd{display:flex;align-items:center;gap:8px}.verhd time{margin-left:auto;font-size:var(--fs2)}
.verhd em{font-style:normal;font-size:var(--fs2);border:1px solid currentColor;border-radius:20px;padding:0 8px}
.verit h4{margin:5px 0 0;font-size:15px;font-weight:600;line-height:1.4}
.verit ul{margin:6px 0 0;padding-left:18px;font-size:14px;line-height:1.45}
#gearbox #vermore{align-self:center;padding:9px 18px}
`;

export function initVersoes(currentVersion) {
  const body = document.querySelector('#gearbox .gbody');
  if (!body) return;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const tab = document.createElement('div');
  tab.className = 'gtab';
  tab.dataset.tab = 'ver';
  tab.innerHTML =
    '<input id="verq" type="search" autocomplete="off" placeholder="Buscar versão, data ou texto" aria-label="Buscar nas versões">' +
    '<div class="vercount" id="vercount" role="status"></div><div id="verlist" style="display:flex;flex-direction:column;gap:8px"></div>' +
    '<button id="vermore" class="alt" type="button">Mostrar mais</button>';
  body.appendChild(tab);
  const [input, count, list, more] = ['#verq', '#vercount', '#verlist', '#vermore'].map((s) => tab.querySelector(s));
  let found = LOG,
    shown = 0;
  const grow = () => {
    const next = found.slice(shown, shown + PAGE);
    list.insertAdjacentHTML('beforeend', next.map((e) => card(e, currentVersion())).join(''));
    shown += next.length;
    more.style.display = shown < found.length ? '' : 'none';
  };
  const render = () => {
    found = searchLog(input.value);
    shown = 0;
    list.innerHTML = '';
    count.textContent = found.length ? found.length + (found.length === 1 ? ' versão' : ' versões') : 'Nenhuma versão encontrada.';
    grow();
  };
  input.oninput = render;
  more.onclick = grow;
  // a versão do site só chega depois: desenha quando a aba é aberta
  return render;
}
