import test from 'node:test';
import assert from 'node:assert/strict';
import {createRootkitAmbush} from '../world/rootkit-ambush.js';

test('Rootkit commits to the first target, swings once and reaches full extension on a late frame',()=>{
  const sounds=[];
  const attack=createRootkitAmbush(d=>sounds.push(d));
  const step=(time,x=0,z=4)=>attack.step(time,time,true,()=>true,x,-1.155,z);
  step(0);step(.26);
  assert.deepEqual(sounds,[]);
  step(.29,1,3);
  assert.deepEqual(sounds,[4]);
  assert.equal(step(.44).contact,false);
  const impact=step(.53,2,2);
  assert.equal(impact.yaw,0);
  assert.equal(impact.distance,4);
  assert.equal(impact.age,.45);
  assert.equal(impact.contact,true);
  assert.equal(step(.58).contact,false);
  assert.equal(step(1),null);
  assert.equal(step(1.97),null);
  assert.equal(step(2).age,0);
  assert.deepEqual(sounds,[4]);
});

test('Rootkit only starts an unobstructed ambush with time to return before takeoff',()=>{
  const attack=createRootkitAmbush(()=>{});
  const step=(t,clear=true)=>attack.step(t,t,true,()=>clear,1,0,0);
  assert.equal(step(1,false),null);
  assert.equal(step(3.6),null);
  assert.equal(step(6),null);
  assert.equal(step(8.7),null);
  assert.equal(step(9.8).age,0);
  assert.equal(step(10.26).contact,true);
  attack.cancel();
  assert.equal(step(10.27),null);
});
