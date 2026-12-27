import test from 'node:test';
import assert from 'node:assert/strict';
import {RaceMotion} from '../race-motion.js';
const race=(x,z=0)=>({id:'r',phase:'running',players:[{id:'p',x,z}]});
test('rivals interpolate between snapshots and stop extrapolating after a stall',()=>{
  const m=new RaceMotion();
  m.push(race(0),1000);m.push(race(1,1),1100);
  const middle=m.sample('p',1170);
  assert.ok(Math.abs(middle.x-.5)<.001);
  assert.ok(Math.abs(middle.z-.5)<.001);
  const late=m.sample('p',3000);
  assert.ok(late.x<=1+9*.18);
  assert.ok(late.z<=1+2.5*.18);
});
test('own steering responds between server updates without jumping on a snapshot',()=>{
  const m=new RaceMotion(),input={steer:1,throttle:1,sprint:false};
  m.push(race(0),1000);
  const a={...m.ownPosition('p',1000,.016,input)};
  const b={...m.ownPosition('p',1016,.016,input)};
  assert.ok(b.x>a.x && b.z>a.z);
  m.push(race(.15,.05),1026);
  const c={...m.ownPosition('p',1032,.016,input)};
  assert.ok(c.x>b.x && c.x-b.x<.25);
});
