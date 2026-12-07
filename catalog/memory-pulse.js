import { SCRIPT_WEAPON_TYPE } from './script-weapon.js';

// Marya's field program reserves one rectangular block in the meadow's memory.
export const MEMORY_PULSE=Object.freeze({
  name:'Магнитный захват',weaponType:SCRIPT_WEAPON_TYPE,columns:3,rows:2,height:.255,flight:.72,hold:5,interval:10,
  description:'Ядро блокирует команды движения во всех шести ячейках поля.',
});

export function insideMemoryField(pulse,position,rows=MEMORY_PULSE.rows){
  const dx=position.x-pulse.x,dz=position.z-pulse.z;
  const sin=Math.sin(pulse.yaw),cos=Math.cos(pulse.yaw);
  const forward=dx*sin+dz*cos,lateral=dx*cos-dz*sin;
  // Include the perimeter when converting rotated world coordinates back to cells.
  const epsilon=1e-9;
  return forward>=-epsilon && forward<=rows+epsilon &&
    Math.abs(lateral)<=MEMORY_PULSE.columns/2+epsilon;
}

export function pulsePosition(out,start,t,rows=MEMORY_PULSE.rows){
  // Constant horizontal velocity and constant downward acceleration.
  const u=Math.max(0,Math.min(1,t));
  const depth=rows/2;
  const lift=Math.max(1.10,.25*Math.hypot(start.x,depth-start.z));
  return out.set(start.x*(1-u),start.y*(1-u)+MEMORY_PULSE.height*u+4*lift*u*(1-u),
    start.z+(depth-start.z)*u);
}
