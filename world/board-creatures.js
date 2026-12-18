import {buildCpuCutter} from './cpu-cutter.js?v=2';
import {buildAntiAV} from './anti-av.js';
import {buildCpuVirus} from './cpu-virus.js?v=2';
import {buildCpuBorer} from './cpu-borer.js?v=3';
import {buildRamGhost} from './ram-ghost.js?v=2';
import {buildBootLocker} from './boot-locker.js?v=3';
import * as T from '../vendor/three.module.js';
import {diskRaiderWorkshop} from './disk-raiders.js?v=24';
import {createWormBuilder} from './network-worm.js?v=2';
import {buildMinerSnail} from './miner-snail.js?v=7';
import {createResonanceLock} from './resonance-lock.js';

// Shared geometry and finishes across the living pieces. Feet are rigged at the hip.
export function boardCreatures(island,snailFinish,reflections,caseMaterial){
  const cube=new T.BoxGeometry(1,1,1);
  const materials=new Map(),ink=0x293945;
  function mesh(parent,shape,color,x,y,z,w,h,d){
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.56,metalness:.16}));
    const obj=new T.Mesh(shape,materials.get(color));obj.position.set(x,y,z);obj.scale.set(w,h,d);
    parent.add(obj);return obj;
  }
  const buildWorm=createWormBuilder(reflections),{buildRaider,virusPart}=diskRaiderWorkshop(reflections,caseMaterial);
  return function build(id,carriedTile,chewsDisk=false){
    const root=new T.Group(),body=new T.Group(),legs=[];
    root.name='board-'+id;root.add(body);island.add(root);
    const crab=id==='cipher', snail=id==='miner',worm=id==='worm';
    const tall=!crab && !snail && !worm;
    let animateMiner,segments,animateWorm,poseLocker,poseGhost,poseGuard,poseBorer,poseCpuVirus,poseCutter,carryArm,carryGrip;
    // The Keylogger shares the walking rig but has no sector or stomp animation.
    const raider=chewsDisk || id==='logger'?buildRaider(body,id):null;
    if(id==='ghost'){
      poseGhost=buildRamGhost(body,reflections);
    }else if(id==='locker'){
      poseLocker=buildBootLocker(body,reflections);
    }else if(snail){
      animateMiner=buildMinerSnail(body,snailFinish);
    }else if(worm){
      ({pose:animateWorm,segments}=buildWorm(body));
    }else if(id==='cpu-guard'){
      poseGuard=buildAntiAV(body,reflections);
    }else if(id==='cpu-virus'){
      ({carryArm,carryGrip,poseCpuVirus}=buildCpuVirus(body,legs,virusPart));
    }else if(id==='cpu-borer'){
      ({carryArm,carryGrip,poseBorer}=buildCpuBorer(body,legs,reflections));
    }else if(id==='cpu-cutter'){
      ({carryGrip,poseCutter}=buildCpuCutter(body,legs,reflections));
    }
    const parcel=raider?.parcel??carriedTile?.clone();
    if(carriedTile){parcel.name='cpu-stolen-tile';body.add(parcel)}
    if(parcel)parcel.visible=false;
    const hp=new T.Group();hp.position.y=poseGhost?2.46:poseCpuVirus || poseCutter?2.38:worm?2.25:tall?2.2:1.96;root.add(hp);
    mesh(hp,cube,ink,0,0,0,1.05,.16,.08);
    const fill=mesh(hp,cube,0x7bd59a,0,0,.055,1,.10,.04);
    return {root,body,legs,carryArm,carryGrip:raider?.carryGrip??carryGrip,poseLocker,poseGhost,poseGuard,poseBorer,poseCpuVirus,poseCutter,animateWorm,segments,parcel,knuckles:raider?.knuckles,chipGrip:raider?.chipGrip,scraperTip:raider?.scraperTip,poseRaider:raider?.pose,scanner:raider?.scanner,hp,fill,animateMiner,lock:createResonanceLock(hp)};
  };
}
