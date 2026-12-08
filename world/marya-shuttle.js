import * as T from '../vendor/three.module.js';
import {buildMaryaGlider} from './marya-glider.js?v=5';
import {createRescueBaker} from './rescue-baker.js';

const ease=T.MathUtils.smoothstep, mix=T.MathUtils.lerp;
const crossing=9.4, duration=16.6, hover=3.55;

// Low-poly cloud banks mark forward motion while the islands change beneath them.
function cloudBanks(){
  const cloud=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),
    new T.MeshLambertMaterial({color:0xd5e2de,flatShading:true}),20);
  const pose=new T.Object3D();
  for(let i=0;i<5;i++)for(let j=0;j<4;j++){
    pose.position.set(i*4+(i%2?4:-4)+j*1.3,7+i*.6+Math.sin(j)*.42,-7-i*6+Math.cos(j)*1.3);
    pose.scale.set(2.9+j*.42,1.12+.18*(j%2),2.5);
    pose.rotation.y=i+j;pose.updateMatrix();cloud.setMatrixAt(i*4+j,pose.matrix);
  }
  return cloud;
}

// The craft and the actual player live outside the island being unloaded at cloud cover.
export function createMaryaShuttle({scene,player,character,camera,pad,destination,land,release,audio}){
  const baker=createRescueBaker();
  const {plane,transportLift}=buildMaryaGlider(baker.baked);
  baker.dispose();
  plane.name='marya-passenger-shuttle';scene.add(plane);
  const banks=cloudBanks();scene.add(banks);banks.position.copy(pad);
  const first=player.position.clone();
  const overlay=document.querySelector('#shuttle-flight');
  const caption=overlay.querySelector('[role=status]'),cloud=overlay.querySelector('.shuttle-cloud');
  const skip=overlay.querySelector('button');
  const view=camera.clone(),target=new T.Vector3(),offset=new T.Vector3();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let time=0,crossed=false,done=false,audible=false;
  function sound(on){
    if(on===audible)return;
    audible=on;
    if(on)audio.play().catch(()=>{});else audio.pause();
  }
  audio.loop=true;audio.volume=.1;
  function visibility(){sound(!document.hidden && !done)}
  function arrive(){
    if(crossed)return;
    crossed=true;land();
  }
  function finish(){
    if(done)return;
    done=true;arrive();
    sound(false);audio.removeAttribute('src');audio.load();
    document.removeEventListener('visibilitychange',visibility);
    skip.onclick=null;overlay.oncancel=null;overlay.close();document.body.classList.remove('shuttle-flying');
    scene.remove(plane,banks);banks.dispose();banks.geometry.dispose();banks.material.dispose();
    const resources=new Set();
    plane.traverse(node=>{
      if(!node.material)return;
      resources.add(node.geometry);resources.add(node.material);
      if(node.material.map)resources.add(node.material.map);
      if(node.material.matcap)resources.add(node.material.matcap);
    });
    for(const resource of resources)resource.dispose();
    player.position.copy(destination);release();
  }
  function phase(text){if(caption.textContent!==text)caption.textContent=text}
  function tick(dt){
    if(done || document.hidden)return;
    time+=dt*(reduced?2:1);
    if(time>=duration){finish();return}
    if(time>=crossing)arrive();
    const t=time;
    banks.visible=!crossed && !reduced;
    const prevX=player.position.x,prevZ=player.position.z;
    let deck,walk,focus;
    if(!crossed){
      const approach=1-ease(t,0,1.8),ascent=ease(t,4.95,crossing);
      plane.position.set(pad.x-(reduced?2:8)*approach+(reduced?3:21)*ascent,
        hover+(reduced?2:5)*approach+(reduced?3:14)*ascent,pad.z-(reduced?2:6)*approach-(reduced?4:31)*ascent);
      plane.rotation.y=.68+.24*approach+1.9*ascent;
      plane.rotation.z=reduced?0:.13*Math.sin(Math.PI*ascent);
      deck=mix(-.76,.09-hover,ease(t,1.20,2.65)*(1-ease(t,3.72,4.94)));
      walk=ease(t,2.4,3.64);
      player.position.lerpVectors(first,pad,walk);
      player.rotation.y=Math.atan2(first.x-pad.x,first.z-pad.z);
      if(walk===1)player.position.set(plane.position.x,plane.position.y+deck+.06,plane.position.z);
      player.visible=t<4.62;
      phase(t<2.4?'Корабль Марьи заходит на посадку':t<4.95?'Посадка на подъёмную платформу':'Курс на мастерскую Икса');
      focus=pad;
    }else{
      const approach=1-ease(t,crossing,12.0),depart=ease(t,14.65,duration);
      plane.position.set(destination.x-(reduced?2:4)*approach-8*depart,
        hover+(reduced?3:10)*approach+8*depart,destination.z-1.35-(reduced?3:10)*approach-13*depart);
      plane.rotation.y=.45+.45*approach+2.3*depart;
      plane.rotation.z=reduced?0:-.09*Math.sin(Math.PI*approach);
      deck=mix(-.76,.09-hover,ease(t,11.65,13.45)*(1-ease(t,14.55,15.55)));
      walk=ease(t,13.48,14.58);
      player.position.set(plane.position.x,plane.position.y+deck+.06,plane.position.z).lerp(destination,walk);
      player.rotation.y=Math.PI*(1-walk);
      player.visible=t>=11.95;
      phase(t<12?'Подлетаем к лесной мастерской':t<14.65?'Высадка у мастерской':'Корабль возвращается к Марье');
      focus=destination;
    }
    character.animate(dt,{dx:walk>0 && walk<1?player.position.x-prevX:0,dz:walk>0 && walk<1?player.position.z-prevZ:0,yaw:player.rotation.y,time:t,grounded:true});
    transportLift(t,deck,deck<-1.1,reduced);
    // The camera stays outside, above and behind the craft; the cabin never fills the frame.
    const airborne=ease(plane.position.y,hover,hover+6);
    const follow=reduced ? .12 : mix(crossed ? .18 : .42,.97,airborne);
    target.copy(focus).lerp(plane.position,follow);target.y=mix(2.3,plane.position.y+.55,follow);
    offset.set(crossed?5.0:6.3,crossed?5.0:4.2,crossed?7.4:9.3)
      .multiplyScalar(Math.max(1,.99/camera.aspect));
    view.aspect=camera.aspect;view.updateProjectionMatrix();view.position.copy(target).add(offset);view.lookAt(target);
    cloud.style.opacity=String(ease(t,crossing-.70,crossing-.08)*(1-ease(t,crossing+.08,crossing+.84)));
    audio.volume=.14+.35*(1-ease(plane.position.y,hover,14))*(1-ease(t,15,duration));
  }
  overlay.showModal();document.body.classList.add('shuttle-flying');
  skip.onclick=finish;overlay.oncancel=e=>{e.preventDefault();finish()};skip.focus({preventScroll:true});
  tick(0);
  document.addEventListener('visibilitychange',visibility);visibility();
  return {tick,view,finish};
}
