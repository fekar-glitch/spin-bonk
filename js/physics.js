// Spin Bonk: shared helpers + ball physics + shot solvers. OWNER: Claude. Pure, no DOM/Three.js except $.
// Classic script: top-level names are shared with the other js/*.js files.
const $=i=>document.getElementById(i);
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const rnd=(a,b)=>a+Math.random()*(b-a);
const gauss=()=>(Math.random()+Math.random()+Math.random()-1.5)*1.15;

// ================= PHYSICS (pure + deterministic, reusable for online play) =================
const TY=0.76,HL=1.78,HW=0.87,NH=0.1525,R=0.02;
const ZX=HL-1.37,WX=HW-0.7625; // extra half length/width over a real table (Jay: bigger table, longer rallies)
const G=9.81,KD=0.12,KM=0.0037,E_T=0.88,MU=0.24,E_F=0.5,DT=1/240,SW=0.34;

// Launch envelope at a set contact, before placement, pressure and brush.
// Speed in m/s, signed topspin in turns/s. Negative means backspin.
const STROKES={
  push:           {min:4, max:7, spin:-16,peak:-43, recovery:0.14},
  block:          {min:7, max:9, spin:5,  peak:20, recovery:0.12},
  drive:          {min:10,max:13,spin:21, peak:43, recovery:0.17},
  flick:          {min:8, max:11,spin:21, peak:43, recovery:0.15},
  loop:           {min:12,max:16,spin:57, peak:92, recovery:0.21},
  'counter-loop': {min:14,max:18,spin:42, peak:75, recovery:0.22},
  smash:          {min:18,max:23.5,spin:0,peak:15, recovery:0.30},
  chop:           {min:7, max:11,spin:-47,peak:-80, recovery:0.22},
  fish:           {min:8, max:12,spin:16, peak:48, recovery:0.19},
  lob:            {min:8, max:12,spin:15, peak:45, recovery:0.23}
};
// Game time runs a little slower than real time. Every flight, bounce and
// spin stays identical, players just get more time to read and react.
const TEMPO=0.9;
const SPIN_LIMIT=590,turn=2*Math.PI,TELEGRAPH=0.235;
function depthBand(depth){
  return depth<0.6?'block':depth<1.2?'attack':depth<2?'counter':depth<3.2?'defence':'emergency';
}
function freeFlight(b,dt){
  const p=b.p,v=b.v,w=b.w,s=Math.hypot(v.x,v.y,v.z);
  // gravity + quadratic drag + Magnus (w x v)
  const cx=w.y*v.z-w.z*v.y,cy=w.z*v.x-w.x*v.z,cz=w.x*v.y-w.y*v.x;
  // Limit lift to Cl=0.42. sigma = R |w cross v| / speed^2.
  const cross2=cx*cx+cy*cy+cz*cz,limit=0.279*0.42*s*s;
  const km=KM*KM*cross2>limit*limit?limit/Math.sqrt(cross2):KM;
  v.x+=(-KD*s*v.x+km*cx)*dt;
  v.y+=(-G-KD*s*v.y+km*cy)*dt;
  v.z+=(-KD*s*v.z+km*cz)*dt;
  p.x+=v.x*dt;p.y+=v.y*dt;p.z+=v.z*dt;
  const d=1-0.12*dt;w.x*=d;w.y*=d;w.z*=d;
}
function stepBall(b,dt,ev){
  const {p,v,w}=b,py=p.y,pz=p.z;
  freeFlight(b,dt);
  // net
  if((pz>0)!==(p.z>0)&&Math.abs(p.x)<HW+0.15&&p.y-R<TY+NH&&p.y>TY-0.03){
    if(p.y>TY+NH-R*0.6){v.z*=0.45;v.x*=0.8;v.y=Math.abs(v.y)*0.4+0.7;ev&&ev.push({t:'cord'})}
    else{p.z=(pz>0?1:-1)*(R+0.002);v.z*=-0.12;v.x*=0.5;v.y*=0.4;w.x*=0.3;w.y*=0.3;w.z*=0.3;ev&&ev.push({t:'net'})}
  }
  // table: restitution + friction impulse on contact point (hollow sphere, I=2/3 m r^2)
  if(v.y<0&&p.y-R<TY&&py-R>=TY-0.006&&Math.abs(p.x)<=HW+0.01&&Math.abs(p.z)<=HL+0.01){
    p.y=TY+R;const vn=-v.y;
    if(vn<0.08)v.y=0;
    else{
      v.y=vn*E_T;
      const cx=v.x+w.z*R,cz=v.z-w.x*R;
      let dx=-0.4*cx,dz=-0.4*cz;const lim=MU*(1+E_T)*vn,m=Math.hypot(dx,dz);
      if(m>lim){dx*=lim/m;dz*=lim/m}
      v.x+=dx;v.z+=dz;w.x-=1.5/R*dz;w.z+=1.5/R*dx;
      ev&&ev.push({t:'table',x:p.x,z:p.z,side:p.z>0?0:1,vn,dx,dz});
    }
  }
  // floor
  if(p.y<R){p.y=R;if(v.y<0){const vn=-v.y;v.y=vn*E_F;v.x*=0.7;v.z*=0.7;if(vn>0.3&&ev)ev.push({t:'floor',vn})}}
}
const cloneB=b=>({p:{...b.p},v:{...b.v},w:{...b.w}});
function simUntil(b,maxT,n){
  const c=cloneB(b),ev=[],out=[];let net=false;const steps=maxT/DT;
  for(let i=1;i<=steps;i++){
    ev.length=0;stepBall(c,DT,ev);
    for(const e of ev){
      if(e.t==='net'||e.t==='cord')net=true;
      else if(e.t==='table'){out.push({x:e.x,z:e.z,side:e.side,t:i*DT});if(out.length>=n)return{b:out,net}}
      else if(e.t==='floor')return{b:out,net,floor:{x:c.p.x,z:c.p.z}};
    }
  }
  return{b:out,net};
}
function trav(r,idx,S,d){
  if(r.b.length>idx){const q=r.b[idx];return(q.x-S.x)*d.x+(q.z-S.z)*d.z}
  if(r.net)return Math.abs(S.z)/Math.max(0.2,Math.abs(d.z))*0.98;
  if(r.floor)return(r.floor.x-S.x)*d.x+(r.floor.z-S.z)*d.z;
  return 1e3;
}
const mkB=(S,d,hs,vy,w)=>({p:{x:S.x,y:S.y,z:S.z},v:{x:d.x*hs,y:vy,z:d.z*hs},w:{x:w.x,y:w.y,z:w.z}});
function vyFor(S,d,hs,w,want,idx){
  let lo=-9,hi=9,best=0,error=Infinity;
  for(let k=0;k<20;k++){
    const vy=(lo+hi)/2,r=simUntil(mkB(S,d,hs,vy,w),2.5,idx+1);
    const delta=trav(r,idx,S,d)-want;
    if(delta<0)lo=vy;else hi=vy;
    // At 240 Hz adjacent bounce positions can differ by several centimetres.
    if(!idx&&r.b[0]&&!r.net&&Math.abs(delta)<error){best=vy;error=Math.abs(delta)}
  }
  return error<0.06?best:(lo+hi)/2;
}
function dirW(dx,dz,top,side){const L=Math.hypot(dx,dz)||1,d={x:dx/L,z:dz/L};return{d,w:{x:top*d.z,y:side,z:-top*d.x}}}
// Deep defence or short placement: a trial can miss the table, making the
// floor a poor estimate of landing depth. Aim at table height at a fixed
// tick instead, then verify the entire flight with real collisions.
function returnArc(S,T,hs,top,side){
  const dx=T.x-S.x,dz=T.z-S.z,L=Math.hypot(dx,dz),dy=TY+R-S.y;
  const drag=Math.expm1(KD*L)/(KD*L);
  // A low pickup from the back fence can run out of range at vy=9.
  // Supply enough horizontal pace for a roughly one-second lob.
  if(Math.abs(S.z)>HL+1)hs=Math.max(hs,L*drag/1.03);
  const f=S.z/-dz;
  const clear=Math.sqrt(Math.max(0,2*(NH+0.03+dy*(1-f))/(G*f*(1-f))));
  // Quantise the flight time first. Magnus helps topspin dive onto
  // a short target and makes a chop float, changing minimum net clearance.
  const pace=L*drag/hs;
  const start=clamp(Math.max(pace,clear/Math.sqrt(clamp(1+KM*top*hs/G,0.64,2.25))),0.11,1.22);
  for(const duration of [start,start*1.07,Math.max(clear,start*1.17),1.05,1.28,Math.min(start,1.12)]){
    const steps=Math.ceil(duration/DT),t=steps*DT;
    let vx=dx*drag/t,vz=dz*drag/t,vy=dy/t+G*t*0.56;
    for(let i=0;i<10;i++){
      const {w}=dirW(vx,vz,top,side),v={x:vx,y:vy,z:vz};
      const b={p:{...S},v:{...v},w:{...w}};
      for(let j=0;j<steps;j++)freeFlight(b,DT);
      const ex=T.x-b.p.x,ey=TY+R-0.001-b.p.y,ez=T.z-b.p.z;
      if(Math.abs(ey)<0.001&&Math.hypot(ex,ez)<0.007){
        if(Math.abs(vy)>9||Math.hypot(vx,vz)>hs*1.05)break;
        const r=simUntil({p:S,v,w},2.5,1),q=r.b[0];
        if(q&&(q.z>0)===(T.z>0)&&!r.net&&Math.hypot(q.x-T.x,q.z-T.z)<0.007)return {v,w};
        break;
      }
      vx+=ex*drag/t;vz+=ez*drag/t;vy+=ey*drag/t;
    }
    if(duration>=start*1.07){side*=0.75;top*=0.7}
  }
  return null;
}
// find launch velocity so the ball (with its spin) lands on T. If the wanted pace cannot clear the net
// and still land there, slow down (and ease the spin) until it does; otherwise keep the closest attempt.
function solveShot(S,T,hs,top,side,player=false){
  let best=null,bestE=1e9;
  if(S.z*T.z<0&&Math.abs(T.z)<=HL&&Math.abs(T.x)<=HW){
    const arc=returnArc(S,T,hs,top,side);
    if(arc)return arc;
    // At the back fence a heavily sliced diagonal may exhaust the
    // horizontal speed budget. Ease spin before the slow bisection path.
    if(Math.abs(S.z)>HL+1){
      const rescue=returnArc(S,T,hs*1.08,top*0.6,side*0.4);
      if(rescue)return rescue;
    }
  }
  for(let tr=0;tr<15;tr++){
    let ax=T.x;
    for(let it=0;it<6;it++){
      const{d,w}=dirW(ax-S.x,T.z-S.z,top,side);
      const vy=vyFor(S,d,hs,w,(T.x-S.x)*d.x+(T.z-S.z)*d.z,0);
      const r=simUntil(mkB(S,d,hs,vy,w),2.5,1),q=r.b[0];
      const e=q?Math.hypot(q.x-T.x,q.z-T.z)+(r.net?5:0):10;
      if(e<bestE){bestE=e;best={v:{x:d.x*hs,y:vy,z:d.z*hs},w}}
      if(e<0.007||!q||r.net||player&&q.side===0&&vy>8.99)break;
      // The bounce is quantised to a 240 Hz tick. Trim the pace by a
      // fraction of a tick instead of chasing a depth error with aim.
      if(e<0.05){
        const along=(q.x-T.x)*d.x+(q.z-T.z)*d.z;
        hs*=1-clamp(along/Math.max(1,Math.hypot(T.x-S.x,T.z-S.z)),-0.009,0.009);
      }
      ax-=(q.x-T.x)*(it>2?0.7:1); // damped: strong side spin makes the curve sensitive to the aim
    }
    if(bestE<0.05)break;
    // strong side spin curves too far first: ease it before slowing down much
    side*=0.8;if(tr>0)hs=Math.max(1.8,hs*0.88);if(tr>2)top*=0.85;
  }
  return best;
}
// At a fixed downward launch speed, correct both horizontal components from
// the second bounce. Measure overshoots at table height too, but only
// accept two real table events with a clean net crossing.
function playerServe(S,T,top,side,length){
  const dx=T.x-S.x,dz=T.z-S.z,dist=Math.hypot(dx,dz);
  const drop=length===0?1.15:length===2?3.5:clamp(1.45-T.z,1.8,3.3);
  const ev=[];
  let best=null,error=Infinity;
  for(const down of [drop,2.7,1.7,3.8,0.65]){
    let vx=dx*2.15+side*0.0035,vz=dz*2.15;
    for(let i=0;i<8;i++){
      const {w}=dirW(vx,vz,top,side),v={x:vx,y:-down,z:vz};
      const b={p:{...S},v:{...v},w:{...w}};
      let first=null;
      for(let j=1;j<=300;j++){
        ev.length=0;stepBall(b,DT,ev);
        const event=ev[0];
        if(event&&event.t!=='table')break;
        if(first&&(event||b.v.y<0&&b.p.y<=TY+R)){
          const x=b.p.x,z=b.p.z,ex=T.x-x,ez=T.z-z,e=Math.hypot(ex,ez);
          if(event&&event.side===1&&Math.abs(x)<HW&&z>-HL&&e<error){
            best={v,w,bounces:[first,{x,z,side:1,t:j*DT}]};error=e;
            if(e<0.005)return best;
          }
          const gain=clamp(Math.hypot(vx,vz)/dist,1.5,2.8);
          vx+=ex*gain;vz+=ez*gain;
          break;
        }
        if(event){
          if(event.side!==0)break;
          first={x:event.x,z:event.z,side:0,t:j*DT};
        }
      }
      if(vx===v.x&&vz===v.z)break;
    }
    if(error<0.012)break;
  }
  return error<0.035?best:solveServe(S,T,top,side,length);
}
// serve: first bounce on own half, second on target. Tries several first-bounce spots (and easier spin)
// and keeps the legal serve that lands closest to the target.
function solveServe(S,T,top,side,length=1){
  const sg=S.z>0?1:-1;let best=null,bestE=1e9;
  for(const[f,sp]of[[[0.45,0.75,0.85][length],1],[0.6,1],[0.45,1],[0.85,1],[0.75,1],[0.6,0.6],[0.45,0.6],[0.6,0.25],[0.45,0.25]]){
    let ax=T.x;
    for(let it=0;it<4;it++){
      const{d,w}=dirW(ax-S.x,T.z-S.z,top*sp,side*sp);
      const want1=Math.abs(S.z-sg*HL*f)/Math.abs(d.z),want2=(T.x-S.x)*d.x+(T.z-S.z)*d.z;
      let lo=1.5,hi=11,hs=0,vy=0,r=null;
      for(let k=0;k<13;k++){
        hs=(lo+hi)/2;vy=vyFor(S,d,hs,w,want1,0);r=simUntil(mkB(S,d,hs,vy,w),2.5,2);
        if(!r.net&&trav(r,1,S,d)>=want2)hi=hs;else if(r.net&&vy<-1)hi=hs;else lo=hs;
      }
      const q=r.b[1],legal=!r.net&&q&&(r.b[0].z>0)===(sg>0)&&(q.z>0)!==(sg>0)&&Math.abs(q.x)<HW&&Math.abs(q.z)<HL;
      const e=q?Math.hypot(q.x-T.x,q.z-T.z)+(legal?0:5):10;
      if(e<bestE){bestE=e;best={v:{x:d.x*hs,y:vy,z:d.z*hs},w,bounces:r.b}}
      if(e<0.02||!q)break;
      ax-=q.x-T.x;
    }
    if(bestE<0.06)break;
  }
  if(bestE>=5&&(top||side)){
    return solveServe(S,{x:T.x*0.9,z:T.z*0.93},0,0,length);
  }
  return best;
}
