import {showStun} from './stun-stars.js';
import {RECOVERY,displacement} from '../skills/antivirus-claw.js';
import {createBugPatrol} from './bug-patrol.js?v=2';

import {createResonanceLock} from './resonance-lock.js';

const hopSeconds=.24, shoveSeconds=.22;

// Prefer the full two-cell leap directly away. Near scenery try a diagonal
// that still increases separation, then use the longest safe partial leap.
function landing(start,yaw,clear){
  const best=start.clone();
  let furthest=0;
  for(const turn of [0,Math.PI/6,-Math.PI/6,Math.PI/3,-Math.PI/3]){
    const dx=Math.sin(yaw+turn),dz=Math.cos(yaw+turn);
    for(let step=1;step<=40;step++){
      const d=step/20,x=start.x+dx*d,z=start.z+dz*d;
      if(!clear(x,z))break;
      if(d>furthest){best.set(x,0,z);furthest=d}
      if(step===40)return best;
    }
  }
  return best;
}

// Same ground grid as melee contact, including the four diagonals.
export function adjacentCells(a,b,reach=1){
  const dx=Math.round(a.x)-Math.round(b.x),dz=Math.round(a.z)-Math.round(b.z);
  // The wand includes all eight neighbours. Chains use a grid radius so
  // three cells straight ahead are reachable without extending the corners.
  return reach===1?Math.abs(dx)<=1 && Math.abs(dz)<=1:dx*dx+dz*dz<=reach*reach;
}

