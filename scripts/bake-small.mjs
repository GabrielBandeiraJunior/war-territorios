// Acrescenta ao mundo atual os países pequenos e as ilhas que faltavam (Chipre, Líbano, Malta, Fiji, Maldivas, Bahamas, Porto Rico, Açores...).
// Uso: node scripts/bake-small.mjs <ne_10m_admin_0_countries.geojson> <ne_10m_populated_places_simple.geojson>   (Natural Earth, domínio público)
// Mexe em public/data.js (NAMES, FRASTER, RREG, RNAT, RNAME, RCAP, RCN) e public/terrain.js. O layout antigo (RREG1) fica intacto.
// As bandeiras novas vêm de scripts/bake-flags.mjs. Só roda uma vez (ele recusa se "Chipre" já estiver em NAMES).
import fs from 'node:fs';
const W=720,H=348,FINE=4,FW=W*FINE,FH=H*FINE;
const dataPath=new URL('../public/data.js',import.meta.url),terPath=new URL('../public/terrain.js',import.meta.url),flagPath=new URL('../public/flags.js',import.meta.url);
const rawD=fs.readFileSync(dataPath,'utf8'),crlfD=rawD.includes('\r\n'),data0=rawD.replace(/\r\n/g,'\n');
const rawT=fs.readFileSync(terPath,'utf8'),crlfT=rawT.includes('\r\n'),ter0=rawT.replace(/\r\n/g,'\n');
const getC=(n,t=data0)=>{const m=t.match(new RegExp('export const '+n+'=(.*);\\n'));if(!m)throw new Error(n);return JSON.parse(m[1])};
let data=data0,ter=ter0;
const setC=(n,v)=>{data=data.replace(new RegExp('(export const '+n+'=)(.*)(;\\n)'),(_,a,b,c)=>a+JSON.stringify(v)+c)};
const b64=s=>new Uint8Array(Buffer.from(s,'base64')),enc=a=>Buffer.from(a).toString('base64');
const NAMES=getC('NAMES');if(NAMES.includes('Chipre')){console.error('Já foi acrescentado.');process.exit(1)}
const NN0=NAMES.length;
const ISO=JSON.parse(fs.readFileSync(flagPath,'utf8').match(/FLAG_ISO=(\[.*?\]);/)[1]);
// ---- países novos: ADM0_A3 do Natural Earth -> [nome, iso (bandeira), capital, lat, lon] ----
const NEW=[['CYP','Chipre','cy','Nicósia',35.17,33.37],['LBN','Líbano','lb','Beirute',33.89,35.5],['QAT','Catar','qa','Doha',25.29,51.53],['BHR','Bahrein','bh','Manama',26.23,50.58],
 ['LUX','Luxemburgo','lu','Luxemburgo',49.61,6.13],['MLT','Malta','mt','Valeta',35.9,14.51],['SGP','Singapura','sg','Singapura',1.29,103.85],['BRN','Brunei','bn','Bandar Seri Begawan',4.89,114.94],
 ['FJI','Fiji','fj','Suva',-18.14,178.44],['VUT','Vanuatu','vu','Port Vila',-17.73,168.32],['WSM','Samoa','ws','Apia',-13.83,-171.76],['TON','Tonga','to','Nuku’alofa',-21.14,-175.2],
 ['KIR','Kiribati','ki','Tarawa',1.45,173.03],['TUV','Tuvalu','tv','Funafuti',-8.52,179.2],['NRU','Nauru','nr','Yaren',-0.55,166.92],['MHL','Ilhas Marshall','mh','Majuro',7.09,171.38],
 ['FSM','Micronésia','fm','Palikir',6.92,158.16],['PLW','Palau','pw','Ngerulmud',7.5,134.62],['JAM','Jamaica','jm','Kingston',17.97,-76.79],['BHS','Bahamas','bs','Nassau',25.05,-77.35],
 ['TTO','Trinidad e Tobago','tt','Port of Spain',10.65,-61.5],['BRB','Barbados','bb','Bridgetown',13.1,-59.61],['LCA','Santa Lúcia','lc','Castries',14.0,-61.0],['GRD','Granada','gd','Saint George’s',12.05,-61.75],
 ['VCT','São Vicente e Granadinas','vc','Kingstown',13.16,-61.23],['DMA','Dominica','dm','Roseau',15.3,-61.39],['ATG','Antígua e Barbuda','ag','Saint John’s',17.12,-61.85],['KNA','São Cristóvão e Nevis','kn','Basseterre',17.3,-62.72],
 ['CPV','Cabo Verde','cv','Praia',14.93,-23.51],['STP','São Tomé e Príncipe','st','São Tomé',0.34,6.73],['COM','Comores','km','Moroni',-11.7,43.26],['MUS','Maurício','mu','Port Louis',-20.16,57.5],
 ['SYC','Seychelles','sc','Victoria',-4.62,55.45],['MDV','Maldivas','mv','Malé',4.18,73.51],['GMB','Gâmbia','gm','Banjul',13.45,-16.58],['SWZ','Essuatíni','sz','Mbabane',-26.32,31.14],
 ['AND','Andorra','ad','Andorra la Vella',42.51,1.52],['LIE','Liechtenstein','li','Vaduz',47.14,9.52],['SMR','San Marino','sm','San Marino',43.94,12.45],['PSX','Palestina','ps','Ramallah',31.9,35.2]];
