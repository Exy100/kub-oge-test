import * as THREE from '../vendor/three.module.js';

import { buildMeteor } from './meteor-monolith.js';

const turf = [0x92b570, 0x97b975, 0x9cbd78, 0x94b874, 0x9bbb76];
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
  return buildMeteor(root,box,obstacles,x,z);
}
