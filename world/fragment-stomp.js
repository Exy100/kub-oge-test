import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js?v=2';
import {dropAge,eatsCpu} from '../quests/board-defense.js?v=23';

const {smoothstep,lerp}=T.MathUtils;
const hot=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});

// The same circuit shard is visible from the break through the last stomp.
export function diskFragment(body,metal){
  const fragment=paintedPart(body,'disk-bite-fragment',metal,({band,face,block})=>{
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
  fragment.visible=false;
  return fragment;
}

// Lift a whole articulated leg above its walking pose. The support leg stays planted.
export function createStomp(actor,id){
  const {root,body,parcel}=actor;
  const cpu=eatsCpu(id),crab=id==='cipher',bios=id==='rootkit';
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
  const link=new T.Mesh(new T.CylinderGeometry(.086,.078,1,8),
    new T.MeshStandardMaterial({color:0x30323d,metalness:.43,roughness:.38}));
  link.name='stomp-joint';link.visible=false;body.add(link);
  const hip=new T.Vector3(),axis=new T.Vector3(),upAxis=new T.Vector3(0,1,0),hinge=new T.Vector3(1,0,0);
  const times=cpu?[.57,.96,1.37]:bios?[.88,3.48,6.68]:[.84,1.71,2.84];
  const sole=new T.Box3(),local=new T.Matrix4(),bounds=new T.Box3(),matrix=new T.Matrix4();
  const point=new T.Vector3(),flattened=new T.Vector3();
  function stomp(age,reduced){
    lift.position.set(0,0,0);link.visible=false;
    sparks.visible=false;
    for(const split of cracks)split.visible=false;
    const elapsed=age==null?-1:age-dropAge(id);
    if(elapsed<0){
      if(parcel.parent!==body)body.add(parcel);
      return;
    }
    const duration=cpu?.29:.41;
    const drop=smoothstep(elapsed,0,duration);
    let hits=0;
    while(hits<times.length && elapsed>=times[hits])hits++;
    const impact=hits?elapsed-times[hits-1]:Infinity;
    const dent=reduced?hits:hits-1+smoothstep(impact,0,.055);
    const size=(cpu?.61:.79)-.024*dent;
    const height=(cpu?.48:.84)*(1-.20*dent);
    const thickness=height*(cpu?.356:.219);
    const finish=bios?8.5:cpu?1.5:3;
    const fade=1-smoothstep(elapsed,finish-.13,finish);
    const grounded=elapsed>=duration;
    if(grounded && parcel.parent!==root)root.add(parcel);
    point.copy(pad);
    if(cpu)point.y=-.01*height*fade;
    if(bios && elapsed>=7){
      // A fractured shard keeps glowing on the BIOS while its owner launches again.
      point.add(actor.chipHome);
      root.worldToLocal(point);
    }
    parcel.position.lerp(point,drop);
    if(!reduced)parcel.position.y+=Math.sin(Math.PI*drop)*.14;
    parcel.scale.lerp(flattened.set(size,height,size),drop).multiplyScalar(fade);
    parcel.rotation.z*=1-drop;
    if(!grounded)return;
    if(bios && elapsed>=7)parcel.rotation.y=-root.rotation.y;
    for(let i=0;i<hits;i++){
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
      const forward=rise*(1-smoothstep(t,.065,end));
      const up=rise-fall+.5*smoothstep(t,.065,.11)*(1-smoothstep(t,.085,end));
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
      lift.position.y=(thickness*fade-sole.min.y)*forward+up*clearance;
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
