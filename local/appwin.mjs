// Janela do jogo no .exe: o Edge em modo aplicativo, com um perfil SÓ do WAR. No perfil comum do usuário o jogo herdaria a opção
// "usar aceleração gráfica" do Edge dele e, com o Edge já aberto, os argumentos de GPU seriam ignorados.
import {exec, execFile} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {PORT, ROOM_ID} from './config.mjs';

// (testes, que nunca abrem janela, não mexem na configuração de verdade)
const DIR = process.env.WAR_APP_DIR || (process.env.WAR_NO_OPEN ? path.join(os.tmpdir(), 'WAR-teste') : path.join(process.env.LOCALAPPDATA || os.homedir(), 'WAR'));
export const PROFILE = path.join(DIR, 'navegador');
const CFG = path.join(DIR, 'janela.json'); // {gpu, prefs}: a opção da GPU e as preferências vindas do perfil antigo

const readJson = (f) => {
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8')) || {};
  } catch {
    return {};
  }
};
const saveCfg = (o) => {
  fs.mkdirSync(DIR, {recursive: true});
  fs.writeFileSync(CFG, JSON.stringify({...readJson(CFG), ...o}));
};
export const gpuOn = () => readJson(CFG).gpu !== false; // ligada por padrão
export const setGpu = (on) => saveCfg({gpu: !!on});
export const savePrefs = (o) => {
  const prefs = {};
  for (const [k, v] of Object.entries(o || {})) if (/^war[._]/.test(k) && typeof v === 'string') prefs[k] = v;
  saveCfg({prefs});
};

export const edgeArgs = (on) => [
  '--no-first-run',
  '--no-default-browser-check',
  // nunca entrar sozinho na conta Microsoft do Windows: o Edge traria histórico, favoritos e senhas do usuário para o perfil do jogo
  '--disable-sync',
  '--allow-browser-signin=false',
  '--disable-features=msImplicitSignin,msEdgeWelcomePage',
  '--disable-background-mode', // fechou a janela, o processo acaba (senão a próxima abertura ignoraria os argumentos)
  ...(on ? ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--force_high_performance_gpu'] : ['--disable-gpu']),
];

// perfil da janela: a chave "aceleração gráfica" do próprio Edge acompanha a opção do jogo, e o perfil já nasce como "apresentado"
// (senão o Edge abre a página de boas-vindas dele junto com o jogo)
function patchJson(f, fn) {
  try {
    const old = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '{}';
    const o = JSON.parse(old);
    fn(o);
    const now = JSON.stringify(o);
    if (now === JSON.stringify(JSON.parse(old))) return;
    fs.mkdirSync(path.dirname(f), {recursive: true});
    fs.writeFileSync(f, now);
  } catch (e) {
    console.error('perfil da janela:', e && e.message);
  }
}
function prepProfile(on) {
  patchJson(path.join(PROFILE, 'Local State'), (o) => {
    o.hardware_acceleration_mode = {...o.hardware_acceleration_mode, enabled: on};
    o.fre = {...o.fre, has_user_seen_fre: true, has_first_visible_browser_session_completed: true};
  });
  patchJson(path.join(PROFILE, 'Default', 'Preferences'), (o) => {
    o.browser = {...o.browser, has_seen_welcome_page: true};
    o.signin = {...o.signin, allowed: false, allowed_on_next_startup: false};
  });
  try {
    fs.closeSync(fs.openSync(path.join(PROFILE, 'First Run'), 'a'));
  } catch {}
}

// abre numa janela de aplicativo (sem barra de abas); se não der, no navegador padrão
export function openApp({plain = false, room = ''} = {}) {
  const base = 'http://localhost:' + PORT;
  const url = plain ? base : base + '/app' + (ROOM_ID.test(room) ? '?r=' + room : '');
  const on = gpuOn();
  prepProfile(on);
  exec(`start "" msedge --app="${url}" --user-data-dir="${PROFILE}" ${edgeArgs(on).join(' ')} --window-size=1360,820`, (e) => {
    if (e) exec(`start "" "${base}"`);
  });
}

// processos principais do Edge que usam o perfil do WAR (nunca os do Edge do usuário)
const appPids = () =>
  new Promise((ok) => {
    const q = PROFILE.replace(/'/g, "''");
    const ps = `Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine.Contains('${q}') -and -not $_.CommandLine.Contains('--type=') } | ForEach-Object { $_.ProcessId }`;
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], {windowsHide: true, timeout: 15000}, (e, out) =>
      ok((String(out || '').match(/\d+/g) || []).map(Number)),
    );
  });
const kill = (pid, force) => new Promise((ok) => execFile('taskkill', ['/PID', String(pid), ...(force ? ['/F'] : [])], {windowsHide: true}, () => ok()));

// fecha a janela do jogo e abre de novo (a GPU só muda quando o processo do Edge começa)
export async function reopenApp(room) {
  let pids = await appPids();
  for (const p of pids) await kill(p, false); // fechamento normal: o navegador grava as preferências
  for (let i = 0; i < 6 && pids.length; i++) {
    await new Promise((r) => setTimeout(r, 400));
    pids = await appPids();
  }
  for (const p of pids) await kill(p, true);
  if (pids.length) await new Promise((r) => setTimeout(r, 500));
  openApp({room});
}

// página de entrada da janela: marca que é a janela do jogo, traz uma única vez as preferências do perfil antigo e segue para o jogo
export function appPage(room) {
  const data = JSON.stringify({gpu: gpuOn() ? '1' : '0', prefs: readJson(CFG).prefs || null, to: ROOM_ID.test(room) ? '/?r=' + room : '/'}).replace(/</g, '\\u003c');
  return `<!doctype html><meta charset="utf-8"><title>WAR</title><style>body{background:#0b1622}</style><script>
const d=${data};
try{sessionStorage.setItem('war_gpu_run',d.gpu);localStorage.setItem('war_app','1');
if(d.prefs&&!localStorage.getItem('war_imp')){for(const k in d.prefs)if(localStorage.getItem(k)===null)localStorage.setItem(k,d.prefs[k]);localStorage.setItem('war_imp','1')}}catch(e){}
location.replace(d.to);
</script>`;
}
