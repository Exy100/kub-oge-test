import * as T from '../vendor/three.module.js';
import {buildGpuHardware,gpuImpeller} from './gpu-hardware.js';
import {envelope} from './miner-load.js';
import {paintedPart} from './painted-part.js';

// Heights include the motherboard plinth. The PCI bracket on the left doubles as access to the lid.
const foot=.66, height=2.42, collapsed=.50;
export const cardRoof=broken=>foot+(broken?collapsed:height);
export function buildMinerCard(island,solid,x,z){
  const graphite=0x373243,alloy=0xb5aeb4,edge=0xe2c9b5;
  const finish=new T.MeshStandardMaterial({vertexColors:true,metalness:.26,roughness:.39});
  const collider=solid(0,foot+height/2,0,7.3,height,2.45,graphite);
  collider.name='gpu-shroud';collider.visible=false;
  const trim=new T.Group();trim.position.set(x,foot,z);island.add(trim);
  buildGpuHardware(trim);
  paintedPart(trim,'gpu-intake-bezels',finish,({face})=>{
    for(const cx of [-1.67,1.67]){
      const ring=(radius,z)=>Array.from({length:40},(_,i)=>{
        const a=i*Math.PI/20;return [cx+radius*Math.cos(a),1.265+radius*Math.sin(a),z];
      });
      const rings=[ring(1.088,1.192),ring(1.062,1.241),ring(1.028,1.245),ring(1.002,1.185)];
      for(let k=1;k<rings.length;k++)for(let j=0;j<40;j++){
        const n=(j+1)%40;face([rings[k-1][j],rings[k-1][n],rings[k][n],rings[k][j]],k===2?0xd3b59b:k===1?0x666779:0x484455);
      }
    }
  });
  // Segmented warning arcs are inset into the intake lips and face the player on the ground.
  const lamps=new T.MeshBasicMaterial({vertexColors:true});
  const warning=paintedPart(trim,'gpu-thermal-arcs',lamps,({face})=>{
    for(const cx of [-1.67,1.67])for(let j=0;j<8;j++){
      const a=.46+j*.235,b=a+.185;
      const point=(r,t)=>[cx+r*Math.cos(t),1.265+r*Math.sin(t),1.252];
      face([point(1.069,a),point(1.069,b),point(1.02,b),point(1.02,a)],0xffccac);
    }
  });
  const blades=gpuImpeller();
  const bladeFinish=new T.MeshStandardMaterial({vertexColors:true,metalness:.25,roughness:.32,side:T.DoubleSide});
  const rotors=[-1.67,1.67].map(cx=>{
    const rotor=new T.Group();island.add(rotor);
    const vanes=new T.Mesh(blades,bladeFinish);vanes.name='gpu-impeller';rotor.add(vanes);
    paintedPart(rotor,'gpu-motor-cap',finish,({face})=>{
      const hub=(r,d)=>Array.from({length:16},(_,j)=>[r*Math.cos(j*Math.PI/8),r*Math.sin(j*Math.PI/8),d]);
      const rear=hub(.27,.12),front=hub(.22,.21);
      rear.forEach((v,i)=>{const j=(i+1)%rear.length;face([v,rear[j],front[j],front[i]],edge)});
      face(front,0x495463);
      for(let j=0;j<3;j++){
        const a=j*2*Math.PI/3,point=(r,t)=>[r*Math.cos(a+t),r*Math.sin(a+t),.212];
        face([point(.16,0),point(.16,.65),point(.09,1.3)],0xd8c5ac);
      }
    });
    return {rotor,cx};
  });
  // Each rise is within the existing jump height, including the final step onto the card.
  const ledges=[[-4.55,0,1.46,.72,2.05],[-3.97,-.21,.94,1.50,1.30]];
  const treads=ledges.map(([dx,dz,w,h,d])=>{
    const step=solid(dx,foot+h/2,dz,w,h,d,alloy);step.visible=false;return step;
  });
  paintedPart(trim,'gpu-expansion-bracket',finish,({block})=>{
    for(const [dx,dz,w,h,d] of ledges){
      block(dx,h-.055,dz,w,.11,d,0xa3abb0);
      block(dx,h-.136,dz,.98*w,.055,d*.92,0x52606b);
      for(const side of [-1,1]){
        block(dx+side*(w/2-.09),h/2-.065,dz,.105,h-.13,d*.87,0x74808a);
        block(dx+side*(w/2-.09),.06,dz,.24,.12,d*.94,0xa3abb0);
      }
      for(let k=0;k<5;k++)block(dx,h+.004,dz+(k-2)*d*.14,w*.73,.009,.05,0x485360,.002);
    }
  });
  let lastTime=null,angle=0,speed=1;
  return (time,broken,reduced,phase,working,temperature)=>{
    const dt=lastTime===null?0:Math.max(0,time-lastTime);lastTime=time;
    const heat=T.MathUtils.clamp((temperature-49)/71,0,1);
    const surge=working?envelope(phase,.59,.73,1):0;
    const targetSpeed=working?2.7+heat*3.1+surge*5.1:1;
    speed=T.MathUtils.damp(speed,targetSpeed,6,dt);
    if(!reduced && !broken)angle=(angle+dt*speed)%(Math.PI*2*100);
    warning.visible=!broken;
    const glow=reduced?0:surge;
    lamps.color.setRGB(.09+.20*heat+glow*.71,.10-.07*heat+glow*.20,.12-.10*heat+glow*.014);
    collider.scale.y=broken?collapsed:height;collider.position.y=foot+collider.scale.y/2;
    trim.scale.y=collider.scale.y/height;
    treads.forEach((step,i)=>{
      step.scale.y=ledges[i][3]*trim.scale.y;step.position.y=foot+step.scale.y/2;
    });
    rotors.forEach(({rotor,cx},i)=>{
      rotor.position.set(x+cx,broken?foot+.36:foot+1.265,z+(broken?1.9:1.08));
      rotor.rotation.set(broken?-1:0,0,reduced || broken?i*.36:angle*(i?1.13:-1));
    });
    return broken?0:speed;
  };
}
