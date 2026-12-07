import {SCRIPT,RESONANT,SHARD} from '../catalog/script-weapon.js?v=2';

export function commissionItems(order){
  if(order.finished)return [{id:RESONANT,quantity:1}];
  return order.received && !order.work?[{id:SCRIPT,quantity:1},{id:SHARD,quantity:1}]:[];
}

export function acceptSamples(order,bag){
  if(order.received)return true;
  const owned=new Set(bag.items().map(item=>item.id));
  owned.add(SCRIPT);owned.add(SHARD);
  if(owned.size>bag.capacity)return false;
  order.received=true;
  return true;
}

export function beginAssembly(order,bag){
  if(!order.received || order.work || order.finished)return false;
  order.restoreWeapon=bag.loadouts.battle.weapon===SCRIPT;
  if(order.restoreWeapon)bag.equip('battle','weapon',null);
  order.work='machining';
  order.workTime=0;
  return true;
}

export function takeResonance(order,bag){
  if(order.work!=='ready' || order.finished || !bag.canStore(RESONANT))return false;
  order.finished=true;
  delete order.work;
  delete order.workTime;
  if(order.restoreWeapon && !bag.loadouts.battle.weapon)bag.equip('battle','weapon',RESONANT);
  delete order.restoreWeapon;
  return true;
}
