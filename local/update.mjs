// Atualização automática (GitHub Releases): consulta a versão mais nova e, no .exe, baixa e troca o arquivo sem derrubar salas.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {pipeline} from 'node:stream/promises';
import {Readable} from 'node:stream';
import {sea, BEHIND, VERSION, REPO, SEMVER} from './config.mjs';
import {S} from './state.mjs';
import {handoff} from './lifecycle.mjs';

// sobras de atualizações anteriores (as ainda em uso ficam para a próxima)
if (sea) {
  try {
    const d = path.dirname(process.execPath);
    const b = path.basename(process.execPath);
    for (const f of fs.readdirSync(d)) {
      if (f.startsWith(b + '.old') || f.startsWith(b + '.bad')) {
        try {
          fs.rmSync(path.join(d, f), {force: true});
        } catch {}
      }
    }
  } catch {}
}

const cmpV = (a, b) => {
  const x = String(a).split('.').map(Number);
  const y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return d;
  }
  return 0;
};

const RELEASES_PAGE = 'https://github.com/' + REPO + '/releases/latest';
let upd = {at: 0, data: null, asset: null};

export async function checkUpdate(force) {
  if (BEHIND || S.front) return {cur: S.front ? S.front.v : VERSION, latest: VERSION, newer: false, canApply: false, err: '', page: RELEASES_PAGE}; // jogando numa versão escolhida: não oferece atualização
  if (!force && upd.data && Date.now() - upd.at < 45000) return upd.data;
  try {
    const r = await fetch(process.env.WAR_UPDATE_FEED || 'https://api.github.com/repos/' + REPO + '/releases/latest', {
      headers: {'user-agent': 'WAR-Servidor', accept: 'application/vnd.github+json'},
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw new Error('http ' + r.status);
    const j = await r.json();
    const ver = String(j.tag_name || '').replace(/^v/, '');
    const as = (j.assets || []).find((a) => a.name === 'WAR-Servidor.exe');
    upd = {
      at: Date.now(),
      asset: as || null,
      data: {
        err: '',
        cur: VERSION,
        latest: ver,
        newer: VERSION !== 'dev' && SEMVER.test(ver) && cmpV(ver, VERSION) > 0,
        canApply: !!sea && !!as,
        page: j.html_url || RELEASES_PAGE,
      },
    };
  } catch (e) {
    if (!process.env.WAR_UPDATE_FEED) {
      // a API do GitHub limita 60 consultas/hora por IP: se estourou, descobre a última versão pelo redirecionamento da página (sem limite)
      try {
        const r = await fetch(RELEASES_PAGE, {redirect: 'manual', headers: {'user-agent': 'WAR-Servidor'}, signal: AbortSignal.timeout(8000)});
        const ver = String((r.headers.get('location') || '').split('/tag/')[1] || '').replace(/^v/, '');
        if (SEMVER.test(ver)) {
          const as = {name: 'WAR-Servidor.exe', browser_download_url: 'https://github.com/' + REPO + '/releases/download/v' + ver + '/WAR-Servidor.exe'};
          upd = {
            at: Date.now(),
            asset: as,
            data: {
              err: '',
              cur: VERSION,
              latest: ver,
              newer: VERSION !== 'dev' && cmpV(ver, VERSION) > 0,
              canApply: !!sea,
              page: 'https://github.com/' + REPO + '/releases/tag/v' + ver,
            },
          };
          return upd.data;
        }
      } catch {}
    }
    const err = String((e && e.message) || e).slice(0, 120);
    if (!upd.data) upd = {at: Date.now() - 90000, asset: null, data: {cur: VERSION, latest: VERSION, newer: false, canApply: false, err, page: RELEASES_PAGE}};
    else {
      upd.at = Date.now() - 90000;
      upd.data.err = err;
    }
  }
  return upd.data;
}

// baixa o novo .exe, troca o arquivo em execução (renomeia o antigo) e reinicia sozinho
export async function applyUpdate() {
  if (S.updating) return {ok: true};
  const d = await checkUpdate(true);
  if (!d.newer || !d.canApply || !upd.asset) return {ok: false, error: 'sem atualização disponível'};
  const a = upd.asset;
  const url = a.browser_download_url;
  if (!process.env.WAR_UPDATE_FEED && !String(url).startsWith('https://github.com/' + REPO + '/releases/download/')) return {ok: false, error: 'origem inválida'};
  S.updating = true;
  const exe = process.execPath;
  const nw = exe + '.new';
  const old = exe + '.old' + Date.now();
  try {
    const r = await fetch(url, {redirect: 'follow', headers: {'user-agent': 'WAR-Servidor'}});
    if (!r.ok || !r.body) throw new Error('download falhou (' + r.status + ')');
    await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(nw));
    const st = fs.statSync(nw);
    if (a.size && st.size !== a.size) throw new Error('arquivo incompleto');
    if (/^sha256:/.test(a.digest || '')) {
      const h = crypto.createHash('sha256').update(fs.readFileSync(nw)).digest('hex');
      if (h !== a.digest.slice(7)) throw new Error('verificação falhou');
    }
    fs.renameSync(exe, old);
    try {
      fs.renameSync(nw, exe);
    } catch (e) {
      fs.renameSync(old, exe);
      throw e;
    }
    const h = await handoff();
    if (!h.ok) {
      try {
        fs.rmSync(exe + '.bad', {force: true});
        fs.renameSync(exe, exe + '.bad');
        fs.renameSync(old, exe);
      } catch {}
      S.updating = false;
      return h;
    }
    return {ok: true};
  } catch (e) {
    S.updating = false;
    try {
      fs.rmSync(nw, {force: true});
    } catch {}
    return {ok: false, error: String((e && e.message) || e)};
  }
}
