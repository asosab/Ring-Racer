import {loteRect,lotesCruzan,indiceLotes} from './centro-lotes.js';
import {colocarEsquinas} from './centro-esquinas.js';
import {crearPlaza24,geometriaPalma} from './plaza-24.js';
// Escenografía estática del centro. Coordenadas locales en metros, X este y Z sur.
// Los modelos opcionales son Object3D ya cargados (por ejemplo, escenas de GLB de Tripo).
const LANDMARKS = {
  'plaza-24-de-septiembre': {type:'plaza', width:90, depth:90},
  'parque-el-arenal': {type:'laguna', width:150, depth:105},
  'plazuela-colon': {type:'plazuela', width:50, depth:50},
  'plazuela-6-de-agosto': {type:'plazuela', width:50, depth:50},
  'plazuela-callejas': {type:'plazuela', width:45, depth:45},
  'plaza-nuflo-de-chavez': {type:'plazuela', width:100, depth:100}
};
const WALLS = [0xd9ad79,0xe4c99a,0xc99974,0xe2ba88,0xc68e73,0xd8c6a0];
const ROOFS = [0x985640,0xa65f44,0x89523e];
const point = p => Array.isArray(p) ? {x:p[0],z:p[1]} : p;
const finitePoint = p => p && Number.isFinite(p.x) && Number.isFinite(p.z);
const hash = n => { const x=Math.sin(n*127.1+311.7)*43758.5453; return x-Math.floor(x); };
// La parcela conserva su variante al recargar o recorrer la ciudad en otro orden.
export function varianteFachada(x,z) {
  const a=Math.round(x*10),b=Math.round(z*10);
  let h=Math.imul(a,0x45d9f3b)^Math.imul(b,0x27d4eb2d);
  h=Math.imul(h^(h>>>16),0x45d9f3b);
  return ((h^(h>>>16))>>>0)%4;
}
const inside = (x,z,polygon) => {
  let yes=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
    const a=point(polygon[i]), b=point(polygon[j]);
    if((a.z>z)!==(b.z>z) && x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x) yes=!yes;
  }
  return yes;
};
function transform(x,z,yaw,dx,dz) {
  return [x+Math.cos(yaw)*dx+Math.sin(yaw)*dz,z-Math.sin(yaw)*dx+Math.cos(yaw)*dz];
}
function roofGeometry(T) {
  // Techo a dos aguas, con aleros y extremos cerrados.
  const v=[-.5,0,-.5, .5,0,-.5, 0,1,-.5, -.5,0,.5, 0,1,.5, .5,0,.5];
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));
  g.setIndex([0,2,1,3,5,4,0,3,4,0,4,2,1,2,4,1,4,5,0,1,5,0,5,3]);
  const flat=g.toNonIndexed(); flat.computeVertexNormals(); return flat;
}
function makeResources(T,photos={}) {
  const geometries={
    box:new T.BoxGeometry(1,1,1),
    frond:geometriaPalma(T),
    leaf:new T.IcosahedronGeometry(.5,1),
    trunk:new T.CylinderGeometry(.38,.5,1,7),
    column:new T.CylinderGeometry(.5,.5,1,8),
    crown:new T.IcosahedronGeometry(.5,0),
    roof:roofGeometry(T)
  };
  const materials={};
  for(const [key,texture] of Object.entries(photos)) {
    geometries['photo'+key]=new T.PlaneGeometry(1,1);
    materials['photo'+key]=new T.MeshLambertMaterial({map:texture,side:T.DoubleSide});
  }
  return {geometries,materials,material:new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide})};
}
function makeBatches(T, group, resources) {
  const {geometries,materials,material}=resources;
  const batches=new Map(), dummy=new T.Object3D();
  function add(shape,color,x,y,z,sx,sy,sz,yaw=0) {
    if(!batches.has(shape)) batches.set(shape,{shape,matrices:[],colors:[]});
    dummy.position.set(x,y,z); dummy.rotation.set(0,yaw,0);
    dummy.scale.set(sx,sy,sz); dummy.updateMatrix();
    batches.get(shape).matrices.push(dummy.matrix.clone());
    batches.get(shape).colors.push(color);
  }
  function finish() {
    for(const {shape,matrices,colors} of batches.values()) {
      const mesh=new T.InstancedMesh(geometries[shape],materials[shape]||material,matrices.length);
      matrices.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(colors[i]));});
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true; group.add(mesh);
    }
  }
  return {add,finish};
}
function placeModel(T, group, source, x,z,yaw,width,depth,height) {
  const bounds=new T.Box3().setFromObject(source);
  if(bounds.isEmpty()) return false;
  const size=bounds.getSize(new T.Vector3());
  if(size.x<=0 || size.y<=0 || size.z<=0) return false;
  const center=bounds.getCenter(new T.Vector3());
  const root=new T.Group(), fitted=new T.Group();
  // Conserva las proporciones del modelo y apoya su base en el suelo.
  const scale=Math.min(width/size.x,depth/size.z,height/size.y);
  fitted.scale.setScalar(scale);
  fitted.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
  fitted.add(source.clone(true)); root.add(fitted);
  root.position.set(x,.04,z); root.rotation.y=yaw; group.add(root); return true;
}
function staticModel(T,source) {
  // Las mallas rígidas se reutilizan mediante instancias, incluso si el GLB tiene varios nodos.
  const root=source.clone(true);
  root.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(root);
  if(bounds.isEmpty()) return null;
  const size=bounds.getSize(new T.Vector3()), center=bounds.getCenter(new T.Vector3());
  if(size.x<=0 || size.y<=0 || size.z<=0) return null;
  const parts=[];
  let supported=true;
  root.traverse(o=>{
    if(!o.isMesh) return;
    if(o.isSkinnedMesh || o.isInstancedMesh || o.morphTargetInfluences?.length) supported=false;
    else parts.push({geometry:o.geometry,material:o.material,matrix:o.matrixWorld.clone()});
  });
  return supported && parts.length ? {size,center,minY:bounds.min.y,parts} : null;
}
function addModelInstance(T,chunk,template,x,z,yaw,w,d,h,tint=0xffffff) {
  if(!chunk.models.has(template)) chunk.models.set(template,[]);
  const scale=new T.Vector3(w/template.size.x,h/template.size.y,d/template.size.z);
  const fitted=new T.Matrix4().compose(
    new T.Vector3(-template.center.x*scale.x,-template.minY*scale.y,-template.center.z*scale.z),
    new T.Quaternion(),scale);
  const placement=new T.Matrix4().compose(new T.Vector3(x,.04,z),
    new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw),new T.Vector3(1,1,1));
  chunk.models.get(template).push({matrix:placement.multiply(fitted),tint});
}
function finishModelInstances(T,chunk) {
  for(const [template,matrices] of chunk.models) for(const part of template.parts) {
    const mesh=new T.InstancedMesh(part.geometry,part.material,matrices.length);
    matrices.forEach(({matrix,tint},i)=>{
      mesh.setMatrixAt(i,new T.Matrix4().multiplyMatrices(matrix,part.matrix));
      mesh.setColorAt(i,new T.Color(tint));
    });
    mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;chunk.near.add(mesh);
  }
}
function facade(batch, f, index, detail=true) {
  const {x,z}=f, yaw=f.rotation||0, w=f.width||10, d=f.depth||8, h=f.height||5.4;
  const style=f.style??Math.floor(hash(index+1)*3);
  const wall=[0xd9ad79,0xe4c99a,0xe2ba88,0xd8c6a0][style%4];
  const roof=ROOFS[Math.floor(hash(index+7)*ROOFS.length)];
  function part(shape,color,lx,y,lz,sx,sy,sz,turn=0) {
    const [px,pz]=transform(x,z,yaw,lx,lz);
    batch.add(shape,color,px,y,pz,sx,sy,sz,yaw+turn);
  }
  part('box',wall,0,h/2,0,w,h,d);
  // A distancia solo hacen falta el volumen y el techo.
  if(style===3) {
    part('box',0xd1aa8b,0,h+.12,0,w+.3,.25,d+.3);
    part('box',wall,0,h+.52,d/2,w,.8,.25);
  } else part('roof',roof,0,h,0,d+.65,1.25,w+.65,Math.PI/2);
  if(!detail) return;
  part('box',0xb89d7c,0,.16,0,w+.12,.32,d+.12);
  part('box',0xe5cfaa,0,h-.14,0,w+.35,.27,d+.35);
  // La cumbrera corre a lo largo de la fachada.
  const front=d/2+.035;
  part('box',0x654431,0,1.15,front,.95,2.3,.09);
  const count=Math.max(1,Math.floor(w/3.4));
  for(let i=0;i<count;i++) {
    const lx=(i-(count-1)/2)*w/(count+.6);
    if(Math.abs(lx)<1.1) continue;
    part('box',0xe6cfa7,lx,1.95,front,.98,1.55,.12);
    part('box',0x526052,lx,1.95,front+.08,.71,1.25,.08);
  }
  if(style===0 || style===1 || style===2) {
    // Corredor de columnas y alero, típico de las casas del centro.
    part('box',roof,0,3.08,front+.64,w+.35,.18,1.55);
    for(let i=0;i<4;i++) {
      const lx=(i/3-.5)*(w-.3);
      part('column',0xd9c19a,lx,1.5,front+1.18,.17,3,.17);
    }
  }
  if(style===2) {
    part('box',0xe5cfaa,0,h*.61,front+.12,w+.15,.18,.45);
    for(let i=0;i<3;i++) {
      const lx=(i-1)*w/3.5;
      part('box',0x654431,lx,h*.79,front+.04,.85,.9,.09);
    }
  }
  if(style===3) {
    part('box',0xd7aa90,0,.55,front,w,1.1,.12);
    part('box',0xe5cfaa,0,h+.08,0,w+.3,.3,d+.3);
  }
}
function landmark(batch, T, group, item, spec, models, evitarObstaculos) {
  const {x,z}=item, w=item.width||spec.width, d=item.depth||spec.depth, yaw=item.rotation||0;
  if(models[item.id] && placeModel(T,group,models[item.id],x,z,yaw,w,d,item.modelHeight||Math.max(w,d)*2)) return;
  const polygon=(item.polygon||[]).map(point).filter(finitePoint);
  function part(shape,color,lx,y,lz,sx,sy,sz,turn=0) {
    const [px,pz]=transform(x,z,yaw,lx,lz);
    batch.add(shape,color,px,y,pz,sx,sy,sz,yaw+turn);
  }
  const fits=(lx,lz) => {
    if(polygon.length<3) return Math.abs(lx)<w/2-1 && Math.abs(lz)<d/2-1;
    const [px,pz]=transform(x,z,yaw,lx,lz); return inside(px,pz,polygon);
  };
  if(polygon.length>=3) {
    const shape=new T.Shape();
    polygon.forEach((p,i)=>shape[i?'lineTo':'moveTo'](p.x,-p.z));
    const ground=new T.Mesh(new T.ShapeGeometry(shape),new T.MeshLambertMaterial({color:0x84965d,side:T.DoubleSide}));
    ground.rotation.x=-Math.PI/2; ground.position.y=.035; group.add(ground);
  } else part('box',0x84965d,0,.015,0,w,.04,d);
  function path(lx,lz,sx,sz) {
    // Los tramos cortos se recortan contra el contorno real.
    if(fits(lx,lz) && fits(lx-sx/2,lz-sz/2) && fits(lx+sx/2,lz+sz/2))
      part('box',0xc7ae83,lx,.055,lz,sx,.035,sz);
  }
  const step=5;
  for(let lx=-w/2+step/2;lx<w/2;lx+=step) path(lx,0,step,3);
  for(let lz=-d/2+step/2;lz<d/2;lz+=step) path(0,lz,3,step);
  if(spec.type==='plaza') {
    const reach=Math.min(w,d)*.64;
    for(const a of [Math.PI/4,Math.PI*3/4,Math.PI*5/4,Math.PI*7/4]) {
      for(let r=5;r<reach;r+=step) {
        const lx=Math.sin(a)*r,lz=Math.cos(a)*r;
        if(fits(lx-3,lz-3) && fits(lx+3,lz+3))
          part('box',0xc7ae83,lx,.057,lz,2.4,.035,step+.1,a);
      }
    }
  }
  if(spec.type==='laguna') {
    if(fits(0,-d*.21)) {
      part('column',0x9e9273,0,.065,-d*.21,w*.48,.10,d*.24);
      part('column',0x658e83,0,.13,-d*.21,w*.44,.06,d*.21);
    }
  } else if(spec.type==='plaza') {
    part('box',0xb0a389,0,.22,0,4,.4,4);
    part('box',0xc7b595,0,1.15,0,2.3,1.6,2.3);
    part('column',0x635b49,0,2.7,0,.72,1.6,.72);
    part('crown',0x635b49,0,3.55,0,.65,.75,.65);
  } else if(fits(0,0)) {
    part('column',0xb3a285,0,.22,0,3,.4,3);
    part('column',0x758f83,0,.46,0,2.5,.08,2.5);
  }
  if(spec.type==='plaza' && models.kiosco) {
    // Ubicación esquemática ajustable en el registro de la plaza.
    const [lx,lz]=item.kioscoOffset||[w*.25,d*.22];
    if(fits(lx,lz)) {
      const [px,pz]=transform(x,z,yaw,lx,lz);
      placeModel(T,group,models.kiosco,px,pz,yaw,7,7,6);
    }
  }
  // Bancos y faroles junto a los paseos principales.
  for(let lx=-w/2+7;lx<w/2-5;lx+=13) for(const lz of [-4.2,4.2]) {
    const [px,pz]=transform(x,z,yaw,lx,lz);
    if(evitarObstaculos(px,pz) || !fits(lx-2,lz-1) || !fits(lx+2,lz+1)) continue;
    if(spec.type==='laguna' && Math.abs(lx)<w*.27 && Math.abs(lz+d*.21)<d*.15) continue;
    part('box',0x79553b,lx,.55,lz,1.8,.14,.42);
    part('box',0x79553b,lx,.87,lz+.18,1.8,.4,.10);
    for(const dx of [-.65,.65]) part('box',0x575347,lx+dx,.26,lz,.13,.5,.3);
    part('column',0x514f43,lx+2,1.5,lz,.10,3,.10);
    part('crown',0xe8ce8e,lx+2,3.05,lz,.42,.55,.42);
  }
  for(let lx=-w/2+5;lx<w/2-3;lx+=8) for(let lz=-d/2+5;lz<d/2-3;lz+=8) {
    const [px,pz]=transform(x,z,yaw,lx,lz);
    if(evitarObstaculos(px,pz) || Math.abs(lx)<4 || Math.abs(lz)<4 || !fits(lx,lz)) continue;
    if(spec.type==='laguna' && Math.abs(lx)<w*.27 && Math.abs(lz+d*.21)<d*.15) continue;
    const seed=hash(lx*17+lz*31), h=3.6+seed*2;
    part('trunk',0x806348,lx,h/2,lz,.36,h,.36);
    if(seed>.48) {
      for(let j=0;j<4;j++) {
        const a=j*Math.PI/2;
        part('crown',0x617d43,lx+Math.sin(a)*.65,h,lz+Math.cos(a)*.65,1.05,.42,1.9,a);
      }
    } else part('crown',0x70864c,lx,h,lz,3.1,2.6,3.1);
  }
}
function cornerFacade(batch,f,detail) {
  const yaw=f.rotation||0,w=f.width,d=f.depth,h=f.height;
  const warm=f.cornerStyle===1,wall=warm?0xd6a16e:0xd7c5a7,roof=warm?0x92543b:0x985a42;
  function part(shape,color,lx,y,lz,sx,sy,sz,turn=0) {
    const [x,z]=transform(f.x,f.z,yaw,lx,lz);
    batch.add(shape,color,x,y,z,sx,sy,sz,yaw+turn);
  }
  part('box',0xb59b7d,0,.06,0,w,.12,d);
  part('box',wall,.8,h*.34,-.8,w-1.6,h*.68,d-1.6);
  part('roof',roof,.8,h*.68,-.8,d-1.1,h*.25,w-1.1,Math.PI/2);
  if(!detail) return;
  for(let t=-.4;t<=.41;t+=.2) {
    part('column',0xd8b993,t*w,h*.32,d/2-.18,.25,h*.64,.25);
    part('column',0xd8b993,-w/2+.18,h*.32,t*d,.25,h*.64,.25);
  }
  part('box',roof,0,h*.65,d/2-.55,w,.22,1.25);
  part('box',roof,-w/2+.55,h*.65,0,1.25,.22,d);
  for(const t of [-.28,0,.28]) {
    part('box',0x594535,t*w,1.55,d/2-1.58,1.1,3.1,.09);
    part('box',0x594535,-w/2+1.58,1.55,t*d,.09,3.1,1.1);
  }
}
export function createCentroEscenarios(T, scene, {landmarks=[], facades=[], models={}, evitarObstaculos=()=>false}={}) {
  const group=new T.Group(); group.name='Centro histórico'; scene.add(group);
  const resources=makeResources(T,models.facadeTextures), batch=makeBatches(T,group,resources);
  const templates=new Map();
  landmarks.forEach(item=>{
    if(!finitePoint(item)) return;
    const spec=LANDMARKS[item.id]||{type:'plazuela',width:40,depth:40};
    if(item.id==='plaza-24-de-septiembre' && item.polygon?.length>=3)
      crearPlaza24(T,group,batch,item,models,inside);
    else landmark(batch,T,group,item,spec,models,evitarObstaculos);
  });
  const chunks=new Map(), chunkSize=180;
  const hasVariants=Object.keys(models).some(k=>/^facade-[0-3]$/.test(k));
  facades.forEach((f,i)=>{
    if(!finitePoint(f)) return;
    const model=f.esquina ? models['corner-'+f.cornerStyle] :
      models[f.model||('facade-'+(f.style??0))]||(hasVariants?null:models.facade);
    const cx=Math.floor(f.x/chunkSize),cz=Math.floor(f.z/chunkSize),key=cx+','+cz;
    if(!chunks.has(key)) {
      const near=new T.Group(),far=new T.Group();
      group.add(near,far);
      near.visible=false;
      chunks.set(key,{near,far,models:new Map(),x:(cx+.5)*chunkSize,z:(cz+.5)*chunkSize,
        detailed:makeBatches(T,near,resources),simple:makeBatches(T,far,resources)});
    }
    const chunk=chunks.get(key);
    if(model && !templates.has(model)) templates.set(model,staticModel(T,model));
    const template=model && templates.get(model);
    if(f.esquina) {
      if(template) {
        addModelInstance(T,chunk,template,f.x,f.z,f.rotation||0,f.width,f.depth,f.height);
        chunk.detailed.add('box',0xb59b7d,f.x,.06,f.z,f.width,.12,f.depth,f.rotation||0);
      } else cornerFacade(chunk.detailed,f,true);
      cornerFacade(chunk.simple,f,false);
      return;
    }
    // Los muros medianeros cierran los espacios entre casas y el fondo de cada parcela.
    const yaw=f.rotation||0,w=f.width||16,d=f.depth||10;
    for(const batch of [chunk.detailed,chunk.simple]) {
      function wall(lx,lz,sx,sz) {
        const [x,z]=transform(f.x,f.z,yaw,lx,lz);
        batch.add('box',0xb89775,x,.65,z,sx,1.3,sz,yaw);
        if(batch===chunk.detailed) batch.add('box',0xd0af88,x,1.32,z,sx+.06,.12,sz+.06,yaw);
      }
      wall(-w/2,0,.18,d);wall(w/2,0,.18,d);wall(0,-d/2,w,.18);
    }
    // El frente escaneado ocupa la parte delantera del solar. El volumen posterior
    // completa la casa y mantiene cerrada la manzana desde las calles laterales.
    if(template) {
      const batch=chunk.detailed,h=f.height||8;
      const wall=[0xd3b894,0xd4c3a7,0xe0cbb0,0xc5aa90][(f.style??0)%4];
      const roof=ROOFS[(f.style??0)%ROOFS.length];
      function part(shape,color,lx,y,lz,sx,sy,sz,turn=0) {
        const [x,z]=transform(f.x,f.z,yaw,lx,lz);
        batch.add(shape,color,x,y,z,sx,sy,sz,yaw+turn);
      }
      part('box',0xb59b7d,0,.06,0,w,.12,d);
      part('box',wall,0,h*.35,-1.6,w-.12,h*.70,d-3.2);
      // Respaldo de los vanos que la reconstrucción fotográfica deja abiertos.
      const backing=(d-3.2)/2-1.6+.015;
      part('box',wall,0,h*.34,backing,w-.16,h*.68,.18);
      if(models.facadeTextures?.[f.style]) {
        part('photo'+f.style,0xffffff,0,h*.34,d/2-Math.min(4,d*.4)*.40,w-.18,h*.68,1);
      } else {
        part('box',0x574032,0,1.55,backing+.11,1.35,3.1,.08);
        for(const lx of [-w*.32,-w*.16,w*.16,w*.32]) {
          part('box',0xb99c7e,lx,2.25,backing+.11,1.22,1.85,.09);
          part('box',0x594638,lx,2.25,backing+.17,.94,1.56,.08);
        }
      }
      if(f.style===2 || f.style===3) {
        part('box',0xd0b092,0,h*.72,-1.6,w,.22,d-3.1);
        part('box',wall,0,h*.79,-d/2+.12,w,h*.14,.24);
      } else part('roof',roof,0,h*.70,-1.6,d-3.05,h*.27,w+.1,Math.PI/2);
    }
    const tints=[0xffffff,0xfff3e9,0xf1f5ff,0xf4faee,0xffeee9];
    const tint=tints[Math.floor(hash(f.x*.71+f.z*.37)*tints.length)];
    if(template) {
      const frontDepth=Math.min(4,d*.4);
      const [fx,fz]=transform(f.x,f.z,yaw,0,(d-frontDepth)/2);
      addModelInstance(T,chunk,template,fx,fz,yaw,w,frontDepth,f.height||8,tint);
    }
    else if(model && placeModel(T,chunk.near,model,f.x,f.z,f.rotation||0,f.width||10,f.depth||8,f.height||5.4)) {
      // Los modelos animados se clonan solo en las zonas cercanas.
    } else facade(chunk.detailed,f,i,true);
    facade(chunk.simple,f,i,false);
  });
  batch.finish();
  for(const c of chunks.values()) {c.detailed.finish();c.simple.finish();finishModelInstances(T,c);}
  // Llamar en cada frame con la cámara para activar detalle cerca del jugador.
  group.userData.update = camera=>{
    const p=camera.position;
    for(const c of chunks.values()) {
      const near=Math.hypot(p.x-c.x,p.z-c.z,p.y)<260;
      c.near.visible=near; c.far.visible=!near;
    }
  };
  return group;
}


