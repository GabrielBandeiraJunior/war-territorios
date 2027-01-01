// Escolhe as etapas do check que as mudanças desde a última publicação (origin/main) podem afetar. Na dúvida, roda.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const git = (...a) => execFileSync('git', a, {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8});
// tudo o que o servidor importa, direto ou não: mexer aqui pode mudar as regras
function doServidor() {
  const vistos = new Set(),
    fila = ['src/index.js'];
  for (const f of fila) {
    if (vistos.has(f) || !fs.existsSync(f)) continue;
    vistos.add(f);
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/from\s*['"](\.[^'"]+)['"]/g)) fila.push(path.posix.join(path.posix.dirname(f), m[1]));
  }
  return vistos;
}
// telas que qualquer mudança no cliente roda, e as que dependem do arquivo
const BASE = ['barra', 'janelas', 'claro', 'teclas', 'aliancas', 'vassalo', 'foco'];
const TELAS = [
  [/preset/, ['preset']],
  [/i18n|lang-/, ['idiomas']],
  [/ordens|marcas|perfil|conforto|index\.html|client\.js/, ['ordens']],
  [/rolagem|index\.html/, ['rolagem']],
  [/viewfill/, ['mapadip']],
  [/diplomacia|vassal/, ['vassalo']],
  [/diplomacia|alianca/, ['acordos']],
  [/cerca|folha|arte|divisas|client\.js|navyui/, ['desempenho']],
  [/audio|sons|chatui/, ['sons']],
  [/partidas|estado|rede\.js/, ['salvar', 'recarrega', 'pausa']],
  [/navy/, ['navio']],
  [/land|obras|combate|dica|emoji/, ['tropas']],
  [/emoji|cores|panelsui|index\.html/, ['icones']],
  [/eco|build(bar|fab)|recruit|motivos|climate/, ['construir', 'lote', 'petroleo', 'motivos']],
  [/painelsetor|panelsui|layout\.js|evui|conforto|index\.html/, ['layout', 'cards', 'celular', 'avisos', 'fim']],
  [/desenho|alvos/, ['desenho', 'alvos']],
  [/salas|scenarios|vel\.js|index\.html/, ['livre', 'velocidade', 'tardio', 'celular']],
  [/conta|sw\.js/, ['site', 'google']],
  [/client\.js|estado\.js|painelsetor|index\.html/, ['minimo']],
  [/mapagpu|gpu|camera|viewfill|mapgeom|water|terrain|worldfx/, ['nevoa', 'navio']],
  [/modal|dialogo|keys|a11y|news/, ['fim', 'tutorial', 'avisos']],
];
export function escolhe(extras = []) {
  const base = git('merge-base', 'HEAD', 'origin/main').trim(),
    lista = [...git('diff', '--name-only', base).split('\n'), ...git('ls-files', '--others', '--exclude-standard').split('\n')].filter(Boolean),
    // gerados na publicação e textos não mudam o jogo
    mud = [...new Set(lista)].filter((f) => !/\.md$|public\/(build|changelog)\.js$/.test(f)),
    srv = doServidor(),
    regras = mud.some((f) => srv.has(f)),
    local = mud.some((f) => f.startsWith('local/')),
    cli = mud.filter((f) => f.startsWith('public/')),
    telas = new Set(extras),
    scripts = new Set(mud.filter((f) => /^scripts\/[\w-]+\.mjs$/.test(f)).map((f) => f.slice(8, -4))),
    base0 = ['check', 'par', 'srv', 'escolha'].some((f) => scripts.has(f));
  if (cli.length || base0) for (const g of BASE) telas.add(g);
  for (const f of cli) for (const [re, gs] of TELAS) if (re.test(f)) for (const g of gs) telas.add(g);
  // grupos do e2e.mjs que mudaram: o git diz em que função está cada trecho
  if (scripts.has('e2e')) for (const m of git('diff', '-U0', base, '--', 'scripts/e2e.mjs').matchAll(/^(?:@@.*@@ |\+)async function (\w+)/gm)) telas.add(m[1]);
  scripts.delete('e2e');
  const quer = (j) => {
    if (!j.args) return true; // formatação e sintaxe
    const [arq, a] = j.args;
    if (arq === 'e2e') return telas.has(a);
    if (scripts.has(arq) || extras.includes(arq)) return true;
    if (arq === 'semmar') return true;
    if (['modes', 'scen', 'longa', 'fuzz', 'extremo', 'ux', 'itens-ui', 'botoes', 'ui'].includes(arq) || /^--longa/.test(a || '')) return false; // só no completo
    if (arq === 'lifecycle') return local || regras;
    return regras;
  };
  const motivo = mud.length
    ? `${mud.length} arquivo(s) mudaram${regras ? ', inclusive regras' : ''}; telas: ${[...telas].join(', ') || 'nenhuma'}`
    : 'nada mudou desde a última publicação';
  return {quer, motivo};
}
