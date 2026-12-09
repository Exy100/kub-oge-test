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
    fault:'Ядра ожидают контрольной проверки команд.',
    question:'Что делают четыре ядра процессора?',answers:['Хранят четыре копии диска','Позволяют выполнять несколько потоков команд параллельно','Создают четыре сетевых адреса'],correct:1},
];
export const threats=[
  ['virus','Вирус','disk',0x6aca62],['wiper','Стиратель','disk',0xbcc8c4],
  ['cipher','Шифровальщик','disk',0x9564c7],['locker','Замок загрузки','disk',0x4a83ba],
  ['miner','Майнер','gpu',0x532d63],['ghost','Призрак','ram',0xb79fdc],
  ['worm','Червь','net',0x4dc2b7],['rootkit','Руткит','bios',0x796091],['logger','Кейлогер','keys',0xf4b658],
];
export const BOARD_KEY='key.computer-in-danger';
export const nodeFor=id=>nodes.find(n=>n.id===id);
export function createBoardState(){
  return {clock:0,crabTime:0,crabReach:null,temperature:49,broken:false,sectors:12,ramBanks:3,traces:{},fixed:[],enemies:threats.map(([id],i)=>({
    id,hp:10,clock:i===1?15:i===2?11.6:i*.74,hold:0,resonant:false,carrying:false,cycles:0,
  }))};
}
// A disk thief closes on a file, takes one sector, carries it out to the edge and returns empty.
export function track(enemy){
  const i=threats.findIndex(t=>t[0]===enemy.id),n=nodeFor(threats[i][2]);
  const t=enemy.clock, phase=t%18;
  let x=n.x,z=n.z+4.6;
  if(i<3){
    const outward=phase<3?0:phase<10?(phase-3)/7:phase<12?1:(18-phase)/6;
    x+=i-1+(i-1)*outward*5;z+=outward*11;
  }else if(enemy.id==='locker'){x+=4;z+=3}
  else if(enemy.id==='miner'){x-=1.35;z=n.z+.06}
  else if(enemy.id==='rootkit'){
    const dash=Math.max(0,1-Math.abs((t%10)-6)/1.45);
    x+=(nodes[0].x-x)*dash;z+=(nodes[0].z+4.6-z)*dash;
  }else{x+=3.3*Math.sin(t*.38);z+=1.4*(1-Math.cos(t*.38))}
  return {x,z};
}
export const targetable=e=>e.hp>0 && !(e.id==='ghost' && e.clock%15>=10);
export function damageEnemy(e,damage){
  if(!targetable(e))return false;
  e.hp=Math.max(0,e.hp-damage);
  return true;
}
export function returnSector(s,e){
  if(!e.carrying)return;
  s.sectors=Math.min(12,s.sectors+1);e.carrying=false;
}
export function stepBoard(s,dt,random=Math.random){
  s.clock+=dt;s.crabTime+=dt;
  for(const e of s.enemies){
    if(!e.hp)continue;
    const active=Math.max(0,dt-e.hold);
    e.hold=Math.max(0,e.hold-dt);
    const old=e.clock;e.clock+=active;
    if(e.id==='miner' && !s.broken){
      s.temperature=Math.min(120,s.temperature+active*71/1020);
      if(s.temperature>=120-1e-8){s.temperature=120;s.broken=true}
    }
    if(['virus','cipher','wiper'].includes(e.id)){
      if(Math.floor((old-3)/18)<Math.floor((e.clock-3)/18) && s.sectors){s.sectors--;e.carrying=true}
      if(Math.floor((old-11)/18)<Math.floor((e.clock-11)/18))e.carrying=false;
    }
    if(e.id==='ghost' && Math.floor((old-10)/15)<Math.floor((e.clock-10)/15))s.ramBanks=Math.max(0,s.ramBanks-1);
    const period={worm:7,rootkit:10,logger:20,locker:5}[e.id];
    if(period && Math.floor(old/period)<Math.floor(e.clock/period)){
      e.cycles++;
      if(['rootkit','logger'].includes(e.id) && !s.fixed.includes('disk'))s.sectors=Math.max(0,s.sectors-1);
    }
  }
  if(s.crabTime>=10){
    s.crabTime%=10;
    const cell=Math.floor(random()*3)-1;
    s.crabReach={x:nodes[0].x+cell,z:nodes[0].z+4.6,at:s.clock};
    const victim=s.enemies.find(e=>targetable(e) && Math.round(track(e).x)===s.crabReach.x && Math.abs(track(e).z-s.crabReach.z)<.6);
    if(victim && random()<.1){victim.hp=0;returnSector(s,victim);return 'Антивирус перехватил зловреда у диска!'}
  }
}
export function diagnose(s,n,answer){
  if(s.fixed.includes(n.id))return 'done';
  if(s.enemies.some((e,i)=>e.hp>0 && threats[i][2]===n.id))return 'occupied';
  if((s.traces[n.id]??0)<serviceTasks[n.id].cards.length)return 'trace';
  if(answer!==n.correct)return 'retry';
  s.fixed.push(n.id);
  if(n.id==='disk')s.sectors=12;
  if(n.id==='ram')s.ramBanks=3;
  if(n.id==='gpu'){s.broken=false;s.temperature=49}
  return 'fixed';
}
