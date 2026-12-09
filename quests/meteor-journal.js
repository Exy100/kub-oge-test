import {createJournalLock} from './journal-lock.js';
import { TK501_NAME } from '../catalog/tk-501.js';
import { MEMORY_PULSE } from '../catalog/memory-pulse.js?v=2';
const pages=[
  {title:'Три дня назад',art:'fall',alt:'На таёжной поляне над следом удара возвышается фиолетовый метеорит.',
    note:'«Я проснулась оттого, что в палатке стало светло. На секунду я увидела каждую сосну. Потом свет погас. И только тогда пришёл грохот».',
    finding:'Три дня шла по следу. За просекой наконец увидела фиолетовую верхушку над елями. Утром я трижды ударила зубилом по светлой грани. На третий удар в рукавицу лёг небольшой острый осколок. Для полевой пробы хватит. — Марья'},
  {title:'Проба у палатки',art:'sample',alt:'Марья рассматривает пробу метеорита рядом с микроскопом.',
    note:'«Ещё до падения зонд поймал крупинку из пылевого следа этого метеорита. Я запомнила строчку из отчёта. Даже край крупинки нагрелся почти сразу. Наконец могу проверить сама».',
    finding:'На снимке видны ровные ряды атомов. Повернула образец и сняла ещё раз. Ряды тоже повернулись. Значит, это решётка кристалла. На полях обвела одну и ту же цепочку точек на обоих снимках.'},
  {title:'Две пластины',art:'substrate',alt:'Разрез опытной пластины. Под слоями микросхемы видна тонкая подложка.',
    note:'«Отшлифовала плоский край осколка. Отправила ему и кусочку кремния одинаковый импульс тепла. На кремнии осталось горячее пятнышко. На осколке к этому времени прогрелись уже и края».',
    finding:`Подложка служит основанием для деталей чипа. Если она хорошо отводит тепло, детали можно разместить плотнее. Теперь понимаю, зачем меня предупредили на базе. Копия отчёта зонда попала к тем, кто занимается кибератаками и выпускает поддельные чипы. Они тоже ищут место падения.`},
  {title:'Ухожу за подмогой',art:'case',alt:'Открытый футляр для пробы. За деревьями видны задние фонари машины экспедиции.',
    note:`«Осколок переложила из футляра в нагрудный карман. Пять ${TK501_NAME} прочёсывают тайгу. Одной мне поляну не удержать. Рация в низине не добивает до базы. На просеке ждёт наша машина. Доберусь до станции, вызову подмогу».`,
    finding:'Теперь понятно, зачем им кристалл. На такой подложке в чипе хватит места для скрытой схемы. Устройство будет работать как обычно, а тот, кто спрятал схему, сможет тайно отдавать ему команды издалека. Деталь для одной станции ещё можно отозвать. Если чипы разойдутся по магазинам и мастерским, как мы потом найдём всех покупателей? — Марья'},
];

