import * as T from '../vendor/three.module.js';
import {LAUNCH,CONTACT} from './rootkit-ambush.js';
import {paintedPart} from './painted-part.js?v=2';

const graphite=0x46424b, edge=0x77717c, black=0x2e2a32, joint=0x16151d;
const silver=0xddd5ca, steel=0x928f94;
const {smoothstep,lerp}=T.MathUtils;

// Both roof panels turn about the centre seam. The circuit stays on the metal.
function lid(kit,side){
  const outline=[[0,-.53],[.565,-.53],[.665,-.445],[.665,.48],[.57,.575],[0,.575]];
  const rim=(y,bevel)=>outline.map(([x,z])=>[side*Math.max(0,x-bevel),y,z*(1-bevel*2)]);
  const bottom=rim(-.134,.012),lower=rim(-.11,0),upper=rim(-.02,0),top=rim(0,.015);
  if(side<0)for(const ring of [bottom,lower,upper,top])ring.reverse();
  kit.face(bottom,black);
  kit.band(bottom,lower,black);
  kit.band(lower,upper,graphite);
  kit.band(upper,top,edge);
  kit.face(top.reverse(),graphite);
  for(const z of [-.32,.31])kit.block(side*.627,-.059,z,.088,.124,.082,black,.008);
  kit.block(side*.375,-.06,.555,.093,.132,.063,black,.005);
}

function circuit({block}){
  const trace=0x89d4ed;
  block(.132,.003,.338,.019,.005,.435,trace,0);
  block(.237,.003,.124,.229,.005,.019,trace,0);
  block(.342,.003,.014,.019,.005,.212,trace,0);
  for(const x of [.342,.506])block(x,.003,-.18,.019,.005,.19,trace,0);
  for(const z of [-.085,-.275])block(.424,.003,z,.183,.005,.018,trace,0);
  block(.132,.004,.432,.059,.008,.059,0xcaf5ff,.004);
}

