// Gera public/terrain.js (grade de terrenos do mundo) a partir de tiles de elevação "terrarium" (zoom 3, 8x8).
// Uso: node scripts/bake-terrain.mjs <pasta com os tiles X_Y.png> [--debug saida.ppm]
// Elevação REAL define montanhas/planaltos; o clima (deserto, floresta, tundra) vem de regiões geográficas reais aproximadas.
import fs from 'node:fs';import zlib from 'node:zlib';import path from 'node:path';
const dir=process.argv[2],W=720,H=284,Z=8,T=256,SZ=Z*T;
if(!dir){console.error('Informe a pasta dos tiles');process.exit(1)}
function png(file){const b=fs.readFileSync(file);let p=8,w=0,h=0,ct=0,idat=[],plte=null;
  while(p<b.length){const len=b.readUInt32BE(p),type=b.toString('ascii',p+4,p+8),d=b.subarray(p+8,p+8+len);
    if(type==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);ct=d[9]}else if(type==='IDAT')idat.push(d);else if(type==='PLTE')plte=d;p+=12+len}
  const raw=zlib.inflateSync(Buffer.concat(idat)),bpp=ct===2?3:ct===6?4:ct===3?1:0;if(!bpp)throw new Error('PNG tipo '+ct);
  const out=Buffer.alloc(w*h*bpp),st=w*bpp;let q=0;
  for(let y=0;y<h;y++){const f=raw[q++];for(let x=0;x<st;x++){const a=x>=bpp?out[y*st+x-bpp]:0,u=y?out[(y-1)*st+x]:0,c=x>=bpp&&y?out[(y-1)*st+x-bpp]:0;let v=raw[q++];
    if(f===1)v+=a;else if(f===2)v+=u;else if(f===3)v+=(a+u)>>1;else if(f===4){const pp=a+u-c,pa=Math.abs(pp-a),pb=Math.abs(pp-u),pc=Math.abs(pp-c);v+=(pa<=pb&&pa<=pc)?a:pb<=pc?u:c}
    out[y*st+x]=v&255}}
  return{w,h,bpp,ct,data:out,plte}}
const elev=new Float32Array(SZ*SZ);
for(let tx=0;tx<Z;tx++)for(let ty=0;ty<Z;ty++){const im=png(path.join(dir,tx+'_'+ty+'.png'));
  for(let y=0;y<T;y++)for(let x=0;x<T;x++){let r,g,b;if(im.ct===3){const i=im.data[y*T+x];r=im.plte[i*3];g=im.plte[i*3+1];b=im.plte[i*3+2]}else{const i=(y*T+x)*im.bpp;r=im.data[i];g=im.data[i+1];b=im.data[i+2]}
    elev[(ty*T+y)*SZ+tx*T+x]=r*256+g+b/256-32768}}
// amostra a elevação (m) em lon/lat (projeção Mercator dos tiles)
const sample=(lon,lat)=>{const x=((lon+180)/360)*SZ,la=Math.max(-85,Math.min(85,lat))*Math.PI/180,y=(1-Math.log(Math.tan(la)+1/Math.cos(la))/Math.PI)/2*SZ;
  return elev[Math.max(0,Math.min(SZ-1,y|0))*SZ+Math.max(0,Math.min(SZ-1,x|0))]};
// bordas das regiões climáticas ficam irregulares (ruído senoidal) para não parecerem retângulos
const wob=(lon,lat)=>[lon+3.2*Math.sin(lat*.37+lon*.11)+1.8*Math.sin(lat*.9-lon*.23),lat+2.4*Math.sin(lon*.31+lat*.17)+1.4*Math.sin(lon*.8)];
const inb=(lon,lat,a,b,c,d)=>{[lon,lat]=wob(lon,lat);return lon>=a&&lon<=b&&lat>=c&&lat<=d}; // lon min,max, lat min,max
const DESERT=[[-17,35,15,31],[36,58,16,30],[53,64,28,40],[69,75,24,29],[80,91,36,42],[94,112,38,46],[118,142,-33,-19],[12,24,-29,-17],[-117,-103,24,34],[42,51,5,12],[-71,-68,-27,-18],[8,25,-24,-18]];
const JUNGLE=[[-75,-52,-12,4],[9,30,-5,5],[98,142,-10,8],[95,108,10,24],[-85,-76,5,10],[-92,-84,14,19],[-52,-44,-4,3]];
const TUND=(lon,lat)=>lat>=66||(lat>=63&&lon>60&&lon<180)||(lat>=61&&lon>-100&&lon<-60&&lat>=60);
const BOREAL=(lon,lat)=>(lat>=52&&lat<66&&((lon>-140&&lon<-55)||(lon>5&&lon<180)));
const out=new Uint8Array(W*H);const cnt=[0,0,0,0,0];
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const lon=x*.5-180+.25,lat=84-y*.5-.25;
  let mn=1e9,mx=-1e9,sum=0,n=0;for(let i=0;i<3;i++)for(let j=0;j<3;j++){const e=sample(lon-.25+i*.25,lat-.25+j*.25);if(e<mn)mn=e;if(e>mx)mx=e;sum+=e;n++}
  const mean=sum/n,rug=mx-mn;let t=0; // 0 planície 1 floresta 2 montanha 3 deserto 4 tundra
  if(mean>1800||(mean>500&&rug>800)||(mean>900&&rug>500)||(mean>1400&&rug>300))t=2;
  else if(TUND(lon,lat))t=4;
  else if(DESERT.some(d=>inb(lon,lat,...d)))t=3;
  else if(JUNGLE.some(d=>inb(lon,lat,...d))||BOREAL(lon,lat))t=1;
  out[y*W+x]=t;cnt[t]++}
console.log('células por terreno (planície, floresta, montanha, deserto, tundra):',cnt.join(' '));
// RLE + base64
const rle=[];for(let i=0;i<out.length;){let v=out[i],c=1;while(i+c<out.length&&out[i+c]===v&&c<255)c++;rle.push(c,v);i+=c}
const b64=Buffer.from(rle).toString('base64');
fs.writeFileSync(new URL('../public/terrain.js',import.meta.url),`// Gerado por scripts/bake-terrain.mjs (elevação real: tiles terrarium/Mapzen). Não editar à mão.\n// 0 planície, 1 floresta, 2 montanha, 3 deserto, 4 tundra. Grade ${W}x${H}, RLE em base64.\nconst B64='${b64}';\nlet G=null;\nexport function terrainGrid(){if(G)return G;const bin=typeof atob==='function'?Uint8Array.from(atob(B64),c=>c.charCodeAt(0)):Uint8Array.from(Buffer.from(B64,'base64'));\n  G=new Uint8Array(${W*H});let p=0;for(let i=0;i<bin.length;i+=2){G.fill(bin[i+1],p,p+bin[i]);p+=bin[i]}return G}\n`);
console.log('terrain.js:',b64.length,'bytes base64');
const di=process.argv.indexOf('--debug');if(di>0){const col=[[200,200,150],[30,110,50],[120,90,70],[230,190,90],[210,230,240]];const buf=Buffer.alloc(W*H*3);for(let i=0;i<W*H;i++){buf.set(col[out[i]],i*3)}
  fs.writeFileSync(process.argv[di+1],Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`),buf]))}
