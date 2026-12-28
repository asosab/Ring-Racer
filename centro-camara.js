import {createMouseLook} from './mouse-look.js';
// La cámara nunca desciende por debajo de la cabeza ni atraviesa el suelo.
export function centroCameraPose(target,{heading=0,elevation=.28,range=4.5,
  headHeight=1.65,groundHeight=()=>0,resolveCamera}={}) {
  const floor=Math.max(0,groundHeight(target.x,target.z)||0,target.y||0);
  const head=floor+headHeight,horizontal=range*Math.cos(elevation);
  let pos={x:target.x-Math.cos(heading)*horizontal,
    y:head+Math.max(0,Math.sin(elevation)*range),
    z:target.z-Math.sin(heading)*horizontal};
  if(resolveCamera) pos=resolveCamera(pos,{x:target.x,y:head,z:target.z})||pos;
  pos.y=Math.max(pos.y,head,Math.max(0,groundHeight(pos.x,pos.z)||0)+.25);
  // Al mirar hacia arriba se eleva el punto de mira desde la altura de la cámara.
  const rise=elevation<0?Math.hypot(pos.x-target.x,pos.z-target.z)*Math.tan(-elevation):0;
  const aim={x:target.x,y:elevation<0?Math.max(head,pos.y)+rise:head,z:target.z};
  return {pos,aim};
}
// Cámara en tercera persona. El arrastre permite mirar en cualquier dirección.
export function createCentroCamera(camera,element,{
  yaw=0,pitch=.28,distance=4.5,targetHeight=1.65,resolveCamera,groundHeight
}={}) {
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  let heading=yaw,elevation=pitch,range=distance,enabled=true,pointer=null,lastX=0,lastY=0;
  const oldTouchAction=element.style.touchAction;
  element.style.touchAction='none';
  function down(e) {
    if(!enabled || element.ownerDocument?.pointerLockElement===element || pointer!==null || (e.pointerType==='mouse' && e.button!==0 && e.button!==2)) return;
    pointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;
    element.setPointerCapture?.(e.pointerId);
  }
  function move(e) {
    if(!enabled || element.ownerDocument?.pointerLockElement===element || pointer!==e.pointerId) return;
    heading+=(e.clientX-lastX)*.006;
    elevation=clamp(elevation+(e.clientY-lastY)*.006,-.9,1.15);
    lastX=e.clientX;lastY=e.clientY;
  }
  function up(e) {if(pointer===e.pointerId) pointer=null;}
  function wheel(e) {
    if(!enabled) return;
    e.preventDefault();range=clamp(range*Math.exp(e.deltaY*.001),1.4,18);
  }
  function menu(e) {if(enabled) e.preventDefault();}
  element.addEventListener('pointerdown',down);
  element.addEventListener('pointermove',move);
  element.addEventListener('pointerup',up);
  element.addEventListener('pointercancel',up);
  element.addEventListener('lostpointercapture',up);
  element.addEventListener('wheel',wheel,{passive:false});
  element.addEventListener('contextmenu',menu);
  const mouse=createMouseLook(element,{enabled:()=>enabled,drag:false,
    onMove:(dx,dy)=>{heading+=dx*.006;elevation=clamp(elevation+dy*.006,-.9,1.15);}});
  function update(target) {
    const {pos,aim}=centroCameraPose(target,{heading,elevation,range,
      headHeight:target.headHeight??targetHeight,groundHeight,resolveCamera});
    camera.position.set(pos.x,pos.y,pos.z);
    camera.lookAt(aim.x,aim.y,aim.z);
  }
  function setEnabled(value) {enabled=!!value;if(!enabled) {pointer=null;mouse.release();}}
  function dispose() {
    mouse.dispose();
    element.removeEventListener('pointerdown',down);
    element.removeEventListener('pointermove',move);
    element.removeEventListener('pointerup',up);
    element.removeEventListener('pointercancel',up);
    element.removeEventListener('lostpointercapture',up);
    element.removeEventListener('wheel',wheel);
    element.removeEventListener('contextmenu',menu);
    element.style.touchAction=oldTouchAction;
  }
  return {update,getYaw:()=>heading,setYaw:value=>{if(Number.isFinite(value)) heading=value;},
    setEnabled,dispose};
}
