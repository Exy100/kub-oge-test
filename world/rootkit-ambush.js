import {PLAYER_RADIUS,PLAYER_HEIGHT} from '../physics.js';

export const LAUNCH=.27, CONTACT=.45;
const RETURN=.98, RECOVERY=1.45;

export function fistTouchesPlayer(fist,player){
  return Math.abs(fist.x-player.x)<=PLAYER_RADIUS && Math.abs(fist.z-player.z)<=PLAYER_RADIUS &&
    fist.y>=player.y && fist.y<=player.y+PLAYER_HEIGHT;
}

export function createRootkitAmbush(swing){
  let attack=null,ready=0;
  return {
    cancel(){attack=null},
    step(time,phase,advance,canStart,dx,dy,dz){
      // Leave enough time to retract before the scheduled flight to the HDD.
      const cycle=phase%10;
      if(!attack){
        if(!advance || time<ready || (cycle>4.5-RETURN && cycle<9) || !canStart())return null;
        attack={start:time,yaw:Math.atan2(dx,dz),distance:Math.hypot(dx,dz),dy,swung:false,struck:false};
      }
      const elapsed=time-attack.start;
      if(elapsed>=RETURN || (cycle>=4.5 && cycle<9)){attack=null;return null}
      if(advance && !attack.swung && elapsed>=LAUNCH){
        attack.swung=true;
        swing(attack.distance);
      }
      const contact=advance && !attack.struck && elapsed>=CONTACT;
      if(contact){attack.struck=true;ready=time+RECOVERY}
      // Sample full extension on the first frame crossing CONTACT, even at low FPS.
      return {yaw:attack.yaw,distance:attack.distance,dy:attack.dy,age:contact?CONTACT:elapsed,contact};
    },
  };
}
