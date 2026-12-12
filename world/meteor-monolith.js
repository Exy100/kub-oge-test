import * as THREE from '../vendor/three.module.js';
import { impactFire } from './impact-fire.js?v=2';
import { PLAYER_HEIGHT } from '../physics.js';

const height = 6 * PLAYER_HEIGHT;
const contour = [[-1,-.15],[-.72,-.78],[.08,-1],[.86,-.66],[1,.06],[.52,.79],[-.15,1],[-.79,.6]];
// Two narrow transitions interrupt the long faces where sections slid on impact.
const spine = [
  // elevation, centre X/Z, breadth, depth, twist
  [0,-.65,.14,2.08,1.61,-.14],[.12,-.54,.11,2.31,1.54,-.19],
  [.29,-.18,-.13,1.84,1.31,-.24],[.34,-.09,-.11,1.71,1.42,-.20],
  [.39,-.63,.10,1.35,1.11,-.03],[.58,-.20,-.20,1.63,1.25,.04],
  [.64,.28,-.31,1.78,1.33,.18],[.69,.64,-.44,1.46,1.05,.23],
  [.81,.97,-.62,1.39,.98,.17],[.89,1.22,-.68,1.11,.79,.10],
  [.97,1.65,-.83,.67,.57,.02],[1,1.8,-.86,.31,.24,.02],
];

function bodyRings() {
  return spine.map(([level,x,z,w,d,twist],row)=>{
    const middle=new THREE.Vector3(x,height*level,z);
    const points=contour.map(([cx,cz],i)=>{
      const ledge=(row===5 || row===6) && i===6 ? 1.31 : 1;
      const chipped=ledge*(1+.105*Math.sin(i*3.7+row*.83));
      const dx=cx*w*chipped,dz=cz*d*chipped;
      const slant=row===0 ? 0 : level===1 ? -.16*(1-cx)/2 : .22*cx+.13*Math.sin(i*3.1+row);
      return new THREE.Vector3(x+dx*Math.cos(twist)-dz*Math.sin(twist),middle.y+slant,
        z+dx*Math.sin(twist)+dz*Math.cos(twist));
    });
    return {middle,points,flow:level,length:height*level};
  });
}

// Endpoints describe the actual fracture directions. Two splinters share a seam on
// the left; a wide broken shoulder and a smaller spur protrude on the opposite face.
const fragments=[
  {root:[-.48,4.95,-.33],end:[-4.92,8.17,-1.56],width:1.07,depth:1.02,breakWidth:.39},
  {root:[.19,5.72,-.49],end:[4.98,6.46,-1.51],width:1.35,depth:1.31,breakWidth:.79},
  {root:[-1.02,2.08,-.14],end:[-3.33,5.81,.68],width:.77,depth:.81,breakWidth:.22},
  {root:[.46,2.04,-.23],end:[1.74,4.48,1.92],width:.68,depth:.71,breakWidth:.54},
  {root:[-.81,.48,-.28],end:[-2.08,2.42,-2.37],width:.78,depth:.91,breakWidth:.65},
];

