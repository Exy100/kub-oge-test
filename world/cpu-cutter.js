import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js?v=2';
import {cutterFinish} from './cutter-finish.js';

const coal=0x21212a,rubber=0x343138,iron=0x696269,steel=0xb1acaa,ivory=0xffebbf;
const orange=0xfa701b,amber=0xff922f,rust=0xb4420b,black=0x100f14;
const tau=2*Math.PI,{smoothstep:s,lerp}=T.MathUtils;

function joint(parent,name,x=0,y=0,z=0){
  const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;
}
function brushed(points){
  return points.map(([x,y,z])=>[.49+.244*x+.126*z,.625+.144*y-.055*z]);
}
// Convex outlines in the front plane, with a rolled edge around the exposed face.
function panel(face,outline,z,depth,tint,bevel=.025){
  const x=outline.reduce((v,p)=>v+p[0],0)/outline.length;
  const y=outline.reduce((v,p)=>v+p[1],0)/outline.length;
  const back=outline.map(([u,v])=>[u,v,z-depth]);
  const lip=outline.map(([u,v])=>[u,v,z-bevel]);
  const front=outline.map(([u,v])=>[u+Math.sign(x-u)*bevel,v+Math.sign(y-v)*bevel,z]);
  for(let i=0;i<outline.length;i++){
    const j=(i+1)%outline.length;
    face([back[i],back[j],lip[j],lip[i]],tint);
    if(bevel)face([lip[i],lip[j],front[j],front[i]],tint);
  }
  face(front,tint);face(back.reverse(),tint);
}
function round(face,x,y,z,r,depth,tint,n=12){
  const edge=Array.from({length:n},(_,i)=>[x+r*Math.cos(i*tau/n),y+r*Math.sin(i*tau/n)]);
  panel(face,edge,z,depth,tint,0);
}
function bolt(face,x,y,z,r=.029){
  round(face,x,y,z+.009,r,.014,coal,8);
  round(face,x,y,z+.015,r*.65,.01,steel,6);
}
function stripe(parent,material,side){
  const u=side>0?.505:.995,v=1.5-u;
  paintedPart(parent,'cutter-stripes',material,({face})=>{
    face([[-.221,-.066,.349],[.221,-.066,.349],[.221,.066,.349],[-.221,.066,.349]],0xffffff);
  },()=>[[u,.01],[v,.01],[v,.49],[u,.49]]);
}

function saw(parent,finish,paint){
  const tool=joint(parent,'cutter-saw');
  paint(tool,'cutter-drive',({block,face})=>{
    round(face,0,0,-.025,.265,.27,rubber,20);
    round(face,0,0,-.30,.216,.048,rust,20);
    round(face,0,0,-.345,.131,.035,iron);
    block(0,.228,-.155,.39,.24,.33,orange,.056);
    for(let i=-1;i<=1;i++)block(.084*i,.228,-.324,.04,.14,.024,coal,.008);
    // Segmented orange guard with a dark liner around the upper arc.
    const arc=(angle,r,z)=>[Math.cos(angle)*r,Math.sin(angle)*r,z];
    for(let i=0;i<10;i++){
      const a=.22+i*.27,b=a+.27;
      const cross=t=>[arc(t,.439,-.24),arc(t,.493,-.24),arc(t,.528,-.184),
        arc(t,.528,.116),arc(t,.484,.166),arc(t,.352,.166),arc(t,.33,.135),arc(t,.33,.099),arc(t,.439,.099)];
      const p=cross(a),q=cross(b);
      for(let k=0;k<p.length;k++){
        const j=(k+1)%p.length;
        face([p[k],q[k],q[j],p[j]],k>=6?rubber:k===5?rust:orange);
      }
      if(!i)face(p,orange);
      if(i===9)face(q.reverse(),orange);
    }
    for(const side of [-1,1])bolt(face,side*.388,.158,.166,.033);
    for(let i=0;i<2;i++)block(-.048+i*.096,.417,.172,.055,.123,.012,ivory,.003,-.38);
  });
  const blade=paintedPart(tool,'cutter-disc',finish.alloy,({face})=>{
    round(face,0,0,.055,.372,.088,0xffffff,56);
    const xy=(r,t)=>[Math.cos(t)*r,Math.sin(t)*r];
    for(let i=0;i<22;i++){
      const a=i*tau/22;
      panel(face,[xy(.35,a),xy(.428,a+.032),xy(.404,a+.144),xy(.35,a+.223)],.052,.075,0xfdfbf5,.006);
    }
    round(face,0,0,.070,.285,.02,0xfffcf8,48);
    round(face,0,0,.086,.14,.028,iron,24);
    round(face,0,0,.108,.116,.029,steel,24);
    round(face,0,0,.121,.092,.02,rubber);
    round(face,0,0,.142,.064,.028,0xffffff,6);
    for(let j=0;j<3;j++)round(face,.19*Math.cos(tau*j/3),.19*Math.sin(tau*j/3),.073,.019,.01,coal,8);
  },points=>points.map(([x,y])=>[.5+1.12*x,.5+1.12*y]));
  const ring=new T.Mesh(new T.RingGeometry(.308,.346,56),finish.rim);
  ring.position.z=.062;ring.name='cutter-heat';tool.add(ring);
  const glow=new T.Mesh(new T.RingGeometry(.318,.332,56),new T.MeshBasicMaterial({color:0xfff4ae,toneMapped:false}));
  glow.position.z=.064;tool.add(glow);
  return {tool,blade};
}

