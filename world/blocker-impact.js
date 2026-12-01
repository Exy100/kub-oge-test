import * as THREE from '../vendor/three.module.js';

const lifetime=.48;

// The contact and the chips stay at the strike point. The clamp follows the shell.
// The shell surface is sampled once per hit. Menus and both cameras then
// share the same burst, driven by the existing melee clock.
export function createBlockerImpact(scene){
  const root=new THREE.Group();
  root.name='blocker-shell-impact';root.visible=false;scene.add(root);
  const uniforms={age:{value:0},gentle:{value:0},variation:{value:0}};
  const common={uniforms,transparent:true,depthWrite:false,toneMapped:false};
  const stamp=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({...common,
    vertexShader:`
      uniform float age,gentle;
      varying vec2 p;
      void main(){
        p=position.xy;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        // Limit coverage at point-blank range in first person.
        center.xy+=p*min(.98,.32*max(.0,-center.z))*mix(1.,.53,gentle);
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
        vec3 ink=mix(vec3(.025,.25,.095),vec3(.09,.86,.30),rim+.52*echo);
        ink=mix(ink,vec3(.76,1.,.60),max(rivets,glint));
        float alpha=fade*max(.72*border,rim+.58*echo)+glint+rivets;
        gl_FragColor=vec4(ink,clamp(alpha*mix(1.,.72,gentle),0.,1.));
      }`}));
  root.add(stamp);

  // Square motes launched into the hemisphere facing the player. Their
  // velocities are in world space, so changing camera never flips their paths.
  const geometry=new THREE.BufferGeometry(),corners=[],seeds=[],indices=[];
  for(let i=0;i<10;i++){
    corners.push(-1,-1,0,1,-1,0,1,1,0,-1,1,0);
    seeds.push(i,i,i,i);const j=i*4;indices.push(j,j+1,j+2,j,j+2,j+3);
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(corners,3));
  geometry.setAttribute('seed',new THREE.Float32BufferAttribute(seeds,1));geometry.setIndex(indices);
  const chips=new THREE.Mesh(geometry,new THREE.ShaderMaterial({...common,
    vertexShader:`
      uniform float age,variation;
      attribute float seed;
      varying vec2 facet; varying float opacity,hot;
      void main(){
        float phase=seed*2.39996+variation;
        float speed=1.60+2.35*fract(seed*.618+.37);
        vec3 localDir=vec3(cos(phase),sin(phase),.3+.52*fract(seed*.43+.1));
        vec3 velocity=mat3(modelMatrix)*localDir*speed;
        float t=max(0.,age-.009*mod(seed,3.));
        vec3 world=modelMatrix[3].xyz+velocity*t;
        world.y-=1.75*t*t;
        vec4 eye=viewMatrix*vec4(world,1.);
        vec2 projected=(mat3(viewMatrix)*(velocity-vec3(0.,3.5*t,0.))).xy;
        vec2 axis=projected/max(.001,length(projected));
        float life=.20+.15*fract(seed*.73+.32);
        opacity=1.-smoothstep(life*.36,life,t);
        float scale=min(1.,max(.0,-eye.z)*1.1)*opacity;
        float extent=.026+.021*fract(seed*.31);
        eye.xy+=scale*extent*(axis*position.x+vec2(-axis.y,axis.x)*position.y);
        hot=mod(seed,3.);facet=position.xy;gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 facet;varying float opacity,hot;
      void main(){
        float edge=max(abs(facet.x),abs(facet.y));
        float a=1.-smoothstep(.82,1.,edge);
        vec3 tint=mix(vec3(.04,.43,.16),vec3(.33,.89,.26),hot*.5);
        tint=mix(vec3(.02,.28,.10),tint,1.-smoothstep(.59,.87,edge));
        float glint=1.-smoothstep(.25,.40,max(abs(facet.x+.20),abs(facet.y-.21)));
        tint=mix(tint,vec3(.80,1.,.65),glint);
        gl_FragColor=vec4(tint,a*opacity);
      }`}));
  chips.frustumCulled=false;root.add(chips);
  // One open octagonal sleeve. Two stepped green rails close from opposite
  // sides, interlock for a beat, then break into receding circuit segments.
  const cage=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,8,1,true),new THREE.ShaderMaterial({
    ...common,side:THREE.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec2 track;uniform float age;
      void main(){
        track=uv;
        float close=smoothstep(0.,.115,age);
        float release=smoothstep(.235,.48,age);
        vec3 pos=position;
        pos.xz*=1.58-.44*close+.30*release;
        pos.x*=.98;pos.z*=1.10;
        pos.y=.67+pos.y*1.45;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      varying vec2 track;uniform float age;
      void main(){
        float close=smoothstep(.0,.115,age),release=smoothstep(.235,.48,age);
        float y=track.y-.5;
        float tooth=abs(2.*fract(track.x*8.+.5)-1.);
        float notch=smoothstep(.54,.82,tooth);
        float height=.32-.17*close+.10*release;
        float edge=abs(y)-height+.077*notch;
        float aa=max(.004,fwidth(edge));
        float core=1.-smoothstep(.016,.016+aa,abs(edge));
        float lip=exp(-32.*abs(edge+.042));
        float bridge=(1.-smoothstep(.018,.09,tooth))*step(abs(y),height)*close;
        float d=abs(2.*fract(track.x+.5)-1.);
        float sweep=1.14*smoothstep(0.,.135,age)+.09;
        float reveal=1.-smoothstep(sweep-.10,sweep,d);
        float chase=exp(-17.*abs(d-sweep+.07));
        float dissolve=1.-smoothstep(.13,.99,release+.24*tooth);
        float light=core+.68*lip+.88*bridge;
        vec3 tint=y>=0.?vec3(.055,.78,.30):vec3(.32,.83,.19);
        vec3 ink=mix(tint,vec3(.66,1.,.54),clamp(.42*core+.67*chase+.34*bridge,0.,1.));
        float halo=exp(-16.*abs(edge));
        ink=mix(vec3(.025,.24,.09),ink,clamp(light+.28*chase,0.,1.));
        gl_FragColor=vec4(ink,reveal*dissolve*min(1.,light+.24*halo)*(gl_FrontFacing?1.:.3));
      }`}));
  cage.name='blocker-shell-clamp';cage.matrixAutoUpdate=false;cage.frustumCulled=false;
  root.add(cage);
  let target=null;
  const aim=new THREE.Vector3(),normal=new THREE.Vector3(),forward=new THREE.Vector3(0,0,1);
  const ray=new THREE.Raycaster();
  return {
    trigger(body,player){
      body.updateWorldMatrix(true,true);
      body.localToWorld(aim.set(0,.72,0));
      player.getWorldPosition(ray.ray.origin);ray.ray.origin.y+=1.44;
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
      chips.visible=cage.visible=!reduced;
      if(cage.visible){
        root.updateWorldMatrix(true,false);target.updateWorldMatrix(true,false);
        cage.matrix.copy(root.matrixWorld).invert().multiply(target.matrixWorld);
        cage.matrixWorldNeedsUpdate=true;
      }
    },
    clear(){root.visible=false;target=null},
    dispose(){root.removeFromParent();for(const mesh of [stamp,chips,cage]){mesh.geometry.dispose();mesh.material.dispose()}}
  };
}
