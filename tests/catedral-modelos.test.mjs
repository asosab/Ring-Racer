import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {MeshoptDecoder} from '../vendor/meshopt_decoder.module.js';

globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1});
for(const [name,min,max] of [
  ['catedral-exterior',[.97,.54,.54],[.99,.56,.56]],
  ['catedral-interior',[76,25,28],[78,27,30]]
]) test('el modelo '+name+' conserva sus dimensiones',async()=>{
  const b=readFileSync(new URL('../assets/'+name+'.glb',import.meta.url));
  assert.equal(b.toString('ascii',0,4),'glTF');
  const data=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
  const g=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data,'');
  const size=new T.Box3().setFromObject(g.scene).getSize(new T.Vector3()).toArray();
  size.forEach((n,i)=>assert.ok(n>=min[i] && n<=max[i],String(size)));
});

