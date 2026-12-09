import { addScrewHeads, buildProcessorCooler } from './processor-cooler.js?v=2';
import { addSocketContacts } from './socket-contacts.js';
import { PLAYER_HEIGHT } from '../physics.js';

export function buildProcessorSocket(box, center) {
  const x = center - .55, z = -2.55;
  const {core,lights,lidY}=buildProcessorPackage(box,x,z,0);
  return {core,lights,rotors:buildProcessorCooler(box,x,z,lidY)};
}

export function buildProcessorPackage(box,x,z,baseY,{exposePins=false}={}){
  const span = 3 * PLAYER_HEIGHT;
  const socket = span + .94;
  const foot = baseY+.24;
  const seatHeight=exposePins ? .15 : .24;
  const substrateHeight=exposePins ? .12 : .30;
  const seatY=baseY+seatHeight,substrateTop=foot+.30;
  const seat=box(x,baseY+seatHeight/2,z,socket,seatHeight,socket,0x263b38,true);
  // Keep the heat spreader and the cooler at their installed height.
  box(x,substrateTop-substrateHeight/2,z,span,substrateHeight,span,0x376d5b,true);
  if(exposePins){
    const underside=substrateTop-substrateHeight;
    box(x,(seatY+underside)/2,z,span-1.0,underside-seatY,span-1.0,0x253530,true);
    addSocketContacts(seat.parent,x,z,seatY,underside,span);
  }
  const core = box(x,foot+.675,z,span-.78,.75,span-.78,0xa6aeaa,true);
  const seatOffset=socket/2-.22;
  const socketScrews=[];
  for(const dx of [-1,1]) for(const dz of [-1,1]){
    socketScrews.push([x+dx*seatOffset,seatY+.030,z+dz*seatOffset,-Math.PI/2,0,dx*.36,1.18]);
  }
  addScrewHeads(core.parent,socketScrews);
  const rimHeight=exposePins ? .16 : .32;
  const rimY=baseY+.65-rimHeight/2;
  for (const side of [-1,1]) {
    box(x+side*(span/2-.08),rimY,z,.32,rimHeight,span+.16,0x819091,true);
    box(x,rimY,z+side*(span/2-.08),span-.48,rimHeight,.32,0x819091,true);
  }
  // Hinged load plate with a lever latched down the right side.
  box(x,baseY+.59,z-span/2,2.7,.32,.34,0x667572,true);
  box(x+span/2+.22,baseY+.44,z,.10,.12,span+.38,0xc0b9a3,true);
  box(x+span/2-.08,baseY+.44,z+span/2+.14,.69,.12,.14,0xc0b9a3,true);
  box(x+span/2-.35,baseY+.44,z+span/2+.14,.32,.20,.22,0x394541,true);
  const lights = [-.38,0,.38].map(dx=>
    box(x+dx,seatY+.05,z+socket/2-.19,.23,.08,.14,0xd78a53));
  return {core,lights,lidY:foot+1.05};
}
