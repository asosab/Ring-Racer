export const streetCamera = {
  positionX: -4.2, positionZ: 3.7,
  targetX: 2.5, targetZ: -1.1
};
const directions = {
  KeyW:'forward', ArrowUp:'forward', KeyS:'back', ArrowDown:'back',
  KeyA:'left', ArrowLeft:'left', KeyD:'right', ArrowRight:'right'
};
export function rotateStreet(x,z,yaw=0) {
  return {x:x*Math.cos(yaw)-z*Math.sin(yaw),z:x*Math.sin(yaw)+z*Math.cos(yaw)};
}
export function movementDirection(keys,yaw=0) {
  const active=d=>[...keys].some(k=>directions[k]===d);
  const forward=Number(active('forward'))-Number(active('back'));
  const right=Number(active('right'))-Number(active('left'));
  const length=Math.hypot(forward,right)||1;
  const fx=streetCamera.targetX-streetCamera.positionX;
  const fz=streetCamera.targetZ-streetCamera.positionZ;
  const magnitude=Math.hypot(fx,fz);
  return rotateStreet((forward*fx-right*fz)/magnitude/length,(forward*fz+right*fx)/magnitude/length,yaw);
}
export function streetView(yaw=0,pitch=0) {
  const position=rotateStreet(streetCamera.positionX,streetCamera.positionZ,yaw);
  const target=rotateStreet(streetCamera.targetX,streetCamera.targetZ,yaw);
  const distance=Math.hypot(streetCamera.targetX-streetCamera.positionX,streetCamera.targetZ-streetCamera.positionZ);
  const angle=Math.max(-1.1,Math.min(1.1,Math.atan2(1.55-2.9,distance)+pitch));
  return {position,target,targetY:2.9+Math.tan(angle)*distance};
}
export const movementKeys=Object.keys(directions);
