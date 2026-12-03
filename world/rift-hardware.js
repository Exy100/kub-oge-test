import * as THREE from '../vendor/three.module.js';
import { brushedFinish } from './forge-finishes.js?v=2';

function chamferedLoop(cx,cy,width,height,cut){
  const x=width/2,y=height/2;
  return [[-x+cut,-y],[x-cut,-y],[x,-y+cut],[x,y-cut],[x-cut,y],[-x+cut,y],[-x,y-cut],[-x,-y+cut]]
    .map(([dx,dy])=>new THREE.Vector2(cx+dx,cy+dy));
}

function castPlate(shape,depth,bevel){
  return new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1});
}

// Both castings and the four-socket frame use the same workshop reflection.
export function fitRiftHardware(scene,gate,tray,reflection){
  const bronze=brushedFinish(0xb08a7d,.63,.37,reflection);
  bronze.envMapIntensity=.50;
  bronze.map.wrapS=bronze.map.wrapT=THREE.RepeatWrapping;
  const fasteners=bronze.clone();
  fasteners.flatShading=true;
  fasteners.roughness=.30;
  fasteners.color.multiply(new THREE.Color(0xd7c5be));
  const placements=[];
  function fit(geometry,x,y,z,tilt=0){
    const mesh=new THREE.Mesh(geometry,bronze);
    mesh.position.set(x,y,z);mesh.rotation.x=tilt;
    mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
    return mesh;
  }

  // Fold each strap around the outside edge of its stone half. The inside
  // return is open and the raised shoe takes the load of the captive bolt.
  const shoe=castPlate(new THREE.Shape(chamferedLoop(0,0,.37,.215,.046)),.038,.012);
  // The raised basalt plates reach .62 cells behind the gate centre.
  // Leave the inner lip seated in the rock and carry the outer face past that relief.
  const rearDepth=.65,frontDepth=.53;
  for(const side of [-1,1]){
    const x=gate.x+(side<0?-1.63:1.76),y=side<0?1.24:1.73;
    const width=side<0?1.70:1.48;
    const strap=new THREE.Shape([
      [-.30,-frontDepth],[.12,-.52],[.31,-.30],[.33,-.13],[.32,.20],[.20,.50],[.075,rearDepth],[-.30,rearDepth],
      [-.30,.446],[.055,.446],[.15,.37],[.255,.175],[.255,-.16],[.235,-.28],[.087,-.446],[-.30,-.446]
    ].map(([u,v])=>new THREE.Vector2(side*u*width,v)));
    fit(castPlate(strap,.145,.015),x,y-.073,gate.z,-Math.PI/2).name='rift-strap';
    for(const face of [-1,1]){
      const shoeX=x-side*.14;
      const surfaceZ=gate.z+face*(face>0?frontDepth:rearDepth);
      fit(shoe,shoeX,y,surfaceZ+face*.005,face>0?0:Math.PI).name='rift-bolt-shoe';
      placements.push([shoeX,y,surfaceZ+face*.05,face*Math.PI/2,.101]);
    }
  }

  // One perforated casting keeps the highlights continuous across the four wells.
  const grille=new THREE.Shape(chamferedLoop(0,0,1.87,1.87,.095));
  for(const x of [-.43,.43])for(const z of [-.43,.43]){
    grille.holes.push(new THREE.Path(chamferedLoop(x,z,.746,.746,.048).reverse()));
  }
  fit(castPlate(grille,.11,.017),tray.x,.352,tray.z,-Math.PI/2);
  for(const x of [-.844,.844])for(const z of [-.844,.844]){
    placements.push([tray.x+x,.479,tray.z+z,0,.049]);
  }
  const lug=castPlate(new THREE.Shape(chamferedLoop(0,0,.165,.224,.033)),.028,.01);
  for(const x of [-.67,.67]){
    fit(lug,tray.x+x,.132,tray.z+1.023);
    placements.push([tray.x+x,.133,tray.z+1.058,Math.PI/2,.055]);
  }

  // Turned flange, hexagonal head and inset drive share one instanced draw.
  // The stepped profile runs from the underside to the floor of the recess.
  const profile=[[.92,0],[1,.075],[1,.17],[.91,.23],[.71,.23],[.71,.43],
    [.61,.53],[.34,.53],[.27,.46],[.27,.28],[0,.28]];
  const head=new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),6);
  const batch=new THREE.InstancedMesh(head,fasteners,placements.length);
  batch.name='rift-bolt';
  const washer=bronze.clone();
  washer.color.setHex(0xb89985);washer.roughness=.30;
  const collar=new THREE.LatheGeometry([[.65,0],[1.09,0],[1.15,.055],[1.13,.12],[1.07,.17],[.68,.17]]
    .map(([r,h])=>new THREE.Vector2(r,h)),20);
  const washers=new THREE.InstancedMesh(collar,washer,placements.length);
  washers.name='rift-washer';
  const pose=new THREE.Object3D();
  placements.forEach(([x,y,z,tilt,r],i)=>{
    pose.position.set(x,y,z);pose.rotation.set(tilt,.14,0,'XYZ');pose.scale.setScalar(r);
    pose.updateMatrix();washers.setMatrixAt(i,pose.matrix);
    pose.translateY(.12*r);
    pose.updateMatrix();batch.setMatrixAt(i,pose.matrix);
  });
  for(const mesh of [washers,batch]){
    mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
  }
}
