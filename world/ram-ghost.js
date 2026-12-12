import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js?v=2';

const pearl=0xe6ebf6, white=0xfffaff, alloy=0x96a4bd, graphite=0x31364e, seal=0x191e32;
const violet=0x8262df, lilac=0xc5a5ff, ice=0x70efff;

// A bevel around a clipped rectangle, with the broad face towards the player.
function panel(face,x,y,z,w,h,d,cut,bevel,color){
  const loop=(depth,inset)=>{
    const a=w/2-inset,b=h/2-inset,k=cut-inset*.55;
    return [[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k],[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k]]
      .map(([u,v])=>[x+u,y+v,z+depth]);
  };
  const rings=[loop(-d/2,bevel),loop(-d/2+bevel,0),loop(d/2-bevel,0),loop(d/2,bevel)];
  face(rings[0].slice().reverse(),color);
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],b=rings[i];
    for(let j=0;j<8;j++){
      const next=(j+1)%8;
      face([a[j],a[next],b[next],b[j]],color);
    }
  }
  face(rings[3],color);
}

function surfaceUV(points){
  const [a,b,c]=points;
  const normal=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a))
    .cross(new T.Vector3().fromArray(c).sub(new T.Vector3().fromArray(a)));
  const side=Math.abs(normal.x)>Math.max(Math.abs(normal.y),Math.abs(normal.z));
  const top=!side && Math.abs(normal.y)>Math.abs(normal.z);
  return points.map(([x,y,z])=>[side?z:x,top?z:y]);
}

// Bake the emissive pixels, bloom and reflection once. No extra light or postprocessing pass.
function visorTexture(){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=224;
  const ctx=canvas.getContext('2d');
  const glass=ctx.createLinearGradient(0,0,0,224);
  glass.addColorStop(0,'#364673');glass.addColorStop(.29,'#141a37');
  glass.addColorStop(.73,'#080e20');glass.addColorStop(1,'#1b2755');
  ctx.fillStyle=glass;ctx.fillRect(0,0,512,224);
  for(const side of [-1,1]){
    ctx.save();ctx.translate(256,0);ctx.scale(side,1);
    const iris=ctx.createLinearGradient(0,66,0,154);
    iris.addColorStop(0,'#f2ffff');iris.addColorStop(.4,'#84ffff');iris.addColorStop(1,'#00adff');
    ctx.fillStyle=iris;
    ctx.beginPath();ctx.moveTo(39,113);ctx.lineTo(170,61);
    ctx.quadraticCurveTo(181,57,177,73);ctx.lineTo(157,128);
    ctx.quadraticCurveTo(151,144,131,146);ctx.lineTo(71,149);
    ctx.quadraticCurveTo(55,149,39,113);ctx.closePath();
    ctx.shadowColor='#007aff';ctx.shadowBlur=48;ctx.fill();
    ctx.shadowColor='#22ddff';ctx.shadowBlur=13;ctx.fill();
    ctx.shadowBlur=0;ctx.strokeStyle='#beffff';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle='#5683b6';
    for(let i=0;i<3;i++)ctx.fillRect(166+i*10,154-i*3,5,4);
    ctx.restore();
  }
  ctx.fillStyle='rgba(4,20,60,.17)';
  for(let y=0;y<224;y+=5)ctx.fillRect(0,y,512,1);
  for(let x=0;x<512;x+=5)ctx.fillRect(x,0,1,224);
  ctx.fillStyle='rgba(178,219,255,.09)';
  ctx.beginPath();ctx.moveTo(12,0);ctx.lineTo(408,0);ctx.quadraticCurveTo(125,27,0,133);ctx.fill();
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

// A single moving scan front across every articulated piece. Solid pixels keep
// their depth, so the back of the helmet never shines through the screen.
function scanFinish(material,level){
  material.onBeforeCompile=shader=>{
    shader.uniforms.ghostLevel=level;
    shader.vertexShader='varying vec3 ghostPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      ghostPoint=(modelMatrix*vec4(position,1.)).xyz;
    `);
    shader.fragmentShader='varying vec3 ghostPoint; uniform float ghostLevel;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(ghostLevel < 2.6){
        vec3 cell=floor(ghostPoint*26.);
        float phase=fract(dot(cell,vec3(.75488,.56984,.43829)));
        float edge=ghostLevel-(2.18-ghostPoint.y)+.23*(phase-.5);
        if(edge<0.)discard;
        outgoingLight+=vec3(.11,.78,1.45)*(1.-smoothstep(.0,.11,edge));
      }
      #include <opaque_fragment>
    `);
  };
  return material;
}

