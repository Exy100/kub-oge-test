import {createCapturedPlayer} from './captured-player.js?v=2';
import {buildFabricator} from './master-fabricator.js?v=2';
import * as T from '../vendor/three.module.js';
import {createCharacter} from '../character.js?v=20';
import {DEFAULT_APPEARANCE} from '../appearance.js?v=12';
import {buildMasterHouse,DECK_HEIGHT} from './master-house.js?v=3';
import {createQuestMark} from './quest-mark.js';

function fitGlasses(head,brass){
  const face=head.getObjectByName('appearance');
  const frame=new T.Group();
  frame.name='master-x-glasses';
  face.add(frame);
  const radius=.071, wire=.0055, depth=-.239;
  const rim=new T.TorusGeometry(radius,wire,8,32);
  const lens=new T.CircleGeometry(radius-wire,32);
  const glass=new T.MeshStandardMaterial({
    color:0xc7e7e0,transparent:true,opacity:.12,depthWrite:false,roughness:.22,side:T.DoubleSide,
  });
  function bend(points){
    const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
    frame.add(new T.Mesh(new T.TubeGeometry(path,16,wire,8,false),brass));
  }
  // Fit in face space so that the rims follow the actual eye spacing and head scale.
  const eyes=face.getObjectsByProperty('name','blink-eye');
  for(const eye of eyes){
    const {x,y}=eye.position,side=Math.sign(x);
    for(const [geometry,material] of [[rim,brass],[lens,glass]]){
      const mesh=new T.Mesh(geometry,material);
      mesh.position.set(x,y,depth);
      mesh.scale.y=.78;
      frame.add(mesh);
    }
    bend([[x+side*radius,y,depth],[side*.202,y+.002,-.218],
      [side*.221,y+.009,-.15],[side*.224,.031,-.035],[side*.224,.021,.035],[side*.222,-.003,.054]]);
  }
  const inner=eyes[1].position.x-radius;
  bend([[-inner,.020,depth],[-inner*.55,.028,depth-.003],[0,.031,depth-.004],
    [inner*.55,.028,depth-.003],[inner,.020,depth]]);
}

