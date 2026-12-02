import * as T from '../vendor/three.module.js';
import {greenBug,UNARMED_DAMAGE} from '../catalog/bugs.js';
import {STAFF_ATTACK} from '../catalog/pulse-staff.js';
import {inWandArc} from './workshop.js?v=24';
import {buildRescueModels} from '../world/meadow-rescue-models.js?v=9';

import { MEMORY_PULSE as program, insideMemoryField } from '../catalog/memory-pulse.js';

import {createMaryaCall, callAt, callEndsAt} from './marya-call.js?v=2';

// Separate sectors leave room for each robot to circle the crystal at its own depth.
const sectors=[[-1.91,4.76,3.05],[-.86,3.58,4.18],[-.14,4.11,3.72],[.82,5.02,4.02],[2.13,4.46,4.34]];
const detectPlayer=4, losePlayer=6;
const firstRelease=1.68, releaseSpacing=.72, descent=1.92;
const lastRelease=firstRelease+4*releaseSpacing, arrival=Math.max(8.55,...sectors.map((slot,i)=>firstRelease+i*releaseSpacing+slot[2]));
const hoverX=-10.1, hoverZ=3.65, hoverY=5.5, carrierYaw=1.07;
const shotInterval=2.45, windup=.60, discharge=.38;
const clamp=n=>Math.max(0,Math.min(1,n));
const smooth=n=>{const t=clamp(n);return t*t*(3-2*t)};
const mix=T.MathUtils.lerp;
const radio='Инженер Марья: «Прикрой кристалл! Я бросаю ядро с кодом. Одна команда блокирует шесть ячеек сразу. Как только захлопнутся скобы — бей!»';

export function createMeadowDefense({stage,site,island,player,camera,callClip,flightClip,gliderClip,notify,changed,lookAtArrival,onPunch,onDroneShot,onRuneCast,onPlayerHit,solids}){
  const state=stage.defense??={phase:'quiet',time:0,nextPulse:arrival+program.interval,
    robots:Array.from({length:5},()=>({hp:greenBug.maxHp,motion:0,until:0}))};
  for(const robot of state.robots)robot.scatter??=Math.random()-.5;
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
  let models,lastHit=-Infinity,flashUntil=0,reduceMotion=false;
  const target=new T.Vector3(),emitter=new T.Vector3(),up=new T.Vector3(0,1,0);
  const shotRay=new T.Raycaster(),playerBounds=new T.Box3(),strikePoint=new T.Vector3();
  const playerLow=new T.Vector3(-.27,.08,-.27),playerHigh=new T.Vector3(.27,1.73,.27);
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
    const [sector,reach,travel]=sectors[i], motion=robot.motion;
    const angle=sector+robot.scatter*.20+.045*Math.sin(motion*1.25+i)*smooth(motion/2);
    const radius=reach+robot.scatter*.36+.19*Math.sin(motion*1.4+i)*smooth(motion/2);
    const body=models.drones[i].body;
    if(sinceRelease>=travel){
      body.position.set(x+Math.sin(angle)*radius,1.24,z+Math.cos(angle)*radius);return;
    }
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
    models.pose(state.time,false,0,reduced);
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
    const {pilot,glider,shield,drones}=models, age=state.time;
    const flight=clamp(age/arrival);
    flyCarrier(age,reduced);
    const landing=glider.update(age,x,z,reduced,pilot);
    pilot.rotation.y=state.pulse?.yaw??landing.heading;
    const victory=state.phase==='won';
    if(victory)face(pilot,player.position.x,player.position.z);
    const since=state.pulse?age-state.pulse.time:Infinity;
    const beforeCast=age-state.nextPulse;
    models.pose(age,victory,beforeCast>=-.30 && beforeCast<0?beforeCast:since,reduced,landing.stride);
    shield.visible=!victory && age>3.55;
    shield.material.opacity=.23;models.impact.visible=false;
    group.worldToLocal(models.impact.getWorldPosition(target));
    for(const [i,drone] of drones.entries()){
      const robot=state.robots[i], {body,shade,laser,hands,hooks,eye}=drone;
      const dropped=age-firstRelease-i*releaseSpacing;
      body.visible=!!robot.hp && dropped>=-.49;
      shade.visible=body.visible && dropped>0;laser.visible=false;
      if(!body.visible)continue;
      positionRobot(robot,i,dropped);
      const airborne=1-smooth((dropped-.54)/(descent-.54));
      const kickOut=Math.sin(Math.PI*clamp(dropped/.75));
      const brake=Math.sin(Math.PI*clamp((dropped-.65)/(descent-.65)));
      if(airborne>0 || shade.scale.x!==1)shade.scale.setScalar(.40+.60*(1-airborne));
      const frozen=robot.until>age;
      for(const cuff of drone.bindings){
        cuff.visible=frozen;
        if(frozen)cuff.scale.setScalar(reduced?1:1+.35*clamp(1-(program.hold-robot.until+age)/.15));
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
      if(armed && drone.aimCycle!==release){
        drone.aimCycle=release;
        drone.aim=robot.alert?player.position.clone():null;
        if(drone.aim)drone.aim.y+=1.06;
      }
      const aim=armed && drone.aim;
      const facing=aim || (robot.alert && !armed?player.position:pilot.position);
      face(body,mix(x,facing.x,turn),mix(z,facing.z,turn));
      if(airborne>0){
        const delta=body.rotation.y-carrierYaw;
        body.rotation.y=carrierYaw+(1-airborne)*Math.atan2(Math.sin(delta),Math.cos(delta));
      }
      drone.shotTime=release;
      const charge=armed?smooth((t+windup)/windup)*(1-smooth(t/.36)):0;
      const kick=armed?smooth(t/.065)*(1-smooth((t-.065)/.29)):0;
      const motion=reduced?0:1;
      const {chassis}=drone;
      chassis.position.z=motion*(.065*charge-.20*kick);
      chassis.rotation.x=motion*(-.09*charge+.17*kick+.30*kickOut-.16*brake);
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
    if(!active){pause();return}
    reduceMotion=reduced;
    if(state.phase==='quiet'){
      if(!stage.meteorJournal?.finishedReading && !stage.meteorJournal?.read)return;
      state.phase='arrival';lookAtArrival(x+8.65,hoverY-2.2,z-2.85);changed();
      notify('Марья спускается на платформе у метеорита. «Подкова» высаживает пятерых «Захватов»!',4200);
    }
    models??=buildRescueModels(group);
    const previousTime=state.time;
    state.time+=dt;
    syncFlight();
    if(state.phase==='arrival' && state.time>=arrival){
      state.phase='fight';notify(radio,8500);changed();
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
      if(drone.laser.visible && drone.shotTime>previousTime && drone.shotTime<=state.time){
        if(drone.hitPlayer)onPlayerHit();
        onDroneShot(i,player.position.distanceTo(drone.body.position));
      }
    }
  }
  function damage(i,amount){
    const robot=state.robots[i];
    robot.hp=Math.max(0,robot.hp-amount);
    robot.alert=!!robot.hp;lastTarget=i;flashUntil=state.time+.22;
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
  return {tick,attack,pulseHit,defeated,pause,dispose(){pause();call.stop()}};
}
