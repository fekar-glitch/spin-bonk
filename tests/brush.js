const assert=require('node:assert/strict');
const client=require('./client');
function gesture(pixels,duration,pace,locked=false,steps=10,pause=0){
  const g=client(119);
  g.NET.on=true;g.resetMatch();
  if(locked)g.document.pointerLockElement=g.cv;
  Object.assign(g.P,{x:-0.42,z:2.55,hand:1,hitDone:false});
  Object.assign(g.S,{phase:'rally',last:1,recv:true,rt:0,pHit:{t:0.31}});
  g.ball.p={x:0,y:1.26,z:2.17};g.ball.v.z=pace;
  g.mouse.y=130;
  g.event('pointerdown',{timeStamp:0,clientY:130});
  const target=g.P.q.z;
  for(let i=1;i<=steps;i++){
    g.event('pointermove',{clientY:130-pixels*i/steps,movementY:-pixels/steps,movementX:0,timeStamp:pause+duration*i/steps});
  }
  g.updAim();assert.equal(g.aim.z,target);
  g.event('pointerup');
  const lift=g.P.q.lift;
  g.playerHit();
  const {v,w}=g.ball;
  return {lift,speed:Math.hypot(v.x,v.y,v.z),spin:Math.hypot(w.x,w.y,w.z),stroke:g.P.stroke};
}
for(const locked of [false,true]){
  const snap=gesture(85,45,5,locked),lazy=gesture(190,300,5,locked);
  const pressured=gesture(85,45,12,locked),partial=gesture(48,50,5,locked);
  assert.equal(snap.stroke,'loop');
  for(const pause of [0,50,100,150,200]){
    for(const n of [1,3,6,12,30])assert.deepEqual(gesture(85,45,5,locked,n,pause),snap);
    for(const n of [2,6,12,30]){
      const mid=gesture(48,50,5,locked,n,pause);
      assert.ok(Math.abs(mid.spin-partial.spin)<1e-6);
    }
  }
  let prev=gesture(14,50,5,locked);
  for(let px=15;px<=75;px++){
    const cur=gesture(px,50,5,locked);
    assert.ok(Math.abs(cur.spin-prev.spin)<24&&Math.abs(cur.speed-prev.speed)<0.4,'step at '+px);
    prev=cur;
  }
  assert.ok(snap.spin>lazy.spin+100&&snap.spin>pressured.spin+90&&snap.spin<=590);
  assert.equal(partial.stroke,'loop');
  assert.ok(snap.speed<gesture(60,50,5,locked).speed*0.96);
  console.log({locked,snap,lazy,pressured,partial});
}
const g=client();
function kick(spin){
  const b={p:{x:0,y:0.784,z:1},v:{x:0,y:-3,z:6},w:{x:spin,y:0,z:0}};
  g.stepBall(b,g.DT,[]);
  return b.v.z;
}
assert.ok(kick(500)-kick(-400)>2.35);
function dip(spin){
  const b={p:{x:0,y:1.7,z:2},v:{x:0,y:0,z:-11},w:{x:-spin,y:0,z:0}};
  for(let i=0;i<48;i++)g.freeFlight(b,g.DT);
  return b.p.y;
}
assert.ok(dip(-330)-dip(500)>0.36);
console.log('kick m/s',kick(-400),kick(500),'arc delta m',dip(-330)-dip(500));
