import {sortijaSpectator,sortijaFocus} from './spectator-view.js';
import {RaceMotion} from './race-motion.js?v=motion-1';
import {createAltilloFacade} from './altillo-facade.js?v=balcon-3';
import {streetView} from './street-movement.js';
import {createMouseLook} from './mouse-look.js';
import { appearance } from './appearance.js';
import * as T from 'three';
import { clone } from './vendor/utils/SkeletonUtils.js';
import { createCityIntro } from './city-intro.js?v=sentinel-1';
import { createRaceClient } from './race-client.js?v=motion-1';
import { createRaceControls } from './race-controls.js';
import { createPlayerProfile } from './player-profile.js?v=shared-2';
import { makeMountedRider,loadRiderSource } from './mounted-rider.js?v=character-proportions-1';
import {loadTripo,fitBuilding,fitTripo} from './centro-modelos.js';
import {loadSharedCharacter} from './tripo-assets.js';
import {ALTILLO_RISE,ALTILLO_FLOOR,createAltilloBase,addAltilloTripoRails,altilloHeight} from './altillo-historico.js?v=balcon-3';
import {bakeHistoricalFigure} from './figura-historica.js?v=character-proportions-1';
import {keepMainComponent,relaxArms} from './single-figure.js';
import { horseDesigns, makeHorse, bindHorse, horseAnimator } from './horse-models.js?v=race-2';
import { mergeRigidParts } from './rigid-parts.js';
import { createSocialUI } from './social-ui.js?v=api-only-1';
import { createVisitors } from './visitors.js?v=walk-sync-1';

