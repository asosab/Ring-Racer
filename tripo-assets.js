import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {DRACOLoader} from './vendor/loaders/DRACOLoader.js';
import {MeshoptDecoder} from './vendor/meshopt_decoder.module.js';

export const sharedCharacters={
  'jinete-camba':{name:'Jinete camba',file:'jinete-camba.glb'},
  mamanuela:{name:'Mamanuela Camba',file:'mamanuela-camba.glb'},
  'papa-noel':{name:'Papá Noel Camba',file:'papa-noel-camba.glb'},
  percy:{name:'Percy',file:'percy.glb'},
  caballo:{name:'Caballo criollo',file:'caballo-criollo.glb'}
};
const draco=new DRACOLoader().setDecoderPath(new URL('./vendor/draco/',import.meta.url).href);
export const tripoLoader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setDRACOLoader(draco);
const cache=new Map();
export function loadSharedCharacter(id) {
  const entry=sharedCharacters[id];
  if(!entry) return Promise.reject(new Error('Modelo desconocido'));
  if(!cache.has(id)) {
    const url=new URL('./assets/tripo-personajes/'+entry.file,import.meta.url).href;
    cache.set(id,tripoLoader.loadAsync(url).catch(error=>{cache.delete(id);throw error;}));
  }
  return cache.get(id);
}
