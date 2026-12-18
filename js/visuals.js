// Spin Bonk: Three.js scene, models, animation, FX. OWNER: Codex. Reads game state (ball,S,P,C,aim), never changes rules.
// Classic script: top-level names are shared with the other js/*.js files.
// ================= SCENE =================
const renderer=new THREE.WebGLRenderer({antialias:true});
let visualDpr=Math.min(devicePixelRatio,2);
renderer.setPixelRatio(visualDpr);
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const cv=renderer.domElement;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x07080d);scene.fog=new THREE.Fog(0x07080d,10,27);
const cam=new THREE.PerspectiveCamera(37,innerWidth/innerHeight,0.05,80);
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()});
// Average complete seconds, ignoring paused/hidden frames. A failed
// upgrade backs off so a 60 Hz display at its limit cannot keep cycling.
let sampleTime=0,sampleFrames=0,slowSeconds=0,fastSeconds=0;
let upgradeDelay=12,sinceUpgrade=Infinity;
function adaptResolution(dt){
  if(!(dt>0)||document.hidden)return;
  sampleTime+=dt;sampleFrames++;sinceUpgrade+=dt;
  const ceiling=Math.min(devicePixelRatio,2);
  if(sampleTime>=1){
    const ms=sampleTime*1000/sampleFrames;
    slowSeconds=ms>20?slowSeconds+1:0;
    fastSeconds=ms<17.3?fastSeconds+1:0;
    sampleFrames=sampleTime=0;
  }
  if(S.phase!=='serve'&&S.phase!=='point'&&S.phase!=='menu')return;
  let next=Math.min(visualDpr,ceiling);
  if(slowSeconds>=3)next=Math.min(ceiling,Math.max(1,next-0.25));
  else if(fastSeconds>=upgradeDelay)next=Math.min(ceiling,next+0.125);
  if(next===visualDpr)return;
  if(next>visualDpr)sinceUpgrade=0;
  else{
    upgradeDelay=sinceUpgrade<10?Math.min(120,upgradeDelay*2):12;
    sinceUpgrade=Infinity;
  }
  visualDpr=next;
  renderer.setPixelRatio(next);
  sampleFrames=sampleTime=slowSeconds=fastSeconds=0;
}
const std=(c,o)=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:0.6},o||{}));
const bas=(c,o)=>new THREE.MeshBasicMaterial(Object.assign({color:c},o||{}));
function mk(geo,mat,x,y,z,par){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);(par||scene).add(m);return m}
const Box=(a,b,c)=>new THREE.BoxGeometry(a,b,c);

scene.add(new THREE.HemisphereLight(0x8a96c8,0x0c0c14,0.55));
const spot=new THREE.SpotLight(0xffffff,1.7,22,0.62,0.55,1);
spot.position.set(0,7.5,0.4);spot.target.position.set(0,TY,0);spot.castShadow=true;spot.shadow.mapSize.set(896,896);spot.shadow.bias=-0.0005;
scene.add(spot,spot.target);
const glow=new THREE.PointLight(0xff2d55,1.6,5,2);glow.position.set(0,0.3,0);scene.add(glow);

// Three open banks. Keep the camera end clear even during a deep retreat.
const bankX=HW+2.36,bankZ=HL+4.20,bankStep=0.63,bankRise=0.38;
const courtMap=arenaCanvas(1024,1024,(ctx,w,h)=>{
  ctx.translate(w/2,h/2);ctx.scale(w/12,h/12);
  ctx.fillStyle='#101324';ctx.fillRect(-6,-6,12,12);
  const x=bankX-0.44,z=bankZ-0.43;
  const surface=ctx.createLinearGradient(0,-z,0,z);
  surface.addColorStop(0,'#22385a');surface.addColorStop(0.52,'#172841');surface.addColorStop(1,'#36233e');
  ctx.fillStyle=surface;ctx.fillRect(-x,-z,2*x,2*z);
  ctx.lineWidth=0.022;ctx.strokeStyle='#536381';ctx.strokeRect(-x,-z,2*x,2*z);
  function reflection(px,pz,rx,rz,color){
    ctx.save();ctx.translate(px,pz);ctx.scale(rx,rz);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);g.addColorStop(1,'transparent');
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  reflection(0,0,HW+0.85,HL+0.84,'rgba(2,3,14,0.94)');
  for(const side of [-1,1]){
    ctx.fillStyle=side<0?'#37769b':'#9a405e';
    ctx.fillRect(-x,side*(z+0.09)-0.025,2*x,0.05);
    ctx.fillRect(side*x-0.055,-0.025,0.11,0.05);
    ctx.fillRect(side*(x-0.18)-0.015,-0.35,0.03,0.70);
    for(const end of [-1,1]){
      const light=end<0?'rgba(75,186,255,0.32)':'rgba(255,60,107,0.28)';
      const poolZ=end<0?-z+0.40:2.74;
      reflection(side*2.35,poolZ,0.85,2.1,light);
      reflection(side*2.35,poolZ,0.18,1.3,light);
      ctx.fillStyle=end<0?'#4487a8':'#a44968';
      for(let j=0;j<3;j++){
        ctx.save();ctx.translate(side*(x-0.30-j*0.13),end*(z-0.14));
        ctx.transform(1,0,side*end*0.65,1,0,0);ctx.fillRect(0,-0.08,0.07,0.16);ctx.restore();
      }
    }
    reflection(side*HW,0,0.38,HL+0.24,'rgba(255,30,74,0.24)');
  }
});
const floor=mk(new THREE.PlaneGeometry(12,12),std(0xffffff,{
  map:courtMap,emissiveMap:courtMap,emissive:0x888888,roughness:0.68
}),0,0,0);
floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;

const tmpM=new THREE.Matrix4(),cData=[];
for(let row=0;row<4;row++){
  const x=bankX+0.38+row*bankStep,z=bankZ+0.38+row*bankStep;
  function seat(px,pz,delay){
    cData.push({x:px,z:pz,y:0.15+row*bankRise,delay:delay+row*0.024,
      ph:rnd(0,6.28),w:rnd(0.52,0.61),h:rnd(0.67,0.84)});
  }
  for(let i=-5-row;i<=5+row;i++){
    const px=i*0.60+(row%2-0.5)*0.24;
    seat(px,-z,0.34+px*0.15/x);
  }
  for(const side of [-1,1])for(let i=0;i<12+row;i++){
    const pz=-z+0.59+i*0.61+row%2*0.20;
    seat(side*x,pz,0.34+side*(0.15+(pz+z)*0.016));
  }
}
// One illustrated atlas, all fans in one draw. Eight people, each drawn
// twice: calm (bottom half of the canvas, row 0) and cheering with arms up
// (top half, row 1, because the texture is flipped). The quad is about
// 1.37 times taller than wide, so draw in a 256 x 350 space.
const fanAtlas=arenaCanvas(2048,512,ctx=>{
  const skins=['#f1c7a5','#d9a07a','#a36a45','#f5d2b8','#7a4a2f','#e0ac85','#c98d62','#8d5a3b'];
  const hairs=['#2a1a12','#d8b25a','#111018','#8b4a22','#4a2c17','#b4472b','#2b2b2b','#6b4a33'];
  const shirts=['#e0344f','#2f7fd6','#f2c14e','#35a67a','#8c55d6','#ff7a3d','#ededed','#25c7d9'];
  const ink='#151323';
  function oval(x,y,w,h,fill,stroke=0,angle=0){
    ctx.beginPath();ctx.ellipse(x,y,w,h,angle,0,Math.PI*2);
    ctx.fillStyle=fill;ctx.fill();
    if(stroke){ctx.lineWidth=stroke;ctx.strokeStyle=ink;ctx.stroke()}
  }
  function limb(x1,y1,x2,y2,w,col){
    ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);
    ctx.strokeStyle=ink;ctx.lineWidth=w+9;ctx.stroke();ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke();
  }
  function cap(y,w,h,col){
    ctx.beginPath();ctx.ellipse(128,y,w,h,0,Math.PI,2*Math.PI);ctx.closePath();
    ctx.fillStyle=col;ctx.fill();ctx.lineWidth=8;ctx.strokeStyle=ink;ctx.stroke();
  }
  for(let row=0;row<2;row++)for(let i=0;i<8;i++){
    const up=row===0,skin=skins[i],hair=hairs[i],shirt=shirts[i];
    ctx.save();ctx.translate(i*256,row*256);ctx.scale(1,256/350);
    // Raised arms sit behind the body, waving hands above the head.
    if(up){
      const lean=i%2?8:-8;
      limb(74,258,34+lean,96,27,shirt);limb(182,258,222+lean,96,27,shirt);
      oval(34+lean,82,19,22,skin,7);oval(222+lean,82,19,22,skin,7);
    }
    // Long hair falls behind the head and shoulders.
    if(i===1||i===5)oval(128,186,72,84,hair,8);
    // Shirt with a collar and a stripe in a second colour.
    ctx.beginPath();ctx.moveTo(30,352);ctx.quadraticCurveTo(28,236,128,228);ctx.quadraticCurveTo(228,236,226,352);ctx.closePath();
    ctx.fillStyle=shirt;ctx.fill();ctx.lineWidth=8;ctx.strokeStyle=ink;ctx.stroke();
    ctx.fillStyle=shirts[(i+3)%8];ctx.fillRect(34,292,188,16);
    if(!up){limb(46,262,40,348,26,shirt);limb(210,262,216,348,26,shirt)}
    oval(128,226,22,14,skin,7);
    // Head and ears.
    oval(70,164,11,15,skin,6);oval(186,164,11,15,skin,6);
    oval(128,158,58,66,skin,8);
    // Hair styles.
    if(i===0)cap(124,60,44,hair);
    else if(i===1){cap(122,62,46,hair);oval(150,108,30,14,hair,0,-0.4)}
    else if(i===2){cap(118,62,40,shirts[(i+5)%8]);ctx.fillStyle=ink;ctx.fillRect(126,112,74,10);ctx.fillStyle=shirts[(i+5)%8];ctx.fillRect(128,114,70,6)}
    else if(i===3)for(let a=0;a<7;a++)oval(76+a*17.3,104+Math.abs(a-3)*7,16,16,hair,5);
    else if(i===4){oval(74,140,10,24,hair);oval(182,140,10,24,hair)}
    else if(i===5){cap(122,62,46,hair);oval(106,110,28,14,hair,0,0.4)}
    else if(i===6){ctx.fillStyle=hair;ctx.strokeStyle=ink;ctx.lineWidth=6;ctx.beginPath();
      for(let a=0;a<5;a++){ctx.moveTo(84+a*22,112);ctx.lineTo(95+a*22,70+a%2*14);ctx.lineTo(106+a*22,112)}
      ctx.closePath();ctx.fill();ctx.stroke();cap(118,58,32,hair)}
    else{cap(122,60,44,hair);oval(128,74,24,20,hair,7)}
    // Face: calm smile, or happy closed eyes and a shout.
    ctx.strokeStyle=ink;ctx.lineCap='round';ctx.lineWidth=6;
    if(up){
      for(const x of [106,150]){ctx.beginPath();ctx.arc(x,166,10,Math.PI*1.1,Math.PI*1.9);ctx.stroke()}
      oval(128,198,17,19,'#5a1f2a',6);oval(128,208,10,7,'#d9636f');
    }else{
      oval(106,162,6,8,ink);oval(150,162,6,8,ink);
      ctx.beginPath();ctx.arc(128,186,15,Math.PI*0.15,Math.PI*0.85);ctx.stroke();
    }
    ctx.lineWidth=5;
    for(const x of [106,150]){ctx.beginPath();ctx.moveTo(x-10,up?140:144);ctx.lineTo(x+10,up?138:144);ctx.stroke()}
    oval(92,184,9,5,'rgba(230,90,100,.35)');oval(164,184,9,5,'rgba(230,90,100,.35)');
    ctx.restore();
  }
});
const CN=cData.length,fanGeo=new THREE.PlaneGeometry(1,1);
const tiles=new Float32Array(CN),fanCheer=new Float32Array(CN);
for(let i=0;i<CN;i++)tiles[i]=Math.floor(rnd(0,8));
fanGeo.setAttribute('tile',new THREE.InstancedBufferAttribute(tiles,1));
const cheerAttr=new THREE.InstancedBufferAttribute(fanCheer,1);
cheerAttr.setUsage(THREE.DynamicDrawUsage);
fanGeo.setAttribute('cheer',cheerAttr);
const crowd=new THREE.InstancedMesh(fanGeo,new THREE.ShaderMaterial({
  uniforms:{atlas:{value:fanAtlas}},
  vertexShader:`
    attribute float tile;
    attribute float cheer;
    varying vec2 vUv;
    void main(){
      vUv=(vec2(tile,cheer)+uv)*vec2(0.125,0.5);
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    uniform sampler2D atlas;
    varying vec2 vUv;
    void main(){
      vec4 c=texture2D(atlas,vUv);
      if(c.a<0.5) discard;
      gl_FragColor=vec4(c.rgb*0.79,1.);
    }`
}),CN);
crowd.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
crowd.frustumCulled=false;scene.add(crowd);
// Crowd hype. Rally milestones (10, 20, 30, 40, 50 hits) raise the level
// step by step, 50 is pure ecstasy. Smashes, clean strokes and a racket
// catching fire add a short burst on top.
const cheerBursts=[{age:9,power:0},{age:9,power:0},{age:9,power:0}];
let cheerNext=0,crowdLevel=0,crowdHype=0;
const crowdTilt=new THREE.Matrix4();
function fxCheer(power){
  if(reduce)return;
  const b=cheerBursts[cheerNext++%cheerBursts.length];b.age=0;b.power=clamp(power,0,1.2);
}
function updateCrowd(dt){
  crowdJ=Math.max(0,crowdJ-dt*0.7);
  for(let j=0;j<sparkPool.length;j++)sparkPool[j].wave+=dt;
  for(const b of cheerBursts)b.age+=dt;
  const live=S.phase==='rally'||S.phase==='point';
  const level=live?Math.min(5,Math.floor((S.rally||0)/10)):0;
  if(level>crowdLevel){fxCheer(0.45+0.14*level);if(typeof SFX!=='undefined')SFX.roar(0.35+0.13*level,1+0.25*level)}
  crowdLevel=level;
  crowdHype+=(level/5-crowdHype)*(1-Math.exp(-(level/5>crowdHype?2.5:0.8)*dt));
  const hype=reduce?0:crowdHype,energy=reduce?0:poseEase(((S.rally||0)-3)/12);
  const tempo=5.2+3.2*hype,cap=1.05+0.35*hype;
  for(let i=0;i<CN;i++){
    const c=cData[i],u=clamp((1-crowdJ-c.delay)/0.28,0,1),pick=c.ph/6.283;
    let jump=reduce?0:Math.sin(Math.PI*u)**2*(1+0.3*hype);
    if(!reduce){
      for(let j=0;j<sparkPool.length;j++){
        const s=sparkPool[j],t=(s.wave-c.delay*0.42)/0.31;
        if(t>0&&t<1)jump+=s.waveHeight*Math.sin(Math.PI*t)**2;
      }
      for(const b of cheerBursts){
        const t=(b.age-c.delay*0.35-pick*0.12)/0.42;
        if(t>0&&t<1)jump+=b.power*(0.55+0.45*pick)*Math.sin(Math.PI*t)**2;
      }
      // More and more fans join the rhythm as the rally grows.
      if(pick<hype*1.15)jump+=(0.22+0.55*hype)*Math.max(0,Math.sin(time*tempo*(0.85+0.3*pick)+c.ph))**2;
    }
    jump=Math.min(cap,jump);
    const arms=jump>0.42||hype>0.55&&pick<hype?1:0;
    if(fanCheer[i]!==arms){fanCheer[i]=arms;cheerAttr.needsUpdate=true}
    const breath=reduce?0:(0.018+energy*0.009)*Math.sin(time*3+c.ph);
    const h=c.h+breath+jump*0.08;
    tmpM.makeRotationFromQuaternion(cam.quaternion);
    if(hype>0.6)tmpM.multiply(crowdTilt.makeRotationZ((hype-0.6)*0.55*Math.sin(time*tempo*0.5+c.ph)));
    tmpM.scale(tv.set(c.w,h,1));
    tmpM.setPosition(c.x,c.y+h*0.42+jump*0.27,c.z);
    crowd.setMatrixAt(i,tmpM);
  }
  crowd.instanceMatrix.needsUpdate=true;
}

