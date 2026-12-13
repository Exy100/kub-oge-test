import * as T from '../vendor/three.module.js';
import {label,keycap} from './logger-keycap.js?v=2';
import {KEY_FLIGHT,KEY_WINDUP} from '../quests/logger-keys.js?v=2';
const {smoothstep,lerp}=T.MathUtils;
const PACKET_FLIGHT=4;

const tilts=[.07,-.11,.12,0],spacing=.214;
export const SUBMIT_LEAD=.11;
function submitTime(e){
  if(e.keys===3)return e.clock-e.nextKey-.30;
  if(e.keys===4)return e.clock-e.nextKey;
  return e.clock-(e.packetAt??-Infinity);
}
const depression=t=>smoothstep(t,-SUBMIT_LEAD,-.045);
const pulse=t=>t<0?0:1-smoothstep(t,.025,.18);

// Two sliding links let the idle hand reach over the stack. The tip is
// measured in body space, just like the caps, even during a walking turn.
export function submitArm(body,arm,grip,part){
  const hand=part(body,'logger-pointer',({block})=>{
    block(-.112,.173,0,.26,.169,.265,0xd68f47,.042);
    block(-.118,.253,.01,.177,.032,.18,0xffca75,.012);
    for(const z of [-.08,0,.08]){
      block(-.015,.099,z,.091,.117,.064,0xa9b8bc,.012);
      block(0,.032,z,.09,.064,.061,0x384551,.013);
    }
  });
  const joint=part(body,'logger-elbow',({block})=>block(0,0,0,.171,.176,.178,0xb77435,.037));
  const links=[0,1].map(i=>part(body,'logger-arm-link',({block})=>{
    block(0,0,0,.122,1,.115,0x34434a,.02);
    block(0,-.18,0,.141,.47,.132,i?0x94a6a8:0xd68f47,.018);
  }));
  const shoulder=new T.Vector3(),end=new T.Vector3(),axis=new T.Vector3(),up=new T.Vector3(0,1,0);
  const home=new T.Quaternion(),flat=new T.Quaternion();
  function link(mesh,a,b){
    axis.subVectors(b,a);
    mesh.position.lerpVectors(a,b,.5);
    mesh.scale.y=axis.length();
    mesh.quaternion.setFromUnitVectors(up,axis.normalize());
  }
  return (t,reduced)=>{
    const reach=smoothstep(t,-.76,-.30)*(1-smoothstep(t,.035,.39));
    const lift=smoothstep(t,-.71,-.28)*(1-smoothstep(t,-.24,-SUBMIT_LEAD))+
      smoothstep(t,-.045,.068)*(1-smoothstep(t,.068,.36));
    const elbow=joint.position;
    home.multiplyQuaternions(arm.parent.quaternion,arm.quaternion);
    body.worldToLocal(arm.getWorldPosition(shoulder));
    elbow.set(0,-.20,0).applyQuaternion(home).add(shoulder);
    end.set(-.636,.98,.78);
    elbow.lerp(end,smoothstep(t,-.84,-.29)*(1-smoothstep(t,.10,.43)));
    hand.quaternion.copy(home).slerp(flat,reach);
    hand.position.set(.076,-.512,.088).applyQuaternion(home).add(shoulder);
    if(reach>0){
      body.worldToLocal(grip.getWorldPosition(end));
      end.x-=.043;end.z+=.03;
      end.y+=spacing*3+.198-.054*depression(t)+(reduced?.06:.21)*lift;
      hand.position.lerp(end,reach);
      const arc=Math.sin(reach*Math.PI);
      hand.position.x-=.29*arc;
      hand.position.z+=.40*arc;
      hand.position.y+=.23*arc;
    }
    end.set(-.19,.17,0).applyQuaternion(hand.quaternion).add(hand.position);
    link(links[0],shoulder,elbow);link(links[1],elbow,end);
  };
}

