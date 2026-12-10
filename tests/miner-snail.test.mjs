import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {buildMinerSnail,buildMinerLead,MINER_YAW,MINER_SCALE} from '../world/miner-snail.js';

import {cardRoof} from '../world/miner-card.js';

test('09 pulse travels along both cheeks and the optical head can turn without unseating the lead',()=>{
  const body=new T.Group(),animate=buildMinerSnail(body);
  const spiral=body.getObjectByName('miner-spiral');
  const {phase,running}=spiral.material.uniforms;
  const uv=spiral.geometry.getAttribute('uv'),count=uv.count/2;
  for(let i=0;i<count;i++)assert.equal(uv.getX(i),uv.getX(i+count));
  const triangles=spiral.geometry.index;
  let end=0;
  for(let i=0;i<triangles.count;i+=6){
    const start=uv.getX(triangles.getX(i)),next=uv.getX(triangles.getX(i+2));
    assert.ok(start>=0 && next>start && next<=1,'every connected trace segment carries the pulse forward');
    end=Math.max(end,next);
  }
  assert.equal(uv.getX(0),0);assert.equal(end,1);
  animate(.315,true,false,Math.PI);assert.ok(Math.abs(phase.value-.25)<1e-6);assert.equal(running.value,1);
  assert.equal(body.getObjectByName('miner-optics').parent.rotation.y,Math.PI);
  animate(.63,true,false,0);assert.ok(Math.abs(phase.value-.5)<1e-6);
  animate(1.3,false,false,0);assert.equal(running.value,0);
  animate(1.5,true,true,0);assert.equal(phase.value,0);assert.equal(running.value,0);
  const perch=new T.Vector3(-1.35,cardRoof(false),.06);
  const lead=buildMinerLead(new T.Group(),perch.x,perch.y,perch.z,0,0);
  const curve=lead.children[0].geometry.parameters.path;
  assert.ok(curve.getPoints(50).every(p=>p.y>=perch.y+.076),'the rubber lead clears the lid along its whole curve');
  const tail=new T.Vector3(0,.28,-1.04).multiplyScalar(MINER_SCALE).applyAxisAngle(new T.Vector3(0,1,0),MINER_YAW).add(perch);
  assert.ok(tail.distanceTo(curve.getPoint(0))<1e-6);
  assert.ok(curve.getPoint(1).distanceTo(lead.getObjectByName('miner-gpu-plug').parent.position)<1e-6);
});

test('miner inspects the card, blinks, recoils and settles without moving its dock',()=>{
  const body=new T.Group(),pose=buildMinerSnail(body);
  const eyes=body.getObjectsByProperty('name','miner-eye-pixels').map(mesh=>mesh.parent);
  const head=body.getObjectByName('miner-optics').parent;
  pose(0,true,false,null,10);
  pose(3.24,true,false,null,10);
  assert.ok(head.rotation.x>.08 && eyes[0].scale.y<.2 && eyes[1].scale.y>.9);
  pose(5,true,false,null,10);
  assert.ok(eyes[0].parent.rotation.y*eyes[1].parent.rotation.y<0);
  pose(6,true,false,0,9);
  pose(6.21,true,false,0,9);
  assert.ok(head.rotation.x>.20);
  const frozen=head.rotation.toArray();
  pose(6.21,false,false,1,9);
  assert.deepEqual(head.rotation.toArray(),frozen);
  pose(8.43,true,true,0,9);
  for(const eye of eyes){
    assert.equal(eye.scale.y,1);
    assert.equal(eye.parent.rotation.x,0);
  }
  assert.equal(head.rotation.x,0);
});

test('a broken GPU stops the power stroke but a live undocked miner still tracks the player',()=>{
  const body=new T.Group(),pose=buildMinerSnail(body);
  pose(.96,true,false,null,10,true);
  assert.ok(body.getObjectByName('miner-shell-hinge').rotation.x<0);
  pose(2,true,false,.55,10,false);
  assert.equal(body.getObjectByName('miner-shell-hinge').rotation.x,0);
  assert.equal(body.getObjectByName('miner-spiral').material.uniforms.running.value,0);
  assert.ok(body.getObjectByName('miner-optics').parent.rotation.y>.50);
});