export function buildCpuCutter(body,legs,reflections){
  const finish=cutterFinish(reflections);
  const paint=(parent,name,draw)=>paintedPart(parent,name,finish.enamel,draw,brushed);
  const frame=joint(body,'cutter-frame');
  paint(frame,'cutter-armor',({block,face})=>{
    block(0,.61,0,1.02,.32,.62,coal,.07);
    block(0,1.076,-.07,1.36,1.06,.79,rubber,.13);
    block(0,1.286,-.136,1.28,.986,.68,orange,.108);
    block(0,1.786,-.113,.86,.125,.54,rust,.041);
    block(0,1.845,-.16,.72,.042,.34,iron,.014);
    for(let k=-2;k<=2;k++)block(k*.127,1.869,-.16,.068,.012,.26,coal,.004);
    panel(face,[[-.48,.60],[.48,.60],[.68,1.075],[.567,1.26],[-.567,1.26],[-.68,1.075]],.467,.42,orange,.052);
    for(let i=-1;i<=1;i++)block(.12*i,.751,.47,.058,.16,.021,coal,.01);
    for(const d of [-1,1]){
      bolt(face,d*.521,1.06,.467,.034);bolt(face,d*.407,.728,.467,.027);
      block(d*.511,.893,.467,.046,.172,.021,rust,.009,-d*.37);
      block(d*.68,1.14,-.025,.23,.45,.66,coal,.047);
      round(face,d*.682,.948,.343,.144,.176,rubber);
      round(face,d*.682,.948,.361,.104,.04,iron);
      round(face,d*.682,.948,.375,.06,.024,coal);
      block(d*.555,1.566,-.064,.18,.404,.753,orange,.041,-d*.18);
      block(d*.412,1.24,-.5,.25,.625,.13,rust,.042);
      for(let i=0;i<5;i++)block(d*.412,1.05+i*.089,-.571,.176,.04,.031,coal,.008);
    }
    block(0,1.179,-.508,.489,.451,.12,coal,.045);
    for(let j=0;j<5;j++)block(0,1.03+j*.076,-.575,.38,.038,.029,iron,.01);
  });
  paintedPart(frame,'cutter-dos',finish.enamel,({face})=>{
    face([[-.365,.84,.469],[.365,.84,.469],[.365,1.185,.469],[-.365,1.185,.469]],0xffffff);
  },()=>[[.008,.01],[.492,.01],[.492,.49],[.008,.49]]);
  const mask=joint(frame,'cutter-helmet',0,1.473,.27);
  const outline=[[-.379,-.235],[.379,-.235],[.576,-.06],[.43,.252],[-.43,.252],[-.576,-.06]];
  const inset=k=>outline.map(([x,y])=>[x*k,y*k]);
  paint(mask,'cutter-bezel',({block,face})=>{
    panel(face,outline,.19,.39,orange,.04);
    // The bevel casts a shadow over a recessed glass display.
    const rim=outline.map(([x,y])=>[x,y,.225]);
    const bevel=inset(.942).map(([x,y])=>[x,y,.291]);
    const inner=inset(.806).map(([x,y])=>[x,y,.291]);
    const glass=inset(.745).map(([x,y])=>[x,y,.202]);
    const back=outline.map(([x,y])=>[x,y,.18]);
    for(let i=0;i<rim.length;i++){
      const j=(i+1)%rim.length;
      for(const [u,v,c] of [[back,rim,orange],[rim,bevel,amber],[bevel,inner,orange],[inner,glass,rust]]){
        face([u[i],u[j],v[j],v[i]],c);
      }
    }
    panel(face,inset(.746),.203,.023,coal,0);
    block(0,.259,.086,.825,.104,.407,orange,.033);
    for(const d of [-1,1])bolt(face,d*.371,-.15,.291,.022);
  });
  const visor=paintedPart(mask,'cutter-visor',finish.glass,({face})=>{
    face(inset(.741).map(([x,y])=>[x,y,.205]),0xffffff);
  },points=>points.map(([x,y])=>[.5+x*1.09,.5+y*2.47]));
  const shoulders=[],links=[];
  for(const d of [1,-1]){
    const shoulder=joint(frame,'cutter-shoulder',d*.99,1.386,-.01);
    shoulder.rotation.z=-d*.28;shoulders.push(shoulder);
    paint(shoulder,'cutter-pauldron',({face,block})=>{
      block(0,-.095,-.044,.569,.456,.687,coal,.085);
      panel(face,[[-.309,-.188],[.309,-.188],[.306,.09],[.205,.296],[-.21,.296],[-.303,.095]],.343,.77,orange,.042);
      block(0,-.17,.317,.55,.083,.072,rust,.017);
      for(const x of [-.209,.209])bolt(face,x,-.127,.354,.028);
      block(0,.3,-.065,.241,.025,.308,rubber,.007);
      for(const z of [-.146,-.062,.022])block(0,.319,z,.16,.02,.037,steel,.005);
    });
    stripe(shoulder,finish.enamel,d);
    const link=paint(body,'cutter-piston',({block})=>{
      block(0,0,0,.229,1,.235,iron,.04);
      block(0,-.22,0,.276,.40,.284,coal,.042);
      block(0,-.06,0,.292,.089,.299,amber,.018);
    });
    links.push(link);
    const leg=joint(body,'cpu-leg',d*.395,.475,-.043);
    legs.push(leg);
    paint(leg,'cutter-boot',({block,face})=>{
      block(0,-.053,0,.376,.325,.378,coal,.055);
      block(0,-.158,.019,.492,.246,.486,rust,.041);
      block(0,-.267,.082,.594,.242,.664,orange,.057);
      block(0,-.412,.082,.633,.126,.704,rubber,.029);
      block(0,-.113,.148,.378,.174,.371,orange,.045);
      block(0,-.25,.411,.475,.099,.026,ivory,.01);
      for(const side of [-1,1]){
        bolt(face,side*.184,-.25,.426,.023);
        block(side*.172,-.429,.436,.075,.084,.016,black,.006);
      }
    });
  }
  const {tool,blade}=saw(body,finish,paint);
  // The left hand's origin is the top of its palm. Keep the load in this
  // coordinate system so the wrist can tilt without sliding the tile.
  const hand=joint(body,'cutter-hand');
  const carryGrip=joint(hand,'fragment-grip');
  paint(hand,'cutter-palm',({block,face})=>{
    block(0,-.078,-.022,.493,.155,.422,rubber,.04);
    block(0,-.133,-.052,.533,.102,.359,orange,.026);
    block(0,.014,-.255,.50,.325,.177,orange,.048);
    block(0,.033,-.18,.416,.145,.048,coal,.022);
    for(const x of [-.174,.174])bolt(face,x,-.122,.133);
    block(0,-.068,.176,.478,.1,.071,iron,.015);
    for(let i=-1;i<=1;i++)block(.146*i,.002,-.005,.099,.018,.31,iron,.006);
    block(0,-.191,-.042,.328,.028,.195,rust,.005);
    for(const x of [-.113,0,.113])block(x,-.212,-.04,.047,.017,.124,ivory,.005);
  });
  const fingers=[];
  for(const x of [-.164,0,.164]){
    const finger=joint(hand,'cutter-finger',x,-.052,.176);
    fingers.push(finger);
    paint(finger,'cutter-knuckle',({block})=>{
      block(0,0,.084,.132,.108,.214,iron,.025);
      block(0,.063,.175,.137,.182,.093,coal,.018);
      block(0,.142,.159,.125,.065,.106,steel,.014);
      block(0,.057,.22,.111,.115,.036,orange,.01);
    });
  }
  const thumb=joint(hand,'cutter-thumb',-.24,-.043,-.066);
  paint(thumb,'cutter-thumb-plate',({block})=>{
    block(-.06,.084,0,.108,.224,.155,iron,.023,.29);
    block(-.075,.18,.02,.134,.135,.161,orange,.024);
    block(-.017,.175,.021,.048,.105,.124,coal,.009);
  });

  const sparks=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({toneMapped:false}),16);
  body.add(sparks);sparks.frustumCulled=false;sparks.name='cutter-sparks';
  const dummy=new T.Object3D();
  for(let i=0;i<sparks.count;i++)sparks.setColorAt(i,new T.Color(i%3?0xffae3d:0xfff7c6));
  const elbow=paint(body,'cutter-elbow',({block,face})=>{
    block(0,0,0,.29,.27,.298,coal,.045);
    round(face,0,0,.173,.108,.06,iron);
    round(face,0,0,.187,.064,.021,amber,8);
  });
  const upper=paint(body,'cutter-upper-arm',({block})=>{
    block(0,0,0,.218,1,.19,iron,.036);
    block(0,-.23,0,.253,.37,.237,rubber,.032);
  });
  const up=new T.Vector3(0,1,0),a=new T.Vector3(),b=new T.Vector3(),axis=new T.Vector3();
  function span(link,start,end){
    link.position.lerpVectors(start,end,.5);
    link.scale.y=start.distanceTo(end)+.084;
    link.quaternion.setFromUnitVectors(up,axis.subVectors(start,end).normalize());
  }
  function connect(i,end,offset){
    const link=links[i];
    a.copy(shoulders[i].position).add(frame.position);
    b.set(0,0,offset).applyQuaternion(end.quaternion).add(end.position);
    if(end===tool){
      span(upper,a,elbow.position);
      a.copy(elbow.position);
    }
    span(link,a,b);
  }
  const heated=new T.Color(0xffed8c);
  function poseCutter({enemy,walk,progress,reduced,grasp,melee}){
    const t=enemy.clock%18;
    const dock=enemy.chipTarget!=null && !enemy.repel;
    const work=dock?s(t,5.14,5.63)*(1-s(t,6.21,6.56)):0;
    const cut=dock?s(t,5.20,5.59)*(1-s(t,5.98,6.24)):0;
    const sweep=s(t,5.58,5.99);
    const wind=s(progress,0,.66)*(1-s(progress,.66,1));
    const strike=s(progress,.65,1)*(1-s(progress,1,1.62));
    const hot=Math.max(cut,wind,strike);
    const motion=reduced?0:1;
    const step=walk*motion;
    // Compensate for the deep toe and heel as the legs swing from the hip.
    for(const leg of legs){
      const angle=leg.rotation.x;
      leg.position.y=.475*Math.cos(angle)+(angle>0?.4:-.315)*Math.sin(angle);
    }
    const bob=.032*Math.abs(step);
    frame.position.y=bob-.082*work-.035*strike;
    body.position.z=-.36*work+(.28*strike-.09*wind)*(reduced?.24:1);
    mask.rotation.x=.22*work+.072*wind;
    visor.scale.y=1-.28*hot;
    shoulders[0].rotation.z=-.28-.12*grasp;
    shoulders[1].rotation.z=.28+.26*wind-.1*strike;
    // Sweep across the front lip of the die, then clear the wrist on pickup.
    tool.position.set(lerp(-1.063,.399-.947*sweep,cut)+motion*(.59*strike-.16*wind),
      lerp(.689+bob,.367,cut)+motion*(.46*wind+.146*strike),
      lerp(.563+.071*step,.858,cut)+(.9*strike+.24*wind)*(reduced?.38:1));
    tool.rotation.set(-.088*(1-cut),-.48*(1-cut)+.48*strike,.12+.57*wind-.39*strike);
    if(melee.extend){
      // Roll the unguarded lower teeth forward. The two existing links
      // follow the elbow and the motor, leaving the gripping arm free.
      tool.rotation.x-=1.13*melee.extend;
      body.worldToLocal(a.copy(melee.target));
      a.sub(b.set(0,-.41,.064).applyQuaternion(tool.quaternion));
      a.z=Math.max(.46,a.z);
      tool.position.lerp(a,melee.extend);
    }
    // Idle and powered turns share an angle at both ends of the cutting cycle.
    blade.rotation.z=motion*tau*(enemy.clock*.72+8*s(t,5.21,6.3)+4*s(progress,0,1.62));
    finish.rim.color.setHex(0xff8c24).lerp(heated,hot);
    // Turn the wrist outside the slot. The thumb folds below the approaching
    // edge and closes after the tile has landed on the palm.
    const receiving=enemy.carrying && t<6.65;
    const reach=receiving?1-s(t,6.335,6.63):0;
    const hold=receiving?s(t,6,6.185):grasp;
    const idle=1-hold;
    const brace=work*(1-s(t,5.91,6.2));
    hand.position.set(1.023-.215*hold+.165*brace+reach*(.204-.547*s(t,6.208,6.328)),
      .697+bob+.125*hold-.65*reach*hold,
      .45-.065*step+.464*hold+.108*reach*hold);
    hand.rotation.set(1.15*idle+.10*hold,-1.34*idle,-.10*idle);
    const open=receiving?hold*(1-s(t,6.32,6.49)):0;
    for(const finger of fingers)finger.rotation.x=-.83*idle+.74*open;
    thumb.rotation.z=.38*idle+2.24*open;
    elbow.position.set(-1.05-.09*wind,1.04-.098*cut,.16+.54*cut+.47*strike);
    if(melee.extend)elbow.position.lerp(a.set(-.86,1.03,tool.position.z*.5),melee.extend);
    connect(0,hand,-.27);connect(1,tool,-.214);
    sparks.visible=!reduced && !enemy.hold && cut>.92 && t<6;
    if(sparks.visible){
      for(let i=0;i<sparks.count;i++){
        const u=(t*5.2+i*.618)%1;
        dummy.position.set(tool.position.x+u*(.26+.136*(i%5)),.035+u*(1-u)*(.92+.46*(i%4)),tool.position.z+.087+u*(i%3+.2)*.28);
        dummy.rotation.set(i*.83,0,.45+u*1.86);
        dummy.scale.set(.018,.115,.018).multiplyScalar(1-u);
        dummy.updateMatrix();sparks.setMatrixAt(i,dummy.matrix);
      }
      sparks.instanceMatrix.needsUpdate=true;
    }
    return dock?t-5.2:-1;
  }
  return {carryGrip,poseCutter};
}
