import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {MeshoptDecoder} from '../vendor/meshopt_decoder.module.js';
import {createAltilloFacade} from '../altillo-facade.js';

globalThis.self=globalThis;
globalThis.createImageBitmap=async ()=>({width:1,height:1});
const bytes=readFileSync(new URL('../assets/altillo-beni-rectangular-tripo.glb',import.meta.url));
assert.equal(bytes.toString('ascii',0,4),'glTF');
const buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buffer,'');
const facade=createAltilloFacade(T,scene);
const bounds=new T.Box3().setFromObject(facade);
const size=bounds.getSize(new T.Vector3());
for(const [actual,expected] of [[size.x,17.8],[size.y,4.45],[size.z,7.7],[bounds.min.y,0],[bounds.max.z,3.5]])
  assert.ok(Math.abs(actual-expected)<.001, `Dimensión inesperada: ${actual}`);
assert.throws(()=>createAltilloFacade(T,new T.Group()),/dimensiones/);
console.log('Fachada Tripo válida y ajustada al corredor de la calle.');
