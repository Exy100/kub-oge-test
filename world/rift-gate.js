import * as THREE from '../vendor/three.module.js';

// Front cleavage lines, in cells. Each row runs from the outer rind to the
// exposed inner edge. The high right-hand face lost its entire basalt skin.
const left = [
  [[-2.268,0.028,0.02],[-1.932,0,0.38],[-1.274,0.028,0.39],[-1.106,0.042,0.3],[-0.798,0.098,0.04]],
  [[-2.1,0.784,0.08],[-1.778,0.896,0.45],[-1.218,1.022,0.4],[-0.896,0.938,0.37],[-0.616,0.84,-0.03]],
  [[-1.974,1.386,0.09],[-1.764,1.4,0.46],[-1.204,1.526,0.43],[-0.91,1.694,0.34],[-0.406,1.456,-0.03]],
  [[-2.044,2.24,0.02],[-1.764,2.366,0.41],[-1.246,2.128,0.49],[-0.868,2.114,0.37],[-0.658,2.086,-0.04]],
  [[-1.764,2.996,-0.03],[-1.526,2.926,0.39],[-1.022,2.856,0.45],[-0.588,2.436,0.32],[-0.21,2.548,-0.09]],
  [[-1.148,3.444,-0.08],[-1.008,3.402,0.38],[-0.49,3.22,0.44],[-0.308,3.024,0.29],[-0.07,3.22,-0.06]],
  [[-0.21,3.85,-0.09],[-0.21,3.766,0.13],[-0.14,3.696,0.17],[-0.056,3.654,0.08],[0.056,3.626,-0.06]]
];
const right = [
  [[2.1,0.056,-0.05],[1.708,0.014,0.34],[0.966,0,0.44],[0.658,0.028,0.34],[0.364,0.042,-0.04]],
  [[2.156,0.952,0.06],[1.82,1.148,0.47],[1.106,0.952,0.45],[0.728,0.686,0.33],[0.56,0.742,-0.04]],
  [[2.086,1.624,0.04],[1.82,1.82,0.49],[1.358,1.596,0.45],[1.078,1.54,0.33],[0.784,1.456,-0.06]],
  [[2.24,2.324,-0.02],[1.974,2.73,0.36],[1.68,2.128,0.48],[0.714,2.254,0.43],[0.378,2.044,-0.09]],
  [[2.128,3.164,0.02],[2.044,3.108,0.22],[1.414,2.758,0.43],[0.854,2.576,0.39],[0.112,2.604,-0.04]],
  [[2.03,3.752,-0.11],[1.848,3.696,0.08],[1.414,3.598,0.25],[0.714,3.262,0.32],[0.196,2.758,-0.06]]
];

function texture(file,color=true){
  const map=new THREE.TextureLoader().load(new URL('../assets/meteor/'+file,import.meta.url).href);
  if(color)map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  return map;
}

