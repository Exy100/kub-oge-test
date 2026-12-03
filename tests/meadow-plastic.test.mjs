import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {createMeadowPlastic} from '../quests/meadow-plastic.js';

test('plastic stays in the world when the bag is full and only uncollected pieces return',()=>{
  const state={time:12},parent=new T.Group(),player={position:new T.Vector3(0,0,2)};
  let room=false,sounds=0;
  const releases=[];
  const load=group=>createMeadowPlastic(state,group,player,()=>room,()=>sounds++,()=>{},id=>releases.push(id));
  const plastic=load(parent);
  const counts=[];
  for(let i=0;i<5;i++){
    const before=state.plasticDrops.length;
    plastic.release(i,new T.Vector3(i*4,1,0));
    counts.push(state.plasticDrops.length-before);
  }
  assert.deepEqual(counts,[2,0,1,0,0]);
  state.time+=1;
  plastic.animate(false);
  function aim(mesh){
    const eye=player.position.clone().add(new T.Vector3(0,1.5,0));
    return new T.Raycaster(eye,mesh.localToWorld(new T.Vector3(0,.25,0)).sub(eye).normalize());
  }
  const [first,second,far]=parent.children;
  const rotation=first.rotation.y,height=first.position.y;
  state.time+=.5;plastic.animate(false);
  assert.ok(Math.abs(first.rotation.y-rotation-.4)<1e-6);
  assert.ok(first.position.y>.24 && first.position.y!==height);
  assert.equal(plastic.take(aim(first),[],[]),false);
  assert.equal(sounds,0);
  assert.equal(state.plasticDrops.filter(d=>d.collected).length,0);
  room=true;
  assert.equal(plastic.take(aim(far),[],[]),false);
  const cover=new T.Mesh(new T.BoxGeometry(3,4,.1));
  cover.position.z=1;cover.updateMatrixWorld();
  assert.equal(plastic.take(aim(first),[cover],[]),false);
  assert.equal(plastic.take(aim(first),[],[]),true);
  assert.equal(plastic.take(aim(first),[],[]),false);
  assert.equal(plastic.take(aim(second),[],[]),true);
  assert.equal(sounds,2);
  const next=new T.Group(),resumed=load(next);
  assert.equal(next.children.length,1);
  player.position.x=8;resumed.take(aim(next.children[0]),[],[]);
  assert.equal(state.plasticDrops.filter(d=>d.collected).length,3);
  assert.deepEqual(releases,['plastic','plastic']);
});
