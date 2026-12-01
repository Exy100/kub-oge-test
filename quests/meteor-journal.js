import * as THREE from '../vendor/three.module.js';

const pages=[
  {title:'Три дня назад',art:'fall',alt:'На таёжной поляне над следом удара возвышается фиолетовый метеорит.',
    note:'«Я проснулась оттого, что в палатке стало светло. На секунду я увидела каждую сосну. Потом свет погас. И только тогда пришёл грохот».',
    finding:'К утру из одной поляны всё ещё поднимался пар. Первый осколок остался у меня в рукавице. Ни в одном справочнике земных минералов я не нашла такой породы. Как долго этот кристалл рос в космосе?'},
  {title:'Первая проба',art:'sample',alt:'Исследовательница держит пробу рядом с микроскопом.',
    note:'«Я решила, что прибор показывает свою сетку. Тогда я повернула осколок. Ряды повернулись вместе с ним».',
    finding:'Кристаллическая решётка — повторяющийся порядок атомов. На всём исследованном участке ряды оказались удивительно ровными.'},
  {title:'Куда уходит тепло?',art:'substrate',alt:'Разрез лабораторного образца. Под слоями микросхемы видна тонкая подложка.',
    note:'«Подложка — пластина, на которой формируют элементы микросхемы. Если она хорошо проводит тепло, ему легче уйти от горячего участка».',
    finding:'По расчётам экспедиции, с этой породой удастся разместить вдвое больше элементов на той же площади. Это прогноз для найденного образца.'},
  {title:'Пустое гнездо',art:'case',alt:'Футляр для пробы пуст. У дороги видны задние фонари грузовика.',
    note:'«Кейс был заперт. Пломба цела. А в гнезде от образца осталась одна фиолетовая крупинка».',
    finding:'Под крышкой застряла копия заявки. Заказчику нужна плотная подложка: в том же корпусе поместится ещё одна, тайная часть схемы. Изменённые чипы собираются выдать за обычные. Если партия попадёт в поставку, придётся искать каждый такой чип и менять его. Даже чистая программа запустится на той же детали.'},
];

