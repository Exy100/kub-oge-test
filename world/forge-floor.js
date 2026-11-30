import * as THREE from '../vendor/three.module.js';

function paintedSurface(width,height,paint,cutout=false){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  paint(canvas.getContext('2d'));
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  return new THREE.MeshStandardMaterial({map,roughness:.9,alphaTest:cutout ? .5 : 0});
}

function paintSlab(c){
  c.fillStyle='#566c74';c.fillRect(0,0,128,128);
  c.fillStyle='#aabdc9';c.fillRect(1,1,126,126);
  const face=c.createLinearGradient(0,0,100,128);
  face.addColorStop(0,'#899fb5');face.addColorStop(1,'#839aad');
  c.fillStyle=face;c.fillRect(2,2,124,124);
  c.fillStyle='#788d94';c.fillRect(2,125,124,1);
  for(const [x,y] of [[8,8],[120,120]]){
    c.fillStyle='#a8bac0';c.fillRect(x-2,y-1,4,4);
    c.fillStyle='#657c83';c.fillRect(x-2,y-2,4,4);
    c.fillStyle='#8399a0';c.fillRect(x-1,y-1,2,2);
  }
}

export function buildForgeSlabs(scene,geometry,center){
  // Keep the original island silhouette, including its inset corner tiles.
  const slabs=[];
  for(const [near,far,halfWidth] of [[-10.5,-8.5,9.5],[-8.5,8.5,11.5],[8.5,10.5,9.5]]){
    for(let z=near;z<far;z+=2)for(let x=-halfWidth;x<halfWidth;x+=2){
      const width=Math.min(2,halfWidth-x),depth=Math.min(2,far-z);
      slabs.push([x+width/2,z+depth/2,width,depth]);
    }
  }
  const floor=new THREE.InstancedMesh(geometry,paintedSurface(128,128,paintSlab),slabs.length);
  const tile=new THREE.Object3D(),tone=new THREE.Color();
  slabs.forEach(([x,z,width,depth],i)=>{
    tile.position.set(center+x,-.28,z);tile.scale.set(width,.55,depth);tile.updateMatrix();
    floor.setMatrixAt(i,tile.matrix);floor.setColorAt(i,tone.setScalar(.90+.025*((13*i)%5)));
  });
  floor.receiveShadow=true;scene.add(floor);
}

function paintDeck(c){
  c.fillStyle='#293d44';c.fillRect(0,0,512,384);
  c.strokeStyle='#6d8388';c.lineWidth=3;c.strokeRect(4,4,504,376);
  c.fillStyle='#354953';c.fillRect(10,10,492,364);
  // Fine staggered grip bars stop short of the indicator rail.
  c.strokeStyle='#435961';c.lineWidth=3;c.lineCap='round';c.beginPath();
  for(let row=0;row<13;row++)for(let col=0;col<16;col++){
    const x=21+col*29+(row%2)*10,y=22+row*23;
    c.moveTo(x,y+4);c.lineTo(x+8,y-3);
  }
  c.stroke();
  c.fillStyle='#1f3037';c.fillRect(22,326,468,35);
  c.fillStyle='#829293';c.fillRect(22,360,468,2);
  for(const x of [14,498])for(const y of [14,370]){
    c.fillStyle='#a39776';c.fillRect(x-2,y-2,4,4);
  }
}

// In plan view the channel leaves the tray, rounds the workshop wall and meets the offering pad.
function paintConduit(c){
  c.scale(96,96);
  const points=[[.3,.35],[.3,2.82],[.65,3.17],[5.05,3.17],[5.45,2.77],[5.45,1.05]];
  c.beginPath();points.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z));
  c.lineJoin='bevel';
  for(const [width,color] of [[.22,'#4c5f62'],[.17,'#b17f53'],[.095,'#d5a571'],[.031,'#a27954']]){
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  c.fillStyle='#726f63';
  for(const x of [1.05,2.30,3.55,4.80])c.fillRect(x,3.07,.045,.20);
}

export function buildForgeWorkFloor(scene){
  function panel(x,y,z,width,depth,material){
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,depth),material);
    mesh.rotation.x=-Math.PI/2;mesh.position.set(x,y,z);mesh.receiveShadow=true;scene.add(mesh);
  }
  panel(80,.010,-.44,4,3,paintedSurface(512,384,paintDeck));
  panel(85.2,.009,-.07,6,4,paintedSurface(576,384,paintConduit,true));
  const lights=new THREE.InstancedMesh(new THREE.PlaneGeometry(.32,.105),new THREE.MeshBasicMaterial(),8);
  lights.name='forge-floor-indicators';
  const lamp=new THREE.Object3D();lamp.rotation.x=-Math.PI/2;
  for(let i=0;i<8;i++){
    lamp.position.set(78.40+i*.44+(i>=4 ? .12 : 0),.013,.745);lamp.updateMatrix();lights.setMatrixAt(i,lamp.matrix);
  }
  scene.add(lights);
  const amber=new THREE.Color(0xffbd70),off=new THREE.Color(0x796756);
  let previous=-1;
  return slots=>{
    const mask=slots.reduce((bits,filled,i)=>bits | (Number(filled)<<i),0);
    if(previous===mask)return;
    for(let i=0;i<8;i++)lights.setColorAt(i,slots[i]?amber:off);
    lights.instanceColor.needsUpdate=true;previous=mask;
  };
}
