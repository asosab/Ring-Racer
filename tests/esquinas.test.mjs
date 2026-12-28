import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {MeshoptDecoder} from '../vendor/meshopt_decoder.module.js';
import {createFacadeLayout,createCentroEscenarios} from '../centro-escenarios.js';
import {loteRect,lotesCruzan} from '../centro-lotes.js';

test('las casas de esquina miran a dos calles y conservan sus parcelas',()=>{
  const roads=[{points:[[-70,0],[70,0]],width:8},{points:[[0,-70],[0,70]],width:8}];
  const houses=createFacadeLayout(roads),corners=houses.filter(f=>f.esquina);
  assert.ok(corners.length>0);
  assert.deepEqual(houses,createFacadeLayout(roads));
  for(const f of corners) {
    const front=[Math.sin(f.rotation),Math.cos(f.rotation)];
    const left=[-Math.cos(f.rotation),Math.sin(f.rotation)];
    assert.ok(Math.abs(f.x*front[0]+f.z*front[1])>0);
    assert.ok(f.x*front[0]+f.z*front[1]<0);
    assert.ok(f.x*left[0]+f.z*left[1]<0);
    const r=loteRect(f.x,f.z,f.width,f.depth,f.rotation);
    for(const road of [loteRect(0,0,140,8),loteRect(0,0,140,8,Math.PI/2)])
      assert.equal(lotesCruzan(r,road,.02),false);
  }
});
test('los modelos de esquina se cargan y se instancian',async()=>{
  globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1});
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  for(const [i,name] of ['lapaz','baires'].entries()) {
    const b=readFileSync(new URL('../assets/esquinas/'+name+'-tripo.glb',import.meta.url));
    assert.equal(b.toString('ascii',0,4),'glTF');
    const g=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
    const group=createCentroEscenarios(T,new T.Scene(),{models:{['corner-'+i]:g.scene},
      facades:[{x:0,z:0,width:15,depth:12,height:8,rotation:0,esquina:true,cornerStyle:i}]});
    let count=0;group.traverse(o=>{if(o.isInstancedMesh && o.material.map) count+=o.count;});
    assert.ok(count>0);
  }
});
