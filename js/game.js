// Spin Bonk: game state, rules, CPU, input, audio, loop. OWNER: Claude.
// Classic script: top-level names are shared with the other js/*.js files.
const mkP=(z,rot,col,band)=>({step:'adjust',band:'attack',recovery:0.22,recoverLeft:0,swingEnd:SW,load:0,stroke:'drive',variant:'set',spinT:0,spinS:0,x:0,z,vx:0,vz:0,swingT:-1,hand:1,mode:'drive',hitDone:true,hop:0,sq:0,plan:null,el:0,react:0,guy:makeGuy(col,band,rot)});
const P=mkP(2.0+ZX,Math.PI,0x3fb8ff,0xffe14d),C=mkP(-2.0-ZX,0,0xff8a3d,0x8a7dff),PL=[P,C];

// ================= GAME STATE =================
const ball={p:{x:0,y:TY+0.4,z:0},v:{x:0,y:0,z:0},w:{x:0,y:0,z:0}};
const S={phase:'menu',score:[0,0],server:0,first:0,last:-1,serving:false,own:false,recv:false,timer:0,stall:0,assist:true,diff:'med',serveMode:'drive',serveT:null,pHit:null,pHint:1,rt:0,drag:null,netHit:false,csx:0,rally:0,jay:false};
// CPU: spd run speed, q shot quality, react/after reaction and contact delay, pace shot speed factor, place how often it aims away from the player, read how well it handles your spin
const DIFFS={easy:{spd:3,q:0.48,react:0.28,after:0.24,pace:0.85,place:0,read:0.04},med:{spd:3.9,q:0.65,react:0.15,after:0.2,pace:1.1,place:0.45,read:0.41},hard:{spd:4.5,q:0.75,react:0.07,after:0.17,pace:1.25,place:0.7,read:0.62}};
const RUN=4,REACH=1.05; // player auto-run speed and sideways reach
const DIFF=()=>DIFFS[S.diff]||DIFFS.med;

// Render positions between physics ticks, so movement is smooth at any screen refresh rate. visuals.js draws these.
const ballR={x:0,y:TY+0.4,z:0},ballOff={x:0,y:0,z:0},prevB={x:0,y:TY+0.4,z:0}; // ballOff: online correction that fades out
const impactPos={x:0,y:0,z:0};
let showImpact=false;
for(const p of PL){p.rx=p.ox=p.x;p.rz=p.oz=p.z}
function keepPrev(){const b=ball.p;prevB.x=b.x;prevB.y=b.y;prevB.z=b.z;for(const p of PL){p.ox=p.x;p.oz=p.z}}
// The outgoing ball has a fractional clock of its own. A skipped physics
// step must not freeze the ball for a frame. Look ahead by < 1 tick only.
function flightFraction(k){
  return NET.on&&S.phase==='rally'&&S.last===0?NET.acc-(1-k)*NET.rate:k-1;
}
function flightCoord(a,t){
  const b=ball.p[a];
  return b+t*(t>0?ball.v[a]*DT:b-prevB[a]);
}
function smooth(dt){
  const b=ball.p,k=clamp(acc/DT,0,1),f=Math.exp(-16*dt),jump=Math.abs(b.x-prevB.x)+Math.abs(b.y-prevB.y)+Math.abs(b.z-prevB.z)>0.5;
  // Show the actual contact even if a frame spans several simulation
  // ticks. Blend out the fractional frame of delay over the next flight.
  const contact=showImpact&&!jump&&S.phase==='rally',fraction=flightFraction(k);
  for(const a of['x','y','z']){
    const pos=jump?b[a]:flightCoord(a,fraction);
    ballOff[a]=contact?impactPos[a]-pos:ballOff[a]*f;
    ballR[a]=pos+ballOff[a];
  }
  showImpact=false;
  for(const p of PL){const j=Math.abs(p.x-p.ox)+Math.abs(p.z-p.oz)>0.5;p.rx=j?p.x:p.ox+(p.x-p.ox)*k;p.rz=j?p.z:p.oz+(p.z-p.oz)*k}
}