export function createMeteorJournal({stage,fracture,journal,player,pause,changed,notify,narrate,order,pilot,talk,home}){
  const state=stage.meteorJournal??={page:0,inspected:false,read:false,zoom:2,turned:false};
  const dialog=document.querySelector('#meteor-journal');
  const prompt=document.querySelector('#field-action');
  const body=dialog.querySelector('.mj-entry'), picture=dialog.querySelector('.mj-art');
  const title=dialog.querySelector('.mj-page-title'), counter=dialog.querySelector('.mj-count');
  const prev=dialog.querySelector('.mj-prev'), next=dialog.querySelector('.mj-next');
  const lock=createJournalLock(dialog,state,openPages);
  function openPages(){
    lock.showPages();render();dialog.querySelector('.mj-close').focus();changed();
  }
  let clip;
  function stopSound(){
    clip?.pause();
    clip=null;
  }
  function playSound(file){
    stopSound();
    if(!file)return;
    clip=new Audio('assets/meteor/journal/'+file+'.wav');
    clip.volume=.5;
    clip.play().catch(()=>{});
  }
  let greetedNearby=false;
  function brief(){
    if(stage.defense?.phase==='won' && order.returnTrip==='landed')return 'Марья ждёт у метеорита. Подойди к ней на одну клетку.';
    if(stage.defense?.phase==='won' && order.returnTrip==='welcomed')return 'Марья починила врата у дуба. Пройди через них в локацию «Компьютер в опасности».';
    if(stage.defense?.phase==='won')return order.finished?'Метеорит под защитой. Марья остаётся на поляне.':order.received?'Корабль Марьи доставит тебя к Мастеру Икс. Поговори с ней о вылете.':'Поговори с Марьей у метеорита и забери образцы.';
    if(stage.defense?.phase==='fight')return `Помоги Марье отключить пять роботов ${TK501_NAME}.`;
    if(stage.defense?.phase==='arrival')return 'Прикрой высадку инженера у метеорита.';
    if(state.read)return 'Закрой дневник и вернись на поляну.';
    if(state.page===3)return 'Осмотри крышку футляра в полевом дневнике.';
    if(state.inspected || state.page>0)return 'Прочитай полевой дневник у входа в палатку слева на поляне.';
    return 'Осмотри свежий скол. Кто уже побывал у метеорита?';
  }
  function near(point,radius){
    return player.position.y<2.5 && Math.hypot(player.position.x-point.x,player.position.z-point.z)<radius;
  }
  function target(){
    if(stage.defense?.phase==='won' && pilot() && near(pilot(),2.6))return 'marya';
    if(near(fracture.position,2.5))return 'chip';
    if(near(journal.position,1.65))return 'journal';
    return null;
  }
  function render(){
    state.opened=true;
    const p=pages[state.page];
    dialog.scrollTop=0;
    playSound(p.art==='fall'?'rumble':null);
    title.textContent=p.title;
    picture.src='assets/meteor/journal/'+p.art+'.webp';picture.alt=p.alt;
    counter.textContent=(state.page+1)+' / '+pages.length;
    dialog.dataset.page=p.art;
    body.innerHTML='<blockquote></blockquote><p class="mj-finding"></p><div class="mj-experiment"></div>';
    body.querySelector('blockquote').textContent=p.note;
    body.querySelector('.mj-finding').textContent=p.finding;
    const experiment=body.querySelector('.mj-experiment');
    if(state.page===1){
      experiment.innerHTML='<label for="mj-zoom">Увеличение образца <output></output></label><input id="mj-zoom" type="range" min="1" max="5" step="1"><button type="button">Повернуть пробу ↻</button>';
      const range=experiment.querySelector('input'), output=experiment.querySelector('output');
      range.value=state.zoom;
      function lens(){
        dialog.style.setProperty('--atom-step',(8+5*state.zoom)+'px');
        dialog.style.setProperty('--atom-radius',(1.1+.45*state.zoom)+'px');
        dialog.style.setProperty('--sample-turn',state.turned?'27deg':'0deg');
        output.textContent=state.zoom+'×';range.setAttribute('aria-valuetext',output.textContent);
      }
      range.oninput=()=>{state.zoom=Number(range.value);lens()};
      experiment.querySelector('button').onclick=()=>{state.turned=!state.turned;lens()};
      lens();
    }
    if(state.page===2){
      experiment.innerHTML='<div class="mj-plates"><div><i></i>Кремний</div><div><i></i>Кристалл</div></div><button type="button">Подать тепло</button><p role="status">Одинаковый импульс в центре двух пластин.</p>';
      const button=experiment.querySelector('button'), plates=experiment.querySelector('.mj-plates');
      button.onclick=()=>{
        plates.classList.remove('heated');void plates.offsetWidth;plates.classList.add('heated');
        experiment.querySelector('[role=status]').textContent='На кристалле тепло распределяется по большей площади.';
        button.textContent='Повторить опыт';
      };
    }
    if(state.page===3){
      state.finishedReading=true;
      const finding=body.querySelector('.mj-finding');
      experiment.innerHTML='<button type="button" aria-controls="mj-order">Осмотреть крышку футляра</button><div id="mj-order" class="mj-order"><small>Выписка из предупреждения базы</small><p>«В перехваченном заказе две партии контроллеров. Первая предназначена для ремонтной бригады одной станции. Вторая пойдёт через оптовый склад в обычную продажу».</p></div>';
      const inspect=experiment.querySelector('button'), order=experiment.querySelector('.mj-order');
      function showOrder(){
        finding.hidden=!state.read;
        order.hidden=!state.read;
        inspect.hidden=state.read;
      }
      inspect.onclick=()=>{
        state.read=true;playSound('latch');showOrder();changed();next.focus();
      };
      showOrder();
    }
    prev.disabled=state.page===0;
    next.textContent=state.page===3?'Закрыть дневник':'Дальше →';
  }
  function turn(by){
    if(state.page===3 && by===1){dialog.close();return}
    state.page=Math.max(0,Math.min(3,state.page+by));render();changed();
  }
  function interact(){
    if(dialog.open)return false;
    const which=target();if(!which)return false;
    if(which==='marya'){if(order.returnTrip==='landed'){if(near(pilot(),1.05)){greetedNearby=true;home()}else notify('Подойди к Марье на одну клетку.')}else talk();return true}
    if(which==='chip'){
      if(!state.inspected){state.inspected=true;changed()}
      const knowsMarya=state.opened || state.page>0 || state.read || state.finishedReading;
      const line=knowsMarya?'Вот откуда Марья взяла образец. На краю остались следы её зубила.'
        :'Видишь три зарубки? Кто-то поставил сюда зубило и отколол образец.';
      fracture.inspect();
      narrate(line);notify('Навигатор: '+line,6200);
    }else{
      pause();
      dialog.showModal();
      if(state.lockUnlocked || state.opened || state.page>0 || state.read || state.finishedReading)openPages();
      else lock.show();
    }
    prompt.hidden=true;return true;
  }
  prev.onclick=()=>turn(-1);next.onclick=()=>turn(1);
  dialog.querySelector('.mj-close').onclick=()=>dialog.close();
  dialog.onclose=()=>{lock.close();stopSound()};
  dialog.onkeydown=e=>{
    if(dialog.hasAttribute('data-locked') || e.target.matches('input'))return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();turn(e.key==='ArrowLeft'?-1:1);
      if(document.activeElement===prev && prev.disabled)next.focus();
    }
  };
  prompt.onclick=interact;
  return {brief,interact,tip(){
    if(order.returnTrip==='welcomed')return 'У большого дуба светится медный контакт на вратах.';
    if(order.returnTrip==='landed')return 'Подойди к Марье у метеорита.';
    if(stage.defense?.plasticDrops?.some(drop=>!drop.collected))return 'Чтобы собрать пластик, экипируй жезл сбора в режиме сборки, наведи прицел на блок и нажми ЛКМ.';
    if(stage.defense?.phase==='won')return order.finished?'У большого дуба стоят каменные врата с медным контактом.':'Подойди к Марье и нажми E. Из мастерской можно вернуться за пластиком.';
    if(state.read){
      const {weaponType,name,description,hold}=MEMORY_PULSE;
      return `Тип оружия Марьи — ${weaponType.name}. ${weaponType.description} Эффект «${name}». ${description} ${TK501_NAME} скованы ${hold} секунд. L — бой, ЛКМ или 1 — удар.`;
    }
    if(state.inspected || state.page>0)return 'Дневник лежит на ящике под боковым навесом палатки у дуба.';
    return 'Со стороны ворот видна светлая выемка. Подойди и рассмотри её края.';
  },inspectionView:fracture.view,tick(active,dt,reduced,moving){
    if(active && stage.defense?.phase==='won' && order.returnTrip==='landed' && pilot()){
      if(near(pilot(),1.05) && !greetedNearby){greetedNearby=true;home();prompt.hidden=true;return}
      if(!near(pilot(),1.3))greetedNearby=false;
    }
    fracture.update(active,dt,reduced,state.inspected,moving);
    journal.updateCue(active && !state.finishedReading && !state.read && !dialog.open,dt,reduced);
    const which=active && !fracture.inspecting && target();
    prompt.hidden=!which;
    if(which){
      const label=which==='marya'?'E · Поговорить с Марьей':which==='chip'?'E · Осмотреть скол':'E · Прочитать дневник';
      if(prompt.textContent!==label)prompt.textContent=label;
    }
  },dispose(){
    prompt.hidden=true;prompt.onclick=null;
    lock.dispose();stopSound();dialog.close();dialog.onkeydown=dialog.onclose=null;
    prev.onclick=next.onclick=dialog.querySelector('.mj-close').onclick=null;
    body.replaceChildren();
  }};
}
