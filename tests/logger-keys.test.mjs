import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {createBoardState,restoreBoardParts,stepBoard,fragmentAge,repelEnemy} from '../quests/board-defense.js';
import {canThrowKey,spendKey} from '../quests/logger-keys.js';
import {stompBeat} from '../world/fragment-stomp.js';
import {loggerThrow} from '../world/logger-throw.js';

function setup(){
  const s=createBoardState(),e=s.enemies.find(actor=>actor.id==='logger');
  for(const actor of s.enemies)if(actor!==e)actor.hp=0;
  s.crabTime=-100;
  return {s,e,tick:dt=>stepBoard(s,dt)};
}

test('USB supplies single keys, spending one delays the packet and theft',()=>{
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
  assert.equal(s.sectors,71);assert.ok(e.carrying);
  tick(2.5);assert.equal(e.keys,0);assert.equal(canThrowKey(e),false);
  const age=fragmentAge(e);
  e.hold=1;tick(1);assert.equal(fragmentAge(e),age);
  tick(17.401-age);assert.ok(!e.carrying);
  tick(2.5);assert.equal(e.keys,1);
});

test('DEL makes ten contacts in ten seconds, pausing with the thief',()=>{
  const {e,tick}=setup();
  tick(10.3+7.4);
  const beat=()=>stompBeat(e.id,fragmentAge(e));
  assert.ok(Math.abs(beat().elapsed)<1e-6);
  let hits=0;
  for(let i=0;i<599;i++){
    tick(1/60);
    const next=beat();
    if(next.hits===hits)continue;
    assert.equal(next.hits,++hits);
    assert.ok(next.impact>=0 && next.impact<1/60);
    e.hold=.25;
    tick(.25);
    assert.deepEqual(beat(),next);
  }
  assert.equal(hits,10);
  assert.ok(e.carrying);
  tick(.02);
  assert.ok(!e.carrying);
});

test('repaired drive still permits packets but no fragment or duplicate submission',()=>{
  const {s,e,tick}=setup();
  s.fixed.push('disk');
  tick(10.31);assert.equal(e.keys,0);assert.equal(e.cycles,1);
  assert.ok(!e.carrying);assert.equal(s.sectors,72);
  tick(10.3);assert.equal(e.cycles,2);assert.equal(s.sectors,72);
});

test('legacy stack migration and claw interruption preserve the stolen sector debit',()=>{
  const {s,e,tick}=setup();
  delete e.keys;delete e.nextKey;e.clock=17;
  restoreBoardParts(s);assert.equal(e.keys,3);
  tick(3.1);assert.equal(e.keys,0);assert.ok(e.carrying);
  repelEnemy(s,e,{age:0,x:1,z:0},0,24);
  tick(3);assert.equal(s.sectors,71);assert.ok(!e.carrying);
  assert.equal(e.keys,0);tick(2);assert.equal(e.keys,1);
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