// input
const keys={};
addEventListener('keydown',e=>{
  if(!playing()||paused||e.target?.tagName==='INPUT')return;
  keys[e.code]=true;
  if(e.code==='Space'||e.key==='Alt'||e.code.startsWith('Arrow'))e.preventDefault();
  if(e.code==='Escape'&&!locked())setPause(true);
  if(e.code==='KeyH'&&!e.repeat){S.assist=!S.assist;updChips()}
});
addEventListener('keyup',e=>{keys[e.code]=false;if(playing()&&!paused&&e.key==='Alt')e.preventDefault()});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;if(P.q)P.q.held=false});
cv.addEventListener('contextmenu',e=>e.preventDefault());
// Aim: screen distance maps evenly onto the far half (same cm per pixel in x and z), independent of camera perspective.
// After a click the target stays locked; dragging with the button held only adds spin.
const aim={x:0,z:-0.9},AIMPX=0.45,DRAGDEAD=10;
const mouse={x:innerWidth/2,y:innerHeight/2};
addEventListener('resize',()=>{
  const scale=AIMPX*innerHeight/(HW-0.08);
  mouse.x=innerWidth/2+aim.x*scale;
  mouse.y=innerHeight/2+(aim.z+0.72+ZX/2)*scale;
});
// Pointer lock keeps the mouse inside the game; where the browser refuses it, normal mouse position is used.
const SENS=0.864; // mouse speed while locked
let paused=false,hadLock=false;
const locked=()=>document.pointerLockElement===cv;
const playing=()=>S.phase!=='menu'&&S.phase!=='over';
function lockMouse(){if(locked()||!cv.requestPointerLock)return;try{const r=cv.requestPointerLock();if(r&&r.catch)r.catch(()=>{})}catch(e){}}
function setPause(on){
  paused=on;$('pause').classList.toggle('hide',!on);
  if(on){
    $('pauseTitle').textContent=NET.on?'Spletna igra teče naprej':'Pavza';
    $('pauseHint').textContent=NET.on?'Miška je sproščena. Prijatelj lahko medtem igra in osvaja točke.':'Miška je sproščena. Klikni Nadaljuj za vrnitev v igro.';
    if(P.q)P.q.held=false;
  }
  for(const k in keys)keys[k]=false;
}
function releaseMouse(){
  hadLock=false;
  if(locked())document.exitPointerLock();
}
document.addEventListener('pointerlockchange',()=>{
  if(locked()){
    if(!playing()||paused)releaseMouse();
    else hadLock=true;
  }else{
    if(hadLock&&playing())setPause(true);
    hadLock=false;
  }
});
function resume(){setPause(false);lockMouse()}
function trackMouse(e){
  if(locked()){
    // virtual cursor, stopped at the edge of the aiming area so it never has to travel back
    const r=AIMPX*innerHeight,k=(HW-0.08)/r,cy=innerHeight/2;
    mouse.x=clamp(mouse.x+e.movementX*SENS,innerWidth/2-r,innerWidth/2+r);
    mouse.y=clamp(mouse.y+e.movementY*SENS,cy+(0.72+ZX/2-HL+0.08)/k,cy+(0.57+ZX/2)/k);
  }else{mouse.x=e.clientX;mouse.y=e.clientY}
}
addEventListener('pointermove',e=>{
  if(paused||!playing())return;
  const samples=P.q?.held&&e.getCoalescedEvents?.();
  if(samples?.length){
    for(const sample of samples)brushMove(sample);
    return;
  }
  brushMove(e);
});
function brushMove(e){
  // Brushing the ball must not displace the virtual aim for the next shot.
  if(locked()&&P.q?.held){sampleBrush(P.q,e.movementX,e.movementY,e.timeStamp);return}
  const ox=mouse.x,oy=mouse.y;trackMouse(e);
  if(P.q?.held)sampleBrush(P.q,mouse.x-ox,mouse.y-oy,e.timeStamp);
}
for(const n of['pointerup','pointercancel'])addEventListener(n,()=>{if(P.q)P.q.held=false});
function updAim(){
  cv.style.cursor=playing()?'none':'';
  if(P.q){aim.x=P.q.x;aim.z=P.q.z;return}
  const k=(HW-0.08)/(AIMPX*innerHeight);
  aim.x=clamp((mouse.x-innerWidth/2)*k,-HW+0.08,HW-0.08);aim.z=clamp(-0.72-ZX/2+(mouse.y-innerHeight/2)*k,-HL+0.08,-0.15);
}
// The first delta has no observable start time. Infer one event interval
// from the moving samples only. A single coalesced event gets a 45 ms
// stroke, independent of how long the button was held before moving.
const smoothBrush=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
function sampleBrush(q,dx,dy,stamp){
  dx=dx||0;dy=dy||0;
  if(!q.held||!dx&&!dy)return;
  const now=stamp??performance.now();
  let a=q.segment;
  // Measure a reversal from the turning point. Ignore tremor until the
  // new direction clears the wider threshold, even if it is slower.
  if(!a||now-a.last>65||dy*a.y<0&&Math.abs(a.y)>4||
      dx*a.x<0&&Math.abs(a.x)>4&&Math.abs(a.x)>Math.abs(a.y)){
    a=q.segment={x:0,y:0,first:now,n:0};
  }
  a.x+=dx;a.y+=dy;a.last=now;a.n++;
  const dir=-Math.sign(a.y),vertical=Math.abs(a.y);
  const reverse=dir*(q.dir||0)<0;
  const threshold=reverse?30:22;
  if(vertical>=threshold){
    q.dir=dir;
    if(q.mode==='drive')q.family=dir>0?'top':'cut';
  }else if(reverse||q.dir&&vertical<22&&Math.abs(a.x)<22)return;
  const length=Math.hypot(a.x,a.y);
  const ms=a.n===1?45:Math.max(40,(now-a.first)*a.n/(a.n-1));
  const strength=smoothBrush((length/ms-DRAGDEAD/Math.min(ms,60))/1.65);
  q.lift=-a.y*strength/(length||1);
  q.curve=-a.x*strength/(length||1);
  // A short opening starts with drive physics. A long but slow drag
  // also stays light. Neither the name change nor a pause charges power.
  q.blend=smoothBrush((vertical-22)/38)*smoothBrush((Math.abs(q.lift)-0.16)/0.39);
}
const sideIn=()=>(keys.KeyQ?1:0)-(keys.KeyE?1:0);
const brushSide=q=>(q?.side??sideIn())*230+(q?.curve||0)*360;
function brushedTop(mode,base,drag){
  if(mode==='lob')return base+0.35*drag;
  if(mode==='push'||mode==='chop')drag=-Math.abs(drag);
  const peak=STROKES[mode].peak*turn;
  const room=Math.max(1,(drag*peak>0?Math.abs(peak):SPIN_LIMIT)-Math.sign(drag)*base);
  const gain=mode==='loop'||mode==='counter-loop'?0.60:
    mode==='drive'&&drag<0?1.45:1;
  return base+room*Math.tanh(gain*drag/room);
}
function curMode(e){
  if(S.phase==='rally'&&keys.KeyF)return 'lob';
  if(e?.shiftKey||keys.ShiftLeft||keys.ShiftRight)return S.phase==='rally'&&S.last===1&&S.pHit&&!P.hitDone?'guard':'slice';
  if(e?.altKey||keys.AltLeft||keys.AltRight||keys.Space)return 'smash';
  return 'drive';
}
cv.addEventListener('pointerdown',e=>{
  if(paused||e.button!==0&&e.button!==2)return;e.preventDefault();audio();if(playing())lockMouse();
  let mode=curMode(e);if(e.button===2&&mode==='drive')mode='slice';
  if(S.phase==='serve'&&S.server===0){if(!locked())trackMouse(e);updAim();holdBall();startToss(0,mode);return}
  if(S.phase==='rally'&&S.last===1&&!P.hitDone&&!P.q&&S.pHit){
    if(!locked())trackMouse(e);
    updAim();
    if(e.button===2)mode='cut';
    P.q={family:mode,dir:0,blend:0,at:S.rt,lead:S.pHit.t-S.rt,mode,side:sideIn(),x:aim.x,z:aim.z,held:true,lift:0,curve:0};
    prepareStroke(P,S.pHit);
  }
});

// audio
let AC=null;
function audio(){if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==='suspended')AC.resume().catch(()=>{})}
function snd(f,d,type,vol,f2){if(!AC)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(vol||0.2,t);g.gain.exponentialRampToValueAtTime(0.0001,t+d);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+d+0.03)}
const SFX={
  table:v=>snd(1500+rnd(-80,80),0.06,'triangle',Math.min(0.3,0.08+v*0.03),800),
  paddle:(v=9)=>{const k=clamp(v/9,0.6,1.5);snd(520*k,0.08,'square',0.09*k,260);snd(1200*k,0.03,'triangle',0.12*k)},
  clean:m=>{
    const f=m==='smash'?760:m==='chop'?1850:m==='counter-loop'?2250:m==='loop'?1560:0;
    if(f)snd(f,0.065,'triangle',0.085,m==='chop'?790:f*1.35);
  },
  // Crowd roar: filtered noise from one shared buffer.
  roar:(p=0.5,d=1)=>{
    if(!AC)return;
    if(!SFX.noise){const n=AC.sampleRate*3,b=AC.createBuffer(1,n,AC.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=Math.random()*2-1;SFX.noise=b}
    const t=AC.currentTime,src=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();
    src.buffer=SFX.noise;f.type='bandpass';f.frequency.value=650+450*p;f.Q.value=0.7;
    g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.03+0.12*p,t+0.15);
    g.gain.exponentialRampToValueAtTime(0.0001,t+d);
    src.connect(f);f.connect(g);g.connect(AC.destination);src.start(t,Math.random()*1.5);src.stop(t+d+0.05);
  },
  ignite:()=>{snd(220,0.35,'sawtooth',0.07,900);snd(1400,0.25,'triangle',0.05,500)},
  smash:()=>{snd(180,0.3,'sawtooth',0.18,50);snd(900,0.08,'square',0.1,300)},
  net:()=>snd(140,0.25,'sine',0.3,70),cord:()=>snd(320,0.4,'sine',0.25,1100),
  floor:()=>snd(700,0.08,'triangle',0.12,350),whiff:()=>snd(300,0.15,'sine',0.05,120),
  point:w=>(w?[523,659,784]:[392,330,262]).forEach((f,i)=>setTimeout(()=>snd(f,0.18,'triangle',0.15),i*90))
};

// ui
function updScore(){$('s0').textContent=S.score[0];$('s1').textContent=S.score[1];const live=S.phase!=='menu'&&S.phase!=='over';$('b0').classList.toggle('srv',live&&S.server===0);$('b1').classList.toggle('srv',live&&S.server===1)}
function updChips(){$('as').textContent='Pomoč: '+(S.assist?'vklop':'izklop')}
let msgT=0;
function msg(a,b,t){$('m1').textContent=a||'';$('m2').textContent=b||'';$('msg').classList.toggle('serve',S.phase==='serve');$('msg').style.opacity=1;msgT=t||0}
function pop(txt,sub,col){const el=$('pop');el.textContent=txt;if(sub){const s=document.createElement('small');s.textContent=sub;el.append(s)}el.style.color=col;el.classList.remove('go');void el.offsetWidth;el.classList.add('go')}

// optional visual hooks from visuals.js: fxHit(k,mode,q), fxBounce(x,z,vn), fxPoint(w)
const fx=(n,...a)=>{const f=window[n];if(typeof f==='function')f(...a)};

