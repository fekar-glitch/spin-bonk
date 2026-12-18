// Spin Bonk: game state, rules, CPU, input, audio, loop. OWNER: Claude.
// Classic script: top-level names are shared with the other js/*.js files.
const mkP=(z,rot,col,band)=>({spinT:0,spinS:0,x:0,z,vx:0,vz:0,swingT:-1,hand:1,mode:'drive',hitDone:true,hop:0,sq:0,plan:null,el:0,react:0,guy:makeGuy(col,band,rot)});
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
const aim={x:0,z:-0.9},AIMPX=0.45,DRAGDEAD=14;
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
  // Brushing the ball must not displace the virtual aim for the next shot.
  if(locked()&&P.q?.held){P.q.dx+=e.movementX;P.q.dy+=e.movementY;return}
  const ox=mouse.x,oy=mouse.y;trackMouse(e);
  if(P.q?.held){P.q.dx+=mouse.x-ox;P.q.dy+=mouse.y-oy}
});
for(const n of['pointerup','pointercancel'])addEventListener(n,()=>{if(P.q)P.q.held=false});
function updAim(){
  cv.style.cursor=playing()?'none':'';
  if(P.q){aim.x=P.q.x;aim.z=P.q.z;return}
  const k=(HW-0.08)/(AIMPX*innerHeight);
  aim.x=clamp((mouse.x-innerWidth/2)*k,-HW+0.08,HW-0.08);aim.z=clamp(-0.72-ZX/2+(mouse.y-innerHeight/2)*k,-HL+0.08,-0.15);
}
const dragAmt=(d,full=155)=>{
  const u=clamp((Math.abs(d)-DRAGDEAD)/(full-DRAGDEAD),0,1);
  return Math.sign(d)*u*u*(3-2*u);
};
const sideIn=()=>(keys.KeyQ?1:0)-(keys.KeyE?1:0);
const brushSide=q=>(q?.side??sideIn())*230-(q?dragAmt(q.dx)*260:0);
function brushedTop(mode,base,drag){
  if(mode==='lob')return base+0.35*drag;
  // Brushing against the stroke can reverse it. In the natural direction
  // leave a soft stop at the rubber's spin limit.
  const room=420-Math.sign(drag)*base;
  const gain=mode==='drive'&&drag<0?1.45:mode==='slice'&&drag>0?1.3:1;
  return base+room*Math.tanh(gain*drag/room);
}
function curMode(e){
  if(S.phase==='rally'&&keys.KeyF)return 'lob';
  if(e?.shiftKey||keys.ShiftLeft||keys.ShiftRight)return 'slice';
  if(e?.altKey||keys.AltLeft||keys.AltRight||keys.Space)return 'smash';
  return 'drive';
}
function playableMode(mode,h){
  return mode==='smash'&&h&&h.y<TY+0.42?'drive':mode;
}
cv.addEventListener('pointerdown',e=>{
  if(paused||e.button!==0&&e.button!==2)return;e.preventDefault();audio();if(playing())lockMouse();
  let mode=curMode(e);if(e.button===2&&mode==='drive')mode='slice';
  if(S.phase==='serve'&&S.server===0){if(!locked())trackMouse(e);updAim();holdBall();startToss(0,mode);return}
  if(S.phase==='rally'&&S.last===1&&!P.hitDone&&!P.q&&S.pHit){
    if(!locked())trackMouse(e);
    updAim();
    P.q={at:S.rt,lead:S.pHit.t-S.rt,mode:playableMode(mode,S.pHit),side:sideIn(),x:aim.x,z:aim.z,dx:0,dy:0,held:true};
  }
});