export function createMeteorJournal({stage,site,box,player,pause,changed,notify}){
  const state=stage.meteorJournal??={page:0,inspected:false,read:false,traced:false,zoom:2,turned:false};
  const dialog=document.querySelector('#meteor-journal');
  const prompt=document.querySelector('#field-action');
  const body=dialog.querySelector('.mj-entry'), picture=dialog.querySelector('.mj-art');
  const title=dialog.querySelector('.mj-page-title'), counter=dialog.querySelector('.mj-count');
  const prev=dialog.querySelector('.mj-prev'), next=dialog.querySelector('.mj-next');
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
  const x=stage.center+site.x,z=site.z;
  const chip={x:x-.64,z:z+1.85}, desk={x:x+4.9,z:z+3.7}, end={x:stage.center+14,z:-7.4};

  // A freshly exposed face at chest height, a field bench and a case with an empty insert.
  const facet=box(chip.x,1.35,chip.z,.49,.67,.16,0xce9ae2);
  facet.rotation.z=-.24;facet.rotation.x=-.13;
  box(desk.x,.94,desk.z,1.65,.14,.85,0x846242,true);
  for(const dx of [-.65,.65])for(const dz of [-.29,.29])box(desk.x+dx,.44,desk.z+dz,.11,.88,.11,0x665744);
  box(desk.x-.48,1.075,desk.z,.46,.12,.32,0x514436);
  box(desk.x-.48,1.14,desk.z,.42,.035,.3,0xd4bb86);
  box(desk.x-.48,1.17,desk.z,.46,.025,.32,0x40534c);
  box(desk.x-.38,1.19,desk.z,.038,.018,.33,0xa78450);
  box(desk.x+.37,1.075,desk.z,.65,.12,.41,0x46535b);
  box(desk.x+.37,1.14,desk.z,.52,.035,.30,0x252e37);
  box(desk.x+.37,1.31,desk.z-.19,.66,.40,.06,0x53616a).rotation.x=-.13;
  const dx=end.x-desk.x,dz=end.z-desk.z,len=Math.hypot(dx,dz);
  const tracks=new THREE.InstancedMesh(facet.geometry,new THREE.MeshStandardMaterial({color:0x756447,roughness:1}),36);
  const stamp=new THREE.Object3D();
  stamp.scale.set(.16,.025,.37);
  for(let i=0;i<18;i++)for(const side of [-1,1]){
    const t=(i+.5)/18;
    stamp.position.set(desk.x+dx*t+side*.39*dz/len,.015,desk.z+dz*t-side*.39*dx/len);
    stamp.rotation.y=Math.atan2(dx,dz)+side*.18;
    stamp.updateMatrix();
    tracks.setMatrixAt(i*2+(side+1)/2,stamp.matrix);
  }
  facet.parent.add(tracks);
  const tag=box(end.x,.085,end.z,.49,.1,.33,0xe5c68e);
  tag.rotation.y=.36;
  box(end.x+.07,.14,end.z,.08,.025,.20,0x745555).rotation.y=.36;

  function brief(){
    if(state.traced)return 'Первая проба отправлена на Северный разъезд.';
    if(state.read)return 'Найди, куда увезли первую пробу.';
    if(state.page===3)return 'Осмотри крышку футляра в полевом дневнике.';
    if(state.inspected || state.page>0)return 'Прочитай полевой дневник на ноутбуке у метеорита.';
    return 'Осмотри свежий скол на метеорите.';
  }
  function near(point,radius){
    return player.position.y<2.5 && Math.hypot(player.position.x-point.x,player.position.z-point.z)<radius;
  }
  function target(){
    if(state.read && near(end,2.25)) return 'trail';
    if(near(chip,2.5))return 'chip';
    if(near(desk,2))return 'desk';
    return null;
  }
  function render(){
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
      const finding=body.querySelector('.mj-finding');
      experiment.innerHTML='<button type="button" aria-controls="mj-order">Осмотреть крышку футляра</button><div id="mj-order" class="mj-order"><small>Копия заводской заявки</small><p>«Опытная партия контроллеров. Изменения в схеме заказчику не сообщать».</p></div>';
      const inspect=experiment.querySelector('button'), order=experiment.querySelector('.mj-order');
      function showOrder(){
        finding.textContent=state.read?p.finding:'Из-под подкладки торчит уголок бумаги.';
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
    if(which==='chip'){
      if(!state.inspected){state.inspected=true;changed()}
      notify('На светлой грани видны следы зубила. Здесь откололи пробу. Записи экспедиции — на ноутбуке у полевого стола.',7500);
    }else if(which==='trail'){
      if(!state.traced){state.traced=true;changed()}
      notify('На бирке указан пункт назначения — Северный разъезд.',7500);
    }else{
      pause();render();dialog.showModal();dialog.querySelector('.mj-close').focus();
    }
    prompt.hidden=true;return true;
  }
  prev.onclick=()=>turn(-1);next.onclick=()=>turn(1);
  dialog.querySelector('.mj-close').onclick=()=>dialog.close();
  dialog.onclose=stopSound;
  dialog.onkeydown=e=>{
    if(e.target.matches('input'))return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();turn(e.key==='ArrowLeft'?-1:1);
      if(document.activeElement===prev && prev.disabled)next.focus();
    }
  };
  prompt.onclick=interact;
  return {brief,interact,tip(){
    if(state.traced)return 'Пункт назначения записан. Дневник можно перечитать на ноутбуке.';
    if(state.read)return 'У полевого стола начинаются две колеи. Проследи, где они заканчиваются.';
    if(state.inspected || state.page>0)return 'Ноутбук стоит на полевом столе рядом с метеоритом.';
    return 'Светлая грань на стороне входа отмечает место, где экспедиция взяла пробу.';
  },tick(active){
    const which=active&&target();
    prompt.hidden=!which;
    if(which){
      const label=which==='trail'?'E · Прочитать бирку':which==='chip'?'E · Осмотреть скол':'E · Открыть ноутбук';
      if(prompt.textContent!==label)prompt.textContent=label;
    }
  },dispose(){
    prompt.hidden=true;prompt.onclick=null;
    stopSound();dialog.close();dialog.onkeydown=dialog.onclose=null;
    prev.onclick=next.onclick=dialog.querySelector('.mj-close').onclick=null;
    body.replaceChildren();
  }};
}
