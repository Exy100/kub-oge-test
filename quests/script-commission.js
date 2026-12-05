import {SCRIPT,RESONANT,SHARD} from '../catalog/script-weapon.js?v=2';

export function commissionItems(order){
  if(order.finished)return [{id:RESONANT,quantity:1}];
  return order.received?[{id:SCRIPT,quantity:1},{id:SHARD,quantity:1}]:[];
}

export function acceptSamples(order,bag){
  if(order.received)return true;
  const owned=new Set(bag.items().map(item=>item.id));
  owned.add(SCRIPT);owned.add(SHARD);
  if(owned.size>bag.capacity)return false;
  order.received=true;
  return true;
}

// The six contiguous test addresses belong to the clamp. Other addresses run the bench.
export const testAddresses=[1,2,3,5,6,7];
export function tuneScript(order,selected,bag){
  if(!order.received || !order.mounted || order.finished || selected.size!==testAddresses.length ||
      !testAddresses.every(address=>selected.has(address)))return false;
  const equipped=bag.loadouts.battle.weapon===SCRIPT;
  order.finished=true;
  if(equipped)bag.equip('battle','weapon',RESONANT);
  return true;
}
