// Acrescenta ao mapa os países/territórios independentes que faltavam (Malta, Chipre, Luxemburgo, Líbano, Catar, Maldivas, Caribe, Pacífico...).
// Uso: node scripts/bake-nations.mjs <ne_10m_admin_0_countries.geojson>   (Natural Earth, domínio público)
// Mexe em public/data.js: NAMES, FRASTER (raster fino), RREG/RREG1 (setores), RNAT, RNAME/RNAME1, RCAP/RCAP1, RCN e NPAR (nação "mãe" de cada nova nação,
// usada para devolver o setor à mãe nos cenários históricos). O resto do mundo fica idêntico. Rodar só uma vez sobre o data.js sem essas nações.
import fs from 'node:fs';
const W=720,H=348,FINE=4,FW=W*FINE,FH=H*FINE;
// [chave no Natural Earth (ADMIN), nome, ISO da bandeira, capital, lat, lon da capital, população (milhões), mínimo de pixels finos (de 16) para uma célula ser dela (padrão 8)]
const NEW=[
 ['Cyprus','Chipre','cy','Nicósia',35.17,33.36,1.26],['Northern Cyprus','Chipre do Norte','cy-nc','Nicósia do Norte',35.19,33.36,.4],
 ['Malta','Malta','mt','Valeta',35.9,14.51,.54],['Luxembourg','Luxemburgo','lu','Luxemburgo',49.61,6.13,.67],
 ['Liechtenstein','Liechtenstein','li','Vaduz',47.14,9.52,.04],['San Marino','San Marino','sm','San Marino',43.94,12.45,.034],
 ['Monaco','Mônaco','mc','Mônaco',43.73,7.42,.039],['Andorra','Andorra','ad','Andorra-a-Velha',42.51,1.52,.08],['Vatican','Vaticano','va','Cidade do Vaticano',41.9,12.45,.001],
 ['Lebanon','Líbano','lb','Beirute',33.89,35.5,5.4],['Qatar','Catar','qa','Doha',25.29,51.53,2.9],['Bahrain','Bahrein','bh','Manama',26.23,50.59,1.5],['Palestine','Palestina','ps','Ramallah',31.9,35.2,5.4],
 ['Brunei','Brunei','bn','Bandar Seri Begawan',4.89,114.94,.45],['Singapore','Singapura','sg','Singapura',1.35,103.82,5.9],['Maldives','Maldivas','mv','Malé',4.18,73.51,.52],
 ['Gambia','Gâmbia','gm','Banjul',13.45,-16.58,2.7,5],['eSwatini','Essuatíni','sz','Mbabane',-26.32,31.14,1.2],['Mauritius','Maurício','mu','Port Louis',-20.16,57.5,1.26],
 ['Comoros','Comores','km','Moroni',-11.7,43.26,.85],['Seychelles','Seychelles','sc','Vitória',-4.62,55.45,.1],['São Tomé and Principe','São Tomé e Príncipe','st','São Tomé',.34,6.73,.23],['Cabo Verde','Cabo Verde','cv','Praia',14.93,-23.51,.6],
 ['The Bahamas','Bahamas','bs','Nassau',25.05,-77.35,.41],['Jamaica','Jamaica','jm','Kingston',18.0,-76.8,2.8],['Trinidad and Tobago','Trinidad e Tobago','tt','Port of Spain',10.66,-61.51,1.5],
 ['Grenada','Granada','gd','Saint George\'s',12.05,-61.75,.12],['Saint Vincent and the Grenadines','São Vicente e Granadinas','vc','Kingstown',13.16,-61.22,.1],['Barbados','Barbados','bb','Bridgetown',13.1,-59.61,.28],
 ['Saint Lucia','Santa Lúcia','lc','Castries',14.01,-61.0,.18],['Dominica','Dominica','dm','Roseau',15.3,-61.39,.07],['Antigua and Barbuda','Antígua e Barbuda','ag','Saint John\'s',17.12,-61.85,.1],
 ['Saint Kitts and Nevis','São Cristóvão e Nevis','kn','Basseterre',17.3,-62.72,.05],
 ['Fiji','Fiji','fj','Suva',-18.14,178.44,.93],['Kiribati','Kiribati','ki','Tarawa',1.33,172.98,.13],['Marshall Islands','Ilhas Marshall','mh','Majuro',7.09,171.38,.04],
 ['Tonga','Tonga','to','Nuku\'alofa',-21.14,-175.2,.1],['Samoa','Samoa','ws','Apia',-13.83,-171.76,.22],['Tuvalu','Tuvalu','tv','Funafuti',-8.52,179.2,.011],['Nauru','Nauru','nr','Yaren',-.55,166.92,.012],
 ['Federated States of Micronesia','Micronésia','fm','Palikir',6.92,158.16,.115],['Vanuatu','Vanuatu','vu','Port Vila',-17.73,168.32,.33],['Palau','Palau','pw','Ngerulmud',7.5,134.62,.018]];
