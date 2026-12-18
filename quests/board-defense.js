import {emptyKeys,restoreKeys,collectKeys} from './logger-keys.js?v=2';
import {RECOVERY,displacement} from '../skills/antivirus-claw.js';
import {GUARDIAN_CONTACT} from '../world/guardian-motion.js';
import {DRIVE_CAPACITY,SECTOR_LAYERS,WEDGES} from '../catalog/board-drive.js?v=4';
import {serviceTasks} from './board-service-tasks.js';
// Local coordinates mark the centres of the components. Each service pad is on its south side.
export const nodes = [
  {id:'disk',name:'Жёсткий диск',x:-34,z:16,code:'HDD',tint:0xffb354,
    fault:'Шифровальщик запер файлы. Вайпер стирает сектора, вирус уносит программы.',
    question:'Как вернуть файлы после очистки заражённого диска?',answers:['Из проверенной резервной копии','Из кэша процессора','Повысить напряжение'],correct:0},
  {id:'gpu',name:'Видеокарта',x:33,z:-27,code:'GPU',tint:0xda8cfa,
    fault:'Майнер-улитка подключился к видеокарте. Следи за шкалой нагрева.',
    question:'Майнер отключён. Чем проверить результат?',answers:['Ёмкостью SSD','Загрузкой GPU и температурой','Числом клавиш'],correct:1},
  {id:'ram',name:'Оперативная память',x:-34,z:-27,code:'RAM',tint:0x91eb9b,
    fault:'В ОЗУ скрывается Призрак. После исчезновения он снова проявится.',
    question:'Что произойдёт с содержимым обычной ОЗУ при отключении питания?',answers:['Переместится в BIOS','Останется до следующего года','Потеряется'],correct:2},
  {id:'net',name:'Сетевая карта',x:-34,z:-6,code:'LAN',tint:0x69d9de,
    fault:'Сетевой червь отправляет копии через разъём Ethernet.',
    question:'Как временно остановить рассылку копий с этого компьютера?',answers:['Изолировать компьютер от сети','Убавить яркость','Отключить клавиатуру'],correct:0},
  {id:'bios',name:'Чип прошивки',x:0,z:-29,code:'UEFI',tint:0xcaa5ff,
    fault:'Руткит прячется под крышкой чипа. Перехвати его и восстанови прошивку.',
    question:'Какой образ выбрать для восстановления прошивки?',answers:['Любой образ для похожей платы','Проверенный образ производителя для этой платы','Копию заражённого диска'],correct:1},
  {id:'keys',name:'Разъём клавиатуры',x:0,z:18,code:'USB',tint:0xffc673,
    fault:'Кейлогер копит нажатия и передаёт их по сети.',
    question:'Какие данные особенно уязвимы перед кейлогером?',answers:['Скорость вентилятора','Модель корпуса','Вводимый с клавиатуры пароль'],correct:2},
  {id:'psu',name:'Блок питания',x:33,z:16,code:'PSU',tint:0xefc36a,
    fault:'Защита сняла нагрузку. Проверь назначение блока перед запуском.',
    question:'Чем блок питания снабжает компоненты ПК?',answers:['Постоянным напряжением нужных номиналов','Сетевыми пакетами','Оперативной памятью'],correct:0},
  {id:'cpu',name:'Четырёхъядерный процессор',x:0,z:-5,code:'CPU',tint:0x89d7ff,
    fault:'Три зловреда уносят блоки ядер. Импульсный страж Anti-AV защищает похитителей. Когда сектор покраснеет, отойди вбок. Перехвати похитителя, чтобы вернуть блок.',
    question:'Что делают четыре ядра процессора?',answers:['Хранят четыре копии диска','Позволяют выполнять несколько потоков команд параллельно','Создают четыре сетевых адреса'],correct:1},
];
export const threats=[
  ['virus','Вирус','disk',0x6aca62],['wiper','Стиратель','disk',0xbcc8c4],
  ['cipher','Шифровальщик','disk',0x9564c7],['locker','Замок загрузки','disk',0x4a83ba],
  ['miner','Майнер','gpu',0x532d63],['ghost','Призрак','ram',0xb79fdc],
  ['worm','Червь','net',0x4dc2b7],['rootkit','Руткит','bios',0x796091],['logger','Кейлогер','keys',0xf4b658],
  ['cpu-virus','Вирус процессора','cpu',0x75bd67],
  ['cpu-cutter','Резак ядра','cpu',0xdc9858],['cpu-borer','Бурильщик ядра','cpu',0x7999c1],
  ['cpu-guard','Импульсный страж','cpu',0xb76952],
  ['virus-north','Вирус · север','disk',0x6aca62],['locker-north','Замок загрузки · север','disk',0x4a83ba],
];
export const enemyKind=id=>id.replace(/-north$/,'');
export const STOMP_SECONDS=10, LOWER_SECONDS=.4;
const diskBites={
  virus:{period:18,at:3,sector:8},wiper:{period:18,at:3,sector:9},cipher:{period:18,at:3,sector:10},
  'virus-north':{period:18,at:3,sector:3},
  rootkit:{period:10,at:6,sector:6},
};
export const bitesDisk=id=>Object.hasOwn(diskBites,id);
export const BOARD_KEY='key.computer-in-danger';
export const nodeFor=id=>nodes.find(n=>n.id===id);
// One raid per twelve 18-second laps, staggered so the board loses roughly
// one tile every 75 seconds. Stuns, drilling and stomping pause or slow the
// existing local clock, so saving mid-patrol needs no extra countdown.
const CPU_RAID_LAPS=12;
const cpuRoutes={
  'cpu-virus':{x:11,z:2.8,nx:1,nz:0,first:7,clock:0,raidLap:5},
  'cpu-cutter':{x:-11,z:3,nx:-1,nz:0,first:0,clock:12,raidLap:10},
  'cpu-borer':{x:-1,z:11,nx:0,nz:1,first:3,clock:7.5,raidLap:1},
};
export const eatsCpu=id=>Object.hasOwn(cpuRoutes,id);
const CPU_DROP=10.5;
export const DRILL_SECONDS=5;
const CONTACT=5.85, PICKUP=6;
// Stretch only the planted part of the approach. The route clock remains the
// single source of truth for position, saved progress, stuns and animation.
function advanceDrill(e,old){
  const cycle=18*(Math.floor((old-PICKUP)/18)+1);
  const start=cycle+CONTACT;
  if(e.clock<=start)return;
  const rate=(PICKUP-CONTACT)/DRILL_SECONDS;
  const elapsed=Math.max(0,old-start)/rate + e.clock-Math.max(old,start);
  e.clock=elapsed>=DRILL_SECONDS-1e-8
    ?cycle+PICKUP+Math.max(0,elapsed-DRILL_SECONDS)
    :start+elapsed*rate;
}
export function drillProgress(e){
  if(e.id!=='cpu-borer' || !e.hp || e.chipTarget==null || e.carrying)return null;
  const t=e.clock%18;
  return t>=CONTACT-1e-9 && t<PICKUP?Math.max(0,(t-CONTACT)/(PICKUP-CONTACT)):null;
}
export function dropAge(id){
  if(eatsCpu(id))return CPU_DROP-6;
  return id==='rootkit'?1.5:7;
}
export function fragmentAge(e){
  return e.carrying?e.clock-e.takenAt+e.stompTime:null;
}
export function secondsToDestruction(e){
  return dropAge(e.id)+LOWER_SECONDS+STOMP_SECONDS-fragmentAge(e);
}
export const pushesPlayer=id=>enemyKind(id)==='locker' || id==='cpu-guard';
function spawnEnemy(id,i,hp=10){
  const enemy={id,hp,clock:cpuRoutes[id]?.clock??(i===1?15:i===2?11.6:i*.74),hold:0,resonant:false,carrying:false,cycles:0};
  if(id==='logger'){
    // Keep the original first packet at route time 20 after four keys and submission.
    enemy.clock=9.7;
    emptyKeys(enemy,enemy.clock);
  }
  return enemy;
}
export function createBoardState(){
  return {clock:0,crabTime:0,crabReach:null,temperature:49,broken:false,sectors:DRIVE_CAPACITY,lostSectors:[],cpuChips:8,ramBanks:3,traces:{},fixed:[],lostChips:[],enemies:threats.map(([id],i)=>spawnEnemy(id,i))};
}
// Saved boards from before the CPU encounter can already have a repaired CPU.
export function restoreBoardParts(s){
  s.cpuChips??=8;
  if(!s.lostSectors){
    s.lostSectors=Array.from({length:12-s.sectors},(_,i)=>11-i);
    const carriers=s.enemies.filter(e=>e.carrying);
    carriers.forEach((e,i)=>{e.sector=s.lostSectors[i]});
  }
  // Preserve the proportion of damage on a legacy single-platter drive. The
  // original top IDs stay valid, including a wedge currently held by a thief.
  if(s.sectors+s.lostSectors.length===WEDGES){
    const old=s.lostSectors;
    s.lostSectors=Array.from({length:SECTOR_LAYERS},(_,layer)=>old.map(id=>id+layer*WEDGES)).flat();
    s.sectors=DRIVE_CAPACITY-s.lostSectors.length;
  }
  if(s.sectors+s.lostSectors.length===48){
    // Keep carried IDs valid. Distribute the additional damage among the same
    // wedges, rounding cumulative damage so the overall fraction is preserved.
    let processed=0;
    for(let wedge=0;wedge<WEDGES;wedge++){
      const count=s.lostSectors.filter(id=>id<48 && id%WEDGES===wedge).length;
      const extra=Math.round((processed+count)/2)-Math.round(processed/2);
      for(let i=0;i<extra;i++)s.lostSectors.push(48+i*WEDGES+wedge);
      processed+=count;
    }
    s.sectors=DRIVE_CAPACITY-s.lostSectors.length;
  }
  for(const e of s.enemies){
    if(e.id==='logger'){
      // Retire only the sector still held by an old Keylogger. Preserve other damage.
      if(e.carrying){
        returnSector(s,e);
        emptyKeys(e,e.clock);
        delete e.packetAt;
        delete e.chewUntil;
      }else restoreKeys(e);
      delete e.plasticFragment;
      continue;
    }
    // Older saves timed the whole theft from the bite. Restore the same
    // carried piece and move a thief already stamping back to its drop site.
    if(e.carrying && e.takenAt==null){
      const {period,at}=diskBites[e.id]??{period:18,at:6};
      const bite=e.chewUntil!=null?e.chewUntil-10:at+Math.floor((e.clock-at)/period)*period;
      takeFragment(e,bite);
      delete e.chewUntil;
    }
  }
  s.lostChips??=Array.from({length:8-s.cpuChips},(_,i)=>s.cpuChips+i);
  for(const [i,[id,,station]] of threats.entries()){
    if(!s.enemies.some(e=>e.id===id)){
      s.enemies.splice(i,0,spawnEnemy(id,i,s.fixed.includes(station)?0:10));
    }
  }
  return s;
}
export function chipOffset(index){
  return {x:(index-3.5)*1.27,z:3};
}
// Feet reach each ledge before the body overlaps its vertical face. Dimensions
// follow the carrier and the raised service bank in front of the cooler.
function cpuFloor(x,z){
  const ledge=(halfX,centerZ,halfZ)=>{
    const gap=Math.max(Math.abs(x)-halfX,Math.abs(z-centerZ)-halfZ);
    const u=Math.max(0,Math.min(1,(1.22-gap)/.86));
    return u*u*(3-2*u);
  };
  return .64*ledge(6,0,3.75)+.90*ledge(5.25,3,.745)+.48*ledge(5.03,3,.70);
}
function cpuTrack(e,n){
  const r=cpuRoutes[e.id],t=e.clock%18;
  const slot=chipOffset(e.chipTarget??r.first);
  let x,z;
  if(t>=12 || e.chipTarget==null){
    // The outer loop reconnects to the approach at the start of each lap.
    const angle=t>=12?(t-12)*Math.PI/6:(t/4-1)*Math.PI;
    const side=2*Math.cos(angle),swing=Math.sin(angle);
    const out=(swing<0?1.3:3.4)*swing;
    x=r.x+out*r.nx+side*r.nz;
    z=r.z+out*r.nz-side*r.nx;
  }else if(t>=5.75 && t<=6.35){
    x=slot.x;z=slot.z;
  }else{
    const inbound=t<5.75,side=inbound?-2:2;
    const startX=r.x+side*r.nz,startZ=r.z-side*r.nx;
    const finish=e.carrying?CPU_DROP:12;
    const u=inbound?t/5.75:Math.max(0,(finish-t)/(finish-6.35)),v=1-u;
    // Curve into the service row from the side lanes, clear of the fan.
    const bend=inbound?startX-4*r.nx:(startX+slot.x)/2;
    x=v*v*startX+2*u*v*bend+u*u*slot.x;
    z=v*v*startZ+2*u*v*(r.nx?3:startZ-4*r.nz)+u*u*slot.z;
  }
  return {x:n.x+x,z:n.z+z,y:cpuFloor(x,z)};
}
// The Cipher needs room for its open claws at the HDD apron and at the
// component bank beside the far end of its patrol.
const cipherDockZ=6.2;

