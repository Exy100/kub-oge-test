import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {createMeadowPlastic} from '../quests/meadow-plastic.js';

test('plastic stays in the world when the bag is full and only uncollected pieces return',()=>{
  const state={time:12},parent=new T.Group(),player={position:new T.Vector3()};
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
  plastic.take();
  assert.equal(sounds,0);
  assert.equal(state.plasticDrops.filter(d=>d.collected).length,0);
  room=true;plastic.take();plastic.take();plastic.take();
  assert.equal(sounds,2);
  const next=new T.Group(),resumed=load(next);
  assert.equal(next.children.length,1);
  assert.equal(resumed.nearest(),null);
  player.position.x=8;resumed.take();
  assert.equal(state.plasticDrops.filter(d=>d.collected).length,3);
  assert.deepEqual(releases,['plastic','plastic']);
});
