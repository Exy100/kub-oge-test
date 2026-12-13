import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Raycaster,Vector3} from '../vendor/three.module.js';
import {buildEthernetPort} from '../world/ethernet-port.js';

test('LAN enclosure exposes a single surface at the rails, latch guides and cover marking',()=>{
  const island=new Group();
  buildEthernetPort(island,0,0,null);
  island.updateMatrixWorld(true);
  function check(part,from,direction){
    const ray=new Raycaster(new Vector3(...from),new Vector3(...direction));
    const [front,next]=ray.intersectObject(island.getObjectByName(part),false);
    assert.ok(front && (!next || next.distance-front.distance>.001),
      part+' has a missing or overlapping face viewed from '+from);
  }
  for(const side of [-1,1]){
    for(const y of [1.12,1.73,2.42])check('lan-shield',[side*2.63,y,-4],[0,0,1]);
    check('lan-insulator',[0,2.47,1.52],[side,0,0]);
    check('lan-insulator',[side*.54,4,1.26],[0,-1,0]);
  }
});
