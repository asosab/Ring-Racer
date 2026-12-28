import * as T from '../vendor/three.module.js';
import {crearCatedral,CATEDRAL} from '../catedral.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CATEDRAL_ENTRADA,CATEDRAL_LLEGADA,catedralWorld,alturaCatedral,cercaDeEntrada,enUmbralCatedral,pasoCatedral} from '../catedral.js';
import {createNavigation} from '../centro-navegacion.js';
import {moveAltillo} from '../altillo-historico.js';
import {bloqueaPlaza24,orientacionEstatua,ESTATUA_WARNES} from '../plaza-24.js';
import {plazaDatos} from '../plaza-24-datos.js';

const world=JSON.parse(readFileSync(new URL('../geografia/centro.json',import.meta.url),'utf8'));
test('se puede caminar desde la plaza hasta la puerta por la escalera',()=>{
  const nav=createNavigation(world.roads,world.landmarks);
  const allowed=(x,z)=>pasoCatedral(x,z,(a,b)=>nav.allowed(a,b)&&!bloqueaPlaza24(a,b));
  let [x,z]=catedralWorld(-75,0),last=alturaCatedral(x,z),max=0;
  for(let a=-74.9;a<=-40.5;a+=.1) {
    const [nx,nz]=catedralWorld(a,0);
    [x,z]=moveAltillo(x,z,nx-x,nz-z,'centro',allowed,true);
    assert.ok(Math.hypot(x-nx,z-nz)<1e-6,'camino bloqueado en '+a);
    const h=alturaCatedral(x,z);
    assert.ok(h>=last-1e-6 && h-last<.15,'salto de altura en '+a);
    last=h;max=Math.max(max,h);
  }
  assert.ok(Math.abs(max-.72)<1e-6);
  assert.ok(cercaDeEntrada(x,z));
  assert.equal(cercaDeEntrada(...CATEDRAL_LLEGADA),false);
  assert.ok(enUmbralCatedral(...catedralWorld(-38.8,0)));
  assert.equal(enUmbralCatedral(...catedralWorld(-40.5,0)),false);
  assert.equal(pasoCatedral(...catedralWorld(0,0),()=>true),false);
});
test('la plaza conecta con el acceso desde el punto de llegada',()=>{
  const nav=createNavigation(world.roads,world.landmarks);
  const [ex,ez]=CATEDRAL_ENTRADA;
  for(let i=0;i<=100;i++) {
    const t=i/100,x=-179.51+(ex+179.51)*t,z=25+(ez-25)*t;
    assert.ok(pasoCatedral(x,z,(a,b)=>nav.allowed(a,b)&&!bloqueaPlaza24(a,b)),'punto '+i);
  }
});
test('el monumento y los elementos cartografiados ocupan la plaza',()=>{
  const plaza=world.landmarks.find(l=>l.id==='plaza-24-de-septiembre');
  assert.ok(plaza.polygon.length>=4 && plazaDatos.paths.length>=10);
  assert.ok(plazaDatos.palms.length>=9 && plazaDatos.benches.length>=5);
  assert.ok(bloqueaPlaza24(-179.51,16.99));
  assert.equal(bloqueaPlaza24(-179.51,25),false);
  const glb=readFileSync(new URL('../assets/ignacio-warnes-tripo.glb',import.meta.url));
  assert.equal(glb.toString('ascii',0,4),'glTF');
  assert.equal(glb.readUInt32LE(8),glb.length);
});


test('las tres puertas están abiertas y la estatua mira a la catedral',()=>{
  const scene=new T.Scene();
  crearCatedral(T,scene,{addEventListener(){}});
  let openings=0;
  scene.traverse(o=>{if(o.geometry?.type==='ExtrudeGeometry') openings+=o.geometry.parameters.shapes.holes.length;});
  assert.equal(openings,3);
  const angle=orientacionEstatua();
  const dx=CATEDRAL.x-ESTATUA_WARNES.x,dz=CATEDRAL.z-ESTATUA_WARNES.z;
  assert.ok(Math.abs(Math.sin(angle)*dz-Math.cos(angle)*dx)<1e-8);
  assert.ok(Math.sin(angle)*dx+Math.cos(angle)*dz>0);
});
