const S=require('../tests/game.js');const f=(v,n=2)=>v.toFixed(n);
const out=[];for(let seed=1;seed<=160;seed++)for(const sv of [0,1]){const m=new S.Match({seed,level:1,human:false});m.server=sv;m.newPoint();let ev=[],k0=0,n=0,d=0;
while(n++<240*16){m.step();for(const e of m.events.splice(0)){if(e.t==='hit'||e.t==='block'||e.t==='point'||e.t==='net'||e.t==='body'||e.t==='floor')ev.push([f(m.k/240),e.t==='hit'?(e.side?'F':'O')+m.all.indexOf(e.p)+e.type+(e.kind?'/'+e.kind:'')+(e.speed?f(e.speed,0):''):e.t+(e.p&&m.all.indexOf(e.p)>=0?m.all.indexOf(e.p):'')+(e.w!==undefined?'w'+e.w:'')].join(':'));if(e.t==='point')d=n}if(d&&n>d+240)break}
out.push([seed,sv,ev.join(' ')])}
for(const o of out)console.log(o.join(' '));
