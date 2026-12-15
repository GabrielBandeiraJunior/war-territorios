import './shim.mjs';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {exec,spawn} from 'node:child_process';
import crypto from 'node:crypto';
import {pipeline} from 'node:stream/promises';
import {Readable} from 'node:stream';
import net from 'node:net';
import dgram from 'node:dgram';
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
  return{del:id=>{const o=inst.get(id);if(!o||!o.cfg)return false;try{o.shutdown&&o.shutdown()}catch{}inst.delete(id);return true},idFromName:n=>n,count:()=>inst.size,has:id=>inst.has(id),ids:()=>[...inst.keys()],get:id=>({fetch:(u,init)=>get(id).fetch(u instanceof Request?u:new Request(u,init))})}}
env.ROOM=ns(Room);env.LOBBY=ns(Lobby,true);env.VERSION=VERSION;env.DEVICE=String(os.hostname()||'PC').replace(/[^\w .-]/g,'').slice(0,24)||'PC'; // nome do dispositivo que hospeda (aparece na lista de salas)

/* ---- endereços para os amigos ---- */
function addrs(){const out=[];
  for(const[name,list]of Object.entries(os.networkInterfaces()))for(const a of list||[]){
    if(a.family!=='IPv4'||a.internal)continue;
    const radmin=/radmin/i.test(name)||a.address.startsWith('26.');
    out.push({name,ip:a.address,kind:radmin?'radmin':'lan'})}
  return out.sort((a,b)=>(a.kind==='radmin'?0:1)-(b.kind==='radmin'?0:1))}

/* ---- descoberta de outros servidores na mesma rede / Radmin (UDP broadcast) ---- */
const LAN_PORT=41234,peers=new Map(),myIps=new Set(),MYID=crypto.randomBytes(6).toString('hex'); // MYID: o mesmo servidor chega por várias interfaces (Radmin/Wi-Fi/cabo): conta uma vez só
function lanStart(){try{
  const sock=dgram.createSocket({type:'udp4',reuseAddr:true});
  sock.on('error',()=>{});
  sock.on('message',(buf,ri)=>{try{const m=JSON.parse(buf.toString());if(!m||m.w!=='war'||!(m.p>0&&m.p<65536))return;
    if(m.i===MYID||(myIps.has(ri.address)&&m.p===PORT))return;const k=String(m.i||ri.address).slice(0,16)+':'+m.p,o=peers.get(k);peers.set(k,{ip:o&&Date.now()-o.t<12000?o.ip:ri.address,port:m.p,name:String(m.n||'').slice(0,24),t:Date.now()})}catch{}});
  sock.bind(LAN_PORT,'0.0.0.0',()=>{try{sock.setBroadcast(true)}catch{}
    const beat=()=>{myIps.clear();const dst=new Set(['255.255.255.255']);
      for(const list of Object.values(os.networkInterfaces()))for(const a of list||[]){if(a.family!=='IPv4'||a.internal)continue;myIps.add(a.address);
        const ip=a.address.split('.').map(Number),mk=a.netmask.split('.').map(Number);dst.add(ip.map((b,i)=>(b&mk[i])|(~mk[i]&255)).join('.'))}
      const msg=Buffer.from(JSON.stringify({w:'war',p:PORT,n:env.DEVICE,i:MYID}));
      for(const d of dst)try{sock.send(msg,LAN_PORT,d,()=>{})}catch{}
      for(const[k,v]of peers)if(Date.now()-v.t>12000)peers.delete(k)};
    beat();setInterval(beat,4000).unref()});
}catch{}}
let peerCache={t:0,l:[]};
async function peerRooms(){
  if(Date.now()-peerCache.t<2000)return peerCache.l;
  const out=[];
  await Promise.all([...peers.values()].map(async p=>{try{
    const r=await fetch('http://'+p.ip+':'+p.port+'/api/rooms?own=1',{signal:AbortSignal.timeout(1500)});if(!r.ok)return;
    const l=await r.json();if(!Array.isArray(l))return;
    for(const x of l.slice(0,20))if(x&&/^[a-z0-9]{3,12}$/.test(x.id))out.push({id:x.id,name:String(x.name||'').slice(0,24),players:x.players|0,max:x.max|0,phase:String(x.phase||'').slice(0,8),bots:!!x.bots,goal:x.goal|0,fog:!!x.fog,diff:String(x.diff||'').slice(0,5),botsOnly:!!x.botsOnly,host:String(x.host||p.name||p.ip).slice(0,24),ver:String(x.ver||'').slice(0,12),sc:String(x.sc||'').slice(0,8),url:'http://'+p.ip+':'+p.port,t:0})
  }catch{}}));
  peerCache={t:Date.now(),l:out};return out}

