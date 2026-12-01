import * as THREE from '../vendor/three.module.js';

const lifetime=.35;

// One billboard for the contact and one batched mesh for the flying metal.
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
        center.xy+=p*min(.60,.22*max(.0,-center.z))*mix(1.,.66,gentle);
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
        float copper=(1.-smoothstep(.024,.024+aa,edge))*(1.-smoothstep(.03,.13,a.x));
        // Opposing jaws leave a gap at the top and bottom of the expanding stamp.
        float jaws=smoothstep(.13,.34,a.x/max(r,.01));
        float rim=(1.-smoothstep(.022,.022+aa,edge))*jaws;
        float echo=exp(-abs(oct-r*.77)*54.)*jaws;
        vec2 cut=mat2(.89,-.456,.456,.89)*p;
        float slash=max(0.,1.-abs(cut.x)/.73-abs(cut.y)/.047);
        float glint=max(slash,max(0.,1.-abs(cut.x)/.045-abs(cut.y)/.35));
        glint*=1.-smoothstep(.02,.105,age);
        // Two notched electrical filaments race outwards along the strike.
        // The path stays coherent between frames, even at low frame rates.
        float u=abs(cut.x);
        float reach=.27+.55*smoothstep(.0,.095,age);
        float zig=(1.-abs(2.*fract(u*4.6+.16)-1.))*min(1.,u*9.);
        float wireDistance=abs(cut.y-sign(cut.x)*(.12*zig-.045)*min(1.,u*9.));
        float wire=(1.-smoothstep(.009,.009+aa,wireDistance))
          *smoothstep(.04,.16,u)*(1.-smoothstep(reach-.08,reach,u))
          *(1.-smoothstep(.065,.18,age))*(1.-gentle);
        float fade=1.-smoothstep(.09,.34,age);
        float alpha=fade*(rim+.46*echo+.65*copper)+glint+wire;
        vec3 ink=mix(vec3(.10,.86,.99),vec3(1.,.63,.26),copper);
        ink=mix(ink,vec3(1.,.96,.78),max(glint,wire*.78));
        gl_FragColor=vec4(ink,clamp(alpha*mix(1.,.72,gentle),0.,1.));
      }`}));
  root.add(stamp);

  // Tapered slivers launched into the hemisphere facing the player. Their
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
        float speed=1.25+1.8*fract(seed*.618+.37);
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
        eye.xy+=scale*(axis*position.x*(.032+.032*fract(seed*.31))+
          vec2(-axis.y,axis.x)*position.y*.013);
        hot=mod(seed,3.);facet=position.xy;gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 facet;varying float opacity,hot;
      void main(){
        float width=1.-abs(facet.x);
        float a=1.-smoothstep(width-.14,width+.04,abs(facet.y));
        vec3 tint=hot<.5?vec3(.26,.90,1.):vec3(1.,.57,.19);
        tint=mix(tint,vec3(1.,.96,.75),.65*step(0.,facet.y));
        gl_FragColor=vec4(tint,a*opacity);
      }`}));
  chips.frustumCulled=false;root.add(chips);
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
      root.visible=true;
    },
    update(age,reduced){
      if(!root.visible)return;
      root.visible=age>=0 && age<lifetime;
      uniforms.age.value=age;uniforms.gentle.value=Number(reduced);
      chips.visible=!reduced;
    },
    clear(){root.visible=false},
    dispose(){root.removeFromParent();for(const mesh of [stamp,chips]){mesh.geometry.dispose();mesh.material.dispose()}}
  };
}
