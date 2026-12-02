import * as T from '../vendor/three.module.js';
import {greenBug,UNARMED_DAMAGE} from '../catalog/bugs.js';
import {STAFF_ATTACK} from '../catalog/pulse-staff.js';
import {inWandArc} from './workshop.js?v=23';
import {buildRescueModels} from '../world/meadow-rescue-models.js?v=5';

import { MEMORY_PULSE as program, insideMemoryField } from '../catalog/memory-pulse.js';

import {createMaryaCall, callAt, callEndsAt} from './marya-call.js';

const firingAngles=[-1.19,-.69,-.235,.235,.84];
const TAU=Math.PI*2, arrival=4;
const shotInterval=2.45, windup=.60, discharge=.38;
const clamp=n=>Math.max(0,Math.min(1,n));
const smooth=n=>{const t=clamp(n);return t*t*(3-2*t)};
const mix=T.MathUtils.lerp;
const radio='Инженер Марья: «Прикрой кристалл! Я бросаю ядро с кодом. Одна команда блокирует шесть ячеек сразу. Как только захлопнутся скобы — бей!»';

export function createMeadowDefense({stage,site,island,player,camera,callClip,notify,changed,lookAtArrival,onPunch,onDroneShot,onRuneCast,onPlayerHit,solids}){
  const state=stage.defense??={phase:'quiet',time:0,nextPulse:arrival+program.interval,
    robots:Array.from({length:5},()=>({hp:greenBug.maxHp,motion:0,until:0}))};
  const call=createMaryaCall(camera,callClip);
  const x=stage.center+site.x,z=site.z;
  const group=new T.Group();group.name='meadow-defense';island.add(group);
  let models,lastHit=-Infinity,flashUntil=0,reduceMotion=false;
  const target=new T.Vector3(),emitter=new T.Vector3(),up=new T.Vector3(0,1,0);
  const shotRay=new T.Raycaster(),playerBounds=new T.Box3(),strikePoint=new T.Vector3();
  const playerLow=new T.Vector3(-.27,.08,-.27),playerHigh=new T.Vector3(.27,1.73,.27);
  let engaged=-1;
  // Resolve contact once when a pulse leaves the lens. The short trail then
  // follows its original endpoint even if the player moves during the discharge.
  function traceShot(drone,end,aimedAtPlayer){
    const path=shotRay.ray;
    path.origin.copy(emitter);path.direction.subVectors(end,emitter);
    const length=path.direction.length();
    drone.hitPlayer=false;drone.hitShield=!aimedAtPlayer;
    if(length<.001)return;
    path.direction.divideScalar(length);shotRay.far=length;
    let distance=length;
    if(aimedAtPlayer){
      models.shield.updateWorldMatrix(true,false);
      const shieldHit=shotRay.intersectObject(models.shield,false)[0];
      if(shieldHit){distance=shieldHit.distance;drone.hitShield=true}
    }
    const cover=shotRay.intersectObjects(solids,false)[0];
    if(cover && cover.distance<distance){distance=cover.distance;drone.hitShield=false}
    playerBounds.min.copy(player.position).add(playerLow);playerBounds.max.copy(player.position).add(playerHigh);
    if(path.intersectBox(playerBounds,strikePoint)){
      const contact=emitter.distanceTo(strikePoint);
      if(contact<distance){distance=contact;drone.hitPlayer=true;drone.hitShield=false}
    }
    path.at(distance,end);
  }
  const defeated=()=>state.robots.filter(robot=>!robot.hp).length;
  function positionRobot(robot,i){
    // Enter above the eastern tree line, fan out around the mineral, then take firing positions.
    const slot=(i-2)*TAU/5, age=state.time, progress=smooth((age-i*.12)/2.7);
    const motion=robot.motion;
    const sweep=smooth(motion/6), idle=clamp((motion-5)/2);
    const angle=mix(slot,firingAngles[i],sweep)+.065*Math.sin(motion*1.25+i)*idle;
    const radius=4.15+.24*Math.cos(motion*1.4+i)*idle;
    const ringX=x+Math.sin(angle)*radius,ringZ=z+Math.cos(angle)*radius;
    const body=models.drones[i].body;
    body.position.set(mix(x+18+i*.6,ringX,progress),
      mix(8+i*.33,1.24,progress),mix(z+3-i*1.6,ringZ,progress));
  }
  function face(obj,tx,tz){obj.rotation.y=Math.atan2(tx-obj.position.x,tz-obj.position.z)}
  function cast(reduced){
    const {pilot}=models;
    let nearest=null,distance=Infinity;
    models.drones.forEach(({body},i)=>{
      if(!state.robots[i].hp)return;
      const d=pilot.position.distanceToSquared(body.position);
      if(d<distance){nearest=body;distance=d}
    });
    if(!nearest)return;
    face(pilot,nearest.position.x,nearest.position.z);
    const yaw=pilot.rotation.y,field=models.pulse.field;
    field.position.set(pilot.position.x,0,pilot.position.z);field.rotation.y=yaw;
    models.pose(state.time,1,false,0,reduced);
    const origin=field.worldToLocal(models.castHand.getWorldPosition(new T.Vector3()));
    state.pulse={time:state.time,x:pilot.position.x,z:pilot.position.z,yaw,origin,landed:false};
    onRuneCast(player.position.distanceTo(pilot.position));
  }
  function land(){
    const pulse=state.pulse;
    pulse.landed=true;
    models.drones.forEach(({body},i)=>{
      if(state.robots[i].hp && insideMemoryField(pulse,body.position))
        state.robots[i].until=pulse.time+program.flight+program.hold;
    });
  }
  function display(reduced){
    const {pilot,plane,shield,drones}=models, age=state.time;
    const flight=clamp(age/arrival),jump=clamp((age-.95)/2.5);
    plane.visible=age<6.8;
    plane.position.set(x-14+age*6,6.1,z+6.5);plane.rotation.z=.04;
    pilot.position.set(age<.95?plane.position.x:mix(x-8.3,x,smooth(jump)),(1-jump)*(5.8+3*jump),z+5.35);
    pilot.scale.y=1-.12*Math.sin(Math.PI*clamp((age-3.45)/.35));
    pilot.rotation.y=state.pulse?.yaw??Math.PI;
    const victory=state.phase==='won';
    if(victory)face(pilot,player.position.x,player.position.z);
    const since=state.pulse?age-state.pulse.time:Infinity;
    const beforeCast=age-state.nextPulse;
    models.pose(age,jump,victory,beforeCast>=-.30 && beforeCast<0?beforeCast:since,reduced);
    shield.visible=!victory && flight>.2;
    shield.material.opacity=.23;models.impact.visible=false;
    group.worldToLocal(models.impact.getWorldPosition(target));
    for(const [i,drone] of drones.entries()){
      const robot=state.robots[i], {body,shade,laser,hands,hooks,eye}=drone;
      body.visible=shade.visible=!!robot.hp;laser.visible=false;
      if(!robot.hp)continue;
      positionRobot(robot,i);
      const frozen=robot.until>age;
      for(const cuff of drone.bindings){
        cuff.visible=frozen;
        if(frozen)cuff.scale.setScalar(reduced?1:1+.35*clamp(1-(program.hold-robot.until+age)/.15));
      }
      if(!reduced && !frozen)body.position.y+=.065*Math.sin(robot.motion*3.1+age*(1-flight)+i);
      const turn=smooth((age-3-i*.11)/.62);

      body.rotation.z=frozen?-.19:reduced?0:.032*Math.sin(robot.motion*2+i);
      // After immobilisation the entire wind-up is shown again, even on re-entry.
      const start=Math.max(arrival+3,robot.until)+i*.47;
      const elapsed=age-start;
      const armed=state.phase==='fight' && !frozen && elapsed>=0;
      const cycle=Math.floor(elapsed/shotInterval);
      const release=start+cycle*shotInterval+windup;
      const t=age-release;
      const firing=armed && t>=0 && t<discharge;
      if(i===engaged && body.position.distanceTo(player.position)>7)engaged=-1;
      if(armed && drone.aimCycle!==release){
        drone.aimCycle=release;
        drone.aim=i===engaged?player.position.clone():null;
        if(drone.aim)drone.aim.y+=1.06;
      }
      const aim=armed && drone.aim;
      face(body,mix(x,aim?aim.x:pilot.position.x,turn),mix(z,aim?aim.z:pilot.position.z,turn));
      drone.shotTime=release;
      const charge=armed?smooth((t+windup)/windup)*(1-smooth(t/.36)):0;
      const kick=armed?smooth(t/.065)*(1-smooth((t-.065)/.29)):0;
      const motion=reduced?0:1;
      const {chassis}=drone;
      chassis.position.z=motion*(.065*charge-.20*kick);
      chassis.rotation.x=motion*(-.09*charge+.17*kick);
      hands.forEach((hand,j)=>{
        const side=j?1:-1;
        hand.rotation.z=side*(frozen?.17:.025+.10*(1-turn)+motion*(.17*charge+.13*kick));
        hand.rotation.x=motion*(-.26*charge+.24*kick);
        hooks[j].rotation.z=side*(frozen?-.22:motion*(.055-.54*charge+.18*kick));
      });
      const hit=age<flashUntil && i===lastTarget;
      eye.material.color.setRGB(1+.65*charge,.77+.60*charge,hit?1:.63+.47*charge);
      eye.rotation.z=motion*.39*charge;
      const aperture=.92+.17*charge-.12*kick;
      eye.scale.set(aperture,aperture,1);
      shade.position.set(body.position.x,.065,body.position.z);
      if(firing){
        // Both endpoints follow their articulated mounts throughout the recoil.
        eye.localToWorld(emitter.set(0,0,.024));
        group.worldToLocal(emitter);
        if(drone.traced!==release){
          drone.traced=release;
          drone.end??=new T.Vector3();
          drone.end.copy(aim || target);traceShot(drone,drone.end,!!aim);
        }
        const end=drone.hitShield && !aim?target:drone.end;
        laser.position.copy(end).add(emitter).multiplyScalar(.5);
        emitter.subVectors(end,emitter);
        const width=reduced?1:.65+1.15*(1-smooth(t/discharge));
        laser.scale.set(width,emitter.length(),width);
        laser.quaternion.setFromUnitVectors(up,emitter.normalize());
        laser.visible=true;
        if(drone.hitShield){shield.material.opacity=.48;models.impact.visible=true}
      }
    }
    const pulse=state.pulse,field=models.pulse.field;
    field.visible=!victory && !!pulse?.origin && since<program.flight+program.hold;
    if(field.visible){
      field.position.set(pulse.x,0,pulse.z);field.rotation.y=pulse.yaw;
      models.pulse.update(since,pulse.origin,reduced);
    }
  }
  let lastTarget=-1;
  function tick(dt,active,reduced){
    if(!active){call.pause();return}
    reduceMotion=reduced;
    if(state.phase==='quiet'){
      if(!stage.meteorJournal?.finishedReading && !stage.meteorJournal?.read)return;
      state.phase='arrival';lookAtArrival(x,z+3);changed();
      notify('Западнее метеорита снижается самолёт экспедиции. С востока заходят пять «Захватов»!',4200);
    }
    models??=buildRescueModels(group);
    const previousTime=state.time;
    state.time+=dt;
    if(previousTime<callAt && state.time>=callAt)call.start();
    if(state.phase==='arrival' && state.time>=arrival){
      state.phase='fight';changed();
    }
    if(state.phase==='fight'){
      state.robots.forEach(robot=>{if(robot.hp)robot.motion+=Math.max(0,state.time-Math.max(previousTime,robot.until))});
    }
    display(reduced);
    if(previousTime<callEndsAt && state.time>=callEndsAt){
      call.stop();
      if(state.phase==='fight')notify(radio,8500);
    }else call.update(models.pilot);
    if(state.phase==='fight' && state.time>=state.nextPulse){
      cast(reduced);state.nextPulse+=program.interval;display(reduced);
    }
    if(state.phase==='fight' && state.pulse?.landed===false && state.time>=state.pulse.time+program.flight){
      land();display(reduced);
    }
    for(const [i,drone] of models.drones.entries()){
      if(drone.laser.visible && drone.shotTime>previousTime && drone.shotTime<=state.time){
        if(drone.hitPlayer)onPlayerHit();
        onDroneShot(i,player.position.distanceTo(drone.body.position));
      }
    }
  }
  function damage(i,amount){
    const robot=state.robots[i];
    robot.hp=Math.max(0,robot.hp-amount);
    engaged=robot.hp?i:-1;lastTarget=i;flashUntil=state.time+.22;
    if(defeated()===5){
      state.phase='won';call.stop();
      notify('Марья: «Чисто. Кристалл цел! Ты вовремя сбил последнего. Я останусь на поляне охранять пробу».',8500);
    }else notify(robot.hp?'Захват · '+robot.hp+' / '+greenBug.maxHp:'Захват отключён · '+defeated()+' / 5',1600);
    display(reduceMotion);changed();
  }
  function attack(withTool=false,amount=UNARMED_DAMAGE,contact){
    if(!models || state.phase!=='fight' || state.time-lastHit<.25)return false;
    let nearest=-1,range=withTool?Infinity:3.2;
    models.drones.forEach(({body},i)=>{
      const p=body.position;
      if(!state.robots[i].hp || (withTool && !inWandArc(player.position,player.rotation.y,p)))return;
      const d=Math.hypot(p.x-player.position.x,p.z-player.position.z);
      if(Math.abs(p.y-player.position.y-1)<1.8 && d<range){nearest=i;range=d}
    });
    if(nearest<0)return false;
    lastHit=state.time;
    if(!withTool)onPunch();
    contact?.(models.drones[nearest].body);
    damage(nearest,amount);return true;
  }
  function pulseHit(caster,applyDamage){
    let distance=caster.far,index=-1;
    if(!models || state.phase!=='fight')return distance;
    models.drones.forEach(({body},i)=>{
      if(!state.robots[i].hp)return;
      body.updateWorldMatrix(true,true);
      const hit=caster.intersectObject(body,true)[0];
      if(hit && hit.distance<distance){distance=hit.distance;index=i}
    });
    if(applyDamage && index>=0)damage(index,STAFF_ATTACK.damage);
    return distance;
  }
  return {tick,attack,pulseHit,defeated,pause:call.pause,dispose:call.stop};
}
