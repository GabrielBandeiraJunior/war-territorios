// Perfil do jogador: estatísticas das partidas jogadas neste aparelho (vitórias, países mais jogados, maior império).
// Fica só no navegador (localStorage): funciona igual no site e no servidor de casa, sem conta.
const $ = (q) => document.querySelector(q); // sem dom.js: o teste em Node importa este módulo
import {regAviso} from './registro.js';

const LS = 'war_perfil';
const VAZIO = () => ({jogos: 0, vitorias: 0, maior: 0, maiorPais: '', conq: 0, baixas: 0, paises: {}, feitas: []});
let maior = 0; // maior fatia do mundo nesta partida

export function lerPerfil() {
  try {
    const p = JSON.parse(localStorage.getItem(LS) || 'null');
    return p && typeof p === 'object' ? {...VAZIO(), ...p} : VAZIO();
  } catch (err) {
    regAviso('guardar perfil', err);
    return VAZIO();
  }
}

export const perfilAmostra = (fatia) => {
  if (fatia > maior) maior = fatia;
};

// soma uma partida encerrada (ou a eliminação) uma única vez: id identifica a partida
export function somaPartida(p, {id, pais, venceu, fatia = 0, conq = 0, baixas = 0}) {
  if (!pais || p.feitas.includes(id)) return p;
  p.jogos++;
  if (venceu) p.vitorias++;
  if (fatia > p.maior) {
    p.maior = fatia;
    p.maiorPais = pais;
  }
  p.conq += conq;
  p.baixas += baixas;
  p.paises[pais] = (p.paises[pais] || 0) + 1;
  p.feitas = [...p.feitas, id].slice(-40);
  return p;
}

export function perfilFim(d) {
  const p = somaPartida(lerPerfil(), {...d, fatia: Math.max(maior, d.fatia || 0)});
  maior = 0;
  try {
    localStorage.setItem(LS, JSON.stringify(p));
  } catch (err) {
    regAviso('guardar perfil', err);
  }
}

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'})[c]);

function mostra() {
  const p = lerPerfil(),
    top = Object.entries(p.paises)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  const linha = (a, b) => `<tr><td>${a}</td><td style="text-align:right"><b>${b}</b></td></tr>`;
  $('#perfilbox').innerHTML = !p.jogos
    ? '<div class="muted">Nenhuma partida terminada neste aparelho ainda.</div>'
    : '<table class="stt" style="width:100%">' +
      linha('Partidas', p.jogos) +
      linha('Vitórias', p.vitorias + ' (' + Math.round((100 * p.vitorias) / p.jogos) + '%)') +
      linha('Maior império', (p.maior * 100).toFixed(1) + '% do mundo' + (p.maiorPais ? ' · ' + esc(p.maiorPais) : '')) +
      linha('Setores conquistados', p.conq) +
      linha('Tropas inimigas derrotadas', p.baixas) +
      '</table><h3 style="font-size:15px;margin:14px 0 6px">Países mais jogados</h3><table class="stt" style="width:100%">' +
      top.map(([n, v]) => linha(esc(n), v + (v > 1 ? ' partidas' : ' partida'))).join('') +
      '</table>';
  $('#perfilov').style.display = 'flex';
}

export function initPerfil() {
  $('#showperfil').onclick = mostra;
  $('#closeperfil').onclick = () => ($('#perfilov').style.display = 'none');
}
