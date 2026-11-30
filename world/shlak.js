import * as THREE from '../vendor/three.module.js';
import { paintedPart } from './painted-part.js';

const basalt=0x554953, light=0x71616a, dark=0x403941, copper=0xb46e45, brass=0xd79b65;

// Three offset octagonal courses give each piece its own fracture planes.
const stoneOutline=[[-.36,-.5],[.33,-.5],[.5,-.30],[.5,.24],[.30,.5],[-.31,.5],[-.5,.28],[-.5,-.32]];

function stoneRim(x,y,z,w,h,d,lean,level,scale,shift){
  return stoneOutline.map(([a,b])=>[x+(a*scale+shift)*w,y+level*h+a*lean,z+b*scale*d]);
}

function stone({band,face},x,y,z,w,h,d,color,lean=0) {
  const rim=(level,scale,shift)=>stoneRim(x,y,z,w,h,d,lean,level,scale,shift);
  const base=rim(-.5,.76,-.02), belly=rim(-.22,1,0), crown=rim(.32,.93,.015), top=rim(.5,.69,0);
  band(base,belly,color);band(belly,crown,color);band(crown,top,color);
  face(top,color);face(base.reverse(),color);
}

// Each facet projects onto its broadest plane. Model-space coordinates keep
// grain continuous across the two triangles of a face, including the bevels.
function mapFacets(mesh){
  const {position,normal}=mesh.geometry.attributes;
  const uv=new Float32Array(position.count*2);
  for(let i=0;i<position.count;i++){
    const nx=Math.abs(normal.getX(i)),ny=Math.abs(normal.getY(i)),nz=Math.abs(normal.getZ(i));
    const side=nx>ny && nx>nz;
    uv[2*i]=side?position.getZ(i):position.getX(i);
    uv[2*i+1]=!side && ny>nz?position.getZ(i):position.getY(i);
  }
  mesh.geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
}

function forgeFinish(name,repeat,roughness,metalness=0){
  const map=new THREE.TextureLoader().load(new URL('../assets/shlak/'+name+'.png',import.meta.url).href);
  map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.repeat.setScalar(repeat);map.anisotropy=4;
  return new THREE.MeshStandardMaterial({map,vertexColors:true,roughness,metalness,side:THREE.DoubleSide});
}

function goggles(head,metal,leather){
  // Fit the strap to the same sloping facets as the forehead.
  paintedPart(head,'shlak-goggle-strap',leather,({band,block})=>{
    function rim(level,thickness){
      const t=(level+.22)/.54;
      return stoneRim(0,0,0,.66,.57,.56,-.035,level,1-.07*t+thickness,.015*t);
    }
    const innerLow=rim(.23,0),innerHigh=rim(.32,0);
    const outerLow=rim(.23,.047),outerHigh=rim(.32,.047);
    band(innerLow,outerLow,0x634434);
    band(outerLow,outerHigh,0x825a40);
    band(outerHigh,innerHigh,0x634434);
    for(const s of [-1,1]){
      // Fold the leather ends forward from the temples to the brass hinges.
      block(s*.266,.173,.235,.034,.045,.11,0x725039,.009);
    }
  });
  const frame=new THREE.Group();head.add(frame);
  frame.position.set(0,.225,.299);frame.rotation.x=-.50;
  paintedPart(frame,'shlak-goggle-padding',leather,({block})=>{
    for(const s of [-1,1])block(s*.142,0,-.046,.195,.138,.035,0x644536,.012);
  });
  const glass=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.24,metalness:.18,side:THREE.DoubleSide});
  paintedPart(frame,'shlak-brass-goggles',metal,({block})=>{
    block(0,-.014,0,.12,.039,.051,0xbc8846,.01);
    for(const s of [-1,1]){
      block(s*.142,0,0,.216,.158,.087,0xe1ab58,.024);
      block(s*.251,-.025,-.030,.070,.067,.077,0xa87441,.015);
      block(s*.278,-.025,.012,.023,.028,.018,0xefc982,.006);
    }
  });
  paintedPart(frame,'shlak-smoked-lenses',glass,({block,face})=>{
    for(const s of [-1,1]){
      const x=s*.142;
      block(x,0,.046,.168,.113,.020,0x354955,.01);
      face([[x-.072,-.040,.057],[x-.039,-.040,.057],[x+.028,.044,.057],[x-.005,.044,.057]],0x849da9);
      face([[x-.018,-.040,.057],[x-.006,-.040,.057],[x+.061,.044,.057],[x+.049,.044,.057]],0x657e8c);
    }
  });
}

