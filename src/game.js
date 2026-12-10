// Simulação autoritativa (roda só no servidor).
import {genWorld,W,H,SZ,linkOk,seaLink,reach} from '../public/world.js';
export const COST={rail:40,fort:90,port:70};
const ROUND=.6,ALLY_TIME=600,TRADE_TTL=40,MAX_TRADE_REGS=40,MAX_TRADE_GOLD=1000000; // alianças duram 10 min de jogo e não podem ser rompidas
const sizeF=r=>Math.max(.6,Math.min(1.8,Math.sqrt(r.cells.length/SZ)));

export class Game{
  constructor(seed,settings,hooks){
    this.settings=settings;this.hooks=hooks;this.seed=seed;
    const w=genWorld(seed);this.w=w;this.regions=w.regions;this.nations=w.nations;this.NN=w.NN;this.totalLand=w.totalLand;this.cs=w.cs;
    this.gt=0;this.marches=[];this.battles=[];this.mid=1;this.mk=[];this.ar=[];this.pend=new Map();this.allyExp=new Map();this.trades=new Map();this.tid=1;
    this.econAcc=0;this.winAcc=0;this.started=false;this.over=false;
    this.last=new Int32Array(this.regions.length*6).fill(-9);
  }
  emit(nats,m){this.hooks.emit(nats,m)}
  allied(a,b){return a===b||this.nations[a].allies.has(b)}
  start(){
    this.started=true;this.gt=0;
    this.allyExp.clear();this.trades.clear();
    for(const n of this.nations){if(!n)continue;n.gold=0;n.allies.clear();n.aiT=2+Math.random()*4;n.lastProp=-99}
    for(const r of this.regions){r.armies=6;r.acc=Math.random();r.sg=null}
    this.refreshAI();this.shares();
  }
  refreshAI(){for(const n of this.nations){if(!n)continue;n.ai=!!(n.alive&&!n.human&&this.settings.bots);n.bot=n.ai}}
  frac(r){const s=r.sg;if(!s)return 0;s.D0=Math.max(s.D0,r.armies);return Math.max(0,Math.min(.97,1-r.armies/s.D0))}
  /* ----- ações ----- */
  setOwner(r,nid){
    const old=this.nations[r.nat];old.secs.splice(old.secs.indexOf(r),1);old.cells-=r.cells.length;
    r.nat=nid;const n=this.nations[nid];n.secs.push(r);n.cells+=r.cells.length;
    if(!old.secs.length&&old.alive){old.alive=false;
      for(const a of[...old.allies])this.breakAlly(old.id,a,true);
      this.emit(null,{t:'lg',x:`${old.name} foi eliminada`});
      if(old.human){const h=old.human;old.human=0;this.hooks.elim(old.id,h)}
      old.ai=false;old.bot=false}
  }
  railConnected(a,b){if(!a.rail||!b.rail)return false;const seen=new Set([a.id]),q=[a];
    for(let i=0;i<q.length;i++)for(const n of q[i].adj){const r=this.regions[n];if(r.nat===a.nat&&r.rail&&!seen.has(n)){if(n===b.id)return true;seen.add(n);q.push(r)}}return false}
  sendTroops(a,b,p){
    const R=this.regions,n=Math.floor((a.armies-1)*p);if(n<1)return false;
    if(b.nat===a.nat){
      if(this.railConnected(a,b)){a.armies-=n;b.armies+=n;return true}
      if(!linkOk(R,a,b))return false;
    }else{if(!linkOk(R,a,b)||this.allied(a.nat,b.nat))return false}
    a.armies-=n;const l=seaLink(a,b),dd=Math.hypot(a.cx-b.cx,a.cy-b.cy);
    const m={id:this.mid++,from:a.id,to:b.id,n,nat:a.nat,t:0,dur:Math.max(.5,dd/(l&&!a.adj.includes(b.id)?9:14))};
    this.marches.push(m);this.mk.push([m.id,m.from,m.to,m.n,m.nat,+m.dur.toFixed(2)]);return true;
  }
  arrive(m){
    const R=this.regions,a=R[m.from],r=R[m.to];this.ar.push(m.id);
    if(r.nat===m.nat){r.armies+=m.n;return}
    if(this.allied(r.nat,m.nat)){if(a.nat===m.nat)a.armies+=m.n;return}
    const ex=this.battles.find(b=>b.to===r.id&&b.nat===m.nat);
    if(ex)ex.n+=m.n;else this.battles.push({from:m.from,to:r.id,n:m.n,nat:m.nat,timer:0});
  }
  conquer(b,r){
    const att=b.nat,prev=r.nat;
    this.setOwner(r,att);r.armies=Math.max(1,b.n);r.acc=0;r.rail=false;r.sg=null;
    this.emit([att],{t:'lg',x:`Você conquistou ${this.nations[prev].name} · setor ${r.idx}`});
    this.emit([prev],{t:'lg',x:`${this.nations[att].name} tomou seu setor ${r.idx} (${this.nations[prev].name})`});
  }
  resolveRound(b){
    const r=this.regions[b.to];
    if(r.nat===b.nat){r.armies+=b.n;b.n=0;return}
    if(this.allied(r.nat,b.nat)){b.n=0;return}
    if(!r.sg||(r.sg.own!==b.nat&&this.frac(r)===0))r.sg={own:b.nat,D0:Math.max(1,r.armies)};
    const na=Math.min(3,b.n),nd=Math.min(3,Math.floor(r.armies)),bonus=r.fort?1:0;
    const ra=Array.from({length:na},()=>1+(Math.random()*6|0)).sort((x,y)=>y-x),rd=Array.from({length:nd},()=>1+(Math.random()*6|0)).sort((x,y)=>y-x);
    let la=0,ld=0;for(let i=0;i<Math.min(na,nd);i++)ra[i]>rd[i]+bonus?ld++:la++;
    b.n-=la;r.armies-=ld;
    if(r.armies<1){this.conquer(b,r);b.n=0}
  }
  build(r,type){const n=this.nations[r.nat];
    if(!COST[type]||r[type]||n.gold<COST[type]||(type==='port'&&!r.coastal))return false;n.gold-=COST[type];r[type]=true;return true}
  allyKey(a,b){return a<b?a*1000+b:b*1000+a}
  ally(a,b){this.nations[a].allies.add(b);this.nations[b].allies.add(a);const e=+(this.gt+ALLY_TIME).toFixed(1);this.allyExp.set(this.allyKey(a,b),e);
    this.battles=this.battles.filter(x=>!((x.nat===a&&this.regions[x.to].nat===b)||(x.nat===b&&this.regions[x.to].nat===a)));
    this.emit(null,{t:'al',a,b,v:1,e});
    this.emit([a,b],{t:'lg',x:`Aliança: ${this.nations[a].name} + ${this.nations[b].name}`})}
  breakAlly(a,b,quiet){const A=this.nations[a],B=this.nations[b];if(!A.allies.has(b))return;A.allies.delete(b);B.allies.delete(a);this.allyExp.delete(this.allyKey(a,b));
    this.emit(null,{t:'al',a,b,v:0});
    if(!quiet)this.emit([a,b],{t:'lg',x:`Aliança rompida: ${A.name} × ${B.name}`})}
  botAccepts(bot,from){const nb=this.nations[bot],nf=this.nations[from];if(nb.allies.size>=2)return false;return nf.cells>=nb.cells*.5&&Math.random()<.55}
  propose(from,to){
    const N=this.nations,F=N[from],T=N[to];
    if(!T||!F||this.allied(from,to)||!T.alive||!F.alive)return;
    if(T.human){
      if(!F.human&&this.gt-(T.lastProp||-99)<50)return;
      if(F.human)this.emit([from],{t:'lg',x:`Proposta enviada para ${T.name}`});
      T.lastProp=this.gt;this.pend.set(from+'>'+to,this.gt+30);this.emit([to],{t:'prop',from});return}
    if(this.botAccepts(to,from))this.ally(from,to);else if(F.human)this.emit([from],{t:'lg',x:`${T.name} recusou a aliança`});
  }
  accept(from,to){const k=from+'>'+to,e=this.pend.get(k);if(e===undefined||e<this.gt)return;this.pend.delete(k);
    if(this.nations[from].alive&&this.nations[to].alive)this.ally(from,to)}
  /* ----- troca de setores por ouro / setores ----- */
  regValue(r){return Math.round(150*sizeF(r)+r.armies*2+(r.fort?COST.fort:0)+(r.port?COST.port:0)+(r.rail?COST.rail:0))}
  cleanSide(s){const r=[],seen=new Set();
    for(const x of Array.isArray(s&&s.r)?s.r.slice(0,MAX_TRADE_REGS):[]){const id=x|0;if(!seen.has(id)&&this.regions[id]){seen.add(id);r.push(id)}}
    const g=Math.max(0,Math.min(MAX_TRADE_GOLD,Math.floor(+(s&&s.g)||0)));return{g,r}}
  tradeError(o){
    const N=this.nations,F=N[o.from],T=N[o.to];
    if(!F||!T||o.from===o.to||!F.alive||!T.alive)return 'nação inválida';
    const busy=r=>r.sg||this.battles.some(b=>b.to===r.id);
    for(const id of o.give.r){const r=this.regions[id];if(r.nat!==o.from)return 'setor oferecido não pertence ao ofertante';if(busy(r))return 'setor em combate'}
    for(const id of o.get.r){const r=this.regions[id];if(r.nat!==o.to)return 'setor pedido não pertence ao destinatário';if(busy(r))return 'setor em combate'}
    if(o.give.g>Math.floor(F.gold))return 'ouro insuficiente de '+F.name;
    if(o.get.g>Math.floor(T.gold))return 'ouro insuficiente de '+T.name;
    if(F.secs.length-o.give.r.length+o.get.r.length<1||T.secs.length-o.get.r.length+o.give.r.length<1)return 'uma nação ficaria sem setores';
    if(!o.give.r.length&&!o.give.g&&!o.get.r.length&&!o.get.g)return 'troca vazia';
    return null}
  tradeValue(side){let v=side.g;for(const id of side.r)v+=this.regValue(this.regions[id]);return v}
  proposeTrade(from,to,give,get){
    const N=this.nations,F=N[from],T=N[to];if(!F||!T)return;
    const o={id:this.tid++,from,to,give:this.cleanSide(give),get:this.cleanSide(get),exp:this.gt+TRADE_TTL};
    const err=this.tradeError(o);if(err){this.emit([from],{t:'lg',x:'Troca inválida: '+err});return}
    for(const[k,x]of this.trades)if(x.from===from&&x.to===to)this.trades.delete(k); // uma proposta por par
    if(T.human){
      this.trades.set(o.id,o);
      this.emit([to],{t:'tr',id:o.id,from,give:o.give,get:o.get});
      this.emit([from],{t:'lg',x:'Proposta de troca enviada para '+T.name});return}
    // bot: aceita se receber pelo menos 10% mais valor do que entrega
    const recv=this.tradeValue(o.give),gives=this.tradeValue(o.get);
    if(T.ai&&recv>=gives*1.1&&recv>0){this.executeTrade(o)}
    else this.emit([from],{t:'lg',x:T.name+' recusou a troca'})}
  answerTrade(id,to,ok){
    const o=this.trades.get(id);if(!o||o.to!==to)return;this.trades.delete(id);
    const F=this.nations[o.from],T=this.nations[o.to];
    if(!ok){this.emit([o.from],{t:'lg',x:T.name+' recusou a troca'});return}
    if(o.exp<this.gt){this.emit([o.to],{t:'lg',x:'A proposta de troca expirou'});return}
    const err=this.tradeError(o);if(err){this.emit([o.from,o.to],{t:'lg',x:'Troca cancelada: '+err});return}
    this.executeTrade(o)}
  executeTrade(o){
    const F=this.nations[o.from],T=this.nations[o.to];
    for(const id of o.give.r)this.setOwner(this.regions[id],o.to);
    for(const id of o.get.r)this.setOwner(this.regions[id],o.from);
    F.gold+=o.get.g-o.give.g;T.gold+=o.give.g-o.get.g;
    this.battles=this.battles.filter(b=>this.regions[b.to].nat!==b.nat);
    const desc=(s)=>[s.r.length?s.r.length+' setor(es)':'',s.g?s.g+' de ouro':''].filter(Boolean).join(' + ')||'nada';
    this.emit([o.from,o.to],{t:'lg',x:'Troca concluída: '+F.name+' deu '+desc(o.give)+' e recebeu '+desc(o.get)+' de '+T.name});
    this.shares()}
  /* ----- IA ----- */
  aiAct(n){
    const R=this.regions,secs=n.secs;if(!secs.length)return;let sent=0;const cands=[];
    for(const a of secs){if(a.armies<5)continue;
      for(const id of reach(R,a)){const d=R[id];if(this.allied(d.nat,n.id))continue;
        const sendN=Math.floor((a.armies-1)*.75),diff=sendN-d.armies*(d.fort?1.5:1);
        if(diff>=2||(d.armies<=2&&sendN>=3))cands.push([diff+Math.random()*2,a,d])}}
    cands.sort((x,y)=>y[0]-x[0]);const used=new Set();
    for(const[,a,d]of cands){if(sent>=3)break;if(used.has(a.id))continue;used.add(a.id);if(this.sendTroops(a,d,.75))sent++}
    const dist=new Map(),q=[];for(const a of secs)if(a.adj.some(i=>!this.allied(R[i].nat,n.id))){dist.set(a.id,0);q.push(a)}
    for(let k=0;k<q.length;k++)for(const i of q[k].adj){const t=R[i];if(t.nat===n.id&&!dist.has(t.id)){dist.set(t.id,dist.get(q[k].id)+1);q.push(t)}}
    for(const a of secs){const d0=dist.get(a.id);if(!d0||a.armies<8)continue;
      const t=a.adj.map(i=>R[i]).find(m=>m.nat===n.id&&dist.get(m.id)<d0);if(t)this.sendTroops(a,t,.8)}
    if(this.gt>=180){
      const bord=secs.filter(a=>a.adj.some(i=>!this.allied(R[i].nat,n.id)));
      if(n.gold>=COST.fort){const c=bord.filter(a=>!a.fort).sort((x,y)=>y.armies-x.armies)[0];if(c)this.build(c,'fort')}
      if(n.gold>=COST.port&&Math.random()<.4){const c=secs.filter(a=>a.coastal&&!a.port)[0];if(c)this.build(c,'port')}
      if(n.gold>=COST.rail+60&&Math.random()<.3){const c=secs.filter(a=>!a.rail&&a.adj.some(i=>R[i].nat===n.id&&R[i].rail))[0]||secs.filter(a=>!a.rail)[0];if(c)this.build(c,'rail')}
    }
    if(Math.random()<.06&&n.allies.size<2){const nbr=new Set();for(const a of secs)for(const i of a.adj){const t=R[i].nat;if(t!==n.id&&!this.allied(t,n.id)&&this.nations[t].alive)nbr.add(t)}
      const arr=[...nbr].filter(t=>this.nations[t].cells>=n.cells*.6);if(arr.length)this.propose(n.id,arr[(Math.random()*arr.length)|0])}
  }
  /* ----- passo ----- */
  stepEcon(dt){
    for(const r of this.regions){const f=sizeF(r),cap=26+(r.fort?30:0)+(r.rail?6:0);
      if(r.armies<cap){r.acc+=dt*f/6*(r.rail?1.5:1);if(r.acc>=1){r.acc-=1;r.armies+=1}}
      this.nations[r.nat].gold+=dt*(.28*f+(r.port?.9:0))}
  }
  income(n){let s=0;for(const r of n.secs)s+=.28*sizeF(r)+(r.port?.9:0);return s}
  shares(){for(const n of this.nations)if(n)n.share=n.cells/this.totalLand}
  checkWin(){
    if(this.gt<10)return null;const goal=this.settings.goal/100;
    for(let id=1;id<=this.NN;id++){const n=this.nations[id];if(!n.alive)continue;
      let s=n.share;for(const a of n.allies)s+=this.nations[a].share;
      if(s>=goal)return{win:[id,...n.allies],lead:id,pct:s}}
    return null;
  }
  step(dt){
    if(!this.started||this.over)return null;
    this.gt+=dt;
    for(const m of this.marches)m.t+=dt;
    const arr=this.marches.filter(m=>m.t>=m.dur);
    if(arr.length){this.marches=this.marches.filter(m=>m.t<m.dur);for(const m of arr)this.arrive(m)}
    for(const b of this.battles){b.timer+=dt;while(b.timer>=ROUND&&b.n>0){b.timer-=ROUND;this.resolveRound(b)}}
    this.battles=this.battles.filter(b=>b.n>0);
    const tgt=new Set(this.battles.map(b=>b.to));
    for(const r of this.regions)if(r.sg&&!tgt.has(r.id)&&this.frac(r)===0)r.sg=null;
    for(const[k,e]of this.allyExp)if(e<=this.gt){const a=Math.floor(k/1000),b=k%1000;this.breakAlly(a,b,true);
      this.emit([a,b],{t:'lg',x:'A aliança entre '+this.nations[a].name+' e '+this.nations[b].name+' expirou'})}
    for(const[k,o]of this.trades)if(o.exp<this.gt)this.trades.delete(k);
    this.econAcc+=dt;if(this.econAcc>=.5){this.stepEcon(this.econAcc);this.econAcc=0}
    for(const n of this.nations){if(!n||!n.ai||!n.alive)continue;n.aiT-=dt;if(n.aiT<=0){n.aiT=2.2+Math.random()*2.2;this.aiAct(n)}}
    this.shares();
    this.winAcc+=dt;
    if(this.winAcc>1){this.winAcc=0;const w=this.checkWin();if(w){this.over=true;return w}}
    return null;
  }
  /* ----- estado para enviar ----- */
  regEntry(r){const fr=Math.round(this.frac(r)*100);
    return[r.id,r.nat,Math.floor(r.armies),(r.rail?1:0)|(r.fort?2:0)|(r.port?4:0),r.sg?r.sg.own:0,r.sg?fr:0]}
  fullRegs(){const out=[];for(const r of this.regions){const e=this.regEntry(r);out.push(e);this.last.set(e,r.id*6)}return out}
  deltaRegs(){const out=[],L=this.last;
    for(const r of this.regions){const e=this.regEntry(r),o=r.id*6;
      if(L[o+1]!==e[1]||L[o+2]!==e[2]||L[o+3]!==e[3]||L[o+4]!==e[4]||L[o+5]!==e[5]){out.push(e);L.set(e,o)}}
    return out}
  allyPairs(){const out=[];for(const n of this.nations){if(!n)continue;for(const a of n.allies)if(a>n.id)out.push([n.id,a,this.allyExp.get(this.allyKey(n.id,a))||0])}return out}
  botList(){const o=[];for(const n of this.nations)if(n&&n.alive&&!n.human)o.push(n.id);return o}
}