// ================= RULES / FLOW =================
const serverFor=()=>{const[a,b]=S.score,t=a+b;return a>=6&&b>=6?(S.first+t)%2:(S.first+Math.floor(t/2))%2};
function setupServe(){
  showImpact=false;ballOff.x=ballOff.y=ballOff.z=0;wheelTotal=0;
  S.server=serverFor();S.phase='serve';S.timer=1.1;S.last=-1;S.serving=S.recv=S.own=false;S.stall=0;S.rally=0;S.jay=false;S.csx=rnd(-0.4,0.4);C.plan=null;C.mode='drive';marker.visible=false;th.length=0;holdBall();
  P.load=C.load=P.recoverLeft=C.recoverLeft=0;P.swingEnd=C.swingEnd=SW;P.readX=C.readX=null;P.q=null;S.pHit=null;S.preview=null;S.waitServe=false;
  if(S.server===0)servePrompt();else msg(NET.on?'Servira prijatelj':'Servira CPU','',1.2);
  updScore();
}
function holdBall(){
  const k=S.server,p=PL[k];
  ball.p.x=clamp(p.x+(k===0?0.3:-0.3),-0.65-WX,0.65+WX);
  ball.p.y=TY+0.16;ball.p.z=k===0?HL+0.14:-(HL+0.14);
  ball.v.x=ball.v.y=ball.v.z=ball.w.x=ball.w.y=ball.w.z=0;
}
let serveLength=1;
function servePrompt(){
  msg('Tvoj servis · '+['kratek','po meri','dolg'][serveLength],
    '1 kratek · 2 z miško · 3 dolg · kolešček za menjavo · desni klik za rez · Q levo / E desno');
}
function setLength(n){
  if(S.phase!=='serve'||S.server!==0||paused)return;
  serveLength=clamp(n,0,2);servePrompt();
}
let wheelTotal=0,wheelTime=-Infinity;
cv.addEventListener('wheel',e=>{
  if(S.phase!=='serve'||S.server!==0||paused||!e.deltaY)return;
  e.preventDefault();
  // Accumulate small trackpad events instead of skipping the middle preset.
  if(e.timeStamp-wheelTime>180||wheelTotal*e.deltaY<0)wheelTotal=0;
  wheelTime=e.timeStamp;
  wheelTotal+=e.deltaY*(e.deltaMode?40:1);
  if(Math.abs(wheelTotal)>=40){setLength(serveLength-Math.sign(wheelTotal));wheelTotal=0}
},{passive:false});
addEventListener('keydown',e=>{if(/^Digit[123]$/.test(e.code))setLength(Number(e.code.slice(-1))-1)});
const serveZ=()=>serveLength===0?-0.55:serveLength===2?-HL+0.24:Math.min(aim.z,-0.5);
const serveTop=mode=>mode==='slice'?-170:mode==='smash'?135:90;
function serveSolution(k,pos){
  return (k===0?playerServe:solveServe)(pos,S.serveT,serveTop(S.serveMode),S.serveSpin,S.serveLength);
}
function tossContact(b){
  const c=cloneB(b);
  c.v.y=2.8;
  do{stepBall(c,DT)}while(c.v.y>=0||c.p.y>TY+0.3);
  return c.p;
}
let serveGuide=null;
function firstBounce(mode){
  const x=aim.x,z=serveZ(),spin=sideIn()*165,origin=ball.p.x;
  const g=serveGuide;
  if(!g||g.x!==x||g.z!==z||g.origin!==origin||g.spin!==spin||g.mode!==mode||g.length!==serveLength){
    const sol=playerServe(tossContact(ball),{x,z},serveTop(mode),spin,serveLength);
    serveGuide={x,z,origin,spin,mode,length:serveLength,bounce:sol.bounces[0]};
  }
  return serveGuide.bounce;
}
function startToss(k,mode,remote=null){
  S.phase='toss';S.serveMode=mode;
  S.waitServe=false;
  S.serveLength=k===0?serveLength:remote?.length??1;
  S.serveT=remote?.target??(k===0?{x:aim.x,z:serveZ()}:{x:rnd(-0.55-WX,0.55+WX),z:rnd(0.45,1.15+ZX)});
  S.serveSpin=k===0?sideIn()*165:remote?.spin??rnd(-120,120);
  holdBall();
  if(remote)ball.p.x=remote.origin;
  ball.v={x:0,y:2.8,z:0};msg('','',0.01);
  if(!remote){
    if(NET.on)netSend({t:'toss',m:mode,len:S.serveLength,x:S.serveT.x,z:S.serveT.z,spin:S.serveSpin,origin:ball.p.x});
    S.preview=serveSolution(k,tossContact(ball));
  }
}
function strikeServe(){
  const k=S.server,m=S.serveMode,sol=S.preview||serveSolution(k,ball.p);
  S.preview=null;
  ball.v={...sol.v};ball.w={...sol.w};
  S.phase='rally';S.serving=true;S.own=false;S.recv=false;S.last=k;S.netHit=false;S.rt=0;
  const p=PL[k];p.shot=null;p.mode=m;p.swingT=0.12;p.hand=1;p.hitDone=true;p.sq=1;
  recordSpin(p);SFX.paddle();fx('fxHit',k,'serve',1);if(NET.on)netHit(m,1,1,true);afterHit(k);
}
function recordSpin(p){
  const {w,v}=ball,hv=Math.hypot(v.x,v.z)||1;
  p.spinT=clamp((w.x*v.z-w.z*v.x)/hv/SPIN_LIMIT,-1,1);
  p.spinS=clamp(w.y/SPIN_LIMIT,-1,1);
}
// Only one incoming flight at a time. Cache every legal tick, including the
// bounce itself. A post-bounce topspin kick can pass the bat in < 100 ms.
const SAMPLE=7,returns=new Float64Array(SAMPLE*720);
let returnCount=0;
function predict(side,after,retreat=false){
  const c=cloneB(ball),ev=[],sign=side?-1:1;
  let bt=0,bx,bz;
  returnCount=0;
  for(let i=1;i<=720;i++){
    ev.length=0;stepBall(c,DT,ev);
    const e=ev[0];
    if(e?.t==='floor'||bt&&e?.t==='table'||!S.serving&&e?.t==='table'&&e.side!==side)break;
    if(e?.t==='table'&&e.side===side){bt=i*DT;bx=e.x;bz=e.z}
    if(!bt)continue;
    const {p,v,w}=c;
    if(p.y<0.22||p.z*sign>HL+3.6+0.65)break;
    if(p.y>TY+1.5||p.y<TY-0.12&&Math.abs(p.z)<=HL+0.08&&Math.abs(p.x)<=HW+0.08)continue;
    const j=returnCount++*SAMPLE,hv=Math.hypot(v.x,v.z)||1;
    returns[j]=p.x;returns[j+1]=p.y;returns[j+2]=p.z;returns[j+3]=i*DT;
    returns[j+4]=hv;returns[j+5]=(w.x*v.z-w.z*v.x)/hv;returns[j+6]=w.y;
  }
  if(!returnCount)return null;
  const h={high:!S.serving&&PL[1-side].mode==='lob',bounce:bt,end:returns[(returnCount-1)*SAMPLE+3],preferred:bt+after};
  chooseReturn(h,side,retreat);
  return {x:bx,z:bz,hit:h};
}
function chooseReturn(h,side,retreat){
  const p=side?C:P,sign=side?-1:1,now=side?0:S.rt;
  const ix=side?0:inputX(),iz=side?0:inputZ(),manual=ix||iz;
  const run=side&&!NET.on?DIFF().spd:RUN,reaction=side&&!NET.on?DIFF().react:0.08;
  let best=Infinity,index=-1;
  for(let j=0;j<returnCount*SAMPLE;j+=SAMPLE){
    const t=returns[j+3],left=t-now;
    if(left<DT-1e-7||h.t!==undefined&&left<0.09)continue;
    const z=returns[j+2]*sign,y=returns[j+1];
    let depth=p.z*sign;
    if(retreat)depth+=run*Math.max(0,left-0.13);
    else if(manual)depth+=projectMove('z',left);
    depth=clamp(depth,HL+0.08,HL+3.6);
    const dx=Math.abs(returns[j]-p.x-(manual?projectMove('x',left):0));
    const front=depth-z,assist=side||!manual&&S.assist;
    const travel=assist?run*Math.max(0,left-reaction):0;
    const gap=Math.max(0,dx-REACH,front-1.35,-front-0.65);
    // Prefer a set stance at the chosen depth. A higher contact is worth
    // a small adjustment, especially for stepping into a lob.
    const cost=20*Math.max(0,gap-travel)+gap*2+Math.abs(front-0.38)
      +Math.max(0,TY+(h.high?0.76:0.29)-y)*(h.high?3.8:2.6)+Math.max(0,Math.abs(y-TY-0.75)-0.44)*0.45
      +Math.abs(t-h.preferred)*(side&&!retreat?1.9:0.55)
      +Math.max(0,0.22-t)*3;
    if(cost<best){best=cost;index=j}
  }
  if(index<0)return;
  h.x=returns[index];h.y=returns[index+1];h.z=returns[index+2];h.t=returns[index+3];
  h.pace=returns[index+4];h.top=returns[index+5];h.sideSpin=returns[index+6];
  if(!side)h.stepIn=P.z-h.z>1.12&&h.t-now>0.22;
}
function adjustReturn(h){
  // Keep the ring stable and the final hand lock intact. Rescore on
  // movement, including a retreat begun after queuing a return.
  if(h.t-S.rt<=0.09)return;
  const ix=inputX(),iz=inputZ();
  // Rescore the cached samples at 80 Hz or immediately on a direction
  // change. Preserve the final 90 ms even if the new choice is earlier.
  if((ix||iz||P.release>0)&&(ix!==h.ix||iz!==h.iz||S.rt>=h.next)){
    chooseReturn(h,0,false);
    h.ix=ix;h.iz=iz;h.next=S.rt+3*DT;
  }
}
// Predict the support position from movement intent. Start BH in the dead band.
function prepareHand(p,h,left,fresh=false){
  if(!fresh&&left<=0.09)return;
  const speed=Math.hypot(p.vx,p.vz),t=Math.min(left,speed/BRAKE);
  const x=p===P?clamp(P.x+projectMove('x',Math.min(left,0.12)),-2.4-WX,2.4+WX):
    p.x+p.vx*t*(1-0.5*BRAKE*t/(speed||1));
  const d=(h.x-x)*(p===P?1:-1);
  p.hand=d>0.18?1:d<0.05||fresh?-1:p.hand;
  if(p===P)S.pHint=p.hand;
}
const offset=hand=>hand===1?0.42:-0.28;
function inReach(p,b){
  const d=(b.x-p.x)*(p===P?1:-1);
  const front=(p.z-b.z)*(p===P?1:-1);
  const low=Math.abs(b.z)>HL+0.08||Math.abs(b.x)>HW+0.08;
  return front>=-0.65&&front<=1.35&&Math.abs(d)<=REACH&&d*p.hand>=-0.45&&b.y>=(low?0.22:TY-0.12)&&b.y<=TY+1.5;
}
// An unexpected change of length, direction or rotation costs a fraction
// of a split step. This delays assistance only. Manual input stays live.
function readFlight(p,r){
  const h=r.hit;
  const change=p.readX==null?0:Math.abs(r.x-p.readX)*0.46+Math.abs(r.z-p.readZ)*0.64+Math.abs(h.top-p.readTop)*0.0015;
  p.readX=r.x;p.readZ=r.z;p.readTop=h.top;
  return 0.095*clamp(change-0.42,0,1);
}
function planCpu(){
  const D=DIFF(),pressure=!S.serving&&P.shot?.style==='smash'&&Math.hypot(ball.v.x,ball.v.z)>12;
  const r=predict(1,D.after,pressure);if(!r){C.plan=null;return}const h=r.hit;
  prepareHand(C,h,h.t,true);
  C.plan=h;C.retreat=pressure;C.el=S.serving?-DT:0;C.react=(pressure?D.react*0.4:D.react*rnd(0.8,1.3))+readFlight(C,r)*(1-D.read);
  // Commit to an intent during preparation, before the opponent sees it.
  const counter=pressure&&C.z<-HL-2.4&&Math.abs(h.x-C.x)<0.65&&Math.random()<D.q;
  const cut=pressure&&!counter&&Math.abs(h.z)>HL+1.12&&Math.random()<0.27;
  const rushed=S.rally>0&&h.pace>6&&Math.random()<(1-D.q)*0.22;
  const lift=h.top<-60||Math.random()<(h.top>235?0.34+D.read*0.58:0.16);
  const depth=Math.abs(h.z)+0.3-HL;
  C.mode=cut?'cut':pressure&&!counter||rushed?'lob':
    h.y>TY+0.46&&h.top>-135&&Math.random()<0.68?'smash':
    !counter&&Math.random()<(h.top<-60?0.57:0.19)?'cut':
    lift||Math.abs(h.z)<HL-0.09?'top':
    h.pace>7.5||h.top>285||depth>=2?'guard':'drive';
  C.lift=C.mode==='top'?0.45+D.q*0.35:C.mode==='guard'&&h.top>280?-0.58*D.read:0;
  C.hitDone=false;prepareStroke(C,h);
}
function afterHit(k){
  showImpact=k===0||!NET.on;
  if(showImpact)Object.assign(impactPos,ball.p);
  S.rt=0;P.q=null;P.hitDone=k===1?false:true;
  if(k===0){if(NET.on)netFlight();else planCpu();marker.visible=false;S.pHit=null}
  else{
    const r=predict(0,0.17);
    if(r){
      S.pHit=r.hit;P.readDelay=readFlight(P,r);prepareHand(P,r.hit,r.hit.t,true);prepareStroke(P,r.hit);
      marker.position.set(r.x,TY+0.003,r.z);marker.visible=true;
    }
    else{S.pHit=null;marker.visible=false}
  }
}
const canHit=k=>S.phase==='rally'&&S.last===1-k&&S.recv&&!S.serving;
// Keep intent (button) separate from the resolved stroke. Preview uses the
// cached contact sample, impact uses the same decision with the final pose.
function selectStroke(p,b,family,inc){
  const sign=p===P?1:-1,depth=Math.abs(p.z)-HL,away=sign*p.vz;
  const front=(p.z-b.z)*sign,d=Math.abs((b.x-p.x)*sign-offset(p.hand));
  const short=Math.abs(b.z)<HL-0.09,band=depthBand(depth);
  p.variant=band==='emergency'||d>0.62||front>0.94||front<-0.28||b.y<TY-0.12?'emergency':
    away>0.85?'back':away<-0.85?'forward':band==='defence'||b.y<TY+0.10?'defensive':'set';
  if(family==='top')return short?'flick':inc>235?'counter-loop':'loop';
  if(family==='cut')return depth>1.3?'chop':'push';
  if(family==='guard')return depth>1.15?'fish':'block';
  return family==='smash'||family==='lob'?family:'drive';
}
function prepareStroke(p,h){
  p.family=p===P?p.q?.family||curMode():p.mode;
  p.stroke=selectStroke(p,h,p.family,h.top||0);
}
function baseSpin(m,q,inc){
  const spec=STROKES[m];
  // A block borrows the incoming rotation, a swing supplies its own.
  if(m==='block')return clamp(0.27*inc+turn*5,turn*5,turn*20);
  return turn*(spec.spin+(spec.peak-spec.spin)*q*(m==='smash'?0.42:0.48));
}
// Racket face error is applied to the solved launch. The aim solver
// cannot compensate for reading a cut as a flat ball (or vice versa).
function faceError(m,height,inc,lift){
  if(m==='smash')return -Math.max(0,0.50-height)*8-Math.max(0,-inc-80)*0.022;
  if(m==='lob'||m==='push'||m==='chop'||m==='fish')return 0;
  if(inc<0)return -Math.max(0,-inc-46-Math.max(0,lift)*420)*0.0105;
  if(m==='counter-loop'||m==='loop'){
    // A compact counter closes on heavy topspin. A full upwards opening
    // stroke against the same ball launches too high.
    return Math.max(0,inc-270)*Math.max(0,lift-0.64)*0.012;
  }
  const excess=Math.max(0,inc-260+Math.min(0,lift)*340);
  return excess*(m==='block'?0.0055:0.004);
}
function beginRecovery(p,stroke){
  p.recovery=STROKES[stroke].recovery;
  p.recoverLeft=p.recovery;
  p.swingT=p===P||NET.on?0.12:0.13;
  p.swingEnd=p.swingT+p.recovery;
}
const strokeTitles={drive:'DRIVE',push:'KRATEK REZ',chop:'CHOP',block:'BLOK',fish:'OBRAMBA',
  loop:'LOOP','counter-loop':'PROTILOOP',flick:'FLIK',smash:'SMASH',lob:'LOB',slice:'REZ'};
