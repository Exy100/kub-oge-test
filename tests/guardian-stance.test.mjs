import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {makeAntivirusGuardian} from '../world/antivirus-guardian.js';
import {buildDamagedDrive} from '../world/damaged-drive.js';

test('all six articulated legs meet planted feet throughout a reach and a drive collapse',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
  const island=new T.Group(),crab=makeAntivirusGuardian(island);
  const drive=buildDamagedDrive(island,(x,y,z,w,h,d)=>{
    const part=new T.Mesh(new T.BoxGeometry());
    part.position.set(x,y,z);part.scale.set(w,h,d);island.add(part);return part;
  },0,0);
  const plate=island.getObjectByName('hdd-guardian-footplate');
  const feet=crab.root.getObjectsByProperty('name','guardian-foot');
  const shins=crab.root.getObjectsByProperty('name','guardian-shin');
  assert.equal(feet.length,6);assert.equal(shins.length,6);
  crab.root.scale.setScalar(1.48);crab.root.position.z=1.9;
  const stance=feet.map(foot=>foot.position.clone());
  const target=new T.Vector3();
  for(const lost of [0,39,72,0]){
    crab.root.position.y=drive.pose(Array.from({length:lost},(_,i)=>i),20,true);
    const top=plate.position.y+plate.scale.y/2;
    for(const side of [-1,1])for(const reduced of [false,true]){
      target.set(side*2,.73,4.6);
      for(let frame=0;frame<=90;frame++){
        crab.pose(frame/60,{at:0,side,outcome:'caught'},target,reduced);
        island.updateMatrixWorld(true);
        for(const [i,foot] of feet.entries()){
          assert.ok(foot.position.distanceTo(stance[i])<1e-8);
          const ankle=foot.getWorldPosition(new T.Vector3());
          assert.ok(shins[i].localToWorld(new T.Vector3(.62,0,0)).distanceTo(ankle)<1e-6);
          const bounds=new T.Box3().setFromObject(foot,true);
          assert.ok(Math.abs(bounds.min.y-top)<1e-6);
          assert.ok(bounds.min.x>plate.position.x-plate.scale.x/2 && bounds.max.x<plate.position.x+plate.scale.x/2);
          assert.ok(bounds.min.z>plate.position.z-plate.scale.z/2 && bounds.max.z<plate.position.z+plate.scale.z/2);
        }
      }
    }
  }
});
