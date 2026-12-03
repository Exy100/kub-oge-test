import { openCounterBook } from './forge-counter-book.js';
import { choicePanel } from './forge-choice-panel.js';
import { powerPanel } from './forge-memory-panel.js';
import { diagnostics } from './forge-tasks.js?v=3';
import { answerBug, forgeBrief } from '../forge-state.js?v=10';

export function openDiagnostic(dialog, state, index, pause, changed) {
  if(index===0)return openCounterBook(dialog,state,pause,changed);
  const {name, role, tasks} = diagnostics[index];
  const body = dialog.querySelector('.field-body');
  dialog.querySelector('h2').textContent = name + ' · Диагностика';
  function render(result='') {
    const step = state.bugs[index].solved;
    const done = step === tasks.length;
    const task = tasks[step];
    body.innerHTML = `<section class="forge-diagnostic" data-bank="${index}">
      <div class="diagnostic-bank"><span>Контур ${index ? 'Б' : 'А'} · ${role}</span><strong>${done ? 'Исправен' : 'Задача '+(step+1)+' из '+tasks.length}</strong></div>
      <div class="diagnostic-track" aria-hidden="true">${tasks.map((_, i)=>`<i class="${i<step?'passed':i===step?'current':''}"></i>`).join('')}</div>
      <h3 tabindex="-1">${done ? 'Диагностика завершена' : task.text}</h3>
      ${done ? `<p class="memory-result">${result}</p><p>${forgeBrief(state)}</p><button type="button" class="field-primary">Вернуться в кузницу</button>` : '<div class="memory-lab"></div>'}
    </section>`;
    if(dialog.open)body.querySelector('h3').focus();
    if (done) {
      body.querySelector('button').onclick = () => dialog.close();
      return;
    }
    function finish(choice,result){
      if(!answerBug(state,index,step,choice))return false;
      changed();render(result);return true;
    }
    const lab=body.querySelector('.memory-lab');
    if(task.kind==='power'){powerPanel(lab,finish);return}
    choicePanel(lab,task,finish);
  }
  pause();
  render();
  dialog.showModal();
  body.querySelector('h3').focus();
}
