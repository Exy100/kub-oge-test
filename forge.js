import { createForgeBugs } from './quests/forge-bugs.js?v=5';
import * as THREE from './vendor/three.module.js';
import { createForgeState, toggleBit, craftByte, collectByte, insertByte, bitValue, forgeBrief } from './forge-state.js?v=8';
import { createRobokuznets } from './world/robokuznets.js?v=4';
import { talkToRobokuznets } from './quests/forge-smith.js?v=4';
import { FORGE_GOLD } from './catalog/blocker.js';
import { createByteFactory } from './byte-model.js?v=7';

import { buildForgeWorkFloor } from './world/forge-floor.js?v=2';
import { socketFace } from './world/forge-finishes.js?v=2';
import { buildInductionForge } from './world/induction-forge.js?v=4';

const forgeMetal = {
  graphite: 0x303e48,
  gunmetal: 0x435969,
  blueSteel: 0x58758a,
  petrol: 0x2b666d,
  patina: 0x71b4b6,
};

export function createForge({ scene, box, solids, player, camera, unitGeometry, onHit, dialog, pause, state=createForgeState(), remainingBits, onChange, notify, canStore=()=>true, onCollect=()=>{}, onPlace=()=>{} }) {
  const pickups=[],bytePickups=[],cells=[],deposited=[];
  const prompt=document.querySelector('#forge-prompt');
  const bag=document.querySelector('#forge-bag');
  const geometry=new THREE.BoxGeometry(.6,.6,.6);
  let lastSecond=-1, feedTime=0;
  state.slotDigits ??= Array.from({length:8},(_,i)=>i%2);
  function textureMaterial(text,size=110,color='#95b3c6') {
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d');
    ctx.fillStyle='#4c6172';ctx.fillRect(0,0,256,256);ctx.fillStyle=color;ctx.fillRect(12,12,232,232);
    ctx.strokeStyle='#d6e9f2';ctx.lineWidth=5;ctx.strokeRect(23,23,210,210);
    ctx.fillStyle='#273e52';ctx.font=`bold ${size}px monospace`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,128,135);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({map:texture,roughness:.65});
  }
  const digits=[textureMaterial('0'),textureMaterial('1')],bytes=createByteFactory();
  const emptyMaterial=new THREE.MeshStandardMaterial({map:socketFace(),roughness:.82});
  const padMaterial=new THREE.MeshStandardMaterial({color:forgeMetal.blueSteel,emissive:0x247d80,emissiveIntensity:.15,roughness:.65});
  // The forge stays a workshop; the destination is now a separate ceremonial arch.
  box(76,2,-3,.6,4,6.5,0x819092,true);box(84,2,-3,.6,4,6.5,0x819092,true);
  box(80,2,-6,8.6,4,.6,0x819092,true);
  // A roof opening lets the island's daylight reach the coils and their control deck.
  box(80,4.1,-5.63,8.7,.45,1.54,0x526671,true);
  box(80,4.1,.11,8.7,.32,.58,0x526671,true);
  for(const x of [76.19,83.81])box(x,4.1,-2.51,1.08,.38,4.7,0x526671,true);
  const smith=createRobokuznets(scene,77.55,-.75);
  const smithBody=box(77.55,1.05,-.75,1.54,2.1,.85,0,true);
  smithBody.visible=false;
  const nearSmith=p=>Math.hypot(p.x-smith.root.position.x,p.z-smith.root.position.z)<2.05 && p.y<2 && p.x>76.4;
  const setFloorIndicators=buildForgeWorkFloor(scene);
  const machine=buildInductionForge(scene,box,emptyMaterial,bytes);
  box(82.5,.45,-2,1.25,.9,1.6,forgeMetal.graphite,true);box(82.5,.96,-2,1.35,.12,1.7,forgeMetal.blueSteel,true);
  // Faceted pillars, patinated inlays, a crown crystal and a translucent locked gate.
  for(const side of [-1,1]){
    const x=86+side*1.3;
    box(x,.16,-4,.9,.32,1,forgeMetal.graphite,true);
    for(let level=0;level<5;level++)box(x,.58+level*.46,-4,.61,.45,.67,level%2?forgeMetal.blueSteel:forgeMetal.gunmetal,true);
    box(x,2.87,-4,.85,.3,.86,forgeMetal.petrol,true);
    for(let i=0;i<4;i++)box(x, .8+i*.48,-3.65,.13,.13,.025,forgeMetal.patina);
  }
  box(86,3.12,-4,3.35,.4,.75,forgeMetal.graphite,true);
  box(86,3.35,-4,2.5,.13,.55,forgeMetal.petrol);
  const crown=new THREE.Mesh(new THREE.OctahedronGeometry(.25),new THREE.MeshStandardMaterial({color:0x77c9d5,emissive:0x298791,emissiveIntensity:.3,metalness:.25,roughness:.3}));crown.position.set(86,3.75,-4);scene.add(crown);
  const door=box(86,1.5,-4,1.95,2.9,.13,new THREE.MeshStandardMaterial({color:0x334f64,transparent:true,opacity:.46,roughness:.5}),true);
  const gateway=new THREE.Mesh(new THREE.PlaneGeometry(1.95,2.9),new THREE.MeshBasicMaterial({color:0x6fdce0,side:THREE.DoubleSide,transparent:true,opacity:.4,depthWrite:false}));gateway.position.set(86,1.5,-4);gateway.visible=false;scene.add(gateway);
  // Raised 2x2 offering platform beside the arch, with four individually targetable sockets.
  box(88,.12,-1.5,2.05,.24,2.05,forgeMetal.graphite,true);
  box(88,.3,-1.5,1.9,.14,1.9,forgeMetal.petrol,true);
  for(let i=0;i<4;i++){
    const x=88+(i%2? .43:-.43),z=-1.5+(i<2?-.43:.43);
    const pad=box(x,.42,z,.74,.12,.74,padMaterial);pad.userData.cell=i;cells.push(pad);
    const rim=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.76,.13,.76)),new THREE.LineBasicMaterial({color:forgeMetal.patina}));rim.position.copy(pad.position);scene.add(rim);
  }
  const archLights=Array.from({length:4},(_,i)=>box(85.25+i*.5,3.12,-3.60,.32,.12,.06,forgeMetal.gunmetal));
  const bitPositions = [[76,2],[78,2],[80,2],[82,2],[84,2],[76,4],[80,4],[84,4]];
  function spawnBits(seeds = state.crafted < 4 ? bitPositions.keys() : []) {
    for (const i of seeds) {
      const [x,z] = bitPositions[i];
      const m=new THREE.Mesh(geometry,Array(6).fill(digits[i%2]));m.position.set(x,.7,z);m.userData.seed=i;m.userData.objectId='bit';m.castShadow=true;scene.add(m);pickups.push(m);
    }
  }
  function layoutBytes(){bytePickups.forEach((model,index)=>model.position.set(82.5,1.43+Math.floor(index/2)*.72,-2.4+(index%2)*.8))}
  function spawnByte(){
    const model=bytes.create();const index=bytePickups.length;
    model.position.set(82.5,1.43+Math.floor(index/2)*.72,-2.4+(index%2)*.8);model.userData.bytePickup=true;
    scene.add(model);bytePickups.push(model);layoutBytes();
  }
  function refresh(){
    document.querySelector('#bag-bits').textContent=state.bits;
    document.querySelector('#bag-bytes').textContent=state.bytes;
    machine.slots.forEach((m,i)=>{
      m.material=state.slots[i]?digits[state.slotDigits[i]]:emptyMaterial;
      m.scale.y=state.slots[i] ? .26 : .13;
    });
    archLights.forEach((lamp,i)=>{lamp.material.color.setHex(state.cells[i]?0x8cefd6:forgeMetal.gunmetal)});
    setFloorIndicators(state.slots);
    machine.setReady(state.slots.every(Boolean) && !machine.busy());
    door.visible=!state.unlocked;gateway.visible=state.unlocked;
    const index=solids.indexOf(door);if(state.unlocked&&index>=0)solids.splice(index,1);if(!state.unlocked&&index<0)solids.push(door);
    padMaterial.emissiveIntensity=state.bytes>0?.42:.12;onChange();
  }
  const near=position=>Math.hypot(position.x-80,position.z+3.2)<3.6 && position.y<2;
  function operate(target,position,remove){
    if(!near(position) || machine.busy())return false;
    if(target.userData.forgeStart){
      if(remove)return false;
      if(!state.slots.every(Boolean)){notify('Для запуска вставь все восемь битов.');return false}
      machine.start();machine.setReady(false);return true;
    }
    const i=target.userData.forgeSlot;
    if (i===undefined || state.slots[i]!==remove) return false;
    if(remove && !canStore('bit'))return false;
    if(!toggleBit(state,i)){if(!state.bits)notify('Подбери куб-бит на острове.');return false}
    onPlace();refresh();
    if(!remove && !state.crafted && state.slotDigits[i]===0 && !state.sawZero){
      state.sawZero=true;
      notify('Ноль занимает одно гнездо. Наведи прицел на бит и нажми E, чтобы изменить его значение.');
    }
    return true;
  }
  function showDeposit(i) {
    const model = bytes.create();
    model.position.copy(cells[i].position);
    model.position.y = .83;
    scene.add(model);
    deposited.push(model);
  }
  const enemies=createForgeBugs({scene,geometry:unitGeometry,player,camera,state,dialog,pause,notify,onHit,changed:refresh});
  spawnBits(remainingBits);
  for (let i = 0; i < state.pendingBytes; i++) spawnByte();
  state.cells.forEach((filled,i) => { if (filled) showDeposit(i); });
  refresh();
  return {attack:enemies.attack,pulseHit:enemies.pulseHit,shoveVelocity:enemies.shoveVelocity,state,pickups,bytePickups,cells,deposited,cameraObstacles:[gateway],
    interact(position,aim){
      if(aim && near(position) && !machine.busy()){
        const slot=aim.intersectObjects(machine.slots,false)[0];
        const wall=slot && aim.intersectObjects(solids,false)[0];
        const i=slot?.object.userData.forgeSlot;
        if(state.slots[i] && (!wall || wall.distance>=slot.distance-.02)){
          state.slotDigits[i]=1-state.slotDigits[i];refresh();
          notify('Значение '+state.slotDigits[i]+'. Занято гнёзд: '+state.slots.filter(Boolean).length+' из 8.');return true;
        }
      }
      if(enemies.interact())return true;
      if(!nearSmith(position))return false;
      talkToRobokuznets(dialog,state,pause,onChange);return true;
    },
    collect(ray,position,remove=false){
      const hits=ray.intersectObjects([...pickups,...bytePickups,...cells,...machine.targets],true).filter(hit=>hit.point.distanceTo(position)<5);
      if(!hits.length)return false;
      const hit=hits[0];
      const obstruction=ray.intersectObjects(solids,false)[0];if(obstruction&&obstruction.distance<hit.distance-.02)return false;
      if(machine.targets.includes(hit.object))return operate(hit.object,position,remove);
      if(remove)return false;
      let root=hit.object;while(root.parent&&!root.userData.bytePickup&&root.userData.cell===undefined&&!pickups.includes(root))root=root.parent;
      if(pickups.includes(root)){
        if(!canStore('bit'))return false;
        scene.remove(root);pickups.splice(pickups.indexOf(root),1);(state.bitDigits??=[]).push(digits.indexOf(root.material[0]));onCollect(root);state.bits++;refresh();notify(`Бит в сумке · всего ${state.bits}`);return true;
      }
      if(root.userData.bytePickup){
        if(!canStore('byte')||!collectByte(state))return false;
        scene.remove(root);bytePickups.splice(bytePickups.indexOf(root),1);onCollect(root);layoutBytes();refresh();notify(`Байт в сумке · всего ${state.bytes}. Площадка ждёт у арки справа.`);return true;
      }
      if(root.userData.cell!==undefined){
        const i=root.userData.cell;if(state.cells[i])return false;
        const alreadyRewarded=state.rewardEarned;
        if(!insertByte(state,i)){notify('Сначала забери готовый байт с подставки у верстака.');return false}
        showDeposit(i);onPlace();refresh();
        const count=state.cells.filter(Boolean).length;
        if(count<4)notify(`У арки байтов: ${count} из 4 · ${count*8} бит`);
        else {
          const reward=alreadyRewarded?'':'Робокузнец вручает Блокиратор и '+FORGE_GOLD+' золотых. ';
          const equip=reward && !state.unlocked?'Снаряжение → Бой → Оружие. ':'';
          notify(reward+equip+forgeBrief(state));
        }
        return true;
      }
      return false;
    },
    update(position,time,active,building=true,reduced=false,dt=0,feedHeld=false){
      const canFeed=active && building && near(position) && state.crafted>=2 && state.bits>0 && !machine.busy();
      if(feedHeld && canFeed){
        feedTime+=dt;
        if(feedTime>=.22){
          feedTime=0;
          const slot=state.slots.indexOf(false);
          if(slot>=0)operate(machine.slots[slot],position,false);
        }
      }else feedTime=0;
      if(active)enemies.update(dt,reduced);
      const bugHint=active && enemies.prompt();
      const atSmith=nearSmith(position);
      prompt.hidden=!active||(!bugHint && !atSmith && (!building||!near(position)));bag.hidden=!active;
      if(!prompt.hidden){
        const filled=state.slots.filter(Boolean).length;
        let hint=bugHint;
        if(!hint){
          if(atSmith)hint='E · Поговорить с Робокузнецом';
          else if(machine.busy())hint='Идёт сборка байта';
          else if(state.pendingBytes)hint='Забери байт с подставки справа.';
          else if(filled===8)hint='ЛКМ по зелёной кнопке · запустить катушки';
          else if(state.crafted===4)hint=forgeBrief(state);
          else if(canFeed)hint='Удерживай F для подачи битов · занято '+filled+'/8';
          else hint=`Гнёзда · ${filled}/8 · ЛКМ вставить · E сменить 0/1 · ПКМ забрать`;
        }
        if(prompt.textContent!==hint)prompt.textContent=hint;
      }
      if(!active)return;
      if(machine.tick(time,reduced,bytePickups.length) && craftByte(state)){
        spawnByte();spawnBits();refresh();notify('Байт готов! Забери куб с подставки справа.'+(state.crafted===2?' Автоподача открыта: удерживай F у станка.':''));
      }
      smith.update(time,reduced,!state.cells.every(Boolean) && (!state.metSmith || (state.smithAnswers===1 && state.crafted>0)));
      const second=Math.floor(time);
      if(second!==lastSecond){
        lastSecond=second;pickups.forEach(m=>m.material=Array(6).fill(digits[bitValue(second,m.userData.seed)]));
      }
      pickups.forEach(m=>{const phase=m.userData.seed;m.rotation.y=time*.35+phase;m.position.y=.7+Math.sin(time*2+phase)*.08});
      for(const model of bytePickups)bytes.animate(model,time,reduced);
      for(const model of deposited)bytes.animate(model,time,reduced);
      crown.rotation.y=time*.45;gateway.material.opacity=.38+Math.sin(time*2)*.1;
    },
    dispose(resources) {
      // Some pickups may already have flown out of the scene.
      for (const item of [geometry, emptyMaterial, emptyMaterial.map, ...digits, ...bytes.resources]) resources.add(item);
      for (const digit of digits) resources.add(digit.map);
      prompt.hidden = bag.hidden = true;
      machine.dispose();
    },
    reset(){
      machine.stop();
      [...pickups,...bytePickups,...deposited].forEach(m=>scene.remove(m));pickups.length=bytePickups.length=deposited.length=0;
      Object.assign(state,createForgeState(),{rewardEarned:state.rewardEarned});enemies.reset();spawnBits();refresh();
    },
  };
}
