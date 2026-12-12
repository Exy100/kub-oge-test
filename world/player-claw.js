import * as T from '../vendor/three.module.js';
import {CLAW,clawSweep} from '../skills/antivirus-claw.js';

const {smoothstep}=T.MathUtils;
const end=.84;
function makeClaw(scene){
  const root=new T.Group(),hand=new T.Group();
  root.name='antivirus-throw';root.visible=false;scene.add(root);root.add(hand);
  const satin=new T.TextureLoader().load(new URL('../assets/antivirus/satin-finish.webp',import.meta.url).href);
  satin.wrapS=satin.wrapT=T.RepeatWrapping;
  const metal=(color,metalness,roughness)=>new T.MeshStandardMaterial({
    color,metalness,roughness,bumpMap:satin,bumpScale:.003,roughnessMap:satin
  });
  const orange=metal(0xff7419,.28,.42),amber=metal(0xffad3d,.34,.36);
  const steel=metal(0x465459,.58,.46),bronze=metal(0xc47e43,.5,.44);
  const light=new T.MeshBasicMaterial({color:0xffed97,toneMapped:false});
  const mesh=(parent,geo,mat,x,y,z)=>{
    const obj=new T.Mesh(geo,mat);parent.add(obj);obj.position.set(x,y,z);return obj;
  };
  // Shapes are drafted in plan view with the tips towards local -Z.
  function plate(parent,points,depth,y,finish,bevel=.028){
    const path=new T.Shape(points.map(([x,z])=>new T.Vector2(x,z)));
    const geo=new T.ExtrudeGeometry(path,{depth,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2});
    geo.translate(0,0,-depth/2).rotateX(-Math.PI/2);
    return mesh(parent,geo,finish,0,y,0);
  }
  const housing=[[-.56,-.18],[-.4,-.39],[.4,-.39],[.56,-.18],[.56,.17],[.35,.35],[-.35,.35],[-.56,.17]];
  plate(hand,housing,.34,0,steel);
  plate(hand,housing.map(([x,z])=>[x*.90,z*.86]),.09,.21,orange);
  for(const [r,y,m] of [[.28,.29,bronze],[.22,.34,steel],[.16,.39,light]]){
    mesh(hand,new T.CylinderGeometry(r,r,.055,8),m,0,y,0);
  }
  const jaws=[-1,1].map(side=>{
    const pivot=new T.Group();pivot.position.set(side*.41,0,-.02);hand.add(pivot);
    const outline=[[-.16,-.1],[.15,-.2],[.87,.24],[1.20,.82],[1.16,1.36],[.72,1.97],[.58,2.01],[.78,1.29],[.70,.87],[.40,.56],[-.12,.26]];
    const mirror=points=>points.map(([x,z])=>[side*x,z]);
    const shell=plate(pivot,mirror(outline),.36,0,orange,.055);
    shell.name='antivirus-pincer';
    for(const [x,z,angle] of [[.60,.077,-.52],[1.05,.53,-1.05],[1.20,1.09,-1.65]]){
      const trim=mesh(pivot,new T.BoxGeometry(.46,.13,.046),bronze,side*x,.01,-z);
      trim.rotation.y=-side*angle;
    }
    plate(pivot,mirror([[.14,.04],[.75,.34],[1.04,.86],[1,1.28],[.88,1.40],[.86,.87],[.58,.48],[.12,.21]]),.055,.219,amber);
    plate(pivot,mirror([[.45,.56],[.67,.79],[.77,1.25],[.66,1.49],[.51,1.34],[.56,1.20],[.43,1.04],[.49,.92],[.32,.77]]),.24,0,steel);
    plate(pivot,mirror([[.94,.70],[1.01,.86],[.97,1.2],[.92,1.2],[.94,.86],[.89,.70]]),.02,.271,light,.007);
    for(const [r,y,m] of [[.23,.24,steel],[.155,.31,bronze],[.081,.36,light]]){
      mesh(pivot,new T.CylinderGeometry(r,r,.085,12),m,side*.13,y,-.07);
    }
    return pivot;
  });
  const pulse=new T.MeshBasicMaterial({color:0xffcb51,transparent:true,depthWrite:false,side:T.DoubleSide});
  const arc=mesh(root,new T.RingGeometry(.96,1,48,1,.25,Math.PI-.5),pulse,0,.12,0);
  arc.rotation.x=-Math.PI/2;
  const pixels=new T.InstancedMesh(new T.BoxGeometry(),light,64);
  pixels.frustumCulled=false;root.add(pixels);
  const bit=new T.Object3D();
  return {root,pose(t,reduced){
    const form=smoothstep(t,0,.16),strike=smoothstep(t,.16,CLAW.contact);
    const fade=smoothstep(t,.44,end),spread=form-.74*strike;
    hand.scale.setScalar((.13+.87*form)*(1-fade));
    hand.position.set(0,.83+(reduced?0:.17*Math.sin(Math.PI*form)), -.53-.92*strike-.64*fade);
    jaws.forEach((jaw,i)=>jaw.rotation.y=(i?1:-1)*(.22-.83*spread));
    const wave=smoothstep(t,.20,.63);
    arc.visible=!reduced && t>=.20 && t<.63;
    arc.scale.set(1+wave*2.4,1.1+wave*3.4,1);
    pulse.opacity=.8*(1-wave);
    pixels.visible=!reduced;
    if(reduced)return;
    const burst=t>.36,u=burst?smoothstep(t,.36,end):1-form;
    for(let i=0;i<pixels.count;i++){
      const angle=i*2.4,r=.55+(i%9)*.126+u*1.05;
      bit.position.set(Math.sin(angle)*r,.88+Math.sin(i*8)*(.26+u*.78),-1.58+Math.cos(angle)*r*.61-strike*.97);
      bit.rotation.set(angle+t*5,i,t*3);
      bit.scale.setScalar((.04+i%5*.02)*Math.sin(Math.PI*u));
      bit.updateMatrix();pixels.setMatrixAt(i,bit.matrix);
    }
    pixels.instanceMatrix.needsUpdate=true;
  }};
}

export function createPlayerClaw(scene,loadSound){
  const swing=loadSound('antivirus-throw.wav'),land=loadSound('antivirus-landing.wav');
  const play=clip=>{clip.currentTime=0;clip.play().catch(()=>{})};
  let rig,cast,remaining=0;
  function cancel(){
    if(rig)rig.root.visible=false;
    swing.pause();land.pause();cast=null;
  }
  return {
    cancel,
    cooldown:()=>Math.ceil(Math.max(0,remaining-1e-6)),
    flash:()=>cast?1-smoothstep(cast.age,.12,.34):0,
    start(player,stage,solids,combat,reduced){
      if(remaining>1e-6)return;
      rig??=makeClaw(scene);
      const {root}=rig;
      root.position.copy(player.position);root.rotation.y=player.rotation.y;root.visible=true;
      cast={age:0,sweep:clawSweep(root.position,root.rotation.y,solids,stage),combat};
      remaining=CLAW.cooldown;
      rig.pose(0,reduced);play(swing);
    },
    tick(dt,reduced){
      remaining=Math.max(0,remaining-dt);
      if(!cast)return;
      const before=cast.age;
      cast.age+=dt;
      if(before<CLAW.contact && cast.age>=CLAW.contact)cast.combat.clawHit(cast.sweep.push,cast.sweep.pushGroup);
      const landing=CLAW.contact+CLAW.flight;
      if(before<landing && cast.age>=landing && cast.sweep.hits)play(land);
      if(cast.age>=end){rig.root.visible=false;cast=null;return}
      rig.pose(cast.age,reduced);
    }
  };
}
