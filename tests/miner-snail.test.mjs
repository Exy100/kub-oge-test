import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {buildMinerSnail,buildMinerLead,MINER_YAW} from '../world/miner-snail.js';

test('09 pulse travels along both cheeks and the optical head can turn without unseating the lead',()=>{
  const body=new T.Group(),animate=buildMinerSnail(body);
  const spiral=body.getObjectByName('miner-spiral');
  const {phase,running}=spiral.material.uniforms;
  const uv=spiral.geometry.getAttribute('uv'),count=uv.count/2;
  for(let i=0;i<count;i++){
    assert.equal(uv.getX(i),uv.getX(i+count));
    if(i>0)assert.ok(uv.getX(i)>=uv.getX(i-1));
  }
  assert.equal(uv.getX(0),0);assert.equal(uv.getX(count-1),1);
  animate(.65,true,false,Math.PI);assert.equal(phase.value,.25);assert.equal(running.value,1);
  assert.equal(body.getObjectByName('miner-optics').parent.rotation.y,.65);
  animate(1.3,true,false,0);assert.equal(phase.value,.5);
  animate(1.3,false,false,0);assert.equal(running.value,0);
  animate(1.5,true,true,0);assert.equal(phase.value,0);assert.equal(running.value,0);
  const lead=buildMinerLead(new T.Group(),2,.66,2.65,0,0);
  const curve=lead.children[0].geometry.parameters.path;
  const tail=new T.Vector3(0,.28,-1.04).applyAxisAngle(new T.Vector3(0,1,0),MINER_YAW).add(new T.Vector3(2,.66,2.65));
  assert.ok(tail.distanceTo(curve.getPoint(0))<1e-6);
  assert.ok(curve.getPoint(1).distanceTo(lead.getObjectByName('miner-gpu-plug').parent.position)<1e-6);
});
