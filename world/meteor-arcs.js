import * as THREE from '../vendor/three.module.js';

// Ribbons face the camera so the bright filament and its violet fringe stay
// legible edge-on. All paths share one draw call and the scene's depth test.
export function meteorArcs(root,x,z,tip,fragments){
  const position=[], tangent=[], ribbon=[], timing=[], index=[];
  const routes=[
    [tip,fragments[0],[0,1.05,.9]],
    [fragments[1],fragments[3],[.85,.15,.78]],
    [fragments[2],fragments[0],[-.76,.12,.54]],
    [fragments[1],tip,[.55,.82,.7]],
  ];
  function strip(points,slot,start,end,width){
    const base=position.length/3;
    points.forEach((p,i)=>{
      const t=i/(points.length-1);
      const direction=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(i-1,0)]).normalize();
      for(const side of [-1,1]){
        position.push(p.x,p.y,p.z);
        tangent.push(direction.x,direction.y,direction.z);
        ribbon.push(side,width*(1-.50*t));
        timing.push(slot,THREE.MathUtils.lerp(start,end,t));
      }
      if(i){
        const a=base+2*i-2;
        index.push(a,a+1,a+2,a+2,a+1,a+3);
      }
    });
  }
  routes.forEach(([a,b,bow],slot)=>{
    const points=[];
    for(let i=0;i<=13;i++){
      const t=i/13, arch=Math.sin(Math.PI*t);
      const p=a.clone().lerp(b,t);
      p.x+=arch*(bow[0]+.20*Math.sin(i*5+slot));
      p.y+=arch*(bow[1]+.18*Math.cos(3.9*i-slot));
      p.z+=arch*(bow[2]+.13*Math.sin(i*2.8+slot));
      points.push(p);
    }
    strip(points,slot,0,1,.058);
    const junction=points[6], split=[];
    for(let i=0;i<=4;i++){
      const t=i/4;
      const p=junction.clone().lerp(points[10],t);
      p.y+=.45*t+.10*Math.sin(i*3.7);
      p.z+=.32*t;
      split.push(p);
    }
    strip(split,slot,6/13,.83,.033);
  });
  const geometry=new THREE.BufferGeometry();
  for(const [name,values,size] of [['position',position,3],['tangentPath',tangent,3],['ribbon',ribbon,2],['timing',timing,2]])
    geometry.setAttribute(name,new THREE.Float32BufferAttribute(values,size));
  geometry.setIndex(index);
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    uniforms:{seconds:{value:0}},
    vertexShader:`
      attribute vec3 tangentPath;
      attribute vec2 ribbon,timing;
      varying vec2 arc;
      varying float slot;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        vec3 along=mat3(modelViewMatrix)*tangentPath;
        vec3 across=cross(along,normalize(-eye.xyz));
        eye.xyz+=across/max(.03,length(across))*ribbon.x*ribbon.y;
        arc=vec2(ribbon.x,timing.y);
        slot=timing.x;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform float seconds;
      varying vec2 arc;
      varying float slot;
      void main(){
        float age=seconds-2.*slot-.08;
        float wake=age-.44*arc.y;
        float envelope=smoothstep(0.,.28,wake)*(1.-smoothstep(.63,1.46,wake));
        float edge=abs(arc.x);
        float core=1.-smoothstep(.05,.34,edge);
        float alpha=(core+.42*(1.-smoothstep(.12,1.,edge))*(1.-core))*envelope;
        if(alpha<.006) discard;
        float glint=exp(-18.*(wake-.42)*(wake-.42));
        vec3 color=mix(vec3(.34,.07,.82),vec3(.68+.25*glint,.45+.37*glint,1.),core);
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='meteor-arcs';
  mesh.position.set(x,0,z);
  root.add(mesh);
  return (seconds,reduced)=>{material.uniforms.seconds.value=reduced ? .78 : seconds%8};
}
