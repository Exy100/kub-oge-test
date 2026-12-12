import {chainGeometry,chainVaryings,chainFinish} from './blocker-chain.js?v=2';
import * as THREE from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js';

function finish(name,base,repeat,metalness,roughness,bumpScale){
  const loader=new THREE.TextureLoader();
  function tile(suffix){
    const map=loader.load(new URL('../assets/blocker/'+name+suffix+'.webp',import.meta.url).href);
    // The first equip can render before the image request finishes.
    const rgb=suffix?[128,155,0]:base;
    map.image=new ImageData(new Uint8ClampedArray([...rgb,255]),1,1);map.needsUpdate=true;
    map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.setScalar(repeat);map.anisotropy=4;
    return map;
  }
  const map=tile(''),surface=tile('-surface');map.colorSpace=THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({map,roughnessMap:surface,bumpMap:surface,bumpScale,metalness,roughness});
}

// Sweep the forging along a C. Its copper inlay is a continuous strip of
// the actual surface, including the end faces, with no stacked coplanar skins.
function forgeAnvil(root,steel,copper){
  // Centre line, width and half-depth of each hammered course.
  const path=[[.206,.578,.099,.058],[.157,.586,.123,.069],[.046,.589,.148,.078],
    [-.065,.534,.16,.086],[-.125,.448,.174,.088],[-.13,.353,.176,.086],
    [-.083,.272,.168,.085],[.005,.215,.146,.078],[.113,.201,.126,.069],[.195,.208,.096,.058]];
  // Positions across the section. Two breaks in the front and rear facets
  // trace the copper, even where the section tapers towards a striking face.
  const section=[[0,.60],[.10,.92],[.22,1.02],[.44,1.04],[.80,.95],[1,.67],
    [1,-.66],[.80,-.96],[.44,-1.04],[.22,-1.02],[.10,-.92],[0,-.59]];
  const surfaces=[{pos:[],uv:[]},{pos:[],uv:[]}];
  let distance=0;
  const rings=path.map(([x,y,w,d],i)=>{
    const prev=path[Math.max(0,i-1)],next=path[Math.min(i+1,path.length-1)];
    const dx=next[0]-prev[0],dy=next[1]-prev[1],length=Math.hypot(dx,dy);
    if(i)distance+=Math.hypot(x-prev[0],y-prev[1]);
    return section.map(([across,z])=>({
      xyz:[x+dy/length*(.5-across)*w,y-dx/length*(.5-across)*w,z*d],
      uv:[distance,across*w+z*d*.5]
    }));
  });
  function tri(material,a,b,c){
    const surface=surfaces[material];
    for(const vertex of [a,b,c]){surface.pos.push(...vertex.xyz);surface.uv.push(...vertex.uv)}
  }
  for(let i=0;i<rings.length-1;i++){
    const a=rings[i],b=rings[i+1];
    for(let j=0;j<section.length;j++){
      const k=(j+1)%section.length,band=Number(j===2 || j===8);
      tri(band,a[j],b[j],b[k]);tri(band,a[j],b[k],a[k]);
    }
  }
  for(const i of [0,rings.length-1]){
    const ring=rings[i];
    for(let j=0;j<5;j++){
      const a=ring[j],b=ring[j+1],c=ring[10-j],d=ring[11-j],band=Number(j===2);
      if(i===0){tri(band,a,b,c);tri(band,a,c,d)}else{tri(band,a,c,b);tri(band,a,d,c)}
    }
  }
  surfaces.forEach(({pos,uv},i)=>{
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,i?copper:steel);mesh.name=i?'hammered-copper-ribbon':'forged-anvil';
    mesh.castShadow=true;root.add(mesh);
  });
}

function plate(parent,name,outline,depth,material,z=0,bevel=.011,recess){
  const shape=new THREE.Shape(outline.map(([x,y])=>new THREE.Vector2(x,y)));
  if(recess)shape.holes.push(new THREE.Path(recess.map(([x,y])=>new THREE.Vector2(x,y))));
  const geometry=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1});
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name=name;mesh.position.z=z-depth/2;mesh.castShadow=true;parent.add(mesh);return mesh;
}

