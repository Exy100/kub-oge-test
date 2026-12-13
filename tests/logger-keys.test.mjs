import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {createBoardState,restoreBoardParts,stepBoard,bitesDisk} from '../quests/board-defense.js';
import {canThrowKey,spendKey} from '../quests/logger-keys.js';
import {loggerThrow} from '../world/logger-throw.js';

function setup(){
  const s=createBoardState(),e=s.enemies.find(actor=>actor.id==='logger');
  for(const actor of s.enemies)if(actor!==e)actor.hp=0;
  s.crabTime=-100;
  return {s,e,tick:dt=>stepBoard(s,dt)};
}

test('USB supplies single keys, spending one delays the packet',()=>{
  const {s,e,tick}=setup();
  for(let i=1;i<=3;i++){
    tick(2.5);
    assert.equal(e.keys,i);
    assert.equal(canThrowKey(e),false,'let the key settle');
  }
  tick(.35);
  assert.ok(spendKey(e));assert.equal(e.keys,2);
  const saved=restoreBoardParts(JSON.parse(JSON.stringify(s)));
  const clone=saved.enemies.find(a=>a.id==='logger');
  assert.deepEqual([clone.keys,clone.nextKey],[2,e.nextKey]);
  tick(2.5);assert.equal(s.sectors,72);assert.equal(e.keys,3);
  tick(2.2);assert.equal(e.keys,4);assert.equal(spendKey(e),false);
  tick(.3);assert.equal(e.cycles,1);assert.equal(e.keys,0);
  assert.equal(s.sectors,72);assert.ok(!e.carrying);
  e.hold=1;tick(1);assert.equal(e.keys,0);
  tick(2.5);assert.equal(e.keys,1);
});

test('packets repeat every 10.3 seconds independently of HDD damage and repair',()=>{
  assert.ok(!bitesDisk('logger'));
  for(const status of ['intact','empty','repaired']){
    const {s,e}=setup();
    if(status==='empty'){
      s.sectors=0;
      s.lostSectors=Array.from({length:72},(_,i)=>i);
    }
    if(status==='repaired')s.fixed.push('disk');
    const lost=[...s.lostSectors];
    stepBoard(s,31,()=>.99,()=>assert.fail('unexpected disk bite'));
    assert.equal(e.cycles,3);assert.equal(e.keys,0);
    assert.ok(Math.abs(e.packetAt-40.6)<1e-8);
    assert.ok(!e.carrying);
    assert.equal(s.sectors,72-lost.length);
    assert.deepEqual(s.lostSectors,lost);
  }
});

test('legacy stack submits without taking a sector',()=>{
  const {s,e,tick}=setup();
  delete e.keys;delete e.nextKey;e.clock=17;
  restoreBoardParts(s);assert.equal(e.keys,3);
  tick(3.1);assert.equal(e.keys,0);assert.equal(e.cycles,1);
  assert.equal(s.sectors,72);assert.ok(!e.carrying);
});

test('an old save returns only the sector still held by the Keylogger, once',()=>{
  const {s,e,tick}=setup();
  s.lostSectors=[4,2,8];s.sectors=69;
  Object.assign(e,{clock:27,takenAt:20,stompTime:4.3,sector:2,carrying:true,plasticFragment:true,packetAt:20,cycles:1});
  restoreBoardParts(s);restoreBoardParts(s);
  assert.equal(s.sectors,70);assert.deepEqual(s.lostSectors,[4,8]);
  assert.ok(!e.carrying);assert.equal(e.sector,null);
  assert.equal(e.keys,0);assert.equal(e.packetAt,undefined);
  tick(2.5);assert.equal(e.keys,1);
});

function throwAt(hz,mode){
  const {s,e,tick}=setup();
  const island=new T.Group(),key=new T.Object3D(),solids=[],events=[];
  island.add(key);key.position.set(.45,1.18,.5);
  const player=new T.Vector3(0,0,3.8);
  const audio=Object.fromEntries(['charge','release','hit','miss'].map(name=>[name,()=>events.push(name)]));
  audio.charge.stop=()=>{};
  const shot=loggerThrow(island,[key],solids,player,()=>events.push('damage'),audio);
  tick(2.9);
  const dt=1/hz;
  for(let i=0;i<hz*1.5;i++){
    if(i===Math.round(hz*.36)){
      if(mode==='cover')solids.push({position:new T.Vector3(0,1,2),scale:new T.Vector3(2,2,.01)});
      if(mode==='dodge')player.x+=2;
      if(mode==='hold')e.hold=2;
    }
    tick(dt);
    const age=shot.prepare(e,true,dt,()=>true,island.position);
    shot.update(e,age,dt,false);
  }
  assert.equal(s.sectors,72);
  return {events,keys:e.keys};
}
for(const hz of [10,60,120]){
  test('physical key, locked aim and thin cover at '+hz+' Hz',()=>{
    assert.deepEqual(throwAt(hz,'hit'),{events:['charge','release','hit','damage'],keys:0});
    assert.deepEqual(throwAt(hz,'hold'),{events:['charge'],keys:1});
    for(const mode of ['cover','dodge']){
      assert.deepEqual(throwAt(hz,mode),{events:['charge','release','miss'],keys:0});
    }
  });
}
