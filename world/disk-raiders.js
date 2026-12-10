import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js';

const iron=0x34434a,rubber=0x242c32,nickel=0xb3bcba,copper=0xb98149,ivory=0xf0e6c6;
const styles={
  virus: {armor:0x69ae54,edge:0xb2d788,visor:0},
  wiper: {armor:0xb9c7c7,edge:0xe6e9da,visor:1},
  cipher:{armor:0x80569f,edge:0xb38fc7,visor:2},
  rootkit:{armor:0x393644,edge:0x787086,visor:3},
  logger:{armor:0xd68f47,edge:0xf0c979,visor:4}
};

// The five rigs share brushed enamel, screen printing and the same texture uploads.
export function diskRaiderWorkshop(){
  const load=file=>new T.TextureLoader().load(new URL('../assets/hdd/'+file,import.meta.url).href);
  const enamel=load('raider-enamel.webp'),labels=load('raider-markings.webp');
  enamel.wrapS=enamel.wrapT=T.RepeatWrapping;
  for(const map of [enamel,labels]){map.colorSpace=T.SRGBColorSpace;map.anisotropy=4}
  const metal=new T.MeshStandardMaterial({vertexColors:true,map:enamel,bumpMap:enamel,bumpScale:.012,roughness:.46,metalness:.28});
  const amber=new T.MeshStandardMaterial({color:0xe9a853,roughness:.16,metalness:.12,transparent:true,opacity:.22,depthWrite:false});
  const print=new T.MeshStandardMaterial({map:labels,roughness:.46,metalness:.13,emissiveMap:labels,emissive:0x606060,emissiveIntensity:.35});
  function part(parent,name,paint){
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
  return function build(body,id){
    const {armor,edge,visor}=styles[id],crab=id==='cipher',hood=id==='rootkit',key=id==='logger';
    const arms=[],legs=[],pincers=[];
    const torso=pivot(body,'raider-chassis',0,crab?.56:.69,0);
    part(torso,'raider-armor',kit=>{
      const {block}=kit;
      if(crab){
        plate(kit,[[-.89,.04],[-.62,-.17],[.62,-.17],[.89,.04],[.76,.39],[.4,.58],[-.4,.58],[-.76,.39]],-.68,.39,armor,edge);
        for(let j=-1;j<=1;j++)block(j*.46,.38,.01,.51,.34,1.12,j===0?edge:armor,.12,-j*.25);
        block(0,.58,.30,.46,.36,.18,0x533e5e,.06);
        for(const s of [-1,1])for(let j=0;j<4;j++){
          block(s*(.80+.018*(j%2)),.09,-.48+j*.23,.12,.11,.20,iron,.024,j%2?.27:-.27);
          block(s*.85,.13,-.48+j*.23,.07,.045,.13,nickel,.018);
        }
      }else{
        block(0,.06,0,key?.68:.82,.64,.64,iron,.09);
        block(0,-.23,0,.64,.13,.56,rubber,.035);
        for(let j=0;j<3;j++)block(-.17+j*.17,-.21,.31,.09,.06,.04,nickel,.014);
        for(const s of [-1,1]){
          block(s*.33,.12,0,.22,.51,.74,armor,.065,s*.10);
          for(let j=0;j<3;j++)block(s*.34,.04+j*.10,.379,.13,.033,.025,edge,.01);
        }
        if(key){
          // An open amber switch housing reveals the coils between its guide rails.
          block(0,.11,.335,.46,.51,.06,rubber,.04);
          let last;
          for(let j=0;j<=64;j++){
            const theta=j*Math.PI/8,ring=[];
            for(let k=0;k<6;k++){
              const phi=k*Math.PI/3,r=.145+.021*Math.cos(phi);
              ring.push([r*Math.cos(theta),-.095+j*.0058+.021*Math.sin(phi),.37+.52*r*Math.sin(theta)]);
            }
            if(last)kit.band(ring,last,nickel);
            last=ring;
          }
          for(const s of [-1,1])block(s*.206,.10,.38,.052,.49,.12,edge,.018);
          block(.24,.27,.40,.09,.085,.06,0xff5137,.018);
        }else if(id==='virus'){
          block(0,.12,.34,.46,.39,.065,0x355741,.04);
          block(0,.07,.387,.044,.20,.025,edge,.01);
          for(const s of [-1,1])block(s*.062,.17,.386,.04,.16,.025,edge,.01,-s*.69);
        }else if(hood){
          for(let j=-1;j<=1;j++)block(j*.23,.12,-.38,.29,.81,.18,armor,.065,j*.17);
        }else{
          block(0,.11,.34,.52,.40,.08,0x75888c,.04);
          for(let j=0;j<4;j++)block(-.15+j*.10,.11,.391,.043,.21,.023,rubber,.01,-.18);
        }
      }
    });
    if(key){
      const window=new T.Mesh(new T.PlaneGeometry(.38,.46),amber);
      window.position.set(0,.105,.462);torso.add(window);
    }
    const head=pivot(torso,'raider-head',0,crab?.16:.60,crab?.34:.04);
    part(head,'raider-mask',kit=>{
      const {block}=kit;
      if(hood){
        plate(kit,[[-.65,-.28],[-.39,-.37],[.39,-.37],[.65,-.28],[.52,.25],[.20,.45],[-.16,.45],[-.54,.24]],-.43,.32,armor,edge);
        for(const s of [-1,1]){
          plate(kit,[[s*.31,-.22],[s*.45,-.60],[s*.76,-.53],[s*.67,-.21],[s*.47,-.07]],-.28,.16,iron,edge);
          for(let j=0;j<3;j++)block(s*(.65-j*.02),-.38-j*.07,.14,.085,.036,.13,nickel,.012);
        }
        for(const s of [-1,1])block(s*.49,-.03,.35,.17,.52,.20,iron,.045,-s*.32);
        for(let j=0;j<5;j++)block(-.3+j*.15,.30,-.40,.058,.15,.17,nickel,.018);
      }else{
        const w=crab?.96:key?1.09:id==='wiper'?1.04:.91;
        block(0,0,0,w,crab?.37:.58,crab?.54:.72,key?ivory:armor,.12);
        block(0,.17,-.02,w*.84,.14,.55,key?0xfff4d7:edge,.055);
        if(id==='virus')for(const s of [-1,1]){
          block(s*.24,.43,-.10,.075,.38,.085,iron,.017,-s*.22);
          block(s*.33,.53,-.10,.065,.18,.075,iron,.015,-s*.85);
          for(const dx of [.25,.39])block(s*dx,.62,-.10,.105,.105,.10,0xb2ee78,.019);
        }
        if(key){
          block(0,.295,-.05,.41,.019,.24,0xc4b796,.009);
          block(.11,.309,-.03,.044,.012,.12,iron,.004);
          block(0,.309,.019,.22,.012,.04,iron,.004);
        }
        if(id==='wiper')for(let j=0;j<5;j++)block(-.31+j*.155,.26,-.08,.073,.13,.39,iron,.025);
      }
      block(0,0,crab?.30:.36,crab?.72:.81,.29,.09,rubber,.035);
    });
    badge(head,visor,0,0,crab?.348:.408,crab?.67:.75,.235);
    if(crab)badge(torso,6,0,.61,.397,.41,.30);
    for(const s of [-1,1]){
      const arm=pivot(torso,'raider-grip',s*(crab?.79:.49),crab?.11:.19,crab?.15:.015);
      arms.push(arm);
      part(arm,'raider-tool',kit=>{
        const {block}=kit;
        block(0,0,0,.30,.32,.39,armor,.085);
        if(crab){
          block(s*.12,-.06,.25,.31,.27,.58,iron,.07);
          block(s*.18,-.01,.54,.44,.31,.50,armor,.09);
          block(s*.35,.04,.51,.06,.17,.16,copper,.035);
        }else{
          block(0,-.20,0,.18,.28,.25,rubber,.035);
          block(s*.025,-.35,.05,.29,.28,.36,armor,.055);
          for(let j=0;j<3;j++)block(-.09+j*.09,-.46,.16,.067,.12,.14,nickel,.015);
          if(id==='wiper' && s===1){
            plate(kit,[[-.11,-.58],[.43,-.68],[.46,-.49],[.31,-.14],[.05,-.13]],.18,.31,nickel,ivory);
            block(.18,-.40,.32,.32,.07,.032,copper,.014,-.21);
            for(let j=0;j<4;j++)block(.01+j*.11,-.59-j*.018,.29,.067,.13,.09,iron,.015);
          }
          if(id==='virus' && s===1)block(.05,-.30,.25,.45,.46,.076,edge,.035);
        }
      });
      if(crab)for(const f of [-1,1]){
        const finger=pivot(arm,'cipher-pincer',s*.18+f*.15,.015,.66);
        part(finger,'cipher-pincer-tip',({block})=>{
          block(f*.04,0,.12,.15,.21,.37,armor,.05);
          block(0,0,.32,.094,.13,.14,edge,.032);
        });
        pincers.push({finger,sign:f});
      }
      if(id==='virus' && s===1)badge(arm,5,.05,-.30,.293,.40,.41);
      if(id==='wiper' && s===-1)badge(arm,7,0,.02,.201,.235,.17);
      for(let j=0;j<(crab?3:1);j++){
        const foot=pivot(body,'raider-leg',s*(crab?.60:.25),crab?.47:.42,crab?(j-1)*.38:0);
        legs.push({foot,side:s,row:j});
        part(foot,'raider-boot',({block})=>{
          block(s*.08,-.085,0,crab?.38:.24,.21,.23,iron,.05,s*.38);
          block(s*(crab?.26:.11),-.215,0,.20,.26,.24,armor,.05,-s*.34);
          block(s*(crab?.34:.12),crab?-.39:-.34,.045,crab?.24:.34,.15,crab?.30:.45,rubber,.035);
          block(s*(crab?.34:.12),crab?-.34:-.29,.11,.23,.09,.30,edge,.03);
        });
      }
    }
    const jaw=pivot(head,'disk-chewing-jaw',0,-.16,crab?.30:.34);
    part(jaw,'raider-bite-plate',({block})=>{
      block(0,-.03,.12,.43,.13,.31,iron,.035);
      for(let j=-1;j<=1;j++)block(j*.135,.055,.23,.075,.105,.11,ivory,.02);
    });
    const parcel=part(body,'disk-bite-fragment',kit=>{
      plate(kit,[[-.49,-.26],[-.16,-.48],[.43,-.29],[.50,.17],[.25,.42],[-.04,.30],[-.21,.48],[-.45,.22]],-.31,.29,0x82999f,nickel);
      for(let j=0;j<3;j++)kit.block(-.05+j*.10,-.06,.30,.032,.43,.02,ivory,.008,-.24);
    });
    parcel.visible=false;jaw.visible=false;
    function pose(stride,walking,time,age,reduced){
      const chewing=age!=null,beat=reduced || !chewing?0:(1-Math.cos(age*(crab?10:id==='wiper'?14:12)))*.5;
      const prep=!reduced && !chewing && (crab || id==='virus' || id==='wiper') && time%18<3?T.MathUtils.smoothstep(time%18,2.25,2.96):0;
      const dip=chewing && !reduced?Math.max(0,1-age/.42):prep;
      const step=walking?Math.sin(stride):0;
      torso.position.y=(crab?.56:.69)+.045*Math.abs(step)-.065*dip;
      torso.rotation.set(.20*dip+.035*beat,0,step*(crab?.045:.055));
      head.rotation.x=.17*dip-.095*beat;
      if(key)head.position.y=.60-.065*beat;
      for(const {finger,sign} of pincers)finger.rotation.y=sign*(.16+.38*dip-.27*beat);
      for(let i=0;i<2;i++)arms[i].rotation.x=(i?1:-1)*step*.32-.40*dip-(chewing?.19+.14*beat:0);
      if(id==='wiper')arms[1].rotation.x-=.48*dip+.22*beat;
      if(id==='virus')arms[1].rotation.z=.12+.22*dip;
      for(const {foot,side,row} of legs){
        const swing=walking?Math.sin(stride+(side>0?Math.PI:0)+row*Math.PI):0;
        foot.rotation.x=swing*(crab?.39:.57);
        foot.position.y=(crab?.47:.42)+.08*Math.max(0,swing);
      }
      jaw.rotation.x=.14+.50*beat;
      if(hood){
        const attack=Math.max(0,1-Math.abs(time%10-6)/1.45);
        const open=T.MathUtils.smoothstep(attack,0,.5);
        torso.scale.y=.56+.44*open;head.rotation.x+=.23*(1-open);
        body.position.y=reduced?0:Math.sin(attack*Math.PI)*4;
      }
    }
    return {jaw,parcel,pose};
  };
}
