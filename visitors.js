import {loadWalkingSource} from './walking-models.js';
import {makeHistoricalFigure} from './figura-historica.js?v=tripo-walk-1';
import * as T from 'three';
import {colors} from './appearance.js';
import {mergeRigidParts} from './rigid-parts.js';
import {ALTILLO_FLOOR} from './altillo-historico.js?v=balcon-3';

const sphere=new T.SphereGeometry(1,8,6), cylinder=new T.CylinderGeometry(1,1,1,8);
const materials=new Map();
function mat(color) {
  if(!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color,roughness:.9}));
  return materials.get(color);
}
function figure(look) {
  const root=new T.Group(), cloth=colors[look?.color] || colors.verde;
  function part(geometry,color,x,y,z,a,b,c) {
    const mesh=new T.Mesh(geometry,mat(color)); mesh.position.set(x,y,z); mesh.scale.set(a,b,c); root.add(mesh); return mesh;
  }
  part(sphere,cloth,0,1.04,0,.22,.34,.15);
  part(sphere,0xb97e55,0,1.47,0,.15,.19,.15);
  part(sphere,0x493328,-.04,1.57,0,.15,.11,.15);
  if(look?.sex==='mujer') {
    part(sphere,0x493328,-.14,1.45,0,.07,.18,.07);
    part(cylinder,cloth,0,.76,0,.24,.32,.24);
  }
  part(cylinder,0xb69a65,0,1.62,0,.28,.035,.28);
  part(cylinder,0xb69a65,0,1.69,0,.15,.14,.15);
  for(const side of [-1,1]) {
    part(cylinder,0x51483b,side*.10,.47,0,.075,.75,.075);
    part(sphere,0x593827,side*.10,.12,.045,.085,.075,.15);
    const arm=part(cylinder,cloth,side*.25,1.04,0,.065,.42,.065); arm.rotation.z=side*.18;
    part(sphere,0xb97e55,side*.29,.82,0,.07,.09,.07);
  }
  mergeRigidParts(root);
  return root;
}

export function createVisitors(scene,container) {
  const people=new Map(), labels=new Map(), projected=new T.Vector3();
  const layer=document.createElement('div'); layer.className='visitor-labels'; layer.setAttribute('aria-hidden','true'); container.append(layer);
  let visitors=[], self='',elapsed=0;
  const sources={};
  for(const sex of ['hombre','mujer']) loadWalkingSource(sex).then(source=>{sources[sex]=source;}).catch(()=>{});
  function removeFigure(mesh) {
    scene.remove(mesh);
    mesh.traverse(o=>{if(o.userData.figureAccent){o.geometry.dispose();o.material.dispose();} else if(o.isMesh && !mesh.userData.walking && o.geometry!==sphere && o.geometry!==cylinder) o.geometry.dispose();});
  }
  function update(data,id) {visitors=data;self=id;}
  function label(key,name,x,y,z,camera,isSelf=false) {
    let node=labels.get(key);
    if(!node) {node=document.createElement('span');node.className='visitor-label';layer.append(node);labels.set(key,node);}
    node.textContent=name; node.classList.toggle('own-label',isSelf);
    projected.set(x,y,z).project(camera);
    const visible=projected.z>-1 && projected.z<1 && Math.abs(projected.x)<.94 && Math.abs(projected.y)<.91;
    node.hidden=!visible;
    if(visible) {node.style.left=(projected.x*.5+.5)*100+'%';node.style.top=(-projected.y*.5+.5)*100+'%';}
  }
  function render(camera,local,racing,racers,ownId,ownX,ownLane,lanes,dt) {
    elapsed+=Math.max(0,Math.min(dt,.1));
    const active=new Set(), labelKeys=new Set();
    const list=visitors.filter(p=>p.id!==self).flatMap(p=>{
      if(p.area!=='centro')return [p];
      const x=p.z-7,z=-7.55-p.x;
      if(x < -30 || x > 30 || z < -7.2 || z > 4.5)return [];
      const balcony=(p.y||0)>.5;
      return [{...p,x,z,area:balcony?'balcony':'street',riding:false}];
    });
    if(!racing) list.push({...local,id:self || 'local',name:local.name,appearance:local.appearance});
    const racingIds=new Set(racers.map(p=>p.id));
    for(const p of list) {
      if(p.riding || racingIds.has(p.race_player)) continue;
      active.add(p.id);
      const source=sources[p.appearance?.sex==='mujer'?'mujer':'hombre'];
      const look=JSON.stringify([p.appearance || {},!!source]);
      let entry=people.get(p.id);
      if(!entry || entry.look!==look) {
        if(entry) removeFigure(entry.mesh);
        const walker=makeHistoricalFigure(source,p.appearance);
        const mesh=walker?.root||figure(p.appearance);mesh.userData.walking=!!walker;
        scene.add(mesh);entry={mesh,look,walker,lastX:p.x,lastZ:p.z,activeUntil:0};people.set(p.id,entry);
        mesh.position.set(p.x,p.y??(p.area==='balcony'?ALTILLO_FLOOR:0),p.z);
      }
      const y=p.y??(p.area==='balcony'?ALTILLO_FLOOR:0), t=p.id===(self || 'local')?1:1-Math.exp(-dt*7);
      entry.mesh.position.lerp(new T.Vector3(p.x,y,p.z),t);
      const dx=p.x-entry.lastX,dz=p.z-entry.lastZ;
      if(Math.hypot(dx,dz)>.001) {entry.activeUntil=elapsed+.18;entry.mesh.rotation.y=entry.walker?-Math.atan2(dz,dx):Math.PI/2;}
      else if(!entry.walker) entry.mesh.rotation.y=Math.PI/2;
      entry.lastX=p.x;entry.lastZ=p.z;
      entry.walker?.update(elapsed*7,elapsed<entry.activeUntil?1:0);
      labelKeys.add('v'+p.id); label('v'+p.id,p.name,entry.mesh.position.x,y+1.98,entry.mesh.position.z,camera,p.id===self);
    }
    for(const [id,entry] of people) if(!active.has(id)) {removeFigure(entry.mesh);people.delete(id);}
    racers.forEach((p,i)=>{
      const mine=p.id===ownId && racing;
      const key='r'+p.id;labelKeys.add(key);
      label(key,p.name,mine?ownX:p.x,2.83,mine?ownLane:(lanes[i]??0),camera,mine);
    });
    for(const [key,node] of labels) if(!labelKeys.has(key)) {node.remove();labels.delete(key);}
  }
  return {update,render};
}