const path=new URL('../public/data.js',import.meta.url);
const raw=fs.readFileSync(path,'utf8'),txt=raw.replace(/\r\n/g,'\n');
const get=k=>{const m=txt.match(new RegExp('^export const '+k+'=(.*);$','m'));if(!m)throw new Error('falta '+k);return JSON.parse(m[1])};
const D={};for(const k of['NAMES','FRASTER','RREG','RNAT','RNAME','RCAP','RCN','RREG1','RNAME1','RCAP1'])D[k]=get(k);
if(/NPAR|NORG/.test(txt))throw new Error('data.js já tem NPAR: as nações novas já foram acrescentadas');
const b64=s=>new Uint8Array(Buffer.from(s,'base64')),enc=a=>Buffer.from(a).toString('base64');
const decR=s=>{const a=b64(s),B=new Int16Array(W*H);let p=0;for(let i=0;i<a.length;i+=3){const v=((a[i]<<8)|a[i+1])-1;for(let k=0;k<a[i+2];k++)B[p++]=v}if(p!==W*H)throw new Error('RREG inválido');return B};
const encR=B=>{const o=[];let i=0;while(i<B.length){let j=i;while(j<B.length&&B[j]===B[i]&&j-i<255)j++;const v=B[i]+1;o.push(v>>8,v&255,j-i);i=j}return enc(o)};
const R2=decR(D.RREG),R1=decR(D.RREG1),BN=Array.from(b64(D.RNAT));
const fa=b64(D.FRASTER),F=new Uint16Array(FW*FH);{let p=0;for(let i=0;i<fa.length;i+=2)for(let k=0;k<fa[i+1];k++)F[p++]=fa[i];if(p!==FW*FH)throw new Error('FRASTER inválido')}
const NN0=D.NAMES.length,nsec0=BN.length;
if(NEW.some(n=>D.NAMES.includes(n[1])))throw new Error('nome repetido');
// ---- geometria
const gj=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const geo=new Map(gj.features.map(f=>[f.properties.ADMIN,f.geometry]));
function raster(g){ // pixels finos cujo centro está dentro do polígono (par-ímpar entre anéis)
  const S=new Set(),polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;
  for(const P of polys){let y0=1e9,y1=-1e9;
    for(const[,y]of P[0]){if(y<y0)y0=y;if(y>y1)y1=y}
    const v0=Math.max(0,Math.floor((84-y1)/.125-.5)),v1=Math.min(FH-1,Math.ceil((84-y0)/.125-.5));
    for(let v=v0;v<=v1;v++){const lat=84-(v+.5)*.125,xs=[];
      for(const ring of P)for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>lat)!==(b[1]>lat))xs.push(a[0]+(lat-a[1])*(b[0]-a[0])/(b[1]-a[1]))}
      xs.sort((p,q)=>p-q);for(let k=0;k+1<xs.length;k+=2){const u0=Math.max(0,Math.ceil((xs[k]+180)/.125-.5)),u1=Math.min(FW-1,Math.floor((xs[k+1]+180)/.125-.5));for(let u=u0;u<=u1;u++)S.add(v*FW+u)}}}
  return S}
