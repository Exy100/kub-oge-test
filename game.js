import {createClouds} from './world/clouds.js';
import {buildOakGate} from './world/oak-gate.js?v=2';
import {createMaryaShuttle} from './world/marya-shuttle.js?v=4';
import {AMULET_ID} from './catalog/antivirus-amulet.js';
import {makeAntivirusAmulet} from './world/antivirus-amulet.js?v=2';
import {createPlayerClaw} from './world/player-claw.js';
import {createComputerDefense,boardExit} from './quests/computer-in-danger.js?v=57';
import {createWorldAtlas} from './world-atlas.js?v=4';
import {createMaryaDialogue} from './audio/marya-dialogue.js?v=3';
import {createMasterStation,createScriptCommissionUI,resetHouseVisit} from './quests/master-x.js?v=15';
import {commissionItems} from './quests/script-commission.js?v=3';
import {isScript,RESONANT} from './catalog/script-weapon.js?v=3';
import {createPlayerScript} from './world/player-script.js?v=5';
import { TK501_NAME } from './catalog/tk-501.js';
import { createPlayerReturn } from './world/player-return.js';
import { hoverPickup } from './world/pickup-hover.js';
import { createMeadowDefense } from './quests/meadow-defense.js?v=29';
import { createMeteorJournal } from './quests/meteor-journal.js?v=24';
import {buildMeteorFracture} from './world/meteor-fracture.js?v=2';
import { buildFieldCamp } from './world/field-camp.js?v=3';
import { BLOCKER_ID, BLOCKER_DAMAGE, BLOCKER_REACH, FORGE_GOLD } from './catalog/blocker.js';
import { STAFF_ID, STAFF_ATTACK, STAFF_SOUNDS } from './catalog/pulse-staff.js?v=3';
import { timberMaterial } from './world/timber.js';
import { newRepair, repairBrief, hasArchWood, createWorkshop } from './quests/workshop.js?v=31';
import { createProcessorLab, LAB_REWARD_COINS } from './quests/processor-lab.js?v=13';
import { createSignalStation } from './quests/signal.js?v=2';
import { pcParts } from './catalog/pc-parts.js';
import { createScanStore, resetDailyFindings } from './skills/explorer-scan.js?v=3';
import { createScanInteraction } from './skills/scan-interaction.js?v=3';
import { installCheatMenu } from './dev/cheat-menu.js?v=3';
import { BUILD_MATERIALS } from './catalog/index.js?v=13';
import { LOCATIONS } from './locations/index.js?v=18';
import { createSimpleArchEffect } from './world/simple-arch.js';
import { buildIslandTerrain } from './world/island-terrain.js?v=16';
import { createForgeState, forgeBrief, repairedBugs } from './forge-state.js?v=10';
import { drawQuestDiagram } from './quest-diagram.js?v=2';
import { createPlayerInventory } from './player-inventory.js?v=15';
import { equipGatheringWand } from './gathering-wand.js?v=40';
import { createPlayerPanel } from './player-panel.js?v=56';
import * as THREE from './vendor/three.module.js';
import { createCharacter } from './character.js?v=20';
import { createPhysicsState, movePlayer } from './physics.js?v=6';
import { createForge } from './forge.js?v=48';
import { EXPLORER, loadAppearance } from './appearance.js?v=12';
import { createCustomizer } from './customizer.js?v=20';
import { createFollowState, followCamera } from './follow-camera.js?v=2';
import { createStage, placeTarget, removeTarget, isLimited, MATERIAL_NAMES } from './progression.js?v=20';
const $=s=>document.querySelector(s), scene=new THREE.Scene();scene.background=new THREE.Color('#c9dfda');scene.fog=new THREE.Fog('#c9dfda',35,85);
const renderer=new THREE.WebGLRenderer({canvas:$('#world'),antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;
const camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,140);scene.add(new THREE.HemisphereLight(0xf6ffe6,0x788974,2.5));const sun=new THREE.DirectionalLight(0xffeed0,3);sun.position.set(-10,25,10);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22});sun.shadow.normalBias=.03;scene.add(sun);
const colors=BUILD_MATERIALS.map(item=>item.color), mats=colors.map(color=>new THREE.MeshStandardMaterial({color,roughness:1}));const geo=new THREE.BoxGeometry(1,1,1), solids=[];
function createBoxBuilder(parent, colliders) {
  return (x,y,z,w,h,d,color,collide=false) => {
    const material = typeof color === 'number' ? new THREE.MeshStandardMaterial({color,roughness:1}) : color;
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    if (collide) colliders.push(mesh);
    return mesh;
  };
}
const driftClouds=createClouds(scene);
let stages = LOCATIONS.map((_, i) => createStage(i));
const forgeState = createForgeState();
const island = new THREE.Group();
const box = createBoxBuilder(island, solids);
const cameraObstacles = [];
let workshop, signalStation, processorLab, meteorJournal, meadowDefense, timber;
let trunks=[],lastChop=-Infinity;
let animateTerrain;
let boardGate,computer;
const dangerIndex=LOCATIONS.findIndex(l=>l.id==='island.computer-in-danger');
const archesIndex=LOCATIONS.findIndex(l=>l.id==='island.three-arches');
let stage, forge, exitGlow, returnGlow, simpleArchEffect;
scene.add(island);
let wornAmulet;
const character=createCharacter(loadAppearance(EXPLORER), EXPLORER), player=character.root;scene.add(player);
const reducedHandMotion=matchMedia('(prefers-reduced-motion: reduce)');
const gathering=equipGatheringWand({character,camera,scene,renderer});
player.position.set(0,0,6);let yaw=0,pitch=.23,third=true,selected=0;const physics=createPhysicsState();let jumpRequested=false;const keys={},ray=new THREE.Raycaster();let last=performance.now();
const customizer=createCustomizer({character,canEdit:()=>stage.index===0,onOpen(){document.exitPointerLock?.();Object.keys(keys).forEach(k=>keys[k]=false);jumpRequested=false;dragging=false;},notify});
let playerReturn;
let scanner = null;
const scanDialog = $('#scan-dialog');
const scanStore = createScanStore(save => scanner?.sync(save));
let sessionCoins = 0;
const labRewardEarned = () => stages.some(s=>s.locationId==='island.processor-lab' && s.unlocked);
// The staff and lab gold follow the same completion flag across travel and island resets.
const earnedCoins = () => scanStore.state.coins + (order.playerLoot?.includes('gold') ? 15 : 0) + (forgeState.rewardEarned ? FORGE_GOLD : 0) + (labRewardEarned() ? LAB_REWARD_COINS : 0);
const playerAccount = {
  get coins(){return earnedCoins() + sessionCoins},
  set coins(value){sessionCoins = value - earnedCoins()},
};
scanDialog.querySelector('button').onclick = () => scanDialog.close();
function pauseForScanMenu(){
  document.exitPointerLock?.();
  Object.keys(keys).forEach(key => {keys[key]=false});
  panel.input.clear();
  dragging = jumpRequested = false;
}
const atlasDialog=$('#world-atlas');
const atlas=createWorldAtlas(atlasDialog,LOCATIONS);
let atlasPointer=false;
function openAtlas(){
  if(modalOpen() || !$('#welcome').classList.contains('hidden'))return;
  atlasPointer=document.pointerLockElement===renderer.domElement;
  scanner?.cancel();processorLab?.wall.cancel();pauseForScanMenu();atlas.open();
}
function closeAtlas(){
  atlasDialog.close();
  if(atlasPointer)renderer.domElement.requestPointerLock?.()?.catch(()=>{});
  atlasPointer=false;
}
$('#atlas-open').onclick=openAtlas;
atlasDialog.querySelector('.atlas-close').onclick=closeAtlas;
atlasDialog.addEventListener('cancel',e=>{e.preventDefault();closeAtlas()});
const skillList = $('#skill-list');
const skillChoices = [...skillList.querySelectorAll('[data-skill]')];
const skillStorageKey = 'kub.special-skill.v1.' + character.profile.id;
let preferredSkill, restoreSkillPointer = false;
try { preferredSkill = localStorage.getItem(skillStorageKey); } catch {}
function availableSkill(button) {
  const location = LOCATIONS[stage.index];
  return character.profile.specialSkills?.includes(button.dataset.skill) &&
    (button.dataset.skill === 'grass' ? !!location.scanSurface : location.trees.length > 0);
}
function equippedSkill() {
  const available = skillChoices.filter(availableSkill);
  return available.find(button => button.dataset.skill === preferredSkill) ?? available[0];
}
function refreshSkillSlot() {
  const slot = $('#skill-slot');
  const groundChoice = skillList.querySelector('[data-skill="grass"]');
  const board = LOCATIONS[stage.index].scanSurface === 'board';
  groundChoice.querySelector('strong').textContent = board ? 'Скан платы' : 'Скан травы';
  groundChoice.querySelector('small').textContent = board ? 'Клетка материнской платы' : 'Клетка Острова мечтателей';
  const equipped = equippedSkill();
  slot.hidden = !equipped;
  if (!equipped) return;
  const name = equipped.querySelector('strong').textContent;
  slot.querySelector('span').textContent = name;
  slot.title = name + ' · 0 — применить · Shift + 0 или щелчок — сменить';
  slot.setAttribute('aria-label', 'Сменить особый навык. Сейчас выбран «' + name + '»');
}
function applySkill() {
  const equipped = equippedSkill();
  if (!equipped) notify('На этом острове нет доступного особого навыка.');
  else if (third || panel.isBattle()) notify('Для скана включи вид от первого лица (V) и режим сборки (L).');
  else scanner?.start(equipped.dataset.skill);
}
function openSkillList(){
  const skills = character.profile.specialSkills;
  if (!skills?.length) {notify('У этого героя пока нет особых навыков.');return}
  scanner?.cancel();
  restoreSkillPointer = document.pointerLockElement === renderer.domElement;
  pauseForScanMenu();
  const equipped = equippedSkill();
  for (const button of skillChoices) {
    const skill = button.dataset.skill;
    button.hidden = !skills.includes(skill);
    button.disabled = !availableSkill(button);
    button.setAttribute('aria-pressed', String(button === equipped));
  }
  skillList.showModal();
  const available = skillChoices.filter(b=>!b.hidden && !b.disabled);
  equipped?.focus();
  if (!reducedHandMotion.matches) {
    for (const button of available) button.querySelector('video').play().catch(()=>{});
  }
}
function closeSkillList(){
  skillList.close();
  if (restoreSkillPointer) renderer.domElement.requestPointerLock?.()?.catch(()=>{});
  restoreSkillPointer = false;
}
skillList.querySelector('.paths-heading button').onclick = () => closeSkillList();
skillList.addEventListener('cancel',event=>{event.preventDefault();closeSkillList()});
skillList.addEventListener('close',()=>{
  for (const video of skillList.querySelectorAll('video')) video.pause();
});
for (const button of skillChoices) button.onclick = () => {
  preferredSkill = button.dataset.skill;
  try { localStorage.setItem(skillStorageKey, preferredSkill); } catch {}
  refreshSkillSlot();
  closeSkillList();
};
skillList.addEventListener('keydown',e=>{
  if (!skillList.open || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) return;
  const shortcuts = {Digit1:0,Numpad1:0,Digit2:1,Numpad2:1};
  if (e.code in shortcuts || ['Digit0','Numpad0','ArrowUp','ArrowDown'].includes(e.code)) {
    e.preventDefault();e.stopPropagation();
    if (e.repeat) return;
    if (e.code in shortcuts) {
      const button = skillChoices[shortcuts[e.code]];
      if (!button.hidden && !button.disabled) button.click();
    } else if (e.code.endsWith('0')) closeSkillList();
    else {
      const available = skillChoices.filter(b=>!b.hidden && !b.disabled);
      const offset = e.code === 'ArrowDown' ? 1 : -1;
      available[(available.indexOf(document.activeElement)+available.length+offset)%available.length]?.focus();
    }
  }
});
let shuttle=null;
let order={},masterStation,playerScript,playerScriptSound,playResonanceLanding;
const masterIndex=LOCATIONS.findIndex(l=>l.id==='island.master-x');
const meadowIndex=LOCATIONS.findIndex(l=>l.id==='island.meteor-meadow');
const testerWeapons=new Set();
const testerMaterials=new Map();
const bag=createPlayerInventory(()=>[
  ...commissionItems(order),
  {id:RESONANT,quantity:testerWeapons.has(RESONANT) && !order.finished?1:0},
  {id:'rgb-block',quantity:(testerMaterials.get('rgb-block')??0)+(order.playerLoot?.filter(id=>id.startsWith('rgb')).length??0)},
  {id:BLOCKER_ID,quantity:(forgeState.rewardEarned || testerWeapons.has(BLOCKER_ID))?1:0},
  {id:STAFF_ID,quantity:(labRewardEarned() || testerWeapons.has(STAFF_ID))?1:0},
  {id:'wood-axe',quantity:stages.some(s=>s.repair?.axe)?1:0},
  ...pcParts.map((part,i)=>({id:part.id,quantity:stages.some(s=>s.repair?.parts[i]==='bag')?1:0})),
  ...BUILD_MATERIALS.map((item,i)=>({id:item.id,quantity:stages.reduce((sum,island)=>sum+island.inventory[i],0)})),
  {id:'plastic',quantity:(testerMaterials.get('plastic')??0)+stages.reduce((sum,s)=>sum+(s.defense?.plasticDrops?.filter(drop=>drop.collected).length??0),0)},
  {id:'clear-plastic',quantity:stages[dangerIndex].board?.clearPlasticDrops?.filter(drop=>drop.collected).length??0},
  {id:'bit',quantity:forgeState.bits},
  {id:'byte',quantity:forgeState.bytes},
]);
function hasBagRoom(id){
  if(bag.canStore(id))return true;
  notify('Инвентарь заполнен.');
  return false;
}
function loadSound(filename) {
  const clip = new Audio(new URL('./assets/audio/' + filename, import.meta.url).href);
  clip.preload = 'auto';
  clip.volume = 0.7;
  return clip;
}
function buildSound(filename) {
  const clip = loadSound(filename);
  return () => {
    clip.currentTime = 0;
    // Audio may be blocked by browser settings. Gameplay can still proceed.
    clip.play().catch(() => {});
  };
}
const playPickup = buildSound('pickup.wav');
const playPlacement = buildSound('place.wav');
const playerClaw=createPlayerClaw(scene,loadSound);
const playBlockerSwing = buildSound('blocker-swing.wav');
const playBlockerImpact = buildSound('blocker-impact.wav');
const playStaffLaunch = buildSound(STAFF_SOUNDS.launch);
const staffDischarges = STAFF_SOUNDS.impacts.map(buildSound);
let nextStaffDischarge = 0;

