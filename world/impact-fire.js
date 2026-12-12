import * as THREE from '../vendor/three.module.js';

// One camera-facing sheet per vent. Three overlapping tongues curl upwards at
// different speeds, sharing a bright foot and a translucent outer envelope.
function flameMaterial(){
  return new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{clock:{value:0}},
    vertexShader:`
      varying vec2 flame;
      varying float phase;
      void main(){
        flame=vec2(uv.x*2.-1.,uv.y*1.7-.35);
        phase=float(gl_InstanceID)*5.37;
        vec4 anchor=modelViewMatrix*instanceMatrix[3];
        float height=instanceMatrix[1].y;
        float width=instanceMatrix[0].x;
        // Foreshorten the plume when looking down from above.
        float lift=length(modelViewMatrix[1].xy);
        anchor.xy+=vec2(flame.x*width,flame.y*height*mix(.48,1.,lift));
        gl_Position=projectionMatrix*anchor;
      }`,
    fragmentShader:`
      uniform float clock;
      varying vec2 flame;
      varying float phase;

      float tongue(vec2 p,float angle,float lean,float width,float height){
        float h=clamp(p.y/height,0.,1.);
        float curl=sin(h*8.-angle)+.43*sin(h*15.-angle*1.62);
        float axis=h*lean+curl*(.024+.091*h);
        float radius=width*(1.-h)*(.83+.17*sin(h*17.-angle*1.3));
        float foot=p.y+.06-1.5*p.x*p.x;
        return min(min(foot,height-p.y),radius-abs(p.x-axis));
      }

      void main(){
        float t=clock*5.2+phase;
        vec2 p=flame;
        p.x-=p.y*(.13*sin(t*.54)+.08*sin(t*.31+phase));
        float mainFlame=tongue(p,t,.08,.34,.97+.11*sin(t*.87));
        float left=tongue(p+vec2(.16,0.),t*1.14+.8,-.17,.21,.49+.16*sin(t));
        float right=tongue(p-vec2(.16,0.),t*.92+1.5,.24,.18,.57+.15*cos(t*1.2));
        float edge=max(mainFlame,max(left,right));
        float blur=.012+min(.035,.58*fwidth(edge));
        float body=smoothstep(-blur,blur,edge);
        float heat=max(0.,edge*3.7+.24-.48*p.y);
        vec3 color=mix(vec3(1.,.042,.009),vec3(1.,.45,.028),smoothstep(.02,.57,heat));
        color=mix(color,vec3(1.,.96,.53),smoothstep(.49,.92,heat));
        vec2 glow=vec2(flame.x,flame.y-.22);
        float halo=.43*exp(-5.*dot(glow,glow))*(1.-smoothstep(.72,1.,abs(flame.x)));
        float fringe=.46*smoothstep(-.11,0.,edge);
        float alpha=max(body,fringe+halo)*smoothstep(-.16,-.035,p.y);
        gl_FragColor=vec4(mix(vec3(1.,.094,.008),color,body),alpha);
        #include <colorspace_fragment>
      }`,
  });
}

// Evaluate local falloff on the existing surfaces so the glow follows the
// facets of each rock without extra scene lights.
function reflectFire(material,vents){
  material.onBeforeCompile=shader=>{
    shader.uniforms.vents={value:vents};
    shader.vertexShader='varying vec3 bedPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 localPoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        localPoint=instanceMatrix*localPoint;
      #endif
      bedPosition=(modelMatrix*localPoint).xyz;
    `);
    shader.fragmentShader=`
      varying vec3 bedPosition;
      uniform vec4 vents[${vents.length}];
    `+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float warmth=0.;
      for(int i=0;i<${vents.length};i++){
        vec3 d=bedPosition-vents[i].xyz;
        float falloff=max(0.,1.-dot(d,d)*.72);
        warmth+=vents[i].w*falloff*falloff;
      }
      totalEmissiveRadiance+=vec3(.86,.135,.009)*warmth*(.22+2.*diffuseColor.rgb);
    `);
  };
}

