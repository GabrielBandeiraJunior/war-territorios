// Teste de interface no navegador real (Edge/Chrome sem janela): sobe o servidor local, cria uma sala e confere os controles do PC.
//   node scripts/ui.mjs            (precisa do Edge ou Chrome instalado; prints em scripts/ui-out/)
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright-core');
const PORT=8791,OUT=new URL('./ui-out/',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1');
fs.mkdirSync(OUT,{recursive:true});
let ok=0,bad=0;const t=(n,c,x='')=>{if(c){ok++;console.log('  ✔',n,x)}else{bad++;console.log('  ✘ FALHOU:',n,x)}};
const here=new URL('../local/',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1').replace(/\/$/,''),bundle=OUT+'servidor.cjs';
const {build}=createRequire(here+'/package.json')('esbuild');
await build({entryPoints:[here+'/server.mjs'],bundle:true,platform:'node',format:'cjs',target:'node22',outfile:bundle,logLevel:'error',alias:{'cloudflare:workers':here+'/shim.mjs'},external:['bufferutil','utf-8-validate'],define:{'import.meta.dirname':JSON.stringify(here),'import.meta.url':JSON.stringify('file:///'+here.replace(/\\/g,'/')+'/server.mjs')}});
const srv=spawn(process.execPath,[bundle,'--port='+PORT],{stdio:'ignore',cwd:here});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let browser;
try{
  for(let i=0;i<40;i++){try{const r=await fetch('http://127.0.0.1:'+PORT+'/');if(r.ok)break}catch{}await sleep(250)}
  let launch=null;for(const o of[{channel:'msedge'},{channel:'chrome'}]){try{browser=await chromium.launch({headless:true,...o});launch=o.channel;break}catch{}}
  if(!browser)throw new Error('nenhum Edge/Chrome encontrado');console.log('navegador:',launch);
  const ctx=await browser.newContext({viewport:{width:1400,height:860},hasTouch:false});
  const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e.message||e).slice(0,160)));
  await pg.goto('http://127.0.0.1:'+PORT+'/');await pg.waitForSelector('#create',{timeout:15000});
  await pg.fill('#pname','Teste');await pg.click('#create');
  await pg.waitForFunction(()=>window.__dbg&&['lobby','select','room'].includes(window.__dbg.phase),null,{timeout:20000}).catch(()=>{});
  await pg.evaluate(()=>{const d=window.__dbg;d.send({t:'start'})});await sleep(800);
  await pg.evaluate(()=>{window.__dbg.send({t:'skip'})});
  await pg.waitForFunction(()=>window.__dbg.phase==='play'&&window.__dbg.humanNat>0,null,{timeout:30000});
  await sleep(3000); // a câmera inicial termina de se acomodar
  console.log('\n== Partida iniciada no navegador ==');
  t('sem erros de JavaScript ao entrar',errs.length===0,errs.join(' | '));
  // escolhe um setor nosso com vizinho inimigo e centra a câmera nele
  const info=await pg.evaluate(()=>{const d=window.__dbg,R=d.regions,me=d.humanNat;let best=null;
    for(const a of R){if(a.nat!==me||a.armies<8)continue;const e=a.adj.map(i=>R[i]).filter(x=>x.nat!==me&&x.nat);if(e.length){best={a:a.id,b:e[0].id};break}}
    if(!best)for(const a of R){if(a.nat!==me)continue;const e=a.adj.map(i=>R[i]).filter(x=>x.nat!==me&&x.nat);if(e.length){best={a:a.id,b:e[0].id};break}}
    return best&&{...best,me}});
  t('há um setor nosso com vizinho inimigo',!!info);if(!info)throw new Error('sem cenário');
  const place=async(id)=>pg.evaluate(id=>{const d=window.__dbg,r=d.regions[id],c=d.cam,k=9;c.k=k;c.x=innerWidth/2-r.cx*k;c.y=innerHeight/2-r.cy*k;return true},id);
  const mid=async(a,b,k)=>{await pg.evaluate(([a,b,k])=>{const d=window.__dbg,A=d.regions[a],B=d.regions[b],c=d.cam,dx=B.cx-A.cx;c.k=k;c.x=innerWidth/2-(A.cx+dx/2)*k;c.y=innerHeight/2-(A.cy+(B.cy-A.cy)/2)*k},[a,b,k]);await sleep(500)};
  await mid(info.a,info.b,9);
  const pos=async(id)=>pg.evaluate(id=>{const d=window.__dbg,r=d.regions[id],c=d.cam,rc=document.querySelector('canvas').getBoundingClientRect();return{x:rc.left+r.cx*c.k+c.x,y:rc.top+r.cy*c.k+c.y}},id);
  const arm=async(id)=>pg.evaluate(id=>window.__dbg.regions[id].armies,id);
  const own=async(id)=>pg.evaluate(id=>window.__dbg.regions[id].nat,id);
  let pa=await pos(info.a),pb=await pos(info.b);
  // topo: o setor destino precisa estar visível; se cair fora da tela, aproxima da metade
  console.log('\n== Mover tropas no PC ==');
  // 1) clique em A e clique em B NÃO envia
  await pg.mouse.click(pa.x,pa.y);await sleep(200);const a0=await arm(info.a);await pg.mouse.click(pb.x,pb.y);await sleep(900);
  const a1=await arm(info.a);const mk=await pg.evaluate(()=>window.__dbg.marches.filter(m=>m.nat===window.__dbg.humanNat).length);
  t('clicar num setor e depois em outro NÃO envia tropas',a1>=a0-.5&&mk===0,`tropas ${a0.toFixed(1)} -> ${a1.toFixed(1)}, marchas ${mk}`);
  // 2) arrastar de A até B envia
  await mid(info.a,info.b,9);pa=await pos(info.a);pb=await pos(info.b);
  await pg.mouse.move(pa.x,pa.y);await pg.mouse.down();await pg.mouse.move((pa.x+pb.x)/2,(pa.y+pb.y)/2,{steps:6});await pg.mouse.move(pb.x,pb.y,{steps:6});
  await pg.screenshot({path:OUT+'arrastando.png'});await pg.mouse.up();await sleep(900);
  const a2=await arm(info.a);t('arrastar de um setor seu até o vizinho ENVIA as tropas',a2<a1*.8,`tropas ${a1.toFixed(1)} -> ${a2.toFixed(1)}`);
  await pg.screenshot({path:OUT+'depois-do-arrasto.png'});
  // 3) Alt+arrastar: frente (todos os setores nossos que fazem fronteira com o alvo)
  const fr=await pg.evaluate(()=>{const d=window.__dbg,R=d.regions,me=d.humanNat;for(const b of R){if(b.nat===me||!b.nat)continue;const own=R.filter(x=>x.nat===me&&x.adj.includes(b.id)&&x.armies>=4);if(own.length>=2)return{b:b.id,own:own.map(x=>x.id)}}return null});
  if(fr){await pg.evaluate(id=>{const d=window.__dbg,r=d.regions[id],c=d.cam,k=5;c.k=k;c.x=innerWidth/2-r.cx*k;c.y=innerHeight/2-r.cy*k},fr.b);await sleep(600);
    await mid(fr.own[0],fr.b,6);const pt=await pos(fr.b),p0=await pos(fr.own[0]);const before=await Promise.all(fr.own.map(arm));
    await pg.keyboard.down('Alt');await pg.mouse.move(p0.x,p0.y);await pg.mouse.down();await pg.mouse.move((p0.x+pt.x)/2,(p0.y+pt.y)/2,{steps:6});await pg.mouse.move(pt.x,pt.y,{steps:6});
    await pg.screenshot({path:OUT+'frente.png'});await pg.mouse.up();await pg.keyboard.up('Alt');await sleep(900);
    const after=await Promise.all(fr.own.map(arm));const sent=fr.own.filter((_,i)=>after[i]<before[i]*.8).length;
    t('Alt+arrastar envia de TODOS os setores da fronteira ('+fr.own.length+' elegíveis)',sent===fr.own.length,`antes [${before.map(x=>x.toFixed(0))}] depois [${after.map(x=>x.toFixed(0))}]`)}
  else console.log('  (sem alvo com 2+ setores nossos na fronteira nesta partida: frente não testada)');
  // 4) alcance das construções
  await pg.evaluate(()=>{const d=window.__dbg,me=d.humanNat,r=d.regions.find(x=>x.nat===me);r.aa=true;r.radar=true;d.selReg=r;const c=d.cam,k=3;c.k=k;c.x=innerWidth/2-r.cx*k;c.y=innerHeight/2-r.cy*k});await sleep(700);
  await pg.screenshot({path:OUT+'alcances.png'});console.log('  📷 alcances.png (antiaéreo + radar do mesmo setor com círculos e rótulos)');
  // 5) fumaça: explosão no mapa não esconde as fronteiras (só confere que desenha sem erro)
  await pg.evaluate(()=>{const d=window.__dbg,r=d.regions.find(x=>x.nat!==d.humanNat&&x.nat);d.boom(r,true);const c=d.cam,k=9;c.k=k;c.x=innerWidth/2-r.cx*k;c.y=innerHeight/2-r.cy*k});await sleep(1800);
  await pg.screenshot({path:OUT+'fumaca.png'});t('explosão desenhada sem erros de JavaScript',errs.length===0,errs.join(' | '));
  console.log('  📷 fumaca.png');
}catch(e){bad++;console.log('  ✘ ERRO:',e.message)}
finally{try{await browser?.close()}catch{}srv.kill()}
console.log(`\n${bad?'✘ '+bad+' falha(s), ':''}${ok} ok  (prints em ${OUT})`);process.exit(bad?1:0);
