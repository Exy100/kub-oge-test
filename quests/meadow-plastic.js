import {hoverPickup} from '../world/pickup-hover.js';
import {playRewardDrop} from '../audio/reward-drop.js';
import {createPlasticBlock} from '../world/plastic-block.js';

// Counts by landing sector, from the left flank to the right flank.
const yields=[2,0,1,0,0];

export function createMeadowPlastic(state,parent,player,hasRoom,collect,notify,onDrop=playRewardDrop){
  const drops=state.plasticDrops??=[];
  const pieces=new Map();
  let prototype;
  function show(drop){
    const mesh=prototype?prototype.clone():(prototype=createPlasticBlock());
    mesh.position.set(drop.x,.38,drop.z);
    mesh.rotation.y=drop.heading;
    mesh.visible=true;
    parent.add(mesh);
    pieces.set(mesh,drop);
    return mesh;
  }
  for(const drop of drops)if(!drop.collected)show(drop);

  function release(index,position,reduced){
    for(let i=0;i<yields[index];i++){
      const side=yields[index]===1?0:(i===0?-.43:.43);
      const drop={x:position.x+side,z:position.z+.55,heading:.4+index*.24+i,at:state.time,collected:false};
      drops.push(drop);
      const mesh=show(drop);
      mesh.position.y=reduced?.38:.88;
    }
    if(yields[index])onDrop('plastic');
  }
  function animate(reduced){
    for(const [mesh,drop] of pieces){
      const age=Math.max(0,state.time-drop.at);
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
    if(!hasRoom('plastic'))return false;
    const mesh=hit.object,drop=pieces.get(mesh);
    drop.collected=true;
    pieces.delete(mesh);
    // The island owns the shared geometry. Only the visible copy flies to the wand.
    const flying=mesh.clone();
    mesh.visible=false;
    collect(flying);
    notify('Пластик +1',1600);
    return true;
  }
  return {release,animate,take};
}