const FEAT2NEW=new Map(NEW.map((n,i)=>[n[0],i]));FEAT2NEW.set('CYN',FEAT2NEW.get('CYP')); // Chipre do Norte entra em Chipre
// ---- territórios dependentes: viram setores extras do país soberano ----
const SOV={GB1:'Reino Unido',US1:'Estados Unidos',FR1:'França',NL1:'Países Baixos',DN1:'Dinamarca',FI1:'Finlândia',AU1:'Austrália',NZ1:'Nova Zelândia',CH1:'China'};
const SKIP=new Set(['ESB','WSB','CNM','KAS','SPI','BRT','PGA','BJN','SER','SCR','USG','MCO','VAT','ATA']); // bases, zonas disputadas sem dono, micro-enclaves sem espaço numa célula de 0,5° e Antártica (já existe)
const MINISLE=300; // ilhas de países que já existem: só entram se tiverem >= 300 km² (e a célula ainda for mar)
const gj=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),pp=JSON.parse(fs.readFileSync(process.argv[3],'utf8')).features.map(f=>({n:f.properties.name,lon:f.geometry.coordinates[0],lat:f.geometry.coordinates[1],r:f.properties.scalerank??9,pop:f.properties.pop_max||0}));
// ---- dados baked ----
const BREG=new Int16Array(W*H);{const a=b64(getC('RREG'));let p=0;for(let i=0;i<a.length;i+=3){const v=((a[i]<<8)|a[i+1])-1,l=a[i+2];for(let k=0;k<l;k++)BREG[p++]=v}if(p!==W*H)throw new Error('RREG')}
let BNAT=Array.from(b64(getC('RNAT'))),RNAME=getC('RNAME').split('|');
const FR=new Uint8Array(FW*FH);{const a=b64(getC('FRASTER'));let p=0;for(let i=0;i<a.length;i+=2)for(let k=0;k<a[i+1];k++)FR[p++]=a[i];if(p!==FW*FH)throw new Error('FRASTER '+p)}
const nid=nm=>{const i=NAMES.indexOf(nm);if(i<0)throw new Error('nação '+nm);return i+1};
const natOfFeat=p=>{const a3=p.ADM0_A3;if(FEAT2NEW.has(a3))return NN0+1+FEAT2NEW.get(a3);if(SOV[p.SOV_A3]&&!(ISO.includes(codeOf(p))))return nid(SOV[p.SOV_A3]);
  const c=codeOf(p);const i=ISO.indexOf(c);return i<0?0:i+1};
