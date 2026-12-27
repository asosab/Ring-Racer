import test from 'node:test';
import assert from 'node:assert/strict';
import {movementDirection, streetCamera} from '../street-movement.js';

const forward = movementDirection(['KeyW']);
const right = movementDirection(['KeyD']);
const fx = streetCamera.targetX-streetCamera.positionX;
const fz = streetCamera.targetZ-streetCamera.positionZ;

test('WASD and arrows move in the same screen directions', () => {
  for (const [key, arrow] of [['KeyW','ArrowUp'],['KeyS','ArrowDown'],['KeyA','ArrowLeft'],['KeyD','ArrowRight']]) {
    assert.deepEqual(movementDirection([key]), movementDirection([arrow]));
  }
  assert.ok(forward.x*fx+forward.z*fz>0);
  assert.ok(Math.abs(forward.x*fz-forward.z*fx)<1e-10);
  assert.ok(right.x*(-fz)+right.z*fx>0);
  assert.ok(Math.abs(right.x*fx+right.z*fz)<1e-10);
  assert.deepEqual(movementDirection(['KeyS']), {x:-forward.x,z:-forward.z});
  assert.deepEqual(movementDirection(['KeyA']), {x:-right.x,z:-right.z});
});

test('diagonals keep the same speed and opposite keys cancel', () => {
  const diagonal=movementDirection(['KeyW','ArrowRight']);
  assert.ok(Math.abs(Math.hypot(diagonal.x,diagonal.z)-1)<1e-10);
  const stopped=movementDirection(['KeyW','ArrowDown','KeyA','ArrowRight']);
  assert.equal(Math.hypot(stopped.x,stopped.z),0);
});
