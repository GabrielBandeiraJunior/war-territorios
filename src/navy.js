// Marinha (branch futuro): um navio de guerra por era, construído num setor com porto e mandado "guardar" um setor litorâneo qualquer do mapa (perto ou longe).
// Parado no posto, ele dispara sozinho (a cada `cd` s) em UM alvo por salva: 1º navios inimigos ao alcance, 2º tropas inimigas a caminho (marchas) de setores
// do alcance; nunca setores em terra firme. Os métodos entram na classe Game (mixin, ver game.js).
import {W, wdx, seaPath, seaPos, waterRoute, waterComp} from '../public/world.js';
import {NAVY, NAVYC, navyKey} from '../public/navydata.js';

const dist = (ax, ay, bx, by) => Math.hypot(wdx(ax, bx), by - ay);
// linha de visão pela água: o tiro não atravessa terra (ex.: navio no Atlântico não atinge tropa no Pacífico). Ignora a terra colada no alvo (costa).
function seaLos(LAND, ax, ay, bx, by) {
  const H = LAND.length / W,
    dx = wdx(ax, bx),
    dy = by - ay,
    L = Math.hypot(dx, dy),
    n = Math.ceil(L / 0.5);
  for (let i = 1; i < n; i++) {
    if (L - (i * L) / n < 1.5) break;
    const x = ((Math.floor(ax + (dx * i) / n) % W) + W) % W,
      y = Math.floor(ay + (dy * i) / n);
    if (y >= 0 && y < H && LAND[y * W + x]) return false;
  }
  return true;
}
const rn = (r) => r.name || 'setor ' + r.idx;
const SP = new WeakMap(); // rota marítima de cada marcha (calculada uma vez)

