import {DRIVE_SCALE,consoleOffset} from '../catalog/board-drive.js';
import {buildMinerCard} from './miner-card.js?v=4';
import {buildDamagedDrive} from './damaged-drive.js?v=3';
import {paintedPart} from './painted-part.js';
import * as T from '../vendor/three.module.js';
import {nodes,chipOffset} from '../quests/board-defense.js?v=6';

const brass=0xd6aa58, graphite=0x35414c, steel=0x95a4ae, ivory=0xe4dec5;
function surface(){
  const canvas=document.createElement('canvas'),u=16,w=109,h=89;
  canvas.width=w*u;canvas.height=h*u;
  const c=canvas.getContext('2d');
  c.translate(54.5*u,44.5*u);c.scale(u,u);
  c.fillStyle='#245c4b';c.fillRect(-54.5,-44.5,w,h);
  for(let x=-54;x<=54;x+=4)for(let z=-44;z<=44;z+=4){
    const sign=(x+z)%8?1:-1;
    c.strokeStyle='#569075';c.lineWidth=.07;c.beginPath();c.moveTo(x-2,z);c.lineTo(x,z);c.lineTo(x+1,z+sign);c.lineTo(x+2,z+sign);c.stroke();
    c.fillStyle='#c39d60';c.fillRect(x-.12,z-.12,.24,.24);
  }
  function road(x,z,width,depth){
    c.fillStyle='#9b8256';c.fillRect(x-.12,z-.12,width+.24,depth+.24);
    c.fillStyle='#b5b29b';c.fillRect(x,z,width,depth);
    for(let dx=0;dx<width;dx++)for(let dz=0;dz<depth;dz++){
      c.fillStyle=(dx+dz)%3?'#d5cdb0':'#c8c5a9';c.fillRect(x+dx+.04,z+dz+.04,.92,.92);
    }
  }
  // East and west service loops join at the CPU. Short cross-links offer alternate approaches.
  for(const [x,z,width,depth] of [
    [-3,34,7,6],[-2,24,3,12],[-46,23,48,2],[-46,0,2,25],[-46,0,63,3],
    [14,0,2,25],[0,23,47,2],[45,-23,2,48],[14,0,33,3],
    [-46,-21,2,22],[-46,-21,32,2],[-16,-32,2,13],[-16,-33,32,2],
    [14,-32,2,34],[14,-22,33,2],[45,-37,2,16],[39,-38,8,2],
    [0,34,21,2],[19,23,2,13],[-17,12,33,2],[-17,12,2,13],
    [-50,-1,6,2],[-50,-18,2,19],[-50,-18,6,2],
  ])road(x,z,width,depth);
  for(const n of nodes){
    road(n.x+4,n.z+consoleOffset(n)-.2,3,4);
    const join=n.x<0?-45:n.x>0?46:15;
    road(Math.min(join,n.x+4),n.z+6,Math.abs(join-n.x-4)+2,2);
  }
  for(const [x,z,w,d] of [[-17,11,3,4],[19,28,2,4],[-50,-12,3,4],[45,-32,2,4]])road(x,z,w,d);
  // Silkscreen outlines, pin indices and paired copper traces stay crisp when seen close up.
  c.lineJoin='round';
  for(const [index,n] of nodes.entries()){
    c.strokeStyle='#c1cdb5';c.lineWidth=.10;const footprint=n.id==='disk'?DRIVE_SCALE:1;
    const w=n.id==='disk'?10.85:12.8,d=n.id==='disk'?7.4:8.2;
    c.strokeRect(n.x-w*footprint/2,n.z-d*footprint/2,w*footprint,d*footprint);
    c.textAlign='left';c.fillStyle='#d5d9bb';c.font='bold 1.1px monospace';
    c.fillText('U'+(index+1)+' / '+n.code,n.x-(w/2-.5)*footprint,n.z-(d/2+.6)*footprint);
    for(let k=0;k<5;k++){
      const dx=n.x-w*footprint/2-.1,z=n.z-2.6+k*.36,ex=dx-3-k*.4;
      c.strokeStyle=k%2?'#9c9b58':'#7f9f71';c.lineWidth=.13;
      c.beginPath();c.moveTo(dx,z);c.lineTo(ex,z);c.lineTo(ex-1.8,z+1.8);c.lineTo(ex-3.4,z+1.8);c.stroke();
      c.beginPath();c.arc(ex-3.4,z+1.8,.19,0,Math.PI*2);c.fillStyle='#c3a569';c.fill();
    }
  }
  for(const x of [-51.5,51.5])for(const z of [-41.5,41.5]){
    c.beginPath();c.arc(x,z,1.36,0,2*Math.PI);c.fillStyle='#caa561';c.fill();
    c.beginPath();c.arc(x,z,.83,0,2*Math.PI);c.fillStyle='#283c38';c.fill();
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return new T.MeshStandardMaterial({map:tex,roughness:.86});
}
export function boardLabel(parent,text,x,y,z,width,color='#f1eacc'){
  const c=document.createElement('canvas');c.width=512;c.height=88;
  const ctx=c.getContext('2d');ctx.fillStyle='#163e38';ctx.fillRect(0,0,512,88);
  ctx.strokeStyle='#bc9e65';ctx.lineWidth=5;ctx.strokeRect(3,3,506,82);
  ctx.font='bold 42px sans-serif';ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,46,490);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const s=new T.Sprite(new T.SpriteMaterial({map}));s.position.set(x,y,z);s.scale.set(width,width*88/512,1);parent.add(s);return s;
}