// A separate voice per robot lets neighbouring shots overlap without restarting one another.
const grabberVoices = [];
let runeSealVoice;
const meadowSoundUrls=new Map();
function loadMeadowTrack(filename){
  const clip=new Audio(),url=new URL('./assets/audio/'+filename,import.meta.url);
  clip.preload='auto';
  clip.dataset.track=filename;
  // Cache the two short tracks as complete files for seeking on static hosts.
  if(!meadowSoundUrls.has(filename)){
    meadowSoundUrls.set(filename,fetch(url).then(response=>{
      if(!response.ok)throw new Error(response.statusText);
      return response.blob();
    }).then(blob=>URL.createObjectURL(blob)).catch(()=>{meadowSoundUrls.delete(filename);return url.href}));
  }
  meadowSoundUrls.get(filename).then(src=>{clip.src=src});
  return clip;
}
function playRuneSeal(distance){
  runeSealVoice.volume=.78/(1+(distance/9)**2);
  runeSealVoice.currentTime=0;
  runeSealVoice.play().catch(()=>{});
}
function playGrabberShot(index,distance) {
  const clip = grabberVoices[index] ??= loadSound('grabber-discharge.wav');
  clip.volume = .48 / (1 + (distance / 7) ** 2);
  clip.preservesPitch = false;
  clip.playbackRate = [1.02,.95,1.06,.98,1][index];
  clip.currentTime = 0;
  clip.play().catch(() => {});
}

function onCollect(mesh){
  playPickup();
  if(bag.loadouts.build.tool==='wand')gathering.collect(mesh);
}
const panel=createPlayerPanel({bag,playerAccount,onEquipmentChange:refreshStrike,onOpen(){document.exitPointerLock?.();Object.keys(keys).forEach(k=>keys[k]=false);jumpRequested=false;dragging=false;},mission:()=>({text:currentQuestBrief(),progress:$('#quest-title').textContent+' · '+$('#count').textContent}),notify,camera:toggle,blocked:()=>modalOpen()||!$('#welcome').classList.contains('hidden')});
playerReturn=createPlayerReturn({scene,player,setStability:panel.setStability,returnToGate(){
  positionPlayerAtArrival(stage.index===0?2:3);
  player.rotation.y=yaw;followState=createFollowState();
  Object.assign(physics,createPhysicsState());jumpRequested=false;
  Object.keys(keys).forEach(k=>keys[k]=false);panel.input.clear();
}});
$('#skill-slot').onclick = () => {
  if (!modalOpen() && $('#welcome').classList.contains('hidden')) openSkillList();
};
const journalDialog=$('#meteor-journal');
const fieldDialog=$('#workshop-dialog');
const maryaDialogue=createMaryaDialogue(fieldDialog);
fieldDialog.querySelector('.paths-heading button').onclick=()=>fieldDialog.close();
const restartDialog=$('#restart-dialog');
let restartStage=null, extraDialog=null;
function modalOpen(includeReturn=true){return !!shuttle || (includeReturn && playerReturn?.active)||atlasDialog.open||journalDialog.open||fieldDialog.open||skillList.open||scanDialog.open||extraDialog?.open||restartDialog.open||customizer.isOpen()||panel.isOpen()}

