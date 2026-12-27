import test from 'node:test';
import assert from 'node:assert/strict';
import {createRaceControls} from '../race-controls.js';

class Surface extends EventTarget {
  style = {touchAction:'pan-y'};
  captured = new Set();
  getBoundingClientRect() { return {left:10, top:20, width:1000, height:500}; }
  setPointerCapture(id) { this.captured.add(id); }
  releasePointerCapture(id) { this.captured.delete(id); }
}
function event(target, type, fields = {}) {
  const e = new Event(type, {cancelable:true});
  Object.assign(e, fields);
  target.dispatchEvent(e);
  return e;
}
function pointer(target, type, id, x, y, pointerType = 'touch') {
  return event(target, type, {pointerId:id, clientX:x, clientY:y, pointerType, button:0});
}
function setup() {
  const surface = new Surface(), keyboardTarget = new EventTarget(), strikes = [];
  const controls = createRaceControls({surface, keyboardTarget, onStrike:s => strikes.push(s)});
  return {surface, keyboardTarget, strikes, controls};
}

test('two independent fingers steer, accelerate and aim before releasing the pole', () => {
  const {surface, controls, strikes} = setup();
  controls.setActive(true);
  assert.equal(surface.style.touchAction, 'none');
  pointer(surface, 'pointerdown', 1, 210, 320);
  pointer(surface, 'pointerdown', 2, 810, 320);
  assert.deepEqual([...surface.captured], [1,2]);
  pointer(surface, 'pointermove', 1, 300, 280);
  pointer(surface, 'pointermove', 2, 880, 285);
  const state = controls.read();
  assert.equal(state.steer, .75);
  assert.equal(state.sprint, true);
  assert.ok(state.aimSide > 0 && state.aim > 2.42);
  assert.equal(strikes.length, 0);
  pointer(surface, 'pointerup', 2, 880, 285);
  assert.deepEqual(strikes, [state]);
  assert.equal(controls.read().steer, .75);
  pointer(surface, 'pointerup', 1, 300, 280);
  assert.equal(controls.read().steer, 0);
  assert.equal(surface.captured.size, 0);
  controls.dispose();
  assert.equal(surface.style.touchAction, 'pan-y');
});

test('braking, clamping and cancellation never produce an accidental strike', () => {
  const {surface, controls, strikes} = setup();
  controls.setActive(true);
  pointer(surface, 'pointerdown', 3, 200, 200);
  pointer(surface, 'pointermove', 3, 700, 500);
  assert.equal(controls.read().steer, 1);
  assert.ok(controls.read().throttle < .2);
  pointer(surface, 'pointerdown', 4, 800, 200);
  pointer(surface, 'pointermove', 4, 1200, -500);
  assert.equal(controls.read().aim, 2.85);
  assert.equal(controls.read().aimSide, 1.25);
  pointer(surface, 'pointercancel', 4, 1200, -500);
  assert.equal(strikes.length, 0);
  controls.setActive(false);
  assert.deepEqual(controls.read(), {steer:0, throttle:1, sprint:false, aim:2.42, aimSide:0});
  assert.equal(surface.captured.size, 0);
});

test('keyboard and mouse remain usable and inactive controls do nothing', () => {
  const {surface, keyboardTarget, controls, strikes} = setup();
  event(keyboardTarget, 'keydown', {code:'KeyD'});
  assert.equal(controls.read().steer, 0);
  controls.setActive(true);
  event(keyboardTarget, 'keydown', {code:'KeyD'});
  event(keyboardTarget, 'keydown', {code:'KeyL'});
  controls.update(.1);
  assert.equal(controls.read().steer, 1);
  assert.ok(controls.read().aimSide > 0);
  event(keyboardTarget, 'keydown', {code:'Space', repeat:false});
  event(keyboardTarget, 'keydown', {code:'Space', repeat:true});
  assert.equal(strikes.length, 1);
  event(keyboardTarget, 'blur');
  assert.equal(controls.read().steer, 0);
  pointer(surface, 'pointerdown', 9, 510, 270, 'mouse');
  assert.equal(strikes.length, 2);
  assert.equal(strikes[1].aimSide, 0);
  controls.dispose();
  pointer(surface, 'pointerdown', 9, 510, 270, 'mouse');
  assert.equal(strikes.length, 2);
});
