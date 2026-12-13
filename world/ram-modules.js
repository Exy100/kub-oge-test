import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js';
import {addScrewHeads} from './processor-cooler.js?v=3';

const slots=[-2,0,2],chips=[-4.42,-3.34,-2.26,-1.18,1.18,2.26,3.34,4.42];
const ink=0x182630,graphite=0x354552,steel=0x83979a,silver=0xd3ded6,gold=0xe8b468,ivory=0xf0e7cd;

// Printed details are in model coordinates. Fine traces and contact pads cost
// no extra geometry and use the same artwork across all three banks.
function artwork(w,h,draw){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  function trace(color,width,...points){
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    ctx.stroke();
  }
  function pad(x,y,r){
    ctx.fillStyle='#e5b675';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#243838';ctx.beginPath();ctx.arc(x,y,r*.54,0,Math.PI*2);ctx.fill();
  }
  draw(ctx,trace,pad);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  return map;
}

function socketPrint(ctx,trace,pad){
  ctx.translate(768,480);ctx.scale(128,128);
  ctx.fillStyle='#224746';ctx.fillRect(-6,-3.75,12,7.5);
  ctx.textBaseline='middle';ctx.textAlign='center';
  for(const [i,z] of slots.entries()){
    const shade=ctx.createLinearGradient(0,z-.75,0,z+.75);
    shade.addColorStop(0,'#244b49');shade.addColorStop(.5,'#0d232a');shade.addColorStop(1,'#244b49');
    ctx.fillStyle=shade;ctx.fillRect(-5.67,z-.75,11.34,1.5);
    ctx.strokeStyle='#9fbb9c';ctx.lineWidth=.018;ctx.strokeRect(-5.64,z-.46,11.28,.92);
    for(const side of [-1,1]){
      ctx.fillStyle='#ecd7a0';ctx.font='bold .23px monospace';ctx.fillText('0'+(i+1),side*5.27,z+.67);
      for(let j=0;j<10;j++){
        const x=side*(.44+j*.46);
        for(let k=0;k<3;k++){
          const u=x+side*k*.077,end=z+.91-k*.09;
          trace(k===2?'#c19b61':'#548479',.022,[u,z+.35],[u,end-.13],[u+side*.13,end]);
          pad(u+side*.13,end,.036);
        }
        trace('#4b7369',.026,[x,z-.31],[x,z-.63],[x-side*.18,z-.81]);
        pad(x-side*.18,z-.81,.042);
      }
    }
  }
  for(const s of [-1,1]){
    for(let j=0;j<5;j++){
      const a=1.06+j*.14;
      trace(j===0?'#d2b276':'#689586',.027,[s*a,-2.6],[s*a,-3.08+j*.08],[s*(a+.32),-3.4+j*.08],[s*4.96,-3.4+j*.08]);
      pad(s*4.96,-3.4+j*.08,.043);
    }
    for(let j=0;j<19;j++){
      const x=s*(1.57+j*.185);
      trace('#bbac78',.041,[x,3.29],[x+s*.096,3.12]);
    }
  }
  ctx.fillStyle='#d2dbc0';ctx.font='bold .32px monospace';ctx.fillText('DIMM',0,-3.18);
  ctx.font='bold .35px sans-serif';ctx.fillText('ОЗУ',0,3.22);
}