// The shoulder and head are reset to their walk pose before each call.
export function poseLogger(arms,head,indicator,screen,e,shot,reduced,confirm){
  const t=submitTime(e);
  const presenting=smoothstep(t,-.83,-.29)*(1-smoothstep(t,0,.37));
  const reach=e.keys?1:Math.max(1-smoothstep(e.nextKey-e.clock,.36,1.32),
    shot<0?0:1-smoothstep(shot,KEY_WINDUP,.76));
  const press=shot<0?0:smoothstep(shot,0,.30)*(1-smoothstep(shot,.40,.49));
  const snap=reduced || shot<0?0:smoothstep(shot,.4,.49)*(1-smoothstep(shot,.49,.76));
  head.position.y=.65-(reduced?.035:.124)*press+.046*snap;
  const blink=Math.max(pulse(t+SUBMIT_LEAD),pulse(e.clock-(e.lastKey??-Infinity)));
  indicator.material.emissiveIntensity=.42+2.2*press+snap+(reduced?.38:2.8)*blink;
  indicator.material.emissive.setHex(blink>.15?0xff6622:0xff2511);
  screen.scale.y=1-.63*press;
  const since=e.clock-(e.lastKey??-Infinity);
  const bounce=!reduced && since>=0 && since<.32?Math.sin(Math.PI*since/.32)*(1-since/.32):0;
  const hand=arms[1];
  hand.rotation.x=lerp(hand.rotation.x,-1.32,reach);
  hand.rotation.x+=.47*bounce+.19*press-.31*snap;
  hand.position.z=.015+.247*presenting;
  hand.rotation.z+=.32*reach-.14*snap;
  hand.rotation.x=lerp(hand.rotation.x,-.74,presenting);
  hand.rotation.z=lerp(hand.rotation.z,-.29,presenting);
  head.position.z=.04-.085*presenting;
  if(!reduced){
    head.rotation.x+=.13*reach+.33*bounce;
    head.rotation.y=.30*reach*(1-press);
    arms[0].rotation.x-=.22*bounce+.68*press;
  }else head.rotation.y=0;
  confirm(t,reduced);
}

export function loggerEffects(actor,socket,port){
  const {root,carryGrip}=actor;
  // Keep distant props outside the body used for hit testing.
  const keys=['A','K','7','enter','space'].map(s=>keycap(root,s));
  const packet=new T.Sprite(new T.SpriteMaterial({map:label('Информация','#bdfff2','#103e49',512),toneMapped:false}));
  packet.name='logger-packet';root.add(packet);
  const palm=new T.Vector3(),source=new T.Vector3(),launch=new T.Vector3();
  let launchedAt=null;
  function update(e,reduced,shot=-1){
    const t=e.clock-(e.packetAt??-Infinity);
    for(const key of keys)key.visible=false;
    packet.visible=false;
    if(!e.hp)return;
    carryGrip.getWorldPosition(palm);
    const shrink=e.keys===4 && !reduced?smoothstep(e.nextKey-e.clock,0,.059):1;
    root.worldToLocal(palm);
    for(let i=0;i<=Math.min(3,e.keys);i++){
      const u=i<e.keys?1:reduced?0:1-smoothstep(e.nextKey-e.clock,0,KEY_FLIGHT);
      if(!u)break;
      const key=keys[i===3 && e.cycles%2?4:i];
      const lift=shot>=0 && i===e.keys-1?smoothstep(shot,.28,KEY_WINDUP):0;
      key.visible=true;
      key.scale.setScalar(shrink*Math.min(1,u*8));
      if(i===3)key.scale.y*=1-.27*depression(submitTime(e));
      key.rotation.set(-.65*(1-u)-.2*lift,tilts[i],.35*(1-u));
      key.position.copy(palm);key.position.y+=spacing*i*shrink+.22*lift;
      if(u<1){
        source.set(socket.x+(i%2?2.8:-2.8),1.65,socket.z+2.34);
        key.position.lerp(root.worldToLocal(source),1-u);
        key.position.y+=4*u*(1-u)*1.32;
      }
    }
    if(t>=0 && t<PACKET_FLIGHT){
      // Keep the launch fixed as the next stack starts forming in the moving palm.
      if(launchedAt!==e.packetAt){
        carryGrip.getWorldPosition(launch);
        launch.y+=.8;
        launchedAt=e.packetAt;
      }
      const u=smoothstep(t,0,PACKET_FLIGHT);
      packet.visible=true;
      packet.position.lerpVectors(launch,port,u);
      packet.position.y+=reduced?0:4*Math.sin(Math.PI*u);
      packet.position.z+=4*Math.sin(Math.PI*u);
      root.worldToLocal(packet.position);
      const scale=smoothstep(t,0,.26)*(1-smoothstep(t,PACKET_FLIGHT-.35,PACKET_FLIGHT));
      packet.scale.set(1.84*scale,.46*scale,1);
    }else launchedAt=null;
  }
  return {update,keys};
}
