import * as T from 'three';

// Tripo included two extra disconnected figures in the boy's mesh.
// Weld position seams for connectivity, keeping the largest connected figure.
export function keepMainComponent(geometry) {
  const p=geometry.getAttribute('position'), index=geometry.getIndex();
  if (!p || !index) return geometry;
  const parent=new Int32Array(p.count), size=new Int32Array(p.count);
  for(let i=0;i<p.count;i++) {parent[i]=i;size[i]=1;}
  function find(i) {
    while(parent[i]!==i) {parent[i]=parent[parent[i]];i=parent[i];}
    return i;
  }
  function join(a,b) {
    a=find(a);b=find(b);
    if(a===b) return;
    if(size[a]<size[b]) [a,b]=[b,a];
    parent[b]=a;size[a]+=size[b];
  }
  const vertices=new Map();
  for(let i=0;i<p.count;i++) {
    const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*10000)).join(',');
    if(vertices.has(key)) join(i,vertices.get(key));
    else vertices.set(key,i);
  }
  for(let i=0;i<index.count;i+=3) {
    const a=index.getX(i);
    join(a,index.getX(i+1));join(a,index.getX(i+2));
  }
  let largest=0;
  for(let i=0;i<p.count;i++) if(size[find(i)]>size[largest]) largest=find(i);
  const kept=[],bounds=new T.Box3(),point=new T.Vector3();
  for(let i=0;i<index.count;i+=3) {
    if(find(index.getX(i))!==largest) continue;
    for(let j=0;j<3;j++) {
      const v=index.getX(i+j);kept.push(v);
      bounds.expandByPoint(point.fromBufferAttribute(p,v));
    }
  }
  if(!kept.length) return geometry;
  const result=new T.BufferGeometry();
  for(const [name,attribute] of Object.entries(geometry.attributes)) result.setAttribute(name,attribute);
  result.setIndex(kept);
  result.boundingBox=bounds;
  result.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
  return result;
}

// Lower the outstretched arms of the unrigged girl's model.
// Tripo's mesh faces +X and its lateral axis is Z.
export function relaxArms(geometry) {
  const result=geometry.clone(),original=result.getAttribute('position');
  const coordinates=new Float32Array(original.count*3);
  for(let i=0;i<original.count;i++) {
    coordinates.set([original.getX(i),original.getY(i),original.getZ(i)],i*3);
  }
  const p=new T.BufferAttribute(coordinates,3);
  result.setAttribute('position',p);
  result.computeBoundingBox();
  const b=result.boundingBox,h=b.max.y-b.min.y,mid=(b.max.z+b.min.z)/2;
  if(!(h>0)) return geometry;
  for(let i=0;i<p.count;i++) {
    const y=(p.getY(i)-b.min.y)/h,z=(p.getZ(i)-mid)/h;
    const lateral=Math.abs(z),sign=Math.sign(z);
    const weight=T.MathUtils.smoothstep(lateral,.11,.24)
      * T.MathUtils.smoothstep(y,.52,.62)
      * (1-T.MathUtils.smoothstep(y,.82,.90));
    if(!weight) continue;
    const angle=weight*1.05,dy=y-.73,dz=lateral-.14;
    const nextY=.73+dy*Math.cos(angle)-dz*Math.sin(angle);
    const nextZ=sign*(.14+dz*Math.cos(angle)+dy*Math.sin(angle));
    p.setY(i,b.min.y+nextY*h);
    p.setZ(i,mid+nextZ*h);
  }
  p.needsUpdate=true;
  result.deleteAttribute('normal');
  result.computeVertexNormals();
  result.computeBoundingBox();
  result.computeBoundingSphere();
  return result;
}