function buildPillar(root,rows,isRight,stone,amethyst){
  const layers=[stone,amethyst].map(material=>({material,positions:[],uv:[],colors:[]}));
  function face(layer,a,b,c,outward,shade){
    const normal=new THREE.Vector3().subVectors(b,a).cross(new THREE.Vector3().subVectors(c,a));
    const vertices=normal.dot(outward)<0?[a,c,b]:[a,b,c];
    for(const {x,y,z} of vertices){
      layer.positions.push(x,y,z);
      if(layer.material===amethyst){
        // Growth bands run obliquely up the split, across the slanted faces.
        layer.uv.push(.16*y+.13*x+.23*z,.42*x-.23*y+.08*z);
      }else layer.uv.push(.69*x+.37*z,.4*y-.18*x);
      layer.colors.push(shade,shade,shade);
    }
  }
  const front=rows.map((row,i)=>row.map(([x,y,z])=>new THREE.Vector3(x,i===0?-.012:y,z)));
  const back=front.map(row=>row.map(p=>new THREE.Vector3(
    THREE.MathUtils.lerp(p.x,(row[0].x+row[4].x)/2,.09),p.y,-.30-.53*p.z)));
  const forward=new THREE.Vector3(0,0,1), reverse=new THREE.Vector3(0,0,-1);
  for(let i=0;i<front.length-1;i++){
    for(let j=0;j<4;j++){
      const mineral=isRight?(i>=4 || j>=2 || (i>=3 && j>=1)):(j>=2 && i<5);
      for(const [surface,normal] of [[front,forward],[back,reverse]]){
        const [a,b]=surface[i].slice(j,j+2),[d,c]=surface[i+1].slice(j,j+2);
        const shade=.85+.14*Math.sin(i*2.31+j)**2;
        if(mineral){
          // Broad cleavage planes on the exposed crown transmit more light.
          const exposure=isRight && i>=3?2.77:1.32;
          face(layers[1],a,b,c,normal,shade*exposure);
          face(layers[1],a,c,d,normal,shade*exposure*.87);
        }else{
          // Basalt fractures into raised plates. Their broken arrises catch
          // the low directional light even when the broad face is in shade.
          const rim=[a,b,c,d];
          const center=new THREE.Vector3().add(a).add(b).add(c).add(d).multiplyScalar(.25);
          const plate=rim.map((p,n)=>p.clone().lerp(center,.085).addScaledVector(normal,.028+.032*Math.sin(n+i+j)**2));
          for(let e=0;e<4;e++){
            const next=(e+1)%4;
            face(layers[0],rim[e],rim[next],plate[next],normal,shade*.81);
            face(layers[0],rim[e],plate[next],plate[e],normal,shade*.89);
          }
          face(layers[0],plate[0],plate[1],plate[2],normal,shade);
          face(layers[0],plate[0],plate[2],plate[3],normal,shade*.88);
        }
      }
    }
  }
  function bevel(i,j,k,l,outward,mineral){
    const a=front[i][j],b=front[k][l],c=back[k][l],d=back[i][j];
    face(layers[+mineral],a,b,c,outward,.80);
    face(layers[+mineral],a,c,d,outward,.74);
  }
  const outside=new THREE.Vector3(isRight?1:-1,0,0), inside=outside.clone().negate();
  for(let i=0;i<front.length-1;i++){
    bevel(i,0,i+1,0,outside,isRight && i===4);
    bevel(i,4,i+1,4,inside,true);
  }
  const last=front.length-1;
  for(let j=0;j<4;j++){
    bevel(last,j,last,j+1,new THREE.Vector3(0,1,0),isRight);
    bevel(0,j,0,j+1,new THREE.Vector3(0,-1,0),j>=2);
  }
  layers.forEach(({material,positions,uv,colors},i)=>{
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name=i?'rift-amethyst':'rift-basalt';
    mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);

  });
  return front;
}

function ribbon(root,name,path,width,material,tints){
  const positions=[],indices=[];
  path.forEach((p,i)=>{
    const a=path[Math.max(0,i-1)],b=path[Math.min(i+1,path.length-1)];
    const dx=b.x-a.x,dy=b.y-a.y,k=width/Math.hypot(dx,dy);
    positions.push(p.x-dy*k,p.y+dx*k,p.z+.012,p.x+dy*k,p.y-dx*k,p.z+.012);
    if(i)indices.push(2*i-2,2*i-1,2*i,2*i,2*i-1,2*i+1);
  });
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);
  if(tints){
    const colors=tints.flatMap(v=>[v,v,v,v,v,v]);
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  }
  const mesh=new THREE.Mesh(geo,material);mesh.name=name;root.add(mesh);return mesh;
}

