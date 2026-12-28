import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {MeshoptDecoder} from '../vendor/meshopt_decoder.module.js';
import {bakeHistoricalFigure} from '../figura-historica.js';
import {ALTILLO_FLOOR,ALTILLO_ROOF,altilloRoofHeight,altilloSurface,altilloWorld,altilloHeight,createAltilloBase} from '../altillo-historico.js';

globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1});
const base=createAltilloBase();base.updateMatrixWorld(true);
const down=new T.Vector3(0,-1,0);
function topAt(x,z) {
  return new T.Raycaster(new T.Vector3(x,12,z),down).intersectObject(base,true)[0]?.point.y;
}
for(const u of [-3.4,-1.7,.2,2.1,4.1]) {
  assert.equal(altilloSurface(u,2.7),ALTILLO_FLOOR);
  for(const frame of ['game','centro']) {
    const [x,z]=altilloWorld(u,2.7,frame);
    assert.equal(altilloHeight(x,z,frame),ALTILLO_FLOOR);
  }
  assert.ok(Math.abs(topAt(u,2.7)-altilloRoofHeight(2.7))<.3,'El techo cubre el corredor');
}
for(const v of [-6.4,-4,-1.325,0,1.3,3.8])
  assert.ok(Math.abs(topAt(0,v)-altilloRoofHeight(v))<.3,'Cubierta continua en '+v);
assert.ok(altilloRoofHeight(ALTILLO_ROOF.ridge)>altilloRoofHeight(ALTILLO_ROOF.front));
for(const sex of ['hombre','mujer']) {
  const bytes=readFileSync(new URL('../assets/caminata-'+sex+'-tripo.glb',import.meta.url));
  const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  gltf.scene.animations=gltf.animations;
  const figure=bakeHistoricalFigure(gltf.scene,{sex});
  assert.ok(figure);
  assert.ok(Math.abs(new T.Box3().setFromObject(figure,true).min.y)<.0001,'Pies apoyados: '+sex);
}
console.log('Cubierta continua y personajes apoyados en el corredor.');