// Batch the risers, illuminated step noses and padded barriers.
function buildStands(){
  const blocks=[];
  function bank(x,z,y,h,depth,color){
    blocks.push([0,y,-z,2*x+depth,h,depth,color]);
    for(const side of [-1,1])blocks.push([side*x,y,(3-z)/2,depth,h,z+3,color]);
  }
  for(let row=0;row<4;row++){
    const x=bankX+0.38+row*bankStep,z=bankZ+0.38+row*bankStep,h=0.15+row*bankRise;
    bank(x,z,h/2,h,bankStep,row%2?0x191c34:0x222944);
    bank(x-bankStep/2,z-bankStep/2,h-0.032,0.038,0.032,0x405278);
  }
  bank(bankX,bankZ,0.245,0.49,0.14,0x14162c);
  bank(bankX,bankZ,0.49,0.034,0.15,0x49517b);
  bank(bankX-0.07,bankZ-0.07,0.056,0.022,0.015,0x993551);
  const stands=new THREE.InstancedMesh(Box(1,1,1),bas(0xffffff),blocks.length);
  const color=new THREE.Color();
  blocks.forEach(([x,y,z,w,h,d,c],i)=>{
    stands.setMatrixAt(i,tmpM.makeScale(w,h,d).setPosition(x,y,z));
    stands.setColorAt(i,color.set(c));
  });
  stands.frustumCulled=false;scene.add(stands);

  const banner=arenaCanvas(512,128,ctx=>{
    ctx.fillStyle='#242541';ctx.fillRect(0,0,512,128);
    ctx.transform(1,0,-0.18,1,12,0);
    ctx.font='900 72px Arial, sans-serif';ctx.textAlign='center';
    ctx.fillStyle='#a5bada';ctx.fillText('SPIN',154,90,177);
    ctx.fillStyle='#ed547b';ctx.fillText('BONK',353,90,209);
    for(const x of [18,38,461,481])ctx.fillRect(x,36,11,56);
  });
  const signs=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.54,0.38),bas(0xffffff,{map:banner}),6);
  let i=0;
  for(const side of [-1,1]){
    signs.setMatrixAt(i++,tmpM.makeTranslation(side*1.93,0.275,-bankZ+0.074));
    for(const z of [-3.02,-0.64]){
      signs.setMatrixAt(i++,tmpM.makeRotationY(-side*Math.PI/2).setPosition(side*(bankX-0.074),0.275,z));
    }
  }
  signs.frustumCulled=false;scene.add(signs);

  // Soft shafts stay beside the court. The far pair sits behind the back rail.
  const shaft=arenaCanvas(128,256,(ctx,w,h)=>{
    for(let y=0;y<h;y++){
      const t=y/h,r=10+54*t;
      const g=ctx.createLinearGradient(64-r,0,64+r,0);
      g.addColorStop(0,'transparent');g.addColorStop(0.5,'white');g.addColorStop(1,'transparent');
      ctx.globalAlpha=Math.sin(t*Math.PI)**0.55;ctx.fillStyle=g;ctx.fillRect(0,y,w,1);
    }
  });
  // Match the widening light cone, trimming only transparent texels.
  const cone=new THREE.PlaneGeometry(1.42,4.6,1,1);
  for(let i=0;i<2;i++){
    const u=i?0.60:0.40;
    cone.attributes.position.setX(i,(u-0.5)*1.42);
    cone.attributes.uv.setX(i,u);
  }
  const beams=new THREE.InstancedMesh(cone,
    bas(0xffffff,additiveMap(shaft,0.15)),4);
  i=0;
  for(const side of [-1,1])for(const end of [-1,1]){
    beams.setMatrixAt(i,tmpM.makeRotationZ(-side*0.35).setPosition(side*3.14,2.16,end<0?-bankZ-0.18:2.74));
    beams.setColorAt(i++,color.set(end<0?0x56baff:0xff416e));
  }
  beams.frustumCulled=false;beams.renderOrder=-3;scene.add(beams);
}
buildStands();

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

// Same-material static boxes share one submission per finish.
for(const material of [neon,lm,legM]){
  const boxes=scene.children.filter(m=>m.material===material);
  const batch=new THREE.InstancedMesh(Box(1,1,1),material,boxes.length);
  for(let i=0;i<boxes.length;i++){
    const m=boxes[i],size=m.geometry.parameters;
    tmpM.makeScale(size.width,size.height,size.depth).setPosition(m.position);
    batch.setMatrixAt(i,tmpM);
    scene.remove(m);m.geometry.dispose();
  }
  batch.frustumCulled=false;scene.add(batch);
}

// ball, shadow, trail, reticle, landing marker
const ballM=mk(new THREE.SphereGeometry(0.028,18,14),std(0xfff4e6,{emissive:0xffcf8a,emissiveIntensity:0.35,roughness:0.35}),0,TY+0.4,0);
// An off-centre, interrupted stripe makes both axis and rotation visible.
ballM.material.map=arenaCanvas(128,64,ctx=>{
  ctx.fillStyle='#fff';ctx.fillRect(0,0,128,64);
  ctx.fillStyle='#761134';ctx.fillRect(0,21,99,10);ctx.fillRect(7,31,11,15);
});
const shadow=mk(new THREE.CircleGeometry(0.045,20),bas(0x000000,{transparent:true,opacity:0.55,depthWrite:false}),0,0,0);shadow.rotation.x=-Math.PI/2;
// Bake light falloff once, keeping the glow below gameplay overlays.
function arenaCanvas(w,h,paint){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  paint(c.getContext('2d'),w,h);
  return new THREE.CanvasTexture(c);
}
function lightMap(stops){
  return arenaCanvas(128,128,ctx=>{
    const g=ctx.createRadialGradient(64,64,0,64,64,64);
    for(const [t,a] of stops)g.addColorStop(t,'rgba(255,255,255,'+a+')');
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  });
}
function additiveMap(map,opacity){
  return {map,opacity,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending};
}
// Soft contact at each planted shoe, also outside the overhead light.
const footShade=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),
  bas(0x020514,{map:lightMap([[0,1],[0.45,0.64],[1,0]]),transparent:true,opacity:0.62,depthWrite:false}),4);
footShade.frustumCulled=false;scene.add(footShade);
function groundFeet(){
  let i=0;
  for(const p of PL)for(const leg of p.guy.legs){
    tv.setFromMatrixPosition(leg.shoe.matrixWorld);
    const weight=clamp(1.15-tv.y*3,0.12,1);
    tmpM.makeRotationY(leg.yaw).scale(ax.set(0.25*weight,1,0.39*weight));
    footShade.setMatrixAt(i++,tmpM.setPosition(tv.x,0.002,tv.z));
  }
  footShade.instanceMatrix.needsUpdate=true;
}
const rimMap=arenaCanvas(512,1024,(ctx,w,h)=>{
  const x=w*0.15/(HW+0.30),z=h*0.15/(HL+0.30);
  ctx.strokeStyle=ctx.shadowColor='white';ctx.lineWidth=5;
  for(const blur of [6,17,36,36]){
    ctx.shadowBlur=blur;ctx.strokeRect(x,z,w-2*x,h-2*z);
  }
});
// The central rectangle contains no rim glow. Keep the original UVs
// on four strips to skip blending across most of the table.
function rimGeometry(){
  const w=2*HW+0.60,h=2*HL+0.60;
  const geo=new THREE.PlaneGeometry(w,h,3,3);
  const a=geo.attributes;
  for(let i=0;i<16;i++){
    const x=i%4,y=Math.floor(i/4);
    const u=x===1?0.64/w:x===2?1-0.64/w:x/3;
    const v=y===1?1-0.64/h:y===2?0.64/h:1-y/3;
    a.position.setXY(i,(u-0.5)*w,(v-0.5)*h);
    a.uv.setXY(i,u,v);
  }
  const indices=Array.from(geo.index.array);
  indices.splice(24,6);
  geo.setIndex(indices);
  return geo;
}
const rimLight=mk(rimGeometry(),
  bas(0xff1746,additiveMap(rimMap,0.65)),0,TY+0.0025,0);
rimLight.rotation.x=-Math.PI/2;rimLight.renderOrder=-2;

