// Exercise the real pointer listeners and the solved spin, for both hands.
const assert=require('node:assert/strict');
const client=require('./client');
function feed({hand=1,locked=false,z=2.2,top=0,height=0.46,lead=0.31}={}){
  const g=client(119);
  g.NET.on=true;g.resetMatch();
  if(locked)g.document.pointerLockElement=g.cv;
  const p={x:0,y:0.76+height,z};
  Object.assign(g.ball,{p,v:{x:0,y:0,z:6},w:{x:top,y:0,z:0}});
  Object.assign(g.S,{phase:'rally',last:1,recv:true,rt:0,pHit:{...p,t:lead,top,pace:6,sideSpin:0}});
  Object.assign(g.P,{x:hand>0?-0.42:0.28,z:z+0.38,hand,hitDone:false});
  return g;
}
function finish(g,family,style){
  const q=g.P.q;
  g.event('pointerup');
  assert.equal(q.family,family);
  const lift=q.lift;
  g.keys.Space=g.keys.ShiftLeft=g.keys.KeyF=true;
  g.event('pointermove',{clientY:600,movementY:400,timeStamp:300});
  g.event('pointerdown',{button:2});
  g.prepareStroke(g.P,g.S.pHit);
  assert.equal(g.P.family,family);
  assert.equal(q.lift,lift);
  if(style)assert.equal(g.P.stroke,style);
  g.playerHit();
  assert.equal(g.P.family,family);
  if(style)assert.equal(g.P.shot.style,style);
  const {v,w}=g.ball;
  assert.ok([v.x,v.y,v.z,w.x,w.y,w.z].every(Number.isFinite));
  assert.ok((w.x*v.z-w.z*v.x)*(family==='cut'?-1:1)>0);
}
let cases=0;
for(const hand of [-1,1])for(const locked of [false,true])for(const n of [1,3,8,24])
for(const pause of [0,100,200])for(const dir of [-1,1]){
  const g=feed({hand,locked});
  g.event('pointerdown',{timeStamp:0});
  const samples=Array.from({length:n},(_,i)=>({clientX:640,clientY:360-dir*84*(i+1)/n,
    movementX:0,movementY:-dir*84/n,timeStamp:pause+45*(i+1)/n}));
  g.event('pointermove',{getCoalescedEvents:()=>samples});
  finish(g,dir>0?'top':'cut',dir>0?'loop':'push');
  cases++;
}
assert.equal(cases,96);
for(const [z,top,style] of [[1.68,440,'flick'],[1.70,235,'loop'],[2.2,235.01,'counter-loop'],[3.8,-300,'loop']]){
  const g=feed({z,top});
  g.event('pointerdown');g.event('pointermove',{clientY:293});
  finish(g,'top',style);
}
for(const z of [1.5,3.8]){
  const far=z>3;
  for(const [family,style] of [['drive','drive'],['cut',far?'chop':'push'],['guard',far?'fish':'block'],['smash','smash'],['lob','lob']]){
    const g=feed({z,top:family==='guard'?440:-330,height:0.26});
    g.keys.Space=family==='smash';g.keys.KeyF=family==='lob';
    g.event('pointerdown',{button:family==='cut'?2:0,shiftKey:family==='guard'});
    if(family==='guard'||family==='cut')g.event('pointermove',{clientY:family==='guard'?440:270});
    finish(g,family,style);
  }
}
for(const sign of [-1,1]){
  const g=feed();
  g.event('pointerdown');
  g.event('pointermove',{clientY:360+sign*21,timeStamp:10});
  assert.equal(g.P.q.family,'drive');
  g.event('pointermove',{clientY:360+sign*90,timeStamp:45});
  g.event('pointermove',{clientY:360+sign*61,timeStamp:90});
  assert.equal(g.P.q.family,sign>0?'cut':'top');
  g.event('pointermove',{clientY:360+sign*55,timeStamp:130});
  finish(g,sign>0?'top':'cut');
}
for(const lead of [-0.01,0.059,0.06,0.42,0.421]){
  const g=feed({lead});
  let packet;
  g.NET.conn={open:true,send:m=>{if(m.t==='hit')packet=m}};
  g.event('pointerdown');
  finish(g,'drive');
  assert.equal(packet.q===1,lead>=0.06&&lead<=0.42);
}
console.log(cases+'/96 gestures, variants, corrections, release lock and timing ok');
