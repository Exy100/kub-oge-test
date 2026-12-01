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

function wingRings(side) {
  // A thick fractured root opens into a flatter, upswept outer blade.
  const profile=[[.55,.737,.71,.61],[1.3,.745,.69,.51],[2.03,.732,.52,.4],
    [2.52,.745,.41,.37],[3.17,.78,.37,.28],[3.55,.802,.24,.17],[3.94,.856,.036,.05]];
  return profile.map(([reach,level,rise,depth],row)=>{
    const skew=side<0 ? .9 : 1;
    const middle=new THREE.Vector3(.28+side*reach*skew,height*level+(side<0?-reach*.083:0),-.3-reach*.075);
    const points=contour.map(([cy,cz])=>new THREE.Vector3(middle.x,middle.y+cy*rise,middle.z+cz*depth));
    return {middle,points,flow:.7+.3*row/(profile.length-1),length:reach};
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

// Each fissure is a recessed strip between two bevelled crust plates. Both use
// the same rim vertices so the light stays inside the cut at any camera angle.
function cutStone(rings,stone,light,seed){
  const crust=buffer(), veins=buffer();
  for(let side=0;side<contour.length;side++){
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
      for(let k=0;k<lower.length-1;k++){
        const lit=cut && k===2;
        const bevel=cut && (k===1 || k===3);
        const tint=bevel ? .56 : .83+.14*Math.sin(side*2+Math.floor(j/2)+seed);
        let quad=[lower[k],lower[k+1],upper[k+1],upper[k]];
        if(lit) quad=quad.map((v,i)=>({...v,u:i===0 || i===3?0:1,v:v.flow+(side%3)*.018}));
        for(const indices of [[0,1,2],[0,2,3]])
          triangle(lit?veins:crust,indices.map(i=>quad[i]),tint,outward);
      }
    }
  }
  const cap=rings.at(-1), outward=cap.middle.clone().sub(rings.at(-2).middle);
  const faceVertex=p=>({p,u:p.x*.71,v:(p.y+p.z)*.71});
  for(let i=0;i<contour.length;i++){
    triangle(crust,[cap.middle,cap.points[i],cap.points[(i+1)%contour.length]].map(faceVertex),.95,outward);
  }
  const shell=new THREE.Mesh(geometry(crust),stone);
  shell.castShadow=shell.receiveShadow=true;
  shell.add(new THREE.Mesh(geometry(veins),light));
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
  const bed=new THREE.InstancedMesh(stone,broken,16);
  const pose=new THREE.Object3D();
  for(let i=0;i<bed.count;i++){
    const a=i*2.4;
    const distance=i===0?0:1.48+(i%5)*.29;
    const size=i===0?2.3:.21+(i%4)*.13;
    pose.position.set(x+distance*Math.cos(a),i===0?-.07:.04,z+distance*.76*Math.sin(a));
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
  dust.boundingSphere=new THREE.Sphere(new THREE.Vector3(.3,8.4,-.35),4.8);
  dust.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const pose=new THREE.Object3D();
  root.add(dust);
  return (phase,reduced)=>{
    dust.visible=!reduced && phase>.54 && phase<.98;
    if(!dust.visible) return;
    for(let i=0;i<dust.count;i++){
      const t=THREE.MathUtils.clamp((phase-.54-(i%4)*.033)/.32,0,1);
      const radius=(1.32+i%4*.68)*(.96+.12*t);
      pose.position.set(.3+(i%2?1:-1)*radius,7.67+radius*.14+t*.68,-.12+.34*Math.sin(i+t));
      pose.rotation.set(t*1.1,i+t*.85,i*.6);
      const size=.045*Math.sin(Math.PI*t);
      pose.scale.set(size*.7,size*1.4,size);
      pose.updateMatrix();
      dust.setMatrixAt(i,pose.matrix);
    }
    dust.instanceMatrix.needsUpdate=true;
  };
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
  const core=cutStone(bodyRings(),mineral,light,0);
  core.name='meteor-crystal';
  for(const mesh of [core,cutStone(wingRings(-1),mineral,light,2),cutStone(wingRings(1),mineral,light,4)]){
    mesh.position.set(x,0,z);
    root.add(mesh);
    obstacles.push(mesh);
  }
  // Stacked boxes follow the waist and leave the space beneath both wings walkable.
  for(const [dx,y,dz,w,h,d] of [[0,1,0,2.36,2,1.55],[.18,3.9,-.16,1.8,3.8,1.25],
    [.29,6.9,-.28,2.05,2.2,1.35],[.46,8.92,-.37,1.3,1.85,.95],
    [-1.97,7.55,-.47,2.4,.66,.62],[2.52,7.82,-.48,2.8,.64,.65]]){
    box(x+dx,y,z+dz,w,h,d,0x302d39,true).visible=false;
  }
  return (seconds,reducedMotion)=>{
    const phase=reducedMotion?0:(seconds%8)/8;
    drift(phase,reducedMotion);
    light.uniforms.cycle.value=phase;
    light.uniforms.motion.value=reducedMotion?0:1;
  };
}
