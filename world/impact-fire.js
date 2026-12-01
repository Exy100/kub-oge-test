import * as THREE from '../vendor/three.module.js';

// Broad glowing base, narrow bent tip. The second, smaller tongue tilts away from the first.
function flameGeometry(){
  const positions=[],colors=[];
  const palette=[0xffe7a0,0xffba4c,0xff742c,0xde5230].map(hex=>new THREE.Color(hex));
  function tongue(x,z,height,width,lean){
    const rows=[[0,.48,0],[.2,1,.08],[.55,.55,-.22],[1,0,1]];
    const rings=rows.map(([h,r,bend])=>Array.from({length:5},(_,i)=>{
      const angle=i*Math.PI*2/5;
      return [x+width*r*Math.cos(angle)+lean*bend,h*height,z+width*r*Math.sin(angle)];
    }));
    function face(a,b,c,j,k,l){
      positions.push(...a,...b,...c);
      for(const index of [j,k,l])colors.push(...palette[index].toArray());
    }
    for(let j=0;j<rings.length-1;j++)for(let i=0;i<5;i++){
      const n=(i+1)%5, lo=rings[j], hi=rings[j+1];
      face(lo[i],hi[i],lo[n],j,j+1,j);
      if(j<rings.length-2)face(lo[n],hi[i],hi[n],j,j+1,j+1);
    }
  }
  tongue(-.025,0,1,.21,.17);
  tongue(.12,.065,.59,.12,.14);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  return geometry;
}

function noise(t,seed){
  const tick=Math.floor(t), f=t-tick;
  function value(i){return THREE.MathUtils.euclideanModulo(Math.sin(i*21.71+seed)*43875.219,1)}
  return THREE.MathUtils.lerp(value(tick),value(tick+1),f*f*(3-2*f));
}

export function impactFire(root,sites){
  const coal=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),new THREE.MeshBasicMaterial(),sites.length);
  const fire=new THREE.InstancedMesh(flameGeometry(),new THREE.MeshBasicMaterial({vertexColors:true}),sites.length);
  fire.name='meteor-flames';
  coal.name='meteor-embers';
  fire.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const pose=new THREE.Object3D(),tint=new THREE.Color();
  const dark=new THREE.Color(0xa43119),hot=new THREE.Color(0xffb149);
  const seed=Math.random()*1000;
  sites.forEach((point,i)=>{
    pose.position.copy(point);
    pose.rotation.set(0,i*2.4,0);
    pose.scale.set(.17,.057,.12);
    pose.updateMatrix();
    coal.setMatrixAt(i,pose.matrix);
    coal.setColorAt(i,dark);
  });
  coal.instanceColor.setUsage(THREE.DynamicDrawUsage);
  root.add(coal,fire);
  // The flame instances swell and bend above fixed anchors throughout their lives.
  coal.computeBoundingSphere();
  fire.boundingSphere=coal.boundingSphere.clone();
  fire.boundingSphere.radius+=1;
  function update(seconds,reduced){
    const t=reduced?0:seconds;
    sites.forEach((point,i)=>{
      const key=seed+i*57.3;
      const heat=THREE.MathUtils.smoothstep(noise(t*.52+i*.87,key),.18,.79);
      const flutter=noise(t*3.6,key+31);
      const size=.021+heat*(.54+.30*flutter);
      const lean=noise(t*2.3,key+17)-.5;
      pose.position.copy(point);
      pose.rotation.set(lean*.18,i*2.4,lean*.42);
      pose.scale.set(.34+.66*heat,size,.34+.66*heat);
      pose.updateMatrix();
      fire.setMatrixAt(i,pose.matrix);
      coal.setColorAt(i,tint.copy(dark).lerp(hot,.15+.70*heat+.12*flutter));
    });
    coal.instanceColor.needsUpdate=true;
    fire.instanceMatrix.needsUpdate=true;
  }
  update(0,true);
  return update;
}
