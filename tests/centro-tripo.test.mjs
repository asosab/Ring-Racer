import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {MeshoptDecoder} from '../vendor/meshopt_decoder.module.js';
import {createCentroEscenarios} from '../centro-escenarios.js';
import {fitTripo} from '../centro-modelos.js';

// En Node basta verificar la estructura de la textura sin decodificar píxeles.
globalThis.self=globalThis;
globalThis.createImageBitmap=async ()=>({width:1,height:1});
const bytes=readFileSync(new URL('../assets/fachada-crucena-tripo.glb',import.meta.url));
const buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buffer,'');
let original;
gltf.scene.traverse(o=>{if(o.isMesh && !original) original=o;});
assert.ok(original);
const facades=Array.from({length:1000},(_,i)=>({x:(i%50)*14,z:Math.floor(i/50)*14,style:0}));
const scenery=createCentroEscenarios(T,new T.Scene(),{facades,models:{facade:gltf.scene}});
let instances=0, batches=0;
scenery.traverse(o=>{
  if(o.isInstancedMesh && o.geometry===original.geometry) {instances+=o.count;batches++;}
});
assert.equal(instances,1000);
assert.ok(batches<100);
console.log('GLB Tripo cargado y 1000 fachadas instanciadas correctamente.');

const horseBytes=readFileSync(new URL('../assets/caballo-sortija.glb',import.meta.url));
const horse=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(horseBytes.buffer.slice(horseBytes.byteOffset,horseBytes.byteOffset+horseBytes.byteLength),'');
const first=fitTripo(horse,{length:2.15}),second=fitTripo(horse,{length:2.15});
function bone(root,name) {
  let result;root.traverse(o=>{if(o.isBone && o.name===name)result=o;});return result;
}
const left=bone(first.root,'tripo0_Left_Limb_0'),right=bone(second.root,'tripo0_Left_Limb_0');
assert.ok(left && right);
const before=right.quaternion.clone();
first.update(.6);
assert.ok(right.quaternion.angleTo(before)<1e-6);
assert.ok(left.quaternion.angleTo(right.quaternion)>1e-4);
assert.throws(()=>fitTripo(horse,{}),/dimensiones/);
console.log('Las caminatas Tripo conservan animaciones independientes.');
