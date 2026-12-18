// Seeded matches against the same assisted human policy on each difficulty.
const assert=require('node:assert/strict');
const client=require('./client');
function play(diff){
  const g=client(731,process.argv[2]),s=g.S;
  s.diff=diff;g.resetMatch();
  let points=0,rally=0,chances=0,returns=0,pending=false,won=0,capped=0;
  const strokes=new Set();
  for(let i=0;i<650000&&points<60;i++){
    if(s.phase==='serve'&&!s.server)g.event('pointerdown');
    if(s.phase==='rally'&&s.last===1&&s.pHit&&!g.P.q&&!g.P.hitDone&&s.pHit.t-s.rt<=0.24){
      g.keys.Space=s.pHit.y>1.36;
      g.event('pointerdown',{clientX:points%2?365:915,clientY:240+(points%3)*55,button:!g.keys.Space&&s.rally%4===2?2:0});
      g.event('pointermove',{clientX:points%2?485:795,clientY:240+(points%3)*55});
      g.event('pointerup');g.keys.Space=false;
    }
    const before=s.last;
    if(s.phase==='rally'&&before===0&&s.recv&&!pending){chances++;pending=true}
    g.tick();
    if(before===0&&s.last===1){
      if(!pending)chances++;
      pending=true;strokes.add(g.C.shot.style);
    }
    // Censor long exchanges at 40 strokes. Count legal returns, not
    // attempts that fly long. Serve changes on every new trial.
    if(s.phase==='rally'&&s.last===1&&s.recv&&pending){
      returns++;pending=false;
    }
    if(s.phase==='point'||s.rally>=40&&s.recv){
      if(s.phase!=='point')capped++;
      if(s.phase==='point'&&!pending&&s.last===0&&s.recv)chances++;
      pending=false;points++;rally+=s.rally;won+=s.score[0];
      g.resetMatch();s.first=points%2;g.setupServe();
    }
  }
  assert.equal(points,60);
  const rate=returns/chances,mean=rally/points;
  console.log(diff,{points,mean,rate,won,capped,strokes:[...strokes]});
  return {rate,mean};
}
const results=['easy','med','hard'].map(play);
// Same seeded policy at 9d70652 gave 11.08/22.4/31.92 strokes
// (censored at 40) and legal CPU returns of 85.5/93.1/97.4%.
if(!process.argv[2]){
  for(const [i,{mean,rate}] of results.entries()){
    assert.ok(mean>=[6,11,14][i]&&mean<=[20,32,38][i],'rally regression');
    assert.ok(rate>=[0.74,0.85,0.9][i]&&rate<1,'return regression');
    if(i)assert.ok(rate>results[i-1].rate,'difficulty order');
  }
}

// Feed the CPU realistic high, short, fast, spinning and deep deliveries.
if(!process.argv[2])for(const diff of ['easy','med','hard']){
 const g=client(113),hist={};
 g.S.diff=diff;
 for(let i=0;i<180;i++){
  const [pace,spin,z,y,style,depth]=[
    [14,475,-1.62,1.14,'loop',0.4],[15,460,-1.35,1.15,'loop',1.45],
    [6,-190,-0.46,0.98,'push',0.34],[12,165,-1.51,1.25,'drive',0.85],
    [6,120,-1.47,1.05,'lob',1.1],[21,52,-1.56,1.6,'smash',2.55],
    [21,52,-1.56,1.6,'smash',1.2],[11,-360,-1.44,1.36,'chop',0.64],
    [12,180,-1.48,1.23,'drive',2.42]
  ][i%9];
  g.resetMatch();
  const p={x:0,y,z:2},sol=g.solveShot(p,{x:0,z},pace,spin,0,true);
  Object.assign(g.ball,{p,...sol});Object.assign(g.S,{phase:'rally',last:0,recv:false,rally:1});
  Object.assign(g.P,{mode:style,shot:{style}});Object.assign(g.C,{z:-1.78-depth,x:.42});
  g.afterHit(0);
  for(let t=0;t<600&&g.S.phase==='rally'&&g.S.last===0;t++)g.tick();
  const stroke=g.C.shot?.style||'miss';
  hist[stroke]=(hist[stroke]||0)+1;
 }
 for(const name of g.run('Object.keys(STROKES)'))assert.ok(hist[name],diff+' missing '+name);
 console.log(diff,'CPU feed drill',hist);
}
