import test from 'node:test';
import assert from 'node:assert/strict';
import {drillProgress,interruptBorer,repelEnemy,fragmentAge,secondsToDestruction,createBoardState,stepBoard,restoreBoardParts,chipOffset,track,targetable,returnSector,damageEnemy,nodes,threats,diagnose} from '../quests/board-defense.js';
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
  run(s,4);assert.ok(virus.carrying);const source=track(virus);run(s,16.5);assert.ok(!virus.carrying);assert.ok(track(virus).z-source.z>8);
  function capture(cell,roll){
    const state=createBoardState();state.crabTime=9.98;
    const seq=[cell,roll];const random=()=>seq.shift();
    stepBoard(state,.04,random);assert.equal(state.enemies[0].hp,10);
    stepBoard(state,.629,random);assert.equal(state.enemies[0].hp,10);
    stepBoard(state,.002,random);return state.enemies[0].hp;
  }
  assert.equal(capture(0,.099),0);assert.equal(capture(0,.1),10);assert.equal(capture(.91,0),10);
});
test('guardian contacts the live cell once, including when the player interrupts the wind-up',()=>{
  const s=createBoardState();s.crabTime=9.99;
  stepBoard(s,.02,()=>0);const scan=s.crabReach;
  assert.equal(scan.sighted,'virus');assert.equal(scan.outcome,'aim');
  damageEnemy(s.enemies[0],10);
  const noRoll=()=>assert.fail('empty cell must not roll capture');
  stepBoard(s,.7,noRoll);assert.equal(scan.outcome,'miss');
  stepBoard(s,.4,noRoll);
  s.crabTime=9.99;s.enemies.forEach(e=>e.hp=0);
  stepBoard(s,.02,noRoll);stepBoard(s,1,noRoll);assert.equal(s.crabReach,null);
});
test('carried sector is credited at contact once, including a large catch-up frame',()=>{
  function sample(frames){
    const s=createBoardState(),e=s.enemies[0];
    for(const other of s.enemies)if(other!==e)other.hp=0;
    Object.assign(e,{clock:1,carrying:true,sector:8,takenAt:1,stompTime:0});
    s.lostSectors=[8];s.sectors=71;s.crabTime=9.97;
    const rolls=[0,.099];
    for(const dt of frames)stepBoard(s,dt,()=>{assert.ok(rolls.length);return rolls.shift()});
    return [e.hp,s.sectors,s.lostSectors,s.crabReach.outcome,s.crabReach.fragment,rolls.length];
  }
  const expected=[0,72,[],'caught',8,0];
  assert.deepEqual(sample([2]),expected);
  assert.deepEqual(sample(Array(100).fill(.02)),expected);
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
  assert.equal(s.fixed.length,8);assert.equal(s.sectors,72);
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

test('CPU theft happens on the tile, pauses under capture and returns only an intercepted block',()=>{
  const s=createBoardState(),cpu=nodes.find(n=>n.id==='cpu'),e=s.enemies.find(e=>e.id==='cpu-virus');
  for(const other of s.enemies)if(other!==e && threats.find(t=>t[0]===other.id)[2]==='cpu')other.hp=0;
  run(s,95.8);assert.equal(s.cpuChips,8);
  e.hold=2;run(s,2);assert.equal(s.cpuChips,8);
  run(s,.4);assert.equal(s.cpuChips,7);assert.ok(e.carrying);
  const slot=chipOffset(7),p=track(e);
  assert.equal(p.x,cpu.x+slot.x);assert.equal(p.z,cpu.z+slot.z);
  run(s,15);assert.ok(!e.carrying && Math.hypot(track(e).x-p.x,track(e).z-p.z)>6);
  returnSector(s,e);assert.equal(s.cpuChips,7);
  run(s,210);assert.ok(e.carrying);assert.equal(s.cpuChips,6);
  const disk=s.sectors;
  damageEnemy(e,10);returnSector(s,e);returnSector(s,e);
  assert.equal(s.cpuChips,7);assert.equal(s.sectors,disk);
  serviceTasks.cpu.cards.forEach((_,i)=>submitCard(s,'cpu',i));
  assert.equal(diagnose(s,cpu,cpu.correct),'fixed');assert.equal(s.cpuChips,8);
});

test('older boards keep their disk damage and completed CPU repair when reopened',()=>{
  const s=createBoardState();s.enemies=s.enemies.filter(e=>!e.id.startsWith('cpu-'));delete s.lostChips;delete s.cpuChips;delete s.lostSectors;s.sectors=3;s.fixed.push('cpu');
  restoreBoardParts(s);restoreBoardParts(s);
  assert.equal(s.enemies.filter(e=>e.id==='cpu-virus').length,1);
  run(s,8);assert.equal(s.cpuChips,8);assert.ok(s.enemies.filter(e=>e.id.startsWith('cpu-')).every(e=>e.hp===0));
});

test('intercepting one disk carrier returns its own wedge even after another sector was lost',()=>{
  const s=createBoardState(),virus=s.enemies[0];
  run(s,4);const held=virus.sector;run(s,3);
  const other=s.lostSectors.filter(index=>index!==held);assert.ok(other.length);
  returnSector(s,virus);assert.deepEqual(s.lostSectors,other);assert.equal(s.sectors,72-other.length);
});

test('the drive has six independently stealable layers, with an intercepted block restored to its own layer',()=>{
  const s=createBoardState(),thief=s.enemies[0],taken=[];
  for(const enemy of s.enemies)if(enemy!==thief)enemy.hp=0;
  const steal=()=>{thief.clock=2.95;stepBoard(s,.1,()=>.99);return thief.sector};
  for(let i=0;i<72;i++){
    const id=steal();
    assert.equal(Math.floor(id/12),Math.floor(i/12));
    if(i===68){
      returnSector(s,thief);assert.ok(!s.lostSectors.includes(id));
      assert.equal(steal(),id);
    }
    taken.push(id);
    stepBoard(s,17.4,()=>.99);
  }
  assert.equal(new Set(taken).size,72);assert.equal(s.sectors,0);
  steal();assert.ok(!thief.carrying);
});

test('migration preserves the damage proportion, carried sector and repaired legacy drives',()=>{
  const s=createBoardState(),carrier=s.enemies[0];
  s.sectors=10;s.lostSectors=[8,3];carrier.carrying=true;carrier.sector=8;
  restoreBoardParts(s);restoreBoardParts(s);
  assert.equal(s.sectors,60);assert.equal(s.lostSectors.length,12);
  returnSector(s,carrier);assert.equal(s.sectors,61);assert.ok(s.lostSectors.includes(20));
  for(const remaining of [0,12]){
    const legacy=createBoardState();legacy.sectors=remaining;delete legacy.lostSectors;
    if(remaining===12)legacy.fixed.push('disk');
    restoreBoardParts(legacy);assert.equal(legacy.sectors,remaining*6);
  }
});

test('48-fragment saves preserve damage and carried IDs when upgraded to 72',()=>{
  for(let count=0;count<=48;count++){
    const s=createBoardState(),carrier=s.enemies[0];
    // Coprime stride covers every ID, including gaps in partially repaired wedges.
    s.lostSectors=Array.from({length:count},(_,i)=>(i*17+47)%48);
    s.sectors=48-count;
    if(count){carrier.carrying=true;carrier.sector=s.lostSectors[0]}
    restoreBoardParts(s);
    const lost=[...s.lostSectors];
    assert.equal(new Set(lost).size,Math.round(count*1.5));
    assert.ok(lost.every(id=>id>=0 && id<72));
    assert.equal(s.sectors,72-lost.length);
    restoreBoardParts(s);
    assert.deepEqual(s.lostSectors,lost);
    if(count){
      returnSector(s,carrier);
      assert.deepEqual(s.lostSectors,lost.filter(id=>id!==47));
      assert.equal(s.sectors,73-lost.length);
    }
  }
});

test('each HDD thief alternates plastic and circuit on successful bites, including across saves',()=>{
  for(const [id,at,period] of [['virus',3,18],['virus-north',3,18],['cipher',3,18],['wiper',3,18],['rootkit',6,10]]){
    let s=createBoardState();
    for(const e of s.enemies)if(e.id!==id)e.hp=0;
    for(const [i,plastic] of [true,false,true].entries()){
      const e=s.enemies.find(enemy=>enemy.id===id);
      e.clock=at+period*i-.1;
      stepBoard(s,.2,()=>.99);
      assert.equal(e.plasticFragment,plastic,id);
      assert.equal(s.sectors,71,id);
      s=restoreBoardParts(JSON.parse(JSON.stringify(s)));
      const loaded=s.enemies.find(enemy=>enemy.id===id);
      assert.equal(loaded.plasticFragment,plastic,id);
      returnSector(s,loaded);
      assert.equal(s.sectors,72,id);
    }
  }
});

test('each HDD attacker allows ten active seconds after setting the fragment down',()=>{
  for(const [id,at,travel] of [['virus',3,7],['virus-north',3,7],['wiper',3,7],['cipher',3,7],['rootkit',6,1.5]]){
    const s=createBoardState(),e=s.enemies.find(enemy=>enemy.id===id);
    for(const enemy of s.enemies)if(enemy!==e)enemy.hp=0;
    // Leave exactly one fragment, so the rootkit cannot take another at the deadline.
    s.lostSectors=Array.from({length:71},(_,i)=>i);s.sectors=1;e.clock=at-.25;
    stepBoard(s,.25,()=>.99);
    assert.equal(e.plasticFragment,true,id);
    assert.equal(e.takenAt,at,id);assert.equal(e.sector,71,id);assert.equal(s.sectors,0,id);
    e.hold=2;
    stepBoard(s,2,()=>.99);assert.equal(e.clock,at,id);
    stepBoard(s,travel+.4,()=>.99);
    const site=track(e);
    assert.ok(Math.abs(secondsToDestruction(e)-10)<1e-8,id);
    stepBoard(s,9.99,()=>.99);assert.ok(e.carrying,id);
    assert.deepEqual(track(e),site,id);
    assert.ok(Math.abs(secondsToDestruction(e)-.01)<1e-8,id);
    const saved=restoreBoardParts(JSON.parse(JSON.stringify(s)));
    const caught=saved.enemies.find(enemy=>enemy.id===id);
    assert.equal(fragmentAge(caught),fragmentAge(e));
    returnSector(saved,caught);returnSector(saved,caught);
    assert.equal(saved.sectors,1,id);assert.ok(!saved.lostSectors.includes(71),id);
    stepBoard(s,.011,()=>.99);
    assert.ok(!e.carrying,id);assert.equal(e.sector,null,id);
    assert.equal(e.plasticFragment,true,id);
    returnSector(s,e);assert.equal(s.sectors,0,id);
  }
});

test('CPU stomp starts after lowering, pauses and ends at ten seconds on all three routes',()=>{
  for(const id of ['cpu-virus','cpu-cutter','cpu-borer']){
    const s=createBoardState(),e=s.enemies.find(enemy=>enemy.id===id);
    for(const other of s.enemies)if(other!==e)other.hp=0;
    e.clock=5;e.chipTarget=0;
    stepBoard(s,id==='cpu-borer'?10.75:5.9);
    const site=track(e);
    assert.ok(Math.abs(secondsToDestruction(e)-10)<1e-8,id);
    stepBoard(s,5);e.hold=2;stepBoard(s,6.999);
    assert.deepEqual(track(e),site,id);
    assert.ok(e.carrying && Math.abs(secondsToDestruction(e)-.001)<1e-8,id);
    stepBoard(s,.001);
    assert.equal(e.carrying,false,id);
    returnSector(s,e);assert.equal(s.cpuChips,7,id);
  }
});

test('legacy saves with a stolen sector or CPU tile resume at the drop site',()=>{
  const s=createBoardState(),root=s.enemies.find(e=>e.id==='rootkit'),cpu=s.enemies.find(e=>e.id==='cpu-borer');
  Object.assign(root,{clock:14,chewUntil:16,carrying:true,sector:2});
  Object.assign(cpu,{clock:11,carrying:true,chipTarget:3});
  restoreBoardParts(s);restoreBoardParts(s);
  assert.equal(root.clock,7.5);assert.equal(fragmentAge(root),8);
  assert.equal(cpu.clock,10.5);assert.equal(fragmentAge(cpu),5);
});

test('a legacy thief resumes the recovery timer and a repaired disk clears remote bites',()=>{
  const s=createBoardState(),virus=s.enemies[0];
  virus.carrying=true;virus.clock=8;virus.sector=0;s.lostSectors=[0];s.sectors=71;
  restoreBoardParts(s);assert.equal(fragmentAge(virus),5);
  const root=s.enemies.find(enemy=>enemy.id==='rootkit');root.clock=5.9;
  stepBoard(s,.2,()=>.99);assert.ok(root.carrying);
  for(const [i,entry] of threats.entries())if(entry[2]==='disk')s.enemies[i].hp=0;
  const disk=nodes[0];serviceTasks.disk.cards.forEach((_,i)=>submitCard(s,'disk',i));
  assert.equal(diagnose(s,disk,disk.correct),'fixed');
  assert.equal(s.sectors,72);assert.ok(!root.carrying);assert.equal(root.sector,null);
});

test('guardian stays idle without a disk threat in the selected cell',()=>{
  const s=createBoardState(),noRoll=()=>assert.fail('no eligible target');
  for(const e of s.enemies)if(['virus','virus-north','wiper','cipher','rootkit'].includes(e.id))e.hp=0;
  s.crabTime=9.99;stepBoard(s,.02,noRoll);
  assert.equal(s.crabReach,null);
  const virus=s.enemies[0];virus.hp=10;s.crabTime=9.99;
  stepBoard(s,.02,()=>.9);assert.equal(s.crabReach,null);
  s.fixed.push('disk');s.crabTime=9.99;stepBoard(s,.02,noRoll);
  assert.equal(s.crabReach,null);
});

test('guardian can still recover the final HDD fragment until it is crushed',()=>{
  const s=createBoardState(),virus=s.enemies[0];
  s.enemies.forEach(e=>{if(e!==virus)e.hp=0});
  s.lostSectors=Array.from({length:72},(_,i)=>i);s.sectors=0;s.crabTime=9.99;
  stepBoard(s,.02,()=>assert.fail('empty disk with no carried fragment'));
  assert.equal(s.crabReach,null);
  Object.assign(virus,{carrying:true,sector:71,takenAt:0,stompTime:0});
  s.crabTime=9.99;const note=stepBoard(s,.8,()=>0);
  assert.match(note,/Вирус пойман.*Сектор возвращён/);
  assert.equal(s.crabReach.outcome,'caught');assert.equal(s.sectors,1);
});

test('catching a disk attacker before it bites only disables the attacker',()=>{
  const s=createBoardState();s.crabTime=9.99;
  const note=stepBoard(s,.8,()=>0);
  assert.equal(note,'Антивирус: Вирус пойман.');
  assert.equal(s.enemies[0].hp,0);assert.equal(s.sectors,72);
  assert.equal(s.crabReach.fragment,undefined);
});

test('three CPU thieves steal distinct tiles and the guard gates the final repair',()=>{
  const s=createBoardState(),cpu=nodes.find(n=>n.id==='cpu');
  const thieves=s.enemies.filter(e=>['cpu-virus','cpu-cutter','cpu-borer'].includes(e.id));
  assert.equal(thieves.length,3);
  // Hold the other two at the approach until the last second of drilling.
  const raidStart={'cpu-virus':90,'cpu-cutter':180,'cpu-borer':18};
  for(const e of thieves){e.clock=raidStart[e.id]+5;if(e.id!=='cpu-borer')e.hold=4.85}
  stepBoard(s,5.95);assert.equal(s.cpuChips,5);
  assert.equal(new Set(s.lostChips).size,3);
  for(const e of thieves){
    const slot=chipOffset(e.chipTarget),p=track(e);
    assert.ok(e.carrying && s.lostChips.includes(e.chipTarget));
    assert.equal(p.x,cpu.x+slot.x);assert.equal(p.z,cpu.z+slot.z);
  }
  for(const e of thieves){
    damageEnemy(e,10);returnSector(s,e);returnSector(s,e);
    assert.ok(!s.lostChips.includes(e.chipTarget));
  }
  assert.equal(s.cpuChips,8);
  serviceTasks.cpu.cards.forEach((_,i)=>submitCard(s,'cpu',i));
  assert.equal(diagnose(s,cpu,cpu.correct),'occupied');
  damageEnemy(s.enemies.find(e=>e.id==='cpu-guard'),10);
  assert.equal(diagnose(s,cpu,cpu.correct),'fixed');
});

test('loading the original CPU encounter adds the three newcomers just once',()=>{
  const s=createBoardState();s.enemies=s.enemies.slice(0,10);delete s.lostChips;
  s.cpuChips=6;const old=s.enemies.at(-1);
  Object.assign(old,{hp:4,carrying:true,chipTarget:6});
  restoreBoardParts(s);restoreBoardParts(s);
  assert.deepEqual(s.enemies.map(e=>e.id),threats.map(t=>t[0]));
  assert.deepEqual(s.lostChips,[6,7]);
  returnSector(s,old);assert.equal(s.cpuChips,7);assert.deepEqual(s.lostChips,[7]);
});

test('CPU raids stay staggered for nine minutes, including a reload between thefts',()=>{
  let state=createBoardState();
  for(const [i,at] of [21.35,96,174,251.1,320.9,398.9,480.85,545.8].entries()){
    const id=['cpu-borer','cpu-virus','cpu-cutter'][i%3];
    stepBoard(state,at-state.clock-.01);
    assert.equal(state.cpuChips,8-i);
    stepBoard(state,.02);
    assert.equal(state.cpuChips,7-i);
    assert.equal(new Set(state.lostChips).size,i+1);
    const thief=state.enemies.find(e=>e.id===id);
    assert.ok(thief.carrying,id);
    assert.ok(Math.abs(secondsToDestruction(thief)-14.89)<1e-6);
    stepBoard(state,14.90);
    assert.ok(!thief.carrying);
    if(i===3)state=restoreBoardParts(JSON.parse(JSON.stringify(state)));
  }
  assert.ok(Math.abs(state.clock-560.71)<1e-6);
});

test('CPU thieves stop to stomp only after carrying a tile away at different frame rates',()=>{
  for(const hz of [15,30,60]){
    const s=createBoardState(),cpu=nodes.find(n=>n.id==='cpu');
    const thieves=s.enemies.filter(e=>e.id.startsWith('cpu-') && e.id!=='cpu-guard');
    const guard=track(s.enemies.find(e=>e.id==='cpu-guard'));
    let previous=thieves.map(track);
    for(let i=0;i<580*hz;i++){
      stepBoard(s,1/hz,()=>.99);
      const current=thieves.map(track);
      for(const [j,p] of current.entries()){
        const e=thieves[j],phase=e.clock%18,old=previous[j];
        const speed=Math.hypot(p.x-old.x,p.z-old.z)*hz;
        assert.ok(speed<4,'continuous route across the cycle seam');
        const stamping=e.carrying && phase>=10.5;
        const leaving=phase>=12 && phase<12+1/hz;
        if(stamping && e.stompTime>=1/hz){
          assert.ok(speed<.001,e.id+' slides while stamping');
        }else if(!stamping && !leaving && (e.chipTarget===null || phase<5.74 || phase>6.35+1/hz)){
          assert.ok(speed>.65,e.id+' unexpectedly stopped at '+phase);
        }
        if(e.chipTarget!==null && phase>5.76 && phase<6.34){
          const slot=chipOffset(e.chipTarget);
          assert.deepEqual([p.x,p.z],[cpu.x+slot.x,cpu.z+slot.z]);
        }
        for(const other of [...current.slice(j+1),guard]){
          assert.ok(Math.hypot(p.x-other.x,p.z-other.z)>1.35,'room to pass other models');
        }
      }
      previous=current;
    }
    assert.equal(s.cpuChips,0,`all eight tiles taken at ${hz} fps`);
    assert.ok(thieves.every(e=>e.chipTarget===null),'after all eight tiles are taken, patrol outside');
    const held=thieves[0],start=track(held);
    held.hold=1;stepBoard(s,1,()=>.99);assert.deepEqual(track(held),start);
    stepBoard(s,1/hz,()=>.99);assert.notDeepEqual(track(held),start);
  }
});

test('the guardian can intercept the Cipher in its recessed patrol lane',()=>{
  const state=createBoardState(),e=state.enemies.find(enemy=>enemy.id==='cipher');
  for(const other of state.enemies)if(other!==e)other.hp=0;
  e.clock=0;state.crabTime=9.99;
  stepBoard(state,.02,()=>.99);
  assert.equal(state.crabReach.sighted,e.id);
  assert.equal(state.crabReach.z,track(e).z);
  stepBoard(state,.7,()=>0);
  assert.equal(state.crabReach.outcome,'caught');
});

test('north HDD pair survives reloads and respects a completed repair',()=>{
  for(const repaired of [false,true]){
    const s=createBoardState();s.enemies=s.enemies.filter(e=>!e.id.endsWith('-north'));
    if(repaired)s.fixed.push('disk');
    restoreBoardParts(s);restoreBoardParts(s);
    const north=s.enemies.filter(e=>e.id.endsWith('-north'));
    assert.equal(north.length,2);
    for(const e of north){
      assert.equal(e.hp,repaired?0:10);
      assert.ok(track(e).z<nodes[0].z);
    }
    if(repaired)continue;
    const virus=north[0],south=s.enemies[0];virus.clock=south.clock=2.98;
    stepBoard(s,.04);assert.ok(virus.carrying && south.carrying);
    assert.notEqual(virus.sector,south.sector);
    const before=s.sectors;returnSector(s,virus);
    assert.equal(s.sectors,before+1);assert.ok(south.carrying);
  }
});

function soloBorer(){
  const s=createBoardState(),e=s.enemies.find(enemy=>enemy.id==='cpu-borer');
  for(const other of s.enemies)if(other!==e)other.hp=0;
  return {s,e};
}

test('borer gives a head start, then drills for five active seconds across frames, holds and reloads',()=>{
  for(const hz of [1,15,60,144]){
    const {s,e}=soloBorer();
    stepBoard(s,16.34);assert.equal(drillProgress(e),null);
    stepBoard(s,.01);assert.ok(Math.abs(drillProgress(e))<1e-7);
    const planted=track(e);
    for(let i=0;i<hz*2;i++)stepBoard(s,1/hz);
    assert.ok(Math.abs(drillProgress(e)-.4)<1e-7);
    const copy=restoreBoardParts(JSON.parse(JSON.stringify(s)));
    const saved=copy.enemies.find(enemy=>enemy.id===e.id);
    assert.equal(drillProgress(saved),drillProgress(e));
    saved.hold=3;stepBoard(copy,5.999);
    assert.deepEqual(track(saved),planted);assert.equal(copy.cpuChips,8);
    assert.ok(drillProgress(saved)>.999);
    stepBoard(copy,.001);
    assert.equal(drillProgress(saved),null);assert.equal(copy.cpuChips,7);
    assert.ok(Math.abs(secondsToDestruction(saved)-14.9)<1e-7);
  }
});

test('one interruption saves the tile during drilling, escape or the last instant of stomping',()=>{
  for(const time of [16.5,21.349,21.351,24,36.249]){
    const {s,e}=soloBorer();
    stepBoard(s,time);
    const before=track(e);
    assert.equal(interruptBorer(s,e),true);
    assert.ok(Math.hypot(track(e).x-before.x,track(e).z-before.z)<1e-8);
    assert.equal(interruptBorer(s,e),false);
    assert.equal(drillProgress(e),null);
    stepBoard(s,6);assert.equal(s.cpuChips,8);assert.deepEqual(s.lostChips,[]);
  }
  const {s,e}=soloBorer();
  stepBoard(s,19);
  const p=track(e);
  repelEnemy(s,e,{age:0,x:1,z:0},p.x,p.z);
  assert.equal(drillProgress(e),null);
  stepBoard(s,8);assert.equal(s.cpuChips,8);
});

test('a missed rescue never blocks repair even after all eight tiles are gone',()=>{
  const {s,e}=soloBorer();
  stepBoard(s,36.251);
  assert.equal(interruptBorer(s,e),false);
  assert.equal(s.cpuChips,7);
  stepBoard(s,1610);assert.equal(s.cpuChips,0);assert.equal(drillProgress(e),null);
  damageEnemy(e,10);
  const cpu=nodes.find(n=>n.id==='cpu');
  serviceTasks.cpu.cards.forEach((_,i)=>submitCard(s,'cpu',i));
  assert.equal(diagnose(s,cpu,cpu.correct),'fixed');
  assert.equal(s.cpuChips,8);assert.deepEqual(s.lostChips,[]);
});