/* ---- atualização automática (GitHub Releases) ---- */
if(sea){try{const d=path.dirname(process.execPath),b=path.basename(process.execPath);for(const f of fs.readdirSync(d))if(f.startsWith(b+'.old')||f.startsWith(b+'.bad')){try{fs.rmSync(path.join(d,f),{force:true})}catch{}}}catch{}} // sobras de atualizações anteriores (as ainda em uso ficam para a próxima)
const cmpV=(a,b)=>{const x=String(a).split('.').map(Number),y=String(b).split('.').map(Number);for(let i=0;i<3;i++){const d=(x[i]||0)-(y[i]||0);if(d)return d}return 0};
let upd={at:0,data:null,asset:null},updating=false;
async function checkUpdate(force){
  if(!force&&upd.data&&Date.now()-upd.at<45000)return upd.data;
  try{const r=await fetch(process.env.WAR_UPDATE_FEED||('https://api.github.com/repos/'+REPO+'/releases/latest'),{headers:{'user-agent':'WAR-Servidor','accept':'application/vnd.github+json'},signal:AbortSignal.timeout(8000)});
    if(!r.ok)throw new Error('http '+r.status);const j=await r.json(),ver=String(j.tag_name||'').replace(/^v/,''),as=(j.assets||[]).find(a=>a.name==='WAR-Servidor.exe');
    upd={at:Date.now(),asset:as||null,data:{err:'',cur:VERSION,latest:ver,newer:VERSION!=='dev'&&/^\d+\.\d+\.\d+$/.test(ver)&&cmpV(ver,VERSION)>0,canApply:!!sea&&!!as,page:j.html_url||('https://github.com/'+REPO+'/releases/latest')}}}
  catch(e){
    if(!process.env.WAR_UPDATE_FEED){ // a API do GitHub limita 60 consultas/hora por IP: se estourou, descobre a última versão pelo redirecionamento da página (sem limite)
      try{const r=await fetch('https://github.com/'+REPO+'/releases/latest',{redirect:'manual',headers:{'user-agent':'WAR-Servidor'},signal:AbortSignal.timeout(8000)});
        const ver=String((r.headers.get('location')||'').split('/tag/')[1]||'').replace(/^v/,'');
        if(/^\d+\.\d+\.\d+$/.test(ver)){const as={name:'WAR-Servidor.exe',browser_download_url:'https://github.com/'+REPO+'/releases/download/v'+ver+'/WAR-Servidor.exe'};
          upd={at:Date.now(),asset:as,data:{err:'',cur:VERSION,latest:ver,newer:VERSION!=='dev'&&cmpV(ver,VERSION)>0,canApply:!!sea,page:'https://github.com/'+REPO+'/releases/tag/v'+ver}};return upd.data}}catch{}}
    const err=String(e&&e.message||e).slice(0,120);if(!upd.data)upd={at:Date.now()-90000,asset:null,data:{cur:VERSION,latest:VERSION,newer:false,canApply:false,err,page:'https://github.com/'+REPO+'/releases/latest'}};else{upd.at=Date.now()-90000;upd.data.err=err}}
  return upd.data}
/* ---- atualização SEM derrubar o servidor ----
   A versão antiga continua viva só para as salas que já existem (mesmas regras, mesmos jogadores conectados, sem queda).
   A versão nova assume a porta, serve o site (visual novo) e encaminha para a antiga tudo o que for de sala antiga.
   Salas criadas depois da atualização nascem na versão nova. Quando a última sala antiga acaba, a antiga se encerra sozinha. */