export function createShlak(parent,x,z){
  const root=new THREE.Group(), torso=new THREE.Group(), head=new THREE.Group();
  root.name='Шлак';root.position.set(x,0,z);root.rotation.y=.33;
  parent.add(root);root.add(torso);torso.add(head);head.position.set(0,2.21,.035);
  const matte=forgeFinish('basalt',2.3,.91);
  const wood=forgeFinish('ash',2,.8);
  const leather=forgeFinish('leather',4,.78);
  const metal=forgeFinish('forged-metal',3,.42,.39);
  const ember=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  paintedPart(root,'shlak-legs',matte,p=>{
    for(const s of [-1,1]){
      stone(p,s*.32,.14,.10,.51,.31,.67,dark);
      for(let i=-1;i<=1;i++)stone(p,s*.32+i*.14,.115,.355,.154,.205,.24,basalt);
      stone(p,s*.32,.44,0,.41,.5,.48,basalt,s*.06);
      stone(p,s*.265,.79,-.012,.48,.52,.50,light,-s*.10);
    }
    stone(p,0,.96,-.015,.74,.38,.51,dark);
  });
  paintedPart(torso,'shlak-basalt',matte,p=>{
    stone(p,0,1.42,-.07,1.08,.92,.60,dark);
    for(const s of [-1,1]){
      stone(p,s*.21,1.16,.155,.45,.27,.34,basalt,s*.05);
      stone(p,s*.29,1.39,.14,.57,.27,.39,basalt,s*.09);
      stone(p,s*.32,1.68,.12,.71,.46,.56,light,s*.09);
      stone(p,s*.70,1.84,-.022,.54,.53,.59,basalt,-s*.12);
      stone(p,s*.82,1.53,.01,.34,.39,.39,dark,s*.07);
      stone(p,s*.80,1.26,.16,.39,.42,.46,basalt,-s*.08);
    }
    stone(p,0,1.57,.32,.17,.56,.14,dark);
  });
  paintedPart(head,'shlak-head',matte,p=>stone(p,0,0,0,.66,.57,.56,basalt,-.035));
  goggles(head,metal,leather);
  paintedPart(head,'shlak-smile',ember,({block})=>{
    for(const s of [-1,1])block(s*.142,.055,.276,.062,.11,.020,0xffbc42);
    block(0,-.095,.278,.16,.037,.023,0xffa92c);
    for(const s of [-1,1])block(s*.087,-.07,.277,.045,.055,.021,0xffa92c);
  });
  paintedPart(torso,'shlak-hot-joints',ember,p=>{
    stone(p,0,1.96,0,.39,.18,.37,0xe78127);
    for(const s of [-1,1]){
      stone(p,s*.59,1.83,.035,.31,.32,.44,0xff971e);
      stone(p,s*.82,1.405,.055,.295,.12,.33,0xffa329);
      stone(p,s*.32,.612,.04,.36,.14,.41,0xffae32);
      p.block(s*.31,1.70,.392,.18,.012,.012,0xffac41,.003,s*.22);
      p.block(s*.425,1.71,.387,.067,.008,.014,0xffb049,.002,-s*.21);
    }
  });
  // Hands and tool share the torso transform. Both grips lie on the same shaft.
  const tool=new THREE.Group();tool.name='shlak-sledge';torso.add(tool);
  tool.position.set(0,.93,.39);tool.rotation.z=-.085;
  paintedPart(tool,'shlak-haft',wood,({block})=>{
    block(.045,0,0,2.44,.105,.108,0xad7346);
  });
  paintedPart(tool,'shlak-leather-wraps',leather,({block})=>{
    for(const x of [-.79,.76,1.16]){
      block(x,0,0,.27,.12,.13,0x634238);
      for(const dx of [-.085,0,.085])block(x+dx,0,0,.023,.13,.14,0x885b45,.006,-.16);
    }
  });
  paintedPart(tool,'shlak-forged-steel',metal,p=>{
    p.block(-1.22,0,0,.33,.49,.33,0x505864,.06);
    for(const s of [-1,1])p.block(-1.22,s*.235,0,.39,.14,.38,0x939ba3,.045);
    p.block(-1.00,0,0,.11,.16,.15,copper);
    // Stamped anvil on the broad cheek.
    p.block(-1.22,.018,.171,.12,.025,.012,dark);
    p.block(-1.22,-.008,.171,.047,.038,.012,dark);
    p.block(-1.22,-.033,.171,.09,.015,.014,dark);
  });
  paintedPart(tool,'shlak-grip',matte,p=>{
    for(const s of [-1,1]){
      stone(p,s*.76,.076,-.025,.30,.25,.31,basalt);
      for(let i=-1;i<=1;i++)stone(p,s*.76+i*.084,-.013,.071,.088,.176,.135,light);
      stone(p,s*.615,.052,.026,.124,.135,.168,basalt,s*.025);
    }
  });
  paintedPart(torso,'shlak-cuffs',metal,p=>{
    for(const s of [-1,1]){
      stone(p,s*.78,1.125,.225,.415,.18,.43,copper);
      for(let i=-1;i<=1;i++)p.block(s*.78+i*.095,1.12,.433,.034,.034,.022,brass,.007);
    }
  });
  const sign=paintedPart(root,'shlak-quest-mark',ember,({block})=>{
    block(0,2.80,.02,.08,.19,.07,0xffc545);
    block(0,2.64,.02,.074,.07,.07,0xffc545);
  });
  root.traverse(part=>{if(part.isMesh && part.material.map)mapFacets(part)});
  return {root,update(time,reduced,showMark){
    const phase=reduced?0:Math.sin(time*1.55);
    torso.position.y=.012*phase;
    head.rotation.z=-.045+phase*.023;
    sign.visible=showMark;sign.position.y=phase*.032;
  }};
}