function modulePrint(ctx,trace,pad){
  // PCB, chip markings and controller badge share one atlas.
  ctx.save();ctx.translate(1024,576);ctx.scale(192,-192);
  ctx.fillStyle='#216349';ctx.fillRect(-5.34,.7,10.68,2.3);
  for(const x of chips){
    const sign=Math.sign(x);
    for(let i=0;i<9;i++){
      const u=x+(i-4)*.11,v=u+sign*.095;
      trace(i%3?'#4b9470':'#97ac69',.014,[u,1.02],[u,1.15],[v,1.245],[v,2.44],[u,2.535],[u,2.69]);
      pad(u,2.57,.024);
      pad(v,1.31,.022);
    }
    ctx.lineWidth=.009;ctx.strokeStyle='#93bf92';ctx.strokeRect(x-.496,1.36,.992,1.098);
    for(let i=0;i<4;i++){
      const u=x-.28+.19*i;
      for(let j=0;j<7;j++)pad(u,1.52+j*.127,.024);
    }
  }
  const contact=ctx.createLinearGradient(0,.9,0,1.19);
  contact.addColorStop(0,'#997036');contact.addColorStop(.55,'#f0c36c');contact.addColorStop(1,'#ffe6a2');
  ctx.fillStyle=contact;
  for(let j=-55;j<=55;j++)if(j!==4 && j!==5)ctx.fillRect(j*.09-.032,.917,.066,.25);
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const y=1.45+i*.15;
      trace('#9ab878',.014,[s*.2,y],[s*.53,y],[s*.73,y+.2]);
      pad(s*.56,y,.028);
    }
    for(let j=0;j<9;j++)pad(s*5,1.39+j*.145,.034);
  }
  ctx.restore();
  const plastic=ctx.createLinearGradient(0,448,200,700);
  plastic.addColorStop(0,'#384153');plastic.addColorStop(1,'#19232e');
  ctx.fillStyle=plastic;ctx.fillRect(0,440,256,280);
  ctx.fillStyle='#a8babe';ctx.font='bold 30px monospace';ctx.fillText('DRAM',31,541);
  ctx.fillStyle='#84949e';ctx.font='21px monospace';ctx.fillText('K8  •  05',31,573);
  ctx.fillStyle='#667584';ctx.fillRect(31,595,98,4);
  ctx.beginPath();ctx.arc(32,665,8,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#eadbb7';ctx.fillRect(304,440,512,208);
  ctx.fillStyle='#213538';ctx.textAlign='center';ctx.font='bold 120px monospace';ctx.fillText('DDR5',560,584);
}

// Each batch uses one local model, instanced at the three slot positions.
function repeat(parent,mesh){
  const rows=new T.InstancedMesh(mesh.geometry,mesh.material,slots.length);
  rows.name=mesh.name;rows.castShadow=mesh.castShadow;rows.receiveShadow=mesh.receiveShadow;
  const matrix=new T.Matrix4();
  slots.forEach((z,i)=>rows.setMatrixAt(i,matrix.makeTranslation(0,0,z)));
  mesh.removeFromParent();parent.add(rows);
  return rows;
}

function base(parent,finish){
  paintedPart(parent,'ram-plinth',finish,({block})=>{
    block(0,.18,0,11.77,.36,7.28,ink,.079);
    block(0,.316,0,11.96,.075,7.45,gold,.016);
    block(0,.474,0,12,.308,7.5,graphite,.07);
    for(const s of [-1,1]){
      block(s*5.83,.60,0,.16,.08,6.58,steel,.016);
      block(0,.60,s*3.60,11.06,.08,.092,steel,.016);
      for(const side of [-1,1]){
        block(side*5.56,.582,s*3.28,.56,.14,.57,silver,.029);
        for(let j=0;j<5;j++)block(side*(4.44+j*.184),.48,s*3.751,.105,.13,.018,ink,.004);
      }
    }
  });
  const deck=new T.Mesh(new T.PlaneGeometry(11.55,7.04),new T.MeshStandardMaterial({
    map:artwork(1536,960,socketPrint),roughness:.52,metalness:.19
  }));
  deck.name='ram-socket-board';deck.rotation.x=-Math.PI/2;deck.position.y=.64;
  deck.receiveShadow=true;parent.add(deck);
  const screws=[];
  for(const x of [-5.56,5.56])for(const z of [-3.28,3.28])screws.push([x,.686,z,-Math.PI/2,0,x+z,1.24]);
  addScrewHeads(parent,screws).name='ram-mounts';
}

