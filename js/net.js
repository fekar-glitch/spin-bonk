// Spin Bonk: online 1v1 over WebRTC (PeerJS). OWNER: Claude.
// Each client simulates its own view: "me" is always P at +z, the friend is C at -z, so everything received is rotated by 180 degrees.
// Authority: the client the ball is flying TO rules that flight (hit or point). The other side waits for its message, so scores cannot diverge.
// Latency: after my hit the ball flies slightly slower on my screen (NET.rate), so the friend's answer arrives when the ball reaches them.
const NET={on:false,host:false,rate:1,acc:0,rtt:0.06,conn:null,peer:null,first:0,want:false,theirs:false,seen:0,pos:{x:0,z:0,vx:0,vz:0,at:0}};
const NETV=4,NETID='spinbonk-v1-',NETABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const WHY=['','V mrežo','Servis mora najprej odskočiti na svoji strani','Napaka pri servisu','Odboj na lastni strani','Žogica je šla ven','vrnil'];
const nnum=(v,m)=>typeof v==='number'&&isFinite(v)?clamp(v,-m,m):0;
const nmode=m=>m==='slice'||m==='smash'?m:'drive';

const strokeName=m=>typeof m==='string'&&Object.prototype.hasOwnProperty.call(STROKES,m);
// Only accept a family together with one of its legal animations.
const strokeFamilies={drive:'drive',loop:'top','counter-loop':'top',flick:'top',
  push:'cut',chop:'cut',block:'guard',fish:'guard',lob:'lob',smash:'smash'};
const variants=new Set(['set','forward','back','defensive','emergency']);
function netSend(o){const c=NET.conn;if(c&&c.open)try{c.send(o)}catch(e){}}
function netHit(mode,q,hand,serve){
  const{p,v,w}=ball;
  // Echo this flight number in prep only. A hit never depends on a reply.
  NET.flight=(NET.flight||0)+1;
  netSend({t:'hit',flight:NET.flight,b:[-p.x,p.y,-p.z,-v.x,v.y,-v.z,-w.x,w.y,-w.z],m:mode,q,h:hand,rt:serve?undefined:P.shot?.t,style:serve?undefined:P.shot?.style,variant:serve?undefined:P.shot?.variant,s:serve?1:0,j:S.jay?1:0,f:onFire[0]});
}
// Preparation is visual only. It arrives the same one-way delay before
// the authoritative hit as it was sent. Refresh once at the hand lock.
function netPrepare(h){
  const q=P.q,left=h.t-S.rt;
  if(left>TELEGRAPH||left<0)return;
  const stage=left<=0.09?2:1;
  if((q.sent||0)>=stage&&q.sentFamily===P.family)return;
  q.sent=stage;q.sentFamily=P.family;q.seq=(q.seq||0)+1;
  netSend({t:'prep',family:P.family,flight:NET.incoming,seq:q.seq,m:P.stroke,h:P.hand,variant:P.variant,left,x:-h.x,y:h.y,z:-h.z});
}
// my shot is in the air: guess where the friend hits it (for the animation) and how much to slow the ball down
function netFlight(){
  // Serves are shown from the toss, never fast-forwarded by the receiver.
  const r=predict(1,0.17),lag=clamp(NET.rtt*TEMPO-(S.serving?0:netAhead()),0,0.35);
  NET.acc=0;C.plan=null;C.family=C.mode=C.stroke='drive';C.variant='set';
  // no clear hitting point yet (wide or odd ball): still slow down as for an average flight, the friend may reach it anyway
  if(!r){NET.rate=clamp(0.6/(0.6+lag),0.55,1);return}
  const T=r.hit.t;
  NET.rate=clamp(T/(T+lag),0.55,1);
  prepareHand(C,r.hit,T+lag,true);C.plan={...r.hit,t:T+lag};C.el=0;C.hitDone=false;
}
// Lag hiding is split: my shot flies a bit slower (60 % of the round trip), and the friend's answer starts a little further along its path (40 %, at most 0.12 s).
// Both screens use the same split, so neither side sees a long slow-motion ball.
// Latency is real time, the flight runs in game time.
function netAhead(){return clamp(NET.rtt*TEMPO*0.4,0,0.12)}
function netForward(t){
  const c=cloneB(ball),ev=[];
  for(let i=0,n=Math.round(t/DT);i<n;i++){
    stepBall(c,DT,ev);
    if(ev.length)break;
    Object.assign(ball.p,c.p);Object.assign(ball.v,c.v);Object.assign(ball.w,c.w);
  }
}
// ball steps for this tick (0 or 1)
function netSteps(){if(!NET.on||S.phase!=='rally'||S.last!==0)return 1;NET.acc+=NET.rate;if(NET.acc>=1){NET.acc-=1;return 1}return 0}
let netPosT=0;
function netMove(dt){
  const o=NET.pos;o.at+=dt;
  const a=Math.min(o.at,0.15),k=1-Math.exp(-14*dt),j=1-Math.exp(-18*dt);
  C.x+=(o.x+o.vx*a-C.x)*k;C.z+=(o.z+o.vz*a-C.z)*k;
  const go=o.at<0.4?1:0;C.vx+=(o.vx*go-C.vx)*j;C.vz+=(o.vz*go-C.vz)*j;
  bounds(C,2.4+WX,-HL-3.6,-1.45-ZX);
  if(C.plan){C.el+=dt;if(!C.plan.preview)prepareHand(C,C.plan,C.plan.t-C.el);if(C.el>C.plan.t+0.25){C.plan=null;C.hitDone=true}}
  if(C.swingT>=0){C.swingT+=dt;if(C.swingT>C.swingEnd)C.swingT=-1}
  netPosT+=dt;if(netPosT>=0.045){netPosT=0;netSend({t:'pos',x:P.x,z:P.z,vx:P.vx,vz:P.vz,step:P.step})}
}

