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
  const scale=new T.Vector3(2.45/size.x,5.05/size.y,2.2/size.z);
  const fitted=new T.Group();
  fitted.scale.copy(scale);
  fitted.position.set(-38.22-center.x*scale.x,42.15-bounds.min.y*scale.y,14.755-center.z*scale.z);
  fitted.add(source);
  return fitted;
}
