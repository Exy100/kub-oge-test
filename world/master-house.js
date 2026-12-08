import * as T from '../vendor/three.module.js';

export const DECK_HEIGHT=2.4;
const steel=0x35474a;

function surface(loader,name,repeatX,repeatY,bumpScale,roughness,metalness=0){
  function load(suffix){
    const url=new URL('../assets/master-house/'+name+suffix+'.png',import.meta.url);
    const texture=loader.load(url.href);
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.repeat.set(repeatX,repeatY);
    texture.anisotropy=4;
    return texture;
  }
  const map=load('');
  map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map,bumpMap:load('-height'),bumpScale,roughness,metalness});
}

export function buildMasterHouse(island,box,center){
  const loader=new T.TextureLoader();
  const exterior=surface(loader,'cladding',2,1.8,.028,.87);
  const boards=surface(loader,'oak',2,1.6,.018,.74);
  const roofing=surface(loader,'standing-seam',1,3,.06,.63,.36);
  // Small timber parts use a single plank across the face.
  const wood=boards.clone();
  wood.map=boards.map.clone();wood.bumpMap=boards.bumpMap.clone();
  for(const texture of [wood.map,wood.bumpMap]){
    texture.repeat.set(.8,.14);
    texture.offset.set(.04,.18);
  }
  const frame=new T.MeshStandardMaterial({color:steel,roughness:.72});
  const bronze=new T.MeshStandardMaterial({color:0xb98754,roughness:.65});
  const lamp=new T.MeshStandardMaterial({color:0xffdf95,emissive:0xffa942,emissiveIntensity:.65});
  const glass=new T.MeshStandardMaterial({color:0xffdaad,transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide});
  const part=(x,y,z,w,h,d,material,solid=false)=>box(center+x,y,z,w,h,d,material,solid);
  const front=-2, back=-6.8, mid=(front+back)/2, depth=front-back;
  const half=3, eave=5.05, peak=7.15;
  function beam(x1,y1,z1,x2,y2,z2,width,material){
    const v=new T.Vector3(x2-x1,y2-y1,z2-z1);
    const m=part((x1+x2)/2,(y1+y2)/2,(z1+z2)/2,width,v.length(),width,material);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
  }

  const floor=part(0,DECK_HEIGHT-.11,mid,half*2,.22,depth,boards,true);
  for(const x of [-2.65,2.65])for(const z of [front-.36,back+.36]){
    part(x,.11,z,.55,.22,.55,bronze,true);
    part(x,1.22,z,.21,2.18,.21,frame,true);
  }
  for(const z of [front-.36,back+.36]){
    beam(-2.65,.25,z,2.65,2.19,z,.10,frame);
    beam(2.65,.25,z,-2.65,2.19,z,.10,frame);
  }
  // Box face order is +X, -X, +Y, -Y, +Z, -Z. Line the room with planed oak.
  const backWall=[exterior,exterior,wood,wood,boards,exterior];
  const leftWall=[boards,exterior,wood,wood,exterior,exterior];
  const rightWall=[exterior,boards,wood,wood,exterior,exterior];
  part(0,3.74,back,6,2.68,.14,backWall,true);
  part(-half,3.74,mid,.14,2.68,depth,leftWall,true);
  // Side doorway opens straight onto the stair landing.
  part(half,3.74,-5.35,.14,2.68,2.9,rightWall,true);
  part(half,4.86,-2.95,.14,.4,1.9,wood);
  const pane=part(0,3.75,front,6,2.7,.046,glass,true);
  pane.castShadow=false;
  const triangle=new T.Shape();
  triangle.moveTo(-half,0);triangle.lineTo(0,peak-eave);triangle.lineTo(half,0);triangle.closePath();
  for(const z of [front,back]){
    const geometry=new T.ShapeGeometry(triangle);
    const uv=geometry.getAttribute('uv');
    for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)+half)/(2*half),uv.getY(i)/(eave-DECK_HEIGHT));
    const gable=new T.Mesh(geometry,z===front?glass:boards);
    gable.position.set(center,eave,z);island.add(gable);
    if(z===back){
      const outside=new T.Mesh(geometry,exterior);
      outside.rotation.y=Math.PI;outside.position.copy(gable.position);island.add(outside);
    }
    beam(-half,eave,z,0,peak,z,.13,frame);
    beam(half,eave,z,0,peak,z,.13,frame);
  }
  for(const x of [-half,-1.45,0,1.45,half]){
    const top=peak-Math.abs(x)*(peak-eave)/half;
    part(x,(top+DECK_HEIGHT)/2,front+.035,.085,top-DECK_HEIGHT,.09,frame);
  }
  part(0,eave,front+.035,6,.105,.10,frame);
  for(const side of [-1,1]){
    const run=half+.24,rise=run*(peak-eave)/half;
    const roof=part(side*run/2,peak-rise/2+.07,mid,Math.hypot(run,rise),.16,depth+.48,roofing);
    roof.rotation.z=-side*Math.atan2(rise,run);
    const lining=part(side*run/2,peak-rise/2-.055,mid,Math.hypot(run,rise),.065,depth+.28,boards);
    lining.rotation.z=roof.rotation.z;
    beam(0,peak-.12,front+.12,side*half,eave-.12,front+.12,.075,lamp);
  }
  for(const z of [mid,back+.18]){
    beam(-half,eave-.08,z,0,peak-.17,z,.12,wood);
    beam(half,eave-.08,z,0,peak-.17,z,.12,wood);
  }
  part(0,5.9,mid,.048,.54,.048,frame);
  part(0,5.58,mid,.70,.13,.38,frame);
  part(0,5.50,mid,.58,.05,.29,lamp);
  part(0,4.58,back+.14,4.9,.08,.09,lamp);

  const stairX=3.78, landingFront=-2.05, tread=.41, count=12;
  part(stairX,DECK_HEIGHT-.11,-3,1.56,.22,1.9,wood,true);
  for(let i=0;i<count;i++){
    const top=DECK_HEIGHT*(i+1)/count,z=landingFront+(count-i-.5)*tread;
    const step=part(stairX,top-.10,z,1.55,.20,tread,wood,true);
    step.userData.stair=true;
    if(i%3===0)part(stairX+.73,top+.40,z,.065,.8,.065,frame);
  }
  const bottom=landingFront+(count-.5)*tread;
  // Follow the line through the inside corners, with room for the full beam section.
  const rise=DECK_HEIGHT/count, stringerDrop=.13;
  for(const side of [-1,1]){
    const x=stairX+side*.59;
    beam(x,rise/2-stringerDrop,bottom,x,DECK_HEIGHT-stringerDrop,landingFront,.12,frame);
  }
  part(stairX+.59,1.09,-3.68,.14,2.18,.14,frame,true);
  beam(stairX+.73,1,bottom,stairX+.73,3.2,landingFront,.075,frame);
  part(stairX+.73,2.8,-3,.08,.8,1.9,frame,true);
  part(stairX,2.8,-3.92,1.5,.8,.08,frame,true);

  const towerHeads=[];
  const shell=new T.BoxGeometry(.79,.56,.86);
  const lensGeometry=new T.CylinderGeometry(.21,.23,.18,16);
  const lensMaterial=new T.MeshStandardMaterial({color:0x367875,emissive:0x285655});
  for(const [x,z] of [[-6.1,.4],[6.1,.4],[-5.25,-7.45],[5.25,-7.45]]){
    part(x,.15,z,.94,.30,.94,frame,true);
    part(x,1.20,z,.50,1.95,.50,wood,true);
    for(const sign of [-1,1])part(x+sign*.26,1.18,z,.055,1.93,.52,frame);
    part(x,2.25,z,.69,.20,.69,frame);
    part(x,2.40,z,.27,.22,.27,bronze);
    const pivot=new T.Group();pivot.name='watch-camera';pivot.position.set(center+x,2.71,z);
    island.add(pivot);
    const body=new T.Mesh(shell,wood);body.castShadow=true;pivot.add(body);
    const hood=new T.Mesh(shell,frame);hood.scale.set(1.12,.18,1.2);hood.position.y=.27;pivot.add(hood);
    const ring=new T.Mesh(lensGeometry,bronze);ring.rotation.x=Math.PI/2;ring.position.z=.50;pivot.add(ring);
    const lens=new T.Mesh(lensGeometry,lensMaterial);lens.scale.set(.76,1,.76);
    lens.rotation.x=Math.PI/2;lens.position.z=.53;pivot.add(lens);
    const pupil=new T.Mesh(lensGeometry,frame);pupil.scale.set(.42,1,.42);
    pupil.rotation.x=Math.PI/2;pupil.position.z=.55;pivot.add(pupil);
    const signal=new T.Mesh(lensGeometry,lamp);signal.scale.set(.12,.24,.12);
    signal.rotation.x=Math.PI/2;signal.position.set(-.045,.045,.635);pivot.add(signal);
    pivot.rotation.order='YXZ';
    towerHeads.push(pivot);
  }
  return {floor,worktop:wood,track(player,dt){
    const blend=1-Math.exp(-5*dt);
    for(const head of towerHeads){
      const dx=player.x-head.position.x,dz=player.z-head.position.z;
      const yaw=Math.atan2(dx,dz),delta=yaw-head.rotation.y;
      head.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*blend;
      const pitch=-Math.atan2(player.y+1.45-head.position.y,Math.hypot(dx,dz));
      head.rotation.x+=(T.MathUtils.clamp(pitch,-.8,.95)-head.rotation.x)*blend;
    }
  }};
}
