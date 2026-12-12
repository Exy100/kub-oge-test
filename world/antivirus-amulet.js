// Physical relief for the silhouette, copper traces, enamel jaws and split-ring mount.
// Pendant coordinates face +Z. Inventory art is rendered from the same geometry.
import * as T from '../vendor/three.module.js';

function grain(brushed){
  const width=128, data=new Uint8Array(width*width*4);
  let seed=715;
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let y=0;y<width;y++){
    const stroke=noise();
    for(let x=0;x<width;x++){
      const tone=brushed?201+29*stroke+18*noise():216+32*noise();
      data.set([tone,tone,tone,255],(y*width+x)*4);
    }
  }
  const texture=new T.DataTexture(data,width,width);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=true;texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true;
  return texture;
}

export function makeAntivirusAmulet(){
  const root=new T.Group();
  root.name='antivirus-amulet';
  const satin=grain(true),fine=grain(false);
  const finish=(color,roughness,metalness,map)=>new T.MeshStandardMaterial({color,roughness,metalness,map});

  const pcb=finish(0x477b3e,.72,.08,fine),edge=finish(0x383b2a,.84,.05,fine);
  const copper=finish(0xd58539,.38,.46,satin),brass=finish(0xf8be58,.32,.48,satin);
  const enamel=finish(0xff901f,.33,.16,null),leather=finish(0x754526,.82,0,fine);
  enamel.emissive.setHex(0x5c2604);enamel.emissiveIntensity=.28;
  copper.bumpMap=satin;copper.bumpScale=.0013;
  brass.bumpMap=satin;brass.bumpScale=.0011;
  pcb.bumpMap=fine;pcb.bumpScale=.0012;
  // Batch static pieces by finish so wearing the detailed pendant costs six draw calls.
  const batches=new Map();
  function part(material,geometry,x=0,y=0,z=0,rotation=0){
    geometry.rotateZ(rotation).translate(x,y,z);
    const triangles=geometry.index?geometry.toNonIndexed():geometry;
    if(!batches.has(material))batches.set(material,[]);
    batches.get(material).push(triangles);
  }
  function relief(material,points,z,depth,bevel){
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
    part(material,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,steps:1}),0,0,z);
  }
  function plate(material,size,z,depth){
    const tip=.07;
    relief(material,[[tip,size-tip],[size-tip,tip],[size-tip,-tip],[tip,-size+tip],[-tip,-size+tip],[-size+tip,-tip],[-size+tip,tip],[-tip,size-tip]],z,depth,.016);
  }
  function disc(material,x,y,z,r){
    const geom=new T.CylinderGeometry(r,r,.018,16);
    part(material,geom.rotateX(Math.PI/2),x,y,z);
  }
  function trace(x1,y1,x2,y2){
    part(copper,new T.BoxGeometry(Math.hypot(x2-x1,y2-y1)+.012,.026,.016),(x1+x2)/2,(y1+y2)/2,.118,Math.atan2(y2-y1,x2-x1));
  }
  plate(edge,1,-.075,.095);plate(pcb,.99,.022,.044);plate(pcb,.925,.072,.022);
  for(const side of [-1,1]){
    for(const end of [-1,1])for(const t of [.36,.62]){
      part(brass,new T.BoxGeometry(.19,.16,.103),side*t,end*(1.035-t),.005,side*end*-Math.PI/4);
    }
    for(const [lead,start,knee,foot] of [[.38,.29,.66,-.07],[.26,.22,.47,-.22]]){
      const turn=lead-(knee-start);
      trace(side*.08,lead,side*start,lead);
      trace(side*start,lead,side*knee,turn);
      trace(side*knee,turn,side*knee,foot);
      disc(copper,side*knee,foot,.129,.048);disc(edge,side*knee,foot,.141,.023);
    }
    part(brass,new T.BoxGeometry(.056,.16,.034),side*.073,.19,.142);
    const jaw=[[.04,.17],[.16,.17],[.33,-.02],[.33,-.24],[.15,-.46],[.12,-.42],[.22,-.18],[.21,-.06],[.08,.04],[.04,.04]];
    relief(copper,jaw.map(([x,y])=>[x*side,y-.009]),.111,.035,.016);
    relief(enamel,jaw.map(([x,y])=>[x*side,y]),.123,.056,.013);
    disc(copper,side*.12,.108,.196,.044);disc(brass,side*.12,.108,.212,.031);
  }
  relief(enamel,[[-.13,.46],[.13,.46],[.13,.22],[-.13,.22]],.121,.06,.016);
  relief(enamel,[[-.092,.416],[.092,.416],[.092,.258],[-.092,.258]],.197,.012,.009);
  disc(brass,0,-.77,.115,.043);
  const loop=new T.TorusGeometry(.118,.039,8,24);
  part(brass,loop.scale(.85,1,1.65),0,.969,.038);
  const cord=new T.CatmullRomCurve3([[-.56,1.52,-.59],[-.31,1.23,-.07],[0,1.03,.034],[.31,1.23,-.07],[.56,1.52,-.59]].map(p=>new T.Vector3(...p)));
  part(leather,new T.TubeGeometry(cord,24,.03,8,false));
  for(const [material,parts] of batches){
    const merged=new T.BufferGeometry();
    for(const key of ['position','normal','uv']){
      const arrays=parts.map(p=>p.attributes[key].array);
      const buffer=new Float32Array(arrays.reduce((n,a)=>n+a.length,0));
      let offset=0;for(const a of arrays){buffer.set(a,offset);offset+=a.length}
      merged.setAttribute(key,new T.BufferAttribute(buffer,key==='uv'?2:3));
    }
    root.add(new T.Mesh(merged,material));
  }
  root.userData.flash=value=>enamel.emissiveIntensity=.28+value*5;
  return root;
}