const argTake=process.argv.find(a=>a.startsWith('--takeover='));
let legacy=argTake?{port:+argTake.slice(11),ids:new Set()}:null;let retired=false,pipes=0;
const lget=(p,path)=>fetch('http://127.0.0.1:'+p+path,{headers:{'x-war-internal':'1'},signal:AbortSignal.timeout(4000)});
async function legacyRefresh(){if(!legacy)return;try{const r=await lget(legacy.port,'/__war/rooms');if(!r.ok)throw 0;legacy.ids=new Set(await r.json());legacy.fail=0}catch{if((legacy.fail=(legacy.fail||0)+1)>=3)legacy=null}}
const legacyOwns=id=>!!legacy&&legacy.ids.has(id)&&!env.ROOM.has(id);
const myRooms=()=>[...env.ROOM.ids(),...(legacy?[...legacy.ids]:[])];
async function proxyHttp(req,res,body){const r=await fetch('http://127.0.0.1:'+legacy.port+req.url,{method:req.method,headers:{'x-war-internal':'1'},body,signal:AbortSignal.timeout(10000)});
  const h=Object.fromEntries(r.headers);delete h['content-encoding'];delete h['content-length'];res.writeHead(r.status,h);res.end(Buffer.from(await r.arrayBuffer()))}
function proxyWs(req,socket,head){pipes++;let done=false;const fin=()=>{if(!done){done=true;pipes--}try{socket.destroy()}catch{}try{up.destroy()}catch{}};
  const up=net.connect(legacy.port,'127.0.0.1',()=>{up.write(req.method+' '+req.url+' HTTP/1.1\r\n'+Object.entries(req.headers).map(([k,v])=>k+': '+v).join('\r\n')+'\r\n\r\n');if(head&&head.length)up.write(head);socket.pipe(up);up.pipe(socket)});
  up.on('error',fin);socket.on('error',fin);up.on('close',fin);socket.on('close',fin)}
// versão antiga aposentada: encerra quando não resta sala, jogador nem sala ainda mais antiga atrás dela
setInterval(async()=>{await legacyRefresh();if(retired&&!env.ROOM.count()&&!pipes&&!(legacy&&legacy.ids.size)&&!wss.clients.size)process.exit(0)},10000).unref();
if(legacy)legacyRefresh();
const relaunch=args=>sea?[process.execPath,args]:[process.execPath,[process.argv[1],...args]];
async function retire(){ // esta instância deixa a porta pública e fica só com as salas que já existem (numa porta interna, só deste PC)
  const inner=http.createServer(handler);inner.on('upgrade',onUpgrade);
  await new Promise((ok,no)=>{inner.once('error',no);inner.listen(0,'127.0.0.1',ok)});const ip=inner.address().port;
  server.close();retired=true;server.closeIdleConnections();return{ip,inner}}
async function handoff(){ // põe esta instância em modo "só salas antigas" e sobe a nova no lugar
  const{ip,inner}=await retire();
  const args=process.argv.slice(2).filter(x=>x.startsWith('--')&&!['--no-open','--retry'].includes(x)&&!x.startsWith('--takeover=')),[cmd,a]=relaunch([...args,'--no-open','--retry','--takeover='+ip]);
  const ch=spawn(cmd,a,{detached:true,stdio:'ignore',cwd:path.dirname(process.execPath)});ch.unref();let dead=false;ch.on('exit',()=>{dead=true});
  for(let i=0;i<40;i++){await new Promise(r=>setTimeout(r,500));try{const r=await fetch('http://127.0.0.1:'+PORT+'/api/serverinfo',{signal:AbortSignal.timeout(1500)});const j=await r.json();if(j&&j.pid&&j.pid!==process.pid)return{ok:true,port:ip}}catch{}if(dead)break}
  retired=false;inner.close();await new Promise(r=>server.listen(PORT,'0.0.0.0',r));return{ok:false,error:'a nova versão não iniciou'}} // rede de segurança: se a nova não subir, esta volta a atender a porta