// The chain pays out along the arc of each jaw and retracts as the hands recover.
function jawCurrent(parent,side) {
  const links=6;
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,uniforms:{phase:{value:0}},
    vertexShader:`
      attribute float link;uniform float phase;
      ${chainVaryings}
      void main(){
        float t=(link+.5)/${links.toFixed(1)},a=3.14159*t,side=${side.toFixed(1)};
        float pull=smoothstep(.08,.25,phase-.036*t);
        float bow=.16+.22*pull;
        float reach=.35+.38*pull;
        vec3 path=vec3(side*(.45*t+.10*sin(a)),.40+bow*sin(a)-.20*t,-.045-reach*t);
        vec3 derivative=vec3(side*(.45+.314*cos(a)),3.14159*bow*cos(a)-.20,-reach);
        vec3 tangent=normalize(derivative);
        vec3 depth=normalize(cross(tangent,vec3(0.,1.,0.)));
        vec3 up=cross(depth,tangent);
        float tilt=mix(.15,1.24,mod(link,2.));
        mat3 basis=mat3(tangent,up*cos(tilt)+depth*sin(tilt),depth*cos(tilt)-up*sin(tilt));
        vec3 scale=vec3(length(derivative)/${links.toFixed(1)},.19,.19);
        vec3 pos=path+basis*(position*scale);
        enamel=position;eyeNormal=normalMatrix*(basis*(normal/scale));patina=mix(.12,.92,t);
        float front=1.18*smoothstep(.07,.255,phase),back=1.14*smoothstep(.235,.39,phase);
        reveal=smoothstep(t-.13,t+.03,front)*(1.-smoothstep(t-.06,t+.12,back));
        pulse=exp(-14.*abs(t-front+.12+position.x*.085));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }`,fragmentShader:chainFinish});
  const mesh=new THREE.Mesh(chainGeometry(links),material);
  mesh.name='blocker-jaw-current';mesh.visible=false;mesh.frustumCulled=false;
  parent.add(mesh);
  return mesh;
}

