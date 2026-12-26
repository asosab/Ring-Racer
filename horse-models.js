import * as T from 'three';
import {mergeRigidParts} from './rigid-parts.js';

// Local coordinates: +X forward, +Y up, +Z the horse's left side.
export const horseDesigns = [
  { id:'castano', name:'Castaño', coat:0x95502c, light:0xb56c42, dark:0x41271c,
    mane:0x38241b, hoof:0x49352b, blanket:0x52745a, marking:'estrella' },
  { id:'bayo', name:'Bayo', coat:0xc19452, light:0xd5ac70, dark:0x805b35,
    mane:0xe0c38c, hoof:0x66513c, blanket:0x426887, marking:'lista' },
  { id:'morcillo', name:'Morcillo', coat:0x45414a, light:0x605862, dark:0x302c34,
    mane:0x28232b, hoof:0x363039, blanket:0x91483c, marking:'calcetines' },
  { id:'alazan', name:'Alazán', coat:0xb65d36, light:0xd17c4c, dark:0x713722,
    mane:0x79391f, hoof:0x594033, blanket:0x78558a, marking:'estrella' }
];

const materials = new Map();
let lowDetail=false;
const eggShapes=new Map();
function mat(color) {
  if (!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color,roughness:.88}));
  return materials.get(color);
}
function add(parent,geometry,color,x=0,y=0,z=0) {
  const mesh=new T.Mesh(geometry,mat(color));
  mesh.position.set(x,y,z);
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}
function egg(p,c,x,y,z,a,b,d) {
  const key=lowDetail?'small':'full';
  if(!eggShapes.has(key)) eggShapes.set(key,new T.SphereGeometry(1,lowDetail?8:20,lowDetail?6:14));
  const m=add(p,eggShapes.get(key),c,x,y,z);
  m.scale.set(a,b,d);
  return m;
}
function group(parent,name,x=0,y=0,z=0) {
  const g=new T.Group();
  g.name=name;
  g.position.set(x,y,z);
  parent.add(g);
  return g;
}

