import * as T from '../vendor/three.module.js';
import {DRIVE_CAPACITY,DRIVE_SCALE,SECTORS_PER_PLATTER,platterHeight} from '../catalog/board-drive.js';
import {paintedPart} from './painted-part.js';

// Each platter is divided into twelve real annular wedges. The tray and actuator
// remain visible through missing sectors; the collider follows the buckling chassis.
export function buildDamagedDrive(island,solid,x,z){
  const base=.64,scale=DRIVE_SCALE;
  const driveSolid=(dx,dy,dz,w,h,d,color)=>solid(dx*scale,base+dy*scale,dz*scale,w*scale,h*scale,d*scale,color);
  driveSolid(0,.055,0,10,.11,6.7,0x335c54);
  const caseHalves=[-1,1].map(side=>driveSolid(side*2.50,.38,0,4.98,.76,6.7,0x343f47));
  const support=driveSolid(0,.38,1.9,2.05,.76,2.02,0x536169);
  const silver=new T.MeshStandardMaterial({color:0xbdcbd4,metalness:.48,roughness:.32});
  const nickel=new T.MeshStandardMaterial({color:0x727e8b,metalness:.38,roughness:.42});
  const bronze=new T.MeshStandardMaterial({color:0xbd9057,metalness:.42,roughness:.38});
  const deck=new T.Group();deck.scale.setScalar(scale);deck.position.set(x,base+.76*scale,z);island.add(deck);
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
  const spindle=mount(new T.CylinderGeometry(.49,.55,1,24),bronze,-.8,.12,0);
  const rails=[-1,1].map(side=>mount(new T.BoxGeometry(.23,.22,6.55),nickel,side*4.82,.07,0));
  const arm=mount(new T.BoxGeometry(2.95,.19,.36),bronze,2,.29,.34);arm.rotation.y=-.62;
  const pivot=mount(new T.CylinderGeometry(.44,.44,1,16),nickel,3.05,.16,.98);
  const perch=mount(new T.CylinderGeometry(1.20,1.30,.27,16),nickel,0,.16,1.9);
  support.visible=false;
  const pillar=mount(new T.CylinderGeometry(.81,.94,1,16),nickel,0,0,1.9);
  // Physics uses axis-aligned boxes. Sample the circular stack by columns so
  // clearing an upper sector also opens its space to the player.
  const columns=[];
  for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){
    if(Math.hypot(dx,dz)>2.65)continue;
    const hit=driveSolid(-.8+dx*1.06,0,dz*1.06,1.06,.01,1.06,0x717e86);
    hit.visible=false;
    const a=(Math.atan2(-dz,dx)+Math.PI*2)%(2*Math.PI);
    columns.push({hit,center:dx===0 && dz===0,index:Math.floor(a*SECTORS_PER_PLATTER/(Math.PI*2))});
  }
  const shape=new T.Shape(),arc=Math.PI/6-.013;
  shape.absarc(0,0,2.94,0,arc,false);shape.absarc(0,0,.54,arc,0,true);shape.closePath();
  const wedge=new T.ExtrudeGeometry(shape,{depth:.125,bevelSize:.012,bevelThickness:.012,bevelSegments:1,curveSegments:8});
  wedge.rotateX(-Math.PI/2);
  // The same draw call handles all surviving wedges and those still falling.
  silver.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 diskPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ndiskPoint=position;');
    shader.fragmentShader='varying vec3 diskPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float r=length(diskPoint.xz);
      float band=abs(fract((r-.56)*2.18+.5)-.5);
      float aa=max(.002,fwidth(r)*2.18);
      diffuseColor.rgb*=1.-.24*(1.-smoothstep(.016,.016+aa,band))*step(.12,diskPoint.y);
    `);
  };
  const sectors=new T.InstancedMesh(wedge,silver,DRIVE_CAPACITY);
  sectors.name='hdd-platter-sectors';sectors.instanceMatrix.setUsage(T.DynamicDrawUsage);
  sectors.boundingSphere=new T.Sphere(new T.Vector3(-.8,.8,0),4.8);deck.add(sectors);
  const slotPose=new T.Object3D();
  // Exposed internals stay on the lower tray when its two side castings part.
  for(let i=0;i<5;i++){
    const trace=new T.Mesh(new T.BoxGeometry(.063,.024,2.68),bronze);
    trace.scale.setScalar(scale);trace.position.set(x+(-.36+i*.18)*scale,base+.13*scale,z-1.45*scale);island.add(trace);
  }
  let last=null,fromDamage=0,damage=0,changeTime=0;
  const missing=Array(DRIVE_CAPACITY).fill(false),droppedAt=Array(DRIVE_CAPACITY).fill(-Infinity);
  let previousHeight=0,topHeight=0,previousTop=null,layerChange=0;
  let top=0,falling=false;
  function pose(lost,time,reduced){
    const remaining=DRIVE_CAPACITY-lost.length,initial=last===null;
    const target=1-remaining/DRIVE_CAPACITY;
    const updateSectors=last!==remaining || falling || lost.some(i=>!missing[i]);
    if(last!==remaining){
      fromDamage=initial?target:damage;last=remaining;changeTime=time;
    }
    damage=T.MathUtils.lerp(fromDamage,target,reduced?1:T.MathUtils.smoothstep(time-changeTime,0,.55));
    if(updateSectors){
      let count=0;top=0;falling=false;
      for(let i=0;i<DRIVE_CAPACITY;i++){
        const gone=lost.includes(i);
        if(gone!==missing[i]){
          droppedAt[i]=gone && !initial?time:-Infinity;
          missing[i]=gone;
        }
        const f=gone?(reduced?1:Math.min(1,(time-droppedAt[i])/.48)):0;
        if(gone && f>=1){
          droppedAt[i]=-Infinity;
          continue;
        }
        if(!gone)top=Math.max(top,platterHeight(i));
        else falling=true;
        const a=(i%SECTORS_PER_PLATTER)*2*Math.PI/SECTORS_PER_PLATTER;
        const mid=a+Math.PI/SECTORS_PER_PLATTER;
        slotPose.position.set(-.8+Math.cos(mid)*f*.58,.06+platterHeight(i)-.50*f*f,-Math.sin(mid)*f*.58);
        slotPose.rotation.set(0,a,f*.21);slotPose.updateMatrix();
        sectors.setMatrixAt(count++,slotPose.matrix);
      }
      sectors.count=count;sectors.instanceMatrix.needsUpdate=true;
    }
    if(top!==previousTop){
      previousHeight=initial?top:topHeight;layerChange=time;previousTop=top;
    }
    topHeight=T.MathUtils.lerp(previousHeight,top,reduced?1:T.MathUtils.smoothstep(time-layerChange,0,.48));
    perch.position.y=topHeight+.16;arm.position.y=topHeight+.29;
    spindle.scale.y=topHeight+.23;spindle.position.y=spindle.scale.y/2;
    pivot.scale.y=topHeight+.31;pivot.position.y=pivot.scale.y/2;
    const split=T.MathUtils.smoothstep(damage,.45,1);
    const h=.76-.32*damage-.20*split;
    caseHalves.forEach((half,i)=>{
      half.position.x=x+(i?1:-1)*(2.50+split*.67)*scale;
      half.position.z=z+(i?1:-1)*split*.28*scale;
      half.scale.y=h*scale;half.position.y=base+h*scale/2;
    });
    deck.position.y=base+h*scale;
    for(const {hit,center,index} of columns){
      let height=center?spindle.scale.y:0;
      if(!center)for(let id=index;id<DRIVE_CAPACITY;id+=SECTORS_PER_PLATTER){
        if(!missing[id]){height=platterHeight(id)+.197;break}
      }
      hit.scale.y=Math.max(.001,height*scale);hit.position.y=height?deck.position.y+hit.scale.y/2:base-.02;
    }
    pillar.scale.y=topHeight+.16;pillar.position.y=pillar.scale.y/2;
    support.scale.y=(h+topHeight+.29)*scale;support.position.y=base+support.scale.y/2;
    rails.forEach((rail,i)=>{
      const side=i?1:-1;rail.position.x=side*(4.82+.35*damage);rail.rotation.z=-side*.24*damage;
    });
    arm.rotation.z=-.16*damage;
    return deck.position.y+(perch.position.y+.135)*scale;
  }
  return {pose,sectorY:id=>deck.position.y+(platterHeight(id)+.18)*scale};
}