export {seaLos};
export const navyMethods = {
  navyCfg() {
    return NAVY[navyKey(this.settings.sc)];
  },
  shipsOf(nat) {
    return this.ships.filter((s) => s.nat === nat);
  },
  // célula de água mais próxima (até o raio R) de um ponto; null se não houver
  nearWater(x, y, R) {
    const L = this.w.LAND,
      H = L.length / W,
      cx = Math.floor(x),
      cy = Math.floor(y);
    for (let k = 0; k <= R; k++)
      for (let dy = -k; dy <= k; dy++)
        for (let dx = -k; dx <= k; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== k) continue;
          const qx = (((cx + dx) % W) + W) % W,
            qy = cy + dy;
          if (qy >= 1 && qy < H - 1 && !L[qy * W + qx]) return [qx + 0.5, qy + 0.5];
        }
    return null;
  },
  // ponto no mar ao lado do setor (para o navio ficar na água e não em cima da terra)
  stationPt(r, from) {
    if (from) {
      // prefere um ponto de água do MESMO mar do navio (setores com lagos/mares fechados na costa não servem de destino)
      const c0 = waterComp(this.regions, from[0], from[1]),
        L = this.w.LAND,
        H = L.length / W;
      let best = null,
        bd = 1e9;
      const step = Math.max(1, Math.floor(r.coast.length / 60));
      for (let q = 0; q < r.coast.length; q += step) {
        const c = r.coast[q],
          cx = c % W,
          cy = (c / W) | 0;
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++) {
            const x = (cx + dx + W) % W,
              y = cy + dy;
            if (y < 1 || y >= H - 1 || L[y * W + x] || waterComp(this.regions, x, y) !== c0) continue;
            const d = dist(from[0], from[1], x + 0.5, y + 0.5);
            if (d < bd) {
              bd = d;
              best = [x + 0.5, y + 0.5];
            }
          }
      }
      if (best) return best;
    }
    const L = this.w.LAND,
      H = L.length / W,
      c = r.coast.length ? r.coast[r.coast.length >> 1] : r.cells[0],
      cx = c % W,
      cy = (c / W) | 0;
    for (let k = 1; k <= 4; k++)
      for (let dy = -k; dy <= k; dy++)
        for (let dx = -k; dx <= k; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== k) continue;
          const x = (cx + dx + W) % W,
            y = cy + dy;
          if (y < 1 || y >= H - 1) continue;
          if (!L[y * W + x]) return [x + 0.5, y + 0.5];
        }
    return [cx + 0.5, cy + 0.5];
  },
  // posto pedido pelo jogador: qualquer ponto do mar vale; em terra só vale o litoral (o navio fica na água ao lado do setor)
  stationAt(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const L = this.w.LAND,
      H = L.length / W,
      px = ((x % W) + W) % W,
      cx = Math.floor(px),
      cy = Math.floor(y);
    if (cy < 1 || cy >= H - 1) return null;
    if (!L[cy * W + cx]) return [px, y];
    const r = this.regions[this.w.reg[cy * W + cx]];
    return r && r.coastal ? this.stationPt(r) : null;
  },
  // posição de uma marcha que está NO MAR (rota real pela água); marchas por terra ou por ar devolvem null (navio não atinge tropas em terra firme)
  marchPos(m) {
    const R = this.regions,
      a = R[m.from],
      b = R[m.to],
      f = Math.min(1, m.t / m.dur);
    let sp = SP.get(m);
    if (sp === undefined) {
      sp = !m.sea || m.k === 'p' ? null : seaPath(R, a, b);
      SP.set(m, sp);
    }
    if (sp) {
      const q = seaPos(sp, f);
      return [q[0], q[1]];
    }
    return null;
  },
  shipFoe(a, b) {
    const N = this.nations[b];
    return a !== b && !!N && !N.neutral && N.alive && !this.peace(a, b);
  },
  buildShip(nat, rid) {
    const r = Number.isInteger(rid) ? this.regions[rid] : null,
      n = this.nations[nat],
      cfg = this.navyCfg();
    if (!r || !n || !n.alive || n.neutral || r.nat !== nat || !r.port || !r.coastal || r.lake || r.rebel || this.ban.has('navy')) return false;
    const say = (x) => n.human && this.emit([nat], {t: 'lg', x});
    const gold = this.wcost(n, cfg.cost);
    if (n.gold < gold) return (say('⚓ ' + cfg.name + ' custa ' + gold + ' de ouro'), false);
    if (this.settings.eco)
      for (const k in cfg.eco)
        if ((n[k] || 0) < cfg.eco[k])
          return (
            say(
              '⚓ ' +
                cfg.name +
                ' exige ' +
                Object.entries(cfg.eco)
                  .map(([a, b]) => b + ' de ' + {iron: 'ferro', coal: 'carvão', wood: 'madeira', oil: 'petróleo'}[a])
                  .join(' e '),
            ),
            false
          );
    n.gold -= gold;
    if (this.settings.eco) for (const k in cfg.eco) n[k] -= cfg.eco[k];
    const [x, y] = this.stationPt(r);
    this.ships.push({id: this.sid++, nat, hp: cfg.hp, x, y, tx: x, ty: y, at: r.id, st: 'guard', cd: this.gt + 3, lg: 0, mv: this.gt});
    this.navyDirty = true;
    say('⚓ ' + cfg.name + ' pronto em ' + rn(r) + ': escolha o setor que ele vai guardar');
    return true;
  },
  // manda o navio guardar um setor litorâneo (qualquer um do mapa)
  moveShip(nat, sid, rid, px, py) {
    const s = this.ships.find((x) => x.id === sid),
      r = Number.isInteger(rid) ? this.regions[rid] : null,
      pt = r ? (r.coastal ? this.stationPt(r, s && [s.x, s.y]) : null) : this.stationAt(px, py);
    if (!s || s.nat !== nat || !pt) {
      if (s && s.nat === nat && this.nations[nat].human) this.emit([nat], {t: 'lg', x: '⚓ Posto inválido: escolha um ponto do mar ou um setor litorâneo'});
      return false;
    }
    let [x, y] = pt;
    let pa = waterRoute(this.regions, s.x, s.y, x, y); // o navio só viaja pela água (contorna a terra)
    if (!pa && !r) {
      // clique num cantinho de água que não liga ao resto (bolsão): usa o ponto de mar alcançável mais próximo
      const L = this.w.LAND,
        H = L.length / W;
      for (let rad = 1; rad <= 6 && !pa; rad++)
        for (let k = 0; k < 16 && !pa; k++) {
          const qx = x + Math.cos((k * Math.PI) / 8) * rad,
            qy = y + Math.sin((k * Math.PI) / 8) * rad,
            cx = ((Math.floor(qx) % W) + W) % W,
            cy = Math.floor(qy);
          if (cy < 1 || cy >= H - 1 || L[cy * W + cx]) continue;
          const p2 = waterRoute(this.regions, s.x, s.y, qx, qy);
          if (p2) {
            pa = p2;
            x = qx;
            y = qy;
          }
        }
    }
    if (!pa) {
      if (this.nations[nat].human) this.emit([nat], {t: 'lg', x: '⚓ Sem rota pelo mar até esse ponto'});
      return false;
    }
    s.pa = pa;
    s.pd = 0;
    s.tx = x;
    s.ty = y;
    s.at = r ? r.id : -1;
    s.st = 'sail';
    s.mv = this.gt;
    this.navyDirty = true;
    return true;
  },
  scuttle(nat, sid) {
    const i = this.ships.findIndex((x) => x.id === sid && x.nat === nat);
    if (i < 0) return false;
    this.ships.splice(i, 1);
    this.navyDirty = true;
    return true;
  },
  shipList() {
    return this.ships.map((s) => [
      s.id,
      s.nat,
      Math.round(s.hp),
      +s.x.toFixed(2),
      +s.y.toFixed(2),
      +(s.wx ?? s.tx).toFixed(2),
      +(s.wy ?? s.ty).toFixed(2),
      s.st === 'sail' ? 1 : 0,
      s.at,
    ]);
  },
  // antiaéreo dos navios (cruzador/destróier) soma ao antiaéreo de terra: devolve a melhor chance extra ou -1
  shipShield(to, def) {
    let b = -1;
    for (const s of this.ships) {
      const c = NAVY[navyKey(this.settings.sc)];
      if (!c.aa || (s.nat !== def && !this.allied(s.nat, def)) || s.st === 'sail') continue;
      if (dist(s.x, s.y, to.cx, to.cy) <= c.aaR) b = Math.max(b, c.aa);
    }
    return b;
  },
  shipLog(s, nats, x) {
    if (this.gt - s.lg < NAVYC.logGap) return;
    s.lg = this.gt;
    this.emit(nats, {t: 'lg', x});
  },
  // uma salva: devolve true se atirou
  shipFire(s, cfg) {
    const R = this.regions,
      foe = (nat) => this.shipFoe(s.nat, nat),
      nm = this.nations[s.nat].name;
    // 1) navio inimigo ao alcance
    let tgt = null,
      bd = 1e9;
    for (const o of this.ships) {
      if (!foe(o.nat)) continue;
      const d = dist(s.x, s.y, o.x, o.y);
      if (d <= cfg.R && d < bd && seaLos(this.w.LAND, s.x, s.y, o.x, o.y)) {
        bd = d;
        tgt = o;
      }
    }
    if (tgt) {
      this.breakPact(s.nat, tgt.nat);
      tgt.hp -= cfg.sd * (0.8 + this.rnd() * 0.4);
      this.emit(null, {t: 'sf', n: s.nat, a: [s.x, s.y], b: [tgt.x, tgt.y], k: 1});
      if (tgt.hp <= 0) {
        this.btlAto('batalha naval', s.nat, tgt.nat, null, cfg.name + ' afundou um navio');
        this.ships = this.ships.filter((x) => x !== tgt);
        this.emit([s.nat, tgt.nat], {t: 'lg', x: `💥 ${cfg.name} de ${nm} afundou um navio de ${this.nations[tgt.nat].name}`});
        this.emit(null, {t: 'sf', n: s.nat, a: [tgt.x, tgt.y], b: [tgt.x, tgt.y], k: 2});
      }
      return true;
    }
    // 2) tropas inimigas em marcha dentro do círculo (transportes pelo mar): a salva atinge TODAS as marchas ao alcance
    const hit = [];
    for (const m of this.marches) {
      if (m.k === 'p' || !foe(m.nat) || !R[m.to] || !R[m.from]) continue;
      const mp = this.marchPos(m);
      if (!mp) continue;
      const [mx, my] = mp;
      if (dist(s.x, s.y, mx, my) <= cfg.R && seaLos(this.w.LAND, s.x, s.y, mx, my)) hit.push([m, mx, my]);
    }
    if (hit.length) {
      for (const [mb, mx, my] of hit) {
        const loss = Math.min(mb.n, NAVYC.troops); // cada salva mata 50 tropas do transporte (ou ele todo, se tiver menos)
        mb.n -= loss;
        this.btlAto('navio x tropas no mar', s.nat, mb.nat, null, mb.n < 1 ? 'transporte destruído' : 'transporte atingido', {
          'tropas defensor': mb.n + loss,
          'perdas defensor': loss,
          'sobrou defensor': mb.n,
        });
        this.st[s.nat].kills += loss;
        this.st[mb.nat].dead += loss;
        this.breakPact(s.nat, mb.nat);
        this.emit(null, {t: 'sf', n: s.nat, a: [s.x, s.y], b: [mx, my], k: 0});
        this.shipLog(s, [s.nat, mb.nat], `⚓ ${cfg.name} de ${nm} atingiu tropas de ${this.nations[mb.nat].name} no mar: ${loss} perdidas`);
        if (mb.n < 1) {
          this.marches = this.marches.filter((x) => x !== mb);
          this.ar.push(mb.id);
        }
      }
      return true;
    }
    return false;
  },
  navyStep(dt) {
    if (!this.ships.length) return;
    const cfg = this.navyCfg();
    let dirty = this.navyDirty,
      sailing = false;
    this.navyDirty = false;
    for (const s of [...this.ships]) {
      const n = this.nations[s.nat];
      if (!n || !n.alive) {
        this.ships = this.ships.filter((x) => x !== s);
        dirty = true;
        continue;
      }
      if (s.st !== 'sail' && this.w.LAND[Math.floor(s.y) * W + (((Math.floor(s.x) % W) + W) % W)]) {
        // navio parado em terra (posto antigo, dados de versões anteriores): volta para a água mais próxima
        const q = this.nearWater(s.x, s.y, 8);
        if (q) {
          s.x = s.tx = q[0];
          s.y = s.ty = q[1];
          dirty = true;
        }
      }
      if (s.st === 'sail') {
        if (!s.pa) {
          // rota perdida (servidor reiniciado, posto mudou): refaz pela água; nunca corta terra em linha reta
          let pa = waterRoute(this.regions, s.x, s.y, s.tx, s.ty);
          if (!pa) {
            const q = this.nearWater(s.x, s.y, 6);
            if (q) {
              s.x = q[0];
              s.y = q[1];
              pa = waterRoute(this.regions, s.x, s.y, s.tx, s.ty);
            }
          }
          if (!pa) {
            s.st = 'guard';
            s.tx = s.x;
            s.ty = s.y;
            s.at = -1;
            s.wx = s.wy = undefined;
            dirty = true;
            continue;
          }
          s.pa = pa;
          s.pd = 0;
        }
        sailing = true;
        if (this.gt >= s.cd) s.cd = this.gt + (this.shipFire(s, cfg) ? cfg.cd : 1); // atira durante a viagem
        let spd = cfg.spd;
        if (cfg.fuel && this.settings.eco) {
          // combustível: gasta petróleo viajando; sem estoque, anda à metade da velocidade
          if (n.oil >= cfg.fuel * dt) {
            n.oil -= cfg.fuel * dt;
            if (n.oil > 30) n.oilW = 0;
          } else {
            spd *= 0.5;
            if (n.human && !n.oilW) ((n.oilW = 1), this.emit([s.nat], {t: 'lg', x: '🛢 Sem petróleo: os navios andam à metade da velocidade'}));
          }
        }
        s.pd += spd * dt;
        if (s.pd >= s.pa.len) {
          s.x = s.tx;
          s.y = s.ty;
          s.st = 'guard';
          s.pa = null;
          s.wx = s.wy = undefined;
          s.cd = Math.max(s.cd, this.gt + 1);
          dirty = true;
          if (n.human) this.emit([s.nat], {t: 'lg', x: `⚓ ${cfg.name} chegou ao posto e guarda a área do círculo`});
        } else {
          const q = seaPos(s.pa, s.pd / s.pa.len);
          s.x = ((q[0] % W) + W) % W;
          s.y = q[1];
          const c = s.pa.c;
          let k = 1;
          while (k < c.length - 1 && c[k] < s.pd) k++;
          s.wx = ((s.pa.p[2 * k] % W) + W) % W; // próximo ponto da rota (o cliente anda em linha reta até ele)
          s.wy = s.pa.p[2 * k + 1];
        }
        continue;
      }
      if (s.hp < cfg.hp && this.gt >= (s.hz || 0)) {
        s.hz = this.gt + 1;
        s.hh = this.regions.some((r) => r.port && r.coastal && (r.nat === s.nat || this.allied(r.nat, s.nat)) && dist(s.x, s.y, r.cx, r.cy) <= NAVYC.dock); // fundeado perto de porto próprio/aliado
      }
      if (s.hh && s.hp < cfg.hp) s.hp = Math.min(cfg.hp, s.hp + cfg.hp * NAVYC.heal * dt);
      if (this.gt >= s.cd) s.cd = this.gt + (this.shipFire(s, cfg) ? cfg.cd : 1);
    }
    this.navyT = (this.navyT || 0) + dt;
    if (dirty || this.navyT >= (sailing ? 1 : 3)) {
      this.navyT = 0;
      this.emit(null, {t: 'sh', l: this.shipList()});
    }
  },
  // bots: constroem um navio (no máx. 2) e o mandam guardar o litoral do inimigo mais próximo (ou o próprio litoral); remanejam se estiver ocioso
  navyAI(n) {
    const cfg = this.navyCfg(),
      mine = this.shipsOf(n.id),
      R = this.regions;
    if (this.ban.has('navy') || this.rnd() > 0.35) return false;
    const spot = (from) => {
      let best = null,
        bd = 1e9;
      for (const r of R) {
        if (!r.coastal || r.nat === n.id || r.armies < 5 || !this.shipFoe(n.id, r.nat)) continue;
        const d = dist(from.cx, from.cy, r.cx, r.cy);
        if (d < bd) {
          bd = d;
          best = r;
        }
      }
      return best;
    };
    if (mine.length < 2 && n.gold >= this.wcost(n, cfg.cost) * 3 && (!this.settings.eco || Object.keys(cfg.eco).every((k) => (n[k] || 0) >= cfg.eco[k] * 2))) {
      const ports = n.secs.filter((r) => r.port && r.coastal && !r.lake && !r.rebel);
      const p = ports.sort((a, b) => b.armies - a.armies)[0];
      if (p && this.buildShip(n.id, p.id)) {
        const s = this.ships[this.ships.length - 1],
          t = spot(p) || p;
        this.moveShip(n.id, s.id, t.id);
        return true;
      }
    }
    for (const s of mine) {
      if (s.st !== 'guard' || this.gt - s.mv < NAVYC.aiGap) continue;
      const t = spot({cx: s.x, cy: s.y});
      if (t && t.id !== s.at && dist(s.x, s.y, t.cx, t.cy) > cfg.R * 0.8) return this.moveShip(n.id, s.id, t.id);
      s.mv = this.gt;
    }
    return false;
  },
};
