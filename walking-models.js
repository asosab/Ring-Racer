import {tripoLoader} from './tripo-assets.js';

const sources=new Map();
export function loadWalkingSource(sex) {
  if(!['hombre','mujer'].includes(sex)) return Promise.reject(new Error('Personaje desconocido'));
  if(!sources.has(sex)) {
    const url=new URL('./assets/caminata-'+sex+'-tripo.glb',import.meta.url).href;
    sources.set(sex,tripoLoader.loadAsync(url).then(gltf=>{
      gltf.scene.animations=gltf.animations;
      return gltf.scene;
    }).catch(error=>{sources.delete(sex);throw error;}));
  }
  return sources.get(sex);
}
