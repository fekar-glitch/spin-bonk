// Spin Bonk: Three.js scene, models, animation, FX. OWNER: Codex. Reads game state (ball,S,P,C,aim), never changes rules.
// Classic script: top-level names are shared with the other js/*.js files.
// ================= SCENE =================
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const cv=renderer.domElement;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x07080d);scene.fog=new THREE.Fog(0x07080d,10,27);
const cam=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,0.05,80);cam.position.set(0,1.95,3.8);
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()});
const std=(c,o)=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:0.6},o||{}));
const bas=(c,o)=>new THREE.MeshBasicMaterial(Object.assign({color:c},o||{}));
function mk(geo,mat,x,y,z,par){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);(par||scene).add(m);return m}
const Box=(a,b,c)=>new THREE.BoxGeometry(a,b,c);

scene.add(new THREE.HemisphereLight(0x8a96c8,0x0c0c14,0.55));
const spot=new THREE.SpotLight(0xffffff,1.7,22,0.62,0.55,1);
spot.position.set(0,7.5,0.4);spot.target.position.set(0,TY,0);spot.castShadow=true;spot.shadow.mapSize.set(1024,1024);spot.shadow.bias=-0.0005;
scene.add(spot,spot.target);
const glow=new THREE.PointLight(0xff2d55,1.6,5,2);glow.position.set(0,0.3,0);scene.add(glow);

const floor=mk(new THREE.PlaneGeometry(80,80),std(0x0b0d14,{roughness:0.85}),0,0,0);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
const grid=new THREE.GridHelper(40,40,0x252b3d,0x151926);grid.position.y=0.002;scene.add(grid);
[0xff2d55,0x4fd8ff,0xff2d55].forEach((c,i)=>{const r=mk(new THREE.TorusGeometry(14,0.04,6,120),bas(c),0,1.5+i*1.8,0);r.rotation.x=Math.PI/2});

// crowd of wobbly blobs
const CN=240,crowd=new THREE.InstancedMesh(new THREE.SphereGeometry(0.32,7,5),std(0xffffff,{flatShading:true,roughness:0.8}),CN);
const cData=[],pal=[0xff2d55,0x4fd8ff,0xffe14d,0x8a7dff,0x5cf2a6,0xff8a3d,0xeeeeee],tmpM=new THREE.Matrix4(),tmpC=new THREE.Color();
for(let i=0;i<CN;i++){const row=i%4,a=(i/CN)*Math.PI*2+row*0.4,r=8.5+row*1.3;cData.push({x:Math.sin(a)*r,z:Math.cos(a)*r,y:0.35+row*0.75,ph:rnd(0,6),s:rnd(0,1.5)});crowd.setColorAt(i,tmpC.set(pal[i%pal.length]))}
scene.add(crowd);
for(let row=0;row<4;row++){const t=mk(new THREE.TorusGeometry(8.5+row*1.3,0.09,4,90),std(0x1a1e2c),0,row*0.75,0);t.rotation.x=Math.PI/2}

// table
const tableTop=mk(Box(HW*2,0.03,HL*2),std(0x0c0d12,{roughness:0.3,metalness:0.15}),0,TY-0.015,0);tableTop.receiveShadow=true;
const neon=bas(0xff2d55);
for(const s of[-1,1]){mk(Box(0.02,0.036,HL*2+0.02),neon,s*HW,TY-0.016,0);mk(Box(HW*2+0.02,0.036,0.02),neon,0,TY-0.016,s*HL)}
const lm=bas(0xd8dde8);
mk(Box(0.006,0.002,HL*2-0.04),lm,0,TY+0.001,0);
for(const s of[-1,1]){mk(Box(0.012,0.002,HL*2-0.04),lm,s*(HW-0.03),TY+0.001,0);mk(Box(HW*2-0.04,0.002,0.012),lm,0,TY+0.001,s*(HL-0.03))}
const legM=std(0x1b1e28,{metalness:0.5,roughness:0.4});
for(const sx of[-1,1])for(const sz of[-1,1])mk(Box(0.06,TY-0.03,0.06),legM,sx*(HW-0.15),(TY-0.03)/2,sz*(HL-0.35));
const nc=document.createElement('canvas');nc.width=nc.height=32;const nx=nc.getContext('2d');nx.strokeStyle='rgba(255,255,255,.6)';nx.lineWidth=3;nx.strokeRect(0,0,32,32);
const nt=new THREE.CanvasTexture(nc);nt.wrapS=nt.wrapT=THREE.RepeatWrapping;nt.repeat.set(70,6);
mk(new THREE.PlaneGeometry(HW*2+0.3,NH),bas(0xffffff,{map:nt,transparent:true,opacity:0.55,depthWrite:false,side:THREE.DoubleSide}),0,TY+NH/2,0);
mk(Box(HW*2+0.3,0.02,0.01),bas(0xffffff),0,TY+NH-0.01,0);
for(const s of[-1,1])mk(Box(0.025,NH+0.03,0.04),legM,s*(HW+0.15),TY+NH/2,0);

