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
const cam=new THREE.PerspectiveCamera(37,innerWidth/innerHeight,0.05,80);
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

/* Each moving part uses one vertex-colored mesh and, where needed, one hull.
   Geometry is built once. The normal offset leaves the painted surfaces smooth. */
const athleteInk=0x342119,athleteWhite=0xfff5e6;
const athleteBodyMaterial=new THREE.MeshBasicMaterial({vertexColors:true});
const athleteHullMaterial=bas(athleteInk,{side:THREE.BackSide});
const athletePupilMaterial=bas(0x261918);
const athleteTau=2*Math.PI;
const jointUp=new THREE.Vector3(0,1,0),jointAxis=new THREE.Vector3(),jointBend=new THREE.Vector3();
const paddleOffset=new THREE.Vector3(),paddleEuler=new THREE.Euler(0,0,0,'YXZ');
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
      c.push(color.r,color.g,color.b);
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
    gy.occluders.push(mesh);
  }
  return mesh;
}

// Draw the nearest skin, clothing or ink surface once. Both passes run
// after the transparent table markings, with identical vertex transforms.
function athleteFadeMaterial(material){
  const copy=material.clone();
  copy.transparent=true;
  return copy;
}
function prepareAthleteDepth(gy){
  gy.layers=[];
  const front=bas(0xffffff,{transparent:true,colorWrite:false});
  const back=front.clone();back.side=THREE.BackSide;
  gy.g.traverse(m=>{if(m.isMesh)gy.layers.push(m)});
  for(const m of gy.layers){
    m.renderOrder=12;
    m.depthOnly=mk(m.geometry,m.material.side===THREE.BackSide?back:front,0,0,0,m);
    m.depthOnly.renderOrder=11;
    m.depthOnly.visible=false;
  }
}
function setAthleteFade(gy,alpha){
  for(let i=0;i<gy.layers.length;i++){
    const m=gy.layers[i];
    m.depthOnly.visible=alpha<1;
    m.material.depthFunc=alpha<1?THREE.EqualDepth:THREE.LessEqualDepth;
    m.material.opacity=alpha;
  }
}

function makeGuy(col,band,rotY){
  const cpu=Math.cos(rotY)>0;
  const g=new THREE.Group(),torso=new THREE.Group(),head=new THREE.Group(),arm=new THREE.Group();
  scene.add(g);g.add(torso,arm);torso.add(head);
  g.rotation.y=rotY;head.position.set(0,0.423,0);
  const coverage={value:1};
  const gy={g,torso,head,arm,rotY,coverage,occluders:[],arms:[],legs:[],eyes:[],pupils:[],
    paint:cpu?athleteBodyMaterial:athleteFadeMaterial(athleteBodyMaterial),
    ink:cpu?athleteHullMaterial:athleteFadeMaterial(athleteHullMaterial),
    contact:new THREE.Vector3(),stride:0,runX:0,runZ:0,queue:0,prep:0,recoil:0,
    score:0,hopLeft:0,droop:0,serve:0,palmLift:0,swinging:false,contactSeen:false,
    contactAt:0,contactPending:false,prepHand:1,shotMode:'drive',prevSwing:-1,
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
      plantX:0,plantZ:0,stepX:0,stepZ:0,inSwing:false,phase:0,yaw:side*0.22
    });
  }
  gy.fingers=part(gy.arms[1].hand,Array.from({length:4},(_,j)=>
    athleteEllipsoid(skin,(j-1.5)*0.016,0.046,0,0.009,0.033-Math.abs(j-1)*0.004,0.014,(1.5-j)*0.10)),0.004);
  gy.fingers.visible=false;
  part(arm,[
    [new THREE.CylinderGeometry(0.016,0.021,0.133,12).translate(0,-0.149,0),0xc48b53],
    [new THREE.CylinderGeometry(0.111,0.111,0.023,28).scale(0.91,1,1.05).rotateX(Math.PI/2),0xbc7843],
    [new THREE.CylinderGeometry(0.108,0.108,0.025,28).scale(0.91,1,1.05).rotateX(Math.PI/2),0xe43d40]
  ],0.009);
  if(!cpu)prepareAthleteDepth(gy);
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
    bas(0xffffff,{transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}),14);
  rays.frustumCulled=false;rays.visible=false;scene.add(rays);
  sparkPool.push({rays,age:1,power:0});
}
function fxBounce(x,z,vn){
  if(reduce)return;
  const d=dustPool[dustNext++%dustPool.length];
  d.ring.position.set(x,TY+0.006,z);d.age=0;d.power=clamp(vn/4,0.22,1);
}
function fxPoint(w){visualPointWinner=w}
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

