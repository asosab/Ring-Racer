export function createMouseLook(surface,{enabled=()=>true,onMove=()=>{},onChange=()=>{},drag=true}={}) {
  const doc=surface.ownerDocument;
  let pointer=null, lastX=0, lastY=0;
  const locked=()=>doc?.pointerLockElement===surface;
  function down(e) {
    if(e.pointerType!=='mouse' || e.button!==0 || !enabled()) return;
    if(locked()) return;
    pointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;
    if(drag) surface.setPointerCapture?.(e.pointerId);
    try {const result=surface.requestPointerLock?.();result?.catch?.(()=>{});} catch {}
  }
  function move(e) {
    if(!enabled()) return;
    if(locked()) onMove(e.movementX||0,e.movementY||0);
    else if(drag && pointer===e.pointerId) {
      onMove(e.clientX-lastX,e.clientY-lastY);lastX=e.clientX;lastY=e.clientY;
    }
  }
  function up(e) {if(pointer===e.pointerId) pointer=null;}
  function change() {pointer=null;onChange(locked());}
  function release() {pointer=null;if(locked()) doc?.exitPointerLock?.();}
  surface.addEventListener('pointerdown',down);
  surface.addEventListener('pointermove',move);
  function mouseMove(e) {if(locked() && enabled()) onMove(e.movementX||0,e.movementY||0);}
  doc?.addEventListener('mousemove',mouseMove);
  // Pointer events handle dragging; mousemove handles locked movement.
  function pointerMove(e) {if(!locked()) move(e);}
  surface.removeEventListener('pointermove',move);
  surface.addEventListener('pointermove',pointerMove);
  for(const event of ['pointerup','pointercancel','lostpointercapture']) surface.addEventListener(event,up);
  doc?.addEventListener('pointerlockchange',change);
  function dispose() {
    release();
    surface.removeEventListener('pointerdown',down);
    surface.removeEventListener('pointermove',pointerMove);
    for(const event of ['pointerup','pointercancel','lostpointercapture']) surface.removeEventListener(event,up);
    doc?.removeEventListener('mousemove',mouseMove);
    doc?.removeEventListener('pointerlockchange',change);
  }
  return {release,locked,dispose};
}