export function buildRamGhost(body,reflections){
  const level={value:3};
  const enamel=new T.TextureLoader().load(new URL('../assets/hdd/raider-enamel.webp',import.meta.url).href);
  enamel.wrapS=enamel.wrapT=T.RepeatWrapping;enamel.colorSpace=T.SRGBColorSpace;enamel.anisotropy=4;
  const shell=scanFinish(new T.MeshStandardMaterial({vertexColors:true,map:enamel,bumpMap:enamel,
    bumpScale:.0018,metalness:.32,roughness:.35,envMap:reflections,envMapIntensity:.72}),level);
  const glass=scanFinish(new T.MeshStandardMaterial({color:0xb296ff,transparent:true,opacity:.60,
    roughness:.16,metalness:.26,envMap:reflections,envMapIntensity:1.15,depthWrite:false}),level);
  const glow=scanFinish(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),level);
  const screen=scanFinish(new T.MeshBasicMaterial({map:visorTexture(),toneMapped:false}),level);
  function pivot(parent,name,x,y,z){
    const joint=new T.Group();joint.name=name;joint.position.set(x,y,z);parent.add(joint);return joint;
  }
  const head=pivot(body,'ghost-head',0,1.21,.012);
  paintedPart(head,'ghost-helmet',shell,({block,face})=>{
    panel(face,0,0,-.055,1.33,.80,.83,.178,.079,pearl);
    panel(face,0,.006,.305,1.32,.729,.22,.16,.048,graphite);
    panel(face,0,.008,.349,1.29,.70,.176,.15,.038,white);
    panel(face,0,0,.411,1.167,.568,.098,.125,.022,alloy);
    panel(face,0,0,.438,1.13,.54,.078,.116,.018,seal);
    // A raised central spine, vented rear panel and twin translucent ear covers.
    block(0,.391,-.076,.36,.048,.62,alloy,.015);
    block(0,.404,-.076,.32,.049,.59,white,.016);
    panel(face,0,0,-.457,1.084,.535,.115,.119,.027,alloy);
    panel(face,0,0,-.49,1.03,.486,.091,.105,.021,graphite);
    for(let j=0;j<4;j++)block(0,-.13+j*.084,-.54,.47,.042,.035,seal,.009);
    for(const s of [-1,1]){
      block(s*.645,0,-.033,.144,.54,.56,graphite,.067);
      block(s*.704,.012,-.025,.124,.425,.413,violet,.046);
      block(s*.76,0,-.018,.046,.313,.295,lilac,.022);
      block(s*.387,.389,-.138,.234,.033,.388,white,.01);
      for(let j=0;j<3;j++)block(s*.387,.407,-.204+j*.074,.141,.008,.026,graphite,.003);
      block(s*.419,-.319,.416,.12,.026,.018,violet,.005);
      block(s*.383,.009,-.54,.12,.25,.048,violet,.012);
    }
  },surfaceUV);
  paintedPart(head,'ghost-glass',glass,({block})=>{
    for(const s of [-1,1])block(s*.738,.006,-.032,.211,.587,.61,white,.075);
  });
  paintedPart(head,'ghost-temples',glow,({block})=>{
    for(const s of [-1,1]){
      for(let j=-1;j<=1;j++)block(s*.793,0,j*.072,.016,j?.119:.222,.032,ice,.005);
      block(s*.742,0,.252,.05,.265,.022,lilac,.008);
      block(s*.383,0,-.568,.037,.162,.01,ice,.003);
    }
  });
  paintedPart(head,'ghost-visor',screen,({face})=>{
    face([[.423,.239],[-.423,.239],[-.531,.131],[-.531,-.131],[-.423,-.239],
      [.423,-.239],[.531,-.131],[.531,.131]].map(([x,y])=>[x,y,.481]),white);
  },points=>points.map(([x,y])=>[.5+x/1.062,.5+y/.478]));

  paintedPart(body,'ghost-chassis',shell,({block,face})=>{
    block(0,.783,0,.374,.222,.335,seal,.045);
    block(0,.727,0,.425,.087,.377,alloy,.025);
    panel(face,0,.501,0,.72,.466,.476,.122,.065,graphite);
    panel(face,0,.523,.14,.66,.365,.296,.09,.049,pearl);
    panel(face,0,.536,.28,.32,.224,.067,.06,.015,violet);
    panel(face,0,.536,.306,.275,.185,.052,.05,.012,seal);
    block(0,.26,0,.414,.126,.357,alloy,.033);
    block(0,.185,0,.49,.115,.407,graphite,.033);
    block(0,.09,0,.37,.071,.32,seal,.018);
    for(const s of [-1,1]){
      block(s*.37,.579,0,.24,.151,.193,seal,.03);
      block(s*.318,.472,-.039,.068,.218,.33,violet,.023);
      block(s*.22,.492,-.222,.105,.286,.095,pearl,.025);
    }
  },surfaceUV);
  paintedPart(body,'ghost-engine',glow,({block})=>{
    block(0,.125,0,.432,.054,.36,ice,.016);
    block(0,.046,0,.252,.078,.228,0x39baff,.02);
    for(const s of [-1,1])block(s*.044,.533,.338,.113,.042,.012,ice,.003,s*.72);
  });
  const arms=[-1,1].map(side=>{
    const shoulder=pivot(body,'ghost-shoulder',side*.507,.59,0);
    paintedPart(shoulder,'ghost-upper-arm',shell,({block})=>{
      block(0,0,0,.245,.255,.293,alloy,.05);
      block(0,.015,.033,.26,.201,.313,pearl,.041);
      block(0,-.211,0,.12,.317,.127,graphite,.027);
      block(0,-.19,.014,.151,.144,.159,violet,.026);
      block(0,-.192,.098,.065,.065,.013,ice,.004);
    },surfaceUV);
    const elbow=pivot(shoulder,'ghost-elbow',0,-.375,0);
    paintedPart(elbow,'ghost-forearm',shell,({block})=>{
      block(0,0,0,.207,.184,.207,seal,.046);
      block(side*.096,0,0,.047,.118,.119,alloy,.017);
      block(0,-.19,0,.17,.296,.182,graphite,.031);
      block(0,-.182,.021,.215,.239,.227,pearl,.045);
      block(0,-.18,.137,.071,.14,.013,violet,.005);
      block(0,-.319,0,.156,.058,.17,alloy,.016);
    },surfaceUV);
    const hand=pivot(elbow,'ghost-wrist',0,-.36,0);
    // Local +Z is the back of either hand. The palms face down at full reach.
    paintedPart(hand,'ghost-hand',shell,({block})=>{
      block(0,-.041,.012,.236,.172,.203,graphite,.043);
      block(0,-.038,.093,.222,.135,.067,pearl,.019);
      block(0,-.04,.128,.103,.027,.008,violet,.003);
      block(0,-.05,-.081,.164,.119,.043,seal,.012);
      block(side*.103,-.033,.021,.061,.128,.137,alloy,.013);
    },surfaceUV);
    // Three fingers share two hinge axes. Leave an air gap between each pair.
    const fingers=paintedPart(hand,'ghost-fingers',shell,({block})=>{
      for(let i=-1;i<=1;i++){
        const x=i*.088;
        block(x,0,0,.06,.06,.064,seal,.013);
        block(x,-.052,0,.071,.091,.074,alloy,.014);
        block(x,-.046,.032,.057,.068,.026,pearl,.007);
      }
    },surfaceUV);
    fingers.position.set(0,-.12,.01);
    const tips=paintedPart(fingers,'ghost-fingertips',shell,({block})=>{
      for(let i=-1;i<=1;i++){
        const x=i*.088,length=i===0?.104:i===side?.079:.093;
        block(x,0,0,.055,.053,.059,seal,.01);
        block(x,-length/2,0,.066,length,.077,graphite,.014);
        block(x,-length+.03,.037,.045,.034,.015,ice,.005);
      }
    },surfaceUV);
    tips.position.y=-.105;
    const thumb=paintedPart(hand,'ghost-thumb',shell,({block})=>{
      block(0,0,0,.077,.075,.079,seal,.016);
      block(0,-.054,0,.078,.096,.082,alloy,.017);
      block(0,-.1,0,.061,.055,.068,seal,.011);
      block(side*.022,-.131,0,.073,.086,.077,graphite,.013,side*.61);
      block(side*.029,-.143,.036,.046,.035,.014,ice,.004,side*.61);
    },surfaceUV);
    thumb.position.set(-side*.128,-.038,-.044);
    return {side,shoulder,elbow,hand,fingers,tips,thumb};
  });
  const trail=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({transparent:true,depthWrite:false}),12);
  trail.name='ghost-ion-trail';body.parent.add(trail);
  for(let i=0;i<trail.count;i++)trail.setColorAt(i,new T.Color([ice,0x359aff,0xc0a3ff][i%3]));
  const cube=new T.Object3D();
  const hull=[];
  body.traverse(part=>{if(part.material===shell)hull.push(part);else if(part.isMesh)part.castShadow=false});
  return function poseGhost(clock,stroke,reduced,progress=-1){
    const phase=clock%15;
    const windup=progress<0?0:T.MathUtils.smoothstep(progress,0,.65)*(1-T.MathUtils.smoothstep(progress,.68,1));
    const lift=reduced?0:windup;
    const fade=reduced?1:T.MathUtils.smoothstep(Math.min(phase,10-phase),0,progress<0?.64:.13);
    level.value=.19+fade*2.5;
    for(const mesh of hull)mesh.castShadow=fade>.9;
    const time=reduced?0:clock;
    const bob=reduced?0:Math.sin(time*2.9);
    const swing=stroke*(reduced?.25:1);
    body.position.y=.485+.065*bob+.09*lift;
    head.rotation.x=.045*bob+.3*swing+.08*lift;
    head.rotation.y=reduced?0:.095*Math.sin(time*1.8);
    for(const {side,shoulder,elbow,hand,fingers,tips,thumb} of arms){
      const drift=reduced?0:.11*Math.sin(time*2.4+side);
      shoulder.rotation.z=side*(.31+drift*.5-.47*swing);
      shoulder.rotation.x=.28+drift-5.6*swing-.46*lift;
      elbow.rotation.x=-.93-.12*bob+2.3*swing-1.04*lift;
      hand.rotation.x=-.19-drift-.15*bob+.52*swing+.26*lift;
      hand.rotation.z=-side*(.24+.4*swing);
      const grip=T.MathUtils.clamp(.36+drift-1.65*swing,0,1);
      fingers.rotation.x=.04+.59*grip;
      tips.rotation.x=.10+.88*grip;
      thumb.rotation.set(.27+.53*grip,0,-side*(.86-.22*grip));
    }
    trail.position.copy(body.position);
    trail.material.opacity=.92*T.MathUtils.smoothstep(fade,.58,1);
    for(let i=0;i<trail.count;i++){
      const age=(i/trail.count+time*.96)%1;
      const angle=i*2.4+age*1.8,radius=.046+.131*age;
      cube.position.set(Math.cos(angle)*radius,-.40*age,Math.sin(angle)*radius-.19*age);
      cube.rotation.set(angle,age*4,angle*.45);
      cube.scale.setScalar(.096*(1-age)*(.7+.3*(i%2)));
      cube.updateMatrix();trail.setMatrixAt(i,cube.matrix);
    }
    trail.instanceMatrix.needsUpdate=true;
  };
}
