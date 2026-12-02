import * as T from '../vendor/three.module.js';
import { MEMORY_PULSE as pulse, pulsePosition } from '../catalog/memory-pulse.js';

function memorySurface(){
  const canvas=document.createElement('canvas'),size=128;
  canvas.width=pulse.columns*size;canvas.height=pulse.rows*size;
  const c=canvas.getContext('2d');
  for(let y=0;y<pulse.rows;y++)for(let x=0;x<pulse.columns;x++){
    c.save();c.translate(x*size,y*size);
    const glass=c.createLinearGradient(0,0,size,size);
    glass.addColorStop(0,'#227e688a');glass.addColorStop(.48,'#39c58365');glass.addColorStop(1,'#11614d99');
    c.fillStyle=glass;c.fillRect(2,2,124,124);
    c.lineWidth=1;c.strokeStyle='#a5ffd771';c.strokeRect(5.5,5.5,117,117);
    // Fine copper-board traces and six distinct address marks under the glass.
    for(let n=0;n<3;n++){
      const d=n*8;
      c.strokeStyle='#aeffcf74';c.beginPath();c.moveTo(10,78+d);c.lineTo(24+d,78+d);
      c.lineTo(45+d,57+d);c.lineTo(63+d,57+d);c.stroke();
      c.fillStyle='#c5f5c6';c.fillRect(63+d,56+d,2,2);
    }
    for(let n=0;n<3;n++){
      c.fillStyle=((y*pulse.columns+x)>>n)&1?'#b6ffd6':'#46796d';
      c.fillRect(84+n*8,108,5,3);
    }
    c.strokeStyle='#c1ffdf';c.lineWidth=3;
    for(let i=0;i<4;i++){
      c.beginPath();c.moveTo(9,24);c.lineTo(9,9);c.lineTo(24,9);c.stroke();
      c.translate(size,0);c.rotate(Math.PI/2);
    }
    c.restore();
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}

export function buildMemoryPulse(parent){
  const field=new T.Group();field.name='memory-field';parent.add(field);
  function floor(width,depth,material,height){
    const mesh=new T.Mesh(new T.PlaneGeometry(width,depth),material);
    mesh.rotation.x=-Math.PI/2;mesh.position.set(0,height,pulse.rows/2);field.add(mesh);
    return mesh;
  }
  const tiles=floor(pulse.columns,pulse.rows,new T.MeshBasicMaterial({map:memorySurface(),transparent:true,depthWrite:false}),pulse.height);
  const wave=floor(pulse.columns-.055,.065,new T.MeshBasicMaterial({color:0xbcffda,transparent:true,depthWrite:false}),pulse.height+.009);
  const contact=new T.Mesh(new T.RingGeometry(.79,1,20),new T.MeshBasicMaterial({
    color:0xc3ffcb,transparent:true,depthWrite:false}));
  contact.rotation.x=-Math.PI/2;contact.position.set(0,pulse.height+.013,1.35);field.add(contact);
  const orb=new T.Mesh(new T.IcosahedronGeometry(.22,1),new T.MeshStandardMaterial({
    color:0x204a43,metalness:.35,roughness:.34,flatShading:true}));
  orb.name='memory-core';field.add(orb);
  const band=new T.TorusGeometry(.245,.023,5,32), mint=new T.MeshBasicMaterial({color:0x9effbf});
  for(const angle of [-.76,.76]){
    const hoop=new T.Mesh(band,mint);hoop.rotation.set(angle,.35,angle*.3);orb.add(hoop);
  }
  const trail=new T.InstancedMesh(new T.OctahedronGeometry(.058),mint,6);
  trail.frustumCulled=false;field.add(trail);
  const pose=new T.Object3D();
  function update(since,start,reduced){
    const u=since/pulse.flight,after=since-pulse.flight;
    orb.visible=u<1;trail.visible=orb.visible && !reduced;
    if(orb.visible){
      pulsePosition(orb.position,start,u);
      orb.rotation.y=reduced?0:5*u;
      if(trail.visible)for(let i=0;i<trail.count;i++){
        const t=u-(i+1)*.033;
        pulsePosition(pose.position,start,t);
        pose.scale.setScalar(t<0?0:1-i/trail.count);
        pose.updateMatrix();trail.setMatrixAt(i,pose.matrix);
      }
      if(trail.visible)trail.instanceMatrix.needsUpdate=true;
    }
    // A quiet address preview precedes execution. The crest runs across the
    // glass on impact, while all six cells are locked by the same command.
    const fade=Math.min(1,Math.max(0,(pulse.hold-after)/.35));
    tiles.material.opacity=(u<1?.18+.15*u:.78+(reduced?0:.22*Math.max(0,1-after/.4)))*fade;
    contact.visible=!reduced && after>=0 && after<.25;
    if(contact.visible){
      contact.scale.setScalar(.16+after*1.85);
      contact.material.opacity=.84*(1-after/.25);
    }
    wave.visible=!reduced && after>=0 && after<.28;
    if(wave.visible){
      const sweep=after/.28;
      wave.position.z=.034+(pulse.rows-.068)*sweep;
      wave.material.opacity=.94*(1-sweep*sweep);
    }
  }
  return {field,update};
}

export function clawBindings(hooks,geometry,material){
  return hooks.map((hook,i)=>{
    const cuff=new T.Group();
    cuff.position.set((i?1:-1)*.005,-.115,.025);
    for(let j=0;j<2;j++){
      const half=new T.Mesh(geometry,material);half.rotation.set(Math.PI/2,0,j*Math.PI);
      cuff.add(half);
    }
    hook.add(cuff);return cuff;
  });
}
