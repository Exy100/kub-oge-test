import {showStun} from '../world/stun-stars.js';
import {RECOVERY,displacement} from '../skills/antivirus-claw.js';
import {createQuestMark} from '../world/quest-mark.js';
import { TK501_NAME } from '../catalog/tk-501.js';
import * as T from '../vendor/three.module.js';
import {createMeadowPlastic} from './meadow-plastic.js?v=4';
import {createMeadowSight} from './meadow-sight.js';
import {greenBug,UNARMED_DAMAGE} from '../catalog/bugs.js';
import {STAFF_ATTACK} from '../catalog/pulse-staff.js';
import {inWandArc} from './workshop.js?v=30';
import {createResonanceLock} from '../world/resonance-lock.js';
import {poseClamp} from '../world/memory-pulse.js?v=3';
import {buildRescueModels} from '../world/meadow-rescue-models.js?v=16';

import { MEMORY_PULSE as program, insideMemoryField } from '../catalog/memory-pulse.js?v=2';

import {createMaryaCall, callAt, callEndsAt} from './marya-call.js?v=2';

// World-cell offsets from the meteor. The eastern scout is within Marya's field;
// the flanks cover her from wider angles with a clear gap between hulls.
const sectors=[[-7,3.8,3.05],[-3.7,1.6,4.18],[-.30,3.74,3.72],[3.25,1.2,4.02],[7.53,4.72,4.34]];
const detectPlayer=4, losePlayer=6;
const firstRelease=1.68, releaseSpacing=.72, descent=1.92;
const lastRelease=firstRelease+4*releaseSpacing, arrival=Math.max(8.55,...sectors.map((slot,i)=>firstRelease+i*releaseSpacing+slot[2]));
const hoverX=-10.1, hoverZ=3.65, hoverY=5.5, carrierYaw=1.07;
const shotInterval=2.45, windup=.60, discharge=.38;
const clamp=n=>Math.max(0,Math.min(1,n));
const smooth=n=>{const t=clamp(n);return t*t*(3-2*t)};
const mix=T.MathUtils.lerp;
const radio='Инженер Марья: «Прикрой кристалл! Я бросаю ядро с кодом. Одна команда блокирует шесть ячеек сразу. Как только захлопнутся скобы — бей!»';

