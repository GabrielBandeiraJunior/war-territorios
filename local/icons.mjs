// Gera os ícones (favicon, apple-touch, og, .ico) a partir de assets/icon-original.webp
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
const here = import.meta.dirname,
  src = path.join(here, 'assets', 'icon-original.webp'),
  pub = path.join(here, '..', 'public');
const png = (n) => sharp(src).resize(n, n, {fit: 'cover'}).png({compressionLevel: 9}).toBuffer();
fs.writeFileSync(path.join(pub, 'favicon-32.png'), await png(32));
fs.writeFileSync(path.join(pub, 'icon-192.png'), await png(192));
fs.writeFileSync(path.join(pub, 'icon-512.png'), await png(512));
fs.writeFileSync(path.join(pub, 'apple-touch-icon.png'), await png(180));
// .ico com PNGs embutidos (16..256)
const sizes = [16, 24, 32, 48, 64, 128, 256],
  bufs = await Promise.all(sizes.map(png));
const hdr = Buffer.alloc(6);
hdr.writeUInt16LE(1, 2);
hdr.writeUInt16LE(sizes.length, 4);
let off = 6 + 16 * sizes.length;
const ents = [];
sizes.forEach((s, i) => {
  const e = Buffer.alloc(16);
  e[0] = s >= 256 ? 0 : s;
  e[1] = s >= 256 ? 0 : s;
  e.writeUInt16LE(1, 4);
  e.writeUInt16LE(32, 6);
  e.writeUInt32LE(bufs[i].length, 8);
  e.writeUInt32LE(off, 12);
  off += bufs[i].length;
  ents.push(e);
});
const ico = Buffer.concat([hdr, ...ents, ...bufs]);
fs.writeFileSync(path.join(pub, 'favicon.ico'), ico);
fs.writeFileSync(path.join(here, 'assets', 'war.ico'), ico);
// imagem de pré-visualização do link (1200x630): ícone centralizado sobre o azul do próprio ícone
const px = await sharp(src).resize(8, 8).raw().toBuffer({resolveWithObject: true});
const c = [px.data[0], px.data[1], px.data[2]];
const icon = await sharp(src).resize(630, 630).png().toBuffer();
await sharp({create: {width: 1200, height: 630, channels: 3, background: {r: c[0], g: c[1], b: c[2]}}})
  .composite([{input: icon, gravity: 'center'}])
  .png({compressionLevel: 9})
  .toFile(path.join(pub, 'og.png'));
console.log(
  'ok',
  fs
    .readdirSync(pub)
    .filter((f) => /png|ico/.test(f))
    .map((f) => f + ' ' + ((fs.statSync(path.join(pub, f)).size / 1024) | 0) + 'KB')
    .join(', '),
);
