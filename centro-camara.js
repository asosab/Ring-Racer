import {createMouseLook} from './mouse-look.js';
// Cámara en tercera persona. El arrastre permite mirar en cualquier dirección.
export function createCentroCamera(camera,element,{
  yaw=0,pitch=.28,distance=4.5,targetHeight=1.35,resolveCamera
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
    const x=target.x,z=target.z,y=(target.y||0)+targetHeight;
    const horizontal=range*Math.cos(elevation);
    let pos={x:x-Math.cos(heading)*horizontal,y:y+Math.sin(elevation)*range,
      z:z-Math.sin(heading)*horizontal};
    if(resolveCamera) pos=resolveCamera(pos,{x,y,z})||pos;
    camera.position.set(pos.x,pos.y,pos.z);
    camera.lookAt(x,y,z);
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