function codeOf(p){if(p.ADM0_A3==='SOL')return'somaliland';const c=(p.ISO_A2_EH&&p.ISO_A2_EH!=='-99'?p.ISO_A2_EH:p.ISO_A2||'').toLowerCase();return c==='-99'?'':c}
// ---- raster fino de um polígono (par-ímpar, centro do pixel) + pixels dos vértices se for minúsculo ----
const llx=lon=>(lon+180)*8,lly=lat=>(84-lat)*8;
function rasterize(poly){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const r of poly)for(const[lo,la]of r){x0=Math.min(x0,lo);x1=Math.max(x1,lo);y0=Math.min(y0,la);y1=Math.max(y1,la)}
  const px=[];const fy0=Math.max(0,Math.floor(lly(y1))),fy1=Math.min(FH-1,Math.floor(lly(y0)));
  const edges=[];for(const r of poly)for(let i=0;i<r.length-1;i++){const a=r[i],b=r[i+1];if(a[1]===b[1])continue;edges.push(a[1]<b[1]?[a[0],a[1],b[0],b[1]]:[b[0],b[1],a[0],a[1]])}
  for(let fy=fy0;fy<=fy1;fy++){const lat=84-(fy+.5)/8,xs=[];for(const[ax,ay,bx,by]of edges)if(lat>=ay&&lat<by)xs.push(ax+(lat-ay)/(by-ay)*(bx-ax));xs.sort((a,b)=>a-b);
    for(let i=0;i+1<xs.length;i+=2){const a=Math.max(0,Math.ceil(llx(xs[i])-.5)),b=Math.min(FW-1,Math.floor(llx(xs[i+1])-.5));for(let x=a;x<=b;x++)px.push(fy*FW+x)}}
  if(x1-x0<.6&&y1-y0<.6){const add=(lo,la)=>{const x=Math.floor(llx(lo)),y=Math.floor(lly(la));if(x>=0&&x<FW&&y>=0&&y<FH)px.push(y*FW+x)};for(const[lo,la]of poly[0])add(lo,la);add((x0+x1)/2,(y0+y1)/2)}
  return{px:[...new Set(px)],box:[x0,y0,x1,y1]}}
const areaKm2=poly=>{let s=0;const r=poly[0];for(let i=0,j=r.length-1;i<r.length;j=i++){const c=Math.cos((r[i][1]+r[j][1])/2*Math.PI/180);s+=(r[j][0]*r[i][1]-r[i][0]*r[j][1])*c}let a=Math.abs(s)/2*111.32*110.57;
  for(let k=1;k<poly.length;k++){let h=0;const q=poly[k];for(let i=0,j=q.length-1;i<q.length;j=i++){const c=Math.cos((q[i][1]+q[j][1])/2*Math.PI/180);h+=(q[j][0]*q[i][1]-q[i][0]*q[j][1])*c}a-=Math.abs(h)/2*111.32*110.57}return a};
// ---- passo 1: reúne polígonos candidatos ----
const items=[]; // {nat,isNew,name,poly,px,cnt:Map(cell->n)}
for(const f of gj.features){const p=f.properties;if(SKIP.has(p.ADM0_A3))continue;const nat=natOfFeat(p);if(!nat){console.log('sem nação:',p.ADM0_A3,p.NAME);continue}
  const isNew=nat>NN0,territory=!isNew&&!!SOV[p.SOV_A3]&&p.ADM0_A3!==p.SOV_A3&&!ISO.includes(codeOf(p));
  const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
  for(const poly of polys){const ar=areaKm2(poly);if(!isNew&&!territory&&ar<MINISLE)continue;
    const r=rasterize(poly);if(!r.px.length)continue;const cnt=new Map();
    if(r.box[2]-r.box[0]<.6&&r.box[3]-r.box[1]<.6){ // ilhota: pesa pela área real (pixels de 0,125° ~ 190 km²), na célula do centro
      const lo=(r.box[0]+r.box[2])/2,la=(r.box[1]+r.box[3])/2,c=Math.min(H-1,Math.max(0,Math.floor((84-la)*2)))*W+Math.min(W-1,Math.max(0,Math.floor((lo+180)*2)));
      cnt.set(c,ar/(193*Math.cos(la*Math.PI/180)))}
    else for(const q of r.px){const c=((q/FW|0)>>2)*W+((q%FW)>>2);cnt.set(c,(cnt.get(c)||0)+1)}
    if(!isNew&&!territory){let best=-1,bn=0;for(const[c,n]of cnt)if(n>bn){bn=n;best=c}if(BREG[best]>=0)continue} // a ilha já tem terra no mapa
    items.push({nat,isNew,territory,name:p.NAME_PT||p.NAME,en:p.NAME,poly,ar,px:r.px,cnt,box:r.box,a3:p.ADM0_A3})}}