const netMsgs={
  hello(m){
    if(m.v!==NETV){netEnd('Različici igre se ne ujemata. Oba osvežita stran.');return}
    if(NET.host&&!NET.on){NET.first=0;netSend({t:'start',first:1});netStart()}
  },
  start(m){if(!NET.host){NET.first=m.first?1:0;netStart()}},
  pos(m){
    const o=NET.pos;
    o.x=-nnum(m.x,5);o.z=-nnum(m.z,8);o.vx=-nnum(m.vx,8);o.vz=-nnum(m.vz,8);o.at=0;
    C.step=m.step==='runback'||m.step==='shuffle'||m.step==='crossover'?m.step:'adjust';
    C.band=depthBand(Math.abs(o.z)-HL);
  },
  prep(m){
    if(S.phase!=='rally'||S.last!==0||!C.plan||!strokeName(m.m))return;
    const seq=nnum(m.seq,1e6);
    if(!NET.flight||m.flight!==NET.flight||!Number.isInteger(seq)||seq<=(C.plan.seq||0)||
       m.family!==strokeFamilies[m.m])return;
    C.plan.seq=seq;C.family=m.family;
    C.stroke=m.m;C.hand=m.h===-1?-1:1;
    C.variant=variants.has(m.variant)?m.variant:'set';
    const h=C.plan;
    h.x=nnum(m.x,5);h.y=clamp(nnum(m.y,3),0.22,TY+1.5);h.z=nnum(m.z,7);
    h.t=C.el+clamp(nnum(m.left,TELEGRAPH),0,TELEGRAPH);
    h.preview=true;
  },
  toss(m){
    if(S.phase==='point')nextPoint(); // their timer ran out a moment earlier
    if(S.phase==='serve'&&S.server===1)startToss(1,nmode(m.m),{
      length:m.len===0||m.len===2?m.len:1,
      spin:nnum(m.spin,165),origin:Number.isFinite(m.origin)?-nnum(m.origin,HW):ball.p.x,
      target:{x:-nnum(m.x,HW),z:Number.isFinite(m.z)?-nnum(m.z,HL):0.8}
    });
  },
  hit(m){
    const serve=!!m.s,ok=serve?(S.phase==='toss'&&S.server===1):(S.phase==='rally'&&S.last===0);
    if(!ok||!Array.isArray(m.b)||m.b.length!==9)return;
    NET.incoming=Number.isSafeInteger(m.flight)&&m.flight>0?m.flight:0;
    const b=m.b,q=clamp(nnum(m.q,1),0,1),mode=serve?nmode(m.m):strokeName(m.m)?m.m:'drive';
    const r0={...ballR};
    ball.p={x:nnum(b[0],6),y:nnum(b[1],5),z:nnum(b[2],7)};ball.v={x:nnum(b[3],40),y:nnum(b[4],40),z:nnum(b[5],40)};ball.w={x:nnum(b[6],900),y:nnum(b[7],900),z:nnum(b[8],900)};
    const pace=Math.hypot(ball.v.x,ball.v.z);
    recordSpin(C); // the wrist follows spin at contact, before flight decay
    if(!serve)netForward(netAhead());
    // the drawn ball slides onto the real path instead of jumping (also after a long delay)
    for(const a of['x','y','z'])ballOff[a]=clamp(r0[a]-ball.p[a],-6,6);
    Object.assign(prevB,ball.p);
    th.length=0; // the new correction must never displace the old flight's trail
    S.phase='rally';S.last=1;S.serving=serve;S.jay=!serve&&!!m.j;if(!serve)S.rally++;S.own=false;S.recv=false;S.netHit=false;S.stall=0;
    C.plan=null;C.hitDone=true;C.hand=m.h===-1?-1:1;C.swingT=0.12;C.sq=1;
    C.family=serve?mode:strokeFamilies[mode];C.mode=mode;
    if(!serve)onFire[1]=Math.round(clamp(nnum(m.f,99),0,99));
    if(!serve&&mode==='smash'){fx('fxCheer',0.55+0.4*q);SFX.roar(0.3+0.3*q,0.9)}
    else if(!serve&&q>0.88&&(mode==='loop'||mode==='counter-loop'||mode==='chop'))fx('fxCheer',0.35);
    if(!serve)beginRecovery(C,mode);
    C.stroke=mode;C.variant=variants.has(m.variant)?m.variant:'set';
    C.shot=!serve&&strokeName(m.style)
      ?{side:C.hand===1?'fh':'bh',style:m.style,variant:C.variant,t:Number.isFinite(m.rt)?clamp(m.rt,0,60):S.rt}:null;
    if(mode==='smash'&&!serve){SFX.smash();shake=0.08+0.08*q}else SFX.paddle(serve?9:pace);
    if(S.jay)jayShow();
    fx('fxHit',1,serve?'serve':S.jay?'jay':mode,q);afterHit(1);
  },
  point(m){if(S.phase==='rally'&&S.last===0)pointTo(m.w?0:1,WHY[m.y|0]||'',true)},
  again(){NET.theirs=true;netRematch();netRematchHint()},
  ping(m){netSend({t:'pong',a:m.a})},
  pong(m){const r=(performance.now()-nnum(m.a,1e12))/1000;if(r>=0&&r<3)NET.rtt+=(r-NET.rtt)*0.25},
  full(){netEnd('Soba je že polna.')},
  bye(){netEnd('Prijatelj je zapustil igro.')}
};
function netRematch(){
  if(!(NET.want&&NET.theirs)||!NET.host)return;
  NET.first=1-NET.first;netSend({t:'start',first:1-NET.first});netStart();
}
function netRematchHint(){
  $('on').textContent=!NET.on?'':NET.want?'Čakam prijatelja …':NET.theirs?'Prijatelj želi revanšo.':'';
}
function netAgain(){
  if(NET.want||S.phase!=='over')return;
  NET.want=true;netSend({t:'again'});netRematchHint();netRematch();
}
function netStart(){
  NET.on=true;NET.want=NET.theirs=false;NET.rate=1;
  Object.assign(NET.pos,{x:0,z:-2-ZX,vx:0,vz:0,at:0});
  $('room').classList.add('hide');$('on').textContent='';setPause(false);netNames();resetMatch();netClock();
}
function netNames(){document.querySelector('#b1 .nm').textContent=NET.on?'PRIJATELJ':'CPU';$('again').textContent=NET.on?'Revanša':'Igraj znova';netPing()}
// small connection light next to the friend's name: green fine, yellow noticeable, red slow
function netPing(){const e=$('png');if(!e)return;e.classList.toggle('hide',!NET.on);if(!NET.on)return;const ms=Math.round(NET.rtt*1000);e.textContent=ms+' ms';e.className=ms<90?'ok':ms<180?'mid':'bad'}

