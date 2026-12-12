import * as THREE from '../vendor/three.module.js';

import { buildMeteor } from './meteor-monolith.js?v=10';

const turf = [0x92b570, 0x97b975, 0x9cbd78, 0x94b874, 0x9bbb76];
function addMeadowGrass(root,geo,center,meteor,width,depth){
  const sprigs=[];
  for(let i=1;i<=82;i++){
    const x=((i*.618034)%1-.5)*(width-2);
    const z=((i*.414214)%1-.5)*(depth-2);
    if(Math.hypot(x-meteor.x,(z-meteor.z)/.85)<5.5 || Math.hypot(x-6,z-6)<1.9) continue;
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

function impactRing(root,x,z){
  // A shallow bed of exposed loam rises into a broken roll of sod, then feathers into the meadow.
  const positions=[], colors=[];
  const sectors=36;
  const rings=[[1.15,.018],[2.65,.029],[3.87,.048],[4.47,.13],[4.91,.073],[5.44,.004]];
  const rim=rings.map(([radius,y],band)=>Array.from({length:sectors},(_,i)=>{
    const a=i*Math.PI*2/sectors;
    const r=radius*(1+.039*Math.sin(3*a+.8)+.045*Math.sin(7*a)+.021*Math.sin(11*a+band*.17));
    const heave=.8+.34*Math.cos(5*a)+.22*Math.sin(8*a);
    return [r*Math.cos(a),y*heave,r*.85*Math.sin(a)];
  }));
  const palette=[0x705741,0x837050,0x8a7754,0x8b9d65,0x98b275];
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<sectors;i++){
    const next=(i+1)%sectors;
    const points=[rim[j][i],rim[j][next],rim[j+1][next],rim[j+1][i]];
    for(const face of [[0,1,2],[0,2,3]]){
      const torn=j===3 && (i%7<2 || i%11===4);
      const color=new THREE.Color(torn?0x8b7655:palette[j])
        .multiplyScalar(.93+.07*Math.sin(i*1.81+j+face[1]*.6));
      for(const k of face){
        positions.push(...points[k]);
        colors.push(color.r,color.g,color.b);
      }
    }
  }
  // Torn lips expose the dark underside of the sod on the inward slope.
  function facet(a,b,c,tint){
    const color=new THREE.Color(tint);
    positions.push(...a,...b,...c);
    for(let j=0;j<3;j++) colors.push(color.r,color.g,color.b);
  }
  for(let i=0;i<sectors;i++){
    if((i*13)%17>8) continue;
    const a=i*Math.PI*2/sectors;
    const span=(.43+.15*Math.sin(i*5))*Math.PI*2/sectors;
    const radius=Math.hypot(rim[3][i][0],rim[3][i][2]/.85);
    const lift=.17+.055*Math.cos(i*7);
    const point=(angle,r,y)=>[r*Math.cos(angle),y,.85*r*Math.sin(angle)];
    const left=point(a-span,radius-.34,lift),right=point(a+span,radius-.27,lift+.023);
    const backL=point(a-span*.84,radius+.45,.092),backR=point(a+span*.91,radius+.39,.086);
    const footL=[left[0],.032,left[2]],footR=[right[0],.032,right[2]];
    facet(left,right,backR,0x91a465);facet(left,backR,backL,0x91a465);
    facet(footL,footR,right,0x68523b);facet(footL,right,left,0x796446);
    facet(footL,left,backL,0x826a49);facet(right,footR,backR,0x796446);
  }
  const surface=new THREE.BufferGeometry();
  surface.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  surface.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  surface.computeVertexNormals();
  const rimMesh=new THREE.Mesh(surface,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));
  rimMesh.name='meteor-impact-ring';
  rimMesh.receiveShadow=true;
  rimMesh.position.set(x,0,z);
  root.add(rimMesh);
  return rimMesh.material;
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
  const soil=impactRing(root,x,z);
  return buildMeteor(root,box,obstacles,x,z,soil);
}
