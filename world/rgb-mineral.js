import * as T from '../vendor/three.module.js';

export const RGB_CYCLE_SECONDS=5;

function cutBlock(cobalt){
  // The small notches along the footprint break up the silhouette of the sawn stone.
  const outline=cobalt
    ? [[-.97,-.56],[-.77,-.75],[.80,-.75],[.99,-.51],[.96,.52],[.79,.73],[-.78,.76],[-.99,.54]]
    : [[-.98,-.64],[-.83,-.80],[.73,-.78],[.98,-.57],[.94,.59],[.72,.79],[-.80,.76],[-.99,.53]];
  const shape=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,z)));
  const height=cobalt?.96:1.25;
  const geometry=new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:true,bevelSegments:1,
    bevelSize:cobalt?.12:.075,bevelThickness:cobalt?.12:.08,steps:1});
  geometry.translate(0,0,-height/2);
  geometry.rotateX(-Math.PI/2);
  const positions=geometry.getAttribute('position');
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
    const taper=cobalt?1.-.12*y:1.-.025*y;
    positions.setXYZ(i,x*taper,y+.032*x-.018*z,z*taper);
  }
  geometry.computeVertexNormals();
  geometry.scale(.245,.245,.245);
  return geometry;
}

export function createRgbMineral(cobalt){
  const material=new T.ShaderMaterial({
    defines:cobalt?{COBALT:1}:{},
    uniforms:{phase:{value:0}},
    vertexShader:`
      varying vec3 p,faceNormal,normalView,eye;
      void main(){
        p=position/.245;faceNormal=normal;
        normalView=normalMatrix*normal;
        vec4 view=modelViewMatrix*vec4(position,1.);
        eye=-view.xyz;gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec3 p,faceNormal,normalView,eye;
      uniform float phase;
      float hash(vec2 v){
        vec3 t=fract(vec3(v.xyx)*.1031);
        t+=dot(t,t.yzx+33.33);
        return fract((t.x+t.y)*t.z);
      }
      float noise(vec2 v){
        vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      // Travelling segments of primary colour. At each junction both arms
      // sample the same 3D position, even where a cut crosses a bevel.
      vec3 strip(float u){
        vec3 dist=abs(fract(u-vec3(0.,1./3.,2./3.)+.5)-.5);
        return 1.-smoothstep(vec3(.132),vec3(.20),dist);
      }
      void main(){
        vec3 n=normalize(normalView),e=normalize(eye);
        vec2 uv=p.xy+vec2(.61,-.47)*p.z;
        float cloud=noise(uv*3.7),chips=noise(uv*15.6);
        float drift=.15*sin(4.1*uv.x+1.5*p.z)+.18*(cloud-.5)+.066*(chips-.5);
        float across=p.y-.52*p.x+.32*p.z+drift;
        #ifdef COBALT
          across=.95*p.y+.40*p.x-.53*p.z+.18*abs(uv.x-.62)+drift*.56+.18;
        #endif
        float layer=floor(across+.41);
        float within=fract(across+.41);
        float trunk=min(within,1.-within);
        float fork=.62*p.x+.58*p.z-.35*p.y+.16*cloud+.23;
        float branch=abs(fract(fork+.57*layer)-.5);
        // Measure width along each visible face, including grazing cuts on top.
        float span=max(.00001,length(vec2(length(dFdx(p)),length(dFdy(p)))));
        vec3 face=normalize(faceNormal);
        #ifdef COBALT
          vec3 slope=vec3(.40,.95,-.53);
        #else
          vec3 slope=vec3(-.52,1.,.32);
        #endif
        float trunkSlope=length(cross(face,slope));
        float forkSlope=length(cross(face,vec3(.62,-.35,.58)));
        float seam=min(trunk/max(.24,trunkSlope),branch*mix(1.05,2.55,within)/max(.24,forkSlope));
        float width=.048+.029*cloud;
        float aa=clamp(.6*span,.002,.055);
        float channel=1.-smoothstep(width-aa,width+aa,seam);
        float border=smoothstep(width*.87,width+.046,seam);
        float fine=(chips-.5)*(1.-smoothstep(.04,.19,fwidth(uv.x)+fwidth(uv.y)));
        vec3 reflectDir=reflect(-e,n);
        float sky=clamp(.48+.5*reflectDir.y,0.,1.);
        float key=clamp(dot(n,normalize(vec3(-.45,.8,.65))),0.,1.);
        #ifdef COBALT
          float brush=noise(uv*vec2(11.,182.))-.5;
          brush*=1.-smoothstep(.001,.014,fwidth(uv.y));
          vec3 body=mix(vec3(.009,.014,.026),vec3(.041,.081,.152),sky);
          body+=vec3(.04,.062,.11)*smoothstep(.38,.68,sky)*(1.-smoothstep(.74,.94,sky));
          body+=vec3(.014,.018,.023)*fine+vec3(.033,.041,.051)*brush+.009*key;
          float pits=noise(uv*53.);
          body=mix(body,vec3(.11,.073,.047),smoothstep(.79,.98,pits)*smoothstep(.55,.8,cloud)*.66);
        #else
          float grain=abs(sin(8.*uv.x+3.2*p.y+4.5*cloud+.65*chips));
          float wisps=1.-smoothstep(.02,.20,grain);
          vec3 body=vec3(.954,.949,.936)*(.73+.21*key+.055*n.y);
          body-=vec3(.085,.084,.077)*wisps*(.4+.6*cloud);
          float fineVein=abs(sin(15.*uv.x-4.*uv.y+7.*cloud+1.2*chips));
          body-=.034*(1.-smoothstep(.018,.14,fineVein))*(1.-cloud);
          body+=.027*fine;
        #endif
        // Preserve the neutral host outside the immediate walls of the vein.
        body*=.43+.57*border;
        float rim=1.-smoothstep(.004,.022+aa,abs(seam-width-.038));
        body+=vec3(.12,.13,.15)*rim*(.3+.7*key);
        float travel=.44*p.x+.31*p.z+.28*p.y+.035*sin(2.4*p.z+2.*p.y);
        vec3 rgb=strip(travel+phase);
        vec3 light=vec3(.006,.005,.009)+rgb*vec3(.98,.85,1.);
        float core=1.-smoothstep(.0,width,seam);
        light*=.42+.58*core;
        light+=vec3(.09)*core*core*max(rgb.r,max(rgb.g,rgb.b));
        body+=rgb*.20*(1.-smoothstep(width,width+.073,seam));
        gl_FragColor=vec4(mix(body,light,channel),1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new T.Mesh(cutBlock(cobalt),material);
  mesh.userData.objectId='rgb-block';
  return mesh;
}
