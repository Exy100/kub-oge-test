import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js';

// The platter is divided into twelve real annular wedges. The tray and actuator
// remain visible through missing sectors; the collider follows the buckling chassis.
export function buildDamagedDrive(island,solid,x,z){
  const base=.64;
  solid(0,base+.055,0,10,.11,6.7,0x335c54);
  const caseHalves=[-1,1].map(side=>solid(side*2.50,1.02,0,4.98,.76,6.7,0x343f47));
  const support=solid(0,1.02,1.9,2.05,.76,2.02,0x536169);
  const silver=new T.MeshStandardMaterial({color:0xbdcbd4,metalness:.48,roughness:.32});
  const nickel=new T.MeshStandardMaterial({color:0x727e8b,metalness:.38,roughness:.42});
  const bronze=new T.MeshStandardMaterial({color:0xbd9057,metalness:.42,roughness:.38});
  const deck=new T.Group();deck.position.set(x,1.40,z);island.add(deck);
  function mount(shape,material,dx,y,dz){
    const mesh=new T.Mesh(shape,material);mesh.position.set(dx,y,dz);deck.add(mesh);return mesh;
  }
  // The motor board under the platter becomes exposed sector by sector.
  paintedPart(deck,'hdd-motor-board',new T.MeshStandardMaterial({vertexColors:true,roughness:.57,metalness:.22}),({block})=>{
    block(-.8,.008,0,5.45,.024,4.20,0x305652,.012);
    for(let row=0;row<5;row++){
      const z=(row-2)*.66;
      for(const side of [-1,1]){
        block(-.8+side*1.65,.027,z,1.55,.012,.045,0xbb945b,.005);
        block(-.8+side*.91,.029,z+.12,.04,.012,.28,0xbb945b,.005);
        block(-.8+side*2.44,.034,z,.12,.018,.12,0xbba56a,.007);
      }
    }
    for(const dx of [-4.23,3.94])for(const dz of [-2.7,2.58]){
      block(dx,.048,dz,.30,.08,.30,0x9fabb0,.045);
      block(dx,.092,dz,.17,.01,.035,0x313c48,.004);
    }
  });
  mount(new T.CylinderGeometry(.49,.55,.23,24),bronze,-.8,.12,0);
  const rails=[-1,1].map(side=>mount(new T.BoxGeometry(.23,.22,6.55),nickel,side*4.82,.07,0));
  const arm=mount(new T.BoxGeometry(2.95,.19,.36),bronze,2,.29,.34);arm.rotation.y=-.62;
  mount(new T.CylinderGeometry(.44,.44,.31,16),nickel,3.05,.16,.98);
  const perch=mount(new T.CylinderGeometry(1.20,1.30,.27,16),nickel,0,.16,1.9);
  const shape=new T.Shape(),arc=Math.PI/6-.013;
  shape.absarc(0,0,2.94,0,arc,false);shape.absarc(0,0,.54,arc,0,true);shape.closePath();
  const wedge=new T.ExtrudeGeometry(shape,{depth:.125,bevelSize:.012,bevelThickness:.012,bevelSegments:1,curveSegments:8});
  wedge.rotateX(-Math.PI/2);
  const grooves=new T.BufferGeometry(),points=[];
  for(const radius of [1.05,1.60,2.24,2.78]){
    for(let j=0;j<10;j++)for(const k of [j,j+1])points.push(radius*Math.cos(arc*k/10),.140,-radius*Math.sin(arc*k/10));
  }
  grooves.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const trackFinish=new T.LineBasicMaterial({color:0x8197a7});
  const sectors=Array.from({length:12},(_,i)=>{
    const piece=mount(wedge,silver,-.8,.06,0);
    piece.name='hdd-platter-sector';piece.rotation.y=i*Math.PI/6;
    piece.add(new T.LineSegments(grooves,trackFinish));return piece;
  });
  // Exposed internals stay on the lower tray when its two side castings part.
  for(let i=0;i<5;i++){
    const trace=new T.Mesh(new T.BoxGeometry(.063,.024,2.68),bronze);
    trace.position.set(x-.36+i*.18,base+.13,z-1.45);island.add(trace);
  }
  let last=null,fromDamage=0,damage=0,changeTime=0;
  const missing=Array(12).fill(false),droppedAt=Array(12).fill(-Infinity);
  return (lost,time,reduced)=>{
    const remaining=12-lost.length,initial=last===null;
    const target=1-remaining/12;
    if(last!==remaining){
      fromDamage=last===null?target:damage;last=remaining;changeTime=time;
    }
    damage=T.MathUtils.lerp(fromDamage,target,reduced?1:T.MathUtils.smoothstep(time-changeTime,0,.55));
    sectors.forEach((piece,i)=>{
      const gone=lost.includes(i);
      if(gone && !missing[i])droppedAt[i]=initial?-Infinity:time;
      missing[i]=gone;
      const fall=reduced?1:Math.min(1,(time-droppedAt[i])/.48);
      const falling=gone && fall<1;
      piece.visible=!gone || falling;
      if(!piece.visible)return;
      const f=falling?fall:0,a=(i+.5)*Math.PI/6;
      piece.position.set(-.8+Math.cos(a)*f*.58,.06-.50*f*f,-Math.sin(a)*f*.58);
      piece.rotation.z=f*.21;
    });
    const split=T.MathUtils.smoothstep(damage,.45,1);
    const h=.76-.32*damage-.20*split;
    caseHalves.forEach((half,i)=>{
      half.position.x=x+(i?1:-1)*(2.50+split*.67);
      half.position.z=z+(i?1:-1)*split*.28;
      half.scale.y=h;half.position.y=base+h/2;
    });
    deck.position.y=base+h;
    support.scale.y=h+.29;support.position.y=base+support.scale.y/2;
    rails.forEach((rail,i)=>{
      const side=i?1:-1;rail.position.x=side*(4.82+.35*damage);rail.rotation.z=-side*.24*damage;
    });
    arm.rotation.z=-.16*damage;
    return deck.position.y+perch.position.y+.135;
  };
}
