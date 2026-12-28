import {recortarBajoCampanarios} from './catedral-recorte.js';
import {ajustarRemateTripo,ajustarRemateCentralTripo} from './catedral-campanario.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {MeshoptDecoder} from './vendor/meshopt_decoder.module.js';

// Coordenadas locales del centro, proyectadas desde la vía OSM 302935722.
export const CATEDRAL={id:'catedral-san-lorenzo',name:'Catedral San Lorenzo',x:-142,z:121.2,
  yaw:-Math.PI/2+.06,width:52,depth:100};
const scale=95.238;
// Contornos de las bases de los campanarios, medidos en la maqueta nivelada.
export const BASES_CAMPANARIOS=[
  [[-39.94,-18.16],[-39.87,-10.09],[-31.46,-10.03],[-32.58,-18.29]],
  [[-40.15,17.9],[-39.82,10.07],[-31.96,10.02],[-32.57,17.97]]
];
export const ALTURA_BASE_CAMPANARIO=5.65;
// La nivelación de la base inclinó la vertical de la captura hacia la plaza.
export const PENDIENTE_VERTICAL_CATEDRAL=.0645;
export function enderezarCatedral(T) {
  const group=new T.Group(),k=PENDIENTE_VERTICAL_CATEDRAL;
  group.matrixAutoUpdate=false;
  group.matrix.set(1,k,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1);
  return group;
}

export function catedralWorld(a,b) {
  const c=Math.cos(CATEDRAL.yaw),s=Math.sin(CATEDRAL.yaw);
  return [CATEDRAL.x+c*a+s*b,CATEDRAL.z-s*a+c*b];
}
export function catedralLocal(x,z) {
  const c=Math.cos(CATEDRAL.yaw),s=Math.sin(CATEDRAL.yaw),dx=x-CATEDRAL.x,dz=z-CATEDRAL.z;
  return [c*dx-s*dz,s*dx+c*dz];
}
export const CATEDRAL_ENTRADA=catedralWorld(-40.5,0);
export const CATEDRAL_LLEGADA=catedralWorld(-53,0);
export function cercaDeCatedral(x,z) {
  return Math.hypot(x-CATEDRAL_ENTRADA[0],z-CATEDRAL_ENTRADA[1])<32;
}
// La escalera y la plataforma comparten estas cotas con el personaje.
export function alturaCatedral(x,z) {
  const [a,b]=catedralLocal(x,z);
  if(a>=-46.75 && a<=46.75 && Math.abs(b)>=19.35 && Math.abs(b)<=24.5) return .12;
  if(a< -50 || a> -38.5 || Math.abs(b)>12) return 0;
  return Math.min(5,Math.floor((a+50)/.5)+1)*.144;
}
export function zonaCatedral(x,z) {
  const [a,b]=catedralLocal(x,z);
  return a>=-80 && a<=49 && Math.abs(b)<27;
}
export function cercaDeEntrada(x,z) {
  return Math.hypot(x-CATEDRAL_ENTRADA[0],z-CATEDRAL_ENTRADA[1])<3.5;
}
export function enUmbralCatedral(x,z) {
  const [a,b]=catedralLocal(x,z);
  return a>=-39.05 && a<=-38.5 && Math.abs(b)<1.5;
}
export function pasoCatedral(x,z,allowed) {
  const [a,b]=catedralLocal(x,z);
  if(a>=-46.75 && a<=46.75 && Math.abs(b)>=19.35 && Math.abs(b)<=24.5) return true;
  if(a>=-47.5 && a<=47.5 && Math.abs(b)<23.5)
    return a<=-38.5 && Math.abs(b)<=12;
  return (a>=-82 && a< -47.5 && Math.abs(b)<21) || allowed(x,z);
}

// La nave central y los pasillos laterales se comunican en los extremos.
export function interiorPermitido(x,z) {
  if(x<1 || x>74 || Math.abs(z)>12.5) return false;
  return x<8 || x>62 || Math.abs(z)<1.65 || Math.abs(z)>9;
}
export function moverInterior(x,z,dx,dz) {
  if(interiorPermitido(x+dx,z+dz)) return [x+dx,z+dz];
  if(interiorPermitido(x+dx,z)) return [x+dx,z];
  if(interiorPermitido(x,z+dz)) return [x,z+dz];
  return [x,z];
}

