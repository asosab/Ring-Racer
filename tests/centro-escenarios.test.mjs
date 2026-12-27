import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createCentroEscenarios,createFacadeLayout} from '../centro-escenarios.js';

const roads=[
  {points:[[-100,0],[0,0],[100,0]],width:8},
  {points:[[0,-100],[0,100]],width:8}
];
const landmarks=[{id:'plaza-24-septiembre',x:45,z:50,width:30,depth:30,
  polygon:[[30,35],[60,35],[60,65],[30,65]]}];
const facades=createFacadeLayout(roads,{landmarks,max:100});
assert.ok(facades.length>0);
assert.deepEqual(facades,createFacadeLayout(roads,{landmarks,max:100}));
assert.equal(createFacadeLayout(roads,{max:2}).length,2);
for(const f of facades) {
  assert.ok(Number.isFinite(f.rotation));
  assert.ok(!(Math.abs(f.x-45)<15 && Math.abs(f.z-50)<15));
}
const scene=new T.Scene();
const group=createCentroEscenarios(T,scene,{landmarks,facades});
assert.equal(group.parent,scene);
group.userData.update({position:new T.Vector3(0,2,0)});
assert.ok(group.children.some(o=>o.isGroup && o.visible));
let instances=0;
group.traverse(o=>{if(o.isInstancedMesh) instances+=o.count;});
assert.ok(instances>facades.length*4);
const model=new T.Mesh(new T.BoxGeometry(2,2,2),new T.MeshBasicMaterial());
const modeled=createCentroEscenarios(T,scene,{
  landmarks:[{id:'parque-el-arenal',x:1,z:2,width:20,depth:10}],
  facades:[{x:20,z:0,style:1}],
  models:{'parque-el-arenal':model,'facade-1':model}
});
let modeledInstances=0;
modeled.traverse(o=>{if(o.isInstancedMesh && o.geometry===model.geometry) modeledInstances+=o.count;});
assert.equal(modeledInstances,1);
const city=JSON.parse(readFileSync(new URL('../geografia/centro.json',import.meta.url),'utf8'));
assert.ok(city.landmarks.some(l=>l.id==='plaza-24-de-septiembre'));
assert.ok(city.landmarks.some(l=>l.id==='parque-el-arenal'));
const cityFacades=createFacadeLayout(city.roads,{landmarks:city.landmarks});
assert.ok(cityFacades.length>1000);
console.log('Escenarios y distribución de fachadas correctos.');