const timingQuality=lead=>lead>=0.06&&lead<=0.42?1:lead>0.42?clamp(1-(lead-0.42)/0.5,0.35,1):clamp(0.75+lead*4,0.3,1);
const impact={},forecast={};
// Deterministic estimate before aim correction and random placement error.
// Reuse both records. Preview never spends recovery or advances the RNG.
function readStroke(out,p,hand,pos,hv,incTop,incomingSide,m,timing,lift,curve,mix,jay){
  const k=p===P?0:1,sign=k?-1:1;
  const lateral=Math.abs((pos.x-p.x)*sign-offset(hand)),front=(p.z-pos.z)*sign;
  const reach=k===0?Math.hypot(lateral,front-0.35)-0.58:0;
  const strain=clamp(Math.max(lateral-0.28,front-0.74,-front-0.12,TY-pos.y,reach)*1.6,0,1);
  const body=clamp(1-0.74*Math.max(0,lateral-0.17)-0.66*Math.max(0,Math.abs(front-0.38)-0.17)-0.13*strain,0.3,1);
  const balance=clamp(1-0.065*Math.max(0,Math.hypot(p.vx,p.vz)-1.2)-p.load-0.45*p.recoverLeft/p.recovery*strain,0.42,1);
  const q=jay?1:timing*body*balance;
  const touch=m==='push'||m==='chop';
  const pressure=clamp((hv-6)/6,0,1);
  // Spend racket speed on brushing. Reduce only the player's contribution
  // under pressure, leaving the incoming impulse available on a block.
  const grip=(1-0.31*pressure)*(1-0.30*strain)*(0.65+0.35*q);
  let top=jay?290:m==='lob'?turn*(15+4*q):baseSpin(m,q,incTop);
  if(!jay){
    if(m==='block')top+=lift*60*grip;
    else{
      top=brushedTop(m,top,lift*300);
      if(mix<1)top=mix*top+(1-mix)*brushedTop('drive',baseSpin('drive',q,incTop),lift*300);
      top=top*grip-0.07*incTop;
    }
    top=touch?Math.min(-1,top):Math.max(1,top);
  }
  let side=curve*grip+incomingSide*(m==='block'?0.45:0.09);
  const scale=Math.min(1,SPIN_LIMIT/(Math.hypot(top,side)||1));
  top*=scale;side*=scale;
  const wrongSide=sign*incomingSide,height=pos.y-TY;
  out.sideError=Math.sign(wrongSide)*Math.max(0,Math.abs(wrongSide)-155-Math.sign(wrongSide)*curve*0.68);
  out.badRead=jay?0:faceError(m,height,incTop,lift);
  out.smash=pos.y<TY+0.4||incTop<-80?-1:pos.y<TY+0.5?0:1;
  out.body=body;out.balance=balance;out.strain=strain;out.touch=touch;
  out.top=top;out.side=side;out.close=m==='block'||m==='fish'?Math.max(0,-lift):0;
  return out;
}
function previewStroke(h){
  prepareStroke(P,h);
  const a=P.q,lead=a?.lead??(h.t-S.rt);
  return readStroke(forecast,P,P.hand,h,h.pace||0,h.top||0,h.sideSpin||0,P.stroke,
    timingQuality(lead||0),a?.lift||0,brushSide(a),P.family==='top'?a?.blend||0:1,false);
}
function strokeAdvice(m,r){
  if(m==='smash'&&r.smash<1)return r.smash<0?'Raje izberi loop ↑':'Počakaj na višjo žogo';
  if(r.badRead<-0.21)return 'Dvigni ↑';
  if(r.badRead>0.21)return m==='loop'||m==='counter-loop'?'Skrajšaj poteg ↑':'Zapri lopar · Shift + ↓';
  if(m!=='lob'&&Math.abs(r.sideError)>100)return r.sideError>0?'Izravnaj s Q':'Izravnaj z E';
  if(r.body<0.76)return 'Stopi k žogi';
  if(r.balance<0.84)return 'Umiri korak';
  return '';
}
function doHit(k,q,hand,mode,T,tag){
  const b=ball,hv=Math.hypot(b.v.x,b.v.z)||1,incTop=(b.w.x*b.v.z-b.w.z*b.v.x)/hv;
  const p=PL[k],sign=k===0?1:-1,dx=T.x-b.p.x,dz=T.z-b.p.z;
  const momentum=(dx*p.vx+dz*p.vz)/(Math.hypot(dx,dz)||1);
  S.jay=k===0&&jayReady();
  if(S.jay){mode='smash';q=1}
  const lift=k===0?(S.drag?.t||0)/300:p.lift||0;
  p.family=mode;
  const m=selectStroke(p,b.p,mode,incTop),spec=STROKES[m];
  const mix=mode==='top'&&k===0&&P.q?P.q.blend||0:1;
  p.stroke=m;
  const timing=q;
  const curve=k===0?S.drag?.s??sideIn()*230:rnd(-1,1)*DIFF().q*170-hand*25;
  const {body,balance,strain,badRead,sideError,top,side,touch}=readStroke(impact,p,hand,b.p,hv,incTop,b.w.y,m,q,lift,curve,mix,S.jay);
  if(!S.jay)q*=body*balance;
  let hs=spec.min+(spec.max-spec.min)*q*(m==='fish'?0.65:0.83);
  if(mix<1)hs=mix*hs+(1-mix)*(STROKES.drive.min+(STROKES.drive.max-STROKES.drive.min)*q*0.83);
  if(m==='block')hs=clamp(5.5+hv*0.29,7,9);
  if(m==='push')hs*=0.72+0.28*Math.min(1,Math.abs(T.z)/1.2);
  S.rally++;
  if(k===1)hs*=DIFF().pace;
  if(hand<0)hs*=0.97;
  const transfer=1-0.65*strain;
  hs=hs*(1-0.28*strain)+0.35*momentum*transfer;
  if(m==='smash')hs=Math.min(hs,22.6); // a clean smash lands near 80-85 km/h for everyone
  const brush=Math.min(1,Math.hypot(lift,curve/360));
  hs*=1-0.15*brush;
  if(S.jay)hs=17;
  // Aiming closer to a line, swinging harder and using a full brush
  // magnify the same contact error. Keep the nominal target in bounds,
  // then let the actual launch miss if the player ran out of margin.
  const pace=clamp((hs-7)/14,0,1);
  const edge=Math.max(Math.abs(T.x)/HW,Math.abs(T.z)/HL);
  const angle=Math.abs(dx)/(Math.hypot(dx,dz)||1);
  const risk=0.36+pace+0.44*brush+0.45*angle+0.54*clamp((edge-0.68)/0.28,0,1);
  const miss=Math.max(0,1-q);
  const err=S.jay?0:k===0?risk*(0.39*miss**1.25+0.034*strain):miss**1.5*0.72;
  const tg={x:clamp(T.x,-HW+0.04,HW-0.04),z:-sign*clamp(-sign*T.z,0.15,HL-0.04)};
  // Recovery debt only accumulates under load. A set, repeated stroke
  // retains full quality, regardless of rally length.
  p.load=clamp(p.load+pace*(1-body*balance)*0.55,0,0.36);
  if(m==='lob'){
    tg.x=clamp(tg.x,-HW+0.08,HW-0.08);tg.z=-sign*clamp(-sign*tg.z,0.5,HL-0.08);
    // Choose lob flight time by distance. Its vertical component is a
    // large fraction of total launch speed, especially close to the table.
    const length=Math.hypot(tg.x-b.p.x,tg.z-b.p.z);
    hs=length*(1.12+0.05*strain)*(1+clamp(momentum,-4,4)*0.018)*(1-0.15*brush);
  }
  const sol=solveShot({x:b.p.x,y:b.p.y,z:b.p.z},tg,hs,top,side,k===0&&!S.jay);
  b.v=sol.v;b.w=sol.w;
  const flight=Math.max(0.16,Math.abs(dz)/(Math.abs(b.v.z)||1)*1.24);
  b.v.x+=gauss()*err/flight;
  b.v.z-=sign*gauss()*err/flight;
  if(!S.jay&&m!=='lob'){
    if(k===0){
      b.v.y+=badRead+gauss()*err*0.52;
      b.v.x-=sign*sideError*0.002*(touch?0.55:1);
    }else{
      b.v.y+=badRead*0.48+0.0032*incTop*(touch?0.35:1)*(1-0.7*q)*(1-DIFF().read);
      b.v.x-=sign*sideError*0.003*(1-DIFF().read);
    }
  }
  // spin of this shot for the animation: spinT +1 heavy topspin .. -1 heavy backspin, spinS side spin -1..1
  recordSpin(p);
  beginRecovery(p,m);p.mode=m;p.shot={side:hand>0?'fh':'bh',style:m,variant:p.variant,t:S.rt};
  S.last=k;S.recv=false;S.serving=false;S.stall=0;S.netHit=false;
  PL[k].sq=1;
  const kmh=Math.round(Math.hypot(b.v.x,b.v.y,b.v.z)*3.6);
  if(m==='smash'){SFX.smash();shake=0.08+0.08*q;if(!NET.on)hitStop=S.jay?0.3:0.09}
  else{SFX.paddle(k===0?Math.hypot(b.v.x,b.v.z):hs);if(k===0&&q>0.88&&!NET.on)hitStop=0.02}
  let clean=false;
  if(S.jay)jayShow();
  else if(k===0){
    const reason=strokeAdvice(m,impact)||(timing<0.88?tag:'');
    clean=!reason&&q>0.88;
    if(clean)SFX.clean(m);
    const rating=reason||(clean?(m==='fish'?'ČISTA ':'ČIST ')+strokeTitles[m]:strokeTitles[m]);
    const rps=Math.round((b.w.x*b.v.z-b.w.z*b.v.x)/((Math.hypot(b.v.x,b.v.z)||1)*turn));
    pop(rating,(reason?strokeTitles[m]+' · ':'')+'Stik '+Math.round(q*100)+' %\n'+kmh+' km/h · '+(rps>0?'+':'')+rps+' obr/s',
      reason?'#ff8a65':q>0.88?'#ffe14d':'#5cf2a6');
  }
  const perfect=q>0.88&&Math.abs(badRead)<0.21&&Math.abs(sideError)<100;
  heat(k,perfect);
  // The crowd loves a smash and a clean stroke.
  if(m==='smash'){fx('fxCheer',0.55+0.4*q);SFX.roar(0.3+0.3*q,0.9)}
  else if(clean||k===1&&perfect&&(m==='loop'||m==='counter-loop'||m==='chop'))fx('fxCheer',0.35);
  fx('fxHit',k,S.jay?'jay':m,q,clean);if(NET.on)netHit(m,q,hand,false);
  afterHit(k);
  return perfect;
}
// Racket fire: FIREN perfect hits in a row light the racket. Visual only,
// no gameplay bonus. Online, each side counts its own hits and sends it.
const FIREN=6,onFire=[0,0];
function heat(k,perfect){
  const was=onFire[k];onFire[k]=perfect?Math.min(99,was+1):0;
  if(onFire[k]===FIREN){SFX.ignite();fx('fxCheer',0.8);SFX.roar(0.5,1.1)}
}
// Easter egg (Jay): 10 PERFECT hits in a row, each after moving with WASD, make the next hit special.
const JAYN=10;let streak=0,wasd=false;
function jayCount(perfect){streak=perfect&&wasd?streak+1:0;wasd=false}
function jayReady(){if(streak<JAYN)return false;streak=0;wasd=false;return true}
function jayShow(){$('pop').classList.remove('go');crowdJ=1;
  // boom: flash, shock ring from the ball and a short, quickly fading screen shake
  const v=new THREE.Vector3(ball.p.x,ball.p.y,ball.p.z).project(cam),b=$('boom');
  b.style.setProperty('--x',(v.x+1)*50+'%');b.style.setProperty('--y',(1-v.y)*50+'%');
  for(const e of[$('jay'),b,document.body]){e.classList.remove('go');void e.offsetWidth;e.classList.add('go')}
  snd(130,0.9,'sine',0.55,28);snd(70,0.5,'sawtooth',0.22,24);snd(1800,0.12,'square',0.1,90);
  [523,659,784,1047,1319].forEach((f,i)=>setTimeout(()=>snd(f,0.22,'square',0.07),i*80))}
