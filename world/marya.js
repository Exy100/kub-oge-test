import * as T from '../vendor/three.module.js';
import {createFace} from '../character-face.js?v=19';

const cloth=0x367f83, shadow=0x23575e, lining=0xcfc4a9, hide=0x70513b;
const slate=0x414f54, iron=0x566367, brass=0xc39755, cuff=0x303c40;
const skin=0xd49d77;

// Octagonal garment sections taper at the waist and break at the hem and yoke.
function tailored(rows){
  const outline=[[-.68,1],[.68,1],[1,.56],[1,-.58],[.66,-1],[-.66,-1],[-1,-.58],[-1,.56]];
  const positions=[],colors=[];
  function face(a,b,c,color){
    positions.push(...a,...b,...c);
    const t=new T.Color(color);
    for(let i=0;i<3;i++)colors.push(t.r,t.g,t.b);
  }
  let last;
  for(const [y,w,d,z,color] of rows){
    const ring=outline.map(([x,depth])=>[x*w,y,z+depth*d]);
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      if(last){face(last[i],last[j],ring[j],color);face(last[i],ring[j],ring[i],color)}
      else face(ring[j],ring[i],[0,y,z],color);
    }
    last=ring;
  }
  const [y,,,z,color]=rows.at(-1);
  for(let i=0;i<8;i++)face(last[i],last[(i+1)%8],[0,y,z],color);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}

