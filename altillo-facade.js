// Recorta el corredor cerrado de la malla de Tripo para unir la fachada al
// corredor transitable. Conserva los atributos y la textura de cada triángulo.
function clipFront(geometry,limit,T) {
  const attributes=Object.entries(geometry.attributes);
  const output=Object.fromEntries(attributes.map(([name])=>[name,[]]));
  const index=geometry.index, count=index?index.count:geometry.attributes.position.count;
  const getters=['getX','getY','getZ','getW'];
  function vertex(i) {
    return attributes.map(([,a])=>Array.from({length:a.itemSize},(_,k)=>a[getters[k]](i)));
  }
  function interpolate(a,b,t) {
    return a.map((v,j)=>v.map((n,k)=>n+(b[j][k]-n)*t));
  }
  const position=attributes.findIndex(([name])=>name==='position');
  function emit(v) {
    attributes.forEach(([name],j)=>output[name].push(...v[j]));
  }
  for(let i=0;i<count;i+=3) {
    const tri=[0,1,2].map(k=>vertex(index?index.getX(i+k):i+k));
    const polygon=[];
    for(let k=0;k<3;k++) {
      const a=tri[k],b=tri[(k+1)%3],ax=a[position][0],bx=b[position][0];
      if(ax<=limit) polygon.push(a);
      if((ax<=limit)!==(bx<=limit)) polygon.push(interpolate(a,b,(limit-ax)/(bx-ax)));
    }
    for(let k=1;k+1<polygon.length;k++) {emit(polygon[0]);emit(polygon[k]);emit(polygon[k+1]);}
  }
  const result=new T.BufferGeometry();
  for(const [name,a] of attributes) result.setAttribute(name,new T.Float32BufferAttribute(output[name],a.itemSize));
  result.computeBoundingBox();result.computeBoundingSphere();
  return result;
}

// Tripo's long elevation faces +X. The cut meets the back of the walkable deck.
export function createAltilloFacade(T, source) {
  const oriented=new T.Group();
  oriented.rotation.y=-Math.PI/2;
  oriented.add(source.clone(true));
  const bounds=new T.Box3().setFromObject(oriented);
  const size=bounds.getSize(new T.Vector3());
  const center=bounds.getCenter(new T.Vector3());
  if(bounds.isEmpty() || size.x<=0 || size.y<=0 || size.z<=0)
    throw new Error('El modelo del Altillo no tiene dimensiones válidas.');
  const fit=new T.Group();
  fit.scale.set(17.8/size.x,4.45/size.y,7.7/size.z);
  const cut=.25;
  const copy=oriented.children[0];
  copy.traverse(o=>{if(o.isMesh) o.geometry=clipFront(o.geometry,cut,T);});
  fit.position.set(-center.x*fit.scale.x,-bounds.min.y*fit.scale.y,1.45-cut*fit.scale.z);
  fit.add(oriented);
  return fit;
}
