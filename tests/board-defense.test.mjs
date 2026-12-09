import test from 'node:test';
import assert from 'node:assert/strict';
import {createBoardState,stepBoard,track,targetable,returnSector,damageEnemy,nodes,diagnose} from '../quests/board-defense.js';
import {serviceTasks,submitCard} from '../quests/board-service-tasks.js';
import {createStage} from '../progression.js';
import {LOCATIONS} from '../locations/index.js';
const run=(state,seconds)=>{for(let i=0;i<seconds*10;i++)stepBoard(state,.1,()=>.99)};
test('GPU starts at 49, pauses under capture, breaks at 17 active minutes and can be recovered',()=>{
  const s=createBoardState(),miner=s.enemies.find(e=>e.id==='miner');
  miner.hold=7;run(s,7);assert.ok(Math.abs(s.temperature-49)<1e-7);
  run(s,1019);assert.ok(!s.broken && s.temperature>119);run(s,1);
  assert.equal(s.temperature,120);assert.ok(s.broken);
  const gpu=nodes.find(n=>n.id==='gpu');assert.equal(diagnose(s,gpu,1),'occupied');
  damageEnemy(miner,10);
  assert.equal(diagnose(s,gpu,1),'trace');
  for(let i=0;i<serviceTasks.gpu.cards.length;i++)submitCard(s,'gpu',i);
  assert.equal(diagnose(s,gpu,1),'fixed');assert.equal(s.temperature,49);assert.ok(!s.broken);
  run(s,100);assert.equal(s.temperature,49);
});
test('disk theft carries one sector out, drops it, and a crab capture requires a matching cell and a 10% roll',()=>{
  const s=createBoardState(),virus=s.enemies[0];
  run(s,4);assert.ok(virus.carrying);const source=track(virus);run(s,7.1);assert.ok(!virus.carrying);assert.ok(track(virus).z-source.z>8);
  function capture(cell,roll){
    const state=createBoardState();state.crabTime=9.98;
    const seq=[cell,roll];stepBoard(state,.04,()=>seq.shift());return state.enemies[0].hp;
  }
  assert.equal(capture(0,.099),0);assert.equal(capture(0,.1),10);assert.equal(capture(.91,0),10);
});
test('component checks support mistakes, retries, any service order and a depleted disk',()=>{
  const s=createBoardState();run(s,400);assert.equal(s.sectors,0);
  s.enemies.forEach(e=>{e.clock=0;damageEnemy(e,10)});
  for(const n of [...nodes].reverse()){
    assert.ok(!submitCard(s,n.id,1));
    serviceTasks[n.id].cards.forEach((_,i)=>assert.ok(submitCard(s,n.id,i)));
    assert.equal(diagnose(s,n,(n.correct+1)%3),'retry');
    assert.equal(diagnose(s,n,n.correct),'fixed');assert.equal(diagnose(s,n,n.correct),'done');
  }
  assert.equal(s.fixed.length,8);assert.equal(s.sectors,12);
});
test('ghost hides for five seconds, all patrols fit the expanded island',()=>{
  const s=createBoardState(),ghost=s.enemies.find(e=>e.id==='ghost');
  ghost.clock=9.99;assert.ok(targetable(ghost));ghost.clock=10;assert.ok(!damageEnemy(ghost,2));ghost.clock=15;assert.ok(damageEnemy(ghost,2));
  const stage=createStage(LOCATIONS.findIndex(l=>l.id==='island.computer-in-danger'));
  for(let i=0;i<360;i++){
    for(const e of s.enemies){const p=track(e);assert.ok(Math.abs(p.x)<stage.walkHalfWidth && Math.abs(p.z)<stage.walkHalfDepth)}
    stepBoard(s,.1,()=>.5);
  }
});

test('a recovered stolen sector is credited only once and a RAM diagnosis revives all banks',()=>{
  const s=createBoardState(),thief=s.enemies[0];run(s,4);const damaged=s.sectors;
  assert.ok(damageEnemy(thief,10));returnSector(s,thief);returnSector(s,thief);assert.equal(s.sectors,damaged+1);
  run(s,50);assert.equal(s.ramBanks,0);
  const ghost=s.enemies.find(e=>e.id==='ghost');ghost.clock=0;damageEnemy(ghost,10);
  const ram=nodes.find(n=>n.id==='ram');
  serviceTasks.ram.cards.forEach((_,i)=>submitCard(s,'ram',i));diagnose(s,ram,ram.correct);
  assert.equal(s.ramBanks,3);
});