export function createBugEncounter(index,{g,hp,walk,pose,alert},center,clear=()=>true,trail){
  const green=index===1, patrol=createBugPatrol(index,trail);
  let distance=0,clock=0,ready=true,hold=0,duration=0,bearing=0,impact=false;
  let hop=null,shove=null,bracing=false,pendingShove=false;
  // Retrace each clear landing segment before joining the patrol. A second
  // jump can interrupt the walk back without snapping to the original trail.
  const returnPath=[];
  const returnSteps={
    dx:0,dz:0,
    sample(d,side,forward,out){return out.set(this.dx*d+side,0,this.dz*d+forward)}
  };
  function position(){
    const yaw=patrol.sample(distance,0,0,g.position);g.position.x+=center;return yaw;
  }
  let routeYaw=position();
  g.rotation.y=routeYaw;
  alert.clear();
  showStun(hp,null,true);
  function towards(player){
    const dx=player.x-g.position.x,dz=player.z-g.position.z;
    return dx*dx+dz*dz<1e-8?g.rotation.y:Math.atan2(dx,dz);
  }
  function angleTo(yaw){return Math.atan2(Math.sin(yaw-g.rotation.y),Math.cos(yaw-g.rotation.y))}
  function updateFacing(player,dt,reduced,trackPlayer=false){
    const near=adjacentCells(player,g.position);
    const target=near || trackPlayer?towards(player):routeYaw;
    const delta=angleTo(target);
    const step=dt*(green?14:11);
    g.rotation.y+=Math.max(-step,Math.min(step,delta));
    if(near || trackPlayer)bearing=Math.max(-1.25,Math.min(1.25,angleTo(target)));
    alert.update(near,dt,reduced);
  }
  function notice(player,hit){
    bearing=Math.max(-1.25,Math.min(1.25,angleTo(towards(player))));
    impact=hit;bracing=false;ready=false;hold=duration=green?(hit?.32:.43):(hit?.48:.38);
  }
  function hit(player,hitNumber){
    notice(player,true);
    if(hitNumber%(green?2:3)!==0)return;
    if(!green){pendingShove=true;return}
    const dx=g.position.x-player.x,dz=g.position.z-player.z;
    const away=dx||dz?Math.atan2(dx,dz):g.rotation.y;
    const start=g.position.clone(),end=landing(start,away,clear);
    hop={start,end,time:0};
    if(start.distanceToSquared(end)>.000001)returnPath.push(start);
    return end;
  }
  function shoveVelocity(dt){
    if(!shove || dt<=0)return null;
    const slice=Math.min(dt,shove.left),fraction=slice/dt;
    const velocity={vx:shove.vx*fraction,vz:shove.vz*fraction};
    shove.left-=slice;
    if(shove.left<=0)shove=null;
    return velocity;
  }
  function advanceHop(dt,reduced){
    if(!hop)return;
    hop.time=Math.min(hopSeconds,hop.time+dt);
    const t=hop.time/hopSeconds;
    g.position.lerpVectors(hop.start,hop.end,t);
    g.position.y=reduced?0:.48*4*t*(1-t);
    if(t===1)hop=null;
  }
  const poseLock=createResonanceLock(hp);
  let bound=0,resonant=false;
  function bind(seconds,withLock){
    bound=seconds;resonant=withLock;
    if(!withLock)poseLock(0,true);
  }
  let repel=null;
  function clawHit(push){
    const shift=push(g.position);
    if(!shift)return;
    // The workshop also reserves the mechanic's standing area.
    for(let i=1;i<=30;i++){
      if(clear(g.position.x+shift.x*i/30,g.position.z+shift.z*i/30))continue;
      shift.x*=(i-1)/30;shift.z*=(i-1)/30;break;
    }
    const start=g.position.clone();start.y=0;
    repel={...shift,start};
    hop=shove=null;pendingShove=bracing=false;hold=0;
    bound=Math.max(RECOVERY,bound);
    alert.clear();
  }
  let returnStride=0;
  function update(dt,player,reduced){
    if(bound>0){
      const paused=Math.min(bound,dt);
      bound-=paused;dt-=paused;
      if(repel){
        repel.age+=paused;
        const shift=displacement(repel,reduced);
        g.position.set(repel.start.x+shift.x,shift.y,repel.start.z+shift.z);
        pose(.7,0,false,0,shift.y);
        if(repel.age>=RECOVERY-1e-8)repel=null;
        showStun(hp,repel?.age,reduced);
      }
      if(resonant)poseLock(bound,reduced);
      if(!dt)return;
    }
    const range=Math.hypot(player.x-g.position.x,player.z-g.position.z);
    const inReach=range<3.25 && player.y<2.2;
    if(range>4.9)ready=true;
    if(ready && inReach && !hold)notice(player,false);
    const guarding=!green && !ready && player.y<2.2;
    if(pendingShove){
      // Aim at the current position; the player can circle during the turn.
      updateFacing(player,dt,reduced,true);
      pose(.8,bearing,false,0,g.position.y);
      if(Math.abs(angleTo(towards(player)))<1e-5){
        pendingShove=false;bracing=true;impact=false;hold=duration=.48;
        const speed=(Math.random()<.5?2:3)/shoveSeconds;
        shove={vx:Math.sin(g.rotation.y)*speed,vz:Math.cos(g.rotation.y)*speed,left:shoveSeconds};
      }
      return;
    }
    if(hold>0){
      const pause=Math.min(dt,hold);hold-=pause;dt-=pause;
      advanceHop(pause,reduced);
      updateFacing(player,pause,reduced,guarding || (!green && (impact || bracing)));
      const t=1-hold/duration;
      const weight=reduced?.8:Math.min(1,.3+t*4,.30+(1-t)*3);
      const recoil=impact && !reduced ? Math.max(0,1-t*2.5) : 0;
      const thrust=bracing && !reduced?Math.sin(Math.PI*Math.min(1,t*2.2)):0;
      pose(weight,bearing,false,recoil-1.6*thrust,g.position.y);
      if(dt===0)return;
    }
    if(guarding){
      updateFacing(player,dt,reduced,true);
      pose(.65,bearing,false,0,g.position.y);
      return;
    }
    while(returnPath.length){
      const target=returnPath[returnPath.length-1];
      const dx=target.x-g.position.x,dz=target.z-g.position.z;
      const gap=Math.hypot(dx,dz),step=Math.min(dt*1.8,gap);
      if(gap>0){
        g.position.x+=dx*step/gap;g.position.z+=dz*step/gap;
        const elapsed=step/1.8;
        updateFacing(player,elapsed,reduced);
        // Express the return step in the beetle’s current facing direction.
        const c=Math.cos(g.rotation.y),s=Math.sin(g.rotation.y);
        returnSteps.dx=(dx*c-dz*s)/gap;returnSteps.dz=(dx*s+dz*c)/gap;
        returnStride+=step;walk(returnSteps,returnStride,0,reduced);
      }
      if(step<gap)return;
      returnPath.pop();dt-=step/1.8;
    }
    distance+=patrol.distanceAt(clock+dt)-patrol.distanceAt(clock);clock+=dt;
    routeYaw=position();
    updateFacing(player,dt,reduced);
    walk(patrol,distance,g.rotation.y,reduced,routeYaw);
  }
  return {update,bind,clawHit,hit,advanceHop,shoveVelocity};
}
