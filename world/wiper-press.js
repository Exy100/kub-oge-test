import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js?v=2';

const enamel=0xd4d3cf,shadow=0x50585d,graphite=0x31383d,lip=0xe5e3da,brass=0xbb873f;

// Fit the grain to each manufactured face, including the cutting bevels.
function panelUV(points){
  const [a,b,c]=points;
  const normal=new T.Vector3().subVectors(new T.Vector3(...b),new T.Vector3(...a))
    .cross(new T.Vector3(...c).sub(new T.Vector3(...a)));
  const top=Math.abs(normal.y)>Math.max(Math.abs(normal.x),Math.abs(normal.z));
  const side=!top && Math.abs(normal.x)>Math.abs(normal.z);
  const uv=points.map(([x,y,z])=>[side?z:x,top?-z:y]);
  const u=uv.map(p=>p[0]),v=uv.map(p=>p[1]);
  const left=Math.min(...u),bottom=Math.min(...v);
  const width=Math.max(.05,Math.max(...u)-left),height=Math.max(.05,Math.max(...v)-bottom);
  return uv.map(([x,y])=>[.003+.994*(x-left)/width,.003+.994*(y-bottom)/height]);
}

export function wiperWorkshop(load,reflections){
  function finish(name,depth){
    const map=load('wiper-'+name+'.webp'),packed=load('wiper-'+name+'-finish.webp');
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=packed.anisotropy=4;
    return new T.MeshStandardMaterial({vertexColors:true,map,bumpMap:packed,bumpScale:depth,
      roughnessMap:packed,metalnessMap:packed,metalness:1,roughness:1,envMap:reflections,envMapIntensity:.78});
  }
  const coating=finish('enamel',.003),steel=finish('ground-steel',.002);
  const part=(parent,name,paint)=>paintedPart(parent,name,coating,paint,panelUV);
  const barrel=new T.CylinderGeometry(1,1,1,12);
  const alloy=color=>new T.MeshStandardMaterial({color,metalness:.76,roughness:.27,envMap:reflections});
  const dark=alloy(graphite),rodFinish=alloy(0xe0af62),collar=alloy(0xa4b1b3);
  function cylinder(parent,name,x,y,z,r,h,material){
    const m=new T.Mesh(barrel,material);m.name=name;m.scale.set(r,h,r);
    m.position.set(x,y,z);parent.add(m);return m;
  }
  function chest(kit,plate){
    const {block}=kit;
    plate(kit,[[-.52,.41],[.52,.41],[.59,.20],[.43,-.19],[.23,-.27],[-.25,-.27],[-.51,-.12],[-.59,.17]],-.32,.35,enamel,lip);
    block(0,-.28,0,.69,.22,.51,graphite,.045);
    for(let j=0;j<3;j++)block(.12+j*.082,.08,.36,.045,.18,.015,brass,.004,-.53);
    block(-.30,.13,.36,.18,.11,.018,graphite,.01);
    for(let j=0;j<3;j++)block(-.29+j*.095,-.11,.357,.057,.046,.019,shadow,.009);
    block(0,-.21,.311,.50,.085,.12,shadow,.020);
    for(const side of [-1,1]){
      block(side*.44,.23,.359,.047,.047,.017,shadow,.009);
      block(side*.42,-.09,.355,.05,.05,.023,shadow,.008);
    }
    for(let j=0;j<4;j++)block(-.21+j*.14,.18,-.33,.075,.23,.032,graphite,.007);
  }
  function armRig(arm,side,plate){
    const toolSide=side===-1;
    part(arm,'wiper-shoulder',({block})=>{
      block(0,.18,0,.41,.56,.50,enamel,.075,-side*.055);
      block(0,-.042,.014,.365,.15,.43,shadow,.035);
      block(0,.43,-.01,.29,.06,.38,lip,.018);
      for(const x of [-.12,.12])block(x,.16,.255,.036,.042,.014,graphite,.008);
    });
    const carriage=new T.Group();carriage.name='wiper-crosshead';arm.add(carriage);
    for(const x of [-.088,.088]){
      cylinder(arm,'wiper-sleeve',x,-.096,.085,.068,.27,dark);
      cylinder(arm,'wiper-seal',x,-.226,.085,.070,.044,collar);
      // Fixed-length rods travel inside fixed sleeves; the crosshead carries both ends and the blade.
      cylinder(carriage,'wiper-piston',x,.36,.085,.046,.72,rodFinish);
    }
    part(carriage,'wiper-forearm',({block})=>{
      block(0,-.06,.07,.33,.18,.32,shadow,.044);
      block(0,-.145,.09,.37,.19,.35,enamel,.055);
      if(!toolSide){
        block(0,-.27,.11,.24,.20,.26,graphite,.034);
        for(const x of [-.08,0,.08])block(x,-.34,.18,.061,.13,.12,shadow,.016);
      }
    });
    if(toolSide)paintedPart(carriage,'wiper-scraper',steel,kit=>{
      const {block}=kit;
      plate(kit,[[-.36,-.49],[.35,-.49],[.30,-.19],[.20,-.12],[-.24,-.12]],.165,.279,0xc7cace,0xf0f1ed);
      block(0,-.20,.29,.63,.08,.045,0x62676a,.014);
      for(const x of [-.23,.23])block(x,-.20,.318,.055,.055,.026,0xc5c9c8,.009);
      for(const x of [-.27,-.09,.09,.27]){
        plate(kit,[[x-.073,-.46],[x-.062,-.61],[x+.052,-.61],[x+.072,-.46]],.17,.267,0xd4d8d7,0xf6f6ef);
      }
    },panelUV);
    return carriage;
  }
  function visor(head){
    const glass=new T.Mesh(new T.BoxGeometry(.49,.070,.025),new T.MeshStandardMaterial({
      color:0x76d9f1,emissive:0x4eb9e8,emissiveIntensity:1.1,roughness:.22,metalness:.18,envMap:reflections
    }));
    glass.name='wiper-visor';glass.position.set(0,.012,.406);head.add(glass);
  }
  return {part,chest,armRig,visor};
}
