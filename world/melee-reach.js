import * as T from '../vendor/three.module.js';

const {smoothstep}=T.MathUtils;
const up=new T.Vector3(0,1,0);

// Contact is decided by combat. Hold that point during recoil so a weapon
// cannot follow a fleeing player or reach through cover after a miss.
export function createReach(){
  const pose={target:new T.Vector3(),extend:0,wind:0};
  let connected=false;
  return (progress,landed,clear,origin,player,reduced)=>{
    if(progress<1)connected=false;
    if(landed)connected=true;
    const t=landed?1:progress;
    pose.spin=smoothstep(t,0,1.62);
    pose.wind=smoothstep(t,0,.66)*(1-smoothstep(t,.66,1))*(reduced?.45:1);
    pose.extend=0;
    if(t<.66 || t>=1.62 || !clear || (t>=1 && !connected))return pose;
    if(t<=1){
      const distance=Math.hypot(player.x-origin.x,player.z-origin.z);
      // Meet the near side of the player's hull at chest height.
      pose.target.lerpVectors(player,origin,Math.min(1,.17/Math.max(distance,.01)));
      pose.target.y=player.y+.91;
    }
    pose.extend=smoothstep(t,.66,1)*(1-smoothstep(t,1,1.62));
    return pose;
  };
}

// A telescoping drive bridges the fixed shoulder and the moving tool.
// Only the exposed lengths of the tubes change, never the mesh of the tool.
export function pistonDrive(joint,tip,accent,mounts=[[0,0,0]]){
  const socket=joint.position.clone(),end=new T.Vector3(),delta=new T.Vector3();
  const sleeve=new T.CylinderGeometry(1,1,1,10);
  const parts=[[.115,0,.42,0x35404a],[.121,.37,.43,accent],[.089,.42,.73,0x82949d],
    [.098,.70,.75,0x263039],[.062,.74,1,0xc7d6d9]];
  const materials=parts.map(([,,,color])=>new T.MeshStandardMaterial({color,metalness:.52,roughness:.33}));
  const drives=mounts.map(mount=>{
    const group=new T.Group();joint.parent.add(group);group.name='melee-piston';group.visible=false;
    const offset=new T.Vector3(...mount);
    group.position.copy(socket).add(offset);
    parts.forEach(([radius,start,stop],i)=>{
      const tube=new T.Mesh(sleeve,materials[i]);
      tube.scale.set(radius,stop-start,radius);tube.position.y=(start+stop)/2;group.add(tube);
    });
    return {group,offset};
  });
  const edge=new T.Vector3(...tip);
  return reach=>{
    if(reach?.extend){
      joint.parent.worldToLocal(end.copy(reach.target));
      end.sub(delta.copy(edge).applyQuaternion(joint.quaternion));
      end.z=Math.max(socket.z,end.z);
      joint.position.lerp(end,reach.extend);
    }
    for(const {group,offset} of drives){
      delta.copy(offset).applyQuaternion(joint.quaternion).add(joint.position).sub(group.position);
      group.scale.y=delta.length();
      group.visible=group.scale.y>.12;
      if(group.visible)group.quaternion.setFromUnitVectors(up,delta.normalize());
    }
  };
}