// ball, shadow, trail, reticle, landing marker
const ballM=mk(new THREE.SphereGeometry(0.028,18,14),std(0xfff4e6,{emissive:0xffcf8a,emissiveIntensity:0.35,roughness:0.35}),0,TY+0.4,0);
mk(new THREE.SphereGeometry(0.009,8,6),bas(0xff2d55),0.025,0,0,ballM);mk(new THREE.SphereGeometry(0.009,8,6),bas(0xff2d55),-0.025,0,0,ballM);
const shadow=mk(new THREE.CircleGeometry(0.045,20),bas(0x000000,{transparent:true,opacity:0.55,depthWrite:false}),0,0,0);shadow.rotation.x=-Math.PI/2;
const TN=50,trail=new THREE.InstancedMesh(new THREE.SphereGeometry(0.022,8,6),bas(0xffffff,{blending:THREE.AdditiveBlending,transparent:true,depthWrite:false}),TN);
for(let i=0;i<TN;i++){trail.setColorAt(i,tmpC.set(0));trail.setMatrixAt(i,tmpM.makeTranslation(0,-5,0))}
scene.add(trail);const th=[];
const reticle=new THREE.Group();scene.add(reticle);
const retM=bas(0xffffff,{transparent:true,opacity:0.9,depthWrite:false});
mk(new THREE.RingGeometry(0.06,0.08,36),retM,0,0,0,reticle).rotation.x=-Math.PI/2;
mk(new THREE.CircleGeometry(0.015,12),retM,0,0,0,reticle).rotation.x=-Math.PI/2;
const marker=mk(new THREE.RingGeometry(0.045,0.065,28),bas(0xffe14d,{transparent:true,opacity:0.85,depthWrite:false}),0,TY+0.003,0);marker.rotation.x=-Math.PI/2;marker.visible=false;

