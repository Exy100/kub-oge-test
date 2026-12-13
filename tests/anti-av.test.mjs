import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from '../vendor/three.module.js';
import {guardPulse,inGuardSector} from '../world/guard-pulse.js';
import {createBoardState,stepBoard} from '../quests/board-defense.js';
import {inspectBoard} from '../quests/board-diagnostics.js';

function setup(){
  const state=createBoardState(),root=new Group(),cues=[];
  const e=state.enemies.find(a=>a.id==='cpu-guard');
  for(const other of state.enemies)if(other!==e)other.hp=0;
  state.crabTime=-100;e.clock=0;
  const sound={charge:()=>cues.push('charge'),burst:()=>cues.push('burst'),bash:()=>{}};
  sound.charge.stop=sound.bash.stop=()=>{};
  const guard=guardPulse(root,()=>{},sound);
  function tick(dt,x=0,z=3,reduced=false){
    const cycles=e.cycles;
    stepBoard(state,dt);
    const frame=guard.step(e,x,z,dt,cycles!==e.cycles,false);
    guard.animate(e,frame,0,reduced,-1);
    return frame;
  }
  return {state,e,root,cues,guard,tick};
}
test('the warning and pulse use the same angle, range and vertical limit',()=>{
  const {root}=setup();
  const vertices=root.getObjectByName('anti-av-zone').geometry.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),z=vertices.getZ(i);
    assert.ok(Math.hypot(x,z)<=3.800001);
    assert.ok(z/Math.hypot(x,z)>.449999);
  }
  assert.ok(inGuardSector(3.799,1.79,0,Math.PI/2));
  assert.ok(!inGuardSector(0,0,3.8,0));
  assert.ok(!inGuardSector(0,1.8,2,0));
  assert.ok(!inGuardSector(0,0,-2,0));
  assert.ok(!inGuardSector(2,0,1,0));
  assert.ok(inGuardSector(2,0,1.1,0));
});

for(const hz of [10,60,120])test('Anti-AV freezes aim and emits once per cycle at '+hz+' Hz',()=>{
  const {root,cues,tick}=setup();
  let shots=0;
  for(let i=1;i<=hz*10+1;i++){
    const dodge=i/hz>4.55 && i/hz<5.1;
    const f=tick(1/hz,dodge?3:0,dodge?0:3);
    if(dodge)assert.equal(root.rotation.y,0);
    if(f.fire)shots++;
    if(f.charge>0 || f.fire)assert.ok(!f.melee);
  }
  assert.equal(shots,2);
  assert.deepEqual(cues,['charge','burst','charge','burst']);
});

test('interrupting a charged shield suppresses that discharge, then the next cycle works',()=>{
  const {root,cues,e,tick,guard}=setup();
  tick(4.7);tick(0);
  const zone=root.getObjectByName('anti-av-zone');
  assert.ok(zone.visible);
  guard.cancel(e.clock);e.hold=1;
  tick(1);
  assert.ok(!zone.visible);
  assert.ok(!tick(.32).fire);
  assert.deepEqual(cues,['charge']);
  tick(4.5,0,2,true);
  assert.ok(zone.visible);
  assert.ok(tick(.5,0,2,true).fire);
  assert.ok(!root.getObjectByName('anti-av-wave').visible);
  assert.deepEqual(cues,['charge','charge','burst']);
});

test('CPU diagnostics describe the Anti-AV role only while the guard is active',()=>{
  const {state,e}=setup();
  const cpu=()=>inspectBoard(state).reports.find(r=>r.node.id==='cpu');
  assert.match(cpu().note,/Anti-AV/);
  e.hp=0;
  assert.doesNotMatch(cpu().note??'',/Anti-AV/);
});
