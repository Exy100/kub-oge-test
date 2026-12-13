import * as T from '../vendor/three.module.js';

const {smoothstep}=T.MathUtils;
const reach=3.8,cosine=.45,angle=Math.acos(cosine),windup=1.2,lock=.5;

export function inGuardSector(dx,dy,dz,yaw){
  const d=Math.hypot(dx,dz);
  return d>.01 && d<reach && Math.abs(dy)<1.8 && Math.sin(yaw)*dx+Math.cos(yaw)*dz>d*cosine;
}

// Rendering is outside the hit-test body. The fan and the hit share one aperture and heading.
function field(root){
  const group=new T.Group();group.name='anti-av-field';root.add(group);
  const point=(r,a,h=0)=>[Math.sin(a)*r,h,Math.cos(a)*r];
  function draw(name,paint){
    const positions=[];
    function quad(a,b,c,d){positions.push(...a,...b,...c,...a,...c,...d)}
    function arc(r1,r2,h1=0,h2=0,span=angle){
      for(let i=0;i<48;i++){
        const a=span*(i/24-1),b=span*((i+1)/24-1);
        quad(point(r1,a,h1),point(r1,b,h1),point(r2,b,h2),point(r2,a,h2));
      }
    }
    paint(arc,quad);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({transparent:true,depthWrite:false,
      side:T.DoubleSide,toneMapped:false}));
    mesh.name='anti-av-'+name;mesh.visible=false;group.add(mesh);
    return mesh;
  }
  const zone=draw('zone',arc=>arc(.61,reach));
  const border=draw('warning',(arc,quad)=>{
    arc(reach-.055,reach);
    for(const s of [-1,1]){
      const a=s*angle,b=s*(angle-.019);
      quad(point(.64,a),point(reach,a),point(reach,b),point(.64,b));
    }
    for(let k=-12;k<=12;k++){
      const a=k*angle/13,r=k%3?3.63:3.5;
      quad(point(r,a-.008),point(3.71,a-.008),point(3.71,a+.008),point(r,a+.008));
    }
    for(const z of [1.39,1.87,2.35])for(const s of [-1,1]){
      quad([0,0,z],[s*.32,0,z-.19],[s*.32,0,z-.08],[0,0,z+.11]);
    }
  });
  const wake=draw('wave',arc=>{
    arc(.88,1,.09,.12);arc(.965,1,.12,.68);arc(.82,.84,.31,.33);
  });
  const rim=draw('wave-rim',arc=>{
    arc(.985,1,.68,.72);arc(.967,.977,.19,.23);arc(.895,.925,.42,.46);
  });
  // The quick shield strike runs straight ahead. Its leading edge reaches four cells at contact.
  const slap=draw('bash',arc=>{
    arc(.944,1,.48,.63,.33);arc(.987,1,.63,.725,.33);arc(.889,.924,.35,.39,.33);
  });
  slap.material.color.setHex(0x6efaff);
  group.position.y=.066;
  return (charge,locked,age,reduced,stroke,progress)=>{
    const shock=age<.38,quick=stroke>0 && !charge && !shock;
    zone.visible=border.visible=charge>0 || shock;
    if(zone.visible){
      zone.material.color.setHex(locked || shock?0xff4820:0xff9d1c);
      zone.material.opacity=shock?(reduced?.19:.39)*(1-age/.38):.075+.12*charge;
      border.material.color.setHex(shock?0xfff1ad:locked?0xff4019:0xffb426);
      border.material.opacity=shock?1-age/.38:.61+.38*charge;
    }
    slap.visible=!reduced && quick;
    if(slap.visible){
      const f=smoothstep(progress,.67,1);
      slap.scale.set(1.4+1.3*f,1,1.06+2.94*f);
      slap.material.opacity=.75*f*(1-smoothstep(progress,1,1.41));
    }
    rim.visible=wake.visible=!reduced && shock;
    if(rim.visible){
      const u=Math.min(1,age/.28);
      const radius=.98+(reach-.98)*(1-(1-u)**2);
      rim.scale.set(radius,1,radius);wake.scale.copy(rim.scale);
      wake.material.color.setHex(0xff5b16);
      rim.material.color.setHex(0xfff8c5);
      rim.material.opacity=1-smoothstep(age,.21,.38);
      wake.material.opacity=rim.material.opacity*.46;
    }
  };
}

export function guardPulse(root,pose,sound){
  const draw=field(root);
  let primed=false,blockedUntil=-1,released=-Infinity;
  function cancel(clock){
    if(clock!=null && clock%5>=5-windup)blockedUntil=clock-clock%5+5;
    primed=false;released=-Infinity;
    sound.charge.stop();sound.bash.stop();
    draw(0,false,Infinity,false,0);
  }
  function step(e,dx,dz,dt,cycle,swinging){
    const d=Math.hypot(dx,dz),phase=e.clock%5;
    if(e.hold && (primed || Number.isFinite(released)))cancel(e.clock);
    const muted=e.hold || e.clock<blockedUntil;
    const fire=cycle && dt>0 && !muted && e.clock-phase>blockedUntil;
    if(fire){
      released=e.clock;
      sound.charge.stop();sound.burst(d);
    }
    const age=e.clock>=released?e.clock-released:Infinity;
    const charging=!muted && phase>=5-windup;
    if(charging && !primed && dt>0)sound.charge(d);
    if(dt>0)primed=charging;
    const locked=charging && phase>=5-lock;
    if(!e.hold && !locked && age>.40 && d<5 && dt>0){
      const delta=Math.atan2(dx,dz)-root.rotation.y;
      root.rotation.y+=T.MathUtils.clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-10*dt,10*dt);
    }
    const charge=charging?smoothstep(phase,5-windup,5-.12):0;
    return {fire,locked,age,charge,melee:!muted && age>.54 && phase<5-windup-(swinging?0:.46)};
  }
  function animate(e,state,stroke,reduced,progress){
    const {charge,age,locked}=state;
    pose(e.clock,charge,age,stroke,reduced,e.hold>0);
    draw(charge,locked,age,reduced,stroke,progress);
  }
  return {step,animate,cancel};
}
