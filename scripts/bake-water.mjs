// Divide os setores cortados por água estreita (layout wl 3). Os setores vivem na grade de 0,5°, mas a água aparece no raster fino
// (4× mais detalhado): um estreito mais fino que uma célula deixava um setor com dois pedaços na tela e um só no jogo.
// Pedaços já soltos na grade do jogo (ilhas) o próprio genWorld separa; aqui entra só o que a grade não enxerga.
// Uso: node scripts/bake-water.mjs   (rode de novo depois de bake-provinces/bake-small; só grava as constantes *3 de public/data.js)
// Gera: RREG3 (célula -> setor), RNAT3, RNAME3, RSPLIT3 (pedaços de um mesmo setor) e RCUT3 (células vizinhas "por terra" que têm água no meio).
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const W = 720,
  H = 348,
  F = 4,
  FW = W * F,
  FH = H * F,
  NF = FW * FH;
const MIN_PX = 16; // pedaço menor que uma célula é ruído do litoral
const MIN_AGUA = 2; // células: tamanho mínimo de um pedaço para virar setor...
const MIN_DESENHO = 32; // pixels finos: exclave que aparece no mapa mas não tem nenhuma célula na grade também vira setor
const EXCLAVES = {Tərtər: 'Naquichevão'};
const SEM_DIVIDIR = new Set(['Antártica']);
const NOMES = {'Balikesir|Norte': 'Trácia', 'Guangdong|Sul': 'Hainan'};

const dataPath = new URL('../public/data.js', import.meta.url);
const D = await import(dataPath.href);
const b64 = (s) => new Uint8Array(Buffer.from(s, 'base64'));
const enc = (a) => Buffer.from(a).toString('base64');
const save = (values) => {
  const raw = fs.readFileSync(dataPath, 'utf8'),
    crlf = raw.includes('\r\n');
  let data = raw.replace(/\r\n/g, '\n');
  if (!data.endsWith('\n')) data += '\n';
  for (const [n, v] of values) {
    const line = 'export const ' + n + '=' + JSON.stringify(v) + ';\n',
      re = new RegExp('^export const ' + n + '=.*\\n', 'm');
    data = re.test(data) ? data.replace(re, () => line) : data + line;
  }
  fs.writeFileSync(dataPath, crlf ? data.replace(/\n/g, '\r\n') : data);
};

const fine = new Uint16Array(NF);
{
  const a = b64(D.FRASTER);
  let p = 0;
  for (let i = 0; i < a.length; i += 2) for (let k = 0; k < a[i + 1]; k++) fine[p++] = a[i];
}

// setor de cada pixel fino: o mesmo voto ponderado que o cliente usa para desenhar (votePix em client.js)
function assign(reg, natOf) {
  const out = new Int32Array(NF).fill(-1);
  for (let v = 0; v < FH; v++)
    for (let u = 0; u < FW; u++) {
      const p = v * FW + u,
        fn = fine[p];
      if (!fn) continue;
      const cx = (u + 0.5) / F - 0.5,
        cy = (v + 0.5) / F - 0.5,
        i0 = Math.floor(cx),
        j0 = Math.floor(cy),
        fx = cx - i0,
        fy = cy - j0;
      const acc = new Map();
      for (let k = 0; k < 4; k++) {
        const x = i0 + (k & 1),
          y = j0 + (k >> 1);
        if (x < 0 || y < 0 || x >= W || y >= H || natOf[y * W + x] !== fn) continue;
        const wt = (k & 1 ? fx : 1 - fx) * (k >> 1 ? fy : 1 - fy) + 1e-6,
          r = reg[y * W + x];
        acc.set(r, (acc.get(r) || 0) + wt);
      }
      let best = -1,
        bw = -1;
      for (const [r, w] of acc)
        if (w > bw) {
          bw = w;
          best = r;
        }
      if (best < 0) {
        let bd = 1e9;
        for (let dy = -4; dy <= 4; dy++)
          for (let dx = -4; dx <= 4; dx++) {
            const x = Math.round(cx) + dx,
              y = Math.round(cy) + dy;
            if (x < 0 || y < 0 || x >= W || y >= H || natOf[y * W + x] !== fn) continue;
            const d = (x - cx) ** 2 + (y - cy) ** 2;
            if (d < bd) {
              bd = d;
              best = reg[y * W + x];
            }
          }
      }
      out[p] = best;
    }
  return out;
}