const messageBox=$('#message');
let messageTimer;
function notify(text,duration=4500){
  clearTimeout(messageTimer);
  messageBox.textContent=text;
  messageBox.hidden=false;
  messageTimer=setTimeout(()=>{messageBox.hidden=true},duration);
}
function spawnPickups(state){
  if(!state.arches.length || state.locationId==='island.turtle')return;
  const entries=state.index===0 ? [[-4,3,0],[3,4,0],[-5,-4,0],[5,-3,0],[-7,5,0],[7,4,0],[3,-6,0]] :
    [0,2,3].flatMap((material,group)=>Array.from({length:7},(_,i)=>[33+group*6+(i%2)*1.3, [-6,-4,1,4.5][Math.floor(i/2)], material]));
  entries.forEach(([x,z,material], phase) => {
    if (state.collected.has(phase)) return;
    const pickup = box(x,.55,z,.65,.65,.65,mats[material]);
    pickup.userData.material = material;
    pickup.userData.objectId = BUILD_MATERIALS[material].id;
    pickup.userData.animationPhase = phase;
    state.pickups.push(pickup);
  });
}
function unloadIsland() {
  playerClaw.cancel();
  maryaDialogue.stop();
  computer?.dispose();computer=null;
  masterStation?.dispose();masterStation=null;playerScript=null;
  meteorJournal?.dispose();meteorJournal=null;meadowDefense?.dispose();meadowDefense=null;
  runeSealVoice?.pause();
  workshop?.dispose(); signalStation?.dispose(); processorLab?.dispose(); workshop=signalStation=processorLab=null;
  panel.setStrike(null);
  scanner?.dispose();
  scanner = null;
  gathering.clear();
  stage.freeBlocks = stage.placed.filter(m => m.userData.target === undefined)
    .map(m => ({x:m.position.x, y:m.position.y, z:m.position.z, material:m.userData.material}));
  const resources = new Set();
  if (forge) {
    stage.remainingBits = forge.pickups.map(m => m.userData.seed);
    forge.dispose(resources);
    forge = null;
  }
  island.traverse(object => {
    if (object.isInstancedMesh) object.dispose();
    if (object.geometry && object.geometry !== geo) resources.add(object.geometry);
    if (!object.material) return;
    for (const material of (Array.isArray(object.material) ? object.material : [object.material])) {
      if(material===timber)continue;
      if (!mats.includes(material)) resources.add(material);
      if (material.map) resources.add(material.map);
      if (material.emissiveMap) resources.add(material.emissiveMap);
      if (material.bumpMap) resources.add(material.bumpMap);
      if (material.envMap) resources.add(material.envMap);
      if (material.matcap) resources.add(material.matcap);
    }
  });
  for (const resource of resources) resource.dispose();
  island.clear();
  if(timber){timber.map.dispose();timber.dispose();timber=null}
  solids.length = cameraObstacles.length = 0;
  delete stage.placed;
  delete stage.ghosts;
  delete stage.pickups;
}

function addBlock(x, y, z, material, target) {
  const block = box(x,y,z,.98,.98,.98,material===2 && timber ? timber : mats[material],true);
  block.userData.objectId = BUILD_MATERIALS[material].id;
  if (target === undefined) block.userData.material = material;
  else block.userData.target = target;
  stage.placed.push(block);
}

function travelArch(x,z) {
  for(const side of [-1.15,1.15]) box(x+side,1.5,z,.6,3,.6,0x8bada5,true);
  box(x,3.1,z,2.9,.5,.6,0x8bada5,true);
  const surface=new THREE.Mesh(new THREE.PlaneGeometry(1.7,2.9),new THREE.MeshBasicMaterial({color:0x74e8d4,transparent:true,opacity:.38,side:THREE.DoubleSide,depthWrite:false}));
  surface.position.set(x,1.45,z);
  island.add(surface);
  cameraObstacles.push(surface);
  return surface;
}

function enterIsland(next) {
  if (stage === next) return;
  if (stage) unloadIsland();
  stage = next;
  atlas.visit(stage.locationId);
  island.name = stage.locationId;
  animateTerrain=stage.index===dangerIndex?null:buildIslandTerrain(LOCATIONS[stage.index], stage.index, island, geo, box, solids, cameraObstacles);
  trunks=solids.filter(mesh=>mesh.name==='island-tree-trunk' || mesh.name==='tree-trunk');
  if(stage.locationId==='island.turtle')timber=timberMaterial();
  stage.placed = [];
  stage.pickups = [];
  stage.collected ??= new Set();
  stage.ghosts = stage.targets.map((t, i) => {
    const m = box(t.x,t.y,t.z,.96,.96,.96,new THREE.MeshStandardMaterial({color:colors[t.material],transparent:true,opacity:.28,depthWrite:false}));
    m.userData.objectId = BUILD_MATERIALS[t.material].id;
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo),new THREE.LineBasicMaterial({color:colors[t.material]})));
    if (stage.built.has(i)) {
      m.visible = false;
      addBlock(t.x,t.y,t.z,t.material,i);
    }
    return m;
  });
  for (const block of stage.freeBlocks || []) addBlock(block.x,block.y,block.z,block.material);
  delete stage.freeBlocks;
  spawnPickups(stage);
  if (stage.locationId === 'island.three-arches') {
    for (const arch of stage.arches) for(let x=-1;x<=1;x++) for(let z=-1;z<=1;z++) box(arch.x+x,.015,arch.z+z,.98,.08,.98,0xded9bb);
  }
  boardGate=null;simpleArchEffect = exitGlow = returnGlow = null;
  const lab = stage.locationId === 'island.processor-lab';
  const site=LOCATIONS[stage.index].meteor;
  let commission;
  if(site || stage.index===masterIndex){
    commission=createScriptCommissionUI({order,bag,dialog:fieldDialog,playLine:(name,cue)=>maryaDialogue.play(name,true,cue),pause:pauseForScanMenu,changed:()=>{refreshStrike();update()},notify,
      depart:()=>flyMaryaShip()});
    if(stage.index===masterIndex)masterStation=createMasterStation({island,box,stage,order,player,camera,flyBack:flyMaryaShip,open:commission.bench,dialog:fieldDialog,pause:pauseForScanMenu,onHouseVisit:panel.houseRemark,bag,onCollect,changed:()=>{refreshStrike();update()},notify});
  }
  if(site){
    runeSealVoice??=loadSound('marya-rune-seal.wav');
    const camp=LOCATIONS[stage.index].camp;
    const journal=buildFieldCamp({island,box,obstacles:cameraObstacles,x:stage.center+camp.x,z:camp.z});
    const fracture=buildMeteorFracture(island,stage.center+site.x,site.z);
    cameraObstacles.push(fracture.face);
    meteorJournal=createMeteorJournal({stage,fracture,journal,player,order,pilot:()=>meadowDefense?.pilotPosition(),talk:commission.marya,home:commission.home,
      pause:pauseForScanMenu,changed:update,notify,narrate:panel.narrate});
    meadowDefense=createMeadowDefense({stage,site,island,player,camera,playLine:maryaDialogue.play,flightClip:loadMeadowTrack('horseshoe-flight.mp3'),
      gliderClip:loadMeadowTrack('marya-gravity-pulse.mp3'),callClip:loadMeadowTrack('marya-crystal-call.mp3'),notify,changed:update,onPunch:()=>character.react(),onDroneShot:playGrabberShot,onRuneCast:playRuneSeal,onPlayerHit:playerReturn.hit,hasRoom:hasBagRoom,onPickup:onCollect,solids,obstacles:[...cameraObstacles],
      lookAtArrival(x,y,z){
        const dx=player.position.x-x,dz=player.position.z-z;
        yaw=Math.atan2(dx,dz);
        pitch=-Math.atan2(y-player.position.y-1.5,Math.hypot(dx,dz));
      }
    });
  }
  if (lab) processorLab=createProcessorLab({stage,box,player,dialog:fieldDialog,pause:pauseForScanMenu,changed:update,canStore:hasBagRoom,notify});
  if (lab) {
    exitGlow = processorLab.exitSurface;
  } else if (stage.arches.length) {
    simpleArchEffect = createSimpleArchEffect();
    exitGlow = simpleArchEffect.createSurface(stage.arches[stage.arches.length===1?0:1]);
  }
  if (exitGlow) {
    island.add(exitGlow);
    cameraObstacles.push(exitGlow);
  }
  if (stage.locationId==='island.turtle') {
    stage.repair ??= newRepair();
    workshop=createWorkshop({stage,parent:island,geometry:geo,box,solids,player,camera,canStore:hasBagRoom,
      equipAxe(){
        bag.equip('build','tool','wood-axe');
        if(panel.isBattle())panel.toggleMode();
        select(2);
      },
      notify,pause:pauseForScanMenu,changed:update,collect:playPickup,place:playPlacement,onHit:()=>character.react()});


  }
  if(stage.locationId==='island.three-arches'){
    signalStation=createSignalStation({stage,box,player,pause:pauseForScanMenu,changed:update});
  }
  if(stage.index===dangerIndex){
    computer=createComputerDefense({stage,island,box,player,camera,solids,hasRoom:hasBagRoom,onPickup:onCollect,dialog:fieldDialog,pause:pauseForScanMenu,bag,notify,changed:update,onPunch:()=>character.react(),onPlayerHit:playerReturn.hit,
      onGold(mesh,amount){playerAccount.coins+=amount;onCollect(mesh);character.react();update()}});
    exitGlow=travelArch(stage.center+boardExit.x,boardExit.z);
    returnGlow=travelArch(stage.center-4,38);
  }else if (stage.index > 0) returnGlow = travelArch(stage.center+6,lab ? 8 : 6);
  if (stage.locationId === 'island.meteor-meadow') {
    boardGate=buildOakGate(island,box,stage.center-7,-8);
  }
  if (stage.locationId === 'island.data-forge') {
    forge = createForge({scene:island, player,camera,unitGeometry:geo,onHit:()=>character.react(), box, solids, state:forgeState, dialog:fieldDialog, pause:pauseForScanMenu, remainingBits:stage.remainingBits,
      canStore:hasBagRoom, onCollect, onPlace:playPlacement, notify, onChange:update});
  }
  refreshStrike();
  if (character.profile.specialSkills?.length) {
    scanStore.refresh();
    scanner = createScanInteraction({
      location:LOCATIONS[stage.index], island, solids, obstacles:cameraObstacles, stage, camera, player,
      store:scanStore, dialog:scanDialog, progress:$('#scan-progress'), say:panel.scanResult, notify,
      onPouch(mesh,amount){onCollect(mesh);character.react();notify('Золото +'+amount)},
      pause:pauseForScanMenu, onCoin(){playPickup();character.react();notify('Золото +1')},
    });
  }
}