// Swept elliptical sections keep the silhouette continuous across the torso and neck.
// Each section is [x,y,z, thickness in the sagittal plane, half width].
function sweep(parent,color,sections,detail=false) {
  const curve=new T.CatmullRomCurve3(sections.map(s=>new T.Vector3(...s.slice(0,3))));
  const radii=new T.CatmullRomCurve3(sections.map((s,i)=>new T.Vector3(i,s[3],s[4])),false,'catmullrom',.35);
  const pos=[],idx=[], steps=(sections.length-1)*(lowDetail?(detail?5:3):(detail?12:5)), sides=lowDetail?8:(detail?48:16);
  for(let i=0;i<=steps;i++) {
    const u=i/steps, p=curve.getPoint(u), tangent=curve.getTangent(u);
    const across=new T.Vector3(0,0,1);
    across.addScaledVector(tangent,-across.dot(tangent)).normalize();
    const normal=new T.Vector3().crossVectors(across,tangent).normalize();
    const r=radii.getPoint(u);
    for(let j=0;j<sides;j++) {
      const a=j/sides*Math.PI*2;
      const v=p.clone().addScaledVector(normal,Math.cos(a)*Math.max(.002,r.y))
        .addScaledVector(across,Math.sin(a)*Math.max(.002,r.z));
      pos.push(v.x,v.y,v.z);
      if(i<steps) {
        const n=i*sides+j, next=i*sides+(j+1)%sides;
        idx.push(n,next,n+sides,next,next+sides,n+sides);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(idx);
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.computeVertexNormals();
  return add(parent,geo,color);
}
function cord(p,c,points,r) {
  const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
  return add(p,new T.TubeGeometry(curve,lowDetail?8:20,r,lowDetail?5:8,false),c);
}
function paintFace(mesh,design) {
  if(design.marking==='calcetines') return;
  const positions=mesh.geometry.getAttribute('position');
  const colors=[], coat=new T.Color(design.coat), cream=new T.Color(0xe8d4a8);
  const color=new T.Color();
  for(let i=0;i<positions.count;i++) {
    const x=positions.getX(i), y=positions.getY(i), z=positions.getZ(i);
    const u=design.marking==='estrella' ? (x-.12)/.105 : (x-.22)/.21;
    const width=(design.marking==='estrella'?.068:.041)*Math.max(0,1-Math.abs(u));
    const centerY=x<.16 ? .04 : .01-(x-.16)*.68;
    const amount=width>0 && y>centerY+.065
      ? T.MathUtils.smoothstep(width-Math.abs(z),0,.012) : 0;
    color.copy(coat).lerp(cream,amount);
    colors.push(color.r,color.g,color.b);
  }
  mesh.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  mesh.material=mesh.material.clone();
  mesh.material.color.setHex(0xffffff);
  mesh.material.vertexColors=true;
}

export function makeHorse(design=horseDesigns[0], options={}) {
  lowDetail=!!options.lite;
  const d=typeof design==='string' ? horseDesigns.find(v=>v.id===design) || horseDesigns[0] : design;
  const root=new T.Group();
  root.name='horse-'+d.id;
  const body=group(root,'body');
  sweep(body,d.coat,[
    [-.89,1.13,0,.015,.015],[-.78,1.14,0,.25,.24],
    [-.54,1.14,0,.37,.33],[-.18,1.13,0,.34,.31],
    [.18,1.14,0,.36,.32],[.48,1.18,0,.39,.31],
    [.69,1.35,0,.29,.24],[.81,1.62,0,.21,.18],
    [.90,1.81,0,.13,.15],[.93,1.86,0,.025,.04]
  ]);
  const head=group(body,'poll',.87,1.77,0);
  const face=sweep(head,d.coat,[
    [-.12,.02,0,.035,.06],[0,.05,0,.20,.17],
    [.16,.01,0,.19,.16],[.30,-.11,0,.14,.135],
    [.43,-.18,0,.12,.14],[.49,-.18,0,.06,.10]
  ],true);
  paintFace(face,d);
  egg(head,d.dark,.41,-.18,0,.13,.115,.145);
  for(const side of [-1,1]) {
    egg(head,0x231b19,.13,.065,side*.149,.065,.055,.033);
    egg(head,0xe5d9b9,.15,.083,side*.176,.014,.013,.009);
    egg(head,0x33241f,.48,-.15,side*.122,.038,.025,.018);
    const ear=group(head,'ear-'+side,-.045,.17,side*.10);
    ear.rotation.z=-.20;
    ear.rotation.x=side*.18;
    sweep(ear,d.coat,[[0,0,0,.052,.048],[0,.11,0,.065,.044],
      [.025,.22,0,.032,.027],[.04,.26,0,.003,.003]]);
    egg(ear,d.dark,.029,.12,side*.022,.023,.078,.018);
  }
  // Individual locks follow the crest of the neck.
  for(let i=0;i<9;i++) {
    const u=i/8, x=.39+u*.45, y=1.53+u*.37;
    sweep(body,d.mane,[[x,y,0,.052,.050],[x-.035,y-.015,.095,.068,.048],
      [x-.075,y-.13,.16,.054,.035],[x-.10,y-.23,.18,.004,.004]]);
  }
  const tail=group(body,'tail',-.79,1.24,0);
  sweep(tail,d.mane,[[0,0,0,.065,.065],[-.15,-.10,0,.085,.075],
    [-.23,-.32,0,.13,.095],[-.25,-.58,.02,.14,.10],
    [-.36,-.78,.035,.075,.065],[-.42,-.88,.04,.004,.004]]);
  for(const side of [-1,1]) {
    sweep(tail,new T.Color(d.mane).multiplyScalar(.82).getHex(),[[-.16,-.20,side*.045,.025,.025],
      [-.27,-.43,side*.085,.033,.022],[-.30,-.64,side*.08,.032,.021],
      [-.40,-.82,side*.055,.002,.002]]);
  }

  // Saddle blanket, leather seat and girth remain attached to the torso.
  const leather=0x5a3524, trim=0xc29b56;
  egg(body,d.blanket,-.08,1.34,0,.46,.17,.36);
  for(const side of [-1,1]) {
    const flap=egg(body,d.blanket,-.10,1.22,side*.285,.37,.22,.055);
    flap.rotation.z=.06;
    cord(body,trim,[[-.42,1.25,side*.319],[-.29,1.06,side*.33],
      [.12,1.07,side*.32],[.25,1.25,side*.31]],.012);
    cord(body,leather,[[.15,1.44,side*.18],[.16,1.22,side*.345],
      [.15,.87,side*.20],[.15,.80,0]],.033);
  }
  egg(body,leather,-.07,1.48,0,.34,.095,.24);
  egg(body,leather,-.34,1.52,0,.075,.13,.23);
  egg(body,leather,.21,1.51,0,.065,.10,.20);

  const limbs=[];
  for(const front of [true,false]) for(const side of [1,-1]) {
    const name=(front?'fore':'hind')+(side>0?'L':'R');
    const hip=group(body,name+'-root',(front?.48:-.56)+side*.085,1.13,side*.205);
    // Joint centers are explicit so every segment can be posed independently.
    const kneePos=front?[-.075,-.40,0]:[.16,-.36,0];
    const upperEnd=kneePos;
    egg(hip,d.coat,0,-.075,0,front?.145:.23,front?.25:.28,front?.13:.17);
    sweep(hip,d.coat,[[0,0,0,front?.13:.20,front?.12:.16],
      [upperEnd[0]*.5,upperEnd[1]*.55,0,front?.11:.16,front?.10:.13],
      [...upperEnd,front?.083:.11,front?.078:.095]]);
    const middle=group(hip,name+(front?'-elbow':'-stifle'),...kneePos);
    egg(middle,d.coat,0,0,0,front?.084:.11,front?.09:.11,front?.078:.095);
    const hockPos=front?[.055,-.31,0]:[-.22,-.34,0];
    sweep(middle,d.coat,[[0,0,0,front?.08:.11,front?.075:.09],
      [hockPos[0]*.5,-.20,0,front?.067:.09,front?.062:.08],
      [...hockPos,.065,.060]]);
    const lower=group(middle,name+(front?'-carpus':'-hock'),...hockPos);
    egg(lower,d.coat,0,0,0,.068,.073,.062);
    const sock=d.marking==='calcetines'?0xd1c0a7:d.coat;
    sweep(lower,sock,[[0,0,0,.057,.053],[.006,-.12,0,.050,.046],
      [.025,-.24,0,.057,.051]]);
    const ankle=group(lower,name+'-fetlock',.025,-.24,0);
    egg(ankle,sock,0,0,0,.068,.063,.057);
    sweep(ankle,sock,[[0,0,0,.052,.049],[.03,-.064,0,.048,.045],
      [.045,-.098,0,.046,.044]]);
    const hoof=group(ankle,name+'-hoof',.045,-.08,0);
    const hoofMesh=add(hoof,new T.CylinderGeometry(.062,.095,.115,12),d.hoof,.018,-.047,0);
    hoofMesh.scale.z=.82;
    hoofMesh.rotation.z=.12;
    limbs.push({front,side,hip,middle,lower,ankle,hoof});
  }
  root.userData.horseDesign=d.id;
  if(lowDetail) mergeRigidParts(root);
  lowDetail=false;
  return {root,body,head,tail,limbs};
}

// Absolute angles make the pose independent of frame rate and previous poses.
export function poseHorse(horse,phase=0,energy=1) {
  for(const leg of horse.limbs) {
    const offset=leg.front ? (leg.side>0?0:Math.PI*.55)
      : (leg.side>0?Math.PI*1.25:Math.PI*1.65);
    const t=phase+offset;
    const lift=Math.max(0,Math.cos(t));
    leg.hip.rotation.z=Math.sin(t)*.68*energy;
    leg.middle.rotation.z=(leg.front?-1:1)*lift*.43*energy;
    leg.lower.rotation.z=(leg.front?1:-1)*lift*.50*energy;
    leg.ankle.rotation.z=lift*.20*energy;
  }
  horse.head.rotation.z=Math.sin(phase-.5)*.055*energy;
  horse.tail.rotation.z=Math.sin(phase)*.13*energy;
  horse.tail.rotation.x=Math.cos(phase)*.10*energy;
}

// Rebind a cloned hierarchy so each racer can animate independently.
export function bindHorse(root) {
  const limbs=[];
  for(const front of [true,false]) for(const side of [1,-1]) {
    const n=(front?'fore':'hind')+(side>0?'L':'R');
    limbs.push({
      front,side,hip:root.getObjectByName(n+'-root'),
      middle:root.getObjectByName(n+(front?'-elbow':'-stifle')),
      lower:root.getObjectByName(n+(front?'-carpus':'-hock')),
      ankle:root.getObjectByName(n+'-fetlock'),
      hoof:root.getObjectByName(n+'-hoof')
    });
  }
  return {root,body:root.getObjectByName('body'),head:root.getObjectByName('poll'),
    tail:root.getObjectByName('tail'),limbs};
}
export function horseAnimator(horse) {
  let phase=0;
  return {
    update(dt,energy=1) {
      phase+=dt*9;
      poseHorse(horse,phase,energy);
      return phase;
    }
  };
}

export function addJointGuides(horse) {
  const guides=group(horse.root,'joint-guides');
  const links=[];
  horse.root.updateMatrixWorld(true);
  const point=(node,offset=[0,0,0])=>{
    const p=node.localToWorld(new T.Vector3(...offset));
    return guides.worldToLocal(p);
  };
  function line(a,b) {
    const start=point(a), end=point(b), delta=end.clone().sub(start);
    const m=add(guides,new T.CylinderGeometry(.012,.012,delta.length(),8),0x48b9ba);
    m.position.copy(start).addScaledVector(delta,.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
  }
  for(const leg of horse.limbs) {
    const nodes=[leg.hip,leg.middle,leg.lower,leg.ankle,leg.hoof];
    for(const node of nodes) {
      const p=point(node);
      egg(guides,0xf3bd62,p.x,p.y,p.z,.034,.034,.034);
    }
    for(let i=1;i<nodes.length;i++) line(nodes[i-1],nodes[i]);
  }
  const p=point(horse.head);
  egg(guides,0xf3bd62,p.x,p.y,p.z,.034,.034,.034);
  const t=point(horse.tail);
  egg(guides,0xf3bd62,t.x,t.y,t.z,.034,.034,.034);
  guides.traverse(o=>{
    if(!o.isMesh) return;
    o.material=o.material.clone();
    o.material.depthTest=false;
    o.material.depthWrite=false;
    o.renderOrder=10;
  });
  guides.visible=false;
  return guides;
}
