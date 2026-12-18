import {pistonDrive} from './melee-reach.js';
import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js?v=2';

const rubber=0x242c32, iron=0x34434a, silver=0xb3bcba, copper=0xb98149, ivory=0xf0e6c6;
const fern=0x397348,leaf=0x76be54,lime=0xa1d962,mint=0x89ffd6;
const sides=[-1,1];

function pivot(parent,name,x,y,z){
  const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;
}

// Dark glass, an anti-glare reflection and a fine display grid under the eyes.
function glass(){
  const c=document.createElement('canvas');c.width=384;c.height=128;
  const ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,0,c.height);
  g.addColorStop(0,'#284658');g.addColorStop(.56,'#07151c');g.addColorStop(1,'#113941');
  ctx.fillStyle=g;ctx.fillRect(0,0,384,128);
  for(const x of [94,290]){
    const halo=ctx.createRadialGradient(x,65,0,x,65,76);
    halo.addColorStop(0,'#39ffc989');halo.addColorStop(1,'#10d69900');
    ctx.fillStyle=halo;ctx.fillRect(x-76,0,152,128);
  }
  ctx.fillStyle='#00152360';
  for(let i=0;i<128;i+=6)ctx.fillRect(0,i,384,1.5);
  ctx.fillStyle='#ccfff529';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(305,0);ctx.lineTo(0,48);ctx.fill();
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const panel=new T.Mesh(new T.PlaneGeometry(.764,.258),new T.MeshBasicMaterial({map}));
  panel.name='cpu-virus-glass';panel.position.set(0,-.009,.472);
  return panel;
}

