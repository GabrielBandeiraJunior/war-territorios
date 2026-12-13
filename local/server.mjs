import './shim.mjs';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {exec,spawn} from 'node:child_process';
import crypto from 'node:crypto';
import {pipeline} from 'node:stream/promises';
import {Readable} from 'node:stream';
import {createRequire} from 'node:module';
import {WebSocketServer} from 'ws';
import worker,{Room,Lobby} from '../src/index.js';

const require=createRequire(import.meta.url);
let sea=null;try{const s=require('node:sea');if(s.isSea())sea=s}catch{}
const argPort=process.argv.find(a=>a.startsWith('--port='));
const PORT=+(argPort?argPort.slice(7):process.env.PORT)||8787;
const HOME=(()=>{const d=sea?path.dirname(process.execPath):process.cwd();try{fs.accessSync(d,fs.constants.W_OK);return d}catch{const h=path.join(process.env.LOCALAPPDATA||os.homedir(),"WAR");fs.mkdirSync(h,{recursive:true});return h}})();
const VERSION=typeof __WAR_VERSION__!=='undefined'?__WAR_VERSION__:'dev';
const REPO='GabrielBandeiraJunior/war-territorios';
const PUB=path.resolve(import.meta.dirname||'.','../public');

/* ---- "Durable Objects" em memória + ranking salvo em arquivo ---- */
const rankFile=path.join(HOME,'ranking.json');
const storage={async get(k){try{return JSON.parse(fs.readFileSync(rankFile,'utf8'))[k]}catch{return undefined}},
  async put(k,v){let o={};try{o=JSON.parse(fs.readFileSync(rankFile,'utf8'))}catch{}o[k]=v;fs.writeFileSync(rankFile,JSON.stringify(o))}};
const env={};
const memStorage=()=>{const m=new Map();return{async get(k){return m.get(k)},async put(k,v){m.set(k,v)},async delete(k){m.delete(k)}}};
function ns(Cls,disk){const inst=new Map();
  const get=name=>{let o=inst.get(name);if(!o){o=new Cls({storage:disk?storage:memStorage(),waitUntil:p=>{Promise.resolve(p).catch(()=>{})},blockConcurrencyWhile:fn=>Promise.resolve().then(fn)},env);inst.set(name,o)}return o};
  if(!disk)setInterval(()=>{const now=Date.now();for(const[k,o]of inst){const idle=o.idleSince=o.connected&&o.connected()===0?(o.idleSince||now):0;if(idle&&now-idle>(o.players&&o.players.size?30*60000:2*60000)){try{o.stopTimer&&o.stopTimer();o.reportLobby&&o.reportLobby(true)}catch{}inst.delete(k)}}},30000).unref();
  return{idFromName:n=>n,count:()=>inst.size,get:id=>({fetch:(u,init)=>get(id).fetch(u instanceof Request?u:new Request(u,init))})}}
env.ROOM=ns(Room);env.LOBBY=ns(Lobby,true);

/* ---- endereços para os amigos ---- */
function addrs(){const out=[];
  for(const[name,list]of Object.entries(os.networkInterfaces()))for(const a of list||[]){
    if(a.family!=='IPv4'||a.internal)continue;
    const radmin=/radmin/i.test(name)||a.address.startsWith('26.');
    out.push({name,ip:a.address,kind:radmin?'radmin':'lan'})}
  return out.sort((a,b)=>(a.kind==='radmin'?0:1)-(b.kind==='radmin'?0:1))}

/* ---- atualização automática (GitHub Releases) ---- */
if(sea){try{fs.rmSync(process.execPath+'.old',{force:true})}catch{}} // sobra da atualização anterior
const cmpV=(a,b)=>{const x=String(a).split('.').map(Number),y=String(b).split('.').map(Number);for(let i=0;i<3;i++){const d=(x[i]||0)-(y[i]||0);if(d)return d}return 0};
let upd={at:0,data:null,asset:null},updating=false;
async function checkUpdate(force){
  if(!force&&upd.data&&Date.now()-upd.at<120000)return upd.data;
  try{const r=await fetch(process.env.WAR_UPDATE_FEED||('https://api.github.com/repos/'+REPO+'/releases/latest'),{headers:{'user-agent':'WAR-Servidor','accept':'application/vnd.github+json'},signal:AbortSignal.timeout(8000)});
    if(!r.ok)throw new Error('http '+r.status);const j=await r.json(),ver=String(j.tag_name||'').replace(/^v/,''),as=(j.assets||[]).find(a=>a.name==='WAR-Servidor.exe');
    upd={at:Date.now(),asset:as||null,data:{err:'',cur:VERSION,latest:ver,newer:VERSION!=='dev'&&/^\d+\.\d+\.\d+$/.test(ver)&&cmpV(ver,VERSION)>0,canApply:!!sea&&!!as,page:j.html_url||('https://github.com/'+REPO+'/releases/latest')}}}
  catch(e){const err=String(e&&e.message||e).slice(0,120);if(!upd.data)upd={at:Date.now()-90000,asset:null,data:{cur:VERSION,latest:VERSION,newer:false,canApply:false,err,page:'https://github.com/'+REPO+'/releases/latest'}};else{upd.at=Date.now()-90000;upd.data.err=err}}
  return upd.data}
