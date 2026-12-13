import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js?v=2';

export function label(text,ink,paper,width=128){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=paper;ctx.fillRect(0,0,width,128);
  ctx.strokeStyle=ctx.fillStyle=ink;
  if(text==='enter' || text==='space'){
    ctx.lineWidth=12;ctx.lineJoin='round';
    ctx.beginPath();
    if(text==='enter'){
      ctx.moveTo(104,28);ctx.lineTo(104,70);ctx.lineTo(24,70);
      ctx.moveTo(51,42);ctx.lineTo(23,70);ctx.lineTo(51,98);
    }else{
      ctx.moveTo(22,50);ctx.lineTo(22,82);ctx.lineTo(106,82);ctx.lineTo(106,50);
    }
    ctx.stroke();
  }else{
    if(width>128){
      ctx.lineWidth=5;ctx.strokeRect(5,5,width-10,118);
    }
    ctx.font='bold '+(text==='DEL'?50:width===128?98:68)+'px sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,width/2,69,width-22);
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

// Rounded skirt, sloping walls and concentric rings forming a shallow finger dish.
export function keycap(parent,symbol){
  const head=symbol==='head',del=symbol==='DEL',special=symbol==='enter' || symbol==='space';
  const ink=del?'#ffcd62':'#252630',paper=del?'#30313b':special?'#ffb442':'#fff3d4';
  const map=label(head?'enter':symbol,ink,paper);
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.51,map});
  const w=head?.602:del?.55:special?.273:.227,d=head?.465:del?.42:.211;
  const h=head?.61:del?.219:.211,base=head?-.29:0;
  function rim(size,y){
    const a=w*size,b=d*size,k=.19*Math.min(a,b),points=[];
    for(let i=0;i<4;i++){
      for(let j=0;j<=4;j++){
        const angle=(i+j/4)*Math.PI/2;
        points.push([(i===0 || i===3?a-k:k-a)+k*Math.cos(angle),base+h*y,
          (i<2?b-k:k-b)+k*Math.sin(angle)]);
      }
    }
    return points;
  }
  const name=head?'raider-mask':del?'logger-delete':'logger-key';
  return paintedPart(parent,name,mat,({band,face})=>{
    const rings=[[.89,0],[.94,.084],[1,.12],[1,.18],[.81,.91],[.78,.977],[.73,1],[.69,.99],[.46,.94],[.22,.915],[.04,.91]];
    let prev=rim(...rings[0]);
    face(prev,0x55535b);
    for(let i=1;i<rings.length;i++){
      const next=rim(...rings[i]);
      band(prev,next,i===1?0x55535b:i<4?0xcbc5bc:i===4?0xf1eade:0xffffff);
      prev=next;
    }
    face(prev.reverse(),0xffffff);
  },(points,color)=>{
    const front=!head && color===0xf1eade && points.every(p=>p[2]>.80*d);
    const top=color===0xffffff && points.every(p=>Math.abs(p[0])<.70*w && Math.abs(p[2])<.70*d);
    return points.map(([x,y,z])=>top?[.5+x/(1.46*w),.5-z/(1.46*d)]:
      front?[.5+x/(del?.80:.31),.5+(y/h-.54)/.8]:[0,0]);
  });
}
