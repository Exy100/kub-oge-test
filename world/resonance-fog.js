import * as T from '../vendor/three.module.js';

// R is billow height, G is baked crest lighting, B is a seamless low-frequency flow field.
const sampleFog=`
  uniform sampler2D billows;
  uniform float drift, spread;
  vec3 cloud(vec2 p) {
    float radius=length(p);
    float curl=(2.2+.16*sin(.85*drift))*exp(-2.1*radius*radius)+.12*sin(drift*.7+radius*5.);
    vec2 swirl=mat2(cos(curl),-sin(curl),sin(curl),cos(curl))*p;
    vec2 flow=texture2D(billows,swirl*.32+vec2(.16,-.025*drift)).br;
    vec2 uv=swirl*(.59+.05*cos(radius*4.-drift))+(flow-.5)*.28;
    vec3 a=texture2D(billows,uv+vec2(.032,-.025)*drift).rgb;
    vec3 b=texture2D(billows,uv*1.57+vec2(.58,.31)+vec2(-.023,.014)*drift).rgb;
    return mix(a,b,.16);
  }
  float cover(vec2 p,float height) {
    vec2 q=abs(p);
    float edge=max(q.x,q.y)+.08*min(q.x,q.y)*min(q.x,q.y);
    return 1.-smoothstep(spread-.32,spread,edge+(.66-height)*.32);
  }
`;

export function buildResonanceFog(field,rows){
  const texture=new T.TextureLoader().load(new URL('../assets/meteor/resonance-billows.png',import.meta.url).href);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  const uniforms={billows:{value:texture},drift:{value:0},spread:{value:0},fade:{value:0},front:{value:0}};
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`${sampleFog}
      varying vec2 area;
      void main(){
        area=uv*2.-1.;
        vec3 c=cloud(area);
        float dome=exp(-2.2*dot(area,area));
        vec3 pos=position;
        pos.y+=cover(area,c.r)*(.025+.12*c.r+.25*dome);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`${sampleFog}
      uniform float fade,front;
      varying vec2 area;
      void main(){
        vec3 c=cloud(area);
        float radius=length(area);
        float mask=cover(area,c.r);
        float crown=exp(-2.9*radius*radius);
        float roll=smoothstep(.34,.85,c.r*.48+c.g*.52);
        vec3 color=mix(vec3(.010,.004,.067),vec3(.105,.042,.305),roll);
        color=mix(color,vec3(.61,.36,.88),roll*roll*(.13+.83*crown));
        float wave=1.-smoothstep(.015,.105,abs(radius-front));
        color+=vec3(.085,.04,.135)*smoothstep(.69,.89,c.g)*smoothstep(.5,.86,c.r);
        color+=vec3(.26,.15,.37)*wave*(1.-smoothstep(.15,1.12,front));
        gl_FragColor=vec4(color,fade*mask*(.87+.11*roll));
        #include <colorspace_fragment>
      }`
  });
  material.addEventListener('dispose',()=>texture.dispose());
  const mist=new T.Mesh(new T.PlaneGeometry(3,rows,48,48).rotateX(-Math.PI/2),material);
  mist.name='resonance-boiling-fog';mist.position.set(0,.08,rows/2);
  mist.visible=false;mist.raycast=()=>{};field.add(mist);
  return {mist,update(age,hold,reduced){
    mist.visible=age>=0 && age<hold;
    if(!mist.visible)return;
    uniforms.drift.value=reduced?0:age;
    uniforms.spread.value=reduced?1.06:.13+.93*T.MathUtils.smoothstep(age,0,.65);
    uniforms.front.value=reduced?2:age*2.8;
    uniforms.fade.value=T.MathUtils.smoothstep(age,0,reduced?.22:.10)*T.MathUtils.smoothstep(hold-age,0,.75);
  }};
}
