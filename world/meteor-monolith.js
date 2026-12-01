import * as THREE from '../vendor/three.module.js';
import { PLAYER_HEIGHT } from '../physics.js';

const height = 6 * PLAYER_HEIGHT;
const contour = [[-1,-.15],[-.72,-.78],[.08,-1],[.86,-.66],[1,.06],[.52,.79],[-.15,1],[-.79,.6]];
// Cross-sections from impact site to broken crown: elevation, breadth, depth, lateral drift.
const spine = [
  [0,1.53,.95,0],[.09,1.44,.99,-.12],[.22,1.05,.78,.08],
  [.34,1.15,.72,.04],[.43,.92,.68,.22],[.57,1.02,.65,.31],
  [.66,1.34,.76,.22],[.735,1.17,.87,.28],[.8,1.35,.77,.34],
  [.85,1.01,.63,.45],[.9,.88,.55,.32],[.957,.55,.37,.45],[1,.15,.15,.62],
];

function bodyRings() {
  return spine.map(([level,w,d,drift],row)=>{
    const middle=new THREE.Vector3(drift,height*level,-level*.42);
    const points=contour.map(([cx,cz],i)=>{
      const chipped=1+.065*Math.sin(i*8+row*4);
      const uneven=row===0 || level===1 ? 0 : .15*Math.sin(i*3+row);
      return new THREE.Vector3(middle.x+cx*w*chipped,middle.y+uneven,middle.z+cz*d);
    });
    return {middle,points,flow:level,length:height*level};
  });
}

// Bearing is measured from +X towards +Z. The lower blades spiral around the trunk.
const horns=[
  {bearing:3.28,level:.735,span:5.1,rise:1.25,depth:1.12},
  {bearing:-.12,level:.755,span:5.35,rise:1.31,depth:1.04},
  {bearing:2.73,level:.515,span:3.65,rise:.84,depth:.79},
  {bearing:.43,level:.405,span:3.5,rise:.77,depth:.72},
  {bearing:3.67,level:.235,span:2.85,rise:.61,depth:.59},
];

function wingRings({bearing,level,span,rise,depth}) {
  const dx=Math.cos(bearing), dz=Math.sin(bearing);
  // Each crest ends in a steep cleavage face. The underside follows its own broken edge.
  const profile=[
    [.06,.65,-.71,.85],[.28,.92,-.91,1],[.41,1.34,-.52,.77],
    [.435,.30,-.55,.67],[.59,.98,-.48,.61],[.617,.13,-.37,.49],
    [.79,.78,-.24,.41],[.817,.06,-.18,.29],[1,1.04,.99,.025],
  ];
  return profile.map(([reach,crest,keel,breadth])=>{
    const midY=(crest+keel)/2;
    const middle=new THREE.Vector3(.23+dx*reach*span,height*level+midY*rise,-.29+dz*reach*span);
    const halfHeight=(crest-keel)/2;
    const section=[[crest,.12],[midY+.18*halfHeight,-1],[keel,-.38],
      [keel+.17*halfHeight,.76],[midY+.15*halfHeight,.95]];
    const points=section.map(([y,lateral])=>new THREE.Vector3(
      middle.x-dz*lateral*breadth*depth,height*level+y*rise,middle.z+dx*lateral*breadth*depth));
    return {middle,points,flow:level+.22*reach,length:span*reach};
  });
}

function buffer() { return {position:[],uv:[],color:[]}; }

function geometry(data){
  const mesh=new THREE.BufferGeometry();
  for(const [key,size] of [['position',3],['uv',2],['color',3]])
    mesh.setAttribute(key,new THREE.Float32BufferAttribute(data[key],size));
  mesh.computeVertexNormals();
  return mesh;
}

function triangle(data,vertices,tint,outward) {
  const [a,b,c]=vertices.map(v=>v.p);
  const normal=b.clone().sub(a).cross(c.clone().sub(a));
  const ordered=normal.dot(outward)<0 ? [vertices[0],vertices[2],vertices[1]] : vertices;
  for(const v of ordered){
    data.position.push(v.p.x,v.p.y,v.p.z);
    data.uv.push(v.u,v.v);
    data.color.push(tint,tint,tint);
  }
}