const ballLight=new THREE.Sprite(new THREE.SpriteMaterial({
  ...additiveMap(lightMap([[0,1],[0.20,0.8],[0.38,0.32],[0.7,0.06],[1,0]]),0.84),color:0xffb051
}));
ballLight.scale.setScalar(0.24);ballM.add(ballLight);
// Show a small locator only where something hides the front of the ball.
const ballLocator=new THREE.Sprite(new THREE.SpriteMaterial({
  map:arenaCanvas(64,64,ctx=>{
    ctx.fillStyle='#452333';ctx.beginPath();ctx.arc(32,32,31,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff5cb';ctx.beginPath();ctx.arc(32,32,25,0,Math.PI*2);ctx.fill();
  }),depthFunc:THREE.GreaterDepth,depthWrite:false,opacity:0.94
}));
ballLocator.scale.setScalar(0.056);ballLocator.renderOrder=14;scene.add(ballLocator);
// A short, camera-facing arc stays readable even when rotation is faster
// than the refresh rate. Tilt it towards the actual lateral curve.
const spinArc=new THREE.RingGeometry(0.039,0.049,24,1,Math.PI*0.22,Math.PI*0.56);
const spinMark=mk(spinArc,bas(0xffffff,{transparent:true,depthWrite:false,depthTest:false}),0,0,0);
spinMark.renderOrder=13;
const brushMark=mk(spinArc,bas(0xffffff,{transparent:true,depthWrite:false,depthTest:false}),0,0,0);
brushMark.renderOrder=10;
function showSpin(mark,position,top,side,scale){
  const strength=Math.hypot(top,side);
  mark.visible=strength>30;
  if(!mark.visible)return;
  mark.position.copy(position);
  mark.quaternion.copy(cam.quaternion);
  mark.rotateZ(Math.atan2(-side,top));
  mark.scale.setScalar(scale*(0.95+0.32*clamp(strength/SPIN_LIMIT,0,1)));
  mark.material.color.set(top>60?0xff6548:top<-60?0x59caff:0xffe14d);
  mark.material.opacity=clamp(0.25+strength/SPIN_LIMIT,0,0.96);
}

const TN=56,th=[];
const trailMap=lightMap([[0,1],[0.19,0.85],[0.28,0.30],[0.48,0.11],[0.8,0.02],[1,0]]);
const trail=new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17,0.17),
  bas(0xffffff,additiveMap(trailMap,0.62)),TN);
const jayColors=[];
for(let i=0;i<TN;i++){
  const color=new THREE.Color(0xffffff);
  trail.setColorAt(i,color);
  jayColors.push(color.setHSL((0.115+i/TN*0.94)%1,1,0.57)
    .lerp(new THREE.Color(0xffcb39),0.38+0.62*(1-poseEase(i/12))));
}
trail.instanceColor.setUsage(THREE.DynamicDrawUsage);
let jayTrail=false;
trail.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
trail.frustumCulled=false;trail.renderOrder=-1;scene.add(trail);
const reticle=new THREE.Group();scene.add(reticle);
const serveRings=[0,1].map(i=>mk(new THREE.RingGeometry(0.048,0.065,32),
  new THREE.MeshBasicMaterial({color:i?0x5cf2a6:0xffe14d}),0,0,0,scene));
for(const ring of serveRings)ring.rotation.x=-Math.PI/2;
const retM=bas(0xffffff,{transparent:true,opacity:0.9,depthWrite:false,map:arenaCanvas(128,128,ctx=>{
  ctx.fillStyle=ctx.strokeStyle='white';ctx.lineWidth=15;
  ctx.beginPath();ctx.arc(64,64,52.5,0,Math.PI*2);ctx.stroke();
  ctx.beginPath();ctx.arc(64,64,11.25,0,Math.PI*2);ctx.fill();
})});
mk(new THREE.PlaneGeometry(0.171,0.171),retM,0,0,0,reticle).rotation.x=-Math.PI/2;
const marker=mk(new THREE.RingGeometry(0.045,0.065,28),bas(0xffe14d,{transparent:true,opacity:0.85,depthWrite:false}),0,TY+0.003,0);marker.rotation.x=-Math.PI/2;marker.visible=false;

/* Each moving part uses one vertex-colored mesh and, where needed, one hull.
   Geometry is built once. The normal offset leaves the painted surfaces smooth. */
const athleteInk=0x342119,athleteWhite=0xfff5e6;
const athleteBodyMaterial=new THREE.MeshBasicMaterial({vertexColors:true});
const athleteHullMaterial=bas(athleteInk,{side:THREE.BackSide});
const athletePupilMaterial=bas(0x261918);
const athleteTau=2*Math.PI;
const jointUp=new THREE.Vector3(0,1,0),jointAxis=new THREE.Vector3(),jointBend=new THREE.Vector3();
const paddleOffset=new THREE.Vector3(),paddleEuler=new THREE.Euler(0,0,0,'YXZ');
const poseNeck=new THREE.Quaternion(),paddleGoal=new THREE.Quaternion();
const poseTarget=new THREE.Vector3();

function athleteEllipsoid(color,x,y,z,rx,ry,rz,tilt=0){
  const geo=new THREE.SphereGeometry(1,16,12);
  return [geo.scale(rx,ry,rz).rotateZ(tilt).translate(x,y,z),color];
}

