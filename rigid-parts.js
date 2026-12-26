import * as T from 'three';
import {mergeGeometries} from './vendor/utils/BufferGeometryUtils.js';

// Combine rigid pieces within each joint. Joint groups remain independently animated.
export function mergeRigidParts(parent) {
  for(const child of [...parent.children]) if(!child.isMesh) mergeRigidParts(child);
  const batches=new Map();
  for(const child of parent.children) {
    if(!child.isMesh || child.userData.keepSeparate || child.isInstancedMesh || Array.isArray(child.material) ||
       child.material.vertexColors || child.material.map || child.material.transparent ||
       !child.geometry.getAttribute('normal')) continue;
    const key=child.material.uuid;
    if(!batches.has(key)) batches.set(key,[]);
    batches.get(key).push(child);
  }
  for(const parts of batches.values()) {
    if(parts.length<2) continue;
    const geometries=parts.map(part=>{
      part.updateMatrix();
      const geometry=part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
      for(const key of Object.keys(geometry.attributes)) {
        if(key!=='position' && key!=='normal') geometry.deleteAttribute(key);
      }
      geometry.applyMatrix4(part.matrix);
      return geometry;
    });
    const combined=mergeGeometries(geometries);
    if(!combined) continue;
    parent.add(new T.Mesh(combined,parts[0].material));
    for(const part of parts) parent.remove(part);
  }
}
