import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js';

// The tail stays docked; only the optical head turns to watch a nearby player.
export const MINER_YAW=-1.08;
export const MINER_SCALE=1.24;
const socketZ=-1.04;
const plum=0x532d63, shadow=0x291d37, violet=0x71407c, copper=0xa86134, lip=0xdd9958;
const turquoise=0x57ffdf, glass=0x172d39;
const shellY=1.02,shellZ=-.21;

// Points on the shell cheek, listed from the rim to the hub in (z,y).
const spiral=[[.02,-.63],[.35,-.63],[.47,-.51],[.47,-.32],[.58,-.23],[.58,.18],
  [.44,.29],[.44,.45],[.27,.55],[-.17,.55],[-.32,.44],[-.32,.34],[-.48,.22],
  [-.48,-.15],[-.34,-.28],[-.34,-.38],[.10,-.38],[.24,-.27],[.24,-.18]];
function buildSpiral(body){
  const positions=[],uvs=[],indices=[];
  const points=spiral.map(([z,y])=>new T.Vector2(z,y));
  const path=[0];
  for(let i=1;i<points.length;i++)path.push(path[i-1]+points[i-1].distanceTo(points[i]));
  for(const side of [-1,1]){
    const base=positions.length/3;
    for(let i=0;i<points.length;i++){
      const tangent=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize();
      for(const edge of [-1,1]){
        const w=.048*edge;
        positions.push(side*.455,shellY+points[i].y+tangent.x*w,shellZ+points[i].x-tangent.y*w);
        uvs.push(path[i]/path.at(-1),(edge+1)/2);
      }
      if(i){const k=base+2*i;indices.push(k-2,k-1,k,k,k-1,k+1)}
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geo.setIndex(indices);
  const uniforms={phase:{value:0},running:{value:0}};
  const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms,toneMapped:false,
    vertexShader:'varying vec2 trackUV; void main(){trackUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 trackUV;uniform float phase,running;
    void main(){
      float d=abs(fract(trackUV.x-phase+.5)-.5);
      float pulse=(1.-smoothstep(.01,.17,d))*running;
      float core=1.-smoothstep(.20,.51,abs(trackUV.y-.5));
      float bevel=smoothstep(.0,.18,min(trackUV.y,1.-trackUV.y));
      vec3 pink=mix(vec3(.048,.016,.060),mix(vec3(.46,.018,.26),vec3(.95,.10,.56),core),bevel);
      gl_FragColor=vec4(mix(pink,vec3(1.,.70,.92),pulse*bevel*(.46+.54*core)),1.);
      #include <colorspace_fragment>
    }`});
  const mesh=new T.Mesh(geo,mat);mesh.name='miner-spiral';body.add(mesh);
  return uniforms;
}
export function buildMinerSnail(body){
  const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.33,roughness:.47});
  // A soft enamel gradient catches the light across the broad, flat shell panels.
  // Object-space grain fades before it can shimmer at gameplay distances.
  metal.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 armourPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\narmourPos=position;');
    shader.fragmentShader='varying vec3 armourPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float stroke=dot(armourPos,vec3(3.,145.,22.));
      float brush=sin(stroke)*sin(stroke*.37+.7)*(1.-smoothstep(.5,2.,fwidth(stroke)));
      diffuseColor.rgb*=.86+.15*smoothstep(.08,1.65,armourPos.y)+.033*brush;
    `);
  };
  paintedPart(body,'miner-armour',metal,({block,face})=>{
    block(0,.16,0,.83,.29,1.96,shadow,.085);
    block(0,.32,-.05,.95,.28,1.81,plum,.09);
    for(const side of [-1,1]){
      for(const z of [-.63,.61])block(side*.43,.14,z,.17,.23,.31,lip,.035);
      for(const z of [-.32,-.06,.20])block(side*.476,.32,z,.018,.18,.016,shadow,.004);
    }
    block(0,.28,-.91,.32,.22,.26,copper);
    block(0,.28,socketZ,.23,.17,.09,shadow);
    // Successive octagonal courses leave a stepped bronze shoulder and a recessed enamel cheek.
    const profile=[[-.448,.91],[-.42,.96],[-.37,.96],[-.33,1],[-.26,1],[-.22,.98],
      [.22,.98],[.26,1],[.33,1],[.37,.96],[.42,.96],[.448,.91]];
    // Square armour tiles climb the edge in short steps, like the approved voxel shell.
    const contour=[[.64,.31],[.52,.35],[.52,.48],[.37,.51],[.37,.64],[-.34,.64],
      [-.34,.52],[-.49,.52],[-.49,.38],[-.63,.33],[-.69,-.32],[-.54,-.36],
      [-.54,-.50],[-.37,-.52],[-.37,-.64],[.32,-.64],[.37,-.52],[.51,-.50],
      [.51,-.37],[.64,-.32]];
    // The profile is written in (z,y) order.
    const rings=profile.map(([x,r])=>contour.map(([z,y])=>[x,shellY+y*1.17*r,shellZ+z*1.18*r]));
    // The stepped contour is concave, so triangulate the cheeks instead of using a triangle fan.
    const tris=T.ShapeUtils.triangulateShape(contour.map(([z,y])=>new T.Vector2(z,y)),[]);
    for(const [a,b,c] of tris){
      face([rings[0][a],rings[0][b],rings[0][c]],plum);
      face([rings.at(-1)[c],rings.at(-1)[b],rings.at(-1)[a]],plum);
    }
    const courses=[violet,shadow,lip,copper,shadow,plum,shadow,copper,lip,shadow,violet];
    for(let i=1;i<rings.length;i++)for(let j=0;j<contour.length;j++){
      const k=(j+1)%contour.length;
      face([rings[i-1][j],rings[i][j],rings[i][k],rings[i-1][k]],courses[i-1]);
    }
    for(const s of [-1,1]){
      // Paired slots run outside the spiral on the broad side plate.
      for(const z of [-.17,-.03,.11])block(s*.45,shellY+.63,shellZ+z,.014,.025,.072,shadow,.004);
      for(const [yy,zz] of [[.42,.31],[-.46,-.24],[.18,-.34]]){
        block(s*.450,shellY+yy,shellZ+zz,.003,.013,.13,0x39213e,.001);
      }
      block(s*.473,shellY+.015,shellZ,.10,.43,.44,copper,.045);
      block(s*.518,shellY+.015,shellZ,.055,.38,.39,lip,.030);
      block(s*.553,shellY+.015,shellZ,.028,.274,.28,shadow,.028);
      block(s*.572,shellY+.015,shellZ,.021,.175,.173,turquoise,.018);
    }
  });
  const head=new T.Group();head.position.set(0,.29,.65);body.add(head);
  paintedPart(head,'miner-optics',metal,({block})=>{
    block(0,.17,.12,.80,.58,.69,violet,.075);
    block(0,.18,.462,.69,.42,.055,shadow);
    block(0,.18,.492,.61,.345,.022,glass);
    block(0,.102,.509,.105,.032,.015,turquoise,.004);
    for(const s of [-1,1]){
      for(const h of [.16,.29])block(s*.401,h,.14,.018,.055,.23,0xff4eb0,.008);
      block(s*.065,.126,.51,.034,.035,.015,turquoise,.004);
      block(s*.15,.226,.51,.174,.062,.020,turquoise,.005,s*.46);
      block(s*.205,.256,.51,.054,.061,.019,0xb2ffe6,.008,s*.32);
      block(s*.225,.61,.02,.105,.79,.13,shadow,.02,-s*.15);
      block(s*.27,.96,.02,.325,.33,.34,plum);
      block(s*.27,.96,.195,.255,.24,.03,glass);
      block(s*.27,.924,.214,.102,.036,.021,turquoise,.005);
      for(const dx of [-.05,.05])block(s*.27+dx,.96,.214,.038,.081,.022,turquoise,.006);
    }
  });
  const signal=buildSpiral(body);
  return (time,active,reduced,bearing)=>{
    signal.phase.value=reduced?0:(time%2.6)/2.6;
    signal.running.value=active&&!reduced?1:0;
    head.rotation.y=T.MathUtils.clamp(bearing,-.65,.65);
    head.rotation.x=active&&!reduced?.032*Math.sin(time*2.42):0;
  };
}