function crystalVertex(p){
  // Object-space coordinates keep the growth bands continuous across adjoining facets.
  return {p,u:.23*p.x+.19*p.z,v:.17*p.y+.06*p.z};
}

function innerGeometry(rings,seed){
  const data=buffer();
  const inner=rings.map(({middle,points},index)=>points.map((p,i)=>{
    const inset=.66+.07*Math.cos(i*1.73+index*.87+seed);
    const position=middle.clone().lerp(p,inset);
    if(index===rings.length-1) position.lerp(rings[index-1].middle,.28);
    const v=crystalVertex(position);
    v.u=v.u*1.27+.19;
    v.v=v.v*.76+.27;
    return v;
  }));
  const last=inner.length-1;
  for(let j=1;j<=last;j++){
    for(let i=0;i<inner[j].length;i++){
      const next=(i+1)%inner[j].length;
      const a=inner[j-1][i],b=inner[j-1][next],c=inner[j][next],d=inner[j][i];
      const outward=a.p.clone().lerp(b.p,.5).sub(rings[j-1].middle);
      const tint=.68+.22*Math.sin(i*2.3+j*.61);
      triangle(data,[a,b,c],tint,outward);
      triangle(data,[a,c,d],tint,outward);
      if(j===last) triangle(data,[d,c,crystalVertex(rings[j].middle.clone().lerp(rings[j-1].middle,.28))],tint,
        rings[j].middle.clone().sub(rings[j-1].middle));
    }
  }
  return geometry(data);
}

// Each fissure is a recessed strip between two bevelled crust plates. Both use
// the same rim vertices so the light stays inside the cut at any camera angle.
function cutStone(rings,materials,light,interior,seed){
  const sides=rings[0].points.length;
  const crust=buffer(), crystal=buffer(), veins=buffer();
  for(let side=0;side<sides;side++){
    const cut=(side+seed)%3!==1;
    const strips=rings.map(({points,middle,flow,length},row)=>{
      const a=points[side], b=points[(side+1)%points.length];
      const seam=.49+.19*Math.sin(row*1.78+side*4+seed);
      const width=.04+.03*(1+Math.cos(row*1.91+side));
      const divisions=cut?[0,seam-width,seam-width*.44,seam+width*.44,seam+width,1]:[0,1];
      return divisions.map((f,k)=>{
        const p=a.clone().lerp(b,f);
        if(cut && (k===2 || k===3)) p.lerp(middle,.045);
        return {p,u:(side*.79+f*a.distanceTo(b))*.71,v:length*.71,flow};
      });
    });
    for(let j=1;j<strips.length;j++){
      const lower=strips[j-1], upper=strips[j];
      const outward=lower[0].p.clone().lerp(lower.at(-1).p,.5).sub(rings[j-1].middle);
      // The rind survives in connected plates around the foot and on sheltered faces.
      const level=(j-.5)/(rings.length-1);
      const exposure=Math.cos(side*2*Math.PI/sides+level*3.7+seed*.63)+.68*level;
      const stone=exposure < -.33 || (seed===0 && j===1);
      const plate=stone ? crust : crystal;
      for(let k=0;k<lower.length-1;k++){
        const lit=cut && k===2;
        const bevel=cut && (k===1 || k===3);
        const tint=bevel ? .56 : .83+.14*Math.sin(side*2+Math.floor(j/2)+seed);
        let quad=[lower[k],lower[k+1],upper[k+1],upper[k]];
        if(lit) quad=quad.map((v,i)=>({...v,u:i===0 || i===3?0:1,v:v.flow+(side%3)*.018}));
        const surface=lit ? veins : plate;
        if(surface===crystal) quad=quad.map(v=>crystalVertex(v.p));
        for(const indices of [[0,1,2],[0,2,3]])
          triangle(surface,indices.map(i=>quad[i]),tint,outward);
      }
    }
  }
  const cap=rings.at(-1), outward=cap.middle.clone().sub(rings.at(-2).middle);
  for(let i=0;i<sides;i++){
    triangle(crystal,[cap.middle,cap.points[i],cap.points[(i+1)%sides]].map(crystalVertex),.95,outward);
  }
  const crustCount=crust.position.length/3;
  for(const key of Object.keys(crust)) crust[key].push(...crystal[key]);
  const surface=geometry(crust);
  surface.addGroup(0,crustCount,0);
  surface.addGroup(crustCount,crystal.position.length/3,1);
  const shell=new THREE.Mesh(surface,materials);
  shell.castShadow=shell.receiveShadow=true;
  const kernel=new THREE.Mesh(innerGeometry(rings,seed),interior);
  kernel.name='amethyst-interior';
  shell.add(kernel,new THREE.Mesh(geometry(veins),light));
  return shell;
}