console.log('polígonos candidatos:',items.length);
// ---- passo 2: células ----
// Contagem agregada por célula e por grupo (país novo = nação; território = feição; ilhas de país existente = nação).
const gkey=it=>it.isNew?'N'+it.nat:it.territory?'T'+it.a3:'I'+it.nat;
const agg=new Map(); // grupo -> Map(cell -> pixels)
for(const it of items){const g=gkey(it);let m=agg.get(g);if(!m)agg.set(g,m=new Map());for(const[c,n]of it.cnt)m.set(c,(m.get(c)||0)+n)}
const nation=new Int16Array(W*H);for(let i=0;i<W*H;i++)nation[i]=BREG[i]>=0?BNAT[BREG[i]]:0;
const owner=new Map(); // cell -> índice de um item do grupo (células novas ou roubadas)
const rep=new Map();items.forEach((it,k)=>{if(!rep.has(gkey(it)))rep.set(gkey(it),k)});
const valid=c=>{const x=c%W,y=c/W|0;return x>=2&&x<=W-3&&y>=3&&y<=H-3}; // o jogo apaga as bordas do mapa; acima de 82,5°N é só gelo
const coastal=c=>{const x=c%W;return(x>0&&nation[c-1])||(x<W-1&&nation[c+1])||(c>=W&&nation[c-W])||(c<W*H-W&&nation[c+W])}; // ilhotas coladas na costa não viram setor
const take=(g,c)=>{const it=items[rep.get(g)];if(!valid(c)||owner.has(c))return;if(!it.isNew&&!it.territory&&coastal(c))return;owner.set(c,rep.get(g))};
for(const[g,m]of agg){const it=items[rep.get(g)];
  for(const[c,n]of [...m].sort((a,b)=>a[0]-b[0])){const cur=nation[c];
    if(it.isNew){if(cur&&cur!==it.nat){if(n>=6)take(g,c)}else if(!cur&&n>=3)take(g,c)}
    else if(!cur&&n>=4)take(g,c)}}
// garantia: país novo e território ganham pelo menos 1 célula; ilha de país existente ganha a melhor célula de cada polígono
const best=(m,okc)=>{let b=-1,bn=0;for(const[c,n]of [...m].sort((a,b)=>a[0]-b[0]))if(n>bn&&valid(c)&&okc(c)){bn=n;b=c}return b};
for(const[g,m]of agg){const it=items[rep.get(g)];
  if(it.isNew){if(![...owner.values()].some(k=>items[k].nat===it.nat)){const b=best(m,c=>!owner.has(c));if(b>=0){take(g,b);console.log('célula garantida para',NAMES_NEW(it.nat))}else console.log('SEM CÉLULA:',NAMES_NEW(it.nat))}}
  else if(it.territory){const mine=[...owner.entries()].some(([c,k])=>gkey(items[k])===g);if(!mine&&items.filter(x=>gkey(x)===g).reduce((s,x)=>s+x.ar,0)>=20){const b=best(m,c=>!owner.has(c)&&!nation[c]);if(b>=0)take(g,b)}}}
for(const it of items){if(it.isNew||it.territory)continue;const k=items.indexOf(it);let bc=-1,bn=0;for(const[c,n]of it.cnt)if(n>bn){bn=n;bc=c}
  if(bc>=0&&valid(bc)&&!coastal(bc)&&!nation[bc]&&!owner.has(bc)&&![...it.cnt.keys()].some(c=>owner.has(c)))owner.set(bc,k)}
