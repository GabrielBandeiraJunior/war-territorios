// Refaz os setores da Rússia: cada sujeito federal (oblast, krai, república...) vira UM setor, como no mapa dos distritos federais.
// Uso: node scripts/bake-russia.mjs <ne_50m_admin_1_states_provinces.geojson>   (Natural Earth, domínio público)
// Só mexe nas células que já são da Rússia e nas entradas "da Rússia" de RREG/RNAME/RCAP em public/data.js (o resto do mundo fica idêntico).
import fs from 'node:fs';
const W=720,H=348,MIN_CELLS=2;
const path=new URL('../public/data.js',import.meta.url);
const raw=fs.readFileSync(path,'utf8'),crlf=raw.includes('\r\n'),txt=raw.replace(/\r\n/g,'\n');
const get=k=>{const m=txt.match(new RegExp('export const '+k+'=(.*);\\n'));return JSON.parse(m[1])};
const NAMES=get('NAMES'),RREG=get('RREG'),RNAT=get('RNAT'),RNAME=get('RNAME'),RCAP=get('RCAP');
const b64=s=>new Uint8Array(Buffer.from(s,'base64')),enc=a=>Buffer.from(a).toString('base64');
const RU=NAMES.indexOf('Rússia')+1;
const a=b64(RREG),BREG=new Int16Array(W*H);{let p=0;for(let i=0;i<a.length;i+=3){const v=((a[i]<<8)|a[i+1])-1,l=a[i+2];for(let k=0;k<l;k++)BREG[p++]=v}if(p!==W*H)throw new Error('RREG inválido '+p)}
const BNAT=b64(RNAT),names=RNAME.split('|');
const ruIdx=[];for(let b=0;b<BNAT.length;b++)if(BNAT[b]===RU)ruIdx.push(b);
const cells=[];for(let i=0;i<W*H;i++)if(BREG[i]>=0&&BNAT[BREG[i]]===RU)cells.push(i);
console.log('Rússia: células',cells.length,'| setores atuais',new Set(cells.map(i=>BREG[i])).size,'| índices reservados',ruIdx.length);
const gj=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const feats=gj.features.filter(f=>f.properties.admin==='Russia').map(f=>{const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
  let b=[1e9,1e9,-1e9,-1e9];for(const p of polys)for(const r of p)for(const[x,y]of r){b=[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)]}
  return{name:f.properties.name,polys,box:b}});
const inRing=(r,x,y)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const[xi,yi]=r[i],[xj,yj]=r[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c};
const inPoly=(p,x,y)=>{if(!inRing(p[0],x,y))return false;for(let k=1;k<p.length;k++)if(inRing(p[k],x,y))return false;return true};
const distSeg=(px,py,ax,ay,bx,by,c)=>{const dx=(bx-ax)*c,dy=by-ay,ex=(px-ax)*c,ey=py-ay,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,(ex*dx+ey*dy)/l)):0;return Math.hypot(ex-t*dx,ey-t*dy)};
const own=new Int16Array(W*H).fill(-1);let miss=0;
for(const i of cells){const x=i%W,y=(i/W)|0,lon=(x+.5)/2-180,lat=84-(y+.5)/2;let f=-1;
  for(let k=0;k<feats.length&&f<0;k++){const F=feats[k];if(lon<F.box[0]||lon>F.box[2]||lat<F.box[1]||lat>F.box[3])continue;for(const p of F.polys)if(inPoly(p,lon,lat)){f=k;break}}
  if(f<0){miss++;let bd=1e9;const c=Math.cos(lat*Math.PI/180);for(let k=0;k<feats.length;k++){const F=feats[k];if(lon<F.box[0]-4||lon>F.box[2]+4||lat<F.box[1]-4||lat>F.box[3]+4)continue;
    for(const p of F.polys)for(const r of p){for(let q=0;q<r.length-1;q++){const d=distSeg(lon,lat,r[q][0],r[q][1],r[q+1][0],r[q+1][1],c);if(d<bd){bd=d;f=k}}}}}
  own[i]=f}
console.log('células fora de qualquer polígono (atribuídas ao mais próximo):',miss);
// setores minúsculos (< MIN_CELLS) são fundidos ao vizinho com mais fronteira
const cnt=new Map();for(const i of cells)cnt.set(own[i],(cnt.get(own[i])||0)+1);
for(;;){let tiny=null;for(const[k,n]of cnt)if(n<MIN_CELLS&&(!tiny||n<cnt.get(tiny)))tiny=k;if(tiny===null)break;
  const bl=new Map();for(const i of cells){if(own[i]!==tiny)continue;const x=i%W;for(const j of[x>0?i-1:-1,x<W-1?i+1:-1,i>=W?i-W:-1,i<W*H-W?i+W:-1]){if(j<0||own[j]<0||own[j]===tiny)continue;bl.set(own[j],(bl.get(own[j])||0)+1)}}
  const to=[...bl].sort((p,q)=>q[1]-p[1])[0];if(!to){cnt.delete(tiny);continue}
  for(const i of cells)if(own[i]===tiny)own[i]=to[0];cnt.set(to[0],cnt.get(to[0])+cnt.get(tiny));cnt.delete(tiny)}
const used=[...cnt.keys()].sort((p,q)=>p-q);console.log('setores novos:',used.length);
if(used.length>ruIdx.length)throw new Error('mais setores que índices reservados');
const slot=new Map(used.map((k,j)=>[k,ruIdx[j]]));
for(const i of cells)BREG[i]=slot.get(own[i]);
for(const[k,b]of slot)names[b]=feats[k].name;
// capital: setor de Moscou
{const cityIdx=feats.findIndex(f=>f.name==='Moskva'),obl=feats.findIndex(f=>f.name==='Moskovskaya'),k=slot.has(cityIdx)?cityIdx:obl,ca=b64(RCAP);
  const bi=slot.get(k);ca[RU*2]=(bi+1)>>8;ca[RU*2+1]=(bi+1)&255;RCAP.length;txt.length;
  var newCap=enc(ca);console.log('capital em',names[bi])}
// reencoda RREG (corridas de até 255)
const out=[];for(let p=0;p<W*H;){const v=BREG[p];let l=1;while(p+l<W*H&&BREG[p+l]===v&&l<255)l++;out.push((v+1)>>8,(v+1)&255,l);p+=l}
let res=txt.replace(/export const RREG=.*;\n/,`export const RREG=${JSON.stringify(enc(out))};\n`).replace(/export const RNAME=.*;\n/,`export const RNAME=${JSON.stringify(names.join('|'))};\n`).replace(/export const RCAP=.*;\n/,`export const RCAP=${JSON.stringify(newCap)};\n`);
fs.writeFileSync(path,crlf?res.replace(/\n/g,'\r\n'):res);
console.log('data.js atualizado');
