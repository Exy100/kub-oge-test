// A dot is an available storage location. Both digits occupy a full location.
export function registerRows(rows, occupied, bits='01011010') {
  return Array.from({length:rows},(_,row)=>{
    const cells=Array.from({length:8},(_,col)=>{
      const n=row*8+col;
      return n<occupied ? '<b>'+bits[n%bits.length]+'</b>' : '<i>·</i>';
    }).join('');
    return '<div class="memory-row"><small>Б'+(row+1)+'</small>'+cells+'</div>';
  }).join('');
}

export function allocationPanel(host, task, finish) {
  let bytes=2;
  host.innerHTML=`<div class="memory-tools"><button data-action="less" aria-label="Убрать байт">−</button>
    <strong></strong><button data-action="more" aria-label="Добавить байт">+</button></div>
    <div class="memory-register" aria-hidden="true"></div><div class="memory-overflow" aria-hidden="true"></div><p class="memory-meter" aria-live="polite"></p>
    <button class="diagnostic-socket">Записать показания</button><p class="diagnostic-feedback" role="status"></p>`;
  const feedback=host.querySelector('[role=status]');
  function draw(){
    host.querySelector('strong').textContent='Выделено байтов · '+bytes;
    host.querySelector('.memory-register').innerHTML=registerRows(bytes,task.bits);
    const remaining=task.bits-bytes*8;
    const overflow=host.querySelector('.memory-overflow');
    overflow.hidden=remaining<=0;
    overflow.innerHTML=remaining>0 ? 'Ожидают записи '+Array.from({length:remaining},(_,i)=>'<b>'+'01011010'[i%8]+'</b>').join('') : '';
    host.querySelector('.memory-meter').textContent='Поместилось '+Math.min(task.bits,bytes*8)+' из '+task.bits+' бит. '+
      (remaining>0?'За пределами регистра · '+remaining+' бит.':'Свободных ячеек · '+(-remaining)+'.');
    host.querySelector('[data-action=less]').disabled=bytes===1;
    host.querySelector('[data-action=more]').disabled=bytes===4;
    feedback.textContent='';
  }
  host.querySelector('[data-action=less]').onclick=()=>{bytes--;draw()};
  host.querySelector('[data-action=more]').onclick=()=>{bytes++;draw()};
  host.querySelector('.diagnostic-socket').onclick=()=>{
    if(!finish(bytes))feedback.textContent=bytes*8<task.bits?'Запись не поместилась. Добавь байт.':'Запись поместилась. Попробуй освободить целый байт.';
  };
  draw();
}

export function powerPanel(host, finish) {
  const records=['Рабочий счётчик','Прошивка врат'];
  host.innerHTML=`<div class="memory-routes">${records.map((label,i)=>`<fieldset><legend>${label}</legend>
    <label><input type="radio" name="record-${i}" value="ram"> ОЗУ</label>
    <label><input type="radio" name="record-${i}" value="rom"> ПЗУ</label></fieldset>`).join('')}</div>
    <div class="power-banks" aria-live="polite"></div>
    <p>Назначь память обеим записям и проверь, что уцелеет при отключении питания.</p>
    <button class="diagnostic-socket">Перезапустить питание</button><div role="status" class="diagnostic-feedback"></div>`;
  const status=host.querySelector('[role=status]');
  const assignments=()=>[...host.querySelectorAll('fieldset')].map(field=>field.querySelector(':checked')?.value);
  function showBanks(rebooted){
    const route=assignments();
    host.querySelector('.power-banks').innerHTML=['ram','rom'].map((bank,i)=>{
      const stored=records.filter((_,j)=>route[j]===bank);
      const content=rebooted && bank==='ram'?'Очищено':stored.join(' · ') || 'Пусто';
      return `<div><strong>${i?'ПЗУ':'ОЗУ'}</strong><span>${content}</span></div>`;
    }).join('');
  }
  showBanks(false);
  host.onchange=()=>{status.replaceChildren();showBanks(false)};
  host.querySelector('button').onclick=()=>{
    const route=assignments();
    if(route.includes(undefined)){status.textContent='Выбери память для обеих записей.';return}
    showBanks(true);
    const result=records.map((name,i)=>name+(route[i]==='ram'?' · ОЗУ очищено':' · запись сохранилась в ПЗУ')).join('. ')+'.';
    if(!finish(route.join('/'),result))status.textContent=result+' Переназначь память и повтори перезапуск.';
  };
}