// Rings share normals across panel boundaries. Color is assigned after indexing
// so sleeve cuffs, shorts hems and the jersey panel have clean edges.
function athleteProfile(rings,depth=1,wave=0){
  const count=24,positions=[],indices=[];
  for(const [y,r,z=0,panel=0] of rings){
    for(let i=0;i<count;i++){
      const a=i/count*athleteTau,x=Math.cos(a);
      positions.push(r*x,y+panel*wave*(x+0.20*Math.sin(a*2)),z+r*depth*Math.sin(a));
    }
  }
  for(let row=0;row<rings.length-1;row++){
    for(let i=0;i<count;i++){
      const a=row*count+i,b=row*count+(i+1)%count;
      indices.push(a,a+count,b,b,a+count,b+count);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return [geo,rings,6*count];
}

function athleteHair(cpu,color){
  const count=36,rows=10,positions=[],indices=[];
  for(let row=0;row<=rows;row++){
    for(let i=0;i<count;i++){
      const a=i/count*athleteTau,front=Math.sin(a),sweep=Math.cos(a);
      const teeth=(i%3===1?0.12:-0.035);
      const fringe=cpu
        ? 1.31+teeth+0.19*Math.sin(3*a)+0.23*Math.max(0,1-Math.abs(i-9)/2)
        : 1.36+teeth+0.18*sweep+0.36*Math.max(0,1-Math.abs(i-6)/2);
      const hem=front>0?THREE.MathUtils.lerp(1.76,fringe,front**0.72):1.78-front*(0.24+teeth*1.65);
      const t=0.001+(hem-0.001)*row/rows;
      const crown=cpu?0.013*Math.sin(5*a)**2:0.007*Math.sin(3*a)**2;
      const tuft=(i%3===1?0.022:0)*Math.max(0,1-Math.abs(row-4)/3)*(1-Math.max(0,front));
      positions.push(
        (0.118+tuft)*Math.sin(t)*sweep+(cpu?-0.012:0.018)*Math.cos(t)**2,
        0.16+(0.138+crown)*Math.cos(t),
        (0.111+tuft)*Math.sin(t)*front-0.011
      );
      if(row<rows){
        const j=row*count+i,k=row*count+(i+1)%count;
        // These rings run from the crown down toward the ears.
        indices.push(j,k,j+count,k,k+count,j+count);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return [geo,color];
}

// Tapered locks break the crown and nape silhouette from the rear camera.
function athleteLocks(cpu,hair){
  const locks=[];
  for(let i=0;i<9;i++){
    const a=(i-4)*0.34,x=Math.sin(a),z=-Math.cos(a);
    const length=0.082+0.013*(i%3);
    const lock=new THREE.ConeGeometry(0.035,length,7)
      .rotateX(-2.51).rotateY(-a).rotateZ(cpu?-0.22:0.31)
      .translate(x*0.096,0.139+0.027*x*x,z*0.102-0.012);
    locks.push([lock,i%3===1?(cpu?0x402c30:0x805137):hair]);
  }
  return locks;
}

function athletePart(gy,parent,parts,hullWidth=0){
  const p=[],n=[],c=[],color=new THREE.Color();
  for(const [indexed,paint,perRing] of parts){
    const geo=indexed.index?indexed.toNonIndexed():indexed;
    const pos=geo.attributes.position,norm=geo.attributes.normal;
    for(let i=0;i<pos.count;i++){
      p.push(pos.getX(i),pos.getY(i),pos.getZ(i));
      n.push(norm.getX(i),norm.getY(i),norm.getZ(i));
      color.set(perRing?paint[Math.floor(i/perRing)][4]:paint);
      // Bake a soft highlight into the rounded profiles without adding
      // lights or a per-frame normal palette for the moving limbs.
      const tone=Math.min(1,0.93+0.12*norm.getY(i)-0.055*norm.getX(i));
      c.push(color.r*tone,color.g*tone,color.b*(0.2+0.8*tone));
    }
    if(geo!==indexed)geo.dispose();
    indexed.dispose();
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
  geo.computeBoundingBox();
  const mesh=mk(geo,gy.paint,0,0,0,parent);
  if(hullWidth){
    const hull=geo.clone(),v=hull.attributes.position;
    for(let i=0;i<v.count;i++){
      v.setXYZ(i,p[i*3]+n[i*3]*hullWidth,p[i*3+1]+n[i*3+1]*hullWidth,p[i*3+2]+n[i*3+2]*hullWidth);
    }
    hull.boundingBox=null;
    mk(hull,gy.ink,0,0,0,mesh);
    mesh.coverInverse=new THREE.Matrix4();
    gy.occluders.push(mesh);
  }
  return mesh;
}

// The front player fades when the incoming ball would be covered.
function athleteFadeMaterial(material){
  const copy=material.clone();
  copy.transparent=true;
  return copy;
}
function batchAthlete(gy,cpu){
  const layers=[];
  gy.batches=[];
  gy.g.traverse(m=>{
    if(!m.isMesh)return;
    m.renderOrder=12;layers.push(m);
    // Keep the hierarchy for IK and occlusion. Only the torso still needs
    // a separate draw, since it alone casts a shadow.
    if(m!==gy.body)m.layers.disable(0);
  });
  // One matrix palette each for paint and outline. The depth prepass
  // uses the same vertex shader, including the torso during a fade.
  for(const side of [THREE.FrontSide,THREE.BackSide]){
    const parts=layers.filter(m=>m.material.side===side&&m!==gy.body);
    if(!cpu&&side===THREE.FrontSide)parts.unshift(gy.body);
    const matrices=new Float32Array(parts.length*16);
    const vertices=[],ids=[],colors=[];
    let skip=0;
    for(let i=0;i<parts.length;i++){
      const m=parts[i],geo=m.geometry,pos=geo.attributes.position;
      const color=m.material.vertexColors&&geo.attributes.color,c=m.material.color;
      const count=geo.index?geo.index.count:pos.count;
      if(m===gy.body)skip=count;
      for(let j=0;j<count;j++){
        const k=geo.index?geo.index.getX(j):j;
        vertices.push(pos.getX(k),pos.getY(k),pos.getZ(k));
        if(color)colors.push(color.getX(k),color.getY(k),color.getZ(k));
        else colors.push(c.r,c.g,c.b);
        ids.push(i);
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geo.setAttribute('partId',new THREE.Float32BufferAttribute(ids,1));
    geo.setAttribute('paint',new THREE.Float32BufferAttribute(colors,3));
    geo.setDrawRange(skip,ids.length-skip);
    const uniforms={partView:{value:matrices},alpha:{value:1},mist:{value:scene.fog.color},
      fogStart:{value:scene.fog.near},fogEnd:{value:scene.fog.far}};
    const vertexShader=`
      attribute float partId;
      attribute vec3 paint;
      uniform mat4 partView[${parts.length}];
      varying vec3 pigment;
      varying float distanceZ;
      void main(){
        vec4 mvPosition=partView[int(partId)]*vec4(position,1.0);
        gl_Position=projectionMatrix*mvPosition;
        pigment=paint;
        distanceZ=-mvPosition.z;
      }`;
    const paint=new THREE.ShaderMaterial({
      transparent:!cpu,side,uniforms,vertexShader,
      fragmentShader:`
        varying vec3 pigment;
        varying float distanceZ;
        uniform vec3 mist;
        uniform float fogStart,fogEnd,alpha;
        void main(){
          gl_FragColor=vec4(mix(pigment,mist,smoothstep(fogStart,fogEnd,distanceZ)),alpha);
        }`
    });
    const mesh=mk(geo,paint,0,0,0);
    mesh.renderOrder=12;mesh.frustumCulled=false;
    let depth=null;
    if(!cpu){
      const full=new THREE.BufferGeometry();
      for(const key in geo.attributes)full.setAttribute(key,geo.attributes[key]);
      depth=mk(full,new THREE.ShaderMaterial({transparent:true,colorWrite:false,side,uniforms,vertexShader,
        fragmentShader:'void main(){gl_FragColor=vec4(0.0);}'}),0,0,0);
      depth.renderOrder=11;depth.frustumCulled=false;depth.visible=false;
    }
    gy.batches.push({mesh,depth,parts,matrices});
  }
}
function updateAthleteBatches(gy,alpha){
  const depthFunc=alpha<1?THREE.EqualDepth:THREE.LessEqualDepth;
  gy.body.material.depthFunc=depthFunc;
  gy.body.material.opacity=alpha;
  for(let i=0;i<gy.batches.length;i++){
    const batch=gy.batches[i];
    batch.mesh.visible=gy.g.visible;
    batch.mesh.material.uniforms.alpha.value=alpha;
    batch.mesh.material.depthFunc=depthFunc;
    if(batch.depth)batch.depth.visible=alpha<1&&gy.g.visible;
    for(let j=0;j<batch.parts.length;j++){
      const part=batch.parts[j];
      if(part.visible&&part.parent.visible){
        tmpM.multiplyMatrices(cam.matrixWorldInverse,part.matrixWorld).toArray(batch.matrices,j*16);
        // A rare degenerate pose must hide one part for a frame, never stop the frame:
        // three.js throws on a matrix uniform array that starts with NaN.
        let finite=true;for(let e=j*16;e<j*16+16;e++)if(!Number.isFinite(batch.matrices[e])){finite=false;break}
        if(!finite){batch.matrices.fill(0,j*16,j*16+16);if(!gy.nanSeen){gy.nanSeen=true;console.warn('athlete pose NaN',part.name||j,gy.stroke,gy.prep)}}
      }else batch.matrices.fill(0,j*16,j*16+16);
    }
  }
}

function makeGuy(col,band,rotY){
  const cpu=Math.cos(rotY)>0;
  const g=new THREE.Group(),torso=new THREE.Group(),head=new THREE.Group(),arm=new THREE.Group();
  scene.add(g);g.add(torso,arm);torso.add(head);
  g.rotation.y=rotY;head.position.set(0,0.423,0);
  const coverage={value:1};
  const gy={springs:poseSprings(),g,torso,head,arm,rotY,coverage,occluders:[],arms:[],legs:[],eyes:[],pupils:[],
    paint:cpu?athleteBodyMaterial:athleteFadeMaterial(athleteBodyMaterial),
    ink:cpu?athleteHullMaterial:athleteFadeMaterial(athleteHullMaterial),
    contact:new THREE.Vector3(),stride:0,runX:0,runZ:0,queue:0,prep:0,recoil:0,
    score:0,hopLeft:0,droop:0,serve:0,palmLift:0,swinging:false,contactSeen:false,
    contactAt:0,contactPending:false,impact:null,prepHand:1,variant:'set',shotMode:'drive',prevSwing:-1,
    service:false,serveTop:0,serveSide:0,stroke:'drive',lastShot:null,
    prevX:0,prevZ:0,vx:0,vz:0,leanX:0,leanZ:0,carryX:0,carryZ:0,feetReady:false};
  const skin=cpu?0xc88964:0xe9aa80,skinWarm=cpu?0xa95947:0xbc735a;
  const hair=cpu?0x292026:0x69402c,shorts=cpu?0x282630:0x182940;
  const panel=cpu?0x362a33:athleteWhite,cuff=cpu?0x4c3335:0xbce9ff;
  const shoe=cpu?0x9b442d:0x245887;
  const part=(parent,parts,width=0.010)=>athletePart(gy,parent,parts,width);

  gy.body=part(torso,[
    athleteProfile([
      [-0.047,0.001,0,0,shorts],[-0.043,0.111,0,0,shorts],[0.012,0.148,0,0,shorts],
      [0.072,0.146,0,0,col],[0.095,0.144,0,0,col],[0.161,0.147,0,1,panel],
      [0.245,0.169,0,1,col],[0.325,0.183,0,0,col],[0.359,0.164,0,0,col],
      [0.389,0.103,0,0,cuff],[0.399,0.069,0,0,cuff],[0.399,0.001]
    ],0.64,0.057),
    athleteEllipsoid(skin,0,0.412,0,0.067,0.095,0.062)
  ],0.012);
  gy.body.castShadow=true;
  const folds=[];
  for(const sign of [-1,1]){
    for(let i=0;i<2;i++){
      const crease=new THREE.ConeGeometry(0.006,0.093-i*0.022,6)
        .rotateZ(1.22+i*0.65).rotateY(sign*0.25)
        .translate(0.047,0.112+i*0.034,sign*0.087);
      folds.push([crease,athleteInk]);
    }
  }
  part(torso,folds,0);
  part(head,[
    athleteProfile([
      [0.014,0.001,0.009,0,skin],[0.020,0.047,0.012,0,skin],[0.045,0.075,0.011,0,skin],
      [0.092,0.099,0.002,0,skin],[0.15,0.110,-0.002,0,skin],[0.193,0.107,-0.006,0,skin],
      [0.237,0.089,-0.009,0,skin],[0.265,0.049,-0.01,0,skin],[0.273,0.001,-0.01]
    ],0.94),
    athleteEllipsoid(skin,-0.104,0.122,-0.003,0.026,0.037,0.025,-0.24),
    athleteEllipsoid(skin,0.104,0.122,-0.003,0.026,0.037,0.025,0.24),
    athleteHair(cpu,hair),...athleteLocks(cpu,hair)
  ],0.011);
  part(head,[
    athleteEllipsoid(skinWarm,-0.117,0.121,0.015,0.011,0.020,0.008,-0.20),
    athleteEllipsoid(skinWarm,0.117,0.121,0.015,0.011,0.020,0.008,0.20),
    athleteEllipsoid(skin,0,0.113,0.101,0.023,0.025,0.022),
    athleteEllipsoid(athleteInk,0.009,0.067,0.082,0.031,0.006,0.015,cpu?-0.16:0.18),
    athleteEllipsoid(hair,-0.041,0.174,0.094,0.027,0.008,0.012,cpu?-0.21:0.22),
    athleteEllipsoid(hair,0.041,0.176,0.094,0.026,0.009,0.012,cpu?0.27:-0.13),
    athleteEllipsoid(athleteWhite,-0.040,0.146,0.094,0.023,0.018,0.014),
    athleteEllipsoid(athleteWhite,0.040,0.146,0.094,0.021,0.018,0.014)
  ],0);
  const pupil=cpu?athletePupilMaterial:athleteFadeMaterial(athletePupilMaterial);
  for(const side of [-1,1]){
    gy.eyes.push(new THREE.Vector3(side*0.040,0.146,0.094));
    gy.pupils.push(mk(new THREE.SphereGeometry(0.009,10,8),pupil,0,0,0,head));
    gy.arms.push({
      upper:part(g,[athleteProfile([
        [-0.58,0.001,0,0,skin],[-0.51,0.028,0,0,skin],[-0.28,0.038,0,0,skin],
        [-0.11,0.044,0,0,cuff],[0.02,0.052,0,0,cuff],[0.12,0.058,0,0,col],
        [0.42,0.063,0,0,col],[0.58,0.042,0,0,col],[0.64,0.001]
      ],0.91)]),
      lower:part(g,[athleteProfile([
        [-0.57,0.001,0,0,skin],[-0.49,0.023,0,0,skin],[-0.32,0.026,0,0,skin],
        [0.13,0.039,0,0,skin],[0.45,0.036,0,0,skin],[0.55,0.025,0,0,skin],[0.60,0.001]
      ],0.93)]),
      hand:part(g,[
        athleteEllipsoid(skin,0,0,0,0.036,0.046,0.029),
        athleteEllipsoid(skin,-side*0.022,0.012,0.013,0.016,0.028,0.014,side*0.45)
      ],0.008),
      shoulder:new THREE.Vector3(),elbow:new THREE.Vector3(),wrist:new THREE.Vector3()
    });
    gy.legs.push({
      upper:part(g,[athleteProfile([
        [-0.58,0.001,0,0,skin],[-0.51,0.040,0,0,skin],[-0.32,0.052,0,0,skin],
        [-0.09,0.064,0,0,shorts],[-0.045,0.075,0,0,shorts],
        [0.32,0.084,0,0,shorts],[0.53,0.071,0,0,shorts],[0.67,0.001]
      ],0.92)]),
      lower:part(g,[athleteProfile([
        [-0.55,0.001,0,0,athleteWhite],[-0.49,0.035,0,0,athleteWhite],
        [-0.23,0.040,0,0,athleteWhite],[-0.18,0.041,0,0,skin],
        [0.13,0.059,-0.010,0,skin],[0.39,0.050,-0.005,0,skin],
        [0.53,0.037,0,0,skin],[0.59,0.001]
      ],0.91)]),
      shoe:part(g,[
        athleteEllipsoid(athleteWhite,0,-0.032,0.034,0.062,0.022,0.114),
        athleteEllipsoid(shoe,0,-0.012,0.032,0.060,0.037,0.111),
        athleteEllipsoid(shoe,0,0.010,-0.011,0.049,0.031,0.057),
        athleteEllipsoid(athleteWhite,0,0.021,0.046,0.033,0.006,0.010),
        athleteEllipsoid(athleteWhite,0,0.018,0.072,0.031,0.006,0.009)
      ],0.010),
      hip:new THREE.Vector3(),knee:new THREE.Vector3(),ankle:new THREE.Vector3(),
      plantX:0,plantZ:0,stepX:0,stepZ:0,inSwing:false,phase:0,startYaw:0,rate:0,height:0,yaw:side*0.22
    });
  }
  gy.fingers=part(gy.arms[1].hand,Array.from({length:4},(_,j)=>
    athleteEllipsoid(skin,(j-1.5)*0.016,0.046,0,0.009,0.033-Math.abs(j-1)*0.004,0.014,(1.5-j)*0.10)),0.004);
  gy.fingers.visible=false;
  part(arm,[
    [new THREE.CylinderGeometry(0.016,0.021,0.133,12).translate(0,-0.149,0),0xc48b53],
    [new THREE.CylinderGeometry(0.111,0.111,0.023,28).scale(0.91,1,1.05).rotateX(Math.PI/2),0xbc7843],
    [new THREE.CylinderGeometry(0.108,0.108,0.003,28).scale(0.91,1,1.05).rotateX(Math.PI/2).translate(0,0,0.013),0xe43d40],
    [new THREE.CylinderGeometry(0.108,0.108,0.003,28).scale(0.91,1,1.05).rotateX(Math.PI/2).translate(0,0,-0.013),0x212338]
  ],0.009);
  batchAthlete(gy,cpu);
  return gy;
}

let last=performance.now(),acc=0,hitStop=0,shake=0,crowdJ=0,time=0;
let visualPointWinner=-1;

// Fixed pools. Each impact shares one instanced draw for all its rays.
const dustPool=[],sparkPool=[];
let dustNext=0,sparkNext=0;
for(let i=0;i<3;i++){
  const ring=mk(new THREE.RingGeometry(0.86,1,32),bas(0xffedcb,{transparent:true,depthWrite:false}),0,0,0);
  ring.rotation.x=-Math.PI/2;ring.visible=false;
  dustPool.push({ring,age:1,power:0});
  const rays=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    bas(0xffffff,{transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}),22);
  rays.frustumCulled=false;rays.visible=false;scene.add(rays);
  sparkPool.push({rays,age:1,power:0,wave:1,waveHeight:0});
}
// Racket fire (onFire in game.js). One additive point cloud per player,
// world space so the flame trails behind a fast swing. Hidden when out.
const FLAMEN=96,flames=[],flameBlade=new THREE.Vector3();
const flameTex=arenaCanvas(64,64,ctx=>{
  const g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.3,'rgba(255,255,255,.6)');g.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
});
for(let i=0;i<2;i++){
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(FLAMEN*3),3));
  geo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(FLAMEN*3),3));
  const pts=new THREE.Points(geo,new THREE.PointsMaterial({size:0.12,map:flameTex,vertexColors:true,
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  pts.frustumCulled=false;pts.visible=false;scene.add(pts);
  flames.push({pts,age:new Float32Array(FLAMEN).fill(1),life:new Float32Array(FLAMEN).fill(1),
    vel:new Float32Array(FLAMEN*3),next:0,spawn:0});
}
function updateFlames(dt){
  for(let i=0;i<2;i++){
    const f=flames[i],lit=!reduce&&typeof onFire!=='undefined'&&onFire[i]>=FIREN&&S.phase!=='menu';
    const pos=f.pts.geometry.attributes.position,col=f.pts.geometry.attributes.color;
    let alive=0;
    if(lit){
      // Blade centre in world space, a little more fire on a longer streak.
      const arm=PL[i].guy.arm;arm.updateWorldMatrix(true,false);
      flameBlade.set(0,0,0).applyMatrix4(arm.matrixWorld);
      f.spawn+=dt*(150+12*Math.min(6,onFire[i]-FIREN));
      while(f.spawn>=1){
        f.spawn--;const j=f.next++%FLAMEN,a=Math.random()*Math.PI*2,r=0.10*Math.sqrt(Math.random());
        pos.array[j*3]=flameBlade.x+Math.cos(a)*r;pos.array[j*3+1]=flameBlade.y+Math.sin(a)*r;pos.array[j*3+2]=flameBlade.z+rnd(-0.02,0.02);
        f.vel[j*3]=rnd(-0.12,0.12);f.vel[j*3+1]=rnd(0.45,0.9);f.vel[j*3+2]=rnd(-0.12,0.12);
        f.age[j]=0;f.life[j]=rnd(0.3,0.6);
      }
    }
    for(let j=0;j<FLAMEN;j++){
      f.age[j]+=dt;const t=f.age[j]/f.life[j];
      if(t>=1){col.array[j*3]=col.array[j*3+1]=col.array[j*3+2]=0;continue}
      alive++;
      pos.array[j*3]+=f.vel[j*3]*dt;pos.array[j*3+1]+=f.vel[j*3+1]*dt;pos.array[j*3+2]+=f.vel[j*3+2]*dt;
      // white core, then yellow, orange, deep red, fading out
      const k=1-t;
      col.array[j*3]=k;col.array[j*3+1]=k*Math.max(0.12,0.95-1.3*t);col.array[j*3+2]=k*Math.max(0,0.7-2.6*t);
    }
    f.pts.visible=alive>0;
    if(alive){pos.needsUpdate=true;col.needsUpdate=true}
  }
}
const kickCue={age:1,x:0,z:0,dx:0,dz:0};
function fxBounce(x,z,vn,dx=0,dz=0){
  if(reduce)return;
  if(Math.hypot(dx,dz)>0.72){
    Object.assign(kickCue,{x,z,dx,dz,age:0});
    $('kick').style.color=ball.v.z*dz>0?'#ff9576':'#75dfff';
  }
  const d=dustPool[dustNext++%dustPool.length];
  d.ring.position.set(x,TY+0.006,z);d.age=0;d.power=clamp(vn/4,0.22,1);
}
function fxPoint(w){
  visualPointWinner=w;crowdJ=1;
  // The longer the rally, the louder the crowd when it ends.
  const r=S.rally||0;if(r>=6&&typeof SFX!=='undefined')SFX.roar(clamp(0.25+r/60,0.25,1),0.9+clamp(r/40,0,1.4));
}
function updateImpacts(dt){
  for(let i=0;i<dustPool.length;i++){
    const d=dustPool[i],s=sparkPool[i];
    if(d.age<1){
      const u=d.age=Math.min(1,d.age+dt/0.23);
      d.ring.visible=u<1;
      d.ring.scale.setScalar(0.035+(0.08+d.power*0.10)*u);
      d.ring.material.opacity=(1-u)**2*0.56;
    }
    if(s.age<1){
      const u=s.age=Math.min(1,s.age+dt/0.15),r=s.rays;
      r.visible=u<1;r.quaternion.copy(cam.quaternion);
      r.material.opacity=1-u*u;
      for(let j=0;j<r.count;j++){
        const a=j*athleteTau/r.count+0.27;
        const dist=s.power*(0.035+u*(0.14+0.04*(j%3)));
        tmpM.makeRotationZ(a).scale(tv.set((1-u)*0.065*s.power,0.012*s.power,0.009));
        tmpM.setPosition(dist*Math.cos(a),dist*Math.sin(a),0.045);
        r.setMatrixAt(j,tmpM);
      }
      r.instanceMatrix.needsUpdate=true;
    }
  }
}

function fxHit(index,mode,q=1,clean=false){
  const gy=PL[index].guy;
  gy.contact.set(ball.p.x,ball.p.y,ball.p.z);
  gy.contactPending=true;
  gy.service=mode==='serve';
  gy.contactAt=index===0||NET.on||mode==='serve'?0.12:0.13;
  gy.contactSeen=false;
  const jay=mode==='jay';
  gy.shotMode=jay?'smash':mode==='serve'?S.serveMode:mode;
  if(!reduce){
    const s=sparkPool[sparkNext++%sparkPool.length],strong=gy.shotMode==='smash';
    const power=clamp(0.52*q+0.48*Math.hypot(ball.v.x,ball.v.y,ball.v.z)/17,0,1);
    s.age=s.wave=0;
    s.power=jay?1.94:(0.55+0.55*power)*(strong?1.38:1);
    s.waveHeight=(strong?0.34:0.17)*power;
    if(strong||mode!=='serve'&&index===0&&q>0.88){
      cameraPulse.age=0;
      cameraPulse.amount=strong?0.008+0.005*power:0.003;
    }
    gy.impact=s.rays;
    s.rays.position.copy(gy.contact);
    s.rays.material.color.set(jay?0xffd343:clean?MODECOL[mode]:strong?0xffab49:gy.shotMode==='push'||gy.shotMode==='chop'||gy.shotMode==='slice'?0x86eaff:0xffefb2);
    s.rays.count=jay?22:(clean?3:0)+Math.round((strong?9:5)+5*power);
  }
}

function poseEase(u){
  u=clamp(u,0,1);
  return u*u*(3-2*u);
}

function connectAthleteLimb(mesh,a,b){
  jointAxis.subVectors(a,b);
  const length=jointAxis.length();
  mesh.position.copy(a).lerp(b,0.5);
  mesh.scale.y=length;
  mesh.quaternion.setFromUnitVectors(jointUp,jointAxis.multiplyScalar(1/Math.max(length,0.0001)));
}

// Project a bend hint onto the plane normal to the reach, then intersect the
// two segment lengths. A short reach allowance covers outlying gameplay hits.
function athleteIK(a,b,joint,upper,lower,bendX,bendY,bendZ){
  jointAxis.subVectors(b,a);
  const reach=Math.max(0.001,jointAxis.length());
  jointAxis.multiplyScalar(1/reach);
  jointBend.set(bendX,bendY,bendZ).addScaledVector(jointAxis,-jointBend.dot(jointAxis)).normalize();
  const stretch=Math.max(1,reach/(upper+lower-0.007));
  upper*=stretch;lower*=stretch;
  const along=clamp((reach**2+upper**2-lower**2)/(2*reach),-upper,upper);
  joint.copy(a).addScaledVector(jointAxis,along)
    .addScaledVector(jointBend,Math.sqrt(Math.max(0,upper**2-along**2)));
}

const camBase=new THREE.Vector3(0,4.9,HL+3.35),look=new THREE.Vector3(0,TY,0.12);
const tv=new THREE.Vector3(),eyeDirection=new THREE.Vector3(),ax=new THREE.Vector3(),trailCol=new THREE.Color();
cam.position.copy(camBase);cam.lookAt(look);cam.updateMatrixWorld();
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const MODECOL={drive:0xffffff,slice:0x4fb8ff,push:0x70dfff,chop:0x4fb8ff,block:0x7affcf,fish:0x86cfff,loop:0xff9358,'counter-loop':0xff6745,flick:0xffd164,smash:0xff2d55,lob:0x80e8ff};

const spinTint=top=>top>60?'#ff9379':top<-60?'#73daff':'#ffe286';
const spinArrow=(top,side)=>(top>60?'↑':top<-60?'↓':'·')+(side>65?'←':side<-65?'→':'');
const levels=['','▮','▮▮','▮▮▮'];
function spinBars(top,side){
  return levels[Math.ceil(clamp(Math.hypot(top,side)/SPIN_LIMIT,0,1)*3)];
}
function cueText(id,value){
  const el=$(id);
  if(el.textContent!==value)el.textContent=value;
}
function showForecast(h,r){
  const out=$('outSpin'),inc=$('inSpin');
  out.hidden=inc.hidden=!h;
  if(!h)return;
  const top=h.top||0,side=h.sideSpin||0,m=P.stroke;
  const hint=h.stepIn&&P.z-h.z>1.12?'↑ Korak naprej':strokeAdvice(m,r);
  cueText('tip',hint);
  cueText('stroke',spinArrow(r.top,r.side)+' '+strokeTitles[m]);
  cueText('power',spinBars(r.top,r.side));
  $('stroke').style.color=$('power').style.color=spinTint(r.top);
  const face=$('face');
  face.style.color=hint?'#ffbd55':'#f5f7ff';
  face.style.transform='rotate('+Math.round(35*r.top/SPIN_LIMIT+32*r.close)+'deg)';
  // Only offer the smash read when it matters: a high ball or a chosen smash.
  const smashy=P.family==='smash'||r.smash>=0;
  cueText('smashCue',!smashy?'':r.smash<0?'⊘ SMASH':r.smash?'✓ SMASH':'△ SMASH');
  $('smashCue').style.color=r.smash<0?'#ff6679':r.smash?'#5cf2a6':'#ffbd55';
  inc.style.color=spinTint(top);
  cueText('inSpin','DOLET  '+spinArrow(top,side)+' '+spinBars(top,side));
}
// Project the actual table impulse, and orient the trail chevrons along
// forward roll or backspin. These three fixed glyphs need no WebGL draws.
function arrowAt(el,x,y,z,dx,dz){
  tv.set(x,y,z).project(cam);
  const px=tv.x,py=tv.y;
  tv.set(x+dx,y,z+dz).project(cam);
  const angle=Math.atan2((py-tv.y)*innerHeight,(tv.x-px)*innerWidth);
  el.style.transform='translate('+((1+px)*innerWidth/2)+'px,'+((1-py)*innerHeight/2)+'px) translate(-50%,-50%) rotate('+angle+'rad)';
}
function spinKicks(top,dt){
  const d=kickCue,k=$('kick');
  d.age+=dt;
  k.hidden=d.age>=0.21||S.phase!=='rally';
  if(!k.hidden){
    const t=0.075+0.6*d.age;
    arrowAt(k,d.x+t*d.dx,TY+0.03,d.z+t*d.dz,d.dx*0.1,d.dz*0.1);
    k.style.opacity=1-d.age/0.21;
  }
  for(let i=1;i<=2;i++){
    const el=$(i===1?'chev1':'chev2'),a=th[i*5];
    el.hidden=reduce||!a||S.phase!=='rally'||S.jay||Math.abs(top)<SPIN_LIMIT*0.53;
    if(el.hidden)continue;
    el.style.color=spinTint(top);
    const dir=Math.sign(top)*0.02;
    arrowAt(el,a[0],a[1],a[2],ball.v.x*dir,ball.v.z*dir);
  }
}
function lookAtBall(gy){
  gy.head.worldToLocal(tv.copy(visualBall()));
  for(let i=0;i<2;i++){
    const eye=gy.eyes[i];
    eyeDirection.subVectors(tv,eye).normalize();
    gy.pupils[i].position.set(eye.x+eyeDirection.x*0.012,eye.y+eyeDirection.y*0.010,eye.z+0.013);
  }
}

// Exact critically damped response to a linearly moving target. Preserve
// velocity across changes of pose, including a late change of shot type.
function poseSprings(){
  const bank={};
  for(const name of ('vx vz leanX leanZ queue serve palm lift prep recoil droop air hip height pitch yaw roll gaze '+
    'pelvis shoulder elbow wrist overhead back grip guard low wide lob chop short strideWidth retreat cross top side wristX wristY wristZ x y z freeX freeY freeZ bend elbowX elbowY elbowZ').split(' ')){
    bank[name]={x:NaN,v:0,goal:0};
  }
  return bank;
}
function spring(s,goal,w,dt){
  if(Number.isNaN(s.x))return s.x=s.goal=goal;
  if(dt<=0)return s.x;
  const rate=(goal-s.goal)/dt,e=Math.exp(-w*dt);
  const x=s.x-s.goal+2*rate/w,v=s.v-rate,c=v+w*x;
  s.goal=goal;
  s.v=rate+(v-c*w*dt)*e;
  return s.x=goal-2*rate/w+(x+c*dt)*e;
}

function visualBall(){return typeof ballR==='undefined'?ball.p:ballR}

function stanceOffset(side,lunge,recoil){
  return side*(0.383+recoil*0.035)+lunge*(side*lunge>0?0.245:-0.025);
}
function poseFeet(gy,px,pz,dir,dt,speed,run,lunge,recoil,air,cheer,remote,p){
  const retreat=spring(gy.springs.retreat,p.step==='runback'?run:0,32,dt);
  const cross=spring(gy.springs.cross,p.step==='crossover'?clamp(Math.abs(gy.runX)/3,0,1):0,30,dt);
  const width=spring(gy.springs.strideWidth,p.band==='block'?0.85:p.band==='defence'?1.1:1,32,dt);
  // The trailing shoe passes in front of the planted shoe. Narrow the
  // stance to run backwards.
  const spreadScale=width-0.44*retreat-0.74*cross;
  const stagger=0.073+0.12*retreat+0.14*cross;
  const distance=Math.hypot(px-gy.prevX,pz-gy.prevZ);
  const reset=!gy.feetReady||distance>0.42;
  gy.prevX=px;gy.prevZ=pz;gy.feetReady=true;
  const travel=reset?0:remote?Math.min(distance,speed*dt):distance;
  gy.stride=(gy.stride+travel/(0.92+0.26*cross+0.32*retreat))%1;
  const lead=Math.min(0.215,speed*0.08)/Math.max(speed,0.01);
  const moveX=gy.runX*lead,moveZ=gy.runZ*lead;
  const baseX=px*dir,baseZ=pz*dir;
  // Choose the foot furthest behind its next placement. A phase gate
  // can skip a whole step while accelerating or reversing direction.
  let nextFoot=-1,worst=0;
  if(!reset&&!gy.legs[0].inSwing&&!gy.legs[1].inSwing){
    for(let i=0;i<2;i++){
      const side=2*i-1,leg=gy.legs[i];
      const dx=baseX+stanceOffset(side,lunge,recoil)*spreadScale-leg.plantX;
      const dz=baseZ+side*stagger-leg.plantZ;
      const gap=Math.hypot(dx,dz),ahead=Math.hypot(dx+moveX,dz+moveZ);
      const moving=speed>=0.55&&travel>0;
      const need=moving?ahead:gap;
      if(need>worst&&gap>(moving?0.045:remote?0.12:0.072)){
        worst=need;nextFoot=i;
      }
    }
  }
  for(let i=0;i<2;i++){
    const side=2*i-1,leg=gy.legs[i];
    const spread=stanceOffset(side,lunge,recoil)*spreadScale;
    const neutralX=baseX+spread,neutralZ=baseZ+side*stagger;
    if(reset){
      leg.plantX=leg.stepX=neutralX;
      leg.plantZ=leg.stepZ=neutralZ;
      leg.inSwing=false;leg.yaw=side*0.22;
    }
    let fx=leg.plantX,fz=leg.plantZ,lift=0;
    // Each half stride moves one foot. A short recovery step finishes a
    // partial stride at rest, without interpolating the supporting foot.
    if(i===nextFoot){
      const adjust=p.step==='adjust'||speed<0.55;
      leg.inSwing=true;leg.stepX=fx;leg.stepZ=fz;leg.phase=0;
      leg.startYaw=leg.yaw;
      leg.rate=adjust?10:Math.max(8.5,speed/(0.36+0.05*retreat));
      leg.height=adjust?0.032:0.046+0.048*run+0.043*cross+0.032*retreat;
    }
    if(leg.inSwing){
      leg.phase=Math.min(1,leg.phase+dt*leg.rate);
      const u=leg.phase,mix=poseEase(u);
      fx=leg.stepX+(neutralX+moveX-leg.stepX)*mix;
      fz=leg.stepZ+(neutralZ+moveZ-leg.stepZ)*mix;
      lift=Math.sin(u*Math.PI)**2*leg.height;
      leg.yaw=leg.startYaw+(side*0.22+gy.runX*(0.08+0.11*cross)-leg.startYaw)*mix;
      if(u===1)leg.inSwing=false;
    }
    leg.plantX=fx;leg.plantZ=fz;
    leg.shoe.position.set(
      fx-baseX+side*air*(i===0?0.10:0.23),
      0.064+lift+air*(i===0?0.06:0.21)+cheer*0.06,
      fz-baseZ-air*(i===0?0.16:0.035)
    );
    leg.shoe.rotation.set(-lift*2+air*0.28,leg.yaw,side*air*0.36);
    leg.ankle.copy(leg.shoe.position);leg.ankle.y+=0.041;
  }
}

// Shift the same release through the joints in 30 ms increments.
function strokeTurn(t,delay){
  return 2*poseEase((t+0.16-delay)/0.16)-1;
}
function animateGuy(p,index,dt){
  const gy=p.guy,player=index===0,dir=player?-1:1;
  dt=clamp(dt,0,0.05);
  const px=p.rx??p.x,pz=p.rz??p.z,b=visualBall();
  const sp=gy.springs,remote=!player&&typeof NET!=='undefined'&&NET.on;
  // Network reconciliation moves the root even when the friend is still.
  // Only transmitted movement intent drives acceleration and the gait.
  const intent=remote?poseEase((Math.hypot(p.vx,p.vz)-0.16)/0.28):1;
  const vx=p.vx*intent,vz=p.vz*intent;
  const inv=dir/Math.max(dt,0.001);
  const ax=(vx-gy.vx)*inv,az=(vz-gy.vz)*inv;
  const limit=ax*gy.runX+az*gy.runZ<0?BRAKE:ACC;
  const gain=1/Math.max(limit,Math.hypot(ax,az));
  gy.leanX=spring(sp.leanX,ax*gain,32,dt);
  gy.leanZ=spring(sp.leanZ,az*gain,32,dt);
  gy.vx=vx;gy.vz=vz;
  gy.runX=spring(sp.vx,vx*dir,37,dt);
  gy.runZ=spring(sp.vz,vz*dir,37,dt);
  const speed=Math.hypot(gy.runX,gy.runZ),run=poseEase(speed/2.5);
  const active=p.swingT>=0;
  const serving=S.server===index&&(S.phase==='serve'||S.phase==='toss');
  const toss=serving&&S.phase==='toss';
  const guide=player
    ? (S.phase==='rally'&&S.last===1&&!p.hitDone?S.pHit:null)
    : (p.hitDone?null:p.plan);
  const tossHeight=TY+0.3;
  const remaining=toss
    ? (ball.v.y+Math.sqrt(Math.max(0,ball.v.y**2+2*G*(b.y-tossHeight))))/G
    : guide?guide.t-(player?S.rt:p.el):0;
  const queued=player&&!!p.q&&!!guide;
  gy.queue=spring(sp.queue,queued||!player?1:0,38,dt);
  gy.serve=spring(sp.serve,serving?1:0,30,dt);
  const servePalm=spring(sp.palm,serving?(toss?poseEase((remaining-0.21)/0.24):1):0,47,dt);
  gy.palmLift=spring(sp.lift,toss?poseEase((0.42-remaining)/0.28)*poseEase(remaining/0.14):0,40,dt);

  if(serving)gy.shotMode=toss?S.serveMode:'drive';
  else if(guide){
    gy.shotMode=p.stroke;
  }else if(!active&&!guide)gy.shotMode='drive';

  const highBall=guide&&guide.y>TY+0.42;
  const smashPrep=guide&&gy.shotMode==='smash';
  const prep=smashPrep?poseEase((TELEGRAPH-remaining)/0.105):
    guide||toss?poseEase(1-remaining/(toss?0.33:player||highBall?0.34:0.24)):0;
  gy.prep=spring(sp.prep,prep,62,dt);
  gy.recoil=spring(sp.recoil,prep*poseEase(remaining/0.115)*(0.30+gy.queue*0.70),65,dt);
  // S.rt restarts after each hit. Consume the new descriptor once at impact.
  if(toss||gy.contactPending&&gy.service){
    gy.prepHand=1;gy.stroke='drive';
  }else if(guide||gy.contactPending){
    gy.prepHand=p.hand;
    gy.stroke=p.stroke;
    gy.variant=p.variant;
  }
  const hand=gy.prepHand,forehand=hand===1;
  if(active&&!gy.contactPending&&(!gy.swinging||p.swingT+DT<gy.prevSwing)){
    gy.contactAt=player||remote||S.serving?0.12:0.13;
    gy.contactSeen=false;
  }
  gy.prevSwing=p.swingT;
  gy.swinging=active;
  // A render can span several physics ticks. Pin the first visible frame
  // to the actual hit, including CPU swings started late in a short rally.
  const firstContact=gy.contactPending;
  if(firstContact){
    gy.contactAt=Math.min(gy.contactAt,p.swingT);
    gy.contact.copy(b);
    if(gy.impact){gy.impact.position.copy(b);gy.impact=null}
  }
  const afterContact=active&&p.swingT>=gy.contactAt&&(!guide||firstContact);
  if(afterContact&&!gy.contactSeen){
    gy.contactSeen=true;
    gy.carryX=gy.runX*0.042;gy.carryZ=gy.runZ*0.042;
    if(gy.contactPending){
      gy.contactPending=false;
    }else if(p.sq&&S.last===index){
      const age=Math.max(0,p.swingT-gy.contactAt-DT);
      gy.contact.set(b.x-ball.v.x*age,b.y-ball.v.y*age-0.5*G*age*age,b.z-ball.v.z*age);
      if(S.serving)gy.shotMode=S.serveMode;
      else gy.shotMode=p.stroke;
    }else if(!guide&&!toss&&S.last!==index){
      gy.contact.set(px-hand*dir*0.42,TY+0.29,pz+dir*0.34);
    }
  }else if(!afterContact){
    if(!gy.contactPending){
      if(toss)gy.contact.set(b.x,tossHeight,b.z);
      else if(guide)gy.contact.set(guide.x,guide.y,guide.z);
      else if(!active&&gy.prep<0.001)gy.contact.set(px-hand*dir*0.42,TY+0.29,pz+dir*0.34);
    }else if(!active)gy.contactPending=false;
  }

  if(S.score[index]>gy.score&&p.hop)gy.hopLeft=0.76;
  gy.score=S.score[index];
  gy.hopLeft=Math.max(0,gy.hopLeft-dt);
  gy.droop=spring(sp.droop,visualPointWinner===1-index?1:0,21,dt);
  const cheer=Math.sin(Math.PI*gy.hopLeft/0.76)**2;
  const duration=(gy.service?SW-gy.contactAt:p.recovery)-DT;
  const recovery=afterContact&&!firstContact?clamp((p.swingT-gy.contactAt-DT)/duration,0,1):0;
  // The hips lead, then the shoulder and wrist follow. A small reverse
  // pulse settles the racket without resetting any angular velocity.
  const finish=Math.sin(Math.PI*clamp(recovery/0.95,0,1))**2
    -0.07*Math.sin(Math.PI*poseEase((recovery-0.84)/0.16))**2;
  const strike=afterContact?1-poseEase((recovery-0.18)/0.82):gy.prep;
  const clock=afterContact?recovery*duration:-remaining;
  // Coil before the racket approaches the predicted hit, even on a short CPU return.
  const coil=guide&&gy.shotMode==='drive'?poseEase((0.37-remaining)/0.20):prep;
  const load=afterContact?1-poseEase((recovery-0.42)/0.58):coil;
  const service=toss||afterContact&&gy.service;
  const compact=spring(sp.short,service?1:gy.stroke==='flick'?0.68:gy.stroke==='push'?0.60:0,60,dt);
  const back=spring(sp.back,forehand?0:1,55,dt);
  const style=service?'serve':guide||active?gy.stroke:'drive';
  const loop=style==='loop'||style==='counter-loop';
  const overhead=spring(sp.overhead,style==='smash'&&(!guide||remaining<=TELEGRAPH)?1:0,55,dt);
  const guard=spring(sp.guard,style==='block'?1:style==='push'?0.58:
    gy.variant==='back'?0.36:gy.variant==='defensive'?0.26:0,48,dt);
  // Reach and height also shape smashes and lobs, independent of shot type.
  const reaching=guide||afterContact;
  const drop=reaching?poseEase((TY+0.04-gy.contact.y)/0.28):0;
  const extension=reaching?poseEase((Math.max(Math.abs(gy.contact.x-px),(gy.contact.z-pz)*dir-0.06)-0.55)/0.35):0;
  const low=spring(sp.low,drop,48,dt);
  const wide=spring(sp.wide,gy.variant==='emergency'&&reaching?1:extension,48,dt);
  const lob=spring(sp.lob,style==='lob'?1:style==='fish'?0.47:0,48,dt);
  const chop=spring(sp.chop,style==='chop'?1:style==='push'?0.5:0,48,dt);
  const power=Math.max(0.12,1-0.81*guard-0.42*wide-0.28*low);
  const release=clock-0.27*Math.min(0,clock)*(1-back)*(1-compact)*(1-overhead);
  const torque=hand*load*(forehand?1:0.40)*(1-0.60*compact)*power;
  const pelvis=spring(sp.pelvis,torque*strokeTurn(release,0),82,dt);
  const shoulder=spring(sp.shoulder,torque*strokeTurn(release,0.03),82,dt);
  const elbow=spring(sp.elbow,load*strokeTurn(clock,0.06),82,dt);
  const wrist=spring(sp.wrist,hand*load*strokeTurn(clock,0.09)*power,60,dt);
  const recoil=gy.recoil*power;
  const slice=style==='chop'||style==='push'||gy.shotMode==='slice'?1:0,smash=style==='smash'?1:0;
  // Preview the queued brush, then blend in the spin resolved by physics.
  // Serve skips doHit, so sample its angular velocity once before the bounce.
  if(firstContact&&service){
    gy.serveTop=clamp((ball.w.x*ball.v.z-ball.w.z*ball.v.x)/(SPIN_LIMIT*Math.hypot(ball.v.x,ball.v.z)||1),-1,1);
    gy.serveSide=clamp(ball.w.y/SPIN_LIMIT,-1,1);
  }
  const preview=service?(slice?-170:gy.shotMode==='smash'?135:90):
    baseSpin(style,1,guide?.top||0);
  const guided=guide&&player&&!service;
  const brushed=guided?forecast.top||0:preview;
  const close=guided?forecast.close||0:0;
  const top=spring(sp.top,afterContact?(service?gy.serveTop:p.spinT)||0:
    clamp(brushed/SPIN_LIMIT+0.5*close,-1,1),66,dt);
  const sideSpin=spring(sp.side,afterContact?(service?gy.serveSide:p.spinS)||0:
    toss?(S.serveSpin||0)/SPIN_LIMIT:guided?clamp((forecast.side||0)/SPIN_LIMIT,-1,1):0,66,dt);
  const launch=player?1:poseEase(recovery/0.30);
  const jump=poseEase((gy.contact.y-TY-0.42)/0.6)*(1-0.55*wide);
  const air=spring(sp.air,smash*jump*(afterContact?launch*(1-recovery**2):poseEase((0.18-remaining)/0.18)*gy.prep),48,dt);
  const reach=clamp(((gy.contact.x-px)*dir+0.29)*1.45,-0.65,1);
  const lunge=spring(sp.hip,clamp(gy.runX*0.14+gy.leanX*0.13-hand*recoil*0.63
    +reach*strike*(1-air)-hand*wide*load*0.74+back*finish*0.38*power,-1,1),54,dt);
  // Local -X is the racket side. Push off that leg towards the staggered front foot.
  const drive=(1-back)*(1-compact)*(1-overhead)*poseEase((top+0.36)/0.65)*power*(1-lob);
  const attack=back*(1-guard)*(1-wide)*(1-low)*(1-lob)*(1-chop)*(1-compact);
  const transfer=drive*Math.max(0,pelvis)+attack*power*(0.62+0.26*poseEase(gy.runZ/2))*Math.max(0,elbow);
  const depth=0.018+(gy.variant==='forward'?0.13:0.082)*transfer+0.065*wide*strike-guard*finish*0.06;
  const breath=Math.sin(time*5.2+index)*0.014*(1-run);
  const bob=Math.cos(gy.stride*athleteTau*2)*0.016*run;
  const hop=cheer*0.20+air*0.27;
  const hipY=spring(sp.height,0.638+breath+bob-0.092*Math.abs(lunge)-0.045*run+0.066*transfer-0.046*gy.serve
    -(0.04+0.19*low+0.07*wide+0.08*lob)*strike-0.04*gy.droop+cheer*0.038,65,dt);
  gy.g.position.set(px,hop,pz);
  gy.torso.position.set(lunge*(0.17+0.085*wide)+gy.serve*0.075+0.105*transfer,hipY,depth);
  gy.torso.rotation.set(
    spring(sp.pitch,0.45-0.16*transfer+gy.runZ*0.026+gy.leanZ*0.22+gy.serve*0.12+gy.droop*0.21+strike*0.13
      -air*0.31+overhead*(0.24*finish+0.18*elbow)-cheer*0.34+low*strike*0.42-lob*finish*0.34,46,dt),
    (0.63+0.21*drive*poseEase(-shoulder))*shoulder+spring(sp.yaw,gy.serve*0.32+(forehand?0:0.26*strike),45,dt),
    spring(sp.roll,-lunge*0.19-gy.leanX*0.24,46,dt)
  );
  // Aim in player space, cancelling the chest's yaw and roll at the neck.
  poseTarget.copy(gy.head.position).applyQuaternion(gy.torso.quaternion).add(gy.torso.position);
  const gaze=Math.atan2((b.x-px)*dir-poseTarget.x,Math.max(0.2,(b.z-pz)*dir-poseTarget.z));
  paddleEuler.set(0.30*gy.torso.rotation.x+gy.droop*0.38-cheer*0.24,
    spring(sp.gaze,clamp(gaze,-0.65,0.65)*(1-cheer),38,dt),cheer*0.10);
  gy.head.quaternion.setFromEuler(paddleEuler).premultiply(poseNeck.copy(gy.torso.quaternion).invert());

  const step=Math.sin(gy.stride*athleteTau);
  const idleX=-0.31-gy.serve*0.10+cheer*0.05;
  const idleY=hipY+0.34-cheer*0.17-step*run*0.065-gy.droop*0.20;
  const idleZ=0.475-step*run*0.075-gy.serve*0.43;
  const contactX=(gy.contact.x-px)*dir,contactZ=(gy.contact.z-pz)*dir;
  const wind=Math.max(0,-elbow)*power,full=(1-0.69*compact)*power;
  const lift=wind*overhead;
  const contactY=gy.contact.y-hop;
  // Anchor the backswing beside the knee or in front of the abdomen.
  const tuck=back*(1-compact)*(1-overhead);
  const set=poseEase(wind)*Math.max(drive+tuck,lob,chop);
  const setX=gy.torso.position.x-0.47+0.66*back+0.10*tuck+0.075*attack;
  const setY=hipY-(loop?0.27:0.18)+0.44*back+chop*(0.68-0.33*back)-lob*back*0.32;
  const setZ=0.025+0.39*back-0.10*attack;
  const across=(0.32-contactX)*(1-back)-(0.29+0.10*transfer)*back;
  const highFinish=drive*finish;
  const targetX=idleX+(contactX-idleX)*strike;
  const targetY=idleY+(contactY-idleY)*strike;
  const targetZ=idleZ+(contactZ-idleZ)*strike;
  gy.arm.position.set(
    spring(sp.x,targetX+(setX-targetX)*set+(1-set)*wind*full*(-0.19-0.16*back+0.23*overhead)
      +finish*(full*across+gy.carryX)+highFinish*(0.17-targetX-across),55,dt),
    spring(sp.y,targetY+(setY-targetY)*set+(1-set)*wind*(0.05-top*0.22)+lift*0.88
      +(finish-highFinish)*full*(0.15+top*0.26-overhead*0.50-0.08*tuck-chop*0.30+low*0.22
        +lob*(hipY+0.83-targetY-0.26*top))+highFinish*(hipY+(loop?0.845:0.703)-targetY),55,dt),
    spring(sp.z,targetZ+(setZ-targetZ)*set-(1-set)*wind*full*(0.51-0.46*back+overhead*(0.68+0.46*back))
      +finish*(full*(0.08+0.16*back+0.16*Math.max(0,-top))+gy.carryZ-guard*0.09)+highFinish*(0.43-targetZ),55,dt)
  );
  // Match the visible ball exactly without filtering the impact itself.
  // Both ends of the constraint have zero slope.
  const lock=afterContact?1-poseEase(recovery/0.40)
    :guide||toss?poseEase(1-remaining/0.145):0;
  if(lock>0){
    poseTarget.set(contactX,gy.contact.y-hop,contactZ);
    gy.arm.position.lerp(poseTarget,lock);
  }
  // A signed pass through zero keeps velocity through the locked frame.
  const u=clamp(clock/0.085,-1,1);
  const brush=u*(1-u*u)**2*load*power;
  gy.arm.position.x+=brush*(0.19*sideSpin+0.23*compact);
  gy.arm.position.y+=brush*((style==='flick'?0.46:loop?0.36:0.25)*top-0.22*overhead-0.12*compact+0.32*lob-0.16*chop);
  gy.arm.position.z+=brush*(0.09+0.16*back*(1-guard));
  // Local +Z is the face normal. Positive X rotation closes it (normal down).
  paddleEuler.set(
    spring(sp.wristX,-0.10*(1-strike)+0.58*top*strike-0.50*wind*overhead
      +0.53*overhead*finish-compact*0.28*finish-strike*(0.54*lob+0.32*low),42,dt),
    spring(sp.wristY,-0.25*(1-strike)+0.39*sideSpin*strike,44,dt)+0.56*wrist,
    spring(sp.wristZ,0.46-(0.26+back*1.03)*strike+wind*(0.65-back*1.03)*(1-overhead)
      +finish*(back*0.92-0.54-overhead*0.43)+cheer*2.15,31,dt)
      -wrist*(0.26*top+0.24*compact+0.12*sideSpin)
  );
  // Roll around the handle, keeping the grip fixed and presenting black rubber on BH.
  const grip=spring(sp.grip,forehand?0:Math.PI,36,dt);
  paddleGoal.setFromEuler(paddleEuler).multiply(poseNeck.setFromAxisAngle(jointUp,grip));
  gy.arm.quaternion.rotateTowards(paddleGoal,15*dt);

  const bend=spring(sp.bend,forehand?1.12:0.68,42,dt)-0.25*elbow;
  poseFeet(gy,px,pz,dir,dt,speed,run,lunge,recoil,air,cheer,remote,p);
  for(let i=0;i<2;i++){
    const side=2*i-1,leg=gy.legs[i],limb=gy.arms[i];
    leg.hip.set(side*0.087*Math.cos(0.54*pelvis),hipY-0.018,depth-0.043-side*0.087*Math.sin(0.54*pelvis));
    leg.hip.x+=gy.torso.position.x;
    athleteIK(leg.hip,leg.ankle,leg.knee,0.358,0.351,side*0.56+lunge*0.15,0,1);
    connectAthleteLimb(leg.upper,leg.hip,leg.knee);
    connectAthleteLimb(leg.lower,leg.knee,leg.ankle);

    limb.shoulder.set(side*(0.167-0.012*Math.abs(shoulder)),
      0.326-side*(0.045*wind*overhead+0.018*back*strike),-side*shoulder*0.043)
      .applyQuaternion(gy.torso.quaternion).add(gy.torso.position);
    if(i===0){
      paddleOffset.set(0,-0.156,0).applyQuaternion(gy.arm.quaternion);
      limb.hand.position.copy(gy.arm.position).add(paddleOffset);
      limb.hand.quaternion.copy(gy.arm.quaternion);
    }else{
      // Clear space across the chest for BH, tuck the spare arm on a block.
      const clear=back*strike*(1-compact);
      limb.hand.position.set(0.285+strike*0.09-air*0.18+shoulder*0.14-0.22*drive*wind+clear*0.10,
        hipY+0.29+cheer*0.58+strike*0.12-gy.droop*0.29+gy.palmLift*0.22+wind*overhead*0.14-clear*(0.08+0.10*guard),
        0.47+step*run*0.075-shoulder*0.14-cheer*0.20-clear*0.22);
      poseTarget.set((b.x-px)*dir,b.y-hop-0.047,(b.z-pz)*dir);
      if(toss)poseTarget.y=Math.min(poseTarget.y,TY+0.28);
      gy.fingers.visible=servePalm>0.01;gy.fingers.scale.y=servePalm;
      const free=limb.hand.position;
      free.set(spring(sp.freeX,free.x,53,dt),spring(sp.freeY,free.y,53,dt),spring(sp.freeZ,free.z,53,dt));
      free.lerp(poseTarget,servePalm);
      limb.hand.rotation.set(servePalm*1.57,-servePalm*0.94,-0.28+cheer*0.39+servePalm*0.26,'YXZ');
      limb.hand.scale.set(1+cheer*0.2,1+servePalm*0.16,1-servePalm*0.44+cheer*0.24);
    }
    limb.wrist.copy(limb.hand.position);
    athleteIK(limb.shoulder,limb.wrist,limb.elbow,0.257,0.235,
      side*(i===0?bend:0.68),i===0?-0.86+back*strike*0.67+wind*overhead*1.04:-0.86+cheer*0.48,
      i===0?0.12+back*strike*0.48+attack*wind*0.55+elbow*0.20:0.12-recoil*0.18);
    // Near a folded arm the projected bend hint can reverse in a frame.
    // Filter only the intermediate joint, leaving the grip and hit exact.
    if(i===0)limb.elbow.set(spring(sp.elbowX,limb.elbow.x,74,dt),
      spring(sp.elbowY,limb.elbow.y,74,dt),spring(sp.elbowZ,limb.elbow.z,74,dt));
    connectAthleteLimb(limb.upper,limb.shoulder,limb.elbow);
    connectAthleteLimb(limb.lower,limb.elbow,limb.wrist);
  }
  lookAtBall(gy);
}

// Reject misses cheaply before testing the actual silhouette.
const coverOrigin=new THREE.Vector3(),coverRay=new THREE.Vector3();
const coverLine=new THREE.Ray(coverOrigin,coverRay);
const coverA=new THREE.Vector3(),coverB=new THREE.Vector3(),coverC=new THREE.Vector3(),coverHit=new THREE.Vector3();
function athleteCovers(gy,x,y,z){
  for(let i=0;i<gy.occluders.length;i++){
    const mesh=gy.occluders[i],geo=mesh.geometry;
    if(!mesh.visible)continue;
    const coverInverse=mesh.coverInverse;
    coverOrigin.copy(cam.position).applyMatrix4(coverInverse);
    coverRay.set(x,y,z).applyMatrix4(coverInverse).sub(coverOrigin);
    const length=coverRay.length();
    coverRay.normalize();
    if(!coverLine.intersectBox(geo.boundingBox,coverHit)||coverOrigin.distanceTo(coverHit)>=length)continue;
    const pos=geo.attributes.position;
    for(let j=0;j<pos.count;j+=3){
      coverA.fromBufferAttribute(pos,j);coverB.fromBufferAttribute(pos,j+1);coverC.fromBufferAttribute(pos,j+2);
      if(coverLine.intersectTriangle(coverA,coverB,coverC,true,coverHit)&&coverOrigin.distanceTo(coverHit)<length)return true;
    }
  }
  return false;
}

// Stretch along world velocity, independently of the painted ball's spin.
// Apply I + k vv^T to the three rotation columns, leaving translation alone.
ballM.matrixAutoUpdate=false;
const flightStretch={x:0,v:0,goal:0};
function updateFlight(b,dt){
  const v=ball.v,w=ball.w,jay=S.jay===true;
  const speed=Math.hypot(v.x,v.y,v.z),fast=poseEase((speed-7)/10);
  const stretch=spring(flightStretch,reduce?0:fast*0.25,74,dt);
  ballM.updateMatrix();
  if(speed>0.1&&stretch>0.0001){
    const m=ballM.matrix.elements,k=stretch/(speed*speed);
    for(let i=0;i<12;i+=4){
      const f=k*(m[i]*v.x+m[i+1]*v.y+m[i+2]*v.z);
      m[i]+=f*v.x;m[i+1]+=f*v.y;m[i+2]+=f*v.z;
    }
  }
  if(jay!==jayTrail){
    jayTrail=jay;
    ballLight.material.color.set(jay?0xffd028:0xffb051);
    ballLight.scale.setScalar(jay?0.34:0.24);
    ballM.material.emissive.set(jay?0xffbe24:0xffcf8a);
    ballM.material.emissiveIntensity=jay?0.78:0.35;
    trailCol.set(0xffffff);
    for(let i=0;i<TN;i++)trail.setColorAt(i,jay?jayColors[i]:trailCol);
    trail.instanceColor.needsUpdate=true;
  }
  const tp=(w.x*v.z-w.z*v.x)/(Math.hypot(v.x,v.z)||1);
  if(S.phase==='rally'&&!jay)showSpin(spinMark,ballM.position,tp,w.y*Math.sign(v.z),1);
  else spinMark.visible=false;
  spinKicks(tp,dt);
  trail.material.color.set(jay?0xffffff:tp>60?0xff5a3c:tp<-60?0x4fb8ff:0xffffff);
  trail.material.opacity=0.62+fast*0.13+(jay?0.10:0);
  const length=50+6*fast;
  trail.count=Math.min(Math.ceil(length),th.length);
  // game samples every second tick. Shift the sample window by the same
  // fractional tick as ballR and feather out any network correction.
  const shift=typeof tickN==='undefined'?0:(1-(tickN&1)-clamp(acc/DT,0,1))*0.5;
  const off=typeof ballOff==='undefined'?null:ballOff;
  for(let i=0;i<trail.count;i++){
    const f=1-i/length;
    if(i===0)tv.copy(b);
    else{
      const t=clamp(i+shift,0,th.length-1),j=Math.floor(t),u=t-j;
      const a=th[j],c=th[j+1]||a;
      tv.set(a[0]+(c[0]-a[0])*u,a[1]+(c[1]-a[1])*u,a[2]+(c[2]-a[2])*u);
      if(off)tv.addScaledVector(off,1-poseEase(i/12));
    }
    tmpM.makeRotationFromQuaternion(cam.quaternion).setPosition(tv).scale(tv.setScalar(f));
    trail.setMatrixAt(i,tmpM);
  }
  trail.instanceMatrix.needsUpdate=true;
}

const cameraPulse={age:1,amount:0,x:0,v:0,goal:0};
let framingZoom=cam.zoom;
function render(dt){
  dt=clamp(dt,0,0.05);
  adaptResolution(dt);
  const b=visualBall();
  cam.position.copy(camBase);
  // Keep the game/net shake hook but replace random jitter with one
  // smooth pullback independent of the framing zoom.
  shake=0;
  cameraPulse.age=Math.min(1,cameraPulse.age+dt/0.26);
  const pulse=reduce?0:spring(cameraPulse,cameraPulse.amount*Math.sin(Math.PI*cameraPulse.age)**2,56,dt);
  cam.lookAt(look);cam.updateMatrixWorld();
  // Reserve HUD space even on a deep retreat. Ease back in after the rally.
  const pad=clamp(100/innerHeight,0.13,0.23);
  const far=tv.set(C.rx??C.x,1.81,Math.min(C.rz??C.z,-HL-0.73)).project(cam).y/cam.zoom;
  const near=-tv.set(P.rx??P.x,0.62,Math.max(P.rz??P.z,HL+0.63)).project(cam).y/cam.zoom;
  // Keep the head in frame on a wide run and leave room for a low pickup.
  const wide=Math.abs(tv.set(P.rx??P.x,1.35,P.rz??P.z).project(cam).x)/cam.zoom;
  const pickup=S.phase==='rally'&&S.last===1&&S.pHit&&!P.hitDone?S.pHit:null;
  let room=0;
  if(pickup&&pickup.z<=HL+3.6&&Math.abs(pickup.x)<=2.4+WX+REACH){
    tv.set(pickup.x,pickup.y,pickup.z).project(cam);
    room=Math.max(Math.abs(tv.x),-tv.y)/cam.zoom*poseEase(1-(pickup.t-S.rt)/0.38);
  }
  // High defensive lobs can rise above the far player's head.
  const apex=S.phase==='rally'&&b.y>1.8?tv.set(b.x,b.y,b.z).project(cam).y/cam.zoom:0;
  const fit=Math.min(1.6,(1-2*pad)/Math.max(far,apex),0.98/near,0.92/Math.max(wide,room)); // legs may leave the frame so the table stays large
  framingZoom=Math.min(fit,framingZoom+(fit-framingZoom)*(1-Math.exp(-4*dt)));
  const zoom=framingZoom*(1-pulse);
  if(Math.abs(cam.zoom-zoom)>0.000001){cam.zoom=zoom;cam.updateProjectionMatrix()}
  updAim();
  ballM.position.set(b.x,b.y,b.z);
  const wl=Math.hypot(ball.w.x,ball.w.y,ball.w.z);if(wl>1){ax.set(ball.w.x/wl,ball.w.y/wl,ball.w.z/wl);ballM.rotateOnWorldAxis(ax,wl*dt*0.085)}
  const onT=Math.abs(b.x)<HW&&Math.abs(b.z)<HL&&b.y>=TY;
  const sy=onT?TY+0.002:0.003,hg=Math.max(0,b.y-sy),sc=1+hg*1.2;
  shadow.position.set(b.x,sy,b.z);shadow.scale.set(sc,sc,sc);shadow.material.opacity=clamp(0.55-hg*0.35,0.08,0.55);
  updateFlight(b,dt);
  ballLocator.position.copy(ballM.position).addScaledVector(tv.set(0,0,1).applyQuaternion(cam.quaternion),0.036);
  if(pickup)previewStroke(pickup);
  // players
  if(S.phase!=='point')visualPointWinner=-1;
  else if(S.score[0]>P.guy.score)visualPointWinner=0;
  else if(S.score[1]>C.guy.score)visualPointWinner=1;
  for(let i=0;i<PL.length;i++)animateGuy(PL[i],i,dt);
  if(marker.visible&&S.pHit){const rem=S.pHit.t-S.rt,ms=1+clamp(rem,0,1)*3.5;marker.scale.set(ms,ms,ms);marker.material.color.set(timingQuality(P.q?.lead??rem)===1?0x5cf2a6:0xffe14d)}
  const playerGuy=P.guy,mp=marker.position,markerRadius=0.055*marker.scale.x;
  playerGuy.g.updateMatrixWorld(true);
  for(let i=0;i<playerGuy.occluders.length;i++){
    const mesh=playerGuy.occluders[i];
    if(mesh.visible)mesh.coverInverse.copy(mesh.matrixWorld).invert();
  }
  let hidden=athleteCovers(playerGuy,b.x,b.y,b.z);
  for(let i=0;!hidden&&i<8;i++){
    const a=i*athleteTau/8,x=Math.cos(a),z=Math.sin(a);
    hidden=athleteCovers(playerGuy,b.x+0.023*x,b.y+0.018*z,b.z-0.014*z)
      ||(marker.visible&&athleteCovers(playerGuy,mp.x+markerRadius*x,mp.y,mp.z+markerRadius*z));
  }
  const coverage=hidden?0.45:1;
  playerGuy.coverage.value+=(coverage-playerGuy.coverage.value)*(1-Math.exp(-26*dt));
  if(coverage===1&&playerGuy.coverage.value>0.995)playerGuy.coverage.value=1;
  updateAthleteBatches(playerGuy,playerGuy.coverage.value);
  C.guy.g.updateMatrixWorld(true);
  updateAthleteBatches(C.guy,1);
  groundFeet();
  // reticle + mode
  const ready=S.phase==='rally'&&S.last===1&&S.pHit&&!P.hitDone;
  const mode=S.phase==='toss'?S.serveMode:ready?P.stroke:curMode();
  const live=S.phase!=='menu'&&S.phase!=='over';
  const serving=S.phase==='serve'&&S.server===0;
  const preview=S.phase==='toss'&&S.server===0&&S.preview;
  for(let i=0;i<2;i++){
    const ring=serveRings[i],bounce=serving&&i===0?firstBounce(mode):preview&&preview.bounces[i];
    ring.visible=!!bounce;
    if(bounce)ring.position.set(bounce.x,TY+0.005,bounce.z);
  }
  reticle.visible=live&&!preview;
  const depth=serving?serveZ():ready&&mode==='lob'?Math.min(-0.5,aim.z):aim.z;
  reticle.position.set(aim.x,TY+0.004,depth);
  const rs=1+Math.sin(time*6)*0.08;reticle.scale.set(rs,rs,rs);retM.color.set(MODECOL[mode]);
  const side=ready?forecast.side||0:preview?preview.w.y:brushSide(P.q);
  if(reticle.visible&&(ready||serving)){
    showSpin(brushMark,reticle.position,ready?forecast.top||0:0,-side,2.1);
    brushMark.position.y+=0.012;
  }else brushMark.visible=false;
  showForecast(pickup,forecast);
  const lead=P.q?.lead??(pickup?pickup.t-S.rt:0);
  const timing=lead>0.42?'prezgodaj':lead<0.06?'pozno':'pravočasno';
  cueText('md',ready?(S.pHint>0?'FH':'BH')+' · '+timing:
    (strokeTitles[mode]||'DRIVE')+(side>0?' + spin levo':side<0?' + spin desno':''));
  updateCrowd(dt);
  if(msgT>0){msgT-=dt;if(msgT<=0)$('msg').style.opacity=0}
  updateImpacts(dt);
  updateFlames(dt);
  renderer.render(scene,cam);
}
