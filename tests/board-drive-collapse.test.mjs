import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {buildDamagedDrive} from '../world/damaged-drive.js';

test('the crab rides its support through six smooth collapses, a last-sector recovery and a full repair',()=>{
  const island=new T.Group();
  function solid(x,y,z,w,h,d){
    const mesh=new T.Mesh(new T.BoxGeometry());
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);island.add(mesh);return mesh;
  }
  const disk=buildDamagedDrive(island,solid,0,0);
  const perch=island.getObjectByName('hdd-antivirus-perch'),support=island.getObjectByName('hdd-perch-support');
  const tray=island.getObjectByName('hdd-baseplate'),halves=island.getObjectsByProperty('name','hdd-case-half');
  assert.equal(halves.length,2);
  assert.equal(support.visible,false);
  const lost=[];
  const pose=(t,reduced=false)=>{
    const y=disk.pose(lost,t,reduced);
    assert.ok(Math.abs(y-perch.localToWorld(new T.Vector3(0,.135,0)).y)<1e-8);
    assert.ok(Math.abs(y-support.position.y-support.scale.y/2)<1e-8);
    for(const half of halves){
      const trayTop=tray.position.y+tray.scale.y/2;
      assert.ok(half.scale.y>0 && Math.abs(half.position.y-half.scale.y/2-trayTop)<1e-8);
      assert.ok(Math.abs(half.position.y+half.scale.y/2-perch.parent.position.y)<1e-8);
    }
    return y;
  };
  const full=pose(0);
  let previous=full,lastDrop=0;
  for(let n=1;n<=72;n++){
    lost.push(n-1);
    assert.equal(pose(n),previous);
    const middle=pose(n+.35),settled=pose(n+.8);
    assert.ok(previous>middle && middle>settled);
    const drop=previous-settled;
    if(n%12===0)assert.ok(drop>lastDrop);
    previous=settled;lastDrop=drop;
  }
  assert.ok(previous>.64+.11*4 && previous<1.7);
  lost.pop();
  assert.equal(pose(73),previous);
  assert.ok(pose(74)>previous);
  lost.length=0;
  assert.equal(pose(75,true),full);
});
