// Marya's field program reserves one rectangular block in the meadow's memory.
export const MEMORY_PULSE=Object.freeze({
  name:'Магнитный захват',columns:3,rows:2,height:.255,flight:.72,hold:5,interval:10,
  description:'Каждая клетка поляны связана с ячейкой памяти. Ядро несёт программу «Магнитный захват». При приземлении она блокирует команды движения во всех шести ячейках сразу.',
});

export function pulsePosition(out,start,t){
  // Constant horizontal velocity and constant downward acceleration.
  const u=Math.max(0,Math.min(1,t));
  return out.set(start.x*(1-u),start.y*(1-u)+MEMORY_PULSE.height*u+4*1.10*u*(1-u),
    start.z+(1.35-start.z)*u);
}
