import test from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Group,Vector3} from '../vendor/three.module.js';
import {createPhysicsState,movePlayer,PLAYER_RADIUS} from '../physics.js';
import {workshopModels} from '../world/repair-models.js';
import {adjacentCells,createBugEncounter} from '../world/bug-encounter.js';
import {createBugPatrol} from '../world/bug-patrol.js';

test('orange holds its ground through pauses between hits, then resumes patrol when the player leaves',()=>{
  const bug=workshopModels(new Group(),new BoxGeometry()).bug(0,0,0);
  const encounter=createBugEncounter(0,bug,0),g=bug.g;
  const visor=g.getObjectByName('bug-visor');
  const feet=g.getObjectsByProperty('name','bug-shin');
  const normal=feet.map(f=>f.position.clone()),start=g.position.clone();
  const player=start.clone();
  encounter.update(.12,player,false);
  assert.ok(visor.rotation.x>.3);
  assert.ok(feet[2].position.x<normal[2].x && feet[5].position.x>normal[5].x);
  assert.deepEqual(g.position,start);
  encounter.update(.5,player,false);
  assert.deepEqual(g.position,start);
  for(let hit=0;hit<2;hit++){
    const here=g.position.clone();
    encounter.hit(player,hit+1);encounter.update(.12,player,false);
    assert.deepEqual(g.position,here);
    assert.ok(visor.rotation.x>.3);
    encounter.update(.45,player,false);
    assert.deepEqual(g.position,here);
  }
  player.x+=4;encounter.update(.5,player,false);
  assert.deepEqual(g.position,start);
  player.x+=2;encounter.update(.5,player,false);
  assert.ok(g.position.distanceTo(start)>.1);
  bug.pose(1,0,true);assert.ok(visor.rotation.x>.3);
});

test('green notices either side, keeps patrolling and only leaps on even hits',()=>{
  const patrol=createBugPatrol(1);
  const models=workshopModels(new Group(),new BoxGeometry());
  const orange=models.bug(0,0,0);
  const baseline=orange.g.getObjectByName('copper-shield').material.color.clone();
  for(const side of [-1,1]){
    const bug=models.bug(1,0,0),encounter=createBugEncounter(1,bug,0);
    const origin=bug.g.position.clone(),player=new Vector3(),expected=new Vector3();
    patrol.sample(0,side*2,.3,player);
    const antenna=bug.g.getObjectByName('signal-antennae'),gem=bug.g.getObjectByName('bug-emerald');
    encounter.update(.2,player,false);
    assert.deepEqual(bug.g.position,origin);
    assert.equal(Math.sign(antenna.rotation.y),side);
    encounter.update(.23,player,false);
    encounter.update(.24,player,false);
    patrol.sample(patrol.distanceAt(.24),0,0,expected);
    assert.ok(bug.g.position.distanceTo(expected)<.01);
    encounter.hit(player,1);const hitPos=bug.g.position.clone();encounter.update(.14,player,true);
    assert.deepEqual(hitPos,bug.g.position);
    const landing=encounter.hit(player,2);
    const away=hitPos.clone().sub(player).normalize();
    assert.ok(landing.distanceTo(hitPos.clone().addScaledVector(away,2))<1e-8);
    encounter.update(.12,player,false);
    assert.ok(bug.g.position.y>.4);
    encounter.update(.12,player,false);
    assert.ok(bug.g.position.distanceTo(landing)<1e-8);
    encounter.update(.08,player,false);
    const returned=bug.g.position.clone();
    encounter.update(.02,player,false);
    assert.ok(bug.g.position.distanceTo(returned)<.04,'resume walking without snapping back');
    bug.pose(1,0,true);
    assert.ok(antenna.rotation.x>.9 && gem.material.color.r<.25);
    assert.ok(orange.g.getObjectByName('copper-shield').material.color.equals(baseline));
  }
});

