import {GUARDIAN_CONTACT as contact, GUARDIAN_RELEASE as release, GUARDIAN_END as end, GUARDIAN_SLIDE as slide} from './guardian-motion.js';
import * as T from '../vendor/three.module.js';

// Concept 08. Local +Z faces the service console. Each rigid assembly shares one draw call.
const enamel=0xef712a, rim=0xf99549, ivory=0xead0a0, graphite=0x333c3d;
const steel=0x586367, bronze=0xaf7950, brass=0xe7b974;

function assembly(parent,name,material,build){
  const positions=[],normals=[],colors=[],uvs=[],finishes=[];
  function piece(shape,color,x,y,z,rx=0,ry=0,rz=0){
    const geo=shape.index?shape.toNonIndexed():shape;
    geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)));
    geo.translate(x,y,z);
    const p=geo.attributes.position,n=geo.attributes.normal,c=new T.Color(color);
    const orange=color===enamel || color===rim;
    const polished=color===brass || color===bronze || color===steel;
    const roughness=orange ? .32 : polished ? .30 : .61;
    const metalness=orange ? .66 : polished ? .82 : .16;
    // A shallow crown on the milled covers carries the broad reflection across the face.
    geo.computeBoundingBox();
    const span=geo.boundingBox.getSize(new T.Vector3());
    const normal=new T.Vector3();
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getY(i),d=p.getZ(i);
      normal.fromBufferAttribute(n,i);
      if(orange && Math.abs(normal.z)>.96){
        normal.x+=.34*(a-x)/span.x;
        normal.y+=.29*(b-y)/span.y;
        normal.normalize();
      }
      positions.push(a,b,d);normals.push(normal.x,normal.y,normal.z);colors.push(c.r,c.g,c.b);
      finishes.push(roughness,metalness);
      uvs.push(Math.abs(n.getX(i))>.68?d:a,Math.abs(n.getY(i))>.68?d:b);
    }
  }
  function plate(points,depth,bevel,color,x,y,z,rx=0,ry=0,rz=0){
    const path=new T.Shape(points.map(([a,b])=>new T.Vector2(a,b)));
    const geo=new T.ExtrudeGeometry(path,{depth,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,steps:1});
    piece(geo.translate(0,0,-depth/2),color,x,y,z,rx,ry,rz);
  }
  function panel(w,h,d,cut,color,x,y,z,rz=0){
    const a=w/2,b=h/2,k=Math.min(cut,a*.6,b*.6);
    plate([[-a+k,b],[a-k,b],[a,b-k],[a,-b+k],[a-k,-b],[-a+k,-b],[-a,-b+k],[-a,b-k]],d,Math.min(.025,d*.16,k*.38),color,x,y,z,0,0,rz);
  }
  function wheel(r,d,color,x,y,z){
    piece(new T.CylinderGeometry(r,r,d,16),color,x,y,z,Math.PI/2);
  }
  build({piece,plate,panel,wheel});
  const geo=new T.BufferGeometry();
  for(const [key,values,width] of [['position',positions,3],['normal',normals,3],['color',colors,3],['uv',uvs,2],['surfaceFinish',finishes,2]]){
    geo.setAttribute(key,new T.Float32BufferAttribute(values,width));
  }
  const mesh=new T.Mesh(geo,material);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
  return mesh;
}

