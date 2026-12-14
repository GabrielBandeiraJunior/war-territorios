// Acrescenta as bandeiras (WebP 80x60) das nações novas de scripts/bake-small.mjs em public/flags.js.
// Uso: node scripts/bake-flags.mjs <pasta flags/4x3 do pacote npm "flag-icons" (MIT)>
// Rasteriza cada SVG no Chromium (canvas -> WebP). Só acrescenta o que ainda não existe.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const dir=process.argv[2],fp=new URL('../public/flags.js',import.meta.url);
const raw=fs.readFileSync(fp,'utf8'),crlf=raw.includes('\r\n');let txt=raw.replace(/\r\n/g,'\n');
const dataTxt=fs.readFileSync(new URL('../public/data.js',import.meta.url),'utf8');
const NAMES=JSON.parse(dataTxt.match(/export const NAMES=(.*);\r?\n/)[1]);
const ISO=JSON.parse(txt.match(/FLAG_ISO=(\[.*?\]);/)[1]);
const ADD=process.argv[3]?process.argv[3].split(','):[];
const need=[...new Set(ADD)].filter(c=>!txt.includes(`"${c}":"`));
const browser=await chromium.launch(),page=await browser.newPage();
const out={};
for(const c of need){const svg=fs.readFileSync(path.join(dir,c+'.svg'),'utf8');
  out[c]=await page.evaluate(async([s])=>{const img=new Image();img.src='data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(s)));await img.decode();
    const cv=document.createElement('canvas');cv.width=80;cv.height=60;const g=cv.getContext('2d');g.drawImage(img,0,0,80,60);return cv.toDataURL('image/webp',0.9).split(',')[1]},[svg])}
await browser.close();
if(NAMES.length!==ISO.length){ // acrescenta os ISO na ordem de NAMES
  const missing=NAMES.length-ISO.length;if(ADD.length<missing)throw new Error('faltam códigos ISO: '+missing);
  ISO.push(...ADD.slice(0,missing))}
txt=txt.replace(/FLAG_ISO=\[.*?\];/,'FLAG_ISO='+JSON.stringify(ISO)+';');
txt=txt.replace(/(export const FLAGS=\{[\s\S]*?)(\};?\s*)$/,(_,a,b)=>a+Object.entries(out).map(([k,v])=>`,"${k}":"${v}"`).join('')+b);
fs.writeFileSync(fp,crlf?txt.replace(/\n/g,'\r\n'):txt);
console.log('bandeiras novas:',Object.keys(out).join(', '));
