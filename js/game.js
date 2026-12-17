// Spin Bonk: game state, rules, CPU, input, audio, loop. OWNER: Claude.
// Classic script: top-level names are shared with the other js/*.js files.
const mkP=(z,rot,col,band)=>({x:0,z,vx:0,vz:0,swingT:-1,hand:1,mode:'drive',hitDone:true,hop:0,sq:0,plan:null,el:0,react:0,guy:makeGuy(col,band,rot)});
const P=mkP(2.0,Math.PI,0x3fb8ff,0xffe14d),C=mkP(-2.0,0,0xff8a3d,0x8a7dff),PL=[P,C];

// ================= GAME STATE =================
const ball={p:{x:0,y:TY+0.4,z:0},v:{x:0,y:0,z:0},w:{x:0,y:0,z:0}};
const S={phase:'menu',score:[0,0],server:0,first:0,last:-1,serving:false,own:false,recv:false,timer:0,stall:0,assist:true,diff:'med',serveMode:'drive',serveT:null,pHit:null,pHint:1,rt:0,drag:null,netHit:false,csx:0};
const DIFFS={easy:{spd:2.5,q:0.42,react:0.28,after:0.24},med:{spd:3.2,q:0.58,react:0.18,after:0.2},hard:{spd:4.0,q:0.74,react:0.1,after:0.17}};
const DIFF=()=>DIFFS[S.diff]||DIFFS.med;

// input
const keys={};
addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='Space'||e.key==='Alt'||e.code.startsWith('Arrow'))e.preventDefault();if(e.code==='KeyH'&&!e.repeat){S.assist=!S.assist;updChips()}});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.key==='Alt')e.preventDefault()});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
cv.addEventListener('contextmenu',e=>e.preventDefault());
const ndc=new THREE.Vector2(0,0.25),ray=new THREE.Raycaster(),tPlane=new THREE.Plane(new THREE.Vector3(0,1,0),-TY),hitV=new THREE.Vector3(),aim={x:0,z:-0.9};
const mouse={x:0,y:0};addEventListener('pointermove',e=>{mouse.x=e.clientX;mouse.y=e.clientY;ndc.x=e.clientX/innerWidth*2-1;ndc.y=-(e.clientY/innerHeight)*2+1});
function updAim(){ray.setFromCamera(ndc,cam);if(ray.ray.intersectPlane(tPlane,hitV)){aim.x=clamp(hitV.x,-HW+0.08,HW-0.08);aim.z=clamp(hitV.z,-HL+0.08,-0.15)}}
const sideIn=()=>(keys.KeyQ?1:0)-(keys.KeyE?1:0);
function curMode(e){if((e&&e.shiftKey)||keys.ShiftLeft||keys.ShiftRight)return'slice';if((e&&e.altKey)||keys.AltLeft||keys.AltRight||keys.Space)return'smash';return'drive'}
cv.addEventListener('pointerdown',e=>{
  if(e.button!==0&&e.button!==2)return;e.preventDefault();audio();
  let mode=curMode(e);if(e.button===2&&mode==='drive')mode='slice';
  if(S.phase==='serve'&&S.server===0){startToss(0,mode);return}
  if(S.phase==='rally'&&S.last===1&&!P.hitDone&&!P.q)P.q={at:S.rt,mode,mx:mouse.x,my:mouse.y};
});

// audio
let AC=null;
function audio(){if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==='suspended')AC.resume().catch(()=>{})}
function snd(f,d,type,vol,f2){if(!AC)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(vol||0.2,t);g.gain.exponentialRampToValueAtTime(0.0001,t+d);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+d+0.03)}
const SFX={
  table:v=>snd(1500+rnd(-80,80),0.06,'triangle',Math.min(0.3,0.08+v*0.03),800),
  paddle:()=>{snd(520,0.08,'square',0.09,260);snd(1200,0.03,'triangle',0.12)},
  smash:()=>{snd(180,0.3,'sawtooth',0.18,50);snd(900,0.08,'square',0.1,300)},
  net:()=>snd(140,0.25,'sine',0.3,70),cord:()=>snd(320,0.4,'sine',0.25,1100),
  floor:()=>snd(700,0.08,'triangle',0.12,350),whiff:()=>snd(300,0.15,'sine',0.05,120),
  point:w=>(w?[523,659,784]:[392,330,262]).forEach((f,i)=>setTimeout(()=>snd(f,0.18,'triangle',0.15),i*90))
};

