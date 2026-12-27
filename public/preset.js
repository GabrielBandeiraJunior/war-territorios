// Preset da sala: guarda as opções de "Criar sala" neste navegador e reaplica todas com um clique.
import {regAviso} from './registro.js';

const CHAVE = 'war_preset';
const q = (s) => document.querySelector(s);

function ler() {
  const seg = {};
  for (const s of document.querySelectorAll('#mcreate .seg[id]')) seg[s.id] = {...s.querySelector('button.on')?.dataset};
  return {sc: q('#scSel').value, nome: q('#roomName').value, meta: q('#goal').value, seg};
}

function guardado() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE));
  } catch (e) {
    regAviso('preset da sala ilegível', e);
    return null;
  }
}

// marca na tela o que foi salvo, usando os mesmos cliques do jogador (resumo, textos e travas seguem juntos)
function aplicar(p) {
  const sc = q('#scSel');
  if ([...sc.options].some((o) => o.value === p.sc)) {
    sc.value = p.sc;
    sc.onchange();
  }
  for (const [id, data] of Object.entries(p.seg || {})) {
    const alvo = [...document.querySelectorAll('#' + id + ' button')].find((b) => Object.entries(data).every(([k, v]) => b.dataset[k] === v));
    alvo?.click();
  }
  // depois do cenário e do modo, que também mexem na meta
  const meta = q('#goal');
  if (!meta.disabled) {
    meta.value = p.meta;
    meta.dispatchEvent(new Event('input'));
  }
  q('#roomName').value = p.nome;
  q('#madv').dispatchEvent(new Event('change'));
}

export function ligaPreset() {
  const usar = q('#presetUsar'),
    salvar = q('#presetSalvar'),
    aviso = q('#presetMsg');
  let t = 0;
  const diz = (txt) => {
    aviso.textContent = txt;
    clearTimeout(t);
    t = setTimeout(() => (aviso.textContent = ''), 4000);
  };
  usar.hidden = !guardado();
  usar.onclick = () => {
    const p = guardado();
    if (!p) return diz('Não há preset salvo.');
    aplicar(p);
    diz('Preset aplicado. É só criar a sala.');
  };
  salvar.onclick = () => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(ler()));
    } catch (e) {
      regAviso('não salvou o preset da sala', e);
      return diz('O navegador não deixou salvar.');
    }
    usar.hidden = false;
    diz('Preset salvo.');
  };
}