// 1ª passada: divide os setores
async function split() {
  const BREG = new Int16Array(W * H);
  {
    const a = b64(D.RREG);
    let p = 0;
    for (let i = 0; i < a.length; i += 3) {
      const v = ((a[i] << 8) | a[i + 1]) - 1;
      for (let k = 0; k < a[i + 2]; k++) BREG[p++] = v;
    }
  }
  const BNAT = Array.from(b64(D.RNAT)),
    names = D.RNAME.split('|');
  const natOf = new Uint16Array(W * H);
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) if (BREG[y * W + x] >= 0) natOf[y * W + x] = BNAT[BREG[y * W + x]];

  // componentes (4 vizinhos) de pixels do mesmo setor
  const px = assign(BREG, natOf),
    comp = new Int32Array(NF).fill(-1),
    size = [],
    st = new Int32Array(NF);
  for (let p = 0; p < NF; p++) {
    if (px[p] < 0 || comp[p] >= 0) continue;
    const r = px[p],
      c = size.length;
    let sp = 0,
      n = 0;
    st[sp++] = p;
    comp[p] = c;
    while (sp) {
      const q = st[--sp],
        u = q % FW;
      n++;
      for (const t of [u > 0 ? q - 1 : -1, u < FW - 1 ? q + 1 : -1, q - FW, q + FW]) {
        if (t < 0 || t >= NF || comp[t] >= 0 || px[t] !== r) continue;
        comp[t] = c;
        st[sp++] = t;
      }
    }
    size.push(n);
  }

  // cada setor, por bloco contíguo na grade do jogo (os blocos separados entre si o genWorld já trata)
  const seen = new Uint8Array(W * H),
    blocks = [];
  for (let i = 0; i < W * H; i++) {
    if (!natOf[i] || seen[i]) continue;
    const r = BREG[i],
      q = [i];
    seen[i] = 1;
    for (let h = 0; h < q.length; h++) {
      const c = q[h],
        x = c % W;
      for (const t of [x > 0 ? c - 1 : -1, x < W - 1 ? c + 1 : -1, c - W, c + W])
        if (t >= 0 && t < W * H && natOf[t] && BREG[t] === r && !seen[t]) {
          seen[t] = 1;
          q.push(t);
        }
    }
    blocks.push({r, cells: q.sort((a, b) => a - b)});
  }
  blocks.sort((a, b) => a.r - b.r || b.cells.length - a.cells.length);

  const reg3 = Int16Array.from(BREG),
    nat3 = BNAT.slice(),
    names3 = names.slice(),
    used = new Set(names),
    groups = new Map();
  for (const {r, cells} of blocks) {
    if (cells.length < 2 * MIN_AGUA || SEM_DIVIDIR.has(D.NAMES[BNAT[r] - 1])) continue;
    const pieces = new Map(),
      loose = [];
    for (const c of cells) {
      const hist = new Map(),
        x = c % W,
        y = (c / W) | 0;
      for (let dy = 0; dy < F; dy++)
        for (let dx = 0; dx < F; dx++) {
          const p = (y * F + dy) * FW + x * F + dx;
          if (px[p] === r && size[comp[p]] >= MIN_PX) hist.set(comp[p], (hist.get(comp[p]) || 0) + 1);
        }
      const top = [...hist].sort((a, b) => b[1] - a[1])[0];
      if (top) (pieces.get(top[0]) || pieces.set(top[0], []).get(top[0])).push(c);
      else loose.push(c);
    }
    const keep = [...pieces.values()].filter((p) => p.length >= MIN_AGUA).sort((a, b) => b.length - a.length);
    if (keep.length < 2) continue;
    // o que sobrou (ilhotas, células sem pixel) vai para o pedaço mais próximo
    const rest = [...[...pieces.values()].filter((p) => p.length < MIN_AGUA), ...loose.map((c) => [c])],
      base = keep.map((p) => p.slice()),
      dist = (a, b) => Math.hypot((a % W) - (b % W), ((a / W) | 0) - ((b / W) | 0));
    for (const p of rest) {
      let best = 0,
        bd = 1e9;
      base.forEach((b, k) => {
        for (const a of p)
          for (const c of b) {
            const d = dist(a, c);
            if (d < bd) {
              bd = d;
              best = k;
            }
          }
      });
      keep[best].push(...p);
    }
    const mid = (p) => p.reduce((s, c) => [s[0] + (c % W) / p.length, s[1] + ((c / W) | 0) / p.length], [0, 0]);
    const main = mid(keep[0]),
      group = groups.get(r) || groups.set(r, [r]).get(r),
      log = [names[r] + ' (' + keep[0].length + ')'];
    for (let k = 1; k < keep.length; k++) {
      const m = mid(keep[k]),
        dx = (m[0] - main[0]) * Math.cos(((84 - main[1] * 0.5) * Math.PI) / 180),
        dy = m[1] - main[1];
      const dir = Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 'Norte' : 'Sul') : dx > 0 ? 'Leste' : 'Oeste';
      let name = NOMES[names[r] + '|' + dir];
      if (!name) {
        const make = (n) => {
          const tag = dir + (n > 1 ? ' ' + n : '');
          return names[r].endsWith(')') ? names[r].slice(0, -1) + ', ' + tag + ')' : names[r] + ' (' + tag + ')';
        };
        let n = 1;
        while (used.has(make(n))) n++;
        name = make(n);
      }
      used.add(name);
      const id = nat3.length;
      nat3.push(BNAT[r]);
      names3.push(name);
      group.push(id);
      for (const c of keep[k]) reg3[c] = id;
      log.push(name + ' (' + keep[k].length + ')');
    }
    console.log(D.NAMES[BNAT[r] - 1] + ' | ' + log.join(' + '));
  }

  // exclaves sem célula própria: os pixels aparecem como parte de um setor distante. Ganham as células onde são a maior parte do desenho.
  const inComp = new Map(); // componente -> Map(célula -> pixels)
  for (let q = 0; q < NF; q++) {
    const c = comp[q];
    if (c < 0 || size[c] < MIN_DESENHO) continue;
    const cell = (((q / FW) | 0) / F | 0) * W + (((q % FW) / F) | 0),
      m = inComp.get(c) || inComp.set(c, {r: px[q], cells: new Map()}).get(c);
    m.cells.set(cell, (m.cells.get(cell) || 0) + 1);
  }
  const left = new Map();
  for (let i = 0; i < W * H; i++) if (reg3[i] >= 0) left.set(reg3[i], (left.get(reg3[i]) || 0) + 1);
  for (const [c, {r, cells}] of inComp) {
    if (SEM_DIVIDIR.has(D.NAMES[BNAT[r] - 1]) || [...cells.keys()].some((i) => BREG[i] === r)) continue;
    const take = [...cells]
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, Math.max(1, Math.round(size[c] / (F * F))))
      .map(([i]) => i)
      .filter((i) => reg3[i] < 0 || left.get(reg3[i]) > 1);
    if (!take.length) continue;
    const name = EXCLAVES[names[r]] || names[r] + ' (exclave)',
      id = nat3.length;
    nat3.push(BNAT[r]);
    names3.push(name);
    (groups.get(r) || groups.set(r, [r]).get(r)).push(id);
    for (const i of take) {
      if (reg3[i] >= 0) left.set(reg3[i], left.get(reg3[i]) - 1);
      reg3[i] = id;
    }
    console.log(D.NAMES[BNAT[r] - 1] + ' | exclave: ' + name + ' (' + take.length + '), antes parte de ' + names[r]);
  }

  const rle = [];
  for (let p = 0; p < W * H; ) {
    const v = reg3[p];
    let l = 1;
    while (p + l < W * H && reg3[p + l] === v && l < 255) l++;
    rle.push((v + 1) >> 8, (v + 1) & 255, l);
    p += l;
  }
  save([
    ['RREG3', enc(rle)],
    ['RNAT3', enc(nat3)],
    ['RNAME3', names3.join('|')],
    ['RSPLIT3', [...groups.values()]],
    ['RCUT3', []],
  ]);
  console.log('\nsetores divididos: ' + groups.size + ' | novos: ' + (nat3.length - BNAT.length));
  // 2ª passada em outro processo: precisa do mundo já montado com os setores novos
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--cortes'], {stdio: 'inherit'});
  process.exit(r.status ?? 1);
}

