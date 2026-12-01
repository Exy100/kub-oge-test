import * as THREE from '../vendor/three.module.js';

// The three layers share a clock. The floor stays beneath a hopping
// beetle; the visor signal follows its head and never covers the health bar.
export function createBugAlert(root,green){
  const group=new THREE.Group();group.name='bug-alert';root.add(group);
  const uniforms={age:{value:0},gentle:{value:0},tint:{value:new THREE.Color(green?0x88edac:0xffaa52)}};
  function plane(w,h,fragment){
    const mat=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide,
      vertexShader:'varying vec2 p;void main(){p=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 p;uniform vec3 tint;uniform float age,gentle;void main(){'+fragment+'}'});
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);group.add(mesh);return mesh;
  }
  const floor=plane(3.25,3.25,`
    vec2 a=abs(p);
    float oct=max(max(a.x,a.y),.7071*(a.x+a.y));
    float travel=1.-pow(1.-min(age/.49,1.),2.);
    float r=mix(.41,.96,travel),d=abs(oct-r);
    float aa=max(.003,fwidth(oct));
    float sectors=abs(cos(4.*atan(p.y,p.x+.00001)));
    float rim=(1.-smoothstep(.009,.009+aa,d))*smoothstep(.10,.31,sectors);
    float echo=exp(-63.*abs(oct-r+.06))*smoothstep(.67,.90,sectors);
    float ends=exp(-28.*d)*smoothstep(.86,1.,sectors);
    float inside=r-oct;
    float wake=smoothstep(0.,.018,inside)*(1.-smoothstep(.025,.13,inside));
    float tip=(1.-smoothstep(.013,.013+aa,d))*smoothstep(.87,.995,sectors);
    float fade=smoothstep(0.,.035,age)*(1.-smoothstep(.17,.51,age));
    float light=clamp(rim+.47*echo+.43*ends,0.,1.);
    vec3 color=mix(tint*.24,tint,light);
    gl_FragColor=vec4(mix(color,vec3(1.,.98,.85),tip*.93),fade*max(light,.34*wake));
  `);
  floor.rotation.x=-Math.PI/2;
  const visor=plane(1.72,.49,`
    vec2 a=abs(p);
    float read=smoothstep(.0,.105,age);
    float x=a.x-mix(.75-.14*read,.65,gentle);
    float d=abs(x-.23*abs(p.y));
    float aa=max(.012,fwidth(d));
    float slash=(1.-smoothstep(.027,.027+aa,d))*(1.-smoothstep(.5,.74,a.y));
    float glow=exp(-17.*d)*(1.-smoothstep(.32,.79,a.y));
    float fade=smoothstep(0.,.045,age)*(1.-smoothstep(.19,.49,age));
    gl_FragColor=vec4(mix(tint,vec3(1.,.98,.83),slash*.77),fade*(slash+.32*glow)*mix(1.,.63,gentle));
  `);
  visor.position.set(0,green?1.10:.92,.71);
  // Six swept ribbons in a single draw. Their tips climb around the shell,
  // leaving a tapered afterglow. Each pair starts a few frames apart.
  const points=[],coords=[],indices=[];
  for(let i=0;i<6;i++){
    const angle=(i+.25)*Math.PI/3,base=points.length/3;
    for(let j=0;j<=8;j++){
      const t=j/8,turn=angle+t*.31,radius=.79+.31*t;
      for(const side of [-1,1]){
        const width=.039*side;
        points.push(radius*Math.sin(turn)+width*Math.cos(turn),
          .10+t*(i%2?.97:.70),radius*Math.cos(turn)-width*Math.sin(turn));
        coords.push(side,t+i*2);
      }
      if(j)indices.push(base+2*j-2,base+2*j-1,base+2*j,base+2*j,base+2*j-1,base+2*j+1);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(coords,2));geometry.setIndex(indices);
  const sparks=new THREE.Mesh(geometry,new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    side:THREE.DoubleSide,toneMapped:false,
    vertexShader:'varying vec2 ribbon; void main(){ribbon=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec2 ribbon; uniform vec3 tint;uniform float age;
      void main(){
        float strand=floor(ribbon.y*.5),t=ribbon.y-strand*2.;
        float phase=clamp((age-.043-.023*mod(strand,3.))/.33,0.,1.26);
        float tail=phase-t;
        float trail=smoothstep(-.04,.025,tail)*(1.-smoothstep(.04,.55,tail));
        float head=(1.-smoothstep(.015,.1,abs(tail)))*(1.-smoothstep(.10,1.,abs(ribbon.x)));
        float taper=1.-smoothstep(.06,1.,abs(ribbon.x)/max(.25,trail));
        float opacity=(1.-smoothstep(.31,.48,age))*smoothstep(0.,.08,t)*max(head,trail*taper);
        gl_FragColor=vec4(mix(tint,vec3(1.,1.,.91),head),opacity);
      }`}));
  group.add(sparks);
  let away=1,age=1;
  group.visible=false;
  function clear(){away=age=1;group.visible=false}
  return {clear,update(near,dt,reduced){
    if(dt<=0)return;
    if(near && away>=.35)age=0;
    away=near?0:away+dt;
    age+=dt;
    group.visible=age<.51;
    if(!group.visible)return;
    uniforms.age.value=age;uniforms.gentle.value=Number(reduced);
    sparks.visible=floor.visible=!reduced;floor.position.y=.052-root.position.y;
  }};
}
