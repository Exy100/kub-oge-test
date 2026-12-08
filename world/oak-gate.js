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
  const granite=document.createElement('canvas');granite.width=granite.height=96;
  const ctx=granite.getContext('2d');ctx.fillStyle='#f4f2e9';ctx.fillRect(0,0,96,96);
  for(let i=0;i<190;i++){
    ctx.fillStyle=i%3?'#d8d5c4':'#fffcf0';
    ctx.fillRect((i*67+i*i*11)%96,(i*41+Math.floor(i/3)*17)%96,1+i%3,1);
  }
  const texture=new T.CanvasTexture(granite);
  texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;
  const stones=[0x9b9b79,0xa6a584,0xa4a280,0xafac8a].map(color=>
    new T.MeshStandardMaterial({color,map:texture,roughness:.96,flatShading:true}));
  function block(dx,y,w,h,d,cut,material){
    const mesh=box(x+dx,y,z,w,h,d,material,true);
    mesh.geometry=stoneGeometry(w,h,d,cut);mesh.name='oak-gate-masonry';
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
  const copper=new T.MeshStandardMaterial({color:0xc78754,metalness:.48,roughness:.43});
  const points=[[-1.35,3.15],[-.16,3.15],[-.01,3.30],[1.24,3.30]];
  for(let i=1;i<points.length;i++){
    const [ax,ay]=points[i-1],[bx,by]=points[i];
    const strip=box(x+(ax+bx)/2,(ay+by)/2,z+.435,Math.hypot(bx-ax,by-ay)+.017,.062,.035,copper);
    strip.rotation.z=Math.atan2(by-ay,bx-ax);
  }
  const ring=new T.Mesh(new T.TorusGeometry(.096,.034,8,24),copper);
  ring.position.set(x+1.26,3.30,z+.462);island.add(ring);
  const lens=new T.Mesh(new T.CircleGeometry(.068,24),new T.MeshStandardMaterial({color:0x514435,roughness:.48}));
  lens.name='oak-gate-contact';lens.position.copy(ring.position);island.add(lens);
  return {x,z,setRepaired(repaired){
    lens.material.color.setHex(repaired?0xffcc79:0x514435);
    lens.material.emissive.setHex(repaired?0xb46a25:0);
  }};
}
