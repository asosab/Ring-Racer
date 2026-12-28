import {loteRect,lotesCruzan,dentroLote} from './centro-lotes.js';

const cross=(x,z,u,v)=>x*v-z*u;
const random=(x,z,salt=0)=>{
  let h=Math.imul(Math.round(x*10)+salt,0x45d9f3b)^Math.imul(Math.round(z*10),0x27d4eb2d);
  h=Math.imul(h^(h>>>16),0x45d9f3b);
  return ((h^(h>>>16))>>>0)/4294967296;
};

// Encuentra cruces con calles que continúan lo suficiente para alojar un solar.
export function colocarEsquinas(segments,streets,occupied,{max=5000,width=15,depth=12,setback=1.5}={}) {
  const junctions=[],seen=new Map(),cell=4;
  for(const s of segments) {
    const query=loteRect((s.a.x+s.b.x)/2,(s.a.z+s.b.z)/2,s.len+2,2,Math.atan2(-s.dz,s.dx));
    for(const {value:q} of streets.query(query)) {
      if(q.id===s.id || q.order<=s.order) continue;
      const det=cross(s.dx,s.dz,q.dx,q.dz);
      if(Math.abs(det)<.70) continue;
      const dx=q.a.x-s.a.x,dz=q.a.z-s.a.z;
      const t=cross(dx,dz,q.dx,q.dz)/det,u=cross(dx,dz,s.dx,s.dz)/det;
      if(t<-.5 || t>s.len+.5 || u<-.5 || u>q.len+.5) continue;
      const x=s.a.x+s.dx*t,z=s.a.z+s.dz*t;
      const gx=Math.floor(x/cell),gz=Math.floor(z/cell);
      let duplicate=false;
      for(let a=gx-1;a<=gx+1;a++) for(let b=gz-1;b<=gz+1;b++)
        if((seen.get(a+','+b)||[]).some(p=>Math.hypot(p.x-x,p.z-z)<3)) duplicate=true;
      if(duplicate) continue;
      const p={x,z,s,q},key=gx+','+gz;
      if(!seen.has(key)) seen.set(key,[]);
      seen.get(key).push(p);junctions.push(p);
    }
  }
  function continues(x,z,dx,dz) {
    return [3,8,13].every(t=>{
      const px=x+dx*t,pz=z+dz*t;
      return streets.query(loteRect(px,pz,5,5)).some(({rect,value:s})=>
        Math.abs(s.dx*dx+s.dz*dz)>.85 && dentroLote(rect,px,pz,2));
    });
  }
  const houses=[];
  for(const {x,z,s,q} of junctions) for(const a of [-1,1]) for(const b of [-1,1]) {
    if(houses.length>=max) return houses;
    const ax=s.dx*a,az=s.dz*a,bx=q.dx*b,bz=q.dz*b;
    if(!continues(x,z,ax,az) || !continues(x,z,bx,bz)) continue;
    // Las normales apuntan al interior del cuadrante.
    let nx=-az,nz=ax,mx=-bz,mz=bx;
    if(nx*bx+nz*bz<0) {nx=-nx;nz=-nz;}
    if(mx*ax+mz*az<0) {mx=-mx;mz=-mz;}
    const det=cross(nx,nz,mx,mz);
    if(Math.abs(det)<.70) continue;
    // El frente de la esquina mira a una calle y el lateral abierto a la otra.
    let fx=-nx,fz=-nz;
    if(fz*(-mx)-fx*(-mz)>0) {fx=-mx;fz=-mz;}
    const frontIsS=fx===-nx && fz===-nz;
    const d1=s.width/2+setback+(frontIsS?depth:width)/2;
    const d2=q.width/2+setback+(frontIsS?width:depth)/2;
    const cx=x+(d1*mz-nz*d2)/det,cz=z+(nx*d2-d1*mx)/det;
    if(random(cx,cz,17)>.62) continue;
    const rotation=Math.atan2(fx,fz),rect=loteRect(cx,cz,width,depth,rotation);
    if(streets.query(rect).some(({rect:r})=>lotesCruzan(rect,r,.02))) continue;
    if(occupied.query(rect).some(({rect:r})=>lotesCruzan(rect,r,.04))) continue;
    const cornerStyle=random(cx,cz,83)<.5?0:1;
    houses.push({x:cx,z:cz,width,depth,height:7.7+random(cx,cz,51)*1.2,
      rotation,cornerStyle,esquina:true,style:cornerStyle});
    occupied.add(rect);
  }
  return houses;
}
