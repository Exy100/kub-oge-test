import { diagnostics } from './forge-tasks.js';
import { answerBug, forgeBrief } from '../forge-state.js?v=7';

export function openDiagnostic(dialog, state, index, pause, changed) {
  const {name, tasks} = diagnostics[index];
  const body = dialog.querySelector('.field-body');
  dialog.querySelector('h2').textContent = name + ' · Диагностика';
  function render() {
    const step = state.bugs[index].solved;
    const done = step === tasks.length;
    const task = tasks[step];
    body.innerHTML = `<section class="forge-diagnostic" data-bank="${index}">
      <div class="diagnostic-bank"><span>Контур ${index ? 'Б' : 'А'}</span><strong>${done ? 'Исправен' : 'Задача '+(step+1)+' из '+tasks.length}</strong></div>
      <div class="diagnostic-track" aria-hidden="true">${tasks.map((_, i)=>`<i class="${i<step?'passed':i===step?'current':''}"></i>`).join('')}</div>
      <h3 tabindex="-1">${done ? 'Диагностика завершена' : task.text}</h3>
      ${done ? `<p>${forgeBrief(state)}</p><button type="button" class="field-primary">Вернуться в кузницу</button>` :
        `<p>Перетащи карточку на поле «Ответ» или выбери карточку и нажми «Ответ».</p>
        <div class="diagnostic-choices">${task.choices.map((choice,i)=>`<button type="button" draggable="true" aria-pressed="false" data-choice="${i}">${choice}</button>`).join('')}</div>
        <button type="button" class="diagnostic-socket">Ответ</button><p class="diagnostic-feedback" role="status"></p>`}
    </section>`;
    if(dialog.open)body.querySelector('h3').focus();
    if (done) {
      body.querySelector('button').onclick = () => dialog.close();
      return;
    }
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
      if (!answerBug(state,index,step,selected)) {
        feedback.textContent = 'Попробуй ещё раз. '+task.hint;
        return;
      }
      changed();
      render();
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
  pause();
  render();
  dialog.showModal();
  body.querySelector('h3').focus();
}
