import * as T from '../vendor/three.module.js';

const warmup=.72,flightTime=1.3,tail=.25;
const smooth=T.MathUtils.smoothstep;

export function wormTransfer(island,source,copy,port){
  copy.root.name='board-worm-copy';
  copy.hp.visible=false;
  // A local blob stays seekable even on static hosts without byte ranges.
  // Resuming a held worm must start at the current phase of the transfer.
  const sound=new Audio();
  sound.dataset.track='worm-transfer.wav';
  sound.preload='auto';
  const request=new AbortController();
  const url=new URL('../assets/audio/worm-transfer.wav',import.meta.url);
  let clipUrl;
  fetch(url,{signal:request.signal}).then(response=>response.blob()).then(blob=>{
    if(request.signal.aborted)return;
    clipUrl=URL.createObjectURL(blob);
    sound.src=clipUrl;
  }).catch(()=>{
    if(!request.signal.aborted)sound.src=url.href;
  });
  let sounding=null,launch=null;
  const start=new T.Vector3(),end=port.target,point=new T.Vector3();
  const bits=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),18);
  bits.name='worm-data-stream';bits.frustumCulled=false;
  const bit=new T.Object3D();
  for(let i=0;i<bits.count;i++)bits.setColorAt(i,new T.Color(i%3===0?0xffffb3:0x6cffee));
  island.add(bits);
  // Clones share their maps, but the charge and assembly run independently.
  for(const node of [...source.segments,...copy.segments]){
    node.material=node.material.clone();
    node.material.emissive.setHex(0x41ffe1);
    node.material.emissiveIntensity=0;
  }

  function pause(){
    if(sounding!==null)sound.pause();
    sounding=null;
  }
  function play(age,cycle,distance){
    if(!sound.readyState)return;
    const gain=1-smooth(distance,2.5,15);
    if(gain<=0){pause();return}
    sound.volume=.52*gain;
    if(sounding===cycle){
      if(!sound.paused && Math.abs(sound.currentTime-age-warmup)>.18)sound.currentTime=age+warmup;
      return;
    }
    sounding=cycle;
    sound.currentTime=age+warmup;
    sound.play().catch(()=>{});
  }
  function path(out,t,reduced){
    out.lerpVectors(start,end,t);
    if(!reduced){
      out.y+=Math.sin(Math.PI*t)*.63;
      out.x+=Math.sin(Math.PI*t)*.52;
    }
    return out;
  }
  function update(worm,player,reduced,dt){
    const phase=worm.clock%7;
    const charging=phase>=7-warmup;
    const age=charging?phase-7:phase;
    const cycle=Math.floor(worm.clock/7)+(charging?1:0);
    const active=worm.hp>0 && (charging || worm.cycles>0) && age<flightTime+tail;
    const flying=active && age>=0 && age<flightTime;
    const progress=T.MathUtils.clamp(age/flightTime,0,1);
    copy.root.visible=flying;
    bits.visible=active && !charging && !reduced && age<flightTime+.16;
    source.segments.forEach((part,i)=>{
      const offset=age+warmup*i/8;
      part.material.emissiveIntensity=active && !reduced ? .62*(1-smooth(Math.abs(offset),0,.19)) : 0;
    });
    const received=active && age>=1.11;
    port.signal(received?(reduced?1:1-smooth(age,1.30,1.55)):0);
    if(!active){pause();return}
    if(!charging && launch!==cycle){
      launch=cycle;
      start.copy(source.root.position);
      start.x+=Math.sign(end.x-start.x)*.55;
      start.y+=1.53;
    }
    if(flying){
      const travel=smooth(progress,0,.99);
      path(copy.root.position,travel,reduced);
      const scale=.58*(reduced?1:.72+.28*smooth(age,0,.16))*(1-smooth(progress,.68,1));
      copy.root.scale.setScalar(scale);
      copy.root.position.y-=scale*smooth(progress,.24,.74)*1.46;
      const yaw=Math.atan2(end.x-start.x,end.z-start.z);
      copy.root.rotation.y=yaw+Math.atan2(Math.sin(Math.PI-yaw),Math.cos(Math.PI-yaw))*smooth(progress,.44,.9);
      copy.root.rotation.x=reduced?0:-.17*Math.cos(progress*Math.PI);
      copy.animateWorm(worm.clock,reduced);
      copy.segments.forEach((part,i)=>{
        const built=reduced?1:smooth(age,.022*i,.022*i+.12);
        part.material.emissiveIntensity=reduced?0:.08+.65*(1-built);
        if(i>0)part.scale.multiplyScalar(Math.max(.001,built));
      });
    }
    if(bits.visible){
      for(let i=0;i<bits.count;i++){
        const t=T.MathUtils.clamp((age-i*.013)/1.22,0,1);
        const spread=Math.sin(Math.PI*t),angle=i*2.4+t*8;
        path(bit.position,smooth(t,0,1),false);
        bit.position.x+=Math.sin(angle)*.32*spread;
        bit.position.y+=(.47+.33*Math.cos(angle))*spread;
        bit.scale.setScalar(.09*spread);
        bit.rotation.set(angle,t*6,i);bit.updateMatrix();
        bits.setMatrixAt(i,bit.matrix);
      }
      bits.instanceMatrix.needsUpdate=true;
    }
    if(worm.hold>0)pause();
    else if(dt>0){
      if(charging)point.copy(source.root.position);
      else path(point,progress,reduced);
      play(age,cycle,point.distanceTo(player.position));
    }
  }
  function dispose(){
    pause();request.abort();
    sound.removeAttribute('src');sound.load();
    if(clipUrl)URL.revokeObjectURL(clipUrl);
  }
  return {update,pause,dispose};
}
