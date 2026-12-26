import * as T from 'three';
import { horseDesigns, makeHorse, poseHorse, addJointGuides } from './horse-models.js';

const $=id=>document.getElementById(id);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(900,700,false);
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene();
scene.background=new T.Color(0xe9e2d2);
scene.add(new T.HemisphereLight(0xffefd6,0xc5c6c4,2.0));
const key=new T.DirectionalLight(0xffe4be,2.7);
key.position.set(3,6,4);
key.castShadow=true;
key.shadow.mapSize.set(2048,2048);
Object.assign(key.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:.5,far:20});
key.shadow.bias=-.0005;
scene.add(key);
const rim=new T.DirectionalLight(0xfff4df,1.2);
rim.position.set(-4,3,-3);
scene.add(rim);
const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.ShadowMaterial({opacity:.21}));
floor.rotation.x=-Math.PI/2;
floor.receiveShadow=true;
scene.add(floor);
const cameras=[
  ['front',[7,1.08,0]],
  ['side',[0,1.08,7]],
  ['angle',[5,3.2,6]]
].map(([id,position])=>{
  const cam=new T.OrthographicCamera(-1.68,1.68,1.307,-1.307,.1,100);
  cam.position.set(...position);
  cam.lookAt(0,1.02,0);
  return {id,cam};
});
let selected=0, horse, guides;
function select(index) {
  selected=index;
  if(horse) scene.remove(horse.root);
  horse=makeHorse(horseDesigns[index]);
  guides=addJointGuides(horse);
  scene.add(horse.root);
  for(const [i,button] of [...$('designs').children].entries())
    button.setAttribute('aria-pressed',String(i===index));
  $('details').textContent=[
    'Castaño · Crin oscura y estrella clara en la frente. Mantilla verde.',
    'Bayo · Crin clara y lista en la frente. Mantilla azul.',
    'Morcillo · Crin oscura y marcas claras en las patas. Mantilla roja.'
  ][index];
  draw();
}
function renderView({cam}) {
  renderer.render(scene,cam);
}
function draw() {
  const joints=$('joints').checked;
  guides.visible=joints;
  $('guide-note').hidden=!joints;
  const motion=$('motion').checked && !joints;
  poseHorse(horse,motion?performance.now()*.006:0,motion?1:0);
  for(const view of cameras) {
    renderView(view);
    $(view.id).getContext('2d').drawImage(renderer.domElement,0,0);
  }
}
for(const [i,d] of horseDesigns.entries()) {
  const button=document.createElement('button');
  const swatch=document.createElement('span');
  swatch.className='swatch';
  swatch.style.background='#'+d.coat.toString(16).padStart(6,'0');
  button.append(swatch,document.createTextNode(d.name));
  button.onclick=()=>select(i);
  $('designs').append(button);
}
function sheet(withGuides=false) {
  const canvas=document.createElement('canvas');
  canvas.width=2700;
  canvas.height=850;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#e9e2d2';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#29382e';
  ctx.font='bold 34px Georgia';
  ctx.fillText('Ring Racer · '+horseDesigns[selected].name+(withGuides?' · Articulaciones':''),35,53);
  const labels=['01  Frontal','02  Lateral','03  En ángulo'];
  const old=guides.visible;
  guides.visible=withGuides;
  poseHorse(horse,0,0);
  for(const [i,view] of cameras.entries()) {
    renderView(view);
    ctx.drawImage(renderer.domElement,i*900,75);
    ctx.fillStyle='#29382e';
    ctx.font='26px system-ui';
    ctx.fillText(labels[i],i*900+35,820);
  }
  guides.visible=old;
  return canvas;
}
$('download').onclick=()=>{
  const hasGuides=$('joints').checked;
  const canvas=sheet(hasGuides);
  const a=document.createElement('a');
  a.download=horseDesigns[selected].id+(hasGuides?'-articulaciones':'')+'.png';
  a.href=canvas.toDataURL('image/png');
  a.click();
  draw();
};
$('joints').onchange=()=>{if($('joints').checked) $('motion').checked=false;draw();};
$('motion').onchange=()=>{if($('motion').checked) $('joints').checked=false;draw();};
select(0);
function animate() {
  if($('motion').checked) draw();
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

// The local study server accepts only the six named PNG files.
if(new URLSearchParams(location.search).has('export')) {
  for(let i=0;i<horseDesigns.length;i++) {
    select(i);
    for(const guidesOn of [false,true]) {
      const png=await new Promise(resolve=>sheet(guidesOn).toBlob(resolve,'image/png'));
      const name=horseDesigns[i].id+(guidesOn?'-articulaciones':'');
      const response=await fetch('/render/'+name,{method:'POST',body:png});
      if(!response.ok) throw new Error('No se pudo guardar '+name);
    }
  }
  document.title='Láminas guardadas';
}
