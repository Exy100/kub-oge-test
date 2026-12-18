// Timings are in seconds of active board simulation. One world unit is one board cell.
const WINDUP=.45, SETTLE=.28, RECOVERY=1.45;
const ATTACK_RADIUS=4;
export function withinMalwareReach(dx,dz){
  return dx*dx+dz*dz<=ATTACK_RADIUS*ATTACK_RADIUS;
}

export function withinBoardMelee(dx,dy,dz){
  return withinMalwareReach(dx,dz) && Math.abs(dy)<1.8;
}

// Keep the barrier clear during its five-second pulse and recoil.
// A swing already in progress can finish before the discharge.
export function lockerCanSwing(clock,hasPulsed,swinging){
  const phase=clock%5;
  return (!hasPulsed || phase>=.38) && (swinging || phase<5-WINDUP-SETTLE);
}

export function createBoardMelee(){
  let start=null,contact=false,swung=false,ready=0;
  return {
    cancel(){start=null},
    // Normalised attack time, with contact at 1 and no attack at -1.
    progress(time){return start===null?-1:(time-start)/WINDUP},
    step(time,near,canAdvance,hit,swing){
      if(!near){start=null;return 0}
      if(start===null){
        if(!canAdvance || time<ready)return 0;
        start=time;contact=false;swung=false;
      }
      const age=time-start;
      if(!swung && age>=.30 && canAdvance){swung=true;swing?.()}
      if(!contact && age>=WINDUP && canAdvance){
        contact=true;ready=time+RECOVERY;
        hit();
      }
      if(age>=WINDUP+SETTLE){start=null;return 0}
      // Draw back, snap forward at contact, then settle without moving the actor's route.
      if(age<.30)return -.10*Math.sin(age/.30*Math.PI/2);
      if(age<WINDUP)return -.10+.38*(age-.30)/(WINDUP-.30);
      return .28*(1-(age-WINDUP)/SETTLE);
    },
  };
}
