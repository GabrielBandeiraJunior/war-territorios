import {regAviso} from './registro.js';
// Áudio sintetizado (sem arquivos): efeitos (SFX) e uma música por época. O cliente informa se está sob ataque e qual o cenário.
const ctl = {atk: () => 0, sc: () => '', synth: () => true};
export const bindAudio = (o) => Object.assign(ctl, o);
/* ---------- áudio (sintetizado, sem arquivos) ---------- */
// mus = música na partida; musMenu = trilha do menu; vol = volume da música (0 a 1), separado dos efeitos
export const AU = {ctx: null, master: null, music: null, sfx: true, mus: true, musMenu: true, vol: 1, sfxVol: 1, cada: {}, t: {}, ch: 0};
const MUSGAIN = 0.55;
const SFXGAIN = 0.55; // sfxVol vai até 1.5 (150%)
try {
  AU.sfx = localStorage.getItem('war_sfx') !== '0';
  AU.mus = localStorage.getItem('war_mus') !== '0';
  AU.musMenu = localStorage.getItem('war_musmenu') !== '0';
  const v = parseFloat(localStorage.getItem('war_musvol'));
  if (v >= 0 && v <= 1) AU.vol = v;
  const e = parseFloat(localStorage.getItem('war_sfxvol'));
  if (e >= 0 && e <= 1.5) AU.sfxVol = e;
  for (const [id, x] of Object.entries(JSON.parse(localStorage.getItem('war_sfxcada') || '{}'))) if (x && x.v >= 0 && x.v <= 1.5) AU.cada[id] = {v: +x.v, m: !!x.m};
} catch (err) {
  regAviso('guardar war_sfx', err);
}
export function auCtx() {
  if (!AU.ctx) {
    try {
      AU.ctx = new (window.AudioContext || window.webkitAudioContext)();
      AU.master = AU.ctx.createGain();
      AU.master.gain.value = SFXGAIN * AU.sfxVol;
      AU.master.connect(AU.ctx.destination);
      AU.music = AU.ctx.createGain();
      AU.music.gain.value = MUSGAIN * AU.vol;
      AU.music.connect(AU.ctx.destination);
    } catch {
      return null;
    }
  }
  if (AU.ctx.state === 'suspended') AU.ctx.resume();
  return AU.ctx;
}
export function setMusicVol(v) {
  AU.vol = Math.max(0, Math.min(1, v));
  if (AU.music) AU.music.gain.value = MUSGAIN * AU.vol;
}
export function setSfxVol(v) {
  AU.sfxVol = Math.max(0, Math.min(1.5, v));
  if (AU.master) AU.master.gain.value = SFXGAIN * AU.sfxVol;
}
// ---------- volume de cada efeito (⚙ › Áudio) ----------
// Todo efeito novo entra aqui: id = nome em SFX ou o arquivo em public/. A lista do ⚙ sai desta tabela.
export const EFEITOS = {
  'guerra.mp3': 'Guerra declarada contra você (corneta)',
  'espada.mp3': 'Você declara guerra (espada)',
  'telegrafo.mp3': 'Mensagem no chat (telégrafo)',
  notify: 'Proposta recebida e recrutamento',
  ally: 'Aliança ou acordo fechado',
  send: 'Envio de tropas',
  conquer: 'Setor conquistado',
  lost: 'Setor perdido',
  capital: 'Captura de capital',
  build: 'Construção pronta',
  tech: 'Pesquisa concluída',
  alarm: 'Ataque ou míssil a caminho',
  launch: 'Disparo de míssil ou artilharia',
  boom: 'Explosão no seu setor',
  flak: 'Antiaéreo',
  para: 'Paraquedistas',
  revolt: 'Revolta',
  'navio-canhao.ogg': 'Canhão de navio',
  'navio-impacto.ogg': 'Impacto de tiro de navio',
  vote: 'Votação aberta',
  votepass: 'Votação aprovada',
  win: 'Vitória',
  lose: 'Derrota',
};
const saidas = {};
const ganho = (id) => (AU.cada[id] ? (AU.cada[id].m ? 0 : AU.cada[id].v) : 1);
// por onde o efeito passa antes do volume geral: mudar o controle vale até para o som que já está tocando
function saida(id) {
  if (!saidas[id]) {
    saidas[id] = AU.ctx.createGain();
    saidas[id].gain.value = ganho(id);
    saidas[id].connect(AU.master);
  }
  return saidas[id];
}
// x = {v: 0 a 1.5, m: mudo}; null volta ao padrão
export function setEfeito(id, x) {
  if (x) AU.cada[id] = {v: Math.max(0, Math.min(1.5, x.v)), m: !!x.m};
  else delete AU.cada[id];
  if (saidas[id]) saidas[id].gain.value = ganho(id);
  try {
    localStorage.setItem('war_sfxcada', JSON.stringify(AU.cada));
  } catch (err) {
    regAviso('guardar war_sfxcada', err);
  }
}
// botão de ouvir do ⚙
export const ouvir = (id) => (SFX[id] ? sfx(id) : sample(id, 1));
let bus = null; // saída atual de tone/noise: a música usa o próprio volume
function comoMusica(fn) {
  bus = AU.music;
  try {
    return fn();
  } finally {
    bus = null;
  }
}
function tone(f, t0, dur, type, vol, f2) {
  const c = AU.ctx,
    o = c.createOscillator(),
    g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(bus || AU.master);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}