function cpuHit(){
  if(!canHit(1))return;
  const b=ball.p,dxh=b.x-(C.x-offset(C.hand)),dz=b.z-C.z,D=DIFF();
  if(!inReach(C,b)||dz<-0.6||dz>1.2){SFX.whiff();return}
  const q=clamp(D.q+rnd(-0.25,0.3)-Math.max(0,Math.abs(dxh)-0.2)*0.9,0.06,0.97);
  if(C.mode==='lob'){
    doHit(1,q,C.hand,'lob',{x:rnd(-0.4,0.4),z:rnd(1.05,1.52)},'');
    return;
  }
  // smart placement: the corner farther from the player
  const away=Math.random()<D.place,tx=away?(P.x>0?-1:1)*rnd(0.4,0.66+WX):rnd(-0.62-WX,0.62+WX);
  doHit(1,q,C.hand,C.mode,{x:tx,z:away?rnd(0.7,1.22+ZX):rnd(0.35,1.2+ZX)},'');
}
function pointTo(w,why,remote){
  if(S.phase!=='rally')return;
  onFire[1-w]=0; // losing the point puts the fire out
  // online, the side the ball flies to decides (see net.js)
  if(NET.on&&!remote){if(S.last!==1)return;netSend({t:'point',w,y:/vrnil/.test(why)?6:Math.max(0,WHY.indexOf(why))})}
  if(NET.on&&/vrnil/.test(why))why=w===0?'Prijatelj ni vrnil žogice':'Nisi vrnil žogice';
  if(w===1&&S.last===0&&S.rally>0){
    if(why==='V mrežo'||why==='Odboj na lastni strani')why='MREŽA · dvigni ↑';
    else if(why==='Žogica je šla ven')why=Math.abs(ball.p.x)>HW?'ZUNAJ · meri bliže sredini':'DOLGA · zapri lopar ↓';
  }
  if(S.rally>=8)why+=' · izmenjava '+S.rally+' udarcev';
  if(S.last===1&&S.recv&&!P.hitDone)streak=0;
  P.q=null;
  S.score[w]++;S.phase='point';S.timer=1.6;C.plan=null;marker.visible=false;crowdJ=1;PL[w].hop=1;SFX.point(w===0);fx('fxPoint',w);
  msg(w===0?'Točka zate!':NET.on?'Točka za prijatelja':'Točka za CPU',why,1.5);updScore();
}
function bounce(side){
  const h=S.last,r=1-h,why=x=>S.netHit?'V mrežo':x;
  if(S.serving){
    if(!S.own){if(side===h)S.own=true;else pointTo(r,why('Servis mora najprej odskočiti na svoji strani'))}
    else if(side===r){S.serving=false;S.recv=true}
    else pointTo(r,why('Napaka pri servisu'));
    return;
  }
  if(!S.recv){if(side===r){S.recv=true}else pointTo(r,why('Odboj na lastni strani'))}
  else pointTo(h,h===0?'CPU ni vrnil žogice':'Nisi vrnil žogice');
}
function out(why){const h=S.last;if(h<0)return;if(S.recv&&!S.serving)pointTo(h,h===0?'CPU ni vrnil žogice':'Nisi vrnil žogice');else pointTo(1-h,S.netHit?'V mrežo':why)}
function nextPoint(){
  const[a,b]=S.score;
  if((a>=7||b>=7)&&Math.abs(a-b)>=2){
    S.phase='over';releaseMouse();setPause(false);
    const win=a>b;$('ot').textContent=win?'Zmaga!':'Poraz';
    $('op').textContent='Končni rezultat '+a+' : '+b+'. '+(win?(NET.on?'Prijatelj je ponižan.':'CPU je ponižan.'):'Revanša?');
    netRematchHint();$('over').classList.remove('hide');msg('','',0.01);updScore();return;
  }
  setupServe();
}
function resetMatch(){
  streak=0;wasd=false;hitStop=0;onFire[0]=onFire[1]=0;S.score=[0,0];S.first=NET.on?NET.first:0;P.manual=P.release=0;
  for(const p of PL){p.vx=p.vz=0;p.swingT=-1;p.shot=null;p.hitDone=true}
  P.x=0;P.z=(S.first===0?1.85:2)+ZX;C.x=0;C.z=-2-ZX;
  $('menu').classList.add('hide');$('over').classList.add('hide');setupServe();
  // A new match has no previous frame to interpolate from.
  keepPrev();smooth(0);
}

