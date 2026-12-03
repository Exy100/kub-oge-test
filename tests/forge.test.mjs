import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createForgeState, answerBug, repairedBugs, toggleBit, craftByte, collectByte, insertByte, bitValue } from '../forge-state.js';
test('byte crafting requires exactly eight filled slots, including eight actual bits',()=>{
  const s=createForgeState();assert.equal(toggleBit(s,0),false);assert.equal(craftByte(s),false);
  s.bits=8;for(let i=0;i<7;i++)toggleBit(s,i);assert.equal(craftByte(s),false);
  toggleBit(s,7);assert.equal(s.bits,0);assert.equal(craftByte(s),true);assert.equal(s.bytes,0);assert.equal(s.pendingBytes,1);assert.equal(collectByte(s),true);assert.equal(s.bytes,1);
  assert.equal(s.slots.filter(Boolean).length,0);assert.equal(craftByte(s),false);
});
test('slots return bits without duplication and reject invalid indices',()=>{
  const s=createForgeState();s.bits=1;toggleBit(s,2);assert.equal(s.bits,0);toggleBit(s,2);assert.equal(s.bits,1);
  assert.equal(toggleBit(s,-1),false);assert.equal(toggleBit(s,8),false);assert.equal(s.bits,1);
});
test('four batches consume 32 bits and the byte reward is separate from the locked door',()=>{
  const s=createForgeState();assert.equal(insertByte(s,0),false);
  for(let batch=0;batch<4;batch++){
    s.bits+=8;for(let i=0;i<8;i++)toggleBit(s,i);assert.equal(craftByte(s),true);
    assert.equal(insertByte(s,batch),false);assert.equal(collectByte(s),true);assert.equal(insertByte(s,batch),true);assert.equal(insertByte(s,batch),false);
    assert.equal(s.unlocked,false);assert.equal(s.rewardEarned,batch===3);
  }
  assert.equal(s.crafted,4);assert.equal(s.bits,0);assert.equal(s.bytes,0);assert.equal(craftByte(s),false);
});
test('bit faces switch between zero and one each second',()=>{
  for(let seed=0;seed<8;seed++)for(let second=0;second<10;second++){
    assert.ok([0,1].includes(bitValue(second,seed)));
    assert.equal(bitValue(second+.9,seed),bitValue(second,seed));
    assert.notEqual(bitValue(second+1,seed),bitValue(second,seed));
  }
});

test('collecting a finished byte transfers it to the bag exactly once',()=>{
  const s=createForgeState();assert.equal(collectByte(s),false);s.bits=8;for(let i=0;i<8;i++)toggleBit(s,i);craftByte(s);
  assert.equal(s.pendingBytes,1);assert.equal(s.bytes,0);assert.equal(collectByte(s),true);assert.equal(collectByte(s),false);
  assert.equal(s.pendingBytes,0);assert.equal(s.bytes,1);
});

test('four finished bytes can wait on the tray and be collected as a batch',()=>{
  const s=createForgeState();for(let batch=0;batch<4;batch++){s.bits+=8;for(let i=0;i<8;i++)toggleBit(s,i);craftByte(s)}
  assert.equal(s.pendingBytes,4);assert.equal(s.bytes,0);assert.equal(s.unlocked,false);
  for(let i=0;i<4;i++)assert.equal(collectByte(s),true);
  assert.equal(collectByte(s),false);assert.equal(s.bytes,4);assert.equal(s.pendingBytes,0);
  for(let i=0;i<4;i++)assert.equal(insertByte(s,i),true);assert.equal(s.unlocked,false);
});

import { diagnostics } from '../quests/forge-tasks.js';

test('each controller ends in a practical memory test',()=>{
  const [counter,archive]=diagnostics;
  assert.equal(counter.tasks[2].answer,Math.ceil(counter.tasks[2].bits/8));
  assert.equal(archive.tasks[2].answer,'ram/rom');
  for(const bank of diagnostics)for(const task of bank.tasks.slice(0,2))assert.equal(new Set(task.choices).size,3);
});

test('a stored zero occupies a slot and survives withdrawing and inserting it again',()=>{
  const s=createForgeState();s.bits=1;s.bitDigits.push(0);
  toggleBit(s,3);assert.equal(s.slots[3],true);assert.equal(s.slotDigits[3],0);
  toggleBit(s,3);toggleBit(s,7);assert.equal(s.slotDigits[7],0);assert.equal(s.bits,0);
});

for(const bytesFirst of [false,true])test('gate requires both quests, bytes first = '+bytesFirst,()=>{
  const state=createForgeState();
  function offerBytes(){
    state.bytes=4;
    for(let i=0;i<4;i++){
      assert.equal(state.unlocked,false);
      assert.equal(insertByte(state,i),true);
    }
  }
  if(bytesFirst)offerBytes();
  for(const [i,bank] of diagnostics.entries()){
    assert.equal(answerBug(state,i,0,bank.tasks[0].answer),false);
    state.bugs[i].hp=0;
    for(const [step,task] of bank.tasks.entries()){
      const answer=task.kind==='calculation'?task.fields.map(field=>field[2]):task.answer;
      assert.equal(state.unlocked,false);
      assert.equal(answerBug(state,i,step+1,0),false);
      assert.equal(answerBug(state,i,step,(task.answer+1)%3),false);
      assert.equal(answerBug(state,i,step,answer),true);
      assert.equal(answerBug(state,i,step,answer),false);
    }
    assert.equal(repairedBugs(state),i+1);
  }
  if(!bytesFirst)offerBytes();
  assert.equal(state.unlocked,true);
  assert.equal(state.rewardEarned,true);
});

test('counter calculations match independent unit conversions and reject incomplete results',()=>{
  const tasks=diagnostics[0].tasks;
  const expected=[[96*2*8],[128*64*4/8/1024],[1024-256,768*1024,131072/1024,768*1024/128]];
  const state=createForgeState();Object.assign(state.bugs[0],{hp:0,solved:3});
  for(const [i,values] of expected.entries()){
    assert.deepEqual(tasks[i+3].fields.map(field=>field[2]),values);
    assert.equal(answerBug(state,0,i+3,values.slice(1)),false);
    assert.equal(answerBug(state,0,i+3,values.map(x=>x+1)),false);
    assert.equal(answerBug(state,0,i+3,values),true);
  }
});