function lockFrame(){
  // The idle corners and both contact traces share one transparent quad.
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,
    uniforms:{travel:{value:0},closure:{value:0},confirm:{value:0}},
    vertexShader:'varying vec2 p; void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec2 p; uniform float travel,closure,confirm;
      void main(){
        vec2 a=abs(p);
        float side=max(a.x,a.y), r=.73-.17*closure;
        float d=abs(side-r);
        float aa=max(fwidth(side),.008);
        float core=1.-smoothstep(.015,.015+aa,d);
        float halo=exp(-d*33.);
        // Two traces start at the jaws (left/right edge midpoints) and
        // meet at the top/bottom midpoints. Only a confirmed hit fills the gaps.
        float along=min(a.x,a.y)/r;
        float path=a.x>a.y ? along : 2.-along;
        float corner=smoothstep(.62,.78,along);
        float front=2.1*travel;
        float traced=confirm*(1.-smoothstep(front-.07,front+.07,path));
        float tip=confirm*exp(-24.*abs(path-front));
        float rails=max(corner*(.53+.34*closure),traced);
        // Light draws in along both jaws before the clamp lands.
        float charge=closure*(1.-confirm)*exp(-22.*abs(path-(.97-.77*closure)));
        float alpha=rails*(core+.25*halo)+tip*.60*halo+charge*(core+.30*halo);
        vec3 ink=mix(vec3(.06,.70,.27),vec3(.70,1.,.56),clamp(tip+traced*.45,0.,1.));
        gl_FragColor=vec4(ink,clamp(alpha,0.,1.));
      }`});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(.34,.34),material);
  mesh.name='blocker-lock-frame';mesh.renderOrder=2;return mesh;
}

export function createBlocker(){
  const left=new THREE.Group(),right=new THREE.Group();
  left.name='blocker-anvil';right.name='blocker-clamp';
  const copper=finish('chased-copper',[212,137,90],2.8,.48,.9,.0018);
  const steel=finish('hammered-steel',[101,92,99],1.65,.37,.92,.0026);
  const enamel=finish('orange-enamel',[220,119,39],2.1,.23,.84,.0007);
  const weave=finish('sage-braid',[95,105,78],.55,.04,1,.0008);
  const graphite=new THREE.MeshStandardMaterial({color:0x41434a,metalness:.38,roughness:.56});
  const trim=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.51,metalness:.26,side:THREE.DoubleSide});
  // A broad reflected skylight keeps copper legible in both of the game's
  // lighting rigs. Brush marks and the hammer relief break up the highlight.
  copper.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 reflected=reflect(-normalize(vViewPosition),normal);
      float sky=smoothstep(-.65,.55,dot(reflected,normalize(vec3(-.4,.7,.8))));
      float strip=dot(reflected,normalize(vec3(.68,.69,-.12)));
      float glint=exp(-34.*strip*strip)*(.25+.75*sky);
      outgoingLight+=(diffuseColor.rgb*(.12+.52*sky)+vec3(.60,.34,.19)*glint)*(1.-roughnessFactor);
      #include <opaque_fragment>`);
  };
  forgeAnvil(left,steel,copper);
  function grip(root,braided){
    paintedPart(root,'ferrules-and-tang',trim,({block})=>{
      block(0,.125,0,.088,.22,.09,0x504b45);
      if(!braided){
        block(0,0,0,.098,.285,.10,0x794733);
        for(let i=0;i<7;i++)block(0,-.115+i*.039,0,.104,.029,.106,0x865239,.005,.12);
      }
      for(const y of [-.151,.14]){
        block(0,y,0,.119,.033,.123,0xae7042,.007);
        block(0,y+.010,0,.122,.008,.126,0xdbac72,.002);
      }
    });
    if(braided){
      const sleeve=new THREE.Mesh(new THREE.CylinderGeometry(.062,.057,.277,12),weave);
      sleeve.name='braided-sage-grip';sleeve.position.y=-.003;root.add(sleeve);
    }
  }
  grip(left,false);grip(right,true);

  const pivot=new THREE.Group();pivot.name='orange-moving-jaw';pivot.position.set(.045,.355,0);right.add(pivot);
  // Give each arm its own straight tool axis. The recessed channel and its
  // chamfers use the same local rectangle, so all four long edges stay parallel.
  function arm(parent,from,to,depth,hasChannel=false){
    const dx=to[0]-from[0],dy=to[1]-from[1],length=Math.hypot(dx,dy);
    const bar=new THREE.Group();bar.position.set(from[0],from[1],0);bar.rotation.z=Math.atan2(dy,dx);parent.add(bar);
    const profile=[[0,-.043],[length-.026,-.035],[length,-.025],[length,.032],[length-.028,.043],[.013,.055],[-.025,.030],[-.027,-.017]];
    if(!hasChannel){plate(bar,'lower-lever',profile,depth,enamel,0,.007);return}
    const start=.044,end=length-.037;
    const rect=(a,b,h)=>[[a+.006,-h],[b-.006,-h],[b,-h+.006],[b,h-.006],[b-.006,h],[a+.006,h],[a,h-.006],[a,-h+.006]];
    // Both planes of the machined pocket have the same centre line as the
    // lever. The graphite bed sits below the enamel face on either side.
    const pocket=rect(start,end,.016);
    plate(bar,'enamel-lever',profile,depth,enamel,0,.005,pocket);
    plate(bar,'channel-bed',rect(start-.003,end+.003,.019),depth-.020,graphite,0,.002);
  }
  arm(right,[.045,.35],[-.105,.17],.085);
  arm(pivot,[0,0],[-.151,.198],.104,true);
  // Level bearing surfaces. A short graphite shoe covers the entire tip.
  function contact(parent,x,y,flip,depth){
    const head=new THREE.Group();head.position.set(x,y,0);head.scale.y=flip;parent.add(head);
    plate(head,'orange-contact-carrier',[[-.079,-.029],[.035,-.029],[.052,.014],[.014,.058],[-.065,.045],[-.087,.012]],depth,enamel);
    plate(head,'contact-shoe',[[-.09,-.042],[.009,-.042],[.027,-.028],[-.01,-.015],[-.071,-.016],[-.093,-.028]],depth+.011,graphite,0,.003);
  }
  contact(pivot,-.18,.199,1,.113);contact(right,-.135,.168,-1,.103);
  paintedPart(pivot,'jaw-pin',trim,({block})=>{
    for(const z of [-.067,.067])block(-.157,.205,z,.045,.042,.012,0xf3b955,.005);
  });
  paintedPart(right,'square-pivot',trim,({block})=>{
    block(.045,.355,0,.126,.125,.148,0x974a25,.013);
    for(const side of [-1,1]){
      block(.045,.355,side*.080,.094,.093,.014,0xd79438,.008);
      block(.045,.355,side*.091,.065,.066,.012,0xf1c069,.006);
      block(.045,.355,side*.099,.023,.005,.004,0xaf793d,.001);
    }
  });
  const currents=[jawCurrent(left,1),jawCurrent(right,-1)];
  const frame=lockFrame();
  // First-person fingers curl across the front of the handles. The body rig
  // already has its own gloves at the wrist joints.
  const fingers=paintedPart(new THREE.Group(),'blocker-fingers',trim,({block})=>{
    for(let i=0;i<4;i++){
      block(-.011,-.07+i*.032,.058,.10-i*.004,.030,.047,0x866346,.009,-.06);
      block(-.053,-.071+i*.032,.041,.027,.029,.039,0x78583e,.006,-.10);
    }
    block(.045,.036,.053,.041,.073,.047,0x956f4e,.009,-.52);
  });
  return {left,right,frame,pivot,fingers,currents};
}
