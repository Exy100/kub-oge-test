import * as T from '../vendor/three.module.js';

// A single moulded piece. Extruding the U profile keeps the groove open at both ends.
function mould(){
  const profile=new T.Shape();
  profile.moveTo(-.28,0);
  profile.lineTo(.28,0);
  profile.lineTo(.28,.53);
  profile.lineTo(.163,.53);
  profile.lineTo(.16,.374);
  profile.quadraticCurveTo(.156,.32,.106,.32);
  profile.lineTo(-.106,.32);
  profile.quadraticCurveTo(-.156,.32,-.16,.374);
  profile.lineTo(-.163,.53);
  profile.lineTo(-.28,.53);
  profile.closePath();
  const geometry=new T.ExtrudeGeometry(profile,{depth:.55,curveSegments:4,bevelEnabled:true,
    bevelSize:.017,bevelThickness:.017,bevelSegments:3,steps:1});
  geometry.translate(0,.017,-.275);
  return geometry;
}

export function createPlasticBlock(){
  const block=new T.Mesh(mould(),new T.MeshStandardMaterial({color:0xe5e2d5,roughness:.48,metalness:0}));
  block.name='meadow-plastic';block.userData.objectId='plastic';
  block.castShadow=block.receiveShadow=true;
  return block;
}

// Two translucent surfaces with soft studio reflections. No screen capture or
// transmission buffer: the board stays visible through the moulded plastic.
export function createClearPlasticBlock(){
  const finish=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      varying vec3 viewNormal,eye,local,facet;
      void main(){
        local=position;facet=abs(normal);
        viewNormal=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 viewNormal,eye,local,facet;
      void main(){
        vec3 n=normalize(viewNormal),v=normalize(eye);
        vec3 r=reflect(-v,n);
        float rim=pow(1.-clamp(abs(dot(n,v)),0.,1.),3.);
        float bevel=1.-smoothstep(.974,1.,max(max(facet.x,facet.y),facet.z));
        float stripe=abs(r.y+.24*r.x+.18*local.x-.33);
        float shine=1.-smoothstep(.014,.14,stripe);
        float line=1.-smoothstep(.0,.035,abs(stripe-.185));
        float edge=max(rim,.77*bevel);
        vec3 color=mix(vec3(.12,.35,.87),vec3(.33,.95,1.),smoothstep(.0,.42,local.y));
        color=mix(color,vec3(.57,.37,1.),.54*(1.-smoothstep(.0,.23,local.y)));
        color+=vec3(.52,.64,.75)*(.72*shine+.6*line+edge);
        float alpha=.33+.49*edge+.24*shine+.18*line;
        gl_FragColor=vec4(color,alpha*(gl_FrontFacing?1.:.66));
        #include <colorspace_fragment>
      }`
  });
  const block=new T.Mesh(mould(),finish);
  block.name='ghost-clear-plastic';block.userData.objectId='clear-plastic';
  return block;
}
