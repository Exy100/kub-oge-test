import {playRewardDrop} from '../audio/reward-drop.js';
import {createPlasticBlock} from '../world/plastic-block.js';

// Counts by landing sector, from the left flank to the right flank.
const yields=[2,0,1,0,0];

export function createMeadowPlastic(state,parent,player,hasRoom,collect,notify,onDrop=playRewardDrop){
  const drops=state.plasticDrops??=[];
  const pieces=new Map();
  let prototype;
  function show(drop,height=.03){
    const mesh=prototype?prototype.clone():(prototype=createPlasticBlock());
    mesh.position.set(drop.x,height,drop.z);
    mesh.rotation.y=drop.heading;
    mesh.visible=true;
    parent.add(mesh);
    pieces.set(drop,mesh);
  }
  for(const drop of drops)if(!drop.collected)show(drop);

  function release(index,position,reduced){
    for(let i=0;i<yields[index];i++){
      const side=yields[index]===1?0:(i===0?-.43:.43);
      const drop={x:position.x+side,z:position.z+.55,heading:.4+index*.24+i,at:state.time,collected:false};
      drops.push(drop);
      show(drop,reduced?.03:.88);
    }
    if(yields[index])onDrop('plastic');
  }
  function animate(reduced){
    for(const [drop,mesh] of pieces){
      const t=reduced?1:Math.min(1,(state.time-drop.at)/.45);
      mesh.position.y=.03+.85*(1-t*t);
    }
  }
  function nearest(){
    let nearest=null,range=1.75;
    for(const [drop,mesh] of pieces){
      const dx=drop.x-player.position.x,dz=drop.z-player.position.z;
      const distance=Math.hypot(dx,dz);
      if(distance<range && Math.abs(player.position.y-mesh.position.y)<1.5){nearest=drop;range=distance}
    }
    return nearest;
  }
  function take(){
    const drop=nearest();
    if(!drop || !hasRoom('plastic'))return;
    const mesh=pieces.get(drop);
    drop.collected=true;
    mesh.visible=false;
    pieces.delete(drop);
    collect();
    notify('Пластик +1',1600);
  }
  return {release,animate,nearest,take};
}
