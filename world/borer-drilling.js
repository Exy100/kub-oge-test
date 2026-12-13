import {seekableClip} from '../audio/seekable-clip.js';
import * as T from '../vendor/three.module.js';

// Local +Z points towards the cooler. The planted auger touches the front
// of the top row of the die at (.11, .46) in the robot's frame.
export function createBorerDrilling(root){
  const group=new T.Group();
  group.name='borer-contact';group.visible=false;
  root.add(group);
  const material=new T.MeshBasicMaterial({toneMapped:false});
  const box=new T.BoxGeometry(),pose=new T.Object3D(),color=new T.Color();
  function batch(name,count){
    const mesh=new T.InstancedMesh(box,material,count);
    mesh.name=name;mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(mesh);
    return mesh;
  }
  const tip=[.11,.46];
  const paths=[
    [tip,[.04,.35],[.12,.25],[.03,.18],[.1,.07],[-.07,-.06],[-.04,-.2],[-.21,-.34],[-.16,-.46]],
    [tip,[.23,.39],[.32,.43],[.36,.33],[.49,.29]],
    [tip,[-.01,.42],[-.12,.49],[-.19,.39],[-.32,.42],[-.48,.29]],
    [[.03,.18],[-.09,.22],[-.24,.11],[-.39,.17],[-.5,.1]],
    [[.1,.07],[.21,.03],[.26,-.13],[.38,-.16],[.43,-.3]],
  ];
  const segments=[];
  paths.forEach((path,i)=>{
    const delay=[0,.12,.27,.49,.64][i];
    for(let j=1;j<path.length;j++){
      const [x,z]=path[j-1],dx=path[j][0]-x,dz=path[j][1]-z;
      segments.push({x,z,dx,dz,angle:-Math.atan2(dz,dx),length:Math.hypot(dx,dz),
        start:delay+(j-1)*(1-delay)/(path.length-1),rate:(path.length-1)/(1-delay)});
    }
  });
  const cracks=batch('borer-fissures',segments.length*2);
  for(let i=0;i<segments.length;i++){
    cracks.setColorAt(2*i,color.setHex(0x142e44));
    cracks.setColorAt(2*i+1,color.setHex(0x65fffa));
  }
  const spray=batch('borer-cuttings',22);
  for(let i=0;i<22;i++)spray.setColorAt(i,color.setHex([0xa4fffe,0x27e9ed,0xefffff,0x478f9b][i%4]));
  const {sound:audio,dispose}=seekableClip(new URL('../assets/audio/borer-drill.wav?v=2',import.meta.url));
  function pause(){if(!audio.paused)audio.pause()}
  function stop(){group.visible=false;pause()}
  function update(progress,seconds,distance,paused,reduced){
    if(progress==null){stop();return}
    group.visible=true;
    const gain=1-T.MathUtils.smoothstep(distance,5,27);
    if(paused || !gain)pause();
    else if(audio.readyState){
      audio.volume=.57*gain;
      // Game time is capped on slow frames. Rejoin the drill at its current depth.
      if(audio.paused){
        audio.currentTime=seconds;
        audio.play().catch(()=>{});
      }else if(!audio.seeking && audio.seekable.length && audio.seekable.end(0)>=seconds && Math.abs(audio.currentTime-seconds)>.24){
        audio.currentTime=seconds;
      }
    }
    let count=0;
    for(const {x,z,dx,dz,angle,length,start,rate} of segments){
      const u=T.MathUtils.clamp((progress-start)*rate,0,1);
      if(!u)continue;
      pose.rotation.set(0,angle,0);
      for(let k=0;k<2;k++){
        pose.position.set(x+dx*u/2,.011+k*.004,z+dz*u/2);
        pose.scale.set(length*u+.01,.005,k?.012:.039);
        pose.updateMatrix();cracks.setMatrixAt(count++,pose.matrix);
      }
    }
    cracks.count=count;cracks.instanceMatrix.needsUpdate=true;
    spray.visible=!reduced && !paused;
    if(!spray.visible)return;
    for(let i=0;i<22;i++){
      const c=seconds*(2.3+i%5*.31)+i*.618;
      const u=c%1,angle=i*2.4+Math.floor(c)*1.3;
      const shard=i%4===3,r=u*(shard?.48:.69+.12*(i%3));
      const size=(shard?.065:.022)*(1-u*u);
      pose.position.set(tip[0]+r*Math.sin(angle),.03+u*(1-u)*(1.3+.48*(i%4)),tip[1]+r*Math.cos(angle));
      pose.rotation.set(shard?c*6:2.8*u,angle,shard?angle:0,'YXZ');
      pose.scale.set(size,size*(shard?1:4),size);
      pose.updateMatrix();spray.setMatrixAt(i,pose.matrix);
    }
    spray.instanceMatrix.needsUpdate=true;
  }
  return {update,pause,stop,dispose};
}