export function buildRootkit(body,metal,reflections,pivot,plate){
  const shell=metal.clone();
  shell.metalness=.54;shell.roughness=.39;
  shell.envMap=reflections;shell.envMapIntensity=.82;shell.bumpScale=.002;
  const glow=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const part=(parent,name,paint)=>paintedPart(parent,name,shell,paint,points=>
    points.map(([x,y,z])=>[x+.31*z,y-.74*z]));
  const torso=pivot(body,'raider-chassis',0,0,0);
  part(torso,'raider-armor',({block})=>{
    block(0,0,0,.79,.34,.69,black,.07);
    block(0,-.136,.018,.69,.114,.53,graphite,.025);
    block(0,.122,-.16,.89,.18,.52,joint,.035);
  });
  const head=pivot(torso,'raider-head',0,0,0);
  part(head,'raider-mask',kit=>{
    plate(kit,[[-.424,.16],[-.383,-.067],[-.209,-.19],[0,-.22],[.209,-.19],[.383,-.067],[.424,.16],[0,.218]],-.393,.364,joint,black);
    plate(kit,[[-.35,.15],[0,.022],[.35,.15],[.30,.232],[-.30,.232]],.34,.385,black,graphite);
  });
  const eyes=pivot(head,'rootkit-eyes',0,0,.369);
  const amber=glow.clone();
  paintedPart(eyes,'rootkit-amber',amber,({face})=>{
    for(const s of [-1,1]){
      const shape=[[.037,-.022],[.294,.069],[.273,.005],[.248,-.029],[.211,-.052],[.172,-.061],[.116,-.059],[.073,-.047]];
      if(s>0)shape.reverse();
      for(const [scale,z,color] of [[1.16,0,0x9c3804],[1,.003,0xff9404],[.78,.006,0xffdb3b]]){
        face(shape.map(([x,y])=>[s*(.17+(x-.17)*scale),y*scale,z]),color);
      }
    }
  });
  const roof=pivot(head,'rootkit-roof',0,0,0);
  const sides=[];
  let knuckles;
  part(head,'rootkit-cowl',({block})=>{
    block(0,.017,-.34,.89,.364,.412,black,.07);
    block(0,.065,-.474,.738,.299,.212,graphite,.054);
  });
  for(const side of [-1,1]){
    const half=pivot(roof,'rootkit-hinge',0,0,0);
    part(half,'rootkit-lid',kit=>lid(kit,side));
    if(side===1)paintedPart(half,'rootkit-circuit',glow,circuit);
    const temple=pivot(half,'rootkit-temple',side*.577,-.078,0);
    part(temple,'rootkit-hood-rim',kit=>{
      plate(kit,[[-.086,0],[.081,0],[.092,-.19],[-.036,-.276]],-.453,.432,black,graphite);
    });
    const cloak=pivot(torso,'rootkit-mantle',0,0,0);
    part(cloak,'rootkit-cape',kit=>{
      plate(kit,[[0,0],[side*.35,-.023],[side*.54,-.61],[side*.13,-.72]],-.075,0,graphite,edge);
      plate(kit,[[0,.01],[side*.345,0],[side*.45,-.193],[side*.051,-.294]],0,.066,black,edge);
    });
    const tail=pivot(torso,'rootkit-back-hinge',0,0,0);
    part(tail,'rootkit-cloak-back',kit=>{
      plate(kit,[[0,0],[side*.388,.02],[side*.655,-.71],[side*.086,-.80]],-.064,0,graphite,edge);
      plate(kit,[[0,0],[side*.397,.018],[side*.51,-.326],[side*.057,-.431]],-.125,-.064,black,edge);
    });
    const socket=pivot(torso,'rootkit-shoulder',0,0,0);
    part(socket,'rootkit-bearing',({block})=>{
      block(0,0,0,.366,.178,.29,joint,.045);
      block(side*.09,0,.123,.118,.155,.09,graphite,.031);
    });
    const arm=pivot(torso,'raider-grip',0,0,0);
    part(arm,'raider-tool',({block})=>{
      block(0,0,0,.314,.206,.39,black,.055);
      block(0,-.173,0,.218,.274,.241,joint,.044);
      block(0,-.335,0,.305,.274,.333,graphite,.063);
      for(let i=-1;i<=1;i++){
        block(side*.14,-.337,i*.112,.075,.249,.089,steel,.018);
        block(side*.056,-.444,i*.112,.21,.064,.089,silver,.013);
      }
    });
    if(side===-1)knuckles=pivot(arm,'rootkit-knuckles',0,-.476,0);
    const leg=pivot(body,'raider-leg',0,0,0);
    part(leg,'rootkit-thigh',({block})=>block(0,-.116,0,.296,.305,.30,black,.059));
    const knee=pivot(leg,'rootkit-knee',0,-.235,0);
    part(knee,'raider-boot',({block})=>{
      block(0,-.119,0,.263,.325,.261,graphite,.044);
      block(0,-.24,.073,.331,.154,.363,joint,.034);
      for(const x of [-.079,.079]){
        block(x,-.23,.189,.143,.186,.187,silver,.028);
        block(x,-.137,.125,.143,.184,.171,steel,.022);
      }
    });
    sides.push({side,half,temple,cloak,tail,socket,arm,leg,knee});
  }
  function pose({time,age,reduced,diskReady,ambush,grasp}){
    const phase=time%10;
    const t=ambush?.age??-1;
    // Accelerate the usual unfolding sequence. Lift the torso before spreading the cape.
    const reveal=1.5*(smoothstep(t,0,.24)-smoothstep(t,.72,.98));
    const unfold=(from,to)=>smoothstep(Math.max(reveal,Math.min(phase-3,9-phase)),from,to);
    const wind=smoothstep(t,.10,LAUNCH)-smoothstep(t,LAUNCH,CONTACT);
    const drive=smoothstep(t,LAUNCH,CONTACT)-smoothstep(t,.505,.78);
    const flash=reduced?0:smoothstep(t,.06,.18)-smoothstep(t,.19,.34);
    const lift=unfold(0,1.13),open=unfold(.26,1.5),spread=unfold(.48,1.5);
    // Aim down from the BIOS package or up at a jumping player.
    const slope=T.MathUtils.clamp(-(ambush?.dy??0)/1.155,-1,1);
    const reach=1.56-.12*Math.abs(slope);
    body.position.z=((ambush?.distance??0)-reach)*drive-.12*wind;
    const flight=smoothstep(phase,4.48,4.89)-smoothstep(phase,7.1,7.49);
    const hittingDisk=diskReady || (age!=null && age<.4);
    const punch=hittingDisk ? smoothstep(phase,5.7,5.99)-smoothstep(phase,6.08,6.37) : 0;
    // Keep the soles planted while the thighs swing out from the package.
    const fold=1.48*(1-lift);
    const hipHeight=.324+.235*Math.cos(fold);
    const step=reduced?0:flight*Math.sin(phase*8);
    body.userData.shellHeight=.612+.91*lift+.326*open;
    torso.position.y=.282+.497*lift-.1*slope*drive;
    torso.position.z=.315*punch+.29*drive;
    const twist=-.18*wind+(.68+.13*Math.abs(slope))*drive;
    torso.rotation.set(.12*flight+.12*punch+(.12+.29*slope)*drive,twist,0,'YXZ');
    head.position.set(0,.078+.413*lift,.142+.015*open);
    head.rotation.x=-.09*flight;
    head.rotation.y=-twist;
    amber.color.setScalar(1+3.5*flash);
    eyes.scale.y=1-.34*punch+.45*flash-.48*drive;
    roof.position.set(0,.244+.259*open,-.128);
    roof.rotation.x=.281*open;
    for(const {side,half,temple,cloak,tail,socket,arm,leg,knee} of sides){
      half.rotation.z=-side*.384*open;
      temple.rotation.z=side*(.18+.28*open);
      cloak.position.set(side*lerp(.325,.018,spread),.27-.008*lift,-.394+.8*spread);
      cloak.rotation.set(lerp(-1.57,-.45+.14*flight+.21*drive,spread),side*lerp(1.57,.50,spread),side*.14*spread,'ZXY');
      tail.position.set(side*.012,.09+.20*lift,-.459);
      tail.rotation.set(lerp(-1.57,.47+.61*flight+.39*drive,spread),-side*.28*spread,0);
      const jab=side===-1?Math.max(punch,drive):0;
      socket.position.set(side*(.37+.145*spread+.081*jab),.123+.039*lift,-.137+.203*spread+.168*jab);
      socket.rotation.y=-side*jab;
      arm.position.set(side*(.559+.142*spread),.20+.017*lift,-.139+.281*spread+.25*jab);
      const swing=-.025-open*(.73-.37*side)+.17*step*side-side*.55*wind;
      const aim=lerp(swing,-Math.PI/2-torso.rotation.x+1.10*slope*drive,jab);
      arm.rotation.set(aim,0,side*(.10+.53*spread)*(1-jab),'ZXY');
      if(side===-1){
        arm.rotation.x=lerp(arm.rotation.x,-1.33-torso.rotation.x,grasp);
        arm.rotation.z*=1-grasp;
      }
      leg.position.set(side*(.48-.23*lift),hipHeight,.277*(1-lift));
      const tuck=reduced?0:side*.67*drive;
      leg.rotation.x=-fold+side*.55*step+tuck;
      knee.rotation.x=fold+Math.max(0,-side*step)*.64-tuck;
    }
  }
  return {pose,knuckles};
}
