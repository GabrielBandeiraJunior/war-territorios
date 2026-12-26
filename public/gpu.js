import {regAviso} from './registro.js';
// Aceleração gráfica (placa de vídeo). No .exe a opção fica na engrenagem e vem ligada; no site só dá para mostrar se está em uso.
const LOOP = /^(localhost|127\.0\.0\.1|\[::1\])$/;
const post = (p, body) => fetch(p, {method: 'POST', headers: {'x-war': '1'}, body}).then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))));

// nome da placa em uso e se o navegador está desenhando pelo processador
export function gpuInfo() {
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return {soft: true, name: ''};
    const e = gl.getExtension('WEBGL_debug_renderer_info');
    const raw = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '';
    const x = gl.getExtension('WEBGL_lose_context');
    if (x) x.loseContext();
    const m = raw.match(/^ANGLE \([^,]*, (.*?)(?: \(0x[0-9a-f]+\))?(?: Direct3D.*)?(?:, .*)?\)$/i);
    return {soft: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(raw), name: m ? m[1] : raw};
  } catch {
    return {soft: false, name: ''};
  }
}

export function initGpu({$, toast, SINFO}) {
  const row = $('#gpurow'),
    ck = $('#gpuck'),
    st = $('#gpust'),
    re = $('#gpure');
  if (!row) return;
  const {soft, name} = gpuInfo();
  const using = soft ? '⚠ Placa de vídeo fora de uso: o jogo está sendo desenhado pelo processador.' : '✔ Em uso' + (name ? ': ' + name : '');
  st.textContent = soft ? using + ' Ative a aceleração gráfica nas configurações do navegador.' : using;
  SINFO.then(async (j) => {
    if (!j || !j.local || !LOOP.test(location.hostname)) return;
    const g = await fetch('/api/gpu', {cache: 'no-store'}).then((r) => (r.ok ? r.json() : null));
    if (!g || !g.can) return;
    let run = null;
    try {
      run = sessionStorage.getItem('war_gpu_run');
      if (!localStorage.getItem('war_app')) {
        // ainda no perfil comum do Edge: guarda nome e preferências para a janela própria do jogo
        const o = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (/^war[._]/.test(k)) o[k] = localStorage.getItem(k);
        }
        await post('/api/prefs', JSON.stringify(o)).catch(() => {});
      }
    } catch (err) {
      regAviso('guardar war_gpu_run', err);
    }
    const draw = () => {
      const pend = run !== (ck.checked ? '1' : '0');
      re.style.display = pend ? '' : 'none';
      st.textContent = pend ? 'Reabra o jogo para aplicar.' : soft && ck.checked ? using + ' Atualize o driver de vídeo do Windows.' : using;
    };
    ck.checked = g.on;
    ck.closest('label').style.display = '';
    draw();
    ck.onchange = async () => {
      try {
        await post('/api/gpu?on=' + (ck.checked ? 1 : 0));
      } catch (e) {
        ck.checked = !ck.checked;
        toast('⚠ Não consegui salvar a opção: ' + e.message);
      }
      draw();
    };
    re.onclick = async () => {
      re.disabled = true;
      try {
        await post('/api/gpu/reopen?r=' + (new URLSearchParams(location.search).get('r') || ''));
        toast('Reabrindo o jogo… Se esta janela continuar aberta, pode fechá-la.');
      } catch (e) {
        toast('⚠ Não consegui reabrir: ' + e.message);
      }
      setTimeout(() => (re.disabled = false), 8000);
    };
  }).catch(() => {});
}
