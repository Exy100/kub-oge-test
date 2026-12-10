import * as T from '../vendor/three.module.js';

const width=109,depth=89;

// Artwork is drawn in board coordinates so service paths, pin markings and hardware stay registered.
export function buildBoardFloor(island,center,nodes){
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=Math.round(canvas.width*depth/width);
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
  const thresholds=new Set();
  for(const n of nodes){
    for(let dx=4;dx<=6;dx++)thresholds.add(key(n.x+dx,n.z+5));
    road(n.x+4,n.z+4,3,4);
    const join=n.x<0?-45:n.x>0?46:15;
    road(Math.min(join,n.x+4),n.z+6,Math.abs(join-n.x-4)+2,2);
  }
  for(const [x,z,w,d] of [[-17,11,3,4],[19,28,2,4],[-50,-12,3,4],[45,-32,2,4]])road(x,z,w,d);
  const pockets=[];
  paintBoard(canvas,{x:-width/2,z:-depth/2,w:width,h:depth},nodes,cells,pockets,true);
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
  addClosePrint(floor,center,nodes,cells,pockets);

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
    if(thresholds.has(cell))tint.setHex(0xc4d7cd);
    else tint.setScalar(.89+.035*(Math.abs(x*17+z*7)%4));
    tiles.setColorAt(index++,tint);
  }
  island.add(tiles);
}

// Keep the board-wide map for distant views. A camera-local print uses 80 texels
// per cell and the same board-space origin, including at the four outer edges.
function addClosePrint(floor,center,nodes,cells,pockets){
  const span=19.2,step=4.8,recenterAt=3.1;
  // The blend reaches zero inside the previous print, even just before a recenter.
  const blendEnd=span/2-recenterAt-.1;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1536;
  const print=new T.CanvasTexture(canvas);
  print.colorSpace=T.SRGBColorSpace;print.anisotropy=8;
  const origin=new T.Vector2(Infinity,Infinity);
  const material=floor.material;
  material.onBeforeCompile=shader=>{
    shader.uniforms.closePrint={value:print};
    shader.uniforms.printOrigin={value:origin};
    shader.uniforms.boardCenterX={value:center};
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_pars_fragment>',
      '#include <map_pars_fragment>\nuniform sampler2D closePrint;\nuniform vec2 printOrigin;\nuniform float boardCenterX;')
      .replace('#include <map_fragment>',`
        vec2 boardXZ=(vec2(vMapUv.x,1.0-vMapUv.y)-0.5)*vec2(${width}.0,${depth}.0);
        vec2 localUv=(boardXZ-printOrigin)/${span};
        vec2 cameraXZ=cameraPosition.xz-vec2(boardCenterX,0.0);
        vec2 d=abs(boardXZ-cameraXZ);
        float weight=1.0-smoothstep(${step},${blendEnd.toFixed(1)},max(d.x,d.y));
        vec4 nearby=texture2D(closePrint,vec2(localUv.x,1.0-localUv.y));
        diffuseColor*=mix(texture2D(map,vMapUv),nearby,weight);
      `);
  };
  const anchor=new T.Vector2(Infinity,Infinity);
  floor.onBeforeRender=(_renderer,_scene,camera)=>{
    const eye=camera.matrixWorld.elements,cameraX=eye[12]-center,cameraZ=eye[14];
    // Hysteresis avoids repeated uploads when the camera hovers across a cell boundary.
    if(Math.abs(cameraX-anchor.x)<=recenterAt && Math.abs(cameraZ-anchor.y)<=recenterAt)return;
    anchor.set(Math.round(cameraX/step)*step,Math.round(cameraZ/step)*step);
    const x=T.MathUtils.clamp(anchor.x-span/2,-width/2,width/2-span);
    const z=T.MathUtils.clamp(anchor.y-span/2,-depth/2,depth/2-span);
    if(origin.x===x && origin.y===z)return;
    paintBoard(canvas,{x,z,w:span,h:span},nodes,cells,pockets);
    origin.set(x,z);
    print.needsUpdate=true;
  };
  material.addEventListener('dispose',()=>print.dispose());
}

