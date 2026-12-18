const assert=require('node:assert/strict');
const client=require('./client');
function table(rtt,depth){
  const g=client(119,undefined,{lag:true});
  g.NET.on=true;g.NET.rtt=rtt;
  g.resetMatch();
  Object.assign(g.S,{phase:'rally',last:0});
  Object.assign(g.P,{x:-0.42,z:1.78+depth});
  g.NET.conn={open:true,send:m=>{if(m.t==='hit')g.packet=m}};
  return g;
}
function smash(g,pace,depth){
  const p={x:0,y:1.75,z:2},t={x:0,z:-depth};
  const {v,w}=g.solveShot(p,t,pace,50,0,true);
  g.packetIn={t:'hit',m:'smash',h:1,q:1,style:'smash',b:[0,p.y,-p.z,0,v.y,-v.z,-w.x,0,0]};
  g.run('netMsgs.hit(packetIn)');
}
function reply(g,mode,lead=0.16,depth=160){
  const {S:s,P:p}=g;
  for(let i=0;i<560&&s.phase==='rally'&&s.last===1;i++){
    if(s.pHit&&!p.q&&!p.hitDone&&s.pHit.t-s.rt<=lead){
      g.keys.ShiftLeft=mode==='guard';g.keys.KeyF=mode==='lob';g.keys.Space=mode==='smash';
      g.event('pointerdown',{button:mode==='slice'?2:0,clientY:depth});
      g.event('pointerup');
    }
    g.tick();
  }
  return g.packet;
}

let contacts=0,finishes=0;
for(const rtt of [0.05,0.1,0.15,0.2,0.3]){
  for(const d of [0.35,1.35,2.8]){
    const g=table(rtt,d);g.S.assist=false;
    smash(g,20,1.52);
    const h=g.S.pHit,delay=h.t-h.bounce;
    assert.ok(delay>=0&&h.t<h.end);
    if(d===0.35)assert.ok(delay<0.12,'early intercept');
    if(d===2.8)assert.ok(delay>0.2,'late pickup');
    assert.equal(reply(g,'drive',1)?.m,'drive');
    contacts++;
  }
  for(const pace of [19,22])for(const finish of ['smash','slice']){
    const defender=table(rtt,1.6);
    defender.keys.KeyS=true;
    smash(defender,pace,1.52);
    const lob=reply(defender,'lob',0.28);
    assert.equal(lob?.m,'lob');
    defender.keys.KeyS=false;
    const back=defender.P.z;
    assert.ok(back>3.78);
    for(let i=0;i<130;i++)defender.tick();
    assert.ok(defender.P.z>=back-0.04,'stay back during lob');
    const attacker=table(rtt,3.2);
    attacker.packetIn=lob;attacker.run('netMsgs.hit(packetIn)');
    assert.ok(attacker.S.pHit?.stepIn);
    attacker.keys.KeyW=true;
    while(attacker.P.z>2.88)attacker.tick();
    attacker.keys.KeyW=false;
    const hit=reply(attacker,finish,0.22,finish==='slice'?560:128);
    assert.ok(hit,finish+' unreachable');
    if(finish==='smash')assert.equal(hit.m,'smash');
    const r=attacker.simUntil(attacker.ball,3,1);
    assert.ok(!r.net&&r.b[0]?.side===1,JSON.stringify(hit));
    if(finish==='slice')assert.ok(r.b[0].z>-0.65);
    finishes++;
  }
}
console.log({contacts,finishes});

// A click that misses the preferred tick can still catch a legal ball.
// Its original lead stays late. No second-bounce pickup is allowed.
{
  const g=table(0.3,1.35);
  g.S.assist=false;smash(g,20,1.52);
  const h=g.S.pHit;
  while(g.S.rt<h.t+0.02)g.tick();
  const late=reply(g,'drive',0);
  assert.ok(late?.m==='drive'&&late.q<0.76);
}
{
  const g=table(0.2,0.5);
  const p={x:0,y:1,z:1.75},t={x:0,z:-0.35};
  const {v,w}=g.solveShot(p,t,5,-190,0,true);
  g.packetIn={t:'hit',m:'push',style:'push',h:1,q:1,b:[0,1,-1.75,0,v.y,-v.z,-w.x,0,0]};
  g.run('netMsgs.hit(packetIn)');
  const end=g.S.pHit.end;
  while(g.S.phase==='rally'&&g.S.rt<end+0.04)g.tick();
  g.event('pointerdown');g.tick();
  assert.ok(!g.packet&&!g.P.q);
}
console.log('late contact and legal cutoff ok');

// Start the reaction clock on packet receipt, independently of the ring.
// At 300 ms RTT the 22 m/s ball can pass the ideal block before the click.
for(const rtt of [0.2,0.3])for(const pace of [19,22]){
  const g=table(rtt,0.68);
  smash(g,pace,1.55);
  const preferred=g.S.pHit.t;
  while(g.S.rt<0.205)g.tick();
  const hit=reply(g,'guard',0.3);
  assert.equal(hit?.m,'block');
  if(preferred<0.205)assert.ok(hit.q<0.8);
}
{
  const g=table(0.3,1.55);
  smash(g,20,1.52);
  g.keys.KeyF=true;
  const before=g.S.pHit.t;
  g.event('pointerdown');g.event('pointerup');
  const lead=g.P.q.lead;
  g.keys.KeyF=false;g.keys.KeyS=true;
  while(g.S.pHit&&g.S.pHit.t-g.S.rt>0.09)g.tick();
  assert.ok(g.S.pHit.t>before+0.07);
  assert.equal(g.P.q.lead,lead);
  const hand=g.P.hand;
  g.keys.KeyD=true;
  while(g.S.phase==='rally'&&g.S.last===1){g.tick();assert.equal(g.P.hand,hand)}
  assert.equal(g.packet?.m,'lob');
}
console.log('205 ms reactions, queued retreat and hand lock ok');
