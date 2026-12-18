// Render a slowed outgoing flight between 240 Hz physics steps. Compare
// displayed horizontal speed with the expected speed, including drag.
const assert=require('node:assert/strict');
const client=require('./client');
for(const hz of [60,144,165,240]){
  let worst=0,stops=0;
  for(const rate of [0.55,0.68,0.83,0.94]){
    const g=client(7,process.argv[2]);
    g.NET.on=true;
    g.resetMatch();
    Object.assign(g.S,{phase:'rally',last:0});
    Object.assign(g.ball.p,{x:0,y:2,z:3});
    g.ball.v.z=-10;
    g.NET.rate=rate;
    const draw=g.run('ballR');
    let z=3;
    for(let i=1;i<=Math.floor(0.3*hz);i++){
      g.advance(i*1000/hz);
      if(i>2){
        const ratio=(draw.z-z)*hz/(rate*g.run('TEMPO')*g.ball.v.z);
        worst=Math.max(worst,Math.abs(1-ratio));
        if(ratio===0)stops++;
      }
      z=draw.z;
    }
  }
  console.log(hz+' Hz, max speed error '+(100*worst).toFixed(2)+'%, stationary frames '+stops);
  if(!process.argv[2])assert.ok(worst<0.03&&stops===0);
}
