import {pistonDrive} from './melee-reach.js';
import * as T from '../vendor/three.module.js';
import {keycap} from './logger-keycap.js?v=2';
import {poseLogger,submitArm} from './logger-catch.js?v=4';
import {paintedPart} from './painted-part.js?v=2';

import {CLAW_CONTACT,CLAW_RECOVERY} from './cipher-strike.js?v=3';
import {createCipherDisplay} from './cipher-display.js?v=2';
import {diskFragment} from './fragment-stomp.js?v=6';
import {buildRootkit} from './rootkit.js?v=4';
import {wiperWorkshop} from './wiper-press.js?v=3';
import {cipherLampMaterial} from './cipher-lamps.js';
import {cipherPaint,cipherArmor,cipherLock,cipherPalm,cipherFinger} from './cipher-shell.js?v=2';

const iron=0x34434a,rubber=0x242c32,nickel=0xb3bcba,copper=0xb98149,ivory=0xf0e6c6;
// Variant 01 uses dark olive on the breastplate and lighter leaf-green enamel
// on the reader, pauldrons and boots. The lime marks are illuminated inlays.
const virusPaint={chest:0x506637,shell:0x83ad70,reader:0x84bb83,boot:0x71974c,lip:0xb3c18b,graphite:0x4b4944,lime:0xdafa77};
const styles={
  virus: {armor:virusPaint.shell,edge:virusPaint.lip,visor:0},
  wiper: {armor:0xb9c7c7,edge:0xe6e9da,visor:1},
  cipher:{armor:cipherPaint.armor,edge:cipherPaint.edge,visor:2},
  logger:{armor:0xd68f47,edge:0xf0c979,visor:4}
};

