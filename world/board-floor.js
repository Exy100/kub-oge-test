import * as T from '../vendor/three.module.js';

// Artwork is drawn in board coordinates so service paths, pin markings and hardware stay registered.
export function buildBoardFloor(island,center,nodes){
  const width=109,depth=89,canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=Math.round(canvas.width*depth/width);
  const c=canvas.getContext('2d');
  c.scale(canvas.width/width,canvas.height/depth);c.translate(width/2,depth/2);
  c.lineJoin='round';
  const wash=c.createLinearGradient(-54,-44,54,44);
  wash.addColorStop(0,'#184939');wash.addColorStop(.47,'#245b4f');wash.addColorStop(1,'#153e38');
  c.fillStyle=wash;c.fillRect(-width/2,-depth/2,width,depth);

  function line(points,color,weight){
    c.strokeStyle=color;c.lineWidth=weight;c.beginPath();
    points.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z));c.stroke();
  }
  function disc(x,z,r,color){
    c.beginPath();c.arc(x,z,r,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  function via(x,z,r){
    disc(x,z,r+.055,'#153e35');disc(x,z,r,'#bd9560');disc(x,z,r*.52,'#193c34');
  }
  function outline(x,z,w,h,cut){
    c.beginPath();c.moveTo(x+cut,z);c.lineTo(x+w-cut,z);c.lineTo(x+w,z+cut);
    c.lineTo(x+w,z+h-cut);c.lineTo(x+w-cut,z+h);c.lineTo(x+cut,z+h);
    c.lineTo(x,z+h-cut);c.lineTo(x,z+cut);c.closePath();
  }
  // Ground pours leave a narrow insulating clearance around each bank of routed signals.
  for(let row=0;row<8;row++)for(let col=0;col<9;col++){
    c.save();c.translate(-54+col*14,-44+row*13);
    const variant=(row*3+col*7)%5;
    if((row+col)%2){c.translate(13,12);c.rotate(Math.PI)}
    outline(.28,.28,12.9,11.7,1.2+variant*.18);
    c.fillStyle=['#215347','#21574a','#204f45','#23564b','#1f5046'][variant];c.fill();
    c.strokeStyle='#2b6252';c.lineWidth=.09;c.stroke();
    for(let pin=0;pin<5;pin++){
      const y=1.15+pin*.38,bend=3.2+pin*.18,end=8.7+(pin%3)*.67;
      const path=[[.10,y],[bend,y],[bend+2.1,y+2.1],[end,y+2.1]];
      line(path,'#194a40',.24);line(path,pin===3?'#7e9168':'#447a63',.108);
      via(end,y+2.1,.136);
    }
    // Plated lands and an unpopulated eight-pin footprint under the screen print.
    c.translate(3.1+variant*.68,8.48);
    outline(-1.22,-.64,2.44,1.28,.19);c.strokeStyle='#96ad8e';c.lineWidth=.07;c.stroke();
    for(const side of [-1,1])for(let i=0;i<4;i++){
      c.fillStyle='#755b41';c.fillRect(-.83+i*.47,side*.78-.20,.28,.4);
      c.fillStyle='#cbaf7b';c.fillRect(-.80+i*.47,side*.78-.16,.22,.30);
    }
    disc(-1.52,-.62,.12,'#c4c9a4');
    c.restore();
  }
  // Wide differential runs cross the quieter ground pours and fan out into service connectors.
  for(const [x,z,angle,length] of [[-39,36,0,34],[1,38,-.5,24],[-39,8,0,28],
    [9,-13,0,29],[-24,-39,.5,19],[50,-25,.5,37],[-28,-17,0,36],[9,27,0,22]]){
    c.save();c.translate(x,z);c.rotate(angle*Math.PI);
    for(let lane=0;lane<6;lane++){
      const offset=lane*.37,bend=4+.20*lane,end=length-offset;
      const run=[[0,offset],[bend,offset],[bend+3,offset-3],[end-2.4,offset-3],[end,offset-.6]];
      line(run,'#123b35',.30);line(run,lane%3===0?'#ba9560':'#629477',.156);
      via(0,offset,.143);via(end,offset-.6,.145);
    }
    c.restore();
  }
  // Each path cell is stamped once, including intersections.
  const cells=new Set();
  const key=(x,z)=>(z+48)*128+x+60;
  function road(x,z,width,depth){
    for(let dz=0;dz<depth;dz++)for(let dx=0;dx<width;dx++)cells.add(key(x+dx,z+dz));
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
    road(n.x+4,n.z+4,3,4);
    const join=n.x<0?-45:n.x>0?46:15;
    road(Math.min(join,n.x+4),n.z+6,Math.abs(join-n.x-4)+2,2);
  }
  for(const [x,z,w,d] of [[-17,11,3,4],[19,28,2,4],[-50,-12,3,4],[45,-32,2,4]])road(x,z,w,d);
  // Warm ceramic service tiles. Only exposed edges receive copper edging.
  for(const cell of cells){
    const z=Math.floor(cell/128)-48,x=cell%128-60;
    c.fillStyle='#4a5a54';c.fillRect(x-.01,z-.01,1.02,1.02);
    for(const [offset,ax,az,bx,bz] of [[-128,0,0,1,0],[128,0,1,1,1],[-1,0,0,0,1],[1,1,0,1,1]]){
      if(!cells.has(cell+offset))line([[x+ax,z+az],[x+bx,z+bz]],'#b39060',.15);
    }
  }
  for(const [i,n] of nodes.entries()){
    c.save();c.translate(n.x,n.z);
    outline(-6.5,-4.25,13,8.5,.53);c.strokeStyle='#b9c5a6';c.lineWidth=.09;c.stroke();
    for(const side of [-1,1]){
      for(let pin=0;pin<6;pin++){
        const z=-2.6+pin*.37,bend=7.15+(5-pin)*.21,end=bend+2.6+(pin%3)*.24;
        line([[side*6,z],[side*bend,z],[side*(bend+1.4),z-1.4],[side*end,z-1.4]],'#719278',.11);
        via(side*end,z-1.4,.16);
      }
    }
    c.fillStyle='#163e35';c.fillRect(-6.1,-6.05,7.7,1.36);
    c.fillStyle='#d5d8b9';c.font='bold 1px monospace';c.fillText(n.code,-5.85,-5.05);
    c.font='.48px monospace';c.fillText('U'+String(i+1).padStart(2,'0'),-.75,-5.12);
    c.restore();
  }
  for(const x of [-51.5,51.5])for(const z of [-41.5,41.5]){
    disc(x,z,1.50,'#9ba98c');disc(x,z,1.38,'#745b43');disc(x,z,1.29,'#be9c69');
    disc(x,z,.83,'#1a3934');
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;disc(x+1.07*Math.cos(a),z+1.07*Math.sin(a),.09,'#5b614c');
    }
  }
  const albedo=new T.CanvasTexture(canvas);albedo.colorSpace=T.SRGBColorSpace;albedo.anisotropy=8;
  // Pack ambient occlusion, roughness and exposed metal into a smaller linear map. Match the printed features
  // by sampling the finished artwork, including intersections and the clipped edges of the board.
  const mask=document.createElement('canvas');mask.width=1024;mask.height=Math.round(1024*depth/width);
  const ctx=mask.getContext('2d');ctx.drawImage(canvas,0,0,mask.width,mask.height);
  const pixels=ctx.getImageData(0,0,mask.width,mask.height);
  for(let i=0;i<pixels.data.length;i+=4){
    const r=pixels.data[i],g=pixels.data[i+1],b=pixels.data[i+2];
    const copper=T.MathUtils.smoothstep(r-g,9,35),ceramic=T.MathUtils.smoothstep(g,120,184)*(1-copper);
    pixels.data[i]=211+g*.16;
    pixels.data[i+1]=139+ceramic*72-copper*45;
    pixels.data[i+2]=14+copper*173;
  }
  ctx.putImageData(pixels,0,0);
  const finish=new T.CanvasTexture(mask);finish.anisotropy=4;
  const grain=surfaceTexture('laminate-normal.webp','#8080ff');
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(width/4,depth/4);
  const material=new T.MeshStandardMaterial({map:albedo,roughness:1,metalness:1,roughnessMap:finish,
    metalnessMap:finish,aoMap:finish,aoMapIntensity:.4,normalMap:grain,normalScale:new T.Vector2(.24,.24)});
  material.addEventListener('dispose',()=>{grain.dispose();finish.dispose()});
  const floor=new T.Mesh(new T.PlaneGeometry(width,depth),material);
  floor.name='motherboard-floor';floor.rotation.x=-Math.PI/2;floor.position.set(center,.006,0);
  floor.receiveShadow=true;island.add(floor);

  const paint=surfaceTexture('service-tile.webp','#babdaa');paint.colorSpace=T.SRGBColorSpace;
  const pressing=surfaceTexture('service-tile-normal.webp','#8080ff');
  const ceramic=new T.MeshStandardMaterial({map:paint,normalMap:pressing,metalness:.16,roughness:.60});
  ceramic.addEventListener('dispose',()=>pressing.dispose());
  const tiles=new T.InstancedMesh(tileGeometry(),ceramic,cells.size);
  tiles.name='board-service-tiles';tiles.receiveShadow=true;tiles.position.set(center,.006,0);
  const stamp=new T.Object3D(),tint=new T.Color();
  let index=0;
  for(const cell of cells){
    const z=Math.floor(cell/128)-48,x=cell%128-60;
    stamp.position.set(x+.5,0,z+.5);stamp.rotation.y=(x+z)%2*Math.PI;
    stamp.updateMatrix();tiles.setMatrixAt(index,stamp.matrix);
    tint.setScalar(.89+.035*(Math.abs(x*17+z*7)%4));tiles.setColorAt(index++,tint);
  }
  island.add(tiles);
}

