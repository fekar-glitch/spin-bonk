// Input, room lifecycle and local match regressions without a browser.
const assert=require('node:assert/strict');
const client=require('./client');
const g=client(731,undefined,{hash:'#soba=ab345'});
const el=id=>g.document.getElementById(id);
const click=id=>el(id).fire('click');
const key=code=>g.event('keydown',{code});
assert.equal(el('rin').value,'AB345');
assert.ok(el('menu').classList.contains('hide'));
click('rback');
key('KeyH');
assert.equal(g.S.assist,true);
g.document.exitPointerLock=()=>{g.document.pointerLockElement=null;g.event('pointerlockchange')};
g.cv.requestPointerLock=()=>{g.document.pointerLockElement=g.cv;g.event('pointerlockchange')};
click('go');
assert.equal(g.run('locked()'),true);
key('Digit3');key('KeyE');
g.event('pointerdown',{button:2});
assert.equal(g.S.serveLength,2);
assert.equal(g.S.serveSpin,-165);
assert.equal(g.S.serveMode,'slice');
g.document.exitPointerLock();
assert.equal(g.run('paused'),true);
const height=g.ball.p.y;
g.advance(50);
assert.equal(g.ball.p.y,height);
click('cont');g.advance(90);
assert.ok(g.ball.p.y>height);
g.document.exitPointerLock();click('quit');
assert.equal(g.S.phase,'menu');
g.cv.requestPointerLock(); // a late grant must be released again
assert.equal(g.run('locked()'),false);
delete g.cv.requestPointerLock;
click('go');key('Escape');
assert.equal(g.run('paused'),true);
click('cont');
for(let i=0;i<50000&&g.S.phase!=='over';i++){
  if(g.S.phase==='serve'&&!g.S.server)g.event('pointerdown');
  g.tick();
}
assert.equal(g.S.phase,'over');
console.log('CPU match',g.S.score);
click('again');
assert.equal(g.S.phase,'serve');assert.deepEqual([...g.S.score],[0,0]);
key('Escape');click('quit');click('online');
g.netUi(true);g.netStart();
key('Escape');key('KeyD');
assert.match(el('pauseTitle').textContent,/naprej/);
assert.ok(!g.keys.KeyD);
const rt=g.S.rt;
g.advance(120);assert.ok(g.S.rt>rt);
click('cont');
g.S.phase='point';g.S.score=[7,4];
g.run('netMsgs.again();nextPoint()');
assert.match(el('on').textContent,/želi revanšo/);
click('again');click('omenu');click('online');
for(const id of ['rnew','rjoin','rin'])assert.equal(el(id).disabled,false);
assert.equal(el('on').textContent,'');
g.netUi(true);g.netStart();
g.run('netMsgs.bye()');
assert.equal(g.NET.on,false);assert.equal(g.S.phase,'menu');
assert.equal(el('rnew').disabled,false);
assert.match(el('rs').textContent,/zapustil/);
click('rback');click('go');
assert.equal(g.S.phase,'serve');
console.log('link, lock, pause, rematch, room reuse and bye ok');

// Exercise the real tenth-hit counter and the next impact, including FX.
g.THREE={Vector3:class{project(){return {x:0,y:0}}}};g.cam={};
g.NET.on=true;
const packets=[];
g.NET.conn={open:true,send:m=>packets.push(m)};
for(let i=1;i<=12;i++){
  Object.assign(g.S,{phase:'rally',last:1,recv:true,serving:false,rt:0,pHit:{t:0.2}});
  g.keys.KeyD=true;g.movePlayer(g.DT);g.keys.KeyD=false;
  Object.assign(g.P,{hand:1,hitDone:false,q:{at:0,mode:'drive',dx:0,dy:0,x:0,z:-1}});
  g.ball.p={x:g.P.x+0.42,y:1.28,z:g.P.z-0.35};
  g.ball.v={x:0,y:0,z:8};g.ball.w={x:0,y:0,z:0};
  g.playerHit();
  assert.equal(g.S.jay,i===11);
}
assert.equal(packets.filter(m=>m.t==='hit'&&m.j).length,1);
assert.ok(el('jay').classList.contains('go'));
g.run('toMenu()');
assert.ok(!el('jay').classList.contains('go'));
console.log('Jay once on hit 11, clean exit');
