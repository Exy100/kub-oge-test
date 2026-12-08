import { buildMemoryPulse, buildClampJaw, clawBindings } from './memory-pulse.js?v=3';
import * as T from '../vendor/three.module.js';
import {buildMaryaGlider} from './marya-glider.js?v=6';
import {buildHorseshoe} from './horseshoe-carrier.js?v=2';
import {buildGrabber} from './grabber.js';
import {buildMarya} from './marya.js?v=4';
import {createRescueBaker} from './rescue-baker.js';

// Bake static pieces into one vertex-coloured surface per articulated part.
// All five drones share the resulting buffers and the same brushed-metal finish.
export function buildRescueModels(parent){
  const {baked,dispose}=createRescueBaker();
  const drum=new T.CylinderGeometry(.5,.5,1,8).toNonIndexed();
  const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,flatShading:true});
  const amber=new T.MeshBasicMaterial({color:0xffae29,transparent:true,opacity:.52,depthWrite:false});
  const {hull,claws,optic}=buildGrabber(baked);
  // A radial contact shadow with transparent edges, shared by the entire squad.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
  const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(16,16,0,16,16,16);
  gradient.addColorStop(0,'rgba(27,32,26,.40)');gradient.addColorStop(.65,'rgba(27,32,26,.20)');gradient.addColorStop(1,'rgba(27,32,26,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,32,32);
  const shadow=new T.Mesh(new T.PlaneGeometry(1.95,1.45),new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;
  const beam=new T.Mesh(new T.CylinderGeometry(.022,.016,1,6),amber);
  const clampJaw=buildClampJaw(baked);
  beam.add(new T.Mesh(new T.CylinderGeometry(.009,.009,1,6),new T.MeshBasicMaterial({color:0xfff3bc})));
  const contactGlow=new T.Mesh(new T.IcosahedronGeometry(.065,0),new T.MeshBasicMaterial({color:0xffec9f}));
  const drones=Array.from({length:5},(_,i)=>{
    const body=new T.Group();body.name='grabber-'+(i+1);
    const hands=claws.map(m=>m.clone());
    const hooks=hands.map(hand=>hand.getObjectByName('grabber-hook'));
    const chassis=new T.Group();chassis.name='grabber-chassis';body.add(chassis);
    chassis.add(...hands);
    const eye=optic.clone(),bindings=clawBindings(hooks,clampJaw);
    eye.name='grabber-lens';eye.material=optic.material.clone();chassis.add(hull.clone(),eye);
    const impact=contactGlow.clone(),shade=shadow.clone(),laser=beam.clone();laser.name='shield-beam';impact.name='grabber-impact';parent.add(body,shade,laser,impact);
    return {body,chassis,hands,hooks,eye,shade,laser,impact,bindings};
  });

  const {pilot,shieldMount,castHand,pose}=buildMarya(baked,fabric,drum);
  parent.add(pilot);
  const shield=new T.Mesh(new T.CylinderGeometry(.76,.76,.04,6),new T.MeshBasicMaterial({color:0x6ee9e2,transparent:true,opacity:.25,depthWrite:false}));
  shield.rotation.x=Math.PI/2;shield.position.z=.09;shieldMount.add(shield);
  const rim=new T.LineSegments(new T.EdgesGeometry(shield.geometry),new T.LineBasicMaterial({color:0xb2fff4}));
  shield.add(rim);
  const glider=buildMaryaGlider(baked);parent.add(glider.plane);
  const dropship=buildHorseshoe(baked);parent.add(dropship.carrier);
  const pulse=buildMemoryPulse(parent);dispose();drum.dispose();
  return {pilot,glider,dropship,shield,pulse,drones,castHand,pose};
}