// 2ª passada: vizinhanças da grade do jogo que não se tocam no mapa fino e têm água no meio (ou, entre pedaços do mesmo setor, terra de outro)
async function cuts() {
  const {genWorld, fixPieces} = await import('../public/world.js');
  const {SEM_MAR} = await import('../public/semmar.js');
  const w = genWorld(1, 3, ''),
    {reg, LAND: natOf, regions} = w;
  const px = assign(reg, natOf);
  for (const [p, s] of fixPieces(px, FW, regions)) px[p] = s;
  const key = (a, b) => (a < b ? a + ',' + b : b + ',' + a);
  const touch = new Set();
  for (let p = 0; p < NF; p++) {
    const a = px[p],
      u = p % FW;
    if (a < 0) continue;
    for (const q of [u < FW - 1 ? p + 1 : -1, p + FW, u > 0 ? p + FW - 1 : -1, u < FW - 1 ? p + FW + 1 : -1]) {
      if (q < 0 || q >= NF || px[q] < 0 || px[q] === a) continue;
      touch.add(key(a, px[q]));
    }
  }
  const edges = new Map();
  for (let i = 0; i < W * H; i++) {
    if (reg[i] < 0) continue;
    for (const j of [(i % W) + 1 < W ? i + 1 : -1, i + W]) {
      if (j < 0 || j >= W * H || reg[j] < 0 || reg[i] === reg[j]) continue;
      const k = key(reg[i], reg[j]);
      if (!touch.has(k)) (edges.get(k) || edges.set(k, []).get(k)).push([i, j]);
    }
  }
  // existe caminho por terra (de qualquer setor) entre os dois, em volta do par de células? então quem separa é um terceiro setor, não a água
  const landPath = (i, j) => {
    const a = reg[i],
      b = reg[j];
    const x0 = Math.max(0, (Math.min(i % W, j % W) - 1) * F),
      x1 = Math.min(FW - 1, (Math.max(i % W, j % W) + 2) * F - 1),
      y0 = Math.max(0, (Math.min((i / W) | 0, (j / W) | 0) - 1) * F),
      y1 = Math.min(FH - 1, (Math.max((i / W) | 0, (j / W) | 0) + 2) * F - 1);
    const seen = new Set(),
      q = [];
    let other = false;
    for (let v = y0; v <= y1; v++)
      for (let u = x0; u <= x1; u++) {
        const p = v * FW + u;
        if (px[p] === a) {
          seen.add(p);
          q.push(p);
        } else if (px[p] === b) other = true;
      }
    if (!q.length || !other) return true; // sem pixel para julgar: não mexe
    while (q.length) {
      const p = q.pop(),
        u = p % FW,
        v = (p / FW) | 0;
      for (let dv = -1; dv <= 1; dv++)
        for (let du = -1; du <= 1; du++) {
          const nu = u + du,
            nv = v + dv,
            t = nv * FW + nu;
          if (nu < x0 || nu > x1 || nv < y0 || nv > y1 || seen.has(t) || !fine[t]) continue;
          if (px[t] === b) return true;
          seen.add(t);
          q.push(t);
        }
    }
    return false;
  };
  const dry = new Set(SEM_MAR),
    out = [];
  let pairs = 0;
  for (const [k, list] of edges) {
    const [a, b] = k.split(',').map(Number);
    if (!regions[a].adj.includes(b)) continue;
    const A = regions[a],
      B = regions[b],
      label = D.NAMES[A.nat - 1] + ' ' + A.name + ' <-> ' + D.NAMES[B.nat - 1] + ' ' + B.name;
    if (list.some(([i, j]) => landPath(i, j))) {
      // há terra entre eles: só importa se são pedaços do mesmo setor (exclave): deixam de ser vizinhos, sem travessia por mar
      if (A.grp !== undefined && A.grp === B.grp) {
        out.push(...list.map((e) => [...e, 1]));
        console.log('separada por terra: ' + label);
      }
      continue;
    }
    if (dry.has(D.NAMES[A.mod - 1]) || dry.has(D.NAMES[B.mod - 1])) {
      console.log('mantida (país sem mar): ' + label);
      continue;
    }
    pairs++;
    out.push(...list);
    console.log('cortada: ' + label);
  }
  out.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  save([['RCUT3', out]]);
  console.log('\nvizinhanças cortadas: ' + pairs);
}

await (process.argv.includes('--cortes') ? cuts() : split());
