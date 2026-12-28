// Rectángulos orientados en las coordenadas del centro histórico.
export function loteRect(x,z,width,depth,yaw=0) {
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return {x,z,hx:width/2,hz:depth/2,ux:c,uz:-s,vx:s,vz:c};
}
export function loteBounds(r) {
  const dx=Math.abs(r.ux)*r.hx+Math.abs(r.vx)*r.hz;
  const dz=Math.abs(r.uz)*r.hx+Math.abs(r.vz)*r.hz;
  return [r.x-dx,r.z-dz,r.x+dx,r.z+dz];
}
export function dentroLote(r,x,z,margin=0) {
  const dx=x-r.x,dz=z-r.z;
  return Math.abs(dx*r.ux+dz*r.uz)<=r.hx+margin &&
    Math.abs(dx*r.vx+dz*r.vz)<=r.hz+margin;
}
export function lotesCruzan(a,b,tolerance=0) {
  const dx=b.x-a.x,dz=b.z-a.z;
  for(const [x,z] of [[a.ux,a.uz],[a.vx,a.vz],[b.ux,b.uz],[b.vx,b.vz]]) {
    const radius=r=>r.hx*Math.abs(r.ux*x+r.uz*z)+r.hz*Math.abs(r.vx*x+r.vz*z);
    if(Math.abs(dx*x+dz*z)>=radius(a)+radius(b)-tolerance) return false;
  }
  return true;
}
export function indiceLotes(cell=40) {
  const cells=new Map();
  function visit(bounds,fn) {
    const [x0,z0,x1,z1]=bounds;
    for(let x=Math.floor(x0/cell);x<=Math.floor(x1/cell);x++)
      for(let z=Math.floor(z0/cell);z<=Math.floor(z1/cell);z++) fn(x+','+z);
  }
  return {
    add(rect,value=rect,margin=0) {
      const b=loteBounds(rect);b[0]-=margin;b[1]-=margin;b[2]+=margin;b[3]+=margin;
      visit(b,k=>{if(!cells.has(k)) cells.set(k,[]);cells.get(k).push({rect,value});});
    },
    query(rect) {
      const found=new Set();
      visit(loteBounds(rect),k=>{for(const item of cells.get(k)||[]) found.add(item);});
      return [...found];
    },
    at(x,z) {return cells.get(Math.floor(x/cell)+','+Math.floor(z/cell))||[];}
  };
}
