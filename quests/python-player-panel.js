// Each page uses the same complete program; the active lines identify the part under repair.
const pages=[
  {title:'Ввод данных',cards:[
    ['names','s, t, A','Имена переменных, в которых программа хранит три введённых числа.','Ищи имена слева от знака присваивания.'],
    ['assign','=','Присваивает переменной слева значение выражения справа.','Здесь значение записывается в переменную.'],
    ['input','input()','Считывает одну строку с клавиатуры.','Внутренний вызов получает текст от пользователя.'],
    ['int','int(…)','Преобразует строку с записью целого числа в целое число.','Внешний вызов превращает введённый текст в число.'],
  ],bank:[2,0,3,1]},
  {title:'Условие и вывод',cards:[
    ['if','if','Проверяет условие и выполняет блок с отступом, если условие истинно.','Найди ключевое слово, с которого начинается проверка.'],
    ['gt','>','Проверяет, строго ли число слева больше числа справа.','В примере этот знак встречается в обеих проверках.'],
    ['or','or','Соединяет две проверки: достаточно, чтобы хотя бы одна была истинной.','Программа выведет YES, даже если истинна только одна проверка.'],
    ['colon',':','Завершает заголовок if или else. Следом идёт блок команд с отступом.','Ищи знак перед переходом на строку с отступом.'],
    ['print','print(…)','Выводит на экран переданное значение.','Здесь один и тот же вызов выводит YES или NO.'],
  ],bank:[4,2,0,3,1]},
];
const code=[
  '<b>s</b> = <code>int</code>(<code>input</code>())','<b>t</b> = <code>int</code>(<code>input</code>())',
  '<b>A</b> = <code>int</code>(<code>input</code>())','<em>if</em> (s &gt; 10) <em>or</em> (t &gt; A):',
  '    <code>print</code>(<strong>"YES"</strong>)','<em>else</em>:','    <code>print</code>(<strong>"NO"</strong>)',
];

export function openPlayerPuzzle(dialog,state,pause,complete){
  const body=dialog.querySelector('.field-body');
  dialog.querySelector('h2').textContent='Восстановление плеера';
  function draw(){
    const index=state.page,page=pages[index];
    let selected=null;
    body.innerHTML=`<section class="python-repair">
      <div class="py-source"><div class="py-file">player.py</div><pre aria-label="Исходный код Python">${code.map((line,i)=>'<span class="'+((i<3)===(index===0)?'active':'')+'">'+line+'</span>').join('\n')}</pre>
      <div class="py-run"><small>Пример запуска</small><dl><dt>Введено по строкам</dt><dd>8 · 12 · 9</dd>
      ${index===0?'<dt>В памяти</dt><dd>s = 8, t = 12, A = 9</dd>':'<dt>Проверки</dt><dd>8 &gt; 10 → False<br>12 &gt; 9 → True</dd><dt>Вывод</dt><dd>YES</dd>'}</dl></div></div>
      <div class="py-board"><div class="py-heading"><small>Python · ${index+1} / 2</small><h3>${page.title}</h3></div>
      <p>Перетащи фрагмент к его описанию или выбери фрагмент и нажми на гнездо.</p>
      <div class="py-rows"></div><div class="py-bank" aria-label="Фрагменты кода"></div>
      <p class="py-feedback" role="status"></p>
      <footer><button type="button" class="py-prev">Назад</button><button type="button" class="py-next"></button></footer></div></section>`;
    const root=body.firstElementChild,bank=root.querySelector('.py-bank');
    const message=root.querySelector('[role=status]'),next=root.querySelector('.py-next');
    const tokens=new Map(),slots=new Map();
    function refresh(){
      for(const [id,token] of tokens){
        const done=state.matched.includes(id);
        token.hidden=done;token.setAttribute('aria-pressed',String(id===selected));
        const slot=slots.get(id);
        slot.disabled=done;slot.textContent=done?'✓ '+token.textContent:'＋';
        slot.classList.toggle('filled',done);
      }
      next.disabled=!page.cards.every(([id])=>state.matched.includes(id));
    }
    function select(id){selected=id;message.textContent='';refresh()}
    function place(slot){
      if(slot.disabled)return;
      if(!selected){message.textContent='Сначала выбери фрагмент кода.';return}
      if(selected!==slot.dataset.slot){
        message.textContent='Попробуй ещё. '+page.cards.find(([id])=>id===slot.dataset.slot)[3];
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches)slot.animate([{transform:'translateX(-4px)'},{transform:'translateX(4px)'},{transform:'none'}],180);
        return;
      }
      state.matched.push(selected);selected=null;refresh();
      message.textContent=next.disabled?'Верно.':'Все соответствия на странице верны.';
      (bank.querySelector('button:not([hidden])')??next).focus({preventScroll:true});
    }
    for(const [id,,hint] of page.cards){
      const row=document.createElement('div'),slot=document.createElement('button'),desc=document.createElement('span');
      row.className='py-row';slot.type='button';slot.dataset.slot=id;slot.setAttribute('aria-label','Гнездо. '+hint);
      slot.onclick=()=>place(slot);
      slot.ondragover=e=>{if(selected && !slot.disabled){e.preventDefault();slot.classList.add('over')}};
      slot.ondragleave=()=>slot.classList.remove('over');
      slot.ondrop=e=>{e.preventDefault();slot.classList.remove('over');if(e.dataTransfer.getData('text/plain')===selected)place(slot)};
      desc.textContent=hint;row.append(slot,desc);root.querySelector('.py-rows').append(row);slots.set(id,slot);
    }
    for(const n of page.bank){
      const [id,label]=page.cards[n],token=document.createElement('button');
      token.type='button';token.className='py-token';token.dataset.token=id;
      token.textContent=label;token.draggable=true;token.onclick=()=>{if(!token.hidden)select(id)};
      token.ondragstart=e=>{select(id);e.dataTransfer.setData('text/plain',id);e.dataTransfer.effectAllowed='move'};
      token.ondragend=()=>slots.forEach(slot=>slot.classList.remove('over'));
      token.onpointerdown=e=>{
        if(e.pointerType==='mouse')return;
        select(id);token.setPointerCapture(e.pointerId);
        const startX=e.clientX,startY=e.clientY;
        token.onpointermove=m=>{token.style.transform='translate('+(m.clientX-startX)+'px,'+(m.clientY-startY)+'px)';token.style.pointerEvents='none'};
        function release(){token.style.transform='';token.style.pointerEvents='';token.onpointermove=null;token.onpointerup=null}
        token.onpointercancel=release;
        token.onpointerup=m=>{
          const slot=document.elementFromPoint(m.clientX,m.clientY)?.closest('[data-slot]');
          release();if(slot && root.contains(slot))place(slot);
        };
      };
      bank.append(token);tokens.set(id,token);
    }
    const prev=root.querySelector('.py-prev');prev.hidden=index===0;
    prev.onclick=()=>{state.page=0;draw()};
    next.textContent=index===0?'К условию →':'Запустить плеер';
    next.onclick=()=>{if(index===0){state.page=1;draw()}else{dialog.close();complete()}};
    refresh();
  }
  draw();pause();if(!dialog.open)dialog.showModal();
}
