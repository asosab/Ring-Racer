import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {MeshoptDecoder} from '../vendor/meshopt_decoder.module.js';
import {makeHistoricalFigure} from '../figura-historica.js';

async function loadWalk(sex) {
  const file=await readFile(new URL('../assets/caminata-'+sex+'-tripo.glb',import.meta.url));
  const length=file.readUInt32LE(12), json=JSON.parse(file.subarray(20,20+length));
  delete json.images;delete json.textures;delete json.materials;delete json.samplers;
  for(const mesh of json.meshes) for(const primitive of mesh.primitives) delete primitive.material;
  const raw=Buffer.from(JSON.stringify(json)), padded=Buffer.alloc(Math.ceil(raw.length/4)*4,32);
  raw.copy(padded);
  const binary=file.subarray(20+length), header=Buffer.alloc(20);
  header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);
  header.writeUInt32LE(20+padded.length+binary.length,8);
  header.writeUInt32LE(padded.length,12);header.writeUInt32LE(0x4e4f534a,16);
  const data=Buffer.concat([header,padded,binary]);
  const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
  gltf.scene.animations=gltf.animations;
  return gltf.scene;
}
for(const sex of ['hombre','mujer']) test('Tripo walk animates independent '+sex+' skeletons',async()=>{
  const source=await loadWalk(sex);
  assert.equal(source.animations[0].name.toLowerCase(),'walk');
  const a=makeHistoricalFigure(source,{sex}),b=makeHistoricalFigure(source,{sex});
  assert.ok(a && b);
  function foot(root) {let found;root.traverse(o=>{if(o.isBone && /LeftFoot$/i.test(o.name))found=o;});return found;}
  const fa=foot(a.root),fb=foot(b.root);
  assert.ok(fa && fb);
  a.update(0,1);b.update(0,1);
  const initial=fb.quaternion.clone();
  a.update(Math.PI,1);
  assert.ok(fb.quaternion.angleTo(initial)<1e-6);
  assert.ok(fa.quaternion.angleTo(initial)>1e-3);
  a.root.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(a.root);
  assert.ok(bounds.max.y>1.2 && bounds.max.y<2.3);
  let hips;
  a.root.traverse(o=>{if(o.isBone && /Hips$/i.test(o.name))hips=o;});
  assert.ok(hips);
  a.update(0,1);
  const start=hips.getWorldPosition(new T.Vector3());
  for(let i=1;i<=64;i++) {
    a.update(i*Math.PI/32,1);
    const point=hips.getWorldPosition(new T.Vector3());
    assert.ok(Math.hypot(point.x-start.x,point.z-start.z)<.15,'root motion must stay in place');
  }
  a.update(0,0);
  const idle=hips.getWorldPosition(new T.Vector3());
  assert.ok(Math.hypot(idle.x-start.x,idle.z-start.z)<1e-5);
});
