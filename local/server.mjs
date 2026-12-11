import './shim.mjs';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {exec} from 'node:child_process';
import {createRequire} from 'node:module';
import {WebSocketServer} from 'ws';
import worker,{Room,Lobby} from '../src/index.js';

const require=createRequire(import.meta.url);
let sea=null;try{const s=require('node:sea');if(s.isSea())sea=s}catch{}
const argPort=process.argv.find(a=>a.startsWith('--port='));
const PORT=+(argPort?argPort.slice(7):process.env.PORT)||8787;
const HOME=(()=>{const d=sea?path.dirname(process.execPath):process.cwd();try{fs.accessSync(d,fs.constants.W_OK);return d}catch{const h=path.join(process.env.LOCALAPPDATA||os.homedir(),"WAR");fs.mkdirSync(h,{recursive:true});return h}})();
const PUB=path.resolve(import.meta.dirname||'.','../public');

/* ---- "Durable Objects" em memória + ranking salvo em arquivo ---- */
const rankFile=path.join(HOME,'ranking.json');
const storage={async get(k){try{return JSON.parse(fs.readFileSync(rankFile,'utf8'))[k]}catch{return undefined}},
  async put(k,v){let o={};try{o=JSON.parse(fs.readFileSync(rankFile,'utf8'))}catch{}o[k]=v;fs.writeFileSync(rankFile,JSON.stringify(o))}};
const env={};
const memStorage=()=>{const m=new Map();return{async get(k){return m.get(k)},async put(k,v){m.set(k,v)},async delete(k){m.delete(k)}}};
function ns(Cls,disk){const inst=new Map();
  const get=name=>{let o=inst.get(name);if(!o){o=new Cls({storage:disk?storage:memStorage(),waitUntil:p=>{Promise.resolve(p).catch(()=>{})},blockConcurrencyWhile:fn=>Promise.resolve().then(fn)},env);inst.set(name,o)}return o};
  return{idFromName:n=>n,get:id=>({fetch:(u,init)=>get(id).fetch(u instanceof Request?u:new Request(u,init))})}}
env.ROOM=ns(Room);env.LOBBY=ns(Lobby,true);

/* ---- endereços para os amigos ---- */
function addrs(){const out=[];
  for(const[name,list]of Object.entries(os.networkInterfaces()))for(const a of list||[]){
    if(a.family!=='IPv4'||a.internal)continue;
    const radmin=/radmin/i.test(name)||a.address.startsWith('26.');
    out.push({name,ip:a.address,kind:radmin?'radmin':'lan'})}
  return out.sort((a,b)=>(a.kind==='radmin'?0:1)-(b.kind==='radmin'?0:1))}

/* ---- arquivos estáticos ---- */
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.ico':'image/x-icon','.webmanifest':'application/manifest+json'};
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
  const name=p.slice(1);if(!/^[\w.-]+\.(html|js|png|ico|webmanifest)$/.test(name))return false;
  let b=asset(name);if(!b)return false;if(LIVE&&name==='index.html')b=Buffer.from(b.toString().replace('</body>',LIVE_JS+'</body>'));
  res.writeHead(200,{'content-type':TYPES[path.extname(name)]||'application/octet-stream','cache-control':'no-cache'});res.end(b);return true}

async function toNode(r,res){res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))}

const server=http.createServer(async(req,res)=>{
  try{
    const u=new URL(req.url,'http://x');
    if(u.pathname==='/api/serverinfo'){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});
      res.end(JSON.stringify({local:true,port:PORT,addrs:addrs()}));return}
    if(LIVE&&u.pathname==='/__live'){res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-store',connection:'keep-alive'});res.write('retry: 1000\n\n');liveClients.add(res);req.on('close',()=>liveClients.delete(res));return}
    if(req.method==='GET'&&serveStatic(req,res))return;
    const chunks=[];for await(const c of req)chunks.push(c);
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
  if(e.code==='EADDRINUSE')console.error(`\n  A porta ${PORT} já está em uso. Feche o outro servidor ou rode com:  WAR-Servidor.exe --port=8800\n`);
  else console.error(e);
  setTimeout(()=>process.exit(1),8000)});

server.listen(PORT,'0.0.0.0',()=>{
  const a=addrs(),rad=a.filter(x=>x.kind==='radmin'),lan=a.filter(x=>x.kind!=='radmin');
  console.log('\n  ============  WAR — SERVIDOR LOCAL  ============\n');
  console.log('  Você (anfitrião) abre:     http://localhost:'+PORT);
  if(rad.length)for(const x of rad)console.log(`\n  AMIGOS PELO RADMIN VPN:    IP ${x.ip}   Porta ${PORT}\n                             link: http://${x.ip}:${PORT}`);
  else console.log('\n  (Radmin VPN não detectado: abra o Radmin, entre na rede e reinicie este programa)');
  for(const x of lan)console.log(`  Mesma rede (Wi-Fi/cabo):   http://${x.ip}:${PORT}`);
  console.log('\n  Se o Windows perguntar sobre o Firewall, clique em PERMITIR (redes privadas e públicas).');
  console.log('  Para encerrar, feche esta janela. As partidas acabam quando o servidor fecha.\n');
  if(!process.argv.includes('--no-open'))exec(`start "" "http://localhost:${PORT}"`);
});
