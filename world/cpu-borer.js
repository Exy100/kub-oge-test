import {pistonDrive} from './melee-reach.js';
import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js';

const ink=0x182532,navy=0x233e60,blue=0x336fbb,sky=0x6fabeb,steel=0x92aabb;
const silver=0xe0e9e8,copper=0xd3732a,amber=0xffb538;
const tau=Math.PI*2;

// A common sheet for brushed metal, edged enamel panels and a printed service badge.
function finishMap(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  let seed=137;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const image=ctx.createImageData(512,512);
  for(let y=0;y<512;y++){
    const brush=10*random()+6*Math.cos(y*.045);
    for(let x=0;x<512;x++){
      const value=218+brush+24*random();
      image.data.set([value,value,value,255],(y*512+x)*4);
    }
  }
  ctx.putImageData(image,0,0);
  for(let i=0;i<600;i++){
    const x=512*random(),y=512*random();
    ctx.strokeStyle=i%2?'#283a5045':'#ffffffbb';
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+random()*21,y+random()*4-2);ctx.stroke();
  }
  for(let i=0;i<2;i++){
    ctx.save();ctx.translate(i*256,256);
    ctx.strokeStyle='#18314999';ctx.lineWidth=4;ctx.strokeRect(11,11,234,234);
    ctx.strokeStyle='#ffffffbc';ctx.lineWidth=2;ctx.strokeRect(15,15,226,226);
    for(const x of [27,229])for(const y of [27,229]){
      ctx.fillStyle='#2a3644';ctx.beginPath();ctx.arc(x,y,7,0,tau);ctx.fill();
      ctx.fillStyle='#eaf4ff';ctx.fillRect(x-4,y-1,8,2);
    }
    if(i){
      ctx.fillStyle='#344050';ctx.fillRect(40,53,176,150);
      ctx.fillStyle='#ffffff';ctx.font='bold 70px monospace';ctx.fillText('CPU',65,139);
      for(let x=64;x<190;x+=18)ctx.fillRect(x,157,12,17);
    }
    ctx.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.name='borer-enamel';
  return map;
}

// Project large, flat panels onto their own tile. Keep the bevels and rotating
// flutes on the plain brushed half of the sheet.
function panelUV(points,color){
  const spans=[0,1,2].map(i=>{
    const values=points.map(p=>p[i]),min=Math.min(...values);
    return {i,min,size:Math.max(...values)-min};
  });
  const normal=spans.find(axis=>axis.size<.00001);
  const panel=normal && (color===blue || color===sky || color===navy) &&
    spans.filter(axis=>axis.size>.22).length===2;
  if(!panel)return points.map(([x,y,z])=>[.5+.34*x+.12*z,.63+.16*y+.05*z]);
  const [u,v]=normal.i===0?[spans[2],spans[1]]:normal.i===1?[spans[0],spans[2]]:[spans[0],spans[1]];
  const badge=normal.i===0 && color===sky && u.size>.36;
  return points.map(p=>{
    const s=(p[u.i]-u.min)/u.size;
    return [(badge?.5:0)+.008+.484*(normal.i===0 && p[0]>0?1-s:s),.008+.484*(p[v.i]-v.min)/v.size];
  });
}

function visorMap(){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=192;
  const c=canvas.getContext('2d'),g=c.createLinearGradient(0,0,0,192);
  g.addColorStop(0,'#22415a');g.addColorStop(.54,'#061422');g.addColorStop(1,'#0b2235');
  c.fillStyle=g;c.fillRect(0,0,512,192);
  for(const side of [-1,1]){
    c.save();c.translate(256,0);c.scale(side,1);
    c.fillStyle='#86fcff';c.shadowColor='#00eaff';c.shadowBlur=27;
    c.beginPath();c.moveTo(28,95);c.lineTo(182,45);c.lineTo(164,108);c.lineTo(59,135);c.closePath();c.fill();
    c.shadowBlur=0;c.fillStyle='#f6ffff';c.fillRect(88,92,46,14);
    c.restore();
  }
  c.fillStyle='#17446b45';for(let i=0;i<192;i+=6)c.fillRect(0,i,512,2);
  c.fillStyle='#ceeaff1c';c.beginPath();c.moveTo(0,0);c.lineTo(390,0);c.lineTo(0,76);c.fill();
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;return map;
}

// Rings share the local +Z axis of the chuck.
function collar(face,x,y,z,r,d,color,n=16){
  const rim=depth=>Array.from({length:n},(_,i)=>[x+r*Math.cos(i*tau/n),y+r*Math.sin(i*tau/n),depth]);
  const back=rim(z-d/2),front=rim(z+d/2);
  for(let i=0;i<n;i++){
    const j=(i+1)%n;
    face([back[i],back[j],front[j],front[i]],color);
  }
  face(front,color);face(back.reverse(),color);
}

