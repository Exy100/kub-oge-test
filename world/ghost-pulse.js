import * as T from '../vendor/three.module.js';

const {smoothstep,clamp}=T.MathUtils;

// One baked glow for the two collecting charges and their final flare.
function pulseMap(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.translate(128,128);
  const halo=ctx.createRadialGradient(0,0,0,0,0,128);
  for(const [at,color] of [[0,'#ffffff'],[.1,'#dcffff'],[.19,'#53eaff'],[.32,'#4591ffad'],[.58,'#7341ff62'],[1,'#6010ff00']]){
    halo.addColorStop(at,color);
  }
  ctx.fillStyle=halo;ctx.fillRect(-128,-128,256,256);
  ctx.shadowColor='#55eaff';ctx.shadowBlur=9;
  for(let i=0;i<4;i++){
    ctx.fillStyle='#d6ffff';ctx.fillRect(-2,0,4,45);
    ctx.strokeStyle='#9dfcff';ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(23,48);ctx.lineTo(48,48);ctx.lineTo(48,23);ctx.stroke();
    ctx.fillStyle='#cbbcff';ctx.fillRect(59,10,8,8);
    ctx.rotate(Math.PI/2);
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}

// A narrow core and a softer, broken edge on the same camera-facing strip.
function ribbon(side){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{origin:{value:new T.Vector3()},target:{value:new T.Vector3()},front:{value:0},
      sideSign:{value:side},strength:{value:1}},
    vertexShader:`
      varying vec2 strip;
      uniform vec3 origin,target;
      uniform float front,sideSign;
      void main(){
        float t=uv.x*front;
        vec3 p=mix(origin,target,t);
        vec3 bow=vec3(.23*sideSign,.32,0.)*min(1.,length(target-origin)*.65);
        p+=bow*4.*t*(1.-t);
        vec3 tangent=target-origin+bow*4.*(1.-2.*t);
        vec4 v=modelViewMatrix*vec4(p,1.);
        vec3 slope=(modelViewMatrix*vec4(tangent,0.)).xyz;
        vec2 d=slope.xy-v.xy*slope.z/min(-.01,v.z);
        float width=.38*(1.-.92*smoothstep(.84,1.,uv.x));
        v.xy+=vec2(-d.y,d.x)/max(.001,length(d))*(uv.y-.5)*width;
        gl_Position=projectionMatrix*v;
        strip=vec2(t,uv.y*2.-1.);
      }`,
    fragmentShader:`
      varying vec2 strip;
      uniform float strength,front;
      void main(){
        float d=abs(strip.y);
        float pixel=step(.4,fract(strip.x*13.-front*2.));
        float core=1.-smoothstep(.02,.13,d);
        float trace=(1.-smoothstep(.025,.08,abs(d-.34)))*pixel;
        vec3 c=mix(vec3(.19,.06,1.),vec3(.02,.78,1.),1.-d);
        c=mix(c,vec3(.91,1.,1.),core);
        float a=(.64*core+.55*trace+.64*pow(max(0.,1.-d),2.))*strength;
        gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }`
  });
  material.forceSinglePass=true;
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1,22,1),material);
  mesh.name='ghost-ribbon';mesh.frustumCulled=false;
  return mesh;
}

export function createGhostPulse(root,camera){
  // Keep effects out of the body bounds used to aim the player's attacks.
  const effect=new T.Group();effect.name='ghost-pulse';root.add(effect);
  const map=pulseMap();
  function glow(){
    const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}));
    effect.add(sprite);return sprite;
  }
  const hands=root.getObjectsByProperty('name','ghost-wrist').map(hand=>{
    const beam=ribbon(Math.sign(hand.parent.parent.position.x));
    effect.add(beam);
    return {hand,beam,spark:glow()};
  });
  const flash=glow();flash.name='ghost-contact';
  const bits=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({transparent:true,depthWrite:false}),18);
  bits.frustumCulled=false;
  effect.add(bits);
  for(let i=0;i<bits.count;i++)bits.setColorAt(i,new T.Color([0x96faff,0xaf8fff,0xffffff][i%3]));
  const cube=new T.Object3D(),impact=new T.Vector3(),end=new T.Vector3(),inverse=new T.Matrix4();
  const lens=new T.Vector3();
  let landed=false;
  function cancel(){effect.visible=false;landed=false}
  cancel();
  function update(progress,player,clear,contact,reduced){
    if(progress<0){cancel();return}
    if(progress<1)landed=false;
    if(contact)landed=true;
    const release=smoothstep(progress,.76,1);
    const decay=clamp((progress-1)*1.75,0,1);
    effect.visible=progress<1 || (landed && decay<1);
    if(!effect.visible)return;
    root.updateWorldMatrix(true,false);
    inverse.copy(root.matrixWorld).invert();
    if(progress<1 || contact){
      end.copy(player).applyMatrix4(inverse);
      end.y+=.98;
      end.z=Math.max(.65,end.z-.26);
      if(contact)impact.copy(end).applyMatrix4(root.matrixWorld);
    }else end.copy(impact).applyMatrix4(inverse);
    const charge=smoothstep(progress,0,.67)*(1-smoothstep(decay,0,.65));
    for(const {hand,beam,spark} of hands){
      hand.updateWorldMatrix(true,false);
      const u=beam.material.uniforms;
      u.origin.value.set(0,-.345,.015).applyMatrix4(hand.matrixWorld).applyMatrix4(inverse);
      u.target.value.copy(end);u.front.value=release;
      u.strength.value=1-smoothstep(decay,.02,.53);
      // At point-blank range the palms already touch the target.
      beam.visible=!reduced && clear && release>0 && end.z>u.origin.value.z && u.strength.value>0;
      spark.position.copy(u.origin.value);
      spark.scale.setScalar(reduced?.34:.26+.55*charge);
      spark.material.rotation=reduced?0:progress*2.2*u.sideSign.value;
      spark.material.opacity=charge*(reduced?.55:1);
    }
    flash.visible=landed;
    bits.visible=landed && !reduced;
    if(!landed)return;
    // Keep the impact below the reticle when the camera is at the player's eyes.
    const space=smoothstep(camera.getWorldPosition(lens).distanceTo(impact),.75,2.2);
    flash.position.copy(end);
    flash.scale.setScalar((reduced?.54:.78+.97*Math.sqrt(decay))*(.55+.45*space));
    flash.material.opacity=(1-decay)**2*(reduced?.5:1);
    if(reduced)return;
    bits.material.opacity=(1-decay*decay)*(.53+.47*space);
    for(let i=0;i<bits.count;i++){
      const a=i*2.4,r=(.12+.74*(1-(1-decay)**3))*(.65+.16*(i%3))*(.64+.36*space);
      cube.position.set(Math.cos(a)*r,Math.sin(a)*r-.18*decay*decay,-r*(i%4)*.16).add(end);
      cube.rotation.set(a,decay*4,a+decay);
      cube.scale.setScalar((.072+.015*(i%3))*(1-.7*decay)*(.24+.76*space));
      cube.updateMatrix();bits.setMatrixAt(i,cube.matrix);
    }
    bits.instanceMatrix.needsUpdate=true;
  }
  return {update,cancel};
}
