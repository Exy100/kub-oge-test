import {createMasterConversation} from '../audio/master-conversation.js';
import {ASSEMBLY_SECONDS} from './master-assembly-lines.js';
import {Vector3} from '../vendor/three.module.js';
import {callMaryaShuttle} from '../world/marya-shuttle.js?v=4';
import {openPlayerPuzzle} from './python-player-panel.js';
import {spawnPlayerLoot} from '../world/player-repair-loot.js?v=3';
import {acceptSamples,beginAssembly,takeResonance} from './script-commission.js?v=3';
import {buildMasterBench} from '../world/master-x.js?v=10';

export function createScriptCommissionUI({order,bag,dialog,playLine,pause,changed,depart,notify}){
  const title=dialog.querySelector('h2'),body=dialog.querySelector('.field-body');
  function page(heading,copy){
    title.textContent=heading;body.replaceChildren();
    const text=document.createElement('p');text.textContent=copy;body.append(text);
    if(!dialog.open){pause();dialog.showModal()}
  }
  function button(label,action){
    const b=document.createElement('button');b.type='button';b.textContent=label;b.className='commission-action';
    b.onclick=action;body.append(b);return b;
  }
  function marya(transmit=false){
    if(!order.received){
      page('Марья · образец с поляны','«Ты прикрыл меня, теперь держи мой запасной Скрипт. Видишь, как осколок светится рядом с ядром? Мастер Икс разбирается в боевых программах и их защите. Покажи ему оба».');
      const samples=document.createElement('div');samples.className='commission-samples';
      samples.innerHTML=`<svg class="commission-handoff" viewBox="0 0 370 142" role="img"
        aria-label="Марья подносит осколок к ядру Скрипта. По жилке пробегает сиреневый свет.">
        <ellipse cx="264" cy="101" rx="40" ry="4" fill="#39463f" opacity=".12"/>
        <image href="./assets/meteor/script-sample-core.webp" x="226" y="12" width="76" height="76"/>
        <g class="commission-hand">
          <svg x="-23" y="19" width="246" height="123" viewBox="0 0 1774 887">
            <image href="./assets/meteor/marya-sample-hand.webp" width="1774" height="887"/>
            <path class="commission-vein" d="M1384 480 L1428 449 L1457 381 L1515 339 L1598 216 L1662 126 L1717 43"
              pathLength="1" fill="none" stroke="#fff0ff" stroke-width="11" stroke-linecap="round"/>
          </svg>
        </g>
      </svg><div class="commission-captions"><span>Осколок метеорита</span><span>Скрипт Марьи</span></div>`;
      body.append(samples);
      // Both illustrations must be decoded before the single light sweep.
      Promise.all(Array.from(samples.querySelectorAll('image'),image=>image.decode()))
        .then(()=>samples.classList.add('art-ready'),()=>{});
      // Lead the second sentence (3.17 s) by the hand's approach to the core.
      playLine('marya-samples',{at:2.54,run:()=>samples.classList.add('sample-cue')});
      button('Принять Скрипт и осколок',()=>{
        if(!acceptSamples(order,bag)){
          let message=body.querySelector('[role=status]');
          if(!message){message=document.createElement('p');message.setAttribute('role','status');body.append(message)}
          message.textContent='Для двух образцов нужны две свободные ячейки. Марья подождёт.';return;
        }
        changed();marya(true);
      });
    }else{
      page('Марья · канал мастерской',transmit?
        'Марья включает передатчик. «Икс, к тебе мой напарник с образцом. Подготовь стенд». Из динамика отвечает мужчина: «Принял. Встречу у матрицы». Марья поворачивается к тебе: «Я останусь у кристалла. Мой корабль отвезёт тебя к Иксу. Поднимайся на платформу!»':order.finished?'«Снова к Иксу? Мой корабль доставит тебя в мастерскую».':
        '«Я останусь у кристалла. Мой корабль отвезёт тебя к Иксу. Поднимайся на платформу!»');
      playLine(transmit?'marya-transmit':order.finished?'marya-return':'marya-depart');
      if(order.returnTrip==='welcomed')button('Напомни про камень эффекта',()=>home(2));
      button('Сесть на корабль',()=>{dialog.close();depart()});
      button('Остаться на поляне',()=>dialog.close());
    }
  }
  const homeLines=[
    ['hello','И снова привет! Рада, что у тебя всё получилось! Как теперь плеер звучит?'],
    ['board','А знаешь, куда ведут вон те врата? На Поле платы. Забавное название, да? Там у тебя под ногами будет настоящая компьютерная плата!'],
    ['stone','На плате живёт Антивирус. Она защищает плату от зловредов. Так мы называем вредные программы. У неё остались камни эффектов. Попроси у неё именно камень эффекта. В дороге пригодится!'],
    ['gate','Я уже починила врата. Счастливого пути!'],
  ];
  function home(index=order.homePage??0){
    const [clip,text]=homeLines[index];
    page('Марья · у метеорита',text);
    const last=index===homeLines.length-1;
    if(last){order.returnTrip='welcomed';delete order.homePage;changed()}
    else if(order.returnTrip==='landed')order.homePage=index;
    let advanced=false;
    function next(){
      if(advanced || !dialog.open)return;
      advanced=true;
      if(last)dialog.close();else home(index+1);
    }
    playLine('marya-home-'+clip,{ended:next});
    button(last?'В путь':'Дальше',next);
  }
  function bench(){
    if(order.finished){
      page('Мастер Икс',order.playerRepaired?
        '«Ты восстановил программу плеера. Видишь, на динамиках снова переливаются огни».':
        '«На площадке заперт оранжевый баг. Раньше он был музыкальным плеером. Возьми Резонанс в боевом режиме и накрой бага полем, чтобы восстановить программу».');
      return;
    }
    if(!order.received){
      page('Мастер Икс','«Стенд свободен. Марья собиралась прислать образец с Метеоритной поляны».');
      return;
    }
    if(order.work){
      page('Мастер Икс',order.work==='ready'?'«Куб на столе. В режиме сборки наведи жезл сбора на куб и нажми ЛКМ».':'«Пара секунд. Настраиваю матрицу».');
      return;
    }
    page('Мастер Икс · резонатор','«Марья предупредила. Дай мне ядро и осколок. Я встрою кристалл в Скрипт и настрою его на девять адресов».');
    button('Передать образцы мастеру',()=>{
      if(!beginAssembly(order,bag))return;
      dialog.close();changed();
    });
  }
  return {marya,bench,home};
}