// A disk thief closes on a file, takes one sector, carries it out to the edge and returns empty.
export function track(enemy,reduced=false){
  const p=patrolPosition(enemy);
  if(!enemy.repel)return p;
  const shift=displacement(enemy.repel,reduced);
  // A lunge or an extended claw can put the visible body ahead of its patrol.
  p.x+=(enemy.repel.startX-p.x)*shift.back+shift.x;
  p.z+=(enemy.repel.startZ-p.z)*shift.back+shift.z;
  p.y=(p.y??0)+shift.y;
  return p;
}
function patrolPosition(enemy){
  const i=threats.findIndex(t=>t[0]===enemy.id),n=nodeFor(threats[i][2]);
  const t=enemy.clock, phase=t%18;
  let x=n.x,z=n.z+4.6;
  if(eatsCpu(enemy.id))return cpuTrack(enemy,n);
  if(enemy.id==='cpu-guard')return {x:n.x+5,z:n.z+8.7};
  if(i<3 || enemy.id==='virus-north'){
    const outward=phase<3?0:phase<10?(phase-3)/7:phase<13?1:(18-phase)/5;
    if(enemy.id==='virus-north')return {x:n.x+1+outward*3,z:n.z-5.5-outward*9};
    if(enemy.id==='cipher')return {x:n.x+1+outward*1.8,z:n.z+cipherDockZ+outward*10};
    x+=i-1+(i-1)*outward*5;z+=outward*11;
    if(enemy.id==='wiper')z+=.49*(1-outward);
  }else if(enemy.id==='locker-north'){return {x:n.x-4,z:n.z-7.6}}
  else if(enemy.id==='locker'){x+=4;z+=3}
  else if(enemy.id==='miner'){x-=1.35;z=n.z+.06}
  else if(enemy.id==='rootkit'){
    // Allow the hood to open on the package before the round trip.
    const u=Math.max(0,Math.min(1,(1.5-Math.abs(t%10-6))/1.39));
    const dash=u*u*(3-2*u);
    z=n.z;
    x+=(nodes[0].x-x)*dash;z+=(nodes[0].z+4.6-z)*dash+15*Math.sin(Math.PI*dash);
    return {x,z,y:1.795+.24*dash+6.4*Math.sin(Math.PI*dash)};
  }else{
    x+=3.3*Math.sin(t*.38);z+=1.4*(1-Math.cos(t*.38));
  }
  return {x,z};
}
export const targetable=e=>e.hp>0 && !(e.id==='ghost' && e.clock%15>=10);
export function damageEnemy(e,damage){
  if(!targetable(e))return false;
  e.hp=Math.max(0,e.hp-damage);
  return true;
}
export function sectorOffset(index){
  const angle=(index%WEDGES+.5)*2*Math.PI/WEDGES;
  return {x:-.8+2.2*Math.cos(angle),z:-2.2*Math.sin(angle)};
}
export function nextDiskSector(s,id){
  const preferred=diskBites[id].sector;
  if(!s.sectors)return;
  for(let layer=0;layer<SECTOR_LAYERS;layer++)for(let i=0;i<WEDGES;i++){
    const slot=layer*WEDGES+(preferred+i)%WEDGES;
    if(!s.lostSectors.includes(slot))return slot;
  }
}
function clearFragment(e){
  e.carrying=false;e.sector=null;e.takenAt=null;e.stompTime=0;
}
// Keep the route clock at the drop site, including the BIOS landing pose.
// A long frame can cross either end of the stop. Only its unused time goes
// towards the next leg, skipping the old idle section of the patrol.
function pauseRoute(e){
  const arrival=e.takenAt+dropAge(e.id);
  if(e.clock<arrival)return;
  e.stompTime+=e.clock-arrival;
  e.clock=arrival;
  const remaining=LOWER_SECONDS+STOMP_SECONDS-e.stompTime;
  if(remaining>1e-9)return;
  const rest=eatsCpu(e.id)?12-CPU_DROP:e.id==='rootkit'?0:3;
  e.clock+=rest+Math.max(0,-remaining);
  clearFragment(e);
}
function takeFragment(e,time){
  e.carrying=true;e.takenAt=time;e.stompTime=0;
  pauseRoute(e);
}
function stepDiskBite(s,e,old,onDiskBite){
  if(e.carrying)return;
  const {period,at}=diskBites[e.id];
  const next=at+(Math.floor((old-at)/period)+1)*period;
  if(next>e.clock || !s.sectors || s.fixed.includes('disk'))return;
  e.sector=nextDiskSector(s,e.id);s.lostSectors.push(e.sector);s.sectors--;
  // Keep the last choice between raids. Only a successful theft flips it.
  e.plasticFragment=!e.plasticFragment;
  takeFragment(e,next);
  onDiskBite?.(e.id);
}
export function returnSector(s,e){
  if(!e.carrying)return;
  if(eatsCpu(e.id)){
    const index=s.lostChips.indexOf(e.chipTarget);
    if(index>=0){s.lostChips.splice(index,1);s.cpuChips=8-s.lostChips.length}
  }
  else{
    const index=s.lostSectors.indexOf(e.sector);
    if(index>=0){s.lostSectors.splice(index,1);s.sectors++}
  }
  clearFragment(e);
}
function recoverCpuTile(s,e){
  // Match progress on the longer empty lane before switching routes.
  const t=e.clock%18;
  if(t>6.35)e.clock+=(t-6.35)*(12-CPU_DROP)/(CPU_DROP-6.35);
  returnSector(s,e);
}
export function interruptBorer(s,e){
  if(e.id!=='cpu-borer')return false;
  if(e.carrying)recoverCpuTile(s,e);
  else if(drillProgress(e)!=null){
    // Skip the pickup event while both routes are stationary on this tile.
    e.clock=18*Math.floor(e.clock/18)+6.06;
  }else return false;
  return true;
}
export function repelEnemy(s,e,push,startX,startZ){
  if(!targetable(e))return;
  if(e.id==='cpu-borer')interruptBorer(s,e);
  else if(e.carrying && eatsCpu(e.id)){
    recoverCpuTile(s,e);
  }else if(e.carrying){
    // Theft already debited the HDD. Discard the parcel without restoring its sector.
    clearFragment(e);
  }
  e.repel={...push,startX,startZ};
  e.hold=Math.max(e.hold,RECOVERY);
}
function cpuTarget(s,e,lap){
  const {first,raidLap}=cpuRoutes[e.id];
  if(lap%CPU_RAID_LAPS!==raidLap || s.fixed.includes('cpu'))return null;
  for(let i=0;i<8;i++){
    const target=(first-i+8)%8;
    const claimed=s.enemies.some(other=>other!==e && other.hp && other.chipTarget===target);
    if(!claimed && !s.lostChips.includes(target))return target;
  }
  return null;
}

