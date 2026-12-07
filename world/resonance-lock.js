import {Mesh, PlaneGeometry, ShaderMaterial} from '../vendor/three.module.js';
import {RESONANCE} from '../catalog/script-weapon.js?v=3';

// One camera-facing quad. Its bottom edge starts above the anchor in view
// space, so even a steep camera pitch cannot slide the X across the HP bar.
function makeLock(anchor,height){
  const material=new ShaderMaterial({
    transparent:true, depthWrite:false, toneMapped:false,
    uniforms:{closure:{value:1},strength:{value:1},split:{value:0},glint:{value:0}},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        vec4 view=modelViewMatrix*vec4(0.,0.,0.,1.);
        view.xy+=vec2(position.x*.98,.14+(position.y+.5)*.74);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform float closure,strength,split,glint;
      // Interlocking long and edge-on links, with a bevel across each rim.
      vec4 chain(vec2 point,float hand){
        vec2 axis=normalize(vec2(.8,hand*.6));
        vec2 q=vec2(dot(point,axis),dot(point,vec2(-axis.y,axis.x)));
        q.x=abs(q.x)-(1.-closure)*.19;
        vec4 ink=vec4(0.);
        for(int i=0;i<4;i++){
          float link=float(i);
          vec2 v=vec2(q.x-(.11+link*.198),q.y);
          float radius=mix(.047,.079,mod(link,2.));
          vec2 edge=vec2(v.x-clamp(v.x,-.069,.069),v.y);
          float d=length(edge)-radius;
          float aa=max(.004,fwidth(d));
          float mask=1.-smoothstep(.032-aa,.032+aa,abs(d));
          float bevel=clamp(1.-abs(d+.007)/.033,0.,1.);
          float shine=clamp(.5+.5*dot(edge/max(.001,length(edge)),vec2(-.54,.84)),0.,1.);
          float gleam=exp(-20.*abs(q.x-glint));
          vec3 color=mix(vec3(.18,.085,.29),vec3(.72,.46,.92),bevel);
          color+=vec3(.28,.36,.39)*shine*bevel*(.6+.7*gleam);
          float halo=.25*exp(-38.*max(0.,abs(d)-.027));
          ink.rgb+=vec3(.61,.39,1.)*halo*(1.-ink.a);
          ink.rgb=mix(ink.rgb,color,mask);
          ink.a=mix(ink.a+halo*(1.-ink.a),1.,mask);
        }
        return ink;
      }
      void main(){
        vec2 point=p*vec2(1.,.755);
        vec4 a=chain(point,1.),b=chain(point,-1.);
        float alpha=b.a+a.a*(1.-b.a);
        vec3 rgb=(b.rgb+a.rgb*(1.-b.a))/max(alpha,.001);
        vec2 halfGem=vec2(abs(point.x)-split,point.y);
        vec2 gem=vec2(sign(point.x)*halfGem.x,halfGem.y)/mix(.055,.19,closure);
        float cut=abs(gem.x)+abs(gem.y)*.80;
        float edge=max(.01,fwidth(cut));
        float facet=(1.-smoothstep(1.-edge,1.+edge,cut))*smoothstep(-.009,.002,halfGem.x);
        vec3 crystal=mix(vec3(.43,.18,.72),vec3(.95,.81,1.),
          clamp(.49+.25*sign(gem.y)+.16*sign(gem.x)+.1*(1.-cut),0.,1.));
        float ridge=1.-smoothstep(.015,.12,abs(abs(gem.x)-abs(gem.y)*.28));
        crystal+=vec3(.18,.20,.16)*(ridge+.45*(1.-smoothstep(.04,.16,abs(cut-.91))));
        rgb=mix(rgb,crystal,facet);
        alpha=max(alpha,facet);
        gl_FragColor=vec4(rgb,alpha*strength);
      }`,
  });
  const mark=new Mesh(new PlaneGeometry(),material);
  mark.name='resonance-cross-lock';mark.position.y=height;
  mark.frustumCulled=false;mark.raycast=()=>{};
  anchor.add(mark);
  return mark;
}

export function createResonanceLock(anchor,height=0){
  let mark=anchor.getObjectByName('resonance-cross-lock');
  if(mark)mark.visible=false;
  return function pose(remaining,reduced){
    if(remaining<=0){
      if(mark)mark.visible=false;
      return;
    }
    mark??=makeLock(anchor,height);
    mark.visible=true;
    const age=Math.max(0,RESONANCE.hold-remaining);
    const phase=reduced?1:Math.min(1,age/.22,remaining/.32);
    const u=mark.material.uniforms;
    u.closure.value=phase*phase*(3-2*phase);
    u.split.value=remaining<.32?.12*(1.-u.closure.value):0;
    u.strength.value=reduced?1:Math.min(1,.28+age*5,remaining*5);
    u.glint.value=reduced?-.4:(age%1.9)-.4;
  };
}
