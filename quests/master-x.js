import {acceptSamples,tuneScript} from './script-commission.js';
import {buildMasterBench} from '../world/master-x.js';

export function createScriptCommissionUI({order,bag,dialog,pause,changed,depart,notify}){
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
      samples.innerHTML='<span>⬡ Скрипт Марьи</span><span class="commission-shard">◈ Осколок метеорита</span>';body.append(samples);
      button('Принять оба предмета',()=>{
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
      button('Отправиться в мастерскую',()=>{dialog.close();depart()});
      button('Остаться на поляне',()=>dialog.close());
    }
  }
  function bench(){
    if(!order.received || order.finished){
      page('Мастер Икс',order.finished?'«Резонанс держит шесть ячеек семь секунд. Испытай бросок здесь или возвращайся через арку справа».':
        '«Стенд свободен. Марья собиралась прислать образец с Метеоритной поляны».');
      return;
    }
    if(!order.mounted){
      page('Мастер Икс · резонатор','«Марья предупредила. Вставь осколок в гнездо ядра. Он продлит захват, но сначала ограничим область записи: рядом работает защитный контур».');
      button('Установить осколок в Скрипт',()=>{order.mounted=true;changed();bench()});return;
    }
    page('Стенд · границы записи','Начало поля — адрес 01. В каждой строке четыре адреса. Выдели прямоугольник шириной три ячейки и высотой две строки. Остальную память занимает защита мастерской.');
    const selected=new Set(),grid=document.createElement('div');grid.className='commission-matrix';body.append(grid);
    for(let i=0;i<12;i++){
      const cell=document.createElement('button');cell.type='button';
      cell.textContent=String(i).padStart(2,'0');
      cell.setAttribute('aria-label','Адрес '+cell.textContent);cell.setAttribute('aria-pressed','false');
      cell.onclick=()=>{if(selected.has(i))selected.delete(i);else selected.add(i);cell.setAttribute('aria-pressed',String(selected.has(i)))};
      grid.append(cell);
    }
    const status=document.createElement('p');status.setAttribute('role','status');body.append(status);
    button('Проверить и собрать',()=>{
      if(!tuneScript(order,selected,bag)){status.textContent='Проверка остановлена. Сверь границы участка 3 × 2 и отключи лишние адреса.';return}
      changed();page('Скрипт «Резонанс» готов','По матрице проходит импульс. Шесть ячеек отвечают, защитный контур остаётся свободным. «Семь секунд вместо пяти, — кивает Икс. — Проверь Скрипт на мишенях слева. Выбери его в боевом снаряжении и брось ядро в центр площадки».');
      button('Завершить сборку',()=>{dialog.close();notify('Скрипт «Резонанс» готов к бою.')});
    });
  }
  return {marya,bench};
}

export function createMasterStation({island,box,stage,order,player,open}){
  const bench=buildMasterBench(island,box,stage.center);
  const prompt=document.querySelector('#field-action');
  const near=()=>player.position.distanceTo(bench.position)<3;
  function interact(){if(!near())return false;open();return true}
  prompt.onclick=interact;
  return {interact,scriptHit:bench.hit,tick(active,dt){
    if(active)bench.tick(dt);
    bench.mark.visible=!order.finished;prompt.hidden=!active || !near();
    if(!prompt.hidden)prompt.textContent='E · Мастер Икс';
  },dispose(){prompt.hidden=true;prompt.onclick=null}};
}
