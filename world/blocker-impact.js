import {chainGeometry,chainVaryings,chainFinish} from './blocker-chain.js?v=2';
import * as THREE from '../vendor/three.module.js';

const lifetime=.48;

// Shared by the links and the spark endpoints so they stay together during
// the wrap, the brief rebound, and the release.
const wrapPose=`
  uniform vec3 lead;
  vec3 approach(float age){
    return lead*(1.-smoothstep(0.,.105,age));
  }
  vec3 onChain(float phase,float lane,float age){
    float side=2.*lane-1.;
    float travel=abs(2.*fract(phase+lane*.5+.5)-1.);
    float local=max(0.,age-.045*travel);
    float pull=smoothstep(0.,.145,local),release=smoothstep(.29,.48,age);
    float snap=sin(3.14159*clamp((local-.12)/.11,0.,1.));
    float radius=1.51-.39*pull-.048*snap+.11*release;
    float angle=6.283185*phase+side*(.28*(1.-pull)-.056*snap+.08*release);
    float height=.68+side*(.37-.22*pull+.085*release)+.095*sin(angle*2.+.8*lane);
    return vec3(radius*sin(angle),height,1.10*radius*cos(angle));
  }
`;

// The contact stays at the strike point. The clamp follows the shell.
// The shell surface is sampled once per hit. Menus and both cameras then
// share the same burst, driven by the existing melee clock.
export function createBlockerImpact(scene){
  const root=new THREE.Group();
  root.name='blocker-shell-impact';root.visible=false;scene.add(root);
  const uniforms={age:{value:0},gentle:{value:0},variation:{value:0},lead:{value:new THREE.Vector3()}};
  const common={uniforms,transparent:true,depthWrite:false,toneMapped:false};
  const stamp=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({...common,
    vertexShader:`
      uniform float age,gentle;
      varying vec2 p;
      void main(){
        p=position.xy;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        // Limit coverage at point-blank range in first person.
        center.xy+=p*min(.98,.32*max(.0,-center.z))*mix(.54,.53,gentle);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      uniform float age,gentle;
      varying vec2 p;
      void main(){
        float t=clamp(age/.35,0.,1.);
        vec2 a=abs(p);
        float oct=max(max(a.x,a.y),.7071*(a.x+a.y));
        float r=mix(.15,.86,1.-pow(1.-t,3.));
        r=mix(r,.46,gentle);
        float edge=abs(oct-r);
        float aa=max(fwidth(oct),.005);
        float jaws=smoothstep(.13,.34,a.x/max(r,.01));
        float rim=(1.-smoothstep(.028,.028+aa,edge))*jaws;
        float echo=exp(-abs(oct-r*.78)*42.)*jaws;
        // Four square rivets slide into the corners of the impact seal.
        float spacing=mix(.22,.43,smoothstep(.0,.115,age));
        vec2 corner=abs(a-vec2(spacing));
        float box=max(corner.x,corner.y);
        float rivets=(1.-smoothstep(.044,.044+aa,box))*(1.-smoothstep(.11,.24,age))*(1.-gentle);
        float center=max(a.x,a.y);
        float glint=(1.-smoothstep(.045,.064+aa,center))*(1.-smoothstep(.025,.12,age));
        float fade=1.-smoothstep(.09,.34,age);
        float border=(1.-smoothstep(.060,.060+aa,edge))*jaws;
        vec3 ink=mix(vec3(.03,.19,.14),vec3(.20,.65,.42),rim+.52*echo);
        ink=mix(ink,vec3(.76,1.,.60),max(rivets,glint));
        float alpha=fade*max(.49*border,.77*rim+.30*echo)+glint+rivets;
        gl_FragColor=vec4(ink,clamp(alpha*mix(1.,.72,gentle),0.,1.));
      }`}));
  root.add(stamp);

  // Six short spark transfers in a single draw. Each one travels between two
  // moving links with a bright head and a tapered afterimage.
  const geometry=new THREE.BufferGeometry(),points=[],indices=[];
  for(let spark=0;spark<6;spark++){
    for(let step=0;step<=8;step++){
      const i=points.length/3;
      points.push(step/8,-1,spark,step/8,1,spark);
      if(step)indices.push(i-2,i-1,i,i,i-1,i+1);
    }
    // The travelling glint shares the trail mesh and its draw call.
    const i=points.length/3;
    points.push(2,-1,spark,3,-1,spark,2,1,spark,3,1,spark);
    indices.push(i,i+1,i+2,i+2,i+1,i+3);
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geometry.setIndex(indices);
  const sparks=new THREE.Mesh(geometry,new THREE.ShaderMaterial({...common,side:THREE.DoubleSide,forceSinglePass:true,
    vertexShader:`
      uniform float age,variation;varying vec2 ribbon;varying float flight,head;
      ${wrapPose}
      void main(){
        float id=position.z;
        flight=(age-.105-.027*mod(id,4.))/.105;
        head=step(1.5,position.x);
        float t=mix(position.x,clamp(flight,0.,1.),head);
        float phase=fract(id*.382+variation*.09);
        vec3 lo=onChain(phase,0.,age),hi=onChain(phase+.037,1.,age);
        float bow=4.*t*(1.-t);
        vec3 point=mix(lo,hi,t);
        point.xz+=normalize(point.xz)*(.082*bow);
        vec4 eye=modelViewMatrix*vec4(point,1.);
        vec2 path=(mat3(modelViewMatrix)*(hi-lo)).xy;
        vec2 across=vec2(-path.y,path.x)/max(.001,length(path));
        ribbon=mix(vec2(t,position.y),vec2((position.x-2.5)*2.,position.y),head);
        eye.xy+=mix(across*position.y*.039,ribbon*.065,head);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 ribbon;varying float flight,head;
      void main(){
        float trail=flight-ribbon.x;
        float width=abs(ribbon.y);
        float tail=smoothstep(-.10,.02,trail)*(1.-smoothstep(.03,.59,trail));
        float core=tail*(1.-smoothstep(.06,.44,width));
        float glow=tail*(1.-width*width);
        float star=max(0.,1.-abs(ribbon.x)*2.4-width)*max(0.,1.-width*abs(ribbon.x)*9.);
        float spark=star*smoothstep(-.05,.10,flight)*(1.-smoothstep(.78,1.14,flight));
        float light=mix(core,spark,head);
        gl_FragColor=vec4(mix(vec3(.20,.74,.44),vec3(.93,1.,.80),light),
          mix(max(core,.62*glow),spark,head));
      }`}));
  sparks.name='blocker-chain-sparks';sparks.frustumCulled=false;
  // Both loops catch the shell from opposite sides. The links tilt on
  // alternate axes, leaving real openings even when seen from the side.
  const perLoop=18;
  const cage=new THREE.Mesh(chainGeometry(perLoop*2),new THREE.ShaderMaterial({...common,
    vertexShader:`
      attribute float link;uniform float age;
      ${chainVaryings}
      ${wrapPose}
      void main(){
        float count=${perLoop.toFixed(1)},row=floor(link/count),side=row*2.-1.;
        float phase=(mod(link,count)+row*.5)/count;
        vec3 center=onChain(phase,row,age);
        vec3 radial=normalize(vec3(center.x,0.,center.z/1.10));
        vec3 tangent=vec3(radial.z,0.,-radial.x),up=vec3(0.,1.,0.);
        float tension=smoothstep(.08,.17,age)-smoothstep(.22,.32,age);
        float tilt=(mix(.24,1.19,mod(link,2.))+.14*tension)*side;
        mat3 basis=mat3(tangent,up*cos(tilt)+radial*sin(tilt),radial*cos(tilt)-up*sin(tilt));
        vec3 offset=basis*position*(6.283185*length(center.xz/vec2(1.,1.10))/count);
        vec3 pos=center+offset*vec3(1.,1.,1.10)+approach(age);
        eyeNormal=normalMatrix*(vec3(1.,1.,1./1.10)*(basis*normal));enamel=position;
        patina=.5+.5*sin(6.283185*phase+row*1.8);
        float dist=abs(2.*fract(phase+row*.5+.5)-1.);
        float front=1.18*smoothstep(0.,.143,age)+.07;
        reveal=smoothstep(dist-.11,dist+.06,front)*(1.-smoothstep(.29,.48,age+.069*dist));
        float wave=dist-((age-.105)*4.9)+position.x/count;
        pulse=exp(-9.*abs(wave))+.50*exp(-13.*abs(front-dist-.10));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }`,fragmentShader:chainFinish}));
  cage.name='blocker-shell-clamp';cage.matrixAutoUpdate=false;cage.frustumCulled=false;
  root.add(cage);cage.add(sparks);
  let target=null;
  const aim=new THREE.Vector3(),normal=new THREE.Vector3(),forward=new THREE.Vector3(0,0,1);
  const ray=new THREE.Raycaster();
  return {
    trigger(body,player){
      body.updateWorldMatrix(true,true);
      body.localToWorld(aim.set(0,.72,0));
      player.getWorldPosition(ray.ray.origin);ray.ray.origin.y+=1.44;
      // On distant hits, pay the last half-cell out toward the target before
      // the two loops close. Keep the contact flash anchored to the shell.
      const lead=uniforms.lead.value;
      lead.subVectors(ray.ray.origin,aim);lead.y=0;
      lead.setLength(.55*THREE.MathUtils.smoothstep(lead.length(),2,3));
      body.worldToLocal(lead.add(aim));lead.y-=.72;
      ray.ray.direction.subVectors(aim,ray.ray.origin);
      ray.far=ray.ray.direction.length()+.04;ray.ray.direction.normalize();
      const hit=ray.intersectObject(body,true)[0];
      normal.copy(ray.ray.direction).negate();
      root.position.copy(hit?.point??aim).addScaledVector(normal,.06);
      root.quaternion.setFromUnitVectors(forward,normal);
      uniforms.variation.value=(uniforms.variation.value+1.72)%(Math.PI*2);
      uniforms.age.value=0;target=body;root.visible=true;
    },
    update(dt,reduced){
      if(!root.visible)return;
      const age=uniforms.age.value+dt;
      root.visible=age<lifetime;
      if(!root.visible){target=null;return}
      uniforms.age.value=age;uniforms.gentle.value=Number(reduced);
      cage.visible=!reduced;
      sparks.visible=!reduced && age>.105 && age<.36;
      if(cage.visible){
        root.updateWorldMatrix(true,false);target.updateWorldMatrix(true,false);
        cage.matrix.copy(root.matrixWorld).invert().multiply(target.matrixWorld);
        cage.matrixWorldNeedsUpdate=true;
      }
    },
    clear(){root.visible=false;target=null},
    dispose(){root.removeFromParent();for(const mesh of [stamp,sparks,cage]){mesh.geometry.dispose();mesh.material.dispose()}}
  };
}
