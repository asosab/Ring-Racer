import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {MeshoptDecoder} from '../vendor/meshopt_decoder.module.js';
import {fitModel} from '../mounted-rider.js';
import {makeHistoricalFigure,bakeHistoricalFigure} from '../figura-historica.js';
import {horseDesigns, makeHorse, poseHorse} from '../horse-models.js';

// Keep the real skeleton and geometry while omitting textures in Node.
async function loadRig(sex,filename='jinete-'+sex+'.glb') {
  const file=await readFile(new URL('../assets/'+filename, import.meta.url));
  const jsonLength=file.readUInt32LE(12);
  const json=JSON.parse(file.subarray(20,20+jsonLength).toString());
  delete json.images; delete json.textures; delete json.materials; delete json.samplers;
  for (const mesh of json.meshes) for (const primitive of mesh.primitives) delete primitive.material;
  const text=Buffer.from(JSON.stringify(json));
  const padded=Buffer.alloc(Math.ceil(text.length/4)*4,0x20);
  text.copy(padded);
  const binary=file.subarray(20+jsonLength);
  const header=Buffer.alloc(20);
  header.writeUInt32LE(0x46546c67,0); header.writeUInt32LE(2,4);
  header.writeUInt32LE(20+padded.length+binary.length,8);
  header.writeUInt32LE(padded.length,12); header.writeUInt32LE(0x4e4f534a,16);
  const data=Buffer.concat([header,padded,binary]);
  return (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')).scene;
}

for (const [sex,filename] of [['hombre','jinete-hombre-historico.glb'],['mujer','jinete-mujer-historica.glb']]) {
  test('pose historical '+sex+' on foot and in the saddle',async()=>{
    const source=await loadRig(sex,filename);
    const figure=makeHistoricalFigure(source,{sex,color:'rojo'});
    assert.ok(figure);
    figure.update(1,1);
    figure.root.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(figure.root);
    assert.ok(Number.isFinite(bounds.max.y) && bounds.max.y>1.4 && bounds.max.y<2.1);
    const baked=bakeHistoricalFigure(source,{sex,color:'rojo'});
    assert.ok(baked);
    const bakedBounds=new T.Box3().setFromObject(baked);
    assert.ok(bakedBounds.max.y>1.4 && bakedBounds.max.y<2.1,JSON.stringify(bakedBounds));
    baked.traverse(o=>{assert.ok(!o.isSkinnedMesh);});
    const horse=makeHorse(horseDesigns[0]);
    const rider=fitModel(source,horse.body);
    assert.ok(rider);
    rider.animate(1,1);
    horse.root.updateMatrixWorld(true);
    assert.ok(findBone(rider.wrapper,'Head').getWorldPosition(new T.Vector3()).toArray().every(Number.isFinite));
  });
}
function findBone(root,name) {
  let found;
  root.traverse(o=>{if(o.isBone && o.name.replace(/[^a-z0-9]/gi,'').toLowerCase().endsWith('mixamorig'+name.toLowerCase())) found=o;});
  return found;
}

test('adult figures use consistent standing heights regardless of source size',async()=>{
  const source=await loadRig('hombre');
  const heights=['hombre','mujer'].map(sex=>{
    const figure=makeHistoricalFigure(source,{sex,accent:false});
    return new T.Box3().setFromObject(figure.root).getSize(new T.Vector3()).y;
  });
  assert.ok(Math.abs(heights[0]-1.76)<.001);
  assert.ok(Math.abs(heights[1]-1.64)<.001);
  assert.ok(heights[0]>heights[1]);
});
for (const sex of ['hombre','mujer']) {
  test('mount '+sex+' on the saddle and animate the spine',async()=>{
    const source=await loadRig(sex);
    const horse=makeHorse(horseDesigns[0]);
    const fitted=fitModel(source,horse.body);
    assert.ok(fitted);
    horse.root.updateMatrixWorld(true);
    const hips=findBone(fitted.wrapper,'Hips').getWorldPosition(new T.Vector3());
    assert.ok(hips.distanceTo(new T.Vector3(-.07,1.62,0))<.01);
    const left=findBone(fitted.wrapper,'LeftFoot').getWorldPosition(new T.Vector3());
    const right=findBone(fitted.wrapper,'RightFoot').getWorldPosition(new T.Vector3());
    assert.ok(left.z*right.z<0);
    assert.ok(left.y<hips.y && right.y<hips.y);
    fitted.animate(1,1);
    poseHorse(horse,1,1);
    horse.root.updateMatrixWorld(true);
    assert.ok(Number.isFinite(findBone(fitted.wrapper,'Head').getWorldPosition(new T.Vector3()).y));
  });
}
test('four distinct horse coats',()=>{
  assert.equal(horseDesigns.length,4);
  assert.equal(new Set(horseDesigns.map(d=>d.coat)).size,4);
});
test('rider animation is independent of the mount heading',async()=>{
  const source=await loadRig('hombre');
  const a=new T.Group(),b=new T.Group();
  b.position.set(20,0,-10);b.rotation.y=Math.PI/2;
  const first=fitModel(source,a),second=fitModel(source,b);
  const spineA=findBone(first.wrapper,'Spine'),spineB=findBone(second.wrapper,'Spine');
  first.animate(1,1);second.animate(1,1);
  assert.ok(spineA.quaternion.angleTo(spineB.quaternion)<1e-5);
});
