import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {MeshoptDecoder} from '../vendor/meshopt_decoder.module.js';
for(const name of ['caballo-sortija','jinete-hombre','jinete-mujer','publico-cruceno','fachada-crucena-tripo','kiosco-plaza-tripo']) {
  const file=await readFile(new URL('../assets/'+name+'.glb',import.meta.url));
  const n=file.readUInt32LE(12),json=JSON.parse(file.subarray(20,20+n).toString());
  delete json.images;delete json.textures;delete json.materials;delete json.samplers;
  for(const m of json.meshes)for(const p of m.primitives)delete p.material;
  const encoded=Buffer.from(JSON.stringify(json)),padded=Buffer.alloc(Math.ceil(encoded.length/4)*4,32);encoded.copy(padded);
  const tail=file.subarray(20+n),head=Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(20+padded.length+tail.length,8);
  head.writeUInt32LE(padded.length,12);head.writeUInt32LE(0x4e4f534a,16);
  const b=Buffer.concat([head,padded,tail]);
  const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
  gltf.scene.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(gltf.scene), size=bounds.getSize(new T.Vector3());
  console.log(name, 'size',size.toArray().map(n=>n.toFixed(2)), 'clips',gltf.animations.map(a=>[a.name,a.duration.toFixed(2)]));
  if(name==='caballo-sortija') gltf.scene.traverse(o=>{
    if(o.isBone) console.log(o.name,o.getWorldPosition(new T.Vector3()).toArray().map(n=>n.toFixed(3)).join(','));
  });
}
