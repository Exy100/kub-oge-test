import test from 'node:test';
import assert from 'node:assert/strict';
import {commissionItems,acceptSamples,beginAssembly,takeResonance} from '../quests/script-commission.js';
import {SCRIPT,SHARD,RESONANT} from '../catalog/script-weapon.js';
import {createPlayerInventory} from '../player-inventory.js';

test('the handoff requires room for both samples and can be retried without duplicates',()=>{
  const order={};
  let room=1;
  const bag={capacity:3,items:()=>Array.from({length:3-room},(_,i)=>({id:'item'+i}))};
  assert.equal(acceptSamples(order,bag),false);
  assert.deepEqual(commissionItems(order),[]);
  room=2;
  assert.ok(acceptSamples(order,bag));assert.ok(acceptSamples(order,bag));
  assert.deepEqual(commissionItems(order).map(i=>i.id),[SCRIPT,SHARD]);
});

test('the master needs both samples and replaces an equipped script only once',()=>{
  const order={};
  const bag=createPlayerInventory(()=>commissionItems(order));
  assert.equal(beginAssembly(order,bag),false);
  acceptSamples(order,bag);
  assert.ok(bag.equip('battle','weapon',SCRIPT));
  assert.equal(beginAssembly(order,bag),true);
  assert.equal(beginAssembly(order,bag),false);
  assert.deepEqual(commissionItems(order),[]);
  assert.equal(bag.loadouts.battle.weapon,undefined);
  assert.equal(takeResonance(order,bag),false);
  order.work='ready';
  assert.equal(takeResonance(order,{canStore:()=>false}),false);
  assert.equal(order.work,'ready');
  assert.ok(takeResonance(order,bag));
  assert.equal(takeResonance(order,bag),false);
  assert.equal(bag.loadouts.battle.weapon,RESONANT);
  assert.deepEqual(commissionItems(order).map(i=>i.id),[RESONANT]);
});