export function buildCpuVirus(body,legs,part){
  const indicators=new T.MeshBasicMaterial({vertexColors:true});
  function light(parent,name,draw){
    const mesh=paintedPart(parent,name,indicators,draw);
    mesh.castShadow=mesh.receiveShadow=false;
    return mesh;
  }
  part(body,'cpu-virus-shell',({block})=>{
    block(0,.695,0,.687,.67,.525,rubber,.09);
    block(0,.786,0,.77,.452,.623,fern,.08);
    block(0,.78,.29,.638,.346,.14,leaf,.056);
    block(0,.755,.366,.404,.233,.053,iron,.026);
    block(0,.48,0,.727,.136,.543,iron,.025);
    block(0,.48,.28,.172,.118,.061,copper,.02);
    block(0,.78,-.343,.58,.559,.219,iron,.056);
    block(0,.807,-.446,.471,.434,.08,fern,.029);
    for(let i=-2;i<=2;i++)block(0,.807+i*.064,-.493,.328,.034,.036,rubber,.007);
    for(const s of sides){
      block(.319*s,.77,-.323,.064,.39,.115,copper,.015);
      block(.462*s,.9,0,.31,.33,.416,iron,.064);
      block(.537*s,.936,.015,.32,.31,.482,leaf,.063,-s*.16);
      block(.552*s,1.011,.014,.337,.107,.498,lime,.023,-s*.16);
      block(.532*s,.913,.257,.16,.042,.022,ivory,.005,-s*.16);
      block(.264*s,.762,.367,.052,.085,.034,silver,.01);
    }
  });
  light(body,'cpu-virus-charge',({block})=>{
    for(let i=-1;i<=1;i++)block(i*.097,.755,.396,.055,.119,.013,0xc9fa70,.002);
  });

  const head=pivot(body,'cpu-virus-head',0,1.365,.02);
  part(head,'cpu-virus-helmet',({block})=>{
    block(0,0,0,.95,.57,.765,leaf,.107);
    block(0,.201,-.01,.974,.195,.801,lime,.075);
    block(0,.276,0,.345,.072,.712,fern,.014);
    block(0,.294,-.031,.264,.049,.486,iron,.01);
    for(const s of sides)for(const t of sides)block(s*.052,.318,t*.06,.082,.015,.092,lime,.003);
    block(0,.003,.369,.899,.413,.14,iron,.049);
    block(0,-.006,.417,.831,.329,.098,rubber,.038);
    block(0,.189,.392,.912,.083,.182,fern,.021);
    block(0,-.212,.345,.53,.111,.16,fern,.019);
    for(let j=-2;j<=2;j++)block(.069*j,-.216,.429,.033,.065,.021,rubber,.005);
    block(0,-.023,-.379,.562,.198,.047,fern,.01);
    for(let j=-2;j<=2;j++)block(j*.086,-.023,-.406,.048,.103,.022,iron,.005);
    for(const s of sides){
      block(s*.463,-.028,0,.117,.344,.448,fern,.04);
      block(s*.524,-.03,0,.068,.254,.333,iron,.014);
      for(let i=-1;i<=1;i++)block(s*.56,-.029,i*.076,.029,.143,.041,copper,.006);
      block(s*.382,-.183,.429,.083,.123,.087,silver,.018,-s*.55);
      block(s*.339,.293,-.043,.165,.082,.167,iron,.019);
      block(s*.339,.336,-.043,.124,.039,.122,copper,.008);
      block(s*.301,-.024,-.38,.055,.103,.034,ivory,.006);
    }
  });
  head.add(glass());
  const eyes=light(head,'cpu-virus-eyes',({face})=>{
    for(const s of sides){
      const shape=[[.062,.013],[.288,.078],[.273,-.024],[.225,-.056],[.097,-.045]];
      const points=shape.map(([x,y])=>[s*x,y,0]);
      face(s>0?points.reverse():points,mint);
      face([[-.034,-.028],[.034,-.028],[.034,.016],[-.034,.016]].map(([x,y])=>[s*.181+x,y,.003]),0xf5ffea);
    }
  });
  eyes.position.set(0,-.01,.476);
  const aerials=sides.map(s=>{
    const stem=pivot(head,'cpu-virus-antenna',s*.339,.339,-.043);
    part(stem,'cpu-virus-receiver',({block})=>{
      block(0,.128,0,.053,.28,.053,rubber,.012);
      block(0,.047,0,.076,.105,.074,silver,.013);
      block(0,.213,0,.106,.064,.102,iron,.013);
      block(0,.284,0,.151,.139,.151,leaf,.032);
      block(0,.348,0,.111,.029,.114,lime,.006);
    });
    return stem;
  });

  const carryArm=pivot(body,'cpu-carry-arm',-.562,.917,.047);
  const reader=pivot(body,'cpu-virus-reader',.562,.917,.047);
  for(const hand of [carryArm,reader]){
    part(hand,'cpu-virus-glove',({block})=>{
      block(0,-.208,0,.194,.336,.216,rubber,.031);
      block(0,-.316,.017,.286,.253,.333,fern,.042);
      block(0,-.304,.037,.301,.159,.34,leaf,.035);
      block(0,-.425,.026,.282,.053,.314,copper,.013);
      block(0,-.481,.054,.248,.111,.28,iron,.026);
      for(const s of sides)block(s*.08,-.533,.129,.082,.088,.153,silver,.016);
    });
  }
  const carryGrip=pivot(carryArm,'fragment-grip',0,-.566,.249);
  carryGrip.rotation.x=1.12;
  // A four-core symbol on the access card changes from green to amber on theft.
  part(reader,'cpu-virus-card',({block})=>{
    block(.044,-.321,.238,.4,.456,.098,iron,.021);
    block(.044,-.32,.296,.435,.491,.086,ivory,.019);
    block(.044,-.292,.34,.267,.26,.026,iron,.006);
    for(let i=-2;i<=2;i++)block(.044+.056*i,-.518,.34,.036,.075,.016,copper,.003);
    for(const s of sides)for(const t of sides)block(.044+s*.174,-.319+t*.193,.341,.029,.029,.029,silver,.006);
  });
  const signal=light(reader,'cpu-virus-signal',({block})=>{
    for(const s of sides)for(const t of sides)block(.044+s*.052,-.292+t*.052,.357,.086,.086,.016,0xffffff,.003);
  });
  signal.material=indicators.clone();
  for(const s of sides){
    const leg=pivot(body,'cpu-leg',s*.254,.393,-.019);legs.push(leg);
    part(leg,'cpu-virus-boot',({block})=>{
      block(0,-.106,0,.196,.266,.206,iron,.037);
      block(s*.034,-.209,.015,.264,.156,.274,fern,.029);
      block(s*.036,-.198,.149,.148,.084,.041,silver,.009);
      block(s*.044,-.289,.06,.331,.143,.444,leaf,.034);
      block(s*.044,-.36,.063,.345,.066,.461,rubber,.015);
      block(s*.044,-.29,.277,.221,.052,.034,fern,.007);
    });
  }
  const punch=pistonDrive(reader,[.044,-.32,.36],lime);
  function poseCpuVirus({enemy,walk,stride,walking,stroke,grasp,reduced,crushing,melee}){
    const wind=melee.wind;
    const phase=enemy.clock%18,target=enemy.chipTarget!=null;
    const t=reduced?0:enemy.clock+(enemy.stompTime??0);
    const reach=target && !reduced?T.MathUtils.smoothstep(phase,5.41,5.97)*(1-T.MathUtils.smoothstep(phase,6.06,6.57)):0;
    const look=crushing && !reduced ? .16 : 0;
    // Let the trailing foot clear the board. Return the leg to its neutral
    // position before the shared stomp rig takes over.
    for(let i=0;i<2;i++){
      const lift=walking?Math.max(0,(i?-1:1)*Math.cos(stride)):0;
      legs[i].position.y=.393+.077*lift+.034*Math.max(0,walk*(i?1:-1));
    }
    head.rotation.set(.21*reach+look+.026*Math.sin(3*t),.105*Math.sin(2*t)*(1-reach),.048*walk);
    head.position.y=1.365-.022*reach;
    const blink=Math.max(0,1-Math.abs(t%3.63-3.4)*13);
    eyes.scale.y=(1-.92*blink-.06*reach)*(1-.46*wind);
    eyes.position.x=.021*Math.sin(t*2.8);
    aerials.forEach((stem,i)=>{
      stem.rotation.x=.145*walk+.098*Math.sin(t*4.5+i)-.46*reach;
      stem.rotation.z=(i?1:-1)*(-.26+.066*Math.sin(t*3+i)+.31*reach);
    });
    reader.position.set(.562+.12*wind,.917+.21*wind,.047-.21*wind);
    reader.rotation.set(-.14-.26*walk-.39*reach-.95*stroke-.6*wind,-.4*wind,.115+.05*walk-.62*wind);
    punch(melee);
    carryArm.rotation.x+=(.28*walk-.26*reach)*(1-grasp);
    carryArm.rotation.z=-.09-.17*reach;
    signal.material.color.setHex(grasp>.5 || wind>.55?0xffbc50:0x87ffb2);
  }
  return {carryArm,carryGrip,poseCpuVirus};
}