// baixa o novo .exe, troca o arquivo em execução (renomeia o antigo) e reinicia sozinho
async function applyUpdate(){
  if(updating)return{ok:true};const d=await checkUpdate(true);
  if(!d.newer||!d.canApply||!upd.asset)return{ok:false,error:'sem atualização disponível'};
  const a=upd.asset,url=a.browser_download_url;if(!process.env.WAR_UPDATE_FEED&&!String(url).startsWith('https://github.com/'+REPO+'/releases/download/'))return{ok:false,error:'origem inválida'};
  updating=true;const exe=process.execPath,nw=exe+'.new',old=exe+'.old';
  try{const r=await fetch(url,{redirect:'follow',headers:{'user-agent':'WAR-Servidor'}});if(!r.ok||!r.body)throw new Error('download falhou ('+r.status+')');
    await pipeline(Readable.fromWeb(r.body),fs.createWriteStream(nw));
    const st=fs.statSync(nw);if(a.size&&st.size!==a.size)throw new Error('arquivo incompleto');
    if(/^sha256:/.test(a.digest||'')){const h=crypto.createHash('sha256').update(fs.readFileSync(nw)).digest('hex');if(h!==a.digest.slice(7))throw new Error('verificação falhou')}
    fs.rmSync(old,{force:true});fs.renameSync(exe,old);
    try{fs.renameSync(nw,exe)}catch(e){fs.renameSync(old,exe);throw e}
    const args=process.argv.filter(x=>x.startsWith('--')&&x!=='--no-open'&&x!=='--retry');
    spawn(exe,[...args,'--no-open','--retry'],{detached:true,stdio:'ignore',cwd:path.dirname(exe)}).unref();
    setTimeout(()=>process.exit(0),500);return{ok:true}}
  catch(e){updating=false;try{fs.rmSync(nw,{force:true})}catch{}return{ok:false,error:String(e.message||e)}}}
const csrfOk=req=>req.headers['x-war']==='1'&&(req.headers['sec-fetch-site']||'same-origin')!=='cross-site'; // anti-CSRF: um site qualquer aberto no navegador não pode mandar POST para o servidor local
const isLoop=req=>{const a=req.socket.remoteAddress||'';return/^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(a)&&/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host||'')};

/* ---- arquivos estáticos ---- */
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.ico':'image/x-icon','.webmanifest':'application/manifest+json','.woff2':'font/woff2'};
function asset(name){
  try{if(sea)return Buffer.from(sea.getRawAsset?sea.getRawAsset(name):sea.getAsset(name))}catch{}
  try{return fs.readFileSync(path.join(PUB,name))}catch{return null}}
/* ---- modo ao vivo (--live): recarrega o navegador sozinho quando algo em public/ muda ---- */
const LIVE=process.argv.includes('--live');const liveClients=new Set();
if(LIVE){let t;try{fs.watch(PUB,{recursive:true},()=>{clearTimeout(t);t=setTimeout(()=>{for(const r of liveClients)r.write('data: reload\n\n')},150)})}catch(e){console.error('fs.watch falhou',e)}
  setInterval(()=>{for(const r of liveClients)r.write(': ping\n\n')},20000)}
const LIVE_JS='<script>new EventSource("/__live").onmessage=()=>location.reload()</script>';
function serveStatic(req,res){
  let p=new URL(req.url,'http://x').pathname;if(p==='/')p='/index.html';
  const name=p.slice(1);if(!/^[\w.-]+\.(html|js|png|ico|webmanifest|woff2)$/.test(name))return false;
  let b=asset(name);if(!b)return false;if(LIVE&&name==='index.html')b=Buffer.from(b.toString().replace('</body>',LIVE_JS+'</body>'));
  res.writeHead(200,{'content-type':TYPES[path.extname(name)]||'application/octet-stream','cache-control':'no-cache','x-content-type-options':'nosniff'});res.end(b);return true}

async function toNode(r,res){res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))}