const houseVisitKey='kub.master-x.house-visit.v1';
let houseVisited=false;

export function resetHouseVisit(){
  houseVisited=false;
  try{localStorage.removeItem(houseVisitKey)}catch{}
}

export function createMasterStation({island,box,stage,order,player,camera,flyBack,open,dialog,pause,onHouseVisit,bag,onCollect,changed,notify}){
  try{houseVisited=localStorage.getItem(houseVisitKey)==='1' || houseVisited}catch{}
  const bench=buildMasterBench(island,box,stage.center,order.playerRepaired);
  const talk=createMasterConversation(camera);
  const prompt=document.querySelector('#field-action');
  const near=()=>player.position.y>=bench.position.y-.02 && player.position.distanceTo(bench.position)<3;
  if(order.playerPuzzle && !order.playerRepaired)bench.captive.disable();
  const pad=new Vector3(stage.center,0,4.1),anchor=new Vector3();
  const bubble=document.createElement('div');bubble.className='marya-call';
  bubble.hidden=true;bubble.setAttribute('role','status');bubble.setAttribute('aria-label','Мастер Икс');
  bubble.textContent='Спасибо! Удачного пути!';
  let dock=null,farewellTime=0;
  const onPlatform=()=>dock?.ready() && player.position.distanceTo(pad)<=1;
  function farewell(active,dt){
    bubble.hidden=true;
    if(order.returnTrip!=='waiting')return;
    if(active){
      farewellTime+=dt;bench.farewell(farewellTime,dt);
      if(farewellTime>=1.65 && !dock){
        dock=callMaryaShuttle(island,pad);
        document.body.append(bubble);
      }
      if(dock && farewellTime<7.65){
        camera.updateMatrixWorld();
        anchor.copy(bench.position);anchor.y+=2.05;anchor.project(camera);
        bubble.hidden=Math.abs(anchor.x)>1 || Math.abs(anchor.y)>1 || Math.abs(anchor.z)>1;
        bubble.style.setProperty('--anchor-x',(1+anchor.x)*50+'vw');
        bubble.style.top=(1-anchor.y)*50+'vh';
        bubble.classList.toggle('below',(1-anchor.y)*innerHeight/2<bubble.offsetHeight+12);
      }
    }
    dock?.tick(dt,active);
  }
  let loot;
  function spawnLoot(animate){
    order.playerLoot??=[];
    const moving=animate && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    loot=spawnPlayerLoot(island,bench.captive.home,order.playerLoot,moving);
  }
  if(order.playerRepaired && order.playerLoot)spawnLoot(false);
  function puzzle(){
    openPlayerPuzzle(dialog,order.playerPuzzle,pause,()=>{
      if(order.playerRepaired)return;
      order.playerRepaired=true;bench.captive.repair();spawnLoot(true);
      changed();notify('Плеер: «Спасибо! Ты восстановил мой код!»',4000);
    });
  }
  const nearBug=()=>order.playerPuzzle && !order.playerRepaired && player.position.distanceTo(bench.captive.home)<4;
  function interact(){
    if(onPlatform()){const boarding=dock;dock=null;flyBack(boarding);return true}
    if(nearBug()){puzzle();return true}if(!near())return false;open();return true}
  prompt.onclick=interact;
  return {interact,collect(ray,tool,solids){
    if(loot?.collect(ray,player.position,tool,solids,bag.canStore,onCollect,notify)){
      if(order.playerRepaired && loot.empty() && !order.returnTrip)order.returnTrip='waiting';
      changed();return true;
    }
    if(order.work!=='ready' || !bench.aimedAtCube(ray,player.position,solids))return false;
    if(tool!=='wand'){notify('Экипируй жезл сбора и нажми ЛКМ по кубу.');return true}
    if(!takeResonance(order,bag)){notify('Освободи ячейку в инвентаре. Куб останется на столе.');return true}
    onCollect(bench.cube.clone());bench.cube.visible=false;changed();
    notify('Скрипт «Резонанс» получен. Накрой полем оранжевого бага на площадке у дома.');
    return true;
  },scriptHit(contains,hold,damage,resonant){
    const hits=bench.hit(contains,hold);
    if(resonant && order.finished && !order.playerPuzzle && !order.playerRepaired && contains(bench.captive.home)){
      order.playerPuzzle={page:0,matched:[]};
      bench.captive.disable();changed();puzzle();
    }
    return hits;
  },tick(active,dt,elapsed=dt){
    if(active){
      if(order.work==='machining'){
        order.workTime=Math.min(ASSEMBLY_SECONDS,order.workTime+elapsed);
        if(order.workTime>=ASSEMBLY_SECONDS){
          order.work='ready';changed();
          notify('Наведи жезл сбора на куб на столе и нажми ЛКМ.');
        }
      }
      bench.tick(dt,player.position,order);loot?.tick(dt);
      if(!houseVisited){
        const {position,scale}=bench.floor;
        const dx=Math.max(0,Math.abs(player.position.x-position.x)-scale.x/2);
        const dz=Math.max(0,Math.abs(player.position.z-position.z)-scale.z/2);
        if(dx*dx+dz*dz<9){
          houseVisited=true;
          try{localStorage.setItem(houseVisitKey,'1')}catch{}
          onHouseVisit('Лес, дом на ножках... классика!');
        }
      }
    }
    talk.update(order,active,bench.position,player.position);
    farewell(active,dt);
    bench.mark.visible=!order.finished;prompt.hidden=!active || !(onPlatform() || nearBug() || near());
    if(!prompt.hidden)prompt.textContent=onPlatform()?'E · На Метеоритную поляну':nearBug()?'E · Восстановить код плеера':'E · Мастер Икс';
  },dispose(){talk.dispose();dock?.dispose();bubble.remove();prompt.hidden=true;prompt.onclick=null}};
}
