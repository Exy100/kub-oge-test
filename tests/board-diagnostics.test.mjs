import test from 'node:test';
import assert from 'node:assert/strict';
import {createBoardState,nodes} from '../quests/board-defense.js';
import {inspectBoard} from '../quests/board-diagnostics.js';

test('console follows the carrier to its home station and flags a GPU still at risk',()=>{
  const s=createBoardState(),e=s.enemies.find(e=>e.id==='logger');
  e.carrying=true;e.sector=2;e.clock=24;e.chewUntil=30;s.sectors--;
  let view=inspectBoard(s);
  assert.equal(view.priority.node.id,'keys');assert.match(view.reason,/6 с/);
  assert.match(view.reports.find(r=>r.node.id==='disk').note,/Кейлогер/);
  s.temperature=119;assert.equal(inspectBoard(s).priority.node.id,'gpu');
  s.broken=true;assert.equal(inspectBoard(s).priority.node.id,'keys');
});

test('console distinguishes a partial trace, pending control question and successful repair',()=>{
  const s=createBoardState();s.enemies.forEach(e=>e.hp=0);s.traces.disk=1;
  assert.equal(inspectBoard(s).priority.status,'Диагностика начата');
  s.traces.disk=3;assert.equal(inspectBoard(s).priority.status,'К проверке');
  s.fixed=nodes.map(n=>n.id);
  const view=inspectBoard(s);assert.equal(view.priority,undefined);assert.equal(view.active,0);
  assert.ok(view.reports.every(r=>r.status==='Исправен'));
});
