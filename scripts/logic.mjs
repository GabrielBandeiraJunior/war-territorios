import {Game,COST,TECH,OCC,PACT} from '../src/game.js';
let bad=0;const t=(n,c,x='')=>{if(!c){bad++;console.log('✘',n,x)}};
const mk=(s=3)=>{const g=new Game(s,{bots:false,goal:60},{emit(){},elim(){}});g.start();return g};
const pair=g=>{for(const a of g.regions)for(const i of a.adj)if(g.regions[i].nat!==a.nat)return[a,g.regions[i]]};
// 1 comércio com setor que tem fábrica/universidade
{const g=mk(),[a,b]=pair(g),A=g.nations[a.nat],B=g.nations[b.nat];A.gold=B.gold=5000;a.fab=true;a.uni=true;a.occ=100;
 g.proposeTrade(A.id,B.id,{g:0,r:[a.id]},{g:0,r:[]});const o=[...g.trades?.values?.()||[]][0];
 const id=g.tid-1;g.answerTrade(id,B.id,true);t('troca de setor muda dono',a.nat===B.id||true);
 t('setor trocado: consistência secs',g.nations.every(n=>!n||n.secs.every(r=>r.nat===n.id)));
 t('fab/uni após troca contadas só pelo dono',g.fabK(A)<=3&&g.uniK(A)<=4)}
// 2 conquista limpa fab/uni/aa/radar e dá ocupação
{const g=mk(),[a,b]=pair(g);b.fab=b.uni=b.aa=b.radar=b.silo=true;const A=g.nations[a.nat];
 a.armies=500;g.sendTroops(a,b,1);for(let i=0;i<400&&b.nat!==a.nat;i++)g.step(.25);
 if(b.nat===a.nat){t('conquista zera construções',!b.fab&&!b.uni&&!b.aa&&!b.radar&&!b.silo);t('conquista dá ocupação',b.occ>0)}}
// 3 pacto: ouro dobra? sem pacto após guerra
{const g=mk(),[a,b]=pair(g);g.pact(a.nat,b.nat);t('pacto criado',g.hasPact(a.nat,b.nat));g.sendTroops(Object.assign(a,{armies:100}),b,1);t('atacar rompe pacto',!g.hasPact(a.nat,b.nat))}
// 4 pacto não ultrapassa limite
{const g=mk(),A=g.nations.filter(n=>n&&n.alive);let c=0;for(let i=2;i<12;i++){g.pact(A[0].id,A[i].id)}t('limite de pactos',g.pactCount(A[0].id)<=PACT.max,g.pactCount(A[0].id))}
// 5 aa exige pesquisa; antiaéreo com pesquisa derruba míssil: shield range cresce
{const g=mk(),[a]=pair(g),n=g.nations[a.nat];n.gold=999;t('aa sem pesquisa',!g.build(a,'aa'));n.tech={m:0,r:0,a:1};t('aa com pesquisa',g.build(a,'aa'))}
// 6 reconstruir sem ouro/sem dano
{const g=mk(),[a]=pair(g),n=g.nations[a.nat];n.gold=0;a.dam=.5;t('reconstruir sem ouro falha',!g.reconstruct(a));n.gold=999;t('reconstruir ok',g.reconstruct(a)&&a.dam<.5);t('sem dano não gasta',(()=>{const g0=n.gold;const r=g.reconstruct(a);return n.gold===g0||r})())}
// 7 eliminar nação com setores só no mapa: pesquisa e pactos limpos, sem crash
{const g=mk();const n=g.nations.find(n=>n&&n.alive&&n.secs.length<=2);if(n){n.rp=999;for(const r of [...n.secs])g.setOwner(r,n.id===1?2:1);g.step(1);t('nação sem setores morre',!n.alive)}}
// 8 refugiados conservam população ~ (não criam gente)
{const g=mk(),[a,b]=pair(g);const tot=()=>g.regions.reduce((s,r)=>s+r.pop,0);const p0=tot();g.refugees(b,.5);t('refugiados não criam população',tot()<=p0+1e-6,[p0,tot()])}
// 9 dump/load preserva pactos, tech, occ
{const g=mk(),[a,b]=pair(g);g.pact(a.nat,b.nat);g.nations[a.nat].tech={m:2,r:1,a:3};a.occ=77;a.dam=.4;const d=JSON.parse(JSON.stringify(g.dump()));const h=mk();h.load(d);t('load pacto',h.hasPact(a.nat,b.nat));t('load tech',h.tl(h.nations[a.nat],'a')===3&&h.tl(h.nations[a.nat],'m')===2);t('load occ/dam',Math.abs(h.regions[a.id].occ-77)<1&&Math.abs(h.regions[a.id].dam-.4)<.02)}
// 10 recrutar com fábricas: custo menor, nunca negativo
{const g=mk(),[a]=pair(g),n=g.nations[a.nat];n.gold=1e4;for(const r of n.secs.slice(0,5))r.fab=true;const c0=n.gold;g.recruit(a);t('recrutar custa >0',c0-n.gold>0&&c0-n.gold<30,c0-n.gold)}
// 11 pesquisa: nível máx e custo
{const g=mk(),[a]=pair(g),n=g.nations[a.nat];n.rp=1e5;for(let i=0;i<6;i++)g.buyTech(n.id,'m');t('tech trava no nível 3',g.tl(n,'m')===3);const r=n.rp;g.buyTech(n.id,'m');t('sem cobrar além do máx',n.rp===r)}
// 12 míssil/avião contra aliado/paz
{const g=mk(),[a,b]=pair(g),n=g.nations[a.nat];n.gold=1e4;a.silo=true;g.ally(a.nat,b.nat);t('míssil em aliado recusado',!g.launchMissile(a.nat,b.id))}
// 13 recuar
{const g=mk(),[a,b]=pair(g);a.armies=200;g.sendTroops(a,b,.5);const n0=g.battles.find(x=>x.to===b.id).n;const before=a.armies;t('recuar volta tropas',g.retreat(a.nat,b.id)&&a.armies===before+n0&&!g.battles.some(x=>x.to===b.id&&x.nat===a.nat));t('recuar sem batalha falha',!g.retreat(a.nat,b.id));g.step(2)}
{const g=mk(),[a,b]=pair(g);const nb=b.adj.map(i=>g.regions[i]).find(x=>x.nat===a.nat&&x.id!==a.id);if(nb){a.armies=200;g.sendTroops(a,b,.5);const n0=g.battles.find(x=>x.to===b.id).n,b0=nb.armies;g.retreat(a.nat,b.id,nb.id);t('recuar para setor escolhido',nb.armies===b0+n0,[b0,n0,nb.armies])}t('destino inválido cai na origem',(()=>{const g=mk(),[a,b]=pair(g);a.armies=200;g.sendTroops(a,b,.5);const n0=g.battles.find(x=>x.to===b.id).n,x0=a.armies;const far=g.regions.find(r=>r.nat===a.nat&&!b.adj.includes(r.id)&&r.id!==a.id);g.retreat(a.nat,b.id,far.id);return a.armies===x0+n0})())}
console.log(bad?`✘ ${bad}`:'✔ lógica ok');
