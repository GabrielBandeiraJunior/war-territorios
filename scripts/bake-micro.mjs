// Mônaco e Vaticano como nações de 1 célula (0,5°), exageradas em tamanho: a grade do jogo não tem setor menor que uma célula.
// Cada um toma a célula do ponto real do setor que a continha (Alpes-de-Haute-Provence / Viterbo); o resto do setor continua do país original.
// Uso: node scripts/bake-micro.mjs   (só roda uma vez; depois scripts/bake-flags.mjs ou o patch de flags.js acrescenta as bandeiras mc e va)
import fs from 'node:fs';
const W=720,H=348,FINE=4,FW=W*FINE,FH=H*FINE;
const dataPath=new URL('../public/data.js',import.meta.url);
const raw=fs.readFileSync(dataPath,'utf8'),crlf=raw.includes('\r\n');let data=raw.replace(/\r\n/g,'\n');
const getC=n=>{const m=data.match(new RegExp('export const '+n+'=(.*);\\n'));if(!m)throw new Error(n);return JSON.parse(m[1])};
const setC=(n,v)=>{data=data.replace(new RegExp('(export const '+n+'=)(.*)(;\\n)'),(_,a,b,c)=>a+JSON.stringify(v)+c)};
const b64=s=>new Uint8Array(Buffer.from(s,'base64')),enc=a=>Buffer.from(a).toString('base64');
const NAMES=getC('NAMES');if(NAMES.includes('Vaticano')){console.error('Já foi acrescentado.');process.exit(1)}
const MICRO=[['Mônaco','Mônaco',43.74,7.42],['Vaticano','Cidade do Vaticano',41.9,12.45]]; // [nação, nome do setor/capital, lat, lon]
const BREG=new Int16Array(W*H);{const a=b64(getC('RREG'));let p=0;for(let i=0;i<a.length;i+=3){const v=((a[i]<<8)|a[i+1])-1,l=a[i+2];for(let k=0;k<l;k++)BREG[p++]=v}if(p!==W*H)throw new Error('RREG')}
const BNAT=Array.from(b64(getC('RNAT'))),RNAME=getC('RNAME').split('|');
const FR=new Uint8Array(FW*FH);{const a=b64(getC('FRASTER'));let p=0;for(let i=0;i<a.length;i+=2)for(let k=0;k<a[i+1];k++)FR[p++]=a[i];if(p!==FW*FH)throw new Error('FRASTER')}
const cap=Array.from(b64(getC('RCAP')));
let rcn=getC('RCN');
for(const[nm,sec,lat,lon]of MICRO){
  const x=Math.floor((lon+180)*2),y=Math.floor((84-lat)*2),c=y*W+x;
  if(BREG[c]<0)throw new Error(nm+': a célula é mar');
  console.log(nm,'toma 1 célula do setor',RNAME[BREG[c]],'(',NAMES[BNAT[BREG[c]]-1],')');
  NAMES.push(nm);const id=NAMES.length;
  const b=BNAT.length;BNAT.push(id);RNAME.push(sec);BREG[c]=b;
  for(let j=0;j<4;j++)for(let i=0;i<4;i++)FR[(y*4+j)*FW+x*4+i]=id; // célula cheia no raster fino (modo Ultra)
  while(cap.length<(id+1)*2)cap.push(0);cap[id*2]=(b+1)>>8;cap[id*2+1]=(b+1)&255;
  rcn+='|'+sec}
setC('NAMES',NAMES);setC('RNAT',enc(BNAT));setC('RNAME',RNAME.join('|'));setC('RCAP',enc(cap));setC('RCN',rcn);
{const r=[];for(let p=0;p<W*H;){const v=BREG[p];let l=1;while(p+l<W*H&&BREG[p+l]===v&&l<255)l++;r.push((v+1)>>8,(v+1)&255,l);p+=l}setC('RREG',enc(r))}
{const r=[];let i=0;while(i<FW*FH){const v=FR[i];let l=1;while(i+l<FW*FH&&l<255&&FR[i+l]===v)l++;r.push(v,l);i+=l}setC('FRASTER',enc(r))}
fs.writeFileSync(dataPath,crlf?data.replace(/\n/g,'\r\n'):data);
console.log('nações:',NAMES.length);
