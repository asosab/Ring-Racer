import * as T from 'three';
import {clone} from './vendor/utils/SkeletonUtils.js';
import {sharedCharacters,loadSharedCharacter,tripoLoader} from './tripo-assets.js';
import {makeHistoricalFigure} from './figura-historica.js';

const canvases=[...document.querySelectorAll('.view canvas')];
const renderers=canvases.map(canvas=>{
  const r=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
  r.setSize(600,800,false);
  r.outputColorSpace=T.SRGBColorSpace;
  return r;
});
const loader=tripoLoader, cache=new Map();
const select=document.querySelector('#model'), save=document.querySelector('#save');
for(const [id,entry] of Object.entries(sharedCharacters)) {
  const option=document.createElement('option');option.value=id;option.textContent=entry.name;select.append(option);
}
const status=document.querySelector('#status');
let request=0;
function draw(source) {
  const bounds=new T.Box3().setFromObject(source);
  const center=bounds.getCenter(new T.Vector3()), size=bounds.getSize(new T.Vector3());
  const height=Math.max(size.y*1.12, size.x*1.12*4/3, size.z*1.12*4/3);
  for(let i=0;i<3;i++){
    const scene=new T.Scene(); scene.background=new T.Color(0xe8dfce);
    scene.add(clone(source));
    scene.add(new T.HemisphereLight(0xfff4e2,0xb9c5cb,2.1));
    const light=new T.DirectionalLight(0xffffff,2.4);
    light.position.set(3,5,4); scene.add(light);
    const camera=new T.OrthographicCamera(-height*.375,height*.375,height/2,-height/2,.01,1000);
    const distance=Math.max(size.length()*2,1);
    const direction=[new T.Vector3(0,0,1),new T.Vector3(1,0,0),new T.Vector3(0,0,-1)][i];
    camera.position.copy(center).addScaledVector(direction,distance);
    camera.lookAt(center); renderers[i].render(scene,camera);
  }
}
async function show() {
  const token=++request, name=select.value;
  save.disabled=true;status.textContent='Cargando modelo…';
  try {
    if(!cache.has(name)) cache.set(name,name==='papa-noel'
      ?loader.loadAsync('./assets/papa-noel-camba-rig.glb'):sharedCharacters[name]
      ?loadSharedCharacter(name):loader.loadAsync(name==='mujer'?'./assets/mamanuela-camba-rig.glb':
        name==='mujer-anterior'?'./assets/jinete-mujer-historica.glb':'./assets/jinete-hombre-historico.glb'));
    const gltf=await cache.get(name);
    if(token!==request)return;
    if(name==='papa-noel') {
      const figure=makeHistoricalFigure(gltf.scene,{accent:false,armSpread:.4,forearmSpread:.18,armForward:.24});
      if(!figure) throw new Error('Pose no disponible');
      figure.root.rotation.y=-Math.PI/2;
      draw(figure.root);
    } else draw(gltf.scene);
    save.disabled=false;status.textContent='Modelo Tripo · Pose de referencia';
  } catch {if(token===request)status.textContent='No se pudo cargar el modelo.';cache.delete(name);}
}
select.addEventListener('change',show);
save.addEventListener('click',()=>{
  const out=document.createElement('canvas');out.width=1800;out.height=880;
  const ctx=out.getContext('2d');ctx.fillStyle='#e8dfce';ctx.fillRect(0,0,1800,880);
  ctx.fillStyle='#24332b';ctx.font='bold 32px sans-serif';ctx.textAlign='center';
  canvases.forEach((c,i)=>{ctx.drawImage(c,i*600,0);ctx.fillText(['Frente','Perfil','Espalda'][i],i*600+300,850);});
  const a=document.createElement('a');a.download='ring-racer-'+select.value+'.png';a.href=out.toDataURL('image/png');a.click();
});
show();