function dressMaster(body){
  const fleece=new T.MeshStandardMaterial({color:0x222426,roughness:1});
  const rib=new T.MeshStandardMaterial({color:0x303235,roughness:.96});
  for(const name of ['backpack','pack-strap','scarf','shirt','zipper','pocket','pocket-flap','pocket-button','belt','buckle']){
    for(const part of body.getObjectsByProperty('name',name))part.removeFromParent();
  }
  // Give the neck room above the folded fabric, including when the master looks down.
  body.getObjectByName('head').position.y+=.12;
  const neck=body.getObjectByName('neck');
  neck.position.y+=.043;neck.scale.y+=.095;
  const torso=body.getObjectByName('jacket');
  torso.material=fleece;
  torso.scale.set(.54,.50,.35);
  const hem=body.getObjectByName('jacket-hem');
  hem.material=rib;
  hem.scale.set(.51,.065,.34);
  for(const shoulder of body.getObjectsByProperty('name','shoulder')){
    const sleeve=shoulder.getObjectByName('sleeve');
    sleeve.material=fleece;sleeve.scale.set(.22,.27,.265);
    shoulder.getObjectByName('sleeve-seam').visible=false;
    const lower=shoulder.getObjectByName('forearm');
    lower.material=fleece;lower.scale.set(.19,.21,.22);
    const cuff=shoulder.getObjectByName('cuff');
    cuff.material=rib;cuff.position.y=-.185;
  }
  // The folded rim stands away from the nape; the lower fabric settles broadly across the shoulders.
  const rings=[
    [.110,.130,.028,1.318,.060], [.173,.190,.040,1.349,.025],
    [.210,.204,.051,1.331,.032], [.222,.204,.050,1.302,.046],
    [.216,.168,.091,1.279,.067], [.190,.122,.107,1.240,.084],
    [.143,.080,.131,1.192,.064], [.090,.045,.141,1.162,.027],
    [.065,.027,.143,1.158,.012],
  ];
  const vertices=[],indices=[],sides=20;
  for(const [rx,rz,z,y,drop] of rings){
    for(let i=0;i<sides;i++){
      const angle=i*2*Math.PI/sides,back=Math.cos(angle);
      vertices.push(rx*Math.sin(angle),y-drop*(back+1)/2,z+rz*back);
    }
  }
  for(let row=0;row<rings.length-1;row++)for(let i=0;i<sides;i++){
    const a=row*sides+i,b=row*sides+(i+1)%sides;
    indices.push(a,a+sides,b,b,a+sides,b+sides);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const fold=new T.MeshStandardMaterial({color:0x3d4143,roughness:1});
  const ringIndices=sides*6;
  geometry.addGroup(0,ringIndices*2,0);
  geometry.addGroup(ringIndices*2,indices.length-ringIndices*2,1);
  const hood=new T.Mesh(geometry,[fold,rib]);
  hood.position.set(0,-.052,.012);
  hood.name='hood';hood.castShadow=hood.receiveShadow=true;body.add(hood);
  for(const side of [-1,1]){
    const cord=new T.Mesh(torso.geometry,rib);
    cord.scale.set(.014,.095,.016);cord.position.set(side*.060,1.213,-.180);
    cord.rotation.z=-side*.10;body.add(cord);
  }
}

export function buildMasterBench(island,box,center,repaired){
  const master=createCharacter({...DEFAULT_APPEARANCE,hair:2,palette:2,eyes:3});
  const npc=master.root;
  npc.name='master-x';npc.position.set(center-.95,DECK_HEIGHT,-4.16);npc.rotation.y=Math.PI+.54;
  island.add(npc);
  const head=npc.getObjectByName('head'),body=npc.getObjectByName('body');
  dressMaster(body);
  const brass=new T.MeshStandardMaterial({color:0xcda36b,metalness:.5,roughness:.35});
  fitGlasses(head,brass);
  for(const side of [-1,1]){
    const badge=new T.Mesh(new T.BoxGeometry(.025,.115,.015),brass);
    badge.position.set(-.154,1.15,-.181);badge.rotation.z=side*.65;body.add(badge);
  }
  const mark=createQuestMark();mark.position.y=2.25;mark.scale.setScalar(.48);npc.add(mark);
  const metal=0x334a51, trim=0xbfa377, light=0x83dac6;
  const part=(x,y,z,w,h,d,c,solid=false)=>box(center+x,y,z,w,h,d,c,solid);
  const house=buildMasterHouse(island,box,center);
  const bench=(x,y,z,w,h,d,c,solid=false)=>part(x,DECK_HEIGHT+y,z,w,h,d,c,solid);
  bench(.48,.89,-5.38,2.85,.16,1.05,house.worktop,true);
  for(const x of [-.80,1.76])bench(x,.41,-5.38,.18,.82,.91,metal,true);
  bench(.40,1.30,-5.65,1.15,.64,.12,metal);
  const screen=bench(.40,1.32,-5.57,.92,.45,.045,light);
  for(const [x,width] of [[.13,.23],[.44,.29],[.72,.13]])
    bench(x,1.34,-5.544,width,.035,.022,trim);
  const machine=buildFabricator(island,bench,center,DECK_HEIGHT,npc,screen);
  // A separate practice surface leaves both the bench and the portal approaches clear.
  const pads=[];
  for(let row=0;row<3;row++)for(let col=0;col<3;col++){
    const x=-5+col,z=1+row;
    part(x,.025,z,.98,.05,.98,metal);
    pads.push(part(x,.062,z,.83,.03,.83,0x518180));
  }
  pads.forEach(pad=>{pad.name='script-test-pad'});
  const captive=createCapturedPlayer(island,center,part,repaired);
  const arm=body.getObjectsByProperty('name','shoulder')[1],elbow=arm.getObjectByName('elbow');
  let remaining=0;
  return {position:npc.position,floor:house.floor,mark,cube:machine.cube,aimedAtCube:machine.aimedAtCube,
    captive,
    farewell(time,dt){
      const walk=T.MathUtils.smoothstep(time,0,1.65),z=-4.16+1.65*walk;
      const dz=z-npc.position.z;
      npc.position.z=z;npc.rotation.y=Math.PI+.54*(1-walk);
      master.animate(dt,{dx:0,dz,yaw:npc.rotation.y,grounded:true,time});
      const wave=T.MathUtils.smoothstep(time,1.35,1.9)*(1-T.MathUtils.smoothstep(time,5.3,6));
      arm.rotation.z+=wave*2.15;
      elbow.rotation.z=wave*(.65+.27*Math.sin(time*7));
    },
    hit(contains,hold){
      let hits=0;
      for(const pad of pads){
        const active=contains(pad.position);
        pad.material.color.setHex(active?0xa9e7cd:0x518180);
        if(active)hits++;
      }
      remaining=hold;return hits;
    },
    tick(dt,player,order){
      captive.tick(dt);
      machine.update(order);
      house.track(player,dt);
      if(remaining<=0)return;
      remaining-=dt;
      if(remaining<=0)for(const pad of pads)pad.material.color.setHex(0x518180);
    }
  };
}
