import * as THREE from '../vendor/three.module.js';

const turf = [0x92b570, 0x97b975, 0x9cbd78, 0x94b874, 0x9bbb76];
const outerRing = [[-.8,-.44],[-.05,-.75],[.75,-.5],[.96,.12],[.37,.72],[-.53,.68],[-.91,.15]];
const mantle = [0x38598e,0x397baf,0x314d96,0x3d57a1,0x4c69a6,0x467fae,0x39547f];
const core = [0x4cbeec,0x79e5ed,0x607ccf,0x718cdf,0x45b9dd,0x8ce8f1,0x5c8dcc];

// The staggered fracture cuts let broad dark faces break into thinner luminous facets.
function crystalGeometry() {
  const positions = [], colors = [];
  function triangle(a,b,c,hex) {
    positions.push(...a,...b,...c);
    const color = new THREE.Color(hex);
    for (let j=0;j<3;j++) colors.push(color.r,color.g,color.b);
  }
  const base = outerRing.map(([x,z])=>[x*.88,-.25,z*.88]);
  const fracture = outerRing.map(([x,z],i)=>[x+.14,1.04+(i%3)*.22,z-.12]);
  const crown = outerRing.map(([x,z],i)=>[x*.68+.57,3.12+(i%4)*.18,z*.72-.45]);
  const tip = [.97,4.45,-.63];
  for(let i=0;i<outerRing.length;i++){
    const j=(i+1)%outerRing.length;
    triangle(base[i],fracture[i],base[j],mantle[i]);
    triangle(base[j],fracture[i],fracture[j],mantle[j]);
    triangle(fracture[i],crown[i],fracture[j],core[i]);
    triangle(fracture[j],crown[i],crown[j],core[j]);
    triangle(crown[i],tip,crown[j],core[(i+2)%core.length]);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}

function addMeadowGrass(root,geo,center,meteor,width,depth){
  const sprigs=[];
  for(let i=1;i<=82;i++){
    const x=((i*.618034)%1-.5)*(width-2);
    const z=((i*.414214)%1-.5)*(depth-2);
    if(Math.hypot(x-meteor.x,z-meteor.z)<2.7 || Math.hypot(x-6,z-6)<1.9) continue;
    for(let j=0;j<3;j++){
      const angle=i+j*2.1;
      const height=.13+.12*(.5+.5*Math.sin(angle));
      sprigs.push([center+x+Math.cos(angle)*.09,z+Math.sin(angle)*.09,height,angle]);
    }
  }
  const grass=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({color:0x749956,roughness:1}),sprigs.length);
  const pose=new THREE.Object3D();
  sprigs.forEach(([x,z,h,a],i)=>{
    pose.position.set(x,h*.42,z);
    pose.rotation.set(Math.cos(a)*.35,a,Math.sin(a)*.35);
    pose.scale.set(.055,h,.034);
    pose.updateMatrix();
    grass.setMatrixAt(i,pose.matrix);
  });
  root.add(grass);
}

function addCrystalGlow(root,x,z) {
  // One soft, depth-tested halo shared by the shards, with no extra scene light.
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d');
  const light=ctx.createRadialGradient(32,32,0,32,32,32);
  light.addColorStop(0,'rgba(142,233,255,0.45)');
  light.addColorStop(.42,'rgba(95,202,254,0.23)');
  light.addColorStop(1,'rgba(89,186,255,0)');
  ctx.fillStyle=light;
  ctx.fillRect(0,0,64,64);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map,blending:THREE.AdditiveBlending,depthWrite:false}));
  glow.position.set(x+.6,2.65,z-.35);
  glow.scale.set(4,5.2,1);
  root.add(glow);
}

export function buildMeteorMeadow(root,geo,box,obstacles,location,width,depth) {
  const {center,meteor}=location;
  const columns=Math.ceil(width), rows=Math.ceil(depth);
  const floor=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({roughness:1}),columns*rows);
  const pose=new THREE.Object3D();
  for(let i=0;i<columns;i++) for(let j=0;j<rows;j++){
    const x=i-(columns-1)/2, z=j-(rows-1)/2;
    const left=Math.max(-width/2,x-.5), right=Math.min(width/2,x+.5);
    const near=Math.max(-depth/2,z-.5), far=Math.min(depth/2,z+.5);
    pose.position.set(center+(left+right)/2,-.28,(near+far)/2);
    pose.scale.set(right-left,.55,far-near);
    pose.updateMatrix();
    const index=i*rows+j;
    floor.setMatrixAt(index,pose.matrix);
    floor.setColorAt(index,new THREE.Color(turf[(i*7+j*3+Math.floor(i*j/9))%turf.length]));
  }
  floor.name='meadow-grass';
  floor.receiveShadow=true;
  root.add(floor);

  addMeadowGrass(root,geo,center,meteor,width,depth);
  const x=center+meteor.x, z=meteor.z;
  const stone=new THREE.DodecahedronGeometry(1);
  const bedMaterial=new THREE.MeshStandardMaterial({color:0x55586a,flatShading:true,roughness:.92});
  function fragment(dx,dz,size,height,angle){
    const rock=new THREE.Mesh(stone,bedMaterial);
    rock.position.set(x+dx,.03,z+dz);
    rock.scale.set(size,height,size*.76);
    rock.rotation.y=angle;
    rock.castShadow=rock.receiveShadow=true;
    root.add(rock);
  }
  fragment(0,0,1.65,.69,.4);
  for(let i=0;i<11;i++){
    const a=i*2.4, distance=1.12+((i*7)%5)*.24;
    fragment(Math.cos(a)*distance,Math.sin(a)*distance*.78,.19+(i%3)*.14,.16+(i%4)*.09,a);
  }
  const geometry=crystalGeometry();
  const mineral=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.26,metalness:.13,emissive:0x14456a,emissiveIntensity:.34});
  function shard(dx,dz,scale,tilt,turn){
    const mesh=new THREE.Mesh(geometry,mineral);
    mesh.position.set(x+dx,.16,z+dz);
    mesh.scale.setScalar(scale);
    mesh.rotation.set(0,turn,tilt);
    mesh.castShadow=true;
    mesh.name='meteor-crystal';
    root.add(mesh);
    obstacles.push(mesh);
  }
  shard(0,0,1,-.07,0);
  shard(-.58,.15,.50,.52,.32);
  shard(.45,.34,.38,-.67,-.27);
  addCrystalGlow(root,x,z);
  const collider=box(x+.22,1.9,z-.19,1.57,3.8,1.26,0x405569,true);
  collider.visible=false;
}
