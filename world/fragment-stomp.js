import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js?v=2';
import {dropAge,eatsCpu,LOWER_SECONDS,STOMP_SECONDS} from '../quests/board-defense.js?v=25';

const {smoothstep}=T.MathUtils;
const fingers=new T.MeshStandardMaterial({vertexColors:true,metalness:.42,roughness:.44});
const hot=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});

// Cut the marked corner from the HDD side wall. The exposed fracture
// and the lower lip sample the lighter plastic on the top of the case.
function caseFragment(parent,material){
  const outline=[[-.54,-.39],[.515,-.39],[.56,-.345],[.56,.345],[.515,.39],
    [-.51,.39],[-.555,.264],[-.45,.19],[-.53,.086],[-.49,-.08],[-.56,-.145],[-.475,-.26]];
  const rim=(y,inset)=>outline.map(([x,z])=>[x*(1-inset),y,z*(1-inset)]);
  const bottom=rim(0,.05),lip=rim(.033,0),joint=rim(.06,.036),wall=rim(.077,0),
    bevel=rim(.192,0),top=rim(.219,.046);
  function uv(points){
    // Each facet stays inside one patch of the 1536 x 768 drive atlas.
    // The top includes the four stripes, slotted screw and stepped seam.
    if(points.every(p=>p[1]===.219)){
      return points.map(([x,,z])=>[(1407+x*220)/1536,1-(146+z*219)/768]);
    }
    const exposed=points.every(p=>p[0]<-.42 || p[1]<=.06);
    return points.map(([x,y,z])=>[(1110+210*x+131*z)/1536,1-((exposed?336:147)-198*y)/768]);
  }
  return paintedPart(parent,'hdd-plastic-panel',material,({face,band})=>{
    // The broken edge is concave, so fan both caps out from the centre.
    for(let i=0;i<outline.length;i++){
      const next=(i+1)%outline.length;
      face([[0,0,0],bottom[i],bottom[next]],0xffffff);
      face([[0,.219,0],top[next],top[i]],0xffffff);
    }
    for(const [a,b] of [[bottom,lip],[lip,joint],[joint,wall],[wall,bevel],[bevel,top]])band(a,b,0xffffff);
  },uv);
}

// Both profiles have the same sole contact height and fit the same fingers.
// Clones share geometry and textures but have independent visibility.
export function diskFragment(metal,caseMaterial){
  const fragment=new T.Group();
  fragment.name='disk-bite-fragment';
  paintedPart(fragment,'hdd-circuit-shard',metal,({band,face,block})=>{
    const outline=[[-.56,-.24],[-.31,-.46],[.44,-.39],[.57,.15],[.32,.43],[-.11,.37],[-.42,.46]];
    const rim=(y,k)=>outline.map(([x,z])=>[x*k,y,z*k]);
    const base=rim(0,.94),side=rim(.04,1),lip=rim(.14,1),top=rim(.18,.94);
    face(base,0x38576b);
    band(base,side,0x9db7c2);band(side,lip,0x245a63);band(lip,top,0xc6d3d1);
    face(top.reverse(),0x268e88);
    block(-.14,.196,.01,.34,.046,.43,0x25383e,.015);
    for(const z of [-.15,0,.15]){
      block(.16,.189,z,.28,.016,.036,0xffc34a,.004);
      block(.32,.194,z,.08,.026,.071,0xffdc7a,.006);
      block(-.353,.194,z,.098,.02,.043,0xffcd71,.003);
    }
    for(let i=0;i<5;i++)block(-.28+i*.119,.189,.281,.068,.022,.116,0xffcc58,.005);
  },points=>points.map(([x,y,z])=>[x+y,z+y]));
  caseFragment(fragment,caseMaterial).visible=false;
  fragment.visible=false;
  return fragment;
}

export function showDiskFragment(fragment,plastic){
  const [circuit,panel]=fragment.children;
  circuit.visible=!plastic;
  panel.visible=!!plastic;
}