export function crearCatedral(T,world,canvas) {
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const exterior=new T.Group();
  exterior.position.set(CATEDRAL.x,0,CATEDRAL.z);
  exterior.rotation.y=CATEDRAL.yaw;world.add(exterior);
  const fallback=new T.Group();exterior.add(fallback);
  const brick=new T.MeshLambertMaterial({color:0xa95838});
  const stone=new T.MeshLambertMaterial({color:0xd6a578});
  const dark=new T.MeshLambertMaterial({color:0x50362a});
  function box(mat,x,y,z,a,b,c) {
    const m=new T.Mesh(new T.BoxGeometry(a,b,c),mat);
    m.position.set(x,y,z);fallback.add(m);
  }
  box(brick,3,10,0,70,20,28);
  box(stone,3,19.8,0,71,.7,29);
  for(const z of [-11,11]) {
    box(brick,-31,16,z,9,32,8);
    box(stone,-31,32,z,10,1,9);
    box(brick,-31,36,z,6,8,6);
  }
  box(dark,-32.1,3,0,.25,6,4);
  const atrio=new T.Group();exterior.add(atrio);
  const paving=new T.MeshLambertMaterial({color:0x343b41});
  const nosing=new T.MeshLambertMaterial({color:0x51565a});
  // Ladrillo y juntas a escala de la fachada fotografiada.
  const pixels=new Uint8Array(256*256*4);
  for(let y=0;y<256;y++) for(let x=0;x<256;x++) {
    const row=Math.floor(y/16),u=(x+(row%2)*32)%64,v=y%16;
    const joint=u<2 || v<2;
    const noise=Math.sin((Math.floor((x+(row%2)*32)/64)+row*13)*41.7)*5;
    const rgb=joint?[151,124,101]:[173+noise,112+noise,82+noise];
    const i=(y*256+x)*4;pixels.set([...rgb,255],i);
  }
  const brickMap=new T.DataTexture(pixels,256,256,T.RGBAFormat);
  brickMap.colorSpace=T.SRGBColorSpace;brickMap.wrapS=brickMap.wrapT=T.RepeatWrapping;
  brickMap.repeat.set(8,7);brickMap.magFilter=T.LinearFilter;
  brickMap.minFilter=T.LinearMipMapLinearFilter;brickMap.generateMipmaps=true;brickMap.needsUpdate=true;
  const brickFront=new T.MeshLambertMaterial({map:brickMap});
  const trim=new T.MeshLambertMaterial({color:0xc28a69});
  const shadow=new T.MeshLambertMaterial({color:0x392b24});
  const door=new T.MeshLambertMaterial({color:0x493024});
  function block(parent,mat,x,y,z,w,h,d) {
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
    m.position.set(x,y,z);parent.add(m);return m;
  }
  // Zócalo continuo, a ras de la calle.
  block(exterior,stone,0,-.13,0,93.5,.34,40.8);
  // Aceras laterales a nivel de calle, con bordillo y juntas de losas.
  const sidewalkPixels=new Uint8Array(128*128*4);
  for(let y=0;y<128;y++) for(let x=0;x<128;x++) {
    const row=Math.floor(y/32),u=(x+(row%2)*32)%64,v=y%32;
    const joint=u<2 || v<2;
    const n=Math.sin((Math.floor((x+(row%2)*32)/64)+row*7)*19.3)*3;
    const rgb=joint?[125,117,103]:[170+n,156+n,134+n];
    sidewalkPixels.set([...rgb,255],(y*128+x)*4);
  }
  const sidewalkMap=new T.DataTexture(sidewalkPixels,128,128,T.RGBAFormat);
  sidewalkMap.colorSpace=T.SRGBColorSpace;
  sidewalkMap.wrapS=sidewalkMap.wrapT=T.RepeatWrapping;
  sidewalkMap.repeat.set(23.375,1.025);
  sidewalkMap.magFilter=T.LinearFilter;sidewalkMap.minFilter=T.LinearMipMapLinearFilter;
  sidewalkMap.generateMipmaps=true;sidewalkMap.needsUpdate=true;
  const sidewalkMat=new T.MeshLambertMaterial({map:sidewalkMap});
  for(const side of [-1,1]) {
    block(exterior,stone,0,-.05,side*21,93.5,.24,7);
    const tiles=new T.Mesh(new T.PlaneGeometry(93.5,7),sidewalkMat);
    tiles.rotation.x=-Math.PI/2;tiles.position.set(0,.12,side*21);exterior.add(tiles);
    block(exterior,stone,0,.015,side*24.35,93.5,.21,.30);
    block(exterior,stone,0,.015,side*17.55,93.5,.21,.16);
  }
  for(let i=0;i<5;i++) {
    const x=-50+(i+.5)*.5,h=(i+1)*.144;
    block(atrio,paving,x,h/2,0,.5,h,24);
    block(atrio,nosing,x-.22,h-.018,0,.06,.036,24);
  }
  block(atrio,paving,(-47.5-38.5)/2,.36,0,9,.72,24);
  // Juntas del pavimento oscuro de las fotografías.
  for(let z=-11;z<=11;z+=2) block(atrio,nosing,-43,.724,z,8.9,.008,.018);
  for(let x=-47;x< -38.5;x+=2) block(atrio,nosing,x,.724,0,.018,.008,24);
  // Frente de ladrillo entre las torres, con tres puertas de arco.
  const front=new T.Shape();
  front.moveTo(-11,.7);front.lineTo(11,.7);front.lineTo(11,15.9);
  front.lineTo(-11,15.9);front.closePath();
  for(const z of [-7,0,7]) {
    const width=z===0?3.3:2.3,height=z===0?5.7:4.7,r=width/2;
    const opening=new T.Path();opening.moveTo(z-r,.73);
    opening.lineTo(z-r,.73+height-r);
    opening.absarc(z,.73+height-r,r,Math.PI,0,true);
    opening.lineTo(z+r,.73);opening.closePath();front.holes.push(opening);
  }
  const wallMap=brickMap.clone();wallMap.repeat.set(1/2.2,1/2.24);wallMap.needsUpdate=true;
  // Los campanarios de la maqueta terminan por encima de la calle.
  // Sus bases de mampostería llegan al suelo y se solapan con la piedra original.
  const stonePixels=pixels.slice();
  for(let i=0;i<stonePixels.length;i+=4) {
    stonePixels[i]=Math.max(0,stonePixels[i]-2);
    stonePixels[i+1]=Math.min(255,stonePixels[i+1]+24);
    stonePixels[i+2]=Math.min(255,stonePixels[i+2]+25);
  }
  const towerMap=new T.DataTexture(stonePixels,256,256,T.RGBAFormat);
  towerMap.colorSpace=T.SRGBColorSpace;towerMap.wrapS=towerMap.wrapT=T.RepeatWrapping;
  towerMap.repeat.copy(wallMap.repeat);towerMap.magFilter=T.LinearFilter;
  towerMap.minFilter=T.LinearMipMapLinearFilter;towerMap.generateMipmaps=true;towerMap.needsUpdate=true;
  const baseBrick=new T.MeshLambertMaterial({map:towerMap});
  const bases=new T.Group();bases.name='bases-campanarios';exterior.add(bases);
  function baseMamposteria(outline,material,bottom,height,name='moldura') {
    const shape=new T.Shape();
    outline.forEach(([x,z],i)=>shape[i?'lineTo':'moveTo'](x,-z));
    shape.closePath();
    const mesh=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false}),material);
    mesh.rotation.x=-Math.PI/2;mesh.position.y=bottom;mesh.name=name;bases.add(mesh);
  }
  for(const [i,outline] of BASES_CAMPANARIOS.entries()) {
    const cx=outline.reduce((n,p)=>n+p[0],0)/outline.length;
    const cz=outline.reduce((n,p)=>n+p[1],0)/outline.length;
    const rim=outline.map(([x,z])=>[cx+(x-cx)*1.018,cz+(z-cz)*1.018]);
    baseMamposteria(outline,baseBrick,-.16,ALTURA_BASE_CAMPANARIO-.06,'base-campanario-'+i);
    baseMamposteria(rim,stone,-.18,.52);
    baseMamposteria(rim,stone,5.42,.23);
  }
  // El zócalo lateral sostiene los muros donde la captura termina en pendiente.
  const sideMap=towerMap.clone();sideMap.repeat.set(35,1.9);sideMap.needsUpdate=true;
  const sideStone=new T.MeshLambertMaterial({map:sideMap});
  const sideTrim=new T.MeshLambertMaterial({color:0xb58c72});
  for(const side of [-1,1]) {
    block(exterior,sideStone,5.8,1.95,side*18.15,76.8,4.2,2.1);
    block(exterior,sideTrim,5.8,4.08,side*18.15,77,.25,2.2);
    block(exterior,sideTrim,5.8,.20,side*18.15,77,.40,2.2);
    for(let a=-30;a<=43;a+=5.2) {
      block(exterior,sideStone,a,2.05,side*19.19,.48,3.85,.22);
      block(exterior,sideTrim,a,3.94,side*19.22,.64,.20,.27);
    }
  }

  const wall=new T.Mesh(new T.ExtrudeGeometry(front,{depth:2.4,bevelEnabled:false}),
    new T.MeshLambertMaterial({map:wallMap}));
  wall.rotation.y=-Math.PI/2;wall.position.x=-36.2;atrio.add(wall);

  block(atrio,trim,-38.65,8.4,0,.38,.35,22.5);
  block(atrio,trim,-38.65,15.9,0,.42,.5,22.8);
  function arch(z,width,height) {
    const r=width/2,base=.73,shoulder=base+height-r;
    // Las hojas quedan abiertas hacia el interior, junto a las jambas.
    for(const side of [-1,1]) {
      block(atrio,door,-38.4+width/4,base+(height-r)/2,z+side*(r-.09),
        width/2,height-r,.13);
      block(atrio,shadow,-36.1,base+height/2,z+side*(r+.08),4.3,height,.16);
    }
    block(atrio,paving,-36.1,.69,z,4.3,.06,width);
    block(atrio,shadow,-36.1,base+height,z,4.3,.2,width);
    block(atrio,shadow,-33.95,base+height/2,z,.2,height,width);
    const ring=new T.Mesh(new T.TorusGeometry(r+.16,.17,6,32,Math.PI),trim);
    ring.rotation.y=-Math.PI/2;ring.position.set(-38.75,shoulder,z);atrio.add(ring);
    for(const side of [-1,1]) block(atrio,trim,-38.74,(base+shoulder)/2,z+side*(r+.16),
      .32,shoulder-base,.32);
  }
  for(const z of [-7,0,7]) arch(z,z===0?3.3:2.3,z===0?5.7:4.7);
  // Medallones y molduras de los paños entre las puertas.
  for(const z of [-4.9,4.9]) {
    for(const r of [.52,.76,1.02]) {
      const ring=new T.Mesh(new T.TorusGeometry(r,.075,5,24),trim);
      ring.rotation.y=-Math.PI/2;ring.position.set(-38.68,4,z);atrio.add(ring);
    }
  }
  for(const y of [8.05,8.65,15.45]) block(atrio,trim,-38.75,y,0,.38,.14,22.5);
  for(const z of [-9.8,-4.1,4.1,9.8]) {
    block(atrio,trim,-38.65,11.7,z,.30,5.5,.27);
    block(atrio,trim,-38.75,14.4,z,.48,.32,.65);
  }
  block(atrio,trim,-38.67,10.5,0,.3,.28,3.1);
  for(const z of [-1.18,1.18]) block(atrio,trim,-38.67,12.5,z,.3,3.4,.2);

  for(const z of [-10,-4.2,4.2,10]) {
    const col=new T.Mesh(new T.CylinderGeometry(.32,.4,7.1,12),trim);
    col.position.set(-38.85,4.35,z);atrio.add(col);
    block(atrio,trim,-38.85,1,z,1,.55,1);
    block(atrio,trim,-38.85,7.8,z,.95,.42,.95);
  }
  const ped=new T.Shape();ped.moveTo(-11,0);ped.lineTo(11,0);ped.lineTo(0,4.2);ped.closePath();
  const gable=new T.Mesh(new T.ShapeGeometry(ped),brickFront);
  gable.rotation.y=-Math.PI/2;gable.position.set(-38.63,16.1,0);atrio.add(gable);
  block(atrio,shadow,-38.65,12.3,0,.12,2.2,1.8);
  let exteriorPromise=null,interiorPromise=null,inside=false,interiorScene=null;
  let x=2,z=0,yaw=0,pitch=0,pointer=null,lastX=0,lastY=0;
  function cargarExterior() {
    if(!exteriorPromise) exteriorPromise=Promise.all([
      loader.loadAsync('./assets/catedral-exterior.glb'),
      loader.loadAsync('./assets/catedral-remate-tripo.glb').catch(()=>null),
      loader.loadAsync('./assets/catedral-remate-central-tripo.glb').catch(()=>null)
    ]).then(([g,tripo,central])=>{
      const remate=tripo && ajustarRemateTripo(T,tripo.scene);
      const remateCentral=central && ajustarRemateCentralTripo(T,central.scene);
      const model=g.scene;model.scale.set(scale,scale,scale*.88);
      model.position.y=.242*scale;
      // La maqueta está inclinada unos 3,7 grados sobre su eje longitudinal.
      // Se nivela antes de apoyarla sobre la cota de la calle.
      const level=new T.Group();level.rotation.z=Math.atan(.0645);level.position.y=.25;
      level.add(model);level.updateMatrixWorld(true);
      // El volumen central de la maqueta ocupa el atrio. Se retira para abrir el acceso.
      const towers=new T.Group();towers.name='campanario-derecho-reflejado';
      const reflection=new T.Matrix4().makeScale(1,1,-1);
      level.traverse(o=>{
        if(!o.isMesh) return;
        const towerGeometry=recortarBajoCampanarios(T,o.geometry,o.matrixWorld,true,remate?42.35:55);
        if(towerGeometry.index.count) {
          const tower=new T.Mesh(towerGeometry,o.material);
          tower.matrixAutoUpdate=false;
          tower.matrix.copy(reflection).multiply(o.matrixWorld);
          towers.add(tower);
        }
        o.geometry=recortarBajoCampanarios(T,o.geometry,o.matrixWorld,false,55,!!remateCentral);
      });
      const upright=enderezarCatedral(T);
      exterior.add(upright);upright.add(level,towers);
      if(remateCentral) {exterior.add(remateCentral);gable.visible=false;}
      if(remate) {
        upright.add(remate);
        const collar=new T.Mesh(new T.CylinderGeometry(1,1,.22,24),sideTrim);
        collar.scale.set(1.25,1,1.12);collar.position.set(-38.22,42.25,14.755);upright.add(collar);
      }
      fallback.visible=false;
    }).catch(()=>{exteriorPromise=null;});
    return exteriorPromise;
  }
  async function cargarInterior() {
    if(!interiorPromise) interiorPromise=loader.loadAsync('./assets/catedral-interior.glb').then(g=>{
      const scene=new T.Scene();scene.background=new T.Color(0xd6c2a0);
      // El modelo original omite metalness en varios materiales. La nave usa luz directa y ambiental.
      g.scene.traverse(o=>{if(o.isMesh) for(const m of (Array.isArray(o.material)?o.material:[o.material])) {if('metalness' in m) m.metalness=0;}});
      scene.add(g.scene);
      scene.add(new T.HemisphereLight(0xffefcf,0xa99982,2.2));
      const light=new T.DirectionalLight(0xffe1ad,2.1);light.position.set(15,35,10);scene.add(light);
      interiorScene=scene;return scene;
    }).catch(e=>{interiorPromise=null;throw e;});
    return interiorPromise;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!inside || pointer!==null) return;
    pointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!inside || pointer!==e.pointerId) return;
    yaw+=(e.clientX-lastX)*.006;pitch=Math.max(-1.2,Math.min(1.2,pitch-(e.clientY-lastY)*.006));
    lastX=e.clientX;lastY=e.clientY;
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])
    canvas.addEventListener(event,e=>{if(pointer===e.pointerId) pointer=null;});
  async function entrar() {
    await cargarInterior();x=2;z=0;yaw=0;pitch=0;inside=true;
  }
  function salir() {inside=false;pointer=null;}
  function actualizar(camera,dt,keys) {
    const forward=Number(keys.has('forward'))-Number(keys.has('back'));
    const side=Number(keys.has('right'))-Number(keys.has('left'));
    const length=Math.max(1,Math.hypot(forward,side)),step=2.8*dt/length;
    [x,z]=moverInterior(x,z,(Math.cos(yaw)*forward-Math.sin(yaw)*side)*step,
      (Math.sin(yaw)*forward+Math.cos(yaw)*side)*step);
    camera.position.set(x,1.65,z);
    camera.lookAt(x+Math.cos(yaw)*Math.cos(pitch),1.65+Math.sin(pitch),z+Math.sin(yaw)*Math.cos(pitch));
  }
  return {cargarExterior,entrar,salir,actualizar,get inside(){return inside;},get scene(){return interiorScene;}};
}
