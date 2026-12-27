import {mergeRigidParts} from './rigid-parts.js';
import {colors} from './appearance.js';
import {makeHistoricalFigure} from './figura-historica.js?v=tripo-walk-1';
import {ALTILLO_FLOOR} from './altillo-historico.js?v=balcon-2';

const finite=(v,fallback)=>Number.isFinite(v)?v:fallback;
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

// Yaw cero apunta al este (+X), y aumenta hacia el sur (+Z).
export function createCentroPresencia(T,scene,container,{createMounted,figures={}, maxDistance=140}={}) {
  const layer=document.createElement('div');
  layer.className='centro-presencia-labels';
  layer.setAttribute('aria-hidden','true');
  layer.style.cssText='position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:3';
  container.append(layer);
  const group=new T.Group();group.name='Visitantes';scene.add(group);
  const entries=new Map(),templates=new Map(),projected=new T.Vector3();
  const sphere=new T.SphereGeometry(1,8,6),cylinder=new T.CylinderGeometry(1,1,1,7);
  const mats=new Map();
  const material=color=>{
    if(!mats.has(color)) mats.set(color,new T.MeshLambertMaterial({color}));
    return mats.get(color);
  };
  function template(look,riding) {
    const key=(look.sex==='mujer'?'mujer':'hombre')+':'+(colors[look.color]?look.color:'verde')+':'+(look.horse||'castano')+':'+riding;
    if(templates.has(key)) return templates.get(key);
    const root=new T.Group(),person=new T.Group();
    function part(parent,geo,color,x,y,z,a,b,c) {
      const o=new T.Mesh(geo,material(color));o.position.set(x,y,z);o.scale.set(a,b,c);parent.add(o);return o;
    }
    const cloth=colors[look.color]||colors.verde;
    part(person,sphere,cloth,0,1.02,0,.16,.33,.22);
    part(person,sphere,0xb97e55,.015,1.46,0,.15,.19,.15);
    part(person,sphere,0x493328,-.045,1.55,0,.14,.12,.15);
    if(look.sex==='mujer') {
      part(person,sphere,0x493328,-.15,1.43,0,.07,.17,.07);
      part(person,cylinder,cloth,0,.76,0,.23,.32,.23);
    }
    part(person,cylinder,0xb69a65,.01,1.62,0,.27,.035,.27);
    part(person,cylinder,0xb69a65,.01,1.69,0,.15,.14,.15);
    for(const s of [-1,1]) {
      part(person,cylinder,0x51483b,0,.47,s*.105,.075,.75,.075);
      part(person,sphere,0x593827,.05,.12,s*.105,.15,.075,.085);
      const arm=part(person,cylinder,cloth,0,1.03,s*.25,.065,.42,.065);
      arm.rotation.x=-s*.18;
      part(person,sphere,0xb97e55,0,.81,s*.29,.07,.09,.07);
    }
    root.add(person);
    if(riding) {
      const coat=({castano:0x95502c,bayo:0xc19452,morcillo:0x45414a,alazan:0xb65d36})[look.horse]||0x89512f, dark=0x473126;
      part(root,sphere,coat,0,1.02,0,.72,.35,.34);
      const neck=part(root,cylinder,coat,.52,1.30,0,.20,.65,.20);neck.rotation.z=-.48;
      part(root,sphere,coat,.74,1.56,0,.32,.21,.19);
      part(root,sphere,dark,.98,1.48,0,.14,.15,.17);
      part(root,sphere,dark,.61,1.64,0,.11,.12,.13);
      for(const x of [-.46,.46]) for(const z of [-.20,.20]) {
        part(root,cylinder,coat,x,.52,z,.075,.93,.075);
        part(root,sphere,dark,x+.025,.09,z,.11,.09,.09);
      }
      const tail=part(root,cylinder,dark,-.68,.89,0,.075,.65,.075);tail.rotation.z=-.36;
      person.position.y=.82;person.scale.setScalar(.86);
    }
    mergeRigidParts(root);
    templates.set(key,root);return root;
  }
  let self='',visitors=[];
  let elapsed=0;
  function removeEntry(e) {
    group.remove(e.root);e.label.remove();
    e.root.traverse(o=>{if(o.userData.figureAccent) {o.geometry.dispose();o.material.dispose();}});
  }
  function update(data,id) {visitors=Array.isArray(data)?data:[];self=id||'';}
  function render(camera,dt=0) {
    elapsed+=Math.max(0,Math.min(dt,.1));
    const active=new Set(),blend=1-Math.exp(-Math.max(0,Math.min(dt,.1))*8);
    camera.updateMatrixWorld();
    for(const p of visitors) {
      if(!p || !p.id || p.id===self || !Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
      const y=finite(p.y,p.area==='balcony'?ALTILLO_FLOOR:0);
      const distance=camera.position.distanceTo(projected.set(p.x,y,p.z));
      if(distance>maxDistance) continue;
      active.add(p.id);
      const look=p.appearance||{},riding=!!p.riding;
      const signature=JSON.stringify([look.sex,look.color,look.horse,riding]);
      let e=entries.get(p.id);
      if(!e || e.signature!==signature) {
        if(e) removeEntry(e);
        const custom=riding && createMounted ? createMounted(p) : null;
        const figure=!riding?makeHistoricalFigure(figures[look.sex==='mujer'?'mujer':'hombre'],look):null;
        const visual=custom?.root||custom||figure?.root||template(look,riding).clone(true);
        const root=new T.Group();root.add(visual);group.add(root);
        root.position.set(p.x,y,p.z);
        const label=document.createElement('span');
        label.style.cssText='position:absolute;transform:translate(-50%,-100%);white-space:nowrap;background:#27382ee8;color:#fff2d7;border:1px solid #c5a675;border-radius:1rem;padding:.15rem .5rem;font:600 12px system-ui,sans-serif';
        layer.append(label);
        e={root,label,signature,height:custom?.height||(riding?2.55:1.92),animate:custom?.update,figure};
        entries.set(p.id,e);
      }
      const target=projected.set(p.x,y,p.z);
      const moving=e.root.position.distanceTo(target)>.04;
      if(e.root.position.distanceTo(target)>30) e.root.position.copy(target);
      else e.root.position.lerp(target,blend);
      const yaw=finite(p.yaw,0);
      e.root.rotation.y+=angleDelta(e.root.rotation.y,-yaw)*blend;
      e.animate?.(dt);
      e.figure?.update(elapsed*7,moving?1:0);
      e.label.textContent=String(p.name||'Visitante').slice(0,24);
      projected.copy(e.root.position);projected.y+=e.height;projected.project(camera);
      const visible=projected.z>-1 && projected.z<1 && Math.abs(projected.x)<.95 && Math.abs(projected.y)<.95;
      e.label.hidden=!visible;
      if(visible) {e.label.style.left=(projected.x*.5+.5)*100+'%';e.label.style.top=(-projected.y*.5+.5)*100+'%';}
    }
    for(const [id,e] of entries) if(!active.has(id)) {
      removeEntry(e);entries.delete(id);
    }
  }
  function dispose() {
    scene.remove(group);layer.remove();entries.clear();
    // Las geometrías combinadas se comparten entre clones.
    const geometries=new Set([sphere,cylinder]);
    for(const root of templates.values()) root.traverse(o=>{if(o.isMesh)geometries.add(o.geometry);});
    geometries.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());templates.clear();
  }
  return {update,render,dispose};
}
