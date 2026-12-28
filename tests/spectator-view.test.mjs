import test from 'node:test';
import assert from 'node:assert/strict';
import {sortijaSpectator,sortijaFocus} from '../spectator-view.js';

test('town and relay races never supply the street camera target',()=>{
  for(const race of [
    {mode:'pueblo',players:[{id:'a',name:'A'}],relay:{teams:[{position:{x:10,z:20}}]}},
    {mode:'postas',players:[{id:'b'}]},
    {mode:'sortija',players:[]},
    {mode:'sortija',players:[{x:undefined,z:0}]},
    {mode:'sortija',players:[{x:NaN,z:0}]}
  ]) {
    assert.equal(sortijaSpectator(race),null);
    assert.equal(sortijaFocus(race,-6),-6);
  }
});
test('valid ring races retain their camera focus',()=>{
  const race={mode:'sortija',players:[{x:-4,z:1},{x:2,z:-1}]};
  assert.equal(sortijaSpectator(race),race);
  assert.equal(sortijaFocus(race,0),-1);
  assert.equal(sortijaFocus(null,0),0);
});
