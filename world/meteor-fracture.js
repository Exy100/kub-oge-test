import * as T from '../vendor/three.module.js';

// Project the fresh break onto the actual gate-facing facets, including their uneven depth.
export function buildMeteorFracture(island,x,z){
  const core=island.getObjectByName('meteor-crystal');
  core.updateWorldMatrix(true,false);
  const caster=new T.Raycaster();
  const origin=new T.Vector3(x-.64,1.48,z);
  function facePoint(u,v,depth){
    caster.set(new T.Vector3(origin.x+u,origin.y+v,z+4),new T.Vector3(0,0,-1));
    const hit=caster.intersectObject(core,false)[0];
    return new T.Vector3(u,v,hit.point.z-z+depth);
  }
  const root=new T.Group();root.name='sample-fracture';root.position.copy(origin);island.add(root);
  const outline=[[-.48,.22],[-.28,.31],[-.19,.46],[.26,.35],[.21,.29],[.54,.11],[.22,-.26],[-.12,-.42],[-.30,-.21]];
  const rim=outline.map(([u,v])=>facePoint(u,v,.105));
  const lip=outline.map(([u,v])=>facePoint(u*1.12,v*1.12,.008));
  // A single cleavage plane sits below the broken rim. Three V-shaped cuts interrupt it.
  const depth=Math.max(...rim.map(p=>p.z))-.012;
  const inner=outline.map(([u,v])=>new T.Vector3(u*.82,v*.82,depth+.07*u-.09*v));
  const positions=[],colors=[],uv=[];
  function tri(a,b,c,tint){
    const color=new T.Color(tint);
    for(const v of [a,b,c]){positions.push(v.x,v.y,v.z);colors.push(color.r,color.g,color.b);uv.push(.46*v.x+.08*v.y,.43*v.y+.11*v.z)}
  }
  const edgeColors=[0x71597e,0xd1abd8,0xa381b6,0x634778,0x584466,0x94729f,0x765b88,0x997ca8,0x825e91];
  for(let i=0;i<rim.length;i++){
    const j=(i+1)%rim.length;
    tri(lip[i],lip[j],rim[i],0x614873);tri(rim[i],lip[j],rim[j],0x735585);
    tri(rim[i],rim[j],inner[i],edgeColors[i]);tri(inner[i],rim[j],inner[j],edgeColors[i]);
  }
  const contour=inner.map(p=>new T.Vector2(p.x,p.y));
  const holes=[];
  for(const offset of [-.16,0,.16]){
    const groove=[[-.066,.14-offset*.10],[-.029,.148-offset*.10],[.079,-.099+offset*.24],[.052,-.135+offset*.24]]
      .map(([u,v])=>new T.Vector2(u+offset,v+.035));
    holes.push(groove);
  }
  const onPlane=p=>new T.Vector3(p.x,p.y,depth+.07*p.x-.09*p.y);
  const points=contour.concat(...holes).map(onPlane);
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(contour,holes))tri(points[a],points[b],points[c],0xbfa0c8);
  for(const hole of holes){
    const [a,b,c,d]=hole.map(onPlane),base=a.clone().lerp(c,.55);base.z-=.038;
    tri(a,b,base,0x634768);tri(b,c,base,0x705177);tri(c,d,base,0xe2c2da);tri(d,a,base,0x44344d);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const mineral=core.material[1];
  const face=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,
    map:mineral.bumpMap,bumpMap:mineral.bumpMap,bumpScale:.019,roughness:.50,
    emissive:0x38253d,emissiveIntensity:.46}));
  face.name='chisel-marks';root.add(face);

  const path=[[.91,1.45],[.87,1.25],[.94,1.04],[.66,.78],[.71,.59],[.52,.36]]
    .map(([u,v])=>facePoint(u,v,.036));
  path.push(...rim.slice(5),...rim.slice(0,6));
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
    camera.position.z+=1.92/Math.min(1,aspect);
    camera.lookAt(position);
    return camera;
  }};
}
