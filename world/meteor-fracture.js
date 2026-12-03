import * as T from '../vendor/three.module.js';

import {cutCrystalFace} from './cut-crystal-face.js';

// Project the fresh break onto the actual gate-facing facets, including their uneven depth.
export function buildMeteorFracture(island,x,z){
  const core=island.getObjectByName('meteor-crystal');
  core.updateWorldMatrix(true,false);
  const caster=new T.Raycaster();
  const origin=new T.Vector3(x-.64,1.48,z);
  function facePoint(u,v,depth){
    caster.set(new T.Vector3(origin.x+u,origin.y+v,z+4),new T.Vector3(0,0,-1));
    const hit=caster.intersectObject(core,true)[0];
    return new T.Vector3(u,v,hit.point.z-z+depth);
  }
  const root=new T.Group();root.name='sample-fracture';root.position.copy(origin);island.add(root);
  // A chipped corner rather than a raised perimeter. The cut traverses both the
  // dark skin and the inset luminous seams, which have separate geometries.
  const outline=[[-.53,.16],[-.38,-.23],[-.10,-.39],[.28,-.27],[.48,-.04],
    [.52,.17],[.19,.36],[-.22,.43]].map(([u,v])=>new T.Vector2(u,v));
  const path=[[.91,1.45],[.87,1.25],[.94,1.04],[.66,.78],[.71,.59],[.52,.36]]
    .map(([u,v])=>facePoint(u,v,.02));
  const edgePoints=outline.map(()=>[]);
  const coreOrigin=origin.clone().sub(core.position);
  for(const mesh of [core,...core.children])cutCrystalFace(mesh,outline,coreOrigin,edgePoints);
  const rim=edgePoints.map((points,i)=>{
    const a=outline[i];
    const dist=p=>(p.x-a.x)**2+(p.y-a.y)**2;
    return points.sort((p,q)=>dist(p)-dist(q)).filter((p,k,all)=>!k || p.distanceToSquared(all[k-1])>1e-10);
  });
  // Fit an inward cleavage plane to the surrounding crystal, retaining its slope.
  const slopeX=(rim[4][0].z-rim[0][0].z)/(outline[4].x-outline[0].x);
  const slopeY=(rim[7][0].z-rim[2][0].z-slopeX*(outline[7].x-outline[2].x))/(outline[7].y-outline[2].y);
  const depth=Math.min(...rim.flat().map(p=>p.z-slopeX*p.x-slopeY*p.y))-.065;
  const onPlane=p=>new T.Vector3(p.x,p.y,depth+slopeX*p.x+slopeY*p.y);
  const inner=outline.map((p,i)=>onPlane(p.clone().multiplyScalar([.7,.86,.63,.83,.81,.72,.84,.68][i])));
  const positions=[],colors=[],uv=[];
  function tri(a,b,c,tint){
    const color=new T.Color(tint);
    for(const v of [a,b,c]){positions.push(v.x,v.y,v.z);colors.push(color.r,color.g,color.b);uv.push(.50+.87*v.x,.50+.92*v.y-.10*v.x)}
  }
  const edgeColors=[0x745879,0xaa88ac,0xd0b1cf,0x9873aa,0xc1a2c9,0x7d5c89,0x9e82a6,0xb691ba];
  rim.forEach((line,i)=>{
    const j=(i+1)%rim.length;
    for(let k=1;k<line.length;k++)tri(line[k-1],line[k],inner[i],edgeColors[i]);
    tri(line.at(-1),inner[j],inner[i],edgeColors[i]);
  });
  const contour=inner.map(p=>new T.Vector2(p.x,p.y));
  // Each blow starts with a chipped shoulder, then narrows into a run-out.
  const strikes=[[-.17,.01,.30,.074,-.25],[.01,.055,.34,.086,-.35],[.19,-.004,.25,.066,-.40]];
  const holes=strikes.map(([x,y,length,width,angle])=>{
    const c=Math.cos(angle),s=Math.sin(angle);
    return [[-.50,.36],[-.20,.51],[.42,.45],[.50,.20],[.21,-.30],[-.06,-.54],[-.36,-.24]]
      .map(([u,v])=>new T.Vector2(x+c*u*width-s*v*length,y+s*u*width+c*v*length));
  });
  const points=contour.concat(...holes).map(onPlane);
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(contour,holes))tri(points[a],points[b],points[c],0xc6afd1);
  holes.forEach((hole,i)=>{
    const [a,b,c,d,e,f,g]=hole.map(onPlane);
    const heel=b.clone().lerp(d,.55),toe=g.clone().lerp(e,.55);
    heel.z-=strikes[i][3]*.79;toe.z-=.026;
    tri(a,b,heel,0x85678c);tri(b,c,heel,0x9e82a6);tri(c,d,heel,0xd6b6d6);
    tri(d,e,toe,0xcaabcd);tri(d,toe,heel,0xaf88b3);
    tri(e,f,toe,0xddc4de);tri(f,g,toe,0x856a8f);
    tri(g,a,heel,0x594361);tri(g,heel,toe,0x705777);
  });
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const mineral=core.material[1];
  const fresh=new T.TextureLoader().load(new URL('../assets/meteor/fresh-cleavage.webp',import.meta.url).href);
  fresh.colorSpace=T.SRGBColorSpace;fresh.anisotropy=4;
  const face=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,
    map:fresh,bumpMap:mineral.bumpMap,bumpScale:.019,roughness:.50,
    emissive:0x38253d,emissiveIntensity:.46}));
  face.name='chisel-marks';root.add(face);

  path.push(...rim.slice(5).flat(),...rim.slice(0,5).flat());
  const arcPositions=[];
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],steps=Math.ceil(a.distanceTo(b)/.045);
    const across=new T.Vector3(b.y-a.y,a.x-b.x,0).normalize().multiplyScalar(.026);
    for(let j=0;j<steps;j++){
      const p=a.clone().lerp(b,j/steps),q=a.clone().lerp(b,(j+1)/steps);
      for(const [v,s] of [[p,-1],[q,-1],[p,1],[p,1],[q,-1],[q,1]])
        arcPositions.push(v.x+across.x*s,v.y+across.y*s,v.z+.012);
    }
  }
  const ribbon=new T.BufferGeometry();
  ribbon.setAttribute('position',new T.Float32BufferAttribute(arcPositions,3));
  const glow=new T.MeshBasicMaterial({color:0xe5abff,transparent:true,depthWrite:false,side:T.DoubleSide});
  const arc=new T.Mesh(ribbon,glow);arc.name='sample-fracture-arc';arc.visible=false;root.add(arc);
  const position=origin.clone();position.z+=depth;
  const camera=new T.PerspectiveCamera(44,1,.04,100);
  camera.name='sample-inspection-view';
  let clock=0,remaining=0;
  return {position,face,get inspecting(){return remaining>0},inspect(){remaining=1.65},update(active,dt,reduced,discovered,moving){
    if(active)clock=(clock+dt)%5.4;
    const t=clock-.6;
    arc.visible=active && !discovered && !reduced && t>0 && t<1.5;
    if(arc.visible){
      ribbon.setDrawRange(0,6*Math.floor(arcPositions.length/18*Math.min(1,t/.87)));
      glow.opacity=Math.min(1,t/.12,(1.5-t)/.45)*.94;
    }
    remaining=active && !moving?Math.max(0,remaining-dt):0;
  },view(aspect){
    if(remaining<=0)return null;
    if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix()}
    camera.position.copy(position);
    camera.position.x+=.36;camera.position.y+=.08;
    camera.position.z+=1.92/Math.min(1,aspect);
    camera.lookAt(position);
    return camera;
  }};
}
