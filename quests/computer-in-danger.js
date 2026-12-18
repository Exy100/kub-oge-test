import {seekableClip} from '../audio/seekable-clip.js';
import {guardPulse,inGuardSector} from '../world/guard-pulse.js';
import {showStun} from '../world/stun-stars.js';
import {createClearPlasticBlock} from '../world/plastic-block.js?v=2';
import {createPlasticDrops} from './plastic-drops.js';
import {itemIcon} from '../inventory-window.js?v=14';
import {spawnPlayerLoot} from '../world/player-repair-loot.js?v=5';
import {playRewardDrop} from '../audio/reward-drop.js';
import {createWormStrike} from '../world/worm-strike.js?v=2';
import {wormTransfer} from '../world/worm-transfer.js?v=2';
import {boardMovementContacts,clearBoardContact,boardHull} from '../world/board-collisions.js?v=7';
import {createCipherStrike,CLAW_CONTACT} from '../world/cipher-strike.js?v=3';
import {createReach} from '../world/melee-reach.js';
import {createRootkitAmbush,fistTouchesPlayer} from '../world/rootkit-ambush.js';
import {createBoardMelee,withinBoardMelee,lockerCanSwing} from '../world/board-melee.js?v=5';
import {createGhostPulse} from '../world/ghost-pulse.js';
import {createVirusScan} from '../world/virus-scan.js?v=3';
import {inspectBoard,borerHint} from './board-diagnostics.js?v=13';
import {GUARDIAN_CONTACT,GUARDIAN_RELEASE,FRAGMENT_ARRIVAL} from '../world/guardian-motion.js';
import {guardianAudio} from '../audio/guardian-intercept.js';
import {makeAntivirusGuardian} from '../world/antivirus-guardian.js?v=4';
import {AMULET_ID} from '../catalog/antivirus-amulet.js';
import {DRIVE_CAPACITY} from '../catalog/board-drive.js?v=4';
import {createCoolers} from '../audio/cooler-sound.js?v=2';
import {serviceTasks,submitCard} from './board-service-tasks.js?v=2';
import * as T from '../vendor/three.module.js';
import {buildDangerBoard,boardLabel} from '../world/danger-board.js?v=30';
import {createStomp,showDiskFragment} from '../world/fragment-stomp.js?v=7';
import {boardCreatures} from '../world/board-creatures.js?v=44';
import {loggerThrow} from '../world/logger-throw.js?v=2';
import {loggerEffects,SUBMIT_LEAD} from '../world/logger-catch.js?v=4';
import {MINER_YAW,MINER_SCALE,buildMinerLead} from '../world/miner-snail.js?v=7';
import {minerFinish} from '../world/miner-finish.js?v=2';
import {loadPhase} from '../world/miner-load.js';
import {cardRoof} from '../world/miner-card.js?v=4';
import {inWandArc} from './workshop.js?v=31';
import {adjacentCells} from '../world/bug-encounter.js?v=9';
import {STAFF_ATTACK} from '../catalog/pulse-staff.js';
import {createBorerDrilling} from '../world/borer-drilling.js?v=2';
import {DRILL_SECONDS,drillProgress,interruptBorer,fragmentAge,dropAge,LOWER_SECONDS,enemyKind,eatsCpu,pushesPlayer,bitesDisk,BOARD_KEY,nodes,threats,createBoardState,restoreBoardParts,sectorOffset,nextDiskSector,stepBoard,track,diagnose,damageEnemy,returnSector,targetable,repelEnemy} from './board-defense.js?v=31';