test('orange pushes away on every third confirmed hit and chooses either whole distance',t=>{
  const bug=workshopModels(new Group(),new BoxGeometry()).bug(0,0,0);
  const encounter=createBugEncounter(0,bug,0);
  const away=new Vector3(.6,0,-.8),player=bug.g.position.clone().add(away);
  const roll=t.mock.method(Math,'random',()=>0);
  for(let hit=1;hit<=20;hit++){
    roll.mock.mockImplementation(()=>hit%2?0:.99);
    encounter.hit(player,hit);
    const moved=new Vector3();
    for(let frame=0;frame<24;frame++){
      encounter.update(.031,player,false);
      const v=encounter.shoveVelocity(.031);
      if(v){moved.x+=v.vx*.031;moved.z+=v.vz*.031}
    }
    const cells=hit%3?0:hit%2?2:3;
    assert.ok(moved.distanceTo(away.clone().multiplyScalar(cells))<1e-8);
  }
  assert.equal(roll.mock.callCount(),6);
});

test('orange waits facing backwards and aims the shove at a moving attacker',()=>{
  for(const reduced of [true,false]){
    const bug=workshopModels(new Group(),new BoxGeometry()).bug(0,0,0);
    const encounter=createBugEncounter(0,bug,0),g=bug.g,origin=g.position.clone();
    const player=origin.clone();player.z-=2;
    g.rotation.y=0;encounter.hit(player,3);
    assert.equal(encounter.shoveVelocity(.016),null);
    encounter.update(.04,player,reduced);
    assert.equal(encounter.shoveVelocity(.016),null);
    player.x+=2;player.z+=2;
    for(let frame=0;frame<30;frame++){
      encounter.update(1/60,player,reduced);
      const velocity=encounter.shoveVelocity(1/60);
      if(Math.abs(g.rotation.y-Math.PI/2)>.00001)assert.equal(velocity,null);
      else{assert.ok(velocity.vx>0 && Math.abs(velocity.vz)<1e-6);break}
    }
    assert.ok(Math.abs(g.rotation.y-Math.PI/2)<1e-5);
    assert.deepEqual(g.position,origin);
  }
});

test('green keeps the full distance along a clear diagonal or shortens a blocked leap',()=>{
  for(const diagonal of [true,false]){
    const bug=workshopModels(new Group(),new BoxGeometry()).bug(1,0,0);
    const start=new Vector3(4.8,0,-2.5);
    const clear=(x,z)=>z<=start.z+.5 || (diagonal && x>start.x+.2);
    const encounter=createBugEncounter(1,bug,0,clear);
    const player=start.clone();player.z--;
    const end=encounter.hit(player,10);
    assert.ok(end.z>start.z && clear(end.x,end.z));
    assert.ok(Math.abs(start.distanceTo(end)-(diagonal?2:1))<1e-7);
    encounter.advanceHop(.12,true);
    assert.equal(bug.g.position.y,0);
    encounter.advanceHop(.12,true);
    assert.ok(bug.g.position.distanceTo(end)<1e-8);
  }
});

test('an orange shove stops at a solid or at the island boundary',()=>{
  const bug=workshopModels(new Group(),new BoxGeometry()).bug(0,0,0);
  const encounter=createBugEncounter(0,bug,0);
  const wall={position:new Vector3(0,1,1.5),scale:new Vector3(2,2,1)};
  for(const solids of [[wall],[]]){
    const player=new Vector3(0,0,0),state=createPhysicsState();
    bug.g.position.set(0,0,-1);
    encounter.hit(player,3);
    for(let i=0;i<32;i++){
      encounter.update(1/50,player,false);
      const dt=1/50,velocity=encounter.shoveVelocity(dt);
      movePlayer(player,state,{dt,...velocity,limits:{x:[-10,10],z:[-9,1]}},solids);
    }
    assert.ok(Math.abs(player.z-(solids.length?1-PLAYER_RADIUS:1))<1e-7);
  }
});

