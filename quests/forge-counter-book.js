import { diagnostics } from './forge-tasks.js?v=3';
import { answerBug, forgeBrief } from '../forge-state.js?v=10';
import { choicePanel } from './forge-choice-panel.js';
import { allocationPanel } from './forge-memory-panel.js';
import { memoryReference } from './memory-reference.js';

const tasks=diagnostics[0].tasks;
const titles=['Памятка','Ячейки регистра','Посылка датчика','Запись на 18 бит',...tasks.slice(3).map(task=>task.title)];
const explanations=['Два ряда по восемь ячеек вмещают 16 бит.','40 бит ÷ 8 = 5 полных байтов.',
  'Два байта вмещают 16 бит. В третьем заняты ещё 2 ячейки, а 6 остаются свободными.'];

function calculationDiagram(task){
  const visuals={
    journal:['<em class="log-lines"></em>','<em class="byte-chip">Б</em><em class="byte-chip">Б</em>','<em class="bit-strip">01011010</em>'],
    raster:['<em class="pixel-grid"></em>','<em class="pixel-sample"></em><em class="bit-strip">0110</em>','<em class="unit-chip">Б</em><em>÷1024</em>'],
    storage:['<em class="disk-map"></em>','<em class="free-map"></em>','<em class="archive-stack"></em>'],
  };
  return `<figure class="calc-diagram"><figcaption>Ход расчёта<button type="button" class="replay-calc" aria-label="Повторить анимацию расчёта">↻</button></figcaption><ol>${task.flow.map((label,i)=>
    `<li style="--step:${i}"><span class="calc-icon" aria-hidden="true">${visuals[task.diagram][i]}</span><span>${label}</span></li>`).join('')}</ol></figure>`;
}

function calculationPanel(host,task,drafts,finish){
  host.innerHTML=calculationDiagram(task)+`<form novalidate class="calc-form">
    ${task.fields.map(([label,unit])=>`<label>${label}<span><input inputmode="numeric" autocomplete="off" aria-label="${label}, ${unit}"><b>${unit}</b></span></label>`).join('')}
    <button class="diagnostic-socket">Проверить расчёт</button><p role="status" class="diagnostic-feedback"></p></form>`;
  const inputs=[...host.querySelectorAll('input')];
  for(const [i,input] of inputs.entries()){
    input.value=drafts[i]??'';
    input.oninput=()=>{drafts[i]=input.value;input.removeAttribute('aria-invalid')};
  }
  host.querySelector('form').onsubmit=event=>{
    event.preventDefault();
    const values=inputs.map(input=>{
      const digits=input.value.replace(/\s/g,'');
      return /^\d+$/.test(digits)?Number(digits):NaN;
    });
    if(finish(values))return;
    const i=task.fields.findIndex((field,j)=>field[2]!==values[j]);
    inputs[i].setAttribute('aria-invalid','true');inputs[i].focus();
    host.querySelector('[role=status]').textContent=Number.isFinite(values[i])?task.fields[i][3]:'Введи целое число в поле «'+task.fields[i][0]+'».';
  };
}

export function openCounterBook(dialog,state,pause,changed){
  const body=dialog.querySelector('.field-body'), bug=state.bugs[0];
  const drafts=bug.calculationDrafts??={};
  const lastAvailable=()=>Math.min(tasks.length,bug.solved+1);
  let page=Math.min(bug.bookPage??(bug.solved?lastAvailable():0),lastAvailable());
  dialog.querySelector('h2').textContent='Счётчик · Книга диагностики';
  function go(n){
    page=n;bug.bookPage=n;render();
  }
  function render(){
    const task=tasks[page-1], passed=page>0 && page<=bug.solved;
    body.innerHTML=`<section class="forge-diagnostic counter-book" data-page="${page}">
      <div class="diagnostic-bank"><span>Контур А · Память</span><strong>Лист ${page+1} / ${titles.length}</strong></div>
      <nav class="book-index" aria-label="Страницы книги">${titles.map((title,i)=>
        `<button type="button" data-page="${i}" title="${title}" aria-label="${i?'Задача '+i:'Памятка'}. ${title}" ${i===page?'aria-current="page"':''} ${i>lastAvailable()?'disabled':''}>${i||'Аа'}</button>`).join('')}</nav>
      <h3 tabindex="-1">${task?'Задача '+page+' из 6 · '+titles[page]:'Как измеряют память'}</h3>
      ${task?`<p class="book-problem">${task.text}</p>`:''}<div class="book-content"></div>
      <footer class="book-footer"><button type="button" data-back ${page===0?'disabled':''}>Назад</button>
      <span>Решено ${bug.solved} / ${tasks.length}</span><button type="button" data-next ${page!==0 && !passed?'disabled':''}>${page===tasks.length?'Вернуться в кузницу':page===0?'К заданиям':'Дальше'}</button></footer></section>`;
    body.querySelectorAll('.book-index button').forEach(button=>button.onclick=()=>go(Number(button.dataset.page)));
    body.querySelector('[data-back]').onclick=()=>go(page-1);
    body.querySelector('[data-next]').onclick=()=>page===tasks.length?dialog.close():go(page+1);
    const host=body.querySelector('.book-content');
    const finish=value=>{
      if(!answerBug(state,0,page-1,value))return false;
      delete drafts[page];
      bug.bookPage=lastAvailable();
      changed();render();return true;
    };
    if(!task)host.innerHTML=memoryReference();
    else if(passed){
      host.innerHTML=(task.flow?calculationDiagram(task):'')+`<div class="memory-result" role="status"><strong>Расчёт принят</strong>
        ${task.solution?`<ol class="calc-solution">${task.solution.map((line,i)=>`<li style="--step:${i}">${line}</li>`).join('')}</ol>`:`<p>${explanations[page-1]}</p>`}
        ${page===tasks.length?`<p>${forgeBrief(state)}</p>`:''}</div>`;
    }else if(task.kind==='calculation')calculationPanel(host,task,drafts[page]??=[],finish);
    else if(task.kind==='allocation')allocationPanel(host,task,finish);
    else choicePanel(host,task,finish);
    const diagram=host.querySelector('.calc-diagram');
    if(diagram){
      diagram.querySelector('.replay-calc').onclick=()=>{
        const track=diagram.querySelector('ol');
        track.replaceWith(track.cloneNode(true));
      };
    }
    if(dialog.open){
      body.querySelector('h3').focus({preventScroll:true});
      dialog.scrollTop=0;
    }
  }
  pause();render();dialog.showModal();body.querySelector('h3').focus();
}
