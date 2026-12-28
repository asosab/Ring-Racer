import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {enderezarCatedral,PENDIENTE_VERTICAL_CATEDRAL} from '../catedral.js';
import {CATEDRAL,CATEDRAL_ENTRADA,catedralWorld,catedralLocal,cercaDeEntrada,pasoCatedral,interiorPermitido,moverInterior} from '../catedral.js';

test('la vertical nivelada queda perpendicular a la calle',()=>{
  const matrix=enderezarCatedral(T).matrix,k=PENDIENTE_VERTICAL_CATEDRAL;
  const base=new T.Vector3(0,0,0).applyMatrix4(matrix);
  const top=new T.Vector3(-k*40,40,0).applyMatrix4(matrix);
  assert.equal(base.x,0);assert.ok(Math.abs(top.x)<1e-9);assert.equal(top.y,40);
});

test('la entrada mira a la plaza y las transformaciones son reversibles',()=>{
  const [x,z]=catedralWorld(-36,0),[a,b]=catedralLocal(x,z);
  assert.ok(Math.abs(a+36)<1e-8 && Math.abs(b)<1e-8);
  assert.ok(z<CATEDRAL.z);
  assert.ok(cercaDeEntrada(...CATEDRAL_ENTRADA));
});
test('el acceso exterior conecta con la plaza y evita atravesar la nave',()=>{
  assert.ok(pasoCatedral(...CATEDRAL_ENTRADA,()=>false));
  assert.equal(pasoCatedral(...catedralWorld(0,0),()=>true),false);
  assert.ok(pasoCatedral(1000,1000,()=>true));
});
test('el paseo interior permite la nave y los pasillos sin atravesar los bancos',()=>{
  assert.ok(interiorPermitido(30,0));assert.ok(interiorPermitido(30,10));
  assert.equal(interiorPermitido(30,5),false);
  assert.deepEqual(moverInterior(30,1.6,0,.5),[30,1.6]);
  assert.equal(interiorPermitido(80,0),false);
});

