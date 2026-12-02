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
