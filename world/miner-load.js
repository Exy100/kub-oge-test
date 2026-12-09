// One working stroke lasts 3.6 seconds on the enemy's active clock.
// The shell winds up, a command crosses the lead, then the cooler responds.
export const loadPhase=time=>(time%3.6)/3.6;
export function envelope(phase,start,peak,end){
  if(phase<=start || phase>=end)return 0;
  const t=phase<peak?(phase-start)/(peak-start):(end-phase)/(end-peak);
  return t*t*(3-2*t);
}