function NAMES_NEW(nat){return NEW[nat-NN0-1][1]}
// ---- passo 3: agrupa células em setores (mesmo dono lógico, distância <= 2 células) ----
const cells=[...owner.keys()].sort((a,b)=>a-b);
const key=c=>{const it=items[owner.get(c)];return it.isNew?'N'+it.nat:it.territory?'T'+it.a3:'I'+it.nat};
const par=new Map(cells.map(c=>[c,c])),find=x=>{while(par.get(x)!==x){par.set(x,par.get(par.get(x)));x=par.get(x)}return x};
const cset=new Set(cells);
for(const c of cells){const x=c%W,y=c/W|0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){if(!dx&&!dy)continue;const nx=x+dx,ny=y+dy;if(nx<0||nx>=W||ny<0||ny>=H)continue;const d=ny*W+nx;if(cset.has(d)&&key(d)===key(c)){const a=find(c),b=find(d);if(a!==b)par.set(a,b)}}}
const groups=new Map();for(const c of cells){const r=find(c);(groups.get(r)||groups.set(r,[]).get(r)).push(c)}
const secs=[]; // {nat,cells,name}
const nearestPlace=(lat,lon)=>{let b=null,bd=1e9;for(const q of pp){const d=((q.lon-lon)*Math.cos(lat*Math.PI/180))**2+(q.lat-lat)**2;if(d<bd){bd=d;b=q}}return bd<=3*3?b.n:null};
const splitK=(cs,k)=>{ // k-means determinístico simples
  const px=cs.map(c=>c%W),py=cs.map(c=>c/W|0);let cx=[],cy=[];for(let i=0;i<k;i++){const j=Math.floor((i+.5)*cs.length/k);cx.push(px[j]);cy.push(py[j])}
  let as=new Int32Array(cs.length);for(let it=0;it<8;it++){const sx=new Float64Array(k),sy=new Float64Array(k),n=new Int32Array(k);
    cs.forEach((_,i)=>{let b=0,bd=1e18;for(let s=0;s<k;s++){const d=(px[i]-cx[s])**2+(py[i]-cy[s])**2;if(d<bd){bd=d;b=s}}as[i]=b;sx[b]+=px[i];sy[b]+=py[i];n[b]++});for(let s=0;s<k;s++)if(n[s]){cx[s]=sx[s]/n[s];cy[s]=sy[s]/n[s]}}
  return Array.from({length:k},(_,s)=>cs.filter((_,i)=>as[i]===s)).filter(a=>a.length)};
const ordered=[...groups.values()].sort((a,b)=>a[0]-b[0]);
const nameCount=new Map();
for(const g of ordered){const it0=items[owner.get(g[0])],nat=it0.nat;const parts=g.length>14?splitK(g,Math.ceil(g.length/10)):[g];
  for(const cs of parts){const cy=cs.reduce((s,c)=>s+(c/W|0),0)/cs.length+.5,cx=cs.reduce((s,c)=>s+c%W,0)/cs.length+.5,lat=84-cy*.5,lon=cx*.5-180;
    let name;if(it0.isNew)name=NEW[nat-NN0-1][1]==='Luxemburgo'?'Luxembourg':NEW[nat-NN0-1][1];else if(it0.territory)name=it0.name;else{const pl=nearestPlace(lat,lon);name=pl?pl+' (ilhas)':NAMES[nat-1]+' (ilhas)'}
    secs.push({nat,cells:cs,name,lat,lon,newNat:it0.isNew})}}
// nomes repetidos recebem número
{const tot=new Map();for(const s of secs){const k=s.nat+'|'+s.name;tot.set(k,(tot.get(k)||0)+1)}const seen=new Map();for(const s of secs){const k=s.nat+'|'+s.name;if(tot.get(k)>1){const n=(seen.get(k)||0)+1;seen.set(k,n);s.name+=' '+n}}}
// ---- passo 4: aplica ----
const nOld=BNAT.length;
secs.forEach((s,i)=>{BNAT.push(s.nat);RNAME.push(s.name.replace(/\|/g,'/'));for(const c of s.cells)BREG[c]=nOld+i});
// fino: pixels dos polígonos aceitos
const hasCell=new Set(owner.values());
items.forEach((it,k)=>{if(!hasCell.has(k)&&!it.isNew)return;for(const q of it.px){if(it.isNew||!FR[q])FR[q]=it.nat}});
// células de ilhas ganham pelo menos 1 pixel fino do dono (para o modo Ultra desenhar)
for(const s of secs)for(const c of s.cells){const x=c%W,y=c/W|0;let has=false;for(let j=0;j<4&&!has;j++)for(let i=0;i<4;i++)if(FR[(y*4+j)*FW+x*4+i]){has=true;break}
  if(!has){let best=null,bd=1e9;for(const it of items){if(it.nat!==s.nat)continue;for(const q of it.px){const d=(((q%FW)>>2)-x)**2+((((q/FW)|0)>>2)-y)**2;if(d<bd){bd=d;best=q}}}if(best!==null)FR[best]=s.nat}}