// goofy players
function makeGuy(col,band,rotY){
  const g=new THREE.Group();g.rotation.y=rotY;scene.add(g);
  const fm=c=>std(c,{flatShading:true,roughness:0.55});
  const body=mk(new THREE.SphereGeometry(0.3,10,8),fm(col),0,0.88,0,g);body.scale.set(1,1.6,0.9);body.castShadow=true;
  for(const s of[-1,1]){mk(new THREE.CylinderGeometry(0.05,0.05,0.42,6),fm(0x1a1d27),s*0.12,0.22,0,g).castShadow=true;mk(Box(0.13,0.08,0.22),fm(band),s*0.12,0.04,0.04,g)}
  mk(new THREE.TorusGeometry(0.21,0.028,6,18),fm(band),0,1.2,0,g).rotation.x=Math.PI/2;
  const eyes=[],pupils=[];
  for(const s of[-1,1]){eyes.push(mk(new THREE.SphereGeometry(0.075,12,10),std(0xffffff,{roughness:0.3}),s*0.095,1.08,0.2,g));pupils.push(mk(new THREE.SphereGeometry(0.036,10,8),bas(0x0a0a0a),s*0.095,1.08,0.26,g))}
  mk(Box(0.12,0.02,0.02),bas(0x111111),0,0.96,0.255,g);
  const arm=new THREE.Group();arm.position.set(-0.27,0.95,0.02);g.add(arm);
  const ua=mk(new THREE.CylinderGeometry(0.042,0.042,0.42,6),fm(col),0,0,0.21,arm);ua.rotation.x=Math.PI/2;ua.castShadow=true;
  const pad=new THREE.Group();pad.position.set(0,0,0.44);arm.add(pad);
  mk(new THREE.CylinderGeometry(0.02,0.022,0.12,8),std(0xc8955a),0,0.04,0,pad);
  const bl=mk(new THREE.CylinderGeometry(0.17,0.17,0.012,24),std(0xe8213b,{roughness:0.5}),0,0.25,0.004,pad);bl.rotation.x=Math.PI/2;bl.castShadow=true;
  mk(new THREE.CylinderGeometry(0.17,0.17,0.012,24),std(0x111111),0,0.25,-0.008,pad).rotation.x=Math.PI/2;
  return{g,body,arm,eyes,pupils,rotY};
}
// ================= RENDER =================
let last=performance.now(),acc=0,hitStop=0,shake=0,crowdJ=0,time=0;
const camBase=new THREE.Vector3(0,1.95,3.8),look=new THREE.Vector3(0,0.8,-0.8),lookT=new THREE.Vector3(),tv=new THREE.Vector3(),ax=new THREE.Vector3(),trailCol=new THREE.Color();
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const MODECOL={drive:0xffffff,slice:0x4fb8ff,smash:0xff2d55};
function lookAtBall(gy){
  gy.g.updateMatrixWorld();tv.copy(ballM.position);gy.g.worldToLocal(tv);
  for(let i=0;i<2;i++){const e=gy.eyes[i].position;let dx=tv.x-e.x,dy=tv.y-e.y,dz=tv.z-e.z;const L=Math.hypot(dx,dy,dz)||1;dx/=L;dy/=L;dz=Math.max(dz/L,0.4);const n=Math.hypot(dx,dy,dz);gy.pupils[i].position.set(e.x+dx/n*0.05,e.y+dy/n*0.05,e.z+dz/n*0.05)}
}
function render(dt){
  updAim();
  ballM.position.set(ball.p.x,ball.p.y,ball.p.z);
  const wl=Math.hypot(ball.w.x,ball.w.y,ball.w.z);if(wl>1){ax.set(ball.w.x/wl,ball.w.y/wl,ball.w.z/wl);ballM.rotateOnWorldAxis(ax,wl*dt*0.06)}
  const onT=Math.abs(ball.p.x)<HW&&Math.abs(ball.p.z)<HL&&ball.p.y>=TY;
  const sy=onT?TY+0.002:0.003,hg=Math.max(0,ball.p.y-sy),sc=1+hg*1.2;
  shadow.position.set(ball.p.x,sy,ball.p.z);shadow.scale.set(sc,sc,sc);shadow.material.opacity=clamp(0.55-hg*0.35,0.08,0.55);
  // trail tinted by spin: red = topspin, blue = backspin
  const hv=Math.hypot(ball.v.x,ball.v.z)||1,tp=(ball.w.x*ball.v.z-ball.w.z*ball.v.x)/hv;
  trailCol.set(tp>60?0xff5a3c:tp<-60?0x4fb8ff:0xffffff);
  for(let i=0;i<TN;i++){const h=th[i];if(!h){trail.setMatrixAt(i,tmpM.makeTranslation(0,-5,0));continue}const f=1-i/TN;tmpM.makeScale(f,f,f).setPosition(h[0],h[1],h[2]);trail.setMatrixAt(i,tmpM);trail.setColorAt(i,tmpC.copy(trailCol).multiplyScalar(f*0.55))}
  trail.instanceMatrix.needsUpdate=true;trail.instanceColor.needsUpdate=true;
  // players
  for(const p of PL){
    const gy=p.guy;p.hop=Math.max(0,p.hop-dt*1.6);p.sq=Math.max(0,p.sq-dt*5);
    const hopY=p.hop>0?Math.sin((1-p.hop)*Math.PI)*0.35:0;
    gy.g.position.set(p.x,hopY,p.z);
    const sp=Math.hypot(p.vx,p.vz);
    gy.body.position.y=0.88+Math.abs(Math.sin(time*12))*0.035*Math.min(1,sp/2);
    gy.body.scale.set(1+p.sq*0.15,1.6-p.sq*0.25,0.9+p.sq*0.1);
    let ang=-0.45,lift=0;
    if(p.swingT>=0){const s=clamp(p.swingT/SW,0,1),e=1-Math.pow(1-s,3);ang=p.hand===1?-1.4+2.2*e:1.6-2.0*e;lift=Math.sin(s*Math.PI)*0.25}
    gy.arm.rotation.set(-lift,ang,0);
    gy.g.rotation.y=gy.rotY+ang*0.18;gy.g.rotation.z=(gy.rotY?1:-1)*p.vx*0.04;
    lookAtBall(gy);
  }
  if(marker.visible&&S.pHit){const rem=S.pHit.t-S.rt,ms=1+clamp(rem,0,1)*3.5;marker.scale.set(ms,ms,ms);marker.material.color.set(P.q?0xffffff:rem<=0.42&&rem>=0.06?0x5cf2a6:0xffe14d)}
  // reticle + mode
  const mode=curMode(),live=S.phase!=='menu'&&S.phase!=='over';
  reticle.visible=live;reticle.position.set(aim.x,TY+0.004,aim.z);const rs=1+Math.sin(time*6)*0.08;reticle.scale.set(rs,rs,rs);retM.color.set(MODECOL[mode]);
  const si=sideIn();$('md').textContent=mode.toUpperCase()+(si>0?' + spin levo':si<0?' + spin desno':'');
  // crowd
  crowdJ=Math.max(0,crowdJ-dt*0.7);
  for(let i=0;i<CN;i++){const c=cData[i];tmpM.makeTranslation(c.x,c.y+Math.abs(Math.sin(time*(2+c.s)+c.ph))*(0.04+crowdJ*0.5),c.z);crowd.setMatrixAt(i,tmpM)}
  crowd.instanceMatrix.needsUpdate=true;
  // camera behind player
  tv.set(P.x*0.55,1.95,P.z+1.75);camBase.lerp(tv,1-Math.exp(-5*dt));
  lookT.set(P.x*0.25+ball.p.x*0.1,0.78,-0.7);look.lerp(lookT,1-Math.exp(-4*dt));
  cam.position.copy(camBase);
  if(shake>0.002&&!reduce){cam.position.x+=(Math.random()-0.5)*shake;cam.position.y+=(Math.random()-0.5)*shake}
  shake*=Math.exp(-7*dt);
  cam.lookAt(look);
  if(msgT>0){msgT-=dt;if(msgT<=0)$('msg').style.opacity=0}
  renderer.render(scene,cam);
}
