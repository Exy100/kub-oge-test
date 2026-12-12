import * as T from '../vendor/three.module.js';
import {DRIVE_CAPACITY,DRIVE_HEIGHT_SCALE,SECTOR_LAYERS,WEDGES} from '../catalog/board-drive.js?v=4';
import {finishDrive} from './hdd-surfaces.js';
import {paintedPart} from './painted-part.js';

// The platter is divided into twelve real annular wedges. The tray and actuator
// remain visible through missing sectors; the collider follows the buckling chassis.
export function buildDamagedDrive(island,solid,x,z,atlas){
  const base=.64;
  const height=DRIVE_HEIGHT_SCALE;
  const trayThickness=.11;
  const baseplate=solid(0,base+trayThickness*height/2,0,10,trayThickness*height,6.7,0x335c54);
  baseplate.name='hdd-baseplate';
  const caseHalves=[-1,1].map(side=>solid(side*2.50,1.02,0,4.98,.76,6.7,0x343f47));
  for(const half of caseHalves)half.name='hdd-case-half';
  const support=solid(0,1.02,1.9,2.05,.76,2.02,0x536169);
  support.name='hdd-perch-support';
  support.visible=false; // The metal perch supplies the visible top of this collider.
  const silver=new T.MeshStandardMaterial({color:0xbdcbd4,metalness:.48,roughness:.32});
  const nickel=new T.MeshStandardMaterial({color:0x727e8b,metalness:.38,roughness:.42});
  const bronze=new T.MeshStandardMaterial({color:0xbd9057,metalness:.42,roughness:.38});
  const deck=new T.Group();deck.scale.y=height;deck.position.set(x,base+.76*height,z);island.add(deck);
  function mount(shape,material,dx,y,dz){
    const mesh=new T.Mesh(shape,material);mesh.position.set(dx,y,dz);deck.add(mesh);return mesh;
  }
  // The motor board under the platter becomes exposed sector by sector.
  const motorBoard=paintedPart(deck,'hdd-motor-board',new T.MeshStandardMaterial({vertexColors:true,roughness:.57,metalness:.22}),({block})=>{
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
  const perch=mount(new T.CylinderGeometry(1.20,1.30,.24,16).translate(0,-.015,0),nickel,0,.16,1.9);
  perch.name='hdd-antivirus-perch';
  // The six treads rest on a single steel mounting plate carried by the retracting pedestal.
  const footplate=solid(0,base,1.9,4.38,.16,2.30,0x677580);
  footplate.name='hdd-guardian-footplate';
  const shape=new T.Shape(),arc=Math.PI/6-.013;
  shape.absarc(0,0,2.94,0,arc,false);shape.absarc(0,0,.54,arc,0,true);shape.closePath();
  const wedge=new T.ExtrudeGeometry(shape,{depth:.125,bevelSize:.012,bevelThickness:.012,bevelSegments:1,curveSegments:8});
  wedge.rotateX(-Math.PI/2);
  if(atlas)finishDrive(atlas,caseHalves,wedge,silver,motorBoard);
  const grooves=new T.BufferGeometry(),points=[];
  for(const radius of [1.05,1.60,2.24,2.78]){
    for(let j=0;j<10;j++)for(const k of [j,j+1])points.push(radius*Math.cos(arc*k/10),.140,-radius*Math.sin(arc*k/10));
  }
  grooves.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const trackFinish=new T.LineBasicMaterial({color:0x8197a7});
  // Render adjacent intact slices as a single wedge so the original surface and bevel stay continuous.
  const sectors=Array.from({length:DRIVE_CAPACITY},(_,i)=>{
    const piece=mount(wedge,silver,-.8,.06,0);
    piece.name='hdd-platter-sector';piece.rotation.y=(i%WEDGES)*Math.PI/6;
    piece.add(new T.LineSegments(grooves,trackFinish));return piece;
  });
  // Exposed internals stay on the lower tray when its two side castings part.
  for(let i=0;i<5;i++){
    const trace=new T.Mesh(new T.BoxGeometry(.063,.024,2.68),bronze);
    trace.scale.y=height;trace.position.set(x-.36+i*.18,base+.13*height,z-1.45);island.add(trace);
  }
  let last=null,fromDamage=0,damage=0,changeTime=0;
  const missing=Array(DRIVE_CAPACITY).fill(false),droppedAt=Array(DRIVE_CAPACITY).fill(-Infinity);
  const sliceHeight=(.125+2*.012)/SECTOR_LAYERS;
  const layerOf=id=>Math.floor(id/WEDGES);
  const sliceBottom=layer=>.06-.012+(SECTOR_LAYERS-1-layer)*sliceHeight;
  // Walkable surfaces follow the remaining thickness of the platter.
  const columns=[];
  for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){
    if(Math.hypot(dx,dz)>2.65)continue;
    const hit=solid(-.8+dx*1.06,base,dz*1.06,1.06,.01,1.06,0x717e86);
    hit.visible=false;
    const angle=(Math.atan2(-dz,dx)+Math.PI*2)%(Math.PI*2);
    columns.push({hit,hub:dx===0 && dz===0,wedge:Math.floor(angle*WEDGES/(Math.PI*2))});
  }
  function pose(lost,time,reduced){
    const remaining=DRIVE_CAPACITY-lost.length,initial=last===null;
    // The casting bends a little on every bite, then settles as each row of twelve gives way.
    const target=.36*lost.length/DRIVE_CAPACITY+.64*Math.floor(lost.length/WEDGES)/SECTOR_LAYERS;
    if(last!==remaining){
      fromDamage=initial?target:damage;last=remaining;changeTime=time;
    }
    damage=T.MathUtils.lerp(fromDamage,target,reduced?1:T.MathUtils.smoothstep(time-changeTime,0,.75));
    for(let i=0;i<DRIVE_CAPACITY;i++){
      const gone=lost.includes(i);
      if(gone && !missing[i])droppedAt[i]=initial?-Infinity:time;
      missing[i]=gone;
      sectors[i].visible=false;
    }
    for(let wedge=0;wedge<WEDGES;wedge++){
      for(let layer=0;layer<SECTOR_LAYERS;layer++){
        const id=layer*WEDGES+wedge,gone=missing[id],piece=sectors[id];
        const f=gone?(reduced?1:Math.min(1,(time-droppedAt[id])/.48)):0;
        if(f>=1)continue;
        const top=layer;
        if(!gone)while(layer+1<SECTOR_LAYERS && !missing[(layer+1)*WEDGES+wedge])layer++;
        piece.visible=true;
        piece.scale.y=(layer-top+1)/SECTOR_LAYERS;
        const a=(wedge+.5)*Math.PI/6;
        piece.position.set(-.8+Math.cos(a)*f*.58,sliceBottom(layer)+.012*piece.scale.y-.50*f*f,-Math.sin(a)*f*.58);
        piece.rotation.z=f*.21;
      }
    }
    const split=T.MathUtils.smoothstep(damage,.45,1);
    const h=T.MathUtils.lerp(.76,trayThickness,damage);
    const retract=T.MathUtils.smoothstep(damage,.68,1);
    perch.scale.y=1-.72*retract;
    perch.position.y=T.MathUtils.lerp(.025,.04,retract)+.135*perch.scale.y;
    // Stack the casting on the tray. Coplanar side walls shimmer when viewed along the disk.
    // Leave a thin visible casting even when the shell has collapsed and split.
    const trayHeight=Math.min(trayThickness,h-.025)*height;
    baseplate.scale.y=trayHeight;
    baseplate.position.y=base+trayHeight/2;
    caseHalves.forEach((half,i)=>{
      half.position.x=x+(i?1:-1)*(2.50+split*.67);
      half.position.z=z+(i?1:-1)*split*.28;
      half.scale.y=h*height-trayHeight;half.position.y=base+trayHeight+half.scale.y/2;
    });
    deck.position.y=base+h*height;
    for(const {hit,hub,wedge} of columns){
      let id=wedge;
      while(id<DRIVE_CAPACITY && missing[id])id+=WEDGES;
      const top=hub?.235:id<DRIVE_CAPACITY?sliceBottom(layerOf(id))+sliceHeight:0;
      hit.scale.y=Math.max(.001,top*height);
      hit.position.y=top?deck.position.y+hit.scale.y/2:base-.02;
    }
    const perchTop=deck.position.y+(perch.position.y+.135*perch.scale.y)*height;
    footplate.scale.y=.04*height*perch.scale.y;footplate.position.y=perchTop-footplate.scale.y/2;
    support.scale.y=perchTop-base;support.position.y=base+support.scale.y/2;
    rails.forEach((rail,i)=>{
      const side=i?1:-1;rail.position.x=side*(4.82+.35*damage);rail.rotation.z=-side*.24*damage;
    });
    arm.rotation.z=-.16*damage;
    return perchTop;
  }
  return {pose,caseMaterial:caseHalves[0].material,deckY:()=>deck.position.y,frontRimZ:()=>caseHalves[1].position.z+caseHalves[1].scale.z/2,sectorY:id=>deck.position.y+(sliceBottom(layerOf(id))+sliceHeight)*height};
}
