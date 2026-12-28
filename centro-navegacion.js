import {loteRect,dentroLote,indiceLotes} from './centro-lotes.js';

export const roadWidth = kind => ({
  primary:14,secondary:12,secondary_link:8,tertiary:9,residential:7,
  living_street:6,service:4,footway:2,path:2
}[kind] || 6);

export function insidePolygon(x,z,polygon=[]) {
  let inside=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
    const [ax,az]=polygon[i], [bx,bz]=polygon[j];
    if((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax) inside=!inside;
  }
  return inside;
}

export function createNavigation(roads,landmarks=[],facades=[]) {
  const cells=new Map(), cell=40;
  const houses=indiceLotes(cell);
  for(const f of facades) houses.add(loteRect(f.x,f.z,f.width||16,f.depth||10,f.rotation||0),f,.35);
  const key=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
  const segments=[];
  for(const road of roads) for(let i=1;i<road.points.length;i++) {
    const [ax,az]=road.points[i-1], [bx,bz]=road.points[i];
    const dx=bx-ax,dz=bz-az,len2=dx*dx+dz*dz;
    if(!len2) continue;
    const s={ax,az,dx,dz,len2,name:road.name,half:(road.width||roadWidth(road.kind))/2};
    segments.push(s);
    for(let x=Math.floor((Math.min(ax,bx)-30)/cell);x<=Math.floor((Math.max(ax,bx)+30)/cell);x++)
      for(let z=Math.floor((Math.min(az,bz)-30)/cell);z<=Math.floor((Math.max(az,bz)+30)/cell);z++) {
        const k=x+','+z;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(s);
      }
  }
  function nearest(x,z,all=false) {
    let best=null, distance=Infinity;
    for(const s of (all?segments:cells.get(key(x,z))||[])) {
      const t=Math.max(0,Math.min(1,((x-s.ax)*s.dx+(z-s.az)*s.dz)/s.len2));
      const px=s.ax+t*s.dx,pz=s.az+t*s.dz,d=Math.hypot(x-px,z-pz);
      if(d<distance) {distance=d;best={x:px,z:pz,distance:d,name:s.name,half:s.half};}
    }
    return best;
  }
  function allowed(x,z) {
    // Las fachadas y sus parcelas impiden atravesar las casas incluso en cruces o plazas.
    if(houses.at(x,z).some(({rect})=>dentroLote(rect,x,z,.35))) return false;
    if(landmarks.some(l=>insidePolygon(x,z,l.polygon))) return true;
    const n=nearest(x,z);
    return !!n && n.distance<=n.half+1.5;
  }
  function move(x,z,dx,dz) {
    if(allowed(x+dx,z+dz)) return [x+dx,z+dz];
    if(allowed(x+dx,z)) return [x+dx,z];
    if(allowed(x,z+dz)) return [x,z+dz];
    return [x,z];
  }
  return {nearest,allowed,move};
}
