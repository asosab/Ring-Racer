import * as T from 'three';
import {horseDesigns, makeHorse, horseAnimator} from './horse-models.js';
import {makeMountedRider} from './mounted-rider.js';

const $=id=>document.getElementById(id);
const renderer=new T.WebGLRenderer({canvas:$('demo'),antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene();
scene.background=new T.Color(0xe9d5b0);
scene.fog=new T.Fog(0xe9d5b0,32,85);
const camera=new T.PerspectiveCamera(49,1,.1,130);
scene.add(new T.HemisphereLight(0xffefd8,0xc0b5a3,2.3));
const sun=new T.DirectionalLight(0xffe4b8,2.8);
sun.position.set(-4,12,6);
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-18,right:18,top:14,bottom:-14,near:1,far:55});
sun.shadow.bias=-.0005;
scene.add(sun,sun.target);
const boxes=new Map();
function box(color,x,y,z,a,b,c) {
  if (!boxes.has(color)) boxes.set(color,[]);
  const transform=new T.Matrix4().makeScale(a,b,c).setPosition(x,y,z);
  boxes.get(color).push(transform);
}
box(0xa97d55,0,-.13,0,130,.25,13);
box(0xc3aa89,0,-.04,-7,130,.3,2);
box(0xc3aa89,0,-.04,7,130,.3,2);
for (let x=-64;x<65;x+=7) {
  for (const side of [-1,1]) {
    const z=side*10, color=[0xd1ab7e,0xc38d70,0xd7c299,0xc9a887][Math.abs(Math.round(x))%4];
    box(color,x,2.7,z,6.85,5.4,4);
    box(0x78503b,x,5.35,z,7,.23,4.3);
    for (const dx of [-2.15,0,2.15]) {
      box(0x5b4535,x+dx,1.35,side*7.97,1.15,2.5,.1);
      box(0x806342,x+dx,3.95,side*7.94,1.08,1.45,.14);
      box(0xe5c18d,x+dx,3.2,side*7.83,1.35,.14,.28);
    }
  }
}
for (let x=-60;x<61;x+=3) {
  for (const z of [-6.05,6.05]) box(0x95734f,x,.005,z,1.1,.012,.08);
}
// The rings remain ahead of the riders as the camera follows them.
for (const z of [-2.4,-.8,.8,2.4]) {
  const ring=new T.Mesh(new T.TorusGeometry(.24,.045,10,28),
    new T.MeshStandardMaterial({color:0xeab64e,metalness:.35,roughness:.35}));
  ring.rotation.y=Math.PI/2; ring.position.set(26,2.42,z+.28); scene.add(ring);
}
box(0x63432c,26,2.2,-5.5,.16,4.4,.16);
box(0x63432c,26,2.2,5.5,.16,4.4,.16);
box(0x63432c,26,4.35,0,.16,.16,11);
for (const [color,transforms] of boxes) {
  const batch=new T.InstancedMesh(new T.BoxGeometry(1,1,1),
    new T.MeshStandardMaterial({color,roughness:.9}),transforms.length);
  transforms.forEach((matrix,i)=>batch.setMatrixAt(i,matrix));
  batch.receiveShadow=true; scene.add(batch);
}
const looks=[
  {sex:'hombre',color:'verde'}, {sex:'mujer',color:'rojo'},
  {sex:'hombre',color:'azul'}, {sex:'mujer',color:'ocre'}
];
const racers=horseDesigns.map((design,i)=>{
  const horse=makeHorse(design), root=new T.Group();
  root.add(horse.root); scene.add(root);
  const rider=makeMountedRider(horse.body,looks[i]);
  return {root,rider,animator:horseAnimator(horse),lane:[-2.4,-.8,.8,2.4][i],offset:[0,-1.5,-3,-4.5][i]};
});
let playing=true, view='rear', distance=0, last=0, cycle=0;
function resize() {
  const {clientWidth:w,clientHeight:h}=$('stage');
  renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe($('stage')); resize();
function restart() { distance=0; cycle=0; $('fade').style.opacity=0; }
$('restart').onclick=restart;
$('pause').onclick=()=>{
  playing=!playing; $('pause').textContent=playing?'Pausar':'Reproducir';
};
for (const button of document.querySelectorAll('[data-view]')) {
  button.onclick=()=>{
    view=button.dataset.view;
    document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    $('caption').textContent=view==='rear'?'Vista trasera':'Vista lateral';
  };
}
function frame(now) {
  const dt=last?Math.min((now-last)/1000,.05):0; last=now;
  if (playing) cycle+=dt*Number($('speed').value);
  distance=Math.min(cycle*5.8,53);
  if (cycle>10.2) { restart(); cycle=.001; }
  const x=-24+distance;
  racers.forEach((r,i)=>{
    r.root.position.set(x+r.offset,0,r.lane);
    const phase=r.animator.update(playing?dt*Number($('speed').value):0,1);
    r.root.position.y=Math.abs(Math.sin(phase))*.035;
    r.root.rotation.z=Math.sin(phase-.6)*.035;
    r.rider.animate(phase,1);
  });
  const focus=x-2.25;
  if (view==='rear') {
    camera.position.set(focus-10,4.0,1.0);
    camera.lookAt(focus+2,1.75,0);
  } else {
    camera.position.set(focus-4.5,3.4,10.5);
    camera.lookAt(focus,1.65,0);
  }
  sun.position.set(focus-4,12,6); sun.target.position.set(focus,0,0);
  const fade=cycle<.35?1-cycle/.35:cycle>9.8?Math.min(1,(cycle-9.8)/.4):0;
  $('fade').style.opacity=String(fade);
  renderer.render(scene,camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