// baixa o novo .exe, troca o arquivo em execução (renomeia o antigo) e reinicia sozinho
async function applyUpdate(){
  if(updating)return{ok:true};const d=await checkUpdate(true);
  if(!d.newer||!d.canApply||!upd.asset)return{ok:false,error:'sem atualização disponível'};
  const a=upd.asset,url=a.browser_download_url;if(!process.env.WAR_UPDATE_FEED&&!String(url).startsWith('https://github.com/'+REPO+'/releases/download/'))return{ok:false,error:'origem inválida'};
  updating=true;const exe=process.execPath,nw=exe+'.new',old=exe+'.old'+Date.now();
  try{const r=await fetch(url,{redirect:'follow',headers:{'user-agent':'WAR-Servidor'}});if(!r.ok||!r.body)throw new Error('download falhou ('+r.status+')');
    await pipeline(Readable.fromWeb(r.body),fs.createWriteStream(nw));
    const st=fs.statSync(nw);if(a.size&&st.size!==a.size)throw new Error('arquivo incompleto');
    if(/^sha256:/.test(a.digest||'')){const h=crypto.createHash('sha256').update(fs.readFileSync(nw)).digest('hex');if(h!==a.digest.slice(7))throw new Error('verificação falhou')}
    fs.renameSync(exe,old);
    try{fs.renameSync(nw,exe)}catch(e){fs.renameSync(old,exe);throw e}
    const h=await handoff();
    if(!h.ok){try{fs.rmSync(exe+'.bad',{force:true});fs.renameSync(exe,exe+'.bad');fs.renameSync(old,exe)}catch{}updating=false;return h}
    return{ok:true}}
  catch(e){updating=false;try{fs.rmSync(nw,{force:true})}catch{}return{ok:false,error:String(e.message||e)}}}
const csrfOk=req=>req.headers['x-war']==='1'&&(req.headers['sec-fetch-site']||'same-origin')!=='cross-site'; // anti-CSRF: um site qualquer aberto no navegador não pode mandar POST para o servidor local
const isLoop=req=>{const a=req.socket.remoteAddress||'';return/^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(a)&&/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host||'')};

/* ---- arquivos estáticos ---- */
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon','.webmanifest':'application/manifest+json','.woff2':'font/woff2'};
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
  const name=p.slice(1);if(!/^[\w.-]+\.(html|js|png|webp|ico|webmanifest|woff2)$/.test(name))return false;
  let b=asset(name);if(!b)return false;if(LIVE&&name==='index.html')b=Buffer.from(b.toString().replace('</body>',LIVE_JS+'</body>'));
  res.writeHead(200,{'content-type':TYPES[path.extname(name)]||'application/octet-stream','cache-control':'no-cache','x-content-type-options':'nosniff'});res.end(b);return true}

async function toNode(r,res){res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))}

