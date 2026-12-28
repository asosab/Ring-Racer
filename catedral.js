import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {MeshoptDecoder} from './vendor/meshopt_decoder.module.js';

// Coordenadas locales del centro, proyectadas desde la vía OSM 302935722.
export const CATEDRAL={id:'catedral-san-lorenzo',name:'Catedral San Lorenzo',x:-142,z:121.2,
  yaw:-Math.PI/2+.06,width:52,depth:100};
const scale=95.238;
export function catedralWorld(a,b) {
  const c=Math.cos(CATEDRAL.yaw),s=Math.sin(CATEDRAL.yaw);
  return [CATEDRAL.x+c*a+s*b,CATEDRAL.z-s*a+c*b];
}
export function catedralLocal(x,z) {
  const c=Math.cos(CATEDRAL.yaw),s=Math.sin(CATEDRAL.yaw),dx=x-CATEDRAL.x,dz=z-CATEDRAL.z;
  return [c*dx-s*dz,s*dx+c*dz];
}
export const CATEDRAL_ENTRADA=catedralWorld(-57,0);
export function zonaCatedral(x,z) {
  const [a,b]=catedralLocal(x,z);
  return a>=-80 && a<=49 && Math.abs(b)<27;
}
export function cercaDeEntrada(x,z) {
  return Math.hypot(x-CATEDRAL_ENTRADA[0],z-CATEDRAL_ENTRADA[1])<10;
}
export function pasoCatedral(x,z,allowed) {
  const [a,b]=catedralLocal(x,z);
  if(a>=-47.5 && a<=47.5 && Math.abs(b)<23.5) return false;
  return (a>=-74 && a< -47.5 && Math.abs(b)<21) || allowed(x,z);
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
  let exteriorPromise=null,interiorPromise=null,inside=false,interiorScene=null;
  let x=2,z=0,yaw=0,pitch=0,pointer=null,lastX=0,lastY=0;
  function cargarExterior() {
    if(!exteriorPromise) exteriorPromise=loader.loadAsync('./assets/catedral-exterior.glb').then(g=>{
      const model=g.scene;model.scale.set(scale,scale,scale*.88);
      model.position.y=.242*scale;exterior.add(model);fallback.visible=false;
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


