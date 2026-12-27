import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {createCityIntro, nearestRoadPoint} from '../city-intro.js';

const data=JSON.parse(await readFile(new URL('../assets/santa-cruz-aerial.json',import.meta.url),'utf8'));

test('the landing is on Calle Beni near the supplied Altillo coordinates',()=>{
  const point=nearestRoadPoint(data.features);
  assert.ok(point);
  assert.ok(Math.hypot(point.x,point.z)<15);
  assert.ok(Math.hypot(point.x,point.z)>1);
  assert.ok(data.features.some(f=>/anillo/i.test(f.name)));
  assert.ok(data.features.filter(f=>f.kind==='residential').length>1000);
});

test('the aerial scene loads and renders at city and street scales',async()=>{
  const original=globalThis.fetch;
  globalThis.fetch=async()=>({ok:true,json:async()=>data});
  try {
    const intro=createCityIntro({loadTexture:async()=>new T.Texture()});
    for(let i=0;i<100 && !intro.ready && !intro.failed;i++)
      await new Promise(resolve=>setTimeout(resolve,50));
    assert.equal(intro.failed,false);
    assert.equal(intro.ready,true);
    let frames=0;
    const renderer={render(scene,camera){
      frames++;
      assert.ok(scene.children.length>5);
      assert.ok(Number.isFinite(camera.projectionMatrix.elements[0]));
      const photo=scene.children.find(x=>x.renderOrder===10);
      assert.ok(photo);
      assert.equal(photo.visible,frames===1);
      assert.equal(photo.material.opacity,frames===1?1:0);
    }};
    assert.equal(intro.render(renderer,0,1.7),true);
    assert.equal(intro.render(renderer,8,1.7),true);
    assert.equal(frames,2);
    assert.ok(Math.abs(intro.landing[0]-data.origin[0])<.0002);
  } finally {
    globalThis.fetch=original;
  }
});
