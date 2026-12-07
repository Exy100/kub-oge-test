import * as T from '../vendor/three.module.js';
import {MEMORY_PULSE,insideMemoryField} from '../catalog/memory-pulse.js?v=3';
import {buildMemoryPulse} from './memory-pulse.js?v=7';
import {RESONANT,RESONANCE,scriptStats} from '../catalog/script-weapon.js?v=3';

import {buildResonanceOrb} from './resonance-orb.js';
import {buildResonanceFog} from './resonance-fog.js';

export function scriptGrip(resonant=false){
  const grip=new T.Group();
  if(resonant){
    const orb=buildResonanceOrb(.158);
    orb.position.y=.105;grip.add(orb);return grip;
  }
  const core=new T.Mesh(new T.IcosahedronGeometry(.12),new T.MeshStandardMaterial({color:0x326551,metalness:.35,roughness:.28}));
  core.position.y=.105;grip.add(core);
  const band=new T.Mesh(new T.TorusGeometry(.14,.017,5,20),new T.MeshStandardMaterial({color:0x8de7ba,metalness:.32}));
  band.position.copy(core.position);band.rotation.x=.9;grip.add(band);
  const other=band.clone();other.rotation.x=-.9;grip.add(other);
  return grip;
}

export function createPlayerScript(island){
  const visual=buildMemoryPulse(island,RESONANCE.rows);
  const field=visual.field;field.name='player-script-field';field.visible=false;
  const start=new T.Vector3(),point=new T.Vector3();
  const ground=new T.Plane(new T.Vector3(0,1,0),0);
  let resonanceOrb,fog,shot,elapsed=0,cooldown=0;
  return {
    get recovery(){return Math.ceil(Math.max(0,cooldown-1e-6))},
    cast(id,ray,player,stage,origin,impact){
      if(cooldown>1e-6)return false;
      const yaw=player.rotation.y,dx=-Math.sin(yaw),dz=-Math.cos(yaw);
      const stats=scriptStats(id);
      const groundHit=ray.ray.intersectPlane(ground,point);
      if(id===RESONANT){
        if(!groundHit)point.set(player.position.x+dx*stats.range,0,player.position.z+dz*stats.range);
        const offsetX=point.x-player.position.x,offsetZ=point.z-player.position.z;
        const distance=Math.hypot(offsetX,offsetZ);
        if(offsetX*dx+offsetZ*dz<0){
          // The follow camera can see ground between the camera and the caster.
          point.set(player.position.x,0,player.position.z);
        }else if(distance>stats.range){
          point.x=player.position.x+offsetX*stats.range/distance;
          point.z=player.position.z+offsetZ*stats.range/distance;
        }
      }else if(!groundHit || point.distanceTo(player.position)>9){
        point.set(player.position.x+dx*8,0,player.position.z+dz*8);
      }
      // Keep the centre on walkable ground. The sample retains its original edge clearance.
      const margin=id===RESONANT?0:1.5;
      point.x=T.MathUtils.clamp(point.x,stage.center-stage.walkHalfWidth+margin,stage.center+stage.walkHalfWidth-margin);
      point.z=T.MathUtils.clamp(point.z,-stage.walkHalfDepth+margin,stage.walkHalfDepth-margin);
      field.position.set(point.x-dx*stats.rows/2,0,point.z-dz*stats.rows/2);field.rotation.y=yaw+Math.PI;
      field.worldToLocal(start.copy(origin));
      const area={x:field.position.x,z:field.position.z,yaw:field.rotation.y};
      if(id===RESONANT)fog??=buildResonanceFog(field,stats.rows);
      if(fog)fog.mist.visible=false;
      shot={resonant:id===RESONANT,...stats,impact:()=>impact(p=>insideMemoryField(area,p,stats.rows),stats.hold,stats.damage)};
      if(id===RESONANT && !resonanceOrb){
        resonanceOrb=buildResonanceOrb(.255);
        visual.projectile.add(resonanceOrb);
      }
      visual.shell.visible=id!==RESONANT;
      if(resonanceOrb)resonanceOrb.visible=id===RESONANT;
      cooldown=MEMORY_PULSE.interval;elapsed=0;field.visible=true;visual.update(0,start,true,shot.hold,shot.rows);return true;
    },
    tick(dt,reduced){
      cooldown=Math.max(0,cooldown-dt);
      if(!shot)return;
      const before=elapsed;elapsed+=dt;
      if(before<MEMORY_PULSE.flight && elapsed>=MEMORY_PULSE.flight)shot.impact();
      const age=elapsed-MEMORY_PULSE.flight;
      if(shot.resonant)fog.update(age,shot.hold,reduced);
      if(elapsed>=MEMORY_PULSE.flight+shot.hold){shot=null;field.visible=false;return}
      visual.update(elapsed,start,reduced,shot.hold,shot.rows,shot.resonant && age>=0);
    }
  };
}
