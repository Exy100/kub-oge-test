import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js';

// Heights include the motherboard plinth. The PCI bracket on the left doubles as access to the lid.
const foot=.66, height=2.42, collapsed=.50;
export const cardRoof=broken=>foot+(broken?collapsed:height);
export function buildMinerCard(island,solid,x,z){
  const graphite=0x303541,alloy=0x969594,edge=0xc2b5a0,base=0x293f3c;
  const finish=new T.MeshStandardMaterial({vertexColors:true,metalness:.42,roughness:.46});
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
    for(const sx of [-3.27,3.27])for(const y of [.44,2.10]){
      block(sx,y,1.26,.19,.19,.09,alloy);
      block(sx,y,1.312,.092,.025,.025,graphite,.005,.6);
    }
    for(const sx of [-2.88,2.82])for(let j=0;j<4;j++)block(sx+.12*j,2.427,-.23,.055,.013,1.1,0x151a26,.003);
    block(.02,2.426,.72,.8,.012,.19,0x484553);
  });
  const rotors=[-1.67,1.67].map(cx=>{
    const rotor=new T.Group();island.add(rotor);
    paintedPart(rotor,'gpu-impeller',finish,({face,block})=>{
      for(let j=0;j<9;j++){
        const angle=j*Math.PI*2/9;
        const point=(r,a,d)=>[r*Math.cos(angle+a),r*Math.sin(angle+a),d];
        const A=point(.22,0,0),B=point(.91,.13,-.016),C=point(.95,.42,.014),D=point(.64,.52,.076),E=point(.23,.40,.045);
        face([A,B,C,D,E],j%2?0x696975:0x73737c);
        face([C,point(.95,.42,-.05),point(.64,.52,-.05),D],0x444652);
      }
      block(0,0,.06,.46,.46,.15,0xb4a58d,.067);
      block(0,0,.145,.27,.27,.05,graphite,.037);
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