export function buildMemoryBanks(island,collider,x,z,reflections){
  const parent=new T.Group();parent.name='ram-station';parent.position.set(x,0,z);island.add(parent);
  const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.43,metalness:.29,
    envMap:reflections,envMapIntensity:.8});
  base(parent,finish);
  repeat(parent,paintedPart(parent,'ram-hardware',finish,({block})=>{
    block(0,.775,0,10.68,.29,.69,ink,.046);
    block(0,.914,0,10.35,.09,.36,0x0b171e,.016);
    block(0,1.89,0,10.32,1.97,.218,0x28523b,.035);
    block(.4,1.035,0,.12,.19,.29,ink,.018);
    for(const side of [-1,1]){
      block(0,.847,side*.315,10.48,.167,.12,steel,.025);
      block(0,.827,side*.374,10.26,.069,.019,graphite,.004);
      // Ivory latch, hinge pin and ridged thumb tab.
      block(side*5.33,1.02,0,.449,.744,.74,graphite,.065);
      block(side*5.301,1.415,0,.37,.934,.595,ivory,.065,-side*.088);
      block(side*5.181,1.87,0,.469,.204,.53,silver,.04);
      block(side*5.416,1.815,0,.27,.207,.66,ivory,.04);
      block(side*5.33,1.065,0,.236,.24,.802,steel,.05);
      block(side*5.33,1.065,0,.119,.121,.83,gold,.026);
      for(let j=-1;j<=1;j++)block(side*5.43,1.92,j*.135,.16,.028,.06,steel,.006);
    }
    for(const u of chips){
      block(u,1.91,.155,.97,1.075,.115,ink,.024);
      block(u,1.91,.249,.931,1.041,.159,0x35404b,.034);
    }
    block(0,2.256,.181,1.02,.456,.143,graphite,.028);
    block(0,1.655,.171,.413,.423,.121,ink,.025);
    block(0,1.655,.232,.297,.306,.031,steel,.006);
    for(const side of [-1,1])for(let j=0;j<4;j++){
      block(side*.413,1.453+j*.133,.146,.156,.074,.078,0xcdb479,.015);
    }
    // Raised rim and two end caps leave the chip packages exposed.
    block(0,2.72,0,10.38,.241,.358,ink,.051);
    block(0,2.814,0,10.34,.119,.388,steel,.025);
    for(const side of [-1,1]){
      block(side*4.69,2.853,0,1.03,.294,.418,graphite,.06);
      block(side*4.151,2.89,0,.11,.21,.394,gold,.02);
      for(let j=0;j<3;j++)block(side*(4.5+j*.167),2.86,0,.076,.203,.438,silver,.015,-side*.39);
    }
  }));
  const print=new T.MeshStandardMaterial({map:artwork(2048,768,modulePrint),roughness:.56,metalness:.14});
  repeat(parent,paintedPart(parent,'ram-laminate',print,({face})=>{
    function label(cx,cy,depth,w,h){
      face([[cx-w/2,cy-h/2,depth],[cx+w/2,cy-h/2,depth],[cx+w/2,cy+h/2,depth],[cx-w/2,cy+h/2,depth]],0xffffff);
    }
    for(const side of [-1,1])label(0,1.765,side*.116,side*10.24,1.73);
    for(const u of chips)label(u,1.91,.335,.86,.97);
    label(0,2.256,.259,.952,.388);
  },points=>{
    const depth=points[0][2];
    if(depth>.2){
      const left=depth>.3?4:308,right=depth>.3?252:812,bottom=depth>.3?714:644;
      return [[left,bottom],[right,bottom],[right,444],[left,444]].map(([u,v])=>[u/2048,1-v/768]);
    }
    return points.map(([u,v])=>[.5+u*192/2048,1-(3-v)*192/768]);
  }));
  for(const dz of slots){
    collider(0,1.98,dz,10.4,2.04,.42);
    collider(0,.8,dz,10.62,.32,.76);
    for(const side of [-1,1])collider(side*5.27,1.31,dz,.59,1.34,.82);
    // The gaps between chips are narrower than the player.
    collider(0,1.91,dz+.265,9.81,1.075,.14);
  }
  return memoryLights(parent);
}

// The diffuser is visible above the next row even when the face is occluded.
// A disabled bank loses its travelling highlight and shows amber end markers.
function memoryLights(parent){
  const uniforms={online:{value:3},clock:{value:0}};
  const diffuser=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec3 local;
      varying float bank;
      void main(){
        local=position;
        bank=float(gl_InstanceID);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 local;
      varying float bank;
      uniform float online,clock;
      void main(){
        float x=local.x;
        float t=fract(.5+x*.073-clock*.21+bank*.19);
        float hot=exp(-95.*(t-.5)*(t-.5));
        float top=smoothstep(2.85,3.,local.y);
        vec3 lit=mix(vec3(.03,.58,.42),vec3(.27,.94,.87),top);
        lit+=vec3(.52,.31,.45)*hot;
        float edge=smoothstep(3.39,3.42,abs(x));
        vec3 off=mix(vec3(.047,.062,.078),vec3(1.,.16,.038),edge);
        gl_FragColor=vec4(bank+.5<online?lit:off,1.);
        #include <colorspace_fragment>
      }`
  });
  const guide=paintedPart(parent,'ram-light-guide',diffuser,({block})=>{
    block(0,2.918,0,8.28,.164,.311,0xffffff,.036);
  });
  guide.castShadow=guide.receiveShadow=false;
  repeat(parent,guide);
  return (online,time,reduced)=>{
    uniforms.online.value=online;
    uniforms.clock.value=reduced?0:time;
  };
}