function noise(t, dur, vol, f0, f1) {
  const c = AU.ctx,
    n = Math.max(1, Math.floor(c.sampleRate * dur)),
    b = c.createBuffer(1, n, c.sampleRate),
    d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource();
  s.buffer = b;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f);
  f.connect(g);
  g.connect(bus || AU.master);
  s.start(t);
}
export const SFX = {
  conquer: (t) => [392, 523, 659].forEach((f, i) => tone(f, t + i * 0.07, 0.28, 'triangle', 0.22)),
  lost: (t) => {
    tone(170, t, 0.45, 'sawtooth', 0.2, 70);
  },
  alarm: (t) => {
    [0, 0.22, 0.44].forEach((d) => {
      tone(880, t + d, 0.14, 'square', 0.09);
      tone(660, t + d + 0.1, 0.1, 'square', 0.07);
    });
  },
  send: (t) => tone(320, t, 0.12, 'square', 0.05, 640),
  build: (t) => {
    tone(220, t, 0.08, 'square', 0.1);
    tone(330, t + 0.08, 0.14, 'square', 0.1);
  },
  notify: (t) => {
    tone(660, t, 0.12, 'sine', 0.22);
    tone(880, t + 0.13, 0.2, 'sine', 0.22);
  },
  ally: (t) => [523, 659, 784].forEach((f) => tone(f, t, 0.7, 'sine', 0.18)),
  capital: (t) => {
    tone(110, t, 1, 'sawtooth', 0.22, 85);
    tone(165, t, 1, 'sawtooth', 0.14, 120);
  },
  win: (t) => [523, 659, 784, 1046].forEach((f, i) => tone(f, t + i * 0.16, 0.5, 'triangle', 0.25)),
  lose: (t) => [392, 330, 262, 196].forEach((f, i) => tone(f, t + i * 0.2, 0.5, 'triangle', 0.22)),
  boom: (t) => {
    noise(t, 0.9, 0.5, 900, 60);
    tone(70, t, 0.7, 'sine', 0.35, 32);
  },
  launch: (t) => {
    noise(t, 0.7, 0.22, 300, 2400);
    tone(180, t, 0.6, 'sawtooth', 0.07, 520);
  },
  tech: (t) => [440, 554, 659, 880].forEach((f, i) => tone(f, t + i * 0.06, 0.22, 'sine', 0.16)),
  drum: (t) => {
    tone(62, t, 0.3, 'sine', 0.3, 38);
    noise(t, 0.12, 0.08, 500, 200);
  },
  para: (t) => {
    tone(95, t, 1.1, 'sawtooth', 0.09, 70);
    tone(142, t, 1.1, 'sawtooth', 0.05, 105);
    noise(t, 1.1, 0.1, 500, 1800);
  }, // avião de transporte passando (paraquedistas)
  flak: (t) => {
    [0, 0.11, 0.24].forEach((d) => {
      noise(t + d, 0.18, 0.3, 2400, 200);
      tone(120, t + d, 0.14, 'square', 0.12, 50);
    });
  }, // antiaéreo disparando
  revolt: (t) => {
    noise(t, 0.9, 0.16, 1500, 500);
    tone(62, t, 0.3, 'sine', 0.3, 38);
    tone(62, t + 0.32, 0.3, 'sine', 0.3, 38);
    [0, 0.2, 0.4].forEach((d) => tone(740, t + 0.5 + d, 0.12, 'square', 0.07));
  },
  vote: (t) => {
    tone(1318, t, 0.09, 'sine', 0.2);
    tone(1760, t + 0.1, 0.16, 'sine', 0.2);
  }, // PIADA: abertura da votação
  votepass: (t) => {
    tone(880, t, 0.08, 'sine', 0.18);
    tone(1175, t + 0.09, 0.14, 'sine', 0.18);
  },
}; // multidão + tambores + alerta
export function sfx(n) {
  if (!AU.sfx || !ganho(n)) return;
  const now = performance.now();
  if (now - (AU.t[n] || 0) < (n === 'conquer' || n === 'lost' ? 250 : 120)) return;
  AU.t[n] = now;
  const c = auCtx();
  if (!c) return;
  bus = saida(n);
  try {
    SFX[n](c.currentTime);
  } finally {
    bus = null;
  }
}
// efeito sonoro a partir de arquivo (ex.: canhão dos navios): baixa e decodifica uma vez; vol 0..1; obedece ao botão de efeitos
const SMP = new Map();
export function sample(url, vol = 0.6, delay = 0) {
  if (!AU.sfx || !ganho(url)) return;
  const now = performance.now();
  if (now - (AU.t[url] || 0) < 90) return;
  AU.t[url] = now;
  const c = auCtx();
  if (!c) return;
  let p = SMP.get(url);
  if (!p) {
    p = fetch('/' + url)
      .then((r) => r.arrayBuffer())
      .then((b) => c.decodeAudioData(b))
      .catch(() => null);
    SMP.set(url, p);
  }
  p.then((buf) => {
    if (!buf) return;
    const s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = buf;
    g.gain.value = Math.max(0, Math.min(1, vol));
    s.connect(g);
    g.connect(saida(url));
    s.start(c.currentTime + delay);
  });
}
const PENTA = [220, 261.6, 293.7, 329.6, 392, 440, 523.3];
// música: sintetizada, uma por época (tambor e pífano em 1799, marcha de metais em 1914, cordas e tímpanos em 1938; o mundo atual mantém o clima ambiente)
const MUS = {nextT: 0, bar: 0};
function musBar(t, era, tense) {
  const bar = MUS.bar++;
  if (era === 'nap') {
    const b = 0.6,
      D = [293.7, 329.6, 349.2, 392, 440, 466.2, 523.3, 587.3],
      ph = [
        [0, 2, 4, 2],
        [3, 2, 1, 0],
        [2, 4, 5, 4],
        [3, 1, 2, 0],
      ][bar % 4],
      ph2 = [
        [4, 3, 2, 1],
        [0, 2, 3, 4],
        [5, 4, 3, 2],
        [1, 0, 1, 0],
      ][(bar >> 2) % 4],
      pp = bar & 4 ? ph2 : ph;
    for (let i = 0; i < 4; i++) {
      const tt = t + i * b;
      if (i % 2 === 0) tone(78, tt, 0.22, 'sine', 0.16, 42);
      noise(tt + b * 0.5, 0.07, 0.05, 3200, 2600);
      noise(tt + b * 0.75, 0.06, 0.035, 3200, 2600);
      if (i % 2 === 1) noise(tt, 0.09, 0.06, 3000, 2400);
      tone(D[pp[i]] * 2, tt, b * 0.75, 'square', 0.016);
      tone(D[pp[i]], tt, b * 0.75, 'triangle', 0.02);
      if (tense) noise(tt, 0.12, 0.06, 1200, 800);
    }
    return 4 * b;
  }
  if (era === 'ww1') {
    const b = 0.5,
      R = [130.8, 174.6, 196, 130.8][bar % 4];
    for (let i = 0; i < 4; i++) {
      const tt = t + i * b;
      if (i % 2 === 0) {
        tone(R, tt, 0.35, 'sawtooth', 0.045);
        noise(tt, 0.1, 0.08, 300, 150);
      } else {
        for (const r of [2, 2.5, 3]) tone(R * r, tt, 0.2, 'triangle', 0.03);
        noise(tt, 0.07, 0.05, 3500, 2800);
      }
      tone(R * 2 * [1, 1.25, 1.5, 1.25][(i + bar) % 4], tt, b * 0.8, 'sawtooth', 0.014);
      if (tense && i % 2 === 0) SFX.drum(tt);
    }
    return 4 * b;
  }
  if (era === 'ww2') {
    const b = 0.8,
      R = [110, 87.3, 130.8, 82.4][bar % 4],
      ch = bar % 4 === 3 || bar % 4 === 1 ? [1, 1.26, 1.5] : [1, 1.19, 1.5];
    for (const r of ch) {
      tone(R * r, t, 4 * b + 0.2, 'triangle', 0.05);
      tone(R * r * 2.003, t, 4 * b + 0.2, 'sawtooth', 0.009);
      tone(R * r * 0.999, t + 0.05, 4 * b, 'sawtooth', 0.008);
    }
    tone(R / 2, t, 4 * b, 'sine', 0.09);
    tone(92, t, 0.5, 'sine', 0.22, 44);
    tone(92, t + 2 * b, 0.4, 'sine', 0.14, 44);
    if (tense) {
      for (let i = 1; i < 4; i += 2) tone(92, t + i * b, 0.3, 'sine', 0.12, 44);
      noise(t + 3 * b, 0.25, 0.06, 2500, 6000);
    }
    if (bar % 2 === 1) tone(R * 4 * [1, 1.19, 1.5, 1.26][(bar >> 1) % 4], t + b, 2.2, 'triangle', 0.03);
    return 4 * b;
  }
  const root = (tense ? [110, 103.8, 92.5, 103.8] : [110, 98, 87.3, 98])[AU.ch++ % 4];
  if (tense)
    for (let i = 0; i < 4; i++)
      setTimeout(() => {
        if (AU.mus && AU.ctx && ctl.synth()) comoMusica(() => SFX.drum(AU.ctx.currentTime));
      }, i * 1000);
  tone(root, t, 4.6, 'sine', 0.09);
  tone(root * 1.5, t, 4.6, 'sine', 0.045);
  tone(root * 2, t + 0.2, 4.2, 'triangle', 0.02);
  if (Math.random() < 0.75) tone(PENTA[(Math.random() * PENTA.length) | 0], t + 1 + Math.random() * 2, 2, 'triangle', 0.04);
  return 4;
}
setInterval(() => {
  if (!AU.mus || !AU.ctx || document.hidden || !ctl.synth()) {
    MUS.nextT = 0;
    return;
  }
  const c = AU.ctx.currentTime,
    tense = ctl.atk() > 0;
  if (MUS.nextT < c) MUS.nextT = c + 0.05;
  let g = 0;
  while (MUS.nextT < c + 0.5 && g++ < 3) MUS.nextT += comoMusica(() => musBar(MUS.nextT, ctl.sc(), tense));
}, 120);
addEventListener(
  'pointerdown',
  () => {
    if (AU.sfx || AU.mus) auCtx();
  },
  {once: true},
);

