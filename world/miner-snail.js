import * as T from '../vendor/three.module.js';
import {minerFinish} from './miner-finish.js?v=2';
import {loadPhase,envelope} from './miner-load.js';
import {paintedPart} from './painted-part.js';

// The tail stays docked; only the optical head turns to watch a nearby player.
export const MINER_YAW=-.82;
export const MINER_SCALE=1.24;
const socketZ=-1.04;
const plum=0x633967, shadow=0x302039, violet=0x925692, copper=0xc68048, lip=0xf4b86d;
const turquoise=0x5affec, glass=0x111829;
const shellY=1.05,shellZ=-.23;

// The side plate carries a stepped bus, two taps and a short lower return.
// Their UVs share one clock, so a packet reaches a junction before it lights its tap.
const traces=[
  {start:0,end:1,points:[[.40,-.53],[.40,-.40],[.50,-.32],[.50,.02],[.39,.09],[.39,.33],[.25,.39],[.25,.52],[-.06,.52]]},
  {start:.48,end:.83,points:[[.39,.09],[.25,.16],[.25,.30],[-.24,.30]]},
  {start:.28,end:.57,points:[[.50,-.17],[.35,-.17],[.35,.06],[.39,.09]]},
  {start:.06,end:.5,points:[[.25,-.54],[.16,-.45],[.16,-.34],[.09,-.30]]},
  {start:.2,end:.55,points:[[.16,-.45],[-.23,-.45]]}
];
function buildSpiral(body){
  const positions=[],uvs=[],indices=[];
  for(const side of [-1,1])for(const trace of traces){
    const points=trace.points.map(([z,y])=>new T.Vector2(z,y));
    const path=[0],base=positions.length/3;
    for(let i=1;i<points.length;i++)path.push(path[i-1]+points[i-1].distanceTo(points[i]));
    for(let i=0;i<points.length;i++){
      const tangent=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize();
      for(const edge of [-1,1]){
        const w=.024*edge;
        positions.push(side*.586,shellY+points[i].y+tangent.x*w,shellZ+points[i].x-tangent.y*w);
        uvs.push(trace.start+(trace.end-trace.start)*path[i]/path.at(-1),(edge+1)/2);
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
export function buildMinerSnail(body,metal=minerFinish()){
  paintedPart(body,'miner-armour',metal,({block,face})=>{
    block(0,.16,0,.83,.29,1.96,shadow,.085);
    block(0,.32,-.05,.95,.28,1.81,plum,.09);
    for(const side of [-1,1]){
      for(const z of [-.70,.65]){
        block(side*.44,.110,z,.23,.21,.34,copper,.042);
        block(side*.46,.135,z,.22,.19,.32,lip,.041);
      }
      // Segmented runners taper up under the head at the front of the chassis.
      for(const z of [-.58,-.29,0,.29]){
        block(side*.445,.28,z,.09,.22,.275,plum,.022);
      }
      const cheek=[[.22,.38],[.62,.64],[.78,.60],[.77,.32]];
      const outer=cheek.map(([z,y])=>[side*.418,y,z]);
      const inner=cheek.map(([z,y])=>[side*.32,y,z]);
      face(side<0?outer.slice().reverse():outer,0x77497b);
      for(let i=0;i<cheek.length;i++){
        const j=(i+1)%cheek.length,quad=[inner[i],outer[i],outer[j],inner[j]];
        face(side<0?quad.reverse():quad,plum);
      }
    }
    block(0,.28,-.91,.32,.22,.26,copper);
    block(0,.28,socketZ,.23,.17,.09,shadow);
  });
  // The pressure stroke tips only the heavy shell; the foot and cable gland stay planted.
  const hinge=new T.Group(),shell=new T.Group();
  hinge.name='miner-shell-hinge';hinge.position.y=.38;shell.position.y=-.38;
  body.add(hinge);hinge.add(shell);
  paintedPart(shell,'miner-shell-plates',metal,({block,face})=>{
    // The brass strap stands proud of the tread. Each cheek steps back into
    // a smaller bevel so the edge reads as gold from both front and side views.
    const contour=[[.68,.23],[.59,.32],[.59,.46],[.45,.49],[.42,.61],[.25,.64],
      [.21,.73],[-.24,.73],[-.28,.64],[-.45,.61],[-.47,.49],[-.60,.44],
      [-.61,.30],[-.72,.23],[-.74,-.25],[-.62,-.35],[-.55,-.51],[-.40,-.63],
      [-.22,-.71],[.26,-.71],[.43,-.63],[.55,-.50],[.62,-.34],[.68,-.29]];
    const ring=(x,scale)=>contour.map(([z,y])=>[x,shellY+y*scale,shellZ+z*scale]);
    const sections=[[-.573,.82],[-.55,.87],[-.52,.87],[-.51,.935],[-.46,.98],
      [-.34,.98],[-.31,.94],[-.27,.965],[.27,.965],[.31,.94],[.34,.98],
      [.46,.98],[.51,.935],[.52,.87],[.55,.87],[.573,.82]];
    const finishes=[violet,plum,shadow,lip,copper,lip,shadow,plum,shadow,lip,copper,lip,shadow,plum,violet];
    const rings=sections.map(([x,r])=>ring(x,r));
    for(let i=1;i<rings.length;i++)for(let j=0;j<contour.length;j++){
      const k=(j+1)%contour.length;
      face([rings[i-1][j],rings[i][j],rings[i][k],rings[i-1][k]],finishes[i-1]);
    }
    // Clip horizontal enamel courses to the silhouette. A narrow bevel at each
    // joint catches the light and still leaves a continuous backing behind the seams.
    const cheek=contour.map(([z,y])=>new T.Vector2(z*.82,y*.82));
    function clip(points,level,above){
      const out=[];
      points.forEach((v,i)=>{
        const prev=points[(i+points.length-1)%points.length];
        if((prev.y>level)!==(v.y>level))out.push(prev.clone().lerp(v,(level-prev.y)/(v.y-prev.y)));
        if(above?v.y>=level:v.y<=level)out.push(v);
      });
      return out;
    }
    const seams=[-.65,-.39,-.15,.10,.35,.51,.65];
    const enamels=[0x613367,0x69376e,0x774078,0x824783,0x894c89,0x93528e];
    for(const side of [-1,1]){
      const point=(x,v)=>[side*x,shellY+v.y,shellZ+v.x];
      function cap(points,x,color){
        for(const tri of T.ShapeUtils.triangulateShape(points,[])){
          const vertices=tri.map(i=>point(x,points[i]));
          face(side<0?vertices:vertices.reverse(),color);
        }
      }
      cap(cheek,.573,shadow);
      for(let row=0;row<enamels.length;row++){
        const panel=clip(clip(cheek,seams[row]+.006,true),seams[row+1]-.006,false);
        const mid=panel.reduce((sum,p)=>sum.add(p),new T.Vector2()).multiplyScalar(1/panel.length);
        const inset=panel.map(p=>p.clone().lerp(mid,.046));
        cap(inset,.584,enamels[row]);
        panel.forEach((p,i)=>{
          const j=(i+1)%panel.length;
          const quad=[point(.573,p),point(.584,inset[i]),point(.584,inset[j]),point(.573,panel[j])];
          face(side>0?quad:quad.reverse(),enamels[row]);
        });
      }
      for(const [z,y] of [[-.06,.52],[-.24,.30],[-.23,-.45]]){
        block(side*.587,shellY+y,shellZ+z,.021,.055,.040,0xff4eb0,.009);
      }
      // The offset, raised bezel has a black gasket and a faceted cyan lens.
      const z=shellZ-.18,y=shellY-.055;
      block(side*.59,y,z,.09,.58,.57,shadow,.07);
      block(side*.646,y,z,.15,.53,.52,copper,.065);
      block(side*.721,y+.015,z,.07,.48,.47,lip,.045);
      block(side*.760,y+.013,z,.037,.35,.34,shadow,.028);
      block(side*.786,y+.010,z,.028,.212,.201,0x18c7c7,.017);
      block(side*.802,y+.023,z+.012,.012,.17,.161,turquoise,.008);
    }
  });
  const head=new T.Group();head.position.set(0,.31,.73);body.add(head);
  paintedPart(head,'miner-optics',metal,({block})=>{
    block(0,.19,.13,.91,.65,.74,violet,.105);
    block(0,.19,.498,.79,.47,.052,shadow,.026);
    block(0,.19,.525,.72,.395,.020,glass,.014);
    block(0,.098,.54,.133,.035,.015,turquoise,.005);
    for(const s of [-1,1]){
      for(const h of [.17,.30])block(s*.455,h,.12,.021,.052,.22,0xff4eb0,.008);
      block(s*.083,.126,.54,.036,.042,.015,turquoise,.004);
      for(let i=0;i<3;i++)block(s*(.132+i*.052),.216+i*.029,.54,.056,.052+i*.014,.016,turquoise,.003);
    }
  });
  const eyes=[-1,1].map(side=>{
    const pivot=new T.Group();pivot.position.set(side*.21,.35,.095);head.add(pivot);
    paintedPart(pivot,'miner-eye-stalk',metal,({block})=>{
      block(side*.075,.29,0,.112,.80,.135,shadow,.025,-side*.19);
      block(side*.145,.685,0,.33,.35,.35,plum,.054);
      block(side*.145,.685,.174,.26,.248,.029,glass,.018);
    });
    const iris=new T.Group();iris.position.set(side*.145,.685,.194);pivot.add(iris);
    paintedPart(iris,'miner-eye-pixels',metal,({block})=>{
      block(0,-.041,0,.109,.037,.018,turquoise,.004);
      for(const dx of [-.055,.055])block(dx,0,0,.038,.087,.018,turquoise,.004);
    });
    return {pivot,iris,side};
  });
  const signal=buildSpiral(shell);
  // Slow inspection, a quick glance and a double blink have distinct timings.
  const gesture=(t,start,end)=>{
    if(t<=start || t>=end)return 0;
    const wave=Math.sin(Math.PI*(t-start)/(end-start));return wave*wave;
  };
  let lastTime=null,lastHP=null,hitTime=-Infinity;
  return (time,active,reduced,bearing=null,hp=null,docked=true,stroke=0)=>{
    const dt=lastTime===null?null:Math.max(0,time-lastTime);
    lastTime=time;
    if(hp!==null && lastHP!==null && hp<lastHP && active)hitTime=time;
    lastHP=hp;
    const phase=loadPhase(time);
    signal.phase.value=reduced?0:Math.min(1,phase/.35);
    signal.running.value=active && docked && !reduced?1-T.MathUtils.smoothstep(phase,.35,.52):0;
    if(!active && !reduced)return head.rotation.y; // Hold the captured pose while the enemy clock is paused.
    const t=reduced?0:time%11;
    const windup=reduced || !docked?0:envelope(phase,.02,.28,.40);
    const push=reduced || !docked?0:envelope(phase,.29,.44,.70);
    hinge.rotation.x=-.095*windup+.155*push;
    hinge.scale.y=1+.035*windup-.07*push;
    const inspect=gesture(t,1.2,4.9),glance=gesture(t,6.1,7.9);
    const target=bearing??(.23*inspect-.31*glance);
    const turn=target-head.rotation.y;
    head.rotation.y=reduced || dt===null?target:head.rotation.y+Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-10*dt));
    head.position.z=.73+.095*push+Math.cos(head.rotation.y)*stroke*(reduced?.25:1);
    head.position.x=Math.sin(head.rotation.y)*stroke*(reduced?.25:1);
    const recoil=reduced?0:gesture(time-hitTime,0,.42);
    head.rotation.x=.17*push-.065*windup+.24*recoil+.12*inspect-.07*glance+(reduced?0:.019*Math.sin(time*2.42));
    for(const {pivot,iris,side} of eyes){
      const local=t+(side+1)*.09;
      pivot.rotation.x=-.28*recoil+.21*gesture(local,1.4,4.3)-.10*glance;
      pivot.rotation.z=side*(.16*glance-.09*inspect);
      pivot.rotation.y=side*.19*gesture(local,4.1,5.6);
      const blink=Math.max(gesture(local,3.1,3.39),gesture(local,8.3,8.57),gesture(local,8.71,8.94));
      iris.scale.y=1-.88*blink;
    }
    return head.rotation.y;
  };
}

// Both plugs and the sleeve are on the same curve as the rubber lead.
export function buildMinerLead(island,baseX,baseY,baseZ,gpuX,gpuZ,plug=minerFinish()){
  const start=new T.Vector3(baseX+Math.sin(MINER_YAW)*socketZ*MINER_SCALE,baseY+.28*MINER_SCALE,baseZ+Math.cos(MINER_YAW)*socketZ*MINER_SCALE);
  const end=new T.Vector3(gpuX+1.70,baseY+.17,gpuZ+.15);
  const curve=new T.CatmullRomCurve3([start,start.clone().add(new T.Vector3(.27,.055,-.13)),
    new T.Vector3(gpuX+.83,baseY+.09,gpuZ-.35),end.clone().add(new T.Vector3(-.35,0,0)),end]);
  const lead=new T.Group();lead.name='miner-lead';island.add(lead);
  const rubber=new T.MeshStandardMaterial({color:0x3d3441,roughness:.58});
  const command={value:-2};
  rubber.onBeforeCompile=shader=>{
    shader.uniforms.command=command;
    shader.vertexShader='varying vec2 sleeveUv;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nsleeveUv=uv;');
    shader.fragmentShader='varying vec2 sleeveUv;uniform float command;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 twist=vec2(sleeveUv.x*26.+sleeveUv.y*4.,sleeveUv.x*26.-sleeveUv.y*4.);
      vec2 weave=cos(6.28318*twist)*(1.-smoothstep(vec2(.12),vec2(.50),fwidth(twist)));
      diffuseColor.rgb*=.95+.24*max(weave.x,weave.y);
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float d=sleeveUv.x-command;
      float trail=smoothstep(-.30,-.04,d)*(1.-smoothstep(.015,.085,d));
      float core=1.-smoothstep(.01,.065,abs(d));
      totalEmissiveRadiance+=trail*vec3(.82,.035,.31)+core*vec3(.74,.50,.28);
    `);
  };
  lead.userData.setLoad=(phase,working)=>{command.value=working?(phase-.35)/.26:-2};
  lead.add(new T.Mesh(new T.TubeGeometry(curve,32,.084,12,false),rubber));
  // Crimped rubber at each bend gives the cable the jointed silhouette of the drawing.
  const collars=new T.InstancedMesh(new T.CylinderGeometry(.091,.092,1,8),new T.MeshStandardMaterial({color:0x554956,roughness:.48}),5);
  const axis=new T.Vector3(0,1,0),pose=new T.Object3D();
  [.08,.16,.53,.82,.91].forEach((u,i)=>{
    pose.position.copy(curve.getPointAt(u));
    pose.quaternion.setFromUnitVectors(axis,curve.getTangentAt(u));
    pose.scale.y=.085;pose.updateMatrix();collars.setMatrixAt(i,pose.matrix);
  });
  lead.add(collars);
  const housing=new T.Group();housing.position.copy(end);lead.add(housing);
  paintedPart(housing,'miner-gpu-plug',plug,({block})=>{
    block(.18,-.13,0,.71,.08,.52,shadow);
    block(.17,.025,0,.55,.33,.42,copper,.046);
    block(.20,.048,0,.48,.30,.43,lip,.04);
    block(.19,.055,.218,.31,.18,.023,shadow);
    block(.19,.055,.234,.23,.092,.016,turquoise,.008);
    block(.17,.201,0,.16,.018,.12,shadow,.012);
    block(.17,.211,0,.103,.011,.064,turquoise,.006);
    for(const dx of [-.16,-.24])block(dx,0,0,.065,.18,.20,shadow,.012);
  });
  return lead;
}
