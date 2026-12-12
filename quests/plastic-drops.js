import {catalog} from '../catalog/index.js?v=13';
import {hoverPickup} from '../world/pickup-hover.js';
import {playRewardDrop} from '../audio/reward-drop.js';

export function createPlasticDrops({id,createBlock,drops,clock,parent,player,hasRoom,collect,notify,onDrop=playRewardDrop}){
  const pieces=new Map();
  let prototype;
  function show(drop){
    const mesh=prototype?prototype.clone():(prototype=createBlock());
    mesh.position.set(drop.x,.38,drop.z);
    mesh.rotation.y=drop.heading;
    mesh.visible=true;
    parent.add(mesh);
    pieces.set(mesh,drop);
    return mesh;
  }
  for(const drop of drops)if(!drop.collected)show(drop);

  function release(count,position,reduced,heading=.4){
    for(let i=0;i<count;i++){
      const side=count===1?0:(i===0?-.43:.43);
      const drop={x:position.x+side,z:position.z+.55,heading:heading+i,at:clock(),collected:false};
      drops.push(drop);
      const mesh=show(drop);
      mesh.position.y=reduced?.38:.88;
    }
    if(count)onDrop(id);
  }
  function animate(reduced){
    for(const [mesh,drop] of pieces){
      const age=Math.max(0,clock()-drop.at);
      hoverPickup(mesh,reduced?0:age,drop.heading,.38);
      if(!reduced && age<.45){
        const t=age/.45;
        mesh.position.y=.88+(mesh.position.y-.88)*t*t;
      }
    }
  }
  function take(ray,solids,obstacles){
    if(!pieces.size)return false;
    const hit=ray.intersectObjects([...pieces.keys()],false)[0];
    if(!hit || hit.object.position.distanceTo(player.position)>=6)return false;
    if([solids,obstacles].some(group=>ray.intersectObjects(group,false)[0]?.distance<hit.distance))return false;
    if(!hasRoom(id))return false;
    const mesh=hit.object,drop=pieces.get(mesh);
    drop.collected=true;
    pieces.delete(mesh);
    // The island owns the shared geometry. Only the visible copy flies to the wand.
    const flying=mesh.clone();
    mesh.visible=false;
    collect(flying);
    notify(catalog.get(id).name+' +1',1600);
    return true;
  }
  return {release,animate,take};
}
