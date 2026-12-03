import * as T from '../vendor/three.module.js';

// Call with world coordinates. The returned contact is reused by the next query.
export function createMeadowSight(obstacles,solids,models,player){
  const caster=new T.Raycaster(),bounds=new T.Box3(),point=new T.Vector3();
  const low=new T.Vector3(-.27,.08,-.27),high=new T.Vector3(.27,1.73,.27);
  const hits=[],contact={kind:null,point:new T.Vector3()};
  let distance;
  function meshHit(mesh,kind){
    if(!mesh.visible || !mesh.isMesh)return;
    mesh.updateWorldMatrix(true,false);
    hits.length=0;
    mesh.raycast(caster,hits);
    for(const hit of hits)if(hit.distance<=distance){
      distance=hit.distance;contact.kind=kind;contact.point.copy(hit.point);
      caster.far=distance;
    }
  }
  return function sight(origin,end,shooter){
    caster.ray.origin.copy(origin);
    caster.ray.direction.subVectors(end,origin);
    distance=caster.ray.direction.length();
    contact.kind=null;contact.point.copy(end);
    if(distance<.001)return contact;
    caster.ray.direction.divideScalar(distance);
    caster.far=distance+.002;distance=caster.far;
    bounds.min.copy(player.position).add(low);bounds.max.copy(player.position).add(high);
    if(bounds.containsPoint(origin)){contact.kind='player';contact.point.copy(origin);return contact}
    if(caster.ray.intersectBox(bounds,point) && origin.distanceTo(point)<=distance){
      distance=origin.distanceTo(point);caster.far=distance;contact.kind='player';contact.point.copy(point);
    }
    models.pilot.traverseVisible(mesh=>{
      meshHit(mesh,mesh===models.shield?'shield':'pilot');
    });
    // Check world meshes separately from their invisible movement proxies.
    for(const mesh of solids)meshHit(mesh,'cover');
    for(const mesh of obstacles)meshHit(mesh,'cover');
    for(const drone of models.drones){
      if(drone!==shooter && drone.body.visible)drone.chassis.traverseVisible(mesh=>meshHit(mesh,'ally'));
    }
    return contact;
  };
}