const $ = id => document.getElementById(id);
const canvas = $('scene');
let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false });
} catch {
  $('message').textContent = 'Este juego necesita un navegador con gráficos 3D habilitados.';
  $('start').disabled = true;
  throw new Error('No se pudo iniciar la escena 3D');
}
let renderScale=Math.min(devicePixelRatio || 1,1);
renderer.setPixelRatio(renderScale);
const maxRenderScale=renderScale;
let qualitySince=0, sampleCount=0, sampleMs=0, lastIncrease=0;
const perfEnabled=new URLSearchParams(location.search).has('perf');
const perfLabel=perfEnabled ? document.createElement('output') : null;
if(perfLabel) {
  perfLabel.className='render-stats';
  canvas.parentElement.append(perfLabel);
}
function updateRenderQuality(now,frameMs) {
  if(!qualitySince) qualitySince=now;
  if(frameMs>0 && frameMs<200) {sampleCount++;sampleMs+=frameMs;}
  if(now-qualitySince<1500) return;
  const average=sampleMs/Math.max(1,sampleCount);
  if(sampleCount>10 && average>24 && renderScale>.65) {
    renderScale=Math.max(.65,renderScale-.1);
    renderer.setPixelRatio(renderScale); lastIncrease=now;
  } else if(sampleCount>10 && average<18 && renderScale<maxRenderScale && now-lastIncrease>8000) {
    renderScale=Math.min(maxRenderScale,renderScale+.1);
    renderer.setPixelRatio(renderScale); lastIncrease=now;
  }
  if(perfLabel) {
    const info=renderer.info.render;
    perfLabel.textContent=`${Math.round(1000/Math.max(1,average))} fps · ${info.calls} llamadas · ${Math.round(info.triangles/1000)}k triángulos · escala ${renderScale.toFixed(2)}`;
  }
  qualitySince=now; sampleCount=0; sampleMs=0;
}
renderer.shadowMap.enabled = false;
renderer.outputColorSpace = T.SRGBColorSpace;
const scene = new T.Scene();
scene.background = new T.Color(0xe6c8a4);
scene.fog = new T.Fog(0xe6c8a4, 35, 100);
const camera = new T.PerspectiveCamera(52, 1, 0.1, 150);
scene.add(new T.HemisphereLight(0xfff1d5, 0x8b9b91, 2.1));
const sun = new T.DirectionalLight(0xffe2aa, 2.5);
sun.position.set(-12, 25, 13);
sun.castShadow = false;
scene.add(sun);
const mats = new Map();
function material(color) {
  if (!mats.has(color)) mats.set(color, new T.MeshStandardMaterial({ color, roughness: .88 }));
  return mats.get(color);
}
function mesh(parent, geometry, color, x, y, z, shadow = true) {
  const m = new T.Mesh(geometry, material(color));
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const boxShape=new T.BoxGeometry(1,1,1);
const sphereShape=new T.SphereGeometry(1,8,6);
const rods=new Map();
function box(p,c,x,y,z,a,b,d,s=true) {
  const m=mesh(p,boxShape,c,x,y,z,s); m.scale.set(a,b,d); return m;
}
function oval(p, c, x, y, z, a, b, d) {
  const m = mesh(p, sphereShape, c, x, y, z);
  m.scale.set(a, b, d);
  return m;
}
function rod(p, c, a, b, r, r2 = r) {
  const start = new T.Vector3(...a), end = new T.Vector3(...b);
  const delta = end.clone().sub(start);
  const ratio=r2/r;
  if(!rods.has(ratio)) rods.set(ratio,new T.CylinderGeometry(ratio,1,1,6));
  const m=mesh(p,rods.get(ratio),c,0,0,0);
  m.scale.set(r,delta.length(),r);
  m.position.copy(start).addScaledVector(delta, .5);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
  return m;
}
function group(parent) { const g = new T.Group(); parent.add(g); return g; }
let seed = 8421;
function random() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
const wood = 0x72503a, darkWood = 0x493323, tile = 0x9f5235, plaster = 0xe8d6b4;
box(scene, 0xb19770, 0, -.24, 0, 150, .4, 90, false);
// Calle Beni has two lanes, with a narrow raised sidewalk on each side.
box(scene, 0x706c63, 0, -.025, 0, 90, .05, 7.2, false);
box(scene, 0xb3a28d, 0, .06, -4.18, 90, .17, 1.16);
box(scene, 0xb3a28d, 0, .06, 4.18, 90, .17, 1.16);
// Hexagonal paving follows the street surface.
const dummy = new T.Object3D();
const pavingPoints=[], paverRadius=.22, rowStep=Math.sqrt(3)*paverRadius;
for(let col=0,x=-44.7;x<44.8;col++,x+=1.5*paverRadius) {
  for(let z=-3.6+rowStep/2+(col%2)*rowStep/2;z<3.6-rowStep/3;z+=rowStep)
    pavingPoints.push([x,z]);
}
const paving=new T.InstancedMesh(new T.CircleGeometry(paverRadius*.97,6),material(0xffffff),pavingPoints.length);
pavingPoints.forEach(([x,z],i)=>{
  dummy.position.set(x,.008,z);
  dummy.rotation.set(-Math.PI/2,0,0);
  dummy.scale.set(1,1,1);dummy.updateMatrix();
  paving.setMatrixAt(i,dummy.matrix);
  const shade=[0x827c70,0x8c8578,0x898174,0x857e72][Math.abs((i*37+Math.floor(i/19)*11)%4)];
  paving.setColorAt(i,new T.Color(shade));
});
paving.receiveShadow=true;scene.add(paving);
function roof(p, width, depth, height, color) {
  const slope = .30;
  for (const side of [-1, 1]) {
    const panel = box(p, color, 0, height + depth * slope / 4, side * depth / 4,
      width + .8, .16, depth / 2 + .45);
    panel.rotation.x = side * Math.atan(slope);
    for (let z = .2; z < depth / 2 + .15; z += .42) {
      const line = box(p, 0x86442e, 0, height + (depth / 2 - z) * slope + .09,
        side * z, width + .8, .045, .045, false);
      line.rotation.x = side * Math.atan(slope);
    }
  }
  box(p, 0x83432f, 0, height + depth * slope / 2 + .09, 0, width + .9, .17, .23);
}
const historicHouses=[];
function house(x, z, width, depth, height, color, altillo = false, facing = 1) {
  const p = group(scene); p.position.set(x, 0, z);
  p.userData.dynamicScene=true;
  historicHouses.push({fallback:p,width,depth:depth+(altillo?1.7:.9),height:height+depth*.15});
  if (facing < 0) p.rotation.y = Math.PI;
  box(p, color, 0, height / 2, 0, width, height, depth);
  const front = depth / 2;
  box(p, 0xa37955, 0, .22, front + .025, width, .44, .08);
  const count = Math.max(2, Math.floor(width / 2.5));
  for (let i = 0; i < count; i++) {
    const xx = -width / 2 + (i + .5) * width / count;
    box(p, darkWood, xx, 1.42, front + .05, .95, 2.4, .12);
    box(p, wood, xx, 2.65, front + .10, 1.15, .13, .17);
    for (let k = -1; k <= 1; k++) box(p, 0x805b40, xx + k * .25, 1.42, front + .12, .035, 2.25, .04, false);
    if (altillo) {
      box(p, darkWood, xx, height - .95, front + .07, .9, 1.25, .13);
      box(p, 0xb29268, xx, height - .27, front + .13, 1.12, .12, .18);
    }
  }
  roof(p, width, depth, height, tile);
  const veranda = altillo ? 1.7 : .9;
  const porchY = altillo ? 3.1 : 2.8;
  box(p, 0xb39a74, 0, .14, front + veranda / 2, width + .2, .22, veranda);
  const awning = box(p, tile, 0, porchY + .2, front + veranda / 2, width + .65, .15, veranda + .4);
  awning.rotation.x = .13;
  for (let xx = -width / 2; xx <= width / 2 + .01; xx += width / Math.ceil(width / 2.1)) {
    box(p, wood, xx, porchY / 2, front + veranda - .1, .15, porchY, .15);
    box(p, 0x87684a, xx, porchY - .18, front + veranda - .1, .26, .22, .26);
  }
  if (altillo) {
    box(p, wood, 0, 1.04, front + veranda - .1, width, .12, .13);
    for (let xx = -width / 2; xx < width / 2; xx += .32)
      box(p, wood, xx, .63, front + veranda - .1, .07, .8, .07);
  }
  mergeRigidParts(p);
  return p;
}
// Casa Arenales: the raised street gallery sits under the continuous tiled roof.
function altilloBeni() {
  const p=group(scene); p.position.set(0,ALTILLO_RISE,-10.85);
  p.userData.dynamicScene=true;
  box(p,plaster,0,1.92,-1.05,17,2.55,4.9);
  box(p,0xb9a38a,0,.39,2.45,17,.76,2.1);
  box(p,0xc5ae8c,0,.78,2.45,17,.10,2.1);
  for(let x=-8.5;x<=8.51;x+=2.125) {
    box(p,wood,x,1.96,3.35,.17,2.4,.17);
    box(p,0x84664a,x,2.98,3.35,.29,.23,.29);
    const wx=x+1.05;
    if(wx<8.3) {
      box(p,darkWood,wx,1.85,1.47,.93,2.02,.12);
      for(let k=-2;k<=2;k++) box(p,wood,wx+k*.16,1.87,1.55,.045,1.82,.06);
    }
  }
  box(p,wood,0,1.72,3.35,17,.10,.12);
  box(p,wood,0,.96,3.35,17,.09,.11);
  for(let x=-8.35;x<8.4;x+=.27) {
    box(p,wood,x,1.34,3.35,.055,.72,.055);
  }
  for(let i=0;i<4;i++) {
    box(p,0xbba58a,-8.85,.10+i*.095,2.55,.55,.20+i*.19,1.35);
  }
  roof(p,17,7.1,3.18,tile);
  mergeRigidParts(p);
  return p;
}
const altilloFallback=altilloBeni();
const altilloBase=createAltilloBase();
altilloBase.position.z=-8.55;altilloBase.userData.dynamicScene=true;scene.add(altilloBase);
loadTripo('altillo-baranda-tripo').then(g=>addAltilloTripoRails(altilloBase,g.scene)).catch(()=>{});
house(-16, -8.2, 13, 4.5, 3.4, 0xd0ad85);
house(-30, -8.1, 13, 4.4, 3.7, 0xe3c399);
house(16, -8.2, 13, 4.5, 3.8, 0xe3bd93);
house(30, -8.1, 13, 4.4, 3.4, 0xd8b895);
house(-24, 8.1, 15, 4, 3.5, 0xd4b288, false, -1);
house(0, 8.5, 17, 4, 3.5, 0xe3c9a3, false, -1);
house(23, 8.1, 16, 4, 3.5, 0xc9a77d, false, -1);
function replaceBuilding(fallback,source,dimensions) {
  const model=fitBuilding(source,dimensions);
  if(!model) return;
  const placement=group(scene);
  placement.position.copy(fallback.position);placement.quaternion.copy(fallback.quaternion);
  placement.add(model);fallback.visible=false;
}
loadTripo('altillo-beni-rectangular-tripo').then(g=>{
  const placement=group(scene);
  placement.position.copy(altilloFallback.position);
  placement.position.z+=2.3;
  placement.add(createAltilloFacade(T,g.scene));altilloFallback.visible=false;
}).catch(()=>{});
loadTripo('casa-crucena-tripo').then(g=>{
  for(const house of historicHouses) replaceBuilding(house.fallback,g.scene,house);
}).catch(()=>{});
function tree(x, z, scale = 1) {
  const p = group(scene); p.position.set(x, 0, z); p.scale.setScalar(scale);
  rod(p, wood, [0, 0, 0], [0, 2.8, 0], .18, .12);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.256;
    oval(p, i % 2 ? 0x647d4a : 0x748a51, Math.cos(a) * .8, 3 + random(), Math.sin(a) * .7, 1.05, 1.1, .95);
  }
}
[-35,-22,11,25,37].forEach(x => tree(x, -5.1, .8 + random() * .2));
// A small crowd in period-inspired clothes.
const people = [];
function person(x, z, index, elevation = .16) {
  const p = group(scene); p.userData.dynamicScene=true; p.position.set(x, elevation, z);
  p.userData.figureSex=index%3===0?'mujer':'hombre';
  const cloth = [0xd3c2a0,0x64716b,0xa95840,0x8e8267,0xe7d6b3][index % 5];
  const skin = [0xb97e55,0x9f6849,0xd19b72][index % 3];
  const skirt = index % 3 === 0;
  if (skirt) mesh(p, new T.CylinderGeometry(.19,.34,.75,10), cloth, 0, .53, 0);
  else for (const side of [-1,1]) rod(p, 0x51483b, [side*.1,.12,0],[side*.1,.86,0],.075);
  oval(p, cloth, 0, 1.01, 0, .24, .34, .15);
  oval(p, skin, 0, 1.46, 0, .15, .19, .15);
  for (const side of [-1,1]) rod(p, cloth, [side*.19,1.19,0],[side*.27,.82,.04],.07);
  if (index % 2 === 0 && elevation < 1) {
    mesh(p, new T.CylinderGeometry(.27,.27,.035,14), 0xb69a65, 0, 1.61, 0);
    mesh(p, new T.CylinderGeometry(.13,.17,.14,12), 0xb69a65, 0, 1.68, 0);
  }
  if(elevation>.8) {
    oval(p,0x493328,0,1.57,-.04,.16,.12,.15);
    oval(p,0x493328,0,1.62,-.14,.09,.09,.09);
    oval(p,0xc5ad87,0,1.22,0,.25,.11,.17);
  }
  p.rotation.y = Math.PI * .1;
  mergeRigidParts(p);
  people.push(p);
  return p;
}
for (let i = 0; i < 40; i++) {
  const x = -35 + i * 1.8;
  if (i % 7 !== 0) {
    const spectator=person(x, -3.95 - random() * .45, i);
    const guest=({9:'mamanuela',12:'jinete-camba',18:'papa-noel'})[i];
    if(guest) spectator.userData.sharedCharacter=guest;
  }
}
// The gallery faces the street where the sortija takes place.
person(-3.4, -5.85, 0, ALTILLO_FLOOR);
person(-1.7, -5.85, 3, ALTILLO_FLOOR);
person(.2, -5.85, 6, ALTILLO_FLOOR);
person(2.1, -5.85, 9, ALTILLO_FLOOR);
// The prize waits on the raised gallery overlooking the race.
const prizeDisplay=group(scene);prizeDisplay.position.y=ALTILLO_RISE;
box(prizeDisplay,wood,5.65,1.48,-5.9,1.0,.10,.56);
for(const x of [5.25,6.05]) box(prizeDisplay,darkWood,x,1.14,-5.9,.09,.65,.42);
mesh(prizeDisplay,new T.CylinderGeometry(.16,.18,.06,14),0xc89340,5.65,1.57,-5.9);
rod(prizeDisplay,0xc89340,[5.65,1.6,-5.9],[5.65,1.78,-5.9],.05);
mesh(prizeDisplay,new T.CylinderGeometry(.17,.09,.22,14),0xe4ad48,5.65,1.87,-5.9);
for(const x of [5.45,5.85]) mesh(prizeDisplay,new T.TorusGeometry(.08,.018,7,14),0xc89340,x,1.89,-5.9);
const prizeWinner=person(4.1,-5.85,12,ALTILLO_FLOOR);
prizeWinner.visible=false;
Promise.all(['hombre','mujer'].map(sex=>loadRiderSource(sex).catch(()=>null))).then(sources=>{
  const templates={};
  for(const [i,sex] of ['hombre','mujer'].entries()) {
    templates[sex]=bakeHistoricalFigure(sources[i],{sex,color:sex==='mujer'?'rojo':'crema'});
  }
  for(const person of people) {
    if(person.userData.sharedCharacter) {
      const id=person.userData.sharedCharacter;
      if(id==='papa-noel') {
        loadTripo('papa-noel-camba-rig').then(g=>{
          const posed=bakeHistoricalFigure(g.scene,{sex:'hombre',accent:false,armSpread:.4,forearmSpread:.18,armForward:.24});
          if(!posed) return;
          person.clear();posed.rotation.y=-Math.PI/2;person.add(posed);
        }).catch(()=>loadSharedCharacter(id).then(g=>{
          const figure=fitTripo(g,{height:1.72});
          person.clear();const facing=group(person);facing.rotation.y=-Math.PI/2;facing.add(figure.root);
        }).catch(()=>{}));
        continue;
      }
      loadSharedCharacter(id).then(g=>{
        const figure=fitTripo(g,{height:1.72});
        const facing=group(person);facing.rotation.y=-Math.PI/2;
        person.clear();person.add(facing);facing.add(figure.root);
      }).catch(()=>{});
      continue;
    }
    const template=templates[person.userData.figureSex];
    if(!template) continue;
    person.clear();
    const figure=template.clone(true);
    figure.rotation.y=-Math.PI/2;
    person.add(figure);
  }
}).catch(()=>{});
function marketStall(x) {
  const p=group(scene); p.position.set(x,.15,-4.8);
  box(p, wood, 0,.75,0, 1.8,.12,.7);
  for(const dx of [-.72,.72]) {
    box(p, darkWood, dx,.36,0,.09,.72,.55);
    box(p, wood, dx,1.35,-.25,.07,1.4,.07);
  }
  for(let i=0;i<8;i++) {
    const awning=box(p, i%2 ? 0xe4c894 : 0xa8583b, -.91+i*.26,2.05,0,.26,.07,1.05);
    awning.rotation.x=.12;
  }
  for(let i=0;i<10;i++) oval(p,[0xd59d39,0x9baf58,0xc9693c][i%3],
    -.69+(i%5)*.33,.89, i<5?-.15:.15,.12,.11,.12);
}
marketStall(-18); marketStall(11);
// Christmas lights along the verandas and over the street.
const holidayColors = [0xffbc56, 0xe95243, 0x57b884, 0x6da7ed];
const glowMaterials = new Map();
function glow(color) {
  if (!glowMaterials.has(color)) {
    const m = new T.MeshStandardMaterial({color});
    m.emissive.set(color);
    m.emissiveIntensity = 1.5;
    glowMaterials.set(color,m);
  }
  return glowMaterials.get(color);
}
function lightDot(parent, color, x,y,z, radius) {
  const m=new T.Mesh(sphereShape,glow(color));
  m.position.set(x,y,z); m.scale.setScalar(radius); parent.add(m); return m;
}
function garland(a,b,sag) {
  let previous=a;
  for(let i=1;i<=12;i++) {
    const t=i/12;
    const point=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-Math.sin(t*Math.PI)*sag,a[2]+(b[2]-a[2])*t];
    rod(scene,0x36583a,previous,point,.027);
    if(i%2===0) lightDot(scene,holidayColors[Math.floor(i/2)%4],point[0],point[1]-.09,point[2],.065);
    previous=point;
  }
}
for(let x=-36;x<36;x+=8) garland([x,3.02,-5.05],[x+8,3.02,-5.05],.35);
for(const x of [-25,-11,5,24]) garland([x,5.1,-5.05],[x,5.1,5.05],.7);
for(const x of [-6,-2,2,6]) {
  const wreath=mesh(scene,new T.TorusGeometry(.27,.075,8,18),0x38643a,x,2.55,-4.96);
  box(scene,0xb93932,x,2.29,-4.91,.17,.13,.08);
}
// Los niños tienen cabeza y extremidades propias mientras carga el modelo de Tripo.
function childSpectator(x,z,height,index) {
  const p=group(scene); p.userData.dynamicScene=true;
  p.position.set(x,.16,z); p.rotation.y=Math.PI*.1;
  const cloth=[0xd3c2a0,0xa95840,0x64716b][index%3], skin=0xb97e55;
  const body=group(p); body.scale.setScalar(height/1.22);
  for(const side of [-1,1]) {
    rod(body,0x51483b,[side*.075,.09,0],[side*.075,.55,0],.055);
    oval(body,0x593827,side*.075,.065,.035,.065,.055,.11);
    rod(body,cloth,[side*.13,.85,0],[side*.22,.58,.035],.055);
    oval(body,skin,side*.22,.56,.035,.045,.055,.045);
  }
  oval(body,cloth,0,.70,0,.17,.24,.115);
  oval(body,skin,0,1.05,0,.17,.17,.16);
  oval(body,0x493328,0,1.15,-.025,.17,.095,.15);
  return p;
}
const children=[];
const sparkSources=[-18,-8,4,13].map((x,i)=>{
  children.push(childSpectator(x,-4.25,1.22,40+i));
  children.push(childSpectator(x-.75,-4.45,1.10,43+i));
  const hand=[x+.24,1.05,-4.17];
  lightDot(scene,holidayColors[i],...hand,.055);
  const burst=group(scene); burst.userData.dynamicScene=true;
  const particles=[];
  for(let j=0;j<24;j++) {
    const angle=j*Math.PI*2/24;
    particles.push({mesh:lightDot(burst,holidayColors[(i+j%3)%4],0,0,0,.035),
      dx:Math.cos(angle),dy:Math.sin(angle),dz:Math.sin(j*2.4)*.45});
  }
  burst.position.set(...hand);
  burst.visible=false;
  return {burst,particles};
});
for(const [sex,name,height] of [[0,'nino-espectador',1.22],[1,'nina-espectadora',1.22]]) {
  loadTripo(name).then(source=>{
    source.scene.traverse(o=>{
      if(o.isMesh) o.geometry=sex===0?keepMainComponent(o.geometry):relaxArms(o.geometry);
    });
    const figure=fitTripo(source,{height,yaw:-Math.PI/2}).root;
    for(const [i,child] of children.entries()) {
      if(i%2!==sex) continue;
      child.clear();child.add(figure.clone(true));
    }
  }).catch(()=>{ /* Conserva las figuras infantiles de respaldo. */ });
}
function drawSparks(events, time) {
  sparkSources.forEach(({burst,particles},i)=>{
    const event=events.findLast(e=>e.source===i && time-e.at>=0 && time-e.at<.8);
    burst.visible=!!event;
    if(!event) return;
    const age=(time-event.at)/.8;
    particles.forEach(({mesh,dx,dy,dz})=>{
      const spread=.08+age*1.05;
      mesh.position.set(dx*spread,dy*spread-age*age*.45,dz*spread);
      mesh.scale.setScalar(.035*Math.max(.02,1-age));
    });
  });
}
let soundContext=null, soundEnabled=false, lastPop='';
$('sound-toggle').onclick=async()=>{
  try {
    if(!soundContext) soundContext=new AudioContext();
    if(!soundEnabled) await soundContext.resume();
    soundEnabled=!soundEnabled;
  } catch { soundEnabled=false; }
  $('sound-toggle').textContent=soundEnabled?'Sonido encendido':'Sonido apagado';
  $('sound-toggle').setAttribute('aria-pressed',String(soundEnabled));
};
function playPop(key) {
  if(key===lastPop) return;
  lastPop=key;
  if(!soundEnabled || !soundContext || soundContext.state!=='running') return;
  const t=soundContext.currentTime;
  const tone=soundContext.createOscillator(), volume=soundContext.createGain();
  tone.type='triangle';
  tone.frequency.setValueAtTime(440,t);
  tone.frequency.exponentialRampToValueAtTime(90,t+.11);
  volume.gain.setValueAtTime(.025,t);
  volume.gain.exponentialRampToValueAtTime(.0001,t+.14);
  tone.connect(volume); volume.connect(soundContext.destination);
  tone.start(t); tone.stop(t+.15);
}
// Neighbours compare their favourites with small tokens beside a stall.
for(const x of [-15.7,-14.9,-14.1]) {
  for(let j=0;j<3;j++) {
    const coin=mesh(scene,new T.CylinderGeometry(.065,.065,.018,12),0xc89b46,x,.93+j*.021,-4.45);
    coin.rotation.z=.04*j;
  }
}
// Batch the stationary scenery by shape and material.
function batchScenery() {
  scene.updateMatrixWorld(true);
  const batches=new Map();
  function visit(o) {
    if(o.userData.dynamicScene || o.isInstancedMesh) return;
    if(o.isMesh) {
      const key=o.geometry.uuid+':'+o.material.uuid;
      if(!batches.has(key)) batches.set(key,[]);
      batches.get(key).push(o);
    }
    for(const child of o.children) visit(child);
  }
  visit(scene);
  for(const list of batches.values()) {
    if(list.length<2) continue;
    const batch=new T.InstancedMesh(list[0].geometry,list[0].material,list.length);
    list.forEach((o,i)=>{batch.setMatrixAt(i,o.matrixWorld); o.removeFromParent();});
    batch.instanceMatrix.needsUpdate=true;
    scene.add(batch);
  }
}
batchScenery();
const lanes=[-2.7,-1.35,0,1.35,2.7];
for(const z of [-4.2,4.2]) {
  rod(scene,wood,[16,0,z],[16,4.4,z],.085);
  oval(scene,0xb99761,16,4.43,z,.14,.14,.14);
}
rod(scene,darkWood,[16,4.32,-4.2],[16,4.32,4.2],.023);
rod(scene,darkWood,[16,4.32,0],[16,2.65,0],.018);
const finishRing=mesh(scene,new T.TorusGeometry(.23,.045,6,18),0xeab64e,16,2.42,0);
finishRing.rotation.y=Math.PI/2;
const horse = group(scene);
const contactShadow=new T.Mesh(new T.CircleGeometry(1,16),new T.MeshBasicMaterial({
  color:0x382b1d,transparent:true,opacity:.22,depthWrite:false
}));
contactShadow.rotation.x=-Math.PI/2;
contactShadow.scale.set(1.05,.39,1);
contactShadow.position.y=.015;
horse.add(contactShadow);
const mount = group(horse);
mount.name = 'race-mount';
const profile=createPlayerProfile();
let selectedAppearance=appearance(profile.value.appearance);
let baseHorse = makeHorse(horseDesigns.find(d=>d.id===selectedAppearance.horse)||horseDesigns[0],{lite:true});
mount.add(baseHorse.root);
$('rider-sex').value=selectedAppearance.sex;
$('rider-color').value=selectedAppearance.color;
$('rider-horse').value=selectedAppearance.horse;
let rider = makeMountedRider(baseHorse.body, selectedAppearance);
function selectHorse() {
  mount.remove(baseHorse.root);
  baseHorse=makeHorse(horseDesigns.find(d=>d.id===selectedAppearance.horse)||horseDesigns[0],{lite:true});
  mount.add(baseHorse.root);
  rider=makeMountedRider(baseHorse.body,selectedAppearance);
}
function readAppearance() {
  return appearance({sex:$('rider-sex').value,color:$('rider-color').value,horse:$('rider-horse').value});
}
function updateAppearance() {
  const previous=selectedAppearance.horse;
  selectedAppearance=readAppearance();
  rider.setAppearance(selectedAppearance);
  if(previous!==selectedAppearance.horse) selectHorse();
  profile.update({appearance:selectedAppearance});
}
$('rider-sex').addEventListener('change',updateAppearance);
$('rider-color').addEventListener('change',updateAppearance);
$('rider-horse').addEventListener('change',updateAppearance);
const lance = group(horse);
lance.name="race-lance";
lance.position.set(.36,1.85,.28);
rod(lance, 0x8c613a, [-.3,0,0],[1.85,0,0],.025,.018);
oval(lance, 0xd1a458, 1.85,0,0,.045,.045,.045);
const carriedRing=mesh(lance,new T.TorusGeometry(.23,.045,6,18),0xeab64e,1.7,0,0);
carriedRing.name="carried-ring";carriedRing.rotation.y=Math.PI/2;carriedRing.visible=false;
const reticle = document.createElement('div');
reticle.className = 'reticle';
canvas.parentElement.append(reticle);
const targetLabel=document.createElement('div');
targetLabel.className='target-label'; targetLabel.textContent='Sortija';
canvas.parentElement.append(targetLabel);
const horseMixer=horseAnimator(baseHorse);
const state = { running: false, finished: false, x: -6, score: 0, hits: 0, elapsed: 0, aim: 2.42, lane: 0, phase:'idle' };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let snapshot = null, ownId = '', sprint = false, view = 'street', lastSync = 0;
const rivals = new Map();
const motion=new RaceMotion();
const client = createRaceClient(onRace);
const controls = createRaceControls({surface:canvas, keyboardTarget:document, onStrike:thrust});
let buttonSprint=false, lastControlSend=0, lastControlKey='';
const visitors=createVisitors(scene,canvas.parentElement);
const social=createSocialUI({profile,isRacing:()=>state.running,getAppearance:()=>selectedAppearance,
  getRacePlayer:()=>ownId,onVisitors:visitors.update});