const server=http.createServer(async(req,res)=>{
  try{
    const u=new URL(req.url,'http://x');
    if(u.pathname==='/api/serverinfo'){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});
      res.end(JSON.stringify({local:true,port:PORT,addrs:addrs(),version:VERSION}));return}
    if(u.pathname==='/api/quit'&&req.method==='POST'){if(!isLoop(req)||!csrfOk(req)){res.writeHead(403);res.end('{}');return}res.writeHead(200,{'content-type':'application/json'});res.end('{"ok":true}');setTimeout(()=>process.exit(0),200);return}
    if(u.pathname==='/api/update/check'){const d=await checkUpdate(u.searchParams.get('force')==='1'&&isLoop(req));res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({...d,updating}));return}
    if(u.pathname==='/api/update/apply'&&req.method==='POST'){const ok=isLoop(req)&&csrfOk(req)?await applyUpdate():{ok:false,error:'só o anfitrião pode atualizar'};res.writeHead(ok.ok?200:403,{'content-type':'application/json'});res.end(JSON.stringify(ok));return}
    if(LIVE&&u.pathname==='/__live'){res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-store',connection:'keep-alive'});res.write('retry: 1000\n\n');liveClients.add(res);req.on('close',()=>liveClients.delete(res));return}
    if(req.method==='GET'&&serveStatic(req,res))return;
    const chunks=[];let sz=0;for await(const c of req){sz+=c.length;if(sz>65536){res.writeHead(413);res.end('{}');return}chunks.push(c)}
    const body=chunks.length?Buffer.concat(chunks):undefined;
    const r=new Request('http://localhost'+req.url,{method:req.method,headers:req.headers,body:req.method==='GET'||req.method==='HEAD'?undefined:body});
    await toNode(await worker.fetch(r,env),res);
  }catch(e){console.error(e);try{res.writeHead(500);res.end('erro')}catch{}}
});

const wss=new WebSocketServer({noServer:true});
server.on('upgrade',async(req,socket,head)=>{
  try{
    const r=new Request('http://localhost'+req.url,{headers:{...req.headers,upgrade:'websocket'}});
    const resp=await worker.fetch(r,env);
    if(resp.status!==101){const t=await resp.text();
      socket.write(`HTTP/1.1 ${resp.status} X\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: ${Buffer.byteLength(t)}\r\nConnection: close\r\n\r\n${t}`);socket.destroy();return}
    wss.handleUpgrade(req,socket,head,ws=>resp.webSocket._srv.attach(ws));
  }catch(e){console.error(e);try{socket.destroy()}catch{}}
});
server.on('error',e=>{
  if(e.code==='EADDRINUSE'&&process.argv.includes('--retry')&&(globalThis.__retry=(globalThis.__retry||0)+1)<40){setTimeout(()=>server.listen(PORT,'0.0.0.0'),500);return}
  if(e.code==='EADDRINUSE'&&!process.argv.includes('--no-open')){fetch('http://localhost:'+PORT+'/api/serverinfo').then(r=>r.json()).then(j=>{if(j&&j.local){openApp();setTimeout(()=>process.exit(0),800)}else throw 0}).catch(()=>console.error('A porta '+PORT+' já está em uso.'));return}
  if(e.code==='EADDRINUSE')console.error(`\n  A porta ${PORT} já está em uso. Feche o outro servidor ou rode com:  WAR-Servidor.exe --port=8800\n`);
  else console.error(e);
  setTimeout(()=>process.exit(1),8000)});

// abre numa janela de aplicativo (sem barra de abas); se não der, no navegador padrão
function openApp(){const url='http://localhost:'+PORT;exec(`start "" msedge --app="${url}" --window-size=1360,820`,e=>{if(e)exec(`start "" "${url}"`)})}
server.listen(PORT,'0.0.0.0',()=>{
  const a=addrs(),rad=a.filter(x=>x.kind==='radmin'),lan=a.filter(x=>x.kind!=='radmin');
  console.log('\n  ============  WAR — SERVIDOR LOCAL  ============\n');
  console.log('  Você (anfitrião) abre:     http://localhost:'+PORT);
  if(rad.length)for(const x of rad)console.log(`\n  AMIGOS PELO RADMIN VPN:    IP ${x.ip}   Porta ${PORT}\n                             link: http://${x.ip}:${PORT}`);
  else console.log('\n  (Radmin VPN não detectado: abra o Radmin, entre na rede e reinicie este programa)');
  for(const x of lan)console.log(`  Mesma rede (Wi-Fi/cabo):   http://${x.ip}:${PORT}`);
  console.log('\n  Se o Windows perguntar sobre o Firewall, clique em PERMITIR (redes privadas e públicas).');
  console.log('  Para encerrar, feche esta janela. As partidas acabam quando o servidor fecha.\n');
  if(!process.argv.includes('--no-open'))openApp();
});