const handler=async(req,res)=>{
  if(retired)res.setHeader('connection','close');
  try{
    const u=new URL(req.url,'http://x');
    if(u.pathname==='/api/serverinfo'){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});
      res.end(JSON.stringify({local:true,port:PORT,addrs:addrs(),version:VERSION,pid:process.pid,old:retired}));return}
    if(u.pathname==='/__war/rooms'&&req.headers['x-war-internal']==='1'&&isLoop(req)){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(myRooms()));return}
    if(process.env.WAR_TEST==='1'&&u.pathname==='/__war/handoff'&&isLoop(req)){const h=await handoff();res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(h));return}
    if(u.pathname==='/api/room/close'&&req.method==='POST'){const id=u.searchParams.get('id')||'';let ok=isLoop(req)&&csrfOk(req)&&/^[a-z0-9]{3,12}$/.test(id)&&env.ROOM.del(id);
      if(!ok&&isLoop(req)&&csrfOk(req)&&/^[a-z0-9]{3,12}$/.test(id)&&legacyOwns(id)){try{ok=(await fetch('http://127.0.0.1:'+legacy.port+'/api/room/close?id='+id,{method:'POST',headers:{'x-war':'1','x-war-internal':'1'},signal:AbortSignal.timeout(5000)})).ok}catch{}} // sala que ainda roda no servidor da versão anterior (após atualização)
      res.writeHead(ok?200:403,{'content-type':'application/json'});res.end(JSON.stringify({ok:!!ok}));return} // só o anfitrião (navegador neste PC) fecha salas
    if(u.pathname==='/api/quit'&&req.method==='POST'){if(!isLoop(req)||!csrfOk(req)){res.writeHead(403);res.end('{}');return}res.writeHead(200,{'content-type':'application/json'});res.end('{"ok":true}');setTimeout(toStandby,200);return}
    if(u.pathname==='/api/retire'&&req.method==='POST'){ // um servidor novo está abrindo: este sai da porta, mas as salas abertas continuam aqui até acabarem (depois ele se encerra sozinho)
      if(!isLoop(req)||!csrfOk(req)||retired){res.writeHead(retired?409:403);res.end('{}');return}
      const{ip,inner}=await retire();res.writeHead(200,{'content-type':'application/json',connection:'close'});res.end(JSON.stringify({ok:true,port:ip}));
      setTimeout(async()=>{if(!retired)return;try{const r=await fetch('http://127.0.0.1:'+PORT+'/api/serverinfo',{signal:AbortSignal.timeout(2000)}),j=await r.json();if(j&&j.pid&&j.pid!==process.pid&&!j.old)return}catch{}
        retired=false;try{inner.close()}catch{}server.listen(PORT,'0.0.0.0')},45000); // rede de segurança: se o novo não assumiu a porta, esta volta a atender
      return}
    if(u.pathname==='/api/update/check'){const d=await checkUpdate(u.searchParams.get('force')==='1'&&isLoop(req));res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({...d,updating}));return}
    if(u.pathname==='/api/update/apply'&&req.method==='POST'){const ok=isLoop(req)&&csrfOk(req)?await applyUpdate():{ok:false,error:'só o anfitrião pode atualizar'};res.writeHead(ok.ok?200:403,{'content-type':'application/json'});res.end(JSON.stringify(ok));return}
    if(LIVE&&u.pathname==='/__live'){res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-store',connection:'keep-alive'});res.write('retry: 1000\n\n');liveClients.add(res);req.on('close',()=>liveClients.delete(res));return}
    if(req.method==='GET'&&serveStatic(req,res))return;
    const chunks=[];let sz=0;for await(const c of req){sz+=c.length;if(sz>65536){res.writeHead(413);res.end('{}');return}chunks.push(c)}
    const body=chunks.length?Buffer.concat(chunks):undefined;
    const ck=u.pathname.match(/^\/api\/check\/([a-z0-9]{3,12})$/);if(ck&&legacyOwns(ck[1])){await proxyHttp(req,res);return}
    if(u.pathname==='/api/rooms'&&req.method==='GET'){const mine=await worker.fetch(new Request('http://localhost/api/rooms'),env).then(r=>r.json());let old=[];
      if(legacy&&u.searchParams.get('own')!=='1')try{old=await(await lget(legacy.port,'/api/rooms')).json()}catch{}
      const lan=u.searchParams.get('own')==='1'?[]:await peerRooms().catch(()=>[]); // ?own=1: só as salas deste PC (evita um servidor repassar o do outro)
      res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});const seen=new Set();res.end(JSON.stringify([...mine,...old,...lan].filter(r=>!seen.has(r.id)&&seen.add(r.id)).sort((a,b)=>b.players-a.players||b.t-a.t).slice(0,50)));return}
    const r=new Request('http://localhost'+req.url,{method:req.method,headers:req.headers,body:req.method==='GET'||req.method==='HEAD'?undefined:body});
    await toNode(await worker.fetch(r,env),res);
  }catch(e){console.error(e);try{res.writeHead(500);res.end('erro')}catch{}}
};
/* ---- encerrar sem sumir: ao "Encerrar servidor" as partidas acabam, mas fica um processo mínimo (--standby) na mesma porta
   mostrando a página "Servidor encerrado" com o botão "Religar servidor", que sobe o servidor de verdade de novo. ---- */