function advanceEnemies(s,dt,onDiskBite){
  for(const e of s.enemies){
    if(!e.hp)continue;
    if(e.repel){
      e.repel.age+=dt;
      if(e.repel.age>=RECOVERY)delete e.repel;
    }
    const active=Math.max(0,dt-e.hold);
    e.hold=Math.max(0,e.hold-dt);
    const old=e.clock;e.clock+=active;
    if(e.carrying)pauseRoute(e);
    if(eatsCpu(e.id)){
      const lap=Math.floor(e.clock/18);
      if(e.chipTarget===undefined || Math.floor(old/18)<lap)e.chipTarget=cpuTarget(s,e,lap);
      const intact=e.chipTarget!=null && !s.fixed.includes('cpu') && !s.lostChips.includes(e.chipTarget);
      if(intact && e.id==='cpu-borer')advanceDrill(e,old);
      if(intact && Math.floor((old-PICKUP)/18)<Math.floor((e.clock-PICKUP)/18)){
        s.lostChips.push(e.chipTarget);s.cpuChips=8-s.lostChips.length;
        takeFragment(e,PICKUP+18*Math.floor((e.clock-PICKUP)/18));
      }
    }
    if(e.id==='miner' && !s.broken){
      s.temperature=Math.min(120,s.temperature+active*71/1020);
      if(s.temperature>=120-1e-8){s.temperature=120;s.broken=true}
    }
    if(e.id==='logger')collectKeys(e);
    if(bitesDisk(e.id))stepDiskBite(s,e,old,onDiskBite);
    if(e.id==='ghost' && Math.floor((old-10)/15)<Math.floor((e.clock-10)/15))s.ramBanks=Math.max(0,s.ramBanks-1);
    const period={worm:7,rootkit:10,locker:5,'cpu-guard':5}[enemyKind(e.id)];
    if(period && Math.floor(old/period)<Math.floor(e.clock/period)){
      e.cycles++;
    }
  }
}

