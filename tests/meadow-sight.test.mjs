import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {createMeadowSight} from '../quests/meadow-sight.js';

test('the live beam contacts the closest visible surface between the lens and the target',()=>{
  function cube(z){
    const mesh=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial());
    mesh.position.set(0,1,z);return mesh;
  }
  const pilot=new T.Group(),shield=cube(8);pilot.add(shield,cube(9));
  const player={position:new T.Vector3(10,0,0)};
  const shooter={body:new T.Group(),chassis:cube(.5)},ally={body:new T.Group(),chassis:cube(4)};
  const rock=cube(5),proxy=cube(2);proxy.visible=false;
  const sight=createMeadowSight([rock],[proxy],{pilot,shield,drones:[shooter,ally]},player);
  const origin=new T.Vector3(0,1,0),end=new T.Vector3(0,1,8);
  function check(kind,z){
    const hit=sight(origin,end,shooter);
    assert.equal(hit.kind,kind);assert.ok(Math.abs(hit.point.z-z)<1e-5);
  }
  check('ally',3.5);
  ally.body.visible=false;check('cover',4.5);
  rock.position.x=2;check('shield',7.5);
  player.position.set(0,0,3);check('player',2.73);
  ally.body.visible=true;ally.chassis.position.z=2;check('ally',1.5);
  player.position.x=6;ally.body.visible=false;
  // A laterally moving target has no contact at its former position.
  shield.position.x=4;check(null,8);
});
