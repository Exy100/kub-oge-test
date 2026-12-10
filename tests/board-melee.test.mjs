import test from 'node:test';
import assert from 'node:assert/strict';
import {withinBoardMelee,createBoardMelee} from '../world/board-melee.js';

test('four-cell activation uses actual distance and an accessible elevation',()=>{
  assert.ok(withinBoardMelee(-4,0,0));
  assert.ok(withinBoardMelee(0,0,4));
  assert.ok(withinBoardMelee(2.4,0,-3.2));
  assert.ok(!withinBoardMelee(4.001,0,0));
  assert.ok(!withinBoardMelee(3,0,3));
  assert.ok(!withinBoardMelee(0,2,0));
});

test('melee can be dodged or interrupted, hits once per swing and recovers',()=>{
  const melee=createBoardMelee();let hits=0;
  const step=(t,near=true,active=true)=>melee.step(t,near,active,()=>hits++);
  step(0);step(.44);step(.45,false);assert.equal(hits,0);
  step(.60);melee.cancel();step(1.20);step(1.64);assert.equal(hits,0);
  step(1.66);step(1.7);step(2);step(3.10);assert.equal(hits,1);
  step(3.12);step(3.58);assert.equal(hits,2);
  melee.cancel();step(7,true,false);step(8);assert.equal(hits,2);
});