function fxHit(index,mode,q=1){
  const gy=PL[index].guy;
  gy.contact.set(ball.p.x,ball.p.y,ball.p.z);
  gy.contactPending=true;
  gy.contactAt=index===0||mode==='serve'?0.12:0.13;
  gy.contactSeen=false;
  gy.shotMode=mode==='serve'?S.serveMode:mode;
  if(!reduce){
    const s=sparkPool[sparkNext++%sparkPool.length],strong=gy.shotMode==='smash';
    s.age=0;s.power=(0.62+0.38*q)*(strong?1.55:1);
    s.rays.position.copy(gy.contact);
    s.rays.material.color.set(strong?0xffab49:gy.shotMode==='slice'?0x86eaff:0xffefb2);
    s.rays.count=strong?14:8;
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
const MODECOL={drive:0xffffff,slice:0x4fb8ff,smash:0xff2d55};

const modeLabels={};
for(const name of Object.keys(MODECOL)){
  const title=name.toUpperCase();
  modeLabels[name]=[title+' + spin desno',title,title+' + spin levo'];
}
let shownMode='';
function lookAtBall(gy){
  gy.head.worldToLocal(tv.copy(ballM.position));
  for(let i=0;i<2;i++){
    const eye=gy.eyes[i];
    eyeDirection.subVectors(tv,eye).normalize();
    gy.pupils[i].position.set(eye.x+eyeDirection.x*0.012,eye.y+eyeDirection.y*0.010,eye.z+0.013);
  }
}

function poseFeet(gy,p,dir,dt,speed,run,lunge,recoil,air,cheer){
  const distance=Math.hypot(p.x-gy.prevX,p.z-gy.prevZ);
  const reset=!gy.feetReady||distance>0.42;
  gy.prevX=p.x;gy.prevZ=p.z;gy.feetReady=true;
  const travel=reset?0:distance;
  gy.stride=(gy.stride+travel/0.80)%1;
  const lead=Math.min(0.20,speed*0.075)/Math.max(speed,0.01);
  const moveX=gy.runX*lead,moveZ=gy.runZ*lead;
  const baseX=p.x*dir,baseZ=p.z*dir;
  for(let i=0;i<2;i++){
    const side=2*i-1,leg=gy.legs[i];
    const phase=(gy.stride+i*0.5)%1;
    const spread=side*(0.295+recoil*0.065)+lunge*(side*lunge>0?0.21:-0.055);
    const neutralX=baseX+spread,neutralZ=baseZ+side*0.046;
    if(reset){
      leg.plantX=leg.stepX=neutralX;
      leg.plantZ=leg.stepZ=neutralZ;
      leg.inSwing=false;
    }
    let fx=leg.plantX,fz=leg.plantZ,lift=0;
    // Each half stride moves one foot. A short recovery step finishes a
    // partial stride at rest, without interpolating the supporting foot.
    const error=Math.hypot(neutralX-fx,neutralZ-fz);
    if(!leg.inSwing&&!reset&&!gy.legs[1-i].inSwing&&((travel>0&&phase<0.5&&error>0.055)
      ||(speed<0.55&&error>0.09))){
      leg.inSwing=true;leg.stepX=fx;leg.stepZ=fz;leg.phase=0;
    }
    if(leg.inSwing){
      leg.phase=Math.min(1,leg.phase+Math.max(travel/0.40,dt*6.8));
      const u=leg.phase,mix=poseEase(u);
      fx=leg.stepX+(neutralX+moveX-leg.stepX)*mix;
      fz=leg.stepZ+(neutralZ+moveZ-leg.stepZ)*mix;
      lift=Math.sin(u*Math.PI)*(0.045+0.09*run);
      leg.yaw+=(side*0.22+gy.runX*0.08-leg.yaw)*mix;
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

function animateGuy(p,index,dt){
  const gy=p.guy,player=index===0,dir=player?-1:1;
  const follow=1-Math.exp(-15*dt);
  const inv=dir/Math.max(dt,0.001);
  const ax=(p.vx-gy.vx)*inv,az=(p.vz-gy.vz)*inv;
  const limit=(ax*gy.runX+az*gy.runZ<0?BRAKE:ACC);
  const gain=1/Math.max(limit,Math.hypot(ax,az));
  gy.leanX+=(ax*gain-gy.leanX)*follow;
  gy.leanZ+=(az*gain-gy.leanZ)*follow;
  gy.vx=p.vx;gy.vz=p.vz;
  gy.runX+=(p.vx*dir-gy.runX)*follow;
  gy.runZ+=(p.vz*dir-gy.runZ)*follow;
  const speed=Math.hypot(gy.runX,gy.runZ),run=poseEase(speed/2.5);
  const active=p.swingT>=0;
  const serving=S.server===index&&(S.phase==='serve'||S.phase==='toss');
  const toss=serving&&S.phase==='toss';
  const guide=player
    ? (S.phase==='rally'&&S.last===1&&!p.hitDone?S.pHit:null)
    : (p.hitDone?null:p.plan);
  const tossHeight=TY+0.3;
  const remaining=toss
    ? (ball.v.y+Math.sqrt(Math.max(0,ball.v.y**2+2*G*(ball.p.y-tossHeight))))/G
    : guide?guide.t-(player?S.rt:p.el):0;
  const queued=player&&!!p.q&&!!guide;
  gy.queue+=((queued||!player?1:0)-gy.queue)*follow;
  gy.serve+=((serving?1:0)-gy.serve)*follow;
  const openPalm=serving?1:0;
  gy.palmLift+=((toss?poseEase((0.42-remaining)/0.28)*poseEase(remaining/0.14):0)-gy.palmLift)*follow;

  if(serving)gy.shotMode=toss?S.serveMode:'drive';
  else if(guide&&(queued||!player)){
    gy.shotMode=player?p.q.mode:p.mode||'drive';
  }else if(!active&&!guide)gy.shotMode='drive';

  if(guide||toss){
    gy.prep=poseEase(1-remaining/(toss?0.33:player?0.34:0.24));
    gy.recoil=gy.prep*poseEase(remaining/0.115)*(0.30+gy.queue*0.70);
    gy.prepHand=toss?1:player?S.pHint:p.hand;
  }else if(!active){
    gy.prep*=1-follow;
    gy.recoil*=1-follow;
  }
  const hand=active?p.hand:gy.prepHand,forehand=hand===1;
  if(active&&!gy.contactPending&&(!gy.swinging||p.swingT+DT<gy.prevSwing)){
    gy.contactAt=player||S.serving?0.12:0.13;
    gy.contactSeen=false;
  }
  gy.prevSwing=p.swingT;
  gy.swinging=active;
  // A render can span several physics ticks. Pin the first visible frame
  // to the actual hit, including CPU swings started late in a short rally.
  const firstContact=gy.contactPending;
  if(firstContact)gy.contactAt=Math.min(gy.contactAt,p.swingT);
  const afterContact=active&&p.swingT>=gy.contactAt;
  if(afterContact&&!gy.contactSeen){
    gy.contactSeen=true;
    gy.carryX=gy.runX*0.042;gy.carryZ=gy.runZ*0.042;
    gy.prep=0;gy.recoil=0;
    if(gy.contactPending){
      gy.contactPending=false;
    }else if(p.sq&&S.last===index){
      const age=Math.max(0,p.swingT-gy.contactAt-DT);
      gy.contact.set(ball.p.x-ball.v.x*age,ball.p.y-ball.v.y*age-0.5*G*age*age,ball.p.z-ball.v.z*age);
      if(S.serving)gy.shotMode=S.serveMode;
      else if(!player){
        // CPU picks its mode on the contact tick. Recover it from the
        // outgoing topspin when the rules only expose the resulting shot.
        const top=(ball.w.x*ball.v.z-ball.w.z*ball.v.x)/(Math.hypot(ball.v.x,ball.v.z)||1);
        gy.shotMode=top<0?'slice':top<95?'smash':'drive';
      }
    }else if(!guide&&!toss&&S.last!==index){
      gy.contact.set(p.x-hand*dir*0.42,TY+0.29,p.z+dir*0.34);
    }
  }else if(!afterContact){
    if(!gy.contactPending){
      if(toss)gy.contact.set(ball.p.x,tossHeight,ball.p.z);
      else if(guide)gy.contact.set(guide.x,guide.y,guide.z);
      else if(!active&&gy.prep<0.001)gy.contact.set(p.x-hand*dir*0.42,TY+0.29,p.z+dir*0.34);
    }else if(!active)gy.contactPending=false;
  }

  if(S.score[index]>gy.score&&p.hop)gy.hopLeft=0.76;
  gy.score=S.score[index];
  gy.hopLeft=Math.max(0,gy.hopLeft-dt);
  gy.droop+=((visualPointWinner===1-index?1:0)-gy.droop)*follow;
  const cheer=Math.sin(Math.PI*gy.hopLeft/0.76);
  const recovery=afterContact&&!firstContact?clamp((p.swingT-gy.contactAt-DT)/(SW-gy.contactAt-DT),0,1):0;
  const finish=Math.sin(Math.PI*recovery)**2;
  const strike=afterContact?1-poseEase(recovery):gy.prep;
  const recoil=afterContact?0:gy.recoil;
  const slice=gy.shotMode==='slice'?1:0,smash=gy.shotMode==='smash'?1:0;
  const launch=player?1:poseEase(recovery/0.30);
  const air=smash*(afterContact?launch*(1-recovery**2):poseEase((0.18-remaining)/0.18)*gy.prep);
  const reach=clamp(((gy.contact.x-p.x)*dir+0.29)*1.45,-0.65,1);
  const lunge=clamp(gy.runX*0.14+gy.leanX*0.13-hand*recoil*0.63
    +reach*strike*(1-air)+(forehand?0:finish*0.46),-1,1);
  const breath=Math.sin(time*5.2+index)*0.014*(1-run);
  const bob=Math.cos(gy.stride*athleteTau*2)*0.027*run;
  const hop=cheer*0.20+air*0.27;
  const hipY=0.705+breath+bob-0.118*Math.abs(lunge)-0.046*gy.serve-0.04*strike-0.04*gy.droop+cheer*0.038;
  gy.g.position.set(p.x,hop,p.z);
  gy.torso.position.set(lunge*0.15+gy.serve*0.075,hipY,0.018);
  gy.torso.rotation.set(
    0.34+gy.runZ*0.026+gy.leanZ*0.22+gy.serve*0.12+gy.droop*0.21+strike*0.13-air*0.31-cheer*0.34,
    hand*(-recoil*0.68+finish*0.68)+gy.serve*0.58+(forehand?0:0.73*strike),
    -lunge*0.19-gy.leanX*0.24
  );
  gy.head.rotation.set(-gy.torso.rotation.x*0.70+gy.droop*0.38-cheer*0.24,0,cheer*0.10);
  poseTarget.set((ball.p.x-p.x)*dir,ball.p.y-hipY-hop,(ball.p.z-p.z)*dir);
  gy.head.rotation.y=clamp(Math.atan2(poseTarget.x,Math.max(0.2,poseTarget.z))-gy.torso.rotation.y,-0.57,0.57)*(1-cheer);

  const step=Math.sin(gy.stride*athleteTau);
  const idleX=-0.42-gy.serve*0.10+cheer*0.05;
  const idleY=hipY+0.19-cheer*0.17-step*run*0.065-gy.droop*0.20;
  const idleZ=0.245-step*run*0.10-gy.serve*0.24;
  const contactX=(gy.contact.x-p.x)*dir,contactZ=(gy.contact.z-p.z)*dir;
  gy.arm.position.set(
    idleX+(contactX-idleX)*strike+recoil*(forehand?-0.26:-0.10)+finish*((forehand?0.46:0.18)+gy.carryX),
    idleY+(gy.contact.y-idleY-hop)*strike+recoil*(0.10+slice*0.19+smash*0.98)
      +finish*(0.43-slice*0.46+smash*0.10),
    idleZ+(contactZ-idleZ)*strike+recoil*(forehand?-0.48:0.04)+finish*(0.09+gy.carryZ)
  );
  paddleEuler.set(
    -0.22+recoil*(forehand?-0.37:0.61)+slice*(0.74*strike-0.35*finish)-smash*finish*0.62,
    -0.25+hand*(0.22*strike-1.10*recoil+1.04*finish),
    0.46+(forehand?-0.44:-1.22)*strike+recoil*(forehand?0.81:-0.54)-hand*finish*0.77+cheer*2.15
  );
  gy.arm.quaternion.setFromEuler(paddleEuler);

  poseFeet(gy,p,dir,dt,speed,run,lunge,recoil,air,cheer);
  for(let i=0;i<2;i++){
    const side=2*i-1,leg=gy.legs[i],limb=gy.arms[i];
    leg.hip.set(side*0.087,hipY-0.018,-0.025);leg.hip.x+=gy.torso.position.x;
    athleteIK(leg.hip,leg.ankle,leg.knee,0.358,0.351,side*0.39+lunge*0.15,0,1);
    connectAthleteLimb(leg.upper,leg.hip,leg.knee);
    connectAthleteLimb(leg.lower,leg.knee,leg.ankle);

    limb.shoulder.set(side*0.167,0.326,0).applyQuaternion(gy.torso.quaternion).add(gy.torso.position);
    if(i===0){
      paddleOffset.set(0,-0.156,0).applyQuaternion(gy.arm.quaternion);
      limb.hand.position.copy(gy.arm.position).add(paddleOffset);
      limb.hand.quaternion.copy(gy.arm.quaternion);
    }else{
      const servePalm=openPalm*(toss?poseEase((remaining-0.21)/0.24):1);
      limb.hand.position.set(0.34+recoil*0.27+strike*0.24-air*0.18,hipY+0.18+cheer*0.58+strike*0.12-gy.droop*0.29+gy.palmLift*0.22,
        0.25+step*run*0.12-recoil*0.30-finish*0.09-cheer*0.20);
      poseTarget.set((ball.p.x-p.x)*dir,ball.p.y-hop-0.047,(ball.p.z-p.z)*dir);
      if(toss)poseTarget.y=Math.min(poseTarget.y,TY+0.28);
      gy.fingers.visible=servePalm>0.01;gy.fingers.scale.y=servePalm;
      limb.hand.position.lerp(poseTarget,servePalm);
      limb.hand.rotation.set(servePalm*1.57,-servePalm*0.94,-0.28+cheer*0.39+servePalm*0.26,'YXZ');
      limb.hand.scale.set(1+cheer*0.2,1+servePalm*0.16,1-servePalm*0.44+cheer*0.24);
    }
    limb.wrist.copy(limb.hand.position);
    athleteIK(limb.shoulder,limb.wrist,limb.elbow,0.257,0.235,
      side*(i===0&&forehand?1.12:0.68),-0.86+cheer*i*0.48,-0.26-recoil*0.35);
    connectAthleteLimb(limb.upper,limb.shoulder,limb.elbow);
    connectAthleteLimb(limb.lower,limb.elbow,limb.wrist);
  }
  lookAtBall(gy);
}

// Reject misses cheaply before testing the actual silhouette.
const coverOrigin=new THREE.Vector3(),coverRay=new THREE.Vector3();
const coverInverse=new THREE.Matrix4(),coverLine=new THREE.Ray(coverOrigin,coverRay);
const coverA=new THREE.Vector3(),coverB=new THREE.Vector3(),coverC=new THREE.Vector3(),coverHit=new THREE.Vector3();
function athleteCovers(gy,x,y,z){
  for(let i=0;i<gy.occluders.length;i++){
    const mesh=gy.occluders[i],geo=mesh.geometry;
    if(!mesh.visible)continue;
    coverInverse.copy(mesh.matrixWorld).invert();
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

function render(dt){
  cam.position.copy(camBase);
  if(shake>0.002&&!reduce){cam.position.x+=(Math.random()-0.5)*shake;cam.position.y+=(Math.random()-0.5)*shake}
  shake*=Math.exp(-7*dt);
  cam.lookAt(look);cam.updateMatrixWorld();
  // Reserve HUD space even on a deep retreat. Ease back in after the rally.
  const pad=clamp(100/innerHeight,0.13,0.23);
  const far=tv.set(C.x,1.81,Math.min(C.z,-HL-0.73)).project(cam).y/cam.zoom;
  const near=-tv.set(P.x,0.62,Math.max(P.z,HL+0.63)).project(cam).y/cam.zoom;
  const fit=Math.min(1.6,(1-2*pad)/far,0.98/near); // legs may leave the frame so the table stays large
  const zoom=Math.min(fit,cam.zoom+(fit-cam.zoom)*(1-Math.exp(-4*dt)));
  if(Math.abs(cam.zoom-zoom)>0.0001){cam.zoom=zoom;cam.updateProjectionMatrix()}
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
  if(S.phase!=='point')visualPointWinner=-1;
  else if(S.score[0]>P.guy.score)visualPointWinner=0;
  else if(S.score[1]>C.guy.score)visualPointWinner=1;
  for(let i=0;i<PL.length;i++)animateGuy(PL[i],i,dt);
  if(marker.visible&&S.pHit){const rem=S.pHit.t-S.rt,ms=1+clamp(rem,0,1)*3.5;marker.scale.set(ms,ms,ms);marker.material.color.set(P.q?0xffffff:rem<=0.42&&rem>=0.06?0x5cf2a6:0xffe14d)}
  const playerGuy=P.guy,mp=marker.position,markerRadius=0.055*marker.scale.x;
  playerGuy.g.updateMatrixWorld(true);
  let hidden=athleteCovers(playerGuy,ball.p.x,ball.p.y,ball.p.z);
  for(let i=0;!hidden&&i<8;i++){
    const a=i*athleteTau/8,x=Math.cos(a),z=Math.sin(a);
    hidden=athleteCovers(playerGuy,ball.p.x+0.023*x,ball.p.y+0.018*z,ball.p.z-0.014*z)
      ||(marker.visible&&athleteCovers(playerGuy,mp.x+markerRadius*x,mp.y,mp.z+markerRadius*z));
  }
  const coverage=hidden?0.45:1;
  playerGuy.coverage.value+=(coverage-playerGuy.coverage.value)*(1-Math.exp(-26*dt));
  if(coverage===1&&playerGuy.coverage.value>0.995)playerGuy.coverage.value=1;
  setAthleteFade(playerGuy,playerGuy.coverage.value);
  // reticle + mode
  const mode=curMode(),live=S.phase!=='menu'&&S.phase!=='over';
  reticle.visible=live;reticle.position.set(aim.x,TY+0.004,aim.z);const rs=1+Math.sin(time*6)*0.08;reticle.scale.set(rs,rs,rs);retM.color.set(MODECOL[mode]);
  const label=modeLabels[mode][1+sideIn()];
  if(label!==shownMode){$('md').textContent=label;shownMode=label}
  // crowd
  crowdJ=Math.max(0,crowdJ-dt*0.7);
  for(let i=0;i<CN;i++){const c=cData[i];tmpM.makeTranslation(c.x,c.y+Math.abs(Math.sin(time*(2+c.s)+c.ph))*(0.04+crowdJ*0.5),c.z);crowd.setMatrixAt(i,tmpM)}
  crowd.instanceMatrix.needsUpdate=true;
  if(msgT>0){msgT-=dt;if(msgT<=0)$('msg').style.opacity=0}
  updateImpacts(dt);
  renderer.render(scene,cam);
}
