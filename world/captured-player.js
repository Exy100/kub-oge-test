import * as T from '../vendor/three.module.js';
import {createBugBody} from './workshop-bugs.js?v=6';

// Woven acoustic cloth repeats across the cabinet. All surfaces share one small tile.
function grilleCloth(){
  const size=16, pixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const stitch=((x>>2)+(y>>2))%2 ? x%4 : y%4;
    const shade=[36,57,67,46][stitch];
    pixels.set([shade,shade+9,shade+13,255],4*(y*size+x));
  }
  const map=new T.DataTexture(pixels,size,size);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.set(11,14);map.magFilter=T.LinearFilter;
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
  return new T.MeshStandardMaterial({map,roughness:.92});
}

function speakerModel(){
  const root=new T.Group();
  root.name='restored-music-player';
  const graphite=new T.MeshStandardMaterial({color:0x26343e,roughness:.52});
  const copper=new T.MeshStandardMaterial({color:0xb87c48,metalness:.48,roughness:.4});
  const cone=new T.MeshStandardMaterial({color:0x253038,metalness:.27,roughness:.48});
  function mesh(shape,material,x,y,z){
    const object=new T.Mesh(shape,material);object.position.set(x,y,z);
    object.castShadow=true;root.add(object);
    return object;
  }
  function bar(w,h,d,x,y,z,material){
    return mesh(new T.BoxGeometry(w,h,d),material,x,y,z);
  }
  bar(1.02,1.54,.60,0,.88,0,grilleCloth());
  for(const y of [.13,1.65])bar(1.07,.10,.64,0,y,0,graphite);
  for(const x of [-.34,.34]){
    bar(.18,.12,.44,x,.06,0,graphite);
    bar(.065,.18,.105,x,1.75,0,copper);
  }
  bar(.74,.075,.13,0,1.84,0,graphite);
  const rings=[];
  for(const [y,r] of [[.64,.38],[1.32,.20]]){
    const surround=mesh(new T.CylinderGeometry(r*1.11,r*1.16,.07,40),graphite,0,y,.325);
    surround.rotation.x=Math.PI/2;
    const diaphragm=mesh(new T.LatheGeometry([[1,.035],[.96,.055],[.85,.072],[.75,.048],[.46,.008],[.30,.035],[.01,.008]]
      .map(([radius,depth])=>new T.Vector2(radius*r,depth)),40),cone,0,y,.36);
    diaphragm.rotation.x=Math.PI/2;
    const dome=mesh(new T.SphereGeometry(.31*r,20,12),graphite,0,y,.40);
    dome.scale.z=.55;
    const rim=new T.TorusGeometry(r,.021,8,64);
    const colour=new T.Color(),pos=rim.attributes.position,colors=[];
    for(let i=0;i<pos.count;i++){
      colour.setHSL((Math.atan2(pos.getY(i),pos.getX(i))/(2*Math.PI)+1)%1,.83,.56);
      colors.push(colour.r,colour.g,colour.b);
    }
    rim.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const ring=mesh(rim,new T.MeshBasicMaterial({vertexColors:true}),0,y,.435);
    ring.name='speaker-light-ring';rings.push(ring);
  }
  return {root,rings};
}

export function createCapturedPlayer(parent,center,part,repaired){
  const home=new T.Vector3(center-4,.078,2);
  const bug=new T.Group();bug.name='captive-orange-bug';
  bug.position.copy(home);bug.rotation.y=.55;parent.add(bug);
  const body=createBugBody(bug,0,new T.MeshStandardMaterial({vertexColors:true,roughness:.78}));
  const {root:speaker,rings}=speakerModel();
  speaker.position.copy(home);speaker.rotation.y=.60;parent.add(speaker);
  // The field sits just inside the nine tiles. The captive only shifts its feet in place.
  const amber=new T.MeshBasicMaterial({color:0xffb94f});
  const field=new T.Group();field.name='capture-perimeter';parent.add(field);
  for(const side of [-1,1]){
    for(const end of [-1,1]){
      part(-4+side*1.44,.27,2+end*1.44,.10,.49,.10,0x34454b);
      part(-4+side*1.44,.52,2+end*1.44,.115,.035,.115,0xc99460);
    }
    for(const y of [.19,.43]){
      field.add(part(-4,y,2+side*1.44,2.88,.018,.018,amber));
      field.add(part(-4+side*1.44,y,2,.018,.018,2.88,amber));
    }
  }
  let elapsed=0,transition=0,disabled=false;
  const duration=1.15, reduced=matchMedia('(prefers-reduced-motion: reduce)');
  bug.visible=field.visible=!repaired;speaker.visible=!!repaired;
  function reveal(){
    bug.visible=field.visible=false;speaker.visible=true;speaker.scale.setScalar(1);
    transition=0;
  }
  return {
    home,
    disable(){disabled=true;body.pose(1,0,true)},
    repair(){
      if(reduced.matches){reveal();return}
      transition=duration;
    },
    tick(dt){
      elapsed+=dt;
      if(transition>0){
        transition=Math.max(0,transition-dt);
        if(!transition || reduced.matches){reveal();return}
        const phase=1-transition/duration;
        bug.visible=phase<.5;
        bug.scale.setScalar(Math.max(.001,1-2*phase));
        if(phase>=.5){
          field.visible=false;speaker.visible=true;
          speaker.scale.setScalar(T.MathUtils.smoothstep(phase,.5,1));
        }
      }else if(bug.visible && !disabled && !reduced.matches){
        body.pose(.18+.12*Math.sin(elapsed*2),0,false);
      }
      if(speaker.visible && !reduced.matches){
        rings[0].rotation.z=elapsed*.72;rings[1].rotation.z=-elapsed*.48;
      }
    },
  };
}