export function makeAntivirusGuardian(island){
  const root=new T.Group();root.name='board-antivirus';island.add(root);
  const loader=new T.TextureLoader();
  // Linear packed channels: R relief, G local roughness, B satin colour variation.
  const grain=loader.load(new URL('../assets/antivirus/satin-finish.webp',import.meta.url).href);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.anisotropy=4;
  const reflections=loader.load(new URL('../assets/antivirus/soft-reflections.webp',import.meta.url).href);
  reflections.mapping=T.EquirectangularReflectionMapping;reflections.colorSpace=T.SRGBColorSpace;
  const metal=new T.MeshStandardMaterial({vertexColors:true,map:grain,bumpMap:grain,bumpScale:.0009,
    envMap:reflections,envMapIntensity:1.42});
  // Each moulded panel, machined hinge and bumper keeps its finish in the batched mesh.
  metal.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 surfaceFinish; varying vec2 vFinish;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vFinish=surfaceFinish;');
    shader.fragmentShader='varying vec2 vFinish;\n'+shader.fragmentShader
      .replace('#include <map_fragment>','vec3 satin=texture2D(map,vMapUv).rgb; diffuseColor.rgb*=satin.b;')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(vFinish.x+(satin.g-.675)*.38,.15,.85);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=vFinish.y;');
  };
  const light=new T.MeshStandardMaterial({vertexColors:true,emissive:0x2cc5a4,emissiveIntensity:.5,roughness:.23});
  const chassis=new T.Group();root.add(chassis);
  assembly(chassis,'guardian-vault',metal,({panel,wheel,piece})=>{
    panel(1.53,.55,.96,.19,graphite,0,.60,0);
    panel(1.91,.94,1.10,.22,enamel,0,1.14,-.07);
    panel(1.87,.80,.06,.18,rim,0,1.17,.50);
    panel(1.77,.73,.05,.14,enamel,0,1.17,.544);
    for(const s of [-1,1]){
      for(const z of [-.51,.49]){
        panel(.36,.19,.26,.06,ivory,s*.65,1.58,z,-s*.12);
        panel(.26,.22,.25,.05,ivory,s*.83,.86,z);
      }
      for(const y of [.93,1.44])wheel(.028,.018,bronze,s*.71,y,.586);
      for(let i=0;i<2;i++)panel(.28,.042,.017,.012,graphite,s*.53,1.08+i*.11,.588);
      // Recessed cooling slots continue onto the cheek facing the side camera.
      for(let j=0;j<3;j++)panel(.038,.068,.31,.012,graphite,s*.969,1.07+j*.115,-.025);
      panel(.045,.29,.15,.04,ivory,s*.966,1.40,-.33);
    }
    panel(1.44,.34,.15,.13,steel,0,.68,.46);
    panel(1.30,.25,.11,.09,0x1b3339,0,.70,.57);
    panel(.87,.047,.038,.015,bronze,0,.53,.52);
    wheel(.298,.06,graphite,0,1.20,.607);
    wheel(.261,.07,bronze,0,1.20,.66);
    piece(new T.TorusGeometry(.191,.028,6,24),brass,0,1.20,.711);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3+.20;
      panel(.050,.19,.057,.013,brass,-Math.sin(a)*.20,1.20+Math.cos(a)*.20,.726,a);
    }
    wheel(.134,.051,ivory,0,1.20,.759);
  });
  const badgeLight=new T.MeshStandardMaterial({vertexColors:true,emissive:0x38e774,emissiveIntensity:.045});
  assembly(chassis,'guardian-check',badgeLight,({panel})=>{
    panel(.047,.078,.012,.01,0x3a8753,-.034,1.185,.793,.75);
    panel(.045,.133,.012,.01,0x3a8753,.022,1.204,.794,-.65);
  });
  const eyes=assembly(chassis,'guardian-optics',light,({panel})=>{
    for(const s of [-1,1])panel(.104,.131,.021,.03,0xa5ffdf,s*.30,.705,.64,-s*.04);
  });
  // Two rigid links per leg. The knee bends upward while the tread stays planted on the mount.
  const thigh=.50,shin=.62,legs=[];
  for(const side of [-1,1])for(const row of [-1,0,1]){
    const socket=new T.Vector3(side*.66,.51,row*.35);
    const ankle=new T.Vector3(side*(row===0?1.32:1.15),.074,row*.62);
    const yaw=Math.atan2(socket.z-ankle.z,ankle.x-socket.x);
    const hip=new T.Group();root.add(hip);
    const upper=assembly(hip,'guardian-leg',metal,({plate,wheel})=>{
      wheel(.102,.19,graphite,0,0,0);
      plate([[.02,.066],[.13,.099],[.43,.078],[thigh,.028],[thigh,-.043],[.12,-.070]],.15,.012,enamel,0,0,0);
      plate([[.10,.065],[.18,.083],[.39,.061],[.34,.036],[.15,.046]],.012,.004,rim,0,0,.084);
    });
    const lower=assembly(upper,'guardian-shin',metal,({wheel,plate})=>{
      wheel(.105,.19,graphite,0,0,0);
      for(const z of [-.104,.104])wheel(.058,.026,brass,0,0,z);
      plate([[0,.071],[.22,.083],[.36,.032],[.34,-.054],[.08,-.066]],.134,.011,bronze,0,0,0);
      plate([[.22,.041],[.32,.047],[shin,.021],[shin,-.025],[.30,-.045]],.09,.008,steel,0,0,0);
    });
    lower.position.x=thigh;
    const foot=assembly(root,'guardian-foot',metal,({plate,wheel,piece})=>{
      wheel(.057,.124,bronze,0,0,0);
      plate([[-.065,-.008],[-.018,.036],[.058,.011],[.132,-.034],[.112,-.049],[-.047,-.048]],.125,.008,graphite,0,0,0);
      piece(new T.BoxGeometry(.17,.026,.14),0x252e31,.035,-.061,0);
    });
    foot.position.copy(ankle);foot.rotation.y=yaw;
    legs.push({socket,ankle,hip,upper,lower});
  }
  const arms=[-1,1].map(s=>{
    const base=new T.Vector3(s*.66,.56,.30),rest=new T.Vector3(s*.82,.45,.84);
    const link=new T.Group();root.add(link);
    // Two sliding steel sections inside a fixed bronze cuff; endpoint is the palm pivot.
    assembly(link,'guardian-cuff',metal,({piece})=>{
      piece(new T.CylinderGeometry(.116,.132,.30,10),bronze,0,.15,0);
      piece(new T.CylinderGeometry(.143,.143,.055,10),brass,0,.29,0);
    });
    const elbow=new T.Group();root.add(elbow);
    assembly(elbow,'guardian-elbow',metal,({wheel})=>wheel(.10,.18,bronze,0,0,0));
    const upper=assembly(link,'guardian-upper-piston',metal,({piece})=>{
      piece(new T.CylinderGeometry(.086,.099,1,12),bronze,0,.5,0);
    });
    const piston=assembly(elbow,'guardian-piston',metal,({piece})=>{
      piece(new T.CylinderGeometry(.075,.092,1,10),steel,0,.5,0);
    });
    const hand=new T.Group();root.add(hand);
    assembly(hand,'guardian-palm',metal,({panel,wheel})=>{
      panel(.32,.33,.30,.08,enamel,0,0,0);
      wheel(.091,.04,bronze,0,.02,.17);wheel(.047,.02,brass,0,.02,.199);
    });
    const fingers=[-1,1].map(top=>{
      const finger=assembly(hand,'guardian-jaw',metal,({plate,panel})=>{
        const outline=[[-.07,-.06],[.05,-.14],[.28,-.135],[.45,-.065],[.53,.067],[.30,.035],[.09,.09],[-.055,.08]];
        plate(outline.map(([x,y])=>[-s*x,-top*y]),.22,.024,top>0?rim:enamel,0,0,0);
        panel(.080,.045,.15,.012,brass,-s*.27,-top*.064,.012,-s*top*.24);
      });
      finger.position.set(-s*.08,top*.142,.025);return finger;
    });
    return {s,base,rest,hand,link,upper,elbow,piston,fingers};
  });
  const up=new T.Vector3(0,1,0),axis=new T.Vector3(),target=new T.Vector3();
  function pose(time,reach,worldTarget,reduced){
    const age=reach?time-reach.at:Infinity;
    const active=age>=0 && age<end;
    const ramp=(a,b)=>active?T.MathUtils.smoothstep(age,a,b):0;
    const aim=ramp(0,.13)*(1-ramp(1.1,end));
    const brace=ramp(.08,.39)*(1-ramp(1.10,end));
    const thrust=ramp(slide,contact);
    const retract=ramp(release,1.34);
    const travel=thrust*(1-retract);
    const opening=ramp(.22,slide)*(1-retract);
    const strike=reach?.outcome==='caught'||reach?.outcome==='miss';
    const caught=reach?.outcome==='caught';
    if(active){target.copy(worldTarget);root.worldToLocal(target)}
    // Aim in island-local space; keep the selected side stable as the victim moves.
    const side=reach?.side??(target.x<0?-1:1);
    const turn=active?T.MathUtils.clamp(Math.atan2(target.x,target.z),-.42,.42):0;
    eyes.position.x=reduced?0:.082*(active?turn/.42*aim:Math.sin(time*.65)*.55);
    chassis.rotation.y=turn*ramp(.09,.37)*(1-ramp(1.0,end));
    chassis.position.y=reduced?0:.009*Math.sin(time*1.6)-.065*brace;
    // Shift weight to the supporting side while winding up, then lean into the reach.
    chassis.position.x=reduced?0:side*(.018*travel-.028*brace);
    chassis.position.z=reduced?0:.063*travel-.035*brace;
    chassis.rotation.z=reduced?0:side*(.027*brace-.044*travel);
    chassis.updateMatrix();
    for(const {socket,ankle,hip,upper,lower} of legs){
      hip.position.copy(socket).applyMatrix4(chassis.matrix);
      axis.subVectors(ankle,hip.position);
      const span=Math.hypot(axis.x,axis.z),distance=axis.length();
      hip.rotation.y=Math.atan2(-axis.z,axis.x);
      const knee=T.MathUtils.clamp((distance*distance-thigh*thigh-shin*shin)/(2*thigh*shin),-1,1);
      lower.rotation.z=-Math.acos(knee);
      upper.rotation.z=Math.atan2(axis.y,span)-Math.atan2(shin*Math.sin(lower.rotation.z),thigh+shin*knee);
    }
    const signal=ramp(contact,contact+.05)*(1-ramp(release,1.08));
    eyes.material.emissiveIntensity=.5+(caught ? .65 : .26)*signal;
    badgeLight.emissiveIntensity=.045+(caught?1.65:0)*signal;
    for(const {s,base,rest,hand,link,upper,elbow,piston,fingers} of arms){
      const working=active && s===side;
      const extension=working?travel:0;
      hand.position.copy(rest);
      hand.rotation.y=s*(.55-.23*extension);
      if(working){
        // Slide above the lip first; on the return lift before folding the shoulder.
        const advance=ramp(.39,contact-.06)*(1-ramp(.99,1.38));
        hand.position.x=T.MathUtils.lerp(rest.x,target.x+s*.36*Math.cos(hand.rotation.y),advance);
        hand.position.z=T.MathUtils.lerp(rest.z,target.z-s*.36*Math.sin(hand.rotation.y),advance);
        hand.position.y+=.18*opening;
        const descent=ramp(slide+.035,contact)*(1-ramp(release,1.07));
        hand.position.y=T.MathUtils.lerp(hand.position.y,target.y,descent);
        if(reach.outcome==='miss' && !reduced)hand.position.z+=.12*ramp(contact,.74)*(1-ramp(.74,.94));
      }
      elbow.position.copy(base).lerp(hand.position,.64);
      elbow.position.y=T.MathUtils.lerp(.52,base.y+.17,extension);
      elbow.position.z+=.46*extension;
      axis.subVectors(elbow.position,base);
      upper.scale.y=axis.length();link.position.copy(base);link.quaternion.setFromUnitVectors(up,axis.normalize());
      axis.subVectors(hand.position,elbow.position);
      piston.scale.y=axis.length();elbow.quaternion.setFromUnitVectors(up,axis.normalize());
      const idle=reduced?0:.023*Math.sin(time*.91+s)*(1-brace);
      const snap=working && strike?(1-ramp(.82,1.10)):0;
      const spread=.12+idle+(working ? .28*opening : 0)-snap*(caught ? .46 : .64);
      fingers.forEach((finger,i)=>finger.rotation.z=-s*(i?1:-1)*spread);
    }
  }
  return {root,pose,reflections};
}
