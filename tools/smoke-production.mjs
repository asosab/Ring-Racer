import assert from 'node:assert/strict';

const pages=process.argv[2]||'https://asosab.github.io/Ring-Racer/';
const api=process.argv[3]||'https://api.statetty.com/api/ring-racer/';
async function get(base,path) {
  const response=await fetch(new URL(path,base),{signal:AbortSignal.timeout(30000),cache:'no-store'});
  assert.equal(response.status,200,path+' respondió '+response.status);
  return response;
}
try {
  for(const page of ['','centro.html']) {
    assert.match(await (await get(pages,page)).text(),/<canvas/i);
    console.log('OK página',page||'inicio');
  }
  const landing=await (await get(pages,'')).text();
  assert.ok(landing.includes('galeria-altillo') && landing.includes('altillo-vista-1.webp'),'Falta la galería del Altillo');
  for(const name of ['altillo-vista-1','altillo-vista-2','altillo-referencia-1','altillo-referencia-2']) {
    const data=new Uint8Array(await (await get(pages,'assets/'+name+'.webp')).arrayBuffer());
    assert.equal(String.fromCharCode(...data.slice(0,4)),'RIFF',name);
    assert.equal(String.fromCharCode(...data.slice(8,12)),'WEBP',name);
    console.log('OK imagen',name);
  }
  for(const file of ['altillo-galeria.js','altillo-galeria.css']) {
    assert.ok((await (await get(pages,file)).text()).length>0,file);
  }
  const scene=await (await get(pages,'centro.js')).text();
  assert.ok(scene.includes('altillo-beni-rectangular-tripo'),'La fachada actualizada aún no está publicada');
  assert.ok(landing.includes('altillo-beni-vista.webp'),'El álbum aún no incluye el Altillo');
  const photo=new Uint8Array(await (await get(pages,'assets/altillo-beni-vista.webp')).arrayBuffer());
  assert.equal(String.fromCharCode(...photo.slice(8,12)),'WEBP');
  const facade=new Uint8Array(await (await get(pages,'assets/altillo-beni-rectangular-tripo.glb')).arrayBuffer());
  assert.equal(String.fromCharCode(...facade.slice(0,4)),'glTF');
  console.log('OK fachada y álbum del Altillo');
  for(const name of ['altillo-fachada-tripo','altillo-historico-tripo','casa-crucena-tripo','jinete-hombre-historico','jinete-mujer-historica','sombrero-sao-tripo','mamanuela-camba-rig','papa-noel-camba-rig']) {
    const data=new Uint8Array(await (await get(pages,'assets/'+name+'.glb')).arrayBuffer());
    assert.equal(String.fromCharCode(...data.slice(0,4)),'glTF',name);
    console.log('OK modelo',name);
  }
  for(const name of ['jinete-camba','mamanuela-camba','papa-noel-camba','percy','caballo-criollo']) {
    const data=new Uint8Array(await (await get(pages,'assets/tripo-personajes/'+name+'.glb')).arrayBuffer());
    assert.equal(String.fromCharCode(...data.slice(0,4)),'glTF',name);
    console.log('OK modelo compartido',name);
  }
  const status=await (await get(api,'api/status')).json();
  assert.equal(status.mode,'shared');
  const world=await (await get(api,'api/world')).json();
  assert.ok(world.roads.length>=400 && world.landmarks.length>0);
  console.log('OK API compartida y geografía');
} catch(error) {
  console.error('Smoke de producción falló:',error.message);
  process.exitCode=1;
}
