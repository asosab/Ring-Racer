import * as T from 'three';
import {tripoLoader} from './tripo-assets.js';
import {clone} from './vendor/utils/SkeletonUtils.js';

const loader=tripoLoader,cache=new Map();
export function loadTripo(name) {
  if(!cache.has(name)) cache.set(name,loader.loadAsync('./assets/'+name+'.glb').catch(e=>{cache.delete(name);throw e;}));
  return cache.get(name);
}
export function fitTripo(gltf,{length,height,yaw=Math.PI/2}={}) {
  const model=clone(gltf.scene),bounds=new T.Box3().setFromObject(model);
  const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  if(bounds.isEmpty() || !(length>0 || height>0) || (length>0 ? size.z<=0 : size.y<=0))
    throw new Error('El modelo necesita dimensiones y una escala válidas');
  const scale=length ? length/size.z : height/size.y;
  const fitted=new T.Group(),root=new T.Group();
  fitted.scale.setScalar(scale);
  fitted.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
  fitted.add(model);root.add(fitted);root.rotation.y=yaw;
  const mixer=gltf.animations.length?new T.AnimationMixer(model):null;
  const action=mixer?.clipAction(gltf.animations[0]);
  action?.play();
  return {root,update(dt,energy=1){if(mixer){mixer.timeScale=energy; mixer.update(dt);}}};
}

// Las fachadas de estos modelos de Tripo miran hacia +X.
export function orientFacade(source,yaw=-Math.PI/2) {
  const root=new T.Group();
  root.rotation.y=yaw;
  root.add(source.clone(true));
  const oriented=new T.Group();
  oriented.add(root);
  return oriented;
}

export function fitBuilding(source,{width,depth,height,yaw=-Math.PI/2}) {
  const oriented=orientFacade(source,yaw);
  oriented.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(oriented);
  if(bounds.isEmpty()) return null;
  const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  if(!size.x || !size.y || !size.z) return null;
  const fitted=new T.Group();
  fitted.scale.set(width/size.x,height/size.y,depth/size.z);
  fitted.position.set(-center.x*fitted.scale.x,-bounds.min.y*fitted.scale.y,-center.z*fitted.scale.z);
  fitted.add(oriented);
  return fitted;
}
