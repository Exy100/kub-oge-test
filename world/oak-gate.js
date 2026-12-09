import * as T from '../vendor/three.module.js';

// A cut stone has flat faces, chamfered corners and a shallow bevel along its rim.
function stoneGeometry(w,h,d,cut){
  const x=w/2-.025,y=h/2-.025;
  const outline=new T.Shape();
  outline.moveTo(-x+cut,-y);outline.lineTo(x-cut,-y);outline.lineTo(x,-y+cut);
  outline.lineTo(x,y-cut);outline.lineTo(x-cut,y);outline.lineTo(-x+cut,y);
  outline.lineTo(-x,y-cut);outline.lineTo(-x,-y+cut);outline.closePath();
  const mesh=new T.ExtrudeGeometry(outline,{depth:d-.05,bevelSize:.025,bevelThickness:.025,bevelSegments:1,steps:1});
  // The box builder keeps world dimensions in mesh.scale for player collisions.
  return mesh.translate(0,0,-(d-.05)/2).scale(1/w,1/h,1/d);
}

export function buildOakGate(island,box,x,z){
  const loader=new T.TextureLoader();
  function surface(file,colorSpace){
    const map=loader.load(new URL('../assets/oak-gate/'+file,import.meta.url).href);
    map.colorSpace=colorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
    return map;
  }
  const limestone=surface('limestone.webp',T.SRGBColorSpace);
  const relief=surface('limestone-relief.webp',T.NoColorSpace);
  const stones=[0xa4a187,0xb1ae93,0xacaa90,0xb9b598].map(color=>
    new T.MeshStandardMaterial({color,map:limestone,bumpMap:relief,bumpScale:.012,roughness:.91,flatShading:true}));
  function block(dx,y,w,h,d,cut,material){
    const mesh=box(x+dx,y,z,w,h,d,material,true);
    mesh.geometry=stoneGeometry(w,h,d,cut);mesh.name='oak-gate-masonry';
    // Consistent mineral grain size; cut each block from a different part of the slab.
    const uv=mesh.geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.42+dx*.28+y*.63,uv.getY(i)*.42+y*.37);
  }
  for(const side of [-1,1]){
    const dx=side*1.23;
    block(dx,.16,.82,.32,.88,.05,stones[0]);
    let base=.32;
    for(const [i,h] of [.78,1.00,.58].entries()){
      block(dx,base+h/2,.68,h-.012,.73,.058,stones[1+(i+(side>0?1:0))%3]);base+=h;
    }
    block(dx,2.83,.80,.31,.81,.07,stones[0]);
  }
  block(0,3.28,3.30,.62,.84,.13,stones[2]);
  const copper=new T.MeshStandardMaterial({color:0xebbe99,map:surface('brushed-copper.webp',T.SRGBColorSpace),metalness:.43,roughness:.39});
  const points=[[-1.35,3.15],[-.16,3.15],[-.01,3.30],[1.24,3.30]];
  for(let i=1;i<points.length;i++){
    const [ax,ay]=points[i-1],[bx,by]=points[i];
    const strip=box(x+(ax+bx)/2,(ay+by)/2,z+.435,Math.hypot(bx-ax,by-ay)+.017,.062,.035,copper);
    strip.rotation.z=Math.atan2(by-ay,bx-ax);
  }
  const contact=new T.Group();
  contact.position.set(x+1.26,3.30,z+.466);
  island.add(contact);
  function layer(geometry,material,depth){
    const mesh=new T.Mesh(geometry,material);
    mesh.position.z=depth;
    contact.add(mesh);
    return mesh;
  }
  const bezel=new T.MeshStandardMaterial({color:0x493d31,metalness:.55,roughness:.47});
  layer(new T.CircleGeometry(.147,72),bezel,0);
  layer(new T.TorusGeometry(.128,.015,8,72),copper,.009);
  // The three retaining clips leave a narrow, dark groove around the amber glass.
  for(let i=0;i<3;i++){
    const clip=layer(new T.RingGeometry(.101,.117,24,1,i*2*Math.PI/3+.1,1.82),copper,.012);
    clip.name='oak-gate-retainer';
  }
  // The lens UV runs from its dark rim at v=0 to the lamp at v=1.
  const lensCanvas=document.createElement('canvas');
  lensCanvas.width=4;lensCanvas.height=128;
  const lensCtx=lensCanvas.getContext('2d');
  const amber=lensCtx.createLinearGradient(0,0,0,128);
  for(const [stop,color] of [[0,'#fff5bc'],[.33,'#ffe19b'],[.39,'#c88946'],[.42,'#ffdb85'],
    [.63,'#ffbb61'],[.69,'#ad6937'],[.72,'#ffd58e'],[1,'#986135']]){
    amber.addColorStop(stop,color);
  }
  lensCtx.fillStyle=amber;lensCtx.fillRect(0,0,4,128);
  const optics=new T.CanvasTexture(lensCanvas);
  optics.colorSpace=T.SRGBColorSpace;
  const glass=new T.MeshStandardMaterial({color:0x74522b,map:optics,emissiveMap:optics,roughness:.24,metalness:.12});
  const lens=layer(new T.SphereGeometry(.094,72,18,0,Math.PI*2,0,Math.PI/2),glass,.014);
  lens.rotation.x=Math.PI/2;
  lens.scale.y=.35;
  lens.name='oak-gate-contact';
  const emitter=new T.MeshBasicMaterial({color:0xffe29b});
  const core=layer(new T.CircleGeometry(.034,48),emitter,.047);
  const haloCanvas=document.createElement('canvas');
  haloCanvas.width=haloCanvas.height=64;
  const ctx=haloCanvas.getContext('2d');
  const glow=ctx.createRadialGradient(32,32,0,32,32,32);
  glow.addColorStop(0,'rgba(255,192,81,.68)');
  glow.addColorStop(.4,'rgba(255,169,57,.28)');
  glow.addColorStop(1,'rgba(255,150,42,0)');
  ctx.fillStyle=glow;ctx.fillRect(0,0,64,64);
  const haloMap=new T.CanvasTexture(haloCanvas);
  haloMap.colorSpace=T.SRGBColorSpace;
  const haloMaterial=new T.MeshBasicMaterial({map:haloMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const halo=layer(new T.PlaneGeometry(.53,.53),haloMaterial,.05);
  core.visible=halo.visible=false;
  return {x,z,setRepaired(repaired){
    if(core.visible===repaired)return;
    core.visible=halo.visible=repaired;
    glass.color.setHex(repaired?0xf5c386:0x74522b);
    glass.emissive.setHex(repaired?0xffa126:0);
  },animate(seconds,reducedMotion){
    if(!core.visible)return;
    const pulse=reducedMotion ? .5 : .5-.5*Math.cos(seconds*2*Math.PI/3.2);
    glass.emissiveIntensity=.28+.50*pulse;
    haloMaterial.opacity=.24+.48*pulse;
  }};
}