let lookYaw=0,lookPitch=0;
const mouseLook=createMouseLook(canvas,{
  enabled:()=>!intro && !state.running && !watched && !document.querySelector('dialog[open]'),
  onMove:(dx,dy)=>{lookYaw=(lookYaw+dx*.0025)%(Math.PI*2);lookPitch=Math.max(-.9,Math.min(.9,lookPitch-dy*.0025));},
  onChange:locked=>{$('mouse-hint').textContent=locked?'Ratón activo · Esc para liberar':'Clic en la escena para mirar con el ratón · WASD para moverse';}
});
function onRace(race, id, meta={}) {
  if (race.phase === 'error') {
    state.running=false; state.phase='idle'; $('message').textContent=race.error;
    $('start').disabled=false; $('start').textContent='Anotarme'; return;
  }
  snapshot=race; ownId=id; lastSync=performance.now();
  motion.push(race,lastSync,meta.oneWay||0);
  const me=race.players.find(p=>p.id===id);
  state.phase=race.phase; state.running=race.phase==='running';
  controls.setActive(state.running);
  state.finished=race.phase==='finished';
  $('thrust').disabled=!state.running || !!race.winner;
  $('sprint-button').disabled=!state.running;
  $('bump-left').disabled=!state.running;
  $('bump-right').disabled=!state.running;
  $('rider-name').disabled=true;
  $('rider-sex').disabled=true; $('rider-color').disabled=true;
  $('rider-horse').disabled=true;
  if (race.phase==='waiting' || race.phase==='queued') {
    state.x=-6; state.score=0; state.hits=0; state.elapsed=0;
    $('start').disabled=false; $('start').textContent='Retirar anotación';
    $('control-title').textContent=race.phase==='queued' ? 'En espera de la próxima carrera' : 'Anotado en la calle';
    $('message').textContent=race.phase==='queued' ? 'Turno '+race.queue_position+' · disfrutá la carrera' :
      'Salida en '+Math.ceil(race.countdown)+' s · '+race.players.length+'/5 jinetes';
  } else if (state.running && me) {
    state.x=me.x; state.score=me.score; state.hits=me.hits; state.elapsed=me.elapsed; state.stumbling=me.stumbling; state.scared=me.scared;
    state.lane=me.z ?? lanes[race.players.indexOf(me)] ?? 0;
    $('start').disabled=true; $('start').textContent='En carrera';
    $('control-title').textContent='Ensartá la sortija';
    const winner=race.players.find(p=>p.id===race.winner);
    $('message').textContent=winner ? 'Sortija ensartada por '+winner.name :
      'Desplazá el caballo con la izquierda y apuntá con la derecha';
  } else if (state.finished && me && !$('results').open) {
    state.x=me.x; state.score=me.score; state.hits=me.hits; state.elapsed=me.elapsed;
    showResults(race);
  }
  updateHud();
}
function showResults(race) {
  const ranking=$('ranking'); ranking.replaceChildren();
  const sorted=[...race.players].sort((a,b)=>(b.hits-a.hits) || ((a.hit_time??a.elapsed)-(b.hit_time??b.elapsed)));
  const tied=sorted[0]?.hits && sorted[1]?.hits && Math.abs(sorted[0].hit_time-sorted[1].hit_time)<.001;
  const headline=document.createElement('p');
  headline.textContent=!sorted[0]?.hits ? 'Nadie ensartó la sortija' : tied ? 'Empate en primer lugar' : 'Ganador: '+sorted[0].name;
  ranking.append(headline);
  if(sorted[0]?.hits && !tied) {
    const ceremony=document.createElement('p');
    ceremony.textContent='La premiación se celebra en el corredor del Altillo.';
    ranking.append(ceremony);
  }
  sorted.forEach((p,i)=>{
    const row=document.createElement('p');
    row.textContent=(i+1)+'. '+p.name+(p.bot?' · rival automático':'')+' · '+(p.hits?'Ensartó':'Falló')+' · '+(p.hits?p.hit_time:p.elapsed).toFixed(2)+' s';
    ranking.append(row);
  });
  $('results').showModal();
}
function updateHud() {
  $('score').textContent = state.finished ? 'Final' : state.running ? 'En pista' : 'Listo';
  $('hits').textContent = state.hits + ' / 1';
  $('timer').textContent = state.running || state.finished ? state.elapsed.toFixed(1) + ' s' : '—';
  $('progress-bar').style.width = clamp((state.x + 26) / 41 * 100, 0, 100) + '%';
}
let thrustUntil = 0;
function thrust(input=controls.read()) {
  if (!state.running || snapshot?.winner) return;
  thrustUntil = performance.now() + 260;
  client.action(input.aim,input.sprint||buttonSprint,true,0,input);
}
$('start').onclick = async () => {
  if (['waiting','queued'].includes(state.phase)) return resetStreet();
  $('start').disabled=true;
  try {await client.join($('rider-name').value.trim() || 'Jinete', selectedAppearance);}
  catch(e){$('message').textContent=e.message; $('start').disabled=false;}
};
async function resetStreet() {
  await client.leave(); motion.reset(); snapshot=null; ownId=''; sprint=false; buttonSprint=false;
  controls.setActive(false); lastControlKey='';
  Object.assign(state,{phase:'idle',running:false,finished:false,x:-6,score:0,hits:0,elapsed:0,lane:0,aim:2.42});
  $('start').disabled=false; $('start').textContent='Anotarme'; $('rider-name').disabled=false;
  $('rider-sex').disabled=false; $('rider-color').disabled=false;
  $('rider-horse').disabled=false;
  $('thrust').disabled=true; $('sprint-button').disabled=true;
  $('bump-left').disabled=true; $('bump-right').disabled=true;
  $('control-title').textContent='Jinetes frente al Altillo';
  $('message').textContent='Anotate junto a los caballos';
  updateHud();
}
$('again').onclick=()=>{$('results').close();resetStreet();};
$('results').querySelector('.close').onclick=()=>{$('results').close();resetStreet();};
$('results').addEventListener('cancel',()=>resetStreet());
$('thrust').onclick = () => thrust();
const sprintButton=$('sprint-button');
let buttonSteer=0;
for(const [id,dir] of [['bump-left',-1],['bump-right',1]]) {
  const button=$(id);
  button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);buttonSteer=dir;});
  for(const event of ['pointerup','pointercancel','lostpointercapture']) button.addEventListener(event,()=>{if(buttonSteer===dir)buttonSteer=0;});
}
sprintButton.addEventListener('pointerdown',e=>{e.preventDefault();sprintButton.setPointerCapture(e.pointerId);buttonSprint=true;});
for(const event of ['pointerup','pointercancel','lostpointercapture']) sprintButton.addEventListener(event,()=>{buttonSprint=false;});
for (const [button, dialog] of [['rules-button','rules'],['map-button','map'],['history-button','history'],['resident-1','history'],['resident-2','history']]) {
  $(button).onclick = () => { $(dialog).showModal(); };
  $(dialog).querySelector('.close').onclick = () => $(dialog).close();
}
$('street-view').onclick=()=>{view='street';social.setArea('street');};
$('balcony-view').onclick=()=>{view='balcony';social.setArea('balcony');};
const places = [
  {name:'Altillo Beni',lat:-17.78307,lon:-63.18025,color:'#e8ad61'},
  {name:'Plaza 24 de Septiembre',lat:-17.78329,lon:-63.18212,color:'#8bc6a0'},
  {name:'Parque El Arenal',lat:-17.77804,lon:-63.18058,color:'#8bc6a0'}
];
// Local equirectangular projection, north at the top.
function project(lat,lon) {
  return [200 + (lon + 63.1812) * 74130, 300 - (lat + 17.7810) * 77924];
}
const markers = places.map((p,i) => {
  const [x,y] = project(p.lat,p.lon);
  const tx = i === 0 ? x+9 : x-8;
  const anchor = i === 0 ? 'start' : 'end';
  return '<circle cx="'+x+'" cy="'+y+'" r="6" fill="'+p.color+'" stroke="#17251f" stroke-width="2"/><text x="'+tx+'" y="'+(y-9)+'" text-anchor="'+anchor+'" fill="#fff1d6" font-size="11" font-weight="600">'+p.name+'</text>';
}).join('');
$('map-graphic').innerHTML = '<svg viewBox="0 0 400 600" role="img" aria-label="Mapa de calles del centro de Santa Cruz"><rect width="400" height="600" fill="#34473b"/><g id="osm-features"></g><text x="368" y="24" fill="#f5e7c9" font-size="14">N ↑</text>'+markers+'</svg>';
fetch('./assets/centro.json').then(r => {
  if (!r.ok) throw new Error('Mapa no disponible');
  return r.json();
}).then(data => {
  const layer = $('osm-features');
  for (const kind of ['building','park','road']) {
    for (const f of data.features.filter(f => f.kind === kind)) {
      const points = f.points.map(([lat,lon]) => project(lat,lon).map(v => v.toFixed(1)).join(',')).join(' ');
      const node = document.createElementNS('http://www.w3.org/2000/svg', kind === 'road' ? 'polyline' : 'polygon');
      node.setAttribute('points', points);
      node.setAttribute('fill', kind === 'building' ? '#50634f' : kind === 'park' ? '#63885c' : 'none');
      if (kind === 'road') {
        node.setAttribute('stroke', f.name === 'Calle Beni' ? '#d3a263' : '#89927b');
        node.setAttribute('stroke-width', f.name === 'Calle Beni' ? '3.5' : '2.4');
      }
      layer.append(node);
    }
  }
}).catch(() => { $('map-graphic').insertAdjacentText('beforeend', 'No se pudieron cargar las calles.'); });
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w,h,false);
  camera.aspect = w/h; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);
