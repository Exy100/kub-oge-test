import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3} from '../vendor/three.module.js';
import {createClouds} from '../world/clouds.js';

test('one opaque cloud batch follows island travel without rebuilding the sky',()=>{
  const scene=new Scene(),drift=createClouds(scene);
  const [sky]=scene.children;
  assert.equal(scene.children.length,1);
  assert.ok(sky.isInstancedMesh && sky.material.isMeshBasicMaterial);
  assert.ok(!sky.castShadow && !sky.receiveShadow && !sky.material.transparent);
  assert.ok(sky.count*sky.geometry.attributes.position.count/3<=5000);
  const version=sky.instanceMatrix.version;
  const player=new Vector3(0,0,6);
  drift(player,0,0,false);
  const start=sky.position.clone();
  drift(player,0,15,false);
  assert.ok(sky.position.distanceTo(start)>0);
  player.x=460;
  drift(player,460,15,true);
  const still=sky.position.clone();
  assert.equal(still.x,460);
  drift(player,460,30,true);
  assert.deepEqual(sky.position,still);
  assert.equal(sky.instanceMatrix.version,version);
  assert.equal(scene.children.length,1);
});
