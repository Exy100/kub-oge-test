import * as T from '../vendor/three.module.js';

const {smoothstep,lerp}=T.MathUtils;
// The melee clock reaches 1 at 450 ms. Lock before the coil opens:
// a player walking at 4 cells/s has time to sidestep one full cell.
const LOCK=.20/.45,RELEASE=2/3;
const spine=[.53,.99,1.42,1.82,2.18,2.50,2.76,2.96];
const heights=[1,.84,.65,.47,.33,.23,.17,.13];

// Two forks from the outer gold pins, each with a white core and a blue sheath.
// Reuse the same buffers for every strike, including the short charge between pins.
function discharge(root){
  const shape=new T.BoxGeometry();
  const core=new T.InstancedMesh(shape,new T.MeshBasicMaterial({color:0xedffff}),16);
  const halo=new T.InstancedMesh(shape,new T.MeshBasicMaterial({
    color:0x109aff,transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }),16);
  core.name='worm-arc';halo.name='worm-arc-halo';
  core.frustumCulled=halo.frustumCulled=false;
  root.add(core,halo);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'),glow=ctx.createRadialGradient(32,32,0,32,32,32);
  glow.addColorStop(0,'#ffffff');glow.addColorStop(.17,'#9ffcffde');
  glow.addColorStop(.48,'#18bff55a');glow.addColorStop(1,'#088aff00');
  ctx.fillStyle=glow;ctx.fillRect(0,0,64,64);
  const spark=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),blending:T.AdditiveBlending,depthWrite:false}));
  spark.name='worm-contact';root.add(spark);
  const pose=new T.Object3D(),axis=new T.Vector3(0,0,1);
  const from=new T.Vector3(),to=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),delta=new T.Vector3();
  function pin(out,plug,side){
    return out.set(side*.345,.30,.50).applyQuaternion(plug.quaternion).add(plug.position);
  }
  function draw(plug,end,phase,strength,reduced){
    core.visible=halo.visible=strength>0;
    spark.visible=!!end && core.visible;
    if(!core.visible)return;
    if(end){
      spark.position.copy(end);spark.position.z-=.14;
      spark.scale.setScalar((reduced?.42:.84)*strength);
    }
    const step=reduced?0:Math.floor(phase*12);
    const width=(end?.032:.021)*strength;
    halo.material.opacity=.48*strength;
    let count=0;
    for(const side of [-1,1]){
      pin(from,plug,side);
      if(end)to.copy(end);
      else pin(to,plug,1);
      a.copy(from);
      for(let j=1;j<=8;j++){
        const u=j/8,k=Math.sin(Math.PI*u),seed=step*7+j*4.3+side;
        b.lerpVectors(from,to,u);
        b.y+=k*((end?.16:.07)*Math.sin(seed)+.07);
        if(end)b.x+=k*(side*.16+.12*Math.sin(seed*2.7));
        else b.z+=k*.06;
        delta.subVectors(b,a);
        pose.position.lerpVectors(a,b,.5);
        const length=delta.length();
        pose.quaternion.setFromUnitVectors(axis,delta.normalize());
        pose.scale.set(width,width,length+width);pose.updateMatrix();core.setMatrixAt(count,pose.matrix);
        pose.scale.set(width*2.6,width*2.6,length+width*2);pose.updateMatrix();halo.setMatrixAt(count++,pose.matrix);
        a.copy(b);
      }
      if(!end)break;
    }
    core.count=halo.count=count;
    core.instanceMatrix.needsUpdate=halo.instanceMatrix.needsUpdate=true;
  }
  return {draw,hide(){spark.visible=core.visible=halo.visible=false}};
}

export function createWormStrike({root,segments},sound){
  const plug=segments[0].parent,screen=plug.getObjectByName('worm-visor');
  const arc=discharge(root),target=new T.Vector3(),impact=new T.Vector3(),end=new T.Vector3();
  let locked=false,connected=false,previous=-1;
  function cancel(){
    if(previous>=0 && previous<1){
      sound.charge.stop();
      sound.swing.stop();
    }
    previous=-1;
    arc.hide();locked=connected=false;
  }
  cancel();
  function aim(progress,player){
    if(progress<0){cancel();return player}
    if(progress<LOCK){locked=connected=false}
    if(!locked)target.copy(player);
    locked=progress>=LOCK;
    return target;
  }
  function touches(player){
    return Math.hypot(player.x-target.x,player.z-target.z)<=.65 && Math.abs(player.y-target.y)<1.1;
  }
  // Apply on top of the freshly evaluated swimming pose. These same meshes
  // drive movement collisions, ray hits and the Antivirus claw.
  function pose(progress,landed,player,reduced){
    if(progress<0){cancel();return}
    // Trigger on phase crossings so slow frames and repeated poses never
    // replay a cue. The damage check alone authorises the electrical snap.
    const distance=Math.hypot(player.x-root.position.x,player.z-root.position.z);
    if(previous<0) sound.charge(distance);
    if(previous<RELEASE && progress>=RELEASE) sound.swing(distance);
    if(landed){
      connected=true;impact.copy(player);
      sound.impact(distance);
    }
    previous=progress;
    const release=smoothstep(progress,RELEASE,1);
    const recoil=1-smoothstep(progress,1.05,1.49);
    const coil=smoothstep(progress,0,RELEASE)*(1-release)*(reduced?.28:1);
    const intensity=reduced?.26:1;
    const reach=release*recoil*intensity;
    const range=Math.hypot(target.x-root.position.x,target.z-root.position.z);
    const tip=Math.max(.14,Math.min(4,range)-1.32);
    const lift=T.MathUtils.clamp(target.y-root.position.y,0,.72);
    plug.position.z=lerp(plug.position.z,tip,reach)-coil*.43;
    plug.position.y=lerp(plug.position.y,1.09+lift,reach)+coil*.16;
    plug.rotation.x+=.18*reach-.22*coil;
    screen.scale.y*=1-.38*coil;
    for(let i=0;i<spine.length;i++){
      const link=segments[i+1],u=i/7;
      const bend=Math.sin(u*Math.PI),curl=coil*(1-u);
      // The tail follows the returning head a fraction of a beat later.
      const delay=reduced?0:.12*u;
      const follow=release*(1-smoothstep(progress,1.05+delay,1.49+delay))*intensity;
      link.position.x=lerp(link.position.x,.09*bend,follow)+curl*.30*bend;
      link.position.y=lerp(link.position.y,heights[i]+lift*(1-u),follow)+curl*(.17+.20*bend);
      link.position.z=lerp(link.position.z,tip-spine[i],follow)-curl*(.25-.72*bend);
      link.rotation.x=lerp(link.rotation.x,-.15-.31*bend,follow)-curl*.18;
      link.rotation.y=lerp(link.rotation.y,0,follow)+curl*.28;
    }
    if(progress<1){
      arc.draw(plug,null,progress,smoothstep(progress,.06,LOCK),reduced);
    }else if(connected){
      root.worldToLocal(end.copy(impact));end.y+=1.02;
      end.z=Math.max(plug.position.z+.56,end.z-.22);
      arc.draw(plug,end,progress,1-smoothstep(progress,1.12,1.40),reduced);
    }else arc.hide();
  }
  return {aim,touches,pose,cancel};
}