// Resolve against the live contents of the cell at contact. A player can defeat
// a marked thief or free its fragment during the wind-up.
function threatensDrive(s,e){
  return targetable(e) && bitesDisk(e.id) && !s.fixed.includes('disk') &&
    (s.sectors>0 || (e.carrying && s.lostSectors.includes(e.sector)));
}
function occupant(s,reach){
  return s.enemies.find(e=>{
    if(!threatensDrive(s,e))return false;
    const p=track(e);
    return Math.round(p.x)===reach.x && Math.abs(p.z-reach.z)<.6;
  });
}
function contact(s,reach,random){
  const victim=occupant(s,reach);
  if(!victim){reach.outcome=reach.sighted?'miss':'empty';return}
  reach.enemy=victim.id;
  reach.point=track(victim);
  if(random()>=.1){reach.outcome='miss';return}
  reach.outcome='caught';
  if(victim.carrying && s.lostSectors.includes(victim.sector))reach.fragment=victim.sector;
  victim.hp=0;returnSector(s,victim);
  const name=threats.find(([id])=>id===victim.id)[1];
  return 'Антивирус: '+name+' пойман.'+(reach.fragment!=null?' Сектор возвращён на HDD (+1).':'');
}
export function stepBoard(s,dt,random=Math.random,onDiskBite){
  // Split long frames at the two game events so the same roll sees the same target.
  const end=s.clock+dt;
  let note;
  while(s.clock<end){
    const reach=s.crabReach;
    const pending=reach?.outcome==='aim';
    const boundary=pending?reach.at+GUARDIAN_CONTACT:s.clock+10-s.crabTime;
    const next=Math.min(end,Math.max(s.clock,boundary));
    const elapsed=next-s.clock;
    advanceEnemies(s,elapsed,onDiskBite);
    s.clock=next;s.crabTime+=elapsed;
    if(next+1e-10<boundary)break;
    if(pending)note=contact(s,reach,random)??note;
    else{
      s.crabTime=0;
      s.crabReach=null;
      if(!s.enemies.some(e=>threatensDrive(s,e)))continue;
      const x=nodes[0].x+Math.floor(random()*3)-1;
      const scan={at:next,x,z:nodes[0].z+4.6,side:x<nodes[0].x?-1:1,outcome:'aim'};
      scan.sighted=occupant(s,scan)?.id;
      if(!scan.sighted && x===nodes[0].x+1){
        scan.z=nodes[0].z+cipherDockZ;
        scan.sighted=occupant(s,scan)?.id;
      }
      if(!scan.sighted && x===nodes[0].x+1){
        scan.z=nodes[0].z-5.5;scan.sighted=occupant(s,scan)?.id;
      }
      if(scan.sighted)s.crabReach=scan;
    }
  }
  return note;
}
export function diagnose(s,n,answer){
  if(s.fixed.includes(n.id))return 'done';
  if(s.enemies.some((e,i)=>e.hp>0 && threats[i][2]===n.id))return 'occupied';
  if((s.traces[n.id]??0)<serviceTasks[n.id].cards.length)return 'trace';
  if(answer!==n.correct)return 'retry';
  s.fixed.push(n.id);
  if(n.id==='disk'){
    s.sectors=DRIVE_CAPACITY;s.lostSectors=[];
    for(const e of s.enemies)if(bitesDisk(e.id) && e.carrying)clearFragment(e);
  }
  if(n.id==='cpu'){s.cpuChips=8;s.lostChips=[]}
  if(n.id==='ram')s.ramBanks=3;
  if(n.id==='gpu'){s.broken=false;s.temperature=49}
  return 'fixed';
}
