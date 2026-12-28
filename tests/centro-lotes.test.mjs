import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createFacadeLayout} from '../centro-escenarios.js';
import {createNavigation} from '../centro-navegacion.js';
import {loteRect,lotesCruzan} from '../centro-lotes.js';

test('las casas miran a la calle y comparten medianeras',()=>{
  const roads=[{points:[[-80,0],[0,0],[80,0]],width:8}];
  const houses=createFacadeLayout(roads);
  const row=houses.filter(f=>f.z>0).sort((a,b)=>a.x-b.x);
  assert.ok(row.length>=8);
  for(const f of houses) {
    assert.ok(f.height>=7.5 && f.depth===10);
    assert.ok(Math.cos(f.rotation)*(-f.z)>0);
  }
  for(let i=1;i<row.length;i++)
    assert.ok(Math.abs(row[i].x-row[i-1].x-16)<1e-6);
  const nav=createNavigation(roads,[],houses);
  assert.ok(nav.allowed(0,0));
  for(const f of houses) assert.equal(nav.allowed(f.x,f.z),false);
  assert.equal(nav.allowed(0,40),false);
});

test('las parcelas bloquean incluso una plaza o calle superpuesta',()=>{
  const house={x:0,z:0,width:16,depth:10,rotation:Math.PI/4};
  const roads=[{points:[[-50,0],[50,0]],width:8}];
  const plaza={polygon:[[-20,-20],[20,-20],[20,20],[-20,20]]};
  const nav=createNavigation(roads,[plaza],[house]);
  assert.equal(nav.allowed(0,0),false);
  assert.ok(nav.allowed(15,0));
  assert.deepEqual(nav.move(-9,0,9,0),[-9,0]);
});

test('las casas de la ciudad respetan calles, plazas y parcelas vecinas',()=>{
  const city=JSON.parse(readFileSync(new URL('../geografia/centro.json',import.meta.url),'utf8'));
  const houses=createFacadeLayout(city.roads,{landmarks:city.landmarks});
  assert.ok(houses.length>1000);
  for(let i=0;i<houses.length;i++) for(let j=i+1;j<Math.min(i+10,houses.length);j++) {
    const a=houses[i],b=houses[j];
    assert.equal(lotesCruzan(loteRect(a.x,a.z,a.width,a.depth,a.rotation),
      loteRect(b.x,b.z,b.width,b.depth,b.rotation),.05),false);
  }
});
