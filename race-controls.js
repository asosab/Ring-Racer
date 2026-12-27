const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const AIM_MIN = 1.9;
const AIM_MAX = 2.85;
const SIDE_MAX = 1.25;

// Each touch retains its starting position. The left half acts as a floating
// joystick and the right half adjusts the pole until the finger is lifted.
export function createRaceControls({surface, keyboardTarget = globalThis.window, onStrike = () => {}}) {
  if (!surface) throw new Error('Falta la superficie de carrera');
  const originalTouchAction = surface.style?.touchAction ?? '';
  const keys = new Set();
  let active = false;
  let left = null;
  let right = null;
  let aim = 2.42;
  let aimSide = 0;
  const listeners = [];
  const listen = (target, name, fn) => {
    if (!target?.addEventListener) return;
    target.addEventListener(name, fn);
    listeners.push(() => target.removeEventListener(name, fn));
  };
  const bounds = () => surface.getBoundingClientRect();
  const isEditing = target => /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(target?.tagName ?? '') || !!target?.isContentEditable;
  const capture = id => { try { surface.setPointerCapture?.(id); } catch {} };
  const release = id => { try { surface.releasePointerCapture?.(id); } catch {} };
  const clear = () => {
    if (left) release(left.id);
    if (right) release(right.id);
    left = right = null;
    keys.clear();
  };
  const read = () => {
    const keyboardSteer = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    const steer = left ? left.steer : keyboardSteer;
    const throttle = left ? left.throttle : keys.has('KeyS') ? .35 : 1;
    const sprint = !!(keys.has('ShiftLeft') || keys.has('ShiftRight') || (left && left.sprint) || keys.has('KeyW')) && throttle >= .99;
    return {steer, throttle, sprint, aim, aimSide};
  };
  const strike = () => { if (active) onStrike(read()); };
  const mouseAim = e => {
    const r = bounds();
    if (!r.width || !r.height) return;
    aim = AIM_MAX - clamp((e.clientY-r.top)/r.height, 0, 1)*(AIM_MAX-AIM_MIN);
    aimSide = clamp((e.clientX-r.left)/r.width*2-1, -1, 1)*SIDE_MAX;
  };
  const touchMove = e => {
    const r = bounds();
    if (!r.width || !r.height) return;
    if (left?.id === e.pointerId) {
      left.steer = clamp((e.clientX-left.x)/(r.width*.12), -1, 1);
      const vertical = (e.clientY-left.y)/(r.height*.22);
      left.throttle = 1-clamp(vertical, 0, .85);
      left.sprint = vertical < -.25;
    } else if (right?.id === e.pointerId) {
      aim = clamp(right.aim-(e.clientY-right.y)/(r.height*.42)*(AIM_MAX-AIM_MIN), AIM_MIN, AIM_MAX);
      aimSide = clamp(right.side+(e.clientX-right.x)/(r.width*.18)*SIDE_MAX, -SIDE_MAX, SIDE_MAX);
    }
  };
  listen(surface, 'pointerdown', e => {
    if (!active) return;
    if (e.pointerType !== 'touch') {
      if (e.button === 0) { mouseAim(e); strike(); }
      return;
    }
    const r = bounds();
    if (!r.width) return;
    const slot = e.clientX < r.left+r.width/2 ? 'left' : 'right';
    if ((slot === 'left' && left) || (slot === 'right' && right)) return;
    e.preventDefault();
    if (slot === 'left') left = {id:e.pointerId, x:e.clientX, y:e.clientY, steer:0, throttle:1, sprint:false};
    else right = {id:e.pointerId, x:e.clientX, y:e.clientY, aim, side:aimSide};
    capture(e.pointerId);
  });
  listen(surface, 'pointermove', e => {
    if (!active) return;
    if (e.pointerType === 'touch') {
      if (left?.id === e.pointerId || right?.id === e.pointerId) { e.preventDefault(); touchMove(e); }
    } else if (!left && !right) mouseAim(e);
  });
  const endPointer = (e, cancelled) => {
    if (left?.id === e.pointerId) { left = null; release(e.pointerId); }
    else if (right?.id === e.pointerId) {
      if (!cancelled && active) { touchMove(e); strike(); }
      right = null;
      release(e.pointerId);
    }
  };
  listen(surface, 'pointerup', e => endPointer(e, false));
  listen(surface, 'pointercancel', e => endPointer(e, true));
  listen(surface, 'lostpointercapture', e => endPointer(e, true));
  const handled = new Set(['KeyA','KeyD','KeyW','KeyS','KeyJ','KeyL','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight','Space']);
  listen(keyboardTarget, 'keydown', e => {
    if (!active || isEditing(e.target) || !handled.has(e.code)) return;
    e.preventDefault();
    keys.add(e.code);
    if (e.code === 'Space' && !e.repeat) strike();
  });
  listen(keyboardTarget, 'keyup', e => keys.delete(e.code));
  listen(keyboardTarget, 'blur', clear);
  return {
    setActive(value) {
      if (active === !!value) return;
      active = !!value;
      if (surface.style) surface.style.touchAction = active ? 'none' : originalTouchAction;
      if (!active) { clear(); aim = 2.42; aimSide = 0; }
    },
    update(dt) {
      if (!active) return;
      const seconds = clamp(Number.isFinite(dt) ? dt : 0, 0, .1);
      aim = clamp(aim + (Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown')))*seconds*.9, AIM_MIN, AIM_MAX);
      aimSide = clamp(aimSide + (Number(keys.has('KeyL'))-Number(keys.has('KeyJ')))*seconds*1.8, -SIDE_MAX, SIDE_MAX);
    },
    read,
    dispose() { this.setActive(false); clear(); listeners.forEach(remove => remove()); }
  };
}
