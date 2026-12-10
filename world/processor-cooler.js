import * as THREE from '../vendor/three.module.js';

const TAU = Math.PI*2;
const metal = (color,metalness,roughness) => new THREE.MeshStandardMaterial({color,metalness,roughness});

function polygon(points) {
  return new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
}

function plate(shape,depth,bevel) {
  return new THREE.ExtrudeGeometry(shape,{
    depth,bevelEnabled:true,bevelSegments:1,bevelSize:bevel,bevelThickness:bevel,curveSegments:12,
  });
}

// Paint repeated hardware in one draw call per part.
function copies(parent,geometry,material,poses) {
  const mesh=new THREE.InstancedMesh(geometry,material,poses.length);
  const transform=new THREE.Object3D();
  poses.forEach(([x,y,z,rx=0,ry=0,rz=0,scale=1],i)=>{
    transform.position.set(x,y,z);transform.rotation.set(rx,ry,rz);
    transform.scale.setScalar(scale);transform.updateMatrix();
    mesh.setMatrixAt(i,transform.matrix);
  });
  mesh.castShadow=mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}

export function addScrewHeads(parent,poses,headMaterial=metal(0xcbd0c6,.53,.29)) {
  // A blind cross recess has visible side walls and a dark floor inside the head.
  const radius=.131, head=new THREE.Shape();
  head.absarc(0,0,radius,0,TAU,false);
  const t=.018, l=.080;
  const drive=polygon([[-t,l],[t,l],[t,t],[l,t],[l,-t],[t,-t],[t,-l],[-t,-l],[-t,-t],[-l,-t],[-l,t],[-t,t]]);
  head.holes.push(drive);
  const headGeometry=plate(head,.042,.0035);
  const washer=new THREE.CylinderGeometry(.163,.154,.032,24);
  washer.rotateX(Math.PI/2);washer.translate(0,0,-.020);
  copies(parent,washer,metal(0x374448,.32,.58),poses);
  return copies(parent,headGeometry,headMaterial,poses);
}