function fragmentRings(fragment){
  const start=new THREE.Vector3(...fragment.root),end=new THREE.Vector3(...fragment.end);
  const axis=end.clone().sub(start).normalize();
  const lateral=new THREE.Vector3(-axis.z,0,axis.x).normalize();
  const up=lateral.clone().cross(axis);
  const section=[[-.95,-.48],[-.77,-.90],[.12,-.98],[.66,-.63],
    [.89,-.40],[.82,.53],[.18,.91],[-.68,.75]];
  const stations=[[0,.80],[.29,1],[.71,.87],[.84,.69],[1,fragment.breakWidth]];
  return stations.map(([reach,radius],row)=>{
    const middle=start.clone().lerp(end,reach);
    const points=section.map(([h,w])=>{
      const p=middle.clone().addScaledVector(up,h*radius*fragment.width)
        .addScaledVector(lateral,w*radius*fragment.depth);
      // A slanted terminal cleavage plane leaves both a sharp arris and a thick exposed end.
      const bevel=row===stations.length-1 ? h*.49+w*.32 : .09*w;
      return p.addScaledVector(axis,bevel);
    });
    return {middle,points,flow:start.y/height+reach*.28,length:reach*start.distanceTo(end)};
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
    if(data.charge) data.charge.push(...(v.charge??[0,1,0]));
    data.color.push(tint,tint,tint);
  }
}

function crystalVertex(p){
  // Object-space coordinates keep the growth bands continuous across adjoining facets.
  return {p,u:.23*p.x+.19*p.z,v:.17*p.y+.06*p.z};
}

// Each fissure is a recessed strip between two bevelled crust plates. Both use
// the same rim vertices so the light stays inside the cut at any camera angle.
function cutStone(rings,materials,light,seed){
  const crust=buffer(), crystal=buffer(), veins=buffer();
  crystal.charge=[];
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
        return {p,u:(side*.79+f*a.distanceTo(b))*.71,v:length*.71,flow,charge:[side+f,length/rings.at(-1).length,seed]};
      });
    });
    for(let j=1;j<strips.length;j++){
      const lower=strips[j-1], upper=strips[j];
      const outward=lower[0].p.clone().lerp(lower.at(-1).p,.5).sub(rings[j-1].middle);
      // The rind survives in connected plates around the foot and on sheltered faces.
      const level=(j-.5)/(rings.length-1);
      const exposure=Math.cos(side*Math.PI/4+level*3.7+seed*.63)+.68*level;
      const stone=exposure < -.33 || (seed===0 && j===1);
      const plate=stone ? crust : crystal;
      for(let k=0;k<lower.length-1;k++){
        const lit=cut && k===2;
        const bevel=cut && (k===1 || k===3);
        const tint=bevel ? .56 : .83+.14*Math.sin(side*2+Math.floor(j/2)+seed);
        let quad=[lower[k],lower[k+1],upper[k+1],upper[k]];
        if(lit) quad=quad.map((v,i)=>({...v,u:i===0 || i===3?0:1,v:v.flow+(side%3)*.018}));
        const surface=lit ? veins : plate;
        if(surface===crystal) quad=quad.map(v=>({...crystalVertex(v.p),charge:v.charge}));
        for(const indices of [[0,1,2],[0,2,3]])
          triangle(surface,indices.map(i=>quad[i]),tint,outward);
      }
    }
  }
  const cap=rings.at(-1), outward=cap.middle.clone().sub(rings.at(-2).middle);
  for(let i=0;i<contour.length;i++){
    triangle(crystal,[cap.middle,cap.points[i],cap.points[(i+1)%contour.length]].map(crystalVertex),.95,outward);
  }
  const crustCount=crust.position.length/3;
  for(const key of Object.keys(crust)) crust[key].push(...crystal[key]);
  const surface=geometry(crust);
  const charge=new Float32Array(surface.attributes.position.count*3);
  charge.set(crystal.charge,crustCount*3);
  surface.setAttribute('chargeCoord',new THREE.BufferAttribute(charge,3));
  surface.addGroup(0,crustCount,0);
  surface.addGroup(crustCount,crystal.position.length/3,1);
  const shell=new THREE.Mesh(surface,materials);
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

function impactBed(root,x,z,mineral,soil){
  const {map,bumpMap}=mineral;
  const stone=new THREE.DodecahedronGeometry(1);
  const broken=new THREE.MeshStandardMaterial({map,bumpMap,bumpScale:.065,color:0xc4b5b1,roughness:.95});
  const bed=new THREE.InstancedMesh(stone,broken,24);
  const pose=new THREE.Object3D();
  const sites=[];
  const vertices=stone.attributes.position;
  let top=0;
  for(let j=1;j<vertices.count;j++) if(vertices.getY(j)>vertices.getY(top)) top=j;
  const contact=new THREE.Vector3().fromBufferAttribute(vertices,top).multiplyScalar(.98);
  const hotFragments=new Set([2,4,6,7,11,14,19,23]);
  for(let i=0;i<bed.count;i++){
    const a=i*2.4;
    const distance=i===0?0:1.45+(i%8)*.37;
    const size=i===0?2.3:.21+(i%4)*.13;
    pose.position.set(x+distance*Math.cos(a),i===0?-.07:.09,z+distance*.76*Math.sin(a));
    pose.rotation.set(.19*Math.sin(i),a,.14*Math.cos(i));
    pose.scale.set(size,i===0?.44:.15+.19*(i%3),size*.79);
    pose.updateMatrix();
    bed.setMatrixAt(i,pose.matrix);
    if(hotFragments.has(i)) sites.push(contact.clone().applyMatrix4(pose.matrix));
  }
  bed.castShadow=bed.receiveShadow=true;
  root.add(bed);
  return impactFire(root,sites,[broken,soil,mineral]);
}

