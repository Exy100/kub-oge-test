import * as T from '../vendor/three.module.js';
import {CLAW,RECOVERY} from '../skills/antivirus-claw.js';

// One small orbit per affected enemy, allocated only on the first hit.
export function showStun(anchor,age,reduced,height=.24){
  let stars=anchor.stunStars;
  if(age==null || age<CLAW.flight || age>=RECOVERY){
    if(stars)stars.visible=false;
    return;
  }
  if(!stars){
    const shape=new T.Shape();
    for(let i=0;i<8;i++){
      const radius=i%2?.038:.113,angle=Math.PI*i/4;
      const x=Math.cos(angle)*radius,y=Math.sin(angle)*radius;
      if(!i)shape.moveTo(x,y);else shape.lineTo(x,y);
    }
    const geo=new T.ExtrudeGeometry(shape,{depth:.027,bevelThickness:.016,bevelSize:.008,bevelSegments:1});
    stars=new T.Group();stars.name='claw-stun';
    const material=new T.MeshBasicMaterial({color:0xffc644,toneMapped:false});
    for(let i=0;i<3;i++)stars.add(new T.Mesh(geo,material));
    anchor.add(stars);anchor.stunStars=stars;
  }
  stars.visible=true;
  stars.position.y=height;
  stars.scale.setScalar(reduced?1:T.MathUtils.smoothstep(RECOVERY-age,0,.18));
  stars.children.forEach((star,i)=>{
    const a=i*2*Math.PI/3+(reduced?.31:age*4.6);
    star.position.set(.44*Math.cos(a),.08*Math.sin(a),.29*Math.sin(a));
    star.rotation.set(-.35,0,reduced?0:a);
  });
}
