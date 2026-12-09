import * as T from '../vendor/three.module.js';

const capacity=10, scatterTime=.85, assembleTime=.72;
const smooth=x=>x*x*(3-2*x);

// A single textured batch. The bevel highlight, internal streak and dark glass
// edge remain legible in daylight without rendering the scene through each shard.
function glassCloud(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  const wash=ctx.createLinearGradient(0,0,105,128);
  for(const [at,color] of [[0,'#e3fcff'],[.085,'#6edfff'],[.27,'#198dff'],[.43,'#0860df'],
    [.49,'#228ffe'],[.54,'#7ccfff'],[.57,'#207ff9'],[.85,'#0646c5'],[1,'#289fff']])wash.addColorStop(at,color);
  ctx.fillStyle=wash;ctx.fillRect(0,0,128,128);
  ctx.strokeStyle='#97dcff';ctx.lineWidth=3;ctx.strokeRect(2,2,124,124);
  ctx.strokeStyle='#deffff';ctx.beginPath();ctx.moveTo(5,53);ctx.lineTo(5,5);ctx.lineTo(86,5);ctx.stroke();
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const material=new T.MeshPhysicalMaterial({map,transparent:true,opacity:.79,roughness:.17,metalness:.07,
    clearcoat:1,clearcoatRoughness:.12,emissive:0x0836bf,emissiveIntensity:.23,depthWrite:false});
  const pieces=[];
  function layer(y,xs,zs){
    for(const x of xs)for(const z of zs){
      const i=pieces.length,angle=i*2.39996,reach=.45+.54*(.5+.5*Math.sin(i*7.37));
      pieces.push({x,y,z,dx:Math.cos(angle)*reach,dy:.25+.64*(.5+.5*Math.cos(i*3.51)),dz:Math.sin(angle)*reach,angle});
    }
  }
  for(const y of [.12,.36,.60])layer(y,[-.15,.15],[-.10,.10]);
  for(const y of [.84,1.08,1.32])layer(y,[-.36,-.12,.12,.36],[-.10,.10]);
  for(const y of [1.56,1.78])layer(y,[-.12,.12],[-.11,.11]);
  const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),material,pieces.length);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.name='player-glass-cubes';
  const pose=new T.Object3D();
  return {mesh,draw(spread,size,reduced){
    const drift=reduced?.25:1;
    pieces.forEach((p,i)=>{
      pose.position.set(p.x+p.dx*spread*drift,p.y+p.dy*spread*drift,p.z+p.dz*spread*drift);
      pose.rotation.set(spread*Math.cos(p.angle)*drift,spread*Math.sin(p.angle)*2*drift,spread*.65*drift);
      pose.scale.setScalar((.204+.015*Math.cos(i))*size);
      pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
    });
    mesh.instanceMatrix.needsUpdate=true;
  }};
}

export function createPlayerReturn({scene,player,setStability,returnToGate}){
  let remaining=capacity,quiet=0,elapsed=null,cloud,atGate=false;
  function reset(){
    remaining=capacity;quiet=0;elapsed=null;atGate=false;
    if(cloud)cloud.mesh.visible=false;
    setStability(remaining,capacity);
  }
  function hit(amount=1){
    if(elapsed!==null || (remaining<capacity && quiet<1))return;
    quiet=0;remaining=Math.max(0,remaining-amount);setStability(remaining,capacity);
    if(remaining)return;
    cloud??=glassCloud();
    if(!cloud.mesh.parent)scene.add(cloud.mesh);
    cloud.mesh.position.copy(player.position);cloud.mesh.rotation.y=player.rotation.y;
    cloud.mesh.visible=true;cloud.draw(0,1,false);elapsed=0;
  }
  function tick(dt,reduced){
    if(elapsed===null){
      quiet+=dt;
      if(remaining<capacity && quiet>=3){
        remaining++;quiet=remaining===capacity?0:quiet-1;setStability(remaining,capacity);
      }
      return;
    }
    elapsed+=dt;
    if(elapsed>=scatterTime && !atGate){
      returnToGate();atGate=true;cloud.mesh.position.copy(player.position);cloud.mesh.rotation.y=player.rotation.y;
    }
    if(elapsed>=scatterTime+assembleTime){reset();return}
    const t=atGate?1-(elapsed-scatterTime)/assembleTime:elapsed/scatterTime;
    cloud.draw(smooth(t),1-smooth(Math.max(0,(t-.52)/.48))*.97,reduced);
  }
  reset();
  return {hit,tick,reset,get active(){return elapsed!==null}};
}
