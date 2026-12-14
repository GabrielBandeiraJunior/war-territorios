// Refaz os setores de alguns países para que haja EXATAMENTE uma divisão real (estado/província/região) por setor.
// Uso: node scripts/bake-provinces.mjs <ne_10m_admin_1_states_provinces.geojson> [país ...]   (Natural Earth, domínio público)
// Só mexe na atribuição célula -> setor (RREG/RNAT/RNAME/RCAP em public/data.js) dos países listados; as células de cada país não mudam.
// Unidades sem nenhuma célula (cidades minúsculas) tomam a célula mais próxima de um setor vizinho que tenha 2 ou mais.
import fs from 'node:fs';
const W=720,H=348;
// [país no jogo, admin do Natural Earth, capital lat, capital lon]
const LIST=[['Gronelândia','Greenland',64.18,-51.72],['Cazaquistão','Kazakhstan',51.17,71.43],['Rússia','Russia',55.75,37.62],['Bolívia','Bolivia',-16.5,-68.15],['Turcomenistão','Turkmenistan',37.95,58.38],['Argentina','Argentina',-34.6,-58.4],['Zâmbia','Zambia',-15.4,28.3,'Lusaka'],['Canadá','Canada',45.42,-75.7],['Austrália','Australia',-35.28,149.13,'Australian Capital Territory'],['Níger','Niger',13.51,2.11],['Arábia Saudita','Saudi Arabia',24.71,46.68],['Mali','Mali',12.65,-8.0,'Bamako']];
const ONLY=process.argv.slice(3);if(ONLY.length)for(let i=LIST.length-1;i>=0;i--)if(!ONLY.includes(LIST[i][0]))LIST.splice(i,1); // opcional: só os países citados na linha de comando
const dataPath=new URL('../public/data.js',import.meta.url);
const raw=fs.readFileSync(dataPath,'utf8'),crlf=raw.includes('\r\n');let data=raw.replace(/\r\n/g,'\n');
const getC=n=>{const m=data.match(new RegExp('export const '+n+'=(.*);\\n'));if(!m)throw new Error(n);return JSON.parse(m[1])};
const setC=(n,v)=>{data=data.replace(new RegExp('(export const '+n+'=)(.*)(;\\n)'),(_,a,b,c)=>a+JSON.stringify(v)+c)};
const b64=s=>new Uint8Array(Buffer.from(s,'base64')),enc=a=>Buffer.from(a).toString('base64');
const NAMES=getC('NAMES');
const BREG=new Int16Array(W*H);{const a=b64(getC('RREG'));let p=0;for(let i=0;i<a.length;i+=3){const v=((a[i]<<8)|a[i+1])-1,l=a[i+2];for(let k=0;k<l;k++)BREG[p++]=v}if(p!==W*H)throw new Error('RREG')}
const BNAT=Array.from(b64(getC('RNAT'))),RNAME=getC('RNAME').split('|'),cap=Array.from(b64(getC('RCAP')));
const gj=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const inRing=(r,x,y)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const[xi,yi]=r[i],[xj,yj]=r[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c};
const inPoly=(p,x,y)=>{if(!inRing(p[0],x,y))return false;for(let k=1;k<p.length;k++)if(inRing(p[k],x,y))return false;return true};
const distSeg=(px,py,ax,ay,bx,by,c)=>{const dx=(bx-ax)*c,dy=by-ay,ex=(px-ax)*c,ey=py-ay,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,(ex*dx+ey*dy)/l)):0;return Math.hypot(ex-t*dx,ey-t*dy)};
for(const[pt,admin,clat,clon,capUnit]of LIST){
  const nat=NAMES.indexOf(pt)+1;if(!nat)throw new Error(pt);
  const feats=gj.features.filter(f=>f.properties.admin===admin).map(f=>{const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
    let b=[1e9,1e9,-1e9,-1e9];for(const p of polys)for(const[x,y]of p[0]){b=[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)]}
    return{name:f.properties.name,polys,box:b}});
  const cells=[];for(let i=0;i<W*H;i++)if(BREG[i]>=0&&BNAT[BREG[i]]===nat)cells.push(i);
  const own=new Map(),old=new Map(cells.map(i=>[i,BREG[i]]));
  for(const i of cells){const lon=(i%W+.5)/2-180,lat=84-((i/W|0)+.5)/2;let f=-1;
    for(let k=0;k<feats.length&&f<0;k++){const F=feats[k];if(lon<F.box[0]||lon>F.box[2]||lat<F.box[1]||lat>F.box[3])continue;for(const p of F.polys)if(inPoly(p,lon,lat)){f=k;break}}
    if(f<0){let bd=1e9;const c=Math.cos(lat*Math.PI/180);for(let k=0;k<feats.length;k++){const F=feats[k];if(lon<F.box[0]-6||lon>F.box[2]+6||lat<F.box[1]-6||lat>F.box[3]+6)continue;
      for(const p of F.polys)for(const r of p){for(let q=0;q<r.length-1;q++){const d=distSeg(lon,lat,r[q][0],r[q][1],r[q+1][0],r[q+1][1],c);if(d<bd){bd=d;f=k}}}}}
    if(f<0){let bd=1e9;const c=Math.cos(lat*Math.PI/180);for(let k=0;k<feats.length;k++)for(const p of feats[k].polys)for(const r of p)for(let q=0;q<r.length-1;q+=1){const d=distSeg(lon,lat,r[q][0],r[q][1],r[q+1][0],r[q+1][1],c);if(d<bd){bd=d;f=k}}} // ilha longe de tudo (ex.: Heard): feição mais próxima
    own.set(i,f)}
  const cnt=new Map();for(const[,f]of own)cnt.set(f,(cnt.get(f)||0)+1);
  // unidades sem célula: ponto representativo = média dos vértices do maior polígono
  const rep=feats.map(F=>{const p=F.polys.reduce((a,b)=>b[0].length>a[0].length?b:a);let sx=0,sy=0;for(const[x,y]of p[0]){sx+=x;sy+=y}return[sx/p[0].length,sy/p[0].length]});
  const empty=feats.map((_,k)=>k).filter(k=>!cnt.get(k));
  for(const k of empty){let best=-1,bd=1e9;for(const i of cells){if((cnt.get(own.get(i))||0)<2)continue;const lon=(i%W+.5)/2-180,lat=84-((i/W|0)+.5)/2,d=((lon-rep[k][0])*Math.cos(lat*Math.PI/180))**2+(lat-rep[k][1])**2;if(d<bd){bd=d;best=i}}
    if(best<0)throw new Error(pt+': sem célula livre para '+feats[k].name);cnt.set(own.get(best),cnt.get(own.get(best))-1);own.set(best,k);cnt.set(k,1)}
  const used=[...new Set(own.values())].sort((a,b)=>a-b);
  // reaproveita os ids de setor antigos (maior sobreposição primeiro); o que faltar vira id novo
  const ov=new Map();for(const i of cells){const key=own.get(i)+'|'+old.get(i);ov.set(key,(ov.get(key)||0)+1)}
  const pairs=[...ov].map(([k,n])=>[...k.split('|').map(Number),n]).sort((a,b)=>b[2]-a[2]||a[0]-b[0]||a[1]-b[1]);
  const slot=new Map(),takenOld=new Set();for(const[f,o,n]of pairs){if(slot.has(f)||takenOld.has(o))continue;slot.set(f,o);takenOld.add(o)}
  for(const f of used)if(!slot.has(f)){slot.set(f,BNAT.length);BNAT.push(nat);RNAME.push('')}
  for(const f of used)RNAME[slot.get(f)]=feats[f].name;
  for(const i of cells)BREG[i]=slot.get(own.get(i));
  // capital: unidade que contém o ponto
  {const cu=capUnit&&used.find(f=>feats[f].name===capUnit);const x=Math.floor((clon+180)*2),y=Math.floor((84-clat)*2);let b=cu!==undefined?slot.get(cu):BREG[y*W+x];if(cu===undefined&&(b<0||BNAT[b]!==nat)){let bd=1e9;for(const i of cells){const d=((i%W)-x)**2+((i/W|0)-y)**2;if(d<bd){bd=d;b=BREG[i]}}}
    cap[nat*2]=(b+1)>>8;cap[nat*2+1]=(b+1)&255}
  console.log(pt+': '+used.length+' setores (divisões reais no NE: '+feats.length+'); capital em '+RNAME[(cap[nat*2]<<8|cap[nat*2+1])-1])}
setC('RNAT',enc(BNAT));setC('RNAME',RNAME.join('|'));setC('RCAP',enc(cap));
{const r=[];for(let p=0;p<W*H;){const v=BREG[p];let l=1;while(p+l<W*H&&BREG[p+l]===v&&l<255)l++;r.push((v+1)>>8,(v+1)&255,l);p+=l}setC('RREG',enc(r))}
fs.writeFileSync(dataPath,crlf?data.replace(/\n/g,'\r\n'):data);