// ui
function updScore(){$('s0').textContent=S.score[0];$('s1').textContent=S.score[1];const live=S.phase!=='menu'&&S.phase!=='over';$('b0').classList.toggle('srv',live&&S.server===0);$('b1').classList.toggle('srv',live&&S.server===1)}
function updChips(){$('as').textContent='Pomoč: '+(S.assist?'vklop':'izklop')}
let msgT=0;
function msg(a,b,t){$('m1').textContent=a||'';$('m2').textContent=b||'';$('msg').style.opacity=1;msgT=t||0}
function pop(txt,sub,col){const el=$('pop');el.textContent=txt;if(sub){const s=document.createElement('small');s.textContent=sub;el.append(s)}el.style.color=col;el.classList.remove('go');void el.offsetWidth;el.classList.add('go')}

// ================= RULES / FLOW =================
const serverFor=()=>{const[a,b]=S.score,t=a+b;return a>=6&&b>=6?(S.first+t)%2:(S.first+Math.floor(t/2))%2};
function setupServe(){
  S.server=serverFor();S.phase='serve';S.timer=1.1;S.last=-1;S.serving=false;S.stall=0;S.csx=rnd(-0.4,0.4);C.plan=null;marker.visible=false;th.length=0;holdBall();
  if(S.server===0)msg('Tvoj servis','Nameri z miško in klikni. Desni klik = slice servis, Q/E = stranski spin');else msg('Servira CPU','',1.2);
  updScore();
}
function holdBall(){const k=S.server,p=PL[k];ball.p={x:clamp(p.x+(k===0?0.3:-0.3),-0.65,0.65),y:TY+0.16,z:k===0?HL+0.14:-(HL+0.14)};ball.v={x:0,y:0,z:0};ball.w={x:0,y:0,z:0}}
function startToss(k,mode){S.phase='toss';S.serveMode=mode;S.serveT=k===0?{x:aim.x,z:Math.min(aim.z,-0.5)}:{x:rnd(-0.55,0.55),z:rnd(0.45,1.15)};ball.v={x:0,y:2.8,z:0};msg('','',0.01)}
function strikeServe(){
  const k=S.server,m=S.serveMode,top=m==='slice'?-160:m==='smash'?130:70,side=k===0?sideIn()*150:rnd(-120,120);
  const sol=solveServe({...ball.p},S.serveT,top,side);
  ball.v={...sol.v};ball.w={...sol.w};
  S.phase='rally';S.serving=true;S.own=false;S.recv=false;S.last=k;S.netHit=false;S.rt=0;
  const p=PL[k];p.swingT=0.12;p.hand=1;p.hitDone=true;p.sq=1;SFX.paddle();afterHit(k);
}
function predict(side,after){
  const c=cloneB(ball),ev=[];let bt=-1,bx=0,bz=0;
  for(let i=1;i<=720;i++){
    ev.length=0;stepBall(c,DT,ev);const t=i*DT;
    for(const e of ev){if(e.t==='table'&&e.side===side&&bt<0){bt=t;bx=e.x;bz=e.z}if(e.t==='floor'&&bt<0)return null}
    if(bt>=0&&(t>=bt+after||(t>bt+0.05&&c.v.y<0&&c.p.y<TY+0.1)))return{x:bx,z:bz,hit:{x:c.p.x,y:c.p.y,z:c.p.z,t}};
  }
  return null;
}
function planCpu(){
  const D=DIFF(),r=predict(1,D.after);if(!r){C.plan=null;return}const h=r.hit;
  C.hand=Math.abs(h.x+0.42-C.x)<Math.abs(h.x-0.42-C.x)?1:-1;
  C.plan=h;C.el=0;C.react=D.react*rnd(0.8,1.3);C.hitDone=false;
}
function afterHit(k){
  S.rt=0;P.q=null;P.hitDone=k===1?false:true;
  if(k===0){planCpu();marker.visible=false;S.pHit=null}
  else{
    const r=predict(0,0.17);
    if(r){S.pHit=r.hit;S.pHint=Math.abs(r.hit.x-0.42-P.x)<=Math.abs(r.hit.x+0.42-P.x)?1:-1;marker.position.set(r.x,TY+0.003,r.z);marker.material.color.set(S.pHint===1?0xffe14d:0x4fd8ff);marker.visible=true}
    else{S.pHit=null;marker.visible=false}
  }
}
const canHit=k=>S.phase==='rally'&&S.last===1-k&&S.recv&&!S.serving;
function doHit(k,q,hand,mode,T,tag){
  const b=ball,hv=Math.hypot(b.v.x,b.v.z)||1,incTop=(b.w.x*b.v.z-b.w.z*b.v.x)/hv;
  let hs,top,m=mode;
  if(m==='smash'&&b.p.y<TY+0.3){m='drive';q*=0.8}
  if(m==='smash'){hs=15+5*q;top=50}
  else if(m==='slice'){hs=6.2+1.8*q;top=-(110+70*q)}
  else{hs=8.5+3.5*q;top=140+90*q}
  if(k===0&&S.drag){top+=S.drag.t;}
  const side=(k===0?sideIn()*190+(S.drag?S.drag.s:0):rnd(-1,1)*DIFF().q*120)+hand*(k===0?25:-25);
  const err=Math.pow(1-q,1.5)*(k===0?0.32:0.62),tg={x:T.x+gauss()*err,z:T.z+gauss()*err*0.8};
  if(k===1&&q<0.22&&Math.random()<0.5)tg.z*=1.4;
  const sol=solveShot({x:b.p.x,y:b.p.y,z:b.p.z},tg,hs,top,side);
  b.v={...sol.v};b.w={...sol.w};
  // incoming spin kicks off the racket: topspin flies up/long, backspin drops into the net
  b.v.y+=0.0032*incTop*(m==='slice'?0.35:1)*(1-0.7*q);
  S.last=k;S.recv=false;S.serving=false;S.stall=0;S.netHit=false;
  PL[k].sq=1;
  const kmh=Math.round(Math.hypot(b.v.x,b.v.y,b.v.z)*3.6);
  if(m==='smash'){SFX.smash();shake=0.08+0.08*q;hitStop=0.09}else SFX.paddle();
  if(k===0){const lb=q>0.88?['PERFECT!','#ffe14d']:q>0.68?['GREAT','#5cf2a6']:q>0.42?['GOOD','#7cc8ff']:[tag,'#ff8a65'];
    pop(lb[0],(m==='smash'?'SMASH':m==='slice'?'SLICE':'DRIVE')+' · '+kmh+' km/h',lb[1])}
  afterHit(k);
}
function cpuHit(){
  if(!canHit(1))return;
  const b=ball.p,dxh=b.x-(C.x-C.hand*0.42),dz=b.z-C.z,D=DIFF();
  if(Math.abs(b.x-C.x)>1.1||dz<-0.6||dz>1.2||b.y<TY-0.12||b.y>TY+1.5){SFX.whiff();return}
  const q=clamp(D.q+rnd(-0.25,0.3)-Math.max(0,Math.abs(dxh)-0.2)*0.9,0.06,0.97);
  const hv=Math.hypot(ball.v.x,ball.v.z)||1,inc=(ball.w.x*ball.v.z-ball.w.z*ball.v.x)/hv;
  let mode='drive';
  if(b.y>TY+0.42&&Math.random()<0.65)mode='smash';
  else if((inc<-60&&Math.random()<0.6)||Math.random()<0.2)mode='slice';
  doHit(1,q,C.hand,mode,{x:rnd(-0.62,0.62),z:rnd(0.35,1.2)},'');
}
function pointTo(w,why){
  if(S.phase!=='rally')return;
  S.score[w]++;S.phase='point';S.timer=1.6;C.plan=null;marker.visible=false;crowdJ=1;PL[w].hop=1;SFX.point(w===0);
  msg(w===0?'Točka zate!':'Točka za CPU',why,1.5);updScore();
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
  if((a>=7||b>=7)&&Math.abs(a-b)>=2){S.phase='over';const win=a>b;$('ot').textContent=win?'Zmaga!':'Poraz';$('op').textContent='Končni rezultat '+a+' : '+b+'. '+(win?'CPU je ponižan.':'Revanša?');$('over').classList.remove('hide');msg('','',0.01);updScore();return}
  setupServe();
}
function resetMatch(){S.score=[0,0];S.first=0;P.x=0;P.z=2;C.x=0;C.z=-2;$('menu').classList.add('hide');$('over').classList.add('hide');setupServe()}

