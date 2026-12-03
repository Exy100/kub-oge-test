// The lock and the pages share a modal so reading never briefly unpauses the meadow.
export function createJournalLock(dialog,state,onUnlocked){
  const panel=dialog.querySelector('.jl-panel'),pages=dialog.querySelector('.mj-binding');
  const row=panel.querySelector('.jl-row'),status=panel.querySelector('.jl-status');
  const check=panel.querySelector('.jl-check'),close=panel.querySelector('.jl-close');
  const answer=(512).toString(2);
  const slots=Array.from(answer,(_,i)=>{
    const button=document.createElement('button');
    button.type='button';button.dataset.slot=i;row.append(button);return button;
  });
  const bits=Array.from({length:slots.length},(_,i)=>state.lockBits?.[i]??'');
  let selected=0,drag=null,successTimer;
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  function paint(){
    slots.forEach((slot,i)=>{
      slot.textContent=bits[i] || '·';
      slot.dataset.filled=String(bits[i]!=='');
      slot.setAttribute('aria-label','Разряд '+(slots.length-i-1)+', '+(bits[i] || 'пусто'));
      slot.setAttribute('aria-pressed',String(i===selected));
    });
  }
  function select(i){selected=i;paint();slots[i].focus({preventScroll:true})}
  function place(bit,i,from){
    if(i<0 || state.lockUnlocked)return;
    if(from!==undefined)bits[from]=bits[i];
    bits[i]=bit;state.lockBits=bits.slice();
    panel.dataset.result='';status.textContent='Замок закрыт';
    const next=bits.indexOf('',i+1),first=bits.indexOf('');
    select(next>=0?next:first>=0?first:Math.min(i+1,slots.length-1));
    if(!reduced())slots[i].animate([{transform:'translateY(-4px) scale(1.09)'},{transform:'translateY(0) scale(1)'}],{duration:210,easing:'ease-out'});
  }
  function cancelDrag(){
    if(!drag)return;
    drag.over?.classList.remove('jl-over');
    drag.ghost?.remove();
    if(drag.source.hasPointerCapture(drag.id))drag.source.releasePointerCapture(drag.id);
    drag=null;
  }
  function under(e){return document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-slot]')}
  panel.onpointerdown=e=>{
    const source=e.target.closest('[data-bit],[data-slot]');
    if(!source || e.button!==0 || drag || state.lockUnlocked)return;
    const from=source.hasAttribute('data-slot')?Number(source.dataset.slot):undefined;
    drag={source,id:e.pointerId,x:e.clientX,y:e.clientY,from,bit:from===undefined?source.dataset.bit:bits[from]};
    source.setPointerCapture(e.pointerId);
  };
  panel.onpointermove=e=>{
    if(drag?.id!==e.pointerId || !drag.bit)return;
    if(!drag.ghost){
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
      drag.ghost=document.createElement('span');drag.ghost.className='jl-ghost';drag.ghost.textContent=drag.bit;
      drag.ghost.setAttribute('aria-hidden','true');panel.append(drag.ghost);
    }
    drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px';
    const over=under(e);drag.over?.classList.remove('jl-over');over?.classList.add('jl-over');drag.over=over;
  };
  panel.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    const {source,bit,from,ghost}=drag,target=under(e);
    cancelDrag();
    if(ghost){if(target)place(bit,Number(target.dataset.slot),from)}
    else if(source.contains(document.elementFromPoint(e.clientX,e.clientY))){
      if(from===undefined)place(bit,selected);else select(from);
    }
  };
  panel.onlostpointercapture=panel.onpointercancel=e=>{if(drag?.id===e.pointerId)cancelDrag()};
  panel.onfocusin=e=>{
    if(e.target.hasAttribute('data-slot')){selected=Number(e.target.dataset.slot);paint()}
  };
  panel.onclick=e=>{
    if(e.detail || state.lockUnlocked)return;
    if(e.target.hasAttribute('data-slot'))select(Number(e.target.dataset.slot));
    if(e.target.hasAttribute('data-bit'))place(e.target.dataset.bit,selected);
  };
  panel.onkeydown=e=>{
    if(e.ctrlKey || e.altKey || e.metaKey || state.lockUnlocked)return;
    if(e.key==='0' || e.key==='1')place(e.key,selected);
    else if(e.key==='Backspace' || e.key==='Delete'){
      const i=e.key==='Backspace' && !bits[selected]?Math.max(0,selected-1):selected;
      bits[i]='';state.lockBits=bits.slice();select(i);panel.dataset.result='';status.textContent='Замок закрыт';
    }else if(e.key==='ArrowLeft' || e.key==='ArrowRight')select(Math.max(0,Math.min(slots.length-1,selected+(e.key==='ArrowLeft'?-1:1))));
    else return;
    e.preventDefault();e.stopPropagation();
  };
  close.onclick=()=>dialog.close();
  check.onclick=()=>{
    if(state.lockUnlocked)return;
    if(bits.join('')!==answer){
      const missing=bits.indexOf('');
      status.textContent=missing>=0?'Заполни все десять ячеек.':`Получилось ${parseInt(bits.join(''),2)}. Нужно 512. Попробуй ещё.`;
      panel.dataset.result='error';
      if(missing>=0)select(missing);
      if(!reduced())row.animate([0,-5,4,-3,2,0].map(x=>({transform:'translateX('+x+'px)'})),{duration:340});
      return;
    }
    state.lockUnlocked=true;delete state.lockBits;
    panel.dataset.result='success';status.textContent='Замок открыт';check.disabled=true;
    successTimer=setTimeout(()=>{if(dialog.open)onUnlocked()},reduced()?0:650);
  };
  function showPages(){
    cancelDrag();panel.hidden=true;pages.hidden=false;dialog.removeAttribute('data-locked');dialog.setAttribute('aria-labelledby','mj-title');
  }
  return {showPages,show(){
    pages.hidden=true;panel.hidden=false;dialog.dataset.locked='';delete dialog.dataset.page;
    dialog.setAttribute('aria-labelledby','jl-title');dialog.scrollTop=0;panel.dataset.result='';
    status.textContent='Замок закрыт';paint();slots[selected].focus();
  },close(){clearTimeout(successTimer);cancelDrag()},dispose(){
    clearTimeout(successTimer);showPages();row.replaceChildren();
    panel.onpointerdown=panel.onpointermove=panel.onpointerup=panel.onlostpointercapture=panel.onpointercancel=null;
    panel.onfocusin=panel.onclick=panel.onkeydown=check.onclick=close.onclick=null;check.disabled=false;
  }};
}
