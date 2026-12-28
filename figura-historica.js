import * as T from 'three';
import {clone} from './vendor/utils/SkeletonUtils.js';
import {colors,appearance} from './appearance.js';

function findBone(root,name) {
  let found;
  root.traverse(o=>{
    if(o.isBone && o.name.replace(/[^a-z0-9]/gi,'').toLowerCase().endsWith('mixamorig'+name.toLowerCase())) found=o;
  });
  return found;
}
const position=o=>o.getWorldPosition(new T.Vector3());
function aim(joint,child,direction) {
  if(!joint || !child) return;
  joint.updateWorldMatrix(true,true);
  const origin=position(joint),from=position(child).sub(origin).normalize();
  const delta=new T.Quaternion().setFromUnitVectors(from,direction.clone().normalize());
  const world=joint.getWorldQuaternion(new T.Quaternion()).premultiply(delta);
  const parent=joint.parent.getWorldQuaternion(new T.Quaternion()).invert();
  joint.quaternion.copy(parent.multiply(world));
  joint.updateWorldMatrix(false,true);
}

// Los modelos riggeados de Tripo se orientan hacia +X, como los visitantes.
export function makeHistoricalFigure(source,choice={}) {
  if(!source) return null;
  const look=appearance(choice),model=clone(source),root=new T.Group(),wrapper=new T.Group();
  model.updateMatrixWorld(true);
  const forward=new T.Vector3();
  for(const side of ['Left','Right']) {
    const toe=findBone(model,side+'ToeBase'),foot=findBone(model,side+'Foot');
    if(toe && foot) forward.add(position(toe).sub(position(foot)));
  }
  forward.y=0;
  if(forward.lengthSq()<1e-8) return null;
  forward.normalize();
  const up=new T.Vector3(0,1,0),side=new T.Vector3().crossVectors(forward,up).normalize();
  wrapper.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(forward,up,side)).invert();
  wrapper.add(model);root.add(wrapper);root.updateMatrixWorld(true);
  const walk=source.animations?.find(a=>/walk|camin/i.test(a.name)) || source.animations?.[0];
  const left=findBone(model,'LeftArm'),right=findBone(model,'RightArm');
  const lateral=left && right ? Math.sign(position(left).z-position(right).z)||1 : 1;
  for(const [name,sign] of [['Left',lateral],['Right',-lateral]]) {
    if(!walk || choice.pose) {
      aim(findBone(model,name+'Arm'),findBone(model,name+'ForeArm'),new T.Vector3(.10,-1,sign*(choice.armSpread??.16)));
      aim(findBone(model,name+'ForeArm'),findBone(model,name+'Hand'),new T.Vector3(choice.armForward??.14,-1,sign*(choice.forearmSpread??.08)));
    }
  }
  root.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(root);
  if(bounds.isEmpty()) return null;
  const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  if(size.y<=0) return null;
  const scale=(look.sex==='mujer'?1.64:1.76)/size.y;
  wrapper.scale.setScalar(scale);
  wrapper.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
  root.updateMatrixWorld(true);
  // Una cinta pequeña conserva el color elegido en el perfil.
  if(choice.accent!==false) {
    const accent=new T.Mesh(new T.TorusGeometry(.16,.018,6,24),
      new T.MeshStandardMaterial({color:colors[look.color],roughness:.9}));
    accent.userData.figureAccent=true;
    accent.rotation.x=Math.PI/2;accent.scale.set(.76,1.1,1);accent.position.y=.93;root.add(accent);
  }
  const joints=[];
  for(const [name,sign] of [['Left',1],['Right',-1]]) {
    for(const [part,factor] of [['UpLeg',1],['Arm',-.65]]) {
      const bone=findBone(model,name+part);
      if(!bone) continue;
      const axis=new T.Vector3(0,0,1).applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()).invert());
      joints.push({bone,axis,base:bone.quaternion.clone(),factor:sign*factor});
    }
  }
  const mixer=walk?new T.AnimationMixer(model):null;
  const action=mixer?.clipAction(walk);
  action?.play();
  const idle=mixer?.clipAction(walk.clone());
  idle?.play();
  const hips=findBone(model,'Hips'),restPosition=wrapper.position.clone();
  const travel=new T.Vector3();
  if(action && hips) {
    // Tripo exports a travelling walk. Measure its horizontal root motion in
    // figure space so the game can supply the actual world position.
    idle.setEffectiveWeight(0);
    action.time=0;mixer.update(0);
    const start=root.worldToLocal(hips.getWorldPosition(new T.Vector3()));
    action.time=walk.duration;mixer.update(0);
    travel.copy(root.worldToLocal(hips.getWorldPosition(new T.Vector3()))).sub(start);
    travel.y=0;
    action.time=0;
  }
  const turn=new T.Quaternion();
  return {root,update(phase=0,energy=0) {
    if(action) {
      const cycle=((phase/(Math.PI*2)%1)+1)%1;
      action.time=cycle*walk.duration;
      const weight=Math.max(0,Math.min(1,energy));
      action.setEffectiveWeight(weight);idle.time=0;idle.setEffectiveWeight(1-weight);
      mixer.update(0);
      wrapper.position.copy(restPosition).addScaledVector(travel,-cycle*weight);
      return;
    }
    for(const {bone,axis,base,factor} of joints) {
      turn.setFromAxisAngle(axis,Math.sin(phase)*.22*energy*factor);
      bone.quaternion.copy(base).multiply(turn);
    }
  }};
}

// Congela una pose para el público de la calle. Las copias comparten geometría.
export function bakeHistoricalFigure(source,choice={}) {
  const figure=makeHistoricalFigure(source,choice);
  if(!figure) return null;
  figure.root.updateMatrixWorld(true);
  const result=new T.Group(),v=new T.Vector3();
  figure.root.traverse(o=>{
    if(!o.isMesh) return;
    const geometry=o.geometry.clone(),count=geometry.attributes.position.count;
    const positions=new Float32Array(count*3);
    for(let i=0;i<count;i++) {
      o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);
      v.toArray(positions,i*3);
    }
    geometry.setAttribute('position',new T.BufferAttribute(positions,3));
    for(const key of ['skinIndex','skinWeight','normal','tangent']) geometry.deleteAttribute(key);
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    result.add(new T.Mesh(geometry,o.material));
  });
  // La pose final puede desplazar los pies respecto de la caja de reposo.
  const posedBounds=new T.Box3().setFromObject(result,true);
  if(!posedBounds.isEmpty()) result.position.y=-posedBounds.min.y;
  return result;
}
