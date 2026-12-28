import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {MeshoptDecoder} from '../vendor/meshopt_decoder.module.js';
import {createFacadeLayout,createCentroEscenarios,varianteFachada} from '../centro-escenarios.js';

test('las parcelas distribuyen las cuatro fachadas de forma estable',()=>{
  const city=JSON.parse(readFileSync(new URL('../geografia/centro.json',import.meta.url),'utf8'));
  const houses=createFacadeLayout(city.roads,{landmarks:city.landmarks});
  const counts=[0,0,0,0];
  for(const f of houses) {
    if(f.esquina) continue;
    assert.equal(f.style,varianteFachada(f.x,f.z));
    counts[f.style]++;
  }
  assert.ok(counts.every(n=>n>100),String(counts));
});

test('los cuatro frentes de Tripo contienen geometría y textura',async()=>{
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  for(let i=1;i<=4;i++) {
    const bytes=readFileSync(new URL('../assets/fachadas/fachada-'+i+'-tripo.glb',import.meta.url));
    assert.equal(bytes.toString('ascii',0,4),'glTF');
    const g=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    const bounds=new T.Box3().setFromObject(g.scene);
    assert.ok(!bounds.isEmpty());
    let textured=false;
    g.scene.traverse(o=>{if(o.isMesh && o.material.map) textured=true;});
    assert.ok(textured,'Falta textura en fachada '+i);
  }
});

test('cada variante de fachada usa su propia malla instanciada',()=>{
  const models={},facades=[];
  for(let i=0;i<4;i++) {
    models['facade-'+i]=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial());
    facades.push({x:i*20,z:0,width:16,depth:10,height:8,style:i});
  }
  const group=createCentroEscenarios(T,new T.Scene(),{models,facades});
  for(let i=0;i<4;i++) {
    let count=0;
    group.traverse(o=>{if(o.isInstancedMesh && o.geometry===models['facade-'+i].geometry) {
      count+=o.count;assert.ok(o.instanceColor);
    }});
    assert.equal(count,1);
  }
});
