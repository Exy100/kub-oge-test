import * as T from '../vendor/three.module.js';

// One linear mask atlas: emitter dies, fluted amber lens, glass glints and spill.
export function cipherLampMaterial(optics,side){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{optics:{value:optics},side:{value:side},time:{value:0}},
    vertexShader:`
      varying vec2 lampUV;
      void main(){
        lampUV=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`
      uniform sampler2D optics;
      uniform float side,time;
      varying vec2 lampUV;
      void main(){
        vec4 mask=texture2D(optics,lampUV);
        float rightLamp=step(0.0,side);
        float phase=time*mix(1.48,2.07,rightLamp)+rightLamp*2.3;
        float breath=0.5+0.5*sin(phase+0.48*sin(phase*0.61));
        float across=(lampUV.x-0.5)*side;
        float sweep=0.5+0.5*cos(phase+3.8*across);
        float power=0.18+0.97*sweep*sweep;
        vec3 color=vec3(0.36,0.12,0.006)*(0.60+0.40*breath);
        color+=mask.g*vec3(0.82,0.48,0.031);
        color+=mask.r*power*vec3(1.52,1.29,0.31);
        color+=mask.b*vec3(0.68,0.49,0.22);
        float lens=smoothstep(0.32,0.85,mask.a);
        vec3 spill=vec3(1.0,0.55,0.05);
        gl_FragColor=vec4(mix(spill,color,lens),mask.a*mix(0.45+0.55*breath,1.0,lens));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}
