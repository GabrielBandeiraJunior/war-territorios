// Testes automáticos do servidor/jogo: npm test
import {Game,COST,MISS,AIR,RECRUIT} from '../src/game.js';
import {genWorld,wdx} from '../public/world.js';
let ok=0,bad=0;const t=(n,c)=>{if(c){ok++}else{bad++;console.log('✘ FALHOU:',n)}};
const mk=(o={})=>{const ev=[];const g=new Game(+o.seed||11,{bots:true,goal:40,...o},{emit:(n,m)=>ev.push(m),elim:()=>{}});g.start();g.ev=ev;return g};
const pair=g=>{const R=g.regions;for(const a of R)for(const i of a.adj)if(R[i].nat!==a.nat)return[a,R[i]]};
const dist=(a,b)=>Math.hypot(wdx(a.cx,b.cx),a.cy-b.cy);

// mundo
{const w=genWorld(5),w2=genWorld(5);t('mundo determinístico',w.cs===w2.cs&&w.nations[3].color===w2.nations[3].color);
 let par=0;for(const r of w.regions)for(const i of r.adj){const o=w.regions[i].nat;if(o!==r.nat&&w.nations[o].color===w.nations[r.nat].color)par++}t('vizinhos com cores diferentes',par===0)}
// construções, recrutar
{const g=mk(),[a]=pair(g),n=g.nations[a.nat];n.gold=1000;
 for(const k of['rail','fort','silo','aa','radar'])t('construir '+k,g.build(a,k)&&a[k]===true);
 t('ouro cobrado',n.gold===1000-COST.rail-COST.fort-COST.silo-COST.aa-COST.radar);
 t('não constrói 2x',!g.build(a,'silo'));
 const f=g.regEntry(a)[3];t('flags silo/aa/radar',(f&8)&&(f&16)&&(f&32));
 const d=g.dump(),g2=mk();g2.load(d);t('persistência das construções',g2.regions[a.id].silo&&g2.regions[a.id].aa&&g2.regions[a.id].radar);
 const b=g.regions.find(r=>r.nat===a.nat&&r!==a);n.gold=100;const a0=b.armies;g.recruit(b);const rn=g.recruitN(b);t('recrutar proporcional à população',b.armies===a0+rn&&Math.round(n.gold)===100-rn*RECRUIT.gold)}
// mísseis
{const g=mk({bots:false}),[a,b]=pair(g),A=g.nations[a.nat],B=g.nations[b.nat];A.gold=5000;a.silo=true;
 b.fort=b.port=b.rail=true;
 t('míssil dentro do alcance',dist(a,b)<=MISS.R&&g.launchMissile(a.nat,b.id));
 t('recarga do silo',!g.launchMissile(a.nat,b.id));
 g.gt+=MISS.cd+1;g.step(30);t('míssil destrói construções',!b.fort&&!b.port&&!b.rail);
 // antiaéreo
 const ro=Math.random;Math.random=()=>0;b.fort=true;const c=g.regions.find(r=>r.nat===b.nat&&r!==b&&dist(r,b)<=MISS.AAR)||b;c.aa=true;
 g.gt+=MISS.cd+1;g.launchMissile(a.nat,b.id);g.step(30);Math.random=ro;t('antiaéreo abate míssil',b.fort===true);
 // alcance
 const far=g.regions.find(r=>r.nat!==a.nat&&dist(a,r)>MISS.R);g.gt+=100;t('fora do alcance é recusado',!far||!g.launchMissile(a.nat,far.id));
 // limite por minuto
 const g3=mk({bots:false}),[a3,b3]=pair(g3);g3.nations[a3.nat].gold=1e6;a3.silo=true;let sent=0;for(let i=0;i<8;i++){g3.gt+=1;a3.cd=0;if(g3.launchMissile(a3.nat,b3.id))sent++}
 t('limite de '+MISS.max+' mísseis/min (enviados '+sent+')',sent===MISS.max)}