function moveTo(p,tx,tz,sp,dt){const dx=tx-p.x,dz=tz-p.z,L=Math.hypot(dx,dz),k=L>0.01?Math.min(sp,L*8)/L:0;p.vx+=(dx*k-p.vx)*Math.min(1,dt*12);p.vz+=(dz*k-p.vz)*Math.min(1,dt*12);p.x+=p.vx*dt;p.z+=p.vz*dt}
function movePlayer(dt){
  const ix=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),iz=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0);
  const srv=(S.phase==='serve'||S.phase==='toss')&&S.server===0;
  if(!ix&&!iz&&S.assist&&S.phase==='rally'&&S.last===1&&S.pHit)moveTo(P,S.pHit.x-S.pHint*0.42,clamp(S.pHit.z+0.42,1.45,3.6),4.6,dt);
  else{const L=Math.hypot(ix,iz)||1;P.vx+=(ix/L*4.3-P.vx)*Math.min(1,dt*14);P.vz+=(iz/L*4.3-P.vz)*Math.min(1,dt*14);P.x+=P.vx*dt;P.z+=P.vz*dt}
  P.x=clamp(P.x,-2.4,2.4);P.z=clamp(P.z,srv?1.6:1.45,srv?1.85:3.6);
}
function moveCpu(dt){
  const D=DIFF();let tx=0,tz=-2.1;
  if((S.phase==='serve'||S.phase==='toss')&&S.server===1){tx=S.csx;tz=-1.7}
  else if(C.plan){
    C.el+=dt;
    if(C.el>C.react){tx=C.plan.x+C.hand*0.42;tz=clamp(C.plan.z-0.3,-3.6,-1.5)}else{tx=C.x;tz=C.z}
    if(C.swingT<0&&!C.hitDone&&C.el>=C.plan.t-0.13){C.swingT=0}
    if(!C.hitDone&&C.el>=C.plan.t-1e-6){C.hitDone=true;C.plan=null;cpuHit()}
  }
  moveTo(C,tx,tz,D.spd,dt);
  if(C.swingT>=0){C.swingT+=dt;if(C.swingT>SW)C.swingT=-1}
}
let tickN=0;
function playerHit(){
  const b=ball.p,hand=b.x>=P.x?1:-1,lead=S.pHit.t-P.q.at;
  P.hitDone=true;marker.visible=false;P.swingT=0.12;P.hand=hand;
  if(Math.abs(b.x-P.x)>1.25||b.y<TY-0.12||b.y>TY+1.5){SFX.whiff();pop('MISS','Prepozno ali predaleč','#ff8a65');return}
  const qt=lead>=0.06&&lead<=0.42?1:lead>0.42?clamp(1-(lead-0.42)/0.5,0.35,1):clamp(0.75+lead*4,0.3,1);
  const qx=clamp(1-Math.max(0,Math.abs(b.x-(P.x+hand*0.42))-0.25)/0.8,0.4,1);
  const q=clamp(qt*qx,0.05,1),tag=lead<0.06?'LATE':lead>0.42?'EARLY':'OK';
  const dx=mouse.x-P.q.mx,dy=mouse.y-P.q.my;
  S.drag={t:clamp(-dy/120,-1,1)*90,s:clamp(-dx/120,-1,1)*170};
  doHit(0,q,hand,P.q.mode,{x:aim.x,z:aim.z},tag);S.drag=null;
}
function tick(){
  const ev=[];
  if(S.phase==='serve'){holdBall();if(S.server===1){S.timer-=DT;if(S.timer<=0)startToss(1,Math.random()<0.4?'slice':'drive')}}
  else if(S.phase==='toss'||S.phase==='rally'||S.phase==='point')stepBall(ball,DT,ev);
  if(S.phase==='toss'&&ball.v.y<0&&ball.p.y<=TY+0.3)strikeServe();
  for(const e of ev){
    if(e.t==='table'){SFX.table(e.vn);if(S.phase==='rally')bounce(e.side)}
    else if(e.t==='floor'){SFX.floor();if(S.phase==='rally')out('Žogica je šla ven')}
    else if(e.t==='net'){SFX.net();S.netHit=true}
    else if(e.t==='cord')SFX.cord();
  }
  movePlayer(DT);moveCpu(DT);
  S.rt+=DT;
  if(S.phase==='rally'&&S.last===1&&S.pHit&&!P.hitDone){
    const late=S.rt-S.pHit.t;
    if(late>=0&&P.q&&canHit(0))playerHit();
    else if(late>0.15){P.hitDone=true;marker.visible=false}
  }
  if(P.swingT>=0){P.swingT+=DT;if(P.swingT>SW)P.swingT=-1}
  if(S.phase==='rally'){
    S.stall=Math.hypot(ball.v.x,ball.v.y,ball.v.z)<0.3?S.stall+DT:0;
    if(S.stall>0.8||Math.abs(ball.p.x)>9||Math.abs(ball.p.z)>9)out('Žogica je šla ven');
  }
  if(S.phase==='point'){S.timer-=DT;if(S.timer<=0)nextPoint()}
  if(S.phase==='rally'||S.phase==='point'||S.phase==='toss'){if(++tickN%2===0){th.unshift([ball.p.x,ball.p.y,ball.p.z]);if(th.length>TN)th.length=TN}}
}

function frame(now){
  const dt=Math.min(0.05,(now-last)/1000);last=now;time+=dt;
  let sdt=dt;if(hitStop>0){hitStop-=dt;sdt*=0.12}
  acc+=sdt;let n=0;while(acc>=DT&&n<40){tick();acc-=DT;n++}
  render(dt);requestAnimationFrame(frame);
}

// start
for(const r of document.querySelectorAll('input[name=df]'))r.addEventListener('change',()=>{S.diff=r.value});
$('go').addEventListener('click',()=>{audio();resetMatch()});
$('again').addEventListener('click',()=>{audio();resetMatch()});
const hot=window.claude&&window.claude.hot;
if(hot&&hot.snapshot)hot.snapshot(()=>({diff:S.diff,assist:S.assist}));
const boot=d=>{d=d||{};if(DIFFS[d.diff]){S.diff=d.diff;const r=$('df-'+d.diff);if(r)r.checked=true}if(typeof d.assist==='boolean')S.assist=d.assist;updChips();updScore();requestAnimationFrame(frame)};
if(hot&&hot.ready)hot.ready(boot);else boot(hot&&hot.data);