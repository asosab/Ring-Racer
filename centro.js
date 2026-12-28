import {bloqueaPlaza24} from './plaza-24.js';
import {createAltilloFacade} from './altillo-facade.js?v=balcon-3';
import {loadWalkingSource} from './walking-models.js';
import {gameApiUrl} from './game-api.js?v=shared-2';
import * as T from 'three';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {MeshoptDecoder} from './vendor/meshopt_decoder.module.js';
import {createCentroEscenarios,createFacadeLayout} from './centro-escenarios.js';
import {createNavigation,roadWidth} from './centro-navegacion.js';
import {makeHorse,horseDesigns,horseAnimator} from './horse-models.js';
import {makeMountedRider,loadRiderSource} from './mounted-rider.js';
import {makeHistoricalFigure} from './figura-historica.js?v=walk-sync-1';
import {loadSharedCharacter} from './tripo-assets.js';
import {ALTILLO_RISE,ALTILLO_FLOOR,createAltilloBase,addAltilloTripoRails,altilloHeight,altilloWorld,moveAltillo} from './altillo-historico.js?v=balcon-3';
import {createPlayerProfile} from './player-profile.js?v=shared-2';
import {createSocialRoom} from './social-client.js?v=shared-2';
import {createCentroPresencia} from './centro-presencia.js?v=walk-sync-1';
import {createCentroCamera} from './centro-camara.js?v=head-ground-1';
import {createRelayClient} from './relay-client.js?v=shared-2';
import {loadTripo,fitTripo,orientFacade,fitBuilding} from './centro-modelos.js';
import {mergeRigidParts} from './rigid-parts.js';
import {CATEDRAL,CATEDRAL_ENTRADA,CATEDRAL_LLEGADA,cercaDeEntrada,cercaDeCatedral,enUmbralCatedral,alturaCatedral,pasoCatedral,zonaCatedral,crearCatedral} from './catedral.js';

const $=id=>document.getElementById(id);
const canvas=$('world');
let renderer;
try {renderer=new T.WebGLRenderer({canvas,antialias:false});}
catch {$('street').textContent='Este recorrido necesita gráficos 3D.';throw new Error('WebGL no disponible');}
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.15));
renderer.outputColorSpace=T.SRGBColorSpace;
const scene=new T.Scene();
scene.background=new T.Color(0xe0c8a5);
scene.fog=new T.Fog(0xe0c8a5,110,440);
const camera=new T.PerspectiveCamera(55,1,.15,550);
scene.add(new T.HemisphereLight(0xffefcf,0x9ca78c,2.2));
const sun=new T.DirectionalLight(0xffe1ad,2.1);sun.position.set(-20,40,12);scene.add(sun);
const ground=new T.Mesh(new T.PlaneGeometry(6500,6500),new T.MeshLambertMaterial({color:0xa99470}));
ground.rotation.x=-Math.PI/2;scene.add(ground);

