import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../vendor/three.module.js';
import {createReach} from '../world/melee-reach.js';
import {withinBoardMelee,createBoardMelee,lockerCanSwing} from '../world/board-melee.js';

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

test('a locker finishes its swing before the pulse and waits out recoil',()=>{
  const melee=createBoardMelee(),swings=[],hits=[];
  for(let i=420;i<=620;i++){
    const time=i/100,free=lockerCanSwing(time,time>=5,melee.progress(time)>=0);
    melee.step(time,free,true,()=>hits.push(time),()=>swings.push(time));
  }
  assert.equal(hits.length,1);
  assert.ok(hits[0]<5 && swings[0]<hits[0]);
  assert.equal(lockerCanSwing(4.68,false,false),false);
  assert.equal(lockerCanSwing(5.32,true,false),false);
  assert.equal(lockerCanSwing(5.39,true,false),true);
  assert.equal(lockerCanSwing(.1,false,false),true);
});

test('full reach on the first contact frame, then recoil from the same point',()=>{
  const reach=createReach(),origin=new Vector3(),player=new Vector3(0,.5,4);
  const pose=(t,hit=false,clear=true)=>reach(t,hit,clear,origin,player,false);
  assert.equal(pose(.6).extend,0);
  assert.equal(pose(.92,false,false).extend,0);
  assert.equal(pose(1.09,true).extend,1);
  const target=pose(1.10).target.clone();
  assert.ok(target.z>3.7 && target.z<4 && target.y>.5 && target.y<2.2);
  player.x+=2;
  assert.deepEqual(pose(1.18).target,target);
  assert.ok(pose(1.22).extend<1);
  assert.equal(pose(-1).extend,0);
  assert.equal(pose(1.1).extend,0,'a missed attack cannot extend again');
});