// Player physics, same rules for both: limited acceleration, harder braking than speeding up, no instant turns.
const ACC=17,BRAKE=20;
const stepFor=distance=>distance<0.35?'adjust':distance<0.9?'shuffle':'crossover';
function pushOff(p,step){
  const effort=step==='runback'?26:step==='crossover'?21:step==='shuffle'?18:ACC;
  return effort*(1-0.48*p.recoverLeft/p.recovery);
}
function accel(p,wx,wz,dt,brake=BRAKE,step='adjust'){
  const dx=wx-p.vx,dz=wz-p.vz,L=Math.hypot(dx,dz);
  if(L>1e-6){
    const braking=dx*p.vx+dz*p.vz<0;
    const k=Math.min(1,(braking?brake:pushOff(p,step))*dt/L);
    p.vx+=dx*k;p.vz+=dz*k;
  }
  p.x+=p.vx*dt;p.z+=p.vz*dt;
  p.step=step;p.band=depthBand(Math.abs(p.z)-HL);
}
function underSmash(){
  return S.phase==='rally'&&(S.last===1?C.mode==='smash':C.plan&&C.stroke==='smash'&&C.plan.t-C.el<=TELEGRAPH);
}
// Brake at the stopping distance of the current stride. A sprint away
// from a smash is available on S, never forced by the assistant.
function moveTo(p,tx,tz,sp,dt){
  const dx=tx-p.x,dz=tz-p.z,L=Math.hypot(dx,dz);
  const step=p===C&&S.last===0&&P.mode==='smash'&&dz<-0.35?'runback':stepFor(L);
  const brake=step==='adjust'?28:BRAKE;
  const v=Math.min(sp,step==='adjust'?2.15:step==='shuffle'?3.25:sp,Math.sqrt(2*brake*0.84*L),L*16);
  const k=L>0.004?v/L:0;
  accel(p,dx*k,dz*k,dt,brake,step);
}
function bounds(p,x0,z0,z1){
  const x=clamp(p.x,-x0,x0),z=clamp(p.z,z0,z1);
  if(x!==p.x){p.x=x;p.vx=0}if(z!==p.z){p.z=z;p.vz=0}
}
const STOP=44;
const inputX=()=>(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
const inputZ=()=>(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0);
const manualStep=(t,iz)=>iz>0&&underSmash()?'runback':stepFor(t*3);
const runSpeed=step=>step==='adjust'?2.4:step==='shuffle'?3.25:step==='runback'?4.8:RUN;
const manualBrake=(ix,iz)=>ix*P.vx+iz*P.vz<=0?STOP:BRAKE;
function projectMove(axis,t){
  const ix=inputX(),iz=inputZ(),step=manualStep((P.manual||0)+t*0.5,iz),scale=runSpeed(step)/(Math.hypot(ix,iz)||1);
  const dx=ix*scale-P.vx,dz=iz*scale-P.vz;
  const brake=ix||iz?manualBrake(ix,iz):!P.release&&S.assist?BRAKE:STOP;
  const a=dx*P.vx+dz*P.vz<0?brake:pushOff(P,step);
  const ramp=Math.hypot(dx,dz)/a;
  // Semi-implicit integration moves with the updated velocity each tick.
  const gain=t>=ramp?t-Math.max(0,ramp-DT)*0.5:0.5*t*(t+DT)/ramp;
  return axis==='x'?P.vx*t+dx*gain:P.vz*t+dz*gain;
}
function movePlayer(dt){
  const ix=inputX(),iz=inputZ();
  if(ix||iz){
    if(S.phase==='rally')wasd=true;
    P.manual=(P.manual||0)+dt;
    P.release=0.16;
  }else{
    P.manual=0;
    P.release=Math.max(0,(P.release||0)-dt);
  }
  const srv=(S.phase==='serve'||S.phase==='toss')&&S.server===0;
  if(S.phase==='point'&&serverFor()===0){
    // Walk back into the service area during the point banner, even after
    // a deep lob. Keep the chosen side of the table.
    moveTo(P,clamp(P.x,-HW-0.04,HW+0.04),clamp(P.z,ZX+1.6,ZX+1.85),RUN,dt);
  }else if(srv&&S.phase==='toss'){
    accel(P,0,0,dt,STOP);
  }else if(!ix&&!iz&&!P.release&&S.assist&&S.phase==='rally'){
    // Recover laterally. The defender owns the distance behind the table.
    if(S.last===1&&S.pHit&&S.rt>=P.readDelay)moveTo(P,S.pHit.x-offset(S.pHint),clamp(S.pHit.z+0.42,1.45+ZX,HL+3.6),RUN,dt);
    else if(S.last===0)moveTo(P,P.x*0.35,P.z,RUN*0.6,dt);
    else accel(P,0,0,dt);
  }else{
    const step=manualStep(P.manual,iz),speed=runSpeed(step);
    const scale=speed/(Math.hypot(ix,iz)||1);
    accel(P,ix*scale,iz*scale,dt,manualBrake(ix,iz),step);
  }
  bounds(P,srv?HW+0.04:2.4+WX,ZX+(srv?1.6:1.45),srv?ZX+1.85:HL+3.6);
}
function moveCpu(dt){
  if(NET.on){netMove(dt);return}
  const D=DIFF();let tx=0,tz=-2.1-ZX;
  if(S.phase==='rally'&&S.last===1&&C.mode==='lob')tz=-HL-2.95;
  if((S.phase==='serve'||S.phase==='toss')&&S.server===1){tx=S.csx;tz=-1.7-ZX}
  else if(C.plan){
    C.el+=dt;
    prepareHand(C,C.plan,C.plan.t-C.el);prepareStroke(C,C.plan);
    if(C.el>C.react){tx=C.plan.x+offset(C.hand);tz=C.retreat&&C.mode==='lob'?-HL-3.6:clamp(C.plan.z-0.3,-HL-3.6,-1.5-ZX)}else{tx=C.x;tz=C.z}
    if(C.swingT<0&&!C.hitDone&&C.el>=C.plan.t-0.13){C.swingT=0}
    if(!C.hitDone&&C.el>=C.plan.t-1e-6){C.hitDone=true;C.plan=null;cpuHit()}
  }
  moveTo(C,tx,tz,D.spd,dt);bounds(C,2.4+WX,-HL-3.6,-1.45-ZX);
  if(C.swingT>=0){C.swingT+=dt;if(C.swingT>C.swingEnd)C.swingT=-1}
}
let tickN=0;
function playerHit(){
  // Retreat can extend contact after the click. Judge the ring as seen then.
  const b=ball.p,hand=P.hand,lead=P.q.lead??(S.pHit.t-P.q.at);
  P.hitDone=true;marker.visible=false;P.swingT=0.12;P.hand=hand;
  if(!inReach(P,b)){P.q=null;streak=0;SFX.whiff();pop('ZGREŠENO','Klikni prej ali stopi bliže','#ff8a65');return}
  const qt=timingQuality(lead);
  const tag=lead<0.06?'Klikni prej':lead>0.42?'Klikni pozneje':'';
  S.drag={t:(P.q.lift||0)*300,s:brushSide(P.q)};
  const special=streak>=JAYN;
  const perfect=doHit(0,qt,hand,P.q.family||P.q.mode,{x:P.q.x,z:P.q.z},tag);S.drag=null;if(!special)jayCount(perfect);
}
const tickEvents=[];
function tick(){
  const ev=tickEvents,flightOwner=S.last;ev.length=0;
  if(S.phase==='serve'&&S.server===1&&!NET.on){S.timer-=DT;if(S.timer<=0)startToss(1,Math.random()<0.4?'slice':'drive')}
  else if((S.phase==='toss'&&!S.waitServe)||S.phase==='rally'||S.phase==='point'){if(netSteps())stepBall(ball,DT,ev)}
  if(S.phase==='toss'&&ball.v.y<0&&ball.p.y<=TY+0.3){
    if(NET.on&&S.server===1){S.waitServe=true;ball.v.y=0}
    else strikeServe();
  }
  for(const e of ev){
    if(e.t==='table'){SFX.table(e.vn);fx('fxBounce',e.x,e.z,e.vn,e.dx||0,e.dz||0);if(S.phase==='rally')bounce(e.side)}
    else if(e.t==='floor'){SFX.floor();if(S.phase==='rally')out('Žogica je šla ven')}
    else if(e.t==='net'){SFX.net();S.netHit=true}
    else if(e.t==='cord')SFX.cord();
  }
  if(S.phase==='rally'&&S.last===1&&S.pHit&&!P.hitDone){
    adjustReturn(S.pHit);prepareHand(P,S.pHit,S.pHit.t-S.rt);prepareStroke(P,S.pHit);
    if(NET.on&&P.q)netPrepare(S.pHit);
  }
  P.recoverLeft=Math.max(0,P.recoverLeft-DT);C.recoverLeft=Math.max(0,C.recoverLeft-DT);
  P.load=Math.max(0,P.load-DT*0.32);C.load=Math.max(0,C.load-DT*0.32);
  movePlayer(DT);moveCpu(DT);
  if(S.phase==='serve')holdBall();
  // A serve or CPU contact inside this tick starts a new flight. Its
  // first simulated step is on the next tick, just like a remote hit.
  if(S.last===flightOwner)S.rt+=DT;
  if(S.phase==='rally'&&S.last===1&&S.pHit&&!P.hitDone){
    const late=S.rt-S.pHit.t;
    if(late>=-1e-7&&P.q&&canHit(0)&&(inReach(P,ball.p)||S.rt>=S.pHit.end-1e-7))playerHit();
    else if(S.rt>=S.pHit.end-1e-7){streak=0;P.q=null;P.hitDone=true;marker.visible=false}
  }
  if(P.swingT>=0){P.swingT+=DT;if(P.swingT>P.swingEnd)P.swingT=-1}
  if(S.phase==='rally'){
    S.stall=Math.hypot(ball.v.x,ball.v.y,ball.v.z)<0.3?S.stall+DT:0;
    if(S.stall>0.8||Math.abs(ball.p.x)>9||Math.abs(ball.p.z)>9)out('Žogica je šla ven');
  }
  if(S.phase==='point'){S.timer-=DT;if(S.timer<=0)nextPoint()}
  if((S.phase==='rally'||S.phase==='point'||S.phase==='toss')&&++tickN%2===0){
    const sample=trailSamples[trailIndex++%TN];
    const fraction=flightFraction(1);
    sample[0]=flightCoord('x',fraction);sample[1]=flightCoord('y',fraction);sample[2]=flightCoord('z',fraction);
    if(th.length===TN)th.pop();
    th.unshift(sample);
  }
}
const trailSamples=Array.from({length:TN},()=>[0,0,0]);
let trailIndex=0;

function frame(now){
  netFrame=performance.now();render(advance(now));requestAnimationFrame(frame);
}
function advance(now){
  const dt=clamp((now-last)/1000,0,0.05);last=now;
  if(paused&&!NET.on)return 0; // an online match keeps running
  time+=dt;
  const slow=Math.min(dt,Math.max(0,hitStop));
  hitStop-=slow;
  const sdt=dt-0.88*slow;
  acc+=sdt*TEMPO;let n=0;while(acc>=DT&&n<40){keepPrev();tick();acc-=DT;n++}
  smooth(dt);return dt;
}

// start
for(const r of document.querySelectorAll('input[name=df]'))r.addEventListener('change',()=>{S.diff=r.value});
$('go').addEventListener('click',()=>{audio();resetMatch();lockMouse()});
$('cont').addEventListener('click',resume);
const toMenu=()=>{
  if(NET.on)netQuit();
  S.phase='menu';releaseMouse();setPause(false);
  P.q=C.plan=S.pHit=S.preview=null;S.jay=false;hitStop=0;marker.visible=false;th.length=0;
  for(const e of [$('jay'),$('boom'),$('pop'),document.body])e.classList.remove('go');
  $('over').classList.add('hide');msg('','',0.01);$('menu').classList.remove('hide');updScore();
};
$('quit').addEventListener('click',toMenu);$('omenu').addEventListener('click',toMenu);
$('again').addEventListener('click',()=>{audio();if(NET.on){netAgain();return}resetMatch();lockMouse()});
netInit();
const hot=window.claude&&window.claude.hot;
if(hot&&hot.snapshot)hot.snapshot(()=>({diff:S.diff,assist:S.assist}));
const boot=d=>{d=d||{};if(DIFFS[d.diff]){S.diff=d.diff;const r=$('df-'+d.diff);if(r)r.checked=true}if(typeof d.assist==='boolean')S.assist=d.assist;updChips();updScore();requestAnimationFrame(frame)};
if(hot&&hot.ready)hot.ready(boot);else boot(hot&&hot.data);