// audio
let AC=null;
function audio(){if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==='suspended')AC.resume().catch(()=>{})}
function snd(f,d,type,vol,f2){if(!AC)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(vol||0.2,t);g.gain.exponentialRampToValueAtTime(0.0001,t+d);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+d+0.03)}
const SFX={
  table:v=>snd(1500+rnd(-80,80),0.06,'triangle',Math.min(0.3,0.08+v*0.03),800),
  paddle:(v=9)=>{const k=clamp(v/9,0.6,1.5);snd(520*k,0.08,'square',0.09*k,260);snd(1200*k,0.03,'triangle',0.12*k)},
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
  S.server=serverFor();S.phase='serve';S.timer=1.1;S.last=-1;S.serving=false;S.stall=0;S.rally=0;S.jay=false;S.csx=rnd(-0.4,0.4);C.plan=null;C.mode='drive';marker.visible=false;th.length=0;holdBall();
  P.q=null;S.pHit=null;S.preview=null;S.waitServe=false;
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
  p.spinT=clamp((w.x*v.z-w.z*v.x)/hv/260,-1,1);
  p.spinS=clamp(w.y/260,-1,1);
}
function predict(side,after,retreat=false){
  const c=cloneB(ball),ev=[];let bt=-1,bx=0,bz=0;
  for(let i=1;i<=720;i++){
    ev.length=0;stepBall(c,DT,ev);const t=i*DT;
    for(const e of ev){if(e.t==='table'&&e.side===side&&bt<0){bt=t;bx=e.x;bz=e.z}if(e.t==='floor'&&bt<0)return null}
    // Intercept before the ball passes the retreating defender.
    const depth=retreat?Math.min(HL+3.6,-C.z+DIFF().spd*Math.max(0,t-0.13)):0;
    if(bt>=0&&((retreat?-c.p.z>=depth-0.32:t>=bt+after)||(t>bt+0.05&&c.v.y<0&&c.p.y<TY+0.1)))return{x:bx,z:bz,hit:{x:c.p.x,y:c.p.y,z:c.p.z,t}};
  }
  return null;
}
// A defender can wait for the ball beyond the normal contact point.
// Sample the same flight once. Moving back changes the usable time and
// height, never the bounce marker. Stop before a second bounce or floor.
const returns=new Float64Array(4*720);
let returnCount=0;
function planReturn(h){
  returnCount=0;
  const c=cloneB(ball),ev=[];
  for(let i=1;i<=720;i++){
    ev.length=0;stepBall(c,DT,ev);
    if(i*DT<h.t-1e-6)continue;
    if(returnCount&&(ev.length||c.p.y<0.24||c.p.z>HL+3.6))break;
    const j=returnCount++*4;
    returns[j]=c.p.x;returns[j+1]=c.p.y;returns[j+2]=c.p.z;returns[j+3]=i*DT;
  }
}
function adjustReturn(h){
  if(returnCount<2||h.t-S.rt<0.14)return;
  // Lead a held retreat, but never ask for a ball behind the player.
  const back=inputZ()>0;
  if(!back&&(P.q||P.z<HL+1.15&&h.t===returns[3]))return;
  // Match each candidate to where the defender can actually be at that
  // time. Using the previous candidate's time fed back into itself on lobs.
  let j=0;
  while(j+4<returnCount*4){
    const t=returns[j+3]-S.rt;
    if(t<0.14){j+=4;continue}
    const depth=back?Math.min(HL+3.6,P.z+projectMove('z',t)):P.z;
    if(returns[j+2]>=depth-0.42)break;
    j+=4;
  }
  h.x=returns[j];h.y=returns[j+1];h.z=returns[j+2];h.t=returns[j+3];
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
function planCpu(){
  const D=DIFF(),pressure=!S.serving&&P.shot?.style==='smash'&&Math.hypot(ball.v.x,ball.v.z)>12;
  const r=predict(1,D.after,pressure);if(!r){C.plan=null;return}const h=r.hit;
  prepareHand(C,h,h.t,true);
  C.plan=h;C.el=0;C.react=pressure?D.react*0.4:D.react*rnd(0.8,1.3);
  // Once set deep, counter a repeated smash down the middle. Wide attacks still force a lob.
  const counter=pressure&&C.z<-HL-2.4&&Math.abs(h.x-C.x)<0.65&&Math.random()<D.q;
  C.mode=counter?'drive':pressure?'lob':h.y>TY+0.42&&Math.random()<0.65?'smash':'drive';C.hitDone=false;
}
function afterHit(k){
  showImpact=k===0||!NET.on;
  if(showImpact)Object.assign(impactPos,ball.p);
  S.rt=0;P.q=null;P.hitDone=k===1?false:true;
  if(k===0){if(NET.on)netFlight();else planCpu();marker.visible=false;S.pHit=null}
  else{
    const r=predict(0,0.17);
    if(r){
      S.pHit=r.hit;planReturn(r.hit);adjustReturn(r.hit);prepareHand(P,r.hit,r.hit.t,true);
      marker.position.set(r.x,TY+0.003,r.z);marker.visible=true;
    }
    else{S.pHit=null;marker.visible=false}
  }
}
const canHit=k=>S.phase==='rally'&&S.last===1-k&&S.recv&&!S.serving;
// what kind of stroke this is, for the animation (agreed with Codex in .claude/ANALIZA.md)
function shotKind(k,hand,m,hv){
  const p=PL[k],b=ball,s=k===0?1:-1,d=(b.p.x-p.x)*s,back=Math.abs(p.z)-HL,away=p.vz*s;
  let style='drive';
  if(m==='smash')style='smash';
  else if(m==='lob')style='lob';
  else if(b.p.y<TY-0.12)style='low';
  else if(Math.abs(d)>0.66||(p.z-b.p.z)*s>0.72)style='stretch';
  else if(m==='slice')style='chop';
  else if(hv>11&&back<0.6&&away>-0.5)style='block';
  else if(away>1||back>1.5)style='defend';
  return {side:hand>0?'fh':'bh',style,t:S.rt};
}
function doHit(k,q,hand,mode,T,tag){
  const b=ball,hv=Math.hypot(b.v.x,b.v.z)||1,incTop=(b.w.x*b.v.z-b.w.z*b.v.x)/hv;
  const p=PL[k],sign=k===0?1:-1,dx=T.x-b.p.x,dz=T.z-b.p.z;
  const momentum=(dx*p.vx+dz*p.vz)/(Math.hypot(dx,dz)||1);
  const lateral=Math.abs((b.p.x-p.x)*sign-offset(hand)),front=(p.z-b.p.z)*sign;
  const reach=k===0?Math.hypot(lateral,front-0.35)-0.58:0;
  const strain=clamp(Math.max(lateral-0.28,front-0.74,-front-0.12,TY-b.p.y,reach)*1.6,0,1);
  let hs,top,m=mode;S.jay=k===0&&jayReady();if(S.jay){m='smash';q=1}
  if(m==='smash'&&!S.jay&&b.p.y<TY+0.42){m='drive';q*=0.8}
  if(m==='smash'){hs=15+5*q;top=50}
  else if(m==='slice'){hs=6.2+1.8*q;top=-(120+140*q)}
  else{hs=8.5+3.5*q;top=120+180*q}
  if(S.jay){hs=17;top=290} // heavy topspin keeps the fast ball on the table
  if(k===0&&S.drag&&!S.jay)top=brushedTop(m,top,S.drag.t);
  // long rallies slowly speed up, and a fast incoming ball gives some of its pace back
  if(!S.jay)hs=hs*(1+Math.min(S.rally,14)*0.01)+clamp(hv-7,0,6)*0.08*q;
  S.rally++;
  if(k===1)hs*=DIFF().pace;
  if(hand<0&&!S.jay)hs*=0.96;
  if(!S.jay){
    const transfer=k===0?1-0.65*strain:1;
    hs=hs*(1-0.28*strain)+0.35*momentum*transfer;
    top=clamp(top*(1-0.18*strain)-0.07*incTop,-420,420);
  }
  const side=k===0?320*Math.tanh(((S.drag?.s??sideIn()*230)*(1-0.18*strain)+b.w.y*0.08*strain)/320):rnd(-1,1)*DIFF().q*170-hand*25;
  // Timing and balance contribute independently to placement error.
  const miss=k===0?clamp((0.88-q)/0.88,0,1):1-q;
  const err=k===0?Math.pow(miss,1.3)*(m==='slice'?0.18:0.22)+0.045*strain:Math.pow(miss,1.5)*0.62;
  const tg={x:T.x+gauss()*err,z:T.z+gauss()*err*0.8};
  if(k===1&&q<0.22&&Math.random()<0.5)tg.z*=1.4;
  // Compensate before solving, so a partially read spin still clears the net.
  if(k===0&&!S.jay){
    tg.z-=incTop*0.00055*miss*(m==='slice'?0.35:1);
    tg.x+=b.w.y*0.0003*miss;
    tg.x=clamp(tg.x,-HW+0.05,HW-0.05);
    tg.z=clamp(tg.z,-HL+0.05,-0.15);
  }
  if(m==='lob'){
    tg.x=clamp(tg.x,-HW+0.08,HW-0.08);tg.z=-sign*clamp(-sign*tg.z,0.5,HL-0.08);
    hs=Math.hypot(tg.x-b.p.x,tg.z-b.p.z)*(1.13+0.05*strain);
    top=95;
    if(k===0){
      hs*=1+clamp(momentum,-4,4)*0.018;
      top=brushedTop(m,top,S.drag?.t||0)*(1-0.18*strain)-0.07*incTop;
    }
  }
  const sol=solveShot({x:b.p.x,y:b.p.y,z:b.p.z},tg,hs,top,side,k===0&&!S.jay);
  b.v={...sol.v};b.w={...sol.w};
  // incoming spin kicks off the racket: topspin flies up/long, backspin drops into the net
  if(k===1&&m!=='lob')b.v.y+=0.0032*incTop*(m==='slice'?0.35:1)*(1-0.7*q)*(1-DIFF().read);
  // spin of this shot for the animation: spinT +1 heavy topspin .. -1 heavy backspin, spinS side spin -1..1
  recordSpin(p);
  p.mode=m;p.shot=shotKind(k,hand,m,hv);
  S.last=k;S.recv=false;S.serving=false;S.stall=0;S.netHit=false;
  PL[k].sq=1;
  const kmh=Math.round(Math.hypot(b.v.x,b.v.y,b.v.z)*3.6);
  if(m==='smash'){SFX.smash();shake=0.08+0.08*q;if(!NET.on)hitStop=S.jay?0.3:0.09}
  else{SFX.paddle(k===0?Math.hypot(b.v.x,b.v.z):hs);if(k===0&&q>0.88&&!NET.on)hitStop=0.02}
  if(S.jay)jayShow();
  else if(k===0){const lb=q>0.88?['PERFECT!','#ffe14d']:q>0.68?['GREAT','#5cf2a6']:q>0.42?['GOOD','#7cc8ff']:[tag,'#ff8a65'];
    pop(lb[0],(m==='smash'?'SMASH':m==='slice'?'SLICE':m==='lob'?'LOB':'DRIVE')+' · '+kmh+' km/h',lb[1])}
  fx('fxHit',k,S.jay?'jay':m,q);if(NET.on)netHit(m,q,hand,false);
  afterHit(k);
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
  const hv=Math.hypot(ball.v.x,ball.v.z)||1,inc=(ball.w.x*ball.v.z-ball.w.z*ball.v.x)/hv;
  // A rushed return against a fast drive can sit up for the first smash.
  if(C.mode==='drive'&&S.rally>0&&hv>6&&q<0.5&&Math.random()<0.28)C.mode='lob';
  if(C.mode==='lob'){
    doHit(1,q,C.hand,'lob',{x:rnd(-0.4,0.4),z:rnd(1.05,1.52)},'');
    return;
  }
  let mode=C.mode;
  if(mode==='drive'&&((inc<-60&&Math.random()<0.6)||Math.random()<0.2))mode='slice';
  // smart placement: the corner farther from the player
  const away=Math.random()<D.place,tx=away?(P.x>0?-1:1)*rnd(0.4,0.66+WX):rnd(-0.62-WX,0.62+WX);
  doHit(1,q,C.hand,mode,{x:tx,z:away?rnd(0.7,1.22+ZX):rnd(0.35,1.2+ZX)},'');
}
function pointTo(w,why,remote){
  if(S.phase!=='rally')return;
  // online, the side the ball flies to decides (see net.js)
  if(NET.on&&!remote){if(S.last!==1)return;netSend({t:'point',w,y:/vrnil/.test(why)?6:Math.max(0,WHY.indexOf(why))})}
  if(NET.on&&/vrnil/.test(why))why=w===0?'Prijatelj ni vrnil žogice':'Nisi vrnil žogice';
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
  streak=0;wasd=false;hitStop=0;S.score=[0,0];S.first=NET.on?NET.first:0;P.manual=P.release=0;
  for(const p of PL){p.vx=p.vz=0;p.swingT=-1;p.shot=null;p.hitDone=true}
  P.x=0;P.z=(S.first===0?1.85:2)+ZX;C.x=0;C.z=-2-ZX;
  $('menu').classList.add('hide');$('over').classList.add('hide');setupServe();
  // A new match has no previous frame to interpolate from.
  keepPrev();smooth(0);
}

// Player physics, same rules for both: limited acceleration, harder braking than speeding up, no instant turns.
const ACC=17,BRAKE=20;
function accel(p,wx,wz,dt,brake=BRAKE){
  const dx=wx-p.vx,dz=wz-p.vz,L=Math.hypot(dx,dz);
  if(L>1e-6){const a=(wx*p.vx+wz*p.vz<p.vx*p.vx+p.vz*p.vz?brake:ACC)*dt,k=Math.min(1,a/L);p.vx+=dx*k;p.vz+=dz*k}
  p.x+=p.vx*dt;p.z+=p.vz*dt;
}
// run to a spot and brake in time to stop on it
function moveTo(p,tx,tz,sp,dt){
  const dx=tx-p.x,dz=tz-p.z,L=Math.hypot(dx,dz),v=Math.min(sp,1+2.6*L,Math.sqrt(2*BRAKE*0.85*L),L*18),k=L>0.004?v/L:0;
  accel(p,dx*k,dz*k,dt);
}
function bounds(p,x0,z0,z1){
  const x=clamp(p.x,-x0,x0),z=clamp(p.z,z0,z1);
  if(x!==p.x){p.x=x;p.vx=0}if(z!==p.z){p.z=z;p.vz=0}
}
const STOP=44;
const inputX=()=>(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
const inputZ=()=>(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0);
const runSpeed=t=>2.4+(RUN-2.4)*clamp((t-0.18)/0.2,0,1);
const manualBrake=(ix,iz)=>ix*P.vx+iz*P.vz<=0?STOP:BRAKE;
function projectMove(axis,t){
  const ix=inputX(),iz=inputZ(),scale=runSpeed((P.manual||0)+t*0.5)/(Math.hypot(ix,iz)||1);
  const dx=ix*scale-P.vx,dz=iz*scale-P.vz;
  const brake=ix||iz?manualBrake(ix,iz):!P.release&&S.assist?BRAKE:STOP;
  const a=dx*P.vx+dz*P.vz<0?brake:ACC;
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
    // after the shot drift back to the middle, like a real player
    if(S.last===1&&S.pHit)moveTo(P,S.pHit.x-offset(S.pHint),clamp(S.pHit.z+0.42,1.45+ZX,HL+3.6),RUN,dt);
    else if(S.last===0)moveTo(P,P.x*0.35,2.05+ZX,RUN*0.6,dt);
    else accel(P,0,0,dt);
  }else{
    const speed=runSpeed(P.manual);
    const scale=speed/(Math.hypot(ix,iz)||1);
    accel(P,ix*scale,iz*scale,dt,manualBrake(ix,iz));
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
    prepareHand(C,C.plan,C.plan.t-C.el);
    if(C.el>C.react){tx=C.plan.x+offset(C.hand);tz=C.mode==='lob'?-HL-3.6:clamp(C.plan.z-0.3,-HL-3.6,-1.5-ZX)}else{tx=C.x;tz=C.z}
    if(C.swingT<0&&!C.hitDone&&C.el>=C.plan.t-0.13){C.swingT=0}
    if(!C.hitDone&&C.el>=C.plan.t-1e-6){C.hitDone=true;C.plan=null;cpuHit()}
  }
  moveTo(C,tx,tz,D.spd,dt);bounds(C,2.4+WX,-HL-3.6,-1.45-ZX);
  if(C.swingT>=0){C.swingT+=dt;if(C.swingT>SW)C.swingT=-1}
}
let tickN=0;
function playerHit(){
  // Retreat can extend contact after the click. Judge the ring as seen then.
  const b=ball.p,hand=P.hand,lead=P.q.lead??(S.pHit.t-P.q.at);
  P.hitDone=true;marker.visible=false;P.swingT=0.12;P.hand=hand;
  if(!inReach(P,b)){P.q=null;streak=0;SFX.whiff();pop('MISS','Prepozno ali predaleč','#ff8a65');return}
  const qt=lead>=0.06&&lead<=0.42?1:lead>0.42?clamp(1-(lead-0.42)/0.5,0.35,1):clamp(0.75+lead*4,0.3,1);
  const qx=clamp(1-Math.max(0,Math.abs(b.x-(P.x+offset(hand)))-0.25)/0.8,0.4,1);
  const q=clamp(qt*qx,0.05,1),tag=lead<0.06?'LATE':lead>0.42?'EARLY':'OK';
  S.drag={t:-dragAmt(P.q.dy)*300,s:brushSide(P.q)};
  const special=streak>=JAYN;
  doHit(0,q,hand,playableMode(P.q.mode,b),{x:P.q.x,z:P.q.z},tag);S.drag=null;if(!special)jayCount(q>0.88);
}
const tickEvents=[];
function tick(){
  const ev=tickEvents;ev.length=0;
  if(S.phase==='serve'&&S.server===1&&!NET.on){S.timer-=DT;if(S.timer<=0)startToss(1,Math.random()<0.4?'slice':'drive')}
  else if((S.phase==='toss'&&!S.waitServe)||S.phase==='rally'||S.phase==='point'){if(netSteps())stepBall(ball,DT,ev)}
  if(S.phase==='toss'&&ball.v.y<0&&ball.p.y<=TY+0.3){
    if(NET.on&&S.server===1){S.waitServe=true;ball.v.y=0}
    else strikeServe();
  }
  for(const e of ev){
    if(e.t==='table'){SFX.table(e.vn);fx('fxBounce',e.x,e.z,e.vn);if(S.phase==='rally')bounce(e.side)}
    else if(e.t==='floor'){SFX.floor();if(S.phase==='rally')out('Žogica je šla ven')}
    else if(e.t==='net'){SFX.net();S.netHit=true}
    else if(e.t==='cord')SFX.cord();
  }
  if(S.phase==='rally'&&S.last===1&&S.pHit&&!P.hitDone){
    adjustReturn(S.pHit);prepareHand(P,S.pHit,S.pHit.t-S.rt);
  }
  movePlayer(DT);moveCpu(DT);
  if(S.phase==='serve')holdBall();
  S.rt+=DT;
  if(S.phase==='rally'&&S.last===1&&S.pHit&&!P.hitDone){
    const late=S.rt-S.pHit.t;
    if(late>=-1e-7&&P.q&&canHit(0))playerHit();
    else if(late>0.15){streak=0;P.q=null;P.hitDone=true;marker.visible=false}
  }
  if(P.swingT>=0){P.swingT+=DT;if(P.swingT>SW)P.swingT=-1}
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
  acc+=sdt;let n=0;while(acc>=DT&&n<40){keepPrev();tick();acc-=DT;n++}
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
