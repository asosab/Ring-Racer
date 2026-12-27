import * as T from 'three';
import {mergeRigidParts} from './rigid-parts.js';

export const ALTILLO_RISE=1.72;
export const ALTILLO_FLOOR=2.56;
export const ALTILLO_HEIGHT=6.27;
export const ALTILLO_BACK=1.45, ALTILLO_FRONT=3.55;
const START=-8.75, LANDING=-7.65, DECK=-4.2, END=8.7, COUNT=16;
const RUN=(DECK-LANDING)/(COUNT-1), RISE=ALTILLO_FLOOR/COUNT;

export function altilloLocal(x,z,frame='game') {
  return frame==='centro' ? [z-7,1-x] : [x,z+8.55];
}
export function altilloWorld(u,v,frame='game') {
  return frame==='centro' ? [1-v,7+u] : [u,v-8.55];
}
export function altilloSurface(u,v) {
  if(v<ALTILLO_BACK || v>ALTILLO_FRONT || u<START || u>END) return null;
  if(u>=DECK) return ALTILLO_FLOOR;
  const step=u<LANDING?0:Math.min(COUNT-1,1+Math.floor((u-LANDING)/RUN));
  return (step+1)*RISE;
}
export function altilloGroundBlocked(u,v) {
  return u>=START-.02 && u<=END+.02 && v>=-6.15 && v<=ALTILLO_FRONT;
}
export function altilloHeight(x,z,frame='game') {
  const [u,v]=altilloLocal(x,z,frame);
  return altilloSurface(u,v)??0;
}
export function moveAltillo(x,z,dx,dz,frame,groundAllowed,foot=true) {
  const [u,v]=altilloLocal(x,z,frame), y=altilloSurface(u,v)??0;
  function valid(nx,nz) {
    const [a,b]=altilloLocal(nx,nz,frame), h=altilloSurface(a,b);
    if(h!==null) return foot && Math.abs(h-y)<=RISE+.025;
    // El acceso conecta el primer peldaño con la acera.
    if(a>=START && a<=LANDING && b>ALTILLO_FRONT && b<=4.2)
      return foot && y<=RISE+.025;
    return y<=RISE+.025 && !altilloGroundBlocked(a,b) && groundAllowed(nx,nz);
  }
  if(valid(x+dx,z+dz)) return [x+dx,z+dz];
  if(valid(x+dx,z)) return [x+dx,z];
  if(valid(x,z+dz)) return [x,z+dz];
  return [x,z];
}