// aviões
{const g=mk({bots:false}),[a,b]=pair(g),A=g.nations[a.nat];A.gold=5000;t('construir aeroporto',g.build(a,'air')&&(g.regEntry(a)[3]&64)===64);
 b.armies=40;t('bombardeiro lançado',dist(a,b)<=AIR.R&&g.launchAir(a.nat,b.id,'b'));g.step(2.5);t('bombardeio mata tropas',b.armies<40&&b.armies>=24);
 const ro=Math.random;Math.random=()=>0;b.armies=40;const c=g.regions.find(r=>r.nat===b.nat&&dist(r,b)<=MISS.AAR)||b;c.aa=true;a.acd=0;g.launchAir(a.nat,b.id,'b');g.step(2.5);Math.random=ro;t('antiaéreo abate bombardeiro',b.armies===40);
 c.aa=false;a.acd=0;const fogV=g.visFor(a.nat);const far=g.regions.find(r=>r.nat!==a.nat&&!fogV[r.id]&&dist(a,r)<AIR.R&&dist(a,r)>20);
 if(far){const ok=g.launchAir(a.nat,far.id,'s');g.step(2.5);t('espião revela setores',ok&&g.visFor(a.nat)[far.id]===1);g.gt+=60;t('espionagem expira',g.visFor(a.nat)[far.id]!==1||fogV[far.id])}
 const g4=mk({bots:false}),[a4,b4]=pair(g4);g4.nations[a4.nat].gold=1e6;a4.air=true;let n4=0;for(let i=0;i<9;i++){g4.gt+=1;a4.acd=0;if(g4.launchAir(a4.nat,b4.id,'b'))n4++}t('limite de bombardeiros/min',n4===AIR.max)}
// radar
{const g=mk({bots:false}),[a,b]=pair(g),R=g.regions;const far=R.find(r=>r.nat!==a.nat&&!a.adj.includes(r.id)&&!R[a.adj[0]].adj.includes(r.id)&&dist(a,r)<MISS.radarR&&dist(a,r)>12);
 const v0=g.visFor(a.nat);const was=far?v0[far.id]:0;a.radar=true;const v1=g.visFor(a.nat);t('radar revela setores',!far||(!was&&v1[far.id]===1))}
// modo só bots termina
{const g=mk({botsOnly:true,goal:100,seed:99});let w=null;for(let i=0;i<4*3600*4&&!w;i++)w=g.step(.25);t('modo só bots tem vencedor',!!w&&w.pct>=.999)}
// dificuldade dos bots: fácil não usa mísseis/aviões; difícil conquista mais que fácil
{const run=d=>{const g=mk({seed:21,diff:d});let ms=0;for(let i=0;i<8000;i++){g.step(.5)}for(const m of g.ev)if(m.t==='ms')ms++;const sh=g.nations.filter(Boolean).map(n=>n.share);return{ms,max:Math.max(...sh)}};
 const e=run('easy'),h=run('hard');
 t('fácil: bots não lançam mísseis/aviões',e.ms===0);
 t('difícil: bots lançam mísseis/aviões',h.ms>0)}

// população: setores quase desabitados mobilizam bem mais devagar que os populosos
{const g=mk({bots:false});const R=g.regions,lo=R.reduce((a,r)=>r.pf<a.pf?r:a),hi=R.reduce((a,r)=>r.pf>a.pf?r:a);t('população: pf mínimo << máximo',lo.pf<hi.pf/10&&g.capOf(lo)<g.capOf(hi)&&g.recruitN(lo)<g.recruitN(hi))}
// ataque a vizinho: luta imediata (sem marcha) e profundidade proporcional às tropas
{const run=n=>{const g=mk({bots:false}),[a,b]=pair(g);a.armies=n+1;b.armies=12;const m0=g.marches.length,ok=g.sendTroops(a,b,1);const imm=g.marches.length===m0&&g.battles.length===1;g.step(.7);return{ok,imm,d:g.frac(b)}};
 const lo=run(3),hi=run(25);t('ataque a vizinho começa na hora, sem marcha',lo.ok&&lo.imm&&hi.imm);t('mais tropas = invasão mais profunda',hi.d>lo.d+.2)}
console.log(bad?`\n${bad} falha(s), ${ok} ok`:`✔ ${ok} testes passaram`);process.exit(bad?1:0);
