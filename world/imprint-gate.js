import * as THREE from '../vendor/three.module.js';

// Viewed from the byte tray (+Z). Each mould retains a different branch
// of the meteor; the two amethyst cuts frame a player-sized negative space.
const halves=[
  {outline:[[-2.02,0],[-2.00,2.52],[-1.77,2.99],[-1.16,3.23],[-.36,3.54]],
   cut:[[-.36,3.54],[-.42,3.09],[-.52,2.88],[-.38,2.57],[-.39,2.18],[-1.53,2.68],[-1.36,2.35],[-.91,1.95],[-.70,1.61],[-.91,1.26],[-1.14,.89],[-1.25,0]]},
  {outline:[[2.00,0],[1.99,2.54],[1.84,2.94],[1.27,3.37],[.83,3.75]],
   cut:[[.83,3.75],[.59,3.42],[.56,3.06],[.26,2.68],[.20,2.35],[.63,2.50],[.99,2.65],[1.45,2.67],[1.19,2.31],[.77,1.96],[.58,1.75],[.84,1.41],[1.04,1.10],[1.11,0]]}
];

function firedClay(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#e6e1dc';ctx.fillRect(0,0,128,128);
  let seed=1941;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<1250;i++){
    ctx.fillStyle=i%3?'#64585b48':'#fffbf479';
    ctx.fillRect(rand()*128,rand()*128,.5+rand()*1.4,.6+rand()*1.4);
  }
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({color:0xcbb6c9,vertexColors:true,map,bumpMap:map,bumpScale:.012,roughness:.93});
}

// Fracture the face of the mould into broad, shallow planes. Shared edges
// meet exactly, so low sunlight reveals the chips without a second surface.
function mouldGeometry(outline,cut,side){
  const contour=[...outline,...cut.slice(1)].map(([x,y])=>new THREE.Vector2(x,y));
  const shape=new THREE.Shape(contour);
  const body=new THREE.ExtrudeGeometry(shape,{depth:.73,bevelEnabled:true,bevelSegments:1,bevelSize:.055,bevelThickness:.07});
  const verts=[],uv=[],colors=[];
  function vertex(x,y,z,u,v,shade){
    verts.push(x,y,z);uv.push(u,v);colors.push(shade,shade,shade);
  }
  const {position,normal,uv:tex}=body.attributes;
  for(let i=0;i<position.count;i+=3){
    if(normal.getZ(i)>.999 && position.getZ(i)>.79)continue;
    for(let j=i;j<i+3;j++)vertex(position.getX(j),position.getY(j),position.getZ(j),tex.getX(j),tex.getY(j),1);
  }
  body.dispose();
  const faces=THREE.ShapeUtils.triangulateShape(contour,[]);
  const depth=contour.map(()=>.80);
  // A few embedded fracture points give each half a different cast face.
  const anchors=side?[[1.71,.47,.84],[1.53,1.37,.92],[1.70,2.08,.88],[1.65,2.85,.93],[1.14,3.06,.86]]:
    [[-1.68,.28,.88],[-1.48,.96,.92],[-1.41,1.84,.86],[-1.67,2.75,.93],[-.85,2.96,.86]];
  for(const [x,y,z] of anchors){
    const point=new THREE.Vector2(x,y);
    const cross=(p,q)=>(q.x-p.x)*(y-p.y)-(q.y-p.y)*(x-p.x);
    const face=faces.findIndex(([a,b,c])=>cross(contour[a],contour[b])>=0 && cross(contour[b],contour[c])>=0 && cross(contour[c],contour[a])>=0);
    if(face<0)continue;
    const [a,b,c]=faces[face],k=contour.length;
    contour.push(point);depth.push(.8+(z-.8)*.62);faces.splice(face,1,[a,b,k],[b,c,k],[c,a,k]);
  }
  for(const [a,b,c] of faces){
    const shade=.91+.09*Math.abs(Math.sin(a*14+b*5+c));
    for(const i of [a,b,c]){
      const {x,y}=contour[i];vertex(x,y,depth[i],x,y,shade);
    }
  }
  const result=new THREE.BufferGeometry();
  result.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  result.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  result.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  result.computeVertexNormals();
  return result;
}