// La fachada de Tripo queda detrás del corredor. El corredor y los peldaños
// comparten cotas y ocupan el solar de la casa.
export function createAltilloBase() {
  const root=new T.Group();
  const plaster=new T.MeshLambertMaterial({color:0xdacdb4});
  const stone=new T.MeshLambertMaterial({color:0xb3a18a});
  const wood=new T.MeshStandardMaterial({color:0x735039,roughness:.88});
  const tile=new T.MeshStandardMaterial({color:0x975137,roughness:.9});
  function box(mat,x,y,z,w,h,d,parent=root) {
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
    mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  function rail(a,b,thick=.085) {
    const from=new T.Vector3(...a),to=new T.Vector3(...b),delta=to.clone().sub(from);
    const mesh=new T.Mesh(new T.BoxGeometry(thick,delta.length(),thick),wood);
    mesh.position.copy(from).addScaledVector(delta,.5);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());root.add(mesh);
  }
  box(plaster,0,ALTILLO_RISE/2,-2.3,17.35,ALTILLO_RISE,7.6);
  box(stone,0,.10,-2.3,17.5,.20,7.7);
  box(stone,(DECK+END)/2,ALTILLO_FLOOR-.10,(ALTILLO_BACK+ALTILLO_FRONT)/2,
    END-DECK,.20,ALTILLO_FRONT-ALTILLO_BACK);
  // El muro bajo queda dentro del solar, bajo el borde del balcón.
  box(plaster,(DECK+END)/2,(ALTILLO_FLOOR-.2)/2,ALTILLO_FRONT-.19,
    END-DECK,ALTILLO_FLOOR-.2,.30);
  box(stone,(DECK+END)/2,.12,ALTILLO_FRONT-.19,END-DECK,.24,.36);
  for(let i=0;i<COUNT;i++) {
    const a=i===0?START:LANDING+(i-1)*RUN,b=i===0?LANDING:LANDING+i*RUN,h=(i+1)*RISE;
    box(plaster,(a+b)/2,(h-.045)/2,(ALTILLO_BACK+ALTILLO_FRONT)/2,b-a,h-.045,ALTILLO_FRONT-ALTILLO_BACK);
    box(stone,(a+b)/2,h-.025,(ALTILLO_BACK+ALTILLO_FRONT)/2,b-a,.05,ALTILLO_FRONT-ALTILLO_BACK);
  }
  // Barandas del tramo de escalera, con una entrada libre en el primer peldaño.
  for(const v of [ALTILLO_BACK+.08,ALTILLO_FRONT-.08]) {
    rail([LANDING,RISE*2+.92,v],[DECK,ALTILLO_FLOOR+.92,v]);
    for(let i=1;i<COUNT;i+=3) {
      const u=LANDING+(i-.5)*RUN,h=(i+1)*RISE;
      box(wood,u,h+.44,v,.07,.88,.07);
    }
  }
  const front=ALTILLO_FRONT-.08;
  const rails=new T.Group();rails.name='baranda-procedural';root.add(rails);
  const top=box(wood,(DECK+END)/2,ALTILLO_FLOOR+.92,front,END-DECK,.085,.085,rails);
  box(wood,(DECK+END)/2,ALTILLO_FLOOR+.14,front,END-DECK,.065,.065,rails);
  for(let u=DECK;u<=END;u+=.27) box(wood,u,ALTILLO_FLOOR+.52,front,.055,.78,.055,rails);
  for(const u of [DECK,END]) box(wood,u,ALTILLO_FLOOR+.47,front,.13,.94,.13);
  rail([END,ALTILLO_FLOOR+.92,ALTILLO_BACK],[END,ALTILLO_FLOOR+.92,front]);
  for(let v=ALTILLO_BACK;v<front;v+=.26) box(wood,END,ALTILLO_FLOOR+.46,v,.055,.92,.055);
  // El alero protege el balcón. Los horcones quedan sobre el borde del corredor.
  const roof=box(tile,(START+END)/2,5.72,2.62,END-START+.5,.16,2.55);
  roof.rotation.x=.24;
  const clay=[0x99543a,0xa65b3e,0x88472f,0x9e5035].map(color=>
    new T.MeshStandardMaterial({color,roughness:.93}));
  const barrel=new T.CylinderGeometry(.125,.14,.46,8,1,true,Math.PI/2,Math.PI);
  for(let i=0,u=START-.15;u<END+.2;u+=.245,i++) {
    for(let j=0;j<6;j++) {
      const v=1.53+j*.425;
      const y=5.72-(v-2.62)*Math.tan(.24)+.075;
      const piece=new T.Mesh(barrel,clay[(i*7+j*3+Math.floor(i/4))%clay.length]);
      piece.position.set(u,y,v);piece.rotation.x=Math.PI/2+.24;root.add(piece);
    }
  }
  for(let u=DECK+.12;u<=END;u+=2.1) box(wood,u,4.02,front,.15,2.9,.15);
  box(wood,(START+END)/2,5.37,front,END-START,.16,.18);
  mergeRigidParts(root);
  return root;
}

// Los paneles de madera de Tripo se ajustan a los tramos rectos de la baranda.
export function addAltilloTripoRails(root,source) {
  if(!source) return;
  const model=new T.Group();model.rotation.y=Math.PI/2;model.add(source.clone(true));
  model.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  if(!size.x || !size.y || !size.z) return;
  const fallback=root.getObjectByName('baranda-procedural');
  if(fallback) fallback.visible=false;
  const count=6,width=(END-DECK)/count;
  for(let i=0;i<count;i++) {
    const panel=new T.Group(),copy=model.clone(true);
    panel.scale.set(width/size.x,.92/size.y,.10/size.z);
    copy.position.set(-center.x,-bounds.min.y,-center.z);
    panel.add(copy);
    // La traslación del modelo se aplica antes de la escala del panel.
    panel.position.set(DECK+(i+.5)*width,ALTILLO_FLOOR,ALTILLO_FRONT+.025);
    root.add(panel);
  }
}
