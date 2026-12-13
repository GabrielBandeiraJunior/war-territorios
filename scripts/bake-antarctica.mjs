// Acrescenta a Antártica ao mapa (linhas novas no fim das grades de public/data.js e public/terrain.js).
// Uso: node scripts/bake-antarctica.mjs <ne_50m_admin_0_countries.geojson>   (Natural Earth, domínio público)
// Só roda uma vez: depois a grade passa de 284 para 348 linhas (lat -58 até -90, células de 0,5°).
import fs from 'node:fs';
const W=720,H0=284,ADD=64,H1=H0+ADD,FINE=4;
const dataPath=new URL('../public/data.js',import.meta.url),terPath=new URL('../public/terrain.js',import.meta.url);
let data=fs.readFileSync(dataPath,'utf8').replace(/\r\n/g,'\n'),ter=fs.readFileSync(terPath,'utf8').replace(/\r\n/g,'\n');
if(/, "Antártica"\]/.test(data)){console.error('A Antártica já foi acrescentada.');process.exit(1)}
const gj=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),ant=gj.features.find(f=>f.properties.NAME==='Antarctica');
const polys=ant.geometry.type==='Polygon'?[ant.geometry.coordinates]:ant.geometry.coordinates;
// ---- raster fino (0,125°): scanline com regra par-ímpar sobre todos os anéis ----
const FW=W*FINE,FH=ADD*FINE,fine=new Uint8Array(FW*FH);
const edges=[];for(const p of polys)for(const ring of p)for(let i=0;i<ring.length-1;i++){const[a,b]=[ring[i],ring[i+1]];if(a[1]===b[1])continue;edges.push(a[1]<b[1]?[a[0],a[1],b[0],b[1]]:[b[0],b[1],a[0],a[1]])}
for(let fy=0;fy<FH;fy++){const lat=-58-(fy+.5)/FINE/2,xs=[];
  for(const[x0,y0,x1,y1]of edges)if(lat>=y0&&lat<y1)xs.push(x0+(lat-y0)/(y1-y0)*(x1-x0));
  xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2){const a=Math.max(0,Math.round((xs[i]+180)*FINE*2-.5)),b=Math.min(FW-1,Math.round((xs[i+1]+180)*FINE*2-.5));for(let x=a;x<=b;x++)fine[fy*FW+x]=1}}
// ---- células de jogo (0,5°): terra se >= 8 dos 16 pixels finos ----
const land=new Uint8Array(W*ADD);
for(let cy=0;cy<ADD;cy++)for(let cx=0;cx<W;cx++){let n=0;for(let j=0;j<FINE;j++)for(let i=0;i<FINE;i++)n+=fine[(cy*FINE+j)*FW+cx*FINE+i];if(n>=8)land[cy*W+cx]=1}
for(let cx=0;cx<W;cx++){land[cx]=land[cx]; } 
const cells=[];for(let i=0;i<W*ADD;i++)if(land[i])cells.push(i);
// ---- setores: k-means nas células (longitude em círculo ignorada: Antártica é contínua em x) ----
const K=40;let seed=12345;const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;
let cxs=[],cys=[];{const px=cells.map(c=>c%W),py=cells.map(c=>(c/W)|0);cxs=[px[0]];cys=[py[0]];const d2=new Float64Array(cells.length).fill(1e18);
  while(cxs.length<K){const lx=cxs[cxs.length-1],ly=cys[cxs.length-1];let tot=0;for(let i=0;i<cells.length;i++){const d=(px[i]-lx)**2+((py[i]-ly)*2.2)**2;if(d<d2[i])d2[i]=d;tot+=d2[i]}let r=rnd()*tot,j=0;for(;j<cells.length-1;j++){r-=d2[j];if(r<=0)break}cxs.push(px[j]);cys.push(py[j])}
  for(let it=0;it<12;it++){const ax=new Float64Array(K),ay=new Float64Array(K),ac=new Int32Array(K);
    for(let i=0;i<cells.length;i++){let b=0,bd=1e18;for(let s=0;s<K;s++){const d=(px[i]-cxs[s])**2+((py[i]-cys[s])*2.2)**2;if(d<bd){bd=d;b=s}}ax[b]+=px[i];ay[b]+=py[i];ac[b]++}
    for(let s=0;s<K;s++)if(ac[s]){cxs[s]=ax[s]/ac[s];cys[s]=ay[s]/ac[s]}}}
