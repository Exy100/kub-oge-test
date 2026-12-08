import {acceptSamples,beginAssembly,takeResonance} from './script-commission.js?v=3';
import {buildMasterBench} from '../world/master-x.js?v=7';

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
        'Марья включает передатчик. «Икс, к тебе мой напарник с образцом. Подготовь стенд». Из динамика отвечает мужчина: «Принял. Встречу у матрицы».':order.finished?'«Узнаю почерк Икса. Канал в мастерскую ещё открыт».':
        '«Мастер Икс получил сообщение и ждёт тебя. Отправляемся?»');
      playLine(transmit?'marya-transmit':order.finished?'marya-return':'marya-depart');
      button('Отправиться в мастерскую',()=>{dialog.close();depart()});
      button('Остаться на поляне',()=>dialog.close());
    }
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
      dialog.close();changed();notify('Мастер Икс принял образцы и настраивает станок.');
    });
  }
  return {marya,bench};
}

const houseVisitKey='kub.master-x.house-visit.v1';
let houseVisited=false;

export function resetHouseVisit(){
  houseVisited=false;
  try{localStorage.removeItem(houseVisitKey)}catch{}
}

export function createMasterStation({island,box,stage,order,player,open,onHouseVisit,bag,onCollect,changed,notify}){
  try{houseVisited=localStorage.getItem(houseVisitKey)==='1' || houseVisited}catch{}
  const bench=buildMasterBench(island,box,stage.center,order.playerRepaired);
  const prompt=document.querySelector('#field-action');
  const near=()=>player.position.y>=bench.position.y-.02 && player.position.distanceTo(bench.position)<3;
  function interact(){if(!near())return false;open();return true}
  prompt.onclick=interact;
  return {interact,collect(ray,tool,solids){
    if(order.work!=='ready' || !bench.aimedAtCube(ray,player.position,solids))return false;
    if(tool!=='wand'){notify('Экипируй жезл сбора и нажми ЛКМ по кубу.');return true}
    if(!takeResonance(order,bag)){notify('Освободи ячейку в инвентаре. Куб останется на столе.');return true}
    onCollect(bench.cube.clone());bench.cube.visible=false;changed();
    notify('Скрипт «Резонанс» получен. Накрой полем оранжевого бага на площадке у дома.');
    return true;
  },scriptHit(contains,hold,damage,resonant){
    const hits=bench.hit(contains,hold);
    if(resonant && order.finished && !order.playerRepaired && contains(bench.captive.home)){
      order.playerRepaired=true;
      bench.captive.repair();changed();
      notify('Программа восстановлена · Музыкальный плеер');
    }
    return hits;
  },tick(active,dt){
    if(active){
      if(order.work==='machining'){
        order.workTime=Math.min(4,order.workTime+dt);
        if(order.workTime>=4){
          order.work='ready';changed();
          notify('Наведи жезл сбора на куб на столе и нажми ЛКМ.');
        }
      }
      bench.tick(dt,player.position,order);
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
    bench.mark.visible=!order.finished;prompt.hidden=!active || !near();
    if(!prompt.hidden)prompt.textContent='E · Мастер Икс';
  },dispose(){prompt.hidden=true;prompt.onclick=null}};
}
