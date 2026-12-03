import test from 'node:test';
import assert from 'node:assert/strict';
import {insideMemoryField} from '../catalog/memory-pulse.js';

test('Marya locks three cells across and two ahead, including their perimeter, at every tested heading',()=>{
  for(const yaw of [0,Math.PI/2,Math.PI,-.71]){
    const pulse={x:242.4,z:.35,yaw};
    const inside=(side,forward)=>insideMemoryField(pulse,{
      x:pulse.x+side*Math.cos(yaw)+forward*Math.sin(yaw),
      z:pulse.z-side*Math.sin(yaw)+forward*Math.cos(yaw)
    });
    for(const side of [-1,0,1])for(const forward of [.5,1.5])assert.ok(inside(side,forward));
    for(const side of [-1.5,1.5])for(const forward of [0,2])assert.ok(inside(side,forward));
    for(const [side,forward] of [[-1.501,1],[1.501,1],[0,-.001],[0,2.001]])assert.equal(inside(side,forward),false);
  }
});

test('brass jaws close, release, and stay steady in reduced motion',async()=>{
  const {poseClamp}=await import('../world/memory-pulse.js');
  const cuff={children:[{position:{}},{position:{}}]};
  function gap(remaining,reduced=false){
    poseClamp(cuff,remaining,reduced);
    assert.ok(cuff.visible);
    assert.equal(cuff.children[0].position.z,-cuff.children[1].position.z);
    return cuff.children[0].position.z;
  }
  assert.ok(gap(5)>gap(4.90));
  assert.equal(gap(4),0);
  assert.ok(gap(.1)>0);
  assert.equal(gap(5,true),0);
  assert.equal(gap(.1,true),0);
  poseClamp(cuff,0,false);
  assert.equal(cuff.visible,false);
});