export function buildMarya(baked,fabric,drum){
  const pilot=new T.Group();pilot.name='engineer';pilot.userData.displayName='Марья';
  const torso=baked((p,plate,append)=>{
    append(tailored([[.69,.24,.17,-.02,shadow],[.73,.275,.185,-.015,shadow],
      [.81,.247,.167,0,cloth],[.94,.212,.151,0,cloth],[1.15,.26,.176,.007,cloth],
      [1.26,.277,.152,0,cloth],[1.31,.15,.123,0,shadow]]),0xffffff);
    // Folded storm collar, lapels, stitching and expedition harness.
    plate([[-.215,1.255],[-.14,1.34],[-.034,1.26],[-.045,1.15]],.09,.157,lining,.008);
    plate([[.038,1.15],[.028,1.265],[.148,1.34],[.223,1.255]],.09,.158,lining,.008);
    p(0,1.01,.175,.017,.31,.014,0xa0a388);
    p(-.032,1.044,.203,.067,.495,.027,hide,-.59);
    p(-.026,1.037,.225,.081,.054,.022,brass,-.59);
    p(.143,1.103,.171,.134,.108,.04,shadow);
    p(.143,1.151,.201,.142,.028,.026,0x699b94);
    p(.097,1.189,.18,.018,.069,.017,brass);
    p(0,.802,0,.51,.063,.345,hide);p(.045,.801,.179,.092,.063,.028,brass);
    for(const s of [-1,1]){
      p(s*.224,.804,-.08,.106,.145,.158,hide);
      p(s*.228,.846,-.082,.113,.045,.164,0x987352);
    }
    // Slender open-ended spanner in a belt loop.
    plate([[.251,.655],[.268,.644],[.326,.813],[.355,.827],[.367,.88],[.342,.866],[.326,.838],[.31,.851],[.31,.884],[.288,.866],[.287,.823]],.004,.039,0xb4bbb2,.004);
    p(.272,.761,.035,.058,.032,.052,hide,-.33);
    p(0,1.081,-.187,.365,.36,.17,hide);p(0,1.193,-.256,.39,.14,.085,shadow);
    for(const s of [-1,1]){
      p(s*.11,1.075,-.286,.037,.24,.031,hide);p(s*.11,1.044,-.309,.053,.044,.02,brass);
    }
    p(0,1.318,0,.145,.10,.135,skin);
  },fabric);pilot.add(torso);

  const head=baked((p,plate,append)=>{
    const mount=new T.Group();mount.rotation.y=Math.PI;
    const face=createFace(mount,{hair:7,palette:3,eyes:1,nose:2,mouth:3,ears:0,eyeColor:1});
    mount.updateMatrixWorld(true);
    mount.traverse(m=>{
      if(!m.isMesh)return;
      const geometry=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();
      append(geometry.applyMatrix4(m.matrixWorld),m.material.color);
    });face.dispose();
    // Interwoven copper locks continue the gathered tail behind the collar.
    for(let i=0;i<4;i++){
      const width=.082-i*.009;
      for(const s of [-1,1])p(.029+i*.018+s*.023,-.123-i*.052,-.459+i*.009,width,.114-i*.009,.093-i*.01,s>0?0x9c5736:0x84432c,s*.55);
    }
    p(.094,-.303,-.429,.076,.029,.065,brass,.17);
    p(.096,-.341,-.42,.05,.066,.05,0xa45a37,.23);
    // Ear receiver and a short microphone along one cheek.
    p(.222,-.012,-.018,.051,.092,.096,slate);
    p(.243,-.018,-.013,.023,.052,.056,brass);
    p(.21,-.076,.045,.021,.025,.137,slate,0,.32);
    p(.201,-.096,.123,.03,.024,.041,cuff);
  },fabric);
  head.position.y=1.54;pilot.add(head);

  const arms=[-1,1].map(side=>{
    const upper=baked((p,plate,append)=>{
      append(tailored([[-.257,.076,.086,0,shadow],[-.20,.092,.098,0,cloth],[-.084,.107,.113,0,cloth],[.012,.088,.103,0,cloth]]),0xffffff);
      p(side*.014,-.04,-.006,.224,.104,.237,slate,side*.13);
      p(side*.018,-.007,-.005,.195,.051,.207,0x819596,side*.13);
      for(let i=0;i<2;i++)p(side*.103,-.111-i*.033,0,.012,.015,.092,lining,side*.10);
    },fabric);
    upper.position.set(side*.27,1.225,0);pilot.add(upper);
    const fore=baked((p,plate,append)=>{
      append(tailored([[-.203,.056,.067,0,cuff],[-.158,.068,.076,0,hide],[-.068,.081,.087,0,side<0?iron:cloth],[.013,.076,.078,0,shadow]]),0xffffff);
      p(0,-.226,.009,.132,.107,.137,hide);
      for(let i=0;i<4;i++)p(-.047+i*.031,-.27,.024,.028,.057,.082,0x987256);
      p(-side*.064,-.216,.041,.043,.078,.058,hide,side*.38);
      if(side<0){
        p(0,-.106,.078,.149,.19,.086,slate);
        p(0,-.115,.127,.116,.143,.026,0x889d9b);
        p(0,-.116,.15,.097,.032,.097,brass,0,Math.PI/2,drum);
        p(0,-.116,.17,.068,.016,.068,0x80e4d4,0,Math.PI/2,drum);
      }else{
        p(0,-.12,.073,.112,.096,.042,cuff);
        p(0,-.12,.10,.065,.06,.021,0x77b69a);
      }
    },fabric);
    fore.position.set(0,-.25,0);upper.add(fore);
    return {upper,fore};
  });
  const legs=[-1,1].map(side=>{
    const leg=baked((p,plate,append)=>{
      append(tailored([[-.327,.085,.102,0,slate],[-.27,.096,.111,.014,slate],[-.076,.119,.122,0,slate],[.008,.114,.123,0,slate]]),0xffffff);
      p(side*.089,-.133,-.004,.055,.132,.147,0x566462);
      p(0,-.295,.094,.141,.108,.065,0x788683,0,-.16);
    },fabric);
    leg.position.set(side*.14,.735,side*.047);pilot.add(leg);
    const boot=baked((p,plate,append)=>{
      append(tailored([[-.331,.097,.14,.042,hide],[-.265,.107,.123,.012,hide],[-.157,.101,.105,0,hide],[-.015,.081,.092,0,slate]]),0xffffff);
      p(0,-.324,.057,.216,.106,.325,hide);
      p(0,-.373,.059,.22,.041,.334,cuff);
      p(0,-.301,.164,.208,.066,.107,0x947354);
      for(let i=0;i<2;i++)p(0,-.204+i*.051,.082,.18,.025,.036,0xb39772);
    },fabric);
    boot.name='marya-boot';boot.position.y=-.335;leg.add(boot);
    return {leg,boot};
  });

  const shieldArm=arms[0],castHand=new T.Object3D();
  arms[1].fore.add(castHand);castHand.position.set(0,-.288,.05);
  const shieldMount=new T.Group();shieldMount.name='marya-shield-projector';
  shieldArm.fore.add(shieldMount);shieldMount.position.set(0,-.115,.168);
  // The projection stays upright as its physical emitter moves with the wrist.
  const upright=new T.Quaternion();
  function pose(age,victory,since,reduced,stride=0){
    // Balance through the lift's acceleration, then soften the knees as it brakes.
    const balance=reduced?0:Math.sin(Math.PI*T.MathUtils.clamp((age-.95)/2.41,0,1));
    const cushion=reduced?0:Math.sin(Math.PI*T.MathUtils.clamp((age-2.94)/.63,0,1));
    const brace=victory?0:Math.min(1,Math.max(0,age-2.85)*2);
    // Draw back, flick the wrist through release, then settle behind the shield.
    const windup=!victory && since<0 && since>-.30 ? Math.sin(Math.PI*(since+.30)/.30) : 0;
    const cast=victory?0:since<0?Math.max(0,1+since/.10):Math.max(0,1-since/.44)**2;
    const breath=reduced?0:Math.sin(age*2.1)*.016;
    head.rotation.set(-.06*brace+.10*balance,.12*brace+.04*cast,breath*.65);
    arms.forEach(({upper,fore},i)=>{
      const s=i?1:-1;
      upper.rotation.set(-.09-(i?.13:.49)*brace-(i?.88:0)*cast+(i?.46:0)*windup-.12*balance+s*.12*stride,0,s*(.10+.25*balance));
      fore.rotation.set(-.20-(i?.36:.99)*brace-(i?.22:0)*cast-(i?.54:0)*windup,0,0);
    });
    legs.forEach(({leg,boot},i)=>{
      const s=i?1:-1;
      leg.rotation.set(s*(.045+.18*brace+.46*stride)-.18*cushion,0,s*(.042+.052*brace));
      boot.rotation.x=.13*brace+.26*cushion+.26*Math.max(0,-s*stride);
    });
    shieldMount.quaternion.copy(shieldArm.upper.quaternion).multiply(shieldArm.fore.quaternion).invert();
    if(!reduced)shieldMount.quaternion.multiply(upright.setFromAxisAngle(leanAxis,breath));
  }
  const leanAxis=new T.Vector3(0,0,1);
  return {pilot,shieldMount,castHand,pose};
}
