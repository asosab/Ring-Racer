import * as T from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { clone } from './vendor/utils/SkeletonUtils.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';
import { makeRider, dressRider, appearance, colors } from './appearance.js';
import {loadSharedCharacter} from './tripo-assets.js';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const models = new Map();
export function loadRiderSource(sex) {
  if (!models.has(sex)) {
    const historical=sex==='mujer'?'jinete-mujer-historica.glb':'jinete-hombre-historico.glb';
    const source=sex==='hombre'?loadSharedCharacter('jinete-camba'):loader.loadAsync('./assets/mamanuela-camba-rig.glb');
    models.set(sex, source
      .catch(()=>loader.loadAsync('./assets/' + historical))
      .catch(()=>loader.loadAsync('./assets/jinete-' + sex + '.glb')).then(g => g.scene)
      .catch(error => { models.delete(sex); throw error; }));
  }
  return models.get(sex);
}
const v = (x,y,z) => new T.Vector3(x,y,z);
function bone(root, name) {
  let result;
  root.traverse(o => {
    if (o.isBone && o.name.replace(/[^a-z0-9]/gi,'').toLowerCase().endsWith('mixamorig' + name.toLowerCase())) result=o;
  });
  return result;
}
function position(o) { return o.getWorldPosition(new T.Vector3()); }

// Rotate a bone in world space, accounting for the imported skeleton's axes.
function aimBone(joint, child, target) {
  if (!joint || !child) return;
  joint.updateWorldMatrix(true,true);
  const origin=position(joint);
  const from=position(child).sub(origin).normalize();
  const to=target.clone().sub(origin).normalize();
  const delta=new T.Quaternion().setFromUnitVectors(from,to);
  const world=joint.getWorldQuaternion(new T.Quaternion()).premultiply(delta);
  const parent=joint.parent.getWorldQuaternion(new T.Quaternion()).invert();
  joint.quaternion.copy(parent.multiply(world));
  joint.updateWorldMatrix(false,true);
}

export function fitModel(source, seat, sex='hombre') {
  const model=clone(source);
  const hips=bone(model,'Hips'), left=bone(model,'LeftUpLeg'), right=bone(model,'RightUpLeg');
  if (!hips || !left || !right) throw new Error('El modelo no tiene el esqueleto esperado');
  model.updateMatrixWorld(true);
  // The toes give the facing direction even when the imported hips are twisted.
  const forward=new T.Vector3();
  for (const side of ['Left','Right']) {
    const toe=bone(model,side+'ToeBase'), foot=bone(model,side+'Foot');
    if (toe && foot) forward.add(position(toe).sub(position(foot)));
  }
  forward.y=0; forward.normalize();
  const up=v(0,1,0);
  const lateral=new T.Vector3().crossVectors(forward,up).normalize();
  const leftSign=Math.sign(position(left).sub(position(right)).dot(lateral)) || -1;
  const basis=new T.Matrix4().makeBasis(forward,up,lateral);
  const orientation=new T.Quaternion().setFromRotationMatrix(basis).invert();
  const wrapper=new T.Group();
  const bounds=new T.Box3().setFromObject(model);
  const height=bounds.getSize(new T.Vector3()).y;
  if (!(height>0)) throw new Error('El modelo no tiene altura válida');
  const scale=(sex==='mujer'?1.64:1.76)/height;
  const hipPosition=position(hips).applyQuaternion(orientation).multiplyScalar(scale);
  wrapper.quaternion.copy(orientation);
  wrapper.scale.setScalar(scale);
  wrapper.position.copy(v(-.07,1.62,0).sub(hipPosition));
  wrapper.add(model);
  seat.add(wrapper);
  seat.updateWorldMatrix(true,true);
  const target=(x,y,z)=>seat.localToWorld(v(x,y,z));
  for (const [side,sign] of [['Left',leftSign],['Right',-leftSign]]) {
    const thigh=bone(model,side+'UpLeg'), knee=bone(model,side+'Leg'), foot=bone(model,side+'Foot');
    aimBone(thigh,knee,target(.23,1.34,sign*.37));
    aimBone(knee,foot,target(.10,1.03,sign*.39));
    const arm=bone(model,side+'Arm'), elbow=bone(model,side+'ForeArm'), hand=bone(model,side+'Hand');
    aimBone(arm,elbow,target(.23,1.94,sign*.24));
    aimBone(elbow,hand,target(.43,1.83,sign*.17));
  }
  const spine=bone(model,'Spine');
  if (!spine) {wrapper.removeFromParent(); return null;}
  const base=spine.quaternion.clone();
  // El eje del giro pertenece a la montura, incluso cuando mira en otra dirección.
  const axis=v(0,0,1)
    .applyQuaternion(seat.getWorldQuaternion(new T.Quaternion()))
    .applyQuaternion(spine.getWorldQuaternion(new T.Quaternion()).invert());
  const motion=new T.Quaternion();
  return {wrapper, animate(phase,energy) {
    motion.setFromAxisAngle(axis, -.10 + Math.sin(phase*2-.5)*.055*energy);
    spine.quaternion.copy(base).multiply(motion);
  }};
}

export function makeMountedRider(seat, initial={}) {
  const fallback=makeRider();
  seat.add(fallback);
  let look=appearance(initial), fitted=null, generation=0;
  function clearFitted() {
    if(!fitted)return;
    fitted.wrapper.removeFromParent();
    fitted.accent?.traverse(o=>{
      if(o.isMesh) {o.geometry.dispose();o.material.dispose();}
    });
    fitted.accent?.removeFromParent();
    fitted=null;
    fallback.visible=true;
  }
  function setAppearance(choice) {
    const next=appearance(choice);
    const changed=next.sex!==look.sex;
    look=next;
    dressRider(fallback,look);
    if (fitted) {
      fitted.accent?.traverse(o=>{
        if (o.userData.riderAccent) o.material.color.setHex(colors[look.color]);
      });
    }
    if (changed) {clearFitted();load();}
  }
  function load() {
    const ticket=++generation;
    loadRiderSource(look.sex).then(source=>{
      if (ticket!==generation) return;
      clearFitted();
      fitted=fitModel(source,seat,look.sex);
      if (!fitted) return;
      const sash=new T.Mesh(new T.TorusGeometry(.19,.022,8,24),
        new T.MeshStandardMaterial({color:colors[look.color],roughness:.9}));
      sash.rotation.x=Math.PI/2;
      sash.position.set(-.07,1.70,0);
      sash.scale.set(1, .85, 1);
      sash.userData.riderAccent=true;
      // The accent is in saddle coordinates.
      const accent=new T.Group();
      accent.add(sash);
      seat.add(accent);
      fitted.accent=accent;
      fallback.visible=false;
    }).catch(()=>{ /* Keep the procedural rider visible if loading fails. */ });
  }
  dressRider(fallback,look);
  load();
  return {setAppearance, animate(phase,energy=1) { fitted?.animate(phase,energy); }};
}
