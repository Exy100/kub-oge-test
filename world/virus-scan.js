// The first sight line marks a fixed point. Stepping off that line during
// the warning avoids the single hit, even if the reader is still in range.
import * as T from '../vendor/three.module.js';
import {PLAYER_HEIGHT,PLAYER_RADIUS} from '../physics.js';

const RANGE=8, WINDUP=.90, FLASH=.32, PERIOD=3;
export function createVirusScan(parent,scanner,solids,onHit,onFire,suffix=''){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{power:{value:0},phase:{value:0}},
    vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 v;uniform float power;uniform float phase;
      void main(){
        float edge=abs(v.x)*2., end=1.-smoothstep(.44,.505,v.z);
        float core=1.-smoothstep(.06,.58,edge);
        float rim=1.-smoothstep(.03,.135,abs(edge-.79));
        float lanes=.5+.5*cos(v.x*38.);
        float sweep=pow(max(0.,cos((v.z-phase)*25.)),8.);
        vec3 col=mix(vec3(.10,.66,.19),vec3(.75,1.,.36),core);
        col=mix(col,vec3(.91,1.,.51),rim*.80);
        col=mix(col,vec3(.95,1.,.79),sweep*.39+lanes*.10);
        gl_FragColor=vec4(col,end*power*(.34+.54*core+.13*lanes+.48*rim));
        #include <colorspace_fragment>
      }`});
  const ribbon=new T.Mesh(new T.BoxGeometry(1,1,1),material);
  ribbon.name='virus-scan-ribbon'+suffix;ribbon.visible=false;ribbon.renderOrder=2;parent.add(ribbon);
  const glints=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xe2ff97,transparent:true,depthWrite:false}),5);
  glints.name='virus-scan-contact'+suffix;glints.visible=false;glints.frustumCulled=false;parent.add(glints);
  const contact=new T.Vector3(),spark=new T.Object3D();
  const aim=new T.Vector3(),origin=new T.Vector3(),dir=new T.Vector3(),point=new T.Vector3();
  const ray=new T.Ray(),bounds=new T.Box3(),half=new T.Vector3();
  let elapsed=null,cooldown=0,fired=false,impact=RANGE;
  function cancel(){
    elapsed=null;fired=false;ribbon.visible=false;glints.visible=false;scanner.light.material.emissiveIntensity=.45;
  }
  function trace(){
    dir.subVectors(aim,origin).normalize();
    ray.set(origin,dir);
    let length=RANGE;
    for(const solid of solids){
      half.copy(solid.scale).multiplyScalar(.5);
      bounds.min.copy(solid.position).sub(half);bounds.max.copy(solid.position).add(half);
      if(bounds.containsPoint(origin))return 0;
      if(ray.intersectBox(bounds,point))length=Math.min(length,origin.distanceTo(point));
    }
    return length;
  }
  function tick(dt,enemy,player,reduced){
    if(!enemy.hp || enemy.hold){cancel();return}
    if(dt<=0)return;
    const untilStart=cooldown;
    cooldown=Math.max(0,cooldown-dt);
    if(elapsed===null){
      if(cooldown>0 || scanner.arm.getWorldPosition(origin).distanceToSquared(player)>100)return;
      scanner.muzzle.getWorldPosition(origin);
      aim.copy(player);aim.y+=PLAYER_HEIGHT*.55;
      const distance=origin.distanceTo(aim);
      if(distance>RANGE || distance<.35 || trace()+.01<distance)return;
      // Keep the fraction of the frame after the scheduled start so frame
      // rounding does not accumulate from one shot to the next.
      elapsed=Math.min(.10,dt-untilStart);
      cooldown=PERIOD-elapsed;impact=RANGE;
    }else elapsed+=dt;
    if(elapsed>=WINDUP+FLASH && fired){cancel();return}
    const charge=Math.min(1,elapsed/WINDUP);
    scanner.aimAt(aim,reduced?1:Math.min(1,.15+charge*3));
    scanner.muzzle.getWorldPosition(origin);
    let length=trace();
    const release=elapsed>=WINDUP;
    if(release && !fired){
      fired=true;
      onFire(origin.distanceTo(player));
      bounds.min.set(player.x-PLAYER_RADIUS-.10,player.y,player.z-PLAYER_RADIUS-.10);
      bounds.max.set(player.x+PLAYER_RADIUS+.10,player.y+PLAYER_HEIGHT,player.z+PLAYER_RADIUS+.10);
      if(bounds.containsPoint(origin) || (ray.intersectBox(bounds,point) && origin.distanceTo(point)<length)){
        impact=bounds.containsPoint(origin)?.05:origin.distanceTo(point);
        contact.copy(origin).addScaledVector(dir,impact);
        onHit();
      }
    }
    length=Math.min(length,impact);
    const fade=release?Math.max(0,1-(elapsed-WINDUP)/FLASH):1;
    glints.visible=release && impact<RANGE && fade>0 && !reduced;
    if(glints.visible){
      glints.position.copy(contact);
      for(let i=0;i<glints.count;i++){
        const angle=i*2.4,spread=.04+.31*(1-fade);
        spark.position.set(Math.cos(angle)*spread,Math.sin(angle)*spread+.05,Math.sin(angle*2)*spread*.6);
        spark.rotation.z=angle;spark.scale.set(.023,.065,.021).multiplyScalar(fade);spark.updateMatrix();
        glints.setMatrixAt(i,spark.matrix);
      }
      glints.instanceMatrix.needsUpdate=true;glints.material.opacity=fade;
    }
    scanner.light.material.emissiveIntensity=.55+charge*(release?1.4*fade:1);
    ribbon.visible=length>.02 && fade>0;
    ribbon.position.copy(origin).addScaledVector(dir,length*.5);
    ribbon.lookAt(point.copy(origin).addScaledVector(dir,length+.1));
    ribbon.scale.set(release?.38:.055+.035*charge,release?.042:.026,length);
    material.uniforms.power.value=release?.91*fade:.36+.31*charge;
    material.uniforms.phase.value=reduced?0:elapsed*2;
  }
  return {tick,cancel,get target(){return elapsed===null?null:aim}};
}