export function createMeadowDefense({stage,site,island,player,camera,playLine,callClip,flightClip,gliderClip,notify,changed,lookAtArrival,onPunch,onDroneShot,onRuneCast,onPlayerHit,solids,obstacles,hasRoom,onPickup}){
  const state=stage.defense??={phase:'quiet',time:0,nextPulse:arrival+program.interval,
    robots:Array.from({length:5},()=>({hp:greenBug.maxHp,motion:0,until:0}))};
  for(const robot of state.robots){
    robot.scatter??=Math.random()-.5;
    robot.clampUntil??=robot.until;
  }
  const call=createMaryaCall(camera,callClip);
  const flights=[
    {clip:flightClip,volume:.58,playing:false},
    {clip:gliderClip,volume:.63,playing:false},
  ];
  function pause(){
    call.pause();
    for(const flight of flights){
      if(flight.playing)flight.clip.pause();
      flight.playing=false;
    }
  }
  function syncFlight(){
    const speaking=state.time>=callAt && state.time<callAt+3.12;
    for(const flight of flights){
      const clip=flight.clip;
      if(clip.readyState<1)continue;
      if(state.time>=clip.duration){
        if(flight.playing){clip.pause();flight.playing=false}
        continue;
      }
      if(Math.abs(clip.currentTime-state.time)>.20)clip.currentTime=state.time;
      clip.volume=flight.volume*(speaking?.55:1);
      if(!flight.playing){flight.playing=true;clip.play().catch(()=>{})}
    }
  }
  const x=stage.center+site.x,z=site.z;
  const group=new T.Group();group.name='meadow-defense';island.add(group);
  const plastic=createMeadowPlastic(state,group,player,hasRoom,onPickup,notify);
  let models,lastHit=-Infinity,flashUntil=0,reduceMotion=false;
  const target=new T.Vector3(),emitter=new T.Vector3(),up=new T.Vector3(0,1,0);
  const aimPoint=new T.Vector3(), candidate=new T.Vector3(),station=new T.Vector3(),probe=new T.Vector3();
  const corridor=new T.Box3(),obstacleBox=new T.Box3();
  let sight,rewardMark;
  function sectorPosition(i,out){
    const [dx,dz]=sectors[i],scatter=state.robots[i].scatter;
    return out.set(x+dx+scatter*.32,1.24,z+dz+scatter*.42);
  }
  const laneOffsets=[[0,0],[0,1.2],[0,-1.2],[.6,2.3],[-.6,-2.3],[-.6,2.3],[.6,-2.3],[.65,0],[-.65,0]];
  function findLane(drone,i,goal){
    sectorPosition(i,station);
    for(const offset of laneOffsets){
      candidate.copy(station);candidate.x+=offset[0];candidate.z+=offset[1];
      corridor.setFromPoints([drone.body.position,candidate]);
      corridor.min.x-=.92;corridor.max.x+=.92;corridor.min.z-=.92;corridor.max.z+=.92;
      corridor.min.y-=.46;corridor.max.y+=.46;
      if(solids.some(mesh=>corridor.intersectsBox(obstacleBox.setFromObject(mesh))))continue;
      // Keep each candidate in its own sector and trace from the prospective lens.
      probe.subVectors(goal,candidate);probe.y=0;probe.normalize().multiplyScalar(.39).add(candidate);
      const kind=sight(probe,goal,drone).kind;
      if(kind==='player' || kind==='shield' || kind==='pilot')return offset;
    }
    return drone.lane;
  }
  const defeated=()=>state.robots.filter(robot=>!robot.hp).length;
  function flyCarrier(age,reduced){
    const {carrier,signal,clamps}=models.dropship;
    const exit=clamp((age-lastRelease-.48)/3.5);
    carrier.visible=exit<1;
    if(!carrier.visible)return;
    const approach=clamp(1-age/(firstRelease-.53))**2;
    carrier.position.set(x+hoverX-19*approach-48*exit*exit,
      hoverY+4*approach+16*exit*exit,z+hoverZ+8*approach+15*exit*exit);
    carrier.rotation.set(reduced?0:.08*approach-.19*exit,carrierYaw+.38*approach+1.65*smooth(exit),
      reduced?0:.14*approach+.38*Math.sin(Math.PI*exit));
    const cycle=(age-firstRelease)/releaseSpacing;
    // The feed carriage accompanies each drone; its two jaws part just before release.
    const index=Math.min(4,Math.max(0,Math.floor((age-firstRelease+.49)/releaseSpacing)));
    const releaseAge=age-firstRelease-index*releaseSpacing;
    const feed=smooth((releaseAge+.49)/.49)*(1-smooth((releaseAge-.04)/.18));
    const open=smooth((releaseAge+.10)/.14)*(1-smooth((releaseAge-.07)/.15));
    clamps.forEach((jaw,j)=>{
      jaw.position.set((j?1:-1)*(.47/carrier.scale.x+.24*open),0,mix(-.99,-.44,feed));
    });
    signal(age<=lastRelease?cycle-Math.floor(cycle):1,reduced);
  }

  function positionRobot(robot,i,sinceRelease){
    const travel=sectors[i][2],drone=models.drones[i],body=drone.body;
    sectorPosition(i,station);
    if(sinceRelease>=travel){
      body.position.copy(station);body.position.x+=robot.laneX??0;body.position.z+=robot.laneZ??0;return;
    }
    const angle=Math.atan2(station.x-x,station.z-z),radius=Math.hypot(station.x-x,station.z-z);
    // The carrier hovers level from loading the first robot until the last clears the rim.
    const feed=smooth((sinceRelease+.49)/.49);
    const eject=smooth(sinceRelease/.43);
    const scale=models.dropship.carrier.scale;
    const bayZ=(mix(-.99,-.44,feed)+.94*eject)*scale.z;
    const startX=x+hoverX+Math.sin(carrierYaw)*bayZ;
    const startZ=z+hoverZ+Math.cos(carrierYaw)*bayZ;
    const glide=smooth((sinceRelease-.85)/(travel-.85));
    const fall=clamp(sinceRelease/.99);
    const bayY=hoverY-(.20+.14*feed)*scale.y;
    // Gravity first, then the hover drive brakes and eases the robot into its slot.
    const y=mix(bayY-2.30*fall*fall,1.24,smooth((sinceRelease-.59)/(descent-.59)));
    // Fan out around the meteor; a straight chord would carry the far robots through it.
    const bearing=Math.atan2(startX-x,startZ-z);
    const delta=Math.atan2(Math.sin(angle-bearing),Math.cos(angle-bearing));
    const heading=bearing+delta*glide;
    const distance=mix(Math.hypot(startX-x,startZ-z),radius,glide);
    body.position.set(x+Math.sin(heading)*distance,y,z+Math.cos(heading)*distance);
  }
  function face(obj,tx,tz){obj.rotation.y=Math.atan2(tx-obj.position.x,tz-obj.position.z)}
  function cast(reduced){
    const {pilot}=models;
    const number=(state.pulse?.number??0)+1;
    const aimFar=number%4===0;
    let target=null,bestDistance=aimFar?-Infinity:Infinity;
    for(const [i,{body}] of models.drones.entries()){
      if(!state.robots[i].hp)continue;
      const p=body.position;
      const distance=(p.x-pilot.position.x)**2+(p.z-pilot.position.z)**2;
      if(aimFar?distance>bestDistance:distance<bestDistance){
        target=p;bestDistance=distance;
      }
    }
    if(!target)return;
    face(pilot,target.x,target.z);
    const yaw=pilot.rotation.y,field=models.pulse.field;
    // Plates begin at local z=0. Anchor their centre on the target at release.
    field.position.set(target.x-Math.sin(yaw)*program.rows/2,0,target.z-Math.cos(yaw)*program.rows/2);
    field.rotation.y=yaw;
    models.pose(state.time,false,0,reduced);
    const origin=field.worldToLocal(models.castHand.getWorldPosition(new T.Vector3()));
    state.pulse={number,time:state.time,x:field.position.x,z:field.position.z,yaw,origin,landed:false};
    onRuneCast(player.position.distanceTo(pilot.position));
  }
  function land(){
    const pulse=state.pulse;
    pulse.landed=true;
    models.drones.forEach(({body},i)=>{
      const robot=state.robots[i];
      if(robot.hp && insideMemoryField(pulse,body.position)){
        robot.clampUntil=Math.max(robot.clampUntil,pulse.time+program.flight+program.hold);
        robot.until=Math.max(robot.until,robot.clampUntil);
      }
    });
  }
  function display(reduced){
    const {pilot,glider,shield,drones}=models, age=state.time;
    const flight=clamp(age/arrival);
    flyCarrier(age,reduced);
    const landing=glider.update(age,x,z,reduced,pilot);
    pilot.rotation.y=state.pulse?.yaw??landing.heading;
    const victory=state.phase==='won';
    if(victory){
      face(pilot,player.position.x,player.position.z);
      if(!rewardMark){rewardMark=createQuestMark();rewardMark.scale.setScalar(.48);group.add(rewardMark)}
      rewardMark.position.copy(pilot.position);rewardMark.position.y+=2.35;
    }
    const since=state.pulse?age-state.pulse.time:Infinity;
    const beforeCast=age-state.nextPulse;
    models.pose(age,victory,beforeCast>=-.30 && beforeCast<0?beforeCast:since,reduced,landing.stride);
    shield.visible=!victory && age>3.55;
    shield.material.opacity=.23;
    shield.getWorldPosition(target);
    // Place every hull before testing any firing lane, including on the first frame after re-entry.
    for(const [i,drone] of drones.entries()){
      const robot=state.robots[i],dropped=age-firstRelease-i*releaseSpacing;
      drone.body.visible=!!robot.hp && dropped>=-.49;
      if(!drone.body.visible)continue;
      drone.lane??=[robot.laneX??0,robot.laneZ??0];
      const step=Math.min(.12,Math.max(0,age-(drone.poseTime??age)))*1.6;
      drone.poseTime=age;
      if(state.phase==='fight' && robot.until<=age){
        const dx=drone.lane[0]-(robot.laneX??0),dz=drone.lane[1]-(robot.laneZ??0);
        const fraction=Math.min(1,step/Math.max(.001,Math.hypot(dx,dz)));
        robot.laneX=(robot.laneX??0)+dx*fraction;robot.laneZ=(robot.laneZ??0)+dz*fraction;
      }
      positionRobot(robot,i,dropped);
      if(robot.repel){
        robot.repel.age=age-robot.repel.start;
        const shift=displacement(robot.repel,reduced);
        drone.body.position.x+=shift.x;drone.body.position.z+=shift.z;drone.body.position.y+=shift.y;
        if(robot.repel.age>=RECOVERY)delete robot.repel;
      }
    }
    for(const [i,drone] of drones.entries()){
      const robot=state.robots[i], {body,shade,laser,hands,hooks,eye}=drone;
      const dropped=age-firstRelease-i*releaseSpacing;
      shade.visible=body.visible && dropped>0;laser.visible=drone.impact.visible=false;
      if(!body.visible)continue;
      const airborne=1-smooth((dropped-.54)/(descent-.54));
      const kickOut=Math.sin(Math.PI*clamp(dropped/.75));
      const brake=Math.sin(Math.PI*clamp((dropped-.65)/(descent-.65)));
      if(airborne>0 || shade.scale.x!==1)shade.scale.setScalar(.40+.60*(1-airborne));
      showStun(body,robot.repel?.age,reduced,1.04);
      const frozen=robot.until>age;
      for(const cuff of drone.bindings)poseClamp(cuff,robot.clampUntil-age,reduced);
      if(robot.resonanceUntil){
        drone.poseLock??=createResonanceLock(body,.84);
        drone.poseLock(robot.resonanceUntil-age,reduced);
      }
      if(!reduced && !frozen)body.position.y+=(1-airborne)*.065*Math.sin(robot.motion*3.1+age*(1-flight)+i);
      const turn=smooth((age-arrival+.4-i*.11)/.62);

      body.rotation.z=frozen?-.19:reduced?0:.032*Math.sin(robot.motion*2+i)*(1-airborne)+(i%2?1:-1)*.19*brake;
      // After immobilisation the entire wind-up is shown again, even on re-entry.
      const start=Math.max(arrival+.8,robot.until)+i*.47;
      const elapsed=age-start;
      const armed=state.phase==='fight' && !frozen && elapsed>=0;
      const cycle=Math.floor(elapsed/shotInterval);
      const release=start+cycle*shotInterval+windup;
      const t=age-release;
      const firing=armed && t>=0 && t<discharge;
      const distance=Math.hypot(body.position.x-player.position.x,body.position.z-player.position.z);
      if(state.phase==='fight')robot.alert=distance<=(robot.alert?losePlayer:detectPlayer);
      const facing=robot.alert?player.position:target;
      if(!frozen){
        const tracking=robot.alert?1:turn;
        face(body,mix(x,facing.x,tracking),mix(z,facing.z,tracking));
      }
      if(airborne>0){
        const delta=body.rotation.y-carrierYaw;
        body.rotation.y=carrierYaw+(1-airborne)*Math.atan2(Math.sin(delta),Math.cos(delta));
      }
      drone.shotTime=release;
      const charge=armed?smooth((t+windup)/windup)*(1-smooth(t/.36)):0;
      const kick=armed && drone.emitted===release?smooth(t/.065)*(1-smooth((t-.065)/.29)):0;
      const motion=reduced?0:1;
      const {chassis}=drone;
      chassis.position.z=motion*(.065*charge-.20*kick);
      const aimHeight=robot.alert?player.position.y+1.06:target.y;
      const pitch=state.phase==='fight'?-Math.atan2(aimHeight-body.position.y,
        Math.max(.45,Math.hypot(facing.x-body.position.x,facing.z-body.position.z))):0;
      chassis.rotation.x=pitch+motion*(-.09*charge+.17*kick+.30*kickOut-.16*brake);
      hands.forEach((hand,j)=>{
        const side=j?1:-1;
        hand.rotation.z=side*(frozen?.17:.025+.10*(1-turn)+motion*(.17*charge+.13*kick-.36*airborne+.60*kickOut));
        hand.rotation.x=motion*(-.26*charge+.24*kick);
        hooks[j].rotation.z=side*(frozen?-.22:motion*(.055-.54*charge+.18*kick-.46*airborne+.76*kickOut));
      });
      const hit=age<flashUntil && i===lastTarget;
      eye.material.color.setRGB(1+.65*charge,.77+.60*charge,hit?1:.63+.47*charge);
      eye.rotation.z=motion*.39*charge;
      const aperture=.92+.17*charge-.12*kick;
      eye.scale.set(aperture,aperture,1);
      shade.position.set(body.position.x,.065,body.position.z);
      drone.firing=firing;
    }
    // Trace only after all articulated bodies (including allies' claws) have their final poses.
    for(const [i,drone] of drones.entries()){
      if(!drone.body.visible || !drone.firing)continue;
      const {eye,laser,shotTime:release}=drone,robot=state.robots[i],t=age-release;
      eye.localToWorld(emitter.set(0,0,.024));
      if(robot.alert)aimPoint.copy(player.position).y+=1.06;
      else aimPoint.copy(target);
      const contact=sight(emitter,aimPoint,drone);
      const blocked=contact.kind==='ally' || contact.kind==='cover' || !contact.kind;
      if(drone.attempt!==release){
        drone.attempt=release;
        if(blocked){drone.lane=findLane(drone,i,aimPoint);continue}
        drone.emitted=release;drone.firedAtPlayer=!!robot.alert;
      }
      if(drone.firedAtPlayer!==!!robot.alert)drone.emitted=null;
      if(drone.emitted!==release)continue;
      // A moving obstruction clips a pulse already in flight. Recheck both endpoints
      // during recoil, but apply damage and sound only once per discharge.
      if(!contact.kind)continue;
      const end=group.worldToLocal(contact.point);
      group.worldToLocal(emitter);
      laser.position.copy(end).add(emitter).multiplyScalar(.5);
      emitter.subVectors(end,emitter);
      const width=reduced?1:.65+1.15*(1-smooth(t/discharge));
      laser.scale.set(width,emitter.length(),width);
      laser.quaternion.setFromUnitVectors(up,emitter.normalize());
      laser.visible=true;
      drone.hitPlayer=contact.kind==='player';
      drone.impact.position.copy(end);drone.impact.scale.setScalar(width);drone.impact.visible=true;
      if(contact.kind==='shield')shield.material.opacity=.48;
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
    if(!active){pause();return}
    reduceMotion=reduced;
    if(state.phase==='quiet'){
      if(!stage.meteorJournal?.finishedReading && !stage.meteorJournal?.read)return;
      state.phase='arrival';lookAtArrival(x+8.65,hoverY-2.2,z-2.85);changed();
      notify(`Марья спускается на платформе у метеорита. «Подкова» высаживает пять роботов ${TK501_NAME}!`,4200);
    }
    models??=buildRescueModels(group);
    sight??=createMeadowSight(obstacles,solids,models,player);
    const previousTime=state.time;
    state.time+=dt;
    plastic.animate(reduced);
    syncFlight();
    if(state.phase==='arrival' && state.time>=arrival){
      state.phase='fight';notify(radio,8500);playLine('marya-cover');changed();
    }
    if(state.phase==='fight'){
      state.robots.forEach(robot=>{if(robot.hp)robot.motion+=Math.max(0,state.time-Math.max(previousTime,arrival,robot.until))});
    }
    display(reduced);
    if(previousTime<callEndsAt && state.time>=callEndsAt){
      call.stop();
    }else if(state.phase!=='won')call.update(models.pilot,state.time);
    if(state.phase==='fight' && state.time>=state.nextPulse){
      cast(reduced);state.nextPulse+=program.interval;display(reduced);
    }
    if(state.phase==='fight' && state.pulse?.landed===false && state.time>=state.pulse.time+program.flight){
      land();display(reduced);
    }
    for(const [i,drone] of models.drones.entries()){
      if(!drone.laser.visible)continue;
      const robot=state.robots[i];
      if(drone.hitPlayer && robot.lastDamage!==drone.emitted){
        robot.lastDamage=drone.emitted;onPlayerHit();
      }
      if(robot.lastShotSound!==drone.emitted){
        robot.lastShotSound=drone.emitted;
        onDroneShot(i,player.position.distanceTo(drone.body.position));
      }
    }
  }
  function damage(i,amount){
    const robot=state.robots[i];
    robot.hp=Math.max(0,robot.hp-amount);
    if(!robot.hp)plastic.release(i,models.drones[i].body.position,reduceMotion);
    robot.alert=!!robot.hp;lastTarget=i;flashUntil=state.time+.22;
    if(defeated()===5){
      state.phase='won';call.stop();playLine('marya-victory');
      notify('Марья: «Чисто. Кристалл цел! Ты вовремя сбил последнего. Подойди ко мне за образцом».',8500);
    }else notify(robot.hp?`${TK501_NAME} · ${robot.hp} / ${greenBug.maxHp}`:`${TK501_NAME} отключён · ${defeated()} / 5`,1600);
    display(reduceMotion);changed();
  }
  function attack(withTool=false,amount=UNARMED_DAMAGE,contact,reach){
    if(!models || state.phase!=='fight' || state.time-lastHit<.25)return false;
    let nearest=-1,range=withTool?Infinity:3.2;
    models.drones.forEach(({body},i)=>{
      const p=body.position;
      if(!state.robots[i].hp || (withTool && !inWandArc(player.position,player.rotation.y,p,reach)))return;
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
  function clawHit(push){
    if(state.phase!=='fight' || !models)return;
    models.drones.forEach(({body},i)=>{
      const robot=state.robots[i];
      if(!robot.hp)return;
      const shift=push(body.position,.92,.92,.55);
      if(!shift)return;
      robot.repel={...shift,start:state.time};
      robot.until=Math.max(robot.until,state.time+RECOVERY);
    });
  }
  function scriptHit(contains,hold,amount,resonant){
    if(state.phase!=='fight' || !models)return;
    models.drones.forEach(({body},i)=>{
      const robot=state.robots[i];
      if(robot.hp && contains(body.position)){
        const until=state.time+hold;
        if(resonant)robot.resonanceUntil=until;
        else robot.clampUntil=Math.max(robot.clampUntil,until);
        robot.until=Math.max(robot.until,until);
        damage(i,amount);
      }
    });
  }
  return {pilotPosition:()=>models?.pilot.position,clawHit,scriptHit,plastic,tick,attack,pulseHit,defeated,pause,dispose(){pause();call.stop()}};
}
