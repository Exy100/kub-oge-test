import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../vendor/three.module.js';
import {MEMORY_PULSE, insideMemoryField, pulsePosition} from '../catalog/memory-pulse.js';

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

test('short and long throws leave the hand and land in the centre of the six plates',()=>{
  const end=new Vector3(0,MEMORY_PULSE.height,MEMORY_PULSE.rows/2);
  const arcs=[-1,-14].map(z=>{
    const hand=new Vector3(.3,1.5,z),point=new Vector3();
    assert.ok(pulsePosition(point,hand,0).distanceTo(hand)<1e-9);
    assert.ok(pulsePosition(point,hand,1).distanceTo(end)<1e-9);
    pulsePosition(point,hand,.5);
    assert.equal(point.z,(hand.z+end.z)/2);
    return point.y;
  });
  assert.ok(arcs[1]>arcs[0] && arcs[0]>1.5);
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