function roadsMesh(roads) {
  const verts=[],indices=[];
  for(const road of roads) for(let i=1;i<road.points.length;i++) {
    const [ax,az]=road.points[i-1],[bx,bz]=road.points[i];
    const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
    if(!len)continue;
    const w=roadWidth(road.kind)/2,nx=-dz/len*w,nz=dx/len*w,k=verts.length/3;
    verts.push(ax+nx,.025,az+nz,ax-nx,.025,az-nz,bx+nx,.025,bz+nz,bx-nx,.025,bz-nz);
    indices.push(k,k+1,k+2,k+1,k+3,k+2);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(indices);geo.computeVertexNormals();
  scene.add(new T.Mesh(geo,new T.MeshLambertMaterial({color:0xc1a57c,side:T.DoubleSide})));
}

// Interpretación de la casona y su corredor exterior, junto a la calle Beni.
function altillo(x,z,source,rail) {
  const root=new T.Group();root.position.set(x,0,z);root.rotation.y=-Math.PI/2;scene.add(root);
  const base=createAltilloBase();root.add(base);addAltilloTripoRails(base,rail);
  const fallback=new T.Group();fallback.position.set(0,ALTILLO_RISE,-2.3);root.add(fallback);
  const mats=new Map();
  function box(color,x,y,z,w,h,d) {
    if(!mats.has(color))mats.set(color,new T.MeshLambertMaterial({color}));
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),mats.get(color));
    m.position.set(x,y,z);fallback.add(m);return m;
  }
  box(0xdac5a1,0,1.75,-.8,17,3.5,5.8);
  box(0xb49a76,0,.37,2.65,17.5,.74,2.4);
  box(0x725039,0,3.3,3.55,17.5,.18,.22);
  for(let a=-8.4;a<=8.4;a+=2.1) {
    box(0x715139,a,1.98,3.55,.17,2.5,.17);
    box(0x866344,a,3.04,3.55,.34,.20,.34);
    box(0x866344,a,2.88,3.55,.25,.12,.25);
    box(0x866344,a,.86,3.55,.26,.20,.26);
    if(a<8)box(0x523729,a+1.05,1.88,2.14,.95,2.1,.10);
    if(a<8) {
      box(0x846044,a+1.05,2.97,2.19,1.15,.14,.18);
      for(const dx of [-.53,.53])box(0x846044,a+1.05+dx,1.88,2.19,.10,2.2,.17);
      for(const dx of [-.28,0,.28])box(0x725039,a+1.05+dx,1.88,2.20,.035,1.98,.07);
    }
  }
  box(0x715139,0,1.65,3.55,17,.10,.12);
  for(let a=-8.3;a<8.3;a+=.4) {
    box(0x715139,a,1.2,3.55,.06,.8,.06);
    box(0x866344,a,1.32,3.55,.095,.15,.095);
  }
  for(const side of [-1,1]) {
    const roof=box(0x9b5137,0,3.9,side*1.85,18,.18,4.1);
    roof.rotation.x=side*.28;
  }
  box(0x84462e,0,4.47,0,18,.18,.24);
  mergeRigidParts(fallback);
  const model=source && createAltilloFacade(T,source);
  if(model) {model.position.y+=ALTILLO_RISE;root.add(model);fallback.visible=false;}
}
function sortijaMarker() {
  const group=new T.Group();scene.add(group);
  const wood=new T.MeshLambertMaterial({color:0x72503a});
  function part(geometry,material,x,y,z) {
    const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);group.add(mesh);return mesh;
  }
  for(const x of [-13,-5])part(new T.CylinderGeometry(.12,.15,3.8,8),wood,x,1.9,22);
  part(new T.BoxGeometry(8.3,.17,.17),wood,-9,3.72,22);
  part(new T.CylinderGeometry(.025,.025,1.05,6),wood,-9,3.15,22);
  part(new T.TorusGeometry(.23,.045,6,18),new T.MeshLambertMaterial({color:0xeab64e}),-9,2.42,22);
  return group;
}
const altilloPlace={id:'altillo-beni',name:'Altillo Beni',x:1,z:7,width:18,depth:18};
function ribbonMap(data,nav) {
  const mini=$('minimap'),ctx=mini.getContext('2d'),size=mini.width,pad=12;
  const xs=data.boundary.map(p=>p[0]),zs=data.boundary.map(p=>p[1]);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
  const scale=(size-2*pad)/Math.max(maxX-minX,maxZ-minZ);
  const mx=x=>pad+(x-minX)*scale, mz=z=>pad+(z-minZ)*scale;
  function line(points,color,width,fill=false) {
    if(!points?.length)return;
    ctx.beginPath();points.forEach(([x,z],i)=>ctx[i?'lineTo':'moveTo'](mx(x),mz(z)));
    ctx.strokeStyle=color;ctx.lineWidth=width;
    if(fill){ctx.fillStyle=color;ctx.fill();}else ctx.stroke();
  }
  return (x,z,dest)=>{
    ctx.clearRect(0,0,size,size);
    line(data.boundary,'#779063',1);
    for(const road of data.roads)line(road.points,'#a99977',.65);
    for(const l of data.landmarks)line(l.polygon,'#71945d',1,true);
    const dot=(px,pz,r,color)=>{ctx.beginPath();ctx.arc(mx(px),mz(pz),r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();};
    dot(altilloPlace.x,altilloPlace.z,3,'#e4bd78');
    dot(CATEDRAL.x,CATEDRAL.z,3,'#c97e52');
    if(dest)dot(dest.x,dest.z,4,'#f4d78d');
    dot(x,z,4,'#fff');
  };
}
async function loadWorld() {
  let data;
  try {
    const r=await fetch(gameApiUrl('world'));
    if(r.ok && r.headers.get('content-type')?.includes('json'))data=await r.json();
  } catch {}
  if(!data) {const r=await fetch('./geografia/centro.json');if(!r.ok)throw new Error('No se pudo cargar la geografía');data=await r.json();}
  return data;
}
async function loadModels() {
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),models={};
  const variants=Promise.all(Array.from({length:4},async(_,i)=>{
    try {
      const g=await loader.loadAsync('./assets/fachadas/fachada-'+(i+1)+'-tripo.glb');
      models['facade-'+i]=orientFacade(g.scene);
    } catch { /* La fachada procedural cubre una variante no disponible. */ }
  }));
  const corners=Promise.all(['lapaz','baires'].map(async(name,i)=>{
    try {
      const g=await loader.loadAsync('./assets/esquinas/'+name+'-tripo.glb');
      models['corner-'+i]=orientFacade(g.scene);
    } catch { /* La esquina procedural queda disponible. */ }
  }));
  models.facadeTextures={};
  const textures=Promise.all(Array.from({length:4},async(_,i)=>{
    try {
      const map=await new T.TextureLoader().loadAsync('./assets/fachadas/fachada-'+(i+1)+'-fondo.webp');
      map.colorSpace=T.SRGBColorSpace;models.facadeTextures[i]=map;
    } catch { /* Se usan vanos procedurales si falta la textura. */ }
  }));
  for(const [key,path] of Object.entries({altillo:'./assets/altillo-beni-rectangular-tripo.glb',kiosco:'./assets/kiosco-plaza-tripo.glb',estatua:'./assets/ignacio-warnes-tripo.glb'})) {
    try {models[key]=(await loader.loadAsync(path)).scene;} catch { /* Procedural scenery remains available. */ }
  }

  if(!models.altillo) {try {models.altillo=(await loader.loadAsync('./assets/altillo-historico-tripo.glb')).scene;} catch {}}
  try {models.rail=(await loader.loadAsync('./assets/altillo-baranda-tripo.glb')).scene;} catch {}
  await Promise.all([variants,textures,corners]);
  if(!Object.keys(models).some(k=>k.startsWith('facade-'))) {
    try {models.facade=orientFacade((await loader.loadAsync('./assets/casa-crucena-tripo.glb')).scene,0);} catch {}
  }
  return models;
}
async function start() {
  const [data,models,figureSources]=await Promise.all([loadWorld(),loadModels(),
    Promise.all(['hombre','mujer'].map(sex=>loadWalkingSource(sex).catch(()=>loadRiderSource(sex).catch(()=>null))))]);
  const figures={hombre:figureSources[0],mujer:figureSources[1]};
  const roads=data.roads.map(r=>({...r,width:roadWidth(r.kind)}));
  const facades=createFacadeLayout(roads,{landmarks:[...data.landmarks,altilloPlace,CATEDRAL]});
  const nav=createNavigation(roads,data.landmarks,facades);
  const scenery=createCentroEscenarios(T,scene,{landmarks:data.landmarks,facades,models,evitarObstaculos:zonaCatedral});
  roadsMesh(roads);altillo(altilloPlace.x,altilloPlace.z,models.altillo,models.rail);sortijaMarker();
  const catedral=crearCatedral(T,scene,canvas);catedral.cargarExterior();
  const profile=createPlayerProfile();
  const actor=new T.Group();scene.add(actor);
  let horse,rider,animator,tripoHorse=null,horseId='';
  function buildHorse() {
    const look=profile.value.appearance;
    if(horseId===look.horse) {rider?.setAppearance(look);return;}
    actor.clear();horseId=look.horse;tripoHorse=null;
    horse=makeHorse(horseDesigns.find(d=>d.id===horseId)||horseDesigns[0],{lite:true});
    actor.add(horse.root);
    rider=makeMountedRider(horse.body,look);animator=horseAnimator(horse);
    // El caballo Tripo camina en el paseo. Los demás colores usan las monturas del juego.
    if(horseId==='castano') {
      const current=horse;
      loadTripo('caballo-sortija').then(g=>{
        if(horse!==current)return;
        tripoHorse=fitTripo(g,{length:2.15});
        const seat=new T.Group();actor.add(tripoHorse.root,seat);
        rider=makeMountedRider(seat,profile.value.appearance);
        current.root.visible=false;
      }).catch(()=>{});
    }
  }
  buildHorse();
  for(const [i,z] of [2,7,12].entries()) {
    if(i===0) {
      loadSharedCharacter('mamanuela').then(g=>{
        const figure=fitTripo(g,{height:1.72,yaw:-Math.PI/2});
        figure.root.position.set(-1.5,ALTILLO_FLOOR,z);scene.add(figure.root);
      }).catch(()=>{});
      continue;
    }
    const sex=i===1?'hombre':'mujer';
    const figure=makeHistoricalFigure(figures[sex],{sex,color:i===1?'crema':'rojo'});
    if(!figure) continue;
    figure.root.position.set(-1.5,ALTILLO_FLOOR,z);figure.root.rotation.y=Math.PI;
    scene.add(figure.root);
  }
  const walker=new T.Group(),walkerFallback=new T.Group();scene.add(walker);walker.add(walkerFallback);
  const clothes=new T.MeshLambertMaterial({color:0x52745a});
  const body=new T.Mesh(new T.CapsuleGeometry(.20,.65,4,8),clothes);
  body.position.y=1.0;walkerFallback.add(body);
  const head=new T.Mesh(new T.SphereGeometry(.16,8,6),new T.MeshLambertMaterial({color:0xb97e55}));
  head.position.y=1.55;walkerFallback.add(head);
  for(const s of [-1,1]) {
    const leg=new T.Mesh(new T.CylinderGeometry(.07,.07,.65,6),new T.MeshLambertMaterial({color:0x51483b}));
    leg.position.set(0,.35,s*.10);walkerFallback.add(leg);
  }
  const hair=new T.Mesh(new T.SphereGeometry(.155,8,6),new T.MeshLambertMaterial({color:0x493328}));
  hair.position.set(-.06,1.55,0);walkerFallback.add(hair);
  const braid=new T.Mesh(new T.CapsuleGeometry(.055,.20,4,6),hair.material);
  braid.position.set(-.16,1.41,0);walkerFallback.add(braid);
  let walkingFigure=null;
  function updateWalker() {
    const look=profile.value.appearance;
    if(walkingFigure) {
      walkingFigure.root.removeFromParent();
      walkingFigure.root.traverse(o=>{if(o.isMesh && o.userData.figureAccent) {o.geometry.dispose();o.material.dispose();}});
    }
    walkingFigure=makeHistoricalFigure(figures[look.sex],look);
    if(walkingFigure) walker.add(walkingFigure.root);
    walkerFallback.visible=!walkingFigure;
    clothes.color.setHex(({verde:0x37765b,azul:0x315e87,rojo:0x963e38,ocre:0xb27a35,crema:0xe6d5af})[look.color]||0x37765b);
    braid.visible=look.sex==='mujer';
  }
  updateWalker();
  const label=document.createElement('div');label.className='location';label.style.cssText='top:auto;left:50%;bottom:1rem;transform:translateX(-50%);padding:.3rem .6rem';
  label.textContent=profile.value.name;canvas.parentElement.append(label);
  const places=[altilloPlace,...data.landmarks,CATEDRAL];
  const select=$('destination');
  places.forEach((p,i)=>{const o=document.createElement('option');o.value=i;o.textContent=p.name;select.append(o);});
  let x=-8,z=0,yaw=0,mounted=true,dest=null,balcony=false,remoteVisitors=[],relayRace=null,relayId='',watched=null,connected=false;
  const cameraControls=createCentroCamera(camera,canvas,{yaw:0,distance:5,
    groundHeight:(px,pz)=>Math.max(0,altilloHeight(px,pz,'centro'),alturaCatedral(px,pz))});
  const presence=createCentroPresencia(T,scene,canvas.parentElement,{figures,createMounted:p=>{
    const horse=makeHorse(horseDesigns.find(d=>d.id===p.appearance?.horse)||horseDesigns[0],{lite:true});
    const rider=makeMountedRider(horse.body,p.appearance),motion=horseAnimator(horse);
    return {root:horse.root,height:2.7,update(dt) {const phase=motion.update(dt,.6);rider.animate(phase,.6);}};
  }});
  const fields={name:$('profile-name'),sex:$('profile-sex'),color:$('profile-color'),horse:$('profile-horse')};
  fields.name.value=profile.value.name;
  for(const k of ['sex','color','horse'])fields[k].value=profile.value.appearance[k];
  function updateProfile() {
    profile.update({name:fields.name.value,appearance:{sex:fields.sex.value,color:fields.color.value,horse:fields.horse.value}});
    label.textContent=profile.value.name;buildHorse();updateWalker();
  }
  for(const field of Object.values(fields))field.addEventListener('change',updateProfile);
  let messagesKey='';
  const room=createSocialRoom(()=>({area:'centro',x,z,y:Math.max(altilloHeight(x,z,'centro'),alturaCatedral(x,z)),yaw,mounted,name:profile.value.name,
    appearance:profile.value.appearance,riding:relayRace?.phase==='running',
    race_player:relayRace?.phase==='running'?relayId:''}), (data,id)=>{
      remoteVisitors=data.visitors.filter(v=>v.id!==id).map(v=>{
        if(v.area==='centro')return {...v,riding:v.mounted};
        // La escena de sortija usa X hacia el frente y Z hacia la calle.
        if(v.riding)return null;
        return {...v,x:-7.55-v.z,z:v.x+7,y:v.y||0,yaw:Math.PI/2,riding:false};
      }).filter(Boolean);
      const signature=data.messages.map(m=>m.id).join(',');
      if(signature!==messagesKey) {
        messagesKey=signature;const list=$('world-messages');list.replaceChildren();
        for(const m of data.messages) {const row=document.createElement('p');row.textContent=m.name+': '+m.text;list.append(row);}
        list.scrollTop=list.scrollHeight;
      }
    },status=>{$('world-chat').querySelector('button').disabled=status!=='online';});
  $('world-chat').onsubmit=async e=>{
    e.preventDefault();const text=$('world-text').value.trim();if(!text)return;
    try {await room.send(text);$('world-text').value='';}catch(error){$('notice').textContent=error.message;}
  };
  let navigating=false;
  const relay=createRelayClient((race,id,watch)=>{
    relayRace=race;relayId=id;watched=watch;
    const status=$('race-status'),button=$('relay-join'),sortijaButton=$('sortija-join');
    if(race) {
      const mode=race.mode==='sortija'?'Sortija':race.mode==='pueblo'?'Carrera por el pueblo':'Postas';
      if(race.mode==='sortija' && id && !navigating &&
        ((race.phase==='waiting' && race.countdown!==null && race.countdown<=5) || ['running','finished'].includes(race.phase))) {
        try {
          sessionStorage.setItem('ring-racer-resume',JSON.stringify({race:race.id,player:id}));
          navigating=true;location.assign('./index.html?continuar=1');return;
        } catch {status.textContent='No se pudo abrir la sortija desde este navegador.';return;}
      }
      if(race.phase==='waiting')status.textContent=mode+' · salida en '+Math.ceil(race.countdown)+' s';
      else if(race.phase==='queued')status.textContent=mode+' · turno '+race.queue_position;
      else if(race.phase==='running') {
        const team=race.relay?.teams.find(t=>t.id===id);
        if(race.mode==='pueblo') {
          const stops=race.relay?.checkpoints||[];
          const next=stops.find(c=>c.distanceMeters>=(team?.distanceMeters??0));
          status.textContent=team?.finished?'Llegaste a la meta':'Carrera por el pueblo · Próximo: '+(next?.name||'Altillo Beni');
        } else status.textContent=team?.finished?'Postas · llegaste a la meta':'Postas · tramo '+((team?.legIndex??0)+1)+' de 3';
      }
      else if(race.phase==='finished') {
        const rank=race.relay?.ranking.indexOf(id);
        status.textContent=mode+' terminada · puesto '+(rank+1);
      }
      const selected=race.mode==='sortija'?sortijaButton:button;
      const other=selected===button?sortijaButton:button;
      selected.textContent=['waiting','queued'].includes(race.phase)?'Retirar anotación':race.phase==='finished'?'Cerrar resultado':'En carrera';
      if(race.phase==='running' && race.relay?.teams.find(t=>t.id===id)?.finished)selected.textContent='Seguir paseando';
      selected.disabled=race.phase==='running' && !race.relay?.teams.find(t=>t.id===id)?.finished;
      other.disabled=true;
    } else {
      status.textContent=watch?.mode==='postas'?'Postas en curso':watch?.mode==='sortija'?'Sortija en curso en el Altillo':'Paseo libre';
      button.textContent='Anotarme a la carrera por el pueblo';button.disabled=!connected;
      sortijaButton.textContent='Anotarme a la sortija';sortijaButton.disabled=!connected;
    }
  },online=>{
    connected=online;
    if(!relayRace) {$('relay-join').disabled=!online;$('sortija-join').disabled=!online;}
  });
  $('relay-join').onclick=async()=>{
    try {if(relayRace)await relay.leave();else await relay.join(profile.value,'pueblo');}
    catch(e){$('race-status').textContent=e.message;}
  };
  $('sortija-join').onclick=async()=>{
    try {if(relayRace)await relay.leave();else await relay.join(profile.value,'sortija');}
    catch(e){$('race-status').textContent=e.message;}
  };
  const keys=new Set(),map=ribbonMap(data,nav);
  const codes={KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};
  window.addEventListener('keydown',e=>{
    if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.target.isContentEditable||!codes[e.code])return;
    e.preventDefault();keys.add(codes[e.code]);
  });
  window.addEventListener('keyup',e=>{if(codes[e.code])keys.delete(codes[e.code]);});
  window.addEventListener('blur',()=>keys.clear());
  for(const b of document.querySelectorAll('[data-key]')) {
    b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);});
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>keys.delete(b.dataset.key));
  }
  function setMounted(value) {
    if(mounted===value)return;
    mounted=value;$('mount').textContent=mounted?'Bajar del caballo':'Montar a caballo';
  }
  $('mount').onclick=()=>{
    if(relayRace?.phase==='running')return;
    if(balcony) return;
    else setMounted(!mounted);
  };
  $('balcony').onclick=()=>{
    if(relayRace?.phase==='running')return;
    if(balcony) {[x,z]=altilloWorld(-8.2,4.3,'centro');}
    else {setMounted(false);[x,z]=altilloWorld(-8.2,3.4,'centro');}
    balcony=altilloHeight(x,z,'centro')>0;
    $('balcony').textContent=balcony?'Ir a la calle':'Ir al acceso del Altillo';
    yaw=Math.PI;
    cameraControls.setYaw(yaw);
  };
  let cargandoCatedral=false,vistaCatedral=false;
  const vistaBoton=$('catedral-vista');
  vistaBoton.onclick=()=>{vistaCatedral=!vistaCatedral;};
  canvas.addEventListener('pointerdown',()=>{vistaCatedral=false;});
  const entrarCatedral=$('catedral-enter');
  function salirCatedral() {
    catedral.salir();vistaCatedral=false;keys.clear();setMounted(false);
    [x,z]=CATEDRAL_ENTRADA;
    cameraControls.setYaw(Math.atan2(18.9-z,-181.5-x));
    $('notice').textContent='Saliste de la catedral hacia la plaza.';
    $('street').textContent='Catedral San Lorenzo';
  }
  async function activarEntradaCatedral() {
    if(catedral.inside) {salirCatedral();return;}
    if(cargandoCatedral || !cercaDeEntrada(x,z) || relayRace?.phase==='running')return;
    cargandoCatedral=true;entrarCatedral.disabled=true;
    $('notice').textContent='Cargando el interior de la catedral…';
    try {
      await catedral.entrar();
      if(!cercaDeEntrada(x,z) || relayRace?.phase==='running') {catedral.salir();return;}
      setMounted(false);keys.clear();
      $('notice').textContent='Recorré la nave a pie. Arrastrá para mirar y usá los controles para caminar.';
    } catch {
      $('notice').textContent='No se pudo cargar el interior. Intentá de nuevo.';
    } finally {cargandoCatedral=false;entrarCatedral.disabled=false;}
  }
  entrarCatedral.onclick=activarEntradaCatedral;
  window.addEventListener('keydown',e=>{if(e.code==='Escape' && catedral.inside) salirCatedral();});
  $('travel').onclick=()=>{
    if(relayRace?.phase==='running' || catedral.inside)return;
    balcony=false;$('balcony').textContent='Subir al Altillo';
    dest=places[Number(select.value)];
    if(dest.id===CATEDRAL.id) {
      setMounted(false);[x,z]=CATEDRAL_LLEGADA;vistaCatedral=true;
      yaw=Math.atan2(CATEDRAL.z-z,CATEDRAL.x-x);cameraControls.setYaw(yaw);
      $('notice').textContent='Llegaste frente a la catedral. Subí los peldaños y cruzá la puerta central.';return;
    }
    if(dest.id==='plaza-24-de-septiembre') {
      setMounted(false);x=-179.51;z=25;
      yaw=Math.atan2(16.99-z,-179.51-x);cameraControls.setYaw(yaw);
      $('notice').textContent='Llegaste a la plaza 24 de Septiembre.';return;
    }
    const n=nav.nearest(dest.x,dest.z,true);
    if(n){x=n.x;z=n.z;yaw=Math.atan2(dest.z-z,dest.x-x);cameraControls.setYaw(yaw);}
    $('notice').textContent='Llegaste a las inmediaciones de '+dest.name+'.';
  };
  let previous=performance.now(),mapAt=0,wasRacing=false,displayX=x,displayZ=z;
  function frame(now) {
    const dt=Math.min(.05,(now-previous)/1000);previous=now;
    const steer=Number(keys.has('right'))-Number(keys.has('left'));
    if(catedral.inside && relayRace?.phase==='running') salirCatedral();
    if(keys.size || catedral.inside || relayRace?.phase==='running' || !cercaDeCatedral(x,z)) vistaCatedral=false;
    vistaBoton.disabled=catedral.inside || relayRace?.phase==='running' || !cercaDeCatedral(x,z);
    vistaBoton.textContent=vistaCatedral?'Volver al personaje':'Ver fachada de la catedral';
    cameraControls.setEnabled(!catedral.inside && !vistaCatedral && !document.querySelector('dialog[open]') && relayRace?.phase!=='running');
    entrarCatedral.textContent=catedral.inside?'Salir de la catedral':'Entrar a la catedral';
    entrarCatedral.disabled=cargandoCatedral || (!catedral.inside && (!cercaDeEntrada(x,z) || relayRace?.phase==='running'));
    for(const id of ['travel','mount','balcony','destination']) $(id).disabled=catedral.inside;
    if(catedral.inside) {
      catedral.actualizar(camera,dt,keys);
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(w&&h && (canvas.width!==Math.floor(w*renderer.getPixelRatio()) || canvas.height!==Math.floor(h*renderer.getPixelRatio()))) {
        renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
      }
      $('street').textContent='Catedral San Lorenzo';$('detail').textContent='Interior · paseo a pie';
      renderer.render(catedral.scene,camera);requestAnimationFrame(frame);return;
    }
    const racing=relayRace?.phase==='running', team=racing?relayRace.relay?.teams.find(t=>t.id===relayId):null;
    const ridingRace=!!team && !team.finished;
    if(ridingRace) {
      x=team.position.x;z=team.position.z;
      const heading=team.position.heading;
      if(!wasRacing) {cameraControls.setYaw(heading);displayX=x;displayZ=z;}
      else cameraControls.setYaw(cameraControls.getYaw()+Math.atan2(Math.sin(heading-yaw),Math.cos(heading-yaw)));
      yaw=heading;balcony=false;setMounted(true);
      relay.control(relayRace.mode==='pueblo'
        ? {steer,throttle:Number(keys.has('forward'))-Number(keys.has('back')),sprint:keys.has('forward')}
        : {steer,throttle:keys.has('back')?.55:1,sprint:keys.has('forward')},now);
    } else {
      const forward=Number(keys.has('forward'))-Number(keys.has('back'));
      const right=Number(keys.has('right'))-Number(keys.has('left'));
      const length=Math.hypot(forward,right)||1;
      const heading=cameraControls.getYaw();
      const dx=(Math.cos(heading)*forward-Math.sin(heading)*right)/length;
      const dz=(Math.sin(heading)*forward+Math.cos(heading)*right)/length;
      const step=(mounted?5.2:2.8)*dt;
      if(dx || dz) yaw=Math.atan2(dz,dx);
      [x,z]=moveAltillo(x,z,dx*step,dz*step,'centro',(a,b)=>pasoCatedral(a,b,(px,pz)=>nav.allowed(px,pz) && !bloqueaPlaza24(px,pz)),!mounted);
      if(!mounted && !cargandoCatedral && enUmbralCatedral(x,z)) void activarEntradaCatedral();
    }
    balcony=altilloHeight(x,z,'centro')>0;
    $('balcony').textContent=balcony?'Ir a la calle':'Ir al acceso del Altillo';
    wasRacing=ridingRace;
    const blend=1-Math.exp(-dt*12);
    if(ridingRace) {displayX+=(x-displayX)*blend;displayZ+=(z-displayZ)*blend;}
    else {displayX=x;displayZ=z;}
    actor.visible=mounted && !vistaCatedral;walker.visible=!mounted && !vistaCatedral;
    const y=Math.max(altilloHeight(x,z,'centro'),alturaCatedral(x,z));
    actor.position.set(displayX,y,displayZ);walker.position.set(displayX,y,displayZ);
    actor.rotation.y=walker.rotation.y=-yaw;
    const moving=!!(team || keys.size);
    walkingFigure?.update(now*.007,!mounted&&moving?1:0);
    const phase=animator.update(dt,mounted&&moving?1:.05);rider.animate(phase,mounted&&moving?1:0);
    tripoHorse?.update(dt,moving?1.8:0);
    cameraControls.update({x:displayX,y,z:displayZ,headHeight:mounted?2.7:1.72});
    if(vistaCatedral) {
      camera.position.set(CATEDRAL.x-33,45,CATEDRAL.z-91);
      camera.lookAt(CATEDRAL.x,18,CATEDRAL.z);
    }
    const active=(relayRace?.mode==='postas'||relayRace?.mode==='pueblo')?relayRace:(watched?.mode==='postas'||watched?.mode==='pueblo')?watched:null;
    const teamIds=new Set(active?.relay?.teams.map(t=>t.id)||[]);
    const others=remoteVisitors.filter(v=>!v.race_player || !teamIds.has(v.race_player));
    if(active?.relay) for(const t of active.relay.teams) {
      if(t.id===relayId)continue;
      others.push({id:'relay-'+t.id,name:t.name,x:t.position.x,z:t.position.z,yaw:t.position.heading,
        appearance:t.appearance,riding:true,y:0});
    }
    if(watched?.mode==='sortija' && watched.phase==='running') for(const p of watched.players) {
      others.push({id:'sortija-'+p.id,name:p.name,x:-9-(p.z??0),z:p.x+7,yaw:Math.PI/2,
        appearance:p.appearance,riding:true,y:0});
    }
    presence.update(others,room.id);presence.render(camera,dt);
    scenery.userData.update(camera);
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(w&&h && (canvas.width!==Math.floor(w*renderer.getPixelRatio()) || canvas.height!==Math.floor(h*renderer.getPixelRatio()))) {
      renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
    }
    if(now-mapAt>200) {
      mapAt=now;const near=nav.nearest(x,z);
      $('street').textContent=near?.name || 'Centro histórico';
      $('detail').textContent=dest?'Destino · '+dest.name:'Exploración libre';
      map(x,z,dest);
    }
    renderer.render(scene,camera);requestAnimationFrame(frame);
  }
  $('notice').textContent=Object.keys(models).length===3?'Casonas y kiosco de Tripo cargados.':'Se muestran los modelos disponibles y la escenografía de respaldo.';
  requestAnimationFrame(frame);
}
start().catch(e=>{$('street').textContent='No se pudo abrir el centro';$('notice').textContent=e.message;});
