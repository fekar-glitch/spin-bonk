// Two independent clients with the same timing, footwork and serve policy.
// Swap the starting server and alternate sides, with seeded noise.
const assert=require('node:assert/strict');
const client=require('./client');
function play(threshold){
  const pair=[client(731),client(376)];
  const wire=[],scores=[0,0],shots=[0,0],faults=[0,0],kinds=new Set();
  for(const [i,g] of pair.entries()){
    g.NET.on=true;g.NET.rtt=0;
    g.NET.conn={open:true,send:m=>{if(m.t!=='pos')wire.push({i:1-i,m})}};
    g.receive=g.run('m=>netMsgs[m.t](m)');
  }
  let draws=0,smashes=0;
  for(let trial=0;trial<80;trial++){
    const smart=trial%2,server=(trial>>1)%2;
    for(const [i,g] of pair.entries()){
      g.NET.first=i===server?0:1;g.resetMatch();
      g.keys.Space=false;
    }
    pair[server].event('pointerdown',{button:trial%8<4?0:2,clientX:trial%16<8?520:760,clientY:240});
    let turn=0;
    for(let frame=0;frame<10000;frame++){
      while(wire.length){
        const {i,m}=wire.shift();
        pair[i].receive(m);
      }
      if(pair.some(g=>g.S.phase==='point'))break;
      for(const [i,g] of pair.entries()){
        const {S:s,P:p}=g,h=s.pHit;
        if(s.phase==='rally'&&s.last===1&&h&&!p.hitDone&&!p.q&&h.t-s.rt<=0.018+((trial*17+s.rally*13)%23)*0.012){
          const varied=i===smart;
          const n=(trial+turn)%6;
          if(varied)turn++;
          const cut=varied&&(n===0||n===2);
          const x=varied?[390,830,880,640,450,730][n]:trial%8<4?400:880;
          const y=varied?[185,220,500,260,150,155][n]:145;
          g.keys.KeyF=varied&&n===5;g.keys.Space=!varied&&h.y>=0.76+threshold;
          g.event('pointerdown',{button:cut?2:0,clientX:x,clientY:y,timeStamp:0});
          if(varied){
            const dy=cut?75:h.top>270?-65:n===3?0:-90;
            g.event('pointermove',{clientX:x+(n===0?36:0),clientY:y+dy,timeStamp:50});
          }
          g.event('pointerup');g.keys.Space=g.keys.KeyF=false;
        }
        const before=s.last;
        g.tick();
        if(before===1&&s.last===0){
          shots[i===smart?0:1]++;
          if(i===smart)kinds.add(p.stroke);
          else if(p.stroke==='smash')smashes++;
        }
      }
    }
    wire.length=0;
    const judge=pair.find(g=>g.S.phase==='point'&&g.S.last===1);
    if(!judge){draws++;continue}
    const judgeIndex=pair.indexOf(judge);
    const winner=judge.S.score[0]?judgeIndex:1-judgeIndex;
    scores[winner===smart?0:1]++;
    if(judge.S.score[0]&&!judge.S.recv)faults[judgeIndex===smart?1:0]++;
  }
  const rate=faults[1]/shots[1];
  assert.ok(smashes>0);
  if(threshold>0)assert.ok(smashes<shots[1]&&kinds.size>=4);
  console.log({threshold,scores,draws,shots,smashes,faults,rate,kinds:[...kinds]});
  return {scores,draws,rate};
}
const selective=play(0.44),spam=play(0);
for(const result of [selective,spam]){
  assert.ok(result.scores[0]>=56,'varied bot should win at least 70%');
  assert.ok(result.draws<4);
}
assert.ok(spam.rate>selective.rate+0.15,'greater ambition should increase errors');

