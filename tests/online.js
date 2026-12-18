// node tests/online.js — deterministic PeerJS data-channel stand-in, no server.
const assert=require('node:assert/strict');
const client=require('./client');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);

function match(delay,lag=false){
  const pair=[13,44].map(seed=>client(seed,undefined,{lag})),queue=[],wire=[{},{}];
  const due=[0,0],tell=[-1,-1];
  let packet=0,dropped=0;
  const lengths=new Set(),styles=new Set(),hands=new Set();
  let tick=0,hits=0,serves=0,points=0;
  pair.forEach((g,i)=>{
    g.NET.host=i===0;
    g.netWire({
      open:true,on(type,fn){wire[i][type]=fn},
      send(m){
        // Simulate missing position samples and jitter. Keep reliable control
        // messages ordered in each direction, as on a WebRTC data channel.
        const jitter=lag?(++packet*7)%9-4:0;
        if(lag&&m.t==='pos'&&packet%5===0){dropped++;return}
        due[i]=Math.max(due[i],tick+delay+jitter);
        const shot=g.P.shot;
        queue.push({due:due[i],to:1-i,m:structuredClone(m),
          expected:m.t==='hit'?structuredClone({shot,mode:g.P.mode,ball:g.ball,rally:g.S.rally,
            spinT:g.P.spinT,spinS:g.P.spinS}):null});
        if(lag)queue.sort((a,b)=>a.due-b.due);
      }
    });
  });
  function receive({to,m,expected}){
    const g=pair[to],other=pair[1-to],s=g.S;
    wire[to].data(m);
    if(m.t==='toss'){
      assert.equal(s.phase,'toss');
      assert.equal(s.serveLength,other.S.serveLength);
      assert.equal(s.serveMode,other.S.serveMode);
      assert.equal(s.serveSpin,other.S.serveSpin);
      close(g.ball.p.x,-other.ball.p.x);
      close(s.serveT.x,-other.S.serveT.x);close(s.serveT.z,-other.S.serveT.z);
      lengths.add(s.serveLength);serves++;
    }
    if(m.t==='prep'&&m.m==='smash'&&tell[to]<0){
      assert.equal(g.C.stroke,'smash');
      assert.ok(m.left>=0.18&&m.left<=0.25);
      tell[to]=tick;
    }
    if(m.t==='hit'){
      if(!m.s&&m.m==='smash'){
        assert.ok(tell[to]>=0,'missing smash tell');
        const lead=(tick-tell[to])*g.DT;
        assert.ok(lead>=0.18&&lead<=0.27,'tell with jitter '+lead);
        tell[to]=-1;
      }
      hits++;
      assert.equal(s.last,1);
      assert.equal(s.serving,!!m.s);
      assert.equal(s.rally,expected.rally);
      assert.equal(g.C.mode,expected.mode);
      assert.deepEqual(structuredClone(g.C.shot),expected.shot);
      close(g.C.spinT,expected.spinT);close(g.C.spinS,expected.spinS);
      if(lag&&!m.s){
        for(let i=0;i<Math.round(Math.min(0.12,0.8*delay*g.DT)/g.DT);i++){
          const b=structuredClone(expected.ball),events=[];
          g.stepBall(b,g.DT,events);
          if(events.length)break;
          expected.ball=b;
        }
      }
      for(const field of ['p','v','w'])for(const axis of ['x','y','z']){
        close(g.ball[field][axis],expected.ball[field][axis]*(axis==='y'?1:-1));
      }
      if(!m.s){styles.add(g.C.shot.style);hands.add(g.C.shot.side)}
    }
    if(m.t==='point'){
      points++;
      assert.equal(s.phase,'point');
      assert.deepEqual([...s.score],[...other.S.score].reverse());
    }
  }
  for(;tick<50000;tick++){
    while(queue[0]?.due<=tick)receive(queue.shift());
    if(pair.every(g=>g.S.phase==='over'))break;
    for(const g of pair){
      if(!g.NET.on)continue;
      if(lag)g.NET.rtt=2*delay*g.DT/g.run('TEMPO'); // ticks are game time, RTT is real time
      const s=g.S;
      if(s.phase==='serve'&&s.server===0){
        g.event('keydown',{code:'Digit'+(1+points%3)});
        g.keys.KeyQ=points%2===0;
        g.event('pointerdown',{button:points%2?2:0,clientX:points%2?545:735});
        g.keys.KeyQ=false;
      }
      // Allow the third return to go unanswered so the match progresses.
      if(s.phase==='rally'&&s.last===1&&s.pHit&&!g.P.q&&!g.P.hitDone&&s.rally<3&&s.pHit.t-s.rt<=0.27
          &&(points<10||g.NET.host)){
        g.keys.KeyF=s.rally===0;
        g.keys.Space=s.rally===1;
        g.event('pointerdown',{clientX:points%2?480:800,clientY:270,button:s.rally===2?2:0});
        g.event('pointermove',{clientX:635,clientY:245});
        g.event('pointerup');
        g.keys.KeyF=g.keys.Space=false;
      }
      g.keepPrev();g.tick();g.smooth(g.DT);
    }
  }
  assert.ok(tick<50000,'match stalled '+JSON.stringify(pair.map(g=>[g.S.phase,g.S.score])));
  assert.equal(points,serves);
  assert.equal(lengths.size,3);
  assert.equal(hands.size,2);
  assert.ok(styles.has('lob')&&styles.has('smash'));
  if(lag)assert.ok(dropped>0);
  console.log({delay,lag,dropped,points,hits,styles:[...styles],scores:pair.map(g=>g.S.score)});
  for(const g of pair)g.netAgain();
  while(queue.length)receive(queue.shift());
  for(const g of pair){
    assert.equal(g.S.phase,'serve');assert.deepEqual([...g.S.score],[0,0]);
    assert.equal(g.S.server,g.NET.host?1:0);
    assert.ok(!g.NET.want&&!g.NET.theirs);
  }
  pair[1].run('toMenu()');
  while(queue.length)receive(queue.shift());
  for(const g of pair){assert.equal(g.NET.on,false);assert.equal(g.S.phase,'menu')}
}
for(const delay of [1,8,24])match(delay);
// Delay is one way in 240 Hz ticks. Cover 50/100/150/200/300 ms RTT,
// plus 300 ms each way as a stress case.
for(const delay of [6,12,18,24,36,72])match(delay,true);
{
  // lag split: the friend's return starts 40 % of the round trip further along its path (at most 0.12 s), without crossing a bounce
  const g=client(7);g.run('netAhead=function(){return clamp(NET.rtt*0.4,0,0.12)}');g.NET.rtt=0.2;
  g.ball.p={x:0,y:1,z:-1.5};g.ball.v={x:0,y:0,z:8};g.ball.w={x:0,y:0,z:0};
  g.run('netForward(netAhead())');
  assert.ok(Math.abs(g.ball.p.z-(-1.5+8*0.08))<0.06,'advanced '+g.ball.p.z);
  console.log('lag split ok',g.ball.p.z.toFixed(3));
}
