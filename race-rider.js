import * as T from 'three';
import {appearance, colors} from './appearance.js';
import {mergeRigidParts} from './rigid-parts.js';

// A small, shared set of shapes keeps the race riders inexpensive to draw.
const sphere=new T.SphereGeometry(1,8,6);
const cylinder=new T.CylinderGeometry(1,1,1,7);
const materials=new Map();
function material(color) {
  if(!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color,roughness:.9}));
  return materials.get(color);
}
function part(parent,geometry,mat,x,y,z) {
  const m=new T.Mesh(geometry,mat);
  m.position.set(x,y,z); parent.add(m); return m;
}
function egg(parent,mat,x,y,z,a,b,c) {
  const m=part(parent,sphere,mat,x,y,z); m.scale.set(a,b,c); return m;
}
function rod(parent,mat,a,b,r) {
  const start=new T.Vector3(...a), delta=new T.Vector3(...b).sub(start);
  const m=part(parent,cylinder,mat,0,0,0);
  m.position.copy(start).addScaledVector(delta,.5);
  m.scale.set(r,delta.length(),r);
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
}
export function makeRaceRider(seat,initial={}) {
  const root=new T.Group(); seat.add(root);
  const torso=new T.Group(); torso.position.y=1.62; root.add(torso);
  const cloth=new T.MeshStandardMaterial({color:colors.verde,roughness:.9});
  const skin=material(0xb47a54), hair=material(0x39251e), leather=material(0x593827);
  const hat=material(0xc9a96c), linen=material(0xe5d4b1);
  egg(torso,cloth,0,.25,0,.22,.34,.17);
  egg(torso,skin,.02,.66,0,.14,.18,.14);
  egg(torso,hair,-.07,.71,0,.12,.13,.14);
  const braid=egg(torso,hair,-.17,.48,0,.06,.19,.06);
  braid.userData.keepSeparate=true;
  const brim=part(torso,cylinder,hat,.02,.81,0); brim.scale.set(.30,.035,.30);
  const crown=part(torso,cylinder,hat,.02,.89,0); crown.scale.set(.15,.15,.15);
  const band=part(torso,cylinder,leather,.02,.83,0); band.scale.set(.158,.035,.158);
  egg(root,leather,-.01,1.59,0,.20,.13,.17);
  for(const side of [-1,1]) {
    rod(root,material(0x514637),[-.02,1.58,side*.12],[.22,1.34,side*.33],.09);
    rod(root,leather,[.22,1.34,side*.33],[.13,1.04,side*.36],.07);
    egg(root,leather,.19,1.03,side*.36,.13,.065,.07);
    rod(torso,cloth,[.08,.43,side*.14],[.22,.26,side*.21],.07);
    rod(torso,linen,[.22,.26,side*.21],[.37,.18,side*.17],.055);
    egg(torso,skin,.40,.18,side*.17,.065,.055,.055);
  }
  function setAppearance(value) {
    const look=appearance(value);
    cloth.color.setHex(colors[look.color]);
    braid.visible=look.sex==='mujer';
  }
  setAppearance(initial);
  mergeRigidParts(root);
  return {setAppearance,animate(phase,energy=1) {
    torso.rotation.z=-.08+Math.sin(phase*2-.5)*.045*energy;
  }};
}
