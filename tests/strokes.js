// Resolve real shots at playable contact positions, including aim solver.
const assert=require('node:assert/strict');
const client=require('./client');
function launch(g,mode,z,y,pace,inc=0,lift=0,hand=1,target=-1.52){
  g.NET.on=true;
  const {P:p,S:s,ball:b}=g;
  Object.assign(p,{hand,x:hand>0?-0.42:0.28,z:z+0.38,vx:0,vz:0});
  Object.assign(s,{phase:'rally',last:1,drag:{t:lift*300,s:0}});
  b.p={x:0,y,z};b.v={x:0,y:0,z:pace};b.w={x:inc,y:0,z:0};
  g.doHit(0,1,hand,mode,{x:0,z:target},'');
  const speed=Math.hypot(b.v.x,b.v.y,b.v.z);
  const spin=(b.w.x*b.v.z-b.w.z*b.v.x)/Math.hypot(b.v.x,b.v.z)/(2*Math.PI);
  const flight=g.simUntil(b,3,1);
  return {stroke:p.shot.style,speed,spin,flight};
}
const cases={
  push:['slice',1.67,1.04,5],
  block:['drive',1.85,1.09,10,205],
  drive:['drive',2.2,1.16,6],
  flick:['drive',1.5,1.14,5],
  loop:['drive',2.32,1.21,6,0,0.6],
  'counter-loop':['drive',2.65,1.22,8,325,0.45],
  smash:['smash',2.2,1.53,5],
  chop:['slice',3.65,1.26,7],
  fish:['drive',3.85,1.25,8],
  lob:['lob',4,1.08,8]
};
const g=client(119);
for(const [name,[mode,z,y,pace,inc,lift]] of Object.entries(cases)){
  for(const hand of [1,-1]){
    const {stroke,speed,spin,flight}=launch(g,mode,z,y,pace,inc,lift,hand);
    assert.equal(stroke,name);
    assert.equal(g.P.shot.side,hand===1?'fh':'bh');
    assert.ok(!flight.net&&flight.b[0]?.side===1,name+' failed to land');
    const spec=g.run('STROKES["'+name+'"]');
    assert.ok(speed>=spec.min&&speed<=spec.max,name+' '+speed);
    assert.ok(spin* Math.sign(spec.peak)>=Math.abs(spec.spin)&&Math.abs(spin)<=Math.abs(spec.peak),name+' '+spin);
    console.log(hand>0?'FH':'BH',stroke,(speed*3.6).toFixed(1),spin.toFixed(1),flight.b[0]?.z);
  }
}

// Wrong racket face, then an adjusted reply to the very same delivery.
function legal(...args){
  const {flight:r}=launch(g,...args);
  return !r.net&&r.b[0]?.side===1;
}
assert.ok(!legal('smash',2,1.02,6));
assert.ok(!legal('smash',2,1.55,6,-300));
assert.ok(!legal('drive',2,1.10,6,-260));
assert.ok(legal('drive',2,1.10,6,-260,0.67));
assert.ok(!legal('drive',1.8,1.15,10,440));
assert.ok(legal('drive',1.8,1.15,10,440,-0.6));
assert.ok(!legal('drive',2.4,1.15,9,440,1));
assert.ok(legal('drive',2.4,1.15,9,440,0.5));
console.log('low smash, heavy cut, open block, counter-loop read ok');
