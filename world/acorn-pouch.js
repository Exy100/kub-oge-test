import * as THREE from '../vendor/three.module.js';

// A woven olive purse with an oak-leaf appliqué on each side of the seam.
function wovenCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#71753d';
  pen.fillRect(0,0,512,256);
  for (let y=0; y<256; y+=4) {
    pen.fillStyle = y%8 ? '#767a41' : '#646937';
    pen.fillRect(0,y,512,2);
    for (let x=y%8; x<512; x+=8) {
      pen.fillStyle = '#828448';
      pen.fillRect(x,y,3,2);
    }
  }
  for (const x of [64,192,320,448]) {
    pen.fillStyle = '#484f2c';
    pen.fillRect(x-2,0,4,256);
    for (let y=2; y<256; y+=12) {
      pen.fillStyle = '#cab275';
      pen.fillRect(x-1,y,2,6);
    }
  }
  for (const x of [0,256,512]) {
    pen.save();pen.translate(x,148);pen.rotate(.46);
    pen.beginPath();pen.moveTo(0,-39);
    for (const side of [1,-1]) {
      if (side<0) {pen.scale(-1,1);pen.moveTo(0,-39)}
      pen.bezierCurveTo(16,-40,9,-25,11,-24);
      pen.bezierCurveTo(26,-36,25,-12,14,-9);
      pen.bezierCurveTo(35,-17,23,6,12,10);
      pen.bezierCurveTo(27,8,14,25,2,27);
      pen.lineTo(0,34);pen.lineTo(0,-39);
    }
    pen.fillStyle='#cfaf58';pen.fill();
    pen.strokeStyle='#827336';pen.lineWidth=2;
    pen.beginPath();pen.moveTo(0,37);pen.lineTo(0,-30);
    for (const y of [-17,0,15]) {
      pen.moveTo(-13,y-9);pen.lineTo(0,y);pen.lineTo(13,y-9);
    }
    pen.stroke();pen.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=THREE.RepeatWrapping;
  return texture;
}

export function createAcornPouch() {
  const profile = [[.015,-.33],[.12,-.29],[.21,-.20],[.26,-.05],[.265,.06],[.22,.16],[.15,.21],[.09,.23]];
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x,y)),24),
    new THREE.MeshStandardMaterial({map:wovenCanvas(),roughness:.96}));
  body.name='acorn-pouch';
  function part(geometry,material,x,y,z) {
    const mesh=new THREE.Mesh(geometry,material);
    mesh.position.set(x,y,z);body.add(mesh);
    return mesh;
  }
  const leather=new THREE.MeshStandardMaterial({color:0x895033,roughness:.85,flatShading:true});
  const rim=new THREE.MeshStandardMaterial({color:0x985b33,roughness:.88});
  const cord=new THREE.MeshStandardMaterial({color:0xdab170,roughness:.94});
  const shell=part(new THREE.SphereGeometry(1,14,6,0,Math.PI*2,0,Math.PI/2),leather,0,.13,0);
  shell.scale.set(.27,.14,.27);
  // Staggered overlapping leather scales give the acorn cap its serrated edge.
  const scaleGeometry=new THREE.SphereGeometry(1,7,4);
  for(let row=0;row<2;row++){
    for(let i=0;i<10;i++){
      const a=(i+row*.5)*Math.PI/5, radius=row ? .177 : .245;
      const scale=part(scaleGeometry,i%3===0?rim:leather,Math.sin(a)*radius,row ? .225 : .145,Math.cos(a)*radius);
      scale.rotation.set(-.62,a,0,'YXZ');
      scale.scale.set(.094,.103,.033);
    }
  }
  // Two wound strands sit just below the leather cap and lead into the drawstring.
  for (const phase of [0,Math.PI]) {
    const points=Array.from({length:128},(_,i)=>{
      const a=i*Math.PI/64, twist=phase+a*20, radius=.262+.006*Math.cos(twist);
      return new THREE.Vector3(Math.sin(a)*radius,.078+.008*Math.sin(twist),Math.cos(a)*radius);
    });
    const loop=new THREE.CatmullRomCurve3(points,true);
    part(new THREE.TubeGeometry(loop,128,.009,5,true),phase===0?cord:rim,0,0,0);
  }
  const stem=part(new THREE.CylinderGeometry(.026,.04,.115,7),leather,.025,.306,0);
  stem.rotation.z=-.34;
  const tail=new THREE.CatmullRomCurve3([[.247,.078,.08],[.29,.11,.095],[.315,.035,.105],[.29,-.08,.105]]
    .map(([x,y,z])=>new THREE.Vector3(x,y,z)));
  part(new THREE.TubeGeometry(tail,10,.014,5,false),cord,0,0,0);
  part(new THREE.SphereGeometry(.031,8,5),rim,.29,-.08,.105);
  return body;
}