export const boardExit={x:40,z:-37};
export function createComputerDefense({stage,island,box,player,camera,solids,hasRoom,onPickup,dialog,pause,bag,notify,changed,onPunch,onPlayerHit,onGold}){
  const state=restoreBoardParts(stage.board??=createBoardState()),cx=stage.center;
  const plastic=createPlasticDrops({id:'clear-plastic',createBlock:createClearPlasticBlock,
    drops:state.clearPlasticDrops??=[],clock:()=>state.clock,parent:island,player,hasRoom,collect:onPickup,notify});
  let reducedMotion=true;
  const coolers=createCoolers();
  const cpuSpeed=5.4;
  const crack=new Audio(new URL('../assets/audio/hdd-shear.wav',import.meta.url).href);
  crack.preload='auto';
  const attackAudio=[];
  function attackSound(file,volume,rate=1){
    const clip=new Audio(new URL('../assets/audio/'+file,import.meta.url).href);
    clip.preload='auto';clip.playbackRate=rate;clip.preservesPitch=false;attackAudio.push(clip);
    const play=distance=>{
      const gain=1-T.MathUtils.smoothstep(distance,3,15);
      if(gain<=0)return;
      clip.volume=volume*gain;clip.currentTime=0;clip.play().catch(()=>{});
    };
    play.stop=()=>clip.pause();
    return play;
  }
  const ambushStrike=createRootkitAmbush(attackSound('rootkit-swing.wav',.70));
  const rootkitHit=attackSound('rootkit-impact.wav',.78);
  const scraperHit=attackSound('wiper-scraper-hit.wav',.78);
  const snap=new Audio(new URL('../assets/audio/cipher-claw.wav',import.meta.url).href);
  snap.preload='auto';
  const claw=createCipherStrike(solids,onPlayerHit,(distance,landed)=>{
    const gain=1-T.MathUtils.smoothstep(distance,2,12);
    if(gain>0){snap.volume=(landed?.76:.48)*gain;snap.currentTime=0;snap.play().catch(()=>{})}
  });
  const clawPosition=new T.Vector3(),gripPoint=new T.Vector3();
  let cracked=false;
  const markCrack=id=>{
    cracked=true;
    if(id==='wiper')scraperHit(Math.hypot(player.position.x-cx-disk.x,player.position.z-disk.z));
  };
  const guardianSound=guardianAudio();
  const cutting=seekableClip(new URL('../assets/audio/cutter-cut.wav',import.meta.url));
  function updateCut(seconds,distance){
    const clip=cutting.sound,volume=.61*(1-T.MathUtils.smoothstep(distance,4,20));
    if(!volume || seconds<0 || seconds>=1.05){
      if(!clip.paused)clip.pause();
    }else if(clip.readyState){
      clip.volume=volume;
      if(clip.paused){
        clip.currentTime=seconds;
        clip.play().catch(()=>{});
      }else if(!clip.seeking && Math.abs(clip.currentTime-seconds)>.18)clip.currentTime=seconds;
    }
  }
  function pauseAudio(){cutting.sound.pause();drilling.pause();transfer.pause();coolers.gpu.pause();coolers.cpu.pause();guardianSound.pause();crack.pause();snap.pause();for(const audio of attackAudio)audio.pause()}
  const snailFinish=minerFinish();
  const crab=makeAntivirusGuardian(island);
  const art=buildDangerBoard({island,box,center:cx,reflections:crab.reflections});
  const creature=boardCreatures(island,snailFinish,crab.reflections,art.drive.caseMaterial);
  const cpuFanPosition=art.cpuRotor.getWorldPosition(new T.Vector3());
  const actors=threats.map(([id])=>{
    const actor=creature(enemyKind(id),eatsCpu(id)?art.cpuTiles[0]:null,bitesDisk(id));
    actor.root.name='board-'+id;
    if(id==='locker-north')actor.root.rotation.y=Math.PI;
    if(actor.scanner || actor.scraperTip || actor.chipGrip || actor.poseLocker || eatsCpu(id))actor.reach=createReach();
    if(actor.scanner || actor.poseCpuVirus || actor.poseBorer){
      const prefix=actor.scanner?'virus':actor.poseCpuVirus?'cpu-virus':'borer';
      actor.swingSound=attackSound(prefix+'-swing.wav',.60);
      actor.impact=attackSound(prefix+'-impact.wav',.69);
    }
    if(id==='wiper')actor.swingSound=attackSound('wiper-ram.wav',.66);
    if(actor.poseCutter){
      actor.swingSound=attackSound('cutter-swing.wav',.60);
      actor.impact=attackSound('cutter-impact.wav',.66);
    }
    if(actor.poseGhost){
      actor.ghostPulse=createGhostPulse(actor.root,camera);
      actor.charge=attackSound('ghost-charge.wav',.58);
      actor.impact=attackSound('ghost-impact.wav',.72);
    }
    if(actor.poseGuard){
      actor.swingSound=attackSound('guard-bash.wav',.57);
      actor.impact=attackSound('guard-contact.wav',.60);
      actor.guard=guardPulse(actor.root,actor.poseGuard,{
        charge:attackSound('guard-charge.wav',.50),burst:attackSound('guard-burst.wav',.67),bash:actor.swingSound
      });
    }
    if(actor.poseLocker){
      actor.swingSound=attackSound('locker-whoosh.wav',.72);
      actor.pulseSound=attackSound('locker-whoosh.wav',.53,.74);
    }
    if(bitesDisk(id) || eatsCpu(id))actor.stomp=createStomp(actor,id);
    return actor;
  });
  const borerIndex=threats.findIndex(([id])=>id==='cpu-borer');
  const drilling=createBorerDrilling(actors[borerIndex].root);
  const movementContacts=boardMovementContacts(solids,actors,state.enemies,crab.root);
  const walkLimits={x:[cx-stage.walkHalfWidth,cx+stage.walkHalfWidth],z:[-stage.walkHalfDepth,stage.walkHalfDepth]};
  const gripRotation=new T.Quaternion();
  function followGrip(a){
    a.carryGrip.getWorldPosition(a.parcel.position);
    a.body.worldToLocal(a.parcel.position);
    a.carryGrip.getWorldQuaternion(a.parcel.quaternion);
    a.parcel.quaternion.premultiply(a.body.getWorldQuaternion(gripRotation).invert());
  }
  function settlePlayer(){
    const nearby=movementContacts(player.position);
    if(clearBoardContact(player.position,nearby,walkLimits))return movementContacts(player.position);
    return nearby;
  }
  const melee=actors.map(()=>createBoardMelee());
  const attackRay=new T.Ray(),obstacle=new T.Box3(),halfSize=new T.Vector3(),contactPoint=new T.Vector3();
  function clearStrike(x,y,z,target=player.position){
    attackRay.origin.set(x,y+.8,z);
    attackRay.direction.copy(target);attackRay.direction.y+=.8;
    attackRay.direction.sub(attackRay.origin);
    const distance=attackRay.direction.length();
    if(distance<.001)return true;
    attackRay.direction.multiplyScalar(1/distance);
    for(const solid of solids){
      halfSize.copy(solid.scale).multiplyScalar(.5);
      obstacle.min.copy(solid.position).sub(halfSize);obstacle.max.copy(solid.position).add(halfSize);
      if(obstacle.containsPoint(attackRay.origin) || (attackRay.intersectBox(obstacle,contactPoint)
        && contactPoint.distanceToSquared(attackRay.origin)<distance*distance))return false;
    }
    return true;
  }
  for(const [i,actor] of actors.entries()){
    if(actor.scanner)actor.scan=createVirusScan(island,actor.scanner,solids,onPlayerHit,
      attackSound('virus-laser-chirp.wav',.65),threats[i][0].slice('virus'.length));
  }
  const disk=nodes[0],gpu=nodes[1];
  const tip=new T.Vector3(),fragmentStart=new T.Vector3();
  const fragment=actors[0].parcel.clone();
  fragment.name='guardian-returned-sector';fragment.visible=false;island.add(fragment);
  let lastFlight;

  const crabHome=new T.Vector3(cx+disk.x,1.6,disk.z+1.9);
  crab.root.position.copy(crabHome);crab.root.scale.setScalar(1.48);
  const crabLabel=boardLabel(island,'АНТИВИРУС',cx+disk.x,4.2,disk.z,5);
  boardLabel(island,'ДИАГНОСТИКА',cx,3,35,5);
  boardLabel(island,'ВЫХОД',cx+boardExit.x,4.2,boardExit.z,4.5);
  box(cx, .78,35,1.7,1.56,.8,0x34564c,true);box(cx,1.37,35.45,1.34,.49,.12,0x7ddcc7);
  const prompt=document.querySelector('#field-action'),title=dialog.querySelector('h2'),body=dialog.querySelector('.field-body');
  const meterCanvas=document.createElement('canvas');meterCanvas.width=384;meterCanvas.height=98;
  const meterMap=new T.CanvasTexture(meterCanvas);meterMap.colorSpace=T.SRGBColorSpace;
  const meter=new T.Sprite(new T.SpriteMaterial({map:meterMap}));meter.name='gpu-heat-meter';
  meter.scale.set(3.9,3.9*98/384,1);meter.position.set(cx+gpu.x+4.55,4.57,gpu.z-1.7);island.add(meter);
  let meterReading='';
  function updateMeter(){
    const percent=Math.floor(state.temperature),label=state.broken?'ПЕРЕГРЕВ':'НАГРЕВ GPU';
    const reading=label+'  '+percent+'%';
    if(reading===meterReading)return;
    meterReading=reading;
    const ctx=meterCanvas.getContext('2d');
    ctx.fillStyle='#163e38';ctx.fillRect(0,0,384,98);
    ctx.strokeStyle='#bc9e65';ctx.lineWidth=4;ctx.strokeRect(2,2,380,94);
    ctx.fillStyle='#f1eacc';ctx.font='bold 32px sans-serif';ctx.textAlign='center';ctx.fillText(reading,192,45);
    ctx.fillStyle='#091e20';ctx.fillRect(23,60,338,18);
    ctx.fillStyle=percent>=90?'#ff8964':'#efb866';ctx.fillRect(23,60,338*percent/120,18);
    meterMap.needsUpdate=true;
  }
  const miner=state.enemies.find(e=>e.id==='miner'),dock=track(miner);
  const snail=actors[state.enemies.indexOf(miner)];
  snail.body.scale.setScalar(MINER_SCALE);snail.hp.position.y*=MINER_SCALE;
  const cable=buildMinerLead(island,cx+dock.x,cardRoof(false),dock.z,cx+gpu.x,gpu.z,snailFinish);
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffca84}),5);
  sparks.name='gpu-socket-sparks';sparks.frustumCulled=false;island.add(sparks);
  const sparkPose=new T.Object3D(),upward=new T.Vector3(0,1,0),velocity=new T.Vector3();
  const pulseGeometry=new T.RingGeometry(.88,1,32);
  for(const [i,a] of actors.entries()){
    if(!a.poseLocker)continue;
    const material=new T.MeshBasicMaterial({color:0xffce73,side:T.DoubleSide,transparent:true,depthWrite:false});
    a.pulse=new T.Mesh(pulseGeometry,material);a.pulse.rotation.x=-Math.PI/2;island.add(a.pulse);
  }
  const loggerIndex=state.enemies.findIndex(e=>e.id==='logger');
  const keyboard=nodes.find(n=>n.id==='keys');
  function sectorPoint(sector,point){
    const origin=sectorOffset(sector);
    return point.set(cx+disk.x+origin.x,art.drive.sectorY(sector),disk.z+origin.z);
  }
  const loggerArt=loggerEffects(actors[loggerIndex],{x:cx+keyboard.x,z:keyboard.z},art.ethernet.target);
  const keySounds=[1,1.26,1.5].map(rate=>attackSound('logger-key.wav',.46,rate));
  const submitSound=attackSound('logger-enter.wav',.56);
  const keyShot=loggerThrow(island,loggerArt.keys,solids,player.position,onPlayerHit,{
    charge:attackSound('logger-charge.wav',.58),release:attackSound('logger-release.wav',.62),
    hit:attackSound('logger-hit.wav',.72),miss:attackSound('logger-miss.wav',.62)
  });
  const wormIndex=state.enemies.findIndex(e=>e.id==='worm');
  const wormStrike=createWormStrike(actors[wormIndex],{
    charge:attackSound('worm-charge.wav',.49),
    swing:attackSound('worm-swing.wav',.60),
    impact:attackSound('worm-impact.wav',.74)
  });
  const goldRewards={
    worm:{key:'wormLoot',amount:20},
    'cpu-guard':{key:'guardLoot',amount:15}
  };
  const pouches=[];
  function showGold({key,amount},animate){
    const drop=state[key];
    if(!drop || drop.taken.includes('gold'))return;
    pouches.push(spawnPlayerLoot(island,drop,drop.taken,animate,[{id:'gold',amount,x:0,z:1.1}]));
  }
  for(const reward of Object.values(goldRewards))showGold(reward,false);
  function collect(ray,tool){
    return pouches.some(pouch=>pouch.collect(ray,player.position,tool,solids,bag.canStore,onGold,notify));
  }
  const transfer=wormTransfer(island,actors[wormIndex],creature('worm'),art.ethernet);
  const marker=new T.Mesh(new T.OctahedronGeometry(.42),new T.MeshStandardMaterial({color:0x9bf2da,emissive:0x387f72}));
  island.add(marker);
  let goal=state.goal??'disk',lastHud='',lastHit=-1,shove=null,intervals=state.enemies.map(e=>e.cycles);
  const bounds=new T.Box3(),size=new T.Vector3(),worldRotation=new T.Quaternion();
  function hud(){
    const hint=borerHint(state.enemies[borerIndex]);
    return `Секторы диска: ${state.sectors}/${DRIVE_CAPACITY}${state.sectors===0?' (диск разрушен)':''} · CPU: ${state.cpuChips}/8 · GPU: ${Math.floor(state.temperature)}%${hint?' · '+hint:''}`;
  }
  const repaired=()=>state.fixed.length===nodes.length;
  const owns=id=>bag.items().some(item=>item.id===id);
  let guardianWaiting=false;
  function brief(){
    if(stage.unlocked && guardianWaiting)return 'Антивирус ждёт у пульта жёсткого диска. Забери амулет.';
    if(stage.unlocked)return 'Защитный ключ получен. Северо-восточные врата ведут на Остров трёх арок.';
    if(repaired())return 'Подойди к пульту жёсткого диска и забери ключ у Антивируса.';
    const n=nodes.find(n=>n.id===goal);
    const live=threats.some((threat,i)=>threat[2]===n.id && state.enemies[i].hp);
    return live?'Отключи зловредов у маяка «'+n.name+'». Затем подойди к пульту.':'Подойди к маяку «'+n.name+'» и нажми E, чтобы восстановить узел.';
  }
  function syncGoal(){
    guardianWaiting=repaired() && (!stage.unlocked || !owns(AMULET_ID));
    if(state.fixed.includes(goal))goal=nodes.find(n=>!state.fixed.includes(n.id))?.id??'disk';
    state.goal=goal;
    const n=nodes.find(n=>n.id===goal);
    marker.position.set(cx+n.x+5,3.9,n.z+4.3);marker.visible=!repaired() || guardianWaiting;
    for(const n of nodes)art.signs.get(n.id).material.color.setHex(state.fixed.includes(n.id)?0x84f8a1:0xffffff);
  }
  function guardianGift(){
    title.textContent='Антивирус';
    const key=!stage.unlocked;
    const id=key?BOARD_KEY:AMULET_ID;
    const existingKey=key && owns(BOARD_KEY);
    const image=itemIcon(id,'guardian-gift');
    image.alt=key?'Зелёный электронный ключ с бирюзовым чипом':'Амулет с оранжевой клешнёй';
    body.append(image);
    let text='В комплекте «Бой» надень амулет и возьми Блокиратор. Нажми 2, чтобы оттолкнуть противников. Украденный кусочек диска при этом пропадёт.';
    if(key)text=existingKey?'Все восемь узлов снова работают. Твой ключ на месте, откроем врата!':
      'Все восемь узлов работают! Спасибо, что спас компьютер. Держи ключ от врат на Остров трёх арок.';
    const message=line(text);
    message.setAttribute('role','status');
    const label=existingKey?'Открыть врата':key?'Забрать ключ':'Забрать амулет';
    const take=button(label,()=>{
      if(!owns(id) && !bag.add({id,quantity:1})){
        message.textContent='Освободи одну ячейку в рюкзаке. Я сохраню '+(key?'ключ':'амулет')+' для тебя.';
        return;
      }
      if(key)stage.unlocked=true;
      syncGoal();changed();
      if(key && !owns(AMULET_ID)){
        openPanel(disk);
        body.querySelector('button').focus();
      }else dialog.close();
      notify(key?'Ключ в рюкзаке. Северо-восточные врата открыты!':'Амулет Антивируса в рюкзаке.');
    });
    body.append(take);
  }
  function near(x,z){return Math.hypot(player.position.x-cx-x,player.position.z-z)<2.75 && player.position.y<2.4}
  function station(){
    // Allow talking from the foot of the drive as well as its service terminal.
    if(guardianWaiting && near(disk.x,disk.z+4.6))return disk;
    return nodes.find(n=>near(n.x+5,n.z+4.8));
  }
  function button(label,click){
    const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=click;return b;
  }
  function line(text){const p=document.createElement('p');p.textContent=text;body.append(p);return p}
  function markNode(n){
    goal=n.id;syncGoal();changed();dialog.close();
  }
  function openDashboard(selected){
    const {reports,priority,reason,active}=inspectBoard(state);
    const current=reports.find(r=>r.node.id===selected)??priority??reports[0];
    title.textContent='Диагностика платы';
    body.className='field-body board-service board-dashboard';body.replaceChildren();
    const header=document.createElement('div');header.className='board-overview';
    const schematic=document.createElement('img');schematic.className='board-schematic';
    schematic.src=new URL('../assets/atlas/computer-in-danger.webp',import.meta.url).href;
    schematic.alt='План платы. Вход на юге, диск слева, процессор в центре, видеокарта на северо-востоке.';
    const summary=document.createElement('div'),counts=document.createElement('p'),urgent=document.createElement('strong');
    counts.textContent='Исправно '+state.fixed.length+' из '+nodes.length+' · Активных угроз: '+active;
    urgent.textContent=priority?'В первую очередь — '+priority.node.name:'Все узлы исправны';
    summary.append(counts,urgent);
    if(reason || guardianWaiting){const p=document.createElement('p');p.textContent=reason || brief();summary.append(p)}
    header.append(schematic,summary);body.append(header);
    const list=document.createElement('div');list.className='board-node-list';
    const detail=document.createElement('section');detail.className='board-report';
    function select(report){
      for(const entry of list.children)entry.setAttribute('aria-pressed',String(entry.dataset.node===report.node.id));
      const heading=document.createElement('h3');heading.textContent=report.node.code+' · '+report.node.name;
      detail.replaceChildren(heading);
      function message(text){const p=document.createElement('p');p.textContent=text;detail.append(p)}
      if(report.reading)message(report.reading);
      if(report.enemies.length)message('Угрозы: '+report.enemies.map(c=>c.name+' ('+c.enemy.hp+'/10)').join(', ')+'.');
      if(report.note)message(report.note);
      if(report.fixed){message('Проверка пройдена. Узел работает.');return}
      if(!report.enemies.length){
        message('Цепочка проверки: '+report.progress+' из '+report.total+'.');
        if(report.progress<report.total)detail.append(button(report.progress?'Продолжить диагностику':'Начать диагностику',()=>openPanel(report.node,true)));
        else message('Подойди к пульту узла и ответь на контрольный вопрос.');
      }
      detail.append(button('Поставить маяк',()=>markNode(report.node)));
    }
    for(const r of reports){
      const b=button(r.node.name,()=>select(r));b.dataset.node=r.node.id;
      b.setAttribute('aria-label',r.node.name);const label=document.createElement('small');
      label.textContent=r.status+(r.reading?' · '+r.reading:'');b.setAttribute('aria-description',label.textContent);b.append(label);list.append(b);
    }
    body.append(list,detail);select(current);
  }
  function openPanel(n,remote=false){
    if(!dialog.open)pause();
    title.textContent=n?n.code+' · '+n.name:'Диагностика платы';
    body.className='field-body board-service';body.replaceChildren();
    if(!dialog.open)dialog.showModal();
    if(!n){openDashboard();return}
    if(remote){
      const back=button('К сводке',()=>{openDashboard(n.id);body.querySelector('[aria-pressed="true"]').focus()});
      body.append(back);
    }
    if(n.id==='disk' && !remote && guardianWaiting){guardianGift();return}
    if(state.fixed.includes(n.id)){line('Проверка пройдена. Узел работает.');return}
    if(n.id!=='gpu' || miner.hp && !state.broken)line(n.fault);
    if(n.id==='disk')line('Исправных секторов: '+state.sectors+' из '+DRIVE_CAPACITY+'. Антивирус ловит зловреда. Перехвати похитителя до разрушения детали. После укладки сектора на плату у тебя ещё 10 секунд.');
    if(n.id==='cpu'){
      line('Целых блоков на четырёх ядрах: '+state.cpuChips+' из 8. Один удар по Бурильщику остановит бур или вернёт унесённый блок. Других похитителей нужно отключить, пока они не разбили добычу.');
      line('Даже если блоки уже разбиты, после боя диагностика восстановит все восемь.');
    }
    if(n.id==='ram')line('Банки памяти в сети: '+state.ramBanks+' из 3.');
    if(n.id==='gpu'){
      if(state.broken)line(miner.hp?'Видеокарта развалилась. Отключи майнера, чтобы начать ремонт.':'Майнер отключён. Восстанови охлаждение видеокарты.');
      else if(!miner.hp)line('Майнер отключён. Нагрев остановлен.');
      line('Индикатор нагрева: '+Math.floor(state.temperature)+'% из 120%.');
    }
    const live=threats.filter((t,i)=>t[2]===n.id && state.enemies[i].hp>0);
    if(live.length){line('Сначала отключи угрозы: '+live.map(t=>t[1]).join(', ')+'. Для атаки нажми L и используй выбранное оружие.');return}
    const task=serviceTasks[n.id],progress=state.traces[n.id]??0;
    if(progress<task.cards.length){
      line(task.trace);
      const trace=line(progress?task.cards.slice(0,progress).join(' → '):'Выбери первый этап.');
      trace.className='board-readout';trace.setAttribute('role','status');
      const positions=task.cards.length===4?[2,0,3,1]:[1,2,0];
      for(const index of positions){
        const card=button(task.cards[index],()=>{
          if(submitCard(state,n.id,index)){
            if(remote && state.traces[n.id]===task.cards.length){
              openDashboard(n.id);body.querySelector('.board-report button')?.focus();
            }else{
              openPanel(n,remote);body.querySelector('.board-readout ~ button:not(:disabled)')?.focus();
            }
          }
          else trace.textContent='Сигнал здесь пока не проходит. '+(progress?'Последнее звено: '+task.cards[progress-1]+'.':'Начни с источника.');
        });
        card.disabled=index<progress;body.append(card);
      }
      return;
    }
    line(n.question);
    const feedback=line('');feedback.setAttribute('role','status');
    n.answers.forEach((a,i)=>body.append(button(a,()=>{
      const result=diagnose(state,n,i);
      if(result==='retry'){feedback.textContent='Проверка не прошла. Подумай, какую задачу выполняет этот компонент.';return}
      if(result==='fixed'){
        dialog.close();syncGoal();changed();
        notify(repaired()?brief():n.name+' — узел исправен.');
      }
    })));
  }
  function interact(){
    const n=station();
    if(!n && !near(0,35))return false;
    openPanel(n);return true;
  }
  function hit(i,amount){
    if(!damageEnemy(state.enemies[i],amount))return false;
    const a=actors[i];a.fill.scale.x=Math.max(.001,state.enemies[i].hp/10);
    a.fill.position.x=(a.fill.scale.x-1)/2;
    if(i===borerIndex && amount>0){
      const borer=state.enemies[i],carrying=borer.carrying;
      if(borer.hp && interruptBorer(state,borer)){
        notify(carrying?'Блок возвращён в процессор!':'Бурение остановлено. Блок цел!');
        a.parcel.visible=false;
      }
      drilling.stop();
    }
    if(!state.enemies[i].hp){
      const e=state.enemies[i];a.root.visible=false;
      actors[i].scan?.cancel();a.guard?.cancel();
      if(a.poseCutter)cutting.sound.pause();
      a.swingSound?.stop();
      if(i===loggerIndex)keyShot.cancel();
      if(e.id==='cipher')claw.cancel();
      if(a.ghostPulse){
        a.charge.stop();a.ghostPulse.cancel();
        if(!state.clearPlasticDrops.length)plastic.release(2,a.root.position,reducedMotion);
      }
      if(e.id==='worm')wormStrike.cancel();
      const reward=goldRewards[e.id];
      if(reward && !state[reward.key]){
        const {x,z}=a.root.position;
        state[reward.key]={x,z,taken:[]};
        showGold(reward,!reducedMotion);
        playRewardDrop('coin');
        notify(threats[i][1]+' отключён. Подбери жезлом мешочек с золотом в режиме сборки.',4000);
      }else notify(threats[i][1]+(e.carrying?(eatsCpu(e.id)?' отключён. Фрагмент возвращён на ядро.':' отключён. Украденный сектор возвращён на диск.'):' отключён.'));
      returnSector(state,e);
    }
    changed();return true;
  }
  function combatPosition(actor){
    return actor.chipGrip || actor.knuckles?actor.body.getWorldPosition(clawPosition):actor.root.position;
  }
  const segmentPoint=new T.Vector3();
  function attack(tool=false,amount=1,contact,reach){
    if(state.clock-lastHit<.28)return false;
    let best=-1,min=Infinity;
    function consider(i,p){
      const d=p.distanceToSquared(player.position);
      if(d>=min || Math.abs(player.position.y-p.y)>=1.8)return;
      const inReach=tool?inWandArc(player.position,player.rotation.y,p,reach):adjacentCells(player.position,p);
      if(!inReach)return;
      best=i;min=d;
    }
    actors.forEach((a,i)=>{
      if(!targetable(state.enemies[i]))return;
      if(a.segments){
        for(const node of a.segments)consider(i,node.getWorldPosition(segmentPoint));
      }else consider(i,combatPosition(a));
    });
    if(best<0)return false;
    lastHit=state.clock;contact?.(actors[best].body);if(!tool)onPunch();return hit(best,amount);
  }
  function pulseHit(caster,damage){
    let best=-1,distance=caster.far;
    actors.forEach((a,i)=>{
      if(!targetable(state.enemies[i]))return;
      a.body.updateWorldMatrix(true,true);
      if(a.segments){
        const first=caster.intersectObjects(a.segments,false)[0];
        if(first && first.distance<distance){distance=first.distance;best=i}
        return;
      }
      bounds.setFromObject(a.body);
      const point=caster.ray.intersectBox(bounds,size);if(!point)return;
      const d=point.distanceTo(caster.ray.origin);if(d<distance){distance=d;best=i}
    });
    if(best>=0 && damage)hit(best,STAFF_ATTACK.damage);
    return distance;
  }
  function clawHit(push,pushGroup){
    actors.forEach((a,i)=>{
      const e=state.enemies[i];
      if(!targetable(e))return;
      const p=combatPosition(a);
      const shift=a.segments?pushGroup(a.segments.map(node=>{
        node.updateWorldMatrix(true,false);
        bounds.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld);
        return {center:bounds.getCenter(new T.Vector3()),padding:bounds.getSize(new T.Vector3()).multiplyScalar(.5)};
      })):push(p,...boardHull(a,e));
      if(!shift)return;
      repelEnemy(state,e,shift,p.x-cx,p.z);
      if(i===borerIndex)drilling.stop();
      if(a.poseCutter)cutting.sound.pause();
      a.swingSound?.stop();
      melee[i].cancel();a.scan?.cancel();a.guard?.cancel(e.clock);
      if(i===loggerIndex)keyShot.cancel();
      if(a.animateWorm)wormStrike.cancel();
      if(a.knuckles)ambushStrike.cancel();
      if(a.chipGrip)claw.cancel();
      a.raiderPosed=false;a.carryPosed=false;
      if(a.parcel)a.parcel.visible=false;
    });
  }
  function scriptHit(contains,hold,damage,resonant){
    actors.forEach((a,i)=>{
      const e=state.enemies[i];
      if(!targetable(e))return;
      const touched=a.segments?a.segments.some(node=>contains(node.getWorldPosition(segmentPoint))):contains(combatPosition(a));
      if(touched && hit(i,damage)){
        e.hold=hold;e.resonant=resonant;
        if(hold>0)a.guard?.cancel(e.clock);
        if(hold>0){
          melee[i].cancel();a.swingSound?.stop();
          if(a.poseCutter)cutting.sound.pause();
        }
        if(i===loggerIndex && hold>0)keyShot.cancel();
        if(e.id==='cipher' && hold>0)claw.cancel();
        if(e.id==='rootkit' && hold>0)ambushStrike.cancel();
      }
    });
  }
  function showPulse(ring,i){
    const e=state.enemies[i],charge=e.clock%5/5;
    ring.visible=e.hp>0;
    ring.position.copy(actors[i].root.position);ring.position.y=.04;
    ring.scale.setScalar(.7+2.7*charge);ring.material.opacity=.22+.59*charge;
  }
  function pose(reduced,dt=0){
    reducedMotion=reduced;plastic.animate(reduced);
    const t=state.clock;
    const reach=state.crabReach,age=reach?t-reach.at:Infinity;
    const caught=reach?.outcome==='caught';
    const returning=caught && reach.fragment!=null && age<FRAGMENT_ARRIVAL && !reduced
      && !state.lostSectors.includes(reach.fragment);
    const lost=returning?[...state.lostSectors,reach.fragment]:state.lostSectors;
    crab.root.position.y=art.drive.pose(lost,t,reduced);
    fragment.visible=returning && age>=GUARDIAN_CONTACT;
    if(fragment.visible){
      if(lastFlight!==reach){
        const index=state.enemies.findIndex(e=>e.id===reach.enemy);
        const carrier=actors[index];
        showDiskFragment(fragment,state.enemies[index]?.plasticFragment);
        if(carrier?.parcel?.visible)carrier.parcel.getWorldPosition(fragmentStart);
        else fragmentStart.set(cx+reach.point.x,.78,reach.point.z);
        lastFlight=reach;
      }
      const fraction=T.MathUtils.smoothstep(age,GUARDIAN_CONTACT,FRAGMENT_ARRIVAL);
      sectorPoint(reach.fragment,tip);
      fragment.position.copy(fragmentStart).lerp(tip,fraction);
      // Rise outside the chassis first to keep the returning piece visible.
      fragment.position.y=T.MathUtils.lerp(fragmentStart.y,tip.y,T.MathUtils.smoothstep(fraction,0,.55))+1.5*Math.sin(Math.PI*fraction);
      fragment.scale.set(.49,.19,.39);fragment.rotation.z=.4*(1-fraction);
    }
    crabLabel.position.y=crab.root.position.y+2.55;
    art.poseTiles(state.lostChips);
    actors.forEach((a,i)=>{
      const e=state.enemies[i],p=track(e,reduced),id=e.id;
      const held=caught && e.id===reach.enemy && age<GUARDIAN_RELEASE;
      if(id==='cipher' && (!targetable(e) || held || e.hold))claw.cancel();
      if(a.knuckles && (!targetable(e) || held || e.hold || e.carrying))ambushStrike.cancel();
      if(!targetable(e) || held){
        if(a.root.visible)a.guard?.cancel();
        melee[i].cancel();a.body.position.z=0;
        if(i===loggerIndex)keyShot.cancel();
        if(a.animateWorm)wormStrike.cancel();
        if(a.ghostPulse && a.root.visible){a.charge.stop();a.ghostPulse.cancel()}
      }
      a.root.visible=targetable(e)||held;if(!a.root.visible)return;
      if(held){
        if(a.chipGrip){a.body.position.set(0,0,0);a.body.rotation.x=0}
        a.root.position.set(cx+reach.point.x,reach.point.y??0,reach.point.z);
        a.parcel.visible=false;a.hp.visible=false;a.stomp?.(null,reduced);
        return;
      }
      const phase=e.clock,old=a.root.position;
      const diskReady=state.sectors>0 && !state.fixed.includes('disk');
      const chipAge=fragmentAge(e)??Infinity;
      const crushing=e.carrying && chipAge>=dropAge(id);
      const closeHand=a.poseCpuVirus?T.MathUtils.smoothstep(chipAge,.13,.55):T.MathUtils.smoothstep(chipAge,.26,.65);
      const grasp=e.carrying?closeHand*
        (1-T.MathUtils.smoothstep(chipAge-dropAge(id),0,LOWER_SECONDS)):0;
      const chipping=id==='cipher' && ((diskReady && phase%18>=2.12 && phase%18<3) || chipAge<.63);
      const scraping=!!a.scraperTip && ((diskReady && phase%18>=2.25 && phase%18<3) || (chipAge>=0 && chipAge<.35));
      const toImpact=Math.abs(phase%10-6);
      const landing=a.knuckles && toImpact<.72;
      const chipSector=chipping?(e.carrying?e.sector:nextDiskSector(state,id)):null;

      let strike=null;
      if(id==='cipher' && !e.hold && dt>0){
        if(chipping || crushing)claw.cancel();
        else strike=claw.update(phase,clawPosition.set(cx+p.x,p.y??0,p.z),player.position);
      }
      const thief=eatsCpu(id);
      const stepX=cx+p.x-old.x,stepZ=p.z-old.z;
      const hasStride=thief || !!a.poseRaider;
      const traveled=hasStride && a.stride!=null?Math.hypot(stepX,stepZ):0;
      a.root.position.set(cx+p.x,(id==='miner'?cardRoof(state.broken):0)+(p.y??0),p.z);
      if(landing){
        a.root.position.y-=T.MathUtils.clamp(3.23-art.drive.deckY(),0,1.82)*(1-T.MathUtils.smoothstep(toImpact,.11,.43));
      }
      if(reach?.outcome==='miss' && reach.enemy===id && !e.hold && !reduced){
        const dodge=T.MathUtils.smoothstep(age,GUARDIAN_CONTACT,GUARDIAN_RELEASE)*(1-T.MathUtils.smoothstep(age,GUARDIAN_RELEASE,1.20));
        a.root.position.x-=(reach.side??1)*.42*dodge;
      }
      const {x,y,z}=a.root.position,dx=player.position.x-x,dz=player.position.z-z;
      const braced=(a.poseBorer || a.poseCutter) && e.chipTarget!=null &&
        phase%18>=5.03 && phase%18<(a.poseCutter?6.56:6.35);
      const pulse=a.guard?.step(e,dx,dz,dt,e.cycles!==intervals[i],melee[i].progress(t)>=0);
      const near=(!pulse || pulse.melee) && !braced && !e.hold && !landing && !crushing && withinBoardMelee(dx,player.position.y-y,dz);
      a.inMelee=near && id!=='miner';
      a.crushing=crushing;
      let contact=false;
      const ambush=a.knuckles && !e.hold && !e.carrying
        ? ambushStrike.step(t,phase,dt>0,()=>near && clearStrike(x,y,z),dx,player.position.y-y,dz) : null;
      const shot=i===loggerIndex?keyShot.prepare(e,near,dt,()=>clearStrike(x,y,z),a.root.position):-1;
      const freeArm=!scraping && (!a.poseLocker || lockerCanSwing(phase,e.cycles>0,melee[i].progress(t)>=0));
      const stroke=i===loggerIndex || id==='miner' || id==='cipher' || a.knuckles?0:melee[i].step(t,near && freeArm,dt>0,()=>{contact=true},
        a.swingSound && (()=>a.swingSound(Math.hypot(dx,dz))));
      let wormProgress=-1,wormTarget;
      if(a.animateWorm){
        wormProgress=melee[i].progress(t);
        wormTarget=wormStrike.aim(wormProgress,player.position);
        if(wormProgress>=0 && !clearStrike(x,y,z,wormTarget)){
          melee[i].cancel();wormProgress=-1;contact=false;
        }
      }
      if(!a.poseCutter && !a.knuckles && !a.animateWorm)a.body.position.z=id==='miner' || a.poseLocker || a.guard?0:stroke*(reduced?.25:1);
      if(a.guard){
        a.guard.animate(e,pulse,stroke,reduced,melee[i].progress(t));
      }else if(id==='miner'){
        a.root.rotation.y=MINER_YAW;
        const angle=Math.atan2(dx,dz)-MINER_YAW;
        a.animateMiner(phase,!e.hold,reduced,near?Math.atan2(Math.sin(angle),Math.cos(angle)):null,e.hp,!state.broken);
      }else if(hasStride){
        const firstPose=a.stride==null;
        const facesEdge=a.poseCpuVirus && e.chipTarget!=null && phase%18>=5.33 && phase%18<6.35;
        const facesDisk=(i<3 || id==='virus-north') && phase%18<3;
        const aim=!near?a.scan?.target:null;
        if(crushing && id==='rootkit' && !e.hold){
          const turn=-a.root.rotation.y;
          a.root.rotation.y+=firstPose || chipAge>=1.91?turn:T.MathUtils.clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-10*dt,10*dt);
        }else if(firstPose || (!crushing && !e.hold && (braced || facesEdge || strike || aim || near || id==='rootkit' || facesDisk || chipping || scraping || traveled>.00001))){
          let yaw;
          if(ambush)yaw=ambush.yaw;
          else if(strike)yaw=strike.yaw;
          else if(braced)yaw=0;
          else if(chipping || scraping || landing)yaw=Math.PI;
          else if(aim)yaw=Math.atan2(aim.x-cx-p.x,aim.z-p.z);
          else if(near)yaw=Math.atan2(dx,dz);
          else if(facesEdge || (id==='rootkit' && toImpact>=1.5))yaw=0;
          else if(facesDisk)yaw=Math.atan2(disk.x-p.x,disk.z-p.z);
          else if(firstPose){
            const ahead=track({...e,clock:e.clock+.02});yaw=Math.atan2(ahead.x-p.x,ahead.z-p.z);
          }else yaw=Math.atan2(stepX,stepZ);
          const turn=yaw-a.root.rotation.y;
          const limit=(ambush?12:8)*dt;
          a.root.rotation.y+=firstPose?turn:T.MathUtils.clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-limit,limit);
        }
        a.stride=(a.stride??0)+traveled*Math.PI/.52;
      }else if(a.segments && !e.hold && (near || stepX || stepZ)){
        // A sudden half-turn would sweep the entire tail through the player.
        const yaw=near?Math.atan2(wormTarget.x-x,wormTarget.z-z):Math.atan2(stepX,stepZ);
        const turn=yaw-a.root.rotation.y;
        const limit=(wormProgress>=0?11:6)*dt;
        if(dt>0)a.root.rotation.y+=T.MathUtils.clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-limit,limit);
        else a.root.rotation.y=yaw;
      }else if(!e.hold && (near || (pushesPlayer(id) && dx*dx+dz*dz<25)))a.root.rotation.y=Math.atan2(player.position.x-cx-p.x,player.position.z-p.z);
      else if(!e.hold && !a.poseLocker && (stepX || stepZ))a.root.rotation.y=Math.atan2(stepX,stepZ);
      const progress=strike?strike.age/CLAW_CONTACT:melee[i].progress(t);
      const clear=strike?strike.clear:(contact || progress>=.66) && clearStrike(x,y,z);
      let landed=false;
      if(contact){
        const heading=a.root.rotation.y;
        const facing=Math.sin(heading)*dx+Math.cos(heading)*dz;
        if(facing>=.35*Math.hypot(dx,dz) && clear && (!a.animateWorm || wormStrike.touches(player.position))){
          landed=true;
          a.impact?.(Math.hypot(dx,dz));
          if(id==='wiper')scraperHit(Math.hypot(dx,dz));
          onPlayerHit();
        }
      }
      const reachPose=a.reach?.(progress,landed || strike?.hit,clear,a.root.position,player.position,reduced);
      a.poseLocker?.(stroke,phase,e.cycles>0,reduced,reachPose);
      const moving=!reduced && !e.hold;
      let walk=moving?Math.sin(phase*8):0;
      if(hasStride)walk=moving && !crushing && traveled>.00001?Math.sin(a.stride):0;
      if(pushesPlayer(id))walk=0;
      if(a.poseGhost){
        if(progress===0 && dt>0)a.charge(Math.hypot(dx,dz));
        if(progress<0 && a.charging)a.charge.stop();
        a.charging=progress>=0 && progress<1;
        a.poseGhost(phase,stroke,reduced,progress);
        a.ghostPulse.update(progress,player.position,clear,landed,reduced);
      }else if(!a.poseRaider && !a.poseCutter)a.body.position.y=id==='miner' || id==='worm'?0:Math.abs(walk)*.05;
      if(a.poseBorer){
        const progress=drillProgress(e);
        a.poseBorer(phase,e.chipTarget!=null,walk,stroke,reduced,progress,reachPose);
        drilling.update(progress,progress*DRILL_SECONDS,Math.hypot(dx,dz),e.hold>0 || !dt,reduced);
      }
      a.legs.forEach((leg,j)=>leg.rotation.x=walk*(j%2?.4:-.4));
      if(a.animateWorm){
        a.animateWorm(phase,reduced,T.MathUtils.smoothstep(phase%7,5.9,6.95));
        wormStrike.pose(wormProgress,landed,player.position,reduced);
      }
      if(a.parcel)a.parcel.visible=e.carrying;
      if(eatsCpu(id)){
        // Lift the tile from its socket and settle it onto the moving palm.
        const age=chipAge;
        const pickup=e.carrying && !reduced?1-T.MathUtils.smoothstep(age,0,.55):0;
        if(a.poseCutter){
          const cutTime=a.poseCutter({enemy:e,walk,progress,reduced,grasp,melee:reachPose});
          updateCut(dt && !e.hold?cutTime:-1,Math.hypot(dx,dz));
        }else if(!e.hold || reduced || !a.carryPosed || (a.poseCpuVirus && a.wasAttacking)){
          a.carryArm.rotation.x=(-.99+.045*walk)*grasp;
          a.carryArm.rotation.y=-.26*grasp;
          a.poseCpuVirus?.({enemy:e,walk,stride:a.stride,walking:moving && !crushing && traveled>.00001,
            stroke,grasp,reduced,crushing,melee:reachPose});
          a.carryPosed=true;
        }
        if(e.carrying)followGrip(a);
        a.parcel.scale.setScalar(.46+.54*pickup);
        if(pickup){
          const lift=a.poseCutter?T.MathUtils.smoothstep(age,.28,.335):a.poseCpuVirus?T.MathUtils.smoothstep(age,.23,.55):1-pickup;
          a.parcel.quaternion.slerp(a.body.getWorldQuaternion(gripRotation).invert(),1-lift);
          const tile=art.cpuTiles[e.chipTarget];
          tip.copy(tile.position);
          a.body.worldToLocal(tip);
          if(a.poseCutter){
            // Clear the soles before the left hand scoops up the loose tile.
            const slide=T.MathUtils.smoothstep(age,0,.18);
            tip.x+=.465*T.MathUtils.smoothstep(age,.177,.335);
            tip.z+=.662*slide;
            tip.y+=.19*slide+.528*T.MathUtils.smoothstep(age,.122,.254);
            a.parcel.scale.setScalar(1-.54*slide);
          }else if(a.poseCpuVirus){
            // Slide the shrinking tile out from under both boots, then lift it into the grip.
            const slide=T.MathUtils.smoothstep(age,0,.23);
            tip.z+=.86*slide;
            tip.x-=.49*slide;
            a.parcel.scale.setScalar(1-.54*slide);
          }
          a.parcel.position.lerp(tip,1-lift);
          if(a.poseCpuVirus)a.parcel.position.z+=.25*Math.sin(Math.PI*lift);
        }
      }
      if(a.poseRaider){
        const age=e.carrying?chipAge:null;
        if(!e.hold || reduced || !a.raiderPosed || a.wasAttacking){
          a.poseRaider({
            stride:a.stride,walking:moving && !crushing && traveled>.00001,
            time:phase,lampTime:t,age,reduced,strike,ambush,diskReady,stroke,grasp,logger:e,shot,melee:reachPose,
          });
          if(a.knuckles){
            a.hp.position.copy(a.body.position);
            a.hp.position.y+=a.body.userData.shellHeight+.30;
            if(ambush?.contact && near && clearStrike(x,y,z) && fistTouchesPlayer(a.knuckles.getWorldPosition(tip),player.position)){
              rootkitHit(Math.hypot(dx,dz));
              onPlayerHit();
            }
          }
          if(landing && toImpact<.30){
            // Follow the front casting even when the two halves have split.
            const hand=a.knuckles.parent;
            hand.updateWorldMatrix(true,true);
            bounds.setFromObject(hand.getObjectByName('raider-tool'));
            const gap=bounds.min.z-art.drive.frontRimZ()-.012;
            const reach=diskReady || chipAge<.3 ? 1-T.MathUtils.smoothstep(toImpact,.04,.24) : 0;
            hand.parent.position.z+=gap<0 ? gap : gap*reach;
          }
          if(scraping && !reduced){
            // Finish the ram stroke at the moving rim of the split HDD casting.
            const edge=a.scraperTip,slide=edge.parent;
            edge.getWorldPosition(tip);
            const alongZ=slide.matrixWorld.elements[6];
            if(alongZ>.65){
              const contact=e.carrying?1-T.MathUtils.smoothstep(age,.04,.22):T.MathUtils.smoothstep(phase%18,2.80,2.99);
              const clearance=.014+(e.carrying?.12*T.MathUtils.smoothstep(age,0,.10):0);
              const gap=(tip.z-art.drive.frontRimZ()-clearance)/alongZ;
              const travel=gap<0?Math.max(-.44,gap):Math.min(.31,gap)*contact;
              slide.userData.setTravel(slide.position.y-travel);
            }
          }
          a.raiderPosed=true;
        }
        if(a.chipGrip){
          // Work from the front rim. Moving the whole crab to the stolen
          // sector would send its shell through the drive and guardian perch.
          a.body.position.set(0,0,0);
          if(chipSector!=null && !reduced){
            tip.set(cx+disk.x+1.6,art.drive.sectorY(chipSector),disk.z+4);
            a.root.worldToLocal(tip);
            const reach=e.carrying?1-T.MathUtils.smoothstep(age,.08,.60):T.MathUtils.smoothstep(phase%18,2.24,2.98);
            a.chipGrip.getWorldPosition(gripPoint);a.root.worldToLocal(gripPoint);
            const across=T.MathUtils.smoothstep(reach,.42,1);
            a.body.position.subVectors(tip,gripPoint);
            a.body.position.x*=across;a.body.position.z*=across;
            a.body.position.y*=T.MathUtils.smoothstep(reach,0,.49);
          }
          a.hp.position.copy(a.body.position);a.hp.position.y+=1.96;
        }
        if(e.carrying){
          showDiskFragment(a.parcel,e.plasticFragment);
          followGrip(a);
          const grip=a.chipGrip??a.scraperTip??a.knuckles;
          const pickup=reduced?0:1-T.MathUtils.smoothstep(age,0,grip ? .30 : .55);
          if(grip && !reduced && age<.64){
            grip.getWorldPosition(tip);a.body.worldToLocal(tip);
            a.parcel.position.lerp(tip,1-T.MathUtils.smoothstep(age,.30,.64));
          }
          if(pickup){
            sectorPoint(e.sector,tip);
            if(a.knuckles){
              // Clear the front lip before descending to the fist.
              const piece=a.body.localToWorld(a.parcel.position);
              const overRim=T.MathUtils.smoothstep(age,0,.19);
              piece.x=T.MathUtils.lerp(tip.x,piece.x,T.MathUtils.smoothstep(age,.09,.30));
              piece.z=T.MathUtils.lerp(tip.z,piece.z,overRim)+.25*Math.sin(Math.PI*age/.30);
              piece.y=T.MathUtils.lerp(tip.y,piece.y,T.MathUtils.smoothstep(age,.19,.30))
                +.65*Math.sin(Math.PI*age/.30);
              a.body.worldToLocal(piece);
            }else{
              a.body.worldToLocal(tip);a.parcel.position.lerp(tip,pickup);
            }
          }
          a.parcel.quaternion.slerp(gripRotation.identity(),1-grasp);
          a.parcel.scale.setScalar(.58);
        }
      }
      a.wasAttacking=progress>=0;
      a.stomp?.(e.carrying?chipAge:null,reduced,grasp);
      if(i===loggerIndex){
        loggerArt.update(e,reduced,keyShot.windingUp?shot:-1);
        keyShot.update(e,shot,dt,reduced);
      }
      a.fill.scale.x=e.hp/10;a.fill.position.x=(e.hp/10-1)/2;
      a.root.getWorldQuaternion(worldRotation);a.hp.quaternion.copy(worldRotation.invert()).multiply(camera.quaternion);
      showStun(a.hp,e.repel?.age,reduced);
      a.lock(e.resonant?e.hold:0,reduced);
      if(e.cycles!==intervals[i]){
        intervals[i]=e.cycles;
        if(a.poseLocker || pulse?.fire){
          const d=Math.hypot(dx,dz);
          if(dt>0)a.pulseSound?.(d);
          if(inGuardSector(dx,player.position.y-y,dz,a.root.rotation.y) && clearStrike(x,y,z)){
            a.impact?.(d);
            shove={vx:dx/d*8,vz:dz/d*8,time:.35};onPlayerHit()
          }
        }
      }
    });
    actors.forEach((a,i)=>{if(a.pulse)showPulse(a.pulse,i)});
    transfer.update(state.enemies[wormIndex],player,reduced,dt);
    if(reach){
      let point=reach.point??reach;
      if(reach.outcome==='aim' && reach.sighted){
        const suspect=state.enemies.find(e=>e.id===reach.sighted);
        if(suspect && targetable(suspect)){
          const here=track(suspect);
          if(Math.round(here.x)===reach.x && Math.abs(here.z-reach.z)<.6)point=here;
        }
      }
      tip.set(cx+point.x,.73+(point.y??0),point.z);
    }
    crab.pose(t,reach,tip,reduced);
    art.poseMemory(state.ramBanks,t,reduced);
    const phase=loadPhase(miner.clock);
    cable.visible=miner.hp>0 && !state.broken;
    const working=cable.visible && !miner.hold;
    const fanSpeed=art.poseCard(t,state.broken,reduced,phase,working,state.temperature);
    cable.userData.setLoad(phase,working && !reduced);
    const sparkAge=(phase-.604)*3.6;
    sparks.visible=working && !reduced && sparkAge>=0 && sparkAge<.46;
    if(sparks.visible){
      for(let j=0;j<sparks.count;j++){
        const azimuth=j*2.40+Math.floor(miner.clock/3.6)*.86;
        velocity.set(Math.cos(azimuth)*1.12,2.6+.28*(j%3),Math.sin(azimuth)*1.12);
        sparkPose.position.set(cx+gpu.x+1.88,cardRoof(false)+.38,gpu.z+.15).addScaledVector(velocity,sparkAge);
        sparkPose.position.y-=3.7*sparkAge*sparkAge;velocity.y-=7.4*sparkAge;
        sparkPose.quaternion.setFromUnitVectors(upward,velocity.normalize());
        const fade=1-sparkAge/.46;sparkPose.scale.set(.032*fade,.15*fade,.032*fade);
        sparkPose.updateMatrix();sparks.setMatrixAt(j,sparkPose.matrix);
      }
      sparks.instanceMatrix.needsUpdate=true;
    }
    updateMeter();
    marker.position.y=3.9+(reduced?0:Math.sin(t*2)*.15);marker.rotation.y=reduced?0:t*.9;
    return fanSpeed;
  }
  syncGoal();pose(true);
  prompt.onclick=interact;
  return {plastic,clawHit,settlePlayer,brief,hud,interact,collect,attack,pulseHit,scriptHit,pauseAudio,
    tick(dt,active,reduced){
      if(!active){prompt.hidden=true;pauseAudio();keyShot.cancel();wormStrike.cancel();for(const a of actors){a.scan?.cancel();a.ghostPulse?.cancel();a.guard?.cancel()}claw.cancel();ambushStrike.cancel();for(const strike of melee)strike.cancel();return}
      for(const pouch of pouches)pouch.tick(dt);
      cracked=false;
      const logger=state.enemies[loggerIndex];
      const beforeKey=logger.lastKey,beforeClock=logger.clock;
      const before=state.clock;
      const note=stepBoard(state,dt,Math.random,markCrack);
      if(note){notify(note);changed()}
      if(cracked){
        const range=Math.hypot(player.position.x-cx-disk.x,player.position.z-disk.z);
        const gain=1-T.MathUtils.smoothstep(range,5,25);
        if(gain>0){
          crack.volume=.7*gain;crack.currentTime=0;crack.play().catch(()=>{});
        }
      }
      guardianSound.advance(before,state.clock,state.crabReach,Math.hypot(player.position.x-cx-disk.x,player.position.z-disk.z));
      if(!reduced)art.cpuRotor.rotation.y=(art.cpuRotor.rotation.y+dt*cpuSpeed)%(2*Math.PI);
      const speed=pose(reduced,dt);
      if(logger.hp && dt>0){
        const p=actors[loggerIndex].root.position;
        const distance=Math.hypot(player.position.x-p.x,player.position.z-p.z);
        const submitAt=(logger.keys===4?logger.nextKey:logger.packetAt)-SUBMIT_LEAD;
        if(beforeClock<submitAt && logger.clock>=submitAt)submitSound(distance);
        else if(logger.lastKey!=null && logger.lastKey!==beforeKey && logger.keys<4)keySounds[logger.keys-1](distance);
      }
      actors.forEach((a,i)=>{
        if(a.inMelee || a.crushing)a.scan?.cancel();
        else a.scan?.tick(dt,state.enemies[i],player.position,reduced);
      });
      const distance=Math.hypot(player.position.x-cx-gpu.x,player.position.y+1.5-cardRoof(false),player.position.z-gpu.z);
      coolers.gpu.update(speed,distance);
      const cpuDistance=Math.hypot(player.position.x-cpuFanPosition.x,player.position.y+1.5-cpuFanPosition.y,player.position.z-cpuFanPosition.z);
      coolers.cpu.update(cpuSpeed,cpuDistance);
      const n=station(),atMap=near(0,35);
      prompt.hidden=!n && !atMap;
      if(!prompt.hidden){
        const label=n?.id==='disk' && guardianWaiting?'Антивирус':n?.name??'Диагностика';
        prompt.textContent='E · '+label;
      }
      const reading=hud();if(reading!==lastHud){lastHud=reading;changed()}
    },
    shoveVelocity(dt){
      if(!shove || !dt)return null;
      const fraction=Math.min(dt,shove.time)/dt,result={vx:shove.vx*fraction,vz:shove.vz*fraction};
      shove.time-=dt;if(shove.time<=0)shove=null;return result;
    },
    dispose(){
      cutting.dispose();drilling.dispose();transfer.dispose();guardianSound.dispose();coolers.dispose();
      for(const audio of [crack,snap,...attackAudio]){audio.pause();audio.removeAttribute('src');audio.load()}
      prompt.hidden=true;prompt.onclick=null;body.classList.remove('board-service');
    }
  };
}