const STANDBY=process.argv.includes('--standby');
const logFile=path.join(HOME,'servidor.log');
const logTail=()=>{try{return fs.readFileSync(logFile,'utf8').trim().split('\n').slice(-4).join(' | ').slice(-400)}catch{return''}};
function spawnSelf(extra){const args=process.argv.slice(2).filter(x=>x.startsWith('--')&&!['--no-open','--retry','--standby'].includes(x)&&!x.startsWith('--takeover=')),[cmd,a]=relaunch([...args,...extra]);
  let fd='ignore';try{if(fs.existsSync(logFile)&&fs.statSync(logFile).size>200000)fs.rmSync(logFile);fd=fs.openSync(logFile,'a')}catch{} // o que o processo novo escrever (erros de início) fica em servidor.log
  const ch=spawn(cmd,a,{detached:true,stdio:['ignore',fd,fd],windowsHide:true,cwd:sea?path.dirname(process.execPath):process.cwd()});ch.unref();return ch}
function toStandby(){try{spawnSelf(['--standby','--no-open','--retry'])}catch(e){console.error(e)}
  try{server.close()}catch{}try{server.closeAllConnections()}catch{}try{for(const c of wss.clients)c.terminate()}catch{}setTimeout(()=>process.exit(0),300)}
const STANDBY_HTML='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>WAR — servidor encerrado</title><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b1118;color:#fff;font:16px system-ui;text-align:center"><div><h1 style="margin:0 0 8px">WAR</h1><p id="m" style="opacity:.8;margin:0 0 22px">Servidor encerrado. As partidas acabaram.</p><button id="b" style="padding:12px 26px;font-size:17px;font-weight:800;border:0;border-radius:999px;background:linear-gradient(180deg,#7dffb0,#2fd66f);color:#05230f;cursor:pointer">⏻ Religar servidor</button> <button id="x" style="padding:12px 18px;font-size:14px;border:1px solid #3a4a5c;border-radius:999px;background:none;color:#9db4cd;cursor:pointer">Fechar de vez</button></div><script>const $=i=>document.getElementById(i),m=$("m");$("b").onclick=async()=>{$("b").disabled=true;m.textContent="Religando o servidor…";try{await fetch("/api/start",{method:"POST",headers:{"x-war":"1"}})}catch(e){}let n=0;const t=setInterval(()=>{n++;fetch("/api/serverinfo",{cache:"no-store"}).then(r=>r.json()).then(j=>{if(j&&!j.standby){clearInterval(t);location.replace("/")}else if(j&&j.err){clearInterval(t);m.textContent="Não consegui religar: "+j.err;$("b").disabled=false}}).catch(()=>{});if(n>60){clearInterval(t);m.textContent="Não consegui religar. Abra o WAR-Servidor de novo.";$("b").disabled=false}},500)};$("x").onclick=()=>{fetch("/api/quit",{method:"POST",headers:{"x-war":"1"}}).catch(()=>{});document.body.textContent="Pode fechar esta janela."}</script>';
let startErr='',starting=false;
const standbyHandler=(req,res)=>{try{const u=new URL(req.url,'http://x'),post=req.method==='POST'&&isLoop(req)&&csrfOk(req);
  if(u.pathname==='/api/serverinfo'){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({local:true,standby:true,port:PORT,version:VERSION,pid:process.pid,err:startErr,starting}));return}
  if(u.pathname==='/api/start'&&req.method==='POST'){if(!post){res.writeHead(403);res.end('{}');return}res.writeHead(200,{'content-type':'application/json'});res.end('{"ok":true}');
    if(starting)return;starting=true;startErr='';
    (async()=>{let ch=null,dead=false;try{ch=spawnSelf(['--no-open','--retry']);ch.on('exit',()=>{dead=true});ch.on('error',e=>{dead=true;startErr=String(e.message||e)})}catch(e){dead=true;startErr=String(e.message||e)}
      try{server.close()}catch{}try{server.closeAllConnections()}catch{}
      for(let i=0;i<50&&!dead;i++){await new Promise(r=>setTimeout(r,500));try{const r=await fetch('http://127.0.0.1:'+PORT+'/api/serverinfo',{signal:AbortSignal.timeout(1500)}),j=await r.json();if(j&&!j.standby&&j.pid!==process.pid)process.exit(0)}catch{}}
      // não subiu: mostra o motivo e volta a atender esta página, para tentar de novo
      try{if(ch&&!dead)ch.kill()}catch{}startErr=(startErr||'O servidor não iniciou')+(logTail()?' — '+logTail():'');starting=false;
      server.listen(PORT,'0.0.0.0')})();return}
  if(u.pathname==='/api/quit'&&req.method==='POST'){if(!post){res.writeHead(403);res.end('{}');return}res.writeHead(200,{'content-type':'application/json'});res.end('{"ok":true}');setTimeout(()=>process.exit(0),200);return}
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});res.end(STANDBY_HTML)}catch{try{res.writeHead(500);res.end()}catch{}}};
const server=http.createServer(STANDBY?standbyHandler:handler);if(!STANDBY)lanStart();

