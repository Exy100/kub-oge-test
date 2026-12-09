import { addScrewHeads, buildProcessorCooler } from './processor-cooler.js?v=2';
import { PLAYER_HEIGHT } from '../physics.js';

export function buildProcessorSocket(box, center) {
  const x = center - .55, z = -2.55;
  const {core,lights,lidY}=buildProcessorPackage(box,x,z,0);
  return {core,lights,rotors:buildProcessorCooler(box,x,z,lidY)};
}

export function buildProcessorPackage(box,x,z,baseY){
  const span = 3 * PLAYER_HEIGHT;
  const socket = span + .94;
  const foot = baseY+.24;
  box(x,baseY+.12,z,socket,.24,socket,0x263b38,true);
  // Package substrate, heat spreader and closed retainer, all parallel to the PCB.
  box(x,foot+.15,z,span,.30,span,0x376d5b,true);
  const core = box(x,foot+.675,z,span-.78,.75,span-.78,0xa6aeaa,true);
  const seatOffset=socket/2-.22;
  const socketScrews=[];
  for(const dx of [-1,1]) for(const dz of [-1,1]){
    socketScrews.push([x+dx*seatOffset,foot+.030,z+dz*seatOffset,-Math.PI/2,0,dx*.36,1.18]);
  }
  addScrewHeads(core.parent,socketScrews);
  for (const side of [-1,1]) {
    box(x+side*(span/2-.08),baseY+.49,z,.32,.32,span+.16,0x819091,true);
    box(x,baseY+.49,z+side*(span/2-.08),span-.48,.32,.32,0x819091,true);
  }
  // Hinged load plate with a lever latched down the right side.
  box(x,baseY+.59,z-span/2,2.7,.32,.34,0x667572,true);
  box(x+span/2+.22,baseY+.44,z,.10,.12,span+.38,0xc0b9a3,true);
  box(x+span/2-.08,baseY+.44,z+span/2+.14,.69,.12,.14,0xc0b9a3,true);
  box(x+span/2-.35,baseY+.44,z+span/2+.14,.32,.20,.22,0x394541,true);
  const lights = [-.38,0,.38].map(dx=>
    box(x+dx,baseY+.29,z+socket/2-.19,.23,.08,.14,0xd78a53));
  return {core,lights,lidY:foot+1.05};
}
