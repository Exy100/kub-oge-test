import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js?v=2';

const {smoothstep,lerp}=T.MathUtils;
export const LOGGER_CATCH=1.6;
const arrivals=[11.5,14.15,16.8,19.65];
const tilts=[.07,-.11,.12,0];

function label(text,ink,paper,width=128){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=paper;ctx.fillRect(0,0,width,128);
  ctx.strokeStyle=ctx.fillStyle=ink;
  if(text==='enter' || text==='space'){
    ctx.lineWidth=12;ctx.lineJoin='round';
    ctx.beginPath();
    if(text==='enter'){
      ctx.moveTo(104,28);ctx.lineTo(104,70);ctx.lineTo(24,70);
      ctx.moveTo(51,42);ctx.lineTo(23,70);ctx.lineTo(51,98);
    }else{
      ctx.moveTo(22,50);ctx.lineTo(22,82);ctx.lineTo(106,82);ctx.lineTo(106,50);
    }
    ctx.stroke();
  }else{
    if(width>128){
      ctx.lineWidth=5;ctx.strokeRect(5,5,width-10,118);
    }
    ctx.font='bold '+(width===128?98:68)+'px sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,width/2,69,width-42);
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

function keycap(root,symbol,special){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.54,
    map:label(symbol,'#232a34',special?'#ffae3e':'#fff4d4')});
  // Print the legend on both the top and the front lip.
  return paintedPart(root,'logger-key',mat,({block})=>{
    block(0,.021,0,.40,.042,.36,0x423c39,.012);
    block(0,.112,0,.42,.16,.38,0xffffff,.023);
  },(points,color)=>{
    const top=points.every(p=>p[1]>.191);
    const front=points.every(p=>p[2]>.189);
    return points.map(([x,y,z])=>color!==0xffffff || !(front || top)?[0,0]:
      [.5+x/(front?.155:.31),.5+(front?(y-.112)/.14:-z/.32)]);
  });
}

// The shoulder and head are reset to their walk pose before each call.
export function poseLogger(arms,head,time,age,reduced){
  const t=time%20;
  const stacking=age==null && t>=10;
  const reach=stacking?smoothstep(t,10,11.3):0;
  const incoming=age==null?0:1-smoothstep(age,LOGGER_CATCH,LOGGER_CATCH+.34);
  let bounce=0;
  if(!reduced && (age!=null || stacking)){
    const since=stacking?t-(arrivals.findLast(at=>at<=t)??-1):age-LOGGER_CATCH;
    if(since>=0 && since<.32)bounce=Math.sin(Math.PI*since/.32)*(1-since/.32);
  }
  const hand=arms[1];
  hand.rotation.x=lerp(hand.rotation.x,-1.32,reach);
  if(incoming)hand.rotation.x=lerp(hand.rotation.x,-1.32-(reduced?0:.37*smoothstep(age,.56,1.42)),incoming);
  hand.rotation.x+=.47*bounce;
  hand.rotation.z+=.16*reach+.22*incoming;
  if(!reduced){
    head.rotation.x+=.13*reach-.27*incoming+.33*bounce;
    head.rotation.y=.32*(reach+incoming);
    arms[0].rotation.x-=.52*incoming+.22*bounce;
  }else head.rotation.y=0;
}

export function loggerEffects(actor,socket,port,sectorPoint){
  const {root,carryGrip,parcel}=actor;
  // Keep distant props outside the body used for hit testing.
  const keys=['A','K','7','enter','space'].map((s,i)=>keycap(root,s,i>=3));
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
  return function update(e,age,reduced,held){
    const t=e.clock%20;
    for(const key of keys)key.visible=false;
    packet.visible=flash.visible=false;
    if(held || !e.hp)return;
    if(!e.carrying){
      launchedAt=null;
      parcel.position.set(0,0,0);
    }
    if(t<10 && t>=1.7 && age>=LOGGER_CATCH+.25)return;
    carryGrip.getWorldPosition(palm);
    if(!e.carrying && t>=10){
      const shrink=reduced?1:1-smoothstep(t,19.83,20);
      root.worldToLocal(palm);
      arrivals.forEach((at,i)=>{
        const u=reduced?Number(t>=at):smoothstep(t,at-.95,at);
        if(!u)return;
        const key=keys[i===3 && e.cycles%2?4:i];
        key.visible=true;
        key.scale.setScalar(shrink*Math.min(1,u*8));
        key.rotation.set(-.65*(1-u),tilts[i],.35*(1-u));
        key.position.copy(palm);key.position.y+=.195*i*shrink;
        if(u<1){
          source.set(socket.x+(i%2?2.8:-2.8),1.65,socket.z+2.34);
          key.position.lerp(root.worldToLocal(source),1-u);
          key.position.y+=4*u*(1-u)*1.32;
        }
      });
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
  };
}
