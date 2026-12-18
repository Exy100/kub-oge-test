import * as T from '../vendor/three.module.js';
import {PLAYER_HEIGHT,PLAYER_RADIUS} from '../physics.js';
import {withinMalwareReach} from './board-melee.js?v=2';

export const CLAW_CONTACT=.56, CLAW_RECOVERY=.98;
const rest=2.4;

// Lock the direction on the wind-up. Resolve cover, height and the player's
// actual position only once, when the claw crosses the centre of its sweep.
export function createCipherStrike(solids,onHit,onSnap){
  const ray=new T.Ray(),end=new T.Vector3(),hit=new T.Vector3(),box=new T.Box3();
  let swing=null,nextAttack=0,nextSide=-1;
  function clearPath(position,player){
    ray.origin.set(position.x,position.y+.72,position.z);
    end.set(player.x,T.MathUtils.clamp(ray.origin.y,player.y+.05,player.y+PLAYER_HEIGHT-.05),player.z);
    const length=ray.origin.distanceTo(end);
    ray.direction.subVectors(end,ray.origin).normalize();
    for(const solid of solids){
      box.setFromCenterAndSize(solid.position,solid.scale);
      if(box.containsPoint(ray.origin) || (ray.intersectBox(box,hit) && ray.origin.distanceTo(hit)<length))return false;
    }
    return true;
  }
  function update(clock,position,player){
    const dx=player.x-position.x,dz=player.z-position.z,distance=Math.hypot(dx,dz);
    const near=withinMalwareReach(dx,dz) && player.y<=position.y+1.12 && player.y+PLAYER_HEIGHT>=position.y+.4;
    if(!swing){
      if(clock<nextAttack || !near || !clearPath(position,player))return null;
      swing={start:clock,age:0,side:nextSide,yaw:Math.atan2(dx,dz),snapped:false};
      nextSide=-nextSide;nextAttack=clock+CLAW_RECOVERY+rest;
    }
    swing.age=clock-swing.start;
    const facing=distance<PLAYER_RADIUS || dx*Math.sin(swing.yaw)+dz*Math.cos(swing.yaw)>=distance*.74;
    swing.clear=near && facing && clearPath(position,player);
    swing.hit=false;
    if(!swing.snapped && swing.age>=CLAW_CONTACT){
      swing.snapped=true;
      swing.hit=swing.clear;
      onSnap(distance,swing.hit);
      if(swing.hit)onHit();
    }
    if(swing.age>=CLAW_RECOVERY)swing=null;
    return swing;
  }
  return {update,cancel(){swing=null}};
}
