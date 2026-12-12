import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js?v=2';

import {label,keycap} from './logger-keycap.js';
import {KEY_FLIGHT,KEY_WINDUP} from '../quests/logger-keys.js';
const {smoothstep,lerp}=T.MathUtils;
export const LOGGER_CATCH=1.6;

const tilts=[.07,-.11,.12,0];

// The shoulder and head are reset to their walk pose before each call.
export function poseLogger(arms,head,indicator,screen,e,shot,age,reduced){
  const stacking=age==null && (e.keys>0 || e.nextKey-e.clock<1.32);
  const reach=age!=null?0:e.keys?1:Math.max(1-smoothstep(e.nextKey-e.clock,.36,1.32),
    shot<0?0:1-smoothstep(shot,KEY_WINDUP,.76));
  const press=shot<0?0:smoothstep(shot,0,.30)*(1-smoothstep(shot,.40,.49));
  const snap=reduced || shot<0?0:smoothstep(shot,.4,.49)*(1-smoothstep(shot,.49,.76));
  head.position.y=.65-(reduced?.035:.124)*press+.046*snap;
  indicator.material.emissiveIntensity=.42+2.2*press+snap;
  screen.scale.y=1-.63*press;
  const incoming=age==null?0:1-smoothstep(age,LOGGER_CATCH,LOGGER_CATCH+.34);
  let bounce=0;
  if(!reduced && (age!=null || stacking)){
    const since=stacking?e.clock-(e.lastKey??-1):age-LOGGER_CATCH;
    if(since>=0 && since<.32)bounce=Math.sin(Math.PI*since/.32)*(1-since/.32);
  }
  const hand=arms[1];
  hand.rotation.x=lerp(hand.rotation.x,-1.32,reach);
  if(incoming)hand.rotation.x=lerp(hand.rotation.x,-1.32-(reduced?0:.37*smoothstep(age,.56,1.42)),incoming);
  hand.rotation.x+=.47*bounce+.19*press-.31*snap;
  hand.rotation.z+=.32*reach+.22*incoming-.14*snap;
  if(!reduced){
    head.rotation.x+=.13*reach-.27*incoming+.33*bounce;
    head.rotation.y=.30*(reach+incoming)*(1-press);
    arms[0].rotation.x-=.52*incoming+.22*bounce+.68*press;
  }else head.rotation.y=0;
}

export function loggerEffects(actor,socket,port,sectorPoint){
  const {root,carryGrip,parcel}=actor;
  // Keep distant props outside the body used for hit testing.
  const keys=['A','K','7','enter','space'].map(s=>keycap(root,s));
  const del=keycap(parcel,'DEL');del.visible=false;
  const fragments=parcel.children.slice(0,2);
  const packet=new T.Sprite(new T.SpriteMaterial({map:label('Информация','#bdfff2','#103e49',512),toneMapped:false}));
  packet.name='logger-packet';root.add(packet);
  const flash=paintedPart(root,'logger-impact',new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}),({block})=>{
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      block(.37*Math.sin(a),.10+.10*(i%2),.33*Math.cos(a),.044,.12,.044,i%2?0xffb539:0xfff6ac,.008,-Math.sin(a)*.85);
    }
  });
  const palm=new T.Vector3(),source=new T.Vector3(),launch=new T.Vector3();
  let launchedAt=null;
  function update(e,age,reduced,held,shot=-1){
    const t=e.clock-(e.packetAt??-Infinity);
    for(const key of keys)key.visible=false;
    packet.visible=flash.visible=false;
    if(held || !e.hp)return;
    if(!e.carrying){
      launchedAt=null;
      parcel.position.set(0,0,0);
    }

    carryGrip.getWorldPosition(palm);
    if(!e.carrying){
      const shrink=e.keys===4 && !reduced?smoothstep(e.nextKey-e.clock,0,.16):1;
      root.worldToLocal(palm);
      for(let i=0;i<=Math.min(3,e.keys);i++){
        const u=i<e.keys?1:reduced?0:1-smoothstep(e.nextKey-e.clock,0,KEY_FLIGHT);
        if(!u)break;
        const key=keys[i===3 && e.cycles%2?4:i];
        const lift=shot>=0 && i===e.keys-1?smoothstep(shot,.28,KEY_WINDUP):0;
        key.visible=true;
        key.scale.setScalar(shrink*Math.min(1,u*8));
        key.rotation.set(-.65*(1-u)-.2*lift,tilts[i],.35*(1-u));
        key.position.copy(palm);key.position.y+=.214*i*shrink+.22*lift;
        if(u<1){
          source.set(socket.x+(i%2?2.8:-2.8),1.65,socket.z+2.34);
          key.position.lerp(root.worldToLocal(source),1-u);
          key.position.y+=4*u*(1-u)*1.32;
        }
      }
      carryGrip.getWorldPosition(palm);
    }
    if(e.cycles && t<1.7){
      const u=smoothstep(t,0,1.7);
      packet.visible=true;
      packet.position.copy(palm).lerp(port,u);
      packet.position.y+=.8*(1-u)+(reduced?0:4*Math.sin(Math.PI*u));
      packet.position.z+=4*Math.sin(Math.PI*u);
      root.worldToLocal(packet.position);
      const scale=smoothstep(t,0,.26)*(1-smoothstep(u,.93,1));
      packet.scale.set(1.84*scale,.46*scale,1);
    }
    if(!e.carrying)return;
    const flip=reduced?Number(age>=LOGGER_CATCH+.52):smoothstep(age,LOGGER_CATCH+.25,LOGGER_CATCH+.77);
    del.visible=flip>=.5;
    if(del.visible)for(const part of fragments)part.visible=false;
    if(flip>0 && flip<1){
      parcel.rotateX(Math.PI*flip+(del.visible?Math.PI:0));
      parcel.scale.multiplyScalar(1-.62*Math.sin(Math.PI*flip));
    }
    if(reduced){
      parcel.visible=age>=LOGGER_CATCH;
      return;
    }
    if(age<LOGGER_CATCH){
      // Keep the fragment clear of the drive rim and USB housing.
      // The deck keeps sinking even while the thief is stunned.
      if(launchedAt!==e.takenAt){
        sectorPoint(e.sector,launch);
        launchedAt=e.takenAt;
      }
      const u=1-(1-smoothstep(age,0,LOGGER_CATCH))**1.5;
      parcel.position.lerpVectors(launch,palm,u);
      parcel.position.y+=(6.1-4.6*smoothstep(age,.72,1.53))*Math.sin(Math.PI*age/LOGGER_CATCH);
      parcel.rotateY(Math.PI*2*u);
      root.add(parcel);root.worldToLocal(parcel.position);
    }else if(age<LOGGER_CATCH+.25){
      const u=(age-LOGGER_CATCH)/.25;
      flash.visible=true;flash.position.copy(root.worldToLocal(palm));
      flash.scale.setScalar(.73+u);flash.material.opacity=1-u;
    }
  }
  return {update,keys};
}