function crownDust(root,x,z,shoulders){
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
      const edge=shoulders[i%2][i>>1], reach=.37+.165*Math.floor(i/2);
      const t=THREE.MathUtils.clamp((phase-.62-reach*.11)/.28,0,1);
      pose.position.copy(edge);
      pose.position.y+=.06+t*.73;
      pose.position.z+=.12*Math.sin(i+t);
      pose.rotation.set(t*1.1,i+t*.85,i*.6);
      const size=.045*Math.sin(Math.PI*t);
      pose.scale.set(size*.7,size*1.4,size);
      pose.updateMatrix();
      dust.setMatrixAt(i,pose.matrix);
    }
    dust.instanceMatrix.needsUpdate=true;
  };
}

// Each lattice plane carries two families of bonds. Trace just the first
// two crossings under the surface, fading deeper cells into the amethyst.
const latticeShader=`
  vec3 latticeAxes(vec3 p){
    p.xz=mat2(.891007,.45399,-.45399,.891007)*p.xz;
    p.yz=mat2(.939693,.34202,-.34202,.939693)*p.yz;
    return p;
  }

  float latticePlanes(vec3 origin,vec3 ray,float pixel){
    float speed=abs(ray.z);
    if(speed<.08)return 0.;
    float depth=fract(-origin.z*sign(ray.z))/speed;
    float light=0.;
    for(int i=0;i<2;i++){
      vec2 offset=abs(fract(origin.xy+ray.xy*depth+.5)-.5);
      vec2 distanceToBond=offset*speed/sqrt(ray.xy*ray.xy+speed*speed);
      float edge=min(distanceToBond.x,distanceToBond.y);
      float bond=1.-smoothstep(.008,.018+pixel,edge);
      float node=1.-smoothstep(.019,.054+pixel,length(offset));
      float fade=smoothstep(0.,.35,depth)*(1.-smoothstep(.38,1.80,depth));
      light=max(light,fade*(.24*bond+node));
      depth+=1./speed;
    }
    return light*smoothstep(.08,.32,speed);
  }

  float crystalLattice(vec3 point,vec3 ray,vec3 eye,vec3 facet){
    float facing=dot(normalize(eye),facet);
    float reveal=smoothstep(.5,.75,facing)*(1.-smoothstep(.81,.98,facing));
    reveal*=1.-smoothstep(3.,6.,length(eye));
    vec3 start=latticeAxes(point+.07*ray)/.14;
    float pixel=.58*max(length(dFdx(start)),length(dFdy(start)));
    reveal*=1.-smoothstep(.036,.10,pixel);
    if(reveal<=0.)return 0.;
    vec3 direction=latticeAxes(ray);
    float cells=latticePlanes(start,direction,pixel);
    cells=max(cells,latticePlanes(start.yzx,direction.yzx,pixel));
    cells=max(cells,latticePlanes(start.zxy,direction.zxy,pixel));
    return cells*reveal;
  }
`;

