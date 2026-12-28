import {recortarBajoCampanarios} from '../catedral-recorte.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {MeshoptDecoder} from '../vendor/meshopt_decoder.module.js';
import {crearCatedral,BASES_CAMPANARIOS,ALTURA_BASE_CAMPANARIO} from '../catedral.js';

function inside(x,z,poly) {
  let yes=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
    const [ax,az]=poly[i],[bx,bz]=poly[j];
    if((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax) yes=!yes;
  }
  return yes;
}
test('ambos campanarios tienen mampostería desde la calle hasta la maqueta',async()=>{
  const scene=new T.Scene();crearCatedral(T,scene,{addEventListener(){}});scene.updateMatrixWorld(true);
  const bases=scene.getObjectByName('bases-campanarios');
  assert.ok(bases);
  for(let i=0;i<2;i++) {
    const mesh=bases.getObjectByName('base-campanario-'+i);
    assert.ok(mesh);
    const box=new T.Box3().setFromObject(mesh);
    assert.ok(box.min.y<0 && box.max.y>=5.42);
  }
  globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1});
  const b=readFileSync(new URL('../assets/catedral-exterior.glb',import.meta.url));
  const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
    b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
  const m=gltf.scene;m.scale.set(95.238,95.238,95.238*.88);m.position.y=.242*95.238;
  const level=new T.Group();level.rotation.z=Math.atan(.0645);level.position.y=.25;level.add(m);
  level.updateMatrixWorld(true);
  const hits=[0,0],v=new T.Vector3();
  level.traverse(o=>{
    if(!o.isMesh)return;
    const clipped=recortarBajoCampanarios(T,o.geometry,o.matrixWorld);
    const left=recortarBajoCampanarios(T,o.geometry,o.matrixWorld,true);
    const reflected=new T.Matrix4().makeScale(1,1,-1).multiply(o.matrixWorld);
    for(const [geometry,matrix] of [[clipped,o.matrixWorld],[left,reflected]]) {
    const p=geometry.attributes.position,idx=geometry.index;
    assert.ok(geometry.attributes.uv && geometry.attributes.normal);
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    for(let i=0;i+2<idx.count;i+=3) {
      a.fromBufferAttribute(p,idx.getX(i)).applyMatrix4(matrix);
      b.fromBufferAttribute(p,idx.getX(i+1)).applyMatrix4(matrix);
      c.fromBufferAttribute(p,idx.getX(i+2)).applyMatrix4(matrix);
      const corners=[a,b,c],y=ALTURA_BASE_CAMPANARIO-.05;
      for(let j=0;j<3;j++) {
        const u=corners[j],v=corners[(j+1)%3];
        if((u.y>y)===(v.y>y))continue;
        const t=(y-u.y)/(v.y-u.y),x=u.x+t*(v.x-u.x),z=u.z+t*(v.z-u.z);
        BASES_CAMPANARIOS.forEach((poly,k)=>{if(inside(x,z,poly))hits[k]++;});
      }
      a.add(b).add(c).multiplyScalar(1/3);
      assert.ok(!(a.x< -30-1e-4 && a.x> -49+1e-4 && a.y<5.55-1e-4 &&
        Math.abs(a.z)>9+1e-4),'Quedó una cara bajo el apoyo');
    }
    }
  });
  assert.ok(hits[0]>5 && hits[1]>5,'Las bases deben solaparse con ambos campanarios: '+hits);
});


