import assert from 'node:assert/strict';

const pages=process.argv[2]||'https://asosab.github.io/Ring-Racer/';
const api=process.argv[3]||'https://api.statetty.com/api/ring-racer/';
async function get(base,path) {
  const response=await fetch(new URL(path,base),{signal:AbortSignal.timeout(30000),cache:'no-store'});
  assert.equal(response.status,200,path+' respondió '+response.status);
  return response;
}
async function firstBytes(base,path,count) {
  const response=await fetch(new URL(path,base),{
    headers:{Range:'bytes=0-'+(count-1)},signal:AbortSignal.timeout(30000),cache:'no-store'
  });
  assert.ok(response.status===200 || response.status===206,path+' respondió '+response.status);
  const reader=response.body.getReader();
  const bytes=[];
  try {
    while(bytes.length<count) {
      const {value,done}=await reader.read();
      if(done) break;
      bytes.push(...value.slice(0,count-bytes.length));
    }
  } finally {void reader.cancel().catch(()=>{});}
  return Uint8Array.from(bytes);
}
try {
  for(const page of ['','centro.html']) {
    assert.match(await (await get(pages,page)).text(),/<canvas/i);
    console.log('OK página',page||'inicio');
  }
  const landing=await (await get(pages,'')).text();
  for(const marker of ['galeria-altillo','altillo-galeria.js','altillo-galeria.css','gallery-viewer']) {
    assert.ok(!landing.includes(marker),'La galería debe estar sólo en la landing del evento: '+marker);
  }
  const scene=await (await get(pages,'centro.js')).text();
  assert.ok(scene.includes('roof-ground-1'),'La cubierta actualizada aún no está publicada');
  const camera=await (await get(pages,'centro-camara.js')).text();
  assert.ok(camera.includes('centroCameraPose') && scene.includes('roof-ground-1'),'Falta el límite de altura de cámara');
  const altillo=await (await get(pages,'altillo-historico.js')).text();
  assert.ok(altillo.includes('moveAltillo') && altillo.includes('altilloSurface') && altillo.includes('altilloRoofHeight'),'Falta la navegación del balcón');
  for(const name of ['altillo-baranda-tripo','altillo-beni-rectangular-tripo','altillo-fachada-tripo','altillo-historico-tripo','casa-crucena-tripo','jinete-hombre-historico','jinete-mujer-historica','sombrero-sao-tripo','mamanuela-camba-rig','papa-noel-camba-rig']) {
    const data=await firstBytes(pages,'assets/'+name+'.glb',4);
    assert.equal(String.fromCharCode(...data.slice(0,4)),'glTF',name);
    console.log('OK modelo',name);
  }
  for(const name of ['jinete-camba','mamanuela-camba','papa-noel-camba','percy','caballo-criollo']) {
    const data=await firstBytes(pages,'assets/tripo-personajes/'+name+'.glb',4);
    assert.equal(String.fromCharCode(...data.slice(0,4)),'glTF',name);
    console.log('OK modelo compartido',name);
  }
  const cathedral=await (await get(pages,'catedral.js')).text();
  assert.ok(cathedral.includes('interiorPermitido'),'Falta el recorrido de la catedral');
  assert.match(scene,/crearCatedral/,'Falta la catedral en el centro');
  for (const name of ['catedral-exterior','catedral-interior','catedral-remate-tripo','ignacio-warnes-tripo']) {
    const data=await firstBytes(pages,'assets/'+name+'.glb',4);
    assert.equal(String.fromCharCode(...data),'glTF',name);
    console.log('OK modelo',name);
  }
  assert.ok(cathedral.includes('alturaCatedral') && cathedral.includes('CATEDRAL_LLEGADA'),'Falta el acceso a nivel de calle');
  assert.ok(cathedral.includes('BASES_CAMPANARIOS'),'Faltan los apoyos de los campanarios');
  const recorte=await (await get(pages,'catedral-recorte.js')).text();
  assert.ok(recorte.includes('recortarBajoCampanarios'),'Falta el recorte de las superficies inclinadas');
  assert.ok(cathedral.includes('ajustarRemateTripo') && cathedral.includes('Aceras laterales'),'Falta la integración de la catedral');
  const lots=await (await get(pages,'centro-lotes.js')).text();
  const navigation=await (await get(pages,'centro-navegacion.js')).text();
  assert.ok(lots.includes('lotesCruzan') && navigation.includes('dentroLote'),'Falta la navegación por parcelas');
  assert.ok((await (await get(pages,'centro.js')).text()).includes('createNavigation(roads,data.landmarks,facades)'),'Faltan las colisiones de las casas');
  const plaza=await (await get(pages,'plaza-24.js')).text();
  const plazaData=await (await get(pages,'plaza-24-datos.js')).text();
  assert.ok(plaza.includes('crearPlaza24') && plazaData.includes('palms'),'Falta la plaza actualizada');
  console.log('OK plaza y acceso de la catedral');
  for(let i=1;i<=4;i++) {
    const path='assets/fachadas/fachada-'+i+'-tripo.glb';
    const data=await firstBytes(pages,path,4);
    assert.equal(String.fromCharCode(...data),'glTF',path);
    const photo=await firstBytes(pages,'assets/fachadas/fachada-'+i+'-fondo.webp',12);
    assert.equal(String.fromCharCode(...photo.slice(0,4)),'RIFF');
    assert.equal(String.fromCharCode(...photo.slice(8,12)),'WEBP');
    console.log('OK fachada',i);
  }
  const scenery=await (await get(pages,'centro-escenarios.js')).text();
  assert.ok(scenery.includes('varianteFachada'),'Falta la distribución de fachadas');
  for(const name of ['lapaz','baires']) {
    const data=await firstBytes(pages,'assets/esquinas/'+name+'-tripo.glb',4);
    assert.equal(String.fromCharCode(...data),'glTF',name);
    console.log('OK esquina',name);
  }
  const central=await firstBytes(pages,'assets/catedral-remate-central-tripo.glb',4);
  assert.equal(String.fromCharCode(...central),'glTF');
  assert.ok(cathedral.includes('enderezarCatedral') && cathedral.includes('ajustarRemateCentralTripo'),
    'Falta la corrección vertical de la catedral');
  const center=await (await get(pages,'centro.html')).text();
  assert.ok(center.includes('catedral-enter'),'Falta el acceso a la catedral');
  const motion=await (await get(pages,'race-motion.js')).text();
  assert.ok(motion.includes('class RaceMotion'),'Falta la interpolación de carrera');
  const client=await (await get(pages,'race-client.js')).text();
  assert.ok(client.includes('race.winner'),'Falta la regla de sortija única');
  const status=await (await get(api,'api/status')).json();
  assert.equal(status.race_revision,'pueblo-1','NodeLab aún no ejecuta la carrera por el pueblo');
  assert.equal(status.delivery,'api-only','NodeLab aún no está en modo API');
  const root=await fetch(api,{signal:AbortSignal.timeout(30000),cache:'no-store'});
  assert.equal(root.status,404,'NodeLab aún sirve una página del juego');
  await root.body?.cancel();
  assert.equal(status.mode,'shared');
  const world=await (await get(api,'api/world')).json();
  assert.ok(world.roads.length>=400 && world.landmarks.length>0);
  console.log('OK API compartida y geografía');
} catch(error) {
  console.error('Smoke de producción falló:',error.message);
  process.exitCode=1;
}