// Repaint the same vector paths at either map or close-up scale. Both passes use the
// same pocket placements, so changing level of detail never rearranges components.
function paintBoard(canvas,region,nodes,cells,pockets,locatePockets=false){
  const c=canvas.getContext('2d');
  c.setTransform(canvas.width/region.w,0,0,canvas.height/region.h,
    -region.x*canvas.width/region.w,-region.z*canvas.height/region.h);
  c.lineJoin='round';
  const visible=(x,z,w,h)=>x<region.x+region.w && x+w>region.x && z<region.z+region.h && z+h>region.z;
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
    const x=-54+col*14,z=-44+row*13;
    if(!visible(x-1,z-1,15,14))continue;
    c.save();c.translate(x,z);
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
    // Return traces wrap the long side of each pour and terminate at a plated edge connector.
    for(let lane=0;lane<4;lane++){
      const inset=lane*.36,tip=7.45+lane*.82;
      const run=[[.24,5.14+inset],[1.45,5.14+inset],[2.74,6.43+inset],
        [6.2-inset,6.43+inset],[7.55-inset,7.78+inset],[7.55-inset,8.84+inset],
        [8.54-inset,9.83+inset],[11.12-inset,9.83+inset]];
      line(run,'#183f37',.33);line(run,lane===2?'#a38d62':'#528a72',.17);
      via(11.12-inset,9.83+inset,.18);
      const neck=1.67-lane*.25;
      line([[tip,.05],[tip,neck],[tip+.77,neck+.77],[12.72,neck+.77]],'#497963',.14);
      c.fillStyle='#b39c70';c.fillRect(tip-.14,.32,.28,.73);
    }
    // A broad, etched copper island fills the gap between the connector and the return bus.
    c.save();
    outline(9.05,5.16,3.78,3.94,.57);
    c.fillStyle='#386d5b';c.fill();c.clip();
    if(variant===0 || variant===3){
      for(let stripe=-3.8;stripe<4;stripe+=.56){
        line([[9.05+stripe,9.1],[12.99+stripe,5.16]],'#538771',.17);
      }
    }else if(variant===1 || variant===4){
      line([[9.14,7.15],[9.97,7.15],[9.97,6.03],[11.88,6.03],[12.17,6.32],
        [12.17,7.93],[11.89,8.21],[10.31,8.21],[10.31,6.50],[11.70,6.50],
        [11.70,7.71],[10.79,7.71],[10.79,6.99],[11.23,6.99]],'#b1a173',.17);
      via(11.23,6.99,.16);
    }else{
      for(let finger=0;finger<7;finger++){
        const x=9.77+finger*.39,upper=finger%2===0;
        line([[x,upper?5.90:8.29],[x,upper?7.67:6.53]],'#b3a47c',.18);
      }
      line([[9.55,5.91],[12.12,5.91]],'#8f996f',.18);
      line([[9.95,8.28],[12.30,8.28]],'#8f996f',.18);
    }
    c.restore();
    for(const x of [9.6,12.28])for(const z of [5.76,8.51])via(x,z,.17);
    for(let pin=0;pin<3;pin++){
      const x=.76+pin*.46;
      line([[x,8.35],[x,9.1+pin*.22],[x+1.13,10.23+pin*.22],[4.30+pin*.54,10.23+pin*.22]],
        pin===1?'#8f946b':'#54846d',.145);
      via(x,8.35,.14);
    }
    // Alternate populated-looking footprints with quieter probe fields and paired signal lanes.
    c.translate(3.1+variant*.68,8.48);
    if(variant===1 || variant===4){
      for(const y of [-.36,.36]){
        line([[-1.75,y],[-.8,y],[-.25,y-.55],[1.6,y-.55]],'#518269',.13);
        via(-1.75,y,.19);via(1.6,y-.55,.15);
      }
    }else if(variant===2){
      for(let i=0;i<3;i++){
        const x=(i-1)*.94;
        disc(x,0,.30,'#889978');disc(x,0,.20,'#aa916a');disc(x,0,.10,'#38594b');
      }
      line([[-1.48,-.28],[-1.48,-.56],[-1.2,-.84],[-.53,-.84]],'#8ca991',.08);
    }else{
      outline(-1.22,-.64,2.44,1.28,.19);c.strokeStyle='#96ad8e';c.lineWidth=.07;c.stroke();
      for(const side of [-1,1])for(let i=0;i<4;i++){
        c.fillStyle='#755b41';c.fillRect(-.83+i*.47,side*.78-.20,.28,.4);
        c.fillStyle='#cbaf7b';c.fillRect(-.80+i*.47,side*.78-.16,.22,.30);
      }
      disc(-1.52,-.62,.12,'#c4c9a4');
    }
    c.restore();
  }
  // Wide differential runs cross the quieter ground pours and fan out into service connectors.
  for(const [x,z,angle,length] of [[-39,36,0,34],[1,38,-.5,24],[-39,8,0,28],
    [9,-13,0,29],[-24,-39,.5,19],[50,-25,.5,37],[-28,-17,0,36],[9,27,0,22],
    [-48,39,-.5,31],[-22,33,-.5,39],[7,-38,.5,32],[40,37,-.5,38],[-42,-34,0,26],
    [-7,-17,.5,32],[21,-32,.5,31],[-49,-10,0,24],[25,40,0,24]]){
    if(!visible(x-5,z-length-5,length+10,length*2+10))continue;
    c.save();c.translate(x,z);c.rotate(angle*Math.PI);
    for(let lane=0;lane<6;lane++){
      const offset=lane*.37,bend=4+.20*lane,end=length-offset;
      const run=[[0,offset],[bend,offset],[bend+3,offset-3],[end-2.4,offset-3],[end,offset-.6]];
      line(run,'#123b35',.30);line(run,lane%3===0?'#ba9560':'#629477',.156);
      via(0,offset,.143);via(end,offset-.6,.145);
    }
    c.restore();
  }
  if(locatePockets)locateUnusedLaminate(canvas,pockets);
  for(const {x,z,w,h,long,short,seed,vertical} of pockets){
    if(!visible(x,z,w,h))continue;
    c.save();
    c.translate(x+(vertical?w:0),z);
    if(vertical)c.rotate(Math.PI/2);
    const length=long/4,height=short/4;
    if(long===8){
      // A pair of silver-ended lands with a short trace out to a probe pad.
      line([[.28,.70],[.76,.70],[1.04,.42],[1.64,.42]],'#719482',.13);
      c.fillStyle='#a79572';c.fillRect(.22,.47,.30,.43);
      via(1.62,.42,.16);
    }else{
      const lanes=long===28?4:3,pitch=(height-.70)/(lanes+1);
      for(let pin=0;pin<lanes;pin++){
        const z=.27+pin*pitch,start=.25+pin*.13,bend=length*(.25+.07*(seed%4))+pin*.09;
        const jog=height*.24,end=length-.30-pin*.18;
        line([[start,z],[bend,z],[bend+jog,z+jog],[end,z+jog]],
          pin===0 && seed%3===0?'#b19a72':pin%2?'#608a74':'#487e6d',pin===0?.16:.12);
        c.fillStyle=pin%2?'#899c81':'#b19a72';c.fillRect(start-.08,z-.095,.26,.19);
        via(end,z+jog,.125);
      }
    }
    c.restore();
  }
  // Service-side copper artwork sits under the footpaths, with the open end facing the terminal.
  function servicePrint(x,z,motif){
    if(!visible(x-4,z-2,8,4))return;
    c.save();c.translate(x,z);
    outline(-3.65,-1.05,7.3,2.10,.35);
    c.fillStyle='#15473f';c.fill();
    c.save();c.clip();
    const copper='#bd9968',trace='#68967a',ink='#a9b89a';
    line([[-3.45,.68],[-3.45,-.51],[-3.08,-.88],[-1.98,-.88]],ink,.075);
    line([[2.22,.87],[3.04,.87],[3.44,.47],[3.44,-.23]],ink,.075);
    if(motif==='tracks'){
      // Three tracks open into separate readout lines; their termini form a staggered comb.
      for(let i=0;i<3;i++){
        const radius=.33+i*.23,angle=-.82;
        const px=-1.72+radius*Math.cos(angle),py=radius*Math.sin(angle);
        c.beginPath();c.arc(-1.72,0,radius,.45,2*Math.PI+angle);
        c.strokeStyle=i===1?copper:trace;c.lineWidth=.12;c.stroke();
        const end=1.65+i*.34;
        line([[px,py],[.38+i*.24,py],[.84+i*.24,py+.46],[end,py+.46]],c.strokeStyle,.12);
        via(end,py+.46,.135);
      }
      disc(-1.72,0,.14,'#aab29a');
    }else if(motif==='contacts'){
      for(let i=0;i<8;i++){
        const px=-2.68+i*.69,shift=i%2*.24;
        line([[px,-.76+shift],[px,.07],[px+.24,.31],[px+.24,.64]],trace,.13);
        c.fillStyle=i%4===0?'#d2ad75':'#a48f67';
        c.fillRect(px-.17,-.77+shift,.34,.56);via(px+.24,.64,.13);
      }
    }else if(motif==='die'){
      for(const side of [-1,1])for(let i=0;i<3;i++){
        const y=(i-1)*.36,end=side*(2.21+.28*i);
        line([[side*.63,y],[side*1.16,y],[side*1.49,y+(i-1)*.33],[end,y+(i-1)*.33]],i===1?copper:trace,.125);
        via(end,y+(i-1)*.33,.13);
      }
      outline(-.62,-.62,1.24,1.24,.20);c.strokeStyle=ink;c.lineWidth=.10;c.stroke();
      for(const px of [-.32,.06])for(const py of [-.32,.06]){
        c.fillStyle='#b9a276';c.fillRect(px,py,.26,.26);
      }
    }else{
      for(let i=0;i<2;i++){
        const y=-.46+i*.42;
        line([[-2.74,y],[-1.7,y],[-1.23,y+.47],[-.53,y+.47],[-.06,y],[.58,y],
          [1.05,y+.47],[2.34,y+.47]],i?trace:copper,.13);
        via(-2.74,y,.15);via(2.34,y+.47,.15);
      }
    }
    c.restore();c.restore();
  }
  const prints={disk:'tracks',cpu:'die',gpu:'die',ram:'contacts',bios:'contacts',psu:'tracks',keys:'pair',net:'pair'};
  for(const n of nodes)servicePrint(n.x-1.45,n.z+4.87,prints[n.id]);
  servicePrint(-7.2,36.6,'pair');
  // Small gold contact fingers at intervals along the outside of straight walkways.
  // Draw these first so junctions and service tiles naturally cover the back of a contact.
  for(const cell of cells){
    const z=Math.floor(cell/128)-48,x=cell%128-60;
    if(!visible(x-1,z-1,3,3) || (Math.abs(x+3*z)%9)!==0)continue;
    for(const [outside,along,turn] of [[-128,1,0],[1,128,1],[128,1,2],[-1,128,3]]){
      if(cells.has(cell+outside) || !cells.has(cell+along) || !cells.has(cell-along))continue;
      c.save();c.translate(x+.5,z+.5);c.rotate(turn*Math.PI/2);
      for(let i=-1;i<=1;i++){
        const px=i*.24;
        c.fillStyle='#476658';c.fillRect(px-.088,-.84,.176,.38);
        c.fillStyle='#b89c6f';c.fillRect(px-.058,-.77,.116,.27);
      }
      c.restore();
    }
  }
  // Warm ceramic service tiles. Only exposed edges receive copper edging.
  for(const cell of cells){
    const z=Math.floor(cell/128)-48,x=cell%128-60;
    if(!visible(x-.1,z-.1,1.2,1.2))continue;
    c.fillStyle='#4a5a54';c.fillRect(x-.01,z-.01,1.02,1.02);
    for(const [offset,ax,az,bx,bz] of [[-128,0,0,1,0],[128,0,1,1,1],[-1,0,0,0,1],[1,1,0,1,1]]){
      if(!cells.has(cell+offset))line([[x+ax,z+az],[x+bx,z+bz]],'#b39060',.15);
    }
  }
  for(const [i,n] of nodes.entries()){
    if(!visible(n.x-12,n.z-7,24,12))continue;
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
}