function surfaceTexture(file,fallback){
  const pixel=document.createElement('canvas');pixel.width=pixel.height=1;
  const ctx=pixel.getContext('2d');ctx.fillStyle=fallback;ctx.fillRect(0,0,1,1);
  const texture=new T.CanvasTexture(pixel);texture.anisotropy=4;
  new T.ImageLoader().load(new URL('../assets/board/'+file,import.meta.url).href,image=>{
    texture.image=image;texture.needsUpdate=true;
  });
  return texture;
}

// Clipped corners and a bevel catch the light even at grazing angles. All tiles share this mesh.
function tileGeometry(){
  const positions=[],uvs=[];
  const rim=[[-.41,-.483],[-.483,-.41],[-.483,.41],[-.41,.483],[.41,.483],[.483,.41],[.483,-.41],[.41,-.483]];
  const face=(...vertices)=>{
    for(const [x,y,z] of vertices){positions.push(x,y,z);uvs.push(x+.5,.5-z)}
  };
  for(let i=0;i<8;i++){
    const [x,z]=rim[i],[nx,nz]=rim[(i+1)%8];
    const a=[x*.97,.033,z*.97],b=[nx*.97,.033,nz*.97],c=[x,.003,z],d=[nx,.003,nz];
    face([0,.033,0],a,b);face(a,c,d);face(a,d,b);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.computeVertexNormals();return g;
}