// ---- NAMES, RNAT, RNAME, RCAP, RCN ----
for(const n of NEW)NAMES.push(n[1]);
setC('NAMES',NAMES);
const rr=[];for(let p=0;p<W*H;){const v=BREG[p];let l=1;while(p+l<W*H&&BREG[p+l]===v&&l<255)l++;rr.push((v+1)>>8,(v+1)&255,l);p+=l}
setC('RREG',enc(rr));setC('RNAT',enc(BNAT));setC('RNAME',RNAME.join('|'));
{const cap=Array.from(b64(getC('RCAP'))),want=(NAMES.length+1)*2;while(cap.length<want)cap.push(0);
  NEW.forEach((n,i)=>{const nat=NN0+1+i,mine=secs.map((s,k)=>[s,k]).filter(([s])=>s.nat===nat);if(!mine.length)return;let b=null,bd=1e9;for(const[s,k]of mine)for(const c of s.cells){const d=(((c%W)*.5-180+.25)-n[5])**2+((84-((c/W|0)+.5)*.5)-n[4])**2;if(d<bd){bd=d;b=nOld+k}}
    cap[nat*2]=(b+1)>>8;cap[nat*2+1]=(b+1)&255});
  setC('RCAP',enc(cap))}
setC('RCN',getC('RCN')+NEW.map(n=>'|'+n[3]).join(''));
{const r=[];let i=0;while(i<FW*FH){const v=FR[i];let l=1;while(i+l<FW*FH&&l<255&&FR[i+l]===v)l++;r.push(v,l);i+=l}setC('FRASTER',enc(r))}
// ---- terreno das células novas (antes eram mar = planície) ----
{const m=ter.match(/const B64='([^']*)'/),bin=b64(m[1]),G=new Uint8Array(W*H);let p=0;for(let i=0;i<bin.length;i+=2){G.fill(bin[i+1],p,p+bin[i]);p+=bin[i]}
  const dry=new Set(['Catar','Bahrein','Cabo Verde']);
  for(const s of secs)for(const c of s.cells){if(nation[c])continue;const lat=84-((c/W|0)+.5)*.5;G[c]=dry.has(NAMES[s.nat-1])?3:(lat>=58||lat<=-45)?4:Math.abs(lat)<=23.5?1:0}
  const r=[];let i=0;while(i<W*H){const t=G[i];let l=1;while(i+l<W*H&&l<255&&G[i+l]===t)l++;r.push(l,t);i+=l}
  ter=ter.replace(m[0],"const B64='"+enc(r)+"'")}
fs.writeFileSync(dataPath,crlfD?data.replace(/\n/g,'\r\n'):data);fs.writeFileSync(terPath,crlfT?ter.replace(/\n/g,'\r\n'):ter);
// ---- relatório ----
const byNat=new Map();for(const s of secs)byNat.set(s.nat,(byNat.get(s.nat)||0)+s.cells.length);
console.log('setores novos:',secs.length,'| células novas/trocadas:',cells.length,'| nações novas:',NEW.length);
console.log(NEW.map((n,i)=>n[1]+': '+(byNat.get(NN0+1+i)||0)+'c').join(', '));
const isl=new Map();for(const s of secs)if(!s.newNat){const k=NAMES[s.nat-1];isl.set(k,(isl.get(k)||0)+1)}
console.log('setores extras por país existente:',[...isl].sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+' '+v).join(', '));
