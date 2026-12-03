import * as T from '../vendor/three.module.js';

import {createQuestMark} from './quest-mark.js';

function sunGlint(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d');
  const halo=ctx.createRadialGradient(48,48,0,48,48,46);
  halo.addColorStop(0,'rgba(255,255,230,1)');
  halo.addColorStop(.24,'rgba(255,232,158,.65)');
  halo.addColorStop(1,'rgba(255,208,114,0)');
  ctx.fillStyle=halo;ctx.fillRect(0,0,96,96);
  ctx.fillStyle='#fff9df';ctx.beginPath();
  ctx.moveTo(48,4);ctx.quadraticCurveTo(50,44,86,48);
  ctx.quadraticCurveTo(51,51,48,92);ctx.quadraticCurveTo(45,52,10,48);
  ctx.quadraticCurveTo(45,44,48,4);ctx.fill();
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,rotation:.24,
    blending:T.AdditiveBlending}));
}

// Local +Z faces the path from the gate. The eastern awning shelters the sample crate.
export function buildFieldCamp({island,box,obstacles,x,z}){
  const root=new T.Group();
  root.position.set(x,0,z);root.name='expedition-camp';island.add(root);
  const loader=new T.TextureLoader();
  function texture(file,color=true){
    const map=loader.load('assets/meteor/camp/'+file+'.webp');
    if(color)map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    return map;
  }
  const finish=(color,options={})=>new T.MeshStandardMaterial({color,roughness:.91,...options});
  const canvas=finish(0xffffff,{map:texture('canvas'),bumpMap:texture('weave',false),bumpScale:.012,side:T.DoubleSide});
  const binding=finish(0x616344,{side:T.DoubleSide}),poles=finish(0xa88c60,{map:texture('ash')});
  const boards=finish(0xffffff,{map:poles.map}),cord=finish(0x96825f),iron=finish(0x46504a,{metalness:.48});
  const paper=finish(0xe4d4a2),cover=finish(0x48553e),pencil=finish(0xbd9141);
  const stamp=finish(0xffffff,{map:texture('journal'),side:T.DoubleSide});
  const vec=(x,y,z)=>new T.Vector3(x,y,z);
  const cube=new T.BoxGeometry(1,1,1),cylinder=new T.CylinderGeometry(1,1,1,10);
  const batches=new Map();
  function solid(shape,material,center,scale,rotation=new T.Quaternion()){
    let byMaterial=batches.get(shape);
    if(!byMaterial)batches.set(shape,byMaterial=new Map());
    if(!byMaterial.has(material))byMaterial.set(material,[]);
    byMaterial.get(material).push(new T.Matrix4().compose(center,rotation,scale));
  }
  function block(cx,cy,cz,w,h,d,m){
    solid(cube,m,vec(cx,cy,cz),vec(w,h,d));
  }
  function rod(a,b,r,m){
    const direction=b.clone().sub(a);
    solid(cylinder,m,a.clone().lerp(b,.5),vec(r,direction.length(),r),
      new T.Quaternion().setFromUnitVectors(vec(0,1,0),direction.normalize()));
  }
  function surface(name,material,cols,rows,sample){
    const positions=[],uv=[],indices=[];
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows,p=sample(u,v);
      positions.push(p.x,p.y,p.z);uv.push(u,1-v);
      if(i && j){
        const c=j*(cols+1)+i,a=c-cols-2;
        indices.push(a,a+1,c,a,c,c-1);
      }
    }
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geom.setIndex(indices);geom.computeVertexNormals();
    const mesh=new T.Mesh(geom,material);
    mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
    return mesh;
  }

  const halfLength=1.62;
  const ridge=u=>2.77-.085*Math.sin(Math.PI*u);
  for(const side of [-1,1]){
    const slope=(u,v)=>{
      const folds=.036*Math.sin(5*Math.PI*u+.6*v)*Math.sin(Math.PI*v);
      return vec(side*(1.45*v+folds),ridge(u)*(1-v)+.008*v-.055*Math.sin(Math.PI*v),halfLength*(1-2*u));
    };
    surface('camp-flysheet',canvas,18,7,slope);
    surface('camp-skirt',binding,18,2,(u,v)=>{
      const p=slope(u,.915+.085*v);p.x+=side*.008;return p;
    });
  }
  // Sloping side extension, tensioned at the posts with a little sag between them.
  const awning=(u,v)=>{
    const sag=Math.sin(Math.PI*u);
    return vec(.54+2.10*v,2.04-.27*v-.078*sag-.095*Math.sin(Math.PI*v),
      (1-2*u)*(1.54+.08*v));
  };
  surface('camp-side-awning',canvas,16,8,awning);
  surface('camp-awning-hem',binding,16,2,(u,v)=>{
    const p=awning(u,1);p.y-=v*(.05+.02*Math.sin(Math.PI*u));return p;
  });
  // A closed rear and two tied-back door leaves around a genuinely open entrance.
  surface('camp-rear',canvas,8,6,(u,v)=>vec((2*u-1)*(1-v)*1.42,.008+2.75*v,-1.605));
  for(const side of [-1,1]){
    surface('camp-door-flap',canvas,7,12,(u,v)=>{
      const outer=1.42*(1-v),gather=.65*(1-.67*Math.exp(-((v-.38)**2)/.012))*(1-v);
      return vec(side*(outer-gather*u),.01+2.73*v,1.615+.055*Math.sin(u*4*Math.PI)*(1-v));
    });
    rod(vec(side*.83,1.09,1.66),vec(side*.94,1.14,1.66),.03,binding);
  }
  for(const end of [-1,1]){
    const front=end*halfLength;
    for(const side of [-1,1]){
      rod(vec(side*1.47,.05,front),vec(-side*.065,2.87,front),.038,poles);
      const peg=vec(side*1.97,.13,front+end*.37);
      rod(vec(side*1.41,.18,front),peg,.012,cord);
      rod(peg.clone().add(vec(.04,-.13,.04)),peg.clone().add(vec(-.03,.12,-.03)),.035,poles);
    }
    const top=vec(2.64,1.79,front);
    rod(vec(2.64,.02,front),top,.045,poles);
    rod(top,vec(3.05,.09,front+.46*end),.012,cord);
    rod(vec(3.05,0,front+.46*end),vec(3.1,.21,front+.50*end),.032,poles);
    for(const h of [1.68,1.715,1.75])rod(vec(2.64,h,front),vec(2.64,h+.023,front),.052,cord);
  }
  rod(vec(0,2.72,-1.7),vec(0,2.72,1.7),.048,poles);
  block(0,.033,0,2.8,.055,3.18,binding);
  // Rolled wool blanket in the shaded rear of the shelter.
  const wool=finish(0x53685e);
  rod(vec(-.63,.18,-.94),vec(.28,.18,-.94),.15,wool);
  for(const dx of [-.46,.12])rod(vec(dx,.18,-.94),vec(dx+.043,.18,-.94),.157,cord);
  // Closed sample crate under the leading corner of the awning.
  const bx=2.01,bz=1.19;
  box(x+bx,.385,z+bz,1.01,.77,.73,boards,true);
  for(let j=0;j<5;j++)block(bx-.48+j*.24,.785,bz,.232,.065,.81,boards);
  for(const side of [-1,1]){
    const front=bz+side*.378;
    for(const h of [.12,.67])block(bx,h,front,1.06,.105,.056,poles);
    for(const dx of [-.464,.464]){
      block(bx+dx,.39,front,.081,.67,.061,poles);
      for(const h of [.12,.67])rod(vec(bx+dx,h,front),vec(bx+dx,h,front+side*.037),.021,iron);
    }
  }
  // Page edges, spine, bookmark, elastic and a curled corner on the cloth cover.
  block(bx,.833,bz,.51,.027,.62,cover);
  block(bx,.885,bz,.484,.083,.596,paper);
  for(const h of [.86,.884,.906])block(bx+.005,h,bz,.48,.003,.599,cord);
  block(bx-.245,.886,bz,.032,.112,.60,cover);
  block(bx+.12,.853,bz+.322,.054,.007,.095,binding);
  const journal=surface('field-journal',stamp,12,14,(u,v)=>{
    const curl=Math.max(0,(u+v-1.72)/.28);
    return vec(bx+(u-.5)*.515,.933+.047*curl*curl,bz+(v-.5)*.623-.016*curl);
  });
  block(bx+.17,.937,bz,.027,.012,.627,binding);
  // Brass clasp on the cover strap, with two pins and a dark inset keyway.
  const brass=finish(0xba9252,{metalness:.48,roughness:.43});
  block(bx+.17,.947,bz-.06,.096,.022,.106,brass);
  block(bx+.17,.960,bz-.055,.017,.006,.037,iron);
  for(const dx of [-.032,.032])rod(vec(bx+.17+dx,.958,bz-.09),vec(bx+.17+dx,.964,bz-.09),.006,paper);
  const pencilStart=vec(bx-.18,.95,bz+.19),pencilEnd=vec(bx+.19,.95,bz+.13);
  rod(pencilStart,pencilEnd,.012,pencil);
  const tip=pencilStart.clone().sub(pencilEnd).normalize();
  solid(new T.ConeGeometry(.012,.036,8),paper,pencilStart.clone().addScaledVector(tip,.018),
    vec(1,1,1),new T.Quaternion().setFromUnitVectors(vec(0,1,0),tip));
  rod(pencilStart.clone().addScaledVector(tip,.032),pencilStart.clone().addScaledVector(tip,.039),.003,iron);
  for(const [shape,materials] of batches)for(const [material,matrices] of materials){
    const mesh=new T.InstancedMesh(shape,material,matrices.length);
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
    mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
  }
  obstacles.push(...root.children.filter(mesh=>!mesh.isInstancedMesh));
  // Movement uses axis-aligned proxies; rays hit the visible canvas and frame.
  for(const [cx,cy,cz,w,h,d] of [[-1.09,.65,0,.6,1.30,3.17],[1.09,.65,0,.6,1.30,3.17],
    [0,1.1,-1.57,2.60,2.2,.09],
    [2.64,.88,halfLength,.09,1.76,.09],[2.64,.88,-halfLength,.09,1.76,.09]]){
    box(x+cx,cy,z+cz,w,h,d,binding,true).visible=false;
  }
  root.updateMatrixWorld(true);
  journal.geometry.computeBoundingSphere();
  const position=journal.localToWorld(journal.geometry.boundingSphere.center.clone());
  const mark=createQuestMark(),glint=sunGlint();
  mark.name='journal-quest-mark';mark.position.set(bx,1.38,bz);mark.scale.setScalar(.59);
  glint.name='journal-sun-glint';
  mark.visible=glint.visible=false;
  root.add(mark,glint);
  let elapsed=0;
  return {position,updateCue(visible,dt,reduced){
    mark.visible=visible;
    glint.visible=false;
    if(!visible || reduced)return;
    elapsed=(elapsed+dt)%4.8;
    const progress=(elapsed-.7)/.9;
    if(progress<=0 || progress>=1)return;
    const light=Math.sin(Math.PI*progress)**2;
    glint.visible=true;
    glint.position.set(bx-.17+.31*progress,.956,bz+.02+.13*progress);
    glint.scale.setScalar(.07+.20*light);
    glint.material.opacity=.90*light;
  }};
}