// ---------- connection ----------
let netTry=0;
function netLib(){
  if(window.Peer)return Promise.resolve();
  return new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';s.integrity='sha384-nlUQ8ZqCbvStErob+biJNzSgltf6urV3VGqhfIfzhmg9RXmpeRm76ELw0pYnKlTR';s.crossOrigin='anonymous';s.onload=ok;s.onerror=()=>{s.remove();no(new Error('lib'))};document.head.append(s)});
}
const netSay=t=>{$('rs').textContent=t||''};
function netClose(){
  netTry++;const{peer,conn}=NET;NET.peer=NET.conn=null;NET.on=false;NET.rate=1;
  NET.rtt=0.06;NET.want=NET.theirs=false;netUi(false);netRematchHint();
  if(conn)try{conn.close()}catch(e){}
  if(peer)try{peer.destroy()}catch(e){}
}
// leave the match or room and show the room screen with a reason
function netEnd(why){
  const was=NET.on;netClose();netNames();
  if(was)toMenu();
  $('menu').classList.add('hide');$('room').classList.remove('hide');netSay(why);
}
function netQuit(){netSend({t:'bye'});const p=NET.peer,c=NET.conn;NET.peer=NET.conn=null;netClose();netNames();setTimeout(()=>{try{c&&c.close();p&&p.destroy()}catch(e){}},300)}
function netWire(c){
  NET.conn=c;NET.seen=performance.now();
  c.on('data',m=>{if(NET.conn!==c||!m||typeof m!=='object')return;NET.seen=performance.now();if(Object.prototype.hasOwnProperty.call(netMsgs,m.t))netMsgs[m.t](m)});
  const hi=()=>{if(NET.conn!==c)return;NET.seen=performance.now();netSend({t:'hello',v:NETV});netSend({t:'ping',a:performance.now()})};
  setTimeout(()=>{if(NET.conn===c&&!NET.on)netEnd('Povezava ni uspela. Poskusita znova ali zamenjajta omrežje.')},15000);
  if(c.open)hi();else c.on('open',hi);
  c.on('close',()=>{if(NET.conn===c)netEnd('Povezava s prijateljem je prekinjena.')});
  c.on('error',()=>{if(NET.conn===c)netEnd('Povezava s prijateljem je prekinjena.')});
}
setInterval(()=>{
  if(!NET.conn||!NET.conn.open)return;
  netSend({t:'ping',a:performance.now()});netPing();
  if(performance.now()-NET.seen>8000)netEnd('Prijatelj se ne odziva, povezava je prekinjena.');
},1000);
const NETERR={'peer-unavailable':'Te sobe ni. Preveri kodo.','browser-incompatible':'Ta brskalnik ne podpira igre s prijateljem.'};
async function netOpen(host,code){
  netClose();const my=netTry;NET.host=host;netUi(true);netSay('Povezujem …');
  setTimeout(()=>{if(my===netTry&&!NET.on&&!NET.conn&&!NET.peer?.open)netEnd('Strežnik za sobe se ne odziva. Poskusi znova.')},15000);
  try{await netLib()}catch(e){if(my===netTry)netEnd('Ni povezave s strežnikom za sobe. Preveri internet.');return}
  if(my!==netTry)return;
  if(host)code=Array.from(crypto.getRandomValues(new Uint32Array(5)),n=>NETABC[n%NETABC.length]).join('');
  const peer=NET.peer=host?new Peer(NETID+code):new Peer();
  const mine=()=>NET.peer===peer;
  peer.on('open',()=>{
    if(!mine()||NET.conn)return;
    if(host){$('rc').textContent=code;$('rcode').classList.remove('hide');netSay('Pošlji kodo prijatelju. Igra se začne, ko se pridruži.');return}
    netSay('Iščem sobo '+code+' …');netWire(peer.connect(NETID+code,{reliable:true}));
  });
  peer.on('connection',c=>{
    if(!mine()||!host||NET.conn){c.on('open',()=>{c.send({t:'full'});setTimeout(()=>c.close(),500)});return}
    netWire(c);
  });
  peer.on('disconnected',()=>{if(mine()&&!NET.on&&!peer.destroyed)try{peer.reconnect()}catch(e){}});
  peer.on('error',e=>{
    if(!mine()||NET.on)return; // a running match does not need the room server
    if(host&&e.type==='unavailable-id'){netOpen(true);return}
    netEnd(NETERR[e.type]||'Povezava s strežnikom za sobe ni uspela. Poskusi znova.');
  });
}
function netUi(busy){$('rin').disabled=$('rnew').disabled=$('rjoin').disabled=busy;if(!busy||NET.host)$('rcode').classList.add('hide')}
const netClean=s=>s.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5);
function netInit(){
  const link=()=>location.origin+location.pathname+'#soba='+$('rc').textContent;
  const open=()=>{$('menu').classList.add('hide');$('room').classList.remove('hide');netSay('')};
  $('online').addEventListener('click',()=>{audio();open()});
  $('rback').addEventListener('click',()=>{netClose();$('room').classList.add('hide');$('menu').classList.remove('hide')});
  $('rnew').addEventListener('click',()=>{audio();netOpen(true)});
  $('rform').addEventListener('submit',e=>{e.preventDefault();audio();const c=netClean($('rin').value);$('rin').value=c;if(c.length!==5){netSay('Koda ima 5 znakov.');return}netOpen(false,c)});
  $('rcopy').addEventListener('click',async()=>{
    const my=netTry;
    try{await navigator.clipboard.writeText(link());if(my===netTry)netSay('Povezava je kopirana. Pošlji jo prijatelju.')}
    catch{if(my===netTry)netSay('Kopiranje ni uspelo. Prepiši kodo.')}
  });
  addEventListener('pagehide',()=>{if(NET.on||NET.peer||$('rnew').disabled){netSend({t:'bye'});netEnd('Povezava je zaprta. Poskusi znova.')}});
  const h=/^#soba=([A-Za-z0-9]{5})$/.exec(location.hash);
  if(h){$('rin').value=h[1].toUpperCase();open();netSay('Klikni Pridruži se.')}
}
// Browsers stop animation frames in hidden or covered windows. During a match a worker clock takes over, so the friend never waits.
let netWork=null,netFrame=0;
function netClock(){
  if(netWork||!NET.on)return;
  const u=URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)']));
  netWork=new Worker(u);
  netWork.onmessage=()=>{
    if(!NET.on){netWork.terminate();netWork=null;URL.revokeObjectURL(u);return}
    const now=performance.now();if(now-netFrame>120)advance(now);
  };
}
