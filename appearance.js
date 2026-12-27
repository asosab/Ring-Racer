import * as T from 'three';

export const colors = {
  verde: 0x37765b, azul: 0x315e87, rojo: 0x963e38, ocre: 0xb27a35, crema: 0xe6d5af
};
const owned = new WeakSet();
export function appearance(value = {}) {
  return { sex: value.sex === 'mujer' ? 'mujer' : 'hombre',
    color: Object.hasOwn(colors, value.color) ? value.color : 'verde',
    horse: ['castano','bayo','morcillo','alazan'].includes(value.horse) ? value.horse : 'castano' };
}
export function makeRider() {
  const root = new T.Group();
  root.name = 'rider';
  const cloth = new T.MeshStandardMaterial({color: colors.verde, roughness: .9});
  const materials = {};
  function mat(c) {
    return materials[c] ||= new T.MeshStandardMaterial({color:c, roughness:.88});
  }
  function part(parent, geo, color, x, y, z) {
    const o = new T.Mesh(geo, color === 'cloth' ? cloth : mat(color));
    if (color === 'cloth') o.userData.cloth = true;
    o.position.set(x,y,z); o.castShadow = true; parent.add(o); return o;
  }
  function egg(p,c,x,y,z,a,b,d) {
    const o=part(p,new T.SphereGeometry(1,14,10),c,x,y,z);
    o.scale.set(a,b,d); return o;
  }
  function rod(p,c,a,b,r,s=r) {
    const v=new T.Vector3(...b).sub(new T.Vector3(...a));
    const o=part(p,new T.CylinderGeometry(s,r,v.length(),10),c,
      (a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
  }
  const skin=0xb47a54, hair=0x39251e, leather=0x593827, linen=0xe5d4b1;
  const man=new T.Group(), woman=new T.Group();
  man.name='hombre'; woman.name='mujer'; root.add(man,woman); woman.visible=false;
  for (const [body,female] of [[man,false],[woman,true]]) {
    egg(body,'cloth',0,1.87,0,female ? .20 : .23,.34,female ? .155 : .17);
    egg(body,leather,-.01,1.58,0,.20,.13,.17);
    part(body,new T.CylinderGeometry(.19,.20,.07,16),linen,0,1.65,0);
    egg(body,skin,.02,2.28,0,.145,.19,.145);
    egg(body,hair,-.06,2.35,0,.115,.14,.14);
    if(female) {
      egg(body,hair,-.16,2.26,0,.075,.10,.075);
      rod(body,hair,[-.16,2.23,0],[-.20,1.91,0],.052,.026);
    }
    part(body,new T.CylinderGeometry(.30,.30,.035,22),0xc9a96c,.02,2.43,0);
    part(body,new T.CylinderGeometry(.14,.18,.15,18),0xc9a96c,.02,2.51,0);
    part(body,new T.CylinderGeometry(.175,.18,.035,18),leather,.02,2.46,0);
    for(const z of [-1,1]) {
      rod(body,0x514637,[-.02,1.58,z*.12],[.22,1.34,z*.33],.105,.085);
      rod(body,leather,[.22,1.34,z*.33],[.13,1.04,z*.36],.08,.065);
      egg(body,leather,.19,1.03,z*.36,.13,.065,.07);
      rod(body,'cloth',[.08,2.05,z*.14],[.22,1.88,z*.21],.08,.067);
      rod(body,linen,[.22,1.88,z*.21],[.37,1.80,z*.17],.064,.05);
      egg(body,skin,.40,1.80,z*.17,.07,.06,.06);
    }
  }
  return root;
}
export function dressRider(root, choice) {
  const a=appearance(choice);
  root.traverse(o=>{
    if(o.name==='hombre') o.visible=a.sex==='hombre';
    if(o.name==='mujer') o.visible=a.sex==='mujer';
    if(o.userData.cloth && o.material) {
      // SkeletonUtils clones share materials. Each rider owns its cloth color.
      if(!owned.has(o)) {
        o.material=o.material.clone(); owned.add(o);
      }
      o.material.color.setHex(colors[a.color]);
    }
  });
}
