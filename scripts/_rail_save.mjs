import {Game} from '../src/game.js';
const mkg=()=>new Game(5,{bots:false,eco:true,goal:40},{emit:()=>{},elim:()=>{}});
const g=mkg();g.start();
const n=g.nations.find(x=>x&&x.name==='Austrália');
n.gold=5000;n.iron=n.wood=n.coal=n.oil=500;
for(let i=0;i<40;i++)g.step(0.25); // gt ~10
g.build(n.secs[0],'rail'); g.build(n.secs[1],'rail');
for(let i=0;i<8;i++)g.step(0.25); // 2s dentro dos 12
const snap=JSON.parse(JSON.stringify(g.save? g.save(): g.dump()));
const h=mkg();h.start();h.load(snap);
const m=h.nations.find(x=>x&&x.name==='Austrália');
console.log('gt',g.gt,h.gt,'q',JSON.stringify(m.secs[0].q));
for(let i=0;i<80;i++)h.step(0.25);
console.log('apos 20s rail:',m.secs[0].rail,m.secs[1].rail,'q',JSON.stringify(m.secs[0].q));
m.gold=5000;m.iron=m.wood=500;
console.log('novo rail em outro setor:',h.build(m.secs[2],'rail'));