// Fit secondary circuits into the negative space of the actual copper artwork.
function locateUnusedLaminate(canvas,pockets){
  const samples=4,mask=document.createElement('canvas');
  mask.width=width*samples;mask.height=depth*samples;
  const ctx=mask.getContext('2d');
  ctx.drawImage(canvas,0,0,mask.width,mask.height);
  const pixels=ctx.getImageData(0,0,mask.width,mask.height).data;
  const stride=mask.width,used=new Uint8Array(stride*mask.height);
  for(let i=0;i<used.length;i++){
    const r=pixels[4*i],g=pixels[4*i+1],b=pixels[4*i+2];
    used[i]=Number(r>48 || g>98 || b>84);
  }

  function fits(x,y,w,h){
    if(x+w>stride || y+h>mask.height)return false;
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)if(used[j*stride+i])return false;
    return true;
  }
  // Sizes are in quarter cells. Try substantial runs first, then small footprints in leftover slivers.
  for(const [long,short] of [[28,10],[16,7],[8,5]]){
    for(let y=0;y<=mask.height-short;y+=2)for(let x=(y%4)/2;x<=stride-short;x+=2){
      const seed=(Math.imul(x+1,73856093)^Math.imul(y+1,19349663))>>>0;
      let vertical=!!(seed&4);
      let w=vertical?short:long,h=vertical?long:short;
      if(!fits(x,y,w,h)){
        vertical=!vertical;[w,h]=[h,w];
        if(!fits(x,y,w,h))continue;
      }
      for(let j=y;j<y+h;j++)used.fill(1,j*stride+x,j*stride+x+w);
      pockets.push({x:x/samples-width/2,z:y/samples-depth/2,w:w/samples,h:h/samples,
        long,short,seed,vertical});
    }
  }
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