function refreshStrike(){
  if(bag.loadouts.battle.weapon && !bag.equipmentItems().some(item=>item.id===bag.loadouts.battle.weapon)){
    bag.equip('battle','weapon',null);
  }
  const weapon=bag.loadouts.battle.weapon;
  panel.setStrike(weapon || workshop || forge || computer || meadowDefense?battleStrike:null,weapon);
  refreshClaw();
}
function clawHint(){
  const gear=bag.loadouts.battle;
  if(gear.talisman!==AMULET_ID || gear.weapon!==BLOCKER_ID)return 'Для Клешни надень Амулет Антивируса и возьми Блокиратор в комплекте «Бой».';
  if(!(workshop || forge || computer || meadowDefense))return 'Клешня доступна на островах с противниками.';
}
function refreshClaw(){
  panel.setClaw(throwClaw,clawHint(),playerClaw.cooldown());
}
function throwClaw(){
  if(!panel.isBattle() || modalOpen() || workshop?.presenting())return;
  const hint=clawHint();
  if(hint)return notify(hint);
  if(playerClaw.cooldown())return notify('Клешня восстанавливается · '+playerClaw.cooldown()+' с');
  playerClaw.start(player,stage,solids,workshop ?? forge ?? computer ?? meadowDefense,reducedHandMotion.matches);
  refreshClaw();
}
function battleStrike(){
  if(!panel.isBattle() || modalOpen())return;
  if(['wand',BLOCKER_ID].includes(bag.loadouts.battle.weapon)){
    const blocker=bag.loadouts.battle.weapon===BLOCKER_ID;
    const started=gathering.strike(()=>{
      const hit=(workshop ?? forge ?? computer ?? meadowDefense)?.attack(true,blocker ? BLOCKER_DAMAGE : undefined,blocker ? gathering.blockerImpact : undefined,blocker ? BLOCKER_REACH : undefined);
      if(blocker && hit)playBlockerImpact();
      return hit;
    },bag.loadouts.battle.weapon);
    if(blocker && started)playBlockerSwing();
  }else if(isScript(bag.loadouts.battle.weapon)){
    ray.setFromCamera(centerAim,camera);
    playerScript??=createPlayerScript(island);
    const weapon=bag.loadouts.battle.weapon;
    if(weapon===RESONANT)playResonanceLanding??=buildSound('resonance-three-waves.wav');
    if(playerScript.cast(weapon,ray,player,stage,gathering.scriptOrigin(),(contains,hold,damage)=>{
      if(weapon===RESONANT)playResonanceLanding();
      (workshop ?? forge ?? computer ?? meadowDefense ?? masterStation)?.scriptHit(contains,hold,damage,weapon===RESONANT);
    })){
      character.react();gathering.chop();
      playerScriptSound??=buildSound('marya-rune-seal.wav');playerScriptSound();
    }else notify('Скрипт восстанавливается · '+playerScript.recovery+' с',900);
  }else if(bag.loadouts.battle.weapon===STAFF_ID){
    gathering.fire(releaseStaffPulse);
  }else (workshop ?? forge ?? computer ?? meadowDefense)?.attack();
}
function releaseStaffPulse(){
  const origin=player.position.clone();
  origin.y+=1.5;
  const direction=camera.getWorldDirection(new THREE.Vector3());
  const caster=new THREE.Raycaster(origin,direction,0,STAFF_ATTACK.range);
  // Lock the firing direction. Recheck moving targets and cover when the arcs meet.
  function trace(applyDamage){
    caster.far=STAFF_ATTACK.range;
    const obstacle=caster.intersectObjects(solids,false)[0];
    if(obstacle)caster.far=obstacle.distance;
    const distance=(workshop ?? forge ?? computer ?? meadowDefense)?.pulseHit(caster,applyDamage)??caster.far;
    return caster.ray.at(distance,new THREE.Vector3());
  }
  playStaffLaunch();
  return {end:trace(false),hit(){
    staffDischarges[nextStaffDischarge]();
    nextStaffDischarge = (nextStaffDischarge + 1) % staffDischarges.length;
    return trace(true);
  }};
}
function currentQuestBrief() {
  if(computer)return computer.brief();
  if(masterStation){
    if(order.playerRepaired && order.playerLoot?.length<3)return 'В режиме сборки подбери жезлом мешочек с золотом и два RGB-блока рядом с плеером.';
    if(order.playerPuzzle && !order.playerRepaired)return 'Подойди к багу и нажми E, чтобы восстановить Python-код.';
    if(order.returnTrip==='waiting')return 'Мастер Икс вызывает корабль. Подойди к опущенной платформе перед домом и нажми E, чтобы вернуться к Марье.';
    if(order.playerRepaired)return 'Музыкальный плеер восстановлен. Арка справа ведёт на Метеоритную поляну.';
    if(order.finished)return 'В режиме боя накрой оранжевого бага на площадке полем «Резонанса».';
    if(order.work==='machining')return 'Мастер настраивает станок. Подожди у стола.';
    if(order.work==='ready')return 'Наведи жезл сбора на куб на столе и нажми ЛКМ.';
    if(!order.received)return 'Марья ждёт на Метеоритной поляне. Вернись к ней за образцами.';
    return 'Передай Мастеру Икс Скрипт и осколок для сборки.';
  }
  if(meteorJournal)return meteorJournal.brief();
  const complete = stage.locationId === 'island.data-forge' ? forgeState.unlocked : stage.unlocked;
  if (complete) return 'Пройди через открытый портал на следующий остров.';
  if(stage.locationId==='island.data-forge')return forgeBrief(forgeState);
  if(processorLab && stage.metRemontik)return 'Собери букву Б из кубов на стенде справа от процессора.';
  if(stage.repair)return repairBrief(stage);
  if(signalStation && stage.sentWood)return 'Построй три арки из песчаника, дерева и камня.';
  return LOCATIONS[stage.index].quest.brief;
}
const locationBanner=$('#location-banner');
const controlStrip=$('.bottom .controls');
let controlStripTimer;
let locationTimer;
function announceLocation(message){
  panel.enterLocation();
  notify(message,10000);
  clearTimeout(controlStripTimer);
  controlStrip.hidden=false;
  if(!stage.arches.length)controlStripTimer=setTimeout(()=>{controlStrip.hidden=true},15000);
  clearTimeout(locationTimer);
  locationBanner.hidden=true;
  const name=LOCATIONS[stage.index].name;
  locationTimer=setTimeout(()=>{
    locationBanner.firstElementChild.textContent=name;
    locationBanner.hidden=false;
  },3000);
}
locationBanner.addEventListener('animationend',()=>{locationBanner.hidden=true});
function refreshMission(){
  const location=LOCATIONS[stage.index], quest=location.quest;
  $('.mission .eyebrow').textContent='Остров 0'+(stage.index+1);
  $('#quest-title').textContent=quest.title;
  $('#quest-action').textContent=quest.action;
  $('.progress-label > span').textContent=quest.goal;
  $('.tip').textContent=stage.locationId==='island.data-forge'?'За четыре байта у арки — Блокиратор и 50 золотых. '+quest.tip:quest.tip;
  document.body.classList.toggle('forge-mode',!stage.arches.length);
  document.body.classList.toggle('processor-lab',!!processorLab);
  refreshSkillSlot();
  controlStrip.querySelector('.scan-hint').hidden=!equippedSkill();
  controlStrip.querySelector('.forge-hint').hidden=stage.locationId!=='island.data-forge';
  const interact=controlStrip.querySelector('.interact-hint');
  interact.hidden=stage.arches.length>0 && !workshop;
  interact.lastElementChild.textContent=computer?'Пульт / портал':masterStation?'Мастер Икс / портал':meteorJournal?'Дневник / скол / портал':workshop?'Черепаха / детали / портал':processorLab?'Ремонтик / портал':stage.locationId==='island.data-forge'?'Робокузнец / диагностика / портал':'Вернуться через портал';
  select(selected);update();
}
function update(){
  panel.setQuestIntro(!!stage.repair && !stage.repair.met);
  if(stage.repair){
    const building=!!stage.repair.axe;
    document.body.classList.toggle('forge-mode',!building);
    $('.progress-label > span').textContent=building?(hasArchWood(stage)?'Блоки в деревянной арке':'Древесина для арки'):
      'Найдено '+stage.repair.parts.filter(p=>p==='bag' || p==='installed').length+'/'+pcParts.length;
    stage.ghosts.forEach((mesh,i)=>{mesh.visible=building && !stage.built.has(i)});
    if(building)$('.tip').textContent='В режиме сборки ударь ЛКМ по стволу. Клавиша 3 — дерево, ЛКМ по контуру — поставить блок.';
  }
  if(stage.repair && stage.repair.met && !stage.repair.axe)$('.tip').textContent='L — режим боя. 1 или ЛКМ — удар вблизи. E — детали и верстак.';
  if(stage.repair || signalStation || processorLab || stage.locationId==='island.data-forge')$('#quest-action').textContent=currentQuestBrief();
  const repairing=stage.repair && !stage.repair.axe;
  const n=repairing?stage.repair.parts.filter(p=>p==='installed').length:stage.arches.length?stage.built.size:forgeState.cells.filter(Boolean).length;
  const total=repairing?pcParts.length:stage.arches.length?stage.targets.length:4;
  if(processorLab)$('#count').textContent=stage.unlocked?'Работает':'Остановлен';
  else if(stage.locationId==='island.data-forge')$('#count').textContent=`Байты ${n}/4 · Баги ${repairedBugs(forgeState)}/2`;
  else if(repairing)$('#count').textContent=`Установлено ${n}/${total}`;
  else if(stage.repair && !hasArchWood(stage))$('#count').textContent=`${stage.inventory[2]+stage.built.size} / ${total}`;
  else $('#count').textContent=`${n} / ${total}`;
  const meadow=stage.locationId==='island.meteor-meadow';
  const diagram=$('#quest-diagram');
  diagram.style.display=meadow || masterStation || computer?'none':'';
  if(masterStation){
    if(returnGlow)returnGlow.visible=order.returnTrip!=='waiting';
    if(order.returnTrip==='waiting')$('.tip').textContent='Площадка находится перед большим окном дома. Для посадки нажми E.';
    $('#quest-action').textContent=currentQuestBrief();
    $('#count').textContent=order.playerRepaired?'Исправен':order.playerPuzzle?'Ремонт кода':order.finished?'Баг на площадке':order.work==='ready'?'Куб на столе':order.work?'Настройка':'Ожидает образцы';
    $('.progress-label > span').textContent=order.finished?'Ремонт плеера':'Сборка резонатора';
  }
  if(meadow){
    boardGate?.setRepaired(order.returnTrip==='welcomed');
    $('#count').textContent=['fight','won'].includes(stage.defense.phase)?meadowDefense.defeated()+' / 5':'';
    $('#quest-action').textContent=currentQuestBrief();
    $('.progress-label > span').textContent=stage.defense.phase==='won'?'Поляна защищена':stage.defense.phase==='fight'?`Отключено ${TK501_NAME}`:stage.meteorJournal.read?'Высадка инженера':'Записи экспедиции';
    $('.tip').textContent=meteorJournal.tip();
  }
  else if(computer){
    $('#quest-action').textContent=computer.brief();$('#count').textContent=stage.board.fixed.length+' / 8';
  }else if(!masterStation)drawQuestDiagram(diagram,stage,forgeState.cells);
  document.querySelectorAll('.slot b').forEach((el,i)=>el.textContent=isLimited(stage,i)?stage.inventory[i]:'∞');
  if (exitGlow) exitGlow.visible = stage.unlocked;
  $('#arch-status').textContent=computer?computer.hud():stage.locationId==='island.data-forge'?`Биты: ${forgeState.bits} · Байты: ${forgeState.bytes} · Создано: ${forgeState.crafted}/4`:stage.locationId==='island.three-arches'?stage.arches.map((arch,i)=>`${MATERIAL_NAMES[arch.material]}: ${Array.from(stage.built).filter(t=>Math.floor(t/7)===i).length}/7`).join(' · '):stage.index===0&&stage.unlocked?'Портал открыт · подойди к арке и нажми E':stage.locationId==='island.discovery-garden' && stages[stage.index-1].unlocked?'Путь в сад открыт · три арки собраны':'';
}
function select(i){
  selected=i;
  document.querySelectorAll('.slot').forEach((slot,index)=>{
    slot.classList.toggle('selected',index===i);
    slot.setAttribute('aria-pressed',String(index===i));
  });
}
function nearbyRoute(){
  if(player.position.y>=1)return null;
  const routes=[];
  const back=masterStation || computer?meadowIndex:stage.index===archesIndex && stages[dangerIndex].unlocked?dangerIndex:stage.index-1;
  if(computer)routes.push({x:stage.center+boardExit.x,z:boardExit.z,to:archesIndex,ready:stage.unlocked,label:'Перейти на Остров трёх арок',locked:'Восстанови восемь узлов и забери ключ у Антивируса на жёстком диске.'});
  if(boardGate)routes.push({x:boardGate.x,z:boardGate.z,to:dangerIndex,ready:order.returnTrip==='welcomed',label:'Перейти в «Компьютер в опасности»',
    title:order.returnTrip==='welcomed'?'Врата отремонтированы':'Врата у дуба',
    locked:'Медный контакт погас.'});
  if(returnGlow && !(masterStation && order.returnTrip==='waiting'))routes.push({x:returnGlow.position.x,z:returnGlow.position.z,to:back,ready:true,label:'Вернуться в локацию «'+LOCATIONS[back].name+'»'});
  if(stage.index===0)routes.push({x:0,z:-1,to:stage.index+1,ready:stage.unlocked,label:'Перейти в мастерскую черепахи',locked:'Дострой арку, чтобы открыть проход.'});
  if(processorLab)routes.push({...processorLab.exitArch,to:stage.index+1,ready:stage.unlocked,label:'Перейти в Кузницу байтов',locked:currentQuestBrief()});
  if(workshop)routes.push({x:stage.center,z:-6,to:stage.index+1,ready:stage.unlocked,label:'Перейти в лабораторию процессора',locked:stage.repair.axe?'Заверши деревянную арку.':'Помоги черепахе починить компьютер.'});
  if(stage.locationId==='island.three-arches')routes.push({x:40,z:-2,to:stage.index+1,ready:stage.unlocked,label:'Перейти в Сад открытий',locked:stage.sentWood?'Собери все три арки, чтобы открыть путь в сад.':'Включи на пульте указатель к дереву.'});
  if(stage.locationId==='island.data-forge')routes.push({x:forge.exit.x,z:forge.exit.z,to:stage.index+1,ready:forgeState.unlocked,label:'Перейти на Метеоритную поляну',locked:forgeBrief(forgeState)});
  return routes.find(route=>Math.hypot(player.position.x-route.x,player.position.z-route.z)<1.8);
}
function travel(){
  const route=nearbyRoute();if(!route)return false;
  if(!route.ready)return true;
  const labReady=stages[route.to].locationId==='island.processor-lab' && stages[route.to].unlocked;
  goToIsland(route.to, route.to===dangerIndex?'Защитная шина активна. Схема платы прямо у входа.':labReady?'Процессор работает. Северный портал открыт.':['Ты вернулся на первый остров.','Черепаха ждёт у разобранного компьютера.','Процессор остановлен. Поговори с Ремонтиком.',forgeBrief(forgeState),'Ты на Метеоритной поляне.','Станция кодирования и три арки ждут тебя.','✦ Дверь открыта. Добро пожаловать в Сад открытий!'][route.to]);
  return true;
}
function positionPlayerAtArrival(defaultZ){
  const arrival=LOCATIONS[stage.index].arrival;
  player.position.set(stage.center+(arrival?.x ?? 0),0,arrival?.z ?? defaultZ);
  yaw=arrival?.yaw ?? 0;
  if (arrival?.pitch !== undefined) pitch=arrival.pitch;
}
function flyMaryaShip(dock){
  if(shuttle)return;
  if(dock){
    if(stage.index!==masterIndex || order.returnTrip!=='waiting' || !dock.ready())return;
    dock.dispose();
  }else if(stage.index!==meadowIndex || stage.defense?.phase!=='won' || !order.received)return;
  pauseForScanMenu();maryaDialogue.stop();meadowDefense?.pause();
  const to=dock?meadowIndex:masterIndex,location=LOCATIONS[to];
  const arrival=dock?{x:9,z:4.7}:location.arrival;
  shuttle=createMaryaShuttle({scene,player,character,camera,docked:dock?.craft,pad:dock?.pad??new THREE.Vector3(stage.center+9,0,4.7),
    destination:new THREE.Vector3(location.center+arrival.x,0,arrival.z),
    land:()=>{if(dock)order.returnTrip='landed';goToIsland(to)},
    release(){
      shuttle=null;player.rotation.y=yaw;followState=createFollowState();
      announceLocation(dock?'Марья ждёт у метеорита. Подойди к ней.':'Корабль Марьи возвращается на поляну. Мастер Икс ждёт у верстака.');
    }
  });
}
function goToIsland(index, message){
  playerReturn.reset();
  enterIsland(stages[index]);followState=createFollowState();
  positionPlayerAtArrival(index===0?2:3);
  Object.assign(physics,createPhysicsState());Object.keys(keys).forEach(k=>keys[k]=false);jumpRequested=false;selected=stage.repair?.axe?2:0;
  sun.position.set(stage.center-10,25,10);sun.target.position.set(stage.center,0,0);sun.target.updateMatrixWorld();
  refreshMission();if(!shuttle)announceLocation(message);
}
$('#portal-go').onclick=()=>{if(!modalOpen())travel()};
document.querySelectorAll('.slot').forEach((s,i)=>{s.setAttribute('role','button');s.tabIndex=0;s.setAttribute('aria-label',MATERIAL_NAMES[i]);s.title=MATERIAL_NAMES[i]+' · '+BUILD_MATERIALS[i].description;s.onclick=()=>select(i);s.onkeydown=e=>{if(e.code==='Enter'||e.code==='Space'){e.preventDefault();e.stopPropagation();select(i)}}});function toggle(){third=!third;followState=createFollowState()}
$('#play').onclick=()=>{ $('#welcome').classList.add('hidden');$('#atlas-open').hidden=false;panel.start();announceLocation('Маленький остров. Безграничные возможности.');renderer.domElement.requestPointerLock?.()};renderer.domElement.onclick=()=>{if(skipWallClick){skipWallClick=false;return}if(!modalOpen()&&!document.pointerLockElement&&$('#welcome').classList.contains('hidden'))renderer.domElement.requestPointerLock?.()};document.addEventListener('pointerlockerror',()=>notify('Захват мыши недоступен: удерживай мышь для обзора.'));