const times=[.65,1.66,2.58,3.77,4.65,5.68,6.77,7.65,8.63,STOMP_SECONDS-.13];
// One clock drives the boot, the key switch and its click, including holds.
export function stompBeat(id,age){
  const elapsed=age-dropAge(id)-LOWER_SECONDS;
  let hits=0;
  while(hits<times.length && elapsed>=times[hits])hits++;
  return {elapsed,hits,impact:hits?elapsed-times[hits-1]:Infinity};
}

// Lift a whole articulated leg above its walking pose. The support leg stays planted.
export function createStomp(actor,id){
  const {root,body,parcel}=actor;
  const cpu=eatsCpu(id),crab=id==='cipher',bios=id==='rootkit';
  // Two curled fingertips support the leading edge. They fold back into
  // the palm as the hand opens. The Cipher already has articulated pincers.
  const support=crab?null:paintedPart(actor.carryGrip,'fragment-fingers',fingers,({block})=>{
    const silver=bios?0xbcc4cc:0x8b9ca2;
    for(const side of [-1,1]){
      const z=cpu?.335:side<0?.245:.232;
      const x=side*.087;
      block(x,-.042,z/2,.108,.092,z+.07,0x323942,.014);
      block(x,.023,z,.103,.158,.079,silver,.015);
      block(x,.081,z-.01,.086,.055,.089,0x46515f,.01);
    }
  });
  const leg=cpu?actor.legs[0]:body.getObjectsByProperty('name','raider-leg').at(-1);
  const foot=leg.getObjectByName('rootkit-knee')??leg.getObjectByName('wiper-knee')??leg;
  const lift=new T.Group();lift.name='stamping-leg';
  foot.parent.add(lift);lift.add(foot);
  const cracks=[];
  for(let i=0;i<3;i++){
    const split=paintedPart(root,'fragment-crack',hot,({block})=>{
      block(0,0,0,.025,.01,.24,0xff6a17,0);
      block(.05,0,.108,.122,.011,.026,0xffcf53,0);
      block(.10,0,.19,.023,.01,.175,0xff932a,0);
    });
    split.visible=false;cracks.push(split);
  }
  const sparks=paintedPart(root,'fragment-sparks',hot,({block})=>{
    for(let i=0;i<14;i++){
      const angle=i*2.4,r=.43+.15*(i%3);
      block(Math.sin(angle)*r,.12+.096*(i%4),Math.cos(angle)*r,.046,.11,.044,
        i%2?0xff881e:0xffe779,.008,Math.sin(angle)*1.14);
    }
  });
  sparks.visible=false;
  const pad=new T.Vector3();
  if(cpu)pad.set(-.39,0,.67);
  else if(crab)pad.set(.91,0,.98);
  else if(bios)pad.set(.46,0,1.08);
  else if(id==='wiper')pad.set(.29,0,.68);
  else pad.set(.46,0,.74);
  const key=id==='logger';
  const socket=key?paintedPart(root,'logger-switch',fingers,({block})=>{
    block(0,.026,0,.805,.052,.612,0x303440,.011);
    block(0,.058,0,.67,.023,.49,0xde9032,.005);
    block(0,.103,0,.41,.09,.32,0x3b4049,.016);
  }):null;
  const link=new T.Mesh(new T.CylinderGeometry(.086,.078,1,8),
    new T.MeshStandardMaterial({color:0x30323d,metalness:.43,roughness:.38}));
  link.name='stomp-joint';link.visible=false;body.add(link);
  const hip=new T.Vector3(),axis=new T.Vector3(),upAxis=new T.Vector3(0,1,0),hinge=new T.Vector3(1,0,0);
  const flat=new T.Quaternion();
  const sole=new T.Box3(),local=new T.Matrix4(),bounds=new T.Box3(),matrix=new T.Matrix4();
  const point=new T.Vector3(),flattened=new T.Vector3();
  function stomp(age,reduced,grasp=0){
    if(support){
      support.visible=grasp>0;
      support.scale.set(1,grasp,grasp);
    }
    lift.position.set(0,0,0);link.visible=false;
    if(socket)socket.visible=false;
    sparks.visible=false;
    for(const split of cracks)split.visible=false;
    const lowering=age==null?-1:age-dropAge(id);
    if(lowering<0){
      if(parcel.parent!==body)body.add(parcel);
      return;
    }
    const drop=smoothstep(lowering,0,LOWER_SECONDS);
    const {elapsed,hits,impact}=stompBeat(id,age);
    const travel=key && !reduced?smoothstep(impact,0,.048)*(1-smoothstep(impact,.086,.18)):0;
    const dent=3*(reduced?hits:hits-1+smoothstep(impact,0,.055))/times.length;
    const size=(cpu?.61:.79)-.024*dent;
    const height=(cpu?.48:.84)*(1-.20*dent);
    const thickness=height*(cpu?.356:.219);
    const fade=1-smoothstep(elapsed,STOMP_SECONDS-.08,STOMP_SECONDS);
    const grounded=elapsed>=0;
    if(grounded && parcel.parent!==root)root.add(parcel);
    point.copy(pad);
    if(cpu)point.y=-.01*height*fade;
    if(socket){
      const grow=smoothstep(drop,.56,1)*fade;
      socket.visible=grow>0;
      socket.position.copy(pad);socket.scale.set(grow,grow*(1-.64*travel),grow);
      point.y=.148*socket.scale.y;
    }
    parcel.position.lerp(point,drop);
    if(!reduced)parcel.position.y+=Math.sin(Math.PI*drop)*.14;
    parcel.scale.lerp(flattened.set(size,height,size),drop).multiplyScalar(fade);
    parcel.quaternion.slerp(flat,drop);
    if(!grounded)return;
    for(let i=0;i<Math.ceil(hits*cracks.length/times.length);i++){
      const split=cracks[i];
      split.visible=true;split.position.copy(point);split.position.y+=height*(cpu?.366:.219)*fade+.009;
      split.scale.setScalar(fade);split.rotation.y=i*2.13+.32+parcel.rotation.y;
    }
    if(reduced)return;
    if(impact<.25){
      const u=impact/.25;
      sparks.visible=true;sparks.position.copy(point);
      sparks.position.y+=thickness+.13*Math.sin(Math.PI*u);
      sparks.scale.set(.49+u,.98*(1-u),.49+u);
    }
    for(const contact of times){
      const t=elapsed-contact;
      const start=cpu?-.23:-.37,end=cpu?.16:.29;
      if(t<start || t>end)continue;
      const rise=smoothstep(t,start,-.09),fall=smoothstep(t,-.09,0);
      const release=key?.135:.065;
      const forward=rise*(1-smoothstep(t,release,end));
      const up=rise-fall+.5*smoothstep(t,release,release+.045)*(1-smoothstep(t,release+.02,end));
      // Locate the sole in body coordinates, including the folding BIOS knee.
      body.updateWorldMatrix(true,true);
      local.copy(body.matrixWorld).invert();
      sole.makeEmpty();
      foot.traverse(mesh=>{
        if(!mesh.isMesh || (!cpu && mesh.name!=='raider-boot'))return;
        if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
        bounds.copy(mesh.geometry.boundingBox).applyMatrix4(matrix.multiplyMatrices(local,mesh.matrixWorld));
        sole.union(bounds);
      });
      const toe=sole.max.z-(cpu?.17:.14);
      const clearance=bios?.105:cpu?.15:crab?.19:id==='wiper'?.175:.245;
      lift.position.z=(pad.z-toe)*forward;
      lift.position.y=(thickness*fade+(key?point.y:0)-sole.min.y)*forward+up*clearance;
      // Bridge the hip and the moving boot while the other foot bears the weight.
      hip.copy(leg.position);
      axis.set((sole.min.x+sole.max.x)/2,sole.min.y+.17,toe-.08).add(lift.position).sub(hip);
      if(foot!==leg)lift.position.applyAxisAngle(hinge,-leg.rotation.x);
      link.visible=true;
      link.position.copy(hip).addScaledVector(axis,.5);
      link.scale.y=axis.length();
      link.quaternion.setFromUnitVectors(upAxis,axis.normalize());
      break;
    }
  }
  return stomp;
}