export function buildImprintGate(scene,box,solids){
  const root=new THREE.Group();root.name='forge-imprint';root.position.set(87,0,-4);scene.add(root);
  const clay=firedClay();
  const bands=new THREE.TextureLoader().load(new URL('../assets/meteor/amethyst.webp',import.meta.url).href);
  bands.wrapS=bands.wrapT=THREE.RepeatWrapping;bands.colorSpace=THREE.SRGBColorSpace;
  const crystal=new THREE.MeshStandardMaterial({map:bands,color:0xdfb2c4,emissive:0x4b2b46,emissiveIntensity:.45,flatShading:true,roughness:.42,metalness:.15,side:THREE.DoubleSide});
  const veins=[];
  function ribbon(name,path,width,material){
    const points=[],indices=[];
    path.forEach(([x,y,z],i)=>{
      const a=path[Math.max(0,i-1)],b=path[Math.min(i+1,path.length-1)];
      const dx=b[0]-a[0],dy=b[1]-a[1],w=width/Math.max(.001,Math.hypot(dx,dy));
      points.push(x-dy*w,y+dx*w,z,x+dy*w,y-dx*w,z);
      if(i)indices.push(2*i-2,2*i-1,2*i,2*i,2*i-1,2*i+1);
    });
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geo.setIndex(indices);
    const mesh=new THREE.Mesh(geo,material);mesh.name=name;root.add(mesh);return mesh;
  }
  halves.forEach(({outline,cut},side)=>{
    const sign=side?-1:1;
    const seam=cut.map(([x,y],i)=>[x-sign*(i===0?0:.17),y]);
    const shell=new THREE.Mesh(mouldGeometry(outline,seam,side),clay);
    shell.position.z=-.36;shell.castShadow=shell.receiveShadow=true;root.add(shell);
    const points=[],uv=[];
    function tri(a,b,c){for(const v of [a,b,c]){points.push(...v);uv.push(.64*v[0]+.29*v[2],.55*v[1]+.16*v[0])}}
    const section=cut.map(([x,y],i)=>{
      const lip=(i===0?.02:.16+.095*Math.sin(i*2.1)**2);
      return [[seam[i][0]-sign*.018,y,.445],[x+sign*lip,y,.33+.06*Math.cos(i*2.3)],
        [x+sign*(lip+.10),y,-.19],[x,y,-.40]];
    });
    for(let i=1;i<section.length;i++)for(let j=0;j<3;j++){
      const a=section[i-1],b=section[i];tri(a[j],b[j],a[j+1]);tri(b[j],b[j+1],a[j+1]);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
    const lining=new THREE.Mesh(geo,crystal);lining.name='imprint-amethyst';lining.castShadow=lining.receiveShadow=true;root.add(lining);
    // Two distinct branches per half, assigned to the four individual tray sockets.
    const ridge=section.map(([a,b])=>[(a[0]+b[0])/2,a[1],(a[2]+b[2])/2+.018]);
    const split=side?8:6;
    for(const path of [ridge.slice(split).reverse(),ridge.slice(0,split+1).reverse()]){
      const mat=new THREE.MeshBasicMaterial({color:0x53334f,side:THREE.DoubleSide});
      veins.push(ribbon('imprint-vein',path,.009,mat));
    }
    const strapX=root.position.x-sign*1.81,strapY=side?1.26:1.64;
    box(strapX,strapY,-4,.59,.18,1.02,0x996f56);
    box(strapX,strapY,-3.46,.095,.095,.064,0x56434a);
    // A handful of fractured offcuts visually anchor the casting to the floor.
    const chips=new THREE.DodecahedronGeometry(1,0);
    const rubble=new THREE.InstancedMesh(chips,new THREE.MeshStandardMaterial({color:0x70636b,roughness:.95,flatShading:true}),4);
    const transform=new THREE.Object3D();
    for(let i=0;i<4;i++){
      const size=[.20,.11,.07,.09][i];
      transform.position.set(-sign*(1.76+i*.11),size*.43,.46+.13*Math.sin(i*2.6));
      transform.rotation.set(i*.51,side+i*2.9,.2+i*.33);
      transform.scale.set(size*1.25,size*.79,size);
      transform.updateMatrix();rubble.setMatrixAt(i,transform.matrix);
    }
    rubble.castShadow=rubble.receiveShadow=true;root.add(rubble);
    // Physics consumes axis-aligned unit boxes in island coordinates.
    const pier=box(root.position.x-sign*1.64,1.42,-4,.78,2.84,.84,0,true);pier.visible=false;
  });
  // The two broken branches meet above head height at a single cut facet.
  const crown=new THREE.ExtrudeGeometry(new THREE.Shape([
    [-.44,2.43],[-.24,2.24],[-.05,2.29],[.23,2.55],[.33,2.42],
    [.12,2.26],[-.04,2.21],[-.25,2.11],[-.44,2.25]
  ].map(([x,y])=>new THREE.Vector2(x,y))),{
    depth:.37,bevelEnabled:true,bevelSegments:1,bevelSize:.04,bevelThickness:.045
  });
  const keystone=new THREE.Mesh(crown,crystal);
  keystone.position.z=-.14;keystone.castShadow=keystone.receiveShadow=true;root.add(keystone);
  const seal=box(root.position.x,1.46,-4,2.60,2.92,.13,0,true);seal.name='imprint-seal';seal.visible=false;
  const arcMat=new THREE.MeshBasicMaterial({color:0xf2c7ff,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  const arc=ribbon('imprint-discharge',[[-.34,3.43,.25],[-.13,3.34,.24],[.04,3.43,.25],[.22,3.38,.22],[.41,3.58,.22],[.66,3.57,.23]],.016,arcMat);
  // Keep the irregular opening clear; the portal light lies flush with the sill.
  const sill=box(root.position.x,.035,-4,2.1,.045,.80,new THREE.MeshStandardMaterial({color:0x655664,emissive:0x422951,roughness:.8}));
  const openLine=box(root.position.x,.062,-4,1.84,.012,.064,new THREE.MeshBasicMaterial({color:0xc694e6}));
  openLine.name='imprint-open-sill';
  let open,elapsed=1;
  return {
    sync(state){
      veins.forEach((v,i)=>v.material.color.setHex(state.cells[i]?0xb47bba:0x513251));
      if(open===false && state.unlocked)elapsed=0;
      open=state.unlocked;openLine.visible=open;
      sill.material.emissiveIntensity=open?.75:.16;
      const at=solids.indexOf(seal);
      if(open && at>=0)solids.splice(at,1);
      if(!open && at<0)solids.push(seal);
      if(!open)elapsed=1;
      arc.visible=open && elapsed<.6;
    },
    tick(dt,reduced){
      elapsed=reduced?1:elapsed+dt;
      arc.visible=open && elapsed<.6;
      if(arc.visible)arcMat.opacity=Math.min(1,elapsed/.055)*Math.max(0,1-elapsed/.6);
    },
    position:root.position,
    obstacles:root.children.filter(m=>m.material===clay)
  };
}