resize();
let last = 0, clock = 0, watchSync=0;
const projected = new T.Vector3();
const aerial = createCityIntro();
const launchParams=new URLSearchParams(location.search);
let intro = !launchParams.has('anotarme') && !launchParams.has('continuar'), introTime = intro?0:9, watched = null;
$('skip-intro').onclick=()=>{intro=false; introTime=9;};
if(launchParams.has('anotarme')) {
  window.addEventListener('load',()=>{$('start').click();},{once:true});
}
if(launchParams.has('continuar')) {
  (async()=>{
    try {
      const saved=JSON.parse(sessionStorage.getItem('ring-racer-resume')||'{}');
      if(!saved.race || !saved.player)throw new Error('No se encontró la anotación');
      await client.resume(saved.race,saved.player);
      sessionStorage.removeItem('ring-racer-resume');
    } catch(error) {$('message').textContent=error.message;$('start').disabled=false;}
  })();
}
setInterval(async()=>{
  if(state.phase==='idle' || state.phase==='finished') {
    watched=sortijaSpectator(await client.current()); watchSync=performance.now();
  }
},1500);
function actor(key,look={}) {
  if(!rivals.has(key)) {
    const copy=clone(horse); scene.add(copy);
    const previous=copy.getObjectByName('race-mount');
    const newMount=new T.Group();
    newMount.name='race-mount';
    previous.parent.add(newMount);
    const variant=makeHorse(horseDesigns.find(d=>d.id===look.horse)||horseDesigns[(rivals.size+1)%horseDesigns.length],{lite:true});
    newMount.add(variant.root);
    previous.removeFromParent();
    const mounted=makeMountedRider(variant.body,look);
    const mixer=horseAnimator(bindHorse(variant.root));
    rivals.set(key,{copy,mixer,mounted,mount:newMount,ring:copy.getObjectByName("carried-ring")});
  }
  return rivals.get(key);
}
function animateMount(mount,mixer,rider,dt,energy) {
  if (!mixer) return;
  const phase=mixer.update(dt,energy);
  mount.position.y=Math.abs(Math.sin(phase))*.035*energy;
  mount.rotation.z=Math.sin(phase-.6)*.035*energy;
  rider.animate(phase,energy);
}
const balconyPoints=[[-3.4,ALTILLO_FLOOR+1.81,-5.85],[2.1,ALTILLO_FLOOR+1.81,-5.85]];
function placeLabel(node, point) {
  projected.set(...point).project(camera);
  const visible=projected.z<1 && projected.x>-1 && projected.x<1 && projected.y>-1 && projected.y<1;
  node.style.display=visible?'block':'none';
  node.style.left=(projected.x*.5+.5)*100+'%';
  node.style.top=(-projected.y*.5+.5)*100+'%';
}
function frame(now) {
  requestAnimationFrame(frame);
  if(last) updateRenderQuality(now,now-last);
  const dt = last ? Math.min((now-last)/1000, .05) : 0;
  last = now; clock += dt;
  if(intro && aerial.failed) { intro=false; introTime=9; }
  if(!intro || aerial.ready) introTime+=dt;
  if(introTime>=8.5) intro=false;
  $('skip-intro').style.display=intro?'block':'none';
  $('view-controls').style.display=!intro && !state.running?'flex':'none';
  $('street-labels').style.display=!intro && !state.running && view==='street'?'block':'none';
  const fade=intro ? Math.max(0,Math.min(1,(introTime-8)/.5))
                   : Math.max(0,Math.min(1,(9-introTime)/.5));
  $('intro-fade').style.opacity=fade;
  $('satellite-credit').hidden=!intro;
  if(intro) {
    document.querySelector('.stage-tag').textContent='IMAGEN SATELITAL · SENTINEL-2';
    $('message').textContent=aerial.ready ? 'Santa Cruz de la Sierra · Hacia la calle Beni'
                                         : 'Cargando el mapa de Santa Cruz';
    $('start').disabled=true;
    if(aerial.ready) aerial.render(renderer,introTime,camera.aspect);
    return;
  }
  if(state.running || watched || view!=="street" || document.querySelector("dialog[open]")) mouseLook.release();
  social.updateMovement(dt,lookYaw);
  view=social.visitor.area;
  document.querySelector('.stage-tag').textContent='● CALLE BENI · RECREACIÓN';
  if($('start').disabled && state.phase==='idle') {
    $('start').disabled=false;
    $('message').textContent='Anotate junto a los caballos';
    $('control-title').textContent='Jinetes frente al Altillo';
  }
  const paused = false;
  const moving = state.running;
  const elapsedSync=clamp((now-lastSync)/1000,0,.18);
  controls.update(dt);
  const input=controls.read();
  if(buttonSteer) input.steer=buttonSteer;
  sprint=input.sprint || buttonSprint;
  state.aim=input.aim;
  if(state.running) {
    const key=[input.steer,input.throttle,sprint,input.aimSide].map(v=>typeof v==='number'?v.toFixed(2):v).join(',');
    if(key!==lastControlKey || now-lastControlSend>500) {
      if(now-lastControlSend>90) {
        client.action(input.aim,sprint,false,0,input);
        lastControlKey=key; lastControlSend=now;
      }
    }
  }
  const own=state.running ? motion.ownPosition(ownId,now,dt,{...input,sprint},state) : null;
  const ownX=own?.x ?? state.x;
  const ownZ=own?.z ?? state.lane;
  const observed=state.running?null:sortijaSpectator(snapshot ? snapshot.spectating : watched);
  const effectsRace=state.running ? snapshot : observed;
  if(effectsRace) {
    const sync=effectsRace===watched ? clamp((now-watchSync)/1000,0,1.5) : elapsedSync;
    const effectTime=effectsRace.effect_time+(effectsRace.phase==='running'?sync:0);
    const events=effectsRace.effects || [];
    drawSparks(events,effectTime);
    const active=events.findLast(e=>effectTime>=e.at && effectTime-e.at<.9);
    if(active) playPop(effectsRace.id+':'+active.at);
    const notice=active ? (effectsRace.players[active.lane]?.name || 'Jinete')+
      (active.boost ? ' · El caballo se adelantó con el susto' : ' · El caballo redujo el paso') : '';
    if($('holiday-event').textContent!==notice) $('holiday-event').textContent=notice;
  } else {
    const slot=Math.floor(clock/2.6);
    drawSparks([{at:slot*2.6,source:slot%4}],clock);
    if(clock-slot*2.6<.1) playPop('ambient:'+slot);
    if($('holiday-event').textContent) $('holiday-event').textContent='';
  }
  horse.visible=!observed;
  horse.position.set(ownX, 0, state.running ? ownZ : 0);
  horse.rotation.z=state.running && state.stumbling ? Math.sin(clock*20)*.11 : state.running && state.scared ? Math.sin(clock*13)*.065 : 0;
  horse.rotation.x=state.running ? -input.steer*.06 : 0;
  const visibleKeys=new Set();
  const racers=observed ? observed.players : state.running ? snapshot.players : [];
  racers.forEach((p,i)=>{
    if(!observed && p.id===ownId) return;
    const a=actor(p.id,p.appearance); visibleKeys.add(p.id);
    if(a.look!==JSON.stringify(p.appearance)) {a.mounted.setAppearance(p.appearance || {sex:i%2?'mujer':'hombre',color:['azul','rojo','ocre','verde','crema'][i%5]}); a.look=JSON.stringify(p.appearance);}
    const position=state.running ? motion.sample(p.id,now) : null;
    a.copy.visible=true; a.copy.position.set(position?.x??p.x,0,position?.z??p.z??lanes[i]??0);
    if(a.ring) a.ring.visible=(observed||snapshot)?.winner===p.id;
    a.copy.rotation.z=p.stumbling ? Math.sin(clock*20)*.11 : p.scared ? Math.sin(clock*13)*.065 : 0;
    animateMount(a.mount,a.mixer,a.mounted,dt,1);
  });
  if(!state.running && !observed) {
    for(const [i,x,z] of [[0,-3,1.35],[1,-10,-1.35]]) {
      const key='preview'+i, a=actor(key);visibleKeys.add(key);
      a.copy.visible=true;a.copy.position.set(x,0,z);
      if(!a.look) {a.mounted.setAppearance({sex:i?'mujer':'hombre',color:i?'rojo':'azul'});a.look='preview';}
      animateMount(a.mount,a.mixer,a.mounted,dt*.25,.06);
    }
  }
  rivals.forEach((a,key)=>{if(!visibleKeys.has(key))a.copy.visible=false;});
  finishRing.visible=!(effectsRace?.winner || (racers.length && racers.some(p=>p.hits)));
  carriedRing.visible=snapshot?.winner===ownId && !!ownId;
  if (!paused) animateMount(mount,horseMixer,rider,dt*(moving?1:.25),moving?1:.06);
  const thrusting = performance.now() < thrustUntil;
  const angle = Math.atan2(state.aim - 1.85, 1.85);
  lance.rotation.z = angle;
  lance.rotation.y = -Math.atan2(input.aimSide-.28,1.85);
  lance.position.x = thrusting ? .65 : .36;
  people.forEach((p,i) => { p.rotation.z = Math.sin(clock*1.4+i) * .018; });
  prizeWinner.visible=state.finished && !!snapshot?.players.some(p=>p.hits);
  const focus=sortijaFocus(observed,Number.isFinite(ownX)?ownX:-6);
  if(state.running) {
    camera.position.set(focus-5.3,2.7,ownZ+.10);
    camera.lookAt(focus+5.5,1.72,ownZ*.78);
  } else if(observed && view==='balcony') {
    camera.position.set(social.visitor.x-3.5,3.1+ALTILLO_RISE,-5.4);
    camera.lookAt(focus,1.35,0);
  } else if(observed) {
    camera.position.set(social.visitor.x-3.5,2.6,social.visitor.z+.5);
    camera.lookAt(focus,1.5,0);
  } else {
    const v=social.visitor;
    const orbit=streetView(lookYaw,lookPitch);
    camera.position.set(v.x+orbit.position.x,2.9+(v.y||0),v.z+orbit.position.z);
    camera.lookAt(v.x+orbit.target.x,orbit.targetY+(v.y||0),v.z+orbit.target.z);
  }
  // Move from the landing point to the visitor's normal street view.
  if(!state.running && !observed && view==='street' && introTime>=8.5 && introTime<10.5) {
    const u=Math.max(0,Math.min(1,(introTime-8.5)/2));
    const amount=1-u*u*(3-2*u);
    const direction=new T.Vector3();
    camera.getWorldDirection(direction);
    const target=camera.position.clone().addScaledVector(direction,8);
    camera.position.lerp(new T.Vector3(0,2.5,4.15),amount);
    target.lerp(new T.Vector3(0,1.8,-5.5),amount);
    camera.lookAt(target);
  }
  camera.updateMatrixWorld();
  lance.updateWorldMatrix(true,false);
  projected.set(1.85,0,0).applyMatrix4(lance.matrixWorld).project(camera);
  reticle.style.left = (projected.x*.5+.5)*100+'%';
  reticle.style.top = (-projected.y*.5+.5)*100+'%';
  reticle.style.display = state.running ? 'block' : 'none';
  projected.set(16,2.42,0).project(camera);
  const showTarget=state.running && ownX<11 && projected.z<1 && Math.abs(projected.x)<.95 && Math.abs(projected.y)<.9;
  targetLabel.style.display=showTarget?'block':'none';
  if(showTarget) {
    targetLabel.style.left=(projected.x*.5+.5)*100+'%';
    targetLabel.style.top=(-projected.y*.5+.5)*100+'%';
  }
  if(!state.running && view==='street') balconyPoints.forEach((p,i)=>placeLabel($('resident-'+(i+1)),p));
  visitors.render(camera,{...social.visitor,name:social.name,appearance:selectedAppearance},state.running,
    racers,ownId,ownX,state.lane,lanes,dt);
  renderer.render(scene,camera);
}
requestAnimationFrame(frame);

