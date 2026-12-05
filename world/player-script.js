import * as T from '../vendor/three.module.js';
import {MEMORY_PULSE,insideMemoryField} from '../catalog/memory-pulse.js?v=2';
import {buildMemoryPulse} from './memory-pulse.js?v=4';
import {RESONANT,scriptHold} from '../catalog/script-weapon.js?v=2';

export function scriptGrip(){
  const grip=new T.Group();
  const core=new T.Mesh(new T.IcosahedronGeometry(.12),new T.MeshStandardMaterial({color:0x705794,metalness:.35,roughness:.28}));
  core.position.y=.105;grip.add(core);
  const band=new T.Mesh(new T.TorusGeometry(.14,.017,5,20),new T.MeshStandardMaterial({color:0x8de7ba,metalness:.32}));
  band.position.copy(core.position);band.rotation.x=.9;grip.add(band);
  const other=band.clone();other.rotation.x=-.9;grip.add(other);
  return grip;
}

export function createPlayerScript(island){
  const visual=buildMemoryPulse(island);
  const field=visual.field;field.name='player-script-field';field.visible=false;
  const start=new T.Vector3(),point=new T.Vector3();
  const ground=new T.Plane(new T.Vector3(0,1,0),0);
  let shot,elapsed=0,cooldown=0;
  return {
    get recovery(){return Math.ceil(Math.max(0,cooldown-1e-6))},
    cast(id,ray,player,stage,origin,impact){
      if(cooldown>1e-6)return false;
      const yaw=player.rotation.y,dx=-Math.sin(yaw),dz=-Math.cos(yaw);
      if(!ray.ray.intersectPlane(ground,point) || point.distanceTo(player.position)>9)
        point.set(player.position.x+dx*8,0,player.position.z+dz*8);
      point.x=T.MathUtils.clamp(point.x,stage.center-stage.walkHalfWidth+1.5,stage.center+stage.walkHalfWidth-1.5);
      point.z=T.MathUtils.clamp(point.z,-stage.walkHalfDepth+1.5,stage.walkHalfDepth-1.5);
      field.position.set(point.x-dx,0,point.z-dz);field.rotation.y=yaw+Math.PI;
      field.worldToLocal(start.copy(origin));
      const area={x:field.position.x,z:field.position.z,yaw:field.rotation.y};
      shot={hold:scriptHold(id),impact:()=>impact(p=>insideMemoryField(area,p),scriptHold(id))};
      field.getObjectByName('memory-core').material.color.setHex(id===RESONANT?0x9676da:0x204a43);
      cooldown=MEMORY_PULSE.interval;elapsed=0;field.visible=true;visual.update(0,start,true,shot.hold);return true;
    },
    tick(dt,reduced){
      cooldown=Math.max(0,cooldown-dt);
      if(!shot)return;
      const before=elapsed;elapsed+=dt;
      if(before<MEMORY_PULSE.flight && elapsed>=MEMORY_PULSE.flight)shot.impact();
      if(elapsed>=MEMORY_PULSE.flight+shot.hold){shot=null;field.visible=false;return}
      visual.update(elapsed,start,reduced,shot.hold);
    }
  };
}
