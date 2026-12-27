import assert from 'node:assert/strict';
import * as T from 'three';
import {createCentroPresencia} from '../centro-presencia.js';
import {createCentroCamera} from '../centro-camara.js';

class Element {
  constructor() {this.style={};this.children=[];this.events=new Map();}
  append(child) {this.children.push(child);child.parent=this;}
  remove() {if(this.parent) this.parent.children=this.parent.children.filter(c=>c!==this);}
  setAttribute() {}
  addEventListener(name,fn) {if(!this.events.has(name)) this.events.set(name,new Set());this.events.get(name).add(fn);}
  removeEventListener(name,fn) {const f=this.events.get(name);f?.delete(fn);if(!f?.size)this.events.delete(name);}
  emit(name,event) {for(const fn of this.events.get(name)||[]) fn(event);}
  setPointerCapture() {}
}
globalThis.document={createElement:()=>new Element()};
const scene=new T.Scene(),container=new Element(),camera=new T.PerspectiveCamera(55,1,.1,500);
const presence=createCentroPresencia(T,scene,container);
presence.update([{id:'self',x:0,z:0},{id:'other',name:'Ana',x:2,z:4,y:1,yaw:Math.PI/2},
  {id:'horse',name:'Luis',x:3,z:5,riding:true}], 'self');
presence.render(camera,.05);
assert.equal(scene.children[0].children.length,2);
assert.equal(container.children[0].children.length,2);
assert.equal(container.children[0].children[0].textContent,'Ana');
presence.update([], 'self');presence.render(camera,.05);
assert.equal(scene.children[0].children.length,0);
const canvas=new Element(),orbit=createCentroCamera(camera,canvas);
canvas.emit('pointerdown',{pointerId:1,pointerType:'mouse',button:0,clientX:10,clientY:20});
canvas.emit('pointermove',{pointerId:1,clientX:110,clientY:20});
assert.equal(orbit.getYaw(),.6);
canvas.emit('pointerup',{pointerId:1});
orbit.update({x:2,y:1,z:3});
assert.ok(Number.isFinite(camera.position.x));
orbit.setYaw(Math.PI);assert.equal(orbit.getYaw(),Math.PI);
orbit.dispose();presence.dispose();
assert.equal(canvas.events.size,0);assert.equal(container.children.length,0);
console.log('Presencia y cámara del centro correctas.');