// o mapa apaga 2 células em cada borda (x<2, y<2, x>W-3, y>H-3): nada pode ficar lá
const cellOf=(lat,lon)=>Math.min(H-3,Math.max(2,Math.floor((84-lat)/.5)))*W+Math.min(W-3,Math.max(2,Math.floor((lon+180)/.5)));
const inside=c=>{const x=c%W,y=(c/W)|0;return x>=2&&x<=W-3&&y>=2&&y<=H-3};
const fcell=p=>{const u=p%FW,v=(p/FW)|0;return((v>>2)*W)+(u>>2)};
// ---- escolha das células
const taken=new Map(); // célula -> índice da nação nova
const info=NEW.map(([key,name,iso,cap,clat,clon,pop,th=8],k)=>{
  const g=geo.get(key);if(!g)throw new Error('sem geometria '+key);const px=raster(g),cc=new Map();
  for(const p of px){const c=fcell(p);cc.set(c,(cc.get(c)||0)+1)}
  return{k,key,name,iso,cap,clat,clon,pop,th,px,cc,cells:[]}});
const best=new Map();
for(const n of info)for(const[c,v]of n.cc)if(v>=n.th&&inside(c)){const b=best.get(c);if(!b||v>b.v)best.set(c,{k:n.k,v})}
for(const[c,b]of best){info[b.k].cells.push(c);taken.set(c,b.k)}
for(const n of info){if(n.cells.length)continue;
  const cand=[cellOf(n.clat,n.clon),...[...n.cc].sort((a,b)=>b[1]-a[1]).map(x=>x[0]).filter(inside)]; // sem célula com cobertura suficiente: a da capital (ilhas pequenas) ou a mais coberta
  let c=cand.find(c=>!taken.has(c));
  if(c===undefined){const c0=cellOf(n.clat,n.clon);for(let r=1;r<4&&c===undefined;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const q=c0+dy*W+dx;if(q>=0&&q<W*H&&!taken.has(q)&&c===undefined)c=q}}
  n.cells.push(c);taken.set(c,n.k)}
// ---- aplicar: setores novos (um por componente conexa, diagonais contam), raster fino, nomes, capitais
const RESERVA=16,NNnew=NN0+NEW.length+RESERVA,names=[...D.NAMES],natAdd=[],secNames=[],cn=D.RCN.split('|'),iso=[];
const capOld=b64(D.RCAP),capOld1=b64(D.RCAP1),RC=new Uint8Array((NNnew+1)*2),RC1=new Uint8Array((NNnew+1)*2);RC.set(capOld.slice(0,RC.length));RC1.set(capOld1.slice(0,RC1.length));
const NPAR=new Array(NNnew+1).fill(0),NORG=[],report=[];
for(const n of info){const id=NN0+n.k+1;names.push(n.name);cn[id]=n.cap;iso.push(n.iso);
  const set=new Set(n.cells),seen=new Set(),comps=[];
  for(const c of n.cells){if(seen.has(c))continue;const q=[c],comp=[];seen.add(c);while(q.length){const a=q.pop();comp.push(a);const x=a%W;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,b=a+dy*W+dx;if(nx>=0&&nx<W&&b>=0&&b<W*H&&set.has(b)&&!seen.has(b)){seen.add(b);q.push(b)}}}comps.push(comp)}
  comps.sort((a,b)=>b.length-a.length);
  const capC=cellOf(n.clat,n.clon);let capComp=comps.findIndex(cp=>cp.includes(capC));if(capComp<0)capComp=0;
  const own={},pairs=[];let prevLand=0;
  comps.forEach((comp,ci)=>{const si=nsec0+secNames.length;secNames.push(ci?n.name+' ('+(ci+1)+')':n.name);natAdd.push(id);
    for(const c of comp){pairs.push(c,R2[c]>=0&&R2[c]<nsec0?R2[c]:-1);if(R2[c]>=0){own[BN[R2[c]]]=(own[BN[R2[c]]]||0)+1;prevLand++}
      if(R2[c]>=0&&BN[R2[c]]===3)throw new Error('célula russa: '+n.name);
      if((R2[c]>=0)!==(R1[c]>=0)||(R2[c]>=0&&BN[R2[c]]!==BN[R1[c]]))throw new Error('layouts divergem em '+n.name);
      R2[c]=si;R1[c]=si;
      const x=c%W,y=(c/W)|0;let own4=0;
      for(let dy=0;dy<4;dy++)for(let dx=0;dx<4;dx++){const p=(y*4+dy)*FW+x*4+dx;if(n.px.has(p)||F[p])F[p]=id,own4++}
      if(own4<4)for(let dy=0;dy<4;dy++)for(let dx=0;dx<4;dx++)if(!((dx===0||dx===3)&&(dy===0||dy===3)))F[(y*4+dy)*FW+x*4+dx]=id} // ilhota: bloco 4x4 sem as quinas (visível e clicável)
    if(ci===capComp){RC[id*2]=RC1[id*2]=(si+1)>>8;RC[id*2+1]=RC1[id*2+1]=(si+1)&255}});
  const par=Object.entries(own).sort((a,b)=>b[1]-a[1])[0];NPAR[id]=par?+par[0]:0;if(par)NORG.push(...pairs);
  report.push(`${n.name.padEnd(24)} id ${id} células ${n.cells.length} setores ${comps.length} mãe: ${par?D.NAMES[par[0]-1]+' ('+par[1]+'/'+n.cells.length+')':'—'}`)}
