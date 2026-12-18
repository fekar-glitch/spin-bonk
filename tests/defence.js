// node tests/defence.js [baseline game folder]
const assert=require('node:assert/strict');
const g=require('./client')(731,process.argv[2]);
const times=[],errors=[];
let faults=0;
for(const z of [1.2,2,3.8,5]){
  for(const y of z<2?[0.85,1.3,1.9]:[0.25,0.78,1.35,1.95]){
    for(const depth of [-0.15,-0.6,-1.7])for(const spin of [-300,0,320]){
      const p={x:0.45,y,z},target={x:-0.65,z:depth};
      const t=performance.now();
      const sol=g.solveShot(p,target,y>1.3?19:12,spin,215,true);
      times.push(performance.now()-t);
      const r=g.simUntil({p,...sol},3,1),q=r.b[0];
      if(r.net||!q||q.side!==1)faults++;
      else errors.push(Math.hypot(q.x-target.x,q.z-depth));
    }
  }
}
times.sort((a,b)=>a-b);
console.log({n:times.length,faults,p95ms:times[Math.floor(times.length*0.95)],worstCm:Math.max(...errors)*100});
if(!process.argv[2]){
  assert.equal(faults,0);
  assert.ok(Math.max(...errors)<0.05);
}
let lobs=0,misses=0,longest=0;
for(const z of [3.1,3.8,4.6,5.3])for(const y of [0.25,0.8,1.3]){
  for(const depth of [-0.5,-1.7])for(const side of [-200,0,200])for(const momentum of [-3,0,3]){
    const p={x:0.45,y,z},target={x:-0.65,z:depth};
    const hs=Math.hypot(-1.1,depth-z)*1.13*(1+0.018*momentum);
    const sol=g.solveShot(p,target,hs,95,side,true);
    const r=g.simUntil({p,...sol},3,1),q=r.b[0];
    lobs++;
    if(r.net||!q||q.side!==1)misses++;
    else longest=Math.max(longest,Math.hypot(q.x-target.x,q.z-depth));
  }
}
console.log({lobs,misses,worstCm:100*longest});
if(!process.argv[2]){
  assert.equal(misses,0);
  assert.ok(longest<0.01);
}
