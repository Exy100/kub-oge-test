import * as T from '../vendor/three.module.js';
import {PLAYER_HEIGHT,PLAYER_RADIUS} from '../physics.js';
import {canThrowKey,spendKey,KEY_WINDUP} from '../quests/logger-keys.js';

const radius=.14,gravity=12;
const bounces=[0,.145,.226,.275];

// The top cap is copied into world space at release. After that the target
// can dodge, and the thrower's patrol no longer steers the cap.
export function loggerThrow(island,keys,solids,player,onHit,sound){
  const cap=keys[0].clone();cap.name='logger-projectile';cap.visible=false;island.add(cap);
  const target=new T.Vector3(),velocity=new T.Vector3(),end=new T.Vector3();
  const ray=new T.Ray(),box=new T.Box3(),half=new T.Vector3(),point=new T.Vector3();
  let started=null,ready=0,launched=false,bounced=null,ground=0;
  const distance=p=>Math.hypot(player.x-p.x,player.z-p.z);
  function cancel(){
    if(started!=null)sound.charge.stop();
    started=bounced=null;launched=cap.visible=false;cap.scale.setScalar(1);
  }
  function prepare(e,near,dt,clear,position){
    if(!e.hp || e.carrying || e.hold){cancel();return -1}
    if(started==null && dt>0 && near && e.clock>=ready && canThrowKey(e) && clear()){
      started=e.clock;
      // Reserve the hand through recoil. Never pull a key back into USB.
      e.nextKey=Math.max(e.nextKey+KEY_WINDUP,e.clock+1.65);
      target.copy(player);
      sound.charge(distance(position));
    }
    if(started==null)return -1;
    const age=e.clock-started;
    if(!launched && age<.30)target.copy(player);
    return age;
  }
  function contactDistance(){
    if(box.containsPoint(ray.origin))return 0;
    return ray.intersectBox(box,point)?point.distanceTo(ray.origin):Infinity;
  }
  function fly(dt,time,reduced){
    const p=cap.position;
    // Sweep every segment, including the last partial frame at release.
    while(dt>0 && cap.visible && bounced==null){
      const h=Math.min(dt,1/60);dt-=h;
      end.copy(p).addScaledVector(velocity,h);end.y-=gravity*h*h/2;
      velocity.y-=gravity*h;
      ray.origin.copy(p);ray.direction.subVectors(end,p);
      const length=ray.direction.length();ray.direction.normalize();
      let wall=ray.direction.y<0?-p.y/ray.direction.y:Infinity;
      for(const solid of solids){
        half.copy(solid.scale).multiplyScalar(.5).addScalar(radius);
        box.min.copy(solid.position).sub(half);box.max.copy(solid.position).add(half);
        wall=Math.min(wall,contactDistance());
      }
      box.min.set(player.x-PLAYER_RADIUS,player.y,player.z-PLAYER_RADIUS);
      box.max.set(player.x+PLAYER_RADIUS,player.y+PLAYER_HEIGHT,player.z+PLAYER_RADIUS);
      box.expandByScalar(radius);
      const hit=contactDistance();
      if(hit<=length && hit<wall){
        cap.visible=false;sound.hit(0);onHit();return;
      }
      if(wall<=length){
        ray.at(wall,p);
        bounced=time-dt;ground=p.y;
        sound.miss(distance(p));
        break;
      }
      p.copy(end);
      if(!reduced){cap.rotation.x+=h*13;cap.rotation.z+=h*4}
    }
  }
  function update(e,age,dt,reduced){
    if(age<KEY_WINDUP || dt<=0)return;
    if(!launched){
      const key=keys[e.keys-1];
      if(!key || !spendKey(e)){cancel();return}
      launched=true;ready=started+1.90;
      key.visible=false;
      cap.visible=true;cap.material=key.material;
      key.getWorldPosition(cap.position);key.getWorldQuaternion(cap.quaternion);
      velocity.subVectors(target,cap.position);
      const duration=Math.max(.18,Math.hypot(velocity.x,velocity.z)/9);
      velocity.y+=.86+gravity*duration*duration/2;
      velocity.divideScalar(duration);
      sound.release(distance(cap.position));
    }
    if(cap.visible && bounced==null)fly(Math.min(dt,age-KEY_WINDUP),e.clock,reduced);
    if(bounced!=null){
      const t=e.clock-bounced;
      const i=bounces.findIndex(at=>at>t);
      const u=i<0?0:(t-bounces[i-1])/(bounces[i]-bounces[i-1]);
      cap.rotation.x=cap.rotation.z=0;
      cap.position.y=ground+(reduced || i<0?0:4*u*(1-u)*.16/i);
      cap.scale.setScalar(1-T.MathUtils.smoothstep(t,.265,.38));
      if(t>=.38){cap.visible=false;cap.scale.setScalar(1)}
    }
    if(!cap.visible && age>.76)cancel();
  }
  return {prepare,update,cancel,get windingUp(){return started!=null && !launched}};
}
