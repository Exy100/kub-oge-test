import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js?v=2';

const {smoothstep}=T.MathUtils;
const red=0xc3422d,lip=0xff7841,wine=0x822832,ink=0x142030,gun=0x374354;
const alloy=0x96a8aa,ivory=0xffefd2,brass=0xe99945;
const tau=Math.PI*2;

// Local coordinates keep the mill marks fixed on each articulated plate.
function brushed(){
  const c=document.createElement('canvas');c.width=c.height=512;
  const g=c.getContext('2d'),pixels=g.createImageData(512,512);
  let seed=421;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  for(let y=0;y<512;y++){
    const stripe=210+rand()*19+7*Math.sin(y*.037);
    for(let x=0;x<512;x++){
      const v=stripe+rand()*26+6*Math.sin(.02*x+.032*y);
      pixels.data.set([v,v,v,255],(y*512+x)*4);
    }
  }
  g.putImageData(pixels,0,0);
  for(let i=0;i<700;i++){
    g.fillStyle=i%4?'#ffffff85':'#43343855';
    g.fillRect(rand()*512,rand()*512,rand()*28,.9);
  }
  const tex=new T.CanvasTexture(c);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

function screen(parent){
  const c=document.createElement('canvas');c.width=512;c.height=160;
  const g=c.getContext('2d'),grad=g.createLinearGradient(0,0,0,160);
  grad.addColorStop(0,'#45617c');grad.addColorStop(.24,'#142836');
  grad.addColorStop(.7,'#06111e');grad.addColorStop(1,'#193749');
  g.fillStyle=grad;g.fillRect(0,0,512,160);
  for(const side of [-1,1]){
    g.save();g.translate(256,0);g.scale(side,1);
    g.shadowColor='#22fff0';g.shadowBlur=31;g.fillStyle='#5bfff3';
    g.beginPath();g.moveTo(30,84);g.lineTo(195,42);g.lineTo(161,107);
    g.lineTo(69,112);g.closePath();g.fill();g.fill();
    g.fillStyle='#ecffff';g.fillRect(112,71,24,33);g.restore();
  }
  g.fillStyle='#020e2433';
  for(let y=0;y<160;y+=5)g.fillRect(0,y,512,1);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const visor=new T.Mesh(new T.PlaneGeometry(.796,.247),new T.MeshBasicMaterial({map,toneMapped:false}));
  visor.position.set(0,0,.422);visor.name='anti-av-visor';parent.add(visor);
  return visor;
}

// Extrude a convex front panel. The perimeter runs counterclockwise in XY.
function plate({face,band},outline,z,d,color,edge=color,b=.91){
  const rim=(scale,depth)=>outline.map(([x,y])=>[x*scale,y*scale,depth]);
  const a=rim(b,z-d),m=rim(1,z-d*.72),n=rim(1,z-d*.23),f=rim(b,z);
  face(a.slice().reverse(),ink);
  band(m,a,color);band(n,m,color);band(f,n,edge);face(f,color);
}
function disc(kit,r,z,d,color,edge=color,n=16){
  plate(kit,Array.from({length:n},(_,i)=>{
    const a=(i+.5)*tau/n;return [r*Math.cos(a),r*Math.sin(a)];
  }),z,d,color,edge);
}
function group(parent,name,x,y,z){
  const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;
}

export function buildAntiAV(body,reflections){
  const map=brushed();
  const metal=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.008,vertexColors:true,
    envMap:reflections,envMapIntensity:.87,metalness:.46,roughness:.35});
  const finish=(parent,name,paint)=>paintedPart(parent,'anti-av-'+name,metal,paint,
    pts=>pts.map(([x,y,z])=>[.67*x+.37*z,.71*y+.13*z]));
  const glow=new T.MeshBasicMaterial({color:0xff8435,toneMapped:false});
  const sides=[-1,1];
  finish(body,'boots',({block})=>{
    for(const s of sides){
      block(s*.357,.127,.027,.462,.176,.728,ink,.048);
      block(s*.357,.254,.048,.433,.194,.631,red,.056);
      block(s*.357,.277,.292,.421,.127,.208,gun,.03);
      block(s*.357,.42,0,.284,.328,.332,gun,.044);
      block(s*.357,.434,.187,.286,.215,.137,brass,.038);
      for(let k=-1;k<=1;k++)block(s*.357+k*.098,.134,.396,.044,.068,.014,alloy,.004);
    }
  });
  const torso=group(body,'anti-av-frame',0,0,0);
  finish(torso,'pack',({block})=>{
    block(0,.698,0,.902,.39,.639,ink,.08);
    block(0,.99,0,1.035,.606,.724,wine,.092);
    block(0,1.23,0,.79,.281,.64,gun,.071);
    block(0,.962,-.394,.696,.665,.25,gun,.05);
    block(0,.971,-.515,.521,.47,.078,ink,.021);
    for(let i=-2;i<=2;i++)block(0,.974+i*.087,-.558,.409,.032,.043,alloy,.01);
    for(const s of sides){
      block(s*.405,.98,-.39,.14,.593,.196,red,.031);
      block(s*.407,.999,-.494,.065,.36,.018,brass,.004);
      block(s*.57,1.113,0,.282,.393,.404,ink,.073);
      block(s*.702,1.158,.022,.403,.409,.624,red,.08);
      block(s*.716,1.165,.034,.092,.424,.65,ivory,.02);
      block(s*.89,1.163,.03,.085,.281,.36,gun,.019);
      for(const y of [1.10,1.18,1.26])block(s*.937,y,.03,.024,.032,.25,brass,.006);
      block(s*.673,.918,.188,.244,.331,.289,gun,.044);
    }
  });
  const head=group(torso,'anti-av-head',0,1.57,0);
  finish(head,'helmet',kit=>{
    const {block}=kit;
    plate(kit,[[-.53,-.134],[-.41,-.28],[.41,-.28],[.53,-.134],[.53,.145],[.348,.301],[-.348,.301],[-.53,.145]],.332,.72,red,lip);
    block(0,.283,-.009,.245,.067,.579,wine,.014);
    block(0,.319,.076,.131,.012,.261,brass,.002);
    block(0,0,.342,.93,.368,.118,wine,.035);
    block(0,-.012,.372,.872,.323,.096,ink,.027);
    block(0,-.223,.333,.408,.099,.066,gun,.018);
    for(const s of sides){
      block(s*.531,-.014,-.019,.121,.335,.318,gun,.035);
      block(s*.592,-.014,-.012,.042,.226,.235,brass,.012);
      block(s*.623,-.014,-.012,.028,.137,.132,ink,.007);
      block(s*.213,.169,.39,.454,.059,.095,lip,.012,s*.078);
      block(s*.325,.008,-.389,.201,.28,.04,wine,.011);
    }
    for(const x of [-.12,0,.12])block(x,-.222,.37,.044,.052,.018,ink,.004);
  });
  const visor=screen(head);
  const badge=document.createElement('canvas');badge.width=384;badge.height=112;
  const g=badge.getContext('2d');g.fillStyle='#391d28';g.fillRect(0,0,384,112);
  g.fillStyle='#ffe8ba';g.font='900 83px monospace';g.textAlign='center';g.fillText('ANTI-AV',192,85,349);
  const label=new T.CanvasTexture(badge);label.colorSpace=T.SRGBColorSpace;label.anisotropy=4;
  const stamp=new T.Mesh(new T.PlaneGeometry(.55,.16),new T.MeshBasicMaterial({map:label}));
  stamp.position.set(0,.012,-.418);stamp.rotation.y=Math.PI;head.add(stamp);

  const shield=group(torso,'anti-av-shield',0,.835,.548);
  const arms=[],pistons=[];
  for(const s of sides){
    const arm=group(shield,'anti-av-wing',s*.496,0,0);arms.push(arm);
    finish(arm,'buckler',kit=>{
      const {block}=kit;
      const outline=[[-.253,-.38],[.123,-.38],[.274,-.204],[.274,.29],[.176,.397],[-.253,.397]];
      if(s<0){outline.reverse();for(const p of outline)p[0]*=-1}
      plate(kit,outline,.061,.196,gun,alloy);
      plate(kit,outline.map(([x,y])=>[x*.916,y*.919]),.09,.065,red,lip);
      block(0,0,.1,.298,.594,.044,wine,.01);
      for(let i=-1;i<=1;i++)block(s*.019,i*.149,.131,.245,.074,.026,ivory,.005,s*.37);
      for(const y of [-.31,.31])block(-s*.117,y,.108,.048,.048,.056,alloy,.006);
      block(s*.177,0,.107,.056,.449,.054,ink,.009);
      block(s*.07,-.02,-.16,.241,.323,.163,gun,.025);
    });
    paintedPart(arm,'anti-av-rail',glow,({block})=>block(s*.177,0,.136,.029,.38,.012,0xffffff,.003));
    const rod=finish(torso,'ram',({block})=>{
      block(0,0,.5,.142,.154,1,alloy,.019);
      block(0,0,.192,.216,.223,.373,ink,.033);
      block(0,0,.352,.232,.232,.072,brass,.012);
    });
    rod.position.set(s*.66,.843,.184);pistons.push(rod);
  }
  finish(shield,'emitter',kit=>{
    const {block}=kit;
    block(0,0,-.081,1.178,.457,.173,ink,.038);
    disc(kit,.47,.132,.283,ink,gun,10);
    disc(kit,.417,.158,.09,alloy,ivory);
    disc(kit,.383,.183,.09,wine,red);
    disc(kit,.342,.207,.078,ink,gun);
    for(let i=0;i<8;i++){
      const a=i*tau/8;
      block(.364*Math.sin(a),.364*Math.cos(a),.205,.051,.045,.03,brass,.009,-a);
    }
  });
  const rotor=group(shield,'anti-av-iris',0,0,.208);
  paintedPart(rotor,'anti-av-coil',glow,({face})=>{
    for(let i=0;i<48;i++){
      if(i%8===7)continue;
      const p=(r,j)=>[r*Math.cos(j*tau/48),r*Math.sin(j*tau/48),.006];
      face([p(.237,i),p(.306,i),p(.306,i+1),p(.237,i+1)],0xffffff);
    }
  });
  const lens=group(shield,'anti-av-core',0,0,.222);
  finish(lens,'diaphragm',kit=>{
    disc(kit,.237,.031,.052,gun,alloy,12);
    disc(kit,.202,.052,.041,ink,ink,12);
  });
  paintedPart(lens,'anti-av-cross',glow,({block})=>{
    for(const s of sides)block(0,0,.06,.083,.334,.024,0xffffff,.006,s*Math.PI/4);
  });
  // A soft halo follows the moving diaphragm, independently of the fixed outer coil.
  const light=document.createElement('canvas');light.width=light.height=192;
  const l=light.getContext('2d');
  const halo=l.createRadialGradient(96,96,0,96,96,96);
  halo.addColorStop(0,'#ffb73788');halo.addColorStop(.49,'#ff7a1b51');
  halo.addColorStop(.62,'#ff441899');halo.addColorStop(1,'#ff440000');
  l.fillStyle=halo;l.fillRect(0,0,192,192);
  l.translate(96,96);l.rotate(Math.PI/4);
  l.shadowBlur=12;l.shadowColor='#ffaa44';l.fillStyle='#fffcc9';
  for(let i=0;i<2;i++){l.fillRect(-4,-31,8,62);l.rotate(Math.PI/2)}
  const lightMap=new T.CanvasTexture(light);lightMap.colorSpace=T.SRGBColorSpace;
  const flare=new T.Mesh(new T.PlaneGeometry(.876,.876),new T.MeshBasicMaterial({
    map:lightMap,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending
  }));
  flare.position.z=.074;flare.name='anti-av-halo';lens.add(flare);
  const hot=new T.Color(0xffefa2);
  return (clock,charge,after,stroke,reduced,held)=>{
    const motion=reduced?0:1;
    const fire=1-smoothstep(after,.035,.36);
    const brace=charge*(1-fire);
    const breath=motion*(held?0:.014*Math.sin(clock*3.9));
    const power=Math.max(charge,fire,Math.max(0,stroke)*3);
    const extend=motion*(.265*fire+stroke-.053*brace);
    torso.position.y=breath-motion*(brace*.076+fire*.051);
    torso.position.z=motion*(-.046*brace-.075*fire);
    head.rotation.x=motion*(brace*.134-fire*.124);
    visor.scale.y=1-.43*brace-.19*fire;
    shield.position.z=.548+extend;
    shield.position.y=.835+.094*brace+.041*fire;
    rotor.rotation.z=motion*(charge*1.89+fire*.64);
    lens.position.z=.222+motion*(.115*fire-.02*brace);
    glow.color.setHex(held?0x694646:0xff6731).lerp(hot,power);
    flare.material.opacity=held?0:.23+.63*power+.14*motion*fire;
    for(let i=0;i<2;i++){
      const s=i*2-1,wing=arms[i];
      wing.position.x=s*(.496+.119*charge+.145*fire);
      wing.rotation.y=s*(.408-.34*charge-.43*fire);
      const rod=pistons[i],target=wing.position;
      const x=target.x+s*.07-rod.position.x,y=shield.position.y-rod.position.y,z=shield.position.z-rod.position.z-.094;
      rod.scale.z=Math.hypot(x,y,z);
      rod.rotation.x=-Math.atan2(y,z);
      rod.rotation.y=Math.atan2(x,Math.hypot(y,z));
    }
  };
}
