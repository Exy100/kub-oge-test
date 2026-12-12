// All deadlines use the thief's local clock. A hold or a stomp stops it.
export const KEY_INTERVAL=2.5, KEY_FLIGHT=.75, KEY_WINDUP=.45;
const SUBMIT=.30;

export function emptyKeys(e,now){
  e.keys=0;
  e.nextKey=now+KEY_INTERVAL;
  e.lastKey=null;
}

// Reconstruct a stack once for boards saved with the old 20-second animation.
export function restoreKeys(e){
  if(e.keys!=null)return;
  emptyKeys(e,e.clock);
  if(e.carrying){
    e.packetAt=e.takenAt;
    return;
  }
  const t=e.clock%20;
  if(t<10)return;
  const times=[11.5,14.15,16.8,19.65,20];
  e.keys=times.findIndex(at=>at>t);
  e.nextKey=e.clock-t+times[e.keys];
}

// Returns a packet timestamp only after the fourth key has landed.
export function collectKeys(e){
  if(e.carrying)return;
  while(e.clock>=e.nextKey){
    const at=e.nextKey;
    if(e.keys===4){
      emptyKeys(e,at);
      e.cycles++;
      e.packetAt=at;
      return at;
    }
    e.lastKey=at;
    e.keys++;
    e.nextKey=at+(e.keys===4?SUBMIT:KEY_INTERVAL);
  }
}

export function canThrowKey(e){
  return e.hp>0 && !e.hold && !e.carrying && e.keys>0 && e.keys<4 &&
    e.nextKey-e.clock>KEY_FLIGHT && (e.lastKey==null || e.clock-e.lastKey>=.26);
}

export function spendKey(e){
  if(!canThrowKey(e))return false;
  e.keys--;
  e.lastKey=null;
  return true;
}