// vagas sem território: as revoltas que viram países novos precisam de nações livres (antes vinham das nações fundidas, que agora são todas independentes)
for(let i=1;i<=RESERVA;i++){names.push('Vaga '+i);iso.push('')}
BN.push(...natAdd);
// raster fino -> RLE (id, comprimento)
const fo=[];{let i=0;while(i<F.length){let j=i;while(j<F.length&&F[j]===F[i]&&j-i<255)j++;fo.push(F[i],j-i);i=j}}
if(NNnew>255)throw new Error('mais de 255 nações');
const out={NAMES:names,FRASTER:enc(fo),RREG:encR(R2),RREG1:encR(R1),RNAT:enc(BN),RNAME:D.RNAME+'|'+secNames.join('|'),RNAME1:D.RNAME1+'|'+secNames.join('|'),RCAP:enc(RC),RCAP1:enc(RC1),RCN:cn.join('|')};
let res=txt;
for(const[k,v]of Object.entries(out)){const re=new RegExp('^export const '+k+'=.*;$','m');if(!re.test(res))throw new Error(k);res=res.replace(re,()=>'export const '+k+'='+JSON.stringify(v)+';')}
res=res.replace(/\n*$/,'\n')+'// Nação "mãe" de cada nação acrescentada depois (0 = ilha nova): nos cenários históricos o setor volta para a mãe.\nexport const NPAR='+JSON.stringify(NPAR)+';\n// Células de nações novas que têm mãe: [célula, setor original dela (-1 = era mar)]... Nos cenários elas voltam ao setor original (ou continuam mar).\nexport const NORG='+JSON.stringify(NORG)+';\nexport const NSEC0='+nsec0+';\n';
fs.writeFileSync(path,raw.includes('\r\n')?res.replace(/\n/g,'\r\n'):res);
{const fp=new URL('../public/flags.js',import.meta.url),ft=fs.readFileSync(fp,'utf8');
  fs.writeFileSync(fp,ft.replace(/export const FLAG_ISO=(\[[^\]]*\]);/,(_,a)=>'export const FLAG_ISO='+JSON.stringify([...JSON.parse(a),...iso])+';'))} // as imagens (FLAGS) entram com scripts/bake-flags.mjs
console.log(report.join('\n'));console.log('nações',NN0,'->',NNnew,'| setores',nsec0,'->',BN.length);