// espada de quando o jogador declara guerra (public/espada.mp3)
let espada = null;
export async function sfxEspada() {
  if (!AU.sfx || !ganho('espada.mp3')) return;
  const c = auCtx();
  if (!c) return;
  try {
    espada ||= await c.decodeAudioData(await (await fetch('/espada.mp3')).arrayBuffer());
    const s = c.createBufferSource();
    s.buffer = espada;
    s.connect(saida('espada.mp3'));
    s.start();
    AU.espadas = (AU.espadas || 0) + 1; // contagem para os testes de tela
  } catch (err) {
    regAviso('som de declarar guerra', err);
  }
}
// corneta da declaração de guerra (public/guerra.mp3). Só toca de novo 6 s depois de a anterior TERMINAR.
let corneta = null,
  cornetaLivre = 0;
export async function sfxGuerra() {
  if (!AU.sfx || !ganho('guerra.mp3') || performance.now() < cornetaLivre) return false;
  const c = auCtx();
  if (!c) return false;
  cornetaLivre = Infinity; // reserva já: várias declarações juntas não tocam em cima umas das outras
  try {
    corneta ||= await c.decodeAudioData(await (await fetch('/guerra.mp3')).arrayBuffer());
    const s = c.createBufferSource();
    s.buffer = corneta;
    s.connect(saida('guerra.mp3'));
    s.start();
    cornetaLivre = performance.now() + (corneta.duration + 6) * 1000;
    AU.cornetas = (AU.cornetas || 0) + 1; // contagem para os testes de tela
    return true;
  } catch (err) {
    cornetaLivre = 0;
    regAviso('som da declaração de guerra', err);
    return false;
  }
}
