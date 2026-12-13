import test from 'node:test';
import assert from 'node:assert/strict';
import {createBoardState,nodes,stepBoard,damageEnemy,returnSector} from '../quests/board-defense.js';
import {inspectBoard} from '../quests/board-diagnostics.js';

test('console follows the carrier to its home station and flags a GPU still at risk',()=>{
  const s=createBoardState(),e=s.enemies.find(e=>e.id==='rootkit');
  e.carrying=true;e.sector=2;e.clock=20.5;e.takenAt=20;e.stompTime=0;s.sectors--;
  let view=inspectBoard(s);
  assert.equal(view.priority.node.id,'bios');assert.match(view.reason,/уносит фрагмент HDD.*12 с/);
  assert.match(view.reports.find(r=>r.node.id==='disk').note,/Руткит/);
  s.temperature=119;assert.equal(inspectBoard(s).priority.node.id,'gpu');
  s.broken=true;assert.equal(inspectBoard(s).priority.node.id,'bios');
});

test('console distinguishes a partial trace, pending control question and successful repair',()=>{
  const s=createBoardState();s.enemies.forEach(e=>e.hp=0);s.traces.disk=1;
  assert.equal(inspectBoard(s).priority.status,'Диагностика начата');
  s.traces.disk=3;assert.equal(inspectBoard(s).priority.status,'К проверке');
  s.fixed=nodes.map(n=>n.id);
  const view=inspectBoard(s);assert.equal(view.priority,undefined);assert.equal(view.active,0);
  assert.ok(view.reports.every(r=>r.status==='Исправен'));
});

test('a stolen CPU tile stays recoverable while the thief stamps and the clock pauses',()=>{
  const s=createBoardState(),e=s.enemies.find(enemy=>enemy.id==='cpu-cutter');
  for(const other of s.enemies)if(other!==e)other.hp=0;
  Object.assign(e,{clock:10.5,takenAt:6,stompTime:9.8,carrying:true,chipTarget:0,hold:2});
  s.lostChips=[0];s.cpuChips=7;
  const before=inspectBoard(s);
  assert.equal(before.priority.node.id,'cpu');
  assert.match(before.reason,/разбивает блок CPU.*1 с/);
  stepBoard(s,1);
  assert.equal(inspectBoard(s).reason,before.reason);
  damageEnemy(e,10);returnSector(s,e);returnSector(s,e);
  assert.equal(s.cpuChips,8);
  assert.deepEqual(s.lostChips,[]);
  assert.equal(inspectBoard(s).reports.find(r=>r.node.id==='cpu').note,undefined);
});

test('CPU report offers a second chance, then explains how to restore a missed block',()=>{
  const s=createBoardState();
  for(const e of s.enemies)if(e.id!=='cpu-borer')e.hp=0;
  const report=()=>inspectBoard(s).reports.find(r=>r.node.id==='cpu');
  stepBoard(s,16.35);
  assert.match(report().note,/бурение одним ударом · 5 с/);
  stepBoard(s,5);
  assert.match(report().note,/вернуть блок · 15 с/);
  stepBoard(s,14.9);
  assert.match(report().note,/диагностика восстановит/);
  assert.doesNotMatch(report().note,/вернуть блок/);
});
