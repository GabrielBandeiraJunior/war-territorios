// Endereços para os amigos e descoberta de outros servidores na mesma rede / Radmin (UDP broadcast).
import os from 'node:os';
import crypto from 'node:crypto';
import dgram from 'node:dgram';
import {PORT, ROOM_ID} from './config.mjs';
import {S} from './state.mjs';

export function addrs() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family !== 'IPv4' || a.internal) continue;
      const radmin = /radmin/i.test(name) || a.address.startsWith('26.');
      out.push({name, ip: a.address, kind: radmin ? 'radmin' : 'lan'});
    }
  }
  return out.sort((a, b) => (a.kind === 'radmin' ? 0 : 1) - (b.kind === 'radmin' ? 0 : 1));
}

const LAN_PORT = 41234;
const PEER_TTL = 12000;
const peers = new Map();
const myIps = new Set();
const MYID = crypto.randomBytes(6).toString('hex'); // o mesmo servidor chega por várias interfaces (Radmin/Wi-Fi/cabo): conta uma vez só

export function lanStart() {
  try {
    const sock = dgram.createSocket({type: 'udp4', reuseAddr: true});
    sock.on('error', () => {});
    sock.on('message', (buf, ri) => {
      try {
        const m = JSON.parse(buf.toString());
        if (!m || m.w !== 'war' || !(m.p > 0 && m.p < 65536)) return;
        if (m.i === MYID || (myIps.has(ri.address) && m.p === PORT)) return;
        const k = String(m.i || ri.address).slice(0, 16) + ':' + m.p;
        const o = peers.get(k);
        peers.set(k, {ip: o && Date.now() - o.t < PEER_TTL ? o.ip : ri.address, port: m.p, name: String(m.n || '').slice(0, 24), t: Date.now()});
      } catch {}
    });
    sock.bind(LAN_PORT, '0.0.0.0', () => {
      try {
        sock.setBroadcast(true);
      } catch {}
      const beat = () => {
        myIps.clear();
        const dst = new Set(['255.255.255.255']);
        for (const list of Object.values(os.networkInterfaces())) {
          for (const a of list || []) {
            if (a.family !== 'IPv4' || a.internal) continue;
            myIps.add(a.address);
            const ip = a.address.split('.').map(Number);
            const mk = a.netmask.split('.').map(Number);
            dst.add(ip.map((b, i) => (b & mk[i]) | (~mk[i] & 255)).join('.'));
          }
        }
        const msg = Buffer.from(JSON.stringify({w: 'war', p: PORT, n: S.env.DEVICE, i: MYID}));
        for (const d of dst) {
          try {
            sock.send(msg, LAN_PORT, d, () => {});
          } catch {}
        }
        for (const [k, v] of peers) if (Date.now() - v.t > PEER_TTL) peers.delete(k);
      };
      beat();
      setInterval(beat, 4000).unref();
    });
  } catch {}
}

let peerCache = {t: 0, l: []};
export async function peerRooms() {
  if (Date.now() - peerCache.t < 2000) return peerCache.l;
  const out = [];
  await Promise.all(
    [...peers.values()].map(async (p) => {
      try {
        const r = await fetch('http://' + p.ip + ':' + p.port + '/api/rooms?own=1', {signal: AbortSignal.timeout(1500)});
        if (!r.ok) return;
        const l = await r.json();
        if (!Array.isArray(l)) return;
        for (const x of l.slice(0, 20)) {
          if (!x || !ROOM_ID.test(x.id)) continue;
          out.push({
            id: x.id,
            name: String(x.name || '').slice(0, 24),
            players: x.players | 0,
            max: x.max | 0,
            phase: String(x.phase || '').slice(0, 8),
            bots: !!x.bots,
            goal: x.goal | 0,
            fog: !!x.fog,
            diff: String(x.diff || '').slice(0, 5),
            botsOnly: !!x.botsOnly,
            host: String(x.host || p.name || p.ip).slice(0, 24),
            ver: String(x.ver || '').slice(0, 12),
            sc: String(x.sc || '').slice(0, 8),
            url: 'http://' + p.ip + ':' + p.port,
            t: 0,
          });
        }
      } catch {}
    }),
  );
  peerCache = {t: Date.now(), l: out};
  return out;
}