let dragging=false, skipWallClick=false;
const centerAim=new THREE.Vector2(), wallPointer=new THREE.Vector2(), wallCaster=new THREE.Raycaster();
function worldWall(){
  if(!processorLab || !processorLab.wall.ready() || modalOpen() || panel.isBattle() || !$('#welcome').classList.contains('hidden'))return null;
  return processorLab.wall;
}
function wallRay(event){
  if(document.pointerLockElement===renderer.domElement)wallPointer.set(0,0);
  else if(event)wallPointer.set(2*event.clientX/innerWidth-1,1-2*event.clientY/innerHeight);
  camera.updateMatrixWorld();
  wallCaster.setFromCamera(wallPointer,camera);
  return wallCaster.ray;
}
function mouseControlsCamera(){
  return (document.pointerLockElement===renderer.domElement || dragging)
    && $('#welcome').classList.contains('hidden') && !modalOpen();
}
// Pointer and compatibility mouse events can describe the same Back press.
// During a multi-button camera drag, only mousedown reports the extra press.
let backHeld=false;
let consumeBackPress=false;
function backDown(e){
  if(e.button!==3 || (e.pointerType && e.pointerType!=='mouse'))return;
  if(!backHeld){
    backHeld=true;
    consumeBackPress=mouseControlsCamera();
    if(consumeBackPress)panel.toggleMode();
  }
  if(consumeBackPress)e.preventDefault();
}
function backUp(e){
  if(e.button!==3)return;
  backHeld=false;
  // Keep the original decision for mouseup and auxclick, even if capture ended.
  if(consumeBackPress)e.preventDefault();
}
function resetBackPress(){backHeld=false;consumeBackPress=false}
document.addEventListener('pointerlockchange',()=>{dragging=false;processorLab?.wall.cancel()});
document.addEventListener('pointerdown',backDown,true);
document.addEventListener('mousedown',backDown,true);
document.addEventListener('pointerup',backUp,true);
document.addEventListener('mouseup',backUp,true);
document.addEventListener('pointercancel',resetBackPress,true);
document.addEventListener('auxclick',e=>{
  if(e.button===3 && consumeBackPress)e.preventDefault();
},true);
renderer.domElement.addEventListener('mousedown',e=>{
  if(e.button!==0 && e.button!==2)return;
  skipWallClick=false;
  if(e.button===0 && worldWall()?.begin(wallRay(e))){
    skipWallClick=true;
    dragging=false;
    e.preventDefault();
    return;
  }
  dragging=true;
  if(!modalOpen()&&document.pointerLockElement)act(e.button);
});
document.addEventListener('mouseup',e=>{
  if(e.button===0 && processorLab?.wall.holding){
    if(worldWall() && (document.pointerLockElement || e.target===renderer.domElement))processorLab.wall.drop(wallRay(e));
    else processorLab.wall.cancel();
  }
  if(!(e.buttons & 3))dragging=false;
});
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('mousemove',e=>{if(processorLab?.wall.holding && !document.pointerLockElement)wallRay(e);if(mouseControlsCamera()){yaw-=e.movementX*.003;pitch=THREE.MathUtils.clamp(pitch+e.movementY*.003,-.7,1.1)}});
addEventListener('keydown',e=>{
  if(playerReturn.active || !$('#welcome').classList.contains('hidden'))return;
  if(e.code==='KeyM'){
    if(e.repeat || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.target?.closest?.('input,textarea,select,[contenteditable]'))return;
    if(atlasDialog.open){e.preventDefault();closeAtlas()}
    else if(!modalOpen()){e.preventDefault();openAtlas()}
    return;
  }
  if(e.code==='KeyP'){
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.isComposing||e.target?.closest?.('input,textarea,select,[contenteditable]'))return;
    if(customizer.isOpen()){e.preventDefault();customizer.close()}
    else if(!modalOpen()){e.preventDefault();panel.input.clear();customizer.open()}
    return;
  }
  if(modalOpen()){
    if((panel.guideOpen()&&e.code==='KeyH') || (panel.storageOpen()&&['KeyB','KeyC'].includes(e.code)))panel.input.down(e);
    return;
  }
  if(e.code==='Space'&&!document.pointerLockElement&&e.target instanceof HTMLButtonElement)return;
  if(e.code==='KeyN'){
    if(e.repeat || e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey ||
        e.target?.closest?.('input,textarea,select,[contenteditable]'))return;
    e.preventDefault();
    act(2);
    return;
  }
  if (e.code==='Digit0' || e.code==='Numpad0') {
    if (e.repeat || e.isComposing || e.ctrlKey || e.altKey || e.metaKey ||
        e.target?.closest?.('input,textarea,select,[contenteditable]')) return;
    e.preventDefault();
    if (e.shiftKey) openSkillList();
    else applySkill();
    return;
  }
  if(panel.isBattle() && (e.code==='Digit2' || e.code==='Numpad2') && !e.ctrlKey && !e.altKey && !e.metaKey){
    e.preventDefault();
    if(!e.repeat)throwClaw();
    return;
  }
  if(panel.input.down(e))return;
  if(e.code==='KeyE'&&!e.repeat){
    const wall=worldWall();
    if(wall){
      wallPointer.set(0,0);
      if(wall.holding)wall.drop(wallRay());
      else if(!wall.begin(wallRay()))wall.verify();
      e.preventDefault();return;
    }
    if(forge && !panel.isBattle())ray.setFromCamera(centerAim,camera);
    if (computer?.interact() || masterStation?.interact() || meteorJournal?.interact() || forge?.interact(player.position,panel.isBattle()?null:ray) || workshop?.interact() || signalStation?.interact() || processorLab?.interact()){e.preventDefault();return}
    if (!panel.isBattle() && scanner?.interact('open')) return;
    travel();
    return;
  }
  if(['Space','KeyW','KeyA','KeyS','KeyD'].includes(e.code))e.preventDefault();
  if(e.code==='Space'&&!keys.Space)jumpRequested=true;
  keys[e.code]=true;
  if(/^Digit[1-6]$/.test(e.code)){
    if(panel.isBattle() && (workshop || forge || computer || meadowDefense || bag.loadouts.battle.weapon) && e.code==='Digit1'){
      e.preventDefault();
      if(!e.repeat)battleStrike();
    }
    else if(panel.isBattle())notify('Боевые навыки пока недоступны.');
    else select(+e.code.slice(-1)-1);
  }
});
addEventListener('keyup',e=>{
  keys[e.code]=false;
  if((!modalOpen()||panel.storageOpen())&&$('#welcome').classList.contains('hidden'))panel.input.up(e);
  else panel.input.clear();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){scanner?.cancel();meadowDefense?.pause();computer?.pauseAudio()}});
