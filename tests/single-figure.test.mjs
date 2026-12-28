import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {keepMainComponent,relaxArms} from '../single-figure.js';

test('removes disconnected figures while preserving texture coordinates',()=>{
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0, 1,0,0, 0,1,0, 1,1,0, 5,0,0, 6,0,0, 5,1,0
  ],3));
  g.setAttribute('uv',new T.Float32BufferAttribute(new Array(14).fill(0),2));
  g.setIndex([0,1,2,1,3,2,4,5,6]);
  const main=keepMainComponent(g);
  assert.equal(main.index.count,6);
  assert.equal(main.boundingBox.max.x,1);
  assert.equal(main.getAttribute('uv'),g.getAttribute('uv'));
});

test('arm adjustment preserves finite positions and normals',()=>{
  const g=new T.BoxGeometry(1,1,1);
  const posed=relaxArms(g);
  for(const name of ['position','normal']) {
    const a=posed.getAttribute(name);
    assert.ok(Array.from(a.array).every(Number.isFinite));
  }
  assert.ok(posed.boundingBox && posed.boundingSphere);
});
