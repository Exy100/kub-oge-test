import * as T from '../vendor/three.module.js';
import { MEMORY_PULSE as pulse, pulsePosition } from '../catalog/memory-pulse.js?v=3';

const clamp01 = value => Math.min(1, Math.max(0, value));
const ease = value => { const t = clamp01(value); return t*t*(3-2*t) };

export function buildMemoryPulse(parent,maxRows=pulse.rows){
  const field=new T.Group();field.name='memory-field';parent.add(field);
  const map=new T.TextureLoader().load(new URL('../assets/meteor/magnetic-contact.webp',import.meta.url).href);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const face=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  function array(name,geometry,material){
    const mesh=new T.InstancedMesh(geometry,material,pulse.columns*maxRows);
    mesh.name=name;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    // These instances deploy from a thin line into the full six-cell rectangle.
    mesh.frustumCulled=false;
    field.add(mesh);
    return mesh;
  }
  const rims=array('contact-bases',new T.BoxGeometry(1,.045,1),
    new T.MeshStandardMaterial({color:0x4b473e,roughness:.62}));
  const plates=array('contact-plates',face,new T.MeshStandardMaterial({map,roughness:.62,metalness:.17}));
  plates.receiveShadow=true;
  const lamps=array('contact-indicators',new T.PlaneGeometry(.35,.065).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0x9fffd5}));
  const orb=new T.Group();
  const shell=new T.Mesh(new T.IcosahedronGeometry(.22,1),new T.MeshStandardMaterial({
    color:0x204a43,metalness:.35,roughness:.34,flatShading:true}));
  orb.name='memory-core';orb.add(shell);field.add(orb);
  const band=new T.TorusGeometry(.245,.023,5,32), mint=new T.MeshBasicMaterial({color:0x9effbf});
  for(const angle of [-.76,.76]){
    const hoop=new T.Mesh(band,mint);hoop.rotation.set(angle,.35,angle*.3);shell.add(hoop);
  }
  const trail=new T.InstancedMesh(new T.OctahedronGeometry(.058),mint,6);
  trail.frustumCulled=false;field.add(trail);
  const pose=new T.Object3D();
  function update(since,start,reduced,hold=pulse.hold,rows=pulse.rows,mistGround=false){
    const u=since/pulse.flight,after=since-pulse.flight;
    orb.visible=u<1;trail.visible=orb.visible && !reduced;
    if(orb.visible){
      pulsePosition(orb.position,start,u,rows);
      orb.rotation.y=reduced?0:5*u;
      if(trail.visible)for(let i=0;i<trail.count;i++){
        const t=u-(i+1)*.033;
        pulsePosition(pose.position,start,t,rows);
        pose.scale.setScalar(t<0?0:1-i/trail.count);
        pose.updateMatrix();trail.setMatrixAt(i,pose.matrix);
      }
      if(trail.visible)trail.instanceMatrix.needsUpdate=true;
    }
    lamps.visible=!mistGround;
    if(mistGround){plates.visible=rims.visible=false;return}
    const remaining=hold-after;
    rims.visible=plates.visible=after>=0;
    const closing=reduced?1:ease(after/.22)*ease(remaining/.28);
    const level=u<1?.24+.32*clamp01(u):reduced?1:.78+.22*(1-ease(after/.45));
    lamps.material.color.setHex(0xa2ffcf).multiplyScalar(level);
    rims.count=plates.count=lamps.count=pulse.columns*rows;
    for(let i=0;i<plates.count;i++){
      const x=i%pulse.columns-(pulse.columns-1)/2;
      const z=Math.floor(i/pulse.columns)+.5;
      // Expand in place at ground level; the centre strip also serves as the landing marker.
      pose.position.set(x,.023,z);
      pose.scale.set(1,1,.09+.91*closing);
      pose.updateMatrix();rims.setMatrixAt(i,pose.matrix);
      pose.position.y=.047;
      pose.updateMatrix();plates.setMatrixAt(i,pose.matrix);
      pose.position.y=.049;
      pose.scale.set(1,1,1);
      pose.updateMatrix();lamps.setMatrixAt(i,pose.matrix);
    }
    for(const mesh of [rims,plates,lamps])mesh.instanceMatrix.needsUpdate=true;
  }
  return {field,update,projectile:orb,shell};
}

// One bevelled brass jaw and inset status lens, shared across all ten wrists.
export function buildClampJaw(baked){
  const jaw=baked((piece,plate)=>{
    plate([[-.192,-.055],[-.168,-.079],[.168,-.079],[.192,-.055],
      [.192,.049],[.162,.076],[-.162,.076],[-.192,.049]],.116,.163,0xc79955,.009);
    for(const side of [-1,1]){
      piece(side*.171,0,.068,.051,.127,.133,0xac803f);
      piece(side*.149,.018,.178,.027,.027,.011,0x554839);
    }
    piece(0,0,.177,.237,.064,.013,0x383d36);
    piece(0,0,.186,.193,.030,.009,0xa2ffcf);
  });
  return jaw;
}

export function clawBindings(hooks,jaw){
  return hooks.map((hook,i)=>{
    const cuff=new T.Group();
    cuff.name='magnetic-clamp';
    cuff.position.set((i?1:-1)*.005,-.115,.025);
    const front=jaw.clone(),back=jaw.clone();
    // Cosmetic attachments must not enlarge the drone's combat hitbox.
    front.raycast=back.raycast=()=>{};
    back.rotation.y=Math.PI;
    cuff.add(front,back);
    cuff.visible=false;
    hook.add(cuff);
    return cuff;
  });
}

export function poseClamp(cuff,remaining,reduced){
  cuff.visible=remaining>0;
  if(!cuff.visible)return;
  const locked=reduced?1:ease((pulse.hold-remaining)/.18)*ease(remaining/.22);
  const gap=.10*(1-locked);
  cuff.children[0].position.z=gap;
  cuff.children[1].position.z=-gap;
}