export function buildRiftGate(scene,box,solids){
  const root=new THREE.Group();root.name='forge-rift';root.position.set(87,0,-4);scene.add(root);
  const stone=new THREE.MeshStandardMaterial({map:texture('rind.webp'),color:0xe7daec,emissive:0x28232c,emissiveIntensity:.57,bumpMap:texture('relief.webp',false),bumpScale:.025,roughness:.87,vertexColors:true});
  const amethyst=new THREE.MeshStandardMaterial({map:texture('amethyst.webp'),color:0xf7ced8,
    bumpMap:texture('amethyst-relief.webp',false),bumpScale:.015,emissive:0x573448,emissiveIntensity:.45,roughness:.47,metalness:.1,vertexColors:true});
  const veins=[];
  for(const [side,rows] of [left,right].entries()){
    const front=buildPillar(root,rows,side===1,stone,amethyst);
    // Follow actual facet edges so the seams stay on the surface at oblique angles.
    const middle=front[3][3];
    const fork=front[3][4].clone().lerp(middle,.22);
    const cuts=[
      {path:[front[0][3],front[1][3],front[2][3],middle],tints:[.03,.06,.15,.76]},
      {path:[fork,middle,front[4][3],front[5][3]],tints:[.02,.76,1,.08]}
    ];
    for(const {path,tints} of cuts){
      const mat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
      veins.push(ribbon(root,'rift-vein',path,.017,mat,tints));
    }
    const ridge=front[4][3], shoulder=front[4][2], above=front[5][3];
    const splinter=[ridge,ridge.clone().lerp(shoulder,.43),
      ridge.clone().multiplyScalar(.36).addScaledVector(shoulder,.46).addScaledVector(above,.18)];
    ribbon(root,'rift-cleavage',splinter,.008,veins[veins.length-1].material,[.93,.30,.025]);
    // The crooked upper tips overhang a walkable gap. Use stepped volumes
    // for the body and trailing camera instead of one full-height bounding box.
    const tiers=side?[
      [0,.83,.38,2.15],[.83,1.60,.58,2.15],[1.60,2.15,.57,2.22],
      [2.15,2.87,.16,2.17],[2.87,3.33,.52,2.10],[3.33,3.73,1.02,2.03]
    ]:[
      [0,.83,-2.23,-.70],[.83,1.60,-2.10,-.48],[1.60,2.15,-2.02,-.49],
      [2.15,2.87,-1.97,-.28],[2.87,3.33,-1.61,-.09],[3.33,3.78,-1.10,-.04]
    ];
    for(const [low,high,min,max] of tiers){
      const pier=box(root.position.x+(min+max)/2,(low+high)/2,-4,max-min,high-low,.78,0,true);
      pier.material.visible=false;pier.castShadow=pier.receiveShadow=false;
    }
  }
  const fragments=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),
    new THREE.MeshStandardMaterial({map:stone.map,color:0xc0b6ca,flatShading:true,roughness:.91}),16);
  const pose=new THREE.Object3D();
  for(let i=0;i<16;i++){
    const sign=i<8?-1:1,j=i%8,r=[.21,.13,.27,.18,.11,.062,.17,.095][j];
    pose.position.set(sign*(1.44+.14*(j%6)),r*.53,j<6?.49+.19*Math.sin(j*1.7+sign):-.54);
    pose.rotation.set(j*.72,sign+j*2.4,.42+j);pose.scale.set(r*1.4,r,r*.9);
    pose.updateMatrix();fragments.setMatrixAt(i,pose.matrix);
  }
  fragments.castShadow=fragments.receiveShadow=true;root.add(fragments);
  const seal=box(87,1.5,-4,2.15,3,.14,0,true);seal.visible=false;seal.name='rift-seal';
  const flag=new THREE.Shape([[-.89,-.43],[-.76,-.62],[.51,-.59],[.76,-.38],[.69,.38],[.51,.49],[-.78,.46]]
    .map(([x,z])=>new THREE.Vector2(x,z)));
  const threshold=new THREE.Mesh(new THREE.ExtrudeGeometry(flag,{depth:.028,bevelSize:.02,bevelThickness:.009,bevelSegments:1}),
    new THREE.MeshStandardMaterial({color:0x897c80,roughness:.92}));
  threshold.rotation.x=-Math.PI/2;threshold.receiveShadow=true;root.add(threshold);
  const openLine=box(root.position.x,.043,-4,1.34,.008,.04,new THREE.MeshBasicMaterial({color:0xc694d6}));
  openLine.name='rift-open-sill';
  const arcMat=new THREE.MeshBasicMaterial({color:0xf2c7ff,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  const arc=ribbon(root,'rift-discharge',[[-.21,2.55,.04],[-.10,2.49,.06],[.01,2.54,.08],[.12,2.48,.07],[.29,2.44,.05]].map(p=>new THREE.Vector3(...p)),.014,arcMat);
  let open,elapsed=1;
  return {
    position:root.position,
    sync(state){
      veins.forEach((v,i)=>v.material.color.setHex(state.cells[i]?0xffd3ff:0xd991e3));
      if(open===false && state.unlocked && !matchMedia('(prefers-reduced-motion: reduce)').matches)elapsed=0;
      open=state.unlocked;openLine.visible=open;
      const index=solids.indexOf(seal);
      if(open && index>=0)solids.splice(index,1);
      if(!open && index<0)solids.push(seal);
      if(!open)elapsed=1;
      arc.visible=open && elapsed<.6;
    },
    tick(dt,reduced){
      elapsed=reduced?1:elapsed+dt;arc.visible=open && elapsed<.6;
      if(arc.visible)arcMat.opacity=Math.min(1,elapsed/.055)*Math.max(0,1-elapsed/.6);
    }
  };
}