test('all eight adjacent tiles and the occupied tile count, including across negative grid coordinates',()=>{
  const bug=new Vector3(-2.49,0,2.49);
  for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){
    const player=new Vector3(-2+dx+.49,3,2+dz-.49);
    assert.equal(adjacentCells(bug,player),Math.max(Math.abs(dx),Math.abs(dz))<=1);
  }
});

test('both beetles turn from behind, track a moving player and keep their heading at coincidence',()=>{
  for(const i of [0,1]){
    const bug=workshopModels(new Group(),new BoxGeometry()).bug(i,0,0);
    const encounter=createBugEncounter(i,bug,0),g=bug.g,start=g.rotation.y;
    const player=g.position.clone().add(new Vector3(-.8*Math.sin(start),0,-.8*Math.cos(start)));
    encounter.update(1/60,player,false);
    assert.ok(Math.abs(g.rotation.y-start)>0 && Math.abs(g.rotation.y-start)<.3);
    for(let n=0;n<20;n++)encounter.update(1/60,player,false);
    assert.ok(Math.cos(g.rotation.y-start)<-.9999);
    const held=g.rotation.y;
    encounter.update(.01,g.position.clone(),false);
    assert.equal(g.rotation.y,held);
    for(let n=0;n<90;n++){
      const yaw=start+Math.PI+.035*n;
      player.copy(g.position).add(new Vector3(.8*Math.sin(yaw),0,.8*Math.cos(yaw)));
      encounter.update(1/60,player,false);
      const target=Math.atan2(player.x-g.position.x,player.z-g.position.z);
      assert.ok(Math.cos(g.rotation.y-target)>.999);
    }
  }
});

test('alert is a single pulse, tolerates boundary jitter and quiets moving effects for reduced motion',()=>{
  const bug=workshopModels(new Group(),new BoxGeometry()).bug(0,0,0);
  const fx=bug.g.getObjectByName('bug-alert'),[floor,visor,sparks]=fx.children;
  const tick=(near,seconds,reduced=false)=>bug.alert.update(near,seconds,reduced);
  assert.equal(fx.visible,false);
  tick(true,.1);assert.ok(fx.visible && floor.visible && visor.visible && sparks.visible);
  tick(true,0);assert.equal(floor.material.uniforms.age.value,.1);
  tick(true,.5);tick(false,.09);tick(true,.02);assert.equal(fx.visible,false);
  tick(false,.4);tick(true,.06,true);
  assert.ok(fx.visible && !floor.visible && visor.visible && !sparks.visible);
  bug.alert.clear();assert.equal(fx.visible,false);
  bug.g.position.y=.48;tick(true,.1);
  assert.ok(floor.visible && Math.abs(floor.position.y+bug.g.position.y-.052)<1e-8);
});

test('Resonance marks both beetles above their unchanged HP anchor until release',()=>{
  const models=workshopModels(new Group(),new BoxGeometry());
  for(const i of [0,1]){
    const bug=models.bug(i,0,0), encounter=createBugEncounter(i,bug,0);
    const barPosition=bug.hp.position.clone(),origin=bug.g.position.clone();
    const player=new Vector3(10,0,10);
    encounter.bind(7,true);
    encounter.update(.25,player,false);
    const mark=bug.hp.getObjectByName('resonance-cross-lock');
    assert.equal(mark.parent,bug.hp);
    assert.ok(mark.visible);
    assert.deepEqual(bug.hp.position,barPosition);
    assert.deepEqual(bug.g.position,origin);
    encounter.update(6.6,player,false);
    assert.ok(mark.material.uniforms.closure.value<1);
    encounter.update(.2,player,false);
    assert.equal(mark.visible,false);
    assert.deepEqual(bug.hp.position,barPosition);
    encounter.bind(5,false);
    encounter.update(.3,player,true);
    assert.equal(mark.visible,false);
    encounter.bind(7,true);
    encounter.update(.01,player,true);
    assert.equal(mark.material.uniforms.closure.value,1);
    assert.equal(bug.hp.getObjectsByProperty('name','resonance-cross-lock').length,1);
  }
});