function amethystMaterial(map,bumpMap){
  const material=new THREE.MeshPhysicalMaterial({map,bumpMap,vertexColors:true,bumpScale:.027,
    roughness:.26,metalness:.08,clearcoat:.52,clearcoatRoughness:.22,ior:1.54});
  // Composite growth zones along a refracted ray inside each facet. The depth buffer
  // still represents the solid mineral, including where two horns overlap.
  const arcClock={value:0};
  material.userData.arcClock=arcClock;
  material.onBeforeCompile=shader=>{
    shader.uniforms.arcClock=arcClock;
    const varyings='varying vec3 crystalPoint; varying vec3 crystalEye; varying vec3 crystalNormal; varying vec3 arcCoord;';
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+varyings+'\nattribute vec3 chargeCoord;')
      .replace('#include <project_vertex>',`
        #include <project_vertex>
        crystalPoint=position;
        crystalEye=(-mvPosition.xyz)*mat3(modelViewMatrix);
        crystalNormal=normal;
        arcCoord=chargeCoord;
      `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+varyings+'\nuniform float arcClock;\n'+latticeShader)
      .replace('#include <map_fragment>',`
        vec3 facet=normalize(crystalNormal);
        vec3 ray=refract(-normalize(crystalEye),facet,1.0/1.54);
        vec3 stepInside=ray/max(.55,-dot(facet,ray));
        // Project a model-space travel distance using the same axes as crystalVertex.
        vec2 drift=vec2(dot(stepInside,vec3(.23,0.,.19)),dot(stepInside,vec3(0.,.17,.06)));
        vec3 core=texture2D(map,vMapUv+.46*drift).rgb*vec3(.85,.75,1.08);
        vec3 band=texture2D(map,vMapUv*.91+.21*drift+vec2(.11,.24)).rgb;
        vec3 veil=texture2D(map,vMapUv*1.14+.065*drift+vec2(.36,.08)).rgb;
        float bandOpacity=.12+.50*smoothstep(.035,.15,band.r);
        float veilOpacity=.05+.37*smoothstep(.055,.19,veil.r);
        vec3 layered=mix(core,band*vec3(1.21,1.08,1.32),bandOpacity);
        diffuseColor.rgb*=mix(layered,veil*vec3(1.54,1.51,1.49),veilOpacity);
      `).replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float lattice=crystalLattice(crystalPoint,ray,crystalEye,facet);
        totalEmissiveRadiance+=lattice*vec3(.19,.16,.46)*(1.-veilOpacity)*(1.-bandOpacity*.58);
        // Coordinates follow the perimeter and length of the rock, including the seam at side eight.
        float along=arcCoord.y, seed=arcCoord.z;
        float zig=abs(fract(along*6.5+seed*.27)-.5)*.52
                 +abs(fract(along*14.4+seed*.11)-.5)*.18;
        float lane=arcCoord.x-1.15-zig-.54*sin(along*7.+seed)+seed*.68;
        float d=abs(fract(lane*.25+.5)-.5)*4.;
        float branch=abs(fract((lane-1.9*(along-.43))*.25+.5)-.5)*4.;
        float fork=smoothstep(.42,.46,along)*(1.-smoothstep(.59,.70,along));
        float aa=clamp(fwidth(lane)*.65,.002,.055);
        float line=1.-smoothstep(.008,.028+aa,d);
        line=max(line,fork*(1.-smoothstep(.004,.014+aa,branch)));
        float halo=1.-smoothstep(.014,.078+aa,d);
        float pass=mod(arcClock-seed*.71+8.,4.)/4.;
        float wake=1.65*pass-.16-along;
        float energy=smoothstep(-.07,.08,wake)*(1.-smoothstep(.11,.48,wake));
        energy*=smoothstep(.04,.13,along)*(1.-smoothstep(.87,.97,along));
        totalEmissiveRadiance+=energy*(line*vec3(.79,.48,1.)+halo*vec3(.22,.045,.49));
      `);
  };
  return material;
}

export function buildMeteor(root,box,obstacles,x,z,soil){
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
  const burn=impactBed(root,x,z,mineral,soil);
  const shoulders=[];
  const light=veinMaterial();
  const amethystMap=texture('amethyst.webp');
  amethystMap.colorSpace=THREE.SRGBColorSpace;
  const amethyst=amethystMaterial(amethystMap,texture('amethyst-relief.webp'));
  const materials=[mineral,amethyst];
  const body=bodyRings();
  const core=cutStone(body,materials,light,0);
  core.name='meteor-crystal';
  function place(mesh){
    mesh.position.set(x,0,z);
    root.add(mesh);
    obstacles.push(mesh);
  }
  place(core);
  function addColliders(rings){
    for(let j=1;j<rings.length;j++){
      const bounds=new THREE.Box3().setFromPoints([...rings[j-1].points,...rings[j].points]);
      const size=bounds.getSize(new THREE.Vector3()), mid=bounds.getCenter(new THREE.Vector3());
      box(x+mid.x,mid.y,z+mid.z,size.x*.88,size.y,size.z*.86,0x302d39,true).visible=false;
    }
  }
  addColliders(body);
  fragments.forEach((fragment,i)=>{
    const rings=fragmentRings(fragment);
    const mesh=cutStone(rings,materials,light,i+1);
    mesh.name='meteor-horn';
    place(mesh);
    addColliders(rings);
    if(i<2) shoulders.push(rings.slice(1).map(r=>r.points.reduce((top,p)=>p.y>top.y?p:top)));
  });
  const drift=crownDust(root,x,z,shoulders);
  return (seconds,reducedMotion)=>{
    const phase=reducedMotion?0:(seconds%8)/8;
    drift(phase,reducedMotion);
    burn(seconds,reducedMotion);
    amethyst.userData.arcClock.value=reducedMotion ? 2.15 : seconds%8;
    light.uniforms.cycle.value=phase;
    light.uniforms.motion.value=reducedMotion?0:1;
  };
}
