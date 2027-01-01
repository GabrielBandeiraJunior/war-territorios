// Idiomas (português, inglês, espanhol). O jogo é escrito em português; aqui a TELA é traduzida: textos, dicas e o que é
// desenhado no mapa. Os dicionários (lang-en.js, lang-es.js) guardam trechos; frases montadas são traduzidas pedaço a pedaço
// e os nomes de países vêm do próprio navegador (Intl). Nada disso muda as regras nem o que vai para o servidor.
const LS = 'war_lang';
export const LANGS = {pt: 'Português', en: 'English', es: 'Español'};
const ATTRS = ['title', 'placeholder', 'aria-label', 'data-tip', 'data-lb'];
// o que as pessoas escrevem (nomes, mensagens) não se traduz
const FORA = 'script,style,textarea,[data-noi18n],#chatlog,#chatmsgs';

export function escolheIdioma(salvo, navegador) {
  if (LANGS[salvo]) return salvo;
  const n = String(navegador || 'pt')
    .slice(0, 2)
    .toLowerCase();
  return n === 'pt' || n === 'es' ? n : 'en';
}

const norm = (s) => s.replace(/\s+/g, ' ').trim();
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// devolve a função que traduz um texto com o dicionário dado
export function tradutor(dic) {
  const chaves = Object.keys(dic)
      .filter((k) => k.length > 1)
      .sort((a, b) => b.length - a.length),
    partes = chaves.map((k) => (/^\p{L}/u.test(k) ? '(?<!\\p{L})' : '') + escRe(k) + (/\p{L}$/u.test(k) ? '(?!\\p{L})' : '')),
    re = partes.length ? new RegExp(partes.join('|'), 'gu') : null,
    cache = new Map();
  return (s) => {
    if (typeof s !== 'string' || !/\p{L}{2}/u.test(s)) return s;
    let r = cache.get(s);
    if (r !== undefined) return r;
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s),
      meio = norm(m[2]);
    r = Object.hasOwn(dic, meio) ? dic[meio] : re ? meio.replace(re, (k) => dic[k]) : meio;
    r = r === meio ? s : m[1] + r + m[3];
    if (cache.size > 4000) cache.clear();
    cache.set(s, r);
    return r;
  };
}

// nomes de países: português -> idioma escolhido, pelo próprio navegador
export function paises(lang) {
  const out = {};
  try {
    const pt = new Intl.DisplayNames('pt-BR', {type: 'region', fallback: 'none'}),
      alvo = new Intl.DisplayNames(lang, {type: 'region', fallback: 'none'}),
      A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (const a of A)
      for (const b of A) {
        const de = pt.of(a + b),
          para = alvo.of(a + b);
        if (de && para && de !== para) out[de] = para;
      }
  } catch {}
  return out;
}

let tr = (s) => s;
export const t = (s) => tr(s);

const feito = new WeakMap(); // nó -> último texto que este módulo escreveu (para não traduzir a tradução)
const texto = (n) => {
  const v = n.nodeValue;
  if (feito.get(n) === v || n.parentElement?.closest(FORA)) return;
  const r = tr(v);
  feito.set(n, r);
  if (r !== v) n.nodeValue = r;
};
const atributos = (e) => {
  let f = feito.get(e);
  for (const a of ATTRS) {
    const v = e.getAttribute(a);
    if (!v || (f && f[a] === v)) continue;
    // dicas têm várias linhas: traduz uma a uma para não juntar tudo
    const r = v.split('\n').map(tr).join('\n');
    if (!f) feito.set(e, (f = {}));
    f[a] = r;
    if (r !== v) e.setAttribute(a, r);
  }
};
function arvore(raiz) {
  if (raiz.nodeType === 3) return texto(raiz);
  if (raiz.nodeType !== 1 || raiz.closest(FORA)) return;
  atributos(raiz);
  const w = document.createTreeWalker(raiz, 5); // elementos e textos
  for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? texto(n) : atributos(n);
}

function mapa() {
  // nomes e legendas desenhados no mapa
  for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D])
    if (C)
      for (const f of ['fillText', 'strokeText', 'measureText']) {
        const orig = C.prototype[f];
        C.prototype[f] = function (s, ...a) {
          return orig.call(this, tr(s), ...a);
        };
      }
}

function seletor(lang) {
  const box = document.querySelector('#langsel');
  if (!box) return;
  for (const b of box.querySelectorAll('[data-lang]')) {
    b.setAttribute('aria-pressed', b.dataset.lang === lang);
    b.classList.toggle('on', b.dataset.lang === lang);
    b.onclick = () => {
      if (b.dataset.lang === lang) return;
      try {
        localStorage.setItem(LS, b.dataset.lang);
      } catch {}
      location.reload();
    };
  }
}

export async function initI18n() {
  let salvo = '';
  try {
    salvo = localStorage.getItem(LS);
  } catch {}
  const lang = escolheIdioma(salvo, navigator.language);
  seletor(lang);
  if (lang === 'pt') return lang;
  const dic = (await import('./lang-' + lang + '.js')).default;
  tr = tradutor({...paises(lang), ...dic});
  document.documentElement.lang = lang;
  mapa();
  document.title = tr(document.title);
  arvore(document.body);
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'childList') m.addedNodes.forEach(arvore);
      else if (m.type === 'characterData') texto(m.target);
      else if (!m.target.closest(FORA)) atributos(m.target);
    }
  }).observe(document.body, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS});
  return lang;
}

if (typeof document !== 'undefined') initI18n().catch((err) => console.warn('idioma', err));