function noise(t,seed){
  const tick=Math.floor(t), f=t-tick;
  function value(i){return THREE.MathUtils.euclideanModulo(Math.sin(i*21.71+seed)*43875.219,1)}
  return THREE.MathUtils.lerp(value(tick),value(tick+1),f*f*(3-2*f));
}

export function impactFire(root,sites,surfaces){
  const vents=sites.map(p=>new THREE.Vector4(p.x,p.y,p.z,0));
  for(const surface of surfaces)reflectFire(surface,vents);
  const cinders=[[-.095,.015,.073,.039],[.016,.045,.083,.046],[.092,-.041,.061,.03]];
  const coal=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),new THREE.MeshBasicMaterial(),sites.length*cinders.length);
  const fire=new THREE.InstancedMesh(new THREE.PlaneGeometry(),flameMaterial(),sites.length);
  const perSite=5;
  const sparks=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),new THREE.MeshBasicMaterial(),sites.length*perSite);
  fire.name='meteor-flames';
  coal.name='meteor-embers';
  sparks.name='meteor-sparks';
  fire.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const pose=new THREE.Object3D(),tint=new THREE.Color();
  const dark=new THREE.Color(0x681302),hot=new THREE.Color(0xff8926);
  const seed=Math.random()*1000;
  sites.forEach((point,i)=>{
    cinders.forEach(([x,z,r,h],j)=>{
      const index=i*cinders.length+j;
      pose.position.set(point.x+x,point.y,point.z+z);
      pose.rotation.set(.14,index*2.4,.13);
      pose.scale.set(r,h,r*.86);
      pose.updateMatrix();
      coal.setMatrixAt(index,pose.matrix);
      coal.setColorAt(index,dark);
    });
  });
  for(let j=0;j<sparks.count;j++)sparks.setColorAt(j,tint.setHex(j%3===0?0xff9936:0xffe588));
  coal.instanceColor.setUsage(THREE.DynamicDrawUsage);
  root.add(coal,fire);
  fire.add(sparks);
  coal.computeBoundingSphere();
  fire.boundingSphere=coal.boundingSphere.clone();
  fire.boundingSphere.radius+=2;
  sparks.boundingSphere=fire.boundingSphere;

  function update(seconds,reduced){
    const t=reduced?0:seconds;
    fire.material.uniforms.clock.value=t;
    sparks.visible=!reduced;
    sites.forEach((point,i)=>{
      const key=seed+i*57.3;
      const heat=THREE.MathUtils.smoothstep(noise(t*.52+i*.87,key),.18,.79);
      const flutter=noise(t*3.6,key+31);
      const intensity=.22+.78*heat;
      const size=.12+intensity*(.62+.36*flutter);
      vents[i].w=fire.visible?intensity*(.65+.35*flutter):0;
      pose.position.copy(point);
      pose.rotation.set(0,0,0);
      pose.scale.set(.29+.37*intensity,size,1);
      pose.updateMatrix();
      fire.setMatrixAt(i,pose.matrix);
      for(let j=0;j<cinders.length;j++){
        const glow=intensity*(.64+.26*Math.sin(t*4+key+j*2));
        coal.setColorAt(i*cinders.length+j,tint.copy(dark).lerp(hot,glow));
      }
      if(reduced)return;
      for(let j=i*perSite;j<(i+1)*perSite;j++){
        const cycle=t*(.72+.09*(j%perSite))+j*.618+seed;
        const age=cycle%1, angle=j*2.4+Math.floor(cycle)*1.7;
        const drift=.09+.39*age;
        const radius=(.009+.016*intensity)*Math.sin(age*Math.PI);
        pose.position.set(point.x+drift*Math.cos(angle+age*2),point.y+.13+age*(1.16+.37*Math.sin(angle)+.32*Math.cos(j)),
          point.z+drift*Math.sin(angle+age*2));
        pose.rotation.set(.3*Math.cos(angle),angle,.42*Math.sin(angle));
        pose.scale.set(radius,radius*2.1,radius);
        pose.updateMatrix();
        sparks.setMatrixAt(j,pose.matrix);
      }
    });
    coal.instanceColor.needsUpdate=true;
    fire.instanceMatrix.needsUpdate=true;
    sparks.instanceMatrix.needsUpdate=!reduced;
  }
  update(0,true);
  return update;
}
