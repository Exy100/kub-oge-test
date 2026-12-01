import * as T from '../vendor/three.module.js';
import {createFace,makeSoftBox} from '../character-face.js?v=19';

// Bake static pieces into one vertex-coloured surface per articulated part.
// All five drones share the resulting buffers and the same brushed-metal finish.
export function buildRescueModels(parent){
  const box=makeSoftBox(), drum=new T.CylinderGeometry(.5,.5,1,8).toNonIndexed();
  const metal=new T.MeshMatcapMaterial({vertexColors:true});
  // UVs repeat a small deterministic scuff pattern on the armour, claws and fuselage.
  const wear=document.createElement('canvas');wear.width=wear.height=128;
  const paint=wear.getContext('2d');paint.fillStyle='#faf9f6';paint.fillRect(0,0,128,128);
  for(let i=0;i<160;i++){
    const x=(i*47)%128,y=(i*i*13+i*7)%128;
    paint.strokeStyle=i%5?'#eeeae4':'#bdb4a2';paint.lineWidth=i%5?.6:1;
    paint.beginPath();paint.moveTo(x,y);paint.lineTo(x+2+i%7,y-i%4);paint.stroke();
  }
  metal.map=new T.CanvasTexture(wear);metal.map.colorSpace=T.SRGBColorSpace;
  metal.map.wrapS=metal.map.wrapT=T.RepeatWrapping;
  // A prelit alloy swatch supplies a soft sky and two strip highlights in one lookup.
  const swatch=document.createElement('canvas');swatch.width=swatch.height=96;
  const ctxMetal=swatch.getContext('2d'),pixels=ctxMetal.createImageData(96,96);
  for(let y=0;y<96;y++)for(let x=0;x<96;x++){
    const nx=(x+.5)/48-1,ny=1-(y+.5)/48,nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny));
    const light=Math.max(0,-.48*nx+.71*ny+.49*nz);
    const strip=Math.exp(-32*((nx+.41)**2+(ny-.53)**2));
    const rim=.15*(1-nz)**2, value=.50+.43*light+.27*strip+rim;
    const i=(y*96+x)*4;
    pixels.data.set([255*value,252*value,248*value+8*(1-light),255],i);
  }
  ctxMetal.putImageData(pixels,0,0);
  metal.matcap=new T.CanvasTexture(swatch);metal.matcap.colorSpace=T.SRGBColorSpace;
  const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,flatShading:true});
  const amber=new T.MeshBasicMaterial({color:0xffae29});
  const ink=0x303942, steel=0x606c70, shell=0xc7bba6, edge=0xe4dac3, brass=0xba8e42, teal=0x367e83;
  function baked(describe,material=metal){
    const pos=[],nor=[],uv=[],colors=[],pose=new T.Object3D();
    function piece(x,y,z,w,h,d,color,rz=0,rx=0,shape=box){
      pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(rx,0,rz);pose.updateMatrix();
      append(shape.clone().applyMatrix4(pose.matrix),color);
    }
    function append(geometry,color){
      const tex=geometry.attributes.uv;
      if(tex)uv.push(...tex.array);
      else for(let i=0;i<geometry.attributes.position.count;i++)uv.push(0,0);
      const tint=new T.Color(color);
      pos.push(...geometry.attributes.position.array);nor.push(...geometry.attributes.normal.array);
      const normals=geometry.attributes.normal;
      for(let i=0;i<normals.count;i++){
        const shade=.79+.15*normals.getY(i)+.06*normals.getZ(i);
        const c=geometry.attributes.color;
        colors.push(tint.r*shade*(c?c.getX(i):1),tint.g*shade*(c?c.getY(i):1),tint.b*shade*(c?c.getZ(i):1));
      }
      geometry.dispose();
    }
    // Cross sections in the front elevation define the actual cut of each armour plate.
    function plate(points,back,front,color,bevel=.025,slope=0){
      const outline=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
      const g=new T.ExtrudeGeometry(outline,{depth:front-back,bevelEnabled:bevel>0,
        bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,steps:1});
      const v=g.attributes.position;
      for(let i=0;i<v.count;i++)v.setZ(i,v.getZ(i)+back+slope*v.getY(i));
      g.computeVertexNormals();append(g,color);
    }
    describe(piece,plate,append);
    const geometry=new T.BufferGeometry();
    for(const [key,data] of [['position',pos],['normal',nor],['color',colors]])geometry.setAttribute(key,new T.Float32BufferAttribute(data,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    return new T.Mesh(geometry,material);
  }
  const hull=baked((p,plate)=>{
    const side=(points,s)=>points.map(([x,y])=>[s*x,y]);
    const cheek=[[.15,-.22],[.28,-.08],[.39,-.08],[.47,-.22],[.40,-.34],[.22,-.34]];
    plate([[-.40,.24],[.40,.24],[.47,.01],[.32,-.33],[.20,-.43],[-.20,-.43],[-.32,-.33],[-.47,.01]],-.34,.25,0x423e37,.046);
    plate([[-.49,.16],[-.36,.40],[-.22,.52],[.23,.52],[.41,.40],[.52,.16],[.43,.055],[.28,.07],[.18,.15],[-.17,.15],[-.29,.035],[-.44,.06]],-.31,.39,0xbab6ad,.04,-.57);
    plate([[-.25,.515],[.20,.515],[.29,.47],[-.31,.47]],-.22,.35,0xcfc5ad,.014,-.57);
    plate([[-.21,-.29],[.21,-.29],[.14,-.41],[-.14,-.41]],-.04,.34,steel,.016);
    for(const s of [-1,1]){
      plate(side(cheek,s),-.12,.35,0x777266,.026);
      p(s*.305,-.345,.08,.19,.12,.20,ink,0,0,drum);
      p(s*.305,-.41,.08,.16,.055,.16,brass,0,0,drum);
      p(s*.44,.07,.14,.24,.15,.24,ink,0,Math.PI/2,drum);
      for(let i=0;i<3;i++)p(s*.25,.18-i*.075,-.398,.18,.029,.025,ink);
      // Fine exposed-metal cuts following the inclined forehead.
      plate(side([[.29,.29],[.32,.32],[.40,.36],[.34,.314]],s),.432,.433,0x786d5c,0,-.57);
      plate(side([[.31,.294],[.35,.322],[.39,.34]],s),.433,.434,edge,0,-.57);
    }
    // The emitter sits inside a deep stepped octagonal socket under the brow.
    for(const [radius,z,color] of [[.398,.261,0x292724],[.35,.293,0x615548],[.302,.319,0x211e1b],[.26,.343,0xb37229]]){
      p(0,-.043,z,radius,.042,radius,color,0,Math.PI/2,drum);
    }
  });
  const claws=[-1,1].map(s=>baked((p,plate)=>{
    function armour(contour,back,front,tint,bevel){
      plate(contour.map(([x,y])=>[s*x,y]),back,front,tint,bevel);
    }
    armour([[-.055,.09],[.11,.17],[.33,.10],[.43,-.08],[.36,-.24],[.25,-.19],[.19,-.024],[.05,.015]],-.14,.11,ink,.028);
    armour([[.052,.12],[.17,.23],[.33,.17],[.46,-.025],[.40,-.17],[.29,-.13],[.22,.015],[.045,.044]],-.16,.17,0xbfbab0,.03);
    armour([[.32,-.11],[.46,-.075],[.49,-.26],[.36,-.50],[.29,-.46],[.29,-.30]],-.08,.16,0x817b70,.026);
    armour([[.29,-.40],[.36,-.48],[.23,-.64],[-.092,-.714],[.10,-.565]],-.025,.205,0xb0a28a,.018);
    armour([[.21,-.594],[.077,-.634],[.01,-.65],[.14,-.622]],.223,.224,0x5e5447,0);
    p(s*.085,.048,.265,.23,.10,.23,0x56493a,0,Math.PI/2,drum);
    p(s*.085,.048,.328,.195,.039,.195,brass,0,Math.PI/2,drum);
    p(s*.085,.048,.359,.134,.024,.134,0xd0ad6b,0,Math.PI/2,drum);
  }));
  const emitters=baked(p=>{
    for(const [w,z,color] of [[.24,.371,0xff8521],[.171,.383,0xffab28],[.109,.397,0xffe297]]){
      p(0,-.043,z,w,.018,w,color,0,Math.PI/2,drum);
    }
    for(const s of [-1,1])p(s*.305,-.446,.08,.107,.018,.107,0xffad38,0,0,drum);
  },new T.MeshBasicMaterial({vertexColors:true}));
  // A radial contact shadow with transparent edges, shared by the entire squad.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
  const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(16,16,0,16,16,16);
  gradient.addColorStop(0,'rgba(27,32,26,.40)');gradient.addColorStop(.65,'rgba(27,32,26,.20)');gradient.addColorStop(1,'rgba(27,32,26,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,32,32);
  const shadow=new T.Mesh(new T.PlaneGeometry(1.95,1.45),new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;
  const beam=new T.Mesh(new T.CylinderGeometry(.022,.016,1,6),amber);
  const bindRing=new T.Mesh(new T.TorusGeometry(.6,.017,4,8),new T.MeshBasicMaterial({color:0x63e999}));
  beam.add(new T.Mesh(new T.CylinderGeometry(.009,.009,1,6),new T.MeshBasicMaterial({color:0xfff3bc})));
  const drones=Array.from({length:5},(_,i)=>{
    const body=new T.Group();body.name='grabber-'+(i+1);
    const hands=claws.map((m,j)=>{const hand=m.clone();hand.position.set((j?1:-1)*.47,.08,.01);body.add(hand);return hand});
    const eye=emitters.clone(),binding=bindRing.clone();binding.rotation.x=1.2;body.add(hull.clone(),eye,binding);
    const shade=shadow.clone(),laser=beam.clone();laser.name='shield-beam';parent.add(body,shade,laser);
    return {body,hands,eye,shade,laser,binding};
  });

  const pilot=new T.Group();pilot.name='engineer';
  pilot.add(baked((p,plate,append)=>{
    const head=new T.Group();
    head.position.set(0,1.57,0);head.rotation.y=Math.PI-.09;
    const face=createFace(head,{hair:7,palette:3,eyes:0,nose:2,mouth:6,ears:0,eyeColor:1});
    head.updateMatrixWorld(true);
    head.traverse(part=>{
      if(!part.isMesh)return;
      const geom=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone();
      append(geom.applyMatrix4(part.matrixWorld),part.material.color);
    });
    face.dispose();
    p(0,.98,0,.54,.59,.34,teal);p(0,.76,0,.55,.10,.36,ink);
    p(.14,.77,.20,.13,.095,.07,brass);p(-.14,1.04,.18,.15,.14,.05,steel);
    p(.14,1.22,.20,.11,.04,.035,edge);p(0,1.32,0,.19,.13,.17,0xb47d57);
    for(const s of [-1,1]){
      p(s*.15,.46,s*.08,.22,.52,.25,ink,0,s*.18);p(s*.15,.28,s*.11+.11,.17,.15,.075,steel);
      p(s*.15,.12,s*.14+.035,.25,.22,.35,0x594f43);
      p(s*.31,1.205,0,.23,.18,.29,steel);p(s*.35,1.035,.01,.19,.30,.23,teal,s*.16);
      p(s*.35,.92,.13,.18,.17,.25,0x544b43);p(s*.35,.94,.25,.15,.13,.14,0xc2936b);
    }
    for(const s of [-1,1]){

      p(s*.142,1.27,0,.12,.092,.36,0xb77844,s*.15);
      p(s*.19,.965,.177,.09,.1,.04,0x49868b);
    }
    p(.22,.77,-.06,.12,.19,.19,0x97704f);
    p(0,1.04,-.22,.37,.39,.18,steel);
    p(0,1.12,-.32,.31,.095,.048,teal);
    p(-.27,.99,.30,.20,.20,.28,steel,0,-.2);
    p(-.26,.99,.45,.14,.05,.14,0x87d7cc,0,Math.PI/2,drum);
    for(let i=0;i<3;i++)p(.05+i*.052,1.05,-.318,.024,.13,.024,ink);
  },fabric));
  parent.add(pilot);
  const shield=new T.Mesh(new T.CylinderGeometry(.76,.76,.04,6),new T.MeshBasicMaterial({color:0x6ee9e2,transparent:true,opacity:.25,depthWrite:false}));
  shield.rotation.x=Math.PI/2;shield.position.set(-.18,1,.48);pilot.add(shield);
  const rim=new T.LineSegments(new T.EdgesGeometry(shield.geometry),new T.LineBasicMaterial({color:0xb2fff4}));
  shield.add(rim);
  const impact=new T.Mesh(new T.RingGeometry(.095,.12,8),new T.MeshBasicMaterial({color:0xffed9c,side:T.DoubleSide}));
  impact.position.set(-.18,1,.535);pilot.add(impact);
  const plane=baked(p=>{
    p(0,0,0,3.25,.56,.66,teal);p(.91,.23,0,.96,.42,.60,0x425762);
    p(-.16,0,0,1.06,.12,3.85,shell);p(-1.4,.3,0,.44,.69,.12,teal,-.22);
    p(-1.38,.13,0,.59,.1,1.36,edge);
    for(const s of [-1,1]){p(.13,-.02,s*1.12,.82,.3,.33,steel);p(.54,-.02,s*1.12,.08,.75,.09,ink,.13)}
    p(.05,-.02,.35,.48,.4,.035,ink);
  });plane.name='expedition-plane';parent.add(plane);
  const field=new T.Group();parent.add(field);
  const tile=new T.Mesh(new T.PlaneGeometry(.96,.96),new T.MeshBasicMaterial({color:0x39d98b,transparent:true,opacity:.22,depthWrite:false}));
  for(let i=0;i<6;i++){const t=tile.clone();t.rotation.x=-Math.PI/2;t.position.set(i%3-1,.04,Math.floor(i/3)+.5);field.add(t)}
  const orb=new T.Mesh(new T.IcosahedronGeometry(.27,1),new T.MeshStandardMaterial({color:0x10251e,roughness:.38}));
  const flux=new T.Mesh(new T.TorusGeometry(.28,.022,4,12),new T.MeshBasicMaterial({color:0x52ff92}));
  flux.rotation.x=.68;orb.add(flux);const cross=flux.clone();cross.rotation.set(-.8,.7,0);orb.add(cross);
  field.add(orb);box.dispose();drum.dispose();
  return {pilot,plane,shield,impact,field,orb,drones};
}
