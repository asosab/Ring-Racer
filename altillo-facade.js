// Tripo's long elevation faces +X. Fit it to the street-facing +Z axis.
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
  fit.position.set(-center.x*fit.scale.x,-bounds.min.y*fit.scale.y,1.45-bounds.max.z*fit.scale.z);
  fit.add(oriented);
  return fit;
}
