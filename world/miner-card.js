import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js';

// Heights include the motherboard plinth. The PCI bracket on the left doubles as access to the lid.
const foot=.66, height=2.42, collapsed=.50;
export const cardRoof=broken=>foot+(broken?collapsed:height);
export function buildMinerCard(island,solid,x,z){
  const graphite=0x373243,alloy=0xb5aeb4,edge=0xe2c9b5,base=0x293f3c;
  const finish=new T.MeshStandardMaterial({vertexColors:true,metalness:.26,roughness:.39});
  const collider=solid(0,foot+height/2,0,7.3,height,2.45,graphite);
  collider.name='gpu-shroud';
  const trim=new T.Group();trim.position.set(x,foot,z);island.add(trim);
  paintedPart(trim,'gpu-machined-cover',finish,({block,face})=>{
    block(0,.12,1.25,7.13,.20,.18,base);
    for(let j=0;j<18;j++)block(-2.9+j*.27,.11,1.355,.17,.11,.025,0xb88e49,.01);
    for(const side of [-1,1]){
      block(side*3.56,1.26,0,.21,2.28,2.56,alloy);
      block(side*3.43,2.31,.01,.36,.18,2.42,edge);
      for(let j=0;j<5;j++)block(side*3.672,1.15,-.78+.36*j,.021,1.06,.17,graphite,.008);
    }
    for(const cx of [-1.67,1.67]){
      // The inner octagon leaves the impeller clear; chamfer highlights break at each facet.
      const sections=[[1.48,1.15,1.229],[1.37,1.09,1.29],[1.10,1.04,1.31],[1.02,.96,1.34]];
      const rings=sections.map(([rx,ry,d])=>Array.from({length:8},(_,j)=>{
        const a=(j+.5)*Math.PI/4;return [cx+rx*Math.cos(a),1.29+ry*Math.sin(a),d];
      }));
      for(let i=1;i<rings.length;i++)for(let j=0;j<8;j++){
        const k=(j+1)%8;face([rings[i-1][j],rings[i-1][k],rings[i][k],rings[i][j]],i===2?0x53535f:i===1?alloy:edge);
      }
    }
    // Thin inlaid magenta stripes turn the front corners of the cooling shroud.
    for(const side of [-1,1])for(const [y,sign] of [[.34,1],[2.09,-1]]){
      const ribbon=[[-.02,0],[.27,0],[.50,.21],[.72,.21],[.72,.28],[.46,.28],[.23,.07],[-.02,.07]];
      for(let i=0;i<3;i++){
        const quad=[ribbon[i],ribbon[i+1],ribbon[6-i],ribbon[7-i]].map(([u,v])=>[side*(3.55-u),y+sign*v,1.357]);
        face(side*sign<0?quad:quad.reverse(),0xfa479e);
      }
    }
    for(const sx of [-3.27,3.27])for(const y of [.44,2.10]){
      block(sx,y,1.26,.19,.19,.09,alloy);
      block(sx,y,1.312,.092,.025,.025,graphite,.005,.6);
    }
    for(const sx of [-2.88,2.82])for(let j=0;j<4;j++)block(sx+.12*j,2.427,-.23,.055,.013,1.1,0x151a26,.003);
    block(.02,2.426,.72,.8,.012,.19,0x484553);
  });
  const rotors=[-1.67,1.67].map(cx=>{
    const rotor=new T.Group();island.add(rotor);
    paintedPart(rotor,'gpu-impeller',finish,({face})=>{
      const count=7;
      for(let j=0;j<count;j++){
        const angle=j*Math.PI*2/count;
        const point=(r,a,d)=>[r*Math.cos(angle+a),r*Math.sin(angle+a),d];
        const stations=[[.21,-.11,.31,.065],[.48,-.03,.48,.111],[.74,.13,.56,.09],[.94,.35,.49,.008]];
        for(let i=1;i<stations.length;i++){
          const [r,a,w,d]=stations[i-1],[r2,a2,w2,d2]=stations[i];
          face([point(r,a,d),point(r2,a2,d2),point(r2,a2+w2*.55,d2+.047),point(r,a+w*.55,d+.047)],0x88818b);
          face([point(r,a+w*.55,d+.047),point(r2,a2+w2*.55,d2+.047),point(r2,a2+w2,d2),point(r,a+w,d)],0x726e78);
        }
      }
      const hub=(r,d)=>Array.from({length:16},(_,j)=>[r*Math.cos(j*Math.PI/8),r*Math.sin(j*Math.PI/8),d]);
      const rear=hub(.27,.12),front=hub(.22,.21);
      rear.forEach((v,i)=>{const j=(i+1)%rear.length;face([v,rear[j],front[j],front[i]],edge)});
      face(front,0x998a95);
    });
    return {rotor,cx};
  });
  // Each rise is within the existing jump height, including the final step onto the card.
  solid(-4.55,1.01,0,1.46,.74,2.05,0x555d65);
  solid(-3.97,1.40,-.21,.94,1.52,1.30,alloy);
  return (time,broken,reduced)=>{
    collider.scale.y=broken?collapsed:height;collider.position.y=foot+collider.scale.y/2;
    trim.scale.y=collider.scale.y/height;
    rotors.forEach(({rotor,cx},i)=>{
      rotor.position.set(x+cx,broken?foot+.36:foot+1.29,z+(broken?1.9:1.28));
      rotor.rotation.set(broken?-1:0,0,reduced || broken?i*.36:time*(.9+i*.22));
    });
  };
}
