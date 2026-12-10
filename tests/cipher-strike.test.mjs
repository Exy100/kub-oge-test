import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../vendor/three.module.js';
import {createCipherStrike,CLAW_CONTACT} from '../world/cipher-strike.js';

function fight(){
  const solids=[],hits=[],snaps=[],at=new Vector3(),player=new Vector3(0,0,1.3);
  const claw=createCipherStrike(solids,()=>hits.push(true),(d,landed)=>snaps.push(landed));
  return {at,player,hits,snaps,solids,claw,step:t=>claw.update(t,at,player)};
}
test('warns, snaps once at contact, then rests and changes claw',()=>{
  const f=fight(),side=f.step(0).side;
  f.step(.55);assert.deepEqual(f.snaps,[]);
  f.step(CLAW_CONTACT);f.step(.68);f.step(1);
  assert.deepEqual(f.hits,[true]);assert.deepEqual(f.snaps,[true]);
  assert.equal(f.step(2),null);assert.equal(f.step(3.4).side,-side);
});
test('the claw reaches four cells and rechecks distance at contact',()=>{
  const f=fight();
  f.player.z=4.01;assert.equal(f.step(0),null);
  f.player.z=4;assert.ok(f.step(.1));
  f.step(.1+CLAW_CONTACT);assert.equal(f.hits.length,1);
  f.step(2);f.step(4);f.player.z=4.01;f.step(4+CLAW_CONTACT+.001);
  assert.deepEqual(f.snaps,[true,false]);
});
test('moving aside, jumping and solid cover defeat a committed swipe',()=>{
  for(const evade of [f=>f.player.set(1.4,0,0),f=>{f.player.y=2},f=>f.solids.push({position:new Vector3(0,.75,.70),scale:new Vector3(1,1.5,.12)})]){
    const f=fight();f.step(0);evade(f);f.step(.64);
    assert.deepEqual(f.snaps,[false]);assert.deepEqual(f.hits,[]);
  }
});
test('interrupting a wind-up suppresses both contact and sound',()=>{
  const f=fight();f.step(0);f.step(.48);f.claw.cancel();f.step(.9);
  assert.deepEqual(f.snaps,[]);assert.deepEqual(f.hits,[]);
});
