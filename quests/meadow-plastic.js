import {createPlasticBlock} from '../world/plastic-block.js?v=2';
import {createPlasticDrops} from './plastic-drops.js';

// Counts by landing sector, from the left flank to the right flank.
const yields=[2,0,1,0,0];

export function createMeadowPlastic(state,parent,player,hasRoom,collect,notify,onDrop){
  const plastic=createPlasticDrops({id:'plastic',createBlock:createPlasticBlock,
    drops:state.plasticDrops??=[],clock:()=>state.time,parent,player,hasRoom,collect,notify,onDrop});
  return {...plastic,release(index,position,reduced){
    plastic.release(yields[index],position,reduced,.4+index*.24);
  }};
}