// Project each manufactured face separately so wear stays at the plate edge
// and the scale of the grain follows the part rather than the island position.
function virusPanelUV(points,hex,name){
  const [a,b,c]=points,ab=b.map((n,i)=>n-a[i]),ac=c.map((n,i)=>n-a[i]);
  const nx=ab[1]*ac[2]-ab[2]*ac[1],ny=ab[2]*ac[0]-ab[0]*ac[2],nz=ab[0]*ac[1]-ab[1]*ac[0];
  const top=Math.abs(ny)>Math.max(Math.abs(nx),Math.abs(nz));
  const side=!top && Math.abs(nx)>Math.abs(nz);
  const u=points.map(p=>side?-Math.sign(nx)*p[2]:p[0]);
  const v=points.map(p=>top?-p[2]:p[1]);
  const x=Math.min(...u),y=Math.min(...v),w=Math.max(...u)-x,h=Math.max(...v)-y;
  let tile=0;
  if(hex===rubber)tile=5;
  else if(hex===iron || hex===virusPaint.graphite)tile=3;
  else if(hex===nickel || hex===ivory || hex===copper)tile=4;
  else if(Math.min(w,h)<.09 || hex===virusPaint.lip)tile=2;
  else if(name==='reader-lacquer' && ((top && ny>0 && hex===0xa3c68a) || (side && w>.65 && h>.23)))tile=6;
  else if(name==='raider-boot' && top)tile=7;
  else if(top)tile=1;
  const span=Math.max(.28,w,h);
  return points.map((_,i)=>[
    (tile%4+.5+.96*(u[i]-x-w/2)/span)/4,
    (1-Math.floor(tile/4)+.5+.96*(v[i]-y-h/2)/span)/2
  ]);
}
// The five rigs share brushed enamel, screen printing and the same texture uploads.
export function diskRaiderWorkshop(reflections,caseMaterial){
  const load=file=>new T.TextureLoader().load(new URL('../assets/hdd/'+file,import.meta.url).href);
  const enamel=load('raider-enamel.webp'),labels=load('raider-markings.webp');
  enamel.wrapS=enamel.wrapT=T.RepeatWrapping;
  for(const map of [enamel,labels]){map.colorSpace=T.SRGBColorSpace;map.anisotropy=4}
  const metal=new T.MeshStandardMaterial({vertexColors:true,map:enamel,bumpMap:enamel,bumpScale:.012,roughness:.46,metalness:.28});
  const fragment=diskFragment(metal,caseMaterial);
  const lacquer=load('virus-panel-enamel.webp'),grain=load('virus-panel-finish.webp');
  lacquer.colorSpace=T.SRGBColorSpace;
  for(const map of [lacquer,grain]){map.anisotropy=4}
  const virusFinish=new T.MeshStandardMaterial({vertexColors:true,map:lacquer,bumpMap:grain,bumpScale:.010,roughnessMap:grain,metalnessMap:grain,roughness:1,metalness:1,envMap:reflections,envMapIntensity:.48});
  const enamelCipher=load('cipher-enamel.webp'),finishCipher=load('cipher-finish.webp');
  enamelCipher.colorSpace=T.SRGBColorSpace;
  for(const map of [enamelCipher,finishCipher]){map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(1.5,2);map.anisotropy=4}
  const press=wiperWorkshop(load,reflections);
  const display=createCipherDisplay(load,reflections);
  const lampOptics=load('cipher-lamp.webp');
  lampOptics.anisotropy=4;
  const lensGeometry=new T.PlaneGeometry(.46,.20);
  const coatedColors=new Set(Object.values(cipherPaint));
  // Red stores the brushed relief, green stores the local roughness.
  const cipherFinish=new T.MeshPhysicalMaterial({vertexColors:true,map:enamelCipher,
    roughnessMap:finishCipher,roughness:.71,bumpMap:finishCipher,bumpScale:.00085,
    metalness:.72,anisotropy:.48,envMap:reflections,envMapIntensity:1.08});
  const print=new T.MeshStandardMaterial({map:labels,roughness:.46,metalness:.13,emissiveMap:labels,emissive:0x606060,emissiveIntensity:.35});
  const inlay=new T.MeshBasicMaterial({vertexColors:true});
  const virusScreen=print.clone();
  virusScreen.color.setRGB(3.4,1.35,.44);
  virusScreen.emissive.setRGB(.9,.52,.12);
  function standardPart(parent,name,paint){
    const mesh=paintedPart(parent,name,metal,paint),g=mesh.geometry;
    const pos=g.attributes.position,norm=g.attributes.normal,uv=[];
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      const a=Math.abs(norm.getX(i)),b=Math.abs(norm.getY(i)),c=Math.abs(norm.getZ(i));
      uv.push(a>c && a>b?z:x,b>c && b>a?z:y);
    }
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return mesh;
  }
  function badge(parent,cell,x,y,z,w,h){
    const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++){
      uv.setXY(i,(cell%4+.012+.976*uv.getX(i))/4,(1-Math.floor(cell/4)+.012+.976*uv.getY(i))/2);
    }
    const mesh=new T.Mesh(g,print);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  function pivot(parent,name,x,y,z){
    const joint=new T.Group();joint.name=name;joint.position.set(x,y,z);parent.add(joint);return joint;
  }
  // A thick profile with a bevel around the front plate.
  function plate({face,band},outline,back,front,tint,edge){
    const area=outline.reduce((sum,[x,y],i)=>{const [u,v]=outline[(i+1)%outline.length];return sum+x*v-u*y},0);
    if(area<0)outline.reverse();
    const center=outline.reduce(([x,y],[u,v])=>[x+u/outline.length,y+v/outline.length],[0,0]);
    const rim=z=>outline.map(([x,y])=>[x,y,z]);
    const cap=outline.map(([x,y])=>[center[0]+(x-center[0])*.92,center[1]+(y-center[1])*.92,front]);
    const bottom=rim(back),top=rim(front-.035);
    band(top,bottom,tint);band(cap,top,edge);face(cap,tint);face(bottom.reverse(),tint);
  }
  // CPU and HDD viruses share the same enamel and surface textures.
  function virusPart(parent,name,paint){
    return paintedPart(parent,name,virusFinish,paint,(points,hex)=>virusPanelUV(points,hex,name));
  }
  function buildRaider(body,id){
    const virus=id==='virus',wiper=id==='wiper',arms=[],legs=[],pincers=[],crossheads=[];
    let scraperTip;
    function part(parent,name,paint){
      if(wiper)return press.part(parent,name,paint);
      if(!virus)return standardPart(parent,name,paint);
      return virusPart(parent,name,paint);
    }
    let scanner,copyCard;
    const lamps=[];
    const parcel=id==='logger'?null:fragment.clone();
    if(parcel)body.add(parcel);
    if(id==='rootkit'){
      const rig=buildRootkit(body,metal,reflections,pivot,plate);
      const carryGrip=pivot(rig.knuckles.parent,'fragment-grip',0,-.515,.16);
      carryGrip.rotation.x=Math.PI/2;
      return {parcel,carryGrip,...rig};
    }
    const {armor,edge,visor}=styles[id],crab=id==='cipher',key=id==='logger';
    const torso=pivot(body,'raider-chassis',0,crab?.56:.69,0);
    part(torso,'raider-armor',kit=>{
      const {block}=kit;
      if(crab){
        cipherArmor(kit);
      }else if(wiper){
        press.chest(kit);
      }else if(virus){
        plate(kit,[[-.61,.20],[-.54,-.17],[-.34,-.30],[.35,-.30],[.57,-.14],[.62,.21],[.48,.45],[-.48,.45]],-.48,.42,virusPaint.chest,0x90a16d);
        block(0,-.26,0,.86,.21,.74,virusPaint.graphite,.06);
        block(0,-.28,.38,.46,.14,.08,rubber,.035);
        for(const side of [-1,1]){
          block(side*.53,.29,.01,.34,.38,.76,iron,.07,-side*.16);
          block(side*.54,.39,.02,.37,.22,.79,armor,.07,-side*.16);
          for(let k=0;k<3;k++)block(side*.54,.506,-.17+k*.16,.20,.027,.060,rubber,.01,-side*.16);
          block(side*.43,-.025,.427,.065,.065,.025,nickel,.014);
          for(let j=0;j<3;j++)block(side*(.30+j*.053),-.113,.435,.025,.075,.014,0x374c34,.006,-side*.36);
        }
      }else{
        block(0,.06,0,key?.68:.82,.64,.64,iron,.09);
        block(0,-.23,0,.64,.13,.56,rubber,.035);
        for(let j=0;j<3;j++)block(-.17+j*.17,-.21,.31,.09,.06,.04,nickel,.014);
        if(!key){
          for(const s of [-1,1]){
            block(s*.33,.12,0,.22,.51,.74,armor,.065,s*.10);
            for(let j=0;j<3;j++)block(s*.34,.04+j*.10,.379,.13,.033,.025,edge,.01);
          }
          block(0,.11,.34,.52,.40,.08,0x75888c,.04);
          for(let j=0;j<4;j++)block(-.15+j*.10,.11,.391,.043,.21,.023,rubber,.01,-.18);
        }
      }
    });
    if(virus)paintedPart(torso,'virus-chest-inlay',inlay,({block})=>{
      block(0,-.28,.433,.35,.045,.025,virusPaint.lime,.012);
      block(0,.10,.451,.055,.25,.045,virusPaint.lime,.012);
      for(const side of [-1,1]){
        block(side*.078,.20,.452,.050,.20,.042,virusPaint.lime,.01,-side*.74);
        block(side*.14,.27,.452,.072,.073,.042,virusPaint.lime,.018);
      }
    });
    let indicator,screen;
    if(key){
      part(torso,'logger-case',({block})=>{
        // A single opaque moulding wraps around the back and both shoulders.
        block(0,.065,0,.81,.558,.774,armor,.087);
        block(0,.063,.373,.695,.454,.085,0x854722,.054);
        block(0,.063,.389,.655,.422,.080,0xffb657,.052);
        for(const x of [-.256,.256])for(const y of [-.08,.204]){
          block(x,y,.431,.039,.039,.012,0x874927,.008);
          block(x,y,.438,.024,.024,.007,nickel,.004);
        }
        block(0,.158,.433,.282,.105,.03,0x57362a,.019);
        block(0,.158,.45,.241,.071,.016,rubber,.013);
        // Inlaid keyboard emblem with a wide space bar.
        block(0,-.018,.433,.382,.159,.022,0x57362a,.026);
        for(let j=-2;j<=2;j++)block(j*.064,.010,.448,.048,.045,.014,ivory,.006);
        block(0,-.049,.448,.208,.031,.014,ivory,.006);
        for(const side of [-1,1]){
          block(side*.323,.053,-.15,.16,.27,.35,armor,.04);
          block(side*.342,.052,.308,.07,.246,.101,edge,.02);
        }
      });
      const lens=new T.MeshStandardMaterial({color:0xff3521,emissive:0xff2511,roughness:.25});
      indicator=new T.Mesh(new T.BoxGeometry(.19,.046,.012),lens);
      indicator.name='logger-rec';indicator.position.set(0,.158,.462);torso.add(indicator);
    }
    const head=pivot(torso,'raider-head',0,crab?.16:wiper?.424:virus?.54:.60,crab?.34:virus?-.018:.04);
    if(key){
      keycap(head,'head');
      part(head,'logger-bezel',({block})=>{
        block(0,.015,.403,.855,.285,.096,rubber,.041);
        block(0,-.27,0,.96,.045,.73,iron,.015);
      });
    }else part(head,'raider-mask',kit=>{
      if(wiper)return press.helmet(kit);
      const {block}=kit;
      const w=crab?.96:.91;
      block(0,0,0,w,crab?.37:.58,crab?.54:.72,virus?virusPaint.graphite:armor,.12);
      block(0,.17,-.02,w*.84,.14,.55,edge,.055);
      if(virus){
        block(0,.18,.22,.89,.17,.42,virusPaint.chest,.06);
      }
      if(virus)for(const s of [-1,1]){
        block(s*.24,.43,-.10,.075,.38,.085,iron,.017,-s*.22);
        block(s*.276,.62,-.10,.132,.14,.128,0x8ebd4f,.021);
      }
      block(0,0,crab?.30:.36,crab?.72:.81,.29,.09,rubber,.035);
      if(crab){
        for(const side of [-1,1]){
          block(0,side*.121,.351,.67,.019,.030,0x4a505a,.006);
          block(side*.339,0,.351,.018,.23,.030,0x373d48,.006);
        }
      }
    });
    const setEyes=crab?display(head):null;
    if(wiper)press.visor(head);
    else if(!crab){
      screen=badge(head,visor,0,key?.015:0,key?.452:.408,.75,.235);
      if(key)screen.name='logger-eyes';
      if(virus)screen.material=virusScreen;
    }
    if(virus){
      paintedPart(head,'virus-status-lights',inlay,({block})=>{
        block(0,.217,.435,.35,.045,.023,virusPaint.lime,.009);
        for(const s of [-1,1])block(s*.276,.63,-.027,.077,.084,.018,0xe8ff9a,.009);
      });
    }
    if(crab){
      const mount=pivot(torso,'cipher-lock',0,.48,.50);
      mount.rotation.x=-.59;
      part(mount,'cipher-lock-insignia',cipherLock);
      for(const side of [-1,1]){
        const slit=pivot(torso,'cipher-amber-inset',side*.52,.38,.41);
        slit.rotation.set(-.58,side*.52,side*.45);
        part(slit,'cipher-lamp-housing',({block})=>{
          block(0,0,0,.328,.103,.046,rubber,.016);
          block(0,0,.017,.309,.083,.026,0x956329,.012);
        });
        const lens=new T.Mesh(lensGeometry,cipherLampMaterial(lampOptics,side));
        lens.name='cipher-shell-light';lens.position.z=.033;slit.add(lens);
        lamps.push(lens.material);
      }
    }
    for(const s of [-1,1]){
      const arm=pivot(torso,'raider-grip',s*(crab?.79:wiper?.710:virus?.57:.49),crab?.11:wiper?.33:virus?.23:.19,crab?.15:.015);
      arms.push(arm);
      if(wiper){
        const crosshead=press.armRig(arm,s,plate);crossheads.push(crosshead);
        if(s===-1)scraperTip=pivot(crosshead,'wiper-cutting-edge',0,-.83,.200);
      }else part(arm,'raider-tool',kit=>{
        const {block}=kit;
        block(0,0,0,.30,.32,.39,armor,.085);
        if(key && s===-1)return;
        if(crab){
          block(s*.12,-.06,.25,.31,.27,.58,iron,.07);
          cipherPalm(kit,s);
          block(s*.35,.04,.51,.06,.17,.16,copper,.035);
        }else{
          block(0,-.20,0,.18,.28,.25,rubber,.035);
          block(s*.025,-.35,.05,.29,.28,.36,armor,.055);
          for(let j=0;j<3;j++)block(-.09+j*.09,-.46,.16,.067,.12,.14,nickel,.015);
          if(id==='virus' && s===1)block(.05,-.30,.25,.45,.46,.076,edge,.035);
        }
      });
      if(virus && s===-1){
        const reader=pivot(arm,'virus-reader',-.025,-.22,.095);
        part(reader,'reader-lacquer',kit=>{
          const {block}=kit;
          const outer=[[-.40,-.14],[-.29,-.27],[.27,-.27],[.39,-.14],[.39,.17],[.27,.29],[-.26,.29],[-.40,.17]];
          plate(kit,outer,-.36,.58,virusPaint.reader,edge);
          block(0,.255,.04,.46,.11,.79,0xa3c68a,.035);
          for(const side of [-1,1]){
            block(side*.36,-.005,.11,.098,.24,.55,iron,.031);
            block(side*.35,.04,.34,.11,.19,.14,edge,.035);
            for(let j=0;j<3;j++)block(side*.415,-.005,-.05+j*.10,.018,.14,.034,0x728076,.006);
            for(const dz of [-.15,.32])block(side*.421,.074,dz,.018,.031,.031,nickel,.006);
            block(side*.27,.19,-.21,.095,.034,.10,nickel,.015);
          }
          plate(kit,outer.map(([x,y])=>[x*.88,y*.76]),.58,.64,0x90a94c,0xc8d985);
          block(0,.002,.644,.52,.20,.048,rubber,.045);
        });
        const light=new T.Mesh(new T.BoxGeometry(.40,.067,.025),new T.MeshStandardMaterial({color:0xcbed77,emissive:0xb7ff24,emissiveIntensity:.45}));
        light.name='virus-reader-slit';light.position.set(0,0,.677);reader.add(light);
        const muzzle=pivot(reader,'virus-beam-origin',0,0,.696);
        const neutral=new T.Quaternion();
        scanner={arm:reader,muzzle,light,aimAt(target,blend){
          reader.lookAt(target);reader.quaternion.slerp(neutral,1-blend);
        }};
      }
      if(crab)for(const f of [-1,1]){
        const finger=pivot(arm,'cipher-pincer',s*.23,f*.092,.64);
        part(finger,'cipher-pincer-tip',kit=>cipherFinger(kit,s,f>0));
        pincers.push({finger,sign:s*f});
      }
      if(virus && s===1){
        badge(arm,5,.05,-.30,.293,.40,.41);
        copyCard=pivot(arm,'virus-file-copy',.24,-.22,.30);
        badge(copyCard,5,.11,.10,.01,.24,.24);
        part(copyCard,'copy-arrow',({block})=>{
          block(-.10,.01,0,.14,.029,.025,0xb1ec58,.006,.30);
          block(-.046,.009,0,.035,.083,.026,0xb1ec58,.006,-.43);
        });
      }
      for(let j=0;j<(crab?3:1);j++){
        const foot=pivot(body,'raider-leg',s*(crab?.60:virus?.34:wiper?.229:.25),crab?.47:.42,crab?(j-1)*.38:0);
        if(wiper){
          legs.push({foot,side:s,row:j,knee:press.leg(foot,s)});
          continue;
        }
        if(virus)foot.scale.set(1.57,1,1.48);
        legs.push({foot,side:s,row:j});
        part(foot,'raider-boot',({block})=>{
          block(s*.08,-.085,0,crab?.38:.24,.21,.23,iron,.05,s*.38);
          block(s*(crab?.26:.11),-.215,0,.20,.26,.24,armor,.05,-s*.34);
          block(s*(crab?.34:.12),crab?-.39:-.34,.045,crab?.24:.34,.15,crab?.30:.45,rubber,.035);
          block(s*(crab?.34:.12),crab?-.34:-.29,.11,.23,.09,.30,edge,.03);
          if(virus){
            block(s*.12,-.225,.09,.28,.18,.30,virusPaint.boot,.043);
            block(s*.12,-.29,.208,.21,.078,.18,virusPaint.boot,.027);
            block(s*.12,-.325,.261,.17,.032,.074,nickel,.009);
          }
        });
      }
    }
    const chipGrip=crab?pivot(torso,'cipher-chip-grip',0,.11,1.05):null;
    // The bottom of the fragment rests on the palm, card or pincer tips.
    const carryGrip=crab?pivot(torso,'fragment-grip',0,.053,1.16):
      wiper?pivot(crossheads[1],'fragment-grip',0,-.56,.157):
      pivot(arms[1],key?'logger-palm':'fragment-grip',.025,-.49,virus?.34:.225);
    const confirm=key?submitArm(body,arms[0],carryGrip,part):null;
    if(!crab)carryGrip.rotation.x=wiper?1.21:1.32;
    const punch=virus?pistonDrive(arms[0],[-.025,-.22,.78],0xb4eb64):null;
    const claws=crab?arms.map((arm,i)=>pistonDrive(arm,[i?-.1:.1,0,1.0],0xa76dce)):null;
    const down=new T.Vector3(0,-1,0),axis=new T.Vector3(),aim=new T.Quaternion();
    const lateral=new T.Vector3(1,0,0),tilt=new T.Quaternion();
    function pose({stride,walking,time,age,reduced,strike,diskReady,grasp,lampTime,logger,shot,melee}){
      for(const lamp of lamps)lamp.uniforms.time.value=reduced?0:lampTime;
      const carrying=age!=null;
      const prep=!reduced && !carrying && (((crab || wiper) && diskReady) || virus) && time%18<3?T.MathUtils.smoothstep(time%18,2.25,2.96):0;
      const dip=!key && carrying && !reduced?Math.max(0,1-age/.42):prep;
      const step=walking?Math.sin(stride):0;
      torso.position.y=(crab?.56:wiper?1.24:.69)+.045*Math.abs(step)-.065*dip;
      torso.rotation.set(.20*dip,0,step*(crab?.045:.055));
      head.rotation.x=.17*dip;
      for(const {finger,sign} of pincers)finger.rotation.z=sign*(.40*dip);
      for(let i=0;i<2;i++)arms[i].rotation.x=(i?1:-1)*step*.32-.40*dip-(carrying?.19:0);
      if(crab){
        const ease=T.MathUtils.smoothstep;
        const focus=strike?(reduced?1:ease(strike.age,0,.32)*(1-ease(strike.age,CLAW_CONTACT,CLAW_RECOVERY))):0;
        const smile=carrying?ease(age,.30,.65):0;
        setEyes(focus,smile);
        // Brace, hook both claws into the rim, then pull the loose sector up.
        const hook=reduced?0:carrying?1-ease(age,.10,.44):prep;
        const pull=reduced || !carrying?0:ease(age,0,.18)*(1-ease(age,.24,.61));
        torso.position.z=.33*hook-.19*pull;
        torso.rotation.x+=.15*hook-.24*pull;
        for(let i=0;i<2;i++){
          const side=i?1:-1;
          arms[i].rotation.y=-side*(.83*hook+.28*pull);
          arms[i].rotation.x+=.38*hook-.42*pull;
          arms[i].position.set(i?.79:-.79,.11,.15+.24*hook);
          arms[i].rotation.y=T.MathUtils.lerp(arms[i].rotation.y,-side*.38,grasp);
          arms[i].rotation.x*=1-grasp;
        }
        for(const {finger,sign} of pincers)finger.rotation.z+=sign*.115*grasp;
        if(strike){
          const {age:t,side}=strike,arm=arms[side>0?1:0];
          const lift=ease(t,0,.32)*(1-ease(t,.43,CLAW_CONTACT));
          const snap=ease(t,.42,CLAW_CONTACT)*(1-ease(t,.64,CLAW_RECOVERY));
          // Keep a readable warning and contact pose in reduced motion.
          const wind=reduced?Number(t<.43)*.45:lift,cut=reduced?Number(t>=.43)*.65:snap;
          torso.rotation.y=side*(.21*wind-.26*cut);
          torso.position.z+=.24*cut;
          arm.rotation.x-=.78*wind+.16*cut;
          arm.rotation.y+=side*(.75*wind-.88*cut);
          arm.position.z+=.38*cut;
          for(const {finger,sign} of pincers){
            if(finger.parent===arm)finger.rotation.z=sign*(-.48*wind+.50*cut);
          }
        }else{
          for(const {finger,sign} of pincers)finger.rotation.z+=sign*(.20*pull-.45*prep*(1-ease(time%18,2.78,2.96)));
        }
        claws.forEach((drive,i)=>drive(strike && (strike.side>0?1:0)===i?melee:null));
      }
      if(wiper){
        const phase=time%18,ease=T.MathUtils.smoothstep;
        const extend=reduced?0:carrying?1-ease(age,.08,.49):diskReady && phase<3?ease(phase,2.56,2.99):0;
        arms[0].rotation.x-=.17+.55*dip+.40*extend;
        arms[0].rotation.z=-.15*(1-extend);
        arms[1].rotation.z=.15;
        arms[1].rotation.x-=.13+.25*extend;
        // Draw in the ram as the upper arm swings over the low lip.
        crossheads[0].userData.setTravel(-.49-.27*extend+.24*dip*(1-extend));
        crossheads[1].userData.setTravel(-.45-.10*extend);
        const ram=arms[0],slide=crossheads[0];
        ram.rotation.y=0;
        ram.rotation.x-=1.22*melee.wind;
        if(melee.wind)slide.userData.setTravel(-.49+.17*melee.wind);
        if(melee.extend){
          // Point the existing pair of rods at the player, compensating for
          // the forward offset of the teeth from the piston axis.
          torso.worldToLocal(axis.copy(melee.target)).sub(ram.position);
          const length=Math.sqrt(Math.max(1.08,axis.lengthSq()-.2*.2));
          aim.setFromUnitVectors(down,axis.normalize());
          aim.multiply(tilt.setFromAxisAngle(lateral,Math.atan2(.2,length)));
          ram.quaternion.slerp(aim,melee.extend);
          slide.userData.setTravel(T.MathUtils.lerp(slide.position.y,.83-length,melee.extend));
        }
      }
      if(virus){
        arms[0].rotation.x=-.14-step*.18-.12*dip;
        arms[1].rotation.z=.12+.22*dip;
        const wind=melee.wind;
        arms[0].position.set(-.57-.12*wind,.23+.16*wind,.015-.22*wind);
        arms[0].rotation.y=-.48*wind;
        arms[0].rotation.x-=.54*wind;
        head.rotation.x+=.16*wind;
        scanner.arm.quaternion.identity();
        punch(melee);
        copyCard.visible=!reduced && carrying && age>.62 && age<1.92;
        if(copyCard.visible){
          const u=(age-.62)/1.30;
          copyCard.position.set(.23+.29*u,-.23+.22*u,.31);
          copyCard.scale.setScalar(Math.min(1,u*6,(1-u)*6));
        }
      }
      if(!crab){
        const arm=arms[1];
        arm.rotation.x=T.MathUtils.lerp(arm.rotation.x,(wiper?-.98:-1.09)+.052*step,grasp);
        arm.rotation.z=T.MathUtils.lerp(key?0:arm.rotation.z,.045,grasp);
      }
      if(key)poseLogger(arms,head,indicator,screen,logger,shot,reduced,confirm);
      for(const {foot,side,row,knee} of legs){
        const swing=walking?Math.sin(stride+(side>0?Math.PI:0)+row*Math.PI):0;
        foot.rotation.x=swing*(crab?.39:.57);
        foot.position.y=(crab?.47:wiper?.855:.42)+.08*Math.max(0,swing);
        if(knee)knee.rotation.x=.32*Math.max(0,-swing);
      }
    }
    if(crab)body.traverse(piece=>{
      if(piece.material!==metal || piece.parent===parcel)return;
      // The baked parts also contain rubber, steel and the brass lock.
      // Group the purple paint by triangle so only the dyed plates take this finish.
      const g=piece.geometry,colors=g.attributes.color,plates=[],hardware=[];
      const tint=new T.Color();
      for(let i=0;i<colors.count;i+=3){
        const coated=coatedColors.has(tint.fromBufferAttribute(colors,i).getHex());
        (coated?plates:hardware).push(i,i+1,i+2);
      }
      if(!plates.length)return;
      if(!hardware.length){piece.material=cipherFinish;return}
      g.setIndex(plates.concat(hardware));
      g.addGroup(0,plates.length,0);g.addGroup(plates.length,hardware.length,1);
      piece.material=[cipherFinish,metal];
    });
    return {parcel,pose,scanner,chipGrip,scraperTip,carryGrip};
  }
  return {buildRaider,virusPart};
}
