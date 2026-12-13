import {buildAntiAV} from './anti-av.js';
import {buildCpuBorer} from './cpu-borer.js?v=2';
import {buildRamGhost} from './ram-ghost.js?v=2';
import {buildBootLocker} from './boot-locker.js?v=2';
import * as T from '../vendor/three.module.js';
import {diskRaiderWorkshop} from './disk-raiders.js?v=22';
import {createWormBuilder} from './network-worm.js?v=2';
import {buildMinerSnail} from './miner-snail.js?v=7';
import {createResonanceLock} from './resonance-lock.js';

// Shared geometry and finishes across the living pieces. Feet are rigged at the hip.
export function boardCreatures(island,snailFinish,reflections,caseMaterial){
  const cube=new T.BoxGeometry(1,1,1),gem=new T.IcosahedronGeometry(.5,1),ring=new T.TorusGeometry(.4,.1,7,20);
  const materials=new Map(),ink=0x293945,cream=0xe8e4c8,gold=0xe3ad52;
  function mesh(parent,shape,color,x,y,z,w,h,d){
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.56,metalness:.16}));
    const obj=new T.Mesh(shape,materials.get(color));obj.position.set(x,y,z);obj.scale.set(w,h,d);
    parent.add(obj);return obj;
  }
  const finish=new T.MeshStandardMaterial({roughness:.56,metalness:.16});
  function batchShell(body){
    for(const geometry of [cube,gem,ring]){
      const pieces=body.children.filter(p=>p.geometry===geometry);
      if(pieces.length<2)continue;
      const batch=new T.InstancedMesh(geometry,finish,pieces.length);
      pieces.forEach((p,i)=>{p.updateMatrix();batch.setMatrixAt(i,p.matrix);batch.setColorAt(i,p.material.color);body.remove(p)});
      body.add(batch);
    }
  }
  const buildWorm=createWormBuilder(reflections),buildRaider=diskRaiderWorkshop(reflections,caseMaterial);
  return function build(id,color,carriedTile,chewsDisk=false){
    const root=new T.Group(),body=new T.Group(),legs=[];
    root.name='board-'+id;root.add(body);island.add(root);
    const block=(...v)=>mesh(body,cube,...v),orb=(...v)=>mesh(body,gem,...v);
    const crab=id==='cipher', snail=id==='miner',worm=id==='worm';
    const tall=!crab && !snail && !worm;
    const faceY=tall?1.18:.76;
    let animateMiner,segments,animateWorm,poseLocker,poseGhost,poseGuard,poseBorer,carryArm,carryGrip;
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
    }else if(id==='cpu-borer'){
      ({carryArm,carryGrip,poseBorer}=buildCpuBorer(body,legs,reflections));
    }else if(!raider){
      block(color,0,.69,0,.74,.73,.53);
      block(color,0,1.23,.04,.93,.69,.7);
      for(const s of [-1,1]){
        orb(color,s*.49,.9,.04,.4,.39,.48);
        if(carriedTile && s===-1){
          carryArm=new T.Group();carryArm.name='cpu-carry-arm';
          carryArm.position.set(-.50,.9,.04);body.add(carryArm);
          mesh(carryArm,cube,ink,0,-.26,0,.19,.36,.26);
          mesh(carryArm,cube,color,0,-.37,.03,.29,.31,.39);
          for(const dx of [-.085,.085])mesh(carryArm,cube,ink,dx,-.54,.17,.065,.13,.11);
          carryGrip=new T.Group();carryGrip.name='fragment-grip';
          carryGrip.position.set(0,-.55,.229);carryGrip.rotation.x=1.22;carryArm.add(carryGrip);
        }else{
          block(ink,s*.5,.64,.04,.19,.36,.26);
          block(color,s*.5,.53,.07,.29,.31,.39);
        }
        block(cream,s*.34,1.4,.35,.07,.07,.06);
      }
      block(ink,0,.72,.30,.47,.27,.07);
      for(let k=0;k<3;k++)block(color,-.13+k*.13,.73,.35,.06,.12,.05);
      if(id==='cpu-virus'){
        const card=block(cream,.58,.58,.39,.42,.47,.09);card.rotation.z=-.15;
        block(color,.58,.59,.445,.25,.08,.04);
      }
      if(id==='cpu-virus')for(const s of [-1,1]){
        const antenna=block(ink,s*.24,1.67,0,.065,.4,.065);antenna.rotation.z=-s*.35;
        block(color,s*.31,1.89,0,.14,.14,.14);
      }
      if(id==='cpu-cutter'){
        block(cream,.53,.67,.37,.12,.36,.48).rotation.z=.27;
        mesh(carryArm,cube,cream,-.03,-.23,.33,.12,.36,.48).rotation.z=-.27;
        carryGrip.position.set(0,-.47,.576);carryGrip.rotation.x=.97;
      }
    }
    if(!raider && !snail && !worm && !poseGhost && !poseGuard && !poseBorer && !poseLocker){
      block(ink,0,faceY+.015,.53,.78,.37,.19);
      for(const s of [-1,1]){
        const brow=block(ink,s*.22,faceY+.14,.65,.29,.09,.08);brow.rotation.z=s*.17;
        block(crab?gold:0x99f7cc,s*.21,faceY+.05,.64,.15,.095,.06);
      }

      for(const s of [-1,1]){
        const leg=new T.Group();
        if(carriedTile)leg.name='cpu-leg';
        leg.position.set(s*.25,.37,carriedTile?-.02:-.35);body.add(leg);
        mesh(leg,cube,ink,s*.09,-.12,0,.19,.32,.19);
        mesh(leg,cube,color,s*.14,-.24,.07,.28,.17,.37);legs.push(leg);
      }
    }
    if(!worm && !raider && !poseGhost && !poseGuard && !poseBorer)batchShell(body);
    const parcel=raider?.parcel??carriedTile?.clone();
    if(carriedTile){parcel.name='cpu-stolen-tile';body.add(parcel)}
    if(parcel)parcel.visible=false;
    const hp=new T.Group();hp.position.y=poseGhost?2.46:worm?2.25:tall?2.2:1.96;root.add(hp);
    mesh(hp,cube,ink,0,0,0,1.05,.16,.08);
    const fill=mesh(hp,cube,0x7bd59a,0,0,.055,1,.10,.04);
    return {root,body,legs,carryArm,carryGrip:raider?.carryGrip??carryGrip,poseLocker,poseGhost,poseGuard,poseBorer,animateWorm,segments,parcel,knuckles:raider?.knuckles,chipGrip:raider?.chipGrip,scraperTip:raider?.scraperTip,poseRaider:raider?.pose,scanner:raider?.scanner,hp,fill,animateMiner,lock:createResonanceLock(hp)};
  };
}
