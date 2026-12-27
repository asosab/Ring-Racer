import * as T from 'three';
import {mergeRigidParts} from './rigid-parts.js';

export const ALTILLO_RISE=1.72;
export const ALTILLO_FLOOR=.84+ALTILLO_RISE;
export const ALTILLO_HEIGHT=4.55+ALTILLO_RISE;

// La estructura y el corredor suben juntos sobre un zócalo con acceso lateral.
// La fachada mira hacia +Z en coordenadas locales.
export function createAltilloBase() {
  const root=new T.Group();
  const plaster=new T.MeshLambertMaterial({color:0xdacdb4});
  const stone=new T.MeshLambertMaterial({color:0xb3a18a});
  function box(material,x,y,z,w,h,d) {
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material);
    mesh.position.set(x,y,z);root.add(mesh);
  }
  box(plaster,0,ALTILLO_RISE/2,0,17.35,ALTILLO_RISE,7.35);
  box(stone,0,.10,0,17.5,.20,7.5);
  const steps=16,run=.27,top=ALTILLO_FLOOR;
  for(let i=0;i<steps;i++) {
    const height=top*(i+1)/steps;
    const x=-8.75-(steps-i-.5)*run;
    box(plaster,x,height/2,2.65,run,height,1.45);
    box(stone,x,height-.035,2.65,run,.07,1.47);
  }
  mergeRigidParts(root);
  return root;
}
