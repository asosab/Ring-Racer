import {CATEDRAL} from './catedral.js';
import {plazaDatos} from './plaza-24-datos.js';

export const ESTATUA_WARNES={x:-179.51,z:16.99};
export function orientacionEstatua() {
  return Math.atan2(CATEDRAL.x-ESTATUA_WARNES.x,CATEDRAL.z-ESTATUA_WARNES.z);
}
export function bloqueaPlaza24(x,z) {
  if(Math.abs(x+179.51)<1.8 && Math.abs(z-16.99)<1.8) return true;
  if(Math.hypot(x+208,z-43)<3) return true;
  return plazaDatos.palms.some(([a,b])=>Math.hypot(x-a,z-b)<.55)
    || plazaDatos.benches.some(([a,b])=>Math.abs(x-a)<1 && Math.abs(z-b)<.45);
}

export function geometriaPalma(T) {
  const v=[];
  const tri=(a,b,c)=>v.push(...a,...b,...c);
  const y=t=>.18*Math.sin(Math.PI*t)-.12*t*t;
  for(let i=0;i<12;i++) {
    const a=i/12,b=(i+1)/12;
    tri([-.012,y(a),a],[.012,y(a),a],[0,y(b),b]);
    if(i<2) continue;
    const w=.24*Math.sin(Math.PI*a);
    for(const s of [-1,1]) {
      tri([0,y(a),a],[s*w,y(a)-.07,a+.12],[0,y(b),b]);
      tri([s*w,y(a)-.07,a+.12],[s*w*.65,y(a)-.06,a+.15],[0,y(b),b]);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals();return g;
}

export function crearPlaza24(T,group,batch,item,models,inside) {
  const polygon=item.polygon.map(p=>({x:p[0],z:p[1]}));
  const shape=new T.Shape();
  polygon.forEach((p,i)=>shape[i?'lineTo':'moveTo'](p.x,-p.z));
  const ground=new T.Mesh(new T.ShapeGeometry(shape),new T.MeshLambertMaterial({color:0x827d70,side:T.DoubleSide}));
  ground.rotation.x=-Math.PI/2;ground.position.y=.035;group.add(ground);
  const add=batch.add;
  const hash=n=>{const a=Math.sin(n*127.1+311.7)*43758.5453;return a-Math.floor(a);};
  const fits=(x,z,r)=>inside(x-r,z-r,polygon)&&inside(x+r,z-r,polygon)&&inside(x-r,z+r,polygon)&&inside(x+r,z+r,polygon);
  const tiles=[0xa9a398,0xa59f94,0xada79b,0xa8a296];
  for(let x=-238;x<-125;x+=2.5) for(let z=-47;z<86;z+=2.5) {
    if(!fits(x,z,1.25)) continue;
    add('box',tiles[Math.floor(hash(x*19+z*31)*4)],x,.055,z,2.44,.035,2.44);
  }
  const segments=[];
  for(const path of plazaDatos.paths) for(let i=1;i<path.length;i++) {
    const [ax,az]=path[i-1],[bx,bz]=path[i],dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
    if(len<.01)continue;
    segments.push({ax,az,dx,dz,len});
    // Los senderos cartografiados delimitan los jardines y las áreas pavimentadas.
    add('box',0x928775,(ax+bx)/2,.082,(az+bz)/2,.22,.025,len+.06,Math.atan2(dx,dz));
  }
  function nearPath(x,z,r) {
    return segments.some(({ax,az,dx,dz,len})=>{
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(len*len)));
      return Math.hypot(x-ax-t*dx,z-az-t*dz)<r;
    });
  }
  const sx=-179.51,sz=16.99;
  // Base escalonada de piedra oscura y molduras claras del monumento.
  for(const [color,y,w,h,d] of [
    [0x34342e,.16,3.45,.25,3.45],[0x44443c,.38,3.1,.22,3.1],
    [0x262c29,2.18,2.46,3.4,2.46],[0x393b31,3.98,2.7,.22,2.7],
    [0xb5a98b,4.18,2.93,.2,2.93],[0x8c8169,4.36,2.62,.16,2.62],
    [0x574f3d,4.54,2.05,.2,2.05]
  ]) add('box',color,sx,y,sz,w,h,d);
  for(const side of [-1,1]) {
    add('box',0x8f784b,sx,1.22,sz+side*1.238,1.12,.42,.035);
    add('box',0x554b34,sx,2.72,sz+side*1.24,.56,.8,.04);
    add('box',0x8f784b,sx+side*1.238,1.22,sz,.035,.42,1.12);
  }
  function statue(source) {
    const b=new T.Box3().setFromObject(source),size=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3());
    if(b.isEmpty()||size.y<=0)return false;
    const s=3.2/size.y,root=new T.Group(),fit=new T.Group();
    fit.scale.setScalar(s);fit.position.set(-c.x*s,-b.min.y*s,-c.z*s);
    fit.add(source.clone(true));root.add(fit);root.position.set(sx,4.64,sz);
    root.rotation.y=orientacionEstatua();
    group.add(root);return true;
  }
  if(!models.estatua || !statue(models.estatua)) {
    add('column',0x405347,sx,5.75,sz,.85,2.2,.7);
    add('crown',0x405347,sx,7.05,sz,.62,.7,.62);
  }
  // Banderas verdes y blancas junto al monumento.
  for(const [x,z] of [[sx-5,sz-2],[sx-5,sz+2]]) {
    add('column',0x77776c,x,2.8,z,.1,5.6,.1);
    for(let j=0;j<3;j++) add('box',j===1?0xe6e3d3:0x387044,x+1,5.25-j*.29,z,2,.29,.035);
  }
  for(const [x,z] of plazaDatos.palms) {
    const h=5.6+hash(x)*1.3;
    add('column',0x84765a,x,.15,z,2.05,.2,2.05);
    add('trunk',0x8d7955,x,h/2,z,.39,h,.39);
    for(let j=0;j<9;j++) add('frond',j%2?0x64844b:0x78944f,x,h,z,2.3,2.3,2.5,j*Math.PI*2/9);
  }
  const trees=[];
  for(let x=-231;x<-128;x+=10.5) for(let z=-38;z<65;z+=10.5) {
    const n=x*13+z*29,px=x+(hash(n)-.5)*3,pz=z+(hash(n+1)-.5)*3;
    if(!fits(px,pz,2.8)||nearPath(px,pz,1.65)||Math.hypot(px-sx,pz-sz)<10)continue;
    if(plazaDatos.palms.some(([a,b])=>Math.hypot(a-px,b-pz)<6))continue;
    if(plazaDatos.benches.some(([a,b])=>Math.hypot(a-px,b-pz)<3))continue;
    trees.push([px,pz]);
    const h=6.5+hash(n+2)*3;
    add('column',0x92866e,px,.13,pz,5.2,.17,5.2);
    add('column',0x657247,px,.23,pz,4.9,.12,4.9);
    add('trunk',0x74634b,px,h/2,pz,.68,h,.68);
    for(let j=0;j<6;j++) {
      const a=j*Math.PI/3+hash(n)*6;
      add('crown',j%2?0x748b50:0x658049,px+Math.sin(a)*1.75,.38,pz+Math.cos(a)*1.75,
        .9,.5,.9,a);
    }
    for(let j=0;j<5;j++) {
      const a=j*1.2566+hash(n)*6,r=j===0?0:1.9;
      add('leaf',[0x617e46,0x70874e,0x597641][j%3],px+Math.sin(a)*r,h+(j===0?1.1:0),pz+Math.cos(a)*r,4.7,3.4,4.7,a);
    }
  }
  for(const [x,z] of plazaDatos.benches) {
    add('box',0x765338,x,.53,z,1.9,.14,.48);
    add('box',0x765338,x,.84,z+.2,1.9,.42,.1);
    for(const dx of [-.7,.7]) add('box',0x48483c,x+dx,.27,z,.14,.5,.34);
  }
  if(models.kiosco) {
    const source=models.kiosco,b=new T.Box3().setFromObject(source),size=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3());
    const s=Math.min(7/size.x,7/size.z,6/size.y);
    const root=new T.Group(),fit=new T.Group();fit.scale.setScalar(s);
    fit.position.set(-c.x*s,-b.min.y*s,-c.z*s);fit.add(source.clone(true));
    root.add(fit);root.position.set(-208,.08,43);group.add(root);
  }
}

