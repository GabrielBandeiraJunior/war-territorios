// Acrescenta a flags.js as bandeiras (WebP 80x60) das nações que estão em FLAG_ISO e ainda não têm imagem em FLAGS.
// Fonte: flag-icons (MIT), baixadas na hora; a bandeira do Chipre do Norte ("cy-nc") é desenhada à mão. Precisa do Playwright/Chromium.
// Uso: node scripts/bake-flags.mjs
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const path=new URL('../public/flags.js',import.meta.url),txt=fs.readFileSync(path,'utf8');
const iso=JSON.parse(txt.match(/export const FLAG_ISO=(\[.*?\]);/)[1]),fl=JSON.parse(txt.match(/export const FLAGS=(\{.*\});/s)[1]);
const need=[...new Set(iso)].filter(k=>k&&!fl[k]);
const CUSTOM={'cy-nc':'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480"><rect width="640" height="480" fill="#fff"/><rect y="48" width="640" height="48" fill="#e30a17"/><rect y="384" width="640" height="48" fill="#e30a17"/><circle cx="320" cy="240" r="82" fill="#e30a17"/><circle cx="345" cy="240" r="66" fill="#fff"/><polygon points="372,200 380,224 405,224 385,239 392,263 372,248 352,263 359,239 339,224 364,224" fill="#e30a17" transform="translate(-8 0)"/></svg>'};
const svg={};for(const k of need)svg[k]=CUSTOM[k]||execFileSync('curl',['-fsSL','https://raw.githubusercontent.com/lipis/flag-icons/main/flags/4x3/'+k+'.svg'],{encoding:'utf8',maxBuffer:1<<26});
const br=await chromium.launch(),pg=await br.newPage();
const res=await pg.evaluate(async S=>{const o={};for(const[k,s]of Object.entries(S)){const im=new Image();await new Promise((ok,er)=>{im.onload=ok;im.onerror=()=>er(new Error(k));im.src='data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(s)))});
  const c=document.createElement('canvas');c.width=80;c.height=60;const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(im,0,0,80,60);o[k]=c.toDataURL('image/webp',.85).split(',')[1]}return o},svg);
await br.close();
Object.assign(fl,res);
fs.writeFileSync(path,txt.replace(/export const FLAGS=\{.*\};/s,()=>'export const FLAGS='+JSON.stringify(fl)+';'));
console.log('bandeiras acrescentadas:',Object.keys(res).join(' '));