addEventListener('blur',()=>{processorLab?.wall.cancel();scanner?.cancel();resetBackPress();dragging=false;panel.input.clear();Object.keys(keys).forEach(k=>keys[k]=false);jumpRequested=false});
function act(button){
  if(playerReturn.active)return;
  if(panel.isBattle() && (workshop || forge || computer || meadowDefense || bag.loadouts.battle.weapon) && button===0){battleStrike();return}
  if(panel.isBattle()){notify('Для строительства нажми L / Д или C + V.');return}
  if (button===0 && scanner?.interact('collect',bag.loadouts.build.tool)) return;
  ray.setFromCamera(new THREE.Vector2(),camera);
  if(button===0 && computer?.collect(ray,bag.loadouts.build.tool))return;
  if(button===0 && masterStation?.collect(ray,bag.loadouts.build.tool,solids))return;
  if(button===0 && bag.loadouts.build.tool==='wand' && (meadowDefense?.plastic??computer?.plastic)?.take(ray,solids,cameraObstacles)){
    character.react();update();return;
  }
  if(button===0 && bag.loadouts.build.tool==='wood-axe'){
    const hit=ray.intersectObjects(trunks,false)[0];
    if(hit && hit.point.distanceTo(player.position)<3.4){
      // A ghost or solid block directly in front of a tree still takes the click.
      const closer=ray.intersectObjects([...stage.ghosts.filter(m=>m.visible),...solids],false)[0];
      if(closer?.object===hit.object){
        if(performance.now()-lastChop<350 || !hasBagRoom(BUILD_MATERIALS[2].id))return;
        lastChop=performance.now();stage.inventory[2]++;gathering.chop();playPickup();character.react();
        if(workshop && !stage.repair.chopped){
          stage.repair.chopped=true;notify('Древесина +1. Можно ударить ещё раз по этому стволу.');
        }else notify('Древесина +1');
        update();return;
      }
    }
  }
  if(workshop && !stage.repair.axe)return;
  if(!stage.arches.length){if(forge && (button===0 || button===2) && forge.collect(ray,player.position,button===2))character.react();return}
  const {pickups,ghosts,placed,targets}=stage;
  const objects=[...pickups,...ghosts.filter(m=>m.visible),...placed];
  const hits=ray.intersectObjects(objects,false).filter(h=>h.object.position.distanceTo(player.position)<6);
  if(hits.length){
    const m=hits[0].object,pi=pickups.indexOf(m),gi=ghosts.indexOf(m);
    if(pi>=0&&button===0){if(!hasBagRoom(m.userData.objectId))return;stage.collected.add(m.userData.animationPhase);island.remove(m);onCollect(m);pickups.splice(pi,1);stage.inventory[m.userData.material]++;character.react();notify(`${MATERIAL_NAMES[m.userData.material]}: +1`);update();return}
    if(gi>=0&&button===0){
      const t=targets[gi];
      if(selected!==t.material){notify(`Для этой арки нужен материал «${MATERIAL_NAMES[t.material]}» — клавиша ${t.material+1}.`);return}
      if(!stage.inventory[selected]){notify(`Сначала собери материал «${MATERIAL_NAMES[selected]}».`);return}
      if(Math.abs(player.position.x-t.x)<.79&&Math.abs(player.position.z-t.z)<.79&&player.position.y<t.y+.49&&player.position.y+1.7>t.y-.49){notify('Отойди немного, чтобы поставить куб.');return}
      const wasUnlocked=stage.unlocked;
      if(!placeTarget(stage,gi,selected))return;character.react();
      m.visible=false;addBlock(t.x,t.y,t.z,selected,gi);playPlacement();update();
      if(stage.unlocked&&!wasUnlocked)notify(workshop?'Деревянная арка готова! Подойди к ней и нажми E.':stage.index===0?'✦ Портал открыт! Подойди к арке и нажми E.':'✦ Три арки готовы! Средняя арка открыла портал в сад — нажми E рядом с ней.');
      return;
    }
    if(button===2&&placed.includes(m)){
      const material=m.userData.target===undefined?m.userData.material:targets[m.userData.target].material;
      if(isLimited(stage,material)&&!hasBagRoom(BUILD_MATERIALS[material].id))return;
      if(m.userData.target!==undefined){removeTarget(stage,m.userData.target);ghosts[m.userData.target].visible=true}
      else if(isLimited(stage,m.userData.material))stage.inventory[m.userData.material]++;
      if(isLimited(stage,material))playPickup();
      island.remove(m);placed.splice(placed.indexOf(m),1);solids.splice(solids.indexOf(m),1);update();return;
    }
  }
  if(button!==0 || workshop)return;
  const point=new THREE.Vector3();
  if(!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),point)||point.distanceTo(player.position)>=6||Math.abs(point.x-stage.center)>=stage.walkHalfWidth||Math.abs(point.z)>=stage.walkHalfDepth)return;
  const x=Math.round(point.x),z=Math.round(point.z);
  if(stage.locationId==='island.three-arches'&&Math.abs(x-46)<2&&Math.abs(z-6)<2){notify('Оставь проход к порталу свободным.');return}
  if(stage.arches.some(a=>Math.abs(x-a.x)<=2&&Math.abs(z-a.z)<=1)){notify('Эта площадка оставлена для арки.');return}
  if(Math.hypot(x-player.position.x,z-player.position.z)<1)return;
  const column=placed.filter(m=>m.position.x===x&&m.position.z===z);if(column.length>=5)return;
  const y=.5+column.length;
  if(solids.some(m=>Math.abs(x-m.position.x)<.49+m.scale.x/2&&Math.abs(z-m.position.z)<.49+m.scale.z/2&&Math.abs(y-m.position.y)<.49+m.scale.y/2))return;
  if(isLimited(stage,selected)){if(!stage.inventory[selected]){notify('Сначала собери кубы выбранного материала.');return}stage.inventory[selected]--}
  addBlock(x,y,z,selected);playPlacement();update();
}
function restartWarning(){
  if(computer)return 'Диагностика восьми узлов начнётся заново. Зловреды вернутся, выход закроется. Уже полученный ключ останется в рюкзаке.';
  if(processorLab)return `Код вернётся в исходное состояние, портал закроется. Награда за ремонт (импульсный посох и ${LAB_REWARD_COINS} золотых монет) сбросится. Её можно будет получить снова.`;
  if(workshop)return 'Черепаха снова попросит о помощи. Ремонт компьютера, подарок черепахи и деревянная арка будут сброшены.';
  if(signalStation && stage.sentWood)return 'Сигнал, постройки и собранные на острове материалы будут сброшены.';
  if(stage.locationId==='island.meteor-meadow')return 'Вы вернётесь ко входу на поляну. Постройки, записи об осмотре и оборона метеорита начнутся заново.';
  if(stage.locationId==='island.discovery-garden')return 'Вы вернётесь к началу сада. Прогресс других островов сохранится.';
  if(stage.locationId==='island.data-forge'){
    if(forgeState.bugs.some(b=>b.hits) || forgeState.smithAnswers || forgeState.crafted || forgeState.bits || forgeState.slots.some(Boolean))
      return 'Баги снова выйдут на патруль. Диагностика, заказ Робокузнеца, биты и байты будут сброшены. Полученная награда останется у тебя. Врата придётся открыть заново.';
  }else if(stage.placed.length || stage.inventory.some(Boolean) || stage.unlocked){
    return 'Постройки и собранные на этом острове материалы будут сброшены. Чтобы открыть портал, нужно будет заново выполнить задание острова.';
  }
  return 'На этом острове пока нет прогресса для сброса. Вы вернётесь на стартовую позицию.';
}
$('#reset').onclick=e=>{
  if(e.detail!==1 || e.button!==0 || modalOpen() || !$('#welcome').classList.contains('hidden'))return;
  restartStage=stage;
  $('#restart-island').textContent=LOCATIONS[stage.index].name;
  $('#restart-loss').textContent=restartWarning();
  document.exitPointerLock?.();
  Object.keys(keys).forEach(k=>keys[k]=false);
  dragging=false;jumpRequested=false;panel.input.clear();
  restartDialog.showModal();
  $('#restart-cancel').focus();
};
$('#restart-cancel').onclick=()=>restartDialog.close();
addEventListener('pagehide',()=>{if(restartDialog.open)restartDialog.close()});
$('#restart-confirm').onclick=e=>{
  // Keyboard-generated clicks have detail 0. A second click in a double-click
  // must never confirm a prompt that appeared under the pointer.
  if(e.detail!==1 || e.button!==0 || !restartDialog.open)return;
  const target=restartStage;
  restartStage=null;
  restartDialog.close();
  if(target!==stage)return;
  if(computer || workshop || signalStation || processorLab || meteorJournal){
    if(workshop && bag.loadouts.build.tool==='wood-axe')bag.equip('build','tool','wand');
    stages[stage.index]=createStage(stage.index);
    goToIsland(stage.index,'Текущий остров начат заново.');return;
  }
  scanner?.cancel();
  gathering.clear();
  if(stage.locationId==='island.data-forge')forge.reset();
  for(const block of stage.placed){
    island.remove(block);
    const index=solids.indexOf(block);
    if(index>=0)solids.splice(index,1);
  }
  stage.placed.length=0;
  stage.pickups.forEach(m=>island.remove(m));stage.pickups.length=0;stage.ghosts.forEach(m=>m.visible=true);
  stage.inventory.fill(0);stage.built.clear();stage.unlocked=false;stage.collected.clear();spawnPickups(stage);
  pitch=.23;positionPlayerAtArrival(stage.index===0?6:3);Object.assign(physics,createPhysicsState());jumpRequested=false;
  select(0);update();announceLocation('Текущий остров начат заново.');
};
enterIsland(stages[0]);
refreshMission();
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}addEventListener('resize',resize);resize();
let followState = createFollowState();
function frame(now){
requestAnimationFrame(frame);
const elapsed=Math.max(0,(now-last)/1000);last=now;
const dt=Math.min(elapsed,.04);
boardGate?.animate(now/1000,reducedHandMotion.matches);
driftClouds(player.position,stage.center,now/1000,reducedHandMotion.matches);
if(shuttle){
  shuttle.tick(elapsed);
  if(shuttle){renderer.render(scene,shuttle.view);return}
}
const ready=$('#welcome').classList.contains('hidden')&&!modalOpen(false);
if(ready && !document.hidden)playerReturn.tick(dt,reducedHandMotion.matches);
const active=ready && !playerReturn.active;
maryaDialogue.update(active);
const previousX=player.position.x,previousZ=player.position.z;
if(active && !workshop?.presenting()){
  const forward=Number(!!keys.KeyW)-Number(!!keys.KeyS),right=Number(!!keys.KeyD)-Number(!!keys.KeyA);
  let vx=-Math.sin(yaw)*forward+Math.cos(yaw)*right;
  let vz=-Math.cos(yaw)*forward-Math.sin(yaw)*right;
  const length=Math.hypot(vx,vz);
  if(length){vx=vx/length*4;vz=vz/length*4}
  const shove=(workshop ?? forge ?? computer)?.shoveVelocity(dt);
  movePlayer(player.position,physics,{dt,vx:shove?.vx??vx,vz:shove?.vz??vz,jump:jumpRequested,limits:{x:[stage.center-stage.walkHalfWidth,stage.center+stage.walkHalfWidth],z:[-stage.walkHalfDepth,stage.walkHalfDepth]}},computer?.settlePlayer()??solids);
}
jumpRequested=false;
player.rotation.y=yaw;
character.animate(dt,{dx:player.position.x-previousX,dz:player.position.z-previousZ,yaw,grounded:physics.grounded,velocity:physics.velocity,time:now/1000});
const eye = player.position.clone().add(new THREE.Vector3(0,1.5,0));
const look = new THREE.Vector3(-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
const outsideView=third || playerReturn.active;
player.visible = outsideView && followCamera(camera, eye, look,
  [...solids, ...cameraObstacles], followState, dt);
if (!outsideView) {
  camera.position.copy(eye);
  camera.lookAt(eye.clone().add(look));
}
stage.pickups.forEach(m=>hoverPickup(m,now/1000,m.userData.animationPhase));
const showingGift=workshop?.presenting() && !customizer.isOpen();
if(active && !document.hidden){
  const timer=playerClaw.cooldown();
  playerClaw.tick(dt,reducedHandMotion.matches);
  if(playerClaw.cooldown()!==timer)refreshClaw();
}
workshop?.tick(dt,active,reducedHandMotion.matches);
if(showingGift){workshop.frameGift();player.visible=false}
signalStation?.tick(dt,active,reducedHandMotion.matches);
computer?.tick(dt,active && !document.hidden,reducedHandMotion.matches);
if(active && !document.hidden)computer?.settlePlayer();
meadowDefense?.tick(dt,active && !document.hidden,reducedHandMotion.matches);
if(playerReturn.active)player.visible=false;
masterStation?.tick(active && !document.hidden,dt,Math.min(elapsed,.25));
if(active)playerScript?.tick(dt,reducedHandMotion.matches);
meteorJournal?.tick(active && !document.hidden,dt,reducedHandMotion.matches,previousX!==player.position.x || previousZ!==player.position.z);
processorLab?.tick(active,dt,reducedHandMotion.matches);
scanner?.update(now,active && !document.hidden && !third && !panel.isBattle(),reducedHandMotion.matches);
panel.updatePortal(nearbyRoute(),active&&!document.hidden,now);
simpleArchEffect?.update(now, reducedHandMotion.matches);
animateTerrain?.(now/1000,reducedHandMotion.matches);
if (returnGlow) returnGlow.material.opacity=.4+Math.sin(now*.002)*.12;
forge?.update(player.position,now/1000,active && !document.hidden,!panel.isBattle(),reducedHandMotion.matches,dt,keys.KeyF);
panel.update(dt,now/1000,active);
const wearingAmulet=bag.loadouts[panel.isBattle()?'battle':'build'].talisman===AMULET_ID;
if(wearingAmulet && !wornAmulet){
  wornAmulet=makeAntivirusAmulet();
  wornAmulet.rotation.y=Math.PI;wornAmulet.scale.setScalar(.118);
  wornAmulet.position.set(0,1.072,-.226);player.getObjectByName('body').add(wornAmulet);
}
if(wornAmulet){
  wornAmulet.visible=wearingAmulet;
  wornAmulet.userData.flash(reducedHandMotion.matches?0:playerClaw.flash());
}
const combatWand=panel.isBattle() && ['wand',BLOCKER_ID].includes(bag.loadouts.battle.weapon);
const nearbyWall=worldWall();
if(processorLab){
  if(!nearbyWall)processorLab.wall.cancel();
  camera.updateMatrixWorld();
  wallCaster.setFromCamera(centerAim,camera);
  processorLab.wall.showSample(!!nearbyWall && (nearbyWall.holding || nearbyWall.facesBoard(wallCaster.ray)));
}
const heldTool=nearbyWall?'wand':panel.isBattle()?bag.loadouts.battle.weapon:bag.loadouts.build.tool;
gathering.update(dt,now/1000,{active,third:player.visible,combatWand,visible:!playerReturn.active&&!showingGift&&!!heldTool,tool:heldTool,dx:player.position.x-previousX,dz:player.position.z-previousZ,yaw,pitch,grounded:physics.grounded,reducedMotion:reducedHandMotion.matches});
if(nearbyWall?.holding)nearbyWall.move(wallRay(),gathering.tipPosition());
if(!customizer.isOpen()){
  const inspection=meteorJournal?.inspectionView(camera.aspect);
  if(inspection)player.visible=false;
  renderer.render(scene,inspection ?? camera);
  if(!inspection)gathering.render();
}
customizer.render(dt,now/1000)}requestAnimationFrame(frame);

// Temporary cheats: remove this installation and its import to disable the menu.
extraDialog = installCheatMenu({
  locations: LOCATIONS, currentIsland: () => stage.index, getScanner: () => scanner, account: playerAccount, bag,
  canOpen: () => $('#welcome').classList.contains('hidden') && !modalOpen(),
  pause() {
    document.exitPointerLock?.();
    Object.keys(keys).forEach(key => { keys[key] = false; });
    panel.input.clear();
    dragging = jumpRequested = false;
  },
  travel: index => goToIsland(index, LOCATIONS[index].name),
  weaponIds: [STAFF_ID, BLOCKER_ID, RESONANT],
  grantMaterial(id) {
    if (!bag.canStore(id)) return false;
    testerMaterials.set(id,(testerMaterials.get(id)??0)+1);
    return true;
  },
  grantWeapon(id) {
    if (!bag.canStore(id)) return false;
    testerWeapons.add(id);
    return true;
  },
  resetScanLimits: () => scanStore.change(resetDailyFindings),
  async reset() {
    await scanStore.change(save => {save.coins=0});
    if(bag.loadouts.build.tool==='wood-axe')bag.equip('build','tool','wand');
    atlas.reset();
    testerMaterials.clear();
    resetHouseVisit();
    order={};
    stages = LOCATIONS.map((_, index) => createStage(index));
    Object.assign(forgeState, createForgeState());
    playerAccount.coins = 0;
    goToIsland(0, 'Прогресс всех островов сброшен.');
  },
});