function sweptBlade() {
  // Sample the pressure face from hub to tip. Its pitch and chord vary along the span.
  const vertices=[],colors=[],indices=[], rows=10,cols=5;
  const jade=new THREE.Color(0x467a7d),edge=new THREE.Color(0x89b9b1);
  for(let i=0;i<=rows;i++){
    const u=i/rows;
    for(let j=0;j<=cols;j++){
      const v=j/cols;
      const radius=.225+.747*u-.036*u**5*(2*v-1)**2;
      const theta=.62*u*u-.23*u+(v-.5)*(.65-.22*u);
      const lift=(.12-.05*u)*(v-.5)+.045*Math.sin(Math.PI*v)+.03*u;
      vertices.push(radius*Math.cos(theta),radius*Math.sin(theta),lift);
      const c=jade.clone().lerp(edge,.15*u+(j===cols?.66:0));
      colors.push(c.r,c.g,c.b);
      if(i<rows && j<cols){
        const a=i*(cols+1)+j,b=a+cols+1;
        indices.push(a,b,b+1,a,b+1,a+1);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

export function buildProcessorCooler(box,x,z,baseY) {
  const scale=1.5;
  // Physics reads boxes in island coordinates. Scale those around the same seat as the model.
  function coolerBox(dx,dy,dz,width,height,depth,material,solid=false) {
    return box(x+dx*scale,baseY+dy*scale,z+dz*scale,width*scale,height*scale,depth*scale,material,solid);
  }
  const contact=coolerBox(0,.10,0,2.15,.20,2.05,0xb47c51,true);
  coolerBox(0,.28,0,1.76,.17,1.70,0xc8a57b,true);
  const model=new THREE.Group();
  model.name='processor-cooler';model.position.set(x,baseY,z);model.scale.setScalar(scale);contact.parent.add(model);
  const nickel=metal(0xb6c2bc,.41,.43), copper=metal(0xca9364,.43,.30);
  const graphite=metal(0x35494f,.24,.48), rubber=metal(0x253a3b,.02,.82);
  const plateOutline=polygon([[-1.16,-.52],[-.86,-.52],[-.78,-.45],[.78,-.45],[.86,-.52],[1.16,-.52],
    [1.30,-.37],[1.30,.37],[1.16,.52],[.86,.52],[.78,.45],[-.78,.45],[-.86,.52],[-1.16,.52],[-1.30,.37],[-1.30,-.37]]);
  const fins=[],covers=[],pipeTips=[],screws=[];
  const finBottom=.65, top=3.04,fanY=1.84;
  for(const side of [-1,1]){
    const towerZ=side*.62;
    coolerBox(0,(top+finBottom)/2,towerZ,2.60,top-finBottom,1.04,graphite,true).visible=false;
    for(let i=0;i<18;i++)fins.push([0,finBottom+.135*i,towerZ,-Math.PI/2]);
    covers.push([0,top-.09,towerZ,-Math.PI/2]);
    for(const dx of [-.92,-.48,.48,.92])pipeTips.push([dx,top+.028,towerZ]);
  }
  copies(model,plate(plateOutline,.042,.009),nickel,fins);
  copies(model,plate(plateOutline,.082,.018),graphite,covers);
  copies(model,new THREE.SphereGeometry(.078,12,8),copper,pipeTips);
  // Each continuous copper U rises through both fin banks.
  const pipe=new THREE.CurvePath();
  const V=(y,z)=>new THREE.Vector3(0,y,z);
  pipe.add(new THREE.LineCurve3(V(top,.62),V(.58,.62)));
  pipe.add(new THREE.QuadraticBezierCurve3(V(.58,.62),V(.20,.62),V(.20,.27)));
  pipe.add(new THREE.LineCurve3(V(.20,.27),V(.20,-.27)));
  pipe.add(new THREE.QuadraticBezierCurve3(V(.20,-.27),V(.20,-.62),V(.58,-.62)));
  pipe.add(new THREE.LineCurve3(V(.58,-.62),V(top,-.62)));
  copies(model,new THREE.TubeGeometry(pipe,56,.073,10,false),copper,[-.92,-.48,.48,.92].map(dx=>[dx,0,0]));

  // A crossbar and two spring-loaded screws clamp the contact block onto the lid.
  coolerBox(0,.24,0,3.24,.12,.38,nickel);
  const springPoints=[];
  for(let i=0;i<=64;i++){
    const turn=TAU*4*i/64;
    springPoints.push(new THREE.Vector3(.112*Math.cos(turn),.30+.28*i/64,.112*Math.sin(turn)));
  }
  const spring=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(springPoints),64,.021,6,false);
  copies(model,spring,nickel,[[-1.47,0,0],[1.47,0,0]]);
  copies(model,new THREE.CylinderGeometry(.067,.067,.51,14),graphite,[[-1.47,.347,0],[1.47,.347,0]]);
  for(const side of [-1,1])screws.push([side*1.47,.60,0,-Math.PI/2,0,side*.43,1.15]);

  const shell=polygon([[-.91,-1.15],[.91,-1.15],[1.15,-.91],[1.15,.91],[.91,1.15],[-.91,1.15],[-1.15,.91],[-1.15,-.91]]);
  const opening=new THREE.Path();opening.absarc(0,0,1.005,0,TAU,true);shell.holes.push(opening);
  const frame=plate(shell,.15,.018);
  const pad=plate(polygon([[-.17,-.17],[.09,-.17],[.17,-.09],[.17,.17],[-.17,.17]]),.05,.015);
  const pads=[],frames=[],rims=[],struts=[],rotors=[];
  const blade=sweptBlade();
  const enamel=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.16,roughness:.36,side:THREE.DoubleSide});
  const hub=new THREE.LatheGeometry([[.001,-.10],[.252,-.10],[.266,-.043],[.266,.054],[.231,.092],[.17,.105],[.001,.105]]
    .map(([r,h])=>new THREE.Vector2(r,h)),32);
  hub.rotateX(Math.PI/2);
  const trim=new THREE.TorusGeometry(.18,.013,6,32);
  for(const side of [-1,1]){
    const facing=side===1?0:Math.PI;
    const fanZ=side*1.30;
    coolerBox(0,fanY,fanZ,2.30,2.30,.25,graphite,true).visible=false;
    // Four rear spokes tie the motor to the frame while leaving the air channel open.
    for(let i=0;i<4;i++){
      const angle=TAU*i/4+Math.PI/4;
      struts.push([.60*Math.cos(angle),fanY+.60*Math.sin(angle),fanZ-side*.09,0,0,angle]);
    }
    frames.push([0,fanY,fanZ-side*.12,0,facing]);
    rims.push([0,fanY,fanZ+side*.047,0,facing]);
    for(const dx of [-.91,.91]) for(const dy of [-.91,.91]){
      pads.push([dx,fanY+dy,fanZ+side*.052,0,facing,Math.atan2(dy,dx)-Math.PI/4]);
      screws.push([dx,fanY+dy,fanZ+side*.136,0,facing,dx+dy*.4,.85]);
    }
    const rotor=new THREE.Group();
    const mount=new THREE.Group();model.add(mount);mount.add(rotor);
    mount.position.set(0,fanY,fanZ);mount.rotation.y=facing;
    copies(rotor,blade,enamel,Array.from({length:9},(_,i)=>[0,0,0,0,0,TAU*i/9]));
    copies(rotor,hub,graphite,[[0,0,0]]);
    copies(rotor,trim,copper,[[0,0,.102]]);
    rotors.push(rotor);
  }
  copies(model,new THREE.BoxGeometry(.89,.072,.055),graphite,struts);
  copies(model,frame,graphite,frames);
  copies(model,new THREE.TorusGeometry(1.028,.019,8,48),copper,rims);
  copies(model,pad,rubber,pads);
  addScrewHeads(model,screws);
  return rotors;
}

// Low-profile top-flow cooler. Air enters along Y and escapes between the upright fins.
export function buildDowndraftCooler(box,x,z,lidY){
  const contact=box(x,lidY+.09,z,1.68,.18,1.56,0xc98859,true);
  const model=new THREE.Group();contact.parent.add(model);
  model.name='cpu-top-flow-cooler';model.position.set(x,lidY,z);
  const frame=metal(0x273b40,.28,.43),nickel=metal(0xc0c8c4,.56,.34);
  const copper=metal(0xca8756,.52,.32), rubber=metal(0x1d2c30,.04,.72);
  const rows=n=>Array.from({length:n},(_,i)=>i);
  const fins=polygon([[-1.85,.25],[-1.72,.18],[1.70,.18],[1.85,.30],[1.85,.69],[1.72,.81],[-1.74,.81],[-1.85,.70]]);
  // Each fin spans X; two pressed pipes weave through the stack on their way to the base.
  const radiator=new THREE.Group();model.add(radiator);radiator.rotation.y=Math.PI/2;
  copies(radiator,plate(fins,.043,.007),nickel,rows(27).map(i=>[0,0,(i-13)*.129]));
  for(const side of [-1,1]){
    const pipe=new THREE.CatmullRomCurve3([
      [-.57,.13,-.63],[-.96,.13,-.85],[-1.44,.24,-1.63],[-1.44,.46,-1.87],
      [-1.35,.55,-1.66],[-1.35,.55,1.56],[-1.25,.55,1.86],[-.94,.55,1.88],[-.84,.55,1.58],[-.84,.55,-1.68]
    ].map(([px,y,pz])=>new THREE.Vector3(side*px,y,pz)),false,'centripetal');
    copies(radiator,new THREE.TubeGeometry(pipe,64,.079,10,false),copper,[[0,0,0]]);
  }

  const rim=polygon([[-1.52,-1.88],[1.52,-1.88],[1.88,-1.52],[1.88,1.52],[1.52,1.88],[-1.52,1.88],[-1.88,1.52],[-1.88,-1.52]]);
  const hole=new THREE.Path();hole.absarc(0,0,1.67,0,TAU,true);rim.holes.push(hole);
  copies(model,plate(rim,.25,.024),frame,[[0,.88,0,-Math.PI/2]]);
  copies(model,new THREE.TorusGeometry(1.705,.021,8,64),nickel,[[0,1.15,0,-Math.PI/2]]);
  const mounts=[];
  for(const dx of [-1.55,1.55])for(const dz of [-1.55,1.55])mounts.push([dx,1.162,dz,-Math.PI/2,0,dx*.45]);
  copies(model,new THREE.CylinderGeometry(.107,.133,.69,12),nickel,mounts.map(([a,,b])=>[a,.535,b]));
  copies(model,new THREE.CylinderGeometry(.18,.20,.18,16),rubber,mounts.map(([a,,b])=>[a,.105,b]));
  copies(model,new THREE.CylinderGeometry(.236,.21,.08,12),rubber,mounts.map(([a,y,b])=>[a,y-.025,b]));
  addScrewHeads(model,mounts.map(([a,y,...rest])=>[a,y+.032,...rest]));
  const angles=rows(4).map(i=>Math.PI/4+i*TAU/4);
  copies(model,new THREE.BoxGeometry(1.68,.076,.10),frame,angles.map(a=>[.91*Math.cos(a),.86,.91*Math.sin(a),0,-a,0]));
  const rotor=new THREE.Group();model.add(rotor);rotor.name='cpu-downdraft-rotor';
  rotor.position.y=1.01;
  // Reuse the laboratory's twisted airfoil. Its local spin axis points up after mounting.
  const blade=sweptBlade();blade.scale(1.66,1.66,1.1);blade.rotateX(-Math.PI/2);
  const enamel=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.34,metalness:.19});
  copies(rotor,blade,enamel,rows(9).map(i=>[0,0,0,0,i*TAU/9]));
  copies(rotor,new THREE.CylinderGeometry(.451,.43,.24,40),frame,[[0,.023,0]]);
  copies(rotor,new THREE.CylinderGeometry(.32,.37,.042,40),nickel,[[0,.157,0]]);
  copies(rotor,new THREE.TorusGeometry(.21,.014,6,32),copper,[[0,.182,0,-Math.PI/2]]);
  const wire=new THREE.CatmullRomCurve3([[1.81,1.0,-.70],[2.11,.90,-.63],[2.37,.19,-.69],
    [2.59,-.49,-.63],[2.85,-.76,-.58],[3.23,-.95,-.26]].map(v=>new THREE.Vector3(...v)));
  copies(model,new THREE.TubeGeometry(wire,36,.059,10,false),rubber,[[0,0,0]]);
  const plugX=x+3.4,plugZ=z+.06;
  box(plugX,lidY-1.18,plugZ,.54,.22,.34,0xd1cbb4);
  box(plugX,lidY-1.045,plugZ,.43,.105,.26,0x38444a);
  for(let i=0;i<4;i++){
    const pin=(i-1.5)*.079;
    const lead=new THREE.CatmullRomCurve3([[3.23+pin*.24,-.95,-.26],[3.32+pin,-.93,-.13],[3.4+pin,-.99,.02]]
      .map(v=>new THREE.Vector3(...v)));
    copies(model,new THREE.TubeGeometry(lead,8,.019,6,false),metal([0x39474a,0xc7a65d,0x718c73,0x4a7e85][i],.06,.54),[[0,0,0]]);
  }
  // One solid envelope supports the player across the intake opening.
  box(x,lidY+.68,z,3.74,1.03,3.74,frame,true).visible=false;
  return rotor;
}
