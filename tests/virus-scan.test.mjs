import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {createVirusScan} from '../world/virus-scan.js';

function encounter(){
  const stage=new T.Group(),arm=new T.Group(),muzzle=new T.Group();
  arm.position.y=.94;stage.add(arm);arm.add(muzzle);
  const light={material:{emissiveIntensity:0}},solids=[];
  const player=new T.Vector3(0,0,5),enemy={hp:10,hold:0};
  let hits=0;
  const scan=createVirusScan(stage,{arm,muzzle,light,aimAt:()=>{}},solids,()=>hits++);
  const ribbon=stage.getObjectByName('virus-scan-ribbon');
  const advance=(t,reduced=false)=>{for(let i=0;i<Math.round(t*100);i++)scan.tick(.01,enemy,player,reduced)};
  const wall=()=>{const box=new T.Object3D();box.position.set(0,1,2);box.scale.set(1,2,.4);solids.push(box)};
  return {advance,ribbon,player,wall,enemy,hits:()=>hits};
}
test('scanner warns, delivers one flat hit, terminates at the player and recharges',()=>{
  const f=encounter();f.advance(.8);assert.ok(f.ribbon.visible);assert.equal(f.hits(),0);
  f.advance(.2);assert.equal(f.hits(),1);assert.ok(f.ribbon.scale.x>8*f.ribbon.scale.y);
  assert.ok(f.ribbon.scale.z>4 && f.ribbon.scale.z<5);
  f.advance(4);assert.equal(f.hits(),1);assert.ok(!f.ribbon.visible);
  f.advance(2);assert.equal(f.hits(),2);
});
test('locked aim can be dodged and new cover clips the sheet before damage',()=>{
  const dodge=encounter();dodge.advance(.5);dodge.player.x=2;dodge.advance(.55);assert.equal(dodge.hits(),0);
  const cover=encounter();cover.advance(.5);cover.wall();cover.advance(.55);
  assert.equal(cover.hits(),0);assert.ok(cover.ribbon.scale.z<2);
  const blocked=encounter();blocked.wall();blocked.advance(2);assert.ok(!blocked.ribbon.visible);
});
test('range, defeat and a script hold suppress the scanner; reduced motion keeps the warning',()=>{
  const far=encounter();far.player.z=10;far.advance(2);assert.ok(!far.ribbon.visible);
  for(const condition of [{hp:0},{hold:2}]){
    const f=encounter();f.advance(.5,true);assert.ok(f.ribbon.visible);
    Object.assign(f.enemy,condition);f.advance(1,true);
    assert.ok(!f.ribbon.visible);assert.equal(f.hits(),0);
  }
});