// Both plugs and the sleeve are on the same curve as the rubber lead.
export function buildMinerLead(island,baseX,baseY,baseZ,gpuX,gpuZ){
  const start=new T.Vector3(baseX+Math.sin(MINER_YAW)*socketZ*MINER_SCALE,baseY+.28*MINER_SCALE,baseZ+Math.cos(MINER_YAW)*socketZ*MINER_SCALE);
  const end=new T.Vector3(gpuX+1.70,baseY+.17,gpuZ+.15);
  const curve=new T.CatmullRomCurve3([start,start.clone().add(new T.Vector3(.27,.055,-.13)),
    new T.Vector3(gpuX+.83,baseY+.09,gpuZ-.35),end.clone().add(new T.Vector3(-.35,0,0)),end]);
  const lead=new T.Group();lead.name='miner-lead';island.add(lead);
  lead.add(new T.Mesh(new T.TubeGeometry(curve,20,.080,8,false),new T.MeshStandardMaterial({color:0x383042,roughness:.76})));
  const plug=new T.MeshStandardMaterial({vertexColors:true,metalness:.38,roughness:.42});
  const housing=new T.Group();housing.position.copy(end);lead.add(housing);
  paintedPart(housing,'miner-gpu-plug',plug,({block})=>{
    block(.18,-.13,0,.71,.08,.52,shadow);
    block(.17,.025,0,.55,.33,.42,copper);
    block(.20,.048,0,.48,.30,.43,lip,.04);
    block(.19,.055,.218,.31,.18,.023,shadow);
    block(.19,.055,.234,.23,.092,.016,turquoise,.008);
    for(const dx of [-.16,-.24])block(dx,0,0,.065,.18,.20,shadow,.012);
  });
  return lead;
}
