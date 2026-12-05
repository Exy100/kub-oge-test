import test from 'node:test';
import assert from 'node:assert/strict';
import {commissionItems,acceptSamples,tuneScript,testAddresses} from '../quests/script-commission.js';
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

test('mounting and a bounded write are required for a single upgrade, including an equipped sample',()=>{
  const order={};
  const bag=createPlayerInventory(()=>commissionItems(order));
  const selected=new Set(testAddresses);
  assert.equal(tuneScript(order,selected,bag),false);
  acceptSamples(order,bag);
  assert.ok(bag.equip('battle','weapon',SCRIPT));
  assert.equal(tuneScript(order,selected,bag),false);
  order.mounted=true;
  assert.equal(tuneScript(order,new Set([0,2,3,5,6,7]),bag),false);
  assert.equal(tuneScript(order,selected,bag),true);
  assert.equal(tuneScript(order,selected,bag),false);
  assert.equal(bag.loadouts.battle.weapon,RESONANT);
  assert.deepEqual(commissionItems(order).map(i=>i.id),[RESONANT]);
});
