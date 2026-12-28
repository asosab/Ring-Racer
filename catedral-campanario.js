// La punta de Tripo se ajusta al remate de la torre reflejada.
export function ajustarRemateTripo(T,source) {
  source.updateMatrixWorld(true);
  const bounds=new T.Box3();
  source.traverse(o=>{
    if(!o.isMesh) return;
    const g=o.geometry.clone(),p=g.getAttribute('position'),ix=g.index;
    const count=ix?ix.count:p.count,faces=[];
    for(let i=0;i+2<count;i+=3) {
      const ids=[0,1,2].map(j=>ix?ix.getX(i+j):i+j);
      const vertices=ids.map(id=>new T.Vector3().fromBufferAttribute(p,id).applyMatrix4(o.matrixWorld));
      if(vertices.some(p=>p.y<.875)) continue;
      faces.push(...ids);vertices.forEach(p=>bounds.expandByPoint(p));
    }
    g.setIndex(faces);o.geometry=g;
  });
  if(bounds.isEmpty()) return null;
  const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  if(size.x<=0 || size.y<=0 || size.z<=0) return null;
  const scale=new T.Vector3(2.45/size.x,5.85/size.y,2.2/size.z);
  const fitted=new T.Group();
  fitted.scale.copy(scale);
  fitted.position.set(-38.22-center.x*scale.x,41.35-bounds.min.y*scale.y,14.755-center.z*scale.z);
  fitted.add(source);
  return fitted;
}

// Conserva el frente del remate de Tripo y lo coloca sobre la fachada vertical.
export function ajustarRemateCentralTripo(T,source) {
  source.updateMatrixWorld(true);
  const original=new T.Box3().setFromObject(source);
  const cut=original.min.x+(original.max.x-original.min.x)*.42;
  const bounds=new T.Box3(),v=new T.Vector3();
  source.traverse(o=>{
    if(!o.isMesh) return;
    const g=o.geometry.clone(),p=g.getAttribute('position'),ix=g.index;
    const count=ix?ix.count:p.count,faces=[];
    for(let i=0;i+2<count;i+=3) {
      const ids=[0,1,2].map(j=>ix?ix.getX(i+j):i+j);
      const vertices=ids.map(id=>new T.Vector3().fromBufferAttribute(p,id).applyMatrix4(o.matrixWorld));
      if(vertices.some(p=>p.x<cut)) continue;
      faces.push(...ids);
      for(const p of vertices) bounds.expandByPoint(v.set(-p.x,p.y,-p.z));
    }
    g.setIndex(faces);o.geometry=g;
  });
  if(bounds.isEmpty()) return null;
  const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  if(size.x<=0 || size.y<=0 || size.z<=0) return null;
  const turned=new T.Group();turned.rotation.y=Math.PI;turned.add(source);
  const fitted=new T.Group(),scale=new T.Vector3(5.4/size.x,17.6/size.y,16/size.z);
  fitted.scale.copy(scale);
  fitted.position.set(-36.0-center.x*scale.x,15.9-bounds.min.y*scale.y,-center.z*scale.z);
  fitted.add(turned);return fitted;
}
