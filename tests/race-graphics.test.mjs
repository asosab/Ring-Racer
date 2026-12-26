import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {makeHorse,horseDesigns,horseAnimator} from '../horse-models.js';
import {makeRaceRider} from '../race-rider.js';

function triangles(root) {
  let total=0;
  root.traverse(o=>{
    if(o.isMesh) total+=(o.geometry.index?.count ?? o.geometry.attributes.position.count)/3;
  });
  return total;
}

test('race horses use fewer triangles than the study models',()=>{
  const full=triangles(makeHorse(horseDesigns[0]).root);
  const lite=triangles(makeHorse(horseDesigns[0],{lite:true}).root);
  console.log('Triangles per horse:',{full,lite});
  assert.ok(lite<full/3);
});

test('five race mounts animate independently',()=>{
  const horses=horseDesigns.map(d=>makeHorse(d,{lite:true}));
  const riders=horses.map(h=>makeRaceRider(h.body,{sex:'mujer',color:'rojo'}));
  horses.forEach((h,i)=>{
    const phase=horseAnimator(h).update(.1,1);
    riders[i].animate(phase,1);
    assert.ok(Number.isFinite(phase));
    assert.ok(h.root.children.length>0);
    assert.ok(triangles(h.root)>0);
  });
  assert.notEqual(horses[0].body,horses[1].body);
});
