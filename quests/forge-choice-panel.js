import { registerRows } from './forge-memory-panel.js';

export function choicePanel(body,task,finish){
  body.innerHTML=`<div class="memory-register" aria-hidden="true">${registerRows(task.rows,task.reserved??task.rows*8)}</div>
        <p>Перетащи карточку на поле «Ответ» или выбери карточку и нажми «Ответ».</p>
        <div class="diagnostic-choices">${task.choices.map((choice,i)=>`<button type="button" draggable="true" aria-pressed="false" data-choice="${i}">${choice}</button>`).join('')}</div>
        <button type="button" class="diagnostic-socket">Ответ</button><p class="diagnostic-feedback" role="status"></p>`;
  const socket = body.querySelector('.diagnostic-socket');
  const feedback = body.querySelector('[role=status]');
  const cards = [...body.querySelectorAll('[data-choice]')];
  let selected = null;
  function select(i) {
    selected = i;
    cards.forEach((card,j)=>card.setAttribute('aria-pressed',String(i===j)));
    feedback.textContent = '';
  }
  function submit() {
    if (selected === null) { feedback.textContent = 'Сначала выбери карточку с ответом.'; return; }
    if (!finish(selected)) feedback.textContent = 'Попробуй ещё раз. '+task.hint;

  }
  cards.forEach((card,i)=>{
    card.onclick = () => select(i);
    card.ondragstart = event => {
      select(i);
      event.dataTransfer.setData('text/plain', String(i));
      event.dataTransfer.effectAllowed = 'move';
    };
    card.ondragend = () => socket.classList.remove('over');
    card.onpointerdown = event => {
      if(event.pointerType !== 'touch') return;
      select(i);
      card.setPointerCapture(event.pointerId);
    };
    card.onpointerup = event => {
      if(event.pointerType==='touch' && document.elementFromPoint(event.clientX,event.clientY)===socket) submit();
    };
  });
  socket.onclick = submit;
  socket.ondragover = event => { if(selected!==null){event.preventDefault();socket.classList.add('over')} };
  socket.ondragleave = () => socket.classList.remove('over');
  socket.ondrop = event => {
    event.preventDefault();
    socket.classList.remove('over');
    if(event.dataTransfer.getData('text/plain')===String(selected))submit();
  };
}
