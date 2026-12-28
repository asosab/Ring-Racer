import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {centroCameraPose,createCentroCamera} from '../centro-camara.js';

test('al mirar arriba la cámara parte de la cabeza y apunta hacia arriba',()=>{
  for(const floor of [0,.72,2.56]) for(const headHeight of [1.72,2.7]) {
    const {pos,aim}=centroCameraPose({x:2,y:floor,z:3},{headHeight,elevation:-.9,range:5});
    assert.equal(pos.y,floor+headHeight);
    assert.ok(aim.y>pos.y);
  }
});
test('la cámara permanece sobre el suelo incluso si el resolvedor baja su posición',()=>{
  const {pos,aim}=centroCameraPose({x:0,y:0,z:0},{
    elevation:-.5,headHeight:1.72,groundHeight:()=>4,
    resolveCamera:()=>({x:8,y:-100,z:9})
  });
  assert.ok(pos.y>=4.25 && pos.y>=5.72);
  assert.ok(aim.y>pos.y);
  for(const elevation of [-.9,-.1,0,.28,1.15]) {
    const p=centroCameraPose({x:1,y:0,z:2},{elevation,headHeight:1.72}).pos;
    assert.ok(p.y>=1.72);
  }
});
test('el arrastre hacia arriba orienta la cámara sin hundirla',()=>{
  const listeners=new Map(),el={style:{},
    addEventListener(k,f){if(!listeners.has(k))listeners.set(k,new Set());listeners.get(k).add(f);},
    removeEventListener(k,f){listeners.get(k)?.delete(f);},setPointerCapture(){}};
  const emit=(k,e)=>{for(const fn of listeners.get(k)||[])fn(e);};
  const camera=new T.PerspectiveCamera(),controls=createCentroCamera(camera,el);
  emit('pointerdown',{pointerId:1,pointerType:'mouse',button:2,clientX:10,clientY:200});
  emit('pointermove',{pointerId:1,clientX:10,clientY:0});
  controls.update({x:0,y:0,z:0,headHeight:1.72});
  assert.equal(camera.position.y,1.72);
  assert.ok(camera.getWorldDirection(new T.Vector3()).y>0);
  controls.dispose();
});