function auger({face}){
  // Twist two ridges through a tapered, faceted shaft. The copper lip belongs
  // to the surface itself, so there is no second layer competing for depth.
  const profile=[.73,.73,.78,.98,1,.86,.74,.73];
  const shades=[ink,steel,silver,amber,copper,navy,ink,navy];
  function ring(t){
    const radius=.218*(1-.91*t**1.55);
    return Array.from({length:24},(_,i)=>{
      const a=tau*(i/24+t*1.06),r=radius*profile[i%8];
      return [Math.cos(a)*r,Math.sin(a)*r,.80*t];
    });
  }
  let previous=ring(0);
  for(let k=1;k<=52;k++){
    const next=ring(k/52);
    for(let i=0;i<24;i++){
      const j=(i+1)%24;
      face([previous[i],previous[j],next[j],next[i]],shades[i%8]);
    }
    previous=next;
  }
  face(previous,silver);
}

export function buildCpuBorer(body,legs,reflections){
  const map=finishMap();
  const enamel=new T.MeshStandardMaterial({vertexColors:true,map,bumpMap:map,bumpScale:.009,
    roughness:.39,metalness:.32,envMap:reflections,envMapIntensity:.79});
  const alloy=new T.MeshStandardMaterial({vertexColors:true,map,metalness:.61,
    roughness:.28,envMap:reflections,envMapIntensity:1.12});
  const paint=(parent,name,draw,material=enamel)=>paintedPart(parent,name,material,draw,panelUV);
  const joint=(name,x,y,z)=>{
    const group=new T.Group();group.name=name;group.position.set(x,y,z);body.add(group);return group;
  };
  paint(body,'borer-chassis',({block,face})=>{
    block(0,.72,0,.72,.69,.55,ink,.09);
    block(0,.80,.04,.79,.42,.65,blue,.072);
    block(0,.51,.02,.72,.14,.56,navy,.034);
    block(0,.78,.38,.48,.26,.08,navy,.032);
    for(let i=-2;i<=2;i++)block(.077*i,.79,.43,.045,.136,.022,i<1?amber:steel,.006,.19);
    // Backpack cooling grille and a pair of copper conduits.
    block(0,.85,-.345,.63,.63,.23,navy,.055);
    for(let i=0;i<5;i++)block(0,.68+i*.084,-.467,.48,.036,.035,steel,.009);
    for(const side of [-1,1]){
      block(.33*side,.84,-.36,.061,.47,.096,copper,.013);
      block(.52*side,.93,.005,.35,.35,.44,ink,.067);
      block(.57*side,1.03,.015,.42,.28,.54,sky,.054,-side*.12);
      block(.60*side,1.015,.294,.215,.057,.021,amber,.007,-side*.12);
      collar(face,side*.22,.51,.301,.043,.024,steel,8);
    }
  });
  const head=joint('borer-head',0,1.42,0);
  paint(head,'borer-helmet',({block,face})=>{
    block(0,-.06,0,.84,.55,.72,blue,.078);
    block(0,-.06,.34,.80,.39,.16,ink,.057);
    block(0,.167,-.01,.937,.20,.81,sky,.058);
    block(0,.111,.329,.957,.091,.29,navy,.027);
    block(0,.28,-.067,.19,.085,.57,navy,.022);
    block(0,.257,.25,.28,.188,.215,ink,.036);
    collar(face,0,.26,.356,.089,.07,copper);
    collar(face,0,.26,.397,.069,.022,silver);
    block(0,-.131,-.366,.50,.055,.027,ink,.007);
    for(let i=0;i<6;i++)block(-.20+i*.08,-.131,-.382,.047,.026,.013,i<3?amber:steel,.003);
    block(0,-.275,.306,.48,.115,.194,navy,.024);
    for(let i=-2;i<=2;i++)block(i*.076,-.283,.407,.036,.057,.023,steel,.006);
    for(const side of [-1,1]){
      block(side*.436,-.044,-.03,.09,.29,.45,navy,.025);
      for(let j=-1;j<=1;j++)block(side*.489,-.044,j*.095,.022,.145,.036,steel,.006);
      collar(face,side*.367,.142,.478,.023,.013,steel,8);
      block(side*.324,.269,-.03,.062,.019,.56,amber,.005);
      block(side*.365,-.242,.351,.115,.164,.128,steel,.021,side*.27);
      block(side*.266,-.018,-.369,.16,.074,.036,amber,.01);
    }
  });
  const visor=new T.Mesh(new T.PlaneGeometry(.688,.259),new T.MeshBasicMaterial({map:visorMap()}));
  visor.name='borer-visor';visor.position.set(0,-.051,.422);head.add(visor);
  const light=paint(head,'borer-lamp',({face})=>collar(face,0,.26,.413,.052,.014,0xffffff),
    new T.MeshBasicMaterial({color:0xffb52b}));

  const carryArm=joint('cpu-carry-arm',-.56,.92,.04);
  paint(carryArm,'borer-gauntlet',({block})=>{
    block(0,-.235,0,.225,.40,.235,ink,.04);
    block(0,-.36,.04,.316,.282,.36,blue,.05);
    block(0,-.43,.04,.336,.061,.37,amber,.015);
    block(0,-.50,.06,.266,.12,.29,steel,.025);
    for(const s of [-1,1])block(s*.105,-.556,.123,.079,.098,.155,ink,.017);
  });
  const carryGrip=new T.Group();carryGrip.name='fragment-grip';
  carryGrip.position.set(0,-.573,.232);carryGrip.rotation.x=1.22;carryArm.add(carryGrip);

  const arm=joint('borer-drive',.615,.935,.015);
  arm.rotation.order='YXZ';
  paint(arm,'borer-motor',({block,face})=>{
    block(0,-.17,.08,.423,.393,.60,navy,.066);
    block(0,-.16,.065,.443,.332,.49,sky,.053);
    collar(face,0,-.17,-.239,.161,.072,steel);
    collar(face,0,-.17,-.287,.110,.037,ink);
    for(let i=-1;i<=1;i++)block(0,-.17+i*.046,-.308,.14,.014,.012,steel,.003);
    collar(face,0,-.17,.37,.246,.165,ink);
    collar(face,0,-.17,.418,.253,.091,amber);
    collar(face,0,-.17,.489,.225,.075,steel);
    collar(face,0,-.17,.536,.192,.047,navy);
    for(let i=0;i<10;i++){
      const a=tau*i/10;
      block(.251*Math.cos(a),-.17+.251*Math.sin(a),.418,.019,.064,.094,ink,.004,a);
    }
  });
  const bit=paint(arm,'borer-auger',auger,alloy);
  for(const side of [-1,1]){
    const leg=joint('cpu-leg',side*.285,.39,-.02);
    paint(leg,'borer-boot',({block})=>{
      block(0,-.121,0,.214,.295,.21,ink,.036);
      block(0,-.176,.043,.278,.188,.32,navy,.039);
      block(0,-.124,.185,.172,.085,.063,steel,.018);
      block(0,-.269,.067,.357,.18,.47,blue,.043);
      block(0,-.348,.068,.37,.084,.477,ink,.016);
      block(0,-.27,.299,.228,.055,.024,amber,.009);
      for(const s of [-1,1])block(s*.18,-.258,.036,.015,.061,.147,steel,.005);
    });
    legs.push(leg);
  }

  const thrust=pistonDrive(arm,[0,-.17,1.336],amber);
  function pose(time,working,walk,stroke,reduced,progress=null,melee){
    const wind=melee?.wind??0;
    const t=time%18;
    const drill=working?T.MathUtils.smoothstep(t,5.32,5.85)*(1-T.MathUtils.smoothstep(t,6.06,6.35)):0;
    const motion=reduced?0:1;
    const turns=(progress??0)*24*tau;
    const vibration=motion*.009*Math.sin(turns*2);
    head.rotation.x=.14*wind+.27*drill+.03*walk+vibration;
    head.position.z=.085*drill+vibration;
    body.position.x=vibration;
    for(const [i,leg] of legs.entries()){
      leg.position.x=(i?1:-1)*(.285+.045*drill)-vibration;
      leg.rotation.y=(i?1:-1)*.17*drill;
    }
    head.rotation.y=motion*.055*Math.sin(time*2)*(1-drill);
    light.material.color.setHex(drill>.4 || wind>.5?0xfff5b4:0xffae26);
    arm.rotation.x=.07+.75*drill+.09*walk-stroke*.46*motion-.32*wind;
    arm.rotation.y=-.78*drill;
    arm.position.x=.615-.06*drill;
    arm.position.y=.935+.17*wind;
    arm.position.z=.015+stroke*.39*motion-.27*wind;
    thrust(melee);
    bit.position.set(0,-.17,.536-.234*drill);
    bit.rotation.z=motion*(turns+time*2.7+tau*5*(melee?.spin??0)+(working?T.MathUtils.smoothstep(t,5.30,6.42)*tau*3:0));
  }
  pose(0,false,0,0,false);
  return {carryArm,carryGrip,poseBorer:pose};
}