// Las parcelas se alinean con cada tramo de calle y comparten sus límites laterales.
export function createFacadeLayout(roads, {landmarks=[], spacing=16, setback=1.5, depth=10, max=5000}={}) {
  const streets=indiceLotes(),occupied=indiceLotes(),segments=[];
  roads.forEach((road,id)=>{
    const pts=(road.points||[]).map(point).filter(finitePoint);
    for(let i=1;i<pts.length;i++) {
      const a=pts[i-1],b=pts[i],len=Math.hypot(b.x-a.x,b.z-a.z);
      if(len<.01) continue;
      const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len;
      const segment={a,b,len,dx,dz,id,order:segments.length,width:road.width||8};
      const rect=loteRect((a.x+b.x)/2,(a.z+b.z)/2,len,segment.width,Math.atan2(-dz,dx));
      streets.add(rect,segment);segments.push(segment);
    }
  });
  for(const l of landmarks) {
    if(!finitePoint(l)) continue;
    const polygon=(l.polygon||[]).map(point).filter(finitePoint);
    let rect;
    if(polygon.length>=3) {
      const xs=polygon.map(p=>p.x),zs=polygon.map(p=>p.z);
      const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
      rect=loteRect((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0);
    } else rect=loteRect(l.x,l.z,l.width||50,l.depth||50,l.yaw||0);
    occupied.add(rect);
  }
  const output=colocarEsquinas(segments,streets,occupied,{max,setback});
  let last=-1,next=spacing/2;
  for(const s of segments) {
    if(s.id!==last) {last=s.id;next=spacing/2;}
    for(let t=next;t<s.len;t+=spacing) {
      for(const side of [-1,1]) {
        if(output.length>=max) return output;
        const nx=-s.dz*side,nz=s.dx*side,offset=s.width/2+setback+depth/2;
        const x=s.a.x+s.dx*t+nx*offset,z=s.a.z+s.dz*t+nz*offset;
        const width=spacing-.10,rotation=Math.atan2(-nx,-nz);
        const rect=loteRect(x,z,width,depth,rotation);
        if(streets.query(rect).some(q=>q.value!==s && lotesCruzan(rect,q.rect,.02))) continue;
        if(occupied.query(rect).some(q=>lotesCruzan(rect,q.rect,.04))) continue;
        const i=output.length;
        output.push({x,z,width,depth,height:7.5+hash(i+29)*1.5,rotation,style:varianteFachada(x,z)});
        occupied.add(rect);
      }
    }
    const remainder=(s.len-next)%spacing;
    next=remainder<0?next-s.len:spacing-remainder;
  }
  return output;
}
