export const streetCamera = {
  positionX: -4.2, positionZ: 3.7,
  targetX: 2.5, targetZ: -1.1
};

const directions = {
  KeyW: 'forward', ArrowUp: 'forward',
  KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right'
};

export function movementDirection(keys) {
  const active = direction => [...keys].some(key => directions[key] === direction);
  const forward = Number(active('forward')) - Number(active('back'));
  const right = Number(active('right')) - Number(active('left'));
  const length = Math.hypot(forward, right) || 1;
  const fx = streetCamera.targetX - streetCamera.positionX;
  const fz = streetCamera.targetZ - streetCamera.positionZ;
  const magnitude = Math.hypot(fx, fz);
  return {
    x: (forward * fx - right * fz) / magnitude / length,
    z: (forward * fz + right * fx) / magnitude / length
  };
}

export const movementKeys = Object.keys(directions);
