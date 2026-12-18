const assert=require('node:assert/strict');
const client=require('./client');
function setup(){
  const g=client(113);
  g.resetMatch();
  Object.assign(g.S,{phase:'rally',last:1,assist:false});
  return g;
}
const g=setup();
for(const [length,step] of [[0.26,'adjust'],[0.7,'shuffle'],[1.2,'crossover']]){
  g.moveTo(g.P,length,g.P.z,4,g.DT);
  assert.equal(g.P.step,step);
}
for(const [depth,band] of [[0.32,'block'],[0.81,'attack'],[1.5,'counter'],[2.7,'defence'],[3.4,'emergency']]){
  assert.equal(g.depthBand(depth),band);
}
function retreat(stroke){
  const sim=setup(),p=sim.P;
  sim.C.mode=stroke;
  sim.keys.KeyS=true;
  const start=p.z;
  for(let i=0;i<96;i++)sim.movePlayer(sim.DT);
  const distance=p.z-start,speed=p.vz;
  sim.keys.KeyS=false;
  for(let i=0;i<30;i++)sim.movePlayer(sim.DT);
  assert.equal(p.vz,0);
  assert.ok(p.z-start-distance<0.28);
  return {distance,speed};
}
const run=retreat('drive'),sprint=retreat('smash');
assert.equal(run.speed,4);assert.equal(sprint.speed,4.8);
assert.ok(sprint.distance-run.distance>0.3);
console.log({run,sprint});
for(const [stroke,ms] of [['block',120],['loop',210],['smash',300]]){
  const sim=setup(),p=sim.P;
  sim.beginRecovery(p,stroke);
  assert.equal(p.recovery,ms/1000);
  let i=0;
  while(p.swingT>=0&&i<100){i++;sim.tick()}
  assert.ok(Math.abs(i*sim.DT-p.recovery)<=sim.DT+1e-8);
}
function quality(x,vz,lead,family='drive',depth=0){
  const sim=setup(),p=sim.P;
  sim.NET.on=true;
  let hit;
  sim.NET.conn={open:true,send:m=>{if(m.t==='hit')hit=m}};
  Object.assign(p,{x,z:2.56+depth,vz,hand:1,q:{at:0,lead,family,x:0,z:-1.5}});
  sim.S.pHit={t:0.25};
  Object.assign(sim.ball,{p:{x:0,y:1.15,z:2.18+depth},v:{x:0,y:0,z:6}});
  sim.playerHit();
  return hit;
}
const set=quality(-0.42,0,0.2),wide=quality(-0.99,0,0.2),late=quality(-0.42,0,-0.05);
const both=quality(-0.99,0,-0.05),back=quality(-0.42,3,0.2),forward=quality(-0.42,-3,0.2);
assert.equal(set.q,1);
assert.ok(wide.q<0.65&&late.q<0.65&&back.q<0.9);
assert.ok(Math.abs(both.q-wide.q*late.q)<1e-8);
assert.equal(back.variant,'back');assert.equal(forward.variant,'forward');
assert.ok(forward.b[5]>back.b[5]);
assert.equal(back.m,'drive');
assert.equal(quality(-0.42,3,0.2,'guard',1).m,'fish');
console.log('recovery, body x timing, momentum, balance ok');