const wss=new WebSocketServer({noServer:true});
async function onUpgrade(req,socket,head){
  try{
    const wm=new URL(req.url,'http://x').pathname.match(/^\/ws\/([a-z0-9]{3,12})$/);if(wm&&legacyOwns(wm[1])){proxyWs(req,socket,head);return}
    const r=new Request('http://localhost'+req.url,{headers:{...req.headers,upgrade:'websocket'}});
    const resp=await worker.fetch(r,env);
    if(resp.status!==101){const t=await resp.text();
      socket.write(`HTTP/1.1 ${resp.status} X\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: ${Buffer.byteLength(t)}\r\nConnection: close\r\n\r\n${t}`);socket.destroy();return}
    wss.handleUpgrade(req,socket,head,ws=>resp.webSocket._srv.attach(ws));
  }catch(e){console.error(e);try{socket.destroy()}catch{}}
}
if(!STANDBY)server.on('upgrade',onUpgrade);
async function replaceOld(){ // true = o servidor anterior saiu da porta (e, se tinha salas, elas continuam nele)
  try{const base='http://127.0.0.1:'+PORT,H={'x-war':'1'},j=await(await fetch(base+'/api/serverinfo',{signal:AbortSignal.timeout(2500)})).json();if(!j||!j.local||j.pid===process.pid)return false;
    if(j.standby){await fetch(base+'/api/quit',{method:'POST',headers:H,signal:AbortSignal.timeout(3000)});return true}
    if(j.old)return false;
    const r=await fetch(base+'/api/retire',{method:'POST',headers:H,signal:AbortSignal.timeout(8000)}),d=await r.json();if(!d||!d.ok)return false;
    legacy={port:d.port,ids:new Set()};legacyRefresh();return true}catch{return false}}
server.on('error',e=>{
  if(e.code==='EADDRINUSE'&&(process.argv.includes('--retry')||globalThis.__replacing)&&(globalThis.__retry=(globalThis.__retry||0)+1)<40){setTimeout(()=>server.listen(PORT,'0.0.0.0'),500);return}
  if(e.code==='EADDRINUSE'&&process.argv.includes('--standby')){setTimeout(()=>process.exit(1),500);return}
  if(e.code==='EADDRINUSE'&&!globalThis.__replacing){globalThis.__replacing=true; // já há um servidor do WAR nesta porta: ele passa as salas abertas para trás e este assume
    replaceOld().then(ok=>{if(ok)setTimeout(()=>server.listen(PORT,'0.0.0.0'),400);else if(!process.argv.includes('--no-open'))fetch('http://localhost:'+PORT+'/api/serverinfo').then(r=>r.json()).then(j=>{if(j&&j.local){openApp();setTimeout(()=>process.exit(0),800)}else throw 0}).catch(()=>console.error('A porta '+PORT+' já está em uso.'));else console.error('A porta '+PORT+' já está em uso.')});return}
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