const sec=new Int16Array(W*ADD).fill(-1);
for(const c of cells){const x=c%W,y=(c/W)|0;let b=0,bd=1e18;for(let s=0;s<K;s++){const d=(x-cxs[s])**2+((y-cys[s])*2.2)**2;if(d<bd){bd=d;b=s}}sec[c]=b}
// remove setores vazios e reindexa por ordem de aparição (determinístico)
const order=[];for(const c of cells)if(!order.includes(sec[c]))order.push(sec[c]);
const idx=new Map(order.map((s,i)=>[s,i]));for(const c of cells)sec[c]=idx.get(sec[c]);const KS=order.length;
// ---- nomes: regiões reais pela posição do centro ----
const AREAS=[['Península Antártica',-62,-68],['Terra de Palmer',-70,-72],['Terra de Ellsworth',-95,-78],['Terra de Marie Byrd',-135,-78],['Mar de Ross',-170,-80],['Terra de Vitória',165,-73],['Terra de Wilkes',130,-70],['Terra de Adélia',140,-68],['Terra da Rainha Mary',95,-67],['Terra de Kemp',60,-68],['Terra de Enderby',45,-70],['Terra da Rainha Maud',10,-73],['Terra de Coats',-30,-77],['Planalto Polar',0,-88],['Terra de Filchner',-45,-80],['Montes Transantárticos',-150,-84]];
const cenX=new Float64Array(KS),cenY=new Float64Array(KS),cnt=new Int32Array(KS);
for(const c of cells){const s=sec[c];cenX[s]+=c%W;cenY[s]+=(c/W)|0;cnt[s]++}
const names=[];
for(let s=0;s<KS;s++){const lon=cenX[s]/cnt[s]/2-180,lat=-58-(cenY[s]/cnt[s]+.5)/2;let bi=0,bd=1e9;AREAS.forEach((a,i)=>{const dl=Math.min(Math.abs(a[1]-lon),360-Math.abs(a[1]-lon)),d=dl*dl*Math.cos(lat*Math.PI/180)**2+(a[2]-lat)**2;if(d<bd){bd=d;bi=i}});
  names.push(AREAS[bi][0])}
{const base=names.slice(),tot=new Map(),seen=new Map();for(const b of base)tot.set(b,(tot.get(b)||0)+1);for(let s=0;s<KS;s++){const b=base[s];if(tot.get(b)>1){const n=(seen.get(b)||0)+1;seen.set(b,n);names[s]=b+' '+n}}}
// ---- extensão dos arrays baked ----
const getC=n=>{const m=data.match(new RegExp('export const '+n+'="([^"]*)"'));if(!m)throw new Error(n);return m[1]};
const setC=(n,v)=>{data=data.replace(new RegExp('(export const '+n+'=")[^"]*(")'),(_,a,b)=>a+v+b)};
const NNold=(data.match(/export const NAMES=\[([^\]]*)\]/)[1].match(/"/g).length/2),ANT=NNold+1;
data=data.replace(/(export const NAMES=\[[^\]]*)\]/,'$1, "Antártica"]');
// RREG: ids 16 bits (+1), execuções <=255
const rreg=Buffer.from(getC('RREG'),'base64'),nOld=Buffer.from(getC('RNAT'),'base64').length;
const runs=[];{let i=0;const val=c=>land[c]?nOld+sec[c]+1:0;while(i<W*ADD){const v=val(i);let l=1;while(i+l<W*ADD&&l<255&&val(i+l)===v)l++;runs.push(v>>8,v&255,l);i+=l}}
setC('RREG',Buffer.concat([rreg,Buffer.from(runs)]).toString('base64'));
setC('RNAT',Buffer.concat([Buffer.from(getC('RNAT'),'base64'),Buffer.alloc(KS,ANT)]).toString('base64'));
// RNAME: nomes separados por '|'
data=data.replace(/(export const RNAME=")([^"]*)(")/,(_,a,b,c)=>a+b+'|'+names.join('|')+c);
// RCAP: 2 bytes por nação (índice do setor baked +1). Capital: Base McMurdo (setor mais próximo de 167°E, 77,9°S)
{const tx=Math.round((167+180)*2),ty=Math.round((-77.9+58)*-2);let b=0,bd=1e9;for(const c of cells){const d=((c%W)-tx)**2+(((c/W)|0)-ty)**2;if(d<bd){bd=d;b=sec[c]}}
  const cap=Buffer.from(getC('RCAP'),'base64'),want=(ANT+1)*2;const ext=Buffer.alloc(Math.max(0,want-cap.length));const bi=nOld+b+1;ext[ext.length-2]=bi>>8;ext[ext.length-1]=bi&255;
  setC('RCAP',Buffer.concat([cap,ext]).toString('base64'))}
data=data.replace(/(export const RCN=")([^"]*)(")/,(_,a,b,c)=>a+b+'|Base McMurdo'+c);
// FRASTER: pares (id,len<=255) por pixel fino, em ordem de linhas
{const fr=Buffer.from(getC('FRASTER'),'base64'),r=[];let i=0;const N=FW*FH;while(i<N){const v=fine[i]?ANT:0;let l=1;while(i+l<N&&l<255&&(fine[i+l]?ANT:0)===v)l++;r.push(v,l);i+=l}
  setC('FRASTER',Buffer.concat([fr,Buffer.from(r)]).toString('base64'))}
// ---- terreno: tundra na costa, montanha no interior (planalto polar / transantárticos), mar = planície ----
{const m=ter.match(/const B64='([^']*)'/),old=Buffer.from(m[1],'base64');
  const dist=new Int16Array(W*ADD).fill(99);const q=[];for(const c of cells){const x=c%W,y=(c/W)|0;const edge=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>{const nx=(x+dx+W)%W,ny=y+dy;return ny>=0&&ny<ADD&&!land[ny*W+nx]});if(edge||y===ADD-1&&false){dist[c]=0;q.push(c)}}
  for(let k=0;k<q.length;k++){const c=q[k],x=c%W,y=(c/W)|0;for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=(x+dx+W)%W,ny=y+dy;if(ny<0||ny>=ADD)continue;const n=ny*W+nx;if(land[n]&&dist[n]===99){dist[n]=dist[c]+1;q.push(n)}}}
  const v=c=>!land[c]?0:dist[c]>=9?2:4,r=[];let i=0;while(i<W*ADD){const t=v(i);let l=1;while(i+l<W*ADD&&l<255&&v(i+l)===t)l++;r.push(l,t);i+=l}
  ter=ter.replace(m[0],"const B64='"+Buffer.concat([old,Buffer.from(r)]).toString('base64')+"'").replace('Grade 720x284','Grade 720x348').replace('new Uint8Array(204480)','new Uint8Array(250560)')}
fs.writeFileSync(dataPath,data.replace(/\n/g,'\r\n'));fs.writeFileSync(terPath,ter.replace(/\n/g,'\r\n'));
console.log('Antártica: ',cells.length,'células,',KS,'setores; nação',ANT);console.log(names.join(', '));