// Fixed screws, connectors, slots and heat-sink fins are drawn in three instanced batches.
export function buildDangerBoard({island,box,center}){
  box(center,-1.35,0,109,2.45,89,0x24483c);
  box(center,-2.9,0,107,1,87,0xb29a67);
  box(center,-4.4,0,101,2,81,0x4b5856);
  const floor=new T.Mesh(new T.PlaneGeometry(109,89),surface());
  floor.rotation.x=-Math.PI/2;floor.position.set(center,.006,0);floor.receiveShadow=true;island.add(floor);
  const batches=new Map(),shapes={block:new T.BoxGeometry(),round:new T.CylinderGeometry(.5,.5,1,24),ring:new T.TorusGeometry(.43,.07,6,24)};
  function part(type,x,y,z,w,h,d,color,rx=0,ry=0,rz=0){
    const list=batches.get(type)??[];batches.set(type,list);
    const pose=new T.Object3D();pose.position.set(center+x,y,z);pose.scale.set(w,h,d);pose.rotation.set(rx,ry,rz);pose.updateMatrix();list.push([pose.matrix,color]);
  }
  // The solid bodies use the same footprint as their visible cases; decorative details never obstruct paths.
  let poseCard,drive;
  const cpuTiles=[],ramLamps=[];
  const signs=new Map();
  for(const n of nodes){
    const {x,z}=n;
    const block=(dx,y,dz,w,h,d,color)=>part('block',x+dx,y,z+dz,w,h,d,color);
    const disc=(dx,y,dz,w,h,d,color,rx=0)=>part('round',x+dx,y,z+dz,w,h,d,color,rx);
    const solid=(dx,y,dz,w,h,d,color)=>box(center+x+dx,y,z+dz,w,h,d,color,true);
    const footprint=n.id==='disk'?DRIVE_SCALE:1;
    const padWidth=n.id==='disk'?10.56:12,padDepth=n.id==='disk'?7.1:7.5;
    solid(0,.32,0,padWidth*footprint,.64,padDepth*footprint,0x386552);
    for(const side of [-1,1])for(const end of [-1,1])disc(side*(padWidth/2-.25)*footprint,.69,end*(padDepth/2-.22)*footprint,.38,.12,.38,brass);
    if(n.id==='disk'){
      drive=buildDamagedDrive(island,solid,center+x,z);
    }else if(n.id==='cpu'){
      solid(0,1,0,8,.8,6,ivory);
      const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.28});
      for(const dx of [-1.8,1.8])for(const dz of [-1.35,1.35]){
        block(dx,1.53,dz,3.2,.26,2.35,0x5c506c);
        for(let k=0;k<5;k++)block(dx-.93+k*.46,1.68,dz,.15,.04,1.42,0xa28059);
      }
      const die=paintedPart(island,'cpu-die-tile',finish,({block})=>{
          block(0,.14,0,1.21,.26,1.91,0x537f92,.06);
          block(0,.29,0,1.15,.11,1.79,0x87d7cf,.035);
          for(let row=0;row<3;row++)block(-.14,.352,(row-1)*.41,.60,.028,.31,0x6ab3b3,.01);
          block(.36,.352,0,.14,.028,1.23,0xe0b674,.012);
      });
      for(let i=0;i<8;i++){
        const tile=i?die.clone():die;
        if(i)island.add(tile);
        const offset=chipOffset(i);
        tile.position.set(center+x+offset.x,1.66,z+offset.z);cpuTiles.push(tile);
      }
      for(let i=-4;i<=4;i++){block(i,1,3.22,.34,.18,.5,brass);block(i,1,-3.22,.34,.18,.5,brass)}
    }else if(n.id==='ram'){
      for(let row=-1;row<=1;row++){
        const dz=row*2;solid(0,1.8,dz,10.4,2.4,.38,0x558357);
        block(0,.82,dz+.25,10.5,.35,.22,brass);
        for(let i=-3;i<=3;i++)block(i*1.32,1.99,dz+.23,1.04,1.28,.22,graphite);
        ramLamps.push(box(center+x-4.8,2.85,z+dz+.25,.32,.14,.12,0x89d6aa));
        for(const side of [-1,1])block(5.35*side,1.25,dz,.4,1.3,.65,ivory);
      }
    }else if(n.id==='gpu'){
      poseCard=buildMinerCard(island,solid,center+x,z);
    }else if(n.id==='psu'){
      solid(0,2.2,0,7.7,3.2,5.8,graphite);
      for(let i=1;i<=4;i++)part('ring',x,3.84,z,i*1.28,i*1.28,.8,steel,-Math.PI/2);
      for(let i=-3;i<=3;i++)block(i*.9,2.2,2.93,.32,1.5,.16,steel);
    }else if(n.id==='bios'){
      solid(0,1.15,0,5.8,1,4.5,graphite);block(0,1.72,0,4.4,.15,3.3,0x535461);
      for(let i=-3;i<=3;i++)for(const dz of [-2.45,2.45])block(i*.7,.96,dz,.32,.28,.66,steel);
    }else{
      const lan=n.id==='net';
      for(const dx of (lan?[0]:[-2.8,2.8])){
        solid(dx,1.65,0,lan?6:3.9,lan?2.2:1.55,4.4,steel);
        block(dx,1.65,2.24,lan?4.8:3.35,lan?1.62:.97,.14,graphite);
        for(let i=-3;i<=3;i++)block(dx+i*(lan?.55:.39),1.35,2.34,.19,.32,.12,brass);
      }
    }
    const serviceZ=consoleOffset(n);
    const terminal=solid(5,.78,serviceZ,1.25,1.56,.52,graphite);
    block(5,1.18,serviceZ+.30,1,.52,.12,0x67d6cf);
    signs.set(n.id,boardLabel(island,n.code,terminal.position.x,2.42,z+serviceZ+.04,3.4));
  }
  // Edge connectors and small component clusters echo the silhouettes of the full-size stations.
  for(const x of [-53.5,53.5]){
    for(const z of [-26,6,29]){
      part('block',x,.23,z,1.35,.46,7.5,graphite);
      for(let i=0;i<8;i++)part('block',x,.5,z-3.2+i*.9,1.42,.11,.39,brass);
    }
  }
  for(const [x,z] of [[-48,30],[-20,-34],[23,-32],[47,10],[-23,4],[14,-11],[13,16],[-9,31]]){
    for(let j=0;j<3;j++){
      const px=x+j*1.14,pz=z+(j%2)*.94,h=1.1+j*.23;
      part('round',px,h/2,pz,.94,h,.94,0x6c647e);
      part('round',px,h+.06,pz,.90,.12,.90,steel);
      part('block',px,h+.13,pz,.61,.03,.075,graphite,0,.6);
    }
    for(let j=0;j<4;j++){
      part('block',x+j*.85,.23,z+2.4,.61,.46,.43,0xc89864);
      part('block',x+j*.85-.24,.23,z+2.4,.14,.49,.47,steel);
    }
  }
  // Low banks give the board a loose maze silhouette. Leave several crossings around each bank.
  for(const x of [-25,-10,10,25])for(const z of [-13,11,31]){
    if(x===-25 && z===11)continue; // The hard drive occupies this bank.
    box(center+x,.76,z,5,1.52,1.6,0x374e4b,true);
    for(let i=-2;i<=2;i++)part('block',x+i,.95,z,.35,1.68,1.82,steel);
  }
  for(const x of [-51,50])for(const z of [-37,-35,-11,-9,18,20,36]){
    part('round',x,.88,z,1.8,1.76,1.8,0x505c68);part('round',x,1.82,z,1.65,.16,1.65,steel);
  }
  for(const [type,list] of batches){
    const mesh=new T.InstancedMesh(shapes[type],new T.MeshStandardMaterial({roughness:.6,metalness:.22}),list.length);
    list.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(color))});mesh.receiveShadow=true;island.add(mesh);
  }
  return {poseCard,drive,cpuTiles,signs,ramLamps};
}
