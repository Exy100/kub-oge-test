import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {createPlayerScript} from '../world/player-script.js';
import {RESONANT,SCRIPT} from '../catalog/script-weapon.js';
import {STAFF_ATTACK} from '../catalog/pulse-staff.js';

test('aim, landing, visible tiles and damage agree across the full Resonance range',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
  const stage={center:0,walkHalfWidth:20,walkHalfDepth:20};
  for(const [id,aim,expected] of [[RESONANT,1,1],[RESONANT,5.5,5.5],[RESONANT,10,10],
    [RESONANT,14,10],[RESONANT,Infinity,10],[SCRIPT,4,4]]){
    const island=new T.Group(),weapon=createPlayerScript(island);
    const player=new T.Object3D(),origin=new T.Vector3(0,1.5,0);
    const direction=new T.Vector3(0,Number.isFinite(aim)?-1.5/aim:0,-1).normalize();
    const cells=[];
    let damage,hold;
    assert.ok(weapon.cast(id,new T.Raycaster(origin,direction),player,stage,origin,(contains,duration,amount)=>{
      damage=amount;hold=duration;
      const rows=id===RESONANT?3:2;
      for(let x=-2;x<=2;x++)for(let r=-1;r<=rows;r++){
        if(contains({x,z:-expected+r-(rows-1)/2}))cells.push([x,r]);
      }
    }));
    const field=island.getObjectByName('player-script-field');
    const rows=id===RESONANT?3:2;
    const center=field.localToWorld(new T.Vector3(0,0,rows/2));
    assert.ok(Math.abs(center.z+expected)<1e-8 && Math.abs(center.x)<1e-8);
    weapon.tick(.71,false);
    const orb=field.getObjectByName('memory-core');
    assert.ok(orb.visible && orb.getWorldPosition(new T.Vector3()).distanceTo(center)<.6);
    assert.equal(damage,undefined);
    weapon.tick(.02,false);
    assert.equal(field.getObjectByName('contact-plates').count,3*rows);
    assert.equal(cells.length,3*rows);
    assert.ok(cells.every(([x,r])=>Math.abs(x)<=1 && r>=0 && r<rows));
    assert.equal(damage,id===RESONANT?STAFF_ATTACK.damage/2:2);
    assert.equal(hold,id===RESONANT?7:5);
  }
  const island=new T.Group(),weapon=createPlayerScript(island);
  const player=new T.Object3D(),origin=new T.Vector3(0,1.5,0);
  const cameraRay=new T.Raycaster(new T.Vector3(0,2,4),new T.Vector3(0,-1,-1).normalize());
  weapon.cast(RESONANT,cameraRay,player,stage,origin,()=>{});
  const center=island.getObjectByName('player-script-field').localToWorld(new T.Vector3(0,0,1.5));
  assert.ok(center.length()<1e-8,'aiming between the follow camera and the player casts at their feet');
});