function veinMaterial(){
  return new THREE.ShaderMaterial({
    uniforms:{cycle:{value:0},motion:{value:0}},
    vertexShader:`
      varying vec2 fissure;
      void main(){
        fissure=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float cycle, motion;
      varying vec2 fissure;
      void main(){
        float distanceFromWave=(cycle*1.6-.26)-fissure.y;
        float crest=exp(-85.*distanceFromWave*distanceFromWave);
        float wake=exp(-19.*distanceFromWave*distanceFromWave);
        float core=1.-smoothstep(.06,.49,abs(fissure.x-.5));
        float strength=.20+motion*(.37*crest+.18*wake);
        vec3 colour=mix(vec3(.037,.018,.055),vec3(.52,.32,.74),strength*(.4+.6*core));
        gl_FragColor=vec4(colour,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function impactBed(root,x,z,map,bumpMap){
  const stone=new THREE.DodecahedronGeometry(1);
  const broken=new THREE.MeshStandardMaterial({map,bumpMap,bumpScale:.065,color:0xc4b5b1,roughness:.95});
  const bed=new THREE.InstancedMesh(stone,broken,24);
  const pose=new THREE.Object3D();
  for(let i=0;i<bed.count;i++){
    const a=i*2.4;
    const distance=i===0?0:1.45+(i%8)*.37;
    const size=i===0?2.3:.21+(i%4)*.13;
    pose.position.set(x+distance*Math.cos(a),i===0?-.07:.09,z+distance*.76*Math.sin(a));
    pose.rotation.set(.19*Math.sin(i),a,.14*Math.cos(i));
    pose.scale.set(size,i===0?.44:.15+.19*(i%3),size*.79);
    pose.updateMatrix();
    bed.setMatrixAt(i,pose.matrix);
  }
  bed.castShadow=bed.receiveShadow=true;
  root.add(bed);
}

function crownDust(root,x,z){
  const dust=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),new THREE.MeshBasicMaterial({color:0xb4a4c1}),8);
  dust.name='meteor-dust';
  dust.position.set(x,0,z);
  dust.boundingSphere=new THREE.Sphere(new THREE.Vector3(.3,8.4,-.35),5.4);
  dust.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const pose=new THREE.Object3D();
  root.add(dust);
  return (phase,reduced)=>{
    dust.visible=!reduced && phase>.62;
    if(!dust.visible) return;
    for(let i=0;i<dust.count;i++){
      const horn=horns[i%2], reach=.37+.165*Math.floor(i/2);
      const t=THREE.MathUtils.clamp((phase-.62-reach*.11)/.28,0,1);
      const radius=horn.span*reach+.16*t;
      pose.position.set(.23+Math.cos(horn.bearing)*radius,height*horn.level+horn.rise*.89+t*.73,
        -.29+Math.sin(horn.bearing)*radius+.24*Math.sin(i+t));
      pose.rotation.set(t*1.1,i+t*.85,i*.6);
      const size=.045*Math.sin(Math.PI*t);
      pose.scale.set(size*.7,size*1.4,size);
      pose.updateMatrix();
      dust.setMatrixAt(i,pose.matrix);
    }
    dust.instanceMatrix.needsUpdate=true;
  };
}

// Pick one envelope per time window. Looking at the same instant always gives the same light,
// independently of frame rate. The idle margins keep neighbouring envelopes continuous.
function pulseAt(seconds,seed){
  const window=Math.floor(seconds/9);
  function pick(salt){
    const value=Math.sin(window*71.31+seed+salt)*14781.17;
    return value-Math.floor(value);
  }
  const delay=.35+2.1*pick(17), duration=3.6+2.55*pick(29);
  const t=THREE.MathUtils.clamp((seconds-window*9-delay)/duration,0,1);
  return (.62+.46*pick(43))*Math.sin(Math.PI*t)**2;
}

export function buildMeteor(root,box,obstacles,x,z){
  const loader=new THREE.TextureLoader();
  function texture(file){
    const map=loader.load(new URL('../assets/meteor/'+file,import.meta.url).href);
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.anisotropy=4;
    return map;
  }
  const map=texture('rind.webp');
  map.colorSpace=THREE.SRGBColorSpace;
  const mineral=new THREE.MeshStandardMaterial({
    map,bumpMap:texture('relief.webp'),bumpScale:.105,vertexColors:true,roughness:.79,metalness:.12,
  });
  impactBed(root,x,z,map,mineral.bumpMap);
  const drift=crownDust(root,x,z);
  const light=veinMaterial();
  const amethystMap=texture('amethyst.webp');
  amethystMap.colorSpace=THREE.SRGBColorSpace;
  const relief=texture('amethyst-relief.webp');
  const amethyst=new THREE.MeshPhysicalMaterial({map:amethystMap,bumpMap:relief,
    bumpScale:.023,roughness:.22,metalness:.06,clearcoat:.7,clearcoatRoughness:.17,
    transparent:true,opacity:.43,depthWrite:false,vertexColors:true});
  const materials=[mineral,amethyst];
  const glowMap=texture('inclusions.webp');
  const interiors=[];
  function interiorMaterial(){
    const material=new THREE.MeshStandardMaterial({map:amethystMap,vertexColors:true,
      roughness:.46,metalness:.1,emissive:0xad73ff,emissiveMap:glowMap,emissiveIntensity:.18});
    interiors.push(material);
    return material;
  }
  const core=cutStone(bodyRings(),materials,light,interiorMaterial(),0);
  core.name='meteor-crystal';
  function place(mesh){
    mesh.position.set(x,0,z);
    root.add(mesh);
    obstacles.push(mesh);
  }
  place(core);
  horns.forEach((horn,i)=>{
    const rings=wingRings(horn);
    const mesh=cutStone(rings,materials,light,interiorMaterial(),i+1);
    mesh.name='meteor-horn';
    place(mesh);
    // Short boxes track the curve without closing the gap under an overhang.
    for(let j=1;j<rings.length;j++){
      const bounds=new THREE.Box3().setFromPoints([...rings[j-1].points,...rings[j].points]);
      const size=bounds.getSize(new THREE.Vector3()), mid=bounds.getCenter(new THREE.Vector3());
      box(x+mid.x,mid.y,z+mid.z,size.x*.9,size.y*.88,size.z*.9,0x302d39,true).visible=false;
    }
  });
  for(const [dx,y,dz,w,h,d] of [[0,1,0,2.36,2,1.55],[.18,3.9,-.16,1.8,3.8,1.25],
    [.29,6.9,-.28,2.05,2.2,1.35],[.46,8.92,-.37,1.3,1.85,.95]]){
    box(x+dx,y,z+dz,w,h,d,0x302d39,true).visible=false;
  }
  const glowSeed=Math.random()*1024;
  return (seconds,reducedMotion)=>{
    const phase=reducedMotion?0:(seconds%8)/8;
    interiors.forEach((material,i)=>{
      const wave=reducedMotion ? .19 : pulseAt(seconds-i*.19,glowSeed);
      material.emissiveIntensity=.16+wave*1.7;
    });
    drift(phase,reducedMotion);
    light.uniforms.cycle.value=phase;
    light.uniforms.motion.value=reducedMotion?0:1;
  };
}
