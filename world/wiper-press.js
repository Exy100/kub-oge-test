import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js?v=2';

const enamel=0xaaa6b2,shadow=0x54555f,graphite=0x303039,lip=0xc2bdc8,brass=0xc39239;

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
  const width=Math.max(...u)-left,height=Math.max(...v)-bottom;
  const span=Math.max(.26,width,height);
  return uv.map(([x,y])=>[.5+.994*(x-left-width/2)/span,.5+.994*(y-bottom-height/2)/span]);
}

export function wiperWorkshop(load,reflections){
  function finish(name,depth){
    const version=name==='enamel'?'?v=2':'';
    const map=load('wiper-'+name+'.webp'+version),packed=load('wiper-'+name+'-finish.webp'+version);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=packed.anisotropy=4;
    return new T.MeshStandardMaterial({vertexColors:true,map,bumpMap:packed,bumpScale:depth,
      roughnessMap:packed,metalnessMap:packed,metalness:1,roughness:1,envMap:reflections,envMapIntensity:.78});
  }
  const coating=finish('enamel',.003),steel=finish('ground-steel',.002);
  const part=(parent,name,paint)=>paintedPart(parent,name,coating,paint,panelUV);
  const gauntlet=coating.clone();
  gauntlet.roughness=.76;gauntlet.metalness=.82;
  const shoulderFinish=new T.MeshPhysicalMaterial({
    color:0x427293,metalness:.76,roughness:.83,roughnessMap:steel.roughnessMap,
    bumpMap:steel.bumpMap,bumpScale:.00045,anisotropy:.45,anisotropyRotation:Math.PI/2,
    clearcoat:.21,clearcoatRoughness:.32,envMap:reflections
  });
  const barrel=new T.CylinderGeometry(1,1,1,12);
  const alloy=color=>new T.MeshStandardMaterial({color,metalness:.76,roughness:.27,envMap:reflections});
  const dark=alloy(graphite),rodFinish=alloy(0xe0af62),collar=alloy(0xa4b1b3);
  function cylinder(parent,name,x,y,z,r,h,material){
    const m=new T.Mesh(barrel,material);m.name=name;m.scale.set(r,h,r);
    m.position.set(x,y,z);parent.add(m);return m;
  }
  // Cross-sections of the folded castings. Each row gives height, half-width,
  // half-depth and the fore/aft offset; the bevels change the actual silhouette.
  function casting({band,face},rows,color,bevelColor=color){
    const rings=rows.map(([y,w,d,z=0])=>{
      const c=Math.min(w,d)*.32;
      return [[w-c,d],[-w+c,d],[-w,d-c],[-w,-d+c],[-w+c,-d],[w-c,-d],[w,-d+c],[w,d-c]]
        .map(([x,v])=>[x,y,z+v]);
    });
    for(let i=1;i<rings.length;i++)band(rings[i-1],rings[i],i===rings.length-1?bevelColor:color);
    face(rings[0],color);face(rings.at(-1).slice().reverse(),bevelColor);
  }
  function axle(parent,x,y,z,r,length){
    const pin=cylinder(parent,'wiper-pivot',x,y,z,r,length,dark);
    pin.rotation.z=Math.PI/2;
    for(const s of [-1,1]){
      cylinder(parent,'wiper-hub',x+s*length*.5,y,z,r*.72,.022,collar).rotation.z=Math.PI/2;
    }
  }
  function chest(kit){
    const {block}=kit;
    casting(kit,[[-.13,.30,.20],[-.045,.415,.244],[.205,.47,.286],[.295,.36,.218,-.02]],enamel,lip);
    // Two recessed service ports and a four-stripe stencil on the breastplate.
    const front=y=>.244+(y+.045)*(.286-.244)/.25+.002;
    for(const y of [.075,.129]){
      const slot=[[-.287,y],[-.144,y],[-.144,y+.026],[-.287,y+.026]];
      kit.face(slot.map(([u,v])=>[u,v,front(v)]),graphite);
    }
    for(let i=0;i<4;i++){
      const x=.024+i*.071;
      kit.face([[x,-.01],[x+.038,-.01],[x+.113,.106],[x+.075,.106]].map(([u,v])=>[u,v,front(v)]),brass);
    }
    for(const s of [-1,1])block(s*.342,.15,.278,.025,.025,.013,shadow,.003);
    block(0,-.156,-.015,.45,.14,.345,graphite,.030);
    for(let i=0;i<2;i++)block(0,-.119-i*.059,.154,.354,.022,.048,shadow,.005);
    casting(kit,[[-.40,.17,.126],[-.32,.302,.20],[-.242,.29,.19],[-.213,.24,.15]],shadow);
    for(const s of [-1,1])block(s*.202,-.268,.12,.132,.108,.17,enamel,.018,-s*.15);
    kit.face([[-.156,-.237,.194],[-.089,-.357,.172],[.087,-.357,.172],[.151,-.237,.194]],enamel);
    block(0,.32,-.015,.240,.15,.22,graphite,.026);
    for(const s of [-1,1])block(s*.353,.245,-.005,.179,.189,.205,shadow,.032);
    for(let i=0;i<4;i++)block(-.18+i*.114,.15,-.283,.065,.097,.019,shadow,.009);
  }
  function helmet(kit){
    casting(kit,[[-.136,.182,.143],[-.103,.232,.196],[.068,.242,.202],[.145,.174,.151,-.025]],enamel,lip);
    kit.block(0,-.023,.202,.377,.142,.049,graphite,.014);
    kit.block(0,.060,.202,.402,.035,.069,shadow,.009);
    for(const s of [-1,1])kit.block(s*.238,-.028,-.006,.028,.105,.165,shadow,.013);
  }
  function visor(head){
    const lens=new T.Mesh(new T.BoxGeometry(.289,.041,.010),new T.MeshStandardMaterial({
      color:0x77cfea,emissive:0x43afdf,emissiveIntensity:.92,roughness:.26,metalness:.16,envMap:reflections
    }));
    lens.name='wiper-visor';lens.position.set(0,-.021,.231);head.add(lens);
    axle(head,0,-.022,-.003,.102,.493);
  }
  function leg(foot,s){
    const knee=new T.Group();knee.name='wiper-knee';foot.add(knee);knee.position.set(s*.055,-.355,.004);
    part(foot,'wiper-thigh',kit=>{
      casting(kit,[[-.33,.097,.102,.004],[-.27,.148,.145],[-.076,.159,.135,-.014],[-.025,.112,.104,-.019]],enamel);
      kit.block(0,-.18,-.030,.18,.34,.19,graphite,.031);
      kit.block(s*.126,-.21,.059,.033,.115,.084,shadow,.009,-s*.09);
    });
    axle(foot,0,-.009,0,.109,.251);
    axle(knee,0,0,0,.102,.274);
    part(knee,'wiper-kneecap',kit=>{
      casting(kit,[[-.077,.081,.062,.095],[-.031,.121,.093,.103],[.057,.132,.095,.101],[.098,.093,.075,.092]],shadow);
    });
    part(knee,'raider-boot',kit=>{
      const {block}=kit;
      block(0,-.143,-.025,.148,.328,.170,graphite,.030);
      casting(kit,[[-.372,.091,.097,-.013],[-.286,.120,.127,-.012],[-.134,.150,.150,.018],[-.075,.107,.100,.020]],enamel);
      block(0,-.371,0,.135,.121,.152,graphite,.021);
      casting(kit,[[-.487,.173,.199,.074],[-.459,.187,.228,.079],[-.404,.18,.211,.070],[-.337,.135,.113,.022]],enamel);
      block(0,-.488,.074,.329,.025,.374,shadow,.008);
    });
    return knee;
  }
  function armRig(arm,side,plate){
    const toolSide=side===-1;
    part(arm,'wiper-shoulder',kit=>{
      casting(kit,[[-.075,.132,.141],[-.043,.166,.181],[.214,.160,.177,-.013]],enamel);
      kit.block(side*.06,.04,.180,.041,.097,.014,graphite,.005);
      kit.block(-side*.097,.197,.173,.020,.020,.014,shadow,.003);
    });
    paintedPart(arm,'wiper-shoulder-cap',shoulderFinish,kit=>{
      casting(kit,[[.210,.154,.171,-.013],[.226,.159,.176,-.014],[.312,.109,.127,-.032]],0xffffff);
    },panelUV);
    // The axle is bolted to the chassis. Its outboard bearing is concentric
    // with the arm pivot, so the exposed connection stays seated throughout a cut.
    const socket=arm.parent,mountX=arm.position.x,mountY=arm.position.y,mountZ=arm.position.z;
    const length=Math.abs(mountX)-.365;
    cylinder(socket,'wiper-shoulder-axle',mountX-side*length/2,mountY,mountZ,.090,length,dark).rotation.z=Math.PI/2;
    for(const distance of [.415,.521,.636]){
      const ring=cylinder(socket,'wiper-shoulder-flange',side*distance,mountY,mountZ,.112,.036,
        distance===.521?dark:collar);
      ring.rotation.z=Math.PI/2;
    }
    axle(arm,0,0,0,.108,.300);
    const carriage=new T.Group();carriage.name='wiper-crosshead';arm.add(carriage);
    const rods=[],sealY=-.210;
    for(const x of [-.078,.078]){
      const z=x<0?.020:.076;
      cylinder(arm,'wiper-sleeve',x,-.090,z,.061,.240,dark);
      cylinder(arm,'wiper-seal',x,sealY,z,.063,.036,collar);
      rods.push(cylinder(carriage,'wiper-piston',x,0,z,.044,1,x<0?rodFinish:collar));
    }
    // Render the exposed metal between the moving crosshead and the fixed seal.
    // The hidden portion cannot poke out of the shoulder or flicker against the sleeve.
    carriage.userData.setTravel=y=>{
      carriage.position.y=y;
      const exposed=sealY-y;
      for(const rod of rods){rod.position.y=exposed/2;rod.scale.y=exposed}
    };
    paintedPart(carriage,'wiper-forearm',gauntlet,kit=>{
      casting(kit,[[-.327,.118,.118,.076],[-.252,.168,.143,.08],[-.064,.169,.156,.063],[.023,.112,.115,.047]],0x9296a1,0xb8bbc0);
      kit.block(side*.143,-.181,.003,.026,.135,.057,shadow,.008);
      kit.block(0,-.309,.166,.152,.048,.046,graphite,.008);
      kit.block(0,-.324,.065,.180,.089,.186,graphite,.016);
      if(!toolSide){
        kit.block(0,-.40,.077,.205,.145,.173,shadow,.029);
        for(const x of [-.062,.001,.064])kit.block(x,-.480,.115,.050,.133,.082,graphite,.014);
        kit.block(-.119,-.424,.181,.058,.134,.085,graphite,.018,-.43);
      }
    },panelUV);
    if(toolSide){
      axle(carriage,0,-.322,.091,.087,.259);
      paintedPart(carriage,'wiper-scraper',steel,kit=>{
        const {block}=kit;
        block(0,-.421,.092,.165,.193,.135,shadow,.020);
        plate(kit,[[-.402,-.723],[.351,-.723],[.266,-.504],[-.279,-.492]],.076,.166,0xb8b4bb,0xd1cfd1);
        block(0,-.504,.164,.559,.09,.044,0x62606a,.014);
        for(const x of [-.201,.201])block(x,-.504,.191,.043,.044,.012,0xc9c4c5,.009);
        for(const x of [-.312,-.129,.054,.237]){
          plate(kit,[[x-.083,-.705],[x-.088,-.821],[x+.031,-.830],[x+.071,-.705]],.109,.200,0xbcb7ba,0xe4dedd);
        }
      },panelUV);
    }
    return carriage;
  }
  return {part,chest,helmet,visor,leg,armRig};
}
