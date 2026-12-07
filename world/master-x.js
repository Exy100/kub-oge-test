import * as T from '../vendor/three.module.js';
import {createCharacter} from '../character.js?v=20';
import {DEFAULT_APPEARANCE} from '../appearance.js?v=12';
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

export function buildMasterBench(island,box,center){
  const master=createCharacter({...DEFAULT_APPEARANCE,hair:2,palette:2,eyes:3});
  const npc=master.root;
  npc.name='master-x';npc.position.set(center-1.15,0,-1.8);npc.rotation.y=Math.PI-.22;
  island.add(npc);
  const coat=new T.MeshStandardMaterial({color:0x304957,roughness:.87});
  for(const node of npc.getObjectsByProperty('name','jacket'))node.material=coat;
  const head=npc.getObjectByName('head'),body=npc.getObjectByName('body');
  const brass=new T.MeshStandardMaterial({color:0xcda36b,metalness:.5,roughness:.35});
  fitGlasses(head,brass);
  for(const side of [-1,1]){
    const badge=new T.Mesh(new T.BoxGeometry(.025,.115,.015),brass);
    badge.position.set(-.154,1.15,-.227);badge.rotation.z=side*.65;body.add(badge);
  }
  const mark=createQuestMark();mark.position.y=2.25;mark.scale.setScalar(.48);npc.add(mark);
  const metal=0x334a51, trim=0xbfa377, light=0x83dac6;
  const part=(x,y,z,w,h,d,c,solid=false)=>box(center+x,y,z,w,h,d,c,solid);
  part(.4,.05,-2.3,5.9,.1,3.8,metal);
  part(1,.88,-2.1,2.65,.16,1.15,metal,true);
  for(const x of [-.1,2.1])part(x,.43,-2.1,.19,.86,.9,trim,true);
  part(1,1.42,-2.58,2.6,.91,.14,metal,true);
  for(let row=0;row<3;row++)for(let col=0;col<3;col++)
    part(.55+col*.45,1.16+row*.25,-2.49,.38,.20,.04,light);
  for(const x of [-3.9,4.4]){
    part(x,1.55,-3.6,.36,3.1,.46,metal,true);part(x,2.58,-3.34,.20,.8,.04,light);
  }
  part(.25,3.23,-3.6,8.7,.26,.7,metal);
  part(.25,3.08,-3.32,8,.05,.08,trim);
  // A tiled instrument wall frames the bench and keeps the test area open on the left.
  for(let i=0;i<3;i++)part(-2.4+i*2.65,1.6,-3.72,2.58,2.85,.12,0x4d6866,true);
  for(const z of [-3.78,-3.38])part(.25,3.32,z,8.75,.16,.16,trim);
  for(const tilt of [-.70,.70]){
    const slash=part(-2.7,2.12,-3.62,.10,1.15,.05,light);slash.rotation.z=tilt;
  }
  // A shielded equipment rack and its three removable modules.
  part(3.15,.79,-2.34,.95,1.55,.86,metal,true);
  for(let i=0;i<3;i++){
    const y=.34+i*.46;
    part(3.15,y,-1.89,.83,.36,.06,0x718986);
    part(2.89,y,-1.84,.11,.07,.03,light);
    part(3.31,y,-1.84,.23,.05,.03,trim);
  }
  part(1.7,1.01,-1.85,.56,.08,.4,0x77664f);
  const sample=new T.Mesh(new T.OctahedronGeometry(.16),new T.MeshStandardMaterial({
    color:0xa590d7,metalness:.28,roughness:.3,emissive:0x3a2553}));
  sample.position.set(center+1.7,1.18,-1.85);sample.rotation.z=.17;island.add(sample);
  for(let i=0;i<3;i++)part(.05+i*.17,1.0,-1.8,.11,.045,.20,i===1?trim:light);
  for(let i=0;i<4;i++)part(0,.023,3.4-i*.85,1.4,.046,.55,0x778a81);
  // A separate practice surface leaves both the bench and the portal approaches clear.
  const pads=[];
  for(let row=0;row<3;row++)for(let col=0;col<3;col++){
    const x=-5+col,z=1+row;
    part(x,.025,z,.98,.05,.98,metal);
    pads.push(part(x,.062,z,.83,.03,.83,0x518180));
  }
  pads.forEach(pad=>{pad.name='script-test-pad'});
  let remaining=0;
  return {position:npc.position,mark,
    hit(contains,hold){
      let hits=0;
      for(const pad of pads){
        const active=contains(pad.position);
        pad.material.color.setHex(active?0xa9e7cd:0x518180);
        if(active)hits++;
      }
      remaining=hold;return hits;
    },
    tick(dt){
      if(remaining<=0)return;
      remaining-=dt;
      if(remaining<=0)for(const pad of pads)pad.material.color.setHex(0x518180);
    }
  };
}
