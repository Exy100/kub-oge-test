import test from 'node:test';
import assert from 'node:assert/strict';
import {CLAW,RECOVERY,clawSweep,displacement} from '../skills/antivirus-claw.js';
import {createBoardState,stepBoard,repelEnemy,track,damageEnemy,returnSector,fragmentAge} from '../quests/board-defense.js';
import {BoxGeometry,Group} from '../vendor/three.module.js';
import {workshopModels} from '../world/repair-models.js';
import {createBugEncounter} from '../world/bug-encounter.js';

const stage={center:80,walkHalfWidth:12,walkHalfDepth:9};
const origin={x:80,y:0,z:0};
const wall=(x,z,width,depth)=>({position:{x,y:1,z},scale:{x:width,y:2,z:depth}});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b);

test('claw selects a five by three rectangle facing the cast direction',()=>{
  const sweep=clawSweep(origin,0,[],stage);
  for(const x of [77.5,80,82.5])close(sweep.push({x,y:0,z:-3}).z,-3);
  for(const [x,y,z] of [[80,0,1],[82.51,0,-2],[80,0,-3.01],[80,1.8,-1]]){
    assert.equal(sweep.push({x,y,z}),undefined);
  }
  assert.equal(sweep.hits,3);
  const diagonal=clawSweep(origin,-Math.PI/4,[],stage).push({x:81,y:0,z:-1});
  close(diagonal.x,3/Math.sqrt(2));close(diagonal.z,-diagonal.x);
});

test('walls shield targets, thin obstacles stop the full hull and the island edge caps travel',()=>{
  const target={x:80,y:0,z:-2};
  assert.equal(clawSweep(origin,0,[wall(80,-1,2,.05)],stage).push(target),undefined);
  const hit=clawSweep(origin,0,[wall(80.55,-4,.3,.02)],stage).push(target,.5);
  close(hit.z,-1.49);
  const edge=clawSweep({...origin,z:-6},0,[],stage).push({...target,z:-8},.4);
  close(edge.z,-.6);
  const floor={position:{x:80,y:-.5,z:-3},scale:{x:8,y:1,z:8}};
  close(clawSweep(origin,0,[floor],stage).push(target).z,-3);
});

function raid(id,clock){
  const s=createBoardState(),e=s.enemies.find(enemy=>enemy.id===id);
  for(const enemy of s.enemies)enemy.hp=enemy===e?10:0;
  if(id==='cpu-virus')stepBoard(s,90); // First approach after five patrol laps.
  s.crabTime=-100;
  stepBoard(s,clock);
  assert.ok(e.carrying);
  const p=track(e);
  repelEnemy(s,e,{age:0,x:3,z:0},p.x,p.z);
  assert.equal(fragmentAge(e),null);
  assert.equal(e.hold,CLAW.flight+2);
  close(track(e).x,p.x);close(track(e).z,p.z);
  stepBoard(s,CLAW.flight);
  close(track(e).x,p.x+3);
  return {s,e};
}

test('discarded HDD sector stays missing even after defeat during transport or stamping',()=>{
  for(const t of [3.01,7,12]){
    const {s,e}=raid('virus',t);
    assert.equal(e.sector,null);assert.equal(e.stompTime,0);
    damageEnemy(e,10);returnSector(s,e);
    assert.equal(s.sectors,71);assert.deepEqual(s.lostSectors,[8]);
  }
});

test('CPU fragments return and the empty patrol resumes without a jump or a second theft',()=>{
  for(const t of [6.01,8,13]){
    const {s,e}=raid('cpu-virus',t);
    assert.equal(s.cpuChips,8);assert.deepEqual(s.lostChips,[]);
    const clock=e.clock;
    stepBoard(s,1.9999);
    assert.equal(e.clock,clock);
    const before=track(e);
    stepBoard(s,.0002);
    assert.equal(e.repel,undefined);
    assert.ok(Math.hypot(track(e).x-before.x,track(e).z-before.z)<.002);
    assert.equal(s.cpuChips,8);
  }
});

test('reduced motion keeps horizontal travel, interrupts a beetle shove and rejoins patrol',()=>{
  const bug=workshopModels(new Group(),new BoxGeometry()).bug(0,0,0);
  const encounter=createBugEncounter(0,bug,80),start=bug.g.position.clone();
  const player=start.clone();player.z+=2;
  encounter.hit(player,3);
  encounter.clawHit(clawSweep(player,0,[],stage).push);
  encounter.update(.18,player,true);
  close(bug.g.position.y,0);
  assert.ok(displacement({x:3,z:0,age:.18}).y>0);
  encounter.update(.18,player,true);
  close(bug.g.position.z,start.z-3);
  assert.equal(encounter.shoveVelocity(.1),null);
  encounter.update(RECOVERY-.36,player,true);
  close(bug.g.position.distanceTo(start),0);
});

test('a grounded target clears a raised chip before falling, a hovering target keeps its altitude',()=>{
  const chip={position:{x:80,y:.5,z:-1},scale:{x:3,y:1,z:2}};
  const sweep=clawSweep({...origin,y:1},0,[chip],stage);
  const push=sweep.push({x:80,y:1,z:-1},.4);
  close(displacement({...push,age:.05},true).y,0);
  close(displacement({...push,age:CLAW.flight}).y,-1);
  const hover=sweep.push({x:80,y:1.4,z:-1},.4);
  close(displacement({...hover,age:CLAW.flight}).y,0);
});

test('a tail in range pushes the whole worm once and the leading link stops at a wall',()=>{
  const sweep=clawSweep(origin,0,[wall(80,-5,2,.2)],stage);
  const link=z=>({center:{x:80,y:.4,z},padding:{x:.2,y:.2,z:.2}});
  assert.equal(sweep.pushGroup([link(-4)]),undefined);
  const push=sweep.pushGroup([link(-4),link(-2.8),link(-2)]);
  close(push.z,-.7);
  assert.equal(sweep.hits,1);
});
